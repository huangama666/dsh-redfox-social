/** Profile-local public ranking preferences and manually collected topics. */
import type { Branded } from '@deepseek-ai/dsh-brand'
import { editorialObject } from './editorial-contract.ts'
import {
  RADAR_TOPIC_LIMIT, publicTrendPlatforms, readPublicTrendItem,
  type PublicTrendItem, type PublicTrendPlatform, type PublicTrendSettings,
} from './public-trends.ts'

/** Owner-only route for managing trend sources. */
export const RADAR_SOURCES_PATH = '/api/redfox-social.radar-sources'

/** Owner-only route for the current results of configured subscriptions. */
export const RADAR_FEEDS_PATH = '/api/redfox-social.radar-feeds'

/** Bounds for source names and pasted topics. */
export const radarLimits = { sources: 8, name: 60, text: 16_000, topic: 160, topics: 80 } as const

/** Bounds for configured subscriptions and their HTTPS addresses. */
export const radarFeedLimits = { sources: 8, url: 2_048 } as const

/** Identity of a saved manual radar source. */
export type RadarSourceId = Branded<'RadarSourceId'>

/** Named, dated list of owner-supplied topics. */
export interface RadarSource {
  readonly id: RadarSourceId
  readonly name: string
  readonly topics: readonly string[]
  readonly updatedAt: number
}

/** Formats accepted for subscribed topic lists. */
export const radarFeedKinds = ['rss', 'json'] as const

/** The format selected when adding a subscription. */
export type RadarFeedKind = typeof radarFeedKinds[number]

/** Owner-managed source of RSS, Atom, or JSON topics. */
export interface RadarFeed {
  readonly id: RadarSourceId
  readonly name: string
  readonly kind: RadarFeedKind
  readonly url: string
  readonly enabled: boolean
}

/** One subscription's latest available result. */
export type RadarFeedResult = { readonly id: RadarSourceId } & (
  | { readonly status: 'fresh' | 'stale'; readonly capturedAt: number; readonly items: readonly PublicTrendItem[] }
  | { readonly status: 'unavailable' }
)

/** The full set of source preferences returned by the management route. */
export interface RadarSourceSettings {
  readonly sources: readonly RadarSource[]
  readonly feeds: readonly RadarFeed[]
  readonly publicTrends: PublicTrendSettings
}

/** Save or remove a manual source, or toggle a public ranking. */
export type RadarAction = { readonly action: 'save'; readonly id?: RadarSourceId; readonly name: string; readonly topics: string }
  | { readonly action: 'remove'; readonly id: RadarSourceId }
  | { readonly action: 'set-public'; readonly platform: PublicTrendPlatform; readonly enabled: boolean }
  | { readonly action: 'save-feed'; readonly id?: RadarSourceId; readonly name: string; readonly kind: RadarFeedKind; readonly url: string }
  | { readonly action: 'remove-feed'; readonly id: RadarSourceId }
  | { readonly action: 'set-feed'; readonly id: RadarSourceId; readonly enabled: boolean }

function sourceId(value: unknown): value is RadarSourceId {
  return typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value)
}

/** Normalize the subscription URL without accepting credentials or a fragment.
 * @param value - User-supplied subscription address.
 * @returns The HTTPS URL to read or undefined for an invalid entry.
 */
export function radarFeedUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > radarFeedLimits.url || /[\r\n\0]/u.test(value)) return
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.href.length > radarFeedLimits.url) return
    return url.href
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
  }
}

function sourceName(value: unknown): string | undefined {
  if (typeof value !== 'string') return
  const name = value.trim()
  return name && name.length <= radarLimits.name && !/[\r\n\0]/u.test(name) ? name : undefined
}

/** Parse a bounded source mutation at the owner route.
 * @param input - JSON request body.
 * @returns Validated source identity, name, and deduplicated topics.
 */
export function parseRadarMutation(input: unknown) {
  const row = editorialObject(input)
  if (row?.action === 'remove' && sourceId(row.id)) return { action: 'remove', id: row.id } as const
  if (row?.action === 'remove-feed' && sourceId(row.id)) return { action: 'remove-feed', id: row.id } as const
  if (row?.action === 'set-feed' && sourceId(row.id) && typeof row.enabled === 'boolean') {
    return { action: 'set-feed', id: row.id, enabled: row.enabled } as const
  }
  if (row?.action === 'set-public') {
    const platform = publicTrendPlatforms.find(item => item === row.platform)
    if (platform && typeof row.enabled === 'boolean') return { action: 'set-public', platform, enabled: row.enabled } as const
    return
  }
  if (!row || (row.id !== undefined && !sourceId(row.id))) return
  const name = sourceName(row.name)
  if (!name) return
  if (row.action === 'save-feed') {
    const kind = radarFeedKinds.find(item => item === row.kind)
    const url = radarFeedUrl(row.url)
    if (kind && url) return { action: 'save-feed', name, kind, url, ...(row.id && { id: row.id }) } as const
    return
  }
  if (row.action !== 'save' || typeof row.topics !== 'string' || row.topics.length > radarLimits.text) return
  const topics = [...new Set(row.topics.split(/\r?\n/u).map(line => line.trim()).filter(Boolean))]
  if (!topics.length || topics.length > radarLimits.topics || topics.some(topic => topic.length > radarLimits.topic || /[\r\0]/.test(topic))) return
  return { action: 'save', ...(row.id && { id: row.id }), name, topics } as const
}

/** Validate a subscription read from storage or returned to the browser.
 * @param value - Subscription fields.
 * @returns The configured source when its fields are usable.
 */
export function readRadarFeed(value: unknown): RadarFeed | undefined {
  const row = editorialObject(value)
  const name = sourceName(row?.name)
  const url = radarFeedUrl(row?.url)
  const kind = radarFeedKinds.find(item => item === row?.kind)
  if (row && sourceId(row.id) && typeof row.enabled === 'boolean' && name && url && kind) {
    return { id: row.id, name, kind, url, enabled: row.enabled }
  }
}

/** Validate one subscription result returned by the owner route.
 * @param value - Source ID, status, and normalized items.
 * @returns The validated result when supported.
 */
export function readRadarFeedResult(value: unknown): RadarFeedResult | undefined {
  const row = editorialObject(value)
  if (!row || !sourceId(row.id)) return
  if (row.status === 'unavailable') return { id: row.id, status: row.status }
  if ((row.status !== 'fresh' && row.status !== 'stale') || typeof row.capturedAt !== 'number'
    || !Number.isSafeInteger(row.capturedAt) || row.capturedAt <= 0
    || !Array.isArray(row.items) || row.items.length > RADAR_TOPIC_LIMIT) return
  const items = row.items.map(readPublicTrendItem)
  if (items.every(item => item !== undefined)) return { id: row.id, status: row.status, capturedAt: row.capturedAt, items }
}

/** Validate a source read from the profile or returned to the Client.
 * @param value - Source fields read from storage or received over the wire.
 * @returns A validated manual source.
 */
export function readRadarSource(value: unknown): RadarSource | undefined {
  const row = editorialObject(value)
  if (!row || !sourceId(row.id) || typeof row.name !== 'string' || !row.name || row.name.length > radarLimits.name
    || typeof row.updatedAt !== 'number' || !Number.isSafeInteger(row.updatedAt) || row.updatedAt <= 0
    || !Array.isArray(row.topics) || !row.topics.length || row.topics.length > radarLimits.topics) return
  const items = row.topics.filter((topic: unknown): topic is string => typeof topic === 'string' && topic.length > 0 && topic.length <= radarLimits.topic)
  if (items.length !== row.topics.length) return
  return { id: row.id, name: row.name, topics: items, updatedAt: row.updatedAt }
}
