import type { Page, Request, Response } from 'playwright-core';
import type { ComposerFile } from './composer-draft.ts';
import { type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts';
type MediaSubmission = Extract<PlatformSubmissionRequest, {
    platform: 'xiaohongshu' | 'douyin';
}>;
type Receipt = {
    readonly state: 'accepted';
    readonly id: string;
};
/** Match a native Xiaohongshu request to the approved editor text.
 * @param page - The Xiaohongshu editor opened for this draft.
 * @param request - A request initiated by the editor.
 * @param draft - Text saved in the workbench before opening the creator editor.
 * @returns Whether this is a note submission for the approved text.
 */
export declare function isReviewedXhsRequest(page: Page, request: Request, draft: MediaSubmission['draft']): boolean;
/** Read the note identifier from a matched Xiaohongshu submission response.
 * @param response - Reply to the already matched native editor request.
 * @returns The accepted note, when the official response confirms it.
 */
export declare function readXhsNoteReceipt(response: Response | undefined): Promise<Receipt | undefined>;
/** Submit a saved media draft after validating the native composer and its receipt channel.
 * @param page - Newly opened creator tab in the platform's dedicated profile.
 * @param target - First-party composer URL used to open the tab.
 * @param path - Durable attempt file protected by the profile lease.
 * @param request - Owner-approved draft and attachment identifiers.
 * @param files - Validated bytes for the approved attachments.
 * @param timeout - Maximum wait for each native control, readback, and receipt.
 * @param uploadTimeout - Deadline for native media processing or owner verification in the official browser.
 * @param signal - Cancellation before the native release action.
 * @param onVerification - Reflect whether the official tab is awaiting verification.
 * @returns Verified acceptance or an outcome that accurately describes whether a click may have occurred.
 */
export declare function submitDomesticMediaFromBrowser(page: Page, target: string, path: string, request: MediaSubmission, files: readonly ComposerFile[], timeout: number, uploadTimeout: number, signal: AbortSignal, onVerification?: (visible: boolean) => void): Promise<PlatformSubmissionResult>;
export {};
