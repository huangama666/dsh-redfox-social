/** Reply formats and official destinations for a reviewed platform draft. */
import { publicationTextFor, type EditorialPlatform, type PostFields } from './editorial-contract.ts'

/** Owner-only export route for the selected saved revision. */
export const MANUAL_PUBLICATION_PATH = '/api/redfox-social.editorial-manual-package'

/** Maximum combined media bytes in a manual publication ZIP. */
export const MANUAL_PACKAGE_MEDIA_BYTES = 2 * 1024 * 1024 * 1024

/** Official creator destinations included with a publication package. */
export const manualCreatorUrls = {
  xiaohongshu: 'https://creator.xiaohongshu.com/publish/publish?source=official',
  douyin: 'https://creator.douyin.com/creator-micro/content/upload',
  gongzhonghao: 'https://mp.weixin.qq.com',
  shipinhao: 'https://channels.weixin.qq.com/platform/post/create',
  kuaishou: 'https://cp.kuaishou.com/article/publish/video',
  bilibili: 'https://member.bilibili.com',
  jinritoutiao: 'https://mp.toutiao.com/profile_v4/graphic/publish',
  weibo: 'https://weibo.com',
  zhihu: 'https://zhuanlan.zhihu.com/write',
  x: 'https://x.com/compose/post',
  juejin: 'https://juejin.cn/editor/drafts/new?v=2',
} as const satisfies Record<EditorialPlatform, string>

/** ZIP, a standalone article, or owner-only validation and clipboard responses. */
export type ManualPublicationFormat = 'zip' | 'html' | 'clipboard' | 'check' | 'check-html'

/** Saved-revision, media, and connection errors presented by manual handoff. */
export type ManualPublicationFailure =
  'invalid' | 'conflict' | 'media' | 'imageMessageMedia' | 'tooLarge' | 'archiveTooLarge' | 'unavailable'

/** Resolve the values to review, copy, and export for a platform.
 * @param post - Validated editorial fields.
 * @param platform - Target platform with its own overrides.
 * @returns Effective fields, or undefined when there is no version or publishable content.
 */
export function manualPublicationContent(post: PostFields, platform: EditorialPlatform) {
  const variant = post.variants.find(item => item.platform === platform)
  if (!variant) return
  const { title, body, topics } = publicationTextFor(post, variant)
  const sourceBody = variant.body.trim() || post.body.trim()
  const mediaAssets = variant.mediaAssets ?? post.mediaAssets
  if (!title && !body && !mediaAssets.length && !post.media.length) return
  return { title, body, sourceBody, topics, mediaAssets, mediaLinks: post.media,
    wechatTheme: variant.wechatTheme ?? 'refined-blue', wechatKind: variant.wechatKind ?? 'article',
    ...(variant.wechatAuthor && { wechatAuthor: variant.wechatAuthor }),
    ...(variant.wechatSourceUrl && { wechatSourceUrl: variant.wechatSourceUrl }) }
}

/** Format topics as plain-text hashtags.
 * @param topics - Saved topic names.
 * @returns Plain text suitable for the post caption or topic picker.
 */
export function manualTopicText(topics: readonly string[]): string {
  return topics.map(topic => '#' + topic.replace(/\s+/gu, '')).join(' ')
}

/** Copy the reviewed body with each missing hashtag appended once.
 * @param content - Saved source text and selected topics.
 * @returns Plain text preserving source text and existing hashtags.
 */
export function manualBodyText(content: NonNullable<ReturnType<typeof manualPublicationContent>>): string {
  const source = content.sourceBody.replace(/https?:\/\/[^\s<>]+/gu, '')
  const seen = new Set<string>()
  const remaining = manualTopicText(content.topics).split(' ').filter(topic => {
    if (!topic || seen.has(topic.toLowerCase())) return false
    seen.add(topic.toLowerCase())
    const name = topic.slice(1).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
    return !new RegExp('[#＃]' + name + '(?![\\p{L}\\p{N}\\p{M}_])', 'iu').test(source)
  }).join(' ')
  return [content.sourceBody, remaining].filter(Boolean).join('\n\n')
}

/** Compose a copy-ready full draft with the reviewed title.
 * @param content - Reviewed platform title, body, and topics.
 * @returns Title and copy-ready body as plain text.
 */
export function manualFullText(content: NonNullable<ReturnType<typeof manualPublicationContent>>): string {
  return [content.title, manualBodyText(content)].filter(Boolean).join('\n\n')
}
