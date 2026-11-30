/** Editorial records and validation shared by the Host and workbench. */
import type { Branded } from '@deepseek-ai/dsh-brand';
import { type ComposerDraft, type DirectPublishPlatform, type JuejinArticleOptions, type PublicationRetryId, type PublicationUncertainReason } from './platform-account-contract.ts';
import { type StudioArtifactId } from './studio-contract.ts';
import type { SocialAccountId } from './wire.ts';
/** Owner-only route for ideas and publication records. */
export declare const EDITORIAL_PATH = "/api/redfox-social.editorial";
/** Owner-only endpoint for handing a saved draft to its official editor and reading its result. */
export declare const EDITORIAL_HANDOFF_PATH = "/api/redfox-social.editorial-handoff";
/** Owner-only endpoints for saving articles in their creator draft boxes. */
export declare const EDITORIAL_PLATFORM_DRAFT_PATHS: {
    readonly jinritoutiao: "/api/redfox-social.editorial-toutiao-draft";
    readonly gongzhonghao: "/api/redfox-social.editorial-wechat-draft";
};
/** Platform with a draft-box write and a first-party draft identifier. */
export type PlatformDraftEditor = keyof typeof EDITORIAL_PLATFORM_DRAFT_PATHS;
/** Offline style presets for WeChat Official Accounts drafts. */
export declare const wechatDraftThemes: readonly ["refined-blue", "ink", "warm"];
/** Saved WeChat article style. */
export type WechatDraftTheme = typeof wechatDraftThemes[number];
/** WeChat Official Accounts content types supported by the local workbench. */
export declare const wechatDraftKinds: readonly ["article", "image"];
/** Save an article or prepare an ordered image message for manual publication. */
export type WechatDraftKind = typeof wechatDraftKinds[number];
/** Maximum stored WeChat byline length. */
export declare const wechatAuthorLimit = 16;
/** A pending save or the draft identifier returned by the platform. */
export type PlatformDraft = {
    readonly state: 'pending';
    readonly at: string;
} | {
    readonly state: 'saved';
    readonly at: string;
    readonly id: string;
};
/** Result of a confirmed attempt to save in the platform editor. */
export type PlatformDraftResult = {
    readonly state: 'saved';
    readonly id: string;
} | {
    readonly state: 'uncertain';
    readonly reason?: PublicationUncertainReason;
} | {
    readonly state: 'blocked';
    readonly reason: EditorialSubmissionBlockedReason;
};
/** Creator editors that expose a receipt after the owner submits a draft. */
export declare const publicationHandoffPlatforms: readonly ["juejin", "zhihu", "bilibili", "xiaohongshu"];
/** Official editor supported by tracked publication handoff. */
export type PublicationHandoffPlatform = typeof publicationHandoffPlatforms[number];
/** Current result of an explicitly opened handoff. */
export type PublicationHandoffResult = {
    readonly state: 'idle' | 'waiting' | 'closed';
} | {
    readonly state: 'rejected';
    readonly code?: number;
    readonly retryId?: PublicationRetryId;
} | {
    readonly state: 'uncertain';
    readonly reason?: PublicationUncertainReason;
} | {
    readonly state: 'accepted';
    readonly id: string;
    readonly saved: boolean;
} | {
    readonly state: 'published';
    readonly url: string;
    readonly saved: boolean;
} | {
    readonly state: 'blocked';
    readonly reason: EditorialSubmissionBlockedReason;
};
/** Visible submission settings in a prepared Bilibili editor. */
export interface BilibiliReview {
    readonly category: string;
    readonly declaration: string;
    readonly tags: readonly string[];
}
/** Settings explicitly approved when the owner selects Bilibili in a publication batch.
 * @param topics - Ordered topics from the saved platform version.
 * @returns The default category and original declaration with the approved or fallback tags.
 */
export declare function bilibiliBatchSettings(topics: readonly string[]): BilibiliReview;
/** Compare the saved consent with settings read from the official editor.
 * @param approved - Category, declaration, and ordered tags accepted by the owner.
 * @param candidate - Values reported by the official editor.
 * @returns Whether all settings match exactly as displayed.
 */
export declare function sameBilibiliSettings(approved: BilibiliReview, candidate: BilibiliReview): boolean;
/** Read the platform settings shown in the confirmation dialog.
 * @param value - The snapshot read from the official editor or returned by the owner route.
 * @returns The fields safe to display and compare, or undefined for incomplete settings.
 */
export declare function readBilibiliReview(value: unknown): BilibiliReview | undefined;
/** Accept public work links from the selected platform only.
 * @param platform - Official editor that produced the work.
 * @param value - Candidate link from a browser or stored result.
 * @returns Whether the link names a public work on that platform.
 */
export declare function isPublicationHandoffUrl(platform: PublicationHandoffPlatform, value: unknown): value is string;
/** Owner-only routes for the confirmed submission of a saved platform draft. */
export declare const EDITORIAL_SUBMIT_PATHS: {
    readonly x: "/api/redfox-social.editorial-x";
    readonly zhihu: "/api/redfox-social.editorial-zhihu";
    readonly jinritoutiao: "/api/redfox-social.editorial-toutiao";
    readonly juejin: "/api/redfox-social.editorial-juejin";
    readonly xiaohongshu: "/api/redfox-social.editorial-xiaohongshu";
    readonly douyin: "/api/redfox-social.editorial-douyin";
    readonly kuaishou: "/api/redfox-social.editorial-kuaishou";
    readonly shipinhao: "/api/redfox-social.editorial-channels";
};
/** Expected failures before a public submission could have been triggered. */
export declare const editorialSubmissionBlockedReasons: readonly ["busy", "browser", "navigation", "storage", "invalid", "offline", "session", "signInRequired", "composer", "media", "mediaInput", "mediaProcessing", "editorContent", "editorSettings", "releaseControl", "readback", "retryUnavailable", "bilibiliCategory", "bilibiliDeclaration", "bilibiliTags", "bilibiliCover", "conflict", "unavailable", "disabled", "sensitiveContent"];
/** An action the user can correct before requesting a public submission. */
export type EditorialSubmissionBlockedReason = typeof editorialSubmissionBlockedReasons[number];
/** One confirmed receipt, a possible submission, a platform decline, or an admission failure. */
export type EditorialSubmissionResult = {
    readonly state: 'published';
    readonly url: string;
    readonly saved: boolean;
} | {
    readonly state: 'accepted';
    readonly id: string;
    readonly saved: boolean;
} | {
    readonly state: 'rejected';
    readonly code: number;
    readonly retryId?: PublicationRetryId;
} | {
    readonly state: 'uncertain';
    readonly reason?: PublicationUncertainReason;
} | {
    readonly state: 'blocked';
    readonly reason: EditorialSubmissionBlockedReason;
};
/** Operations retained in the profile-local publication history. */
export declare const publicationDiagnosticActions: readonly ["submit", "retry", "open", "review", "confirm", "draft", "observe"];
/** One user or browser operation associated with a publishing decision. */
export type PublicationDiagnosticAction = typeof publicationDiagnosticActions[number];
/** Safe outcome fields retained without editorial content or platform response bodies. */
export type PublicationDiagnosticOutcome = {
    readonly state: 'started' | 'waiting' | 'reviewed' | 'accepted' | 'published' | 'saved' | 'closed';
} | {
    readonly state: 'blocked';
    readonly reason: EditorialSubmissionBlockedReason;
} | {
    readonly state: 'uncertain';
    readonly reason: PublicationUncertainReason;
} | {
    readonly state: 'rejected';
    readonly code?: number;
    readonly retryId?: PublicationRetryId;
};
/** Date, draft revision, platform, and normalized outcome of a local publication operation. */
export interface PublicationDiagnostic {
    readonly platform: EditorialPlatform;
    readonly revision: number;
    readonly action: PublicationDiagnosticAction;
    readonly at: number;
    readonly outcome: PublicationDiagnosticOutcome;
}
/** Retain only the documented diagnostics in an official or local outcome.
 * @param value - Untrusted response or local database object.
 * @returns A safe projection or undefined for an unrecognized value.
 */
export declare function readPublicationDiagnosticOutcome(value: unknown): PublicationDiagnosticOutcome | undefined;
/** Decode the exact diagnostic fields received from the profile Host.
 * @param value - Untrusted row from local storage or owner transport.
 * @returns A diagnostic entry with validated time, action, and outcome.
 */
export declare function readPublicationDiagnostic(value: unknown): PublicationDiagnostic | undefined;
/** Platforms with creator workflows in the workbench. */
export declare const editorialPlatforms: readonly ["xiaohongshu", "douyin", "gongzhonghao", "shipinhao", "kuaishou", "bilibili", "jinritoutiao", "weibo", "zhihu", "x", "juejin"];
/** Platforms that may have independent versions of the same post. */
export type EditorialPlatform = typeof editorialPlatforms[number];
/** Text bounds enforced by the workbench's automated draft and submission paths. */
export declare const publicationTextLimits: Readonly<Partial<Record<EditorialPlatform, {
    readonly minTitle?: number;
    readonly title?: number;
    readonly body?: number;
    readonly combined?: number;
}>>>;
/** Count title and body as they are joined for combined captions.
 * @param title - Effective title.
 * @param body - Effective body.
 * @returns The number of Unicode code points including the caption separator.
 */
export declare function publicationTextLength(title: string, body: string): number;
/** Validate the character limits of a platform draft or submission.
 * @param platform - Selected platform.
 * @param title - Effective title.
 * @param body - Effective body.
 * @returns Whether the text fits the workbench's platform limits.
 */
export declare function fitsPublicationText(platform: EditorialPlatform, title: string, body: string): boolean;
/** Idea stages ordered from capture through development. */
export declare const ideaStages: readonly ["inbox", "research", "ready", "archived"];
/** User-managed state of an editorial idea. */
export type IdeaStage = typeof ideaStages[number];
/** Identity of a plugin-local idea. */
export type IdeaId = Branded<'redfox-social.idea'>;
/** Identity of a plugin-local post. */
export type EditorialPostId = Branded<'redfox-social.editorial-post'>;
/** Optimistic revision and timestamps assigned by the profile store. */
export interface EditorialRecord<Id extends string> {
    readonly id: Id;
    readonly revision: number;
    readonly createdAt: number;
    readonly updatedAt: number;
}
/** Editable details on an idea card. */
export interface IdeaFields {
    readonly title: string;
    readonly stage: IdeaStage;
    readonly sourceUrl: string;
    readonly notes: string;
}
/** Persisted idea card. */
export type EditorialIdea = IdeaFields & EditorialRecord<IdeaId>;
/** Local schedule and recorded platform outcome for one draft variant. */
export type Publication = {
    readonly state: 'draft';
} | {
    readonly state: 'scheduled';
    readonly at: string;
} | {
    readonly state: 'submitted';
    readonly at: string;
    readonly toutiaoId?: string;
    readonly bilibiliId?: string;
    readonly creatorPostId?: string;
} | {
    readonly state: 'reviewing' | 'rejected';
    readonly at: string;
    readonly bilibiliId?: string;
} | {
    readonly state: 'published';
    readonly at: string;
    readonly url: string;
};
/** One platform customization. Empty title or body inherits its shared value. */
export interface PostVariant {
    readonly platform: EditorialPlatform;
    readonly accountId: SocialAccountId | '';
    readonly title: string;
    readonly body: string;
    readonly publication: Publication;
    readonly platformDraft?: PlatformDraft;
    readonly juejin?: JuejinArticleOptions;
    /** Omit to inherit the shared topics. An empty list clears topics for this platform. */
    readonly topics?: readonly string[];
    /** Owner-selected local WeChat template. */
    readonly wechatTheme?: WechatDraftTheme;
    /** Draft editor type, byline, and original link owned by this WeChat version. */
    readonly wechatKind?: WechatDraftKind;
    readonly wechatAuthor?: string;
    readonly wechatSourceUrl?: string;
    /** Omit to use the shared media selection; an empty list removes it for this platform. */
    readonly mediaAssets?: readonly StudioArtifactId[];
}
/** Shared draft fields and each selected platform version. */
export interface PostFields {
    readonly title: string;
    readonly body: string;
    /** Topics shared by all versions that do not provide their own selection. */
    readonly topics?: readonly string[];
    readonly media: readonly string[];
    /** Shared image and video references to the content library. */
    readonly mediaAssets: readonly StudioArtifactId[];
    readonly ideaId: IdeaId | '';
    readonly variants: readonly PostVariant[];
}
/** Persisted editor draft with its current publication states. */
export type EditorialPost = PostFields & EditorialRecord<EditorialPostId>;
/** Suggest a title from the first nonempty line of an untitled body.
 * @param body - Formatted or plain draft body.
 * @returns Up to 20 characters of visible title text.
 */
export declare function suggestedPublicationTitle(body: string): string;
/** Resolve exact text and topics for the selected platform.
 * @param post - Shared title, body, and topics.
 * @param variant - Target version and optional overrides.
 * @returns Effective text, including hashtags on caption-based platforms, and the ordered topics.
 */
export declare function publicationTextFor(post: Pick<PostFields, 'title' | 'body' | 'topics'>, variant: PostVariant): {
    title: string;
    body: string;
    topics: readonly string[];
};
/** Select the complete saved article eligible for a creator draft box.
 * @param post - Draft and selected platform variants.
 * @param platform - Target creator draft box.
 * @returns Text within the platform limits and its ordered library references.
 */
export declare function platformDraftContent(post: PostFields, platform: PlatformDraftEditor): DirectSubmissionDraft | undefined;
/** Resolve the saved text and media selection associated with a tracked handoff.
 * @param post - Validated local draft fields.
 * @param platform - Official creator editor.
 * @returns Text, content identity, and selected platform version before publication.
 */
export declare function publicationHandoffContent(post: PostFields, platform: PublicationHandoffPlatform): {
    draft: ComposerDraft;
    snapshot: string;
    variant: PostVariant;
} | undefined;
/** Reviewed text and ordered content-library images eligible for direct submission. */
export type DirectSubmissionDraft = ComposerDraft & {
    readonly mediaAssets: readonly StudioArtifactId[];
    readonly juejin?: JuejinArticleOptions;
};
/** Fill absent Juejin options with visible defaults before review.
 * @param title - Effective article title.
 * @param body - Reviewed Markdown body.
 * @param topics - Draft topics in user order.
 * @param supplied - Optional fields entered by the owner.
 * @returns Options to show to the owner and select in the official editor.
 */
export declare function resolveJuejinArticleOptions(title: string, body: string, topics: readonly string[], supplied?: JuejinArticleOptions): JuejinArticleOptions;
/** Resolve the exact draft eligible for direct public submission.
 * @param post - Validated draft and its platform media selections.
 * @param platform - Platform to submit to.
 * @returns Text and supported library references, or undefined if the official editor requires manual review.
 */
export declare function directSubmissionDraft(post: PostFields, platform: DirectPublishPlatform): DirectSubmissionDraft | undefined;
/** Compare the exact text and ordered image references shown during confirmation.
 * @param left - Current draft content.
 * @param right - Draft content previously reviewed or submitted.
 * @returns Whether the same text and attachments are selected in both.
 */
export declare function sameDirectSubmission(left: DirectSubmissionDraft | undefined, right: DirectSubmissionDraft): boolean;
/** Complete profile-local editorial data refreshed after a write. */
export interface EditorialSnapshot {
    readonly ideas: readonly EditorialIdea[];
    readonly posts: readonly EditorialPost[];
    /** Opaque profile-specific scope for the browser's recovery buffer. */
    readonly draftStorageScope?: string;
    /** Whether the profile allows the workbench to automate actions in creator browsers. */
    readonly automaticPublishing?: boolean;
}
/** Expected workbench errors. Conflicts leave the saved revision intact. */
export type EditorialFailure = 'invalid' | 'conflict' | 'storage' | 'session' | 'offline';
/** Owner-only editorial route result. */
export type EditorialResult = {
    readonly ok: true;
    readonly snapshot: EditorialSnapshot;
    readonly changedId?: string;
} | {
    readonly ok: false;
    readonly reason: EditorialFailure;
};
/** Payload sizes and text counters used in the profile editor. */
export declare const editorialLimits: {
    title: number;
    notes: number;
    body: number;
    link: number;
    media: number;
};
/** Bounds for owner-entered topic names before applying a platform's smaller limit. */
export declare const editorialTopicLimits: {
    count: number;
    name: number;
};
/** Normalize a bounded, ordered list of owner-entered topic names.
 * @param value - Untrusted saved JSON or topic input split into names.
 * @returns Distinct topic names, or undefined for an invalid list.
 */
export declare function readPublicationTopics(value: unknown): readonly string[] | undefined;
/** Bounds for Juejin category, tag, and summary inputs. */
export declare const juejinOptionLimits: {
    category: number;
    tag: number;
    summary: number;
};
/** Treat an external object as named fields after checking its container.
 * @param value - JSON value.
 * @returns Fields of a JSON object.
 */
export declare function editorialObject(value: unknown): Readonly<Record<string, unknown>> | undefined;
/** Check a persisted editorial record ID received as JSON.
 * @param value - Serialized record ID.
 * @returns Whether the value has the expected UUID syntax.
 */
export declare function isEditorialId(value: unknown): value is string;
/** Validate and normalize the editable fields of an idea.
 * @param value - Fields received from the browser or profile database.
 * @returns Valid fields, or undefined for a malformed idea.
 */
export declare function readIdeaFields(value: unknown): IdeaFields | undefined;
/** Read a bounded selection of image or video identities from JSON.
 * @param value - Serialized content-library identifiers.
 * @returns Unique identifiers, or undefined for invalid input.
 */
export declare function readPostMediaAssets(value: unknown): readonly StudioArtifactId[] | undefined;
/** Validate a draft, its linked media and library selections, and its unique platform customizations.
 * @param value - Fields received from the browser or profile database.
 * @returns Normalized fields, or undefined for invalid media or targets.
 */
export declare function readPostFields(value: unknown): PostFields | undefined;
/** Parse a workbench snapshot from the same-origin transport.
 * @param value - Decoded response payload.
 * @returns Snapshot after validating all stored entries.
 */
export declare function readEditorialSnapshot(value: unknown): EditorialSnapshot | undefined;
