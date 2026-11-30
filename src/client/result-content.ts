/** Recognize RedFox media URLs and body fields for inline presentation. */

type MediaKind = 'cover' | 'avatar' | 'image' | 'video'

const mediaDomains = new Set([
  'douyinpic.com', 'douyinvod.com', 'byteimg.com', 'bytecdn.cn', 'xhscdn.com', 'xhscdn.net', 'rednotecdn.com',
  'qpic.cn', 'qlogo.cn', 'yximgs.com', 'kwimgs.com', 'wsukwai.com', 'kwaicdn.com', 'xyydnode.com', 'oppass.cn',
  'hdslb.com', 'bilivideo.com', 'sinaimg.cn', 'toutiaoimg.com', 'zhimg.com', 'bdstatic.com', 'ytimg.com', 'ggpht.com',
  'googlevideo.com', 'twimg.com', 'cdninstagram.com', 'fbcdn.net', 'tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokcdn-eu.com',
])
const mediaHosts = new Set(['finder.video.qq.com', 'findermp.video.qq.com', 'pics1.baidu.com', 'pics2.baidu.com'])
const mediaFields: ReadonlyMap<string, MediaKind> = new Map([
  ['cover', 'cover'], ['coverurl', 'cover'], ['coverimage', 'cover'], ['coverimageurl', 'cover'],
  ['thumbnail', 'cover'], ['thumbnailurl', 'cover'], ['thumbnails', 'cover'], ['origincoverimage', 'cover'],
  ['poster', 'cover'], ['posterurl', 'cover'], ['thumburl', 'cover'], ['origin_cover', 'cover'], ['dynamic_cover', 'cover'],
  ['avatar', 'avatar'], ['avatarurl', 'avatar'], ['headurl', 'avatar'], ['profilepicurl', 'avatar'],
  ['authoravatarurl', 'avatar'], ['avatarimage', 'avatar'], ['userheadurl', 'avatar'], ['avatar_thumb', 'avatar'],
  ['face', 'avatar'], ['profilepicurlhd', 'avatar'], ['user_avatar', 'avatar'], ['accountavatar', 'avatar'],
  ['pictures', 'image'], ['pics', 'image'], ['images', 'image'], ['imageurl', 'image'], ['imageurls', 'image'],
  ['imageurllist', 'image'], ['imagelist', 'image'], ['piclist', 'image'], ['giflist', 'image'], ['picurl', 'image'],
  ['imgurl', 'image'], ['originurl', 'image'], ['display_image', 'image'], ['photos', 'image'], ['carouselitems', 'image'],
  ['videourl', 'video'], ['videolink', 'video'], ['video', 'video'], ['playaddress', 'video'], ['playbackurl', 'video'],
  ['playurl', 'video'], ['play_addr', 'video'], ['play_addr_h264', 'video'], ['play_addr_bytevc1', 'video'], ['videodata', 'video'],
  ['masterurl', 'video'], ['backupurls', 'video'], ['videoplayurl', 'video'],
])
const mediaGroups = new Set([
  'author', 'user', 'user_info', 'userinfo', 'authordata', 'resources', 'media', 'medias', 'mediaurls',
  'videopageinfolist', 'mpvideotransinfo', 'variants', 'urls',
  'bit_rate', 'stream', 'h264', 'h265', 'av1', 'image_post_info',
])
const nestedUrlFields = new Set(['src', 'url', 'urls', 'url_list', 'urllist', 'downloadurl', 'downloadlink'])

/** A provider body kept in its original HTML or plain-text form. */
export interface ResultArticleBody {
  readonly source: string
  readonly html: boolean
}

/** Inline media, readable text, and a source link for one result. */
export interface ResultContent {
  readonly cover?: string
  readonly avatar?: string
  readonly images: readonly string[]
  readonly videos: readonly string[]
  readonly body?: ResultArticleBody
  readonly original?: string
}

/** Resolve provider media from known public CDNs, upgrading a legacy HTTP URL without changing its signature.
 * @param value - A URL returned in a provider media field or an article image.
 * @returns An HTTPS URL for inline media, or undefined for other locations.
 */
export function publicMediaUrl(value: string): string | undefined {
  const raw = value.trim()
  const url = URL.parse(raw.startsWith('//') ? `https:${raw}` : raw)
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return undefined
  if (!mediaHosts.has(url.hostname) && !mediaDomains.has(url.hostname.split('.').slice(-2).join('.'))) return undefined
  url.protocol = 'https:'
  return url.href
}

function downloadKind(url: string): MediaKind | undefined {
  const path = URL.parse(url)?.pathname
  if (/\.(?:mp4|webm|m4v|mov)$/i.test(path ?? '')) return 'video'
  if (/\.(?:jpe?g|png|gif|webp|avif)$/i.test(path ?? '')) return 'image'
  return undefined
}

function collect(value: unknown, found: Record<MediaKind, Set<string>>, kind?: MediaKind, depth = 0): void {
  if (depth >= 7) return
  if (typeof value === 'string') {
    if (!kind) return
    const url = publicMediaUrl(value)
    if (url) found[kind].add(url)
    return
  }
  if (Array.isArray(value)) {
    for (const item of value.slice(0, 30)) collect(item, found, kind, depth + 1)
    return
  }
  if (!value || typeof value !== 'object') return
  const entry = Object.fromEntries<unknown>(Object.entries(value))
  const explicit = entry.type === 'video' || entry.type === 'image' ? entry.type : undefined
  for (const [name, field] of Object.entries(entry)) {
    const key = name.toLowerCase()
    const media = mediaFields.get(key)
    if (media) collect(field, found, media, depth + 1)
    else if (mediaGroups.has(key)) collect(field, found, explicit ?? kind, depth + 1)
    else if (nestedUrlFields.has(key)) {
      const typed = explicit ?? kind ?? (key.startsWith('download') && typeof field === 'string' ? downloadKind(field) : undefined)
      if (typed) collect(field, found, typed, depth + 1)
    }
  }
}

const htmlTag = /<\/?(?:article|main|section|div|p|h[1-6]|ol|ul|li|blockquote|strong|em|br|img|figure|pre|table|a)\b/i
const bodyFields = ['articleContent', 'content', 'clearContent', 'noteContent', 'workDesc', 'articleSummary',
  'caption', 'captionText', 'aweme_desc', 'commentsContent', 'desc', 'description', 'transcript', 'transcribeText',
  'transcribedText', 'text', 'summary']
const originalFields = ['workUrl', 'articleUrl', 'opusUrl', 'permalink', 'titleLink', 'shareUrl', 'shareLink', 'share_url',
  'originalUrl', 'sourceUrl', 'url']

/** Extract presentation fields without fetching resources or interpreting remote markup.
 * @param record - JSON object for one selected result.
 * @param includeBody - Whether the operation returns body content or a transcript.
 * @returns The record's presentation data, when it has media or text to render.
 */
export function describeContent(record: Readonly<Record<string, unknown>>, includeBody: boolean): ResultContent | undefined {
  const found: Record<MediaKind, Set<string>> = { cover: new Set(), avatar: new Set(), image: new Set(), video: new Set() }
  collect(record, found)
  const cover = found.cover.values().next().value
  const avatar = found.avatar.values().next().value
  const images = [...found.image].slice(0, 30)
  const videos = [...found.video].slice(0, 6)
  const source = includeBody ? bodyFields.map(key => record[key]).find(item => typeof item === 'string' && item.trim()) : undefined
  const body = typeof source === 'string' ? { source: source.trim(), html: htmlTag.test(source) } : undefined
  const original = originalFields.map((key) => {
    const value = record[key]
    return typeof value === 'string' ? URL.parse(value) : null
  }).find(url => url && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password)?.href
  if (!cover && !avatar && !images.length && !videos.length && !body && !original) return undefined
  return { images, videos, ...(cover && { cover }), ...(avatar && { avatar }), ...(body && { body }), ...(original && { original }) }
}
