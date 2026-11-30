/** Transfer library files to an official creator editor for manual submission. */
import type { Frame, Locator, Page } from 'playwright-core'
import { applyBilibiliDefaults } from './bilibili-defaults.ts'
import { fillComposerField } from './composer-fields.ts'
import { composerFileInput, type ComposerFile } from './composer-file.ts'
import { bindPublicationTopics, matchesXiaohongshuTopics } from './native-publication-topics.ts'
import type { ComposerDraft, DomesticMediaComposer, PlatformSubmissionBlockedReason } from './platform-account-contract.ts'
import { isStudioVideoType } from './studio-contract.ts'

type EditorRules = {
  readonly paths: RegExp
  readonly input: string
  readonly title?: string
  readonly body: string
}

const rules: Readonly<Record<DomesticMediaComposer, EditorRules>> = {
  xiaohongshu: {
    paths: /^\/publish\/publish\/?$/,
    input: 'input.upload-input[type="file"], div.upload-content input[type="file"]',
    title: 'div.d-input input[placeholder*="标题"], input[placeholder*="标题"]',
    body: 'div.ql-editor[contenteditable="true"], div.editor-container [contenteditable="true"]',
  },
  douyin: {
    paths: /^\/creator-micro\/content\/(?:upload|post\/video)\/?$/,
    input: 'div[class*="drag-upload"] input[type="file"]',
    title: 'input[placeholder*="作品标题"]',
    body: 'div[data-placeholder*="作品简介"][contenteditable="true"], div.editor-kit-container[contenteditable="true"]',
  },
  kuaishou: {
    paths: /^\/article\/publish\/(?:video|edit|image|photo)(?:\/|$)/,
    input: 'input[type="file"]',
    body: 'textarea[placeholder*="描述"], input[placeholder*="描述"], [contenteditable="true"][data-placeholder*="描述"], [class*="_description"][contenteditable="true"], textarea[class*="desc" i]',
  },
  bilibili: {
    paths: /^\/platform\/upload\/video(?:\/|$)/,
    input: '.upload-wrp input[type="file"][accept*="mp4" i]',
    title: 'input[placeholder*="标题"], textarea[placeholder*="标题"]',
    body: '.ql-editor[contenteditable="true"], textarea[placeholder*="简介"], [contenteditable="true"][data-placeholder*="简介"]',
  },
  shipinhao: {
    paths: /^\/(?:(?:platform(?:\/post\/(?:list|create))?|micro\/content\/post\/create)\/?)?$/,
    input: 'input[type="file"]',
    body: 'div.input-editor[contenteditable="true"], div.input-editor [contenteditable="true"]',
  },
}

/** Check a browser file input's accept list against one library file.
 * @param accept - Input's comma-separated media ranges and extensions.
 * @param file - Selected file and its verified media type.
 * @returns Whether the input accepts this file type.
 */
export function acceptsFile(accept: string, file: ComposerFile): boolean {
  if (!accept) return true
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  const group = file.mimeType.split('/')[0] + '/*'
  return accept.split(',').some(raw => {
    const item = raw.trim().toLowerCase()
    return item === file.mimeType || item === group || item === extension || item === '*' + extension
  })
}

async function selectFile(
  frame: Frame, selector: string, file: ComposerFile, previousName: string | undefined, timeout: number, safe: () => boolean,
): Promise<boolean> {
  const preferred = frame.locator(selector)
  const fallback = frame.locator('input[type="file"][accept]')
  const candidates = preferred.or(fallback)
  await candidates.first().waitFor({ state: 'attached', timeout })
  const allowed = async (query: typeof preferred, requireFormat: boolean): Promise<number[]> => {
    const formats = await query.evaluateAll(nodes => nodes.map(node => node instanceof HTMLInputElement ? node.accept : ''))
    return formats.flatMap((accept, index) => (!requireFormat || accept.trim()) && acceptsFile(accept, file) ? [index] : [])
  }
  const primary = await allowed(preferred, false)
  const input = primary.length ? preferred : fallback
  const indexes = primary.length ? primary : await allowed(fallback, true)
  if (!safe() || indexes.length !== 1) return false
  const element = await input.nth(indexes[0]!).elementHandle({ timeout })
  if (!element) return false
  try {
    if (!await element.evaluate((node, previous) => node instanceof HTMLInputElement && !node.disabled && node.files !== null
      && (node.files.length === 0 || (node.files.length === 1 && node.files[0]?.name === previous)), previousName)) return false
    if (!safe()) return false
    await element.setInputFiles(composerFileInput(file), { timeout })
    return true
  } finally {
    await element.dispose()
  }
}

async function uniqueTrigger(semantic: Locator, styled: Locator, timeout: number): Promise<Locator | undefined> {
  const native = semantic.filter({ visible: true })
  const fallback = styled.filter({ visible: true })
  await native.or(fallback).first().waitFor({ state: 'visible', timeout })
  const count = await native.count()
  if (count === 1) return native
  if (count === 0 && await fallback.count() === 1) return fallback
}

async function mode(page: Page, platform: DomesticMediaComposer, video: boolean, timeout: number, safe: () => boolean): Promise<boolean> {
  if (platform === 'shipinhao') {
    const inVideo = (url: URL): boolean => url.origin === 'https://channels.weixin.qq.com'
      && /^\/(?:platform\/post\/create|micro\/content\/post\/create)\/?$/.test(url.pathname)
    if (inVideo(new URL(page.url()))) return safe()
    const launch = await uniqueTrigger(page.getByRole('button', { name: '发表视频', exact: true })
      .or(page.getByRole('link', { name: '发表视频', exact: true })),
    page.locator('.weui-desktop-btn, [class*="publish"]').filter({ hasText: /^\s*发表视频\s*$/ }), timeout)
    const at = new URL(page.url())
    if (!launch || !safe() || !/^\/(?:platform(?:\/post\/list)?\/?)?$/.test(at.pathname)) return false
    await launch.click({ timeout })
    await page.waitForURL(inVideo, { timeout })
    return safe() && inVideo(new URL(page.url()))
  }
  if (platform === 'kuaishou' && !video) {
    const label = '上传图文'
    const tab = await uniqueTrigger(page.getByRole('tab', { name: label, exact: true }),
      page.locator('.ant-tabs-tab-btn').filter({ hasText: /^\s*上传图文\s*$/ }), timeout)
    if (!tab || !safe()) return false
    await tab.click({ timeout })
    return safe()
  }
  if (platform !== 'xiaohongshu' && platform !== 'douyin') return true
  const label = platform === 'xiaohongshu' ? video ? '上传视频' : '上传图文' : '发布视频'
  const styled = page.locator(platform === 'xiaohongshu' ? 'div.creator-tab' : 'div[class*="tab-item"]')
    .filter({ hasText: new RegExp('^\\s*' + label + '\\s*$') })
  const tab = await uniqueTrigger(page.getByRole('tab', { name: label, exact: true }), styled, timeout)
  if (!tab || !safe()) return false
  await tab.click({ timeout })
  return safe()
}

const kuaishouImages = '[class*="preview-cover"], [class*="preview-cover"] img, [class*="_edit"] img[src*="ssrcdn"]'

function visibleKuaishouImage(selector: string): string | undefined {
  if (location.origin !== 'https://cp.kuaishou.com' || !location.pathname.startsWith('/article/publish/')) return
  const previews = new Set<string>()
  for (const node of Array.from(document.querySelectorAll(selector))) {
    if (!node.getClientRects().length || getComputedStyle(node).visibility !== 'visible') continue
    let source: string | undefined
    if (node instanceof HTMLImageElement) {
      if (node.complete && node.naturalWidth > 0) source = node.currentSrc || node.src
    } else {
      source = /^url\("([^"\n]+)"\)$/.exec(getComputedStyle(node).backgroundImage)?.[1]
    }
    if (!source) continue
    const url = new URL(source, document.baseURI)
    if (url.protocol === 'https:' && /(?:^|\.)(?:ssrcdn\.com|kwaicdn\.com|kwimgs\.com|yximgs\.com|kuaishou\.com)$/.test(url.hostname)) {
      previews.add(url.href)
    }
  }
  if (previews.size === 1) return previews.values().next().value
}

/** Read the single uploaded Kuaishou image from its visible native preview.
 * @param page - Kuaishou graphic composer tab.
 * @returns The current uploaded preview, or undefined if it is absent, local-only, or ambiguous.
 */
export async function reviewedKuaishouImage(page: Page): Promise<string | undefined> {
  return page.evaluate(visibleKuaishouImage, kuaishouImages)
}

async function selectKuaishouImage(page: Page, file: ComposerFile, timeout: number, safe: () => boolean): Promise<boolean> {
  if (!safe() || await reviewedKuaishouImage(page) !== undefined) return false
  const trigger = await uniqueTrigger(page.getByRole('button', { name: '上传图片', exact: true }),
    page.getByText('上传图片', { exact: true }), timeout)
  if (!trigger || !safe()) return false
  const [selected, clicked] = await Promise.allSettled([page.waitForEvent('filechooser', { timeout }), trigger.click({ timeout })])
  if (selected.status !== 'fulfilled' || clicked.status !== 'fulfilled' || !safe()) return false
  const input = selected.value.element()
  try {
    const format = await input.evaluate(node => node instanceof HTMLInputElement && node.type === 'file' && !node.disabled
      && node.files?.length === 0 ? node.accept : undefined)
    if (format === undefined || await input.ownerFrame() !== page.mainFrame() || !acceptsFile(format, file) || !safe()) return false
    await selected.value.setFiles(composerFileInput(file), { timeout })
    return true
  } finally {
    await input.dispose()
  }
}

function channelsFrame(frame: Frame): boolean {
  return /^https:\/\/channels\.weixin\.qq\.com\/micro\/content\/post\/create(?:\/|\?|$)/.test(frame.url())
}

function channelsEditors(page: Page): readonly Frame[] {
  const frames = page.frames().filter(channelsFrame)
  return frames.length ? frames : [page.mainFrame()]
}

/** Use the same caption in transfer, preflight, and readback.
 * @param draft - Reviewed title and description.
 * @returns The text written to a creator editor's single caption field.
 */
export function mediaCaption(draft: ComposerDraft): string {
  return [draft.title, draft.body].filter(Boolean).join('\n\n')
}

/** Find the exact ready release control and approved caption in a platform editor.
 * @param page - Tab prepared with one reviewed video or graphic.
 * @param platform - The official editor selected by the sender.
 * @param target - The editor navigation target for this operation.
 * @param draft - Review-approved title and body.
 * @param timeout - Deadline for the native button to become actionable.
 * @returns A current first-party button with verified caption, or undefined if manual review is needed.
 */
export async function reviewedCreatorControl(
  page: Page, platform: 'kuaishou' | 'shipinhao', target: string, draft: ComposerDraft, timeout: number,
): Promise<Locator | undefined> {
  const origin = new URL(target).origin
  const allowed = (): boolean => {
    const at = new URL(page.url())
    return at.origin === origin && (platform === 'shipinhao' ? /^\/platform\/post\/create\/?$/.test(at.pathname)
      : rules.kuaishou.paths.test(at.pathname))
  }
  if (!allowed()) return
  const frames = platform === 'shipinhao' ? channelsEditors(page) : [page.mainFrame()]
  const frame = frames.length === 1 ? frames[0] : undefined
  if (!frame) return
  const field = frame.locator(rules[platform].body).filter({ visible: true })
  const native = frame.getByRole('button', { name: platform === 'shipinhao' ? '发表' : '发布', exact: true }).filter({ visible: true })
  const sectionButton = native.and(frame.locator('[class*="_edit-section-btns"] button'))
  const button = platform === 'kuaishou' && await sectionButton.count() === 1 ? sectionButton : native
  await button.first().waitFor({ state: 'visible', timeout })
  if (!allowed() || frame.isDetached() || await field.count() !== 1 || await button.count() !== 1) return
  const caption = await field.evaluate(node => node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ? node.value
    : node instanceof HTMLElement ? node.innerText : '')
  const normalized = (value: string): string => value.replace(/\s+/g, ' ').trim()
  if (normalized(caption) !== normalized(mediaCaption(draft))) return
  await button.click({ trial: true, timeout })
  if (allowed() && !frame.isDetached() && new URL(frame.url()).origin === origin && await button.count() === 1) return button
}

function editorUrl(url: string, platform: DomesticMediaComposer, origin: string): boolean {
  if (!url.startsWith('https://')) return false
  const current = new URL(url)
  return current.origin === origin && rules[platform].paths.test(current.pathname)
}

/** Recheck the approved text on the same creator editor immediately before submission.
 * @param page - Tab prepared with the saved draft.
 * @param platform - Creator editor with separate title and description fields.
 * @param expected - Original first-party composer URL.
 * @param draft - Approved title and description.
 * @returns Whether both unique fields still show the approved text.
 */
export async function matchesDomesticComposer(
  page: Page, platform: 'xiaohongshu' | 'douyin', expected: string, draft: ComposerDraft,
): Promise<boolean> {
  const origin = new URL(expected).origin
  if (!editorUrl(page.url(), platform, origin)) return false
  const config = rules[platform]
  if (!config.title) return false
  const read = (selector: string) => page.locator(selector).filter({ visible: true }).evaluateAll(nodes => {
    if (nodes.length !== 1) return null
    const [node] = nodes
    return node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ? node.value.trim()
      : node instanceof HTMLElement ? node.innerText.trim() : null
  })
  const [title, body] = await Promise.all([read(config.title), read(config.body)])
  const topics = draft.topics ?? []
  return editorUrl(page.url(), platform, origin) && title === draft.title
    && (platform === 'xiaohongshu' && topics.length ? body !== null && matchesXiaohongshuTopics(body, draft.body, topics) : body === draft.body)
}

/** Hand selected files and available text fields to a new official composer.
 * @param page - Newly opened creator page in the account browser.
 * @param platform - Platform with a verified upload page.
 * @param expected - Platform-owned composer base URL.
 * @param draft - Owner-approved title and description.
 * @param files - Bounded, validated local files from the library.
 * @param timeout - Maximum wait per native editor input.
 * @param signal - Cancellation before additional browser operations.
 * @returns Which portions of the draft were transferred for user review.
 */
export async function prepareDomesticComposer(
  page: Page, platform: DomesticMediaComposer, expected: string, draft: ComposerDraft, files: readonly ComposerFile[],
  timeout: number, signal: AbortSignal,
): Promise<({ readonly prepared: true } | {
  readonly prepared: false; readonly preparationReason: PlatformSubmissionBlockedReason
}) & { readonly mediaSelected: number }> {
  const config = rules[platform]
  const origin = new URL(expected).origin
  const allowed = (url: string): boolean => editorUrl(url, platform, origin)
  const pageSafe = (): boolean => !signal.aborted && allowed(page.url())
  let selected = 0
  let step: PlatformSubmissionBlockedReason = 'composer'
  const fail = (reason: PlatformSubmissionBlockedReason) => ({ prepared: false, preparationReason: reason, mediaSelected: selected } as const)
  try {
    const dialog = page.getByRole('dialog').filter({ visible: true })
    const video = isStudioVideoType(files[0]?.mimeType)
    if (signal.aborted) return fail('offline')
    if (!files.length) return fail('media')
    if (!pageSafe()) return fail('composer')
    if (await dialog.filter({ hasText: /扫码登录|账号密码登录/ }).count() > 0) return fail('signInRequired')
    if (await dialog.filter({ hasText: /继续编辑/ }).count() > 0 || !await mode(page, platform, video, timeout, pageSafe)) return fail('composer')
    const previews = page.locator('.img-preview-area .pr').filter({ visible: true })
    if (platform === 'xiaohongshu' && !video && await previews.count() > 0) return fail('mediaInput')

    step = 'mediaInput'
    const frames = platform === 'bilibili' || platform === 'shipinhao'
      ? page.frames().filter(frame => allowed(frame.url())) : [page.mainFrame()]
    const candidates: Frame[] = []
    for (const frame of frames) {
      if (await frame.locator(config.input).count() > 0) candidates.push(frame)
    }
    if (candidates.length > 1) return fail('mediaInput')
    const frame = candidates[0] ?? page.mainFrame()
    const safe = (): boolean => pageSafe() && !frame.isDetached() && allowed(frame.url())
    for (const file of files) {
      step = 'mediaInput'
      const selector = platform === 'xiaohongshu' && selected > 0 ? 'div.img-preview-area input[type="file"]' : config.input
      const uploaded = platform === 'kuaishou' && !video ? await selectKuaishouImage(page, file, timeout, safe)
        : await selectFile(frame, selector, file, files[selected - 1]?.name, timeout, safe)
      if (!uploaded) return fail(signal.aborted ? 'offline' : 'mediaInput')
      selected += 1
      step = 'mediaProcessing'
      if (platform === 'xiaohongshu' && !video) await previews.nth(selected - 1).waitFor({ state: 'visible', timeout })
      if (platform === 'kuaishou' && !video) {
        const preview = await page.waitForFunction(visibleKuaishouImage, kuaishouImages, { timeout })
        await preview.dispose()
      }
    }
    step = 'editorContent'
    if (config.title) {
      const name = files[0]?.name ?? ''
      const generatedTitle = name.replace(/\.[^/.]+$/, '')
      const title = await fillComposerField(frame, config.title, draft.title, ['', name, generatedTitle], timeout, safe)
      const body = await fillComposerField(frame, config.body, draft.body, [''], timeout, safe)
      if (!title || !body) return fail(signal.aborted ? 'offline' : 'editorContent')
      step = 'editorSettings'
      if (platform === 'bilibili') await applyBilibiliDefaults(frame, draft.topics ?? [], timeout, safe)
      const topics = platform !== 'xiaohongshu' || await bindPublicationTopics(
        page, frame.locator(config.body).filter({ visible: true }), 'xiaohongshu', draft.topics ?? [], timeout, safe,
      )
      return topics ? { prepared: true, mediaSelected: selected } : fail(signal.aborted ? 'offline' : 'editorSettings')
    }
    const caption = mediaCaption(draft)
    if (platform === 'shipinhao') {
      const existing = page.frames().find(channelsFrame)
      const mainField = page.mainFrame().locator(config.body).filter({ visible: true })
      const editor = existing ?? await Promise.race([
        page.waitForEvent('framenavigated', { predicate: channelsFrame, timeout }),
        mainField.first().waitFor({ state: 'visible', timeout }).then(() => page.mainFrame()),
      ])
      const editorSafe = (): boolean => pageSafe() && !editor.isDetached() && (channelsFrame(editor)
        || (editor === page.mainFrame() && /^\/platform\/post\/create\/?$/.test(new URL(editor.url()).pathname)))
      return await fillComposerField(editor, config.body, caption, [''], timeout, editorSafe)
        ? { prepared: true, mediaSelected: selected } : fail(signal.aborted ? 'offline' : 'editorContent')
    }
    return await fillComposerField(frame, config.body, caption, [''], timeout, safe)
      ? { prepared: true, mediaSelected: selected } : fail(signal.aborted ? 'offline' : 'editorContent')
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return fail(signal.aborted ? 'offline' : step)
  }
}
