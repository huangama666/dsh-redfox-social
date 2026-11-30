/** Confirmed X publishing with exact attachment review and a visible post receipt. */
import type { Page } from 'playwright-core'
import { fillXComposer, type ComposerFile } from './composer-draft.ts'
import { isPlatformPostUrl, type PlatformSubmissionBlockedReason, type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts'
import { commitBrowserPublication } from './publication-receipt.ts'
import { isStudioVideoType } from './studio-contract.ts'

const unavailable = { ok: false, state: 'blocked', reason: 'composer' } as const
const signedOut = { ok: false, state: 'blocked', reason: 'signInRequired' } as const
const mediaUnavailable = { ok: false, state: 'blocked', reason: 'media' } as const

type ExpectedAttachment = { readonly count: number; readonly video: boolean }

function readyAttachments(expected: ExpectedAttachment): string[] | false {
  if (location.origin !== 'https://x.com' || location.pathname !== '/compose/post') return false
  const attachments = Array.from(document.querySelectorAll('[data-testid="attachments"]')).filter(item => item.getClientRects().length > 0)
  if (expected.count === 0) return attachments.length === 0 ? [] : false
  if (attachments.length !== 1) return false
  const panel = attachments[0]!
  if (panel.querySelector('[aria-busy="true"], [role="progressbar"]')) return false
  const button = document.querySelector('[data-testid="tweetButton"]')
  if (!button || !button.getClientRects().length || button.hasAttribute('disabled') || button.getAttribute('aria-disabled') === 'true') return false
  if (expected.video) {
    const videos = Array.from(panel.querySelectorAll('video')).filter(video => video.getClientRects().length > 0)
    if (videos.length !== 1) return false
    const video = videos[0]!
    const source = video.currentSrc || video.src
    return video.readyState >= HTMLMediaElement.HAVE_METADATA && video.videoWidth > 0
      && /^(?:blob:https:\/\/x\.com\/|https:\/\/video\.twimg\.com\/)/.test(source) ? [source] : false
  }
  const previews = Array.from(panel.querySelectorAll('img')).filter(image =>
    image.getClientRects().length > 0 && /^(?:blob:https:\/\/x\.com\/|https:\/\/pbs\.twimg\.com\/media\/)/.test(image.currentSrc || image.src))
  if (previews.length !== expected.count || previews.some(image => !image.complete || image.naturalWidth === 0)) return false
  return previews.map(image => image.currentSrc || image.src)
}

async function waitForReadyAttachments(page: Page, expected: ExpectedAttachment, timeout: number): Promise<readonly string[] | false> {
  if (expected.count === 0) return page.evaluate(readyAttachments, expected)
  const ready = await page.waitForFunction(readyAttachments, expected, { timeout })
  try {
    return await ready.jsonValue()
  } finally {
    await ready.dispose()
  }
}

/** Submit once through X's own composer after checking the signed-in browser and visible controls.
 * @param page - Dedicated isolated tab opened to the official X compose page.
 * @param path - Durable attempt file protected by the current profile's X lease.
 * @param request - The text and attempt expressly confirmed by the owner.
 * @param files - Current bytes of the ordered images or single video in the saved draft.
 * @param timeout - Maximum wait for each browser operation and the receipt.
 * @param uploadTimeout - Maximum wait for the native video preview and release control.
 * @param signal - A cancelled request cannot begin a new submission.
 * @returns A concrete post URL or an outcome that prevents a duplicate click for this attempt.
 */
export async function submitXFromBrowser(
  page: Page, path: string, request: Extract<PlatformSubmissionRequest, { platform: 'x' }>,
  files: readonly ComposerFile[], timeout: number, uploadTimeout: number, signal: AbortSignal,
): Promise<PlatformSubmissionResult> {
  const editor = page.locator('[data-testid="tweetTextarea_0"][contenteditable="true"]:visible')
  const button = page.locator('[data-testid="tweetButton"]:visible')
  const receipt = page.locator('[data-testid="toast"] a[href*="/status/"]:visible')
  const switcher = page.locator('[data-testid="SideNav_AccountSwitcher_Button"]:visible')
  if (files.length !== request.mediaAssets.length) return mediaUnavailable
  const expected = { count: files.length, video: isStudioVideoType(files[0]?.mimeType) }
  const preparationTimeout = expected.video ? uploadTimeout : timeout
  let previewSources: readonly string[] | false
  let step: PlatformSubmissionBlockedReason = 'composer'
  try {
    const at = new URL(page.url())
    if (at.origin !== 'https://x.com' || /(?:^|\/)login(?:\/|$)/i.test(at.pathname)) return signedOut
    if (at.pathname !== '/compose/post') return unavailable
    await switcher.first().waitFor({ state: 'visible', timeout }).catch(() => undefined)
    if (await switcher.count() !== 1) return signedOut
    if (await button.count() !== 1 || await receipt.count() !== 0) return { ...unavailable, reason: 'releaseControl' }
    const prepared = await fillXComposer(page, request.text, files, preparationTimeout, signal)
    if (!prepared.prepared) return { ...unavailable, reason: prepared.reason }
    step = files.length ? 'mediaProcessing' : 'composer'
    previewSources = await waitForReadyAttachments(page, expected, preparationTimeout)
    if (previewSources === false) return { ...unavailable, reason: step }
    step = 'releaseControl'
    if (!await button.isEnabled({ timeout })) return { ...unavailable, reason: step }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return { ...unavailable, reason: signal.aborted ? 'offline' : step }
  }

  return commitBrowserPublication(path, request, signal, async () => {
    const at = new URL(page.url())
    if (at.origin !== 'https://x.com' || at.pathname !== '/compose/post') return { state: 'not-attempted', reason: 'composer' }
    const currentSources = await page.evaluate(readyAttachments, expected).catch(() => false as const)
    if (currentSources === false || currentSources.some((source, index) => source !== previewSources[index])) {
      return { state: 'not-attempted', reason: files.length ? 'mediaProcessing' : 'composer' }
    }
    if ((await editor.innerText({ timeout }).catch(() => '')).trim() !== request.text) return { state: 'not-attempted', reason: 'editorContent' }
    if (await receipt.count() !== 0 || !await button.isEnabled({ timeout }).catch(() => false)) return { state: 'not-attempted', reason: 'releaseControl' }
    if (signal.aborted) return { state: 'not-attempted', reason: 'offline' }
    const [observed, clicked] = await Promise.allSettled([
      receipt.first().waitFor({ state: 'visible', timeout }),
      button.click({ timeout }),
    ])
    if (observed.status !== 'fulfilled' || clicked.status !== 'fulfilled' || await receipt.count() !== 1) return
    const href = await receipt.getAttribute('href', { timeout })
    const target = href === null ? undefined : new URL(href, 'https://x.com')
    const url = target?.origin === 'https://x.com' ? target.origin + target.pathname : undefined
    if (isPlatformPostUrl('x', url)) return url
  })
}
