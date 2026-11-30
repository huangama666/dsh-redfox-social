/** Native Douyin verification prompts that require the browser owner's interaction. */
import type { Locator, Page } from 'playwright-core'
import type { DouyinVerificationAction, DouyinVerificationPrompt } from './platform-account-contract.ts'

function officialComposer(page: Page): boolean {
  if (page.isClosed()) return false
  const url = new URL(page.url())
  return url.origin === 'https://creator.douyin.com' && /^\/creator-micro\/content\/(?:upload|post\/video)\/?$/u.test(url.pathname)
}

function dialogFor(page: Page): Locator {
  return page.locator('[role="dialog"], [class*="semi-modal-content"], [class*="second_verify_panel"], '
    + '[class*="second-verify-panel"], [class*="second_verify_mask"], [class*="second-verify-mask"], '
    + '[class*="uc_verification_component"], [data-e2e="verification-dialog"], [data-testid="verification-dialog"]')
    .filter({ hasText: /身份验证|接收短信验证码|短信验证|选择验证方式|短信已发送|验证并登录|手机刷脸/ })
    .filter({ visible: true })
}

/** Detect an official verification dialog without inspecting its inputs.
 * @param page - Visible official creator tab.
 * @returns Whether Douyin is waiting for the user to complete account verification.
 */
export async function hasDouyinVerification(page: Page): Promise<boolean> {
  if (page.isClosed() || new URL(page.url()).origin !== 'https://creator.douyin.com') return false
  return await dialogFor(page).count() > 0
}

function smsControls(page: Page) {
  const sms = dialogFor(page).filter({ hasText: /短信|验证码已发送/u })
  return {
    send: sms.getByRole('button', { name: /^(?:获取验证码|发送验证码|重新发送(?:验证码)?)$/u }).filter({ visible: true }),
    input: sms.locator('input[autocomplete="one-time-code"], input[placeholder*="验证码"], input[aria-label*="验证码"], '
      + 'input[maxlength="6"][inputmode="numeric"], input[maxlength="6"][type="tel"]').filter({ visible: true }),
    confirm: sms.getByRole('button', { name: /^(?:验证|确认验证|验证并继续|验证并发布|验证并登录|确认|确定|提交)$/u }).filter({ visible: true }),
  }
}

/** Read capabilities of the native SMS dialog without reading any code or phone number.
 * @param page - The tab already waiting after the approved post click.
 * @param id - Ephemeral identity generated for this particular verification.
 * @returns Supported controls, if the original tab still has an SMS dialog.
 */
export async function readDouyinSmsPrompt(page: Page, id: string): Promise<DouyinVerificationPrompt | undefined> {
  if (!officialComposer(page)) return
  const { send, input, confirm } = smsControls(page)
  const canSend = await send.count() === 1 && await send.isEnabled()
  const canConfirm = await input.count() === 1 && await input.isEditable() && await confirm.count() === 1
  if (officialComposer(page) && (canSend || canConfirm)) return { id, canSend, canConfirm }
}

/** Operate only the currently visible SMS controls on the original Douyin tab.
 * @param page - Tab already waiting for verification after the owner-confirmed post click.
 * @param action - Explicit request to send or enter an owner-provided one-time code.
 * @param timeout - Maximum time to wait for each known native control.
 * @param active - Checks the current challenge and request lifetimes.
 * @returns Whether the selected native control was clicked.
 */
export async function actOnDouyinSms(page: Page, action: DouyinVerificationAction, timeout: number, active: () => boolean): Promise<boolean> {
  const current = () => active() && officialComposer(page)
  if (!current()) return false
  const { send, input, confirm } = smsControls(page)
  if (action.operation === 'send') {
    if (await send.count() !== 1 || !current()) return false
    const button = await send.elementHandle({ timeout })
    if (!button) return false
    try {
      if (!await button.isEnabled() || !current()) return false
      await button.click({ timeout })
      return true
    } finally {
      await button.dispose()
    }
  }
  if (!/^\d{4,6}$/u.test(action.code) || await input.count() !== 1 || await confirm.count() !== 1 || !current()) return false
  const field = await input.elementHandle({ timeout })
  if (!field) return false
  try {
    if (!await field.isEditable() || !current()) return false
    await field.fill(action.code, { timeout })
    if (!current() || !await field.evaluate(element => element.isConnected) || await confirm.count() !== 1) return false
    const button = await confirm.elementHandle({ timeout })
    if (!button) return false
    try {
      if (!current() || !await field.evaluate(element => element.isConnected) || !current()) return false
      await button.click({ timeout })
      return true
    } finally {
      await button.dispose()
    }
  } finally {
    await field.dispose()
  }
}
