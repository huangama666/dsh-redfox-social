/** Browser account status shared by the Host and Client. */
import type { Branded } from '@deepseek-ai/dsh-brand'
import type { EditorialPostId, WechatDraftTheme } from './editorial-contract.ts'
import { STUDIO_ASSET_BYTES, STUDIO_VIDEO_BYTES, type StudioArtifactId, type StudioMediaType } from './studio-contract.ts'

/** Owner-only DSH route for managing browser sessions and opening official editors. */
export const PLATFORM_ACCOUNTS_PATH = '/api/redfox-social.platform-accounts'

/** Owner-only route for saving, filling, and removing creator passwords. */
export const PLATFORM_PASSWORDS_PATH = '/api/redfox-social.platform-passwords'

/** Maximum length for a password entered for an official creator site. */
export const PLATFORM_PASSWORD_LIMIT = 1_024

/** Creator platforms with independent browser profiles. */
export const PLATFORM_ACCOUNT_IDS = [
  'xiaohongshu', 'douyin', 'gongzhonghao', 'shipinhao', 'kuaishou', 'bilibili', 'jinritoutiao', 'weibo', 'zhihu', 'x', 'juejin',
] as const

/** Identifier of an allowed first-party creator platform. */
export type PlatformAccountId = typeof PLATFORM_ACCOUNT_IDS[number]

/** Session states shared by the sign-in status and creator data projections. */
export const platformAccountStates = ['empty', 'saved', 'open', 'verified', 'signInRequired', 'unverified'] as const

/** Owner operations on one platform's saved password. */
export type PlatformPasswordAction = { readonly action: 'save'; readonly platform: PlatformAccountId; readonly password: string }
  | { readonly action: 'remove' | 'fill'; readonly platform: PlatformAccountId }

/** Password state returned to the workbench without the stored value. */
export type PlatformPasswordResult = { readonly ok: true; readonly saved: readonly PlatformAccountId[] }
  | { readonly ok: false; readonly reason: 'invalid' | 'storage' | 'loginRequired' | 'busy' | 'offline' | 'session' }

/** Account state from the current browser or the last saved verification. */
export interface PlatformAccountStatus {
  readonly platform: PlatformAccountId
  readonly state: typeof platformAccountStates[number]
  readonly browserOpen: boolean
  /** A submitted Douyin draft is waiting for verification in the official browser. */
  readonly verificationPending?: true
  /** Active Douyin publication SMS controls and their ephemeral identity. */
  readonly verificationPrompt?: DouyinVerificationPrompt
  readonly verifiedAt?: number
  readonly name?: string
}

/** SMS controls visible on the original first-party submission tab. */
export interface DouyinVerificationPrompt {
  readonly id: string
  readonly canSend: boolean
  readonly canConfirm: boolean
}

/** One explicit action on the active publication's native verification dialog. */
export type DouyinVerificationAction = { readonly action: 'douyin-sms'; readonly id: string } & (
  { readonly operation: 'send' } | { readonly operation: 'confirm'; readonly code: string }
)

/** Draft transferred to a supported official composer for manual review. */
export interface ComposerDraft {
  readonly title: string
  readonly body: string
  /** Reviewed topic names, in the order shown by the workbench. */
  readonly topics?: readonly string[]
  /** Offline typography applied when creating a WeChat Official Accounts draft. */
  readonly wechatTheme?: WechatDraftTheme
  readonly wechatAuthor?: string
  readonly wechatSourceUrl?: string
  /** Local content-library files selected for official editor review. */
  readonly mediaAssets?: readonly StudioArtifactId[]
}

/** Maximum number of local images transferred in one X handoff. */
export const X_REVIEW_IMAGE_COUNT = 4

/** Check whether a library image fits the X handoff's file bounds.
 * @param mediaType - Media type detected by the content library.
 * @param bytes - File size in bytes.
 * @returns Whether the image is supported for review in X.
 */
export function isXReviewImage(mediaType: StudioMediaType, bytes: number): boolean {
  return (mediaType === 'image/png' || mediaType === 'image/jpeg') && bytes > 0 && bytes <= 5 * 1024 * 1024
}

/** Domestic platforms with dedicated plain-text editor handoff. */
export const domesticTextComposers = ['gongzhonghao', 'jinritoutiao', 'weibo'] as const

/** Supported domestic article or social-post editor. */
export type DomesticTextComposer = typeof domesticTextComposers[number]

/** Platforms whose official editors support filling a plain text draft. */
export const composerDraftPlatforms = ['zhihu', 'juejin', 'x', ...domesticTextComposers] as const

/** First-party domestic editors that accept local content-library files. */
export const domesticMediaComposers = ['xiaohongshu', 'douyin', 'kuaishou', 'bilibili', 'shipinhao'] as const

/** Maximum image count passed to the native article workflows. */
export const PLATFORM_ARTICLE_MEDIA_LIMIT = 12

/** Domestic editor with a file input supported by the handoff. */
export type DomesticMediaComposer = typeof domesticMediaComposers[number]

/** Maximum local file references accepted for a platform's imported draft.
 * @param platform - Selected first-party composer.
 * @returns File count limit, or zero for text-only handoff.
 */
export function composerMediaLimit(platform: PlatformAccountId): number {
  if (platform === 'x') return X_REVIEW_IMAGE_COUNT
  if (platform === 'xiaohongshu') return 9
  if (platform === 'jinritoutiao') return PLATFORM_ARTICLE_MEDIA_LIMIT
  return domesticMediaComposers.some(item => item === platform) ? 1 : 0
}

/** Check the format, size, and combination of files selected for one editor.
 * @param platform - Selected first-party composer.
 * @param files - Selected content-library files in draft order.
 * @returns Whether the complete selection can be transferred as one draft.
 */
export function supportsComposerMedia(
  platform: PlatformAccountId, files: readonly { readonly mediaType: StudioMediaType; readonly bytes: number }[],
): boolean {
  if (!files.length || files.length > composerMediaLimit(platform)) return false
  if (platform === 'jinritoutiao') {
    return files.every(file => (file.mediaType === 'image/png' || file.mediaType === 'image/jpeg'
      || file.mediaType === 'image/webp' || file.mediaType === 'image/gif') && file.bytes > 0 && file.bytes <= STUDIO_ASSET_BYTES)
  }
  if ((platform === 'x' || platform === 'xiaohongshu') && files.every(file => isXReviewImage(file.mediaType, file.bytes))) return true
  const [file] = files
  if (!file || files.length !== 1 || file.bytes <= 0) return false
  if (platform === 'kuaishou' && (file.mediaType === 'image/png' || file.mediaType === 'image/jpeg')) return file.bytes <= STUDIO_ASSET_BYTES
  return (file.mediaType === 'video/mp4' || file.mediaType === 'video/quicktime' || file.mediaType === 'video/webm')
    && file.bytes <= STUDIO_VIDEO_BYTES
}

/** Browser actions targeting one platform. */
export interface PlatformAccountAction {
  readonly action: 'open' | 'verify' | 'clear' | 'publish'
  readonly platform: PlatformAccountId
  readonly draft?: ComposerDraft
}

/** Owner requests targeting one platform session. */
export type PlatformAccountsRequest = PlatformAccountAction | DouyinVerificationAction

/** Browser failure reasons safe to report to the authenticated owner. */
export const platformAccountFailures = ['busy', 'browser', 'navigation', 'storage', 'invalid', 'offline', 'session'] as const

/** A failed operation against the dedicated browser or its profile. */
export type PlatformAccountFailure = typeof platformAccountFailures[number]

/** A complete safe account projection or a stable failure reason. */
export type PlatformAccountsResult = {
  readonly ok: true
  readonly accounts: readonly PlatformAccountStatus[]
  readonly prepared?: boolean
  /** Why the official editor was opened without all approved draft fields. */
  readonly preparationReason?: PlatformSubmissionBlockedReason
  /** Number of approved files handed to the platform's browser input. */
  readonly mediaSelected?: number
}
  | { readonly ok: false; readonly reason: PlatformAccountFailure }

/** Platforms with an explicit release action and a first-party receipt. */
export const directPublishPlatforms = ['x', 'zhihu', 'jinritoutiao', 'juejin', 'xiaohongshu', 'douyin', 'kuaishou', 'shipinhao'] as const

/** A platform whose official composer returns a submission receipt. */
export type DirectPublishPlatform = typeof directPublishPlatforms[number]

/** Article settings reviewed before Juejin publication. */
export interface JuejinArticleOptions {
  readonly category: string
  readonly tag: string
  readonly summary: string
}

/** Saved editorial revision that was explicitly confirmed for public submission. */
export type PlatformSubmissionRequest = {
  readonly action: 'submit'
  /** Stable UUID for this attempt. An existing attempt never submits a second time. */
  readonly attemptId: EditorialPostId
  /** Explicitly approved replacement of this exact, definitively rejected generation. */
  readonly retryId?: PublicationRetryId
} & (
  | { readonly platform: 'x'; readonly text: string; readonly mediaAssets: readonly StudioArtifactId[] }
  | { readonly platform: 'zhihu'; readonly draft: ComposerDraft }
  | { readonly platform: 'jinritoutiao'; readonly draft: ComposerDraft }
  | { readonly platform: 'juejin'; readonly draft: ComposerDraft; readonly options: JuejinArticleOptions }
  | { readonly platform: 'xiaohongshu' | 'douyin'; readonly draft: ComposerDraft }
  | { readonly platform: 'kuaishou' | 'shipinhao'; readonly draft: ComposerDraft }
)

/** Safe reasons from an operation that stopped before the public submission click. */
export const platformSubmissionBlockedReasons = [...platformAccountFailures, 'signInRequired', 'composer', 'media',
  'mediaInput', 'mediaProcessing', 'editorContent', 'editorSettings', 'releaseControl', 'readback', 'retryUnavailable',
  'bilibiliCategory', 'bilibiliDeclaration', 'bilibiliTags', 'bilibiliCover'] as const

/** A browser submission failure before the public click. */
export type PlatformSubmissionBlockedReason = typeof platformSubmissionBlockedReasons[number]

/** Reasons that can explain missing publication evidence after a request was dispatched. */
export const publicationUncertainReasons = ['receipt', 'transport', 'priorAttempt', 'verification'] as const

/** Missing publication evidence for a request that may already have reached the platform. */
export type PublicationUncertainReason = typeof publicationUncertainReasons[number]

/** Check a numeric rejection code from a matched first-party publication response.
 * @param value - The platform's structured status code.
 * @returns Whether the code can be returned without exposing a raw response.
 */
export function isPublicationRejectionCode(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value !== 0 && Math.abs(value) <= 999_999_999
}

/** Opaque identity of one definite first-party publication refusal. */
export type PublicationRetryId = Branded<'redfox-social.publication-retry'>

/** Check the syntax of a publication retry identity before reading or writing an attempt.
 * @param value - Untrusted wire or receipt value.
 * @returns Whether it identifies a possible rejected generation.
 */
export function isPublicationRetryId(value: unknown): value is PublicationRetryId {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

/** Outcome of a public submission through an official first-party composer. */
export type PlatformSubmissionResult = { readonly ok: true; readonly state: 'submitted'; readonly url: string }
  | { readonly ok: true; readonly state: 'accepted'; readonly id: string }
  | { readonly ok: false; readonly state: 'rejected'; readonly code: number; readonly retryId: PublicationRetryId }
  | { readonly ok: false; readonly state: 'uncertain'; readonly reason: PublicationUncertainReason }
  | { readonly ok: false; readonly state: 'blocked'; readonly reason: PlatformSubmissionBlockedReason }

/** Check a positive decimal identifier for a creator draft or submission.
 * @param value - Identifier from a platform response or saved record.
 * @returns Whether the identifier fits without numeric conversion.
 */
export function isDecimalArticleId(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9][0-9]{0,31}$/.test(value)
}

/** Platforms that acknowledge submission separately from public visibility. */
export type AcceptedSubmissionPlatform = 'jinritoutiao' | 'xiaohongshu' | 'douyin' | 'kuaishou' | 'shipinhao'

/** Identify a platform that returns a receipt before public visibility is established.
 * @param platform - Selected creator platform.
 * @returns Whether the platform stores a submission identifier.
 */
export function acceptsSubmissionId(platform: PlatformAccountId): platform is AcceptedSubmissionPlatform {
  return platform === 'jinritoutiao' || platform === 'xiaohongshu' || platform === 'douyin' || platform === 'kuaishou' || platform === 'shipinhao'
}

/** Validate the first-party ID carried by an acceptance receipt.
 * @param platform - Platform returning the receipt.
 * @param value - Serialized submission identifier.
 * @returns Whether the ID matches that platform's creator records.
 */
export function isAcceptedSubmissionId(platform: DirectPublishPlatform, value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (platform === 'xiaohongshu') return /^[0-9a-f]{24}$/i.test(value)
  if (platform === 'douyin') return /^[1-9][0-9]{0,23}$/.test(value)
  if (platform === 'kuaishou') return /^[A-Za-z0-9_-]{1,48}$/.test(value)
  if (platform === 'shipinhao') return /^[A-Za-z0-9_+=/.-]{1,256}$/.test(value)
  return platform === 'jinritoutiao' && isDecimalArticleId(value)
}

/** Recognize library images suitable for WeChat's draft upload.
 * @param files - Ordered selection, starting with the cover.
 * @returns Whether the cover and all inline assets are supported images.
 */
export function supportsWechatDraftMedia(files: readonly { readonly mediaType: StudioMediaType; readonly bytes: number }[]): boolean {
  return files.length > 0 && files.length <= PLATFORM_ARTICLE_MEDIA_LIMIT && files.every(file =>
    (file.mediaType === 'image/png' || file.mediaType === 'image/jpeg') && file.bytes > 0 && file.bytes <= STUDIO_ASSET_BYTES)
}

/** Validate the identifier of a Bilibili creator-center submission.
 * @param value - Identifier read from the platform or the workbench's record.
 * @returns Whether it is a BV identifier or a positive legacy archive identifier.
 */
export function isBilibiliSubmissionId(value: unknown): value is string {
  return typeof value === 'string' && /^(?:BV[A-Za-z0-9]{10}|av[1-9][0-9]{0,15})$/.test(value)
}

/** Validate a permanent first-party publication URL before recording a receipt.
 * @param platform - Platform selected for the submission.
 * @param value - URL from the browser or a stored receipt.
 * @returns Whether the value names a public work on the selected platform.
 */
export function isPlatformPostUrl(platform: DirectPublishPlatform, value: unknown): value is string {
  if (typeof value !== 'string') return false
  switch (platform) {
    case 'x': return /^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/status\/[1-9][0-9]*$/.test(value)
    case 'zhihu': return /^https:\/\/zhuanlan\.zhihu\.com\/p\/[1-9][0-9]*$/.test(value)
    case 'jinritoutiao': return /^https:\/\/www\.toutiao\.com\/(?:(?:article|w)\/[1-9][0-9]{0,23}\/?|a[1-9][0-9]{0,23}\/?)$/.test(value)
    case 'juejin': return /^https:\/\/juejin\.cn\/post\/[1-9][0-9]{0,31}$/.test(value)
    case 'xiaohongshu': return /^https:\/\/www\.xiaohongshu\.com\/(?:explore|discovery\/item)\/[a-fA-F0-9]{24}$/.test(value)
    case 'douyin': return /^https:\/\/www\.douyin\.com\/(?:video|note)\/[1-9][0-9]{0,23}$/.test(value)
    case 'kuaishou': return /^https:\/\/www\.kuaishou\.com\/(?:short-video|photo)\/[A-Za-z0-9_-]{1,48}$/.test(value)
    case 'shipinhao': return /^https:\/\/weixin\.qq\.com\/sph\/[A-Za-z0-9_-]{1,128}$/.test(value)
  }
}

/** Identify an allowed platform ID before using it in paths or browser actions.
 * @param value - Untrusted input.
 * @returns Whether the value identifies a managed creator platform.
 */
export function isPlatformAccountId(value: unknown): value is PlatformAccountId {
  return PLATFORM_ACCOUNT_IDS.some(platform => platform === value)
}
