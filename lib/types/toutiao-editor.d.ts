/** Transfer text and images through Toutiao's official autosaving editor. */
import type { Page } from 'playwright-core';
import { type ComposerFile } from './composer-file.ts';
import { type PlatformDraftResult } from './editorial-contract.ts';
import { type ComposerDraft, type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts';
/** Fill a new official article and append selected library images to its body.
 * @param page - New tab in the account browser.
 * @param draft - Title and body from the workbench.
 * @param images - Validated library files in the reviewed order.
 * @param timeout - Maximum wait per field, upload, or verification.
 * @param signal - Prevents further edits after cancellation.
 * @param beforeWrite - Optional claim of the saved revision before editing.
 * @returns Whether the complete requested article was present in the editor.
 */
export declare function prepareToutiaoArticle(page: Page, draft: ComposerDraft, images: readonly ComposerFile[], timeout: number, signal: AbortSignal, beforeWrite?: () => boolean): Promise<boolean>;
/** Fill a new official article and wait for a successful autosave response.
 * @param page - Composer opened in the signed-in Toutiao profile.
 * @param draft - Reviewed title and text from the saved workbench draft.
 * @param images - Ordered images from the same saved revision.
 * @param timeout - Deadline per editor operation and for the autosave response.
 * @param signal - Cancels further editing and the response wait.
 * @param reserve - Claim the current workbench revision before filling any fields.
 * @returns The platform's draft identifier or the certainty of a failed attempt.
 */
export declare function saveToutiaoBrowserDraft(page: Page, draft: ComposerDraft, images: readonly ComposerFile[], timeout: number, signal: AbortSignal, reserve: () => boolean): Promise<PlatformDraftResult>;
/** Submit the exact reviewed Toutiao article and record its platform acceptance.
 * @param page - New official editor in the selected account browser.
 * @param path - Durable publication claim under the platform lease.
 * @param request - Approved saved article content and attachment identities.
 * @param images - Validated bytes for the ordered attachments.
 * @param timeout - Deadline for each browser operation or response.
 * @param signal - Prevents a further confirmation after cancellation.
 * @returns The platform's accepted submission identifier or a safely classified failure.
 */
export declare function submitToutiaoFromBrowser(page: Page, path: string, request: Extract<PlatformSubmissionRequest, {
    platform: 'jinritoutiao';
}>, images: readonly ComposerFile[], timeout: number, signal: AbortSignal): Promise<PlatformSubmissionResult>;
