/** Bind owner-selected topics through an official composer’s suggestions. */
import { errors, type Locator, type Page } from 'playwright-core'

const suggestions = {
  xiaohongshu: '#creator-editor-topic-container .item',
  jinritoutiao: '.forum-list-item-text',
} as const

function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Add topics with a unique exact suggestion from the current editor.
 * @param page - Official page that owns the editor.
 * @param editor - The single page-owned editable body.
 * @param platform - Native topic-picker variant.
 * @param topics - Ordered reviewed names.
 * @param timeout - Deadline for each official control.
 * @param active - Checks the current official location and cancellation.
 * @returns Whether each topic was bound or preserved as approved plain text on Xiaohongshu.
 */
export async function bindPublicationTopics(
  page: Page, editor: Locator, platform: keyof typeof suggestions, topics: readonly string[],
  timeout: number, active: () => boolean,
): Promise<boolean> {
  if (!topics.length) return true
  if (!active() || await editor.count() !== 1) return false
  const field = await editor.elementHandle({ timeout })
  if (!field) return false
  try {
    for (const topic of topics) {
      if (!active()) return false
      const focused = await field.evaluate(node => {
        if (!(node instanceof HTMLElement) || !node.isConnected || !node.isContentEditable) return false
        node.focus()
        const selection = node.ownerDocument.getSelection()
        if (!selection) return false
        const range = node.ownerDocument.createRange()
        range.selectNodeContents(node)
        range.collapse(false)
        selection.removeAllRanges()
        selection.addRange(range)
        return true
      })
      if (!focused || !active()) return false
      await page.keyboard.insertText(' ')
      await page.keyboard.type('#')
      if (!active()) return false
      await page.keyboard.type(topic)
      const label = new RegExp('^\\s*#?\\s*' + escapePattern(topic) + '\\s*#?\\s*$', 'u')
      const menu = page.locator(suggestions[platform]).filter({ visible: true })
      const choice = menu.filter({ hasText: label }).or(menu.filter({ has: page.getByText(label) }))
      try {
        await choice.first().waitFor({ state: 'visible', timeout: platform === 'xiaohongshu' ? Math.min(timeout, 2_000) : timeout })
      } catch (error) {
        if (platform !== 'xiaohongshu' || !(error instanceof errors.TimeoutError)) throw error
      }
      if (!active()) return false
      const matches = await choice.count()
      if (matches === 1) await choice.click({ timeout })
      else if (platform === 'xiaohongshu') {
        // Leave the exact reviewed hashtag in the editor when the picker cannot resolve it uniquely.
        if (!await field.evaluate(node => node.isConnected && document.activeElement === node) || !active()) return false
        await page.keyboard.insertText(' ')
      } else return false
      if (platform === 'jinritoutiao') {
        const bound = editor.locator('a.tteditor-forum').filter({ hasText: label })
        if (await bound.count() !== 1) return false
      }
    }
    return active()
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return false
  } finally {
    await field.dispose()
  }
}

/** Compare the note with the reviewed description and its ordered topics or plain hashtags.
 * @param value - Editor text or first-party note description.
 * @param body - Reviewed body before binding any topics.
 * @param topics - Names chosen through the creator site.
 * @returns Whether the reviewed body and every appended topic are present.
 */
export function matchesXiaohongshuTopics(value: string, body: string, topics: readonly string[]): boolean {
  let remaining = value.trimEnd()
  for (let index = topics.length - 1; index >= 0; index--) {
    const topic = topics[index]!
    const suffix = ['#' + topic + '[话题]#', '#' + topic + '#', '#' + topic].find(part => remaining.endsWith(part))
    if (suffix === undefined) return false
    remaining = remaining.slice(0, -suffix.length).trimEnd()
  }
  return remaining === body.trimEnd()
}
