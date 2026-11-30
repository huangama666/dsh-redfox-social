/** Fill an empty official browser composer for the owner to review and submit. */
import type { Page } from 'playwright-core';
import type { ComposerFile } from './composer-file.ts';
import { type ComposerDraft, type PlatformAccountId, type PlatformSubmissionBlockedReason } from './platform-account-contract.ts';
export type { ComposerFile } from './composer-file.ts';
/** Fill an empty X editor and select the exact saved attachments.
 * @param page - New tab on the official X composer.
 * @param text - Reviewed post text.
 * @param files - Images or a single video read from the content library for this draft.
 * @param timeout - Maximum wait per editor control.
 * @param signal - Cancellation before another browser mutation.
 * @returns Whether the text and attachments were prepared, or the failed preparation step.
 */
export declare function fillXComposer(page: Page, text: string, files: readonly ComposerFile[], timeout: number, signal: AbortSignal): Promise<{
    readonly prepared: true;
} | {
    readonly prepared: false;
    readonly reason: PlatformSubmissionBlockedReason;
}>;
/** Prepare a text draft on a new, verified first-party composer page.
 * @param page - Browser page opened for this handoff.
 * @param platform - Creator platform selected by the owner.
 * @param expected - Known first-party composer URL.
 * @param draft - Plain text provided by the publication editor.
 * @param images - Bounded library images used by the X and Toutiao composers.
 * @param timeout - Maximum duration of each editor readiness check.
 * @param signal - Cancellation of the handoff or plugin lifetime.
 * @returns Whether the supported editor accepted the complete draft.
 */
export declare function prepareComposerDraft(page: Page, platform: PlatformAccountId, expected: string, draft: ComposerDraft, images: readonly ComposerFile[], timeout: number, signal: AbortSignal): Promise<boolean>;
