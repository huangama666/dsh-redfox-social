/** Read the profile-local publication history for a saved editorial draft. */
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useState, type ReactNode } from 'react'
import type { EditorialPlatform, EditorialPostId, PublicationDiagnostic, PublicationDiagnosticAction, PublicationDiagnosticOutcome } from '../editorial-contract.ts'
import { getPublicationHistory } from './editorial-api.ts'
import type { CopyKey } from './locales.ts'
import { publicationFailureReport } from './publication-failure.ts'
import css from './EditorialPages.module.css'

const actions = {
  submit: 'publicationHistorySubmit', retry: 'publicationHistoryRetry', open: 'publicationHistoryOpen',
  review: 'publicationHistoryReview', confirm: 'publicationHistoryConfirm', draft: 'publicationHistoryDraft', observe: 'publicationHistoryObserve',
} as const satisfies Record<PublicationDiagnosticAction, CopyKey>

function outcomeReport(outcome: PublicationDiagnosticOutcome): { readonly label: CopyKey; readonly code?: number } {
  switch (outcome.state) {
    case 'blocked': case 'uncertain': case 'rejected': return publicationFailureReport(outcome)
    case 'started': return { label: 'publicationHistoryStart' }
    case 'waiting': return { label: 'publicationHistoryWaiting' }
    case 'reviewed': return { label: 'publicationHistoryReviewed' }
    case 'closed': return { label: 'publicationHistoryClosed' }
    case 'accepted': return { label: 'publicationHistoryAccepted' }
    case 'published': return { label: 'publicationHistoryPublished' }
    case 'saved': return { label: 'publicationHistorySaved' }
  }
}

/** Find the latest refusal that the owner may explicitly ask the Host to retry.
 * @param rows - Newest-first publication diagnostics.
 * @param platform - Exact platform selected for publication.
 * @returns The rejected generation when no newer work may have been submitted.
 */
export function retryablePublication(rows: readonly PublicationDiagnostic[] | undefined, platform: EditorialPlatform) {
  const outcome = latestPublicationAttempt(rows, platform)
  if (outcome?.state === 'rejected' && outcome.retryId !== undefined && outcome.code !== undefined) {
    return { retryId: outcome.retryId, code: outcome.code }
  }
}

/** Read the newest operation that can permit or prohibit another submission.
 * @param rows - Newest-first publication diagnostics.
 * @param platform - Selected creator platform.
 * @returns The newest resolved or potentially submitted publication state.
 */
export function latestPublicationAttempt(rows: readonly PublicationDiagnostic[] | undefined, platform: EditorialPlatform): PublicationDiagnosticOutcome | undefined {
  for (const row of rows ?? []) {
    if (row.platform !== platform || row.action === 'open' || row.action === 'draft' || row.action === 'review') continue
    const { outcome } = row
    if (outcome.state === 'rejected' || outcome.state === 'accepted' || outcome.state === 'published' || outcome.state === 'uncertain'
      || ((row.action === 'submit' || row.action === 'retry' || row.action === 'confirm') && outcome.state === 'started')) return outcome
  }
}

/** Load local diagnostics for the current saved post and refresh them on demand.
 * @param postId - Current saved post, when one is selected.
 * @param revision - Refresh key for newly selected or saved versions.
 * @returns Current completed fetch and a user-triggered refresh.
 */
export function usePublicationHistory(postId: EditorialPostId | undefined, revision?: number) {
  const [loaded, setLoaded] = useState<{ readonly postId: EditorialPostId; readonly rows: readonly PublicationDiagnostic[] | undefined }>()
  const [refreshCount, setRefreshCount] = useState(0)
  useEffect(() => {
    if (!postId) return
    const controller = new AbortController()
    void getPublicationHistory(postId, controller.signal).then(rows => {
      if (!controller.signal.aborted) setLoaded({ postId, rows })
    })
    return () => { controller.abort() }
  }, [postId, revision, refreshCount])
  return { current: loaded?.postId === postId ? loaded : undefined, refresh: () => { setRefreshCount(value => value + 1) } }
}

/** Display operations for a saved draft without exposing request bodies or browser data.
 * @param props - Saved post identity and its localized platform labels.
 * @returns A collapsible newest-first publication log.
 */
export function EditorialPublicationHistory({ t, postId, revision, nameOf }: PropsLocale<'redfox-social'> & {
  readonly postId: EditorialPostId
  readonly revision: number
  readonly nameOf: (platform: EditorialPlatform) => string
}): ReactNode {
  const [opened, setOpened] = useState(false)
  const { current, refresh } = usePublicationHistory(opened ? postId : undefined, revision)
  return <details className={css.batchDetails} onToggle={event => { setOpened(event.currentTarget.open) }}>
    <summary>{t('publicationHistoryTitle')}</summary>
    <Button size="sm" variant="ghost" onClick={refresh}>{t('publicationHistoryRefresh')}</Button>
    {!current ? <p role="status">{t('publicationHistoryLoading')}</p> : !current.rows
      ? <p role="alert">{t('publicationHistoryUnavailable')}</p> : current.rows.length === 0
        ? <p>{t('publicationHistoryEmpty')}</p>
        : <ol className={css.batchTargets}>{current.rows.map((row, index) => {
          const report = outcomeReport(row.outcome)
          return <li key={index} className={css.batchTarget}>
            <strong>{nameOf(row.platform)} · {t(actions[row.action])}</strong>
            <small>{new Date(row.at).toLocaleString()} · {t('publicationHistoryRevision', { revision: row.revision })}</small>
            <p>{t(report.label, report.code === undefined ? undefined : { code: report.code })}</p>
          </li>
        })}</ol>}
  </details>
}
