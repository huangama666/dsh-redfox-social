/** Creator sync status and sample time for the workbench overview. */
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { ReactNode } from 'react'
import type { CreatorPlatformData, CreatorSyncIssue } from '../creator-data-contract.ts'
import type { CopyKey } from './locales.ts'
import css from './PlatformAccounts.module.css'

const stageLabels = {
  session: 'platformCreatorStageSession', dashboard: 'platformCreatorStageDashboard', identity: 'platformCreatorStageIdentity',
  followers: 'platformCreatorStageFollowers', works: 'platformCreatorStageWorks', storage: 'platformCreatorStageStorage',
} as const satisfies Record<CreatorSyncIssue['stage'], CopyKey>
const reasonLabels = {
  signInRequired: 'platformCreatorReasonSignIn', browser: 'platformAccountsNeedBrowser', navigation: 'platformCreatorReasonNavigation', timeout: 'platformCreatorReasonTimeout',
  missing: 'platformCreatorReasonMissing', unverified: 'platformCreatorReasonUnverified', mismatch: 'platformCreatorReasonMismatch',
  busy: 'platformCreatorReasonBusy', storage: 'platformCreatorReasonStorage', unavailable: 'platformCreatorReasonUnavailable',
  accountIdMissing: 'platformCreatorReasonAccountIdMissing', responseMissing: 'platformCreatorReasonResponseMissing',
  responseInvalid: 'platformCreatorReasonResponseInvalid', counterTimeout: 'platformCreatorReasonCounterTimeout',
} as const satisfies Record<CreatorSyncIssue['reason'], CopyKey>
const sourceLabels = {
  creatorHome: 'platformCreatorSourceHome', publicationList: 'platformCreatorSourcePublications',
  articleAnalytics: 'platformCreatorSourceArticleAnalytics', audienceAnalytics: 'platformCreatorSourceAudienceAnalytics',
  accountSettings: 'platformCreatorSourceAccountSettings',
} as const satisfies Record<NonNullable<CreatorSyncIssue['source']>, CopyKey>
const syncLabels = {
  syncing: 'platformCreatorSyncChecking', synced: 'platformCreatorSyncDone', partial: 'platformCreatorSyncPartial',
  failed: 'platformCreatorSyncFailed',
} as const

function dateLabel(at: number): string {
  const date = new Date(at)
  return Number.isNaN(date.valueOf()) ? String(at) : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

/** Display the latest synchronization attempt independently of the cached observation.
 * @param props - Projected account data and whether the user has started a fresh data check.
 * @returns Synchronization state, collection time, and any platform-specific issues.
 */
export function CreatorSyncDetails({ t, account, checking = false }: PropsLocale<'redfox-social'> & {
  readonly account: CreatorPlatformData
  readonly checking?: boolean
}): ReactNode {
  const sync = account.creatorSync
  const observed = account.creator?.capturedAt
  const lastAttempt = checking || sync?.state === 'syncing' ? undefined : sync
  const state = checking ? 'syncing' : sync?.state
  return <div className={css.syncDetails}>
    <p className={css.status} data-state={state} role="status">
      {t(state ? syncLabels[state] : 'platformCreatorSyncNotChecked')}
    </p>
    {lastAttempt && <p className={css.muted}>{t('platformCreatorSyncAttemptedAt', { date: dateLabel(lastAttempt.checkedAt) })}</p>}
    <p className={css.muted}>{observed === undefined ? t('platformCreatorNoSample') : t('platformCreatorSampledAt', { date: dateLabel(observed) })}</p>
    {lastAttempt && <CreatorSyncIssues t={t} issues={lastAttempt.issues} />}
  </div>
}

/** Display only the failed stages of a completed collection.
 * @param props - Localized copy and the latest collection issues.
 * @returns Stage and reason pairs, or no list for a complete read.
 */
export function CreatorSyncIssues({ t, issues }: PropsLocale<'redfox-social'> & { readonly issues: readonly CreatorSyncIssue[] }): ReactNode {
  return issues.length === 0 ? null : <ul className={css.syncIssues}>
    {issues.map(({ stage, reason, source }) => <li key={stage + ':' + reason}>
      {source ? t('platformCreatorSyncIssueAt', { stage: t(stageLabels[stage]), source: t(sourceLabels[source]), reason: t(reasonLabels[reason]) })
        : t('platformCreatorSyncIssue', { stage: t(stageLabels[stage]), reason: t(reasonLabels[reason]) })}
    </li>)}
  </ul>
}
