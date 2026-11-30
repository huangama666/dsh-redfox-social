/** Prepare optional settings in the official Bilibili editor before native review. */
import type { Frame, Page } from 'playwright-core';
/** Apply optional defaults when the first-party controls are unambiguous and available.
 * @param frame - Bilibili video editor that holds the prepared upload.
 * @param topics - Owner-selected tags in their saved order.
 * @param timeout - Existing editor action deadline.
 * @param safe - Checks cancellation and the parent browser location before each write.
 * @returns After attempting the category and tags. Native review remains required.
 */
export declare function applyBilibiliDefaults(frame: Frame, topics: readonly string[], timeout: number, safe: () => boolean): Promise<void>;
/** Select the original declaration only when authorized by the publication batch.
 * @param page - The prepared first-party Bilibili editor.
 * @param timeout - Existing editor action deadline.
 * @param safe - Cancellation and ownership check before each native interaction.
 * @returns After attempting the optional selection. The caller still checks the exact native settings.
 */
export declare function applyBilibiliOriginalDeclaration(page: Page, timeout: number, safe: () => boolean): Promise<void>;
