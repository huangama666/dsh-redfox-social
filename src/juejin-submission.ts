/** Submit a reviewed Juejin article through the official editor. */
import type { Locator, Page, Response } from 'playwright-core'
import { prepareComposerDraft } from './composer-draft.ts'
import { creatorJson } from './creator-data.ts'
import { editorialObject } from './editorial-contract.ts'
import { isDecimalArticleId, isPublicationRejectionCode, type PlatformSubmissionBlockedReason,
  type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts'
import { commitBrowserPublication } from './publication-receipt.ts'

const origin = 'https://juejin.cn'
const start = origin + '/editor/drafts/new?v=2'
const unavailable = { ok: false, state: 'blocked', reason: 'composer' } as const
type Submission = Extract<PlatformSubmissionRequest, { platform: 'juejin' }>

function editorId(page: Page): string | undefined {
  const url = new URL(page.url())
  if (url.origin !== origin) return
  return url.pathname === '/editor/drafts/new' ? '' : /^\/editor\/drafts\/([1-9][0-9]{0,31})$/.exec(url.pathname)?.[1]
}

function exactText(locator: Locator, text: string): Locator {
  const escaped = text.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&')
  return locator.filter({ hasText: new RegExp('^\\s*' + escaped + '\\s*$') }).filter({ visible: true })
}

async function fillOptions(page: Page, popup: Locator, request: Submission, timeout: number, safe: () => boolean): Promise<boolean> {
  const { category, tag, summary } = request.options
  const item = exactText(popup.locator('.category-list .item'), category)
  if (!safe() || await item.count() !== 1) return false
  await item.click({ timeout })
  const picker = popup.locator('.byte-select').filter({ visible: true })
  const placeholder = popup.locator('.byte-select__placeholder').filter({ visible: true })
  if (!safe() || await picker.count() !== 1 || await placeholder.count() !== 1) return false
  await placeholder.click({ timeout })
  const search = picker.locator('input:not([type]), input[type="text"], input[type="search"]').filter({ visible: true })
  await search.first().waitFor({ state: 'visible', timeout })
  if (!safe() || await search.count() !== 1) return false
  await search.fill(tag, { timeout })
  const option = page.getByRole('option', { name: tag, exact: true })
    .or(exactText(page.locator('.byte-select__option, .byte-select-option'), tag)).filter({ visible: true })
  await option.first().waitFor({ state: 'visible', timeout })
  if (!safe() || await option.count() !== 1) return false
  await option.click({ timeout })
  const excerpt = popup.locator('textarea').filter({ visible: true })
  if (!safe() || await excerpt.count() !== 1) return false
  await excerpt.fill(summary, { timeout })
  return safe() && await excerpt.inputValue({ timeout }) === summary && await picker.getByText(tag, { exact: true }).count() === 1
}

async function stillReviewed(page: Page, popup: Locator, request: Submission, timeout: number): Promise<boolean> {
  const title = page.locator('input[placeholder*="标题"]:visible, .title-input input:visible')
  const markdown = page.locator('.CodeMirror:visible')
  if (await title.count() !== 1 || await markdown.count() !== 1 || await title.inputValue({ timeout }) !== request.draft.title) return false
  const body = await markdown.evaluate(node => {
    if ('CodeMirror' in node && node.CodeMirror && typeof node.CodeMirror === 'object' && 'getValue' in node.CodeMirror
      && typeof node.CodeMirror.getValue === 'function') return node.CodeMirror.getValue()
  }, undefined, { timeout })
  if (body !== request.draft.body) return false
  const choices = popup.locator('.category-list .item:is(.active, .selected, .is-active, .is-selected, [aria-selected="true"], [aria-checked="true"])')
  if (await choices.count() > 0 && await exactText(choices, request.options.category).count() !== 1) return false
  return await popup.locator('textarea:visible').inputValue({ timeout }) === request.options.summary
    && await popup.locator('.byte-select:visible').getByText(request.options.tag, { exact: true }).count() === 1
}

function isPublishResponse(response: Response, page: Page, draft: string): boolean {
  const request = response.request()
  const url = new URL(request.url())
  if (url.origin !== 'https://api.juejin.cn' || url.pathname !== '/content_api/v1/article/publish'
    || request.method() !== 'POST' || request.serviceWorker() !== null) return false
  try {
    if (request.frame() !== page.mainFrame()) return false
    const submitted = editorialObject(request.postDataJSON())?.draft_id
    return isDecimalArticleId(submitted) && (!draft || submitted === draft)
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return false
  }
}

/** Fill and submit a Juejin article with its explicitly approved settings.
 * @param page - New official editor in the owner's account browser.
 * @param path - Local durable submission claim under the account lease.
 * @param request - Reviewed article and exact category, tag, and summary.
 * @param timeout - Wait per editor action or receipt.
 * @param signal - Prevents new actions after the request is cancelled.
 * @returns The article link after official confirmation, or a safe failure.
 */
export async function submitJuejinFromBrowser(page: Page, path: string, request: Submission, timeout: number, signal: AbortSignal): Promise<PlatformSubmissionResult> {
  const account = await creatorJson(page, 'https://api.juejin.cn/user_api/v1/user/get', timeout)
  if (account && (account.err_no !== 0 || !isDecimalArticleId(editorialObject(account.data)?.user_id))) {
    return { ok: false, state: 'blocked', reason: 'signInRequired' }
  }
  const safe = () => !signal.aborted && editorId(page) !== undefined
  if (!account || !safe()) return unavailable
  const open = page.getByRole('button', { name: '发布', exact: true }).or(exactText(page.locator('.publish-btn'), '发布')).filter({ visible: true })
  const popup = page.locator('.publish-popup').filter({ visible: true })
  const confirm = popup.getByRole('button', { name: '确定并发布', exact: true })
    .or(exactText(popup.locator('.ui-btn.primary'), '确定并发布')).filter({ visible: true })
  let step: PlatformSubmissionBlockedReason = 'editorContent'
  try {
    if (!await prepareComposerDraft(page, 'juejin', start, request.draft, [], timeout, signal)) {
      return { ...unavailable, reason: signal.aborted ? 'offline' : step }
    }
    step = 'releaseControl'
    await open.first().waitFor({ state: 'visible', timeout })
    if (!safe() || await open.count() !== 1) return { ...unavailable, reason: step }
    await open.click({ timeout })
    step = 'editorSettings'
    await popup.first().waitFor({ state: 'visible', timeout })
    if (await popup.count() !== 1 || !await fillOptions(page, popup, request, timeout, safe)) return { ...unavailable, reason: step }
    step = 'releaseControl'
    if (!safe() || await confirm.count() !== 1 || !await confirm.isEnabled({ timeout })) return { ...unavailable, reason: step }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return { ...unavailable, reason: signal.aborted ? 'offline' : step }
  }

  return commitBrowserPublication(path, request, signal, async () => {
    if (!await stillReviewed(page, popup, request, timeout).catch(() => false) || !safe()) {
      return { state: 'not-attempted', reason: signal.aborted ? 'offline' : 'editorSettings' }
    }
    const draft = editorId(page)
    if (draft === undefined || signal.aborted) return { state: 'not-attempted', reason: 'offline' }
    const [receipt] = await Promise.allSettled([
      page.waitForResponse(response => isPublishResponse(response, page, draft), { timeout }), confirm.click({ timeout }),
    ])
    if (receipt.status !== 'fulfilled' || !receipt.value.ok()) return
    const payload = editorialObject(await receipt.value.json())
    if (isPublicationRejectionCode(payload?.err_no)) return { state: 'rejected', code: payload.err_no }
    if (payload?.err_no !== 0) return
    const article = editorialObject(payload.data)?.article_id
    if (isDecimalArticleId(article)) return origin + '/post/' + article
  })
}
