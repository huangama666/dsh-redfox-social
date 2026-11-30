/** Create one article draft in the signed-in WeChat Official Account. */
import type { Page } from 'playwright-core';
import type { ComposerFile } from './composer-draft.ts';
import { type PlatformDraftResult } from './editorial-contract.ts';
import { type ComposerDraft } from './platform-account-contract.ts';
/** Use the existing official browser session to upload the cover and save a draft.
 * @param page - Official site page in the owner's account browser.
 * @param draft - Approved Markdown article and attachment selection.
 * @param images - Cover first, followed by library body images.
 * @param timeout - Deadline per creator-server request.
 * @param signal - Prevents further writes after cancellation.
 * @param reserve - Reserve the approved revision before creating the draft.
 * @returns Platform draft receipt or the outcome of a failed write.
 */
export declare function saveWechatBrowserDraft(page: Page, draft: ComposerDraft, images: readonly ComposerFile[], timeout: number, signal: AbortSignal, reserve: () => boolean): Promise<PlatformDraftResult>;
