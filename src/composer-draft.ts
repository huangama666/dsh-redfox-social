/** Fill an empty official browser composer for the owner to review and submit. */
import type { Locator, Page } from 'playwright-core'
import type { ComposerFile } from './composer-file.ts'
import { prepareDomesticText } from './domestic-text-composer.ts'
import { acceptsFile } from './media-composer.ts'
import { domesticTextComposers, type ComposerDraft, type PlatformAccountId, type PlatformSubmissionBlockedReason } from './platform-account-contract.ts'
import { prepareToutiaoArticle } from './toutiao-editor.ts'

export type { ComposerFile } from './composer-file.ts'

async function emptyVisible(field: Locator, timeout: number, editable: 'value' | 'text'): Promise<boolean> {
  await field.waitFor({ state: 'visible', timeout })
  const value = editable === 'value' ? await field.inputValue({ timeout }) : await field.innerText({ timeout })
  return !value.trim()
}

/** Fill an empty X editor and select the exact saved attachments.
 * @param page - New tab on the official X composer.
 * @param text - Reviewed post text.
 * @param files - Images or a single video read from the content library for this draft.
 * @param timeout - Maximum wait per editor control.
 * @param signal - Cancellation before another browser mutation.
 * @returns Whether the text and attachments were prepared, or the failed preparation step.
 */
export async function fillXComposer(
  page: Page, text: string, files: readonly ComposerFile[], timeout: number, signal: AbortSignal,
): Promise<{ readonly prepared: true } | { readonly prepared: false; readonly reason: PlatformSubmissionBlockedReason }> {
  const inComposer = (): boolean => {
    const url = new URL(page.url())
    return url.origin === 'https://x.com' && url.pathname === '/compose/post'
  }
  const editor = page.locator('[data-testid="tweetTextarea_0"][contenteditable="true"]:visible')
  const attachments = page.getByTestId('attachments').filter({ visible: true })
  const upload = page.locator('input[type="file"][data-testid="fileInput"]')
  let step: PlatformSubmissionBlockedReason = 'composer'
  const fail = (reason: PlatformSubmissionBlockedReason) => ({ prepared: false, reason: signal.aborted ? 'offline' : reason } as const)
  try {
    if (!inComposer() || signal.aborted) return fail('composer')
    step = 'editorContent'
    if (!await emptyVisible(editor, timeout, 'text')) return fail(step)
    if (await attachments.count() !== 0) return fail('mediaInput')
    if (files.length) {
      step = 'mediaInput'
      if (await upload.count() !== 1) return fail(step)
      const accepted = await upload.evaluate(node => node instanceof HTMLInputElement && !node.disabled && node.files?.length === 0 ? node.accept : undefined)
      if (accepted === undefined || !files.every(file => acceptsFile(accepted, file))) return fail(step)
    }
    if (!inComposer() || signal.aborted) return fail('composer')
    step = 'editorContent'
    await editor.fill(text, { timeout })
    if ((await editor.innerText({ timeout })).trim() !== text) return fail(step)
    if (files.length) {
      if (!inComposer() || signal.aborted) return fail('composer')
      step = 'mediaInput'
      const paths = files.flatMap(file => 'path' in file ? [file.path] : [])
      const payloads = files.flatMap(file => 'buffer' in file ? [file] : [])
      if (paths.length && payloads.length) return fail(step)
      await upload.setInputFiles(paths.length ? paths : payloads, { timeout })
      step = 'mediaProcessing'
      await attachments.waitFor({ state: 'visible', timeout })
    }
    return { prepared: true }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return fail(step)
  }
}

/** Prepare a text draft on a new, verified first-party composer page.
 * @param page - Browser page opened for this handoff.
 * @param platform - Creator platform selected by the owner.
 * @param expected - Known first-party composer URL.
 * @param draft - Plain text provided by the publication editor.
 * @param images - Bounded library images used by the X and Toutiao composers.
 * @param timeout - Maximum duration of each editor readiness check.
 * @param signal - Cancellation of the handoff or plugin lifetime.
 * @returns Whether the supported editor accepted the complete draft.
 */
export async function prepareComposerDraft(
  page: Page, platform: PlatformAccountId, expected: string, draft: ComposerDraft, images: readonly ComposerFile[],
  timeout: number, signal: AbortSignal,
): Promise<boolean> {
  if (platform === 'jinritoutiao') return await prepareToutiaoArticle(page, draft, images, timeout, signal)
  const domesticText = domesticTextComposers.find(item => item === platform)
  if (domesticText) return await prepareDomesticText(page, domesticText, draft, timeout, signal)
  const target = new URL(expected)
  const inComposer = (): boolean => {
    const current = new URL(page.url())
    return current.origin === target.origin && current.pathname === target.pathname
  }
  if (!inComposer() || signal.aborted) return false

  if (platform === 'x') {
    const text = [draft.title, draft.body].filter(Boolean).join('\n\n')
    return (await fillXComposer(page, text, images, timeout, signal)).prepared
  }

  if (platform === 'zhihu') {
    const title = page.locator('.WriteIndex-titleInput textarea:visible, textarea[placeholder*="标题"]:visible')
    const editor = page.locator('.public-DraftEditor-content[contenteditable="true"]:visible')
    if (!await emptyVisible(title, timeout, 'value') || !await emptyVisible(editor, timeout, 'text')
      || !inComposer() || signal.aborted) return false
    await title.fill(draft.title, { timeout })
    if (signal.aborted) return false
    await editor.fill(draft.body, { timeout })
    return await title.inputValue({ timeout }) === draft.title && (await editor.innerText({ timeout })).trim() === draft.body
  }

  if (platform === 'juejin') {
    const title = page.locator('input[placeholder*="标题"]:visible, .title-input input:visible')
    const editor = page.locator('.CodeMirror:visible')
    if (!await emptyVisible(title, timeout, 'value')) return false
    await editor.waitFor({ state: 'visible', timeout })
    if (!inComposer() || signal.aborted) return false
    const filled = await editor.evaluate((node, body) => {
      if (!('CodeMirror' in node) || typeof node.CodeMirror !== 'object' || node.CodeMirror === null
        || !('getValue' in node.CodeMirror) || typeof node.CodeMirror.getValue !== 'function'
        || !('setValue' in node.CodeMirror) || typeof node.CodeMirror.setValue !== 'function'
        || node.CodeMirror.getValue() !== '') return false
      node.CodeMirror.setValue(body)
      return node.CodeMirror.getValue() === body
    }, draft.body, { timeout })
    if (!filled || signal.aborted) return false
    await title.fill(draft.title, { timeout })
    return await title.inputValue({ timeout }) === draft.title
  }

  return false
}
