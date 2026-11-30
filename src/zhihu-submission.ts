/** Confirmed submission through the official Zhihu article composer. */
import type { Page } from 'playwright-core'
import { prepareComposerDraft } from './composer-draft.ts'
import { isPlatformPostUrl, type PlatformSubmissionBlockedReason,
  type PlatformSubmissionRequest, type PlatformSubmissionResult } from './platform-account-contract.ts'
import { commitBrowserPublication } from './publication-receipt.ts'

const composerUrl = 'https://zhuanlan.zhihu.com/write'
const unavailable = { ok: false, state: 'blocked', reason: 'composer' } as const
const signedOut = { ok: false, state: 'blocked', reason: 'signInRequired' } as const

function articleEditor(url: URL): boolean {
  return url.origin === 'https://zhuanlan.zhihu.com'
    && (url.pathname === '/write' || /^\/p\/[1-9][0-9]*\/edit$/.test(url.pathname))
}

function articleUrl(url: URL): string | undefined {
  const address = url.origin + url.pathname
  if (isPlatformPostUrl('zhihu', address)) return address
}

/** Submit a reviewed article and read back a matching public title and link.
 * @param page - New tab in the owner's dedicated Zhihu profile.
 * @param path - Attempt file protected by the current Zhihu browser lease.
 * @param request - Saved article content confirmed by the owner.
 * @param timeout - Maximum wait for each editor operation and the official article.
 * @param signal - Cancellation before clicking prevents a new submission.
 * @returns A verified article receipt, pre-click failure, or uncertain post-click outcome.
 */
export async function submitZhihuFromBrowser(
  page: Page, path: string, request: Extract<PlatformSubmissionRequest, { platform: 'zhihu' }>,
  timeout: number, signal: AbortSignal,
): Promise<PlatformSubmissionResult> {
  const submit = page.getByRole('button', { name: '发布', exact: true }).filter({ visible: true })
  const current = new URL(page.url())
  if (current.origin === 'https://www.zhihu.com' && current.pathname === '/signin') return signedOut
  if (!articleEditor(current)) return unavailable
  const account = page.locator('.AppHeader-profile:visible, .AppHeader-userInfo:visible')
  let step: PlatformSubmissionBlockedReason = 'composer'
  try {
    await account.first().waitFor({ state: 'visible', timeout })
    step = 'editorContent'
    if (!await prepareComposerDraft(page, 'zhihu', composerUrl, request.draft, [], timeout, signal)) {
      return { ...unavailable, reason: signal.aborted ? 'offline' : step }
    }
    step = 'releaseControl'
    if (!articleEditor(new URL(page.url())) || await submit.count() !== 1 || !await submit.isEnabled({ timeout })) return { ...unavailable, reason: step }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    const at = new URL(page.url())
    return at.origin === 'https://www.zhihu.com' && at.pathname === '/signin' ? signedOut
      : { ...unavailable, reason: signal.aborted ? 'offline' : step }
  }

  return commitBrowserPublication(path, request, signal, async () => {
    const pending = new URL(page.url())
    if (!articleEditor(pending)) return { state: 'not-attempted', reason: 'composer' }
    if (!await submit.isEnabled({ timeout }).catch(() => false)) return { state: 'not-attempted', reason: 'releaseControl' }
    if (signal.aborted) return { state: 'not-attempted', reason: 'offline' }
    const articleId = /^\/p\/([1-9][0-9]*)\/edit$/.exec(pending.pathname)?.[1]
    const matches = (url: URL): boolean => {
      const address = articleUrl(url)
      return address !== undefined && (articleId === undefined || url.pathname === `/p/${articleId}`)
    }
    const [navigation, clicked] = await Promise.allSettled([
      page.waitForURL(matches, { waitUntil: 'domcontentloaded', timeout }),
      submit.click({ timeout }),
    ])
    if (navigation.status !== 'fulfilled' || clicked.status !== 'fulfilled') return
    const heading = page.getByRole('heading', { level: 1, name: request.draft.title, exact: true }).filter({ visible: true })
    await heading.waitFor({ state: 'visible', timeout })
    const published = new URL(page.url())
    if (matches(published)) return articleUrl(published)
  })
}
