/** Read provider records and identifiers identically on the Host and Client. */
import type { Fields, Operation } from './types.ts'

/** JSON object returned by a provider operation. */
export type ProviderRecord = Readonly<Record<string, unknown>>

/** A row in provider response order, optionally attributed by a cross-platform list. */
export interface ProviderRow {
  readonly value: unknown
  readonly platform?: string
}

const platformLists = {
  ksList: 'kuaishou', dyList: 'douyin', wbList: 'weibo', bdList: 'baijiahao',
  bzList: 'bilibili', zhList: 'zhihu', ttList: 'jinritoutiao',
} as const

/** RedFox's numeric ranking-source codes and their canonical platform IDs. */
export const hotPlatforms: Readonly<Record<string, string>> = {
  '1': 'kuaishou', '2': 'douyin', '5': 'weibo', '6': 'xiaohongshu', '7': 'baijiahao',
  '8': 'bilibili', '9': 'zhihu', '10': 'jinritoutiao',
}

const listNames = [
  'list', 'records', 'items', 'results', 'articles', 'articleList', 'works', 'workList', 'posts', 'postList',
  'tweets', 'timeline', 'videos', 'videoList', 'aweme_list', 'awemeList', 'accounts', 'accountList', 'users',
  'userList', 'user_list', 'following', 'followingList', 'comments', 'commentList', 'comment_list',
  'commentReplies', 'threadReplies', 'replies', 'hotList', 'hotTopics', 'latestHotArticles', 'ranks',
  'dataList', 'topics', 'topicList', 'data',
]

/** Extract an object without treating arrays or primitives as named fields.
 * @param value - Value from a provider response.
 * @returns Own fields of the object, when present.
 */
export function providerRecord(value: unknown): ProviderRecord | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  return Object.fromEntries<unknown>(Object.entries(value))
}

/** Read a scalar string or a finite number as display or lookup text.
 * @param value - Candidate field value.
 * @returns Trimmed text, including zero, when present.
 */
export function providerText(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** Read the first usable value among provider field aliases in priority order.
 * @param record - Provider object containing the named fields.
 * @param keys - Field names in preferred order.
 * @returns The first available scalar.
 */
export function firstProviderText(record: ProviderRecord, keys: readonly string[]): string | undefined {
  for (const name of keys) {
    const value = providerText(record[name])
    if (value !== undefined) return value
  }
  return undefined
}

/** Decode JSON with exact decimal text for identifiers outside JavaScript's safe integer range.
 * @param body - A complete JSON response.
 * @returns Parsed provider value.
 */
export function parseProvider(body: string): unknown {
  return JSON.parse(body, (_key: string, value: unknown, context?: { source?: string }) =>
    typeof value === 'number' && Number.isInteger(value) && !Number.isSafeInteger(value) ? context?.source ?? String(value) : value)
}

function list(value: unknown): readonly unknown[] | undefined {
  return Array.isArray(value) ? value as readonly unknown[] : undefined
}

const primaryLists: Readonly<Record<string, string | null>> = {
  '3X8FGEEM': 'articles', ABJQXHUE: 'threadReplies', API_1789098514899: null,
}

function findRows(value: unknown, operation?: Operation, depth = 0): readonly ProviderRow[] | undefined {
  const direct = list(value)
  if (direct) return direct.map(item => ({ value: item }))
  const record = providerRecord(value)
  if (!record) return undefined
  const primary = operation && primaryLists[operation.id]
  if (primary === null) return undefined
  if (primary) return list(record[primary])?.map(item => ({ value: item }))
  const grouped = Object.entries(platformLists).filter(([name]) => list(record[name]) !== undefined)
  if (grouped.length) return grouped.flatMap(([name, platform]) => list(record[name])?.map(item => ({ value: item, platform })) ?? [])
  for (const name of listNames) {
    const rows = list(record[name])
    if (rows) return rows.map(item => ({ value: item }))
  }
  if (depth >= 3) return undefined
  for (const name of ['data', 'result', 'payload', 'response', 'dataInfo', 'itemList', 'videoList', 'commentList']) {
    const rows = findRows(record[name], operation, depth + 1)
    if (rows) return rows
  }
  return undefined
}

/** Read query rows and envelope metadata without collapsing exact IDs.
 * @param body - Successful provider payload, already bounded by the Host.
 * @param operation - Query that determines which embedded arrays are primary results.
 * @param sent - Submitted filters, including an explicit platform for a platform hot list.
 * @returns Root and inner fields together with ordered rows for display and indexing.
 */
export function providerRows(body: string, operation?: Operation, sent?: Fields): {
  readonly root: ProviderRecord | undefined
  readonly metadata: ProviderRecord | undefined
  readonly rows: readonly ProviderRow[]
} {
  const payload = parseProvider(body)
  const root = providerRecord(payload)
  const data = root && Object.hasOwn(root, 'data') ? root.data : payload
  const rows = findRows(data, operation) ?? (data === null ? [] : [{ value: data }])
  const platform = operation?.id === 'S28Q6HUD' && sent?.platform ? hotPlatforms[sent.platform] : undefined
  return { root, metadata: providerRecord(data), rows: platform ? rows.map(row => ({ ...row, platform })) : rows }
}
