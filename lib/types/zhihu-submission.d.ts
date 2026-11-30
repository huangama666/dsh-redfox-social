/** Confirmed submission through the official Zhihu article composer. */
import type { Page } from 'playwright-core';
import { type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts';
/** Submit a reviewed article and read back a matching public title and link.
 * @param page - New tab in the owner's dedicated Zhihu profile.
 * @param path - Attempt file protected by the current Zhihu browser lease.
 * @param request - Saved article content confirmed by the owner.
 * @param timeout - Maximum wait for each editor operation and the official article.
 * @param signal - Cancellation before clicking prevents a new submission.
 * @returns A verified article receipt, pre-click failure, or uncertain post-click outcome.
 */
export declare function submitZhihuFromBrowser(page: Page, path: string, request: Extract<PlatformSubmissionRequest, {
    platform: 'zhihu';
}>, timeout: number, signal: AbortSignal): Promise<PlatformSubmissionResult>;
