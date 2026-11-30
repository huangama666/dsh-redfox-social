/** Same-origin requests to the owner-only RedFox routes. */
import type { Fields, Operation } from '../types.ts';
import { type EditorialPlatform } from '../editorial-contract.ts';
import { type RadarAction, type RadarFeedResult, type RadarSourceSettings } from '../radar-sources.ts';
import { type PublicTrendGroup, type PublicTrendPlatform, type PublicTrendSettings } from '../public-trends.ts';
import { type ArchiveResult, type BatchAdaptInput, type BatchAdaptPartial, type BatchAdaptResult, type BatchEditorialReviewResult, type BreakdownResult, type EditorialReviewInput, type Failure, type ImageGenerationId, type ImageGenerationResult, type ResultReference, type RunId, type QueryResult, type SettingsResult, type WorkspaceResult } from '../wire.ts';
/** Read or update the public ranking preferences and manually collected trends.
 * @param signal - Cancels the same-origin request.
 * @param action - Optional change to one saved source.
 * @returns The saved sources or a localized failure reason.
 */
export declare function radarSources(signal: AbortSignal, action?: RadarAction): Promise<({
    readonly ok: true;
} & RadarSourceSettings) | Failure>;
/** Read current results for enabled subscriptions.
 * @param signal - Cancel the browser wait.
 * @param refresh - Revalidate eligible sources.
 * @returns Source results including individual failures or retained cache data.
 */
export declare function requestRadarFeeds(signal: AbortSignal, refresh?: boolean): Promise<Failure | {
    readonly ok: true;
    readonly feeds: readonly RadarFeedResult[];
}>;
/** Read the workbench's public ranking groups through the owner-only Host route.
 * @param signal - Cancels the same-origin response.
 * @param source - Omit for home rankings or choose all or one ranking.
 * @param refresh - Request revalidation subject to the source's refresh interval.
 * @returns Current and cached groups with their individual statuses.
 */
export declare function requestPublicTrends(signal: AbortSignal, source?: 'all' | PublicTrendPlatform, refresh?: boolean): Promise<Failure | {
    readonly ok: true;
    readonly settings: PublicTrendSettings;
    readonly groups: readonly PublicTrendGroup[];
}>;
/** Read the key status, or save or remove the browser owner's stored key.
 * @param signal - Cancellation for this settings operation.
 * @param key - Omit for status, pass a secret to save, or null to remove it.
 * @returns Status without the key or a safe failure.
 */
export declare function keySettings(signal: AbortSignal, key?: string | null): Promise<SettingsResult>;
/** Execute one selected catalog operation on the Host.
 * @param operation - The catalog operation selected by the user.
 * @param parameters - Editable fields captured at submission time.
 * @param signal - Cancellation for this request.
 * @param parent - Source result for a follow-up or another page.
 * @returns Raw provider JSON, or a structured failure.
 */
export declare function queryRedfox(operation: Operation, parameters: Fields, signal: AbortSignal, parent?: ResultReference): Promise<QueryResult>;
/** Read stored queries, results, or tasks without contacting RedFox.
 * @param filters - View and filters for the local database.
 * @param signal - Cancellation for the local request.
 * @returns An authenticated archive response.
 */
export declare function getArchive(filters: URLSearchParams, signal: AbortSignal): Promise<ArchiveResult>;
/** Check an accepted task or attach a known ID to an uncertain submission.
 * @param action - The requested task action and local task ID.
 * @param signal - Cancellation for the browser's wait.
 * @returns Latest durable task state or a safe failure.
 */
export declare function changeTask(action: {
    readonly action: 'refresh' | 'attach';
    readonly id: RunId;
    readonly providerId?: string;
}, signal: AbortSignal): Promise<ArchiveResult>;
/** Remove selected query history from the active profile.
 * @param ids - Query IDs from the visible history page.
 * @param signal - Cancellation for the browser's wait.
 * @returns The committed deletion count or a structured failure.
 */
export declare function deleteHistory(ids: readonly RunId[], signal: AbortSignal): Promise<ArchiveResult>;
/** Read the plugin workbench snapshot or static skill catalog.
 * @param signal - Cancellation for this request.
 * @param view - Omit for dashboard data or use `skills` for the catalog.
 * @returns Validated workspace data or a structured failure.
 */
export declare function getSocialWorkspace(signal: AbortSignal, view?: 'skills'): Promise<WorkspaceResult>;
/** Load the instructions for a skill exposed in the plugin catalog.
 * @param name - Exact skill identifier.
 * @param signal - Cancellation for this read.
 * @returns The visible instructions or a structured failure.
 */
export declare function getSkillInstructions(name: string, signal: AbortSignal): Promise<WorkspaceResult>;
/** Analyze pasted content with the default Harness model.
 * @param text - Source post supplied by the user.
 * @param signal - Cancellation for the active request.
 * @returns Analysis or a structured failure.
 */
export declare function requestBreakdown(text: string, signal: AbortSignal): Promise<BreakdownResult>;
/** Adapt saved or unsaved text to a target platform with the selected Harness model.
 * @param input - Exact selected platform and source copy.
 * @param signal - Cancel the active generation.
 * @returns An adapted body or a structured failure.
 */
export declare function requestAdaptedPost(input: {
    readonly title: string;
    readonly text: string;
    readonly platform: EditorialPlatform;
}, signal: AbortSignal): Promise<BreakdownResult>;
type AdaptedVersion = Extract<BatchAdaptResult, {
    ok: true;
}>['versions'][number];
/** Adapt multiple platform versions against the same shared text.
 * @param input - Shared article and the selected platform titles.
 * @param signal - Cancel the active generation. Received complete and partial previews remain available to the caller.
 * @param onVersion - Receives each validated, complete platform version once before generation closes.
 * @param onPartial - Receives incomplete decoded text fragments that cannot be applied.
 * @returns Platform bodies to preview, or a structured failure.
 */
export declare function requestAdaptedPosts(input: BatchAdaptInput, signal: AbortSignal, onVersion?: (version: AdaptedVersion) => void, onPartial?: (chunk: BatchAdaptPartial) => void): Promise<BatchAdaptResult>;
/** Review the exact text of one draft using the current DSH model.
 * @param input - Shared or platform-specific draft text.
 * @param signal - Cancel the active review.
 * @returns Advisory review or a structured failure.
 */
export declare function requestEditorialReview(input: EditorialReviewInput, signal: AbortSignal): Promise<BreakdownResult>;
/** Review the selected versions together using one configured DSH model turn.
 * @param versions - Saved text and review fields for each distinct target platform.
 * @param signal - Cancels the active review.
 * @returns One report per platform and a cross-version comparison, or a structured failure.
 */
export declare function requestEditorialReviews(versions: readonly (EditorialReviewInput & {
    readonly platform: EditorialPlatform;
})[], signal: AbortSignal): Promise<BatchEditorialReviewResult>;
/** Apply one plugin-owned account, content, or skill-launch mutation.
 * @param action - Validated by the Host before persistence.
 * @param signal - Cancellation for this request.
 * @returns Updated complete workspace snapshot.
 */
export declare function changeSocialWorkspace(action: Readonly<Record<string, unknown>>, signal: AbortSignal): Promise<WorkspaceResult>;
/** Generate or edit one image through the Host's existing image plugin.
 * @param input - Prompt, aspect ratio, idempotency key, and optional Data URL reference.
 * @param signal - Cancellation for this generation.
 * @returns Its persisted generation record after settlement.
 */
export declare function generateSocialImage(input: {
    readonly prompt: string;
    readonly aspectRatio: string;
    readonly requestId: string;
    readonly reference?: string | undefined;
}, signal: AbortSignal): Promise<ImageGenerationResult>;
/** Build the authenticated URL for one saved generated image.
 * @param id - Durable generation ID.
 * @returns Same-origin image URL.
 */
export declare function socialImageUrl(id: ImageGenerationId): string;
export {};
