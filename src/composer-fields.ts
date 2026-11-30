/** Write to a unique empty field in a verified first-party editor. */
import type { Frame } from 'playwright-core'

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
export async function fillComposerField(
  frame: Frame, selector: string, value: string, permitted: readonly string[], timeout: number, safe: () => boolean,
  beforeWrite?: () => boolean,
): Promise<boolean> {
  if (!value) return true
  const input = frame.locator(selector).filter({ visible: true })
  await input.first().waitFor({ state: 'visible', timeout })
  if (!safe() || await input.count() !== 1) return false
  const element = await input.elementHandle({ timeout })
  if (!element) return false
  const read = () => element.evaluate(node => node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement
    ? node.value.trim() : node instanceof HTMLElement ? node.innerText.trim() : '')
  try {
    const old = await read()
    if (!safe()) return false
    if (old === value) return true
    if (!permitted.includes(old) || beforeWrite?.() === false) return false
    await element.fill(value, { timeout })
    return await read() === value
  } finally {
    await element.dispose()
  }
}
