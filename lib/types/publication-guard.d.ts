import type { ComposerDraft } from './platform-account-contract.ts';
/** Check text without returning the matched value to callers or logs.
 * @param draft - Text and topic names to send to the platform.
 * @param additional - Additional public submission metadata such as the article summary.
 * @returns Whether this write must stop for owner review.
 */
export declare function blocksSensitivePublication(draft: ComposerDraft, additional?: readonly string[]): boolean;
