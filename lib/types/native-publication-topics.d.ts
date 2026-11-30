/** Bind owner-selected topics through an official composer’s suggestions. */
import { type Locator, type Page } from 'playwright-core';
declare const suggestions: {
    readonly xiaohongshu: "#creator-editor-topic-container .item";
    readonly jinritoutiao: ".forum-list-item-text";
};
/** Add topics with a unique exact suggestion from the current editor.
 * @param page - Official page that owns the editor.
 * @param editor - The single page-owned editable body.
 * @param platform - Native topic-picker variant.
 * @param topics - Ordered reviewed names.
 * @param timeout - Deadline for each official control.
 * @param active - Checks the current official location and cancellation.
 * @returns Whether each topic was bound or preserved as approved plain text on Xiaohongshu.
 */
export declare function bindPublicationTopics(page: Page, editor: Locator, platform: keyof typeof suggestions, topics: readonly string[], timeout: number, active: () => boolean): Promise<boolean>;
/** Compare the note with the reviewed description and its ordered topics or plain hashtags.
 * @param value - Editor text or first-party note description.
 * @param body - Reviewed body before binding any topics.
 * @param topics - Names chosen through the creator site.
 * @returns Whether the reviewed body and every appended topic are present.
 */
export declare function matchesXiaohongshuTopics(value: string, body: string, topics: readonly string[]): boolean;
export {};
