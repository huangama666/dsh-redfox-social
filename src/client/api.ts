/** Same-origin requests to the owner-only RedFox routes. */
import type { Fields, Operation } from '../types.ts'
import { providerRecord } from '../result-records.ts'
import { editorialLimits, type EditorialPlatform } from '../editorial-contract.ts'
import {
  RADAR_FEEDS_PATH, RADAR_SOURCES_PATH, radarFeedLimits, radarLimits, readRadarFeed, readRadarFeedResult, readRadarSource,
  type RadarAction, type RadarFeedResult, type RadarSourceSettings,
} from '../radar-sources.ts'
import { homeTrendPlatforms, PUBLIC_TRENDS_PATH, publicTrendPlatforms, readPublicTrendGroup, readPublicTrendSettings,
  type PublicTrendGroup, type PublicTrendPlatform, type PublicTrendSettings } from '../public-trends.ts'
import {
  ADAPT_POST_PATH, ADAPT_POSTS_PATH, ARCHIVE_PAGE_SIZE, ARCHIVE_PATH, BREAKDOWN_PATH, IMAGE_PATH, QUERY_PATH, REVIEW_POST_PATH,
  SETTINGS_PATH, WORKSPACE_PATH,
  type ArchiveResult, type BatchAdaptInput, type BatchAdaptPartial, type BatchAdaptResult, type BatchEditorialReviewResult, type BreakdownResult, type EditorialReviewInput,
  type ContentItem, type Failure, type ImageGeneration, type ImageGenerationId, type ImageGenerationResult,
  type ResultReference, type RunId, type QueryResult, type SavedRun, type SavedTask, type SettingsResult,
  type SkillCatalogEntry, type SkillLaunch, type SocialAccount, type SocialWorkspaceSnapshot, type WorkspaceResult,
} from '../wire.ts'
import { failureLabels } from './locales.ts'

const unavailable: Failure = { ok: false, reason: 'offline' }

function readFailure(payload: unknown): Failure {
  if (typeof payload !== 'object' || payload === null || !('reason' in payload)
    || typeof payload.reason !== 'string' || !Object.hasOwn(failureLabels, payload.reason)) return unavailable
  const code = 'code' in payload && typeof payload.code === 'number' ? payload.code : undefined
  const fields = 'fields' in payload && Array.isArray(payload.fields)
    ? payload.fields.filter((value): value is string => typeof value === 'string') : undefined
  return { ok: false, reason: payload.reason as Failure['reason'],
    ...(code !== undefined && { code }), ...(fields !== undefined && { fields }) }
}

async function request(path: string, signal: AbortSignal, body?: object, fields?: URLSearchParams): Promise<unknown> {
  try {
    const url = new URL(path.slice(1), document.baseURI)
    if (fields) url.search = fields.toString()
    const response = await fetch(url, { credentials: 'same-origin', signal, redirect: 'error',
      ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    })
    if (response.status === 401 || response.status === 403) return { ok: false, reason: 'session' }
    return await response.json()
  } catch (error) {
    if (error instanceof Error) return signal.aborted ? { ok: false, reason: 'cancelled' } : unavailable
    throw error
  }
}

/** Read or update the public ranking preferences and manually collected trends.
 * @param signal - Cancels the same-origin request.
 * @param action - Optional change to one saved source.
 * @returns The saved sources or a localized failure reason.
 */
export async function radarSources(signal: AbortSignal, action?: RadarAction): Promise<({ readonly ok: true } & RadarSourceSettings) | Failure> {
  const result = providerRecord(await request(RADAR_SOURCES_PATH, signal, action))
  if (result?.ok !== true || !Array.isArray(result.sources) || result.sources.length > radarLimits.sources) return readFailure(result)
  if (!Array.isArray(result.feeds) || result.feeds.length > radarFeedLimits.sources) return unavailable
  const sources = result.sources.map(readRadarSource)
  const feeds = result.feeds.map(readRadarFeed)
  const publicTrends = readPublicTrendSettings(result.publicTrends)
  return publicTrends && sources.every(source => source !== undefined) && feeds.every(feed => feed !== undefined)
    ? { ok: true, sources, feeds, publicTrends } : unavailable
}

/** Read current results for enabled subscriptions.
 * @param signal - Cancel the browser wait.
 * @param refresh - Revalidate eligible sources.
 * @returns Source results including individual failures or retained cache data.
 */
export async function requestRadarFeeds(signal: AbortSignal, refresh = false): Promise<Failure | {
  readonly ok: true
  readonly feeds: readonly RadarFeedResult[]
}> {
  const fields = refresh ? new URLSearchParams({ refresh: '1' }) : undefined
  const result = providerRecord(await request(RADAR_FEEDS_PATH, signal, undefined, fields))
  if (result?.ok !== true || !Array.isArray(result.feeds) || result.feeds.length > radarFeedLimits.sources) return readFailure(result)
  const feeds = result.feeds.map(readRadarFeedResult)
  if (feeds.every(feed => feed !== undefined) && new Set(feeds.map(feed => feed.id)).size === feeds.length) return { ok: true, feeds }
  return unavailable
}

/** Read the workbench's public ranking groups through the owner-only Host route.
 * @param signal - Cancels the same-origin response.
 * @param source - Omit for home rankings or choose all or one ranking.
 * @param refresh - Request revalidation subject to the source's refresh interval.
 * @returns Current and cached groups with their individual statuses.
 */
export async function requestPublicTrends(signal: AbortSignal, source?: 'all' | PublicTrendPlatform, refresh = false): Promise<Failure | {
  readonly ok: true
  readonly settings: PublicTrendSettings
  readonly groups: readonly PublicTrendGroup[]
}> {
  const params = new URLSearchParams()
  if (source) params.set('source', source)
  if (refresh) params.set('refresh', '1')
  const result = providerRecord(await request(PUBLIC_TRENDS_PATH, signal, undefined, params))
  if (result?.ok !== true || !Array.isArray(result.groups)) return readFailure(result)
  const settings = readPublicTrendSettings(result.settings)
  if (!settings) return unavailable
  const requested = source === 'all' ? publicTrendPlatforms : source ? [source] : homeTrendPlatforms
  const expected = settings.enabled ? requested.filter(platform => !settings.disabled.includes(platform)) : []
  if (result.groups.length !== expected.length) return unavailable
  const groups = result.groups.map(readPublicTrendGroup)
  return groups.every((group, index) => group !== undefined && group.platform === expected[index])
    ? { ok: true, settings, groups: groups.filter(group => group !== undefined) } : unavailable
}

/** Read the key status, or save or remove the browser owner's stored key.
 * @param signal - Cancellation for this settings operation.
 * @param key - Omit for status, pass a secret to save, or null to remove it.
 * @returns Status without the key or a safe failure.
 */
export async function keySettings(signal: AbortSignal, key?: string | null): Promise<SettingsResult> {
  const payload = await request(SETTINGS_PATH, signal, key === undefined ? undefined : { key })
  if (typeof payload === 'object' && payload !== null && 'ok' in payload && payload.ok === true && 'source' in payload
    && (payload.source === 'saved' || payload.source === 'environment' || payload.source === 'none')) {
    return { ok: true, source: payload.source }
  }
  return readFailure(payload)
}

/** Execute one selected catalog operation on the Host.
 * @param operation - The catalog operation selected by the user.
 * @param parameters - Editable fields captured at submission time.
 * @param signal - Cancellation for this request.
 * @param parent - Source result for a follow-up or another page.
 * @returns Raw provider JSON, or a structured failure.
 */
export async function queryRedfox(
  operation: Operation, parameters: Fields, signal: AbortSignal, parent?: ResultReference,
): Promise<QueryResult> {
  const payload = await request(QUERY_PATH, signal, { operationId: operation.id, parameters, ...(parent && { parent }) })
  if (typeof payload === 'object' && payload !== null && 'ok' in payload && payload.ok === true
    && 'body' in payload && typeof payload.body === 'string') {
    return { ok: true, body: payload.body,
      ...('runId' in payload && typeof payload.runId === 'string' && { runId: payload.runId as RunId }),
      ...('task' in payload && savedRow(payload.task, 'task') && { task: payload.task as SavedTask }),
    }
  }
  return readFailure(payload)
}

const kinds = {
  run: ['id', 'operationId', 'platform', 'category', 'state'],
  task: ['id', 'submitOperationId', 'resultOperationId', 'platform', 'state'],
  record: ['runId', 'platform', 'category', 'title'],
} as const

function savedRow(value: unknown, kind: keyof typeof kinds): boolean {
  const row = providerRecord(value)
  if (!row || !kinds[kind].every(key => typeof row[key] === 'string')) return false
  if (kind === 'record') return Number.isSafeInteger(row.index) && typeof row.capturedAt === 'number'
  if (kind === 'run' && typeof row.deletable !== 'boolean') return false
  return providerRecord(row.parameters) !== undefined && typeof row[kind === 'run' ? 'createdAt' : 'submittedAt'] === 'number'
}

function readArchive(payload: unknown): ArchiveResult {
  const result = providerRecord(payload)
  if (!result || result.ok !== true) return readFailure(payload)
  switch (result.view) {
    case 'history':
      if (!Array.isArray(result.runs) || !result.runs.every(row => savedRow(row, 'run'))) return unavailable
      break
    case 'tasks':
      if (!Array.isArray(result.tasks) || !result.tasks.every(row => savedRow(row, 'task'))) return unavailable
      break
    case 'records':
      if (!Array.isArray(result.records) || !result.records.every(row => savedRow(row, 'record'))) return unavailable
      break
    case 'related':
      if (!Array.isArray(result.runs) || !Array.isArray(result.tasks) || !Array.isArray(result.observations)
        || !result.runs.every(row => savedRow(row, 'run')) || !result.tasks.every(row => savedRow(row, 'task'))
        || !result.observations.every(row => savedRow(row, 'record'))) return unavailable
      break
    case 'run':
      if (!savedRow(result.run, 'run') || typeof result.body !== 'string') return unavailable
      return { ok: true, view: 'run', run: result.run as SavedRun, body: result.body }
    case 'task':
      if (!savedRow(result.task, 'task')) return unavailable
      return { ok: true, view: 'task', task: result.task as SavedTask }
    case 'deletedHistory':
      return typeof result.count === 'number' && Number.isSafeInteger(result.count) && result.count >= 0 && result.count <= ARCHIVE_PAGE_SIZE
        ? { ok: true, view: 'deletedHistory', count: result.count } : unavailable
    default: return unavailable
  }
  return typeof result.more === 'boolean' ? result as Exclude<ArchiveResult, Failure> : unavailable
}

/** Read stored queries, results, or tasks without contacting RedFox.
 * @param filters - View and filters for the local database.
 * @param signal - Cancellation for the local request.
 * @returns An authenticated archive response.
 */
export async function getArchive(filters: URLSearchParams, signal: AbortSignal): Promise<ArchiveResult> {
  return readArchive(await request(ARCHIVE_PATH, signal, undefined, filters))
}

/** Check an accepted task or attach a known ID to an uncertain submission.
 * @param action - The requested task action and local task ID.
 * @param signal - Cancellation for the browser's wait.
 * @returns Latest durable task state or a safe failure.
 */
export async function changeTask(action: { readonly action: 'refresh' | 'attach'; readonly id: RunId; readonly providerId?: string },
  signal: AbortSignal): Promise<ArchiveResult> {
  return readArchive(await request(ARCHIVE_PATH, signal, action))
}

/** Remove selected query history from the active profile.
 * @param ids - Query IDs from the visible history page.
 * @param signal - Cancellation for the browser's wait.
 * @returns The committed deletion count or a structured failure.
 */
export async function deleteHistory(ids: readonly RunId[], signal: AbortSignal): Promise<ArchiveResult> {
  return readArchive(await request(ARCHIVE_PATH, signal, { action: 'delete-history', ids }))
}

function strings(row: Readonly<Record<string, unknown>>, fields: readonly string[]): boolean {
  return fields.every(field => typeof row[field] === 'string')
}

function workspaceRow(value: unknown, kind: 'account' | 'content' | 'launch' | 'image'): boolean {
  const row = providerRecord(value)
  if (!row) return false
  if (kind === 'account') return strings(row, ['id', 'platform', 'displayName', 'state'])
    && ['planned', 'connected'].includes(String(row.state)) && typeof row.createdAt === 'number' && typeof row.updatedAt === 'number'
  if (kind === 'content') return strings(row, ['id', 'title', 'platform', 'stage'])
    && ['idea', 'draft', 'scheduled', 'published'].includes(String(row.stage))
    && typeof row.createdAt === 'number' && typeof row.updatedAt === 'number'
  if (kind === 'launch') return strings(row, ['id', 'skillName', 'input']) && typeof row.createdAt === 'number'
  return strings(row, ['id', 'prompt', 'aspectRatio', 'model', 'state']) && typeof row.hasReference === 'boolean'
    && typeof row.createdAt === 'number' && typeof row.hasImage === 'boolean'
}

function readWorkspace(payload: unknown): WorkspaceResult {
  const result = providerRecord(payload)
  if (!result || result.ok !== true) return readFailure(payload)
  if (result.view === 'skill' && typeof result.instructions === 'string') {
    return { ok: true, view: 'skill', instructions: result.instructions }
  }
  const layers = ['discover', 'plan', 'produce', 'publish', 'attribute', 'general']
  if (result.view === 'skills' && Array.isArray(result.skills) && result.skills.every((value) => {
    const row = providerRecord(value)
    return row && strings(row, ['name', 'description', 'layer']) && layers.includes(String(row.layer)) && typeof row.image === 'boolean'
  })) return { ok: true, view: 'skills', skills: result.skills as SkillCatalogEntry[] }
  const snapshot = providerRecord(result.snapshot)
  if (result.view !== 'snapshot' || !snapshot || !Array.isArray(snapshot.accounts) || !Array.isArray(snapshot.content)
    || !Array.isArray(snapshot.skillLaunches) || !Array.isArray(snapshot.images)
    || !snapshot.accounts.every(value => workspaceRow(value, 'account'))
    || !snapshot.content.every(value => workspaceRow(value, 'content'))
    || !snapshot.skillLaunches.every(value => workspaceRow(value, 'launch'))
    || !snapshot.images.every(value => workspaceRow(value, 'image'))) return unavailable
  return { ok: true, view: 'snapshot', snapshot: {
    accounts: snapshot.accounts as SocialAccount[], content: snapshot.content as ContentItem[],
    skillLaunches: snapshot.skillLaunches as SkillLaunch[], images: snapshot.images as ImageGeneration[],
  } satisfies SocialWorkspaceSnapshot }
}

/** Read the plugin workbench snapshot or static skill catalog.
 * @param signal - Cancellation for this request.
 * @param view - Omit for dashboard data or use `skills` for the catalog.
 * @returns Validated workspace data or a structured failure.
 */
export async function getSocialWorkspace(signal: AbortSignal, view?: 'skills'): Promise<WorkspaceResult> {
  const fields = view ? new URLSearchParams({ view }) : undefined
  return readWorkspace(await request(WORKSPACE_PATH, signal, undefined, fields))
}

/** Load the instructions for a skill exposed in the plugin catalog.
 * @param name - Exact skill identifier.
 * @param signal - Cancellation for this read.
 * @returns The visible instructions or a structured failure.
 */
export async function getSkillInstructions(name: string, signal: AbortSignal): Promise<WorkspaceResult> {
  return readWorkspace(await request(WORKSPACE_PATH, signal, undefined, new URLSearchParams({ view: 'skill', name })))
}

/** Analyze pasted content with the default Harness model.
 * @param text - Source post supplied by the user.
 * @param signal - Cancellation for the active request.
 * @returns Analysis or a structured failure.
 */
export async function requestBreakdown(text: string, signal: AbortSignal): Promise<BreakdownResult> {
  return readWritingResult(await request(BREAKDOWN_PATH, signal, { text }))
}

function readWritingResult(payload: unknown): BreakdownResult {
  const result = providerRecord(payload)
  if (result?.ok === true && typeof result.text === 'string') return { ok: true, text: result.text }
  return writingFailure(result?.reason)
}

function writingFailure(reason: unknown): Extract<BreakdownResult, { ok: false }> {
  return { ok: false, reason: reason === 'invalid' || reason === 'modelMissing' || reason === 'cancelled' || reason === 'sensitiveContent'
    ? reason : 'modelFailed' }
}

/** Adapt saved or unsaved text to a target platform with the selected Harness model.
 * @param input - Exact selected platform and source copy.
 * @param signal - Cancel the active generation.
 * @returns An adapted body or a structured failure.
 */
export async function requestAdaptedPost(
  input: { readonly title: string; readonly text: string; readonly platform: EditorialPlatform }, signal: AbortSignal,
): Promise<BreakdownResult> {
  return readWritingResult(await request(ADAPT_POST_PATH, signal, input))
}

type AdaptedVersion = Extract<BatchAdaptResult, { ok: true }>['versions'][number]

/** Adapt multiple platform versions against the same shared text.
 * @param input - Shared article and the selected platform titles.
 * @param signal - Cancel the active generation. Received complete and partial previews remain available to the caller.
 * @param onVersion - Receives each validated, complete platform version once before generation closes.
 * @param onPartial - Receives incomplete decoded text fragments that cannot be applied.
 * @returns Platform bodies to preview, or a structured failure.
 */
export async function requestAdaptedPosts(
  input: BatchAdaptInput, signal: AbortSignal, onVersion?: (version: AdaptedVersion) => void,
  onPartial?: (chunk: BatchAdaptPartial) => void,
): Promise<BatchAdaptResult> {
  if (signal.aborted) return writingFailure('cancelled')
  const versions = new Map<EditorialPlatform, AdaptedVersion>()
  const partialLengths = new Map<EditorialPlatform, number>()
  function add(value: unknown): void {
    const row = providerRecord(value)
    const target = input.targets.find(candidate => candidate.platform === row?.platform)
    if (!target || versions.has(target.platform) || typeof row?.body !== 'string'
      || !row.body.trim() || row.body.length > editorialLimits.body) throw new Error('Invalid adaptation preview')
    const version = { platform: target.platform, body: row.body }
    versions.set(version.platform, version)
    onVersion?.(version)
  }

  function partial(row: Readonly<Record<string, unknown>>): void {
    const platform = input.targets.find(candidate => candidate.platform === row.platform)?.platform
    if (!platform || versions.has(platform) || typeof row.text !== 'string' || !row.text || typeof row.reset !== 'boolean') {
      throw new Error('Invalid adaptation fragment')
    }
    const previous = row.reset ? 0 : partialLengths.get(platform)
    if (previous === undefined || previous + row.text.length > editorialLimits.body) throw new Error('Invalid adaptation fragment size')
    partialLengths.set(platform, previous + row.text.length)
    onPartial?.({ platform, text: row.text, reset: row.reset })
  }

  try {
    const response = await fetch(new URL(ADAPT_POSTS_PATH.slice(1), document.baseURI), {
      method: 'POST', credentials: 'same-origin', signal, redirect: 'error',
      headers: { accept: 'application/x-ndjson', 'content-type': 'application/json' }, body: JSON.stringify(input),
    })
    if (response.body && response.headers.get('content-type')?.startsWith('application/x-ndjson')) {
      const result = await readAdaptationStream(response.body, signal, add, partial)
      if (result !== true) return result
    } else {
      const result = providerRecord(await response.json())
      if (result?.ok !== true) return writingFailure(result?.reason)
      if (!Array.isArray(result.versions) || result.versions.length > input.targets.length) return writingFailure(undefined)
      for (const item of result.versions) {
        signal.throwIfAborted()
        add(item)
      }
    }
    return versions.size ? { ok: true, versions: [...versions.values()] } : writingFailure(undefined)
  } catch (error) {
    if (signal.aborted) return writingFailure('cancelled')
    if (error instanceof Error) return writingFailure(undefined)
    throw error
  }
}

async function readAdaptationStream(
  body: ReadableStream<Uint8Array>, signal: AbortSignal, add: (value: unknown) => void,
  partial: (row: Readonly<Record<string, unknown>>) => void,
): Promise<true | Extract<BatchAdaptResult, { ok: false }>> {
  const reader = body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let buffer = ''
  // JSON escaping can expand one UTF-16 code unit to six characters.
  const maxLine = editorialLimits.body * 6 + 1_024
  let done = false
  try {
    for (;;) {
      const chunk = await reader.read()
      signal.throwIfAborted()
      if (chunk.done) {
        done = true
        return writingFailure(undefined)
      }
      const lines = (buffer + decoder.decode(chunk.value, { stream: true })).split('\n')
      buffer = lines.pop() ?? ''
      if (buffer.length > maxLine) return writingFailure(undefined)
      for (const line of lines) {
        if (!line.trim()) continue
        if (line.length > maxLine) return writingFailure(undefined)
        const frame = providerRecord(JSON.parse(line))
        if (frame?.type === 'version') add(frame)
        else if (frame?.type === 'partial') partial(frame)
        else if (frame?.type === 'done') return frame.ok === true ? true : writingFailure(frame.reason)
        else return writingFailure(undefined)
      }
    }
  } finally {
    if (!done) await reader.cancel().catch(error => {
      if (!(error instanceof Error)) throw error
    })
    reader.releaseLock()
  }
}

/** Review the exact text of one draft using the current DSH model.
 * @param input - Shared or platform-specific draft text.
 * @param signal - Cancel the active review.
 * @returns Advisory review or a structured failure.
 */
export async function requestEditorialReview(
  input: EditorialReviewInput, signal: AbortSignal,
): Promise<BreakdownResult> {
  return readWritingResult(await request(REVIEW_POST_PATH, signal, input))
}

/** Review the selected versions together using one configured DSH model turn.
 * @param versions - Saved text and review fields for each distinct target platform.
 * @param signal - Cancels the active review.
 * @returns One report per platform and a cross-version comparison, or a structured failure.
 */
export async function requestEditorialReviews(
  versions: readonly (EditorialReviewInput & { readonly platform: EditorialPlatform })[], signal: AbortSignal,
): Promise<BatchEditorialReviewResult> {
  const result = providerRecord(await request(REVIEW_POST_PATH, signal, { versions }))
  if (result?.ok !== true) return writingFailure(result?.reason)
  if (typeof result.comparison !== 'string' || !result.comparison.trim() || !Array.isArray(result.versions)
    || result.versions.length !== versions.length) return writingFailure(undefined)
  const reports = new Map<EditorialPlatform, string>()
  for (const output of result.versions) {
    const row = providerRecord(output)
    const platform = versions.find(input => input.platform === row?.platform)?.platform
    if (!platform || reports.has(platform) || typeof row?.advice !== 'string' || !row.advice.trim()) return writingFailure(undefined)
    reports.set(platform, row.advice)
  }
  return { ok: true, comparison: result.comparison, versions: [...reports].map(([platform, advice]) => ({ platform, advice })) }
}

/** Apply one plugin-owned account, content, or skill-launch mutation.
 * @param action - Validated by the Host before persistence.
 * @param signal - Cancellation for this request.
 * @returns Updated complete workspace snapshot.
 */
export async function changeSocialWorkspace(action: Readonly<Record<string, unknown>>, signal: AbortSignal): Promise<WorkspaceResult> {
  return readWorkspace(await request(WORKSPACE_PATH, signal, action))
}

/** Generate or edit one image through the Host's existing image plugin.
 * @param input - Prompt, aspect ratio, idempotency key, and optional Data URL reference.
 * @param signal - Cancellation for this generation.
 * @returns Its persisted generation record after settlement.
 */
export async function generateSocialImage(input: {
  readonly prompt: string
  readonly aspectRatio: string
  readonly requestId: string
  readonly reference?: string | undefined
}, signal: AbortSignal): Promise<ImageGenerationResult> {
  const payload = await request(IMAGE_PATH, signal, input)
  const result = providerRecord(payload)
  if (result?.ok === true && workspaceRow(result.generation, 'image')) {
    return { ok: true, generation: result.generation as ImageGeneration }
  }
  return readFailure(payload)
}

/** Build the authenticated URL for one saved generated image.
 * @param id - Durable generation ID.
 * @returns Same-origin image URL.
 */
export function socialImageUrl(id: ImageGenerationId): string {
  const url = new URL(IMAGE_PATH.slice(1), document.baseURI)
  url.searchParams.set('id', id)
  return url.href
}
