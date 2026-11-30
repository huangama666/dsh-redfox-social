/** Observe a single MP4 submission from an official Bilibili editor. */
import type { Frame, Locator, Page, Request, Response } from 'playwright-core'
import { editorialObject, readBilibiliReview, sameBilibiliSettings, type BilibiliReview } from './editorial-contract.ts'
import { isBilibiliSubmissionId, isPublicationRejectionCode, type ComposerDraft, type PlatformSubmissionResult,
  type PlatformSubmissionBlockedReason, type PublicationRetryId } from './platform-account-contract.ts'
import { commitBrowserPublication } from './publication-receipt.ts'

const origin = 'https://member.bilibili.com'
const uploadPath = /^\/platform\/upload\/video(?:\/|$)/

function editorUrl(value: string): boolean {
  const url = new URL(value)
  return url.origin === origin && uploadPath.test(url.pathname) && url.searchParams.get('type') !== 'edit'
    && !url.searchParams.has('bvid') && !url.searchParams.has('aid')
}

function submitRequest(request: Request): boolean {
  if (request.method() !== 'POST' || request.serviceWorker() !== null) return false
  const target = new URL(request.url())
  if (target.origin !== origin || !/^\/x\/vu\/web\/add(?:\/v3)?$/.test(target.pathname)) return false
  try {
    return editorUrl(request.frame().url())
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return false
  }
}

function normalize(text: string): string {
  return text.replace(/\r\n?/g, '\n').trim()
}

function submittedDraft(request: Request, draft: ComposerDraft, tags?: readonly string[], batch = false): boolean {
  if (!submitRequest(request)) return false
  try {
    const fields = editorialObject(request.postDataJSON())
    const desc = fields?.desc ?? ''
    const submittedTags = typeof fields?.tag === 'string' ? fields.tag.split(',').map(tag => tag.trim()).sort() : undefined
    return fields?.title === draft.title && typeof desc === 'string' && normalize(desc) === normalize(draft.body)
      && Array.isArray(fields.videos) && fields.videos.length === 1
      && (!batch || fields.copyright === 1 || fields.copyright === '1')
      && (tags === undefined || JSON.stringify(submittedTags) === JSON.stringify([...tags].sort()))
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return false
  }
}

function receiptId(payload: Readonly<Record<string, unknown>>): string | undefined {
  const data = editorialObject(payload.data)
  if (isBilibiliSubmissionId(data?.bvid)) return data.bvid
  const aid = typeof data?.aid === 'string' || Number.isSafeInteger(data?.aid) ? 'av' + String(data?.aid) : undefined
  if (isBilibiliSubmissionId(aid)) return aid
}

async function readReview(page: Page, draft: ComposerDraft, requireEnabled = true, batch = false): Promise<{ readonly settings: BilibiliReview; readonly button: Locator } | undefined> {
  if (page.isClosed() || !editorUrl(page.url())) return
  const matches = []
  for (const frame of page.frames().filter(item => editorUrl(item.url()))) {
    const button = frame.getByRole('button', { name: '立即投稿', exact: true }).filter({ visible: true })
      .or(frame.locator('button, [role="button"], .submit-btn').filter({ hasText: /^\s*立即投稿\s*$/, visible: true }))
    if (await button.count() !== 1) continue
    const review = await frame.locator('body').evaluate((body, batch) => {
      const visible = (el: Element): boolean => el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible'
      const single = (selector: string): Element | undefined => {
        const items = [...body.querySelectorAll(selector)].filter(visible)
        return items.length === 1 ? items[0] : undefined
      }
      const titleField = single('input[placeholder="请输入稿件标题"], input[placeholder*="标题"]')
      const title = titleField instanceof HTMLInputElement ? titleField.value.trim() : ''
      const desc = single('.ql-editor[contenteditable="true"], textarea[placeholder*="简介"], [contenteditable="true"][data-placeholder*="简介"]')
      const description = desc instanceof HTMLTextAreaElement ? desc.value
        : desc instanceof HTMLElement ? desc.innerText : undefined
      const category = single('.video-human-type .select-controller p.select-item-cont')?.textContent?.trim()
        ?? single('.video-human-type .select-controller')?.textContent?.trim()
      const statement = [...body.querySelectorAll<HTMLInputElement>('.statement-content .bcc-select input')]
        .filter(visible).map(input => input.value.trim()).filter(Boolean)
      const tags = [...body.querySelectorAll('.tag-container svg.close')].filter(visible)
        .map(button => button.parentElement?.textContent?.trim()).filter(Boolean)
      let declaration = statement.join(' / ')
      if (batch && /^(?:原创|自制|请选择(?:创作声明)?|创作声明)?$/u.test(declaration)) {
        const checked = [...body.querySelectorAll('input[type="radio"]:checked, [role="radio"][aria-checked="true"]')]
        const labels = checked.flatMap(node => {
          if (node instanceof HTMLInputElement && node.labels) {
            if (node.closest('[role="radio"][aria-checked="true"]')) return []
            const names = [...node.labels].filter(visible).map(label => label.textContent?.trim())
            if (names.length) return names
          }
          return visible(node) ? [node.getAttribute('aria-label')?.trim() ?? node.textContent?.trim()] : []
        })
        const original = labels.filter(label => label === '自制' || label === '原创').length === 1
        const reposted = labels.some(label => label === '转载')
        if (reposted) declaration = '转载'
        else if (original || declaration === '原创' || declaration === '自制') declaration = '原创'
      }
      return { title, description, category, declaration, tags }
    }, batch)
    const settings = readBilibiliReview(review)
    if (settings && !/^(?:请?选择|分区)/.test(settings.category) && !/^(?:请选择|创作声明)$/.test(settings.declaration)
      && review.title === draft.title && typeof review.description === 'string'
      && normalize(review.description) === normalize(draft.body) && (!requireEnabled || await button.isEnabled())) matches.push({ settings, button })
  }
  if (!page.isClosed() && editorUrl(page.url()) && matches.length === 1) return matches[0]
}

/** Read the settings chosen by the owner in the first-party browser.
 * @param page - Editor previously prepared for this stored draft.
 * @param draft - Approved content in the local publish center.
 * @returns Current category, declaration, and tags, or undefined for incomplete or changed content.
 */
export async function inspectBilibiliReview(page: Page, draft: ComposerDraft): Promise<BilibiliReview | undefined> {
  return (await readReview(page, draft))?.settings
}

/** Read the approved settings and wait for an uploaded video to become actionable.
 * @param page - Prepared first-party Bilibili editor.
 * @param draft - Saved text and video selected by the user.
 * @param approved - Category, declaration, and tags authorized in the batch.
 * @param timeout - Creator-upload deadline for the native release control.
 * @param signal - Cancels admission to the next stage.
 * @returns Exact native settings after the release control passes its actionability check.
 */
export async function inspectBilibiliBatchReview(
  page: Page, draft: ComposerDraft, approved: BilibiliReview, timeout: number, signal: AbortSignal,
): Promise<BilibiliReview | undefined> {
  const review = await readReview(page, draft, false, true)
  if (!review || !sameBilibiliSettings(approved, review.settings) || signal.aborted) return
  await review.button.click({ trial: true, timeout })
  if (signal.aborted) return
  const current = await readReview(page, draft, true, true)
  if (current && sameBilibiliSettings(approved, current.settings)) return current.settings
}

async function hasDefaultCover(dialog: Locator): Promise<boolean> {
  if (await dialog.count() !== 1) return false
  return dialog.evaluate(node => {
    const images = [...node.querySelectorAll('img')].filter(image => {
      if (!image.complete || image.naturalWidth < 120 || image.naturalHeight < 60
        || !image.getClientRects().length || getComputedStyle(image).visibility !== 'visible') return false
      const source = new URL(image.currentSrc || image.src, document.baseURI)
      if (source.protocol === 'blob:') return source.origin === location.origin
      return source.protocol === 'https:' && /(?:^|\.)hdslb\.com$/u.test(source.hostname)
        && source.pathname.startsWith('/bfs/archive/')
    })
    if (images.length === 1) return true
    return images.filter(image => image.closest('[aria-selected="true"], [aria-checked="true"]')).length === 1
  })
}

/** Identify the first official Bilibili form control requiring owner attention.
 * @param page - Prepared composer in the creator browser.
 * @param draft - Saved text and attachment from the reviewed workbench revision.
 * @param approved - Approved batch settings when exact values were selected.
 * @returns A typed reason derived from the current official form.
 */
export async function bilibiliReviewProblem(page: Page, draft: ComposerDraft, approved?: BilibiliReview): Promise<PlatformSubmissionBlockedReason> {
  if (page.isClosed()) return 'offline'
  if (!editorUrl(page.url())) return 'composer'
  const cover = page.getByRole('dialog').or(page.locator('.bcc-dialog')).filter({ hasText: /封面制作|确认封面/, visible: true })
  if (await cover.count() > 0) return 'bilibiliCover'
  const native = await readReview(page, draft, false, approved !== undefined)
  if (native) {
    if (approved && native.settings.category !== approved.category) return 'bilibiliCategory'
    if (approved && native.settings.declaration !== approved.declaration) return 'bilibiliDeclaration'
    if (approved && !sameBilibiliSettings(native.settings, approved)) return 'bilibiliTags'
    return 'releaseControl'
  }
  for (const frame of page.frames().filter(item => editorUrl(item.url()))) {
    const category = frame.locator('.video-human-type .select-controller').filter({ visible: true })
    if (await category.count() !== 1) continue
    const visibleText = (locator: Locator): Promise<string> => locator.evaluateAll(nodes => nodes.map(node => node.textContent ?? '').join(' '))
    const selected = (await visibleText(category)).trim()
    if (!selected || /^(?:请?选择|分区)/.test(selected)) return 'bilibiliCategory'
    const declarations = frame.locator('.statement-content .bcc-select input').filter({ visible: true })
    const value = await declarations.evaluateAll(nodes => nodes.map(node => node instanceof HTMLInputElement ? node.value.trim() : '').join(''))
    const checked = frame.locator('input[type="radio"]:checked, [role="radio"][aria-checked="true"]')
    if ((!value || /^(?:请选择|创作声明)$/.test(value)) && (!approved || await checked.count() === 0)) return 'bilibiliDeclaration'
    const tags = frame.locator('.tag-container svg.close').filter({ visible: true })
    const count = await tags.count()
    if (count < 1 || count > 10 || (approved && count !== approved.tags.length)) return 'bilibiliTags'
    return 'editorContent'
  }
  return 'mediaProcessing'
}

/** Submit the prepared Bilibili editor once after a matching workbench confirmation.
 * @param page - Dedicated official editor that shows the reviewed fields.
 * @param path - Durable attempt file under the browser profile lease.
 * @param draft - Exact saved title, body, and library video held by the handoff.
 * @param approved - Values shown when the owner confirmed submission.
 * @param timeout - Deadline for the official controls and receipt.
 * @param signal - Cancellation before the click.
 * @param batch - Require proof of a generated cover before accepting an additional native cover prompt.
 * @param retryId - The rejected generation the owner explicitly approved replacing, when retrying.
 * @returns Accepted receipt, blocked action, or a guarded uncertain outcome.
 */
export async function submitBilibiliReview(page: Page, path: string, draft: ComposerDraft, approved: BilibiliReview,
  timeout: number, signal: AbortSignal, batch = false, retryId?: PublicationRetryId): Promise<PlatformSubmissionResult> {
  return commitBrowserPublication(path, { platform: 'bilibili', draft, ...(retryId && { retryId }) }, signal, async () => {
    const same = (review: Awaited<ReturnType<typeof readReview>>): review is NonNullable<typeof review> =>
      !!review && sameBilibiliSettings(approved, review.settings)
    const review = await readReview(page, draft, true, batch).catch(error => {
      if (!(error instanceof Error)) throw error
      return undefined
    })
    if (!same(review)) return { state: 'not-attempted', reason: await bilibiliReviewProblem(page, draft, approved).catch(() => 'editorSettings') }
    try {
      await review.button.click({ trial: true, timeout })
    } catch (error) {
      if (!(error instanceof Error)) throw error
      return { state: 'not-attempted', reason: 'releaseControl' }
    }
    const current = await readReview(page, draft, true, batch).catch(error => {
      if (!(error instanceof Error)) throw error
      return undefined
    })
    if (!same(current)) return { state: 'not-attempted', reason: await bilibiliReviewProblem(page, draft, approved).catch(() => 'editorSettings') }
    if (signal.aborted) return { state: 'not-attempted', reason: 'offline' }
    let requestStarted = false
    const onRequest = (request: Request): void => { if (submitRequest(request)) requestStarted = true }
    page.on('request', onRequest)
    try {
      const response = page.waitForResponse(value => submittedDraft(value.request(), draft, approved.tags, batch), { timeout }).catch(() => undefined)
      await current.button.click({ timeout })
      if (!requestStarted) {
        const dialog = page.getByRole('dialog').or(page.locator('.bcc-dialog'))
          .filter({ hasText: /封面制作|确认封面/, visible: true })
        const confirm = dialog.getByRole('button', { name: '确定', exact: true }).filter({ visible: true })
        const shown = confirm.first().waitFor({ state: 'visible', timeout: Math.min(5_000, timeout) }).then(() => true, () => false)
        if (await Promise.race([shown, response.then(() => false)]) && editorUrl(page.url()) && !signal.aborted
          && await confirm.count() === 1 && !requestStarted) {
          if (batch) {
            const current = await readReview(page, draft, false, true)
            const cover = await hasDefaultCover(dialog)
            // This native dialog requires a separate confirmation before the platform submits the video.
            if ((!same(current) || !cover) && !requestStarted) {
              return { state: 'not-attempted', reason: cover ? 'editorSettings' : 'bilibiliCover' }
            }
          }
          if (!signal.aborted && editorUrl(page.url()) && !requestStarted) await confirm.click({ timeout })
        }
      }
      const received = await response
      const payload = received?.ok() ? editorialObject(await received.json()) : undefined
      if (isPublicationRejectionCode(payload?.code)) return { state: 'rejected', code: payload.code }
      const id = payload?.code === 0 ? receiptId(payload) : undefined
      if (id) return { state: 'accepted', id }
    } finally {
      page.off('request', onRequest)
    }
  })
}

/** Attach a receipt observer to the submitted draft's creator tab.
 * @param page - Prepared first-party Bilibili editor.
 * @param draft - Title and description written by the workbench for this handoff.
 * @param lifetime - Plugin shutdown signal.
 * @param done - Report a matching accepted upload or the editor result.
 */
export function watchBilibiliSubmission(
  page: Page, draft: ComposerDraft, lifetime: AbortSignal,
  done: (result: 'rejected' | 'closed' | { readonly id: string }) => void,
): void {
  if (lifetime.aborted) return
  if (page.isClosed() || !editorUrl(page.url())) {
    done('closed')
    return
  }
  const pending = new Set<Request>()
  let active = true
  let left = false

  function cleanup(): void {
    active = false
    lifetime.removeEventListener('abort', cleanup)
    page.off('request', onRequest)
    page.off('response', onResponse)
    page.off('requestfailed', settle)
    page.off('framenavigated', onFrame)
    page.off('close', onClose)
    pending.clear()
  }

  function onClose(): void {
    left = true
    if (!active || pending.size) return
    cleanup()
    done('closed')
  }

  function onFrame(frame: Frame): void {
    if (frame === page.mainFrame() && !editorUrl(frame.url())) onClose()
  }

  function onRequest(request: Request): void {
    if (!left && submittedDraft(request, draft)) pending.add(request)
  }

  function settle(request: Request): void {
    pending.delete(request)
    if (left) onClose()
  }

  function onResponse(response: Response): void {
    const request = response.request()
    if (!pending.has(request)) return
    void (async () => {
      try {
        const payload = response.ok() ? editorialObject(await response.json()) : undefined
        if (!active || !payload || typeof payload.code !== 'number') return
        if (payload.code !== 0) {
          done('rejected')
          return
        }
        const id = receiptId(payload)
        if (id) {
          cleanup()
          done({ id })
        }
      } catch (error) {
        if (!(error instanceof Error)) throw error
      } finally {
        settle(request)
      }
    })()
  }

  lifetime.addEventListener('abort', cleanup, { once: true })
  page.on('request', onRequest)
  page.on('response', onResponse)
  page.on('requestfailed', settle)
  page.on('framenavigated', onFrame)
  page.on('close', onClose)
}
