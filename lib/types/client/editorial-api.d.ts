/** Same-origin transport for the plugin's editorial records. */
import { type BilibiliReview, type PublicationHandoffPlatform, type PublicationHandoffResult, type EditorialPost, type EditorialResult, type EditorialSubmissionResult, type IdeaFields, type PostFields, type EditorialPostId, type PlatformDraftEditor, type PlatformDraftResult, type PublicationDiagnostic } from '../editorial-contract.ts';
import { type DirectPublishPlatform, type PublicationRetryId } from '../platform-account-contract.ts';
type RecordRef = {
    readonly id: string;
    readonly revision: number;
};
/** Create, update, or remove exactly one editorial record. Updates and deletion require its displayed revision. */
export type EditorialAction = ({
    readonly action: 'save';
} & Partial<RecordRef> & ({
    readonly kind: 'idea';
    readonly fields: IdeaFields;
} | {
    readonly kind: 'post';
    readonly fields: PostFields;
})) | ({
    readonly action: 'delete';
    readonly kind: 'idea' | 'post';
} & RecordRef);
/** Read this profile's ideas and drafts.
 * @param signal - Cancels the browser's wait.
 * @returns Validated editorial data or a transport failure.
 */
export declare function getEditorial(signal: AbortSignal): Promise<EditorialResult>;
/** Save or delete one editorial record.
 * @param signal - Cancels the browser's wait; a sent mutation may still commit.
 * @param action - Record fields and expected revision.
 * @returns The updated snapshot or a failure that permits refreshing saved data.
 */
export declare function changeEditorial(signal: AbortSignal, action: EditorialAction): Promise<EditorialResult>;
/** Read the saved draft's local publication diagnostics without contacting any platform.
 * @param postId - Saved draft whose publication decisions are displayed.
 * @param signal - Cancels waiting for the local result.
 * @returns Newest-first history, or undefined if the Host result was unavailable.
 */
export declare function getPublicationHistory(postId: EditorialPostId, signal: AbortSignal): Promise<readonly PublicationDiagnostic[] | undefined>;
/** Send an explicitly selected saved article to its creator draft box.
 * @param post - Exact saved article revision.
 * @param platform - Creator draft box selected by the owner.
 * @param signal - Cancels waiting while the remote outcome may still need checking.
 * @returns Platform draft identifier, blocked request, or uncertain outcome.
 */
export declare function savePlatformDraft(post: EditorialPost, platform: PlatformDraftEditor, signal: AbortSignal): Promise<PlatformDraftResult>;
/** Submit the exact saved platform draft the user reviewed.
 * @param post - Saved post and revision identity.
 * @param platform - Official composer selected for public submission.
 * @param signal - Cancels waiting, so a lost response is treated as an uncertain submission.
 * @param retryId - Explicit consent for the most recent definite platform refusal, when retrying.
 * @returns A concrete receipt, a pre-submission failure, or an unknown outcome.
 */
export declare function publishPlatformPost(post: EditorialPost, platform: DirectPublishPlatform, signal: AbortSignal, retryId?: PublicationRetryId): Promise<EditorialSubmissionResult>;
/** Open a saved draft in its official editor or read the local handoff state.
 * @param action - Open the editor or check the tracked result without a platform request.
 * @param post - Saved article revision.
 * @param platform - Editor selected by the owner.
 * @param signal - Cancels the workbench's request.
 * @param retryId - Explicitly selected rejected Bilibili generation when opening a retry.
 * @returns The current handoff state or a blocked request.
 */
export declare function requestPublicationHandoff(action: 'open' | 'status', post: EditorialPost, platform: PublicationHandoffPlatform, signal: AbortSignal, retryId?: PublicationRetryId): Promise<PublicationHandoffResult>;
/** Read the prepared Bilibili form or confirm submission of the exact reviewed settings.
 * @param post - Saved draft currently open in Bilibili's editor.
 * @param signal - Cancels the workbench request.
 * @param token - Omit to review the form. Pass the returned one-time token to confirm submission.
 * @returns Reviewed settings or the current official handoff outcome.
 */
export declare function requestBilibiliReview(post: EditorialPost, signal: AbortSignal, token?: string): Promise<PublicationHandoffResult | {
    readonly state: 'reviewed';
    readonly token: string;
    readonly settings: BilibiliReview;
}>;
/** Prepare and submit an approved Bilibili batch target through the existing one-use review token.
 * @param post - Saved revision approved in the batch confirmation.
 * @param settings - Exact category, declaration, and tags shown before confirmation.
 * @param signal - Cancellation before submission. A dispatched submission may still complete.
 * @param retryId - The definite native refusal explicitly selected by the batch owner, when retrying.
 * @returns Native review fallback, verified platform evidence, or a structured failure.
 */
export declare function publishBilibiliBatch(post: EditorialPost, settings: BilibiliReview, signal: AbortSignal, retryId?: PublicationRetryId): Promise<PublicationHandoffResult>;
export {};
