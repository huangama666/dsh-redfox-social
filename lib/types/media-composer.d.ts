/** Transfer library files to an official creator editor for manual submission. */
import type { Locator, Page } from 'playwright-core';
import { type ComposerFile } from './composer-file.ts';
import type { ComposerDraft, DomesticMediaComposer, PlatformSubmissionBlockedReason } from './platform-account-contract.ts';
/** Check a browser file input's accept list against one library file.
 * @param accept - Input's comma-separated media ranges and extensions.
 * @param file - Selected file and its verified media type.
 * @returns Whether the input accepts this file type.
 */
export declare function acceptsFile(accept: string, file: ComposerFile): boolean;
/** Read the single uploaded Kuaishou image from its visible native preview.
 * @param page - Kuaishou graphic composer tab.
 * @returns The current uploaded preview, or undefined if it is absent, local-only, or ambiguous.
 */
export declare function reviewedKuaishouImage(page: Page): Promise<string | undefined>;
/** Use the same caption in transfer, preflight, and readback.
 * @param draft - Reviewed title and description.
 * @returns The text written to a creator editor's single caption field.
 */
export declare function mediaCaption(draft: ComposerDraft): string;
/** Find the exact ready release control and approved caption in a platform editor.
 * @param page - Tab prepared with one reviewed video or graphic.
 * @param platform - The official editor selected by the sender.
 * @param target - The editor navigation target for this operation.
 * @param draft - Review-approved title and body.
 * @param timeout - Deadline for the native button to become actionable.
 * @returns A current first-party button with verified caption, or undefined if manual review is needed.
 */
export declare function reviewedCreatorControl(page: Page, platform: 'kuaishou' | 'shipinhao', target: string, draft: ComposerDraft, timeout: number): Promise<Locator | undefined>;
/** Recheck the approved text on the same creator editor immediately before submission.
 * @param page - Tab prepared with the saved draft.
 * @param platform - Creator editor with separate title and description fields.
 * @param expected - Original first-party composer URL.
 * @param draft - Approved title and description.
 * @returns Whether both unique fields still show the approved text.
 */
export declare function matchesDomesticComposer(page: Page, platform: 'xiaohongshu' | 'douyin', expected: string, draft: ComposerDraft): Promise<boolean>;
/** Hand selected files and available text fields to a new official composer.
 * @param page - Newly opened creator page in the account browser.
 * @param platform - Platform with a verified upload page.
 * @param expected - Platform-owned composer base URL.
 * @param draft - Owner-approved title and description.
 * @param files - Bounded, validated local files from the library.
 * @param timeout - Maximum wait per native editor input.
 * @param signal - Cancellation before additional browser operations.
 * @returns Which portions of the draft were transferred for user review.
 */
export declare function prepareDomesticComposer(page: Page, platform: DomesticMediaComposer, expected: string, draft: ComposerDraft, files: readonly ComposerFile[], timeout: number, signal: AbortSignal): Promise<({
    readonly prepared: true;
} | {
    readonly prepared: false;
    readonly preparationReason: PlatformSubmissionBlockedReason;
}) & {
    readonly mediaSelected: number;
}>;
