/** Submit approved media through official creator controls and require a platform receipt. */
import { setTimeout as delay } from 'node:timers/promises'
import type { Page, Request, Response } from 'playwright-core'
import type { ComposerFile } from './composer-draft.ts'
import { hasDouyinVerification } from './douyin-verification.ts'
import { editorialObject } from './editorial-contract.ts'
import { matchesDomesticComposer, prepareDomesticComposer } from './media-composer.ts'
import { isAcceptedSubmissionId, isPublicationRejectionCode, type PlatformSubmissionBlockedReason,
  type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts'
import { commitBrowserPublication } from './publication-receipt.ts'
import { isStudioVideoType } from './studio-contract.ts'
import { matchesXiaohongshuTopics } from './native-publication-topics.ts'

type MediaSubmission = Extract<PlatformSubmissionRequest, { platform: 'xiaohongshu' | 'douyin' }>
type Receipt = { readonly state: 'accepted'; readonly id: string }
type Declined = { readonly state: 'rejected'; readonly code: number }

const douyinOrigin = 'https://creator.douyin.com'
const douyinManagePath = '/creator-micro/content/manage'
const douyinProfilePath = '/web/api/media/user/info/?aid=1128'
const douyinWorksPath = '/janus/douyin/creator/pc/work_list?count=20&max_cursor=0&status=0&scene=7&device_platform=webapp&aid=2906'
const xhsOrigin = 'https://creator.xiaohongshu.com'
const replyLimit = 1024 * 1024
const blocked = { ok: false, state: 'blocked', reason: 'composer' } as const
const mediaBlocked = { ok: false, state: 'blocked', reason: 'media' } as const

function xhsNoteRequest(page: Page, request: Request): boolean {
  const url = new URL(request.url())
  if (request.method() !== 'POST' || url.pathname !== '/web_api/sns/v2/note'
    || (url.origin !== 'https://edith.xiaohongshu.com' && url.origin !== xhsOrigin)) return false
  try {
    return request.frame() === page.mainFrame()
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return false
  }
}

/** Match a native Xiaohongshu request to the approved editor text.
 * @param page - The Xiaohongshu editor opened for this draft.
 * @param request - A request initiated by the editor.
 * @param draft - Text saved in the workbench before opening the creator editor.
 * @returns Whether this is a note submission for the approved text.
 */
export function isReviewedXhsRequest(page: Page, request: Request, draft: MediaSubmission['draft']): boolean {
  if (!xhsNoteRequest(page, request)) return false
  try {
    const data = editorialObject(request.postDataJSON())
    const note = editorialObject(data?.common)
    if (note?.title !== draft.title) return false
    const topics = draft.topics ?? []
    return topics.length
      ? typeof note.desc === 'string' && matchesXiaohongshuTopics(note.desc, draft.body, topics)
      : note.desc === draft.body || (note.desc === undefined && draft.body === '')
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return false
  }
}

/** Read the note identifier from a matched Xiaohongshu submission response.
 * @param response - Reply to the already matched native editor request.
 * @returns The accepted note, when the official response confirms it.
 */
export async function readXhsNoteReceipt(response: Response | undefined): Promise<Receipt | undefined> {
  const outcome = await readXhsOutcome(response)
  if (outcome?.state === 'accepted') return outcome
}

async function readXhsOutcome(response: Response | undefined): Promise<Receipt | Declined | undefined> {
  if (!response?.ok()) return
  const raw = await response.text()
  if (raw.length > replyLimit) return
  const result = editorialObject(JSON.parse(raw))
  if (result?.success === false) {
    const code = [result.code, result.result].find(isPublicationRejectionCode)
    if (code !== undefined) return { state: 'rejected', code }
  }
  if (result?.success !== true || (result.result !== undefined && result.result !== 0)
    || (result.code !== undefined && result.code !== 0)) return
  const data = editorialObject(result.data)
  const id = [data?.note_id, data?.noteId, result.note_id].find(value => isAcceptedSubmissionId('xiaohongshu', value))
  if (typeof id === 'string') return { state: 'accepted', id }
}

async function receiveXhsNote(
  page: Page, draft: MediaSubmission['draft'], click: () => Promise<void>, timeout: number, signal: AbortSignal,
): Promise<Receipt | Declined | undefined> {
  let postStarted = false
  const onRequest = (request: Request): void => { if (xhsNoteRequest(page, request)) postStarted = true }
  page.on('request', onRequest)
  try {
    const response = page.waitForResponse(value => isReviewedXhsRequest(page, value.request(), draft), { timeout })
      .catch(() => undefined)
    await click()
    if (!postStarted) {
      const confirm = page.getByRole('dialog').getByRole('button', { name: /^(?:确认|确定|继续|立即)发布$/ }).filter({ visible: true })
      const showConfirm = confirm.waitFor({ state: 'visible', timeout: Math.min(timeout, 5_000) }).then(() => true, () => false)
      if (await Promise.race([showConfirm, response.then(() => false)]) && !postStarted && !signal.aborted
        && new URL(page.url()).origin === xhsOrigin && await confirm.count() === 1 && !postStarted) await confirm.click({ timeout })
    }
    return await readXhsOutcome(await response)
  } finally {
    page.off('request', onRequest)
  }
}

function douyinManage(url: string): boolean {
  const at = new URL(url)
  return at.origin === douyinOrigin && at.pathname.replace(/\/$/, '') === douyinManagePath
}

async function douyinData(page: Page, path: string, timeout: number): Promise<Readonly<Record<string, unknown>> | undefined> {
  if (!douyinManage(page.url())) return
  const raw = await page.evaluate(async ({ origin, manage, path, timeout, limit }) => {
    if (location.origin !== origin || location.pathname.replace(/\/$/, '') !== manage) return
    const response = await fetch(path, { credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(timeout) })
    if (!response.ok) return
    const body = await response.text()
    if (body.length <= limit) return body
  }, { origin: douyinOrigin, manage: douyinManagePath, path, timeout, limit: replyLimit }).catch(() => undefined)
  if (!raw) return
  const identifiers = new Set(['uid', 'aweme_id', 'item_id', 'id'])
  const parsed = editorialObject(JSON.parse(raw, (key, value, context?: { source?: string }) =>
    typeof value === 'number' && identifiers.has(key) && isAcceptedSubmissionId('douyin', context?.source) ? context.source : value))
  if (parsed?.status_code === 0 || parsed?.status_code === undefined) return parsed
}

async function douyinAccount(page: Page, timeout: number): Promise<string | undefined> {
  const reply = await douyinData(page, douyinProfilePath, timeout)
  const user = editorialObject(reply?.user_info) ?? editorialObject(reply?.user)
  return [user?.uid, user?.sec_uid, user?.open_id].find((value): value is string =>
    typeof value === 'string' && value.length > 0 && value.length <= 128)
}

type Work = { readonly id: string; readonly title: string; readonly caption: string; readonly time: number }

async function douyinWorks(page: Page, timeout: number): Promise<readonly Work[] | undefined> {
  const reply = await douyinData(page, douyinWorksPath, timeout)
  const data = editorialObject(reply?.data)
  const list = [data?.work_list, reply?.aweme_list, data?.aweme_list, reply?.items].find(Array.isArray)
  if (!list) return
  const works: Work[] = []
  for (const item of list) {
    const work = editorialObject(item)
    const id = [work?.aweme_id, work?.item_id, work?.id].find(value => isAcceptedSubmissionId('douyin', value))
    if (typeof id !== 'string') return
    const epoch = Number(work?.create_time ?? work?.public_time)
    const time = epoch < 1e11 ? epoch * 1_000 : epoch
    const title = typeof work?.title === 'string' ? work.title.trim() : ''
    const caption = typeof work?.desc === 'string' ? work.desc.trim() : ''
    works.push({ id, title, caption, time })
  }
  return works
}

async function readDouyinReceipt(
  page: Page, composer: Page, account: string, baseline: readonly Work[], draft: MediaSubmission['draft'], clickedAt: number,
  timeout: number, verificationTimeout: number, signal: AbortSignal, onVerification?: (visible: boolean) => void,
): Promise<Receipt | { readonly state: 'uncertain'; readonly reason: 'verification' } | undefined> {
  const known = new Set(baseline.map(work => work.id))
  const captions = new Set([draft.title, [draft.title, draft.body].filter(Boolean).join('\n\n')])
  let deadline = Date.now() + timeout
  let verificationDeadline: number | undefined
  let verifying = false
  while (!signal.aborted && Date.now() < deadline) {
    if (await hasDouyinVerification(composer)) {
      if (verificationDeadline === undefined) {
        verificationDeadline = Date.now() + verificationTimeout
        deadline = verificationDeadline + timeout
        await composer.bringToFront()
      }
      const wait = verificationDeadline - Date.now()
      if (wait <= 0) return { state: 'uncertain', reason: 'verification' }
      if (!verifying) onVerification?.(true)
      verifying = true
      await delay(Math.min(wait, 1_500), undefined, { signal }).catch(error => {
        if (!signal.aborted) throw error
      })
      if (signal.aborted) return { state: 'uncertain', reason: 'verification' }
      continue
    }
    if (verifying) {
      deadline = Math.min(deadline, Date.now() + timeout)
      verifying = false
      onVerification?.(false)
    }
    const remaining = Math.min(timeout, deadline - Date.now())
    if (remaining <= 0) return
    const [currentAccount, works] = await Promise.all([douyinAccount(page, remaining), douyinWorks(page, remaining)])
    if (currentAccount !== undefined && currentAccount !== account) return
    const matches = currentAccount === account ? works?.filter(work => {
      if (known.has(work.id) || !(work.time >= clickedAt - 2_000 && work.time <= Date.now() + 2_000)) return false
      if (work.title && work.title !== draft.title) return false
      if (work.title && work.caption === draft.body) return true
      return work.caption ? captions.has(work.caption) : work.title === draft.title
    }) : undefined
    if (matches?.length === 1) return { state: 'accepted', id: matches[0]!.id }
    if (matches && matches.length > 1) return
    if (Date.now() < deadline) await delay(Math.min(deadline - Date.now(), 1_500), undefined, { signal })
  }
}

/** Submit a saved media draft after validating the native composer and its receipt channel.
 * @param page - Newly opened creator tab in the platform's dedicated profile.
 * @param target - First-party composer URL used to open the tab.
 * @param path - Durable attempt file protected by the profile lease.
 * @param request - Owner-approved draft and attachment identifiers.
 * @param files - Validated bytes for the approved attachments.
 * @param timeout - Maximum wait for each native control, readback, and receipt.
 * @param uploadTimeout - Deadline for native media processing or owner verification in the official browser.
 * @param signal - Cancellation before the native release action.
 * @param onVerification - Reflect whether the official tab is awaiting verification.
 * @returns Verified acceptance or an outcome that accurately describes whether a click may have occurred.
 */
export async function submitDomesticMediaFromBrowser(
  page: Page, target: string, path: string, request: MediaSubmission, files: readonly ComposerFile[], timeout: number,
  uploadTimeout: number, signal: AbortSignal, onVerification?: (visible: boolean) => void,
): Promise<PlatformSubmissionResult> {
  const { platform, draft } = request
  const at = new URL(page.url())
  if (at.origin !== new URL(target).origin || /(?:^|\/)login(?:\/|$)/i.test(at.pathname) ||
    (platform === 'douyin' && await hasDouyinVerification(page)) ||
    await page.getByRole('dialog').filter({ hasText: /扫码登录|账号密码登录/ }).filter({ visible: true }).count()) {
    return { ok: false, state: 'blocked', reason: 'signInRequired' }
  }
  if (!files.length || files.length !== draft.mediaAssets?.length) return mediaBlocked
  const isVideo = isStudioVideoType(files[0]?.mimeType)
  const prepared = await prepareDomesticComposer(page, platform, target, draft, files, isVideo ? uploadTimeout : timeout, signal)
  if (!prepared.prepared) return { ...blocked, reason: prepared.preparationReason }
  if (prepared.mediaSelected !== files.length) return mediaBlocked
  if (signal.aborted) return { ...blocked, reason: 'offline' }

  const native = page.getByRole('button', { name: '发布', exact: true })
  const button = (platform === 'xiaohongshu' ? native.or(page.locator('xhs-publish-btn button, .publish-page-publish-btn button.bg-red')) : native)
    .filter({ visible: true })
  const xhsControl = page.locator('xhs-publish-btn').filter({ visible: true })
  const images = platform === 'xiaohongshu' && !isVideo ? files.length : undefined
  const previews = page.locator('.img-preview-area .pr').filter({ visible: true })
  const matches = async () => (platform !== 'xiaohongshu'
    || await xhsControl.and(page.locator('[submit-disabled="true"], [is-publish="false"]')).count() === 0)
    && (images === undefined || await previews.count() === images)
    && await matchesDomesticComposer(page, platform, target, draft)
  let observer: Page | undefined
  let baseline: readonly Work[] | undefined
  let account: string | undefined
  try {
    let step: PlatformSubmissionBlockedReason = platform === 'douyin' ? 'readback' : 'releaseControl'
    try {
      if (platform === 'douyin') {
        observer = await page.context().newPage()
        await observer.goto(douyinOrigin + douyinManagePath, { waitUntil: 'domcontentloaded', timeout })
        if (!douyinManage(observer.url())) return { ok: false, state: 'blocked', reason: 'signInRequired' }
        const [creator, works] = await Promise.all([douyinAccount(observer, timeout), douyinWorks(observer, timeout)])
        if (!creator || !works) return { ...blocked, reason: 'readback' }
        account = creator
        baseline = works
        await page.bringToFront()
      }
      step = 'releaseControl'
      const controls = platform === 'xiaohongshu' ? button.or(xhsControl) : button
      await controls.first().waitFor({ state: 'visible', timeout })
      if (await button.count() !== 1) return { ...blocked, reason: step }
      await button.click({ trial: true, timeout })
    } catch (error) {
      if (!(error instanceof Error)) throw error
      return { ...blocked, reason: signal.aborted ? 'offline' : step }
    }
    return await commitBrowserPublication(path, request, signal, async () => {
      if (await button.count() !== 1 || !await button.isEnabled({ timeout }).catch(() => false)) return { state: 'not-attempted', reason: 'releaseControl' }
      if (!await matches().catch(() => false)) return { state: 'not-attempted', reason: 'editorContent' }
      if (signal.aborted) return { state: 'not-attempted', reason: 'offline' }
      if (platform === 'xiaohongshu') return await receiveXhsNote(page, draft, () => button.click({ timeout }), timeout, signal)
      if (!observer || !baseline || !account) return { state: 'not-attempted', reason: 'readback' }
      const clickedAt = Date.now()
      await button.click({ timeout })
      return await readDouyinReceipt(observer, page, account, baseline, draft, clickedAt, timeout, uploadTimeout, signal, onVerification)
    })
  } finally {
    onVerification?.(false)
    if (observer) await observer.close().catch(() => undefined)
  }
}
