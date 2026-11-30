/** Write to a unique empty field in a verified first-party editor. */
import type { Frame } from 'playwright-core';
/** Fill a field and check its rendered value without overwriting a restored draft.
 * @param frame - Matched editor frame.
 * @param selector - Supported official control selectors.
 * @param value - Approved text. Empty text leaves the field open for review.
 * @param permitted - Existing values safe to replace, such as a filename-derived title.
 * @param timeout - Limit for the field operation.
 * @param safe - Revalidates the editor location and cancellation immediately before writing.
 * @param beforeWrite - Optional owner workflow check before the first field mutation.
 * @returns Whether the approved value is present or no text was supplied.
 */
export declare function fillComposerField(frame: Frame, selector: string, value: string, permitted: readonly string[], timeout: number, safe: () => boolean, beforeWrite?: () => boolean): Promise<boolean>;
