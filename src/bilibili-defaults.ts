/** Prepare optional settings in the official Bilibili editor before native review. */
import type { Frame, Locator, Page } from 'playwright-core'

const categoryPlaceholder = /^(?:请选择分区|选择分区|请选择|分区)?$/u
const categoryLabel = '知识'
const fallbackTag = '日常'
const emptyDeclaration = /^(?:请选择(?:创作声明)?|创作声明)?$/u

function editorLocation(value: string): boolean {
  const url = new URL(value)
  return url.origin === 'https://member.bilibili.com' && /^\/platform\/upload\/video(?:\/|$)/u.test(url.pathname)
    && url.searchParams.get('type') !== 'edit' && !url.searchParams.has('bvid') && !url.searchParams.has('aid')
}

async function fillCategory(frame: Frame, timeout: number, active: () => boolean): Promise<void> {
  const area = frame.locator('.video-human-type').filter({ visible: true })
  const control = area.locator('.select-controller').filter({ visible: true })
  const read = (): Promise<string | undefined> => control.evaluateAll(nodes => {
    if (nodes.length !== 1) return
    const node = nodes[0]
    return (node?.querySelector('p.select-item-cont')?.textContent ?? node?.textContent ?? '').trim()
  })
  const category = await read()
  if (category === undefined || !categoryPlaceholder.test(category) || !active()) return
  const exactOption = /^\s*知识\s*$/u
  const candidates = [
    area.getByRole('option', { name: categoryLabel, exact: true }),
    area.locator('.select-list .select-item, .select-menu .select-item').filter({ hasText: exactOption }),
    area.locator('.select-list p.select-item-cont').filter({ hasText: exactOption }),
  ].map(items => items.filter({ visible: true }))
  async function findOption(): Promise<Locator | null | undefined> {
    for (const candidate of candidates) {
      const count = await candidate.count()
      if (count > 1) return null
      if (count === 1) return candidate
    }
  }
  const before = await findOption()
  if (before === null) return
  if (!before) {
    if (await control.getAttribute('aria-expanded', { timeout }) === 'true' || !active()) return
    await control.click({ timeout })
  }
  const current = await read()
  const option = await findOption()
  if (current !== undefined && categoryPlaceholder.test(current) && option && active()) {
    await option.click({ timeout })
  }
}

async function visibleTags(area: Locator): Promise<readonly string[]> {
  return area.locator('svg.close').filter({ visible: true }).evaluateAll(nodes =>
    nodes.flatMap(node => {
      const tag = node.parentElement?.textContent?.trim()
      return tag ? [tag] : []
    }))
}

async function fillTags(frame: Frame, topics: readonly string[], timeout: number, active: () => boolean): Promise<void> {
  const matchingInput = 'input[placeholder*="标签"]:not([type="hidden"]), input[aria-label="标签"]:not([type="hidden"])'
  const area = frame.locator('.tag-container').filter({ has: frame.locator(matchingInput).filter({ visible: true }), visible: true })
  const field = area.locator(matchingInput).filter({ visible: true })
  if (!active() || await area.count() !== 1 || await field.count() !== 1) return
  const existing = await visibleTags(area)
  const tags = topics.length ? topics : existing.length ? [] : [fallbackTag]
  if (!tags.length) return
  const input = await field.elementHandle({ timeout })
  if (!input) return
  const read = () => input.evaluate(node => node instanceof HTMLInputElement && node.isConnected && !node.disabled && !node.readOnly
    && (node.type === 'text' || node.type === 'search') ? {
      value: node.value,
      maxLength: node.maxLength,
      supportsEnter: node.form === null && /回车|enter/iu.test(node.placeholder),
    } : undefined)
  const add = area.locator('button[type="button"]').filter({ hasText: /^\s*添加(?:标签)?\s*$/u, visible: true })
  try {
    for (const tag of tags) {
      if (!active()) return
      const current = await visibleTags(area)
      if (current.includes(tag)) continue
      if (!topics.length && current.length) return
      const snapshot = await read()
      const addCount = await add.count()
      if (snapshot?.value !== '' || (snapshot.maxLength >= 0 && tag.length > snapshot.maxLength)
        || addCount > 1 || (!snapshot.supportsEnter && addCount !== 1) || !active()) return
      await input.fill(tag, { timeout })
      const filled = await read()
      if (filled?.value !== tag || !active()) return
      if (addCount === 1) {
        if (await add.count() !== 1 || !active()) return
        await add.click({ timeout })
      } else {
        if (!filled.supportsEnter) return
        await input.press('Enter', { timeout })
      }
      if (!(await visibleTags(area)).includes(tag)) return
    }
  } finally {
    await input.dispose()
  }
}

/** Apply optional defaults when the first-party controls are unambiguous and available.
 * @param frame - Bilibili video editor that holds the prepared upload.
 * @param topics - Owner-selected tags in their saved order.
 * @param timeout - Existing editor action deadline.
 * @param safe - Checks cancellation and the parent browser location before each write.
 * @returns After attempting the category and tags. Native review remains required.
 */
export async function applyBilibiliDefaults(
  frame: Frame, topics: readonly string[], timeout: number, safe: () => boolean,
): Promise<void> {
  const active = (): boolean => safe() && !frame.isDetached() && editorLocation(frame.url())
  if (!active()) return
  try {
    await fillCategory(frame, timeout, active)
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
  try {
    await fillTags(frame, topics, timeout, active)
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}

/** Select the original declaration only when authorized by the publication batch.
 * @param page - The prepared first-party Bilibili editor.
 * @param timeout - Existing editor action deadline.
 * @param safe - Cancellation and ownership check before each native interaction.
 * @returns After attempting the optional selection. The caller still checks the exact native settings.
 */
export async function applyBilibiliOriginalDeclaration(page: Page, timeout: number, safe: () => boolean): Promise<void> {
  if (!safe() || page.isClosed() || !editorLocation(page.url())) return
  const candidates = []
  for (const frame of page.frames().filter(value => editorLocation(value.url()))) {
    const area = frame.locator('.statement-content').filter({ visible: true })
    const input = area.locator('.bcc-select input').filter({ visible: true })
    if (await input.count() === 1) candidates.push({ frame, area, input })
    else if (await input.count() > 1) return
  }
  if (candidates.length !== 1) return
  const { frame, area, input } = candidates[0]!
  const copyright = frame.getByRole('radio', { name: /^(?:原创|自制|转载)$/u }).filter({ visible: true })
  for (const radio of await copyright.all()) {
    if (await radio.isChecked({ timeout })) return
  }
  const active = (): boolean => safe() && !page.isClosed() && editorLocation(page.url())
    && !frame.isDetached() && editorLocation(frame.url())
  const value = (await input.inputValue({ timeout })).trim()
  if (!emptyDeclaration.test(value) || !active()) return
  const semantic = area.getByRole('option', { name: '原创', exact: true }).filter({ visible: true })
  const styled = area.locator('.bcc-select-option, .bcc-option').filter({ hasText: /^\s*原创\s*$/u, visible: true })
  const original = semantic.or(styled)
  if (await original.count() === 0) {
    if (await input.getAttribute('aria-expanded', { timeout }) === 'true' || !active()) return
    await input.click({ timeout })
  }
  if (!active() || !emptyDeclaration.test((await input.inputValue({ timeout })).trim())) return
  const roleCount = await semantic.count()
  const choice = roleCount === 1 ? semantic : roleCount === 0 && await styled.count() === 1 ? styled : undefined
  if (choice && active()) await choice.click({ timeout })
}
