/** Fill an owner-approved article or post in its first-party text editor. */
import type { Frame, Page } from 'playwright-core'
import { fillComposerField } from './composer-fields.ts'
import type { ComposerDraft, DomesticTextComposer } from './platform-account-contract.ts'

const mpOrigin = 'https://mp.weixin.qq.com'

/** Supported title fields in the Toutiao article editor. */
export const toutiaoTitleSelector = 'textarea[placeholder*="标题"], input[placeholder*="标题"], .article-title textarea, .title-input textarea'

const authoring = {
  gongzhonghao: {
    title: 'input#title, textarea#title, textarea[placeholder*="输入标题"], input[placeholder*="输入标题"]',
    body: '#ueditor_0[contenteditable="true"], .ProseMirror[contenteditable="true"], [data-placeholder*="输入正文"][contenteditable="true"]',
    frame: 'iframe[id^="ueditor_"], iframe[id^="ueditorIframe"]',
  },
  jinritoutiao: {
    title: toutiaoTitleSelector,
    body: '.ProseMirror[contenteditable="true"], .editor-content[contenteditable="true"], #ueditor_0[contenteditable="true"]',
    frame: 'iframe[id*="ueditor"]',
  },
}

// A login token stays in the official browser URL and never enters the Client response or a local draft record.
async function openWeChatArticle(page: Page, timeout: number, signal: AbortSignal): Promise<boolean> {
  const home = new URL(page.url())
  const token = home.searchParams.get('token')
  if (signal.aborted || home.origin !== mpOrigin || home.pathname !== '/cgi-bin/home' || !token || !/^[0-9]{1,24}$/.test(token)) {
    return false
  }
  await page.getByText(/^(内容管理|发表记录|新的创作|草稿箱)$/).first().waitFor({ state: 'visible', timeout })
  const at = new URL(page.url())
  if (signal.aborted || at.origin !== mpOrigin || at.pathname !== '/cgi-bin/home' || at.searchParams.get('token') !== token) return false
  const target = new URL('/cgi-bin/appmsg', mpOrigin)
  target.search = new URLSearchParams({ t: 'media/appmsg_edit_v2', action: 'edit', isNew: '1', type: '77',
    createType: '0', token, lang: 'zh_CN' }).toString()
  const response = await page.goto(target.href, { waitUntil: 'domcontentloaded', timeout })
  return response?.ok() !== false && !signal.aborted
}

async function articleBody(
  page: Page, origin: string, native: string, iframe: string, timeout: number,
): Promise<{ readonly frame: Frame; readonly selector: string } | undefined> {
  const direct = page.locator(native).filter({ visible: true })
  const candidates = page.locator(iframe).filter({ visible: true })
  await direct.or(candidates).first().waitFor({ state: 'visible', timeout })
  if (await direct.count() > 0) return { frame: page.mainFrame(), selector: native }
  if (await candidates.count() !== 1) return
  const element = await candidates.elementHandle({ timeout })
  if (!element) return
  try {
    const frame = await element.contentFrame()
    if (frame && await frame.evaluate(() => window.origin) === origin) {
      return { frame, selector: 'body[contenteditable="true"], .ProseMirror[contenteditable="true"]' }
    }
  } finally {
    await element.dispose()
  }
}

/** Prepare plain text in a verified WeChat, Toutiao, or Weibo composer.
 * @param page - New page in the platform account's browser.
 * @param platform - Supported official text editor.
 * @param draft - Text approved by the owner.
 * @param timeout - Limit per official editor operation.
 * @param signal - Prevents additional field changes after cancellation.
 * @param beforeWrite - Optional owner workflow check before mutating an article field.
 * @returns Whether the expected text was present in the visible editor.
 */
export async function prepareDomesticText(
  page: Page, platform: DomesticTextComposer, draft: ComposerDraft, timeout: number, signal: AbortSignal,
  beforeWrite?: () => boolean,
): Promise<boolean> {
  if (signal.aborted) return false
  if (platform === 'weibo') {
    const safe = (): boolean => {
      const url = new URL(page.url())
      return !signal.aborted && url.origin === 'https://weibo.com' && /^\/(?:home\/?|mygroups(?:\/.*)?)?$/.test(url.pathname)
    }
    const mine = page.getByRole('link', { name: /^(我的主页|个人主页)$/ }).and(page.locator('a[href^="/u/"], a[href^="https://weibo.com/u/"]'))
      .filter({ visible: true })
    if (!safe() || await mine.count() !== 1) return false
    const compose = 'textarea[placeholder*="有什么新鲜事"], textarea[aria-label*="写微博"], '
      + '[contenteditable="true"][data-placeholder*="有什么新鲜事"], [contenteditable="true"][aria-label="写微博"]'
    return await fillComposerField(page.mainFrame(), compose, [draft.title, draft.body].filter(Boolean).join('\n\n'), [''], timeout, safe, beforeWrite)
  }

  const origin = platform === 'gongzhonghao' ? mpOrigin : 'https://mp.toutiao.com'
  if (platform === 'gongzhonghao' && !await openWeChatArticle(page, timeout, signal)) return false
  const safe = (): boolean => {
    const url = new URL(page.url())
    if (signal.aborted || url.origin !== origin) return false
    return platform === 'gongzhonghao' ? url.pathname === '/cgi-bin/appmsg' && url.searchParams.get('isNew') === '1'
      : /^\/profile_v4\/graphic\/publish\/?$/.test(url.pathname)
  }
  if (!safe()) return false
  const controls = authoring[platform]
  const body = await articleBody(page, origin, controls.body, controls.frame, timeout)
  if (!body) return false
  const frameSafe = (): boolean => safe() && !body.frame.isDetached()
    && (body.frame.url() === 'about:blank' || new URL(body.frame.url()).origin === origin)
  if (!frameSafe()) return false
  const titleReady = await fillComposerField(page.mainFrame(), controls.title, draft.title, [''], timeout, safe, beforeWrite)
  if (!titleReady) return false
  const bodyReady = await fillComposerField(body.frame, body.selector, draft.body, [''], timeout, frameSafe, beforeWrite)
  return titleReady && bodyReady
}
