/** Submit a reviewed Juejin article through the official editor. */
import type { Page } from 'playwright-core';
import { type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts';
type Submission = Extract<PlatformSubmissionRequest, {
    platform: 'juejin';
}>;
/** Fill and submit a Juejin article with its explicitly approved settings.
 * @param page - New official editor in the owner's account browser.
 * @param path - Local durable submission claim under the account lease.
 * @param request - Reviewed article and exact category, tag, and summary.
 * @param timeout - Wait per editor action or receipt.
 * @param signal - Prevents new actions after the request is cancelled.
 * @returns The article link after official confirmation, or a safe failure.
 */
export declare function submitJuejinFromBrowser(page: Page, path: string, request: Submission, timeout: number, signal: AbortSignal): Promise<PlatformSubmissionResult>;
export {};
