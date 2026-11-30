/** DSH image-service adapter for durable social workspace image generation. */
import type {} from '@deepseek-ai/cordis'
import type { Failure, ImageGenerationId, ImageGenerationResult } from './wire.ts'
import type { createWorkspaceStore } from './workspace-store.ts'

const referenceLimit = 10 * 1024 * 1024
const resultLimit = 25 * 1024 * 1024
const ratios = new Set(['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'])
const invalid: Failure = { ok: false, reason: 'invalid' }

/** Minimal same-process image service provided by `dsh-apii-image-local`. */
export interface DshImageService {
  readonly models: readonly { readonly id: string; readonly family: 'gpt' | 'banana' }[]
  readonly defaultModel: string
  /** Submit one text-to-image operation. */
  generate(input: Readonly<Record<string, unknown>>, options: { readonly signal: AbortSignal; readonly idempotencyKey: string }): Promise<unknown>
  /** Submit one reference-image editing operation. */
  edit(input: Readonly<Record<string, unknown>>, options: { readonly signal: AbortSignal; readonly idempotencyKey: string }): Promise<unknown>
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Optional local image plugin service used without a second credential configuration. */
    apiiImage?: DshImageService
  }
}

type Store = ReturnType<typeof createWorkspaceStore>
type Input = Readonly<Record<string, unknown>>

function record(value: unknown): Input | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Input : undefined
}

function reference(value: unknown): { readonly type: string; readonly bytes: Buffer; readonly data: string } | undefined | false {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value !== 'string') return false
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/u.exec(value)
  if (!match?.[1] || !match[2]) return false
  const bytes = Buffer.from(match[2], 'base64')
  if (!bytes.length || bytes.length > referenceLimit || bytes.toString('base64') !== match[2]) return false
  return { type: match[1], bytes, data: value }
}

function generatedBytes(value: unknown): Buffer | undefined {
  const result = record(value)
  const data = result?.data
  if (!Array.isArray(data) || data.length < 1) return undefined
  const first = record(data[0])
  if (typeof first?.b64_json !== 'string') return undefined
  const bytes = Buffer.from(first.b64_json, 'base64')
  return bytes.length > 0 && bytes.length <= resultLimit ? bytes : undefined
}

function mediaType(bytes: Buffer): string | undefined {
  if (bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return 'image/jpeg'
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png'
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  return undefined
}

function safeMessage(error: unknown): string {
  if (error instanceof Error) return error.message.replace(/sk-[a-z0-9-]{12,}/giu, '[redacted]').slice(0, 300)
  return '图片生成失败，请检查图片插件配置后重试。'
}

/** Submit one validated image request through the optional DSH image plugin.
 * @param value - Parsed browser request.
 * @param image - Current image service, when enabled.
 * @param store - Profile-local durable store.
 * @param signal - Browser, plugin lifetime, and request cancellation.
 * @returns The settled durable generation record or a structured refusal.
 */
export async function generateWorkspaceImage(
  value: unknown, image: DshImageService | undefined, store: Store, signal: AbortSignal,
): Promise<ImageGenerationResult> {
  if (!image) return { ok: false, reason: 'imageUnavailable' }
  const input = record(value)
  const prompt = typeof input?.prompt === 'string' ? input.prompt.trim() : ''
  const aspectRatio = typeof input?.aspectRatio === 'string' ? input.aspectRatio : ''
  const requestKey = typeof input?.requestId === 'string' ? input.requestId : ''
  const source = reference(input?.reference)
  if (!prompt || prompt.length > 4000 || !ratios.has(aspectRatio) || !/^[A-Za-z0-9-]{1,80}$/u.test(requestKey)
    || source === false) return invalid
  const model = image.models.find(entry => entry.id === image.defaultModel)
  if (!model) return { ok: false, reason: 'imageUnavailable' }
  const claim = store.beginImage({
    requestKey, prompt, aspectRatio, model: model.id,
    ...(source && { referenceType: source.type, referenceBytes: source.bytes }),
  })
  if (claim.kind === 'conflict') return invalid
  if (claim.kind === 'existing') return { ok: true, generation: claim.generation }
  const id = claim.id
  try {
    const serviceInput = {
      model: model.id, prompt, aspect_ratio: aspectRatio, response_format: 'b64_json',
      ...(model.family === 'banana' ? { image_size: '2K' } : { output_format: 'webp', quality: 'medium' }),
    }
    const options = { signal, idempotencyKey: `redfox-social:${requestKey}` }
    const result = source
      ? await image.edit({ ...serviceInput, images: [source.data] }, options)
      : await image.generate(serviceInput, options)
    signal.throwIfAborted()
    const bytes = generatedBytes(result)
    const type = bytes && mediaType(bytes)
    if (!bytes || !type) {
      const generation = store.failImage(id, '图片插件没有返回可保存的 JPEG、PNG 或 WebP 图片。')
      return generation ? { ok: true, generation } : { ok: false, reason: 'storage' }
    }
    const generation = store.succeedImage(id, type, bytes)
    return generation ? { ok: true, generation } : { ok: false, reason: 'storage' }
  } catch (error) {
    const generation = store.failImage(id, safeMessage(error), signal.aborted)
    return generation ? { ok: true, generation } : { ok: false, reason: 'storage' }
  }
}

/** Return a durable generated image with a browser-safe content type.
 * @param store - Profile-local durable store.
 * @param id - Requested generation ID.
 * @returns Saved media bytes or no record.
 */
export function readWorkspaceImage(store: Store, id: string | null): { readonly type: string; readonly bytes: Buffer } | undefined {
  if (!id || !/^[0-9a-f-]{36}$/iu.test(id)) return undefined
  return store.image(id as ImageGenerationId)
}
