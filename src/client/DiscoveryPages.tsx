/** Discover candidate topics from public, subscribed, and local sources. */
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useRef, useState } from 'react'
import { RADAR_TOPIC_LIMIT, publicTrendPlatforms, type PublicTrendGroup, type PublicTrendPlatform, type PublicTrendSettings } from '../public-trends.ts'
import type { RadarFeed, RadarFeedResult, RadarSource, RadarSourceSettings } from '../radar-sources.ts'
import type { FailureReason } from '../wire.ts'
import { failureLabels, type CopyKey } from './locales.ts'
import { RadarSourceDialog } from './RadarSourceDialog.tsx'
import css from './SocialHub.module.css'

/** Display-safe topic that can be captured as an idea. */
export interface DiscoveryTopic {
  readonly title: string
  readonly url: string
  readonly source: string
  readonly capturedAt?: number
  readonly sourceName?: string
  readonly heat?: string
  readonly rank?: number
}

type Locale = PropsLocale<'redfox-social'>
type SaveIdea = (title: string, notes: string, sourceUrl?: string) => Promise<boolean>
const publicLabels: Record<PublicTrendPlatform, CopyKey> = {
  weibo: 'weibo', douyin: 'douyin', zhihu: 'zhihu', aihot: 'deskPublicAiHot', bilibili: 'bili',
  baidu: 'deskPublicBaidu', jinritoutiao: 'toutiao',
}
const publicKey = (platform: PublicTrendPlatform): string => `public:${platform}`
const feedKey = (feed: RadarFeed): string => `feed:${feed.id}`

const manualKey = (source: RadarSource): string => `manual:${source.id}`

/** Turn owner-managed manual sources into the same view consumed by home and the radar.
 * @param sources - Named topic lists saved in the active profile.
 * @returns The saved topics in source order.
 */
export function manualTopics(sources: readonly RadarSource[]): readonly DiscoveryTopic[] {
  return sources.flatMap(source => source.topics.slice(0, RADAR_TOPIC_LIMIT)
    .map(title => ({ title, url: '', source: manualKey(source), sourceName: source.name })))
}

function groupedTopics(topics: readonly DiscoveryTopic[], limit = RADAR_TOPIC_LIMIT): ReadonlyMap<string, readonly [DiscoveryTopic, ...DiscoveryTopic[]]> {
  const groups = new Map<string, [DiscoveryTopic, ...DiscoveryTopic[]]>()
  for (const topic of topics) {
    const entries = groups.get(topic.source)
    if (!entries) groups.set(topic.source, [topic])
    else if (entries.length < limit && !entries.some(existing => existing.title === topic.title)) entries.push(topic)
  }
  return groups
}

function cachedEarlier(at: number | undefined): boolean {
  return at !== undefined && new Date(at).toDateString() !== new Date().toDateString()
}

function publicRows(groups: readonly PublicTrendGroup[], t: Locale['t'], limit: number, compactTime = false) {
  return groups.map(group => {
    const source = publicKey(group.platform)
    const name = t(publicLabels[group.platform])
    const items = group.status === 'unavailable' ? [] : group.items.slice(0, limit).map(item => ({
      ...item, source, sourceName: name, capturedAt: group.capturedAt,
    }))
    return { key: source, name, items, status: publicStatus(group, t, compactTime),
      empty: group.status !== 'unavailable' && !items.length }
  })
}

function publicStatus(group: PublicTrendGroup | RadarFeedResult, t: Locale['t'], compactTime: boolean): string {
  if (group.status === 'unavailable') return t('deskPublicTrendUnavailable')
  const date = new Date(group.capturedAt)
  const stamp = compactTime && !cachedEarlier(group.capturedAt)
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleString()
  const capture = t('deskTrendCaptured', { date: stamp })
  return group.status === 'stale' ? `${capture} · ${t('deskTrendStale')}` : capture
}

function subscribedRows(feeds: readonly RadarFeed[], results: readonly RadarFeedResult[], t: Locale['t'], limit: number, compactTime = false) {
  return feeds.flatMap(feed => {
    const group = feed.enabled && results.find(result => result.id === feed.id)
    if (!group) return []
    const key = feedKey(feed)
    const items = group.status === 'unavailable' ? [] : group.items.slice(0, limit).map(item => ({
      ...item, source: key, sourceName: feed.name, capturedAt: group.capturedAt,
    }))
    return [{ key, name: feed.name, items, status: publicStatus(group, t, compactTime),
      empty: group.status !== 'unavailable' && !items.length }]
  })
}

function TrendTitleLine({ t, item, linkToSource = false }: Locale & {
  readonly item: DiscoveryTopic
  readonly linkToSource?: boolean
}) {
  const heat = item.heat ? t('deskTrendHeat', { value: item.heat }) : undefined
  return <span className={css.trendTitleLine}>
    <span className={css.trendTitleText} title={linkToSource ? item.title : undefined}>
      {linkToSource && item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a> : item.title}
    </span>
    {heat && <small className={css.trendHeat} title={heat}>{heat}</small>}
  </span>
}

/** Render the home preview by source, with at most three links to drafts per source.
 * @param props - Saved topics and workbench navigation callbacks.
 * @returns Source groups and a link to the full radar.
 */
export function LatestTrends({ t, topics, publicGroups, publicFailure, feeds, feedResults, feedFailure, loading, onRadar, onDraft }: Locale & {
  readonly topics: readonly DiscoveryTopic[]
  readonly publicGroups: readonly PublicTrendGroup[]
  readonly publicFailure: boolean
  readonly feeds: readonly RadarFeed[]
  readonly feedResults: readonly RadarFeedResult[]
  readonly feedFailure: boolean
  readonly loading: boolean
  readonly onRadar: () => void
  readonly onDraft: (title: string) => void
}) {
  const publicLists = publicRows(publicGroups, t, 3, true)
  const otherLists = [...groupedTopics(topics, 3)].map(([key, items]) => ({
    key, name: items[0].sourceName ?? key, items, empty: false, status: '',
  }))
  const groups = [...publicLists, ...subscribedRows(feeds, feedResults, t, 3, true), ...otherLists]
  return <section className={`${css.panel} ${css.homeTrends}`}>
    <div className={css.panelHeader}><h2>{t('deskTodayTrends')}</h2>
      <Button size="sm" variant="ghost" onClick={onRadar}>{t('deskTrends')} <span aria-hidden="true">→</span></Button>
    </div>
    <div className={css.trendContent} aria-busy={loading}>
      {publicFailure && <p className={css.trendNotice} role="status">{t('deskPublicTrendLoadFailed')}</p>}
      {feedFailure && <p className={css.trendNotice} role="status">{t('deskFeedLoadFailed')}</p>}
      {groups.length ? <div className={css.trendGroups}>
        {groups.map(({ key, name, items, status, empty }) =>
          <section className={css.trendGroup} key={key}>
            <header>
              <h3>{name}</h3>
              {status && <small>{status}</small>}
            </header>
            {items.length ? <ul>{items.map(item => <li key={item.title}>
              <button type="button" title={t('deskTrendTitle', { title: item.title })} onClick={() => { onDraft(item.title) }}>
                <TrendTitleLine t={t} item={item} />
              </button>
            </li>)}</ul> : empty && <p>{t('deskPublicTrendEmpty')}</p>}
          </section>)}
      </div> : !publicFailure && !feedFailure && <p className={css.trendNotice}>{t(loading ? 'loadingLibrary' : 'deskHomeNoTrends')}</p>}
    </div>
  </section>
}

/** Render topics from enabled public, subscribed, and local sources.
 * @param props - Topic data, draft navigation and persistence callbacks.
 * @returns The trend radar.
 */
export function TrendsView({ t, sources, setSources, sourcesLoading, sourceFailure,
  publicGroups, publicSettings, publicLoading, publicFailure, onRefreshPublic,
  feeds, feedResults, feedLoading, feedFailure, onRefreshFeeds, onDraft, saveIdea }: Locale & {
  readonly sources: readonly RadarSource[]
  readonly setSources: (settings: RadarSourceSettings, changed?: 'public' | 'feed') => void
  readonly sourcesLoading: boolean
  readonly sourceFailure?: FailureReason | undefined
  readonly publicGroups: readonly PublicTrendGroup[]
  readonly publicSettings?: PublicTrendSettings | undefined
  readonly publicLoading: boolean
  readonly publicFailure: boolean
  readonly onRefreshPublic: (platform?: PublicTrendPlatform) => void
  readonly feeds: readonly RadarFeed[]
  readonly feedResults: readonly RadarFeedResult[]
  readonly feedLoading: boolean
  readonly feedFailure: boolean
  readonly onRefreshFeeds: () => void
  readonly onDraft: (prompt: string) => void
  readonly saveIdea: SaveIdea
}) {
  const [platform, setPlatform] = useState('')
  const [notice, setNotice] = useState('')
  const [editingSources, setEditingSources] = useState(false)
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set())
  const saving = useRef(new Set<string>())
  const selectedManual = sources.find(source => manualKey(source) === platform)
  const activeFeeds = feeds.filter(feed => feed.enabled)
  const selectedFeed = activeFeeds.find(feed => feedKey(feed) === platform)
  const enabledPublic = publicSettings?.enabled ? publicTrendPlatforms.filter(item => !publicSettings.disabled.includes(item)) : []
  const selectedPublic = enabledPublic.find(item => publicKey(item) === platform)
  const sourceValue = selectedManual || selectedPublic || selectedFeed ? platform : ''
  const savedGroups = [...groupedTopics(manualTopics(sources).filter(topic => !sourceValue || topic.source === sourceValue))]
    .map(([key, items]) => ({ key, items, name: items[0].sourceName ?? key, empty: false, status: '' }))
  const liveGroups = publicRows(publicGroups.filter(group => !sourceValue || publicKey(group.platform) === sourceValue), t, RADAR_TOPIC_LIMIT)
  const groups = [...liveGroups,
    ...subscribedRows(activeFeeds.filter(feed => !sourceValue || feedKey(feed) === sourceValue), feedResults, t, RADAR_TOPIC_LIMIT),
    ...savedGroups]

  async function collect(item: DiscoveryTopic): Promise<void> {
    const key = `${item.source}:${item.title}`
    if (saved.has(key) || saving.current.has(key)) return
    saving.current.add(key)
    try {
      const ok = await saveIdea(item.title, item.sourceName ?? item.source, item.url)
      if (ok) setSaved(current => new Set(current).add(key))
      setNotice(t(ok ? 'deskTrendSaved' : 'deskActionFailed'))
    } finally {
      saving.current.delete(key)
    }
  }

  return <div className={css.deskPage}>
    <div className={css.pageIntro}>
      <div><h2>{t('deskTrends')}</h2><p>{t('deskTrendsSummary')}</p></div>
      <div className={css.deskActions}>
        <select aria-label={t('deskTrendPlatform')} value={sourceValue}
          onChange={event => { setPlatform(event.currentTarget.value); setNotice('') }}>
          <option value="">{t('all')}</option>
          {enabledPublic.length > 0 && <optgroup label={t('deskPublicTrends')}>
            {enabledPublic.map(item => <option key={item} value={publicKey(item)}>{t(publicLabels[item])}</option>)}
          </optgroup>}
          {activeFeeds.length > 0 && <optgroup label={t('deskFeedSources')}>
            {activeFeeds.map(feed => <option key={feed.id} value={feedKey(feed)}>{feed.name}</option>)}
          </optgroup>}
          {sources.length > 0 && <optgroup label={t('deskTrendManualSources')}>
            {sources.map(source => <option key={source.id} value={manualKey(source)}>{source.name}</option>)}
          </optgroup>}
        </select>
        <Button variant="outline" disabled={sourcesLoading} onClick={() => { setEditingSources(true) }}>{t('deskTrendManage')}</Button>
        {(enabledPublic.length > 0 || publicFailure) && (!sourceValue || selectedPublic) && <Button variant="outline" disabled={publicLoading}
          onClick={() => { onRefreshPublic(selectedPublic) }}>{t(publicLoading ? 'running' : 'deskPublicTrendRefresh')}</Button>}
        {(activeFeeds.length > 0 || feedFailure) && (!sourceValue || selectedFeed) && <Button variant="outline" disabled={feedLoading}
          onClick={onRefreshFeeds}>{t(feedLoading ? 'running' : 'deskFeedRefresh')}</Button>}
      </div>
    </div>
    {sourceFailure && <p role="alert">{t('deskTrendSourceLoadFailed')} {t(failureLabels[sourceFailure])}</p>}
    {notice && <p role="status">{notice}</p>}
    {publicFailure && <p role="status">{t('deskPublicTrendLoadFailed')}</p>}
    {feedFailure && <p role="status">{t('deskFeedLoadFailed')}</p>}
    {groups.length === 0 ? <p className={css.empty}>{t(publicLoading || feedLoading || sourcesLoading ? 'loadingLibrary' : 'deskTrendNoData')}</p>
      : <div className={css.radarGrid} aria-busy={publicLoading || feedLoading}>
        {groups.map(({ key: source, name, status, items, empty }) =>
          <section className={css.radarSource} key={source} aria-label={name}>
            <header>
              <h3>{name}</h3>
              {status && <small>{status}</small>}
              {empty && <small>{t('deskPublicTrendEmpty')}</small>}
            </header>
            {items.length > 0 && <ol>
              {items.map((item, index) => {
                const key = `${source}:${item.title}`
                return <li key={key}>
                  <span className={css.trendRank} aria-hidden="true">{item.rank ?? index + 1}</span>
                  <div>
                    <TrendTitleLine t={t} item={item} linkToSource />
                    <div className={css.deskActions}>
                      <Button size="sm" variant="ghost" disabled={saved.has(key)} onClick={() => { void collect(item) }}>
                        {t(saved.has(key) ? 'deskTrendCollected' : 'deskTrendIdea')}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { onDraft(item.title) }}>{t('deskTrendCompose')}</Button>
                    </div>
                  </div>
                </li>
              })}
            </ol>}
          </section>)}
      </div>}
    {editingSources && <RadarSourceDialog t={t} sources={sources} feeds={feeds} publicSettings={publicSettings}
      publicName={item => t(publicLabels[item])} onClose={() => { setEditingSources(false) }} onUpdate={(updated, changed) => {
      setSources(updated, changed)
      if (selectedManual && !updated.sources.some(source => source.id === selectedManual.id)) setPlatform('')
      if (selectedPublic && updated.publicTrends.disabled.includes(selectedPublic)) setPlatform('')
      if (selectedFeed && !updated.feeds.some(feed => feed.id === selectedFeed.id && feed.enabled)) setPlatform('')
    }} />}
  </div>
}
