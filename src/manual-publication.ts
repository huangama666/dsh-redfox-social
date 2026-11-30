/** Owner export of a reviewed revision and the actual media stored by the plugin. */
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import { Zip, ZipPassThrough, strToU8 } from 'fflate'
import { editorialPlatforms, isEditorialId, type EditorialPost, type WechatDraftKind } from './editorial-contract.ts'
import type { createEditorialStore } from './editorial-store.ts'
import {
  MANUAL_PACKAGE_MEDIA_BYTES, manualCreatorUrls, manualFullText, manualPublicationContent,
  type ManualPublicationFailure, type ManualPublicationFormat,
} from './manual-publication-contract.ts'
import { readStudioAsset, streamStudioAsset, studioResponseBody } from './studio-asset-source.ts'
import { STUDIO_ASSET_BYTES, type StudioArtifact, type StudioMediaType } from './studio-contract.ts'
import type { StudioAssetSource, StudioStore } from './studio-store.ts'
import { renderWechatPackageHtml, wechatPackageReferences, type WechatPackageImage } from './wechat-package-html.ts'

const formats = ['zip', 'html', 'clipboard', 'check', 'check-html'] as const satisfies readonly ManualPublicationFormat[]
const WECHAT_IMAGE_MESSAGE_LIMIT = 20
const mediaExtensions: Readonly<Partial<Record<StudioMediaType, string>>> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/bmp': 'bmp', 'image/avif': 'avif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
  'video/x-matroska': 'mkv', 'video/x-msvideo': 'avi', 'video/x-flv': 'flv', 'video/mp2t': 'ts',
}
type PackageContent = NonNullable<ReturnType<typeof manualPublicationContent>>
type PackageAsset = { readonly item: StudioArtifact; readonly path: string }
type PackageEntry = { readonly path: string; readonly read: () => AsyncIterable<Uint8Array> | Iterable<Uint8Array> }

function failure(reason: ManualPublicationFailure, status: number): Response {
  return Response.json({ ok: false, reason }, { status, headers: { 'cache-control': 'no-store' } })
}

function resolveAssets(studio: StudioStore, ids: PackageContent['mediaAssets']): PackageAsset[] | undefined {
  const assets: PackageAsset[] = []
  for (const id of ids) {
    const item = studio.artifactInfo(id)
    const extension = item && mediaExtensions[item.mediaType]
    if (item?.kind !== 'asset' || !extension) return
    assets.push({ item, path: `media/${String(assets.length + 1).padStart(2, '0')}.${extension}` })
  }
  return assets
}

function loadAsset(studio: StudioStore, asset: PackageAsset): StudioAssetSource | undefined {
  const file = studio.artifact(asset.item.id)
  if (file?.kind !== 'asset' || file.mediaType !== asset.item.mediaType || file.bytes !== asset.item.bytes) return
  return file
}

async function* zipChunks(entries: readonly PackageEntry[], signal: AbortSignal): AsyncGenerator<Uint8Array> {
  const queued: Uint8Array[] = []
  const archive = new Zip((error, data) => {
    if (error) throw error
    if (data.byteLength) queued.push(data)
  })
  try {
    for (const entry of entries) {
      signal.throwIfAborted()
      const member = new ZipPassThrough(entry.path)
      archive.add(member)
      for await (const chunk of entry.read()) {
        signal.throwIfAborted()
        member.push(chunk, false)
        yield* queued.splice(0)
      }
      member.push(new Uint8Array(), true)
      yield* queued.splice(0)
    }
    archive.end()
    yield* queued.splice(0)
  } finally {
    archive.terminate()
  }
}

function instructions(platform: keyof typeof manualCreatorUrls, wechatKind: WechatDraftKind): string {
  const creatorUrl = manualCreatorUrls[platform]
  const platformNotes: Readonly<Partial<Record<keyof typeof manualCreatorUrls, readonly [string, string]>>> = {
    gongzhonghao: [
      '打开 article.html 预览排版。在官网粘贴正文后检查图片，按需重新上传正文图，并选择封面。',
      'Open article.html to preview the layout. After pasting, verify inline images, upload them where needed, and select the cover.',
    ],
    bilibili: [
      '上传视频，选好分区和声明，再核对封面、标题、简介和标签。',
      'Upload the video, select its category and declaration, then check the cover, title, description, and tags.',
    ],
    juejin: [
      '在文章编辑器中核对 Markdown 排版、分类、标签和摘要，再提交公开发布。',
      'Review the Markdown layout, category, tags, and summary in the article editor before committing the post.',
    ],
    xiaohongshu: [
      '选择图文或视频笔记，核对首图和图片顺序，按需在官方编辑器中选取话题。',
      'Choose an image or video note, check the cover and image order, and select topics in the official editor as needed.',
    ],
  }
  const notes = platform === 'gongzhonghao' && wechatKind === 'image'
    ? ['打开 image-message.html 核对说明和图片顺序。在公众号首页创建图片消息，按顺序上传素材并粘贴配文。',
      'Open image-message.html to preview the caption and image order. Create an image message on the creator homepage, then upload the files in order and paste the caption.']
    : platformNotes[platform]
  return [
    '人工发布',
    creatorUrl,
    '1. 解压稿件包，核对标题、正文、话题和 media 目录中的素材。manifest.json 记录素材原名和文件名。',
    '2. 登录上方官网，选择正确账号，将文案粘贴到对应字段，上传本地素材。media-links.txt 中的链接需自行处理。',
    ...(notes ? [notes[0]] : []),
    '3. 在官网核对预览、素材授权、话题、封面及平台要求的声明，然后确认发布。',
    '4. 将公开作品链接回填到工作台。',
    '',
    'Manual publishing',
    creatorUrl,
    '1. Extract the archive. Check the title, body, topics, and files under media/. '
      + 'The manifest maps file names to the original asset names.',
    '2. Sign in to the official creator page, verify the selected account, paste the text, and upload the local files. Handle the references in media-links.txt separately.',
    ...(notes ? [notes[1]] : []),
    '3. Check the preview, asset rights, topics, cover, and required platform disclosures. Publish from the official editor.',
    '4. Record the public work link in the workbench.',
    '',
  ].join('\n')
}

function imageRefs(assets: readonly PackageAsset[]) {
  return assets.filter(asset => asset.item.mediaType.startsWith('image/'))
}

function zipEntries(
  post: EditorialPost, platform: keyof typeof manualCreatorUrls, content: PackageContent,
  assets: readonly PackageAsset[], studio: StudioStore, signal: AbortSignal,
): readonly PackageEntry[] {
  const creatorUrl = manualCreatorUrls[platform]
  const wechat = platform === 'gongzhonghao'
  const articleFile = content.wechatKind === 'image' ? 'image-message.html' : 'article.html'
  const manifest = {
    formatVersion: 1, mode: 'manual', platform, creatorUrl, postId: post.id, revision: post.revision, reviewed: true,
    title: content.title, topics: content.topics, bodyFile: 'body.md', mediaLinks: content.mediaLinks,
    ...(wechat && { articleFile, wechatTheme: content.wechatTheme, wechatKind: content.wechatKind,
      wechatAuthor: content.wechatAuthor, wechatSourceUrl: content.wechatSourceUrl }),
    media: assets.map(({ item, path }) => ({ file: path, originalName: item.title, mimeType: item.mediaType, bytes: item.bytes })),
  }
  const files: Readonly<Record<string, string>> = {
    'title.txt': content.title,
    'body.md': content.body,
    'topics.txt': content.topics.join('\n'),
    'full-text.txt': manualFullText(content),
    'media-links.txt': content.mediaLinks.join('\n'),
    'README.txt': instructions(platform, content.wechatKind),
    'manifest.json': JSON.stringify(manifest, null, 2) + '\n',
    ...(wechat && { [articleFile]: renderWechatPackageHtml(content.title, content.body,
      imageRefs(assets).map(({ item, path }) => ({ id: item.id, name: item.title, src: path })), content.wechatTheme, true, content),
    'author.txt': content.wechatAuthor ?? '', 'original-link.txt': content.wechatSourceUrl ?? '' }),
  }
  return [
    ...Object.entries(files).map(([path, value]) => ({ path, read: () => [strToU8(value)] })),
    ...assets.map(asset => ({
      path: asset.path,
      async *read() {
        const source = loadAsset(studio, asset)
        if (!source) throw new Error('Reviewed publication asset is unavailable')
        let bytes = 0
        for await (const chunk of streamStudioAsset(source, signal)) {
          if (!(chunk instanceof Uint8Array)) throw new Error('Reviewed publication asset did not yield bytes')
          bytes += chunk.byteLength
          yield chunk
        }
        if (bytes !== source.bytes) throw new Error('Reviewed publication asset was truncated')
      },
    })),
  ]
}

function responseHeaders(type: string, filename?: string): Headers {
  const headers = new Headers({
    'cache-control': 'no-store',
    'content-type': type,
    'x-content-type-options': 'nosniff',
    'cross-origin-resource-policy': 'same-origin',
  })
  if (filename) headers.set('content-disposition', `attachment; filename="${filename}"`)
  return headers
}

function inlineWechatTemplate(content: PackageContent, assets: readonly PackageAsset[], asDocument: boolean): (string | PackageAsset)[] {
  const token = `redfox-image-${randomUUID()}-`
  const images: WechatPackageImage[] = assets.map(({ item }, index) => ({ id: item.id, name: item.title, src: token + index + '-' }))
  const markup = renderWechatPackageHtml(content.title, content.body, images, content.wechatTheme, asDocument, content)
  return markup.split(new RegExp(token + '(\\d+)-', 'gu')).map((value, index) => {
    if (index % 2 === 0) return value
    const asset = assets[Number(value)]
    if (!asset) throw new Error('Unresolved inline media placeholder')
    return asset
  })
}

async function* standaloneWechat(
  studio: StudioStore, fragments: readonly (string | PackageAsset)[], signal: AbortSignal,
): AsyncGenerator<Uint8Array> {
  for (const fragment of fragments) {
    signal.throwIfAborted()
    if (typeof fragment === 'string') {
      yield strToU8(fragment)
      continue
    }
    const source = loadAsset(studio, fragment)
    if (!source) throw new Error('Reviewed publication image is unavailable')
    yield strToU8(`data:${source.mediaType};base64,`)
    let carry = Buffer.alloc(0)
    let bytes = 0
    for await (const part of streamStudioAsset(source, signal)) {
      if (!(part instanceof Uint8Array)) throw new Error('Reviewed publication image did not yield bytes')
      const chunk = Buffer.from(part.buffer, part.byteOffset, part.byteLength)
      const value = carry.length ? Buffer.concat([carry, chunk]) : chunk
      const aligned = value.length - value.length % 3
      if (aligned) yield strToU8(value.toString('base64', 0, aligned))
      carry = Buffer.from(value.subarray(aligned))
      bytes += part.byteLength
    }
    if (bytes !== source.bytes) throw new Error('Reviewed publication image was truncated')
    if (carry.length) yield strToU8(carry.toString('base64'))
  }
}

/** Serve one explicitly reviewed platform revision through Connection's owner admission.
 * @param request - Owner request naming the platform, post, revision, and export format.
 * @param editorial - Plugin-owned saved posts.
 * @param studio - Plugin-owned media vault read by artifact ID.
 * @returns A validation result, ZIP stream, or standalone WeChat article.
 */
export function manualPublicationResponse(
  request: Request, editorial: ReturnType<typeof createEditorialStore>, studio: StudioStore,
): Response {
  const params = new URL(request.url).searchParams
  const postId = params.get('postId')
  const revision = Number(params.get('revision'))
  const platform = editorialPlatforms.find(item => item === params.get('platform'))
  const format = formats.find(item => item === params.get('format'))
  if (!isEditorialId(postId) || !Number.isSafeInteger(revision) || revision < 1 || !platform || !format
    || params.get('reviewed') !== 'true' || (platform !== 'gongzhonghao' && format !== 'zip' && format !== 'check')) {
    return failure('invalid', 400)
  }
  if (request.signal.aborted) return failure('unavailable', 503)
  const post = editorial.snapshot().posts.find(item => item.id === postId)
  if (!post || post.revision !== revision) return failure('conflict', 409)
  const content = manualPublicationContent(post, platform)
  if (!content) return failure('invalid', 400)
  const assets = resolveAssets(studio, content.mediaAssets)
  if (!assets) return failure('media', 409)
  if (assets.reduce((sum, asset) => sum + asset.item.bytes, 0) > MANUAL_PACKAGE_MEDIA_BYTES) return failure('archiveTooLarge', 413)
  if (platform === 'gongzhonghao') {
    const images = new Set(imageRefs(assets).map(asset => asset.item.id))
    if (content.wechatKind === 'image' && (images.size === 0 || images.size !== assets.length || images.size > WECHAT_IMAGE_MESSAGE_LIMIT)) {
      return failure('imageMessageMedia', 400)
    }
    if ([...wechatPackageReferences(content.body)].some(id => !images.has(id))) return failure('media', 409)
  }
  if (format === 'check') return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } })
  const name = `redfox-${platform}-${post.id.slice(0, 8)}-r${revision}`
  if (format === 'zip') {
    const entries = zipEntries(post, platform, content, assets, studio, request.signal)
    const body = studioResponseBody(Readable.from(zipChunks(entries, request.signal), { objectMode: false, signal: request.signal }))
    return new Response(body,
      { headers: responseHeaders('application/zip', `${name}.zip`) })
  }
  const fragments = inlineWechatTemplate(content, imageRefs(assets), format !== 'clipboard')
  const imageBytes = fragments.reduce((sum, part) => sum + (typeof part === 'string' ? 0 : part.item.bytes), 0)
  if (imageBytes > (format === 'clipboard' ? STUDIO_ASSET_BYTES : MANUAL_PACKAGE_MEDIA_BYTES)) return failure('tooLarge', 413)
  if (format === 'check-html') return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } })
  if (format === 'html') {
    const body = studioResponseBody(Readable.from(standaloneWechat(studio, fragments, request.signal), {
      objectMode: false, signal: request.signal,
    }))
    return new Response(body, { headers: responseHeaders('text/html; charset=utf-8', `${name}.html`) })
  }
  const markup: string[] = []
  for (const fragment of fragments) {
    if (typeof fragment === 'string') {
      markup.push(fragment)
      continue
    }
    const source = loadAsset(studio, fragment)
    const data = source && readStudioAsset(source, STUDIO_ASSET_BYTES)
    if (!data) return failure('media', 409)
    markup.push(`data:${fragment.item.mediaType};base64,${Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64')}`)
  }
  return new Response(markup.join(''), { headers: responseHeaders('text/plain; charset=utf-8') })
}
