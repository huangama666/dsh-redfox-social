/** Submit saved editorial content through a first-party composer and commit its receipt. */
import { type EditorialPlatform, type EditorialPost, type EditorialPostId, type PostVariant } from './editorial-contract.ts';
import type { createEditorialStore } from './editorial-store.ts';
import { type AcceptedSubmissionPlatform, type DirectPublishPlatform, type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts';
type EditorialStore = ReturnType<typeof createEditorialStore>;
/** Save a first-party publication only on the matching local draft and account.
 * @param store - Plugin-owned editorial store.
 * @param id - Saved post identifier.
 * @param platform - Platform that returned the receipt.
 * @param accountId - Account selection at the start of the handoff.
 * @param sameVersion - Predicate checking that the current saved content still matches.
 * @param url - Validated first-party permalink.
 * @returns Whether the permalink was already saved or committed to the current record.
 */
export declare function saveEditorialReceipt(store: EditorialStore, id: EditorialPostId, platform: EditorialPlatform, accountId: PostVariant['accountId'], sameVersion: (post: EditorialPost) => boolean, url: string): boolean;
/** Save a verified platform submission without implying it has passed review.
 * @param store - Plugin-owned editorial store.
 * @param id - Saved post identifier.
 * @param platform - Platform returning the acceptance.
 * @param accountId - Account selection when the draft was handed off.
 * @param sameVersion - Predicate checking the current saved text and attachments.
 * @param identifier - Validated platform submission identifier.
 * @returns Whether the receipt is attached to the matching local record.
 */
export declare function saveEditorialAcceptance(store: EditorialStore, id: EditorialPostId, platform: 'bilibili' | AcceptedSubmissionPlatform, accountId: PostVariant['accountId'], sameVersion: (post: EditorialPost) => boolean, identifier: string): boolean;
/** Submit the reviewed revision once and record the platform's evidence.
 * @param request - Owner request naming a saved revision and confirming public submission.
 * @param platform - Platform bound to this owner route.
 * @param editorial - Plugin-owned post store.
 * @param submit - Browser publisher with a durable claim for the saved post.
 * @param lifetime - Ends when the plugin stops accepting work or writing records.
 * @param handoffActive - Whether the saved draft is already in the official editor for manual publication.
 * @returns A verified receipt or a safe report stating whether the outcome remains unknown.
 */
export declare function publishEditorial(request: Request, platform: DirectPublishPlatform, editorial: EditorialStore, submit: (command: PlatformSubmissionRequest, signal: AbortSignal) => Promise<PlatformSubmissionResult>, lifetime: AbortSignal, handoffActive: (postId: EditorialPostId, platform: DirectPublishPlatform) => boolean): Promise<Response>;
export {};
