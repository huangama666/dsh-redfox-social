/** Editorial records and validation shared by the Host and workbench. */
import type { Branded } from '@deepseek-ai/dsh-brand'
import {
  acceptsSubmissionId, isAcceptedSubmissionId, isBilibiliSubmissionId, isDecimalArticleId, isPlatformPostUrl, X_REVIEW_IMAGE_COUNT,
  isPublicationRejectionCode, isPublicationRetryId, platformSubmissionBlockedReasons, publicationUncertainReasons,
  type ComposerDraft, type DirectPublishPlatform, type JuejinArticleOptions,
  type PublicationRetryId, type PublicationUncertainReason,
} from './platform-account-contract.ts'
import { isStudioId, STUDIO_POST_ATTACHMENTS, type StudioArtifactId } from './studio-contract.ts'
import { wechatInlineImages } from './wechat-markdown.ts'
import type { SocialAccountId } from './wire.ts'

/** Owner-only route for ideas and publication records. */
export const EDITORIAL_PATH = '/api/redfox-social.editorial'

/** Owner-only endpoint for handing a saved draft to its official editor and reading its result. */
export const EDITORIAL_HANDOFF_PATH = '/api/redfox-social.editorial-handoff'

/** Owner-only endpoints for saving articles in their creator draft boxes. */
export const EDITORIAL_PLATFORM_DRAFT_PATHS = {
  jinritoutiao: '/api/redfox-social.editorial-toutiao-draft', gongzhonghao: '/api/redfox-social.editorial-wechat-draft',
} as const

/** Platform with a draft-box write and a first-party draft identifier. */
export type PlatformDraftEditor = keyof typeof EDITORIAL_PLATFORM_DRAFT_PATHS

/** Offline style presets for WeChat Official Accounts drafts. */
export const wechatDraftThemes = ['refined-blue', 'ink', 'warm'] as const

/** Saved WeChat article style. */
export type WechatDraftTheme = typeof wechatDraftThemes[number]

/** WeChat Official Accounts content types supported by the local workbench. */
export const wechatDraftKinds = ['article', 'image'] as const

/** Save an article or prepare an ordered image message for manual publication. */
export type WechatDraftKind = typeof wechatDraftKinds[number]

/** Maximum stored WeChat byline length. */
export const wechatAuthorLimit = 16

/** A pending save or the draft identifier returned by the platform. */
export type PlatformDraft = { readonly state: 'pending'; readonly at: string }
  | { readonly state: 'saved'; readonly at: string; readonly id: string }

/** Result of a confirmed attempt to save in the platform editor. */
export type PlatformDraftResult = { readonly state: 'saved'; readonly id: string }
  | { readonly state: 'uncertain'; readonly reason?: PublicationUncertainReason }
  | { readonly state: 'blocked'; readonly reason: EditorialSubmissionBlockedReason }

/** Creator editors that expose a receipt after the owner submits a draft. */
export const publicationHandoffPlatforms = ['juejin', 'zhihu', 'bilibili', 'xiaohongshu'] as const

/** Official editor supported by tracked publication handoff. */
export type PublicationHandoffPlatform = typeof publicationHandoffPlatforms[number]

/** Current result of an explicitly opened handoff. */
export type PublicationHandoffResult =
  | { readonly state: 'idle' | 'waiting' | 'closed' }
  | { readonly state: 'rejected'; readonly code?: number; readonly retryId?: PublicationRetryId }
  | { readonly state: 'uncertain'; readonly reason?: PublicationUncertainReason }
  | { readonly state: 'accepted'; readonly id: string; readonly saved: boolean }
  | { readonly state: 'published'; readonly url: string; readonly saved: boolean }
  | { readonly state: 'blocked'; readonly reason: EditorialSubmissionBlockedReason }

/** Visible submission settings in a prepared Bilibili editor. */
export interface BilibiliReview {
  readonly category: string
  readonly declaration: string
  readonly tags: readonly string[]
}

/** Settings explicitly approved when the owner selects Bilibili in a publication batch.
 * @param topics - Ordered topics from the saved platform version.
 * @returns The default category and original declaration with the approved or fallback tags.
 */
export function bilibiliBatchSettings(topics: readonly string[]): BilibiliReview {
  return { category: '知识', declaration: '原创', tags: topics.length ? topics : ['日常'] }
}

/** Compare the saved consent with settings read from the official editor.
 * @param approved - Category, declaration, and ordered tags accepted by the owner.
 * @param candidate - Values reported by the official editor.
 * @returns Whether all settings match exactly as displayed.
 */
export function sameBilibiliSettings(approved: BilibiliReview, candidate: BilibiliReview): boolean {
  return approved.category === candidate.category && approved.declaration === candidate.declaration
    && approved.tags.length === candidate.tags.length && approved.tags.every((tag, index) => tag === candidate.tags[index])
}

/** Read the platform settings shown in the confirmation dialog.
 * @param value - The snapshot read from the official editor or returned by the owner route.
 * @returns The fields safe to display and compare, or undefined for incomplete settings.
 */
export function readBilibiliReview(value: unknown): BilibiliReview | undefined {
  const row = editorialObject(value)
  if (!row || typeof row.category !== 'string' || !row.category.trim() || row.category.length > 120
    || typeof row.declaration !== 'string' || !row.declaration.trim() || row.declaration.length > 120
    || !Array.isArray(row.tags) || row.tags.length < 1 || row.tags.length > 10) return
  const tags = row.tags.filter((tag: unknown): tag is string => typeof tag === 'string' && tag.trim().length > 0 && tag.length <= 120)
  if (tags.length !== row.tags.length) return
  return { category: row.category, declaration: row.declaration, tags }
}

/** Accept public work links from the selected platform only.
 * @param platform - Official editor that produced the work.
 * @param value - Candidate link from a browser or stored result.
 * @returns Whether the link names a public work on that platform.
 */
export function isPublicationHandoffUrl(platform: PublicationHandoffPlatform, value: unknown): value is string {
  if (typeof value !== 'string') return false
  switch (platform) {
    case 'juejin': return isPlatformPostUrl(platform, value)
    case 'zhihu': return /^https:\/\/zhuanlan\.zhihu\.com\/p\/[1-9][0-9]{0,31}$/.test(value)
    case 'bilibili': return /^https:\/\/www\.bilibili\.com\/video\/BV[A-Za-z0-9]{10}$/.test(value)
    case 'xiaohongshu': return isPlatformPostUrl(platform, value)
  }
}

/** Owner-only routes for the confirmed submission of a saved platform draft. */
export const EDITORIAL_SUBMIT_PATHS = {
  x: '/api/redfox-social.editorial-x', zhihu: '/api/redfox-social.editorial-zhihu',
  jinritoutiao: '/api/redfox-social.editorial-toutiao',
  juejin: '/api/redfox-social.editorial-juejin',
  xiaohongshu: '/api/redfox-social.editorial-xiaohongshu', douyin: '/api/redfox-social.editorial-douyin',
  kuaishou: '/api/redfox-social.editorial-kuaishou', shipinhao: '/api/redfox-social.editorial-channels',
} as const satisfies Readonly<Record<DirectPublishPlatform, string>>

/** Expected failures before a public submission could have been triggered. */
export const editorialSubmissionBlockedReasons = [...platformSubmissionBlockedReasons, 'conflict', 'unavailable',
  'disabled', 'sensitiveContent'] as const

/** An action the user can correct before requesting a public submission. */
export type EditorialSubmissionBlockedReason = typeof editorialSubmissionBlockedReasons[number]

/** One confirmed receipt, a possible submission, a platform decline, or an admission failure. */
export type EditorialSubmissionResult =
  | { readonly state: 'published'; readonly url: string; readonly saved: boolean }
  | { readonly state: 'accepted'; readonly id: string; readonly saved: boolean }
  | { readonly state: 'rejected'; readonly code: number; readonly retryId?: PublicationRetryId }
  | { readonly state: 'uncertain'; readonly reason?: PublicationUncertainReason }
  | { readonly state: 'blocked'; readonly reason: EditorialSubmissionBlockedReason }

/** Operations retained in the profile-local publication history. */
export const publicationDiagnosticActions = ['submit', 'retry', 'open', 'review', 'confirm', 'draft', 'observe'] as const

/** One user or browser operation associated with a publishing decision. */
export type PublicationDiagnosticAction = typeof publicationDiagnosticActions[number]

/** Safe outcome fields retained without editorial content or platform response bodies. */
export type PublicationDiagnosticOutcome = { readonly state: 'started' | 'waiting' | 'reviewed' | 'accepted' | 'published' | 'saved' | 'closed' }
  | { readonly state: 'blocked'; readonly reason: EditorialSubmissionBlockedReason }
  | { readonly state: 'uncertain'; readonly reason: PublicationUncertainReason }
  | { readonly state: 'rejected'; readonly code?: number; readonly retryId?: PublicationRetryId }

/** Date, draft revision, platform, and normalized outcome of a local publication operation. */
export interface PublicationDiagnostic {
  readonly platform: EditorialPlatform
  readonly revision: number
  readonly action: PublicationDiagnosticAction
  readonly at: number
  readonly outcome: PublicationDiagnosticOutcome
}

/** Retain only the documented diagnostics in an official or local outcome.
 * @param value - Untrusted response or local database object.
 * @returns A safe projection or undefined for an unrecognized value.
 */
export function readPublicationDiagnosticOutcome(value: unknown): PublicationDiagnosticOutcome | undefined {
  const row = editorialObject(value)
  if (!row) return
  const stage = row.state
  if (stage === 'started' || stage === 'waiting' || stage === 'reviewed' || stage === 'accepted' || stage === 'published'
    || stage === 'saved' || stage === 'closed') return { state: stage }
  if (stage === 'blocked') {
    const reason = editorialSubmissionBlockedReasons.find(reason => reason === row.reason)
    if (reason) return { state: 'blocked', reason }
  }
  if (stage === 'uncertain') {
    const reason = publicationUncertainReasons.find(reason => reason === row.reason) ?? 'receipt'
    return { state: 'uncertain', reason }
  }
  if (stage === 'rejected') return {
    state: 'rejected', ...(isPublicationRejectionCode(row.code) && { code: row.code }),
    ...(isPublicationRetryId(row.retryId) && { retryId: row.retryId }),
  }
}

/** Decode the exact diagnostic fields received from the profile Host.
 * @param value - Untrusted row from local storage or owner transport.
 * @returns A diagnostic entry with validated time, action, and outcome.
 */
export function readPublicationDiagnostic(value: unknown): PublicationDiagnostic | undefined {
  const row = editorialObject(value)
  const platform = editorialPlatforms.find(platform => platform === row?.platform)
  const action = publicationDiagnosticActions.find(action => action === row?.action)
  const outcome = readPublicationDiagnosticOutcome(row?.outcome)
  if (!row || !platform || !action || !outcome || typeof row.revision !== 'number' || !Number.isSafeInteger(row.revision)
    || row.revision < 1 || typeof row.at !== 'number' || !Number.isSafeInteger(row.at) || row.at < 0) return
  return { platform, revision: row.revision, action, at: row.at, outcome }
}

/** Platforms with creator workflows in the workbench. */
export const editorialPlatforms = [
  'xiaohongshu', 'douyin', 'gongzhonghao', 'shipinhao', 'kuaishou', 'bilibili', 'jinritoutiao', 'weibo', 'zhihu', 'x', 'juejin',
] as const

/** Platforms that may have independent versions of the same post. */
export type EditorialPlatform = typeof editorialPlatforms[number]

/** Text bounds enforced by the workbench's automated draft and submission paths. */
export const publicationTextLimits: Readonly<Partial<Record<EditorialPlatform, {
  readonly minTitle?: number
  readonly title?: number
  readonly body?: number
  readonly combined?: number
}>>> = {
  xiaohongshu: { title: 20, body: 1_000 },
  douyin: { title: 55, body: 55 },
  gongzhonghao: { title: 64, body: 20_000 },
  shipinhao: { combined: 1_000 },
  kuaishou: { title: 30, combined: 1_000 },
  bilibili: { title: 80, body: 2_000 },
  jinritoutiao: { minTitle: 2, title: 30, body: 10_000 },
  x: { combined: 280 },
  juejin: { title: 100, body: 20_000 },
}

/** Count title and body as they are joined for combined captions.
 * @param title - Effective title.
 * @param body - Effective body.
 * @returns The number of Unicode code points including the caption separator.
 */
export function publicationTextLength(title: string, body: string): number {
  return Array.from([title, body].filter(Boolean).join('\n\n')).length
}

/** Validate the character limits of a platform draft or submission.
 * @param platform - Selected platform.
 * @param title - Effective title.
 * @param body - Effective body.
 * @returns Whether the text fits the workbench's platform limits.
 */
export function fitsPublicationText(platform: EditorialPlatform, title: string, body: string): boolean {
  const limits = publicationTextLimits[platform]
  if (!limits) return true
  const titleLength = Array.from(title).length
  return titleLength >= (limits.minTitle ?? 0) && titleLength <= (limits.title ?? Infinity)
    && Array.from(body).length <= (limits.body ?? Infinity)
    && (limits.combined === undefined || publicationTextLength(title, body) <= limits.combined)
}

/** Idea stages ordered from capture through development. */
export const ideaStages = ['inbox', 'research', 'ready', 'archived'] as const

/** User-managed state of an editorial idea. */
export type IdeaStage = typeof ideaStages[number]

/** Identity of a plugin-local idea. */
export type IdeaId = Branded<'redfox-social.idea'>

/** Identity of a plugin-local post. */
export type EditorialPostId = Branded<'redfox-social.editorial-post'>

/** Optimistic revision and timestamps assigned by the profile store. */
export interface EditorialRecord<Id extends string> {
  readonly id: Id
  readonly revision: number
  readonly createdAt: number
  readonly updatedAt: number
}

/** Editable details on an idea card. */
export interface IdeaFields {
  readonly title: string
  readonly stage: IdeaStage
  readonly sourceUrl: string
  readonly notes: string
}

/** Persisted idea card. */
export type EditorialIdea = IdeaFields & EditorialRecord<IdeaId>

/** Local schedule and recorded platform outcome for one draft variant. */
export type Publication =
  | { readonly state: 'draft' }
  | { readonly state: 'scheduled'; readonly at: string }
  | { readonly state: 'submitted'; readonly at: string; readonly toutiaoId?: string; readonly bilibiliId?: string; readonly creatorPostId?: string }
  | { readonly state: 'reviewing' | 'rejected'; readonly at: string; readonly bilibiliId?: string }
  | { readonly state: 'published'; readonly at: string; readonly url: string }

/** One platform customization. Empty title or body inherits its shared value. */
export interface PostVariant {
  readonly platform: EditorialPlatform
  readonly accountId: SocialAccountId | ''
  readonly title: string
  readonly body: string
  readonly publication: Publication
  readonly platformDraft?: PlatformDraft
  readonly juejin?: JuejinArticleOptions
  /** Omit to inherit the shared topics. An empty list clears topics for this platform. */
  readonly topics?: readonly string[]
  /** Owner-selected local WeChat template. */
  readonly wechatTheme?: WechatDraftTheme
  /** Draft editor type, byline, and original link owned by this WeChat version. */
  readonly wechatKind?: WechatDraftKind
  readonly wechatAuthor?: string
  readonly wechatSourceUrl?: string
  /** Omit to use the shared media selection; an empty list removes it for this platform. */
  readonly mediaAssets?: readonly StudioArtifactId[]
}

/** Shared draft fields and each selected platform version. */
export interface PostFields {
  readonly title: string
  readonly body: string
  /** Topics shared by all versions that do not provide their own selection. */
  readonly topics?: readonly string[]
  readonly media: readonly string[]
  /** Shared image and video references to the content library. */
  readonly mediaAssets: readonly StudioArtifactId[]
  readonly ideaId: IdeaId | ''
  readonly variants: readonly PostVariant[]
}

/** Persisted editor draft with its current publication states. */
export type EditorialPost = PostFields & EditorialRecord<EditorialPostId>

/** Suggest a title from the first nonempty line of an untitled body.
 * @param body - Formatted or plain draft body.
 * @returns Up to 20 characters of visible title text.
 */
export function suggestedPublicationTitle(body: string): string {
  const title = body.split(/\r?\n/u).map(line => line.trim().replace(/^(?:#{1,6}\s+|>\s+|[-*+]\s+)/u, '').trim())
    .find(line => line.length > 0 && !/^(?:`{3,}|~{3,})/u.test(line))
  return title ? Array.from(title).slice(0, 20).join('') : ''
}

/** Resolve exact text and topics for the selected platform.
 * @param post - Shared title, body, and topics.
 * @param variant - Target version and optional overrides.
 * @returns Effective text, including hashtags on caption-based platforms, and the ordered topics.
 */
export function publicationTextFor(post: Pick<PostFields, 'title' | 'body' | 'topics'>, variant: PostVariant) {
  const source = variant.body.trim() || post.body.trim()
  const title = variant.title.trim() || post.title.trim() || suggestedPublicationTitle(source)
  const topics = variant.topics ?? post.topics ?? []
  const caption = variant.platform === 'douyin' || variant.platform === 'kuaishou' || variant.platform === 'shipinhao'
    || variant.platform === 'x' || variant.platform === 'weibo'
  const words = new Set(source.split(/\s+/u))
  const tags = caption ? topics.map(topic => '#' + topic.replace(/\s+/gu, '')).filter(tag => !words.has(tag)) : []
  const body = tags.length ? [source, tags.join(' ')].filter(Boolean).join('\n\n') : source
  return { title, body, topics }
}

/** Select the complete saved article eligible for a creator draft box.
 * @param post - Draft and selected platform variants.
 * @param platform - Target creator draft box.
 * @returns Text within the platform limits and its ordered library references.
 */
export function platformDraftContent(post: PostFields, platform: PlatformDraftEditor): DirectSubmissionDraft | undefined {
  const variant = post.variants.find(item => item.platform === platform)
  if (!variant || variant.platformDraft || (variant.publication.state !== 'draft' && variant.publication.state !== 'scheduled')) return
  if (platform === 'jinritoutiao') return directSubmissionDraft(post, platform)
  if (variant.wechatKind === 'image') return
  const { title, body } = publicationTextFor(post, variant)
  if (!title || !body || post.media.length || !fitsPublicationText(platform, title, body)) return
  const mediaAssets = [...new Set([...(variant.mediaAssets ?? post.mediaAssets), ...wechatInlineImages(body)])]
  if (!mediaAssets.length) return
  return { title, body, mediaAssets, wechatTheme: variant.wechatTheme ?? 'refined-blue',
    ...(variant.wechatAuthor && { wechatAuthor: variant.wechatAuthor }),
    ...(variant.wechatSourceUrl && { wechatSourceUrl: variant.wechatSourceUrl }) }
}

/** Resolve the saved text and media selection associated with a tracked handoff.
 * @param post - Validated local draft fields.
 * @param platform - Official creator editor.
 * @returns Text, content identity, and selected platform version before publication.
 */
export function publicationHandoffContent(post: PostFields, platform: PublicationHandoffPlatform) {
  const variant = post.variants.find(item => item.platform === platform)
  if (!variant || variant.publication.state === 'published') return
  const { title, body, topics } = publicationTextFor(post, variant)
  const assets = variant.mediaAssets ?? post.mediaAssets
  if (!title) return
  if (platform === 'bilibili') {
    if (assets.length !== 1 || post.media.length || !fitsPublicationText(platform, title, body)) return
  } else if (platform === 'xiaohongshu') {
    if (!directSubmissionDraft(post, platform)) return
  } else if (!body) return
  const snapshot = JSON.stringify([title, body, post.media, assets, variant.juejin, topics.length ? topics : undefined])
  const draft: ComposerDraft = { title, body, ...(topics.length && { topics }),
    ...((platform === 'bilibili' || platform === 'xiaohongshu') && { mediaAssets: assets }) }
  return { draft, snapshot, variant }
}

/** Reviewed text and ordered content-library images eligible for direct submission. */
export type DirectSubmissionDraft = ComposerDraft & {
  readonly mediaAssets: readonly StudioArtifactId[]
  readonly juejin?: JuejinArticleOptions
}

/** Fill absent Juejin options with visible defaults before review.
 * @param title - Effective article title.
 * @param body - Reviewed Markdown body.
 * @param topics - Draft topics in user order.
 * @param supplied - Optional fields entered by the owner.
 * @returns Options to show to the owner and select in the official editor.
 */
export function resolveJuejinArticleOptions(
  title: string, body: string, topics: readonly string[], supplied?: JuejinArticleOptions,
): JuejinArticleOptions {
  const excerpt = (title + '。' + body).replace(/[`*_#>]+/gu, '').replace(/\s+/gu, ' ').trim()
  const supplement = /\p{Script=Han}/u.test(excerpt)
    ? ' 本文整理相关背景、实际步骤和使用时需要注意的细节，供进一步阅读和交流。'
    : ' The article describes the context, practical steps, and points to consider when applying the approach.'
  const needed = Math.max(0, 50 - Array.from(excerpt).length)
  const summary = Array.from(excerpt + supplement.repeat(Math.ceil(needed / Array.from(supplement).length)))
    .slice(0, juejinOptionLimits.summary).join('')
  return {
    category: supplied?.category || '人工智能',
    tag: supplied?.tag || topics[0] || '人工智能',
    summary: supplied?.summary || summary,
  }
}

/** Resolve the exact draft eligible for direct public submission.
 * @param post - Validated draft and its platform media selections.
 * @param platform - Platform to submit to.
 * @returns Text and supported library references, or undefined if the official editor requires manual review.
 */
export function directSubmissionDraft(post: PostFields, platform: DirectPublishPlatform): DirectSubmissionDraft | undefined {
  const variant = post.variants.find(item => item.platform === platform)
  if (!variant || variant.publication.state === 'published' || post.media.length) return
  const { title, body, topics } = publicationTextFor(post, variant)
  const mediaAssets = variant.mediaAssets ?? post.mediaAssets
  const draft = { title, body, mediaAssets, ...(topics.length && { topics }) }
  if (!fitsPublicationText(platform, title, body)) return
  if (platform === 'juejin') {
    const details = resolveJuejinArticleOptions(title, body, topics, variant.juejin)
    if (title && body && mediaAssets.length === 0
      && details?.category && details.tag && Array.from(details.summary).length >= 50) return { ...draft, juejin: details }
    return
  }
  if (platform === 'jinritoutiao') {
    if (!variant.platformDraft && topics.length <= 5 && (body || mediaAssets.length)) {
      return draft
    }
    return
  }
  if (platform === 'xiaohongshu' || platform === 'douyin') {
    if (title && mediaAssets.length) {
      return draft
    }
    return
  }
  if (platform === 'kuaishou' || platform === 'shipinhao') {
    if (title && mediaAssets.length === 1 && (platform !== 'kuaishou' || topics.length <= 4)) return draft
    return
  }
  const valid = platform === 'x'
    ? mediaAssets.length <= X_REVIEW_IMAGE_COUNT
    : !!body && mediaAssets.length === 0
  if (title && valid) return draft
}

/** Compare the exact text and ordered image references shown during confirmation.
 * @param left - Current draft content.
 * @param right - Draft content previously reviewed or submitted.
 * @returns Whether the same text and attachments are selected in both.
 */
export function sameDirectSubmission(left: DirectSubmissionDraft | undefined, right: DirectSubmissionDraft): boolean {
  return left !== undefined && left.title === right.title && left.body === right.body
    && JSON.stringify(left.topics ?? []) === JSON.stringify(right.topics ?? [])
    && left.juejin?.category === right.juejin?.category && left.juejin?.tag === right.juejin?.tag && left.juejin?.summary === right.juejin?.summary
    && left.mediaAssets.length === right.mediaAssets.length && left.mediaAssets.every((id, index) => id === right.mediaAssets[index])
}

/** Complete profile-local editorial data refreshed after a write. */
export interface EditorialSnapshot {
  readonly ideas: readonly EditorialIdea[]
  readonly posts: readonly EditorialPost[]
  /** Opaque profile-specific scope for the browser's recovery buffer. */
  readonly draftStorageScope?: string
  /** Whether the profile allows the workbench to automate actions in creator browsers. */
  readonly automaticPublishing?: boolean
}

/** Expected workbench errors. Conflicts leave the saved revision intact. */
export type EditorialFailure = 'invalid' | 'conflict' | 'storage' | 'session' | 'offline'

/** Owner-only editorial route result. */
export type EditorialResult =
  | { readonly ok: true; readonly snapshot: EditorialSnapshot; readonly changedId?: string }
  | { readonly ok: false; readonly reason: EditorialFailure }

/** Payload sizes and text counters used in the profile editor. */
export const editorialLimits = { title: 160, notes: 8_000, body: 24_000, link: 2_048, media: STUDIO_POST_ATTACHMENTS }

/** Bounds for owner-entered topic names before applying a platform's smaller limit. */
export const editorialTopicLimits = { count: 10, name: 40 }

/** Normalize a bounded, ordered list of owner-entered topic names.
 * @param value - Untrusted saved JSON or topic input split into names.
 * @returns Distinct topic names, or undefined for an invalid list.
 */
export function readPublicationTopics(value: unknown): readonly string[] | undefined {
  if (!Array.isArray(value) || value.length > editorialTopicLimits.count) return
  const topics = new Set<string>()
  for (const item of value) {
    if (typeof item !== 'string' || item.length > editorialTopicLimits.name * 3) return
    const name = item.trim().replace(/^[#＃]+/u, '').trim()
    if (!name || Array.from(name).length > editorialTopicLimits.name || /[#＃,，\p{Cc}\p{Cf}]/u.test(name)) return
    topics.add(name)
  }
  return [...topics]
}

/** Bounds for Juejin category, tag, and summary inputs. */
export const juejinOptionLimits = { category: 40, tag: 50, summary: 100 }

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

/** Treat an external object as named fields after checking its container.
 * @param value - JSON value.
 * @returns Fields of a JSON object.
 */
export function editorialObject(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Readonly<Record<string, unknown>> : undefined
}

/** Check a persisted editorial record ID received as JSON.
 * @param value - Serialized record ID.
 * @returns Whether the value has the expected UUID syntax.
 */
export function isEditorialId(value: unknown): value is string {
  return typeof value === 'string' && idPattern.test(value)
}

function normalizedText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string' || value.length > max) return undefined
  return value.trim()
}

function memberOf<T extends string>(values: readonly T[], input: unknown): T | undefined {
  return values.find(value => value === input)
}

function httpsUrl(value: unknown): string | undefined {
  const raw = normalizedText(value, editorialLimits.link)
  if (!raw) return raw
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' && !url.username && !url.password && url.href.length <= editorialLimits.link
      ? url.href : undefined
  } catch (error) {
    if (error instanceof TypeError) return undefined
    throw error
  }
}

function timestamp(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length !== 24) return undefined
  const date = new Date(value)
  if (Number.isFinite(date.valueOf()) && date.toISOString() === value) return value
}

/** Validate and normalize the editable fields of an idea.
 * @param value - Fields received from the browser or profile database.
 * @returns Valid fields, or undefined for a malformed idea.
 */
export function readIdeaFields(value: unknown): IdeaFields | undefined {
  const row = editorialObject(value)
  const title = normalizedText(row?.title, editorialLimits.title)
  const stage = memberOf(ideaStages, row?.stage)
  const sourceUrl = httpsUrl(row?.sourceUrl)
  const notes = normalizedText(row?.notes, editorialLimits.notes)
  if (title && stage && sourceUrl !== undefined && notes !== undefined) return { title, stage, sourceUrl, notes }
}

function readPublication(value: unknown, platform: EditorialPlatform | undefined): Publication | undefined {
  const row = editorialObject(value)
  if (row?.state === 'draft') return { state: 'draft' }
  const at = timestamp(row?.at)
  if (!at) return undefined
  if (row?.state === 'scheduled') return { state: 'scheduled', at }
  if (row?.state === 'submitted' || row?.state === 'reviewing' || row?.state === 'rejected') {
    const bilibiliId = platform === 'bilibili' && isBilibiliSubmissionId(row.bilibiliId) ? row.bilibiliId : undefined
    if (row.bilibiliId !== undefined && !bilibiliId) return
    const status = { at, ...(bilibiliId && { bilibiliId }) }
    if (row.state !== 'submitted') return { state: row.state, ...status }
    if (row.creatorPostId !== undefined) {
      if (platform === undefined || !acceptsSubmissionId(platform) || platform === 'jinritoutiao' || row.toutiaoId !== undefined
        || !isAcceptedSubmissionId(platform, row.creatorPostId)) return
      return { state: 'submitted', ...status, creatorPostId: row.creatorPostId }
    }
    if (row.toutiaoId === undefined) return { state: 'submitted', ...status }
    if (platform === 'jinritoutiao' && isDecimalArticleId(row.toutiaoId)) return { state: 'submitted', ...status, toutiaoId: row.toutiaoId }
    return
  }
  const url = httpsUrl(row?.url)
  if (row?.state === 'published' && url) return { state: 'published', at, url }
}

function readPlatformDraft(value: unknown): PlatformDraft | undefined {
  const row = editorialObject(value)
  const at = timestamp(row?.at)
  if (at && row?.state === 'pending') return { state: 'pending', at }
  if (at && row?.state === 'saved' && isDecimalArticleId(row.id)) return { state: 'saved', at, id: row.id }
}

/** Read a bounded selection of image or video identities from JSON.
 * @param value - Serialized content-library identifiers.
 * @returns Unique identifiers, or undefined for invalid input.
 */
export function readPostMediaAssets(value: unknown): readonly StudioArtifactId[] | undefined {
  if (!Array.isArray(value) || value.length > editorialLimits.media || !value.every(isStudioId)) return
  return [...new Set(value)].map(id => id as StudioArtifactId)
}

function readVariant(value: unknown): PostVariant | undefined {
  const row = editorialObject(value)
  const platform = memberOf(editorialPlatforms, row?.platform)
  const accountId = row?.accountId
  const title = normalizedText(row?.title, editorialLimits.title)
  const body = normalizedText(row?.body, editorialLimits.body)
  const publication = readPublication(row?.publication, platform)
  const savedDraft = row?.platformDraft !== undefined ? row.platformDraft : platform === 'jinritoutiao' ? row?.toutiaoDraft : undefined
  const platformDraft = platform === 'jinritoutiao' || platform === 'gongzhonghao' ? readPlatformDraft(savedDraft) : undefined
  if (savedDraft !== undefined && !platformDraft) return
  const mediaAssets = row?.mediaAssets === undefined ? undefined : readPostMediaAssets(row.mediaAssets)
  if (row?.mediaAssets !== undefined && !mediaAssets) return
  const topics = row?.topics === undefined ? undefined : readPublicationTopics(row.topics)
  if (row?.topics !== undefined && !topics) return
  const wechatTheme = wechatDraftThemes.find(theme => theme === row?.wechatTheme)
  if (row?.wechatTheme !== undefined && (platform !== 'gongzhonghao' || !wechatTheme)) return
  const wechatKind = memberOf(wechatDraftKinds, row?.wechatKind)
  const wechatAuthor = normalizedText(row?.wechatAuthor, wechatAuthorLimit)
  const wechatSourceUrl = httpsUrl(row?.wechatSourceUrl)
  if ((row?.wechatKind !== undefined && (platform !== 'gongzhonghao' || !wechatKind))
    || (row?.wechatAuthor !== undefined && (platform !== 'gongzhonghao' || wechatAuthor === undefined || /\p{Cc}/u.test(wechatAuthor)))
    || (row?.wechatSourceUrl !== undefined && (platform !== 'gongzhonghao' || wechatSourceUrl === undefined))) return
  let juejin: JuejinArticleOptions | undefined
  if (row?.juejin !== undefined) {
    if (platform !== 'juejin') return
    const fields = editorialObject(row.juejin)
    const category = normalizedText(fields?.category, juejinOptionLimits.category)
    const tag = normalizedText(fields?.tag, juejinOptionLimits.tag)
    const summary = normalizedText(fields?.summary, juejinOptionLimits.summary)
    if (category === undefined || tag === undefined || summary === undefined) return
    juejin = { category, tag, summary }
  }
  if (platform && (accountId === '' || isEditorialId(accountId)) && title !== undefined && body !== undefined && publication) {
    return { platform, accountId: accountId as SocialAccountId | '', title, body, publication,
      ...(platformDraft && { platformDraft }),
      ...(juejin && { juejin }),
      ...(topics !== undefined && { topics }),
      ...(wechatTheme && { wechatTheme }),
      ...(wechatKind && { wechatKind }),
      ...(wechatAuthor && { wechatAuthor }),
      ...(wechatSourceUrl && { wechatSourceUrl }),
      ...(mediaAssets !== undefined && { mediaAssets }) }
  }
}

/** Validate a draft, its linked media and library selections, and its unique platform customizations.
 * @param value - Fields received from the browser or profile database.
 * @returns Normalized fields, or undefined for invalid media or targets.
 */
export function readPostFields(value: unknown): PostFields | undefined {
  const row = editorialObject(value)
  if (!row) return undefined
  const title = normalizedText(row.title, editorialLimits.title)
  const body = normalizedText(row.body, editorialLimits.body)
  const ideaId = row.ideaId
  if (!title || body === undefined || (ideaId !== '' && !isEditorialId(ideaId))) return undefined
  if (!Array.isArray(row.media) || row.media.length > editorialLimits.media
    || !Array.isArray(row.variants) || row.variants.length > editorialPlatforms.length) return undefined
  const media = row.media.map(httpsUrl)
  if (!media.every((url): url is string => !!url)) return undefined
  const links = [...new Set(media)]
  const mediaAssets = row.mediaAssets === undefined ? [] : readPostMediaAssets(row.mediaAssets)
  const topics = row.topics === undefined ? undefined : readPublicationTopics(row.topics)
  if (row.topics !== undefined && !topics) return undefined
  if (!mediaAssets || mediaAssets.length + links.length > editorialLimits.media) return undefined
  const variants = row.variants.map(readVariant)
  if (!variants.every((variant): variant is PostVariant => variant !== undefined)
    || new Set(variants.map(variant => variant.platform)).size !== variants.length) {
    return undefined
  }
  for (const variant of variants) {
    const mediaCount = links.length + (variant.mediaAssets ?? mediaAssets).length
    if (mediaCount > editorialLimits.media || (variant.publication.state === 'scheduled' && !variant.body && !body && !mediaCount)) {
      return undefined
    }
  }
  return { title, body, ...(topics?.length && { topics }), media: links, mediaAssets, ideaId: ideaId as IdeaId | '', variants }
}

function recordMeta<Id extends string>(row: Readonly<Record<string, unknown>>): EditorialRecord<Id> | undefined {
  if (isEditorialId(row.id) && typeof row.revision === 'number' && Number.isSafeInteger(row.revision) && row.revision > 0
    && typeof row.createdAt === 'number' && Number.isSafeInteger(row.createdAt)
    && typeof row.updatedAt === 'number' && Number.isSafeInteger(row.updatedAt)) {
    return { id: row.id as Id, revision: row.revision, createdAt: row.createdAt, updatedAt: row.updatedAt }
  }
}

function collection<Id extends string, T>(
  input: unknown, readFields: (value: unknown) => T | undefined,
): readonly (EditorialRecord<Id> & T)[] | undefined {
  if (!Array.isArray(input)) return undefined
  const rows: (EditorialRecord<Id> & T)[] = []
  for (const value of input) {
    const row = editorialObject(value)
    if (!row) return undefined
    const meta = recordMeta<Id>(row)
    const fields = readFields(row)
    if (!meta || !fields) return undefined
    rows.push({ ...meta, ...fields })
  }
  return rows
}

/** Parse a workbench snapshot from the same-origin transport.
 * @param value - Decoded response payload.
 * @returns Snapshot after validating all stored entries.
 */
export function readEditorialSnapshot(value: unknown): EditorialSnapshot | undefined {
  const row = editorialObject(value)
  const ideas = collection<IdeaId, IdeaFields>(row?.ideas, readIdeaFields)
  const posts = collection<EditorialPostId, PostFields>(row?.posts, readPostFields)
  const scope = row?.draftStorageScope
  const automaticPublishing = row?.automaticPublishing
  if (scope !== undefined && (typeof scope !== 'string' || !/^[a-f0-9]{64}$/.test(scope))) return
  if (automaticPublishing !== undefined && typeof automaticPublishing !== 'boolean') return
  if (ideas && posts) return { ideas, posts, ...(scope !== undefined && { draftStorageScope: scope }),
    ...(automaticPublishing !== undefined && { automaticPublishing }) }
}
