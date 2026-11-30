/** Fetch public rankings through fixed endpoints with independent fallback and cache per platform. */
import { readResponseBody } from './provider.ts'
import { firstProviderText, providerRecord } from './result-records.ts'
import { RADAR_TOPIC_LIMIT, readPublicTrendItem, type PublicTrendGroup, type PublicTrendItem, type PublicTrendPlatform } from './public-trends.ts'

const feeds: Readonly<Record<PublicTrendPlatform, readonly string[]>> = {
  weibo: ['https://v2.xxapi.cn/api/weibohot', 'https://60s.viki.moe/v2/weibo'],
  douyin: ['https://v2.xxapi.cn/api/douyinhot', 'https://60s.viki.moe/v2/douyin'],
  zhihu: [`https://api.zhihu.com/topstory/hot-list?limit=${RADAR_TOPIC_LIMIT}`, 'https://60s.viki.moe/v2/zhihu'],
  aihot: ['https://aihot.news/api/v1/hot-topics'],
  bilibili: ['https://v2.xxapi.cn/api/bilibilihot', 'https://60s.viki.moe/v2/bili'],
  baidu: ['https://v2.xxapi.cn/api/baiduhot', 'https://60s.viki.moe/v2/baidu/hot'],
  jinritoutiao: ['https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc', 'https://60s.viki.moe/v2/toutiao'],
}

type Observation = Pick<Extract<PublicTrendGroup, { status: 'fresh' | 'stale' }>, 'capturedAt' | 'items'>
interface Entry {
  attempt: number
  failed: boolean
  observation?: Observation
  etag?: string | undefined
  retryAt?: number
  pending?: Promise<PublicTrendGroup> | undefined
}

function sourceLink(value: string | undefined): string {
  if (!value) return ''
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 2_048) return ''
    if (url.hostname === 'api.zhihu.com' && /^\/questions\/\d+$/u.test(url.pathname)) {
      return 'https://www.zhihu.com/question/' + url.pathname.split('/').at(-1)
    }
    return url.href
  } catch (error) {
    if (error instanceof TypeError) return ''
    throw error
  }
}

function readItems(value: unknown): readonly PublicTrendItem[] {
  const payload = providerRecord(value)
  if (!payload || (payload.code !== undefined && payload.code !== 200 && payload.code !== '200')) return []
  const data = providerRecord(payload.data)
  const rows = Array.isArray(payload.data) ? payload.data : data?.list ?? data?.data
  if (!Array.isArray(rows)) return []
  const seen = new Set<string>()
  const items: PublicTrendItem[] = []
  for (const value of rows) {
    const row = providerRecord(value)
    const target = providerRecord(row?.target)
    const metrics = providerRecord(target?.metrics_area)
    const name = typeof value === 'string' ? value : row && firstProviderText(row, ['title', 'Title', 'word', 'name', 'keyword'])
      || target && firstProviderText(target, ['title'])
    if (!name?.trim()) continue
    const title = name.trim().slice(0, 160)
    if (seen.has(title)) continue
    const url = sourceLink(row && firstProviderText(row, ['url', 'Url', 'link', 'mobil_url'])
      || target && firstProviderText(target, ['url']))
    const heat = row && firstProviderText(row, ['hot', 'hot_value', 'HotValue', 'hotValue', 'num', 'detail_text'])
      || metrics && firstProviderText(metrics, ['text'])
    const item = readPublicTrendItem({ title, url, heat: heat?.slice(0, 50) })
    if (!item) continue
    seen.add(title)
    items.push(item)
    if (items.length === RADAR_TOPIC_LIMIT) break
  }
  return items
}

function aihotLink(value: unknown): string {
  const link = sourceLink(typeof value === 'string' ? value : undefined)
  return link && new URL(link).origin === 'https://aihot.news' ? link : ''
}

function readAiHotItems(value: unknown): readonly PublicTrendItem[] | undefined {
  const payload = providerRecord(value)
  if (payload?.schemaVersion !== 1 || !Array.isArray(payload.items) || payload.items.length > 10) return
  const ranked = new Map<number, PublicTrendItem>()
  for (const value of payload.items) {
    const row = providerRecord(value)
    const links = providerRecord(row?.links)
    const item = readPublicTrendItem({
      title: typeof row?.title === 'string' ? row.title.trim().slice(0, 160) : row?.title,
      url: aihotLink(links?.story) || aihotLink(links?.aihot) || 'https://aihot.news/hot',
      rank: row?.rank,
    })
    if (!item?.rank || item.rank > 10 || ranked.has(item.rank)) return
    ranked.set(item.rank, item)
  }
  return [...ranked].sort(([left], [right]) => left - right).map(([, item]) => item)
}

function retryTime(value: string | null, now: number): number {
  if (!value) return 0
  if (/^\d{1,10}$/u.test(value)) return now + Number(value) * 1_000
  return Date.parse(value) || 0
}

/** Create one profile's public ranking reader.
 * @param lifetime - Cancels work when the plugin unloads.
 * @param options - Provider deadline, response size, and cache retention policy.
 * @returns A reader that shares a single in-flight fetch per source.
 */
export function createPublicTrendReader(lifetime: AbortSignal, options: {
  readonly timeoutMs: number
  readonly maxResponseBytes: number
  readonly cacheMs: number
  readonly staleMs: number
}) {
  const entries = new Map<PublicTrendPlatform, Entry>()

  function render(platform: PublicTrendPlatform, entry: Entry): PublicTrendGroup {
    const observed = entry.observation
    if (!observed || Date.now() - observed.capturedAt >= options.staleMs) return { platform, status: 'unavailable' }
    return { ...observed, platform, status: entry.failed ? 'stale' : 'fresh' }
  }

  async function poll(platform: PublicTrendPlatform, entry: Entry): Promise<PublicTrendGroup> {
    for (const url of feeds[platform]) {
      if (lifetime.aborted) break
      try {
        const signal = AbortSignal.any([lifetime, AbortSignal.timeout(options.timeoutMs)])
        const headers = { accept: 'application/json', ...(entry.etag && { 'if-none-match': entry.etag }) }
        const response = await fetch(url, { redirect: 'error', headers, signal })
        if (response.status === 304 && entry.observation) {
          entry.observation = { ...entry.observation, capturedAt: Date.now() }
          entry.attempt = entry.observation.capturedAt
          entry.failed = false
          entry.retryAt = 0
          return render(platform, entry)
        }
        if (!response.ok) {
          if (platform === 'aihot' && (response.status === 429 || response.status === 503)) {
            entry.retryAt = retryTime(response.headers.get('retry-after'), Date.now())
          }
          await response.body?.cancel()
          continue
        }
        const body = await readResponseBody(response, options.maxResponseBytes)
        if (!body) continue
        const payload: unknown = JSON.parse(body)
        const items = platform === 'aihot' ? readAiHotItems(payload) : readItems(payload)
        if (items && (items.length || platform === 'aihot')) {
          entry.observation = { items, capturedAt: Date.now() }
          entry.failed = false
          entry.attempt = entry.observation.capturedAt
          entry.retryAt = 0
          if (platform === 'aihot') entry.etag = response.headers.get('etag') ?? undefined
          return render(platform, entry)
        }
      } catch (error) {
        if (!(error instanceof Error)) throw error
      }
    }
    entry.attempt = Date.now()
    entry.failed = true
    return render(platform, entry)
  }

  return async function read(platform: PublicTrendPlatform, refresh: boolean): Promise<PublicTrendGroup> {
    const entry: Entry = entries.get(platform) ?? { attempt: 0, failed: false }
    entries.set(platform, entry)
    if (entry.pending) return entry.pending
    const now = Date.now()
    const minimumInterval = platform === 'aihot' ? 60_000 : 30_000
    const interval = entry.failed || refresh ? minimumInterval : Math.max(options.cacheMs, minimumInterval)
    if (now < (entry.retryAt ?? 0) || now - entry.attempt < interval) return render(platform, entry)
    entry.pending = poll(platform, entry).finally(() => { entry.pending = undefined })
    return entry.pending
  }
}
