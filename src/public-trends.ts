/** Public ranking sources and the result shared by home and the radar. */
import { editorialObject } from './editorial-contract.ts'

/** Owner-only public ranking route. */
export const PUBLIC_TRENDS_PATH = '/api/redfox-social.public-trends'

/** Maximum ranked topics used from one source in the trend radar. */
export const RADAR_TOPIC_LIMIT = 10

/** Platform identifiers supported by the built-in public ranking provider. */
export const publicTrendPlatforms = ['weibo', 'douyin', 'zhihu', 'aihot', 'bilibili', 'baidu', 'jinritoutiao'] as const

/** Public ranking loaded by this workbench. */
export type PublicTrendPlatform = typeof publicTrendPlatforms[number]

/** Rankings selected by default on the workbench home. */
export const homeTrendPlatforms: readonly PublicTrendPlatform[] = ['weibo', 'douyin', 'zhihu', 'aihot']

/** Public ranking policy and the owner's persistent per-source preferences. */
export interface PublicTrendSettings {
  readonly enabled: boolean
  readonly disabled: readonly PublicTrendPlatform[]
}

/** Read public trend settings from the Host response.
 * @param value - Decoded settings object.
 * @returns The validated public ranking policy and preferences.
 */
export function readPublicTrendSettings(value: unknown): PublicTrendSettings | undefined {
  const row = editorialObject(value)
  const saved = row?.disabled
  if (typeof row?.enabled !== 'boolean' || !Array.isArray(saved) || saved.length > publicTrendPlatforms.length) return
  const disabled = publicTrendPlatforms.filter(platform => saved.includes(platform))
  if (disabled.length === saved.length) return { enabled: row.enabled, disabled }
}

/** A title and optional HTTPS link and heat value from one ranking. */
export interface PublicTrendItem {
  readonly title: string
  readonly url: string
  readonly heat?: string
  readonly rank?: number
}

/** Latest usable observation for a source and the state of its latest attempt. */
export type PublicTrendGroup = { readonly platform: PublicTrendPlatform } & (
  | { readonly status: 'fresh' | 'stale'; readonly capturedAt: number; readonly items: readonly PublicTrendItem[] }
  | { readonly status: 'unavailable' }
)

/** Parse an item from a Host response before showing it in the Client.
 * @param value - The item fields returned by the ranking route.
 * @returns A title with a validated HTTPS link when present.
 */
export function readPublicTrendItem(value: unknown): PublicTrendItem | undefined {
  const row = editorialObject(value)
  if (typeof row?.title !== 'string' || !row.title.trim() || row.title.length > 160
    || typeof row.url !== 'string' || row.url.length > 2_048) return
  if (row.url) {
    try {
      const link = new URL(row.url)
      if (link.protocol !== 'https:' || link.username || link.password) return
    } catch (error) {
      if (error instanceof TypeError) return
      throw error
    }
  }
  const heat = typeof row.heat === 'string' && row.heat.length <= 50 ? row.heat : undefined
  const rank = typeof row.rank === 'number' && Number.isInteger(row.rank) && row.rank >= 1 && row.rank <= RADAR_TOPIC_LIMIT
    ? row.rank : undefined
  return { title: row.title, url: row.url, ...(heat && { heat }), ...(rank && { rank }) }
}

/** Read a source result at the same-origin response boundary.
 * @param value - Decoded ranking result.
 * @returns The validated result for one of the built-in rankings.
 */
export function readPublicTrendGroup(value: unknown): PublicTrendGroup | undefined {
  const row = editorialObject(value)
  const platform = publicTrendPlatforms.find(item => item === row?.platform)
  if (!row || !platform) return
  if (row.status === 'unavailable') return { platform, status: 'unavailable' }
  if ((row.status !== 'fresh' && row.status !== 'stale') || typeof row.capturedAt !== 'number'
    || !Number.isSafeInteger(row.capturedAt) || row.capturedAt <= 0
    || !Array.isArray(row.items) || row.items.length > RADAR_TOPIC_LIMIT) return
  const items = row.items.map(readPublicTrendItem)
  if (items.every(item => item !== undefined)) return { platform, status: row.status, capturedAt: row.capturedAt, items }
}
