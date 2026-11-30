/** Present provider records without exposing their transport field names. */
import { firstProviderText as firstText, providerRecord as object, providerRows, providerText as text,
  type ProviderRecord as RecordValue, type ProviderRow } from '../result-records.ts'
import type { Fields, Operation } from '../types.ts'
import { resultCopy, resultText, sectionCopy, taskStatusCopy } from './locales/results.ts'
import { describeContent, type ResultContent } from './result-content.ts'

const workTitleFields = ['title', 'articleTitle', 'workTitle', 'videoTitle']
const primaryFields = [...workTitleFields, 'nickname', 'nickName', 'displayName', 'userName',
  'accountName', 'screenName', 'desc', 'description', 'text', 'content', 'name', 'hotWord', 'word', 'keyword']
const authors = ['authorNickname', 'authorName', 'accountNickname', 'accountName', 'publisherName', 'nickname']
function array(value: unknown): readonly unknown[] | undefined {
  return Array.isArray(value) ? value as readonly unknown[] : undefined
}

const groupedPlatforms: Readonly<Record<string, string>> = {
  kuaishou: resultText.group.ksList, douyin: resultText.group.dyList, weibo: resultText.group.wbList,
  baijiahao: resultText.group.bdList, bilibili: resultText.group.bzList,
  zhihu: resultText.group.zhList, jinritoutiao: resultText.group.ttList,
}

function plainText(value: string): string {
  return value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(?:p|div|h[1-6]|li|blockquote|tr|br)\b[^>]*>/gi, '\n')
    .replace(/<\/?[A-Za-z][^>]*>/g, '').replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g, entity => (
      { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }[entity] ?? entity
    )).replace(/\n{3,}/g, '\n\n').trim()
}

function link(value: string): string | undefined {
  const url = URL.parse(value)
  return url && (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : undefined
}

/** Readable detail row backed by provider data. */
export interface ResultField {
  readonly label: string
  readonly value: string
  readonly url?: string
  readonly group?: string
  readonly context?: string
}

/** Details and identifying copy for one record in the query results. */
export interface ResultRow {
  readonly source: ProviderRow
  readonly title?: string
  readonly subtitle?: string
  readonly fields: readonly ResultField[]
  readonly content?: ResultContent
}

function scalar(label: string, value: unknown, name = ''): ResultField | undefined {
  if (typeof value === 'boolean') return { label, value: value ? resultText.yes : resultText.no }
  const raw = text(value)
  if (!raw) return undefined
  const status = raw.toLowerCase()
  const readable = ['status', 'taskStatus'].includes(name) && Object.hasOwn(taskStatusCopy, status)
    ? taskStatusCopy[status] ?? raw : plainText(raw)
  const url = link(raw)
  return readable ? { label, value: url ? raw : readable, ...(url && { url }) } : undefined
}

function readFields(record: RecordValue, operation: Operation): ResultField[] {
  const found: ResultField[] = []
  function visit(value: unknown, path: readonly string[], name?: string, label?: string): void {
    if (path.length >= 32) return
    const [group, ...rest] = path
    const context = rest.join(' / ')
    const item = label && scalar(label, value, name)
    if (item) {
      found.push({ ...item, ...(group && { group }), ...(context && { context }) })
      return
    }
    const items = array(value)
    if (items) {
      items.forEach((child, index) => { visit(child, [...path, String(index + 1)], undefined, label) })
      return
    }
    for (const [key, child] of Object.entries(object(value) ?? {})) {
      const idCopy = key === 'id' ? resultCopy.get(group === sectionCopy.author || group === sectionCopy.userData
        || operation.category === 'account' ? 'accountid' : operation.category === 'comment' ? 'commentid' : 'workid') : undefined
      const name = key === 'code' && operation.platform === 'Instagram' && typeof child === 'string' ? 'shortcode' : key.toLowerCase()
      const copy = idCopy ?? resultCopy.get(name) ?? sectionCopy[key]
      if (!copy) continue
      const nested = child !== null && typeof child === 'object'
      visit(child, nested ? [...path, sectionCopy[key] ?? copy] : path, key, copy)
    }
  }
  visit(record, [])
  return found
}

const millisecondDuration = new Set(['ZWR31P2A', 'UOM99OQI', '27DQ6SF9', 'FK67XDVQ', 'OWIBYU1V', 'QSL2ZSXM'])

function displayDuration(record: RecordValue, operation: Operation): RecordValue {
  const duration = record.duration
  if (!millisecondDuration.has(operation.id) || typeof duration !== 'number' || !Number.isSafeInteger(duration) || duration < 0) return record
  const seconds = Math.floor(duration / 1000)
  return { ...record, duration: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` }
}

function row({ value, platform: provider }: ProviderRow, operation: Operation): ResultRow {
  const platform = provider ? groupedPlatforms[provider] : undefined
  const record = object(value)
  if (!record) {
    const detail = scalar(resultText.result, value)
    return {
      source: { value, ...(provider && { platform: provider }) }, ...(detail && !detail.url && { title: detail.value }),
      ...(platform && { subtitle: platform }), fields: detail ? [detail] : [],
    }
  }
  const nested = object(record.author) ?? object(record.authorData) ?? object(record.user) ?? object(record.user_info)
  const withBody = ['content', 'media', 'comment'].includes(operation.category)
  const content = describeContent(record, withBody)
  const bodyText = content?.body && plainText(content.body.source)
  const workTitle = operation.category !== 'comment' && withBody
    && (firstText(record, workTitleFields) ?? bodyText?.split(/\n|[ \t]+#/)[0]?.trim().slice(0, 96))
  const primary = workTitle || (operation.category === 'comment' && firstText(record, ['content', 'text']))
    || firstText(record, primaryFields) || (nested && firstText(nested, primaryFields))
  const task = firstText(record, ['taskId', 'task_id'])
  const title = primary ? plainText(primary) : task ? resultText.task : undefined
  const creator = firstText(record, authors) ?? (nested && firstText(nested, ['nickname', 'nickName', 'name']))
  const subtitle = platform ?? (creator && creator !== title ? creator : undefined)
  const unique = new Map<string, ResultField>()
  for (const field of readFields(displayDuration(record, operation), operation)) {
    if (field.group || field.value !== title || field.label === resultText.result || field.value === bodyText) {
      unique.set(`${field.group ?? ''}\0${field.context ?? ''}\0${field.label}\0${field.value}`, field)
    }
  }
  return {
    source: { value, ...(provider && { platform: provider }) }, ...(title && { title }), ...(subtitle && { subtitle }),
    ...(content && { content }), fields: [...unique.values()],
  }
}

/** Overview and continuation data from one successful response. */
export interface ResponseOverview {
  readonly rows: readonly ResultRow[]
  readonly count: number
  readonly pageFields?: Fields
}

const pageKeys: Readonly<Record<string, readonly string[]>> = {
  cursor: ['nextCursor', 'next_cursor', 'paginationToken', 'cursor', 'max_cursor'],
  max_cursor: ['nextCursor', 'next_cursor', 'max_cursor', 'cursor'],
  offset: ['nextOffset', 'next_offset', 'offset', 'cursor'],
  page: ['nextPage', 'next_page'],
  searchId: ['searchId', 'search_id'],
  pageToken: ['nextPageToken', 'next_page_token', 'pageToken', 'page_token'],
  paginationToken: ['paginationToken', 'pagination_token'],
  continuationToken: ['continuationToken', 'continuation_token', 'nextContinuationToken'],
  nextUrl: ['nextUrl', 'next_url'],
  minTime: ['minTime', 'min_time'],
}
const offsets: Readonly<Record<string, number>> = {
  P5CHB3BZ: 20, QEQLCKD6: 20, '774OBKK0': 20, '439NFLBD': 20, '384C6W6B': 20,
  XN3ULENA: 20, DNVPQZEZ: 20, '5Y84NI1D': 20, PW97QFBS: 20, FVQ8D4W5: 20, XNV30XZ3: 20,
  '8IQD0BJC': 20, '28CFGF5I': 1, API_1789095347662: 20,
}

function nextPage(operation: Operation, data: RecordValue, sent: Fields): Fields | undefined {
  const more = data.hasMore ?? data.has_more ?? data.hasNext ?? data.has_next ?? data.moreUsers
  if (more === false || more === 0 || more === '0' || more === 'false') return undefined
  const reportedNext = more === true || more === 1 || more === '1' || more === 'true'
  const entries = operation.parameters.flatMap<[string, string]>((field) => {
    const keys = pageKeys[field.name]
    const next = keys && firstText(data, keys)
    if (next && next !== sent[field.name] && next !== '0' && next !== 'null') return [[field.name, next]]
    if (!reportedNext) return []
    const delta = field.name === 'offset' ? offsets[operation.id]
      : ['page', 'pageNum'].includes(field.name) && operation.id !== 'API_1789097000885' ? 1
        : field.name === 'pn' ? 10 : undefined
    if (delta === undefined) return []
    const base = Number(sent[field.name] ?? (field.name === 'offset' || field.name === 'pn' ? '0' : '1'))
    return Number.isSafeInteger(base) ? [[field.name, String(base + delta)]] : []
  })
  return entries.some(([name]) => name !== 'searchId') ? { ...sent, ...Object.fromEntries(entries) } : undefined
}

/** Read the business data and any supported next page without altering the response.
 * @param operation - Catalog entry that produced the response.
 * @param body - JSON text accepted by the Host.
 * @param sent - Editable values used in the successful query.
 * @returns Chinese display fields and continuation data.
 */
export function describeResponse(operation: Operation, body: string, sent: Fields): ResponseOverview {
  const { metadata, rows: candidates } = providerRows(body, operation, sent)
  const pagination = metadata && (object(metadata.pagination) ?? object(metadata.pageInfo) ?? metadata)
  const pageFields = pagination && nextPage(operation, pagination, sent)
  return { rows: candidates.map(candidate => row(candidate, operation)), count: candidates.length, ...(pageFields && { pageFields }) }
}
