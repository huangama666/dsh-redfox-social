/** Signed-in creator overviews for domestic platform dashboards. */
import { setTimeout as delay } from 'node:timers/promises'
import type { Page } from 'playwright-core'
import { creatorIntegerText, detachedCreatorRead } from './creator-browser-data.ts'
import { CREATOR_RECENT_LIMIT, creatorMetricKeys, creatorTotals, creatorWeeklyValue, readCreatorWork,
  type CreatorMetric, type CreatorMetrics, type CreatorSnapshot, type CreatorSyncIssue, type CreatorWeekly, type CreatorWeeklyKey,
  type CreatorWeeklyMetric, type CreatorWork,
} from './creator-data-contract.ts'
import type { PlatformAccountId } from './platform-account-contract.ts'
import { providerRecord } from './result-records.ts'

type DashboardPlatform = 'xiaohongshu' | 'douyin' | 'kuaishou' | 'shipinhao' | 'jinritoutiao'

interface Dashboard {
  readonly origin: string
  readonly home: string
  readonly ready: RegExp
  readonly markers: readonly string[]
  readonly accountSelector?: string
  readonly name?: string
  readonly identity?: RegExp
  readonly identitySelector?: string
  readonly direction: 'before' | 'after'
  readonly totals: Readonly<Partial<Record<CreatorMetric, readonly string[]>>>
  readonly works: { readonly path: string; readonly cards?: string; readonly title?: string }
}

const dashboards: Readonly<Record<DashboardPlatform, Dashboard>> = {
  xiaohongshu: {
    origin: 'https://creator.xiaohongshu.com', home: '/new/home', ready: /粉丝数|获赞与收藏|发布笔记/,
    markers: ['发布笔记', '笔记管理', '数据看板'], identity: /(?:^|\n)\s*小红书(?:账号|号)\s*[:：]\s*([A-Za-z0-9_-]{1,64})(?=\s|$)/,
    name: '.user-info:has(img.user_avatar) span, header [class*="nickname"], [class*="account-info"] [class*="nickname"]',
    direction: 'before', totals: { followers: ['粉丝数'], following: ['关注数'], likes: ['获赞'], likesAndSaves: ['获赞与收藏'],
      posts: ['笔记数', '作品数', '内容数'] },
    works: { path: '/new/note-manager', cards: '.note-card', title: '.note-card__title' },
  },
  douyin: {
    origin: 'https://creator.douyin.com', home: '/creator-micro/home', ready: /抖音号|粉丝数|作品管理/,
    markers: ['发布作品', '作品管理', '数据中心'], identity: /(?:^|\n)抖音号\s*[:：]\s*([A-Za-z0-9_.-]{1,64})(?=\s|$)/,
    accountSelector: 'button[class*="douyin-creator-master-button"], #douyin-creator-master-side-upload-wrap button',
    name: 'header [class*="nickname"], [class*="user-info"] [class*="nickname"]',
    direction: 'after', totals: { followers: ['粉丝数', '粉丝'], following: ['关注数', '关注'], likes: ['获赞', '点赞'], posts: ['作品数', '内容数', '视频数'] },
    works: { path: '/creator-micro/content/manage', cards: '[class*="video-card"]', title: '[class*="info-title-text"]' },
  },
  kuaishou: {
    origin: 'https://cp.kuaishou.com', home: '/profile', ready: /粉丝数|作品管理|数据中心/,
    markers: ['发布视频', '作品管理', '数据中心'], identity: /(?:^|\n)\s*快手(?:号|ID)\s*[:：]\s*([A-Za-z0-9_.-]{1,64})(?=\s|$)/i,
    name: 'header [class*="nickname"], [class*="user-info"] [class*="nickname"]',
    direction: 'after', totals: { followers: ['粉丝数', '粉丝'], following: ['关注数', '关注'], likes: ['获赞', '点赞'], posts: ['作品数', '内容数', '视频数'] },
    works: { path: '/article/manage/video', cards: '[class*="video-item"]', title: '[class*="row__title"]' },
  },
  shipinhao: {
    origin: 'https://channels.weixin.qq.com', home: '/platform', ready: /关注者|发表视频/,
    markers: ['发表视频', '内容管理', '数据中心'], accountSelector: '.finder-nickname, .finder-uniq-id',
    name: '.finder-nickname', identitySelector: '.finder-uniq-id',
    identity: /(?:^|\n)\s*视频号(?:ID)?\s*[:：]\s*([A-Za-z0-9_.-]{1,64})(?=\s|$)/i,
    direction: 'after', totals: { followers: ['关注者数量', '关注者', '粉丝数', '粉丝'], posts: ['视频数', '作品数', '内容数', '视频'] },
    works: { path: '/platform/post/list', cards: '[class*="post-item"]', title: '[class*="title"], [class*="desc"]' },
  },
  jinritoutiao: {
    origin: 'https://mp.toutiao.com', home: '/profile_v4/index', ready: /粉丝数|总阅读|作品管理/,
    markers: ['发布作品', '作品管理', '数据中心'], accountSelector: '.auth-avator-name', name: '.auth-avator-name',
    identity: /(?:^|\n)\s*(?:头条号ID|账号ID)\s*[:：]\s*([A-Za-z0-9_.-]{1,64})(?=\s|$)/i,
    direction: 'after', totals: { followers: ['粉丝数'], views: ['总阅读(播放)量', '总阅读量', '总播放量'],
      posts: ['作品数', '文章数'] },
    works: { path: '/profile_v4/manage/content/all' },
  },
}

/** Domestic creator evidence with independent warnings for the portions that could not be read. */
export type DomesticCreator = {
  readonly state: 'verified'
  readonly identity?: string
  readonly name?: string
  readonly creator?: CreatorSnapshot
  readonly issues?: readonly CreatorSyncIssue[]
} | { readonly state: 'signInRequired' | 'unverified'; readonly issues: readonly CreatorSyncIssue[] }

type ReadFailure = Extract<CreatorSyncIssue['reason'], 'navigation' | 'timeout' | 'missing' | 'unverified' | 'mismatch' | 'unavailable'
  | 'accountIdMissing' | 'responseMissing' | 'responseInvalid' | 'counterTimeout'>
type DashboardRead = { readonly kind: 'ready'; readonly text: string }
  | { readonly kind: 'signInRequired' } | { readonly kind: 'failed'; readonly reason: ReadFailure }
type WorkRead = { readonly kind: 'ready'; readonly works: readonly CreatorWork[]; readonly count?: number }
  | Exclude<DashboardRead, { readonly kind: 'ready' }>

const signInWall = /扫码登录|请先登录|登录超时|登录已过期|账号密码登录|手机号登录/
const signInPath = /(?:^|\/)(?:login|signin|sign-in|passport)(?:\/|$)/i
const publishedStatus = /^(?:已发布|已发表|发布成功)$/u
const publishedTab = /^(?:已发布|已发表)(?:\s*[（(][0-9, ]+[)）])?$/u
const unpublishedStatus = /^(?:待发布|审核中|审核未通过|未通过|草稿|已下架|仅自己可见)$/u
const explicitEmpty = /^(?:暂无(?:已发布|已发表)的?(?:作品|视频|笔记|内容|文章)|还没有(?:发布|发表)(?:任何)?(?:作品|视频|笔记|内容|文章)|没有(?:已发布|已发表)的?(?:作品|视频|笔记|内容|文章))[。！!]?$|^(?:暂无(?:作品|视频|笔记|内容|文章)|没有作品|暂时没有内容)[。！!]?$/u
const xhsWeeklyPath = '/api/galaxy/v2/creator/datacenter/account/base'
const xhsCreatorOrigin = dashboards.xiaohongshu.origin
const xhsCreatorHome = xhsCreatorOrigin + dashboards.xiaohongshu.home
const xhsAccountUrl = xhsCreatorOrigin + '/api/galaxy/user/info'
const xhsOverviewUrl = xhsCreatorOrigin + '/api/galaxy/creator/home/personal_info'
const xhsPublicOrigin = 'https://www.xiaohongshu.com'
const xhsExplore = xhsPublicOrigin + '/explore'
const xhsUserId = /^[A-Za-z0-9_-]{1,64}$/u

function issue(stage: CreatorSyncIssue['stage'], reason: CreatorSyncIssue['reason'], source?: CreatorSyncIssue['source']): CreatorSyncIssue {
  return { stage, reason, ...(source && { source }) }
}

function failed(stage: CreatorSyncIssue['stage'], reason: ReadFailure, source?: CreatorSyncIssue['source']): DomesticCreator {
  return { state: 'unverified', issues: [issue(stage, reason, source)] }
}

function signedOut(source?: CreatorSyncIssue['source']): DomesticCreator {
  return { state: 'signInRequired', issues: [issue('session', 'signInRequired', source)] }
}

function readError(error: unknown): ReadFailure {
  if (!(error instanceof Error)) throw error
  return error.name === 'TimeoutError' ? 'timeout' : 'unavailable'
}

function unavailableValue(error: unknown): undefined {
  readError(error)
  return undefined
}

function accountIdentity(platform: PlatformAccountId, value: string | undefined): string | undefined {
  const id = value?.trim().replace(/^(?:视频号ID|视频号)\s*[:：]\s*/i, '')
  if (id && /^[A-Za-z0-9_.-]{1,64}$/.test(id)) return platform + ':' + id
}

function creatorEvidence(identity: string | undefined, name: string | undefined, issues: readonly CreatorSyncIssue[],
  creator?: CreatorSnapshot): DomesticCreator {
  return { state: 'verified', ...(identity && { identity }), ...(name && { name }), ...(creator && { creator }),
    ...(issues.length > 0 && { issues }) }
}

const xhsWeeklyFields = [
  ['impressions', 'impl_count', '曝光数'], ['views', 'view_count', '观看数'], ['likes', 'like_count', '点赞数'],
  ['comments', 'comment_count', '评论数'], ['saves', 'collect_count', '收藏数'], ['shares', 'share_count', '分享数'],
  ['followers', 'net_rise_fans_count', '净涨粉'], ['profileVisits', 'home_view_count', '主页访客'],
] as const satisfies readonly (readonly [CreatorWeeklyKey, string, string])[]
const douyinWeeklyLabels: Readonly<Record<string, CreatorWeeklyKey>> = {
  播放量: 'views', 主页访问量: 'profileVisits', 作品分享: 'shares', 作品评论: 'comments',
}
const kuaishouWeeklyLabels: Readonly<Record<string, CreatorWeeklyKey>> = {
  播放量: 'views', 点赞量: 'likes', 净增粉丝量: 'followers', 评论量: 'comments', 分享量: 'shares',
}
const channelsDailyLabels: Readonly<Record<string, CreatorWeeklyKey>> = { 净增关注: 'followers', 新增播放: 'views', 新增评论: 'comments' }
const toutiaoDailyLabels: Readonly<Record<string, CreatorWeeklyKey>> = {
  昨日展现量: 'impressions', '昨日阅读(播放)量': 'views', 昨日阅读量: 'views', 昨日播放量: 'views', 昨日点赞量: 'likes', 昨日评论量: 'comments',
}
const toutiaoAnalyticsPath = '/profile_v4/analysis/works-overall/all'

type Counts = { readonly metrics: CreatorMetrics; readonly approximateMetrics?: CreatorMetrics }
type XhsAccount = { readonly id: string; readonly name?: string }
type XhsText = { readonly text: string } | { readonly reason: CreatorSyncIssue['reason'] }

async function readXhsText(tab: Page, url: string, timeout: number, signal: AbortSignal, referer?: string): Promise<XhsText> {
  if (signal.aborted) return { reason: 'unavailable' }
  try {
    const response = await tab.request.get(url, { timeout, maxRedirects: 0, ...(referer && { headers: { Referer: referer } }) })
    try {
      if (response.status() === 401) return { reason: 'signInRequired' }
      if (!response.ok() || response.url() !== url || signal.aborted) return { reason: 'unavailable' }
      const text = await response.text()
      return text.length <= 2_000_000 ? { text } : { reason: 'unverified' }
    } finally {
      await response.dispose()
    }
  } catch (error) {
    return { reason: readError(error) }
  }
}

function xhsInitialState(html: string): Readonly<Record<string, unknown>> | undefined {
  const match = /<script\b[^>]*>\s*window\.__INITIAL_STATE__\s*=\s*([\s\S]*?)<\/script\s*>/i.exec(html)?.[1]
  if (!match) return
  const payload = match.trim().replace(/;$/u, '').replace(/"(?:\\.|[^"\\])*"|\bundefined\b/g, field => field === 'undefined' ? 'null' : field)
  try {
    return providerRecord(JSON.parse(payload))
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
}

function xhsUnwrap(value: unknown): unknown {
  const row = providerRecord(value)
  if (row && row.userId === undefined && row.basicInfo === undefined) {
    if (Object.hasOwn(row, 'value')) return row.value
    if (Object.hasOwn(row, '_value')) return row._value
  }
  return value
}

function xhsName(row: Readonly<Record<string, unknown>> | undefined): string | undefined {
  for (const value of [row?.userName, row?.nickname, row?.user_name, row?.name]) {
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 150)
  }
}

function xhsAccount(value: unknown): XhsAccount | undefined {
  const row = providerRecord(value)
  const id = row?.userId
  if (typeof id !== 'string' || !xhsUserId.test(id)) return
  const name = xhsName(row)
  return { id, ...(name && { name }) }
}

function xhsPublicAccount(state: Readonly<Record<string, unknown>> | undefined): XhsAccount | undefined {
  const user = providerRecord(state?.user)
  if (xhsUnwrap(user?.loggedIn) === true) return xhsAccount(xhsUnwrap(user?.userInfo))
}

function xhsCreatorOverview(value: unknown): CreatorMetrics {
  const row = providerRecord(value)
  return creatorTotals({ followers: row?.fans_count, following: row?.follow_count, likesAndSaves: row?.faved_count })
}

function xhsProfileOverview(state: Readonly<Record<string, unknown>> | undefined, own: XhsAccount): (Counts & { readonly name?: string }) | undefined {
  const publicAccount = xhsPublicAccount(state)
  const user = providerRecord(state?.user)
  const profile = providerRecord(xhsUnwrap(user?.userPageData))
  if (!profile || (publicAccount && publicAccount.id !== own.id) || (profile.userId !== undefined && profile.userId !== own.id)) return
  const metrics: Partial<Record<CreatorMetric, number>> = {}
  const approximateMetrics: Partial<Record<CreatorMetric, number>> = {}
  const name = xhsName(providerRecord(profile.basicInfo))
  const names: Readonly<Record<string, CreatorMetric>> = { fans: 'followers', follows: 'following', interaction: 'likesAndSaves',
    粉丝: 'followers', 关注: 'following', 获赞与收藏: 'likesAndSaves' }
  if (Array.isArray(profile.interactions)) {
    for (const item of profile.interactions.slice(0, 24)) {
      const row = providerRecord(item)
      const key = [row?.type, row?.name].find(candidate => typeof candidate === 'string' && Object.hasOwn(names, candidate))
      const metric = typeof key === 'string' ? names[key] : undefined
      if (!metric) continue
      const count = overviewValue(row?.count)
      if (count?.exact !== undefined) metrics[metric] = count.exact
      else if (count?.approximate !== undefined) approximateMetrics[metric] = count.approximate
    }
  }
  return { metrics, approximateMetrics, ...(name && { name }) }
}

function xhsWeeklyMetrics(payload: unknown): CreatorWeekly | undefined {
  const row = providerRecord(payload)
  const week = row?.success === true ? providerRecord(providerRecord(row.data)?.seven) : undefined
  if (!week) return
  const metrics = xhsWeeklyFields.flatMap(([key, field]): CreatorWeeklyMetric[] => {
    const value = week[field]
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || (value < 0 && key !== 'followers')) return []
    const rate = week[field + '_rate']
    const comparison = week[field + '_rate_display'] === true && typeof rate === 'number' && Number.isFinite(rate)
      ? creatorWeeklyValue(`${rate > 0 ? '+' : ''}${rate}%`) : undefined
    return [{ key, value: String(value), ...(comparison && { comparison }) }]
  })
  if (metrics.length) return { source: 'platform', metrics }
}

function weeklyRange(lines: readonly string[]): { readonly start: number; readonly end: number } | undefined {
  const section = lines.findIndex(line => /^(?:最近|近)\s*7\s*[日天](?:数据|概览|表现|趋势)?(?:$|\s)/u.test(line))
  if (section < 0) return
  const end = lines.findIndex((line, index) => index > section
    && /^(?:最近作品|最新作品|作品列表|昨日数据|总览|近\s*(?:30|90)\s*[日天])(?:$|\s)/u.test(line))
  return { start: section + 1, end: end < 0 ? lines.length : end }
}

function weeklyFromDashboard(lines: readonly string[], labels: Readonly<Record<string, CreatorWeeklyKey>>): CreatorWeekly | undefined {
  const range = weeklyRange(lines)
  if (!range) return
  const metrics = periodMetrics(lines.slice(range.start, range.end), labels)
  if (metrics.length) return { source: 'platform', metrics }
}

function periodMetrics(window: readonly string[], labels: Readonly<Record<string, CreatorWeeklyKey>>): readonly CreatorWeeklyMetric[] {
  const items = new Map<CreatorWeeklyKey, CreatorWeeklyMetric>()
  for (const [index, line] of window.entries()) {
    const label = Object.keys(labels).find(label => line === label || (line.startsWith(label)
      && (line.slice(label.length).trim() === ':' || creatorWeeklyValue(line.slice(label.length).replace(/^\s*[:：]/u, '')) !== undefined)))
    if (label === undefined) continue
    const key = labels[label]
    if (!key || items.has(key)) continue
    let value = creatorWeeklyValue(line.slice(label.length).replace(/^\s*[:：]/u, ''))
    let comparison: string | undefined
    for (const cell of window.slice(index + 1, index + 5)) {
      if (Object.hasOwn(labels, cell.replace(/[:：]$/u, ''))) break
      const change = /^(?:环比|较前\s*7\s*[日天]|较上周)\s*[:：]?\s*(.*)$/u.exec(cell)?.[1]
      if (change !== undefined) comparison ??= creatorWeeklyValue(change)
      else value ??= creatorWeeklyValue(cell)
    }
    if (value !== undefined) items.set(key, { key, value, ...(comparison && { comparison }) })
  }
  return [...items.values()]
}

function dailyFromDashboard(lines: readonly string[], platform: DashboardPlatform): CreatorSnapshot['daily'] {
  if (platform !== 'shipinhao' && platform !== 'jinritoutiao') return
  const section = platform === 'shipinhao' ? lines.findIndex(line => /^昨日数据(?:$|\s)/u.test(line)) : -1
  if (platform === 'shipinhao' && section < 0) return
  const end = section >= 0 ? lines.findIndex((line, index) => index > section
    && /^(?:最新作品|最近作品|作品列表|数据趋势|近\s*7\s*[日天])(?:$|\s)/u.test(line)) : -1
  const metrics = periodMetrics(lines.slice(section + 1, end < 0 ? undefined : end), platform === 'shipinhao' ? channelsDailyLabels : toutiaoDailyLabels)
  if (metrics.length) return { source: 'platform', metrics }
}

function overviewValue(value: unknown): { readonly exact?: number; readonly approximate?: number } | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return { exact: value }
  if (typeof value !== 'string' || value.length > 48) return
  const text = value.normalize('NFKC').trim().replace(/\s*(?:人|条|篇|次|个)$/u, '')
  const exact = creatorIntegerText(text)
  if (exact !== undefined) return { exact }
  const quantity = /^(\d+(?:\.\d+)?)\s*([万亿千wWkK])$/u.exec(text)
  if (!quantity) return
  const unit = quantity[2]?.toLowerCase()
  const scale = unit === '亿' ? 100_000_000 : unit === '万' || unit === 'w' ? 10_000 : 1_000
  const approximate = Math.round(Number(quantity[1]) * scale)
  if (Number.isSafeInteger(approximate)) return { approximate }
}

function dashboardOverview(lines: readonly string[], dashboard: Dashboard, stable = true): Counts {
  const range = weeklyRange(lines)
  const profileEnd = dashboard.origin === xhsCreatorOrigin ? lines.findIndex(line => /^成长榜样(?:$|\s)/u.test(line)) : -1
  const profile = profileEnd >= 0 ? lines.slice(0, profileEnd) : lines
  const visible = range ? profile.map((line, index) => index >= range.start && index < range.end ? '' : line) : profile
  const metrics: Partial<Record<CreatorMetric, number>> = {}
  const approximateMetrics: Partial<Record<CreatorMetric, number>> = {}
  for (const metric of creatorMetricKeys) {
    const labels = dashboard.totals[metric]
    if (!labels) continue
    for (const label of labels) {
      const exact = new Set<number>()
      const approximate = new Set<number>()
      for (const [index, line] of visible.entries()) {
        const cleaned = line.replace(/[:：]$/u, '').trim()
        const immediate = visible[index + (dashboard.direction === 'before' ? -1 : 1)]
        const value = cleaned === label ? overviewValue(immediate)
          ?? (dashboard.direction === 'after' && immediate && !Object.values(dashboard.totals).flat().includes(immediate.replace(/[:：]$/u, ''))
            ? overviewValue(visible[index + 2]) : undefined)
          : cleaned.startsWith(label) ? overviewValue(cleaned.slice(label.length).replace(/^\s*[:：]/u, ''))
            : cleaned.endsWith(label) ? overviewValue(cleaned.slice(0, -label.length)) : undefined
        if (value?.exact !== undefined && (stable || value.exact > 0)) exact.add(value.exact)
        if (value?.approximate !== undefined && (stable || value.approximate > 0)) approximate.add(value.approximate)
      }
      const exactValue = exact.values().next().value
      const approxValue = approximate.values().next().value
      if (exact.size === 1 && exactValue !== undefined) metrics[metric] = exactValue
      else if (exact.size === 0 && approximate.size === 1 && approxValue !== undefined) approximateMetrics[metric] = approxValue
      if (exact.size > 0 || approximate.size > 0) break
    }
  }
  return { metrics, ...(Object.keys(approximateMetrics).length > 0 && { approximateMetrics }) }
}

async function waitForStableDashboard(tab: Page, initial: string, timeout: number, signal: AbortSignal,
  signature: (lines: readonly string[]) => string | undefined): Promise<{ readonly text: string; readonly stable: boolean }> {
  const deadline = Date.now() + timeout
  let text = initial
  let previous = signature(linesOf(text))
  while (!signal.aborted && Date.now() < deadline) {
    await delay(Math.min(400, Math.max(1, deadline - Date.now())), undefined, { signal }).catch(unavailableValue)
    if (signal.aborted) break
    const sample = await tab.locator('body').innerText({ timeout: Math.max(1, Math.min(1000, deadline - Date.now())) }).catch(unavailableValue)
    if (sample === undefined) { previous = undefined; continue }
    const current = signature(linesOf(sample))
    text = sample
    if (current !== undefined && current === previous) return { text, stable: true }
    previous = current
  }
  return { text, stable: false }
}

function exactDashboardCount(lines: readonly string[], labels: readonly string[], direction: 'before' | 'after'): number | undefined {
  const parse = (value: string | undefined) => creatorIntegerText(value?.trim().replace(/\s*(?:人|条|篇|次|个)$/u, ''))
  for (const label of labels) {
    const exact = new Set<number>()
    for (const [index, line] of lines.entries()) {
      const cleaned = line.replace(/[:：]$/, '').trim()
      const value = cleaned === label ? parse(lines[index + (direction === 'before' ? -1 : 1)])
        : cleaned.startsWith(label) ? parse(cleaned.slice(label.length).replace(/^\s*[:：]/u, ''))
          : cleaned.endsWith(label) ? parse(cleaned.slice(0, -label.length)) : undefined
      if (value !== undefined) exact.add(value)
    }
    if (exact.size === 1) return exact.values().next().value
    if (exact.size > 1) return
  }
}

const linesOf = (text: string): readonly string[] => text.normalize('NFKC').split(/\r?\n/).map(line => line.trim()).filter(Boolean)

async function firstText(tab: Page, selector: string, timeout: number): Promise<string | undefined> {
  const nodes = tab.locator(selector).filter({ visible: true })
  const count = await nodes.count()
  if (!count || count > 6) return
  const names = new Set<string>()
  for (let index = 0; index < count; index += 1) {
    const first = linesOf(await nodes.nth(index).innerText({ timeout }))[0]
    if (first && !/^(?:登录|扫码登录|账号管理|切换账号)$/u.test(first)) names.add(first.slice(0, 150))
  }
  if (names.size === 1) return names.values().next().value
}

async function loginView(tab: Page, timeout: number, text?: string): Promise<boolean> {
  const path = new URL(tab.url()).pathname
  if (signInPath.test(path)) return true
  const dialog = tab.getByRole('dialog').filter({ hasText: signInWall, visible: true })
  if (await dialog.count() > 0) return true
  const body = text ?? await tab.locator('body').innerText({ timeout })
  if (/登录超时|登录已过期/.test(body)) return true
  const login = tab.locator('input[type="password"]').filter({ visible: true })
  return signInWall.test(body) && (body.length < 900 || await login.count() > 0)
}

const normalizedPath = (path: string): string => path.replace(/\/$/, '')

async function openDashboard(tab: Page, origin: string, path: string, timeout: number, signal: AbortSignal,
  allowed: readonly string[] = [new URL(origin + path).pathname], ready?: RegExp): Promise<DashboardRead> {
  if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
  try {
    const response = await tab.goto(origin + path, { waitUntil: 'domcontentloaded', timeout })
    const current = new URL(tab.url())
    if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
    if (response?.status() === 401 || signInPath.test(current.pathname)) return { kind: 'signInRequired' }
    if (response?.ok() === false || current.origin !== origin || !allowed.some(path => normalizedPath(path) === normalizedPath(current.pathname))) {
      return { kind: 'failed', reason: 'navigation' }
    }
    if (await loginView(tab, timeout)) return { kind: 'signInRequired' }
    if (ready) {
      try { await tab.getByText(ready).filter({ visible: true }).first().waitFor({ state: 'visible', timeout }) } catch (error) {
        if (await loginView(tab, timeout)) return { kind: 'signInRequired' }
        return { kind: 'failed', reason: readError(error) }
      }
    }
    if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
    const settled = new URL(tab.url())
    if (settled.origin !== origin) return { kind: 'failed', reason: 'navigation' }
    if (await loginView(tab, timeout)) return { kind: 'signInRequired' }
    if (!allowed.some(path => normalizedPath(path) === normalizedPath(settled.pathname))) {
      return { kind: 'failed', reason: 'navigation' }
    }
    const text = await tab.locator('body').innerText({ timeout })
    if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
    const final = new URL(tab.url())
    if (final.origin === origin && signInPath.test(final.pathname)) return { kind: 'signInRequired' }
    return final.origin === origin && normalizedPath(final.pathname) === normalizedPath(settled.pathname)
      ? { kind: 'ready', text } : { kind: 'failed', reason: 'navigation' }
  } catch (error) {
    return { kind: 'failed', reason: readError(error) }
  }
}

function ownDashboard(platform: PlatformAccountId): DashboardPlatform | undefined {
  if (Object.hasOwn(dashboards, platform)) return platform as DashboardPlatform
}

function workKey(work: CreatorWork): string {
  return work.url ?? work.title
}

const managerRoutes: Readonly<Record<DashboardPlatform, RegExp>> = {
  xiaohongshu: /^\/new\/note-manager(?:\/(?:all|published))?\/?$/u,
  douyin: /^\/creator-micro\/content\/manage(?:\/(?:all|published))?\/?$/u,
  kuaishou: /^\/article\/manage(?:\/(?:video|photo))?\/?$/u,
  shipinhao: /^\/platform\/post\/list\/?$/u,
  jinritoutiao: /^\/profile_v4\/manage\/content(?:\/(?:all|article|video))?\/?$/u,
}

async function managerPath(tab: Page, platform: DashboardPlatform): Promise<string | undefined> {
  const dashboard = dashboards[platform]
  const links = tab.getByRole('link', { name: /^(?:笔记管理|作品管理|内容管理|视频管理)$/u }).filter({ visible: true })
  const candidates = await links.evaluateAll(nodes => nodes.slice(0, 12).flatMap(node => node instanceof HTMLAnchorElement ? [node.href] : []))
  const verified = new Set(candidates.flatMap(href => {
    const address = new URL(href)
    return address.origin === dashboard.origin && managerRoutes[platform].test(address.pathname) ? [normalizedPath(address.pathname)] : []
  }))
  if (verified.size === 1) return verified.values().next().value
}

async function nativeEmptyWorks(tab: Page, platform: DashboardPlatform, paths: readonly string[], timeout: number): Promise<WorkRead | undefined> {
  if (platform !== 'douyin' && platform !== 'kuaishou' && platform !== 'shipinhao') return
  const started = Date.now()
  try {
    const response = await tab.waitForResponse(candidate => {
      const url = new URL(candidate.url())
      const request = candidate.request()
      const document = new URL(tab.url())
      if (url.origin !== dashboards[platform].origin || !candidate.ok() || request.serviceWorker() !== null
        || request.timing().startTime < started || document.origin !== url.origin
        || !paths.some(path => normalizedPath(path) === normalizedPath(document.pathname))
        || new URL(request.frame().url()).origin !== url.origin) return false
      if (platform === 'douyin') return url.pathname === '/janus/douyin/creator/pc/work_list' && url.searchParams.get('status') === '0'
      if (platform === 'kuaishou') return /^\/rest\/cp\/(?:[^/]+\/)*photo\/list$/u.test(url.pathname)
      return /^(?:\/micro\/content)?\/cgi-bin\/mmfinderassistant-bin\/post\/post_list$/u.test(url.pathname)
    }, { timeout })
    const payload = embeddedRecord(await response.text())
    const data = providerRecord(payload?.data) ?? (platform === 'douyin' ? payload : undefined)
    if (!data) return
    const success = platform === 'douyin' ? payload?.status_code === 0
      : platform === 'kuaishou' ? payload?.result === 1 : payload?.errCode === 0
    if (!success) return
    const list = platform === 'douyin' ? data.work_list ?? data.aweme_list ?? data.items ?? payload?.aweme_list : data.list
    const total = data.total ?? data.totalCount ?? data.total_count
    if (Array.isArray(list) && list.length === 0 && (total === 0 || total === '0')) return { kind: 'ready', works: [], count: 0 }
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
}

function workSelector(platform: PlatformAccountId, source: Dashboard['works']): string {
  if (source.cards !== undefined) return source.cards
  return platform === 'gongzhonghao' ? 'a[href^="/s/"], a[href^="/s?"], a[href^="https://mp.weixin.qq.com/s/"], a[href^="https://mp.weixin.qq.com/s?"]'
    : 'a[href^="https://www.toutiao.com/article/"], a[href^="https://www.toutiao.com/w/"], a[href^="https://www.toutiao.com/a"]'
}

async function recentDashboardWorks(
  tab: Page, platform: PlatformAccountId, source: Dashboard['works'], timeout: number, signal: AbortSignal,
): Promise<WorkRead> {
  if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
  try {
    const tabs = tab.getByRole('tab', { name: publishedTab }).filter({ visible: true })
    if (platform === 'xiaohongshu') {
      await tabs.or(tab.locator('.note-card, .ant-tabs-tab').filter({ visible: true })).first().waitFor({ state: 'visible', timeout })
    }
    const fallback = tab.locator('.ant-tabs-tab, button').filter({ hasText: publishedTab, visible: true })
      .and(tab.locator(':not(.note-card *)'))
    const published = platform === 'xiaohongshu' && await tabs.count() === 0 ? fallback : tabs
    const selectedTab = tab.locator('[aria-selected="true"], .ant-tabs-tab-active')
    const singlePublishedTab = await published.count() === 1
    const changedTab = platform !== 'gongzhonghao' && singlePublishedTab && await published.and(selectedTab).count() === 0
    if (changedTab) {
      if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
      await published.click({ timeout })
      await published.and(selectedTab).waitFor({ state: 'visible', timeout })
    }
    const selected = await published.and(selectedTab).count() === 1
    const panelId = platform !== 'gongzhonghao' && selected ? await published.getAttribute('aria-controls', { timeout }) : null
    const pane = panelId && /^[A-Za-z0-9_.:-]{1,120}$/.test(panelId) ? tab.locator(`[role="tabpanel"][id="${panelId}"]`).filter({ visible: true }) : undefined
    const panel = pane && await pane.count() === 1 ? pane : undefined
    const scope = panel ?? tab
    const elements = scope.locator(workSelector(platform, source)).filter({ visible: true })
    const empty = scope.getByText(explicitEmpty).filter({ visible: true })
    if (platform !== 'gongzhonghao' && await loginView(tab, timeout)) return { kind: 'signInRequired' }
    if (selected && !changedTab && await elements.count() === 0 && await tab.getByRole('progressbar').filter({ visible: true }).count() === 0) {
      const quantity = (await published.innerText({ timeout })).normalize('NFKC').trim().match(/^(?:已发布|已发表)\s*\((0)\)$/u)?.[1]
      if (quantity === '0') return { kind: 'ready', works: [], count: 0 }
    }
    await elements.or(empty).first().waitFor({ state: 'visible', timeout })
    let settled = false
    if (platform === 'xiaohongshu' && selected) {
      const deadline = Date.now() + Math.min(timeout, 4_000)
      let previous: string | undefined
      while (!signal.aborted && Date.now() < deadline) {
        await delay(Math.min(400, Math.max(1, deadline - Date.now())), undefined, { signal }).catch(unavailableValue)
        if (signal.aborted) break
        const cards = await elements.evaluateAll(nodes => nodes.slice(0, 24).map(node => [node.getAttribute('data-impression'),
          node.querySelector('.note-card__title')?.textContent?.trim()]))
        const emptyVisible = await empty.count() > 0
        const stillSelected = await published.and(selectedTab).count() === 1
        const loading = await scope.getByRole('progressbar').filter({ visible: true }).count() > 0
        const current = stillSelected && !loading && (cards.length > 0 || emptyVisible) ? JSON.stringify([cards, emptyVisible]) : undefined
        if (current !== undefined && previous === current) { settled = true; break }
        previous = current
      }
      if (!settled && !signal.aborted) return { kind: 'failed', reason: 'timeout' }
    }
    const publishedView = platform === 'gongzhonghao' || (selected && (platform === 'xiaohongshu' ? settled : !changedTab || panel !== undefined))
    if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
    if (await loginView(tab, timeout)) return { kind: 'signInRequired' }
    const rows = await elements.evaluateAll((nodes, { titleSelector, limit, publishedView, publishedPattern, unpublishedPattern, articleRows, xhsRows, douyinRows, wechatRows }) => nodes.slice(0, limit).flatMap(node => {
      const row = node instanceof HTMLAnchorElement ? node.closest('article, li, tr, [role="row"]') : node
      const text = row instanceof HTMLElement ? row.innerText.trim() : ''
      const lines = text.split(/\r?\n/u).map(line => line.trim())
      if (lines.some(line => unpublishedPattern.test(line))) return []
      const markedPublished = lines.some(line => publishedPattern.test(line))
      if (!xhsRows && !publishedView && !markedPublished) return []
      const image = row?.querySelector(xhsRows ? '.note-card__cover img, img[class*="cover"]'
        : 'img[class*="cover"], [class*="cover"] img, img[class*="poster"], [class*="poster"] img')
      let cover = image instanceof HTMLImageElement ? image.currentSrc || image.getAttribute('data-src') || image.src : undefined
      if (!cover && douyinRows && row) {
        for (const candidate of Array.from(row.querySelectorAll('[class*="cover"], [class*="poster"]')).slice(0, 12)) {
          const imageUrl = /^url\("(https:[^"\n]+)"\)$/u.exec(getComputedStyle(candidate).backgroundImage)?.[1]
          if (imageUrl) { cover = imageUrl; break }
        }
      }
      if (node instanceof HTMLAnchorElement) {
        const label = node.innerText.trim()
        const title = (articleRows || wechatRows) && /^(?:查看|查看作品|查看原文|详情)$/u.test(label)
          ? row?.querySelector('h2, h3, [class*="title"]')?.textContent?.trim() ?? '' : label
        return [{ title, url: wechatRows ? node.href : node.origin + node.pathname, cover, counts: articleRows || wechatRows ? text.slice(0, 1200) : '' }]
      }
      if (!(node instanceof HTMLElement) || !titleSelector) return []
      const title = node.querySelector(titleSelector)?.textContent?.trim() ?? ''
      if (xhsRows) {
        if (/^(?:无笔记标题|无标题|[（(]无标题[)）])?$/u.test(title)
          || (/(?:草稿|未发布|待发布)/u.test(text) && !/已发布/u.test(text))) return []
        const link = Array.from(node.querySelectorAll('a[href]')).find(anchor => anchor instanceof HTMLAnchorElement
          && /^\/(?:explore|discovery\/item)\/[a-fA-F0-9]{24}$/u.test(anchor.pathname)
          && anchor.origin === 'https://www.xiaohongshu.com')
        if (!publishedView && !markedPublished && !link) return []
        const remaining = node.getAttribute('data-impression')
        let noteId: unknown
        if (remaining && remaining.length <= 2048) {
          try { noteId = JSON.parse(remaining)?.noteTarget?.value?.noteId } catch (error) {
            if (!(error instanceof SyntaxError)) throw error
          }
        }
        const url = link instanceof HTMLAnchorElement ? link.origin + link.pathname
          : typeof noteId === 'string' && /^[a-fA-F0-9]{24}$/u.test(noteId) ? 'https://www.xiaohongshu.com/explore/' + noteId : ''
        if (!url && node.querySelector('a[href*="/publish/publish"]')) return []
        return [{ title, url, cover, counts: text.slice(0, 1200) }]
      }
      const anchor = node.querySelector('a[href]')
      const url = anchor instanceof HTMLAnchorElement ? anchor.origin + anchor.pathname : ''
      return [{ title, url, cover, counts: text.slice(0, 1200) }]
    }), { titleSelector: source.title, limit: CREATOR_RECENT_LIMIT * 30, publishedView,
      publishedPattern: publishedStatus, unpublishedPattern: unpublishedStatus, articleRows: platform === 'jinritoutiao',
      xhsRows: platform === 'xiaohongshu', douyinRows: platform === 'douyin', wechatRows: platform === 'gongzhonghao' })
    const works = new Map<string, CreatorWork>()
    for (const row of rows) {
      const text = row.counts.normalize('NFKC')
      const kuaishouCounts = platform === 'kuaishou'
        ? /(?:^|\n)\s*已发布(?:[ ·:：]+|\n)\s*\d{4}-\d{2}-\d{2}(?:[ \t]+\d{1,2}:\d{2})?[ \t]*\n([\d,]+)\s+([\d,]+)\s+([\d,]+)(?=\s|$)/u.exec(text) : null
      const work = {
        title: row.title,
        cover: row.cover,
        views: creatorIntegerText(text.match(/(?:^|\s)(?:播放|阅读)\s*([0-9][0-9, ]*)(?=\s|$)/)?.[1] ?? kuaishouCounts?.[1]),
        likes: creatorIntegerText(text.match(/(?:^|\s)(?:点赞|赞同)\s*([0-9][0-9, ]*)(?=\s|$)/)?.[1] ?? kuaishouCounts?.[2]),
        comments: creatorIntegerText(text.match(/(?:^|\s)评论\s*([0-9][0-9, ]*)(?=\s|$)/)?.[1] ?? kuaishouCounts?.[3]),
      }
      const parsed = (row.url ? readCreatorWork(platform, { ...work, url: row.url }) : undefined)
        ?? (source.cards === undefined ? undefined : readCreatorWork(platform, work))
      if (parsed) works.set(workKey(parsed), parsed)
      if (works.size === CREATOR_RECENT_LIMIT) break
    }
    if (works.size > 0) return { kind: 'ready', works: [...works.values()] }
    if (await elements.count() === 0 && await empty.count() > 0) {
      const labels = await empty.allTextContents()
      if (publishedView || labels.some(value => /已发布|已发表|还没有发布|还没有发表/u.test(value))) {
        return { kind: 'ready', works: [], count: 0 }
      }
    }
    return { kind: 'failed', reason: 'missing' }
  } catch (error) {
    const reason = readError(error)
    if (!tab.isClosed() && await loginView(tab, timeout).catch(() => false)) return { kind: 'signInRequired' }
    return { kind: 'failed', reason }
  }
}

async function configuredDashboard(
  tab: Page, platform: DashboardPlatform, timeout: number, signal: AbortSignal, collect: boolean, knownAccount?: XhsAccount,
): Promise<DomesticCreator> {
  const dashboard = dashboards[platform]
  let nativeWeek: CreatorWeekly | undefined
  let nativeOverview: CreatorMetrics | undefined
  if (collect && platform === 'xiaohongshu') {
    const isTrusted = (response: import('playwright-core').Response, path: string): boolean => {
      const url = new URL(response.url())
      return url.origin === dashboard.origin && url.pathname === path && response.ok() && response.request().serviceWorker() === null
        && response.request().frame() === tab.mainFrame()
    }
    void tab.waitForResponse(response => isTrusted(response, xhsWeeklyPath), { timeout }).then(async response => {
      nativeWeek = xhsWeeklyMetrics(embeddedRecord(await response.text()))
    }).catch(unavailableValue)
    void tab.waitForResponse(response => isTrusted(response, new URL(xhsOverviewUrl).pathname), { timeout }).then(async response => {
      const payload = embeddedRecord(await response.text())
      if (payload?.success === true) nativeOverview = xhsCreatorOverview(payload.data)
    }).catch(unavailableValue)
  }
  const candidateHomes = collect && platform === 'jinritoutiao' ? [toutiaoAnalyticsPath, dashboard.home, '/'] : [dashboard.home, '/']
  let home: DashboardRead = { kind: 'failed', reason: 'navigation' }
  let firstFailure: ReadFailure | undefined
  for (const path of candidateHomes) {
    const ready = path === toutiaoAnalyticsPath ? /昨日展现量|昨日阅读|昨日播放|作品数据/u : dashboard.ready
    home = await openDashboard(tab, dashboard.origin, path, timeout, signal, candidateHomes, ready)
    if (home.kind !== 'failed' || signal.aborted) break
    firstFailure ??= home.reason
  }
  if (home.kind === 'signInRequired') return signedOut()
  if (home.kind === 'failed') return failed('dashboard', home.reason)
  const weeklyLabels = platform === 'xiaohongshu' ? Object.fromEntries(xhsWeeklyFields.map(([key, , label]) => [label, key]))
    : platform === 'douyin' ? douyinWeeklyLabels : platform === 'kuaishou' ? kuaishouWeeklyLabels : undefined
  const primaryPath = normalizedPath(new URL(tab.url()).pathname)
  const readWindow = (lines: readonly string[]) => ({
    weekly: nativeWeek ?? (weeklyLabels && weeklyFromDashboard(lines, weeklyLabels)),
    daily: dailyFromDashboard(lines, platform),
    ...dashboardOverview(lines, dashboard),
  })
  const preferredPeriod = platform === 'douyin' || platform === 'xiaohongshu' || primaryPath === toutiaoAnalyticsPath
  const stabilized = collect ? await waitForStableDashboard(tab, home.text, Math.min(timeout, platform === 'xiaohongshu' ? 14_000 : 10_000), signal, lines => {
    const read = readWindow(lines)
    if (preferredPeriod && read.weekly === undefined && read.daily === undefined) return
    if (Object.keys(read.metrics).length || read.approximateMetrics || read.weekly || read.daily) return JSON.stringify(read)
  }) : { text: home.text, stable: true }
  if (signal.aborted) return failed('session', 'unavailable')
  if (await loginView(tab, timeout)) return signedOut()
  const text = stabilized.text.normalize('NFKC')
  const lines = linesOf(text)
  let identity = accountIdentity(platform, dashboard.identity?.exec(text)?.[1]
    ?? (dashboard.identitySelector ? await firstText(tab, dashboard.identitySelector, timeout).catch(unavailableValue) : undefined))
  let name = dashboard.name ? await firstText(tab, dashboard.name, timeout).catch(unavailableValue) : undefined
  if (!name && platform === 'douyin' && identity) {
    const candidate = lines[lines.findIndex(line => /^抖音号\s*:/u.test(line)) - 1]
    if (candidate && candidate.length <= 150 && !dashboard.markers.includes(candidate) && overviewValue(candidate) === undefined) name = candidate
  }
  const signedInChrome = tab.getByRole('button', { name: /^(?:退出登录|切换账号|账号管理)$/u }).filter({ visible: true })
  const profileControl = dashboard.accountSelector && await tab.locator(dashboard.accountSelector).first().isVisible()
  const labels = dashboard.markers.filter(marker => text.includes(marker))
  const counts = collect ? dashboardOverview(lines, dashboard, stabilized.stable) : undefined
  const countedFollowers = counts?.metrics.followers ?? counts?.approximateMetrics?.followers
  if (platform === 'douyin' && !profileControl) {
    const qr = tab.locator('img[class*="qr"], [class*="qrcode"] img, [class*="qrcode"] canvas, img[aria-label="二维码"]').filter({ visible: true })
    if (!identity && !name && await qr.count() > 0) return signedOut()
  }
  if (!knownAccount && !identity && !name && !(labels.length >= 2 && (await signedInChrome.count() === 1
    || (profileControl && countedFollowers !== undefined && countedFollowers > 0)))) {
    return { state: 'unverified', issues: [issue('identity', 'unverified')] }
  }
  if (!collect) return creatorEvidence(identity, name, identity ? [] : [issue('identity', 'missing')])
  const issues: CreatorSyncIssue[] = []
  if (platform === 'jinritoutiao' && primaryPath !== toutiaoAnalyticsPath && firstFailure !== undefined) issues.push(issue('dashboard', firstFailure))
  else if (!stabilized.stable) issues.push(issue('dashboard', 'timeout'))
  let totals = { ...counts?.metrics, ...nativeOverview }
  let approximate = { ...counts?.approximateMetrics }
  let followerFailure: CreatorSyncIssue['reason'] = stabilized.stable ? 'missing' : 'timeout'
  let sessionLost = false
  if (platform === 'jinritoutiao' && totals.followers === undefined && primaryPath !== dashboard.home) {
    const followers = await openDashboard(tab, dashboard.origin, dashboard.home, timeout, signal, [dashboard.home, '/'], dashboard.ready)
    if (followers.kind === 'signInRequired') {
      followerFailure = 'signInRequired'
      sessionLost = true
      issues.push(issue('session', 'signInRequired', 'creatorHome'))
    } else if (followers.kind === 'failed') followerFailure = followers.reason
    else {
      const overview = await waitForStableDashboard(tab, followers.text, Math.min(timeout, 8_000), signal, lines => {
        const next = dashboardOverview(lines, dashboard)
        if (next.metrics.followers !== undefined || next.approximateMetrics?.followers !== undefined) return JSON.stringify(next)
      })
      const nextIdentity = accountIdentity(platform, dashboard.identity?.exec(overview.text.normalize('NFKC'))?.[1])
      if (identity && nextIdentity && identity !== nextIdentity) return failed('identity', 'mismatch')
      identity ??= nextIdentity
      if (!name && dashboard.name) name = await firstText(tab, dashboard.name, timeout).catch(unavailableValue)
      const next = dashboardOverview(linesOf(overview.text), dashboard, overview.stable)
      totals = { ...totals, ...next.metrics }
      approximate = { ...approximate, ...next.approximateMetrics }
      followerFailure = overview.stable ? 'missing' : 'timeout'
    }
  }
  for (const key of creatorMetricKeys) if (totals[key] !== undefined) delete approximate[key]
  if (totals.followers === undefined && approximate.followers === undefined) issues.push(issue('followers', followerFailure))
  let native: Promise<WorkRead | undefined> | undefined
  let nav: DashboardRead = sessionLost ? { kind: 'signInRequired' } : { kind: 'failed', reason: 'navigation' }
  if (!sessionLost) {
    const manager = await managerPath(tab, platform).catch(unavailableValue)
    const candidates = manager && manager !== dashboard.works.path ? [manager, dashboard.works.path] : [dashboard.works.path]
    for (const path of candidates) {
      const evidence = nativeEmptyWorks(tab, platform, candidates, timeout)
      nav = await openDashboard(tab, dashboard.origin, path, timeout, signal, candidates)
      if (nav.kind !== 'failed' || signal.aborted) {
        native = evidence
        break
      }
    }
  }
  const otherIdentity = nav.kind === 'ready' ? accountIdentity(platform, dashboard.identity?.exec(nav.text.normalize('NFKC'))?.[1]
    ?? (dashboard.identitySelector ? await firstText(tab, dashboard.identitySelector, timeout).catch(unavailableValue) : undefined)) : undefined
  if (identity !== undefined && otherIdentity !== undefined && identity !== otherIdentity) return failed('identity', 'mismatch')
  let recent = nav.kind === 'ready' ? await recentDashboardWorks(tab, platform, dashboard.works, timeout, signal) : nav
  if (native && nav.kind === 'ready' && recent.kind === 'failed' && !signal.aborted
    && await tab.locator(workSelector(platform, dashboard.works)).filter({ visible: true }).count().catch(() => 1) === 0) {
    recent = await native ?? recent
  }
  if (recent.kind === 'signInRequired') {
    if (!sessionLost) issues.push(issue('session', 'signInRequired', 'publicationList'))
    sessionLost = true
    issues.push(issue('works', 'signInRequired', 'publicationList'))
  } else if (recent.kind === 'failed') issues.push(issue('works', recent.reason, 'publicationList'))
  const weekly = nativeWeek ?? (weeklyLabels && weeklyFromDashboard(lines, weeklyLabels))
  const daily = dailyFromDashboard(lines, platform)
  if (signal.aborted) return failed('session', 'unavailable')
  const creator = Object.keys(totals).length || Object.keys(approximate).length > 0 || recent.kind === 'ready' || weekly || daily
    ? { capturedAt: Date.now(), metrics: totals, ...(Object.keys(approximate).length > 0 && { approximateMetrics: approximate }),
      ...(recent.kind === 'ready' && { recent: recent.works }), ...(weekly && { weekly }), ...(daily && { daily }) }
    : undefined
  const resolvedIdentity = identity ?? otherIdentity
  if (!resolvedIdentity && !knownAccount) issues.push(issue('identity', 'missing'))
  if (!creator && sessionLost) return { state: 'signInRequired', issues }
  return creatorEvidence(resolvedIdentity, name, issues, creator)
}

async function collectXhs(tab: Page, timeout: number, signal: AbortSignal, collect: boolean): Promise<DomesticCreator> {
  const accountReply = await readXhsText(tab, xhsAccountUrl, Math.min(timeout, 5_000), signal, xhsCreatorHome)
  const accountPayload = 'text' in accountReply ? embeddedRecord(accountReply.text) : undefined
  const creatorAccount = accountPayload?.success === true ? xhsAccount(accountPayload.data) : undefined
  const expired = 'reason' in accountReply && accountReply.reason === 'signInRequired'
  if (!collect) {
    if (creatorAccount) return creatorEvidence(accountIdentity('xiaohongshu', creatorAccount.id), creatorAccount.name, [])
    return expired ? signedOut() : configuredDashboard(tab, 'xiaohongshu', timeout, signal, false)
  }

  let account = creatorAccount
  if (!account) {
    const web = await readXhsText(tab, xhsExplore, Math.min(timeout, 4_000), signal)
    if ('text' in web) account = xhsPublicAccount(xhsInitialState(web.text))
  }
  if (signal.aborted) return failed('session', 'unavailable')
  if (!account) return expired ? signedOut() : configuredDashboard(tab, 'xiaohongshu', timeout, signal, true)

  let totals: CreatorMetrics = {}
  let name = account.name
  if (creatorAccount) {
    const native = await readXhsText(tab, xhsOverviewUrl, Math.min(timeout, 4_000), signal, xhsCreatorHome)
    const payload = 'text' in native ? embeddedRecord(native.text) : undefined
    if (payload?.success === true) {
      const measured = providerRecord(payload.data)
      if (typeof measured?.userId === 'string' && measured.userId !== account.id) return failed('identity', 'mismatch')
      totals = xhsCreatorOverview(measured)
      name = xhsName(measured) ?? name
    }
  }
  let profile: ReturnType<typeof xhsProfileOverview>
  if (totals.followers === undefined || totals.following === undefined || totals.likesAndSaves === undefined) {
    const ownUrl = `${xhsPublicOrigin}/user/profile/${account.id}`
    const own = await readXhsText(tab, ownUrl, Math.min(timeout, 4_000), signal, xhsExplore)
    if ('text' in own) profile = xhsProfileOverview(xhsInitialState(own.text), account)
    totals = { ...profile?.metrics, ...totals }
    name ??= profile?.name
  }
  if (signal.aborted) return failed('session', 'unavailable')

  let dashboard: DomesticCreator = expired ? signedOut() : creatorAccount
    ? await configuredDashboard(tab, 'xiaohongshu', timeout, signal, true, creatorAccount)
    : { state: 'unverified', issues: [issue('session', 'unverified'), issue('dashboard', 'unavailable')] }
  if (signal.aborted) return failed('session', 'unavailable')
  if (dashboard.state !== 'verified' && dashboard.issues.some(item => item.reason === 'mismatch')) return dashboard
  if (creatorAccount && dashboard.state === 'verified') {
    const recheck = await readXhsText(tab, xhsAccountUrl, Math.min(timeout, 5_000), signal, xhsCreatorHome)
    const payload = 'text' in recheck ? embeddedRecord(recheck.text) : undefined
    const current = payload?.success === true ? xhsAccount(payload.data) : undefined
    if (current && current.id !== account.id) return failed('identity', 'mismatch')
    if (current === undefined) {
      const pending = 'reason' in recheck ? recheck.reason : 'unverified'
      dashboard = { state: pending === 'signInRequired' ? 'signInRequired' : 'unverified',
        issues: [issue('session', pending), issue('dashboard', 'unavailable')] }
    }
  }
  const sample = dashboard.state === 'verified' ? dashboard.creator : undefined
  totals = { ...sample?.metrics, ...totals }
  const approximate = { ...sample?.approximateMetrics, ...profile?.approximateMetrics }
  for (const metric of creatorMetricKeys) if (totals[metric] !== undefined) delete approximate[metric]
  const knownFollowers = totals.followers !== undefined || approximate.followers !== undefined
  const issues = (dashboard.issues ?? []).filter(item => item.stage !== 'identity' && (item.stage !== 'followers' || !knownFollowers))
  if (dashboard.state !== 'verified') {
    const reason = dashboard.state === 'signInRequired' ? 'signInRequired' : 'unavailable'
    issues.push(issue('works', reason))
  }
  if (!knownFollowers && !issues.some(item => item.stage === 'followers')) issues.push(issue('followers', 'missing'))
  if (!sample && Object.keys(totals).length === 0 && Object.keys(approximate).length === 0) {
    return dashboard.state === 'verified' ? creatorEvidence(accountIdentity('xiaohongshu', account.id), name ?? dashboard.name, issues) : dashboard
  }
  return creatorEvidence(accountIdentity('xiaohongshu', account.id), name ?? (dashboard.state === 'verified' ? dashboard.name : undefined), issues, {
    capturedAt: sample?.capturedAt ?? Date.now(), metrics: totals,
    ...(sample?.recent !== undefined && { recent: sample.recent }), ...(sample?.weekly && { weekly: sample.weekly }),
    ...(Object.keys(approximate).length > 0 && { approximateMetrics: approximate }),
  })
}

const wechatOrigin = 'https://mp.weixin.qq.com'
const wechatHomePath = '/cgi-bin/home'
const wechatPublicationPath = '/cgi-bin/appmsgpublish'
const wechatArticleAnalyticsPath = '/misc/appmsganalysis'
const wechatAudiencePath = '/misc/useranalysis'
const wechatSettingsPath = '/cgi-bin/settingpage'
const wechatPages = new Set([wechatHomePath, wechatPublicationPath, wechatArticleAnalyticsPath, wechatAudiencePath, wechatSettingsPath])
const wechatHomeMarkers = /内容管理|发表记录|新的创作|草稿箱/u
const wechatDashboardMarkers = /内容管理|发表记录|已发表|新的创作|草稿箱|数据分析|图文分析|内容分析|用户分析|用户增长|累计关注|关注用户|粉丝数/u

type DashboardFailure = Exclude<DashboardRead, { readonly kind: 'ready' }>
type WeChatDashboardRead = { readonly kind: 'ready'; readonly token: string } | DashboardFailure

function wechatToken(url: URL): string | undefined {
  const tokens = url.searchParams.getAll('token')
  if (tokens.length === 1 && /^[0-9]{1,24}$/u.test(tokens[0]!)) return tokens[0]
}

function wechatPageFailure(current: URL, pathname: string, token?: string): DashboardFailure | undefined {
  if (current.origin !== wechatOrigin || current.username || current.password) return { kind: 'failed', reason: 'navigation' }
  if (signInPath.test(current.pathname)) return { kind: 'signInRequired' }
  const path = normalizedPath(current.pathname)
  const observed = wechatToken(current)
  if (token !== undefined && observed !== undefined && observed !== token && wechatPages.has(path)) {
    return { kind: 'failed', reason: 'mismatch' }
  }
  if (path !== pathname) return { kind: 'failed', reason: 'navigation' }
  if (!observed) return { kind: 'failed', reason: 'missing' }
}

async function openWeChatDashboard(
  tab: Page, path: string, timeout: number, signal: AbortSignal, hasData?: () => boolean,
): Promise<WeChatDashboardRead> {
  if (signal.aborted || tab.isClosed()) return { kind: 'failed', reason: 'unavailable' }
  const destination = new URL(path, wechatOrigin)
  const pathname = normalizedPath(destination.pathname) || wechatHomePath
  const token = wechatToken(destination)
  const deadline = Date.now() + timeout
  let observedLoginAt: string | undefined
  try {
    const navigation = await tab.goto(destination.href, { waitUntil: 'commit', timeout })
    if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
    const committed = new URL(tab.url())
    if ((navigation?.status() === 401 && new URL(navigation.url()).origin === wechatOrigin)
      || (committed.origin === wechatOrigin && signInPath.test(committed.pathname))) return { kind: 'signInRequired' }
    if (navigation?.ok() === false) return { kind: 'failed', reason: 'navigation' }
    const markers = pathname === wechatHomePath ? wechatHomeMarkers
      : pathname === wechatSettingsPath ? /公众号设置|账号详情|账号信息|原始\s*ID/u : wechatDashboardMarkers
    while (!signal.aborted && !tab.isClosed() && Date.now() < deadline) {
      const current = new URL(tab.url())
      const problem = wechatPageFailure(current, pathname, token)
      // The official root may display login controls before redirecting an authenticated session.
      const provisional = current.origin === wechatOrigin && normalizedPath(current.pathname) === ''
      if (problem?.kind === 'signInRequired' || (problem && problem.reason !== 'missing' && !provisional)) return problem
      const readTimeout = Math.max(1, Math.min(1_000, deadline - Date.now()))
      const body = await tab.locator('body').innerText({ timeout: readTimeout }).catch(unavailableValue)
      if (signal.aborted || tab.isClosed()) return { kind: 'failed', reason: 'unavailable' }
      if (body !== undefined && tab.url() === current.href) {
        const login = ((provisional || problem?.reason === 'missing') && /微信快捷登录/u.test(body))
          || await loginView(tab, readTimeout, body).catch(unavailableValue)
        if (tab.url() === current.href) {
          observedLoginAt = login === true ? current.href : undefined
          const observed = wechatToken(current)
          if (!problem && observed && login === false && (markers.test(body) || hasData?.()) && !signal.aborted) {
            return { kind: 'ready', token: observed }
          }
        }
      }
      const remaining = deadline - Date.now()
      if (remaining > 0) await delay(Math.min(400, remaining), undefined, { signal }).catch(unavailableValue)
    }
  } catch (error) {
    if (!signal.aborted) return { kind: 'failed', reason: readError(error) }
  }
  if (signal.aborted || tab.isClosed()) return { kind: 'failed', reason: 'unavailable' }
  const current = new URL(tab.url())
  const problem = wechatPageFailure(current, pathname, token)
  if (problem?.kind === 'signInRequired' || (problem?.kind === 'failed' && problem.reason === 'mismatch')) return problem
  if (observedLoginAt === current.href) return { kind: 'signInRequired' }
  return { kind: 'failed', reason: 'timeout' }
}

function embeddedRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (typeof value !== 'string') return providerRecord(value)
  if (value.length > 1024 * 1024) return
  try {
    return providerRecord(JSON.parse(value))
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
}

function wechatCount(...candidates: readonly unknown[]): number | undefined {
  for (const candidate of candidates) {
    const count = typeof candidate === 'string' ? creatorIntegerText(candidate) : creatorTotals({ followers: candidate }).followers
    if (count !== undefined) return count
  }
}

function wechatWork(value: unknown, title?: unknown, analytics = false): CreatorWork | undefined {
  const article = providerRecord(value)
  if (!article) return
  const work = {
    title: typeof article.title === 'string' && article.title.trim() ? article.title : title,
    cover: article.cover,
    views: analytics ? wechatCount(article.total_read_uv, article.read_num, article.int_page_read_uv) : wechatCount(article.read_num),
    likes: wechatCount(article.like_num),
    shares: wechatCount(article.share_num, article.share_uv),
  }
  for (const url of [article.link, article.content_url]) {
    if (typeof url !== 'string' || !url.trim()) continue
    const linked = readCreatorWork('gongzhonghao', { ...work, url })
    if (linked) return linked
  }
  return readCreatorWork('gongzhonghao', work)
}

const wechatActions = {
  tendency: ['get_article_stat_tendency'],
  articles: ['get_article_list'],
  users: ['usersummary', 'get_user_summary', 'usercumulate', 'user_cumulate'],
} as const

type WeChatAnalytics = { readonly kind: 'ready'; readonly followers?: number; readonly articles: readonly CreatorWork[];
  readonly daily?: CreatorSnapshot['daily']; readonly weekly?: CreatorWeekly } | Exclude<DashboardRead, { readonly kind: 'ready' }>

function wechatRequestMatches(url: URL, response: import('playwright-core').Response, tab: Page, token: string): boolean {
  if (url.origin !== wechatOrigin || url.username || url.password) return false
  const request = response.request()
  if (request.serviceWorker() !== null || request.frame() !== tab.mainFrame()) return false
  if (!['xhr', 'fetch'].includes(request.resourceType()) && !(response.headers()['content-type'] ?? '').includes('json')) return false
  const tokens: unknown[] = url.searchParams.getAll('token')
  const post = request.postData()
  const content = request.headers()['content-type'] ?? ''
  if (post && content.includes('application/x-www-form-urlencoded')) tokens.push(...new URLSearchParams(post).getAll('token'))
  if (post && content.includes('application/json')) {
    const data = embeddedRecord(post)
    if (data?.token !== undefined) tokens.push(data.token)
  }
  return tokens.every(value => (typeof value === 'string' || typeof value === 'number') && String(value) === token)
}

function wechatAction(url: URL, kind: keyof typeof wechatActions): boolean {
  const actions = [...url.pathname.split('/'), ...url.searchParams.keys(), ...url.searchParams.values()]
  return wechatActions[kind].some(action => actions.some(part => part === action || part.startsWith(action + '_v')))
}

function watchWeChatResponse<T>(
  tab: Page, pathname: string, token: string, matches: (url: URL) => boolean,
  read: (response: Readonly<Record<string, unknown>>) => T | undefined, timeout: number, signal: AbortSignal,
) {
  const deadline = Date.now() + timeout
  let seen = false
  let value: T | undefined
  const done = tab.waitForResponse(async response => {
    if (signal.aborted || tab.isClosed() || value !== undefined) return false
    const url = new URL(response.url())
    if (!matches(url) || !wechatRequestMatches(url, response, tab, token)) return false
    seen = true
    if (!response.ok()) return false
    const row = embeddedRecord(await response.text().catch(unavailableValue))
    if (!row || signal.aborted || tab.isClosed() || Date.now() >= deadline || value !== undefined
      || wechatPageFailure(new URL(tab.url()), pathname, token)) return false
    const status = embeddedRecord(row.base_resp)?.ret
    if (status !== undefined && status !== 0 && status !== '0') return false
    value = read(row)
    return value !== undefined
  }, { timeout }).then(() => undefined, unavailableValue)
  return {
    peek: () => value,
    failure: (): ReadFailure => seen ? 'responseInvalid' : 'responseMissing',
    done,
  }
}

const wechatFollowerFields = ['cumulate_user', 'user_cumulate', 'total_user', 'cur_user'] as const

function wechatFollowers(value: Readonly<Record<string, unknown>> | undefined): number | undefined {
  if (!value) return
  const summary = embeddedRecord(value.data)
  for (const key of wechatFollowerFields) {
    const direct = new Set([wechatCount(value[key]), wechatCount(summary?.[key])].filter(count => count !== undefined))
    if (direct.size === 1) return direct.values().next().value
    if (direct.size > 1) return
  }
  const found = new Map<string, Set<number>>(wechatFollowerFields.map(key => [key, new Set<number>()]))
  const pending: unknown[] = [value, ...(typeof value.data === 'string' && summary ? [summary] : [])]
  while (pending.length) {
    const part = pending.pop()
    if (Array.isArray(part)) {
      for (const child of part) pending.push(child)
      continue
    }
    const row = providerRecord(part)
    if (!row) continue
    for (const [key, child] of Object.entries(row)) {
      const counts = found.get(key)
      const count = counts && wechatCount(child)
      if (count !== undefined) counts?.add(count)
      if (child !== null && typeof child === 'object') pending.push(child)
    }
  }
  for (const values of found.values()) {
    if (values.size === 1) return values.values().next().value
    if (values.size > 1) return
  }
}

function wechatDay(value: unknown): number | undefined {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
  const day = /^\d{8}$/u.test(text) ? text.replace(/^(\d{4})(\d{2})(\d{2})$/u, '$1-$2-$3') : text
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) return
  const at = Date.parse(day + 'T00:00:00Z')
  if (Number.isFinite(at) && new Date(at).toISOString().slice(0, 10) === day) return at
}

function wechatPeriods(value: Readonly<Record<string, unknown>> | undefined, at: number): Pick<CreatorSnapshot, 'daily' | 'weekly'> {
  const list = embeddedRecord(value?.all_article_stat_tendency)?.list
  if (!Array.isArray(list)) return {}
  const days = new Map<number, { views: Set<number>; shares: Set<number> }>()
  const hasTotal = list.some(item => wechatCount(providerRecord(item)?.scene) === 9999)
  for (const item of list) {
    const row = providerRecord(item)
    if (!row || (hasTotal ? wechatCount(row.scene) !== 9999 : row.scene !== undefined)) continue
    const day = wechatDay(row.date)
    if (day === undefined) continue
    const data = days.get(day) ?? { views: new Set<number>(), shares: new Set<number>() }
    const views = wechatCount(row.read_uv)
    const shares = wechatCount(row.share_uv)
    if (views !== undefined) data.views.add(views)
    if (shares !== undefined) data.shares.add(shares)
    days.set(day, data)
  }
  const dayMs = 86_400_000
  const yesterday = (Math.floor((at + 8 * 3_600_000) / dayMs) - 1) * dayMs
  function metricsFor(period: readonly number[]): readonly CreatorWeeklyMetric[] {
    const metrics: CreatorWeeklyMetric[] = []
    for (const key of ['views', 'shares'] as const) {
      const counts = period.flatMap(day => {
        const observed = days.get(day)?.[key]
        const count = observed?.size === 1 ? observed.values().next().value : undefined
        return count === undefined ? [] : [count]
      })
      if (counts.length !== period.length) continue
      const total = counts.reduce((sum, count) => sum + count, 0)
      if (Number.isSafeInteger(total)) metrics.push({ key, value: String(total) })
    }
    return metrics
  }
  const daily = metricsFor([yesterday])
  const weekly = metricsFor(Array.from({ length: 7 }, (_, index) => yesterday - index * dayMs))
  return {
    ...(daily.length && { daily: { source: 'platform', metrics: daily } }),
    ...(weekly.length && { weekly: { source: 'platform', metrics: weekly } }),
  }
}

function wechatArticles(row: Readonly<Record<string, unknown>> | undefined): readonly CreatorWork[] {
  if (!Array.isArray(row?.article_list)) return []
  return row.article_list.flatMap(value => {
    const item = providerRecord(value)
    const work = wechatWork(embeddedRecord(item?.appmsg_info) ?? item, item?.title, true)
    return work ? [work] : []
  })
}

async function wechatAnalytics(tab: Page, token: string, suffix: string, timeout: number, signal: AbortSignal): Promise<WeChatAnalytics> {
  if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
  const response = <T>(kind: keyof typeof wechatActions, read: (row: Readonly<Record<string, unknown>>) => T | undefined) =>
    watchWeChatResponse(tab, wechatArticleAnalyticsPath, token, url => wechatAction(url, kind), read, timeout, signal)
  const tendency = response('tendency', row => Array.isArray(embeddedRecord(row.all_article_stat_tendency)?.list) ? row : undefined)
  const articles = response('articles', row => {
    if (!Array.isArray(row.article_list)) return
    const works = wechatArticles(row)
    if (works.length > 0 || row.article_list.length === 0) return works
  })
  const users = response('users', wechatFollowers)
  const navigation = await openWeChatDashboard(tab, wechatArticleAnalyticsPath + '?action=report&type=daily_v2&' + suffix,
    timeout, signal, () => tendency.peek() !== undefined || articles.peek() !== undefined || users.peek() !== undefined)
  if (navigation.kind !== 'ready') return navigation
  await Promise.all([tendency.done, articles.done, users.done])
  const current = await checkWeChatPage(tab, wechatArticleAnalyticsPath, token, timeout, signal)
  if (current) return current
  const trend = tendency.peek()
  const works = articles.peek()
  const followers = users.peek()
  if (trend === undefined && works === undefined && followers === undefined) {
    const invalid = [tendency.failure(), articles.failure(), users.failure()].includes('responseInvalid')
    return { kind: 'failed', reason: invalid ? 'responseInvalid' : 'responseMissing' }
  }
  return { kind: 'ready', articles: works ?? [], ...(followers !== undefined && { followers }), ...wechatPeriods(trend, Date.now()) }
}

function mergeWeChatWorks(published: readonly CreatorWork[], analytics: readonly CreatorWork[]): readonly CreatorWork[] {
  return published.map(work => {
    const matchingLinks = work.url ? analytics.filter(candidate => candidate.url === work.url) : []
    if (matchingLinks.length > 1) return work
    const linked = matchingLinks[0]
    const matchingTitles = linked || work.title.length === 180 || published.filter(candidate => candidate.title === work.title).length !== 1
      ? [] : analytics.filter(candidate => candidate.title === work.title)
    const titled = matchingTitles.length === 1 ? matchingTitles[0] : undefined
    const measured = linked || (titled && (!work.url || !titled.url) ? titled : undefined)
    return measured ? { ...work, ...(measured.views !== undefined && { views: measured.views }),
      ...(measured.shares !== undefined && { shares: measured.shares }) } : work
  })
}

function wechatPublicationWorks(row: Readonly<Record<string, unknown>>): Extract<WorkRead, { readonly kind: 'ready' }> | undefined {
  const data = embeddedRecord(row.publish_page)
  if (!data || !Array.isArray(data.publish_list)) return
  const count = wechatCount(data.publish_count, data.total_count)
  if (data.publish_list.length === 0) {
    if (count === undefined || count === 0) return { kind: 'ready', works: [], count: 0 }
    return
  }
  const works = new Map<string, CreatorWork>()
  for (const row of data.publish_list.slice(0, CREATOR_RECENT_LIMIT)) {
    const record = providerRecord(row)
    const entry = embeddedRecord(record?.publish_info) ?? record
    const candidates = [entry?.appmsgex, entry?.appmsg_info].filter(value => value !== undefined && (!Array.isArray(value) || value.length > 0))
    let pending = candidates.length > 0 ? candidates : [entry]
    const before = works.size
    for (let level = 0; pending.length > 0 && level < 6 && works.size < CREATOR_RECENT_LIMIT; level += 1) {
      const next: unknown[] = []
      for (const part of pending) {
        const article = embeddedRecord(part)
        const parsed = wechatWork(article)
        if (parsed) works.set(workKey(parsed), parsed)
        else if (next.length < 60 && (article || Array.isArray(part))) {
          const children = article ? Object.values(article) : Array.isArray(part) ? part : []
          next.push(...children.slice(0, 60 - next.length))
        }
        if (works.size === CREATOR_RECENT_LIMIT) break
      }
      pending = next
    }
    if (works.size === before) {
      const parsed = wechatWork(entry)
      if (parsed) works.set(workKey(parsed), parsed)
    }
    if (works.size === CREATOR_RECENT_LIMIT) break
  }
  if (works.size > 0) return { kind: 'ready', works: [...works.values()], ...(count !== undefined && count > 0 && { count }) }
}

async function checkWeChatPage(
  tab: Page, pathname: string, token: string, timeout: number, signal: AbortSignal,
): Promise<DashboardFailure | undefined> {
  if (signal.aborted || tab.isClosed()) return { kind: 'failed', reason: 'unavailable' }
  const problem = wechatPageFailure(new URL(tab.url()), pathname, token)
  if (problem) return problem
  try {
    if (await loginView(tab, timeout)) return { kind: 'signInRequired' }
    if (signal.aborted || tab.isClosed()) return { kind: 'failed', reason: 'unavailable' }
    return wechatPageFailure(new URL(tab.url()), pathname, token)
  } catch (error) {
    return { kind: 'failed', reason: readError(error) }
  }
}

async function wechatPublished(tab: Page, token: string, suffix: string, timeout: number, signal: AbortSignal): Promise<WorkRead> {
  if (signal.aborted) return { kind: 'failed', reason: 'unavailable' }
  const native = watchWeChatResponse(tab, wechatPublicationPath, token,
    url => normalizedPath(url.pathname) === wechatPublicationPath && (url.searchParams.get('begin') ?? '0') === '0',
    wechatPublicationWorks, timeout, signal)
  const navigation = await openWeChatDashboard(tab,
    wechatPublicationPath + '?sub=list&begin=0&count=' + CREATOR_RECENT_LIMIT + '&' + suffix, timeout, signal,
    () => native.peek() !== undefined)
  if (navigation.kind !== 'ready') return navigation
  await native.done
  const current = await checkWeChatPage(tab, wechatPublicationPath, token, timeout, signal)
  if (current) return current
  const works = native.peek()
  if (works) return works
  const visible = await recentDashboardWorks(tab, 'gongzhonghao', { path: wechatPublicationPath }, timeout, signal)
  if (visible.kind === 'signInRequired') return visible
  return await checkWeChatPage(tab, wechatPublicationPath, token, timeout, signal)
    ?? (visible.kind === 'ready' ? visible : { kind: 'failed', reason: native.failure() })
}

type WeChatValue<T> = { readonly kind: 'ready'; readonly value: T } | DashboardFailure

async function waitForWeChatValue<T>(
  tab: Page, path: string, token: string, timeout: number, signal: AbortSignal,
  read: (timeout: number) => Promise<T | undefined>, missing: ReadFailure,
): Promise<WeChatValue<T>> {
  const deadline = Date.now() + timeout
  while (!signal.aborted && !tab.isClosed() && Date.now() < deadline) {
    const problem = wechatPageFailure(new URL(tab.url()), path, token)
    if (problem) return problem
    const remaining = Math.max(1, deadline - Date.now())
    const value = await read(Math.min(1_000, remaining)).catch(unavailableValue)
    if (value !== undefined) {
      const current = await checkWeChatPage(tab, path, token, Math.min(1_000, remaining), signal)
      return current ?? { kind: 'ready', value }
    }
    const pause = Math.min(350, deadline - Date.now())
    if (pause > 0) await delay(pause, undefined, { signal }).catch(unavailableValue)
  }
  return await checkWeChatPage(tab, path, token, timeout, signal) ?? { kind: 'failed', reason: missing }
}

async function wechatAccountFields(tab: Page, timeout: number) {
  const fields = await tab.evaluate(() => {
    const ids = new Set<string>()
    const globals = window as Window & { readonly wx?: { readonly cgiData?: Record<string, unknown> } }
    for (const value of [globals.wx?.cgiData?.user_name, globals.wx?.cgiData?.userName, globals.wx?.cgiData?.username]) {
      if (typeof value === 'string' && /^gh_[A-Za-z0-9]{1,48}$/u.test(value)) ids.add(value)
    }
    const text = document.body?.innerText ?? ''
    for (const match of text.matchAll(/(?:^|\n)\s*原始\s*ID\s*[:：]?\s*(gh_[A-Za-z0-9]{1,48})(?![A-Za-z0-9_])/giu)) {
      ids.add(match[1]!)
    }
    if (ids.size === 0) {
      for (const element of document.querySelectorAll('script:not([src])')) {
        const script = element.textContent ?? ''
        if (script.length > 384 * 1024) continue
        for (const match of script.matchAll(/(?:^|[^\w])(?:user_name|userName|username|origin_id|original_id)["']?\s*[:=]\s*["'](gh_[A-Za-z0-9]{1,48})["']/gu)) {
          ids.add(match[1]!)
        }
      }
    }
    const hasSettings = Array.from(document.querySelectorAll('a[href]')).some(anchor => anchor instanceof HTMLAnchorElement
      && anchor.origin === location.origin && anchor.pathname === '/cgi-bin/settingpage')
    return { ids: [...ids].slice(0, 2), hasSettings }
  })
  const name = await firstText(tab,
    '.weui-desktop-account__nickname, .account_nickname, #nickname', timeout).catch(unavailableValue)
    ?? await firstText(tab, '.weui-desktop-account__info', timeout).catch(unavailableValue)
  return { ...fields, ...(name && name !== '微信公众号' && { name }) }
}

async function readWeChatAccount(
  tab: Page, token: string, suffix: string, timeout: number, signal: AbortSignal, collect: boolean,
) {
  let name: string | undefined
  let source: CreatorSyncIssue['source'] = 'creatorHome'
  let result: WeChatValue<Awaited<ReturnType<typeof wechatAccountFields>>>
  if (!collect) {
    const fields = await wechatAccountFields(tab, timeout).catch(unavailableValue)
    const current = await checkWeChatPage(tab, wechatHomePath, token, timeout, signal)
    result = current ?? (fields ? { kind: 'ready', value: fields } : { kind: 'failed', reason: 'accountIdMissing' })
  } else {
    result = await waitForWeChatValue(tab, wechatHomePath, token, timeout, signal, async wait => {
      const fields = await wechatAccountFields(tab, wait)
      name ??= fields.name
      if (fields.ids.length || fields.hasSettings) return fields
    }, 'accountIdMissing')
    if (result.kind === 'ready' && result.value.ids.length === 0 && result.value.hasSettings) {
      source = 'accountSettings'
      const page = await openWeChatDashboard(tab, wechatSettingsPath + '?t=setting/index&action=index&' + suffix, timeout, signal)
      result = page.kind === 'ready'
        ? await waitForWeChatValue(tab, wechatSettingsPath, token, timeout, signal, async wait => {
          const fields = await wechatAccountFields(tab, wait)
          name ??= fields.name
          if (fields.ids.length) return fields
        }, 'accountIdMissing')
        : page
    }
  }
  if (result.kind === 'ready') {
    name ??= result.value.name
    if (result.value.ids.length === 1) return { identity: accountIdentity('gongzhonghao', result.value.ids[0]), name }
    if (result.value.ids.length > 1) return { name, issue: issue('identity', 'mismatch', source) }
  }
  const reason = result.kind === 'failed' ? result.reason : result.kind === 'signInRequired' ? 'signInRequired' : 'accountIdMissing'
  return { name, issue: issue('identity', reason, source) }
}

const wechatFollowerLabels = ['累计关注用户数', '累计关注人数', '累计关注用户', '累计关注', '关注用户总数', '关注用户', '粉丝总数', '粉丝数']

function visibleWeChatFollowers(text: string): number | undefined {
  return exactDashboardCount(linesOf(text), wechatFollowerLabels, 'after')
}

async function readWeChatFollowerPage(
  tab: Page, path: string, query: string, token: string, timeout: number, signal: AbortSignal,
): Promise<WeChatValue<number>> {
  if (signal.aborted || tab.isClosed()) return { kind: 'failed', reason: 'unavailable' }
  const native = watchWeChatResponse(tab, path, token, url => wechatAction(url, 'users'), wechatFollowers, timeout, signal)
  const dashboard = await openWeChatDashboard(tab, path + '?' + query, timeout, signal, () => native.peek() !== undefined)
  if (dashboard.kind !== 'ready') return dashboard
  let previous: number | undefined
  return waitForWeChatValue(tab, path, token, timeout, signal, async wait => {
    const count = native.peek()
    if (count !== undefined) return count
    const loading = await tab.locator('[role="progressbar"], [aria-busy="true"]').filter({ visible: true }).count() > 0
    const visible = loading ? undefined : visibleWeChatFollowers(await tab.locator('body').innerText({ timeout: wait }))
    const settled = visible === previous ? visible : undefined
    previous = visible
    return settled
  }, 'counterTimeout')
}

async function readWeChatFollowerFallback(
  tab: Page, token: string, suffix: string, timeout: number, signal: AbortSignal,
): Promise<WeChatValue<number> & { readonly source: 'audienceAnalytics' | 'creatorHome' }> {
  const audience = await readWeChatFollowerPage(tab, wechatAudiencePath, suffix, token, timeout, signal)
  if (audience.kind !== 'failed' || audience.reason === 'mismatch' || signal.aborted) return { ...audience, source: 'audienceAnalytics' }
  const fallback = await readWeChatFollowerPage(tab, wechatHomePath, 't=home/index&' + suffix, token, timeout, signal)
  if (fallback.kind === 'failed' && fallback.reason !== 'mismatch') return { ...audience, source: 'audienceAnalytics' }
  return { ...fallback, source: 'creatorHome' }
}

/** Read the signed-in account and keep independently confirmed samples when later pages fail.
 * Account or session mismatches discard observations from the current attempt.
 */
async function readWeChat(tab: Page, timeout: number, signal: AbortSignal, collect: boolean): Promise<DomesticCreator> {
  const home = await openWeChatDashboard(tab, '/', timeout, signal)
  if (home.kind === 'signInRequired') return signedOut('creatorHome')
  if (home.kind === 'failed') return failed('dashboard', home.reason, 'creatorHome')
  const { token } = home
  const suffix = new URLSearchParams({ token, lang: 'zh_CN' }).toString()
  const account = await readWeChatAccount(tab, token, suffix, timeout, signal, collect)
  const { identity, name } = account
  if (signal.aborted) return failed('session', 'unavailable', 'creatorHome')
  if (account.issue?.reason === 'signInRequired') return signedOut(account.issue.source)
  if (account.issue?.reason === 'mismatch') return failed('identity', 'mismatch', account.issue.source)
  const issues: CreatorSyncIssue[] = account.issue ? [account.issue] : []
  if (!collect) return creatorEvidence(identity, name, issues)
  let sessionSource: CreatorSyncIssue['source']
  const recent = await wechatPublished(tab, token, suffix, timeout, signal)
  if (recent.kind === 'failed' && recent.reason === 'mismatch') return failed('identity', 'mismatch', 'publicationList')
  if (signal.aborted) return failed('session', 'unavailable', 'publicationList')
  if (recent.kind === 'signInRequired') {
    sessionSource = 'publicationList'
    issues.push(issue('works', 'signInRequired', 'publicationList'))
  } else if (recent.kind === 'failed') issues.push(issue('works', recent.reason, 'publicationList'))
  const analytics = sessionSource ? undefined : await wechatAnalytics(tab, token, suffix, timeout, signal)
  if (analytics?.kind === 'failed' && analytics.reason === 'mismatch') return failed('identity', 'mismatch', 'articleAnalytics')
  if (signal.aborted) return failed('session', 'unavailable', 'articleAnalytics')
  if (analytics?.kind === 'signInRequired') {
    sessionSource = 'articleAnalytics'
    issues.push(issue('dashboard', 'signInRequired', 'articleAnalytics'))
  } else if (analytics?.kind === 'failed') issues.push(issue('dashboard', analytics.reason, 'articleAnalytics'))
  let followers = analytics?.kind === 'ready' ? analytics.followers : undefined
  if (followers === undefined && !sessionSource) {
    const audience = await readWeChatFollowerFallback(tab, token, suffix, timeout, signal)
    if (signal.aborted) return failed('session', 'unavailable', audience.source)
    if (audience.kind === 'ready') followers = audience.value
    else if (audience.kind === 'signInRequired') {
      sessionSource = audience.source
      issues.push(issue('followers', 'signInRequired', audience.source))
    } else if (audience.reason === 'mismatch') return failed('identity', 'mismatch', audience.source)
    else issues.push(issue('followers', audience.reason, audience.source))
  } else if (followers === undefined) {
    issues.push(issue('followers', 'signInRequired', sessionSource))
  }
  if (sessionSource) issues.push(issue('session', 'signInRequired', sessionSource))
  const articles = analytics?.kind === 'ready' ? analytics.articles : []
  const daily = analytics?.kind === 'ready' ? analytics.daily : undefined
  const weekly = analytics?.kind === 'ready' ? analytics.weekly : undefined
  const fallbackWorks = [...new Map(articles.map(work => [workKey(work), work])).values()].slice(0, CREATOR_RECENT_LIMIT)
  const works = recent.kind === 'ready' && recent.works.length > 0 ? mergeWeChatWorks(recent.works, articles)
    : fallbackWorks.length > 0 ? fallbackWorks : recent.kind === 'ready' ? recent.works : undefined
  const missingWorks = issues.findIndex(item => item.stage === 'works' && item.reason !== 'signInRequired')
  if (works !== undefined && missingWorks >= 0) issues.splice(missingWorks, 1)
  const posts = recent.kind === 'ready' && !(recent.count === 0 && works?.length) ? recent.count : undefined
  const creator = followers !== undefined || works !== undefined || daily !== undefined || weekly !== undefined ? { capturedAt: Date.now(),
    metrics: creatorTotals({ followers, posts }),
    ...(works !== undefined && { recent: works }), ...(daily && { daily }), ...(weekly && { weekly }) } : undefined
  if (!creator && sessionSource) return { state: 'signInRequired', issues }
  return creatorEvidence(identity, name, issues, creator)
}

const weiboOrigin = 'https://weibo.com'

async function ownWeiboId(page: Page, timeout: number): Promise<string | undefined> {
  if (new URL(page.url()).origin !== weiboOrigin) return
  const link = page.getByRole('link', { name: /^(?:我的主页|个人主页)$/u }).filter({ visible: true })
  const count = await link.count()
  if (!count || count > 4 || await loginView(page, timeout)) return
  const ids = new Set<string>()
  for (let index = 0; index < count; index += 1) {
    const href = await link.nth(index).getAttribute('href', { timeout })
    if (!href) continue
    try {
      const url = new URL(href, weiboOrigin)
      const id = url.origin === weiboOrigin && !url.username && !url.password
        && /^\/u\/([1-9][0-9]{0,23})\/?$/.exec(url.pathname)?.[1]
      if (id) ids.add(id)
    } catch (error) {
      if (!(error instanceof TypeError)) throw error
    }
  }
  if (ids.size === 1) return ids.values().next().value
}

async function readWeibo(
  tab: Page, seed: string | undefined, timeout: number, signal: AbortSignal, collect: boolean,
): Promise<DomesticCreator> {
  let userId = seed
  if (!userId) {
    const home = await openDashboard(tab, weiboOrigin, '/', timeout, signal)
    if (home.kind === 'signInRequired') return signedOut()
    if (home.kind === 'failed') return failed('dashboard', home.reason)
    userId = await ownWeiboId(tab, timeout)
  }
  if (!userId) return failed('identity', 'missing')
  if (!collect) return creatorEvidence('weibo:' + userId, undefined, [])
  const home = await openDashboard(tab, weiboOrigin, '/u/' + userId, timeout, signal)
  if (home.kind === 'signInRequired') return signedOut()
  if (home.kind === 'failed') return creatorEvidence('weibo:' + userId, undefined,
    [issue('dashboard', home.reason), issue('followers', 'unavailable'), issue('works', 'unavailable')])
  const profile = tab.locator('[class*="ProfileHeader"]').filter({ hasText: /粉丝/, visible: true }).first()
  let lines: readonly string[]
  try {
    await profile.waitFor({ state: 'visible', timeout })
    lines = linesOf(await profile.innerText({ timeout }))
  } catch (error) {
    if (signal.aborted) return failed('session', 'unavailable')
    if (!tab.isClosed() && await loginView(tab, timeout).catch(() => false)) return signedOut()
    const reason = readError(error)
    return creatorEvidence('weibo:' + userId, undefined, [issue('dashboard', reason), issue('followers', 'unavailable'), issue('works', 'unavailable')])
  }
  if (signal.aborted) return failed('session', 'unavailable')
  const current = await ownWeiboId(tab, timeout)
  if (current === undefined && await loginView(tab, timeout).catch(() => false)) return signedOut()
  if (current !== userId) return failed('identity', current === undefined ? 'missing' : 'mismatch')
  const name = await firstText(tab, '[class*="ProfileHeader"] h1, [class*="ProfileHeader"] h2, [class*="ProfileHeader"] [class*="nick"]', timeout)
    .catch(unavailableValue)
  const metrics = creatorTotals({
    followers: exactDashboardCount(lines, ['粉丝'], 'before'),
    following: exactDashboardCount(lines, ['关注'], 'before'),
    posts: exactDashboardCount(lines, ['微博'], 'before'),
  })
  const issues: CreatorSyncIssue[] = metrics.followers === undefined ? [issue('followers', 'missing')] : []
  if (metrics.posts === 0) return creatorEvidence('weibo:' + userId, name, issues, { capturedAt: Date.now(), metrics, recent: [] })
  const articles = tab.locator('article').filter({ visible: true })
  const sample = { capturedAt: Date.now(), metrics }
  const hasMetrics = Object.keys(metrics).length > 0
  let rows: { title: string; url: string }[]
  try {
    await articles.first().waitFor({ state: 'visible', timeout })
    if (signal.aborted) return failed('session', 'unavailable')
    rows = await articles.evaluateAll((nodes, id) => nodes.slice(0, 24).flatMap(node => {
      const anchors = Array.from(node.querySelectorAll('a[href]')).filter(link => link instanceof HTMLAnchorElement)
      const own = anchors.some(link => link.origin === 'https://weibo.com' && link.pathname === '/u/' + id)
      const prefix = '/' + id + '/'
      const direct = anchors.find(link => link.origin === 'https://weibo.com' && link.pathname.startsWith(prefix)
        && /^[A-Za-z0-9]{1,32}$/u.test(link.pathname.slice(prefix.length)))
      if (!own || !direct) return []
      const title = node.querySelector('[class*="detail_text"], [class*="Feed_body"]')?.textContent ?? ''
      return [{ title, url: direct.origin + direct.pathname }]
    }), userId)
  } catch (error) {
    if (signal.aborted) return failed('session', 'unavailable')
    if (!tab.isClosed() && await loginView(tab, timeout).catch(() => false)) {
      const unavailable = [...issues, issue('session', 'signInRequired'), issue('works', 'signInRequired')]
      return hasMetrics ? creatorEvidence('weibo:' + userId, name, unavailable, sample) : { state: 'signInRequired', issues: unavailable }
    }
    return creatorEvidence('weibo:' + userId, name, [...issues, issue('works', readError(error))], hasMetrics ? sample : undefined)
  }
  if (signal.aborted) return failed('session', 'unavailable')
  const works = new Map<string, CreatorWork>()
  for (const row of rows) {
    const work = readCreatorWork('weibo', row)
    if (work) works.set(workKey(work), work)
    if (works.size === CREATOR_RECENT_LIMIT) break
  }
  if (!works.size) issues.push(issue('works', 'missing'))
  const creator = works.size > 0 ? { ...sample, recent: [...works.values()] } : hasMetrics ? sample : undefined
  return creatorEvidence('weibo:' + userId, name, issues, creator)
}

/** Read the signed-in platform's own creator data in an independent tab.
 * @param page - Page in the dedicated creator browser.
 * @param platform - Requested account platform.
 * @param timeout - Limit for each first-party page operation.
 * @param signal - Cancels further navigation when the check ends.
 * @param collect - Whether to read metrics and published works after checking account sign-in.
 * @returns Login and independently verified observations, or undefined for an unsupported platform.
 */
export async function readDomesticCreator(
  page: Page, platform: PlatformAccountId, timeout: number, signal: AbortSignal, collect = true,
): Promise<DomesticCreator | undefined> {
  const configured = ownDashboard(platform)
  if (!configured && platform !== 'gongzhonghao' && platform !== 'weibo') return
  if (signal.aborted || page.isClosed()) return failed('session', 'unavailable')
  if (platform === 'xiaohongshu') {
    const result = await detachedCreatorRead(page, signal, tab => collectXhs(tab, timeout, signal, collect))
    return result ?? failed(signal.aborted ? 'session' : 'dashboard', 'unavailable')
  }
  if (configured) {
    const result = await detachedCreatorRead(page, signal, tab => configuredDashboard(tab, configured, timeout, signal, collect))
    return result ?? failed(signal.aborted ? 'session' : 'dashboard', 'unavailable')
  }
  if (platform === 'gongzhonghao') {
    const result = await detachedCreatorRead(page, signal, tab => readWeChat(tab, timeout, signal, collect))
    return result ?? failed(signal.aborted ? 'session' : 'dashboard', 'unavailable')
  }
  if (platform === 'weibo') {
    const id = await ownWeiboId(page, timeout).catch(unavailableValue)
    if (id && !collect) return creatorEvidence('weibo:' + id, undefined, [])
    const result = await detachedCreatorRead(page, signal, tab => readWeibo(tab, id, timeout, signal, collect))
    return result ?? failed(signal.aborted ? 'session' : 'dashboard', 'unavailable')
  }
}
