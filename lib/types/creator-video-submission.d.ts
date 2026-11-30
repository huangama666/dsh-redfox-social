import type { Page } from 'playwright-core';
import type { ComposerFile } from './composer-draft.ts';
import { type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts';
type Request = Extract<PlatformSubmissionRequest, {
    platform: 'kuaishou' | 'shipinhao';
}>;
/** Submit one saved video or Kuaishou graphic by clicking the official editor once.
 * @param page - Creator editor in the dedicated platform browser.
 * @param target - Expected first-party editor entry URL.
 * @param path - Durable attempt file protected by the platform profile lease.
 * @param request - Previously reviewed platform text and ordered file identity.
 * @param files - Validated content-library video or Kuaishou image.
 * @param timeout - Deadline for a platform navigation and readback.
 * @param uploadTimeout - Deadline for the platform to make the uploaded file editable.
 * @param signal - Cancellation before the approved native action.
 * @returns A verified acknowledgement or a blocked or uncertain status.
 */
export declare function submitCreatorVideoFromBrowser(page: Page, target: string, path: string, request: Request, files: readonly ComposerFile[], timeout: number, uploadTimeout: number, signal: AbortSignal): Promise<PlatformSubmissionResult>;
export {};
