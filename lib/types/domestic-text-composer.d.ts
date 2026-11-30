/** Fill an owner-approved article or post in its first-party text editor. */
import type { Page } from 'playwright-core';
import type { ComposerDraft, DomesticTextComposer } from './platform-account-contract.ts';
/** Supported title fields in the Toutiao article editor. */
export declare const toutiaoTitleSelector = "textarea[placeholder*=\"\u6807\u9898\"], input[placeholder*=\"\u6807\u9898\"], .article-title textarea, .title-input textarea";
/** Prepare plain text in a verified WeChat, Toutiao, or Weibo composer.
 * @param page - New page in the platform account's browser.
 * @param platform - Supported official text editor.
 * @param draft - Text approved by the owner.
 * @param timeout - Limit per official editor operation.
 * @param signal - Prevents additional field changes after cancellation.
 * @param beforeWrite - Optional owner workflow check before mutating an article field.
 * @returns Whether the expected text was present in the visible editor.
 */
export declare function prepareDomesticText(page: Page, platform: DomesticTextComposer, draft: ComposerDraft, timeout: number, signal: AbortSignal, beforeWrite?: () => boolean): Promise<boolean>;
