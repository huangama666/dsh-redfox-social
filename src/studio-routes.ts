/** Validated owner-route requests and passive previews for the local content library. */
import { createWriteStream } from 'node:fs'
import { rm } from 'node:fs/promises'
import { extname } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { providerRecord } from './result-records.ts'
import { streamStudioAsset, studioResponseBody } from './studio-asset-source.ts'
import {
  STUDIO_ASSET_BYTES, STUDIO_DRAFT_LENGTH, STUDIO_FIELD_LENGTH, STUDIO_TITLE_LENGTH, STUDIO_UPLOAD_PATH, STUDIO_VIDEO_BYTES,
  isStudioId, isStudioVideoType, studioAssetTypes,
  type StudioAction, type StudioArtifactId, type StudioFailure,
  type StudioMediaType, type StudioProjectId, type StudioResult, type StudioWorkspaceArchive,
} from './studio-contract.ts'
import type { StudioStore } from './studio-store.ts'

function boundedString(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max && value.isWellFormed() && !value.includes('\0')
}

function titleOf(value: unknown): string | undefined {
  if (!boundedString(value, STUDIO_TITLE_LENGTH) || /[\r\n]/.test(value)) return undefined
  return value.trim() || undefined
}

function studioAction(value: unknown): StudioAction | undefined {
  const input = providerRecord(value)
  if (!input || (input.id !== undefined && input.id !== null && !isStudioId(input.id))) return undefined
  const id = isStudioId(input.id) ? input.id : undefined
  const title = titleOf(input.title)
  switch (input.action) {
    case 'save-project':
      if (!title || !boundedString(input.description, STUDIO_FIELD_LENGTH)) return undefined
      return { action: input.action, title, description: input.description.trim(), ...(id && { id: id as StudioProjectId }) }
    case 'save-draft':
      if (!title || !isStudioId(input.projectId) || !boundedString(input.text, STUDIO_DRAFT_LENGTH)) return undefined
      return { action: input.action, title, projectId: input.projectId as StudioProjectId,
        text: input.text, ...(id && { id: id as StudioArtifactId }) }
    case 'delete-project':
      return id ? { action: input.action, id: id as StudioProjectId } : undefined
    case 'delete-artifact':
      return id ? { action: input.action, id: id as StudioArtifactId } : undefined
    default:
      return undefined
  }
}

function json(result: StudioResult, status = result.ok ? 200 : {
  invalid: 400, unsupported: 415, tooLarge: 413, notFound: 404, sourceChanged: 409,
  storage: 503, offline: 503, session: 403, cancelled: 408,
}[result.reason]): Response {
  return Response.json(result, { status, headers: { 'cache-control': 'no-store' } })
}

function failure(reason: StudioFailure, status: number): Response {
  return json({ ok: false, reason }, status)
}

function validMedia(type: StudioMediaType, data: Buffer, length: number): boolean {
  const ascii = (start: number, end: number): string => data.toString('latin1', start, end)
  const hex = (end: number): string => data.toString('hex', 0, end)
  switch (type) {
    case 'image/png': return hex(8) === '89504e470d0a1a0a'
    case 'image/jpeg': return hex(3) === 'ffd8ff'
    case 'image/webp': return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP'
    case 'image/gif': return ['GIF87a', 'GIF89a'].includes(ascii(0, 6))
    case 'image/bmp': return data.length >= 26 && ascii(0, 2) === 'BM' && data.readUInt32LE(2) === length
    case 'image/avif': return ascii(4, 8) === 'ftyp' && (ascii(8, 12) === 'avif' || ascii(8, 12) === 'avis'
      || /(?:avif|avis)/u.test(ascii(16, Math.min(data.readUInt32BE(0), data.length))))
    case 'video/mp4': return ascii(4, 8) === 'ftyp'
    case 'video/quicktime': {
      if (data.length < 8) return false
      const size = data.readUInt32BE(0)
      const type = ascii(4, 8)
      if (type === 'ftyp') return size >= 16 && size <= length && ascii(8, 12) === 'qt  '
      return size >= 8 && size <= length && (type === 'moov' || type === 'mdat' || type === 'wide')
    }
    case 'video/webm': return hex(4) === '1a45dfa3' && ascii(4, 128).includes('webm')
    case 'video/x-matroska': return hex(4) === '1a45dfa3' && ascii(4, 128).includes('matroska')
    case 'video/x-msvideo': return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'AVI '
    case 'video/x-flv': return ascii(0, 3) === 'FLV' && data[3] === 1
    case 'video/mp2t': return data[0] === 0x47 && data[188] === 0x47 && data[376] === 0x47
    case 'audio/mpeg': return ascii(0, 3) === 'ID3' || (data[0] === 0xff && ((data[1] ?? 0) & 0xe0) === 0xe0)
    case 'audio/wav': return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE'
    case 'application/pdf': return ascii(0, 5) === '%PDF-'
    case 'text/plain': return true
  }
}

class UploadFailure extends Error {
  constructor(readonly reason: 'tooLarge' | 'unsupported') { super(reason) }
}

function validateText(decoder: TextDecoder, bytes?: Uint8Array): void {
  try {
    if (decoder.decode(bytes, { stream: bytes !== undefined }).includes('\0')) throw new UploadFailure('unsupported')
  } catch (error) {
    if (error instanceof TypeError) throw new UploadFailure('unsupported')
    throw error
  }
}

async function stageAsset(
  source: AsyncIterable<Uint8Array>, path: string, type: StudioMediaType, limit: number, signal: AbortSignal,
): Promise<number> {
  const decoder = type === 'text/plain' ? new TextDecoder('utf-8', { fatal: true }) : undefined
  const magic = Buffer.alloc(512)
  let size = 0
  async function* chunks() {
    for await (const chunk of source) {
      signal.throwIfAborted()
      const at = size
      size += chunk.byteLength
      if (size > limit) throw new UploadFailure('tooLarge')
      if (at < magic.length) magic.set(chunk.subarray(0, magic.length - at), at)
      if (decoder) validateText(decoder, chunk)
      yield chunk
    }
    if (decoder) validateText(decoder)
    if (!size || !validMedia(type, magic.subarray(0, Math.min(size, magic.length)), size)) throw new UploadFailure('unsupported')
  }
  await pipeline(Readable.from(chunks(), { objectMode: false }),
    createWriteStream(path, { flags: 'wx', mode: 0o600, flush: true }), { signal })
  return size
}

/** Validate and atomically commit an authorized asset stream to a saved project.
 * @param store - Profile-local Studio store owning the staged file.
 * @param projectId - Previously validated destination project.
 * @param name - Source basename, which determines the allowed media type.
 * @param source - Authorized stream with backpressure and completion validation.
 * @param signal - Cancels staging before a database record exists.
 * @param length - Known byte size, when available.
 * @returns The committed project snapshot or a validation failure.
 */
export async function saveStudioStream(
  store: StudioStore, projectId: StudioProjectId, name: string, source: AsyncIterable<Uint8Array>, signal: AbortSignal, length?: number,
): Promise<StudioResult> {
  const title = titleOf(name)
  if (!title || /[/\\]/.test(title)) return { ok: false, reason: 'invalid' }
  const extension = extname(title).toLowerCase()
  if (!Object.hasOwn(studioAssetTypes, extension)) return { ok: false, reason: 'unsupported' }
  const type = studioAssetTypes[extension as keyof typeof studioAssetTypes]
  if (!store.hasProject(projectId)) return { ok: false, reason: 'notFound' }
  const limit = isStudioVideoType(type) ? STUDIO_VIDEO_BYTES : STUDIO_ASSET_BYTES
  if (length !== undefined && length > limit) return { ok: false, reason: 'tooLarge' }
  const staged = store.stagePath()
  try {
    const size = await stageAsset(source, staged, type, limit, signal)
    if (signal.aborted) return { ok: false, reason: 'cancelled' }
    return store.uploadFile(projectId, title, type, staged, size)
  } catch (error) {
    if (signal.aborted) return { ok: false, reason: 'cancelled' }
    if (error instanceof UploadFailure) return { ok: false, reason: error.reason }
    throw error
  } finally {
    await rm(staged, { force: true })
  }
}

async function* requestChunks(body: ReadableStream<Uint8Array>): AsyncGenerator<Uint8Array> {
  const reader = body.getReader()
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) return
      yield chunk.value
    }
  } finally {
    reader.releaseLock()
  }
}

async function upload(store: StudioStore, request: Request, query: URLSearchParams): Promise<Response> {
  const projectId = query.get('project')
  const name = query.get('name')
  if (!isStudioId(projectId) || !name) return failure('invalid', 400)
  if (!request.body) return failure('unsupported', 415)
  return json(await saveStudioStream(store, projectId as StudioProjectId, name, requestChunks(request.body),
    request.signal, Number(request.headers.get('content-length'))))
}

/** An owner-only archive action delegated to the Session's WorkspaceFiles service. */
export type StudioArchiveHandler = (input: StudioWorkspaceArchive, signal: AbortSignal) => Promise<StudioResult>

function workspaceArchiveOf(value: unknown): StudioWorkspaceArchive | undefined {
  const input = providerRecord(value)
  if (input?.action !== 'archive-workspace-file' || !isStudioId(input.projectId)
    || !boundedString(input.sessionId, 180) || !input.sessionId.trim() || !boundedString(input.path, 4096) || !input.path.trim()) return
  return { action: input.action, projectId: input.projectId as StudioProjectId, sessionId: input.sessionId, path: input.path }
}

function requestedRange(range: string, bytes: number): { from: number; to: number } | undefined {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || bytes === 0) return undefined
  const [, start, end] = match
  if (!start && !end) return undefined
  const first = Number(start)
  const last = Number(end)
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) return undefined
  const from = start ? first : Math.max(0, bytes - last)
  const to = start && end ? Math.min(bytes - 1, last) : bytes - 1
  if (from > to) return undefined
  return { from, to }
}

function fileResponse(store: StudioStore, request: Request, id: string, download: boolean): Response {
  if (!isStudioId(id)) return failure('invalid', 400)
  const artifact = store.artifact(id as StudioArtifactId)
  if (!artifact) return failure('notFound', 404)
  const attachment = download || artifact.mediaType === 'application/pdf'
  const title = artifact.title.replaceAll(/[\/\\]/g, '-')
  const name = artifact.kind === 'draft' && !title.toLowerCase().endsWith('.md') ? `${title}.md` : title
  const filename = encodeURIComponent(name).replaceAll(/['()*]/g, char => `%${char.charCodeAt(0).toString(16)}`)
  const headers = new Headers({
    'cache-control': 'private, no-store',
    'content-security-policy': "sandbox; default-src 'none'",
    'cross-origin-resource-policy': 'same-origin',
    'x-content-type-options': 'nosniff',
    'content-type': attachment ? 'application/octet-stream'
      : artifact.mediaType === 'text/plain' ? 'text/plain; charset=utf-8' : artifact.mediaType,
    'content-disposition': `${attachment ? 'attachment' : 'inline'}; filename*=UTF-8''${filename}`,
    'accept-ranges': 'bytes',
  })
  const bytes = artifact.bytes
  const range = request.headers.get('range')
  const segment = range === null ? undefined : requestedRange(range, bytes)
  if (range !== null && !segment) {
    headers.set('content-range', `bytes */${bytes}`)
    return new Response(null, { status: 416, headers })
  }
  if (segment) {
    headers.set('content-range', `bytes ${segment.from}-${segment.to}/${bytes}`)
  }
  const length = segment ? segment.to - segment.from + 1 : bytes
  headers.set('content-length', String(length))
  const body = length > 0 ? studioResponseBody(streamStudioAsset(artifact, request.signal, segment)) : null
  return new Response(body, { status: segment ? 206 : 200, headers })
}

/** Process an admitted owner's studio request. Unexpected storage failures reach the caller.
 * @param store - The profile's open studio store.
 * @param request - Request admitted by the owner-only Connection carrier.
 * @param archiveWorkspace - Authorized Session-file reader, available in Web profile compositions.
 * @returns Library index, committed mutation, preview bytes, or a safe validation failure.
 */
export async function studioResponse(store: StudioStore, request: Request, archiveWorkspace?: StudioArchiveHandler): Promise<Response> {
  const { pathname, searchParams: query } = new URL(request.url)
  const type = request.headers.get('content-type')?.split(';')[0]
  if (pathname === STUDIO_UPLOAD_PATH) {
    return type === 'application/octet-stream' ? upload(store, request, query) : failure('unsupported', 415)
  }
  if (request.method === 'GET') {
    const id = query.get('artifact')
    if (id !== null) return fileResponse(store, request, id, query.get('download') === '1')
    return json({ ok: true, snapshot: store.snapshot() })
  }
  if (type !== 'application/json') return failure('unsupported', 415)
  const value: unknown = await request.json().catch(() => undefined)
  const archive = workspaceArchiveOf(value)
  if (archive) return archiveWorkspace ? json(await archiveWorkspace(archive, request.signal)) : failure('offline', 503)
  const action = studioAction(value)
  return action ? json(store.apply(action)) : failure('invalid', 400)
}
