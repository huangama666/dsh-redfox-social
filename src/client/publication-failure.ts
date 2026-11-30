/** Validated publication diagnostics shared across individual and batch feedback. */
import {
  editorialObject, editorialSubmissionBlockedReasons, isEditorialId, type EditorialPost, type EditorialSubmissionBlockedReason,
  type EditorialSubmissionResult,
} from '../editorial-contract.ts'
import { directPublishPlatforms, isPublicationRejectionCode, isPublicationRetryId, publicationUncertainReasons, type DirectPublishPlatform,
  type PublicationUncertainReason } from '../platform-account-contract.ts'
import type { CopyKey } from './locales.ts'

const blockedLabels = {
  invalid: 'publicationFailureInvalid', busy: 'publicationFailureBusy', browser: 'publicationFailureBrowser',
  navigation: 'publicationFailureNavigation', storage: 'publicationFailureStorage', offline: 'publicationFailureOffline',
  session: 'publicationFailureSession', signInRequired: 'publicationFailureSignIn', composer: 'publicationFailureComposer',
  media: 'publicationFailureMedia', mediaInput: 'publicationFailureMediaInput', mediaProcessing: 'publicationFailureMediaProcessing',
  editorContent: 'publicationFailureEditorContent', editorSettings: 'publicationFailureEditorSettings', releaseControl: 'publicationFailureRelease',
  readback: 'publicationFailureReadback', unavailable: 'publicationFailureUnavailable', disabled: 'publicationFailureDisabled',
  conflict: 'editorialConflict', sensitiveContent: 'editorialSensitiveContent',
  retryUnavailable: 'publicationRetryUnavailable', bilibiliCategory: 'publicationBilibiliCategory',
  bilibiliDeclaration: 'publicationBilibiliDeclaration', bilibiliTags: 'publicationBilibiliTags', bilibiliCover: 'publicationBilibiliCover',
} as const satisfies Readonly<Record<EditorialSubmissionBlockedReason, CopyKey>>

const uncertainLabels = {
  receipt: 'publicationFailureReceipt', transport: 'publicationFailureTransport',
  priorAttempt: 'publicationFailurePriorAttempt', verification: 'publicationFailureVerification',
} as const satisfies Readonly<Record<PublicationUncertainReason, CopyKey>>

type Failure = Extract<EditorialSubmissionResult, { state: 'blocked' | 'uncertain' }>
  | { readonly state: 'rejected'; readonly code?: number }
type StoredFailure = Extract<EditorialSubmissionResult, { state: 'blocked' | 'uncertain' | 'rejected' }>
type DraftRevision = Pick<EditorialPost, 'id' | 'revision'>
const reportsKey = 'dsh.redfox-social.publish-feedback.v1'
const reportsLimit = 24

/** Select the owner-visible message for a safe diagnostic from the publish workflow.
 * @param failure - Validated blockage, unresolved attempt, or platform decline.
 * @returns The localized copy key and optional numeric response code.
 */
export function publicationFailureReport(failure: Failure): { readonly label: CopyKey; readonly code?: number } {
  switch (failure.state) {
    case 'blocked': return { label: blockedLabels[failure.reason] }
    case 'uncertain': return { label: uncertainLabels[failure.reason ?? 'receipt'] }
    case 'rejected': return failure.code === undefined ? { label: 'publicationFailureRejectedNoCode' }
      : { label: 'publicationFailureRejected', code: failure.code }
  }
}

/** Validate publication failure metadata before rendering or retaining it in the browser.
 * @param value - Untrusted wire or browser storage value.
 * @returns The known safe fields, or undefined for a different result.
 */
export function readPublicationFailure(value: unknown): StoredFailure | undefined {
  const row = editorialObject(value)
  if (row?.state === 'blocked') {
    const reason = editorialSubmissionBlockedReasons.find(reason => reason === row.reason)
    if (reason) return { state: 'blocked', reason }
  }
  if (row?.state === 'uncertain') {
    return { state: 'uncertain', reason: publicationUncertainReasons.find(reason => reason === row.reason) ?? 'receipt' }
  }
  if (row?.state === 'rejected' && isPublicationRejectionCode(row.code)) return { state: 'rejected', code: row.code,
    ...(isPublicationRetryId(row.retryId) && { retryId: row.retryId }) }
}

function entries(): readonly [string, StoredFailure][] {
  const raw = window.sessionStorage.getItem(reportsKey)
  if (!raw || raw.length > 8_192) return []
  const parsed = editorialObject(JSON.parse(raw))
  if (!parsed) return []
  const recent: [string, StoredFailure][] = []
  for (const [key, value] of Object.entries(parsed).slice(-reportsLimit)) {
    const [postId, revision, platform, extra] = key.split('/')
    if (extra !== undefined || !isEditorialId(postId) || revision === undefined || !/^[1-9][0-9]{0,15}$/.test(revision)
      || !directPublishPlatforms.some(name => name === platform)) continue
    const failure = readPublicationFailure(value)
    if (failure) recent.push([key, failure])
  }
  return recent
}

function reportKey(post: DraftRevision, platform: DirectPublishPlatform): string {
  return `${post.id}/${post.revision}/${platform}`
}

/** Restore a recent publication failure for this exact draft in the current browser tab.
 * @param post - Current saved draft identity and revision.
 * @param platform - Platform used for the attempt.
 * @returns The previous safe diagnostic when it is still available.
 */
export function restorePublicationFailure(post: DraftRevision, platform: DirectPublishPlatform): StoredFailure | undefined {
  try {
    const key = reportKey(post, platform)
    return entries().find(([id]) => id === key)?.[1]
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}

/** Retain only the latest safe failure for this draft revision in the current browser tab.
 * @param post - Saved draft identity and revision used for the attempt.
 * @param platform - Platform selected for public submission.
 * @param outcome - Result whose allowlisted failure state is saved or whose receipt clears feedback.
 */
export function rememberPublicationFailure(post: DraftRevision, platform: DirectPublishPlatform, outcome: EditorialSubmissionResult): void {
  try {
    const key = reportKey(post, platform)
    const previous = entries().filter(([id]) => id !== key)
    const failure = readPublicationFailure(outcome)
    if (failure) previous.push([key, failure])
    window.sessionStorage.setItem(reportsKey, JSON.stringify(Object.fromEntries(previous.slice(-reportsLimit))))
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}
