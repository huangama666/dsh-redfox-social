/** Observe a single MP4 submission from an official Bilibili editor. */
import type { Page } from 'playwright-core';
import { type BilibiliReview } from './editorial-contract.ts';
import { type ComposerDraft, type PlatformSubmissionResult, type PlatformSubmissionBlockedReason, type PublicationRetryId } from './platform-account-contract.ts';
/** Read the settings chosen by the owner in the first-party browser.
 * @param page - Editor previously prepared for this stored draft.
 * @param draft - Approved content in the local publish center.
 * @returns Current category, declaration, and tags, or undefined for incomplete or changed content.
 */
export declare function inspectBilibiliReview(page: Page, draft: ComposerDraft): Promise<BilibiliReview | undefined>;
/** Read the approved settings and wait for an uploaded video to become actionable.
 * @param page - Prepared first-party Bilibili editor.
 * @param draft - Saved text and video selected by the user.
 * @param approved - Category, declaration, and tags authorized in the batch.
 * @param timeout - Creator-upload deadline for the native release control.
 * @param signal - Cancels admission to the next stage.
 * @returns Exact native settings after the release control passes its actionability check.
 */
export declare function inspectBilibiliBatchReview(page: Page, draft: ComposerDraft, approved: BilibiliReview, timeout: number, signal: AbortSignal): Promise<BilibiliReview | undefined>;
/** Identify the first official Bilibili form control requiring owner attention.
 * @param page - Prepared composer in the creator browser.
 * @param draft - Saved text and attachment from the reviewed workbench revision.
 * @param approved - Approved batch settings when exact values were selected.
 * @returns A typed reason derived from the current official form.
 */
export declare function bilibiliReviewProblem(page: Page, draft: ComposerDraft, approved?: BilibiliReview): Promise<PlatformSubmissionBlockedReason>;
/** Submit the prepared Bilibili editor once after a matching workbench confirmation.
 * @param page - Dedicated official editor that shows the reviewed fields.
 * @param path - Durable attempt file under the browser profile lease.
 * @param draft - Exact saved title, body, and library video held by the handoff.
 * @param approved - Values shown when the owner confirmed submission.
 * @param timeout - Deadline for the official controls and receipt.
 * @param signal - Cancellation before the click.
 * @param batch - Require proof of a generated cover before accepting an additional native cover prompt.
 * @param retryId - The rejected generation the owner explicitly approved replacing, when retrying.
 * @returns Accepted receipt, blocked action, or a guarded uncertain outcome.
 */
export declare function submitBilibiliReview(page: Page, path: string, draft: ComposerDraft, approved: BilibiliReview, timeout: number, signal: AbortSignal, batch?: boolean, retryId?: PublicationRetryId): Promise<PlatformSubmissionResult>;
/** Attach a receipt observer to the submitted draft's creator tab.
 * @param page - Prepared first-party Bilibili editor.
 * @param draft - Title and description written by the workbench for this handoff.
 * @param lifetime - Plugin shutdown signal.
 * @param done - Report a matching accepted upload or the editor result.
 */
export declare function watchBilibiliSubmission(page: Page, draft: ComposerDraft, lifetime: AbortSignal, done: (result: 'rejected' | 'closed' | {
    readonly id: string;
}) => void): void;
