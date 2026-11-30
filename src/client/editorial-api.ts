/** Same-origin transport for the plugin's editorial records. */
import {
  EDITORIAL_HANDOFF_PATH, EDITORIAL_PATH, EDITORIAL_SUBMIT_PATHS, EDITORIAL_PLATFORM_DRAFT_PATHS,
  editorialObject, editorialSubmissionBlockedReasons, isPublicationHandoffUrl, isEditorialId, readEditorialSnapshot, readBilibiliReview,
  readPublicationDiagnostic, sameBilibiliSettings,
  type BilibiliReview, type PublicationHandoffPlatform, type PublicationHandoffResult,
  type EditorialPost, type EditorialResult, type EditorialSubmissionResult, type IdeaFields, type PostFields,
  type EditorialPostId, type PlatformDraftEditor, type PlatformDraftResult, type PublicationDiagnostic,
} from '../editorial-contract.ts'
import { isAcceptedSubmissionId, isBilibiliSubmissionId, isPlatformPostUrl, isDecimalArticleId, isPublicationRejectionCode, isPublicationRetryId,
  publicationUncertainReasons, type DirectPublishPlatform, type PublicationRetryId } from '../platform-account-contract.ts'
import { readPublicationFailure, rememberPublicationFailure } from './publication-failure.ts'

type RecordRef = { readonly id: string; readonly revision: number }

/** Create, update, or remove exactly one editorial record. Updates and deletion require its displayed revision. */
export type EditorialAction =
  | ({ readonly action: 'save' } & Partial<RecordRef> & (
    | { readonly kind: 'idea'; readonly fields: IdeaFields }
    | { readonly kind: 'post'; readonly fields: PostFields }
  ))
  | ({ readonly action: 'delete'; readonly kind: 'idea' | 'post' } & RecordRef)

async function editorialRequest(signal: AbortSignal, action?: EditorialAction): Promise<EditorialResult> {
  try {
    const url = new URL(EDITORIAL_PATH.slice(1), document.baseURI)
    const response = await fetch(url, {
      credentials: 'same-origin', redirect: 'error', signal,
      ...(action && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action) }),
    })
    if (response.status === 401 || response.status === 403) return { ok: false, reason: 'session' }
    const result = editorialObject(await response.json())
    if (result?.ok === true) {
      const snapshot = readEditorialSnapshot(result.snapshot)
      if (snapshot) return { ok: true, snapshot, ...(isEditorialId(result.changedId) && { changedId: result.changedId }) }
    }
    if (result?.ok === false && (result.reason === 'invalid' || result.reason === 'conflict' || result.reason === 'storage')) {
      return { ok: false, reason: result.reason }
    }
    return { ok: false, reason: 'offline' }
  } catch (error) {
    if (error instanceof Error) return { ok: false, reason: 'offline' }
    throw error
  }
}

/** Read this profile's ideas and drafts.
 * @param signal - Cancels the browser's wait.
 * @returns Validated editorial data or a transport failure.
 */
export function getEditorial(signal: AbortSignal): Promise<EditorialResult> {
  return editorialRequest(signal)
}

/** Save or delete one editorial record.
 * @param signal - Cancels the browser's wait; a sent mutation may still commit.
 * @param action - Record fields and expected revision.
 * @returns The updated snapshot or a failure that permits refreshing saved data.
 */
export function changeEditorial(signal: AbortSignal, action: EditorialAction): Promise<EditorialResult> {
  return editorialRequest(signal, action)
}

/** Read the saved draft's local publication diagnostics without contacting any platform.
 * @param postId - Saved draft whose publication decisions are displayed.
 * @param signal - Cancels waiting for the local result.
 * @returns Newest-first history, or undefined if the Host result was unavailable.
 */
export async function getPublicationHistory(postId: EditorialPostId, signal: AbortSignal): Promise<readonly PublicationDiagnostic[] | undefined> {
  try {
    const url = new URL(EDITORIAL_PATH.slice(1), document.baseURI)
    url.searchParams.set('publicationHistory', postId)
    const response = await fetch(url, { credentials: 'same-origin', redirect: 'error', signal })
    const payload = editorialObject(await response.json())
    if (!response.ok || payload?.ok !== true || !Array.isArray(payload.history) || payload.history.length > 264) return
    const rows = payload.history.map(readPublicationDiagnostic)
    if (rows.every(row => row !== undefined)) return rows
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}

/** Send an explicitly selected saved article to its creator draft box.
 * @param post - Exact saved article revision.
 * @param platform - Creator draft box selected by the owner.
 * @param signal - Cancels waiting while the remote outcome may still need checking.
 * @returns Platform draft identifier, blocked request, or uncertain outcome.
 */
export async function savePlatformDraft(post: EditorialPost, platform: PlatformDraftEditor, signal: AbortSignal): Promise<PlatformDraftResult> {
  try {
    const response = await fetch(new URL(EDITORIAL_PLATFORM_DRAFT_PATHS[platform].slice(1), document.baseURI), {
      method: 'POST', credentials: 'same-origin', redirect: 'error', signal,
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ postId: post.id, revision: post.revision }),
    })
    const result = editorialObject(await response.json().catch(() => undefined))
    if (result?.state === 'saved' && isDecimalArticleId(result.id)) return { state: 'saved', id: result.id }
    if (result?.state === 'blocked') {
      const reason = editorialSubmissionBlockedReasons.find(reason => reason === result.reason)
      if (reason) return { state: 'blocked', reason }
    }
    if (response.status === 401 || response.status === 403) return { state: 'blocked', reason: 'session' }
    if (result?.state === 'uncertain') {
      return { state: 'uncertain', reason: publicationUncertainReasons.find(reason => reason === result.reason) ?? 'receipt' }
    }
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
  return { state: 'uncertain', reason: 'transport' }
}

/** Submit the exact saved platform draft the user reviewed.
 * @param post - Saved post and revision identity.
 * @param platform - Official composer selected for public submission.
 * @param signal - Cancels waiting, so a lost response is treated as an uncertain submission.
 * @param retryId - Explicit consent for the most recent definite platform refusal, when retrying.
 * @returns A concrete receipt, a pre-submission failure, or an unknown outcome.
 */
export async function publishPlatformPost(
  post: EditorialPost, platform: DirectPublishPlatform, signal: AbortSignal, retryId?: PublicationRetryId,
): Promise<EditorialSubmissionResult> {
  const result = await sendPlatformPost(post, platform, signal, retryId)
  rememberPublicationFailure(post, platform, result)
  return result
}

async function sendPlatformPost(
  post: EditorialPost, platform: DirectPublishPlatform, signal: AbortSignal, retryId?: PublicationRetryId,
): Promise<EditorialSubmissionResult> {
  try {
    const endpoint = new URL(EDITORIAL_SUBMIT_PATHS[platform].slice(1), document.baseURI)
    const response = await fetch(endpoint, {
      method: 'POST', credentials: 'same-origin', redirect: 'error', signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ postId: post.id, revision: post.revision, confirmed: true, retryId }),
    })
    const result = editorialObject(await response.json().catch(() => undefined))
    if (result?.state === 'published' && isPlatformPostUrl(platform, result.url) && typeof result.saved === 'boolean') {
      return { state: 'published', url: result.url, saved: result.saved }
    }
    if (result?.state === 'accepted' && isAcceptedSubmissionId(platform, result.id) && typeof result.saved === 'boolean') {
      return { state: 'accepted', id: result.id, saved: result.saved }
    }
    const failure = readPublicationFailure(result)
    if (failure) return failure
    if (response.status === 401 || response.status === 403) return { state: 'blocked', reason: 'session' }
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
  return { state: 'uncertain', reason: 'transport' }
}

/** Open a saved draft in its official editor or read the local handoff state.
 * @param action - Open the editor or check the tracked result without a platform request.
 * @param post - Saved article revision.
 * @param platform - Editor selected by the owner.
 * @param signal - Cancels the workbench's request.
 * @param retryId - Explicitly selected rejected Bilibili generation when opening a retry.
 * @returns The current handoff state or a blocked request.
 */
export async function requestPublicationHandoff(
  action: 'open' | 'status', post: EditorialPost, platform: PublicationHandoffPlatform, signal: AbortSignal, retryId?: PublicationRetryId,
): Promise<PublicationHandoffResult> {
  return parseHandoff(await handoffRequest(action, post, platform, signal, retryId ? { retryId } : undefined), platform)
}

async function handoffRequest(action: 'open' | 'status' | 'review' | 'confirm', post: EditorialPost,
  platform: PublicationHandoffPlatform, signal: AbortSignal,
  approval?: { readonly token: string } | { readonly batchSettings: BilibiliReview } | { readonly retryId: PublicationRetryId },
): Promise<Readonly<Record<string, unknown>> | undefined> {
  try {
    const endpoint = new URL(EDITORIAL_HANDOFF_PATH.slice(1), document.baseURI)
    const response = await fetch(endpoint, {
      method: 'POST', credentials: 'same-origin', redirect: 'error', signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, postId: post.id, revision: post.revision, platform, ...(approval && { ...approval, confirmed: true }) }),
    })
    const result = editorialObject(await response.json().catch(() => undefined))
    if (result) return result
    if (response.status === 401 || response.status === 403) return { state: 'blocked', reason: 'session' }
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}

function parseHandoff(result: Readonly<Record<string, unknown>> | undefined, platform: PublicationHandoffPlatform): PublicationHandoffResult {
  if (result?.state === 'waiting' || result?.state === 'closed' || result?.state === 'idle') return { state: result.state }
  if (result?.state === 'rejected') return { state: 'rejected', ...(isPublicationRejectionCode(result.code) && { code: result.code }),
    ...(isPublicationRetryId(result.retryId) && { retryId: result.retryId }) }
  if (result?.state === 'uncertain') {
    return { state: 'uncertain', reason: publicationUncertainReasons.find(reason => reason === result.reason) ?? 'receipt' }
  }
  if (result?.state === 'published' && isPublicationHandoffUrl(platform, result.url) && typeof result.saved === 'boolean') {
    return { state: 'published', url: result.url, saved: result.saved }
  }
  if (result?.state === 'accepted' && typeof result.saved === 'boolean') {
    const id = result.id
    if ((platform === 'bilibili' && isBilibiliSubmissionId(id)) || (platform === 'xiaohongshu' && isAcceptedSubmissionId(platform, id))) {
      return { state: 'accepted', id, saved: result.saved }
    }
  }
  if (result?.state === 'blocked') {
    const reason = editorialSubmissionBlockedReasons.find(reason => reason === result.reason)
    if (reason) return { state: 'blocked', reason }
  }
  return { state: 'blocked', reason: 'unavailable' }
}

/** Read the prepared Bilibili form or confirm submission of the exact reviewed settings.
 * @param post - Saved draft currently open in Bilibili's editor.
 * @param signal - Cancels the workbench request.
 * @param token - Omit to review the form. Pass the returned one-time token to confirm submission.
 * @returns Reviewed settings or the current official handoff outcome.
 */
export async function requestBilibiliReview(post: EditorialPost, signal: AbortSignal, token?: string):
  Promise<PublicationHandoffResult | { readonly state: 'reviewed'; readonly token: string; readonly settings: BilibiliReview }> {
  const result = await handoffRequest(token ? 'confirm' : 'review', post, 'bilibili', signal, token ? { token } : undefined)
  if (token && !result) return { state: 'uncertain', reason: 'transport' }
  if (result?.state === 'reviewed' && isEditorialId(result.token)) {
    const settings = readBilibiliReview(result.settings)
    if (settings) return { state: 'reviewed', token: result.token, settings }
  }
  return parseHandoff(result, 'bilibili')
}

/** Prepare and submit an approved Bilibili batch target through the existing one-use review token.
 * @param post - Saved revision approved in the batch confirmation.
 * @param settings - Exact category, declaration, and tags shown before confirmation.
 * @param signal - Cancellation before submission. A dispatched submission may still complete.
 * @param retryId - The definite native refusal explicitly selected by the batch owner, when retrying.
 * @returns Native review fallback, verified platform evidence, or a structured failure.
 */
export async function publishBilibiliBatch(
  post: EditorialPost, settings: BilibiliReview, signal: AbortSignal, retryId?: PublicationRetryId,
): Promise<PublicationHandoffResult> {
  const opened = await requestPublicationHandoff('open', post, 'bilibili', signal, retryId)
  if (opened.state !== 'waiting' || signal.aborted) return opened
  const result = await handoffRequest('review', post, 'bilibili', signal, { batchSettings: settings })
  if (result?.state !== 'reviewed' || !isEditorialId(result.token)) return parseHandoff(result, 'bilibili')
  const native = readBilibiliReview(result.settings)
  if (!native || !sameBilibiliSettings(settings, native) || signal.aborted) return { state: 'blocked', reason: signal.aborted ? 'offline' : 'editorSettings' }
  const submitted = await requestBilibiliReview(post, signal, result.token)
  return submitted.state === 'reviewed' ? { state: 'uncertain', reason: 'transport' } : submitted
}
