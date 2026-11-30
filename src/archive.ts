/** Validate owner requests for local history, filtered records, and saved provider tasks. */
import { categories, operations } from './catalog.ts'
import type { History } from './history.ts'
import { parseResultReference, parseRunId } from './query.ts'
import { ARCHIVE_PAGE_SIZE, type ArchiveResult, type ProviderTaskId, type RunId, type SavedTask } from './wire.ts'

const platformIds = new Set(operations.map(operation => operation.platform))

function date(value: string | null): number | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const result = Date.parse(value)
  return Number.isFinite(result) && new Date(result).toISOString().slice(0, 10) === value ? result : undefined
}

function offsetMinutes(value: string | null): number | undefined {
  if (value === null) return 0
  const minutes = Number(value)
  return /^-?\d{1,4}$/.test(value) && Math.abs(minutes) <= 14 * 60 ? minutes : undefined
}

function filterOf(params: URLSearchParams): Parameters<History['records']>[0] | undefined {
  const platform = params.get('platform') ?? undefined
  const category = params.get('category') ?? undefined
  const rawOffset = params.get('offset') ?? '0'
  const offset = Number(rawOffset)
  const from = date(params.get('from'))
  const to = date(params.get('to'))
  const fromOffset = offsetMinutes(params.get('fromOffset'))
  const toOffset = offsetMinutes(params.get('toOffset'))
  const publishedFrom = params.get('publishedFrom')
  const publishedTo = params.get('publishedTo')
  const selectedCategory = categories.find(candidate => candidate === category)
  if ((platform && !platformIds.has(platform)) || (category && !selectedCategory)
    || !/^\d+$/.test(rawOffset) || !Number.isSafeInteger(offset)
    || (params.has('from') && from === undefined) || (params.has('to') && to === undefined)
    || fromOffset === undefined || toOffset === undefined
    || (publishedFrom && date(publishedFrom) === undefined) || (publishedTo && date(publishedTo) === undefined)) return undefined
  return {
    platform, category: selectedCategory, offset, term: params.get('q')?.trim().slice(0, 200) || undefined,
    author: params.get('author')?.trim().slice(0, 200) || undefined,
    from: from === undefined ? undefined : from + fromOffset * 60_000,
    to: to === undefined ? undefined : to + 86_400_000 + toOffset * 60_000,
    publishedFrom: publishedFrom ?? undefined,
    publishedTo: publishedTo ? new Date((date(publishedTo) ?? 0) + 86_400_000).toISOString().slice(0, 10) : undefined,
  }
}

/** Select an archive result with a validated local query and filters.
 * @param history - Store for the active profile.
 * @param params - Search parameters from an authenticated owner request.
 * @returns One page of summaries or a complete saved response.
 */
export function readArchive(history: History, params: URLSearchParams): ArchiveResult {
  const view = params.get('view')
  const id = parseRunId(params.get('id'))
  if (view === 'run' || view === 'task') {
    if (!id) return { ok: false, reason: 'invalid' }
    if (view === 'run') {
      const saved = history.run(id)
      return saved ? { ok: true, view, ...saved } : { ok: false, reason: 'notFound' }
    }
    const task = history.task(id)
    return task ? { ok: true, view, task } : { ok: false, reason: 'notFound' }
  }
  const filter = filterOf(params)
  if (!filter) return { ok: false, reason: 'invalid' }
  if (view === 'records') {
    const { items: records, more } = history.records(filter)
    return { ok: true, view, records, more }
  }
  if (view === 'tasks') {
    const { items: tasks, more } = history.tasks(filter)
    return { ok: true, view, tasks, more }
  }
  if (view === 'history') {
    const { items: runs, more } = history.history(filter)
    return { ok: true, view, runs, more }
  }
  if (view === 'related') {
    const position = params.get('index')
    const source = position !== null && /^\d+$/.test(position) && parseResultReference({ runId: id, index: Number(position) })
    if (!source) return { ok: false, reason: 'invalid' }
    if (!history.hasResult(source)) return { ok: false, reason: 'notFound' }
    const { runs, tasks, observations } = history.related(source, filter.offset)
    return { ok: true, view, runs: runs.items, tasks: tasks.items, observations: observations.items,
      more: runs.more || tasks.more || observations.more }
  }
  return { ok: false, reason: 'invalid' }
}

/** Apply a task action or atomically remove selected queries and their saved data.
 * @param history - Store that owns the task.
 * @param input - Authenticated owner's JSON request body.
 * @param refresh - A single read-only check of an accepted task.
 * @returns Task state, deleted query count, or a safe failure. An active query or task prevents the entire deletion.
 */
export async function writeArchive(
  history: History, input: unknown, refresh: (task: SavedTask) => Promise<ArchiveResult>,
): Promise<ArchiveResult> {
  if (!input || typeof input !== 'object' || !('action' in input)) return { ok: false, reason: 'invalid' }
  if (input.action === 'delete-history') {
    if (!('ids' in input) || !Array.isArray(input.ids) || input.ids.length === 0 || input.ids.length > ARCHIVE_PAGE_SIZE) {
      return { ok: false, reason: 'invalid' }
    }
    const ids: RunId[] = []
    for (const value of input.ids) {
      const id = parseRunId(value)
      if (!id) return { ok: false, reason: 'invalid' }
      ids.push(id)
    }
    const count = history.deleteRuns(ids)
    return count === undefined ? { ok: false, reason: 'historyBusy' } : { ok: true, view: 'deletedHistory', count }
  }
  if (!('id' in input)) return { ok: false, reason: 'invalid' }
  const id = parseRunId(input.id)
  if (!id) return { ok: false, reason: 'invalid' }
  const old = history.task(id)
  if (!old) return { ok: false, reason: 'notFound' }
  if (input.action === 'refresh') return refresh(old)
  if (input.action === 'attach' && 'providerId' in input && typeof input.providerId === 'string'
    && /^[\w-]{1,256}$/.test(input.providerId.trim())) {
    const task = history.attach(id, input.providerId.trim() as ProviderTaskId, Date.now())
    return task ? { ok: true, view: 'task', task } : { ok: false, reason: 'invalid' }
  }
  return { ok: false, reason: 'invalid' }
}
