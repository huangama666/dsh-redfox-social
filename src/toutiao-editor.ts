/** Transfer text and images through Toutiao's official autosaving editor. */
import type { Locator, Page, Request, Response } from 'playwright-core'
import { composerFileInput, type ComposerFile } from './composer-file.ts'
import { prepareDomesticText, toutiaoTitleSelector } from './domestic-text-composer.ts'
import { editorialObject, type PlatformDraftResult } from './editorial-contract.ts'
import { acceptsFile } from './media-composer.ts'
import { bindPublicationTopics } from './native-publication-topics.ts'
import { isDecimalArticleId, isPublicationRejectionCode, type ComposerDraft, type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts'
import { commitBrowserPublication } from './publication-receipt.ts'

const origin = 'https://mp.toutiao.com'
const composerPath = '/profile_v4/graphic/publish'
const richEditor = '.ProseMirror[contenteditable="true"]'
const thumbnails = 'ul.image-list img, .pic-select-image-item img'
const saveOperations = new Set(['save', 'save_article', 'save_draft', 'edit_article_post'])
const publishOperations = new Set(['publish', 'submit', 'publish_article', 'publish_article_post'])
const uncertain = { state: 'uncertain' } as const

function inEditor(page: Page): boolean {
  const url = new URL(page.url())
  return url.origin === origin && url.pathname.replace(/\/$/, '') === composerPath
}

function signInPage(page: Page): boolean {
  const current = new URL(page.url())
  return /login|signin|passport|auth/.test(current.hostname + current.pathname)
}

async function uploadArticleImage(
  page: Page, editor: Locator, file: ComposerFile, timeout: number, safe: () => boolean,
): Promise<boolean> {
  const inline = editor.locator('input[type="file"]')
  const direct = await inline.count()
  if (direct > 0) {
    if (direct !== 1 || !acceptsFile(await inline.getAttribute('accept', { timeout }) ?? '', file) || !safe()) return false
    await inline.setInputFiles(composerFileInput(file), { timeout })
    return true
  }

  const imageTool = page.locator('.syl-toolbar-tool.image').filter({ visible: true })
  await imageTool.first().waitFor({ state: 'visible', timeout })
  if (!safe() || await imageTool.count() !== 1) return false
  await imageTool.click({ timeout })
  const upload = page.locator('.upload-btn input[type="file"]').filter({ visible: true })
  await upload.first().waitFor({ state: 'visible', timeout })
  if (await upload.count() !== 1 || !acceptsFile(await upload.getAttribute('accept', { timeout }) ?? '', file)) return false
  const panel = upload.locator('xpath=ancestor::*[.//*[self::button or @role="button"][normalize-space(.)="确定"]][1]')
  const element = await panel.elementHandle({ timeout })
  if (!element) return false
  try {
    if (!await element.evaluate(node => node !== document.body && node !== document.documentElement && node.isConnected)) return false
    const confirm = panel.getByRole('button', { name: '确定', exact: true }).filter({ visible: true })
    if (await confirm.count() !== 1) return false
    const existing = await element.$$eval(thumbnails, images => images.flatMap(image => image instanceof HTMLImageElement ? [image.src] : []))
    if (!safe()) return false
    await upload.setInputFiles(composerFileInput(file), { timeout })
    const loaded = await page.waitForFunction(({ panel, selector, before }) => {
      const sources = Array.from(panel.querySelectorAll(selector)).flatMap(image => image instanceof HTMLImageElement
        && image.complete && image.naturalWidth > 0 && image.src.startsWith('https:') ? [image.src] : [])
      return sources.length > before.length || sources.some(source => !before.includes(source))
    }, { panel: element, selector: thumbnails, before: existing }, { timeout })
    await loaded.dispose()
    if (!safe() || await confirm.count() !== 1) return false
    await confirm.click({ timeout })
    return true
  } finally {
    await element.dispose()
  }
}

async function appendImages(
  page: Page, images: readonly ComposerFile[], timeout: number, safe: () => boolean, beforeWrite?: () => boolean,
): Promise<boolean> {
  const editor = page.locator(richEditor).filter({ visible: true })
  await editor.first().waitFor({ state: 'visible', timeout })
  if (!safe() || await editor.count() !== 1 || await editor.locator('img').count() !== 0 || beforeWrite?.() === false) return false
  const element = await editor.elementHandle({ timeout })
  if (!element) return false
  try {
    for (const [index, image] of images.entries()) {
      if (!safe()) return false
      await element.evaluate(node => {
        if (!(node instanceof HTMLElement)) return
        node.focus()
        const selection = node.ownerDocument.getSelection()
        const range = node.ownerDocument.createRange()
        range.selectNodeContents(node)
        range.collapse(false)
        selection?.removeAllRanges()
        selection?.addRange(range)
      })
      if (!safe()) return false
      await element.press('Enter', { timeout })
      if (!await uploadArticleImage(page, editor, image, timeout, safe)) return false
      const inserted = await page.waitForFunction(({ node, count }) =>
        node.isConnected && Array.from(node.querySelectorAll('img')).filter(image => image.src.startsWith('https:')).length === count,
      { node: element, count: index + 1 }, { timeout })
      await inserted.dispose()
    }
    return safe()
  } finally {
    await element.dispose()
  }
}

/** Fill a new official article and append selected library images to its body.
 * @param page - New tab in the account browser.
 * @param draft - Title and body from the workbench.
 * @param images - Validated library files in the reviewed order.
 * @param timeout - Maximum wait per field, upload, or verification.
 * @param signal - Prevents further edits after cancellation.
 * @param beforeWrite - Optional claim of the saved revision before editing.
 * @returns Whether the complete requested article was present in the editor.
 */
export async function prepareToutiaoArticle(
  page: Page, draft: ComposerDraft, images: readonly ComposerFile[], timeout: number, signal: AbortSignal,
  beforeWrite?: () => boolean,
): Promise<boolean> {
  const safe = () => !signal.aborted && inEditor(page)
  if (!safe() || !await prepareDomesticText(page, 'jinritoutiao', draft, timeout, signal, beforeWrite)) return false
  const editor = page.locator(richEditor).filter({ visible: true })
  if (!await bindPublicationTopics(page, editor, 'jinritoutiao', draft.topics ?? [], timeout, safe)) return false
  return !images.length || await appendImages(page, images, timeout, safe, beforeWrite)
}

function isToutiaoWrite(request: Request, page: Page, operations: ReadonlySet<string>): boolean {
  if (request.method() !== 'POST' || request.serviceWorker() !== null) return false
  const url = new URL(request.url())
  const operation = url.pathname.split('/').filter(Boolean).at(-1)
  return url.origin === origin && url.pathname.includes('/article/') && request.frame().page() === page
    && operation !== undefined && operations.has(operation)
}

type ArticleReceipt = { readonly state: 'accepted'; readonly id: string } | { readonly state: 'rejected'; readonly code: number }

async function articleReceipt(response: Response, identifiers: readonly string[], publication: boolean): Promise<ArticleReceipt | undefined> {
  if (!response.ok()) return
  const text = await response.text()
  if (text.length > 64 * 1024) return
  const body = editorialObject(JSON.parse(text, (key, value: unknown, context?: { readonly source?: string }) =>
    typeof value === 'number' && identifiers.includes(key) && isDecimalArticleId(context?.source) ? context.source : value))
  if (!body) return
  const codes = ['code', 'err_no', 'errno', 'errcode'].filter(key => Object.hasOwn(body, key))
  if (codes.length ? codes.some(key => body[key] !== 0) : body.message !== 'success' && body.success !== true) {
    if (publication && body.success !== true && body.message !== 'success') {
      const rejected = new Set(codes.map(key => body[key]).filter(isPublicationRejectionCode))
      if (rejected.size === 1 && codes.every(key => isPublicationRejectionCode(body[key]))) {
        const code = rejected.values().next().value
        if (code !== undefined) return { state: 'rejected', code }
      }
    }
    return
  }
  const data = editorialObject(body.data)
  const id = identifiers.map(key => data?.[key]).find(isDecimalArticleId)
  if (id !== undefined) return { state: 'accepted', id }
}

async function readReceipt(page: Page, operations: ReadonlySet<string>, started: number, timeout: number): Promise<ArticleReceipt | undefined> {
  const publication = operations === publishOperations
  const identifiers = publication ? ['article_id', 'pgc_id', 'id'] : ['article_id', 'pgc_id', 'draft_id', 'id']
  try {
    const receipt = await page.waitForResponse(async response => {
      const request = response.request()
      return request.timing().startTime >= started && isToutiaoWrite(request, page, operations)
        && await articleReceipt(response, identifiers, publication).catch(() => undefined) !== undefined
    }, { timeout })
    return await articleReceipt(receipt, identifiers, publication)
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}

/** Fill a new official article and wait for a successful autosave response.
 * @param page - Composer opened in the signed-in Toutiao profile.
 * @param draft - Reviewed title and text from the saved workbench draft.
 * @param images - Ordered images from the same saved revision.
 * @param timeout - Deadline per editor operation and for the autosave response.
 * @param signal - Cancels further editing and the response wait.
 * @param reserve - Claim the current workbench revision before filling any fields.
 * @returns The platform's draft identifier or the certainty of a failed attempt.
 */
export async function saveToutiaoBrowserDraft(
  page: Page, draft: ComposerDraft, images: readonly ComposerFile[], timeout: number, signal: AbortSignal, reserve: () => boolean,
): Promise<PlatformDraftResult> {
  if (!inEditor(page)) {
    return { state: 'blocked', reason: signInPage(page) ? 'signInRequired' : 'unavailable' }
  }
  if (signal.aborted) return { state: 'blocked', reason: 'unavailable' }
  let claimed: boolean | undefined
  const prepared = await prepareToutiaoArticle(page, draft, images, timeout, signal, () => {
    claimed ??= reserve()
    return claimed
  })
  if (claimed !== true) return { state: 'blocked', reason: claimed === false ? 'conflict' : 'unavailable' }
  if (!prepared || signal.aborted) return uncertain

  const receipt = await readReceipt(page, saveOperations, Date.now(), timeout)
  return receipt?.state === 'accepted' ? { state: 'saved', id: receipt.id } : uncertain
}

async function reviewedImages(page: Page, draft: ComposerDraft, count: number, timeout: number): Promise<readonly string[] | undefined> {
  if (!inEditor(page)) return
  const title = page.locator(toutiaoTitleSelector).filter({ visible: true })
  const editor = page.locator(richEditor).filter({ visible: true })
  if (await title.count() !== 1 || await editor.count() !== 1 || await title.inputValue({ timeout }) !== draft.title) return
  const content = await editor.evaluate(node => {
    if (!(node instanceof HTMLElement)) return
    const topics = Array.from(node.querySelectorAll('a.tteditor-forum'), topic => topic.getAttribute('data-name')?.trim()
      ?? topic.textContent?.trim().replace(/^#|#$/g, ''))
    let text = node.innerText.trim()
    if (topics.length) {
      const suffix = node.querySelectorAll('a.tteditor-forum')
      for (const topic of Array.from(suffix).reverse()) {
        const label = topic.textContent?.trim() ?? ''
        if (!label || !text.endsWith(label)) return
        text = text.slice(0, -label.length).trimEnd()
      }
    }
    return { text, topics, images: Array.from(node.querySelectorAll('img'), image => image.src) }
  }, undefined, { timeout })
  if (content?.text === draft.body && JSON.stringify(content.topics) === JSON.stringify(draft.topics ?? [])
    && content.images.length === count && content.images.every(src => src.startsWith('https:'))) {
    return content.images
  }
}

/** Submit the exact reviewed Toutiao article and record its platform acceptance.
 * @param page - New official editor in the selected account browser.
 * @param path - Durable publication claim under the platform lease.
 * @param request - Approved saved article content and attachment identities.
 * @param images - Validated bytes for the ordered attachments.
 * @param timeout - Deadline for each browser operation or response.
 * @param signal - Prevents a further confirmation after cancellation.
 * @returns The platform's accepted submission identifier or a safely classified failure.
 */
export async function submitToutiaoFromBrowser(
  page: Page, path: string, request: Extract<PlatformSubmissionRequest, { platform: 'jinritoutiao' }>,
  images: readonly ComposerFile[], timeout: number, signal: AbortSignal,
): Promise<PlatformSubmissionResult> {
  const blocked = { ok: false, state: 'blocked', reason: 'composer' } as const
  if (!inEditor(page)) return signInPage(page) ? { ...blocked, reason: 'signInRequired' } : blocked
  const preview = page.getByRole('button', { name: '预览并发布', exact: true }).filter({ visible: true })
  let expected: readonly string[] | undefined
  let step: import('./platform-account-contract.ts').PlatformSubmissionBlockedReason = 'editorContent'
  try {
    if (!await prepareToutiaoArticle(page, request.draft, images, timeout, signal)) return { ...blocked, reason: step }
    step = 'releaseControl'
    await preview.first().waitFor({ state: 'visible', timeout })
    step = images.length ? 'mediaProcessing' : 'editorContent'
    expected = await reviewedImages(page, request.draft, images.length, timeout)
    if (!expected) return { ...blocked, reason: step }
    step = 'releaseControl'
    if (await preview.count() !== 1 || !await preview.isEnabled({ timeout })) return { ...blocked, reason: step }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return { ...blocked, reason: signal.aborted ? 'offline' : step }
  }
  const fingerprint = JSON.stringify(expected)
  const stillReviewed = async () => !signal.aborted
    && JSON.stringify(await reviewedImages(page, request.draft, images.length, timeout)) === fingerprint

  return commitBrowserPublication(path, request, signal, async () => {
    if (!await stillReviewed().catch(() => false) || signal.aborted) {
      return { state: 'not-attempted', reason: signal.aborted ? 'offline' : 'editorContent' }
    }
    const started = Date.now()
    let sent = false
    const remember = (outgoing: Request) => { if (isToutiaoWrite(outgoing, page, publishOperations)) sent = true }
    page.on('request', remember)
    const receipt = readReceipt(page, publishOperations, started, timeout)
    try {
      await preview.click({ timeout })
      const named = page.getByRole('button', { name: '确认发布', exact: true })
      const dialog = page.getByRole('dialog', { name: /^(确认发布|发布确认|预览并发布)$/ })
      const confirm = named.or(dialog.getByRole('button', { name: /^(确定|确认)$/ })).filter({ visible: true })
      const ready = confirm.first().waitFor({ state: 'visible', timeout }).then(() => true, () => false)
      if (await Promise.race([ready, receipt.then(() => false)]) && !sent && await stillReviewed()) {
        if (await confirm.count() === 1 && !sent && !signal.aborted) await confirm.click({ timeout })
      }
    } catch (error) {
      if (!(error instanceof Error)) throw error
      // The browser may navigate after accepting a click, so retain the response wait.
    } finally {
      page.off('request', remember)
    }
    return await receipt
  })
}
