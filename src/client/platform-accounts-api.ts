/** Browser client for the owner-only creator session route. */
import { isEditorialId } from '../editorial-contract.ts'
import {
  isPlatformAccountId, platformAccountFailures, platformAccountStates, platformSubmissionBlockedReasons, PLATFORM_ACCOUNTS_PATH, PLATFORM_PASSWORDS_PATH,
  type PlatformAccountsRequest,
  type PlatformAccountFailure, type PlatformAccountStatus, type PlatformAccountsResult, type PlatformPasswordAction, type PlatformPasswordResult,
} from '../platform-account-contract.ts'
import type { CopyKey } from './locales.ts'

/** Feedback for failures reaching or operating the local account service. */
export const platformAccountFailureLabels = {
  busy: 'platformAccountsBusy', browser: 'platformAccountsNeedBrowser', navigation: 'platformAccountsNavigation',
  storage: 'platformAccountsStorage', invalid: 'platformAccountsInvalid', offline: 'platformAccountsOffline', session: 'platformAccountsSession',
} as const satisfies Record<PlatformAccountFailure, CopyKey>

function isStatus(value: unknown): value is PlatformAccountStatus {
  if (value === null || typeof value !== 'object' || !('platform' in value) || !isPlatformAccountId(value.platform)
    || !('state' in value) || !('browserOpen' in value) || typeof value.browserOpen !== 'boolean') return false
  const { state } = value
  return platformAccountStates.some(candidate => candidate === state)
    && (!('verificationPending' in value) || value.verificationPending === true)
    && (!('verificationPrompt' in value) || ('verificationPending' in value && value.verificationPending === true && value.platform === 'douyin'
      && typeof value.verificationPrompt === 'object' && value.verificationPrompt !== null
      && 'id' in value.verificationPrompt && isEditorialId(value.verificationPrompt.id)
      && 'canSend' in value.verificationPrompt && typeof value.verificationPrompt.canSend === 'boolean'
      && 'canConfirm' in value.verificationPrompt && typeof value.verificationPrompt.canConfirm === 'boolean'))
    && (!('verifiedAt' in value) || (typeof value.verifiedAt === 'number' && Number.isSafeInteger(value.verifiedAt)))
    && (!('name' in value) || typeof value.name === 'string')
}

/** Read creator session status or submit one owner-approved browser action.
 * @param signal - Cancels the Client's wait.
 * @param action - Omit for saved status.
 * @returns Sanitized platform account status or a safe failure.
 */
export async function requestPlatformAccounts(signal: AbortSignal, action?: PlatformAccountsRequest): Promise<PlatformAccountsResult> {
  try {
    const response = await fetch(new URL(PLATFORM_ACCOUNTS_PATH.slice(1), document.baseURI), {
      credentials: 'same-origin', redirect: 'error', signal,
      ...(action !== undefined && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action) }),
    })
    if (response.status === 401 || response.status === 403) return { ok: false, reason: 'session' }
    const payload: unknown = await response.json()
    if (payload !== null && typeof payload === 'object' && 'ok' in payload) {
      if (payload.ok === true && 'accounts' in payload && Array.isArray(payload.accounts)) {
        const accounts: readonly unknown[] = payload.accounts
        const prepared = 'prepared' in payload && typeof payload.prepared === 'boolean' ? payload.prepared : undefined
        const selected = 'mediaSelected' in payload ? payload.mediaSelected : undefined
        const mediaSelected = typeof selected === 'number' && Number.isSafeInteger(selected) && selected >= 0 ? selected : undefined
        const preparationReason = 'preparationReason' in payload ? platformSubmissionBlockedReasons.find(reason => reason === payload.preparationReason) : undefined
        if (accounts.every(isStatus)) return { ok: true, accounts,
          ...(prepared !== undefined && { prepared }), ...(mediaSelected !== undefined && { mediaSelected }),
          ...(prepared === false && preparationReason !== undefined && { preparationReason }) }
      }
      if (payload.ok === false && 'reason' in payload) {
        const reason = platformAccountFailures.find(value => value === payload.reason)
        if (reason !== undefined) return { ok: false, reason }
      }
    }
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
  return { ok: false, reason: 'offline' }
}

/** Read or change saved password presence without fetching any password value.
 * @param signal - Cancels the active password request.
 * @param action - Explicit save, fill, or remove operation.
 * @returns The platforms with saved passwords or a public error reason.
 */
export async function requestPlatformPasswords(signal: AbortSignal, action?: PlatformPasswordAction): Promise<PlatformPasswordResult> {
  try {
    const response = await fetch(new URL(PLATFORM_PASSWORDS_PATH.slice(1), document.baseURI), {
      credentials: 'same-origin', redirect: 'error', signal,
      ...(action !== undefined && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action) }),
    })
    if (response.status === 401 || response.status === 403) return { ok: false, reason: 'session' }
    const payload: unknown = await response.json()
    if (payload !== null && typeof payload === 'object' && 'ok' in payload) {
      if (payload.ok === true && 'saved' in payload && Array.isArray(payload.saved) && payload.saved.every(isPlatformAccountId)) {
        return { ok: true, saved: payload.saved }
      }
      if (payload.ok === false && 'reason' in payload) {
        const { reason } = payload
        if (reason === 'storage' || reason === 'invalid' || reason === 'loginRequired' || reason === 'busy') return { ok: false, reason }
      }
    }
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
  return { ok: false, reason: 'offline' }
}
