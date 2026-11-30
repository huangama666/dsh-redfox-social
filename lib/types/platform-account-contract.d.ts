/** Browser account status shared by the Host and Client. */
import type { Branded } from '@deepseek-ai/dsh-brand';
import type { EditorialPostId, WechatDraftTheme } from './editorial-contract.ts';
import { type StudioArtifactId, type StudioMediaType } from './studio-contract.ts';
/** Owner-only DSH route for managing browser sessions and opening official editors. */
export declare const PLATFORM_ACCOUNTS_PATH = "/api/redfox-social.platform-accounts";
/** Owner-only route for saving, filling, and removing creator passwords. */
export declare const PLATFORM_PASSWORDS_PATH = "/api/redfox-social.platform-passwords";
/** Maximum length for a password entered for an official creator site. */
export declare const PLATFORM_PASSWORD_LIMIT = 1024;
/** Creator platforms with independent browser profiles. */
export declare const PLATFORM_ACCOUNT_IDS: readonly ["xiaohongshu", "douyin", "gongzhonghao", "shipinhao", "kuaishou", "bilibili", "jinritoutiao", "weibo", "zhihu", "x", "juejin"];
/** Identifier of an allowed first-party creator platform. */
export type PlatformAccountId = typeof PLATFORM_ACCOUNT_IDS[number];
/** Session states shared by the sign-in status and creator data projections. */
export declare const platformAccountStates: readonly ["empty", "saved", "open", "verified", "signInRequired", "unverified"];
/** Owner operations on one platform's saved password. */
export type PlatformPasswordAction = {
    readonly action: 'save';
    readonly platform: PlatformAccountId;
    readonly password: string;
} | {
    readonly action: 'remove' | 'fill';
    readonly platform: PlatformAccountId;
};
/** Password state returned to the workbench without the stored value. */
export type PlatformPasswordResult = {
    readonly ok: true;
    readonly saved: readonly PlatformAccountId[];
} | {
    readonly ok: false;
    readonly reason: 'invalid' | 'storage' | 'loginRequired' | 'busy' | 'offline' | 'session';
};
/** Account state from the current browser or the last saved verification. */
export interface PlatformAccountStatus {
    readonly platform: PlatformAccountId;
    readonly state: typeof platformAccountStates[number];
    readonly browserOpen: boolean;
    /** A submitted Douyin draft is waiting for verification in the official browser. */
    readonly verificationPending?: true;
    /** Active Douyin publication SMS controls and their ephemeral identity. */
    readonly verificationPrompt?: DouyinVerificationPrompt;
    readonly verifiedAt?: number;
    readonly name?: string;
}
/** SMS controls visible on the original first-party submission tab. */
export interface DouyinVerificationPrompt {
    readonly id: string;
    readonly canSend: boolean;
    readonly canConfirm: boolean;
}
/** One explicit action on the active publication's native verification dialog. */
export type DouyinVerificationAction = {
    readonly action: 'douyin-sms';
    readonly id: string;
} & ({
    readonly operation: 'send';
} | {
    readonly operation: 'confirm';
    readonly code: string;
});
/** Draft transferred to a supported official composer for manual review. */
export interface ComposerDraft {
    readonly title: string;
    readonly body: string;
    /** Reviewed topic names, in the order shown by the workbench. */
    readonly topics?: readonly string[];
    /** Offline typography applied when creating a WeChat Official Accounts draft. */
    readonly wechatTheme?: WechatDraftTheme;
    readonly wechatAuthor?: string;
    readonly wechatSourceUrl?: string;
    /** Local content-library files selected for official editor review. */
    readonly mediaAssets?: readonly StudioArtifactId[];
}
/** Maximum number of local images transferred in one X handoff. */
export declare const X_REVIEW_IMAGE_COUNT = 4;
/** Check whether a library image fits the X handoff's file bounds.
 * @param mediaType - Media type detected by the content library.
 * @param bytes - File size in bytes.
 * @returns Whether the image is supported for review in X.
 */
export declare function isXReviewImage(mediaType: StudioMediaType, bytes: number): boolean;
/** Domestic platforms with dedicated plain-text editor handoff. */
export declare const domesticTextComposers: readonly ["gongzhonghao", "jinritoutiao", "weibo"];
/** Supported domestic article or social-post editor. */
export type DomesticTextComposer = typeof domesticTextComposers[number];
/** Platforms whose official editors support filling a plain text draft. */
export declare const composerDraftPlatforms: readonly ["zhihu", "juejin", "x", "gongzhonghao", "jinritoutiao", "weibo"];
/** First-party domestic editors that accept local content-library files. */
export declare const domesticMediaComposers: readonly ["xiaohongshu", "douyin", "kuaishou", "bilibili", "shipinhao"];
/** Maximum image count passed to the native article workflows. */
export declare const PLATFORM_ARTICLE_MEDIA_LIMIT = 12;
/** Domestic editor with a file input supported by the handoff. */
export type DomesticMediaComposer = typeof domesticMediaComposers[number];
/** Maximum local file references accepted for a platform's imported draft.
 * @param platform - Selected first-party composer.
 * @returns File count limit, or zero for text-only handoff.
 */
export declare function composerMediaLimit(platform: PlatformAccountId): number;
/** Check the format, size, and combination of files selected for one editor.
 * @param platform - Selected first-party composer.
 * @param files - Selected content-library files in draft order.
 * @returns Whether the complete selection can be transferred as one draft.
 */
export declare function supportsComposerMedia(platform: PlatformAccountId, files: readonly {
    readonly mediaType: StudioMediaType;
    readonly bytes: number;
}[]): boolean;
/** Browser actions targeting one platform. */
export interface PlatformAccountAction {
    readonly action: 'open' | 'verify' | 'clear' | 'publish';
    readonly platform: PlatformAccountId;
    readonly draft?: ComposerDraft;
}
/** Owner requests targeting one platform session. */
export type PlatformAccountsRequest = PlatformAccountAction | DouyinVerificationAction;
/** Browser failure reasons safe to report to the authenticated owner. */
export declare const platformAccountFailures: readonly ["busy", "browser", "navigation", "storage", "invalid", "offline", "session"];
/** A failed operation against the dedicated browser or its profile. */
export type PlatformAccountFailure = typeof platformAccountFailures[number];
/** A complete safe account projection or a stable failure reason. */
export type PlatformAccountsResult = {
    readonly ok: true;
    readonly accounts: readonly PlatformAccountStatus[];
    readonly prepared?: boolean;
    /** Why the official editor was opened without all approved draft fields. */
    readonly preparationReason?: PlatformSubmissionBlockedReason;
    /** Number of approved files handed to the platform's browser input. */
    readonly mediaSelected?: number;
} | {
    readonly ok: false;
    readonly reason: PlatformAccountFailure;
};
/** Platforms with an explicit release action and a first-party receipt. */
export declare const directPublishPlatforms: readonly ["x", "zhihu", "jinritoutiao", "juejin", "xiaohongshu", "douyin", "kuaishou", "shipinhao"];
/** A platform whose official composer returns a submission receipt. */
export type DirectPublishPlatform = typeof directPublishPlatforms[number];
/** Article settings reviewed before Juejin publication. */
export interface JuejinArticleOptions {
    readonly category: string;
    readonly tag: string;
    readonly summary: string;
}
/** Saved editorial revision that was explicitly confirmed for public submission. */
export type PlatformSubmissionRequest = {
    readonly action: 'submit';
    /** Stable UUID for this attempt. An existing attempt never submits a second time. */
    readonly attemptId: EditorialPostId;
    /** Explicitly approved replacement of this exact, definitively rejected generation. */
    readonly retryId?: PublicationRetryId;
} & ({
    readonly platform: 'x';
    readonly text: string;
    readonly mediaAssets: readonly StudioArtifactId[];
} | {
    readonly platform: 'zhihu';
    readonly draft: ComposerDraft;
} | {
    readonly platform: 'jinritoutiao';
    readonly draft: ComposerDraft;
} | {
    readonly platform: 'juejin';
    readonly draft: ComposerDraft;
    readonly options: JuejinArticleOptions;
} | {
    readonly platform: 'xiaohongshu' | 'douyin';
    readonly draft: ComposerDraft;
} | {
    readonly platform: 'kuaishou' | 'shipinhao';
    readonly draft: ComposerDraft;
});
/** Safe reasons from an operation that stopped before the public submission click. */
export declare const platformSubmissionBlockedReasons: readonly ["busy", "browser", "navigation", "storage", "invalid", "offline", "session", "signInRequired", "composer", "media", "mediaInput", "mediaProcessing", "editorContent", "editorSettings", "releaseControl", "readback", "retryUnavailable", "bilibiliCategory", "bilibiliDeclaration", "bilibiliTags", "bilibiliCover"];
/** A browser submission failure before the public click. */
export type PlatformSubmissionBlockedReason = typeof platformSubmissionBlockedReasons[number];
/** Reasons that can explain missing publication evidence after a request was dispatched. */
export declare const publicationUncertainReasons: readonly ["receipt", "transport", "priorAttempt", "verification"];
/** Missing publication evidence for a request that may already have reached the platform. */
export type PublicationUncertainReason = typeof publicationUncertainReasons[number];
/** Check a numeric rejection code from a matched first-party publication response.
 * @param value - The platform's structured status code.
 * @returns Whether the code can be returned without exposing a raw response.
 */
export declare function isPublicationRejectionCode(value: unknown): value is number;
/** Opaque identity of one definite first-party publication refusal. */
export type PublicationRetryId = Branded<'redfox-social.publication-retry'>;
/** Check the syntax of a publication retry identity before reading or writing an attempt.
 * @param value - Untrusted wire or receipt value.
 * @returns Whether it identifies a possible rejected generation.
 */
export declare function isPublicationRetryId(value: unknown): value is PublicationRetryId;
/** Outcome of a public submission through an official first-party composer. */
export type PlatformSubmissionResult = {
    readonly ok: true;
    readonly state: 'submitted';
    readonly url: string;
} | {
    readonly ok: true;
    readonly state: 'accepted';
    readonly id: string;
} | {
    readonly ok: false;
    readonly state: 'rejected';
    readonly code: number;
    readonly retryId: PublicationRetryId;
} | {
    readonly ok: false;
    readonly state: 'uncertain';
    readonly reason: PublicationUncertainReason;
} | {
    readonly ok: false;
    readonly state: 'blocked';
    readonly reason: PlatformSubmissionBlockedReason;
};
/** Check a positive decimal identifier for a creator draft or submission.
 * @param value - Identifier from a platform response or saved record.
 * @returns Whether the identifier fits without numeric conversion.
 */
export declare function isDecimalArticleId(value: unknown): value is string;
/** Platforms that acknowledge submission separately from public visibility. */
export type AcceptedSubmissionPlatform = 'jinritoutiao' | 'xiaohongshu' | 'douyin' | 'kuaishou' | 'shipinhao';
/** Identify a platform that returns a receipt before public visibility is established.
 * @param platform - Selected creator platform.
 * @returns Whether the platform stores a submission identifier.
 */
export declare function acceptsSubmissionId(platform: PlatformAccountId): platform is AcceptedSubmissionPlatform;
/** Validate the first-party ID carried by an acceptance receipt.
 * @param platform - Platform returning the receipt.
 * @param value - Serialized submission identifier.
 * @returns Whether the ID matches that platform's creator records.
 */
export declare function isAcceptedSubmissionId(platform: DirectPublishPlatform, value: unknown): value is string;
/** Recognize library images suitable for WeChat's draft upload.
 * @param files - Ordered selection, starting with the cover.
 * @returns Whether the cover and all inline assets are supported images.
 */
export declare function supportsWechatDraftMedia(files: readonly {
    readonly mediaType: StudioMediaType;
    readonly bytes: number;
}[]): boolean;
/** Validate the identifier of a Bilibili creator-center submission.
 * @param value - Identifier read from the platform or the workbench's record.
 * @returns Whether it is a BV identifier or a positive legacy archive identifier.
 */
export declare function isBilibiliSubmissionId(value: unknown): value is string;
/** Validate a permanent first-party publication URL before recording a receipt.
 * @param platform - Platform selected for the submission.
 * @param value - URL from the browser or a stored receipt.
 * @returns Whether the value names a public work on the selected platform.
 */
export declare function isPlatformPostUrl(platform: DirectPublishPlatform, value: unknown): value is string;
/** Identify an allowed platform ID before using it in paths or browser actions.
 * @param value - Untrusted input.
 * @returns Whether the value identifies a managed creator platform.
 */
export declare function isPlatformAccountId(value: unknown): value is PlatformAccountId;
