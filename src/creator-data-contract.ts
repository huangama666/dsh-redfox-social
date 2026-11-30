/** Verified first-party account totals, saved comparisons, and published works. */
import { isBilibiliSubmissionId, isPlatformPostUrl, type PlatformAccountFailure, type PlatformAccountId,
  type PlatformAccountStatus } from './platform-account-contract.ts'
import { providerRecord } from './result-records.ts'

/** Owner-only DSH route for saved observations and explicit first-party synchronization. */
export const CREATOR_DATA_PATH = '/api/redfox-social.creator-data'

/** Saved observations and last synchronization status for a platform. */
export interface CreatorPlatformData {
  readonly platform: PlatformAccountId
  readonly accountState: PlatformAccountStatus['state']
  readonly name?: string
  readonly creator?: CreatorData
  readonly creatorSync?: CreatorSyncStatus
}

/** GET returns all platforms. POST returns only the requested platform and its latest attempt. */
export type CreatorDataResult = { readonly ok: true; readonly platforms: readonly CreatorPlatformData[] }
  | { readonly ok: false; readonly reason: Extract<PlatformAccountFailure, 'invalid' | 'offline' | 'session'> }

/** Metric labels with comparable first-party totals, ordered for display. */
export const creatorMetricKeys = ['followers', 'following', 'likes', 'likesAndSaves', 'views', 'posts'] as const

/** One quantity supplied by a creator platform. */
export type CreatorMetric = typeof creatorMetricKeys[number]

const creatorSyncStages = ['session', 'dashboard', 'identity', 'followers', 'works', 'storage'] as const
const creatorSyncReasons = ['signInRequired', 'browser', 'navigation', 'timeout', 'missing', 'unverified', 'mismatch', 'busy',
  'storage', 'unavailable', 'accountIdMissing', 'responseMissing', 'responseInvalid', 'counterTimeout'] as const
const creatorSyncSources = ['creatorHome', 'publicationList', 'articleAnalytics', 'audienceAnalytics', 'accountSettings'] as const

/** A failed part of the most recent attempt to read creator data. */
export type CreatorSyncIssue = {
  readonly stage: typeof creatorSyncStages[number]
  readonly reason: typeof creatorSyncReasons[number]
  /** A known first-party page involved in the failure. */
  readonly source?: typeof creatorSyncSources[number]
}

/** In-memory progress or the most recent completed creator sync outcome. */
export type CreatorSyncStatus = { readonly state: 'syncing' }
  | { readonly state: 'synced' | 'partial' | 'failed'; readonly checkedAt: number; readonly issues: readonly CreatorSyncIssue[] }

/** Parse a creator synchronization outcome without accepting arbitrary platform text.
 * @param value - Status returned by the owner-only data route.
 * @returns Validated diagnostic fields or undefined for an invalid status.
 */
export function readCreatorSyncStatus(value: unknown): CreatorSyncStatus | undefined {
  const row = providerRecord(value)
  if (row?.state === 'syncing') return { state: 'syncing' }
  if (!row || (row.state !== 'synced' && row.state !== 'partial' && row.state !== 'failed')
    || typeof row.checkedAt !== 'number' || !Number.isSafeInteger(row.checkedAt) || row.checkedAt < 1
    || !Array.isArray(row.issues) || row.issues.length > creatorSyncStages.length) return
  const issues: CreatorSyncIssue[] = []
  for (const item of row.issues) {
    const issue = providerRecord(item)
    const stage = creatorSyncStages.find(candidate => candidate === issue?.stage)
    const reason = creatorSyncReasons.find(candidate => candidate === issue?.reason)
    const source = creatorSyncSources.find(candidate => candidate === issue?.source)
    if (!stage || !reason || (issue?.source !== undefined && !source) || issues.some(issue => issue.stage === stage)) return
    issues.push({ stage, reason, ...(source && { source }) })
  }
  if ((row.state === 'synced') !== (issues.length === 0)) return
  return { state: row.state, checkedAt: row.checkedAt, issues }
}

/** Counts available in a platform's weekly report or successive local observations. */
export const creatorWeeklyKeys = [
  'impressions', 'views', 'likes', 'comments', 'saves', 'shares', 'followers', 'profileVisits', 'following', 'likesAndSaves', 'posts',
] as const

/** One recognized measure reported for the recent seven-day period. */
export type CreatorWeeklyKey = typeof creatorWeeklyKeys[number]

/** Exact signed value or platform-formatted count and its previous-period change. */
export interface CreatorWeeklyMetric {
  readonly key: CreatorWeeklyKey
  readonly value: string
  readonly comparison?: string
}

/** Distinguish platform reporting from changes between local observations. */
export interface CreatorWeekly {
  readonly source: 'platform' | 'history'
  readonly metrics: readonly CreatorWeeklyMetric[]
}

/** Totals or signed changes for the metrics actually observed. */
export type CreatorMetrics = Readonly<Partial<Record<CreatorMetric, number>>>

/** Supported observation windows, with comparisons anchored to UTC calendar days. */
export const creatorWindows = ['last', 'day', 'week', 'month', 'year'] as const

/** Time relative to the newest observation. */
export type CreatorWindow = typeof creatorWindows[number]

/** A saved observation of the same verified creator account. */
export interface CreatorObservation {
  readonly capturedAt: number
  readonly metrics: CreatorMetrics
}

/** Project count and link returned for an actual published work. */
export interface CreatorWork {
  readonly title: string
  /** Public permalink, when the creator center exposes one. */
  readonly url?: string
  readonly cover?: string
  readonly views?: number
  readonly likes?: number
  readonly comments?: number
  readonly shares?: number
}

/** A Bilibili submission visible in the signed-in creator center. */
export interface CreatorSubmission {
  readonly id: string
  readonly title: string
  readonly status: 'reviewing' | 'rejected'
  readonly submittedAt: number
}

/** Latest observed creator data from an explicit synchronization. */
export interface CreatorSnapshot extends CreatorObservation {
  /** Estimated totals from abbreviated platform labels, for display only. */
  readonly approximateMetrics?: CreatorMetrics
  /** Omitted when the platform did not return a published-works list. */
  readonly recent?: readonly CreatorWork[]
  readonly submissions?: readonly CreatorSubmission[]
  /** Platform figures explicitly reported for yesterday. */
  readonly daily?: Omit<CreatorWeekly, 'source'> & { readonly source: 'platform' }
  readonly weekly?: CreatorWeekly
}

/** Delta from an independently recorded time for the same account. */
export interface CreatorComparison {
  readonly since: number
  readonly changes: CreatorMetrics
}

/** Account totals and comparisons displayed by the workbench. */
export interface CreatorData extends CreatorSnapshot {
  readonly comparisons: Readonly<Partial<Record<CreatorWindow, CreatorComparison>>>
}

/** Maximum number of published works retained per account. */
export const CREATOR_RECENT_LIMIT = 6

/** One UTC day for each date in the supported history window plus the prior check. */
export const CREATOR_HISTORY_LIMIT = 367

const utcDayMs = 24 * 60 * 60 * 1000
const dayNumber = (time: number): number => Math.floor(time / utcDayMs)
const pastDays = { day: 1, week: 7, month: 30, year: 365 } as const
const weeklyValue = /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?[万亿千wWkK]?%?$/u

/** Normalize a count or change formatted by a first-party dashboard.
 * @param value - A visible count, signed change, or percentage.
 * @returns The supported metric text without introducing numerical precision.
 */
export function creatorWeeklyValue(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 48) return
  const text = value.normalize('NFKC').trim().replace(/^−/u, '-').replace(/\s+([万亿千wWkK%])$/u, '$1')
  if (weeklyValue.test(text)) return text
}

function readWeekly(value: unknown): CreatorWeekly | undefined {
  const row = providerRecord(value)
  if ((row?.source !== 'platform' && row?.source !== 'history') || !Array.isArray(row.metrics)
    || !row.metrics.length || row.metrics.length > creatorWeeklyKeys.length) return
  const metrics: CreatorWeeklyMetric[] = []
  const seen = new Set<CreatorWeeklyKey>()
  for (const item of row.metrics) {
    const metric = providerRecord(item)
    const key = creatorWeeklyKeys.find(candidate => candidate === metric?.key)
    const value = creatorWeeklyValue(metric?.value)
    const comparison = creatorWeeklyValue(metric?.comparison)
    if (!key || seen.has(key) || value === undefined || (metric?.comparison !== undefined && comparison === undefined)) return
    metrics.push({ key, value, ...(comparison && { comparison }) })
    seen.add(key)
  }
  return { source: row.source, metrics }
}

/** Read a nonnegative, exact platform count.
 * @param value - Value received in platform or profile data.
 * @returns The count when available.
 */
export function creatorCount(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return value
}

/** Select recognized, exact totals from a first-party result.
 * @param values - Fields mapped from that platform's own response.
 * @returns Only totals actually returned by the platform.
 */
export function creatorTotals(values: Readonly<Partial<Record<CreatorMetric, unknown>>>): CreatorMetrics {
  const totals: Partial<Record<CreatorMetric, number>> = {}
  for (const key of creatorMetricKeys) {
    const n = creatorCount(values[key])
    if (n !== undefined) totals[key] = n
  }
  return totals
}

function readMetricValues(value: unknown, signed = false): CreatorMetrics | undefined {
  const input = providerRecord(value)
  if (!input) return
  const totals: Partial<Record<CreatorMetric, number>> = {}
  for (const key of creatorMetricKeys) {
    const n = input[key]
    if (n !== undefined) {
      if (typeof n !== 'number' || !Number.isSafeInteger(n) || (!signed && n < 0)) return
      totals[key] = n
    }
  }
  return totals
}

function readObservation(value: unknown): CreatorObservation | undefined {
  const row = providerRecord(value)
  const capturedAt = creatorCount(row?.capturedAt)
  const metrics = readMetricValues(row?.metrics)
  if (capturedAt !== undefined && capturedAt <= 8.64e15 && metrics) return { capturedAt, metrics }
}

function workUrl(platform: Exclude<PlatformAccountId, 'gongzhonghao'>, value: unknown): value is string {
  if (typeof value !== 'string') return false
  switch (platform) {
    case 'bilibili': return /^https:\/\/www\.bilibili\.com\/video\/BV[a-zA-Z0-9]{10}$/.test(value)
    case 'juejin': return /^https:\/\/juejin\.cn\/post\/[1-9][0-9]{0,30}$/.test(value)
    case 'x': return isPlatformPostUrl('x', value)
    case 'zhihu': return isPlatformPostUrl('zhihu', value)
      || /^https:\/\/www\.zhihu\.com\/question\/[1-9][0-9]*\/answer\/[1-9][0-9]*$/.test(value)
    case 'xiaohongshu': case 'douyin': case 'kuaishou': case 'shipinhao': return isPlatformPostUrl(platform, value)
    case 'jinritoutiao': return isPlatformPostUrl('jinritoutiao', value)
    case 'weibo': return /^https:\/\/weibo\.com\/(?:[1-9][0-9]{0,23}|detail)\/[A-Za-z0-9]{1,32}$/.test(value)
    default: return false
  }
}

function wechatArticleUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2_048) return
  let url: URL
  try {
    url = new URL(value, 'https://mp.weixin.qq.com')
  } catch (error) {
    if (error instanceof TypeError) return
    throw error
  }
  if (url.origin !== 'https://mp.weixin.qq.com' || url.username || url.password) return
  if (/^\/s\/[A-Za-z0-9_-]{1,90}$/u.test(url.pathname)) return url.origin + url.pathname
  if (url.pathname !== '/s') return
  const biz = url.searchParams.getAll('__biz')
  const mid = url.searchParams.getAll('mid')
  const idx = url.searchParams.getAll('idx')
  const sn = url.searchParams.getAll('sn')
  if (biz.length !== 1 || !/^[A-Za-z0-9+/_-]{1,120}={0,2}$/u.test(biz[0]!)
    || mid.length !== 1 || !/^[1-9][0-9]{0,23}$/u.test(mid[0]!)
    || idx.length !== 1 || !/^[1-9][0-9]{0,3}$/u.test(idx[0]!)
    || sn.length > 1 || (sn.length === 1 && !/^[0-9a-f]{32}$/iu.test(sn[0]!))) return
  const query = new URLSearchParams({ __biz: biz[0]!, mid: mid[0]!, idx: idx[0]! })
  if (sn[0]) query.set('sn', sn[0])
  return url.origin + url.pathname + '?' + query.toString()
}

const coverDomains: Readonly<Partial<Record<PlatformAccountId, readonly string[]>>> = {
  bilibili: ['hdslb.com'], xiaohongshu: ['xhscdn.com', 'xhscdn.net', 'rednotecdn.com'],
  douyin: ['douyinpic.com', 'byteimg.com'], kuaishou: ['kwimgs.com', 'yximgs.com', 'wsukwai.com', 'kwaicdn.com'],
  shipinhao: ['qpic.cn'], jinritoutiao: ['toutiaoimg.com'], gongzhonghao: ['mmbiz.qpic.cn'],
}

function coverUrl(platform: PlatformAccountId, value: unknown): string | undefined {
  const hosts = coverDomains[platform]
  if (!hosts || typeof value !== 'string' || value.length > 2_048) return
  try {
    const parsed = new URL(value.startsWith('//') ? 'https:' + value : value)
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password
      || !hosts.some(host => parsed.hostname === host || parsed.hostname.endsWith('.' + host))) return
    return parsed.href
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
  }
}

/** Normalize one published work and its available counters.
 * @param platform - Platform owning the work URL.
 * @param value - Title, canonical URL, and count fields.
 * @returns A link safe to open from the workbench, or undefined for an unsupported item.
 */
export function readCreatorWork(platform: PlatformAccountId, value: unknown): CreatorWork | undefined {
  const row = providerRecord(value)
  if (typeof row?.title !== 'string') return
  const title = row.title.trim().slice(0, 180)
  const url = platform === 'gongzhonghao' ? wechatArticleUrl(row.url) : workUrl(platform, row.url) ? row.url : undefined
  if (row.url !== undefined && url === undefined) return
  if (!title && (platform !== 'x' || url === undefined)) return
  const views = creatorCount(row.views)
  const likes = creatorCount(row.likes)
  const comments = creatorCount(row.comments)
  const shares = creatorCount(row.shares)
  const cover = coverUrl(platform, row.cover)
  return { title, ...(url !== undefined && { url }), ...(cover && { cover }), ...(views !== undefined && { views }), ...(likes !== undefined && { likes }),
    ...(comments !== undefined && { comments }), ...(shares !== undefined && { shares }) }
}

/** Decode an unpublished Bilibili submission identifier and status.
 * @param value - Submission fields translated from the creator archive.
 * @returns The observed submission when the fields are valid.
 */
export function readCreatorSubmission(value: unknown): CreatorSubmission | undefined {
  const row = providerRecord(value)
  const id = row?.id
  const title = typeof row?.title === 'string' ? row.title.trim().slice(0, 180) : ''
  const status = row?.status
  const submittedAt = creatorCount(row?.submittedAt)
  if (isBilibiliSubmissionId(id) && title
    && (status === 'reviewing' || status === 'rejected') && submittedAt !== undefined && submittedAt > 0
    && submittedAt <= 8.64e15) return { id, title, status, submittedAt }
}

/** Decode the latest saved creator sample without accepting arbitrary URLs.
 * @param platform - Platform owning the saved sample.
 * @param value - Stored value or same-origin response fields.
 * @returns Valid totals and recent works, or undefined for an invalid sample.
 */
export function readCreatorSnapshot(platform: PlatformAccountId, value: unknown): CreatorSnapshot | undefined {
  const row = providerRecord(value)
  const current = readObservation(row)
  if (!row || !current) return
  if (row.recent !== undefined && (!Array.isArray(row.recent) || row.recent.length > CREATOR_RECENT_LIMIT)) return
  if (row.submissions !== undefined && (platform !== 'bilibili' || !Array.isArray(row.submissions)
    || row.submissions.length > CREATOR_RECENT_LIMIT)) return
  const recent = row.recent?.map(item => readCreatorWork(platform, item))
  const submissions = row.submissions?.map(readCreatorSubmission)
  const daily = row.daily === undefined ? undefined : readWeekly(row.daily)
  const weekly = row.weekly === undefined ? undefined : readWeekly(row.weekly)
  const approximateMetrics = row.approximateMetrics === undefined ? undefined : readMetricValues(row.approximateMetrics)
  if ((recent && !recent.every(item => item !== undefined))
    || (submissions && !submissions.every(item => item !== undefined)) || (row.weekly !== undefined && !weekly)
    || (row.daily !== undefined && daily?.source !== 'platform')
    || (row.approximateMetrics !== undefined && !approximateMetrics)
    || (approximateMetrics && creatorMetricKeys.some(key => current.metrics[key] !== undefined && approximateMetrics[key] !== undefined))) return
  return { ...current,
    ...(recent && { recent }), ...(submissions && { submissions }), ...(weekly && { weekly }),
    ...(daily?.source === 'platform' && { daily: { source: daily.source, metrics: daily.metrics } }),
    ...(approximateMetrics && { approximateMetrics }) }
}

/** Decode bounded creator history in ascending time order.
 * @param value - Stored observations.
 * @returns The valid history or undefined for an invalid file.
 */
export function readCreatorHistory(value: unknown): readonly CreatorObservation[] | undefined {
  if (!Array.isArray(value) || value.length > CREATOR_HISTORY_LIMIT) return
  const samples = value.map(readObservation)
  if (samples.every(item => item !== undefined)
    && samples.every((item, index) => index === 0 || item.capturedAt > samples[index - 1]!.capturedAt)) return samples
}

/** Retain one observation per UTC day and the previous same-day check.
 * @param history - Prior observations of the same verified identity.
 * @param current - Latest sample.
 * @returns History with the latest sample last.
 */
export function retainCreatorHistory(history: readonly CreatorObservation[], current: CreatorObservation): readonly CreatorObservation[] {
  const oldest = dayNumber(current.capturedAt) - pastDays.year
  const priorDays = new Map(history.filter(value => value.capturedAt < current.capturedAt && dayNumber(value.capturedAt) >= oldest)
    .map(value => [dayNumber(value.capturedAt), value]))
  return [...priorDays.values(), { capturedAt: current.capturedAt, metrics: current.metrics }]
}

function weeklyGrowth(current: CreatorObservation, previous: readonly CreatorObservation[]): CreatorWeekly | undefined {
  const today = dayNumber(current.capturedAt)
  const week = previous.findLast(item => dayNumber(item.capturedAt) === today - pastDays.week)
  if (!week) return
  const priorWeek = previous.findLast(item => dayNumber(item.capturedAt) === today - 2 * pastDays.week)
  const metrics: CreatorWeeklyMetric[] = []
  for (const key of creatorMetricKeys) {
    const latest = current.metrics[key]
    const middle = week.metrics[key]
    const oldest = priorWeek?.metrics[key]
    if (latest === undefined || middle === undefined) continue
    const growth = latest - middle
    const comparison = oldest === undefined ? undefined : growth - (middle - oldest)
    metrics.push({ key, value: String(growth), ...(comparison !== undefined && Number.isSafeInteger(comparison)
      && { comparison: comparison > 0 ? '+' + comparison : String(comparison) }) })
  }
  if (metrics.length) return { source: 'history', metrics }
}

/** Compare exact recorded observations without filling absent history with zeroes.
 * @param current - Latest sample supplied by the first-party platform.
 * @param history - Comparable history from the same verified identity.
 * @returns Workbench data with available comparison windows.
 */
export function creatorProjection(current: CreatorSnapshot, history: readonly CreatorObservation[]): CreatorData {
  const previous = history.filter(value => value.capturedAt < current.capturedAt)
  const comparisons: Partial<Record<CreatorWindow, CreatorComparison>> = {}
  for (const window of creatorWindows) {
    const baseline = window === 'last' ? previous.at(-1)
      : previous.findLast(value => dayNumber(value.capturedAt) === dayNumber(current.capturedAt) - pastDays[window])
    if (!baseline) continue
    const changes: Partial<Record<CreatorMetric, number>> = {}
    for (const key of creatorMetricKeys) {
      const now = current.metrics[key]
      const before = baseline.metrics[key]
      if (now !== undefined && before !== undefined) changes[key] = now - before
    }
    if (Object.keys(changes).length > 0) comparisons[window] = { since: baseline.capturedAt, changes }
  }
  const weekly = current.weekly?.source === 'platform' ? current.weekly : weeklyGrowth(current, previous)
  return { ...current, comparisons, ...(weekly && { weekly }) }
}

/** Decode the owner-only creator data response for an account.
 * @param platform - Account platform.
 * @param value - Creator data from the Host.
 * @returns Valid totals, works, and comparisons, or undefined for invalid data.
 */
export function readCreatorData(platform: PlatformAccountId, value: unknown): CreatorData | undefined {
  const snapshot = readCreatorSnapshot(platform, value)
  const input = providerRecord(providerRecord(value)?.comparisons)
  if (!snapshot || !input) return
  const comparisons: Partial<Record<CreatorWindow, CreatorComparison>> = {}
  for (const window of creatorWindows) {
    if (input[window] === undefined) continue
    const row = providerRecord(input[window])
    const since = creatorCount(row?.since)
    const changes = readMetricValues(row?.changes, true)
    if (since === undefined || since >= snapshot.capturedAt || !changes) return
    comparisons[window] = { since, changes }
  }
  return { ...snapshot, comparisons }
}
