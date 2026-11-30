/** Verify one authorized video or graphic submission through the site's native creator pages. */
import { setTimeout as delay } from 'node:timers/promises'
import type { Page, Response } from 'playwright-core'
import type { ComposerFile } from './composer-draft.ts'
import { editorialObject } from './editorial-contract.ts'
import { mediaCaption, prepareDomesticComposer, reviewedCreatorControl, reviewedKuaishouImage } from './media-composer.ts'
import { isAcceptedSubmissionId, isPublicationRejectionCode, type PlatformSubmissionBlockedReason,
  type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts'
import { commitBrowserPublication } from './publication-receipt.ts'
import { isStudioVideoType } from './studio-contract.ts'

type Request = Extract<PlatformSubmissionRequest, { platform: 'kuaishou' | 'shipinhao' }>
type VideoPlatform = Request['platform']
type Work = { readonly id: string; readonly caption: string; readonly createdAt: number }
type Snapshot = { readonly identity: string; readonly works: readonly Work[] }
type Accepted = { readonly state: 'accepted'; readonly id: string }

const blocked = { ok: false, state: 'blocked', reason: 'composer' } as const
const signIn = { ok: false, state: 'blocked', reason: 'signInRequired' } as const
const mediaUnavailable = { ok: false, state: 'blocked', reason: 'media' } as const
const channelsCgi = /^(?:\/micro\/content)?\/cgi-bin\/mmfinderassistant-bin\/post\//
const managers = {
  kuaishou: { origin: 'https://cp.kuaishou.com', path: '/article/manage/video' },
  shipinhao: { origin: 'https://channels.weixin.qq.com', path: '/platform/post/list' },
} as const

function captionKey(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function visibleId(values: readonly unknown[]): string | undefined {
  return values.find((value): value is string => typeof value === 'string' && /^[A-Za-z0-9_@.+=/-]{1,256}$/.test(value))
}

async function nativeBody(response: Response | undefined): Promise<Readonly<Record<string, unknown>> | undefined> {
  if (!response?.ok()) return
  const raw = await response.text()
  if (raw.length > 2 * 1024 * 1024) return
  const ids = new Set(['id', 'uid', 'userId', 'user_id', 'photoId', 'photo_id', 'videoId', 'video_id',
    'workId', 'work_id', 'exportId', 'objectId'])
  return editorialObject(JSON.parse(raw, (key, value, context?: { source?: string }) =>
    typeof value === 'number' && ids.has(key) && /^\d+$/.test(context?.source ?? '') ? context?.source : value))
}

function onManager(page: Page, platform: VideoPlatform): boolean {
  const current = new URL(page.url())
  const expected = managers[platform]
  return current.origin === expected.origin && current.pathname.replace(/\/$/, '') === expected.path
}

function onPlatform(response: Response, page: Page, platform: VideoPlatform): URL | undefined {
  const target = new URL(response.url())
  const origin = managers[platform].origin
  const request = response.request()
  if (target.origin !== origin || request.serviceWorker() !== null) return
  try {
    const frame = request.frame()
    if (frame.page() === page && new URL(frame.url()).origin === origin) return target
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}

function channelsIdentity(fields: Readonly<Record<string, unknown>> | undefined): string | undefined {
  return visibleId([fields?._log_finder_id, fields?.finderUserName, fields?.finderUsername])
}

function requestFields(response: Response): Readonly<Record<string, unknown>> | undefined {
  try {
    return editorialObject(response.request().postDataJSON())
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}

function readWorks(platform: VideoPlatform, list: unknown): readonly Work[] | undefined {
  if (!Array.isArray(list) || list.length > 100) return
  const works: Work[] = []
  for (const value of list) {
    const item = editorialObject(value)
    if (!item) continue
    const description = editorialObject(item.desc)
    const id = (platform === 'shipinhao' ? [item.exportId, item.objectId]
      : [item.photoId, item.photo_id, item.videoId, item.video_id, item.workId, item.work_id, item.id])
      .find(candidate => isAcceptedSubmissionId(platform, candidate))
    if (typeof id !== 'string') continue
    const fields = platform === 'shipinhao' ? [description?.description]
      : [item.caption, item.description, item.desc, item.title, item.name]
    const caption = fields.find((text): text is string => typeof text === 'string' && text.trim().length > 0) ?? ''
    const time = Number(item.createTime ?? item.create_time ?? item.created_at ?? item.publishTime ?? item.publish_time ?? 0)
    works.push({ id, caption: captionKey(caption), createdAt: time < 1e11 ? time * 1_000 : time })
  }
  if (list.length && !works.length) return
  return works
}

async function snapshot(page: Page, platform: VideoPlatform, timeout: number, signal: AbortSignal): Promise<Snapshot | undefined> {
  if (signal.aborted) return
  const waitFor = (matches: (path: string) => boolean) => page.waitForResponse(response => {
    const target = onPlatform(response, page, platform)
    return target !== undefined && matches(target.pathname)
  }, { timeout }).catch(() => undefined)
  const workReply = waitFor(path => platform === 'shipinhao' ? channelsCgi.test(path) && path.endsWith('/post_list')
    : /^\/rest\/cp\//.test(path) && path.endsWith('/photo/list'))
  const accountReply = platform === 'kuaishou' ? waitFor(path => /^\/rest\/cp\//.test(path)
    && (path.endsWith('/home/userInfo') || path.endsWith('/common/pc/current/user'))) : undefined
  const manager = managers[platform]
  await page.goto(manager.origin + manager.path, { waitUntil: 'domcontentloaded', timeout })
  if (platform === 'shipinhao' && !onManager(page, platform) && !signal.aborted) {
    const here = new URL(page.url())
    if (here.origin === manager.origin && /^\/(?:platform\/?)?$/.test(here.pathname)) {
      const name = /^(?:内容管理|作品管理|视频管理)$/
      const link = page.getByRole('link', { name }).or(page.getByRole('button', { name })).filter({ visible: true })
      await link.first().waitFor({ state: 'visible', timeout })
      if (!signal.aborted && await link.count() === 1) {
        await link.click({ timeout })
        await page.waitForURL(url => url.origin === manager.origin && url.pathname.replace(/\/$/, '') === manager.path, { timeout })
      }
    }
  }
  if (!onManager(page, platform) || signal.aborted) return

  const [workResponse, accountResponse] = await Promise.all([workReply, accountReply])
  const workBody = await nativeBody(workResponse)
  if (!workResponse || (platform === 'shipinhao' ? workBody?.errCode !== 0 : workBody?.result !== 1 && workBody?.result !== undefined)) return
  const works = readWorks(platform, editorialObject(workBody?.data)?.list)
  if (!works || signal.aborted || !onManager(page, platform)) return
  if (platform === 'shipinhao') {
    const identity = channelsIdentity(requestFields(workResponse))
    if (identity) return { identity, works }
    return
  }
  const account = await nativeBody(accountResponse)
  if (!account || (account.result !== undefined && account.result !== 1)) return
  const data = editorialObject(account.data)
  const user = editorialObject(data?.userInfo) ?? editorialObject(data?.user) ?? editorialObject(account.userInfo) ?? data ?? account
  const identity = visibleId([user.userId, user.user_id, user.uid, user.id])
  if (identity) return { identity, works }
}

function channelsPublishResponse(response: Response, page: Page, draft: Request['draft'], account: string): boolean {
  const target = onPlatform(response, page, 'shipinhao')
  if (!target || !channelsCgi.test(target.pathname) || !target.pathname.endsWith('/post_create') || response.request().method() !== 'POST') return false
  const fields = requestFields(response)
  const description = editorialObject(fields?.objectDesc)
  const identity = channelsIdentity(fields)
  return (identity === undefined || identity === account) && description?.mediaType === 4 && Array.isArray(description.media)
    && description.media.length === 1 && typeof description.description === 'string'
    && captionKey(description.description) === captionKey(mediaCaption(draft))
}

async function readReceipt(
  page: Page, platform: VideoPlatform, baseline: Snapshot, draft: Request['draft'], at: number, timeout: number, signal: AbortSignal,
): Promise<Accepted | undefined> {
  const known = new Set(baseline.works.map(work => work.id))
  const caption = captionKey(mediaCaption(draft))
  const deadline = Date.now() + timeout * 2
  while (!signal.aborted && Date.now() < deadline) {
    const remaining = deadline - Date.now()
    const next = await snapshot(page, platform, Math.min(timeout, remaining), signal).catch(error => {
      if (!(error instanceof Error)) throw error
    })
    if (next && next.identity !== baseline.identity) return
    const matching = next?.works.filter(work => !known.has(work.id) && work.caption === caption
      && work.createdAt >= at - 5_000 && work.createdAt <= Date.now() + 5_000)
    if (matching?.length === 1) return { state: 'accepted', id: matching[0]!.id }
    if (matching && matching.length > 1) return
    if (Date.now() < deadline) await delay(Math.min(2_000, deadline - Date.now()), undefined, { signal })
  }
}

/** Submit one saved video or Kuaishou graphic by clicking the official editor once.
 * @param page - Creator editor in the dedicated platform browser.
 * @param target - Expected first-party editor entry URL.
 * @param path - Durable attempt file protected by the platform profile lease.
 * @param request - Previously reviewed platform text and ordered file identity.
 * @param files - Validated content-library video or Kuaishou image.
 * @param timeout - Deadline for a platform navigation and readback.
 * @param uploadTimeout - Deadline for the platform to make the uploaded file editable.
 * @param signal - Cancellation before the approved native action.
 * @returns A verified acknowledgement or a blocked or uncertain status.
 */
export async function submitCreatorVideoFromBrowser(
  page: Page, target: string, path: string, request: Request, files: readonly ComposerFile[], timeout: number,
  uploadTimeout: number, signal: AbortSignal,
): Promise<PlatformSubmissionResult> {
  const { platform, draft } = request
  const current = new URL(page.url())
  if (current.origin !== managers[platform].origin || /login|passport/i.test(current.pathname)) return signIn
  const mimeType = files[0]?.mimeType
  const graphic = platform === 'kuaishou' && (mimeType === 'image/jpeg' || mimeType === 'image/png')
  if (files.length !== 1 || (!graphic && !isStudioVideoType(mimeType))) return mediaUnavailable
  let observer: Page | undefined
  try {
    let baseline: Snapshot | undefined
    let preview: string | undefined
    let step: PlatformSubmissionBlockedReason = 'readback'
    try {
      observer = await page.context().newPage()
      baseline = await snapshot(observer, platform, timeout, signal)
      if (!onManager(observer, platform)) return signIn
      if (!baseline || signal.aborted) return { ...blocked, reason: signal.aborted ? 'offline' : step }
      await page.bringToFront()
      const transfer = await prepareDomesticComposer(page, platform, target, draft, files, uploadTimeout, signal)
      if (!transfer.prepared) return { ...blocked, reason: transfer.preparationReason }
      if (transfer.mediaSelected !== files.length) return mediaUnavailable
      step = 'releaseControl'
      if (!await reviewedCreatorControl(page, platform, target, draft, timeout)) return { ...blocked, reason: step }
      if (graphic) {
        step = 'mediaProcessing'
        preview = await reviewedKuaishouImage(page)
        if (!preview) return { ...blocked, reason: step }
      }
    } catch (error) {
      if (!(error instanceof Error)) throw error
      return { ...blocked, reason: signal.aborted ? 'offline' : step }
    }
    const reader = observer
    const before = baseline
    return await commitBrowserPublication(path, request, signal, async () => {
      const button = await reviewedCreatorControl(page, platform, target, draft, timeout).catch(error => {
        if (!(error instanceof Error)) throw error
      })
      if (!button) return { state: 'not-attempted', reason: 'releaseControl' }
      if (graphic && await reviewedKuaishouImage(page).catch(() => undefined) !== preview) {
        return { state: 'not-attempted', reason: 'mediaProcessing' }
      }
      if (signal.aborted) return { state: 'not-attempted', reason: 'offline' }
      const acknowledgement = platform === 'shipinhao'
        ? page.waitForResponse(response => channelsPublishResponse(response, page, draft, before.identity), { timeout }).catch(() => undefined)
        : undefined
      const clickedAt = Date.now()
      await button.click({ timeout })
      let code: number | undefined
      if (acknowledgement) {
        const outcome = await nativeBody(await acknowledgement)
        const data = editorialObject(outcome?.data)
        const id = data?.exportId ?? data?.objectId
        if (outcome?.errCode === 0 && isAcceptedSubmissionId(platform, id)) return { state: 'accepted', id }
        if (isPublicationRejectionCode(outcome?.errCode)) code = outcome.errCode
      }
      const receipt = await readReceipt(reader, platform, before, draft, clickedAt, timeout, signal)
      return receipt ?? (code === undefined ? undefined : { state: 'rejected', code })
    })
  } finally {
    if (observer) await observer.close().catch(() => undefined)
  }
}
