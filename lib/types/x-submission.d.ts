/** Confirmed X publishing with exact attachment review and a visible post receipt. */
import type { Page } from 'playwright-core';
import { type ComposerFile } from './composer-draft.ts';
import { type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts';
/** Submit once through X's own composer after checking the signed-in browser and visible controls.
 * @param page - Dedicated isolated tab opened to the official X compose page.
 * @param path - Durable attempt file protected by the current profile's X lease.
 * @param request - The text and attempt expressly confirmed by the owner.
 * @param files - Current bytes of the ordered images or single video in the saved draft.
 * @param timeout - Maximum wait for each browser operation and the receipt.
 * @param uploadTimeout - Maximum wait for the native video preview and release control.
 * @param signal - A cancelled request cannot begin a new submission.
 * @returns A concrete post URL or an outcome that prevents a duplicate click for this attempt.
 */
export declare function submitXFromBrowser(page: Page, path: string, request: Extract<PlatformSubmissionRequest, {
    platform: 'x';
}>, files: readonly ComposerFile[], timeout: number, uploadTimeout: number, signal: AbortSignal): Promise<PlatformSubmissionResult>;
