/** Workbench view of locally saved creator totals and recent first-party works. */
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useCallback, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { creatorMetricKeys, creatorWindows, type CreatorMetric, type CreatorPlatformData, type CreatorWeeklyKey, type CreatorWindow } from '../creator-data-contract.ts'
import type { PlatformAccountFailure, PlatformAccountId } from '../platform-account-contract.ts'
import { CreatorSyncDetails } from './CreatorSyncDetails.tsx'
import type { CopyKey } from './locales.ts'
import { platformAccountFailureLabels } from './platform-accounts-api.ts'
import { requestCreatorData } from './creator-data-api.ts'
import css from './SocialHub.module.css'

const metricLabels = {
  followers: 'deskCreatorFollowers', following: 'deskCreatorFollowing', likes: 'deskCreatorLikes',
  likesAndSaves: 'deskCreatorLikesAndSaves', views: 'deskCreatorViews', posts: 'deskCreatorPosts',
} as const satisfies Record<CreatorMetric, CopyKey>
const weeklyLabels = {
  ...metricLabels, followers: 'deskCreatorWeeklyFollowers', impressions: 'deskCreatorWeeklyImpressions',
  comments: 'deskCreatorWeeklyComments', saves: 'deskCreatorWeeklySaves', shares: 'deskCreatorWeeklyShares',
  profileVisits: 'deskCreatorWeeklyVisits',
} as const satisfies Record<CreatorWeeklyKey, CopyKey>

const windowLabels = {
  last: 'deskCreatorLast', day: 'deskCreatorDay', week: 'deskCreatorWeek', month: 'deskCreatorMonth', year: 'deskCreatorYear',
} as const satisfies Record<CreatorWindow, CopyKey>

/** Read and refresh platform totals, comparisons, and published works.
 * @param props - Saved account data, selected platform, and navigation to the sign-in controls.
 * @returns Creator data panel inside the workbench.
 */
export function CreatorOverview({ t, platforms, platform, platformName, onPlatform, onAccounts, setPlatforms }: PropsLocale<'redfox-social'> & {
  readonly platforms: readonly CreatorPlatformData[] | undefined
  readonly platform: PlatformAccountId | undefined
  readonly onPlatform: (platform: PlatformAccountId) => void
  readonly platformName: (platform: PlatformAccountId) => string
  readonly onAccounts: () => void
  readonly setPlatforms: Dispatch<SetStateAction<readonly CreatorPlatformData[] | undefined>>
}): ReactNode {
  const [period, setPeriod] = useState<CreatorWindow>('week')
  const active = useRef<{ controller: AbortController; platform?: PlatformAccountId }>()
  const [syncing, setSyncing] = useState<PlatformAccountId>()
  const [failure, setFailure] = useState<{ platform: PlatformAccountId | undefined; reason: PlatformAccountFailure }>()
  const refresh = useCallback(async (id?: PlatformAccountId) => {
    if (active.current && (active.current.platform || !id)) return
    active.current?.controller.abort()
    const controller = new AbortController()
    active.current = { controller, ...(id && { platform: id }) }
    setFailure(undefined)
    setSyncing(id)
    try {
      const result = await requestCreatorData(controller.signal, id)
      if (controller.signal.aborted) return
      if (result.ok) {
        const updated = result.platforms[0]
        setPlatforms(current => id !== undefined && updated && current
          ? current.map(row => row.platform === id ? updated : row)
          : result.platforms)
      } else setFailure({ platform: id, reason: result.reason })
    } finally {
      if (active.current?.controller === controller) {
        active.current = undefined
        if (!controller.signal.aborted) setSyncing(undefined)
      }
    }
  }, [setPlatforms])
  useEffect(() => {
    void refresh()
    return () => {
      active.current?.controller.abort()
      active.current = undefined
    }
  }, [refresh])

  const data = (platforms ?? []).filter(row => row.accountState !== 'empty' || row.creator || row.creatorSync)
  const selected = data.find(item => item.platform === platform) ?? data.find(item => item.creator) ?? data[0]
  const creator = selected?.creator
  const baseline = creator?.comparisons[period]
  const date = (at: number): string => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  const selectedPlatform = selected?.platform
  const currentFailure = failure && (failure.platform === undefined || failure.platform === selectedPlatform) ? failure : undefined
  return <section className={`${css.panel} ${css.homeCreator}`} aria-label={t('deskCreatorData')}>
    <div className={css.panelHeader}>
      <h2>{t('deskCreatorData')}</h2>
      <Button size="sm" variant="ghost" onClick={onAccounts}>{t('deskCreatorOpen')}</Button>
    </div>
    {currentFailure && <div className={css.deskPanelBody} role="alert">
      {t(platformAccountFailureLabels[currentFailure.reason])}
      {currentFailure.platform === undefined && !selected && <Button size="sm" variant="ghost"
        onClick={() => { void refresh() }}>{t('refreshSaved')}</Button>}
    </div>}
    {!selected ? <p className={css.deskPanelBody} role="status">
      {t(!platforms && !failure ? 'platformCreatorLoading' : 'deskAccountData')}
    </p> : <div className={css.creatorBody}>
      <div className={css.creatorControls}>
        <select aria-label={t('deskCreatorAccountFilter')} value={selected.platform} onChange={event => {
          const id = data.find(item => item.platform === event.currentTarget.value)?.platform
          if (id) onPlatform(id)
        }}>
          {data.map(account => <option key={account.platform} value={account.platform}>
            {platformName(account.platform)}{account.name ? ' · ' + account.name : ''}
          </option>)}
        </select>
        <Button size="sm" variant="outline" disabled={syncing !== undefined} onClick={() => { void refresh(selected.platform) }}>
          {t('platformAccountsCheck')}
        </Button>
        {creator && <select aria-label={t('deskCreatorPeriodFilter')} value={period} onChange={event => {
          const value = creatorWindows.find(value => value === event.currentTarget.value)
          if (value) setPeriod(value)
        }}>
          {creatorWindows.map(value => <option key={value} value={value}>{t(windowLabels[value])}</option>)}
        </select>}
      </div>
      <CreatorSyncDetails t={t} account={selected} checking={syncing === selectedPlatform} />
      {creator && <>
        <div className={css.creatorDates}>
          <span>{baseline ? t('deskCreatorBaseline', { date: date(baseline.since) }) : t('deskCreatorNoBaseline')}</span>
        </div>
        <dl className={css.creatorMetrics}>
          {creatorMetricKeys.map(key => {
            const exact = creator.metrics[key]
            const value = exact ?? creator.approximateMetrics?.[key]
            if (value === undefined) return null
            const delta = exact === undefined ? undefined : baseline?.changes[key]
            const label = key === 'views' && selected.platform === 'bilibili' ? 'deskCreatorVideoViews' : metricLabels[key]
            return <div key={key}>
              <dt>{t(label)}</dt>
              <dd>{exact === undefined ? t('deskCreatorApproximate', { count: value.toLocaleString() }) : value.toLocaleString()}{delta !== undefined &&
                <small>{delta.toLocaleString(undefined, { signDisplay: 'exceptZero' })}</small>}</dd>
            </div>
          })}
        </dl>
        {creator.daily && <section className={css.creatorWorks}>
          <h3>{t('deskCreatorDaily')}</h3>
          <dl className={css.creatorMetrics}>
            {creator.daily.metrics.map(({ key, value }) => <div key={key}>
              <dt>{t(weeklyLabels[key])}</dt>
              <dd>{value}</dd>
            </div>)}
          </dl>
        </section>}
        <section className={css.creatorWorks}>
          <h3>{t('deskCreatorWeekly')}</h3>
          {creator.weekly ? <>
            <small>{t(creator.weekly.source === 'platform' ? 'deskCreatorWeeklyPlatform' : 'deskCreatorWeeklyHistory')}</small>
            <dl className={css.creatorMetrics}>
              {creator.weekly.metrics.map(({ key, value, comparison }) => {
                const wechatReport = selected.platform === 'gongzhonghao' && creator.weekly?.source === 'platform'
                const label = wechatReport && key === 'views' ? 'deskCreatorWeeklyDailyViews'
                  : wechatReport && key === 'shares' ? 'deskCreatorWeeklyDailyShares' : weeklyLabels[key]
                return <div key={key}>
                  <dt>{t(label)}</dt>
                  <dd>{value}{comparison !== undefined && <small>{t('deskCreatorWeeklyChange', { change: comparison })}</small>}</dd>
                </div>
              })}
            </dl>
            {creator.weekly.source === 'history' && !creator.weekly.metrics.some(item => item.comparison !== undefined)
              && <small>{t('deskCreatorWeeklyNoPrior')}</small>}
          </> : <p>{t('deskCreatorWeeklyUnavailable')}</p>}
        </section>
        {creator.recent !== undefined && <div className={css.creatorWorks}>
          <h3>{t('deskCreatorRecentWorks')}</h3>
          {creator.recent.length === 0 ? <p>{t('deskCreatorNoWorks')}</p> :
            <ul>{creator.recent.map(work => {
              const stats = [
                work.views !== undefined && t('deskCreatorWorkViews', { count: work.views.toLocaleString() }),
                work.likes !== undefined && t('deskCreatorWorkLikes', { count: work.likes.toLocaleString() }),
                work.comments !== undefined && t('deskCreatorWorkComments', { count: work.comments.toLocaleString() }),
                work.shares !== undefined && t('deskCreatorWorkShares', { count: work.shares.toLocaleString() }),
              ].filter(Boolean)
              return <li key={work.url ?? work.title}>
                {work.cover && <img className={css.creatorWorkCover} src={work.cover} alt="" loading="lazy" decoding="async"
                  referrerPolicy="no-referrer" onError={error => { error.currentTarget.hidden = true }} />}
                <div className={css.creatorWorkText}>
                  {work.url ? <a href={work.url} target="_blank" rel="noreferrer">{work.title || t('deskCreatorMediaPost')}</a> : <span>{work.title}</span>}
                  {stats.length > 0 && <small>{stats.join(' · ')}</small>}
                </div>
              </li>
            })}</ul>}
        </div>}
      </>}
    </div>}
  </section>
}
