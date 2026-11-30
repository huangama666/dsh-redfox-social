/** The authenticated workbench Host owns RedFox credentials and provider calls. */
import { createHash } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-app-boot'
import type {} from '@deepseek-ai/dsh-client-connection'
import { credentialKey } from '@deepseek-ai/dsh-credentials'
import type {} from '@deepseek-ai/dsh-skill'
import z from '@deepseek-ai/schemastery'
import { readArchive, writeArchive } from './archive.ts'
import { adaptPosts, analyzePost, reviewPost } from './creation-workbench.ts'
import { createPublicationHandoff } from './publication-handoff.ts'
import { createPublicationDiagnostics } from './publication-diagnostics.ts'
import {
  EDITORIAL_HANDOFF_PATH, EDITORIAL_PATH, EDITORIAL_SUBMIT_PATHS, EDITORIAL_PLATFORM_DRAFT_PATHS, isEditorialId, type EditorialResult,
} from './editorial-contract.ts'
import { savePlatformEditorialDraft } from './editorial-platform-draft.ts'
import { publishEditorial } from './editorial-publication.ts'
import { createEditorialStore } from './editorial-store.ts'
import { createHistory } from './history.ts'
import { generateWorkspaceImage, readWorkspaceImage } from './image-workspace.ts'
import { manualPublicationResponse } from './manual-publication.ts'
import { MANUAL_PUBLICATION_PATH } from './manual-publication-contract.ts'
import { CREATOR_DATA_PATH } from './creator-data-contract.ts'
import { creatorDataRoute } from './creator-data-route.ts'
import { directPublishPlatforms, PLATFORM_ACCOUNTS_PATH, PLATFORM_PASSWORDS_PATH } from './platform-account-contract.ts'
import { createPlatformAccounts } from './platform-accounts.ts'
import { platformPasswordRoute } from './platform-passwords.ts'
import { requestRedfox } from './provider.ts'
import { createPublicTrendReader } from './public-trend-feed.ts'
import { homeTrendPlatforms, PUBLIC_TRENDS_PATH, publicTrendPlatforms } from './public-trends.ts'
import { resolveQuery, type ResolvedQuery } from './query.ts'
import { createRadarFeedReader } from './radar-feed-reader.ts'
import { parseRadarMutation, RADAR_FEEDS_PATH, RADAR_SOURCES_PATH } from './radar-sources.ts'
import { createSocialSkillBundle } from './skill-provider.ts'
import { STUDIO_PATH, STUDIO_UPLOAD_PATH } from './studio-contract.ts'
import { studioResponse, type StudioArchiveHandler } from './studio-routes.ts'
import { createStudioStore } from './studio-store.ts'
import { archiveStudioWorkspaceFile } from './studio-workspace-archive.ts'
import { checkedTasks, submittedTasks } from './task-catalog.ts'
import { readWorkspace, writeWorkspace } from './workspace-actions.ts'
import { createWorkspaceStore } from './workspace-store.ts'
import {
  ADAPT_POST_PATH, ADAPT_POSTS_PATH, ARCHIVE_PATH, BREAKDOWN_PATH, IMAGE_PATH, QUERY_PATH, REVIEW_POST_PATH, SETTINGS_PATH, WORKSPACE_PATH,
  type ArchiveResult, type Failure,
  type ImageGenerationResult, type KeyStatus, type QueryResult, type SavedTask, type SettingsResult, type WorkspaceResult,
} from './wire.ts'

/** Cordis plugin ID. */
export const name = 'redfox-social'

/** Host services used for owner access and secret storage. */
export const inject = ['connection', 'credentials', 'profileContext', 'skills']

/** Upstream request deadline and maximum provider response size. */
export interface Config {
  /** Allow writes and form preparation in signed-in creator browsers. */
  automaticPublishing?: boolean
  /** Deadline for one provider request including body consumption. */
  timeoutMs: number
  /** Deadline for one multi-platform writing turn. */
  writingBatchTimeoutMs: number
  /** Allow public trend sources to load when the owner opens the workbench. */
  publicTrendsEnabled: boolean
  /** Bound one connection and response read from a public ranking source. */
  publicTrendTimeoutMs: number
  /** Reuse a public ranking without fetching on page open for this long. */
  publicTrendCacheMs: number
  /** Keep a previously read ranking available through provider outages. */
  publicTrendStaleMs: number
  /** Time allowed for a creator site to process an uploaded video. */
  creatorUploadTimeoutMs: number
  /** Maximum provider JSON body size in UTF-8 bytes. */
  maxResponseBytes: number
  /** Earliest automatic check and base delay between task checks. */
  taskPollIntervalMs: number
  /** Upper bound on automatic retry delay. */
  taskPollMaxDelayMs: number
  /** Maximum automatic checks for one accepted provider task. */
  taskPollMaxChecks: number
}

/** Deployment controls validated by the Loader. */
export const Config = z.object({
  automaticPublishing: z.boolean().default(true),
  timeoutMs: z.number().min(1000).max(120_000).step(1).default(25_000),
  writingBatchTimeoutMs: z.number().min(1_000).max(600_000).step(1).default(120_000),
  publicTrendsEnabled: z.boolean().default(true),
  publicTrendTimeoutMs: z.number().min(1_000).max(20_000).step(1).default(5_000),
  publicTrendCacheMs: z.number().min(60_000).max(3_600_000).step(1).default(300_000),
  publicTrendStaleMs: z.number().min(3_600_000).max(86_400_000).step(1).default(21_600_000),
  creatorUploadTimeoutMs: z.number().min(1_000).max(600_000).step(1).default(180_000),
  maxResponseBytes: z.number().min(65_536).max(16 * 1024 * 1024).step(1).default(4 * 1024 * 1024),
  taskPollIntervalMs: z.number().min(1_000).max(300_000).step(1).default(15_000),
  taskPollMaxDelayMs: z.number().min(1_000).max(3_600_000).step(1).default(300_000),
  taskPollMaxChecks: z.number().min(1).max(1_000).step(1).default(48),
})

const keyId = credentialKey('redfox-social', 'redfox')
const validKey = /^[A-Za-z][A-Za-z0-9_-]{15,511}$/
const storageError: Failure = { ok: false, reason: 'storage' }

function json(value: QueryResult | SettingsResult | ArchiveResult | WorkspaceResult | ImageGenerationResult, status = 200): Response {
  return Response.json(value, { status, headers: { 'cache-control': 'no-store' } })
}

/** Mount owner-only routes for querying, history, task checks, and credential management.
 * @param ctx - Cordis Host realm that owns route registration and saved credentials.
 * @param config - Validated upstream bounds.
 */
export function apply(ctx: Context, config: Config): void {
  const credentials = ctx.credentials
  const history = createHistory(ctx.profileContext.dir)
  const workspace = createWorkspaceStore(ctx.profileContext.dir)
  const editorial = createEditorialStore(ctx.profileContext.dir)
  const publicationDiagnostics = createPublicationDiagnostics(ctx.profileContext.dir, () => ctx.logger.warn('RedFox publication history could not be saved'))
  const draftStorageScope = createHash('sha256').update('redfox-social:editorial-draft\0').update(ctx.profileContext.dir).digest('hex')
  const studio = createStudioStore(ctx.profileContext.dir)
  const automaticPublishing = config.automaticPublishing !== false
  const platformAccounts = createPlatformAccounts(ctx.profileContext.dir, {
    timeoutMs: config.timeoutMs,
    uploadTimeoutMs: config.creatorUploadTimeoutMs,
    allowPublishing: automaticPublishing,
    readAsset: id => studio.artifact(id),
    report: (reason, platform) => ctx.logger.warn('Creator browser operation failed (%s, %s)', reason, platform),
  })
  const skills = createSocialSkillBundle()
  ctx.skills.registerProvider(() => skills.provider)
  const lifetime = new AbortController()
  const radarFetchOptions = {
    timeoutMs: config.publicTrendTimeoutMs,
    maxResponseBytes: config.maxResponseBytes,
    cacheMs: config.publicTrendCacheMs,
    staleMs: config.publicTrendStaleMs,
  }
  const readPublicTrend = createPublicTrendReader(lifetime.signal, radarFetchOptions)
  const readRadarFeeds = createRadarFeedReader(lifetime.signal, radarFetchOptions)
  const publicationHandoff = createPublicationHandoff(editorial, platformAccounts, config.timeoutMs, lifetime.signal, config.creatorUploadTimeoutMs,
    publicationDiagnostics.observe)

  const environmentKey = (): string | undefined => {
    const key = process.env.REDFOX_API_KEY?.trim()
    return key && validKey.test(key) ? key : undefined
  }
  const status = async (): Promise<KeyStatus> => {
    const key = await credentials.readRecord(keyId)
    if (key?.kind === 'api-key' && key.key) return { source: 'saved' }
    return { source: environmentKey() ? 'environment' : 'none' }
  }

  async function activeKey(): Promise<string | Failure> {
    const record = await credentials.readRecord(keyId).then(value => ({ ok: true as const, value }), () => storageError)
    if (!record.ok) return storageError
    return (record.value?.kind === 'api-key' ? record.value.key : undefined) ?? environmentKey() ?? { ok: false, reason: 'missingKey' }
  }

  function send(query: ResolvedQuery, key: string, cancel?: AbortSignal): Promise<QueryResult> {
    const signals = [lifetime.signal, AbortSignal.timeout(config.timeoutMs)]
    if (cancel) signals.push(cancel)
    return requestRedfox(query, key, fetch, AbortSignal.any(signals), config.maxResponseBytes)
  }

  async function check(task: SavedTask, key: string | Failure): Promise<{ task?: SavedTask; result: QueryResult }> {
    const signal = lifetime.signal
    if (signal.aborted) return { result: { ok: false, reason: 'cancelled' } }
    if (task.outputRunId) {
      const saved = history.run(task.outputRunId)
      if (saved) return { task, result: { ok: true, body: saved.body, runId: saved.run.id } }
    }
    if (task.state === 'completed') return { result: { ok: false, reason: 'notFound' } }
    if (!task.providerId) return { result: { ok: false, reason: 'taskUncertain' } }
    const at = Date.now()
    if (task.visibleAt !== undefined && task.visibleAt > at) return { result: { ok: false, reason: 'taskBusy' } }
    const query = resolveQuery({
      operationId: task.resultOperationId, parameters: { taskId: task.providerId }, ...(task.parent && { parent: task.parent }),
    })
    if (!query.ok) return { result: { ok: false, reason: 'invalid' } }
    const claim = history.claim(task.id, at, at + config.timeoutMs * 2)
    if (!claim) return { result: { ok: false, reason: 'taskBusy' } }
    const result = typeof key === 'string' ? await send(query, key) : key
    if (lifetime.signal.aborted) return { result: { ok: false, reason: 'cancelled' } }
    const updated = history.finishCheck(task.id, claim, query, result, Date.now(),
      config.taskPollIntervalMs, Math.max(config.taskPollIntervalMs, config.taskPollMaxDelayMs), config.taskPollMaxChecks)
    const response: QueryResult = result.ok && updated?.outputRunId ? { ...result, runId: updated.outputRunId }
      : result.ok && updated?.reason === 'invalidResponse' ? { ok: false, reason: 'invalidResponse' } : result
    return { ...(updated && { task: updated }), result: response }
  }

  let polling = false
  async function poll(): Promise<void> {
    if (polling || lifetime.signal.aborted) return
    polling = true
    try {
      const now = Date.now()
      history.expire(now)
      const task = history.due(now)
      if (task) await check(task, await activeKey())
    } catch (error) {
      ctx.logger.warn('RedFox task polling failed: %s', error instanceof Error ? error.message : String(error))
    } finally {
      polling = false
    }
  }

  ctx.effect(() => {
    const interval = setInterval(() => { void poll() }, config.taskPollIntervalMs)
    void poll()
    return () => {
      clearInterval(interval)
      lifetime.abort()
      workspace.close()
      editorial.close()
      publicationDiagnostics.close()
      studio.close()
      history.close()
    }
  }, 'redfox-social: history and task polling')

  ctx.effect(() => () => platformAccounts.dispose(), 'redfox-social: creator browser lifecycle')
  const publicTrendSettings = () => ({ enabled: config.publicTrendsEnabled, disabled: workspace.disabledPublicTrends() })
  ctx.connection.fetch.register({
    path: PLATFORM_ACCOUNTS_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    fetch: request => platformAccounts.fetch(request),
  })
  ctx.connection.fetch.register({
    path: CREATOR_DATA_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    fetch: creatorDataRoute(platformAccounts, lifetime.signal),
  })
  ctx.connection.fetch.register({
    path: PLATFORM_PASSWORDS_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    fetch: platformPasswordRoute(credentials, platformAccounts.fillPassword),
  })
  ctx.connection.fetch.register({
    path: PUBLIC_TRENDS_PATH, methods: ['GET'], requestBody: 'buffered',
    async fetch(request) {
      const search = new URL(request.url).searchParams
      const source = search.get('source')
      const platform = publicTrendPlatforms.find(item => item === source)
      const selected = source === null ? homeTrendPlatforms : source === 'all' ? publicTrendPlatforms : platform && [platform]
      if (!selected) return json({ ok: false, reason: 'invalid' }, 400)
      try {
        const settings = publicTrendSettings()
        const refresh = search.get('refresh') === '1'
        const active = settings.enabled ? selected.filter(item => !settings.disabled.includes(item)) : []
        const groups = await Promise.all(active.map(item => readPublicTrend(item, refresh)))
        return Response.json({ ok: true, settings, groups }, { headers: { 'cache-control': 'no-store' } })
      } catch (error) {
        if (!(error instanceof Error)) throw error
        ctx.logger.warn('Could not read public trend sources: %s', error.name)
        return json(storageError, 503)
      }
    },
  })
  ctx.connection.fetch.register({
    path: RADAR_FEEDS_PATH, methods: ['GET'], requestBody: 'buffered',
    async fetch(request) {
      try {
        const refresh = new URL(request.url).searchParams.get('refresh') === '1'
        const feeds = await readRadarFeeds(workspace.radarFeeds(), refresh)
        return Response.json({ ok: true, feeds }, { headers: { 'cache-control': 'no-store' } })
      } catch (error) {
        if (!(error instanceof Error)) throw error
        ctx.logger.warn('Could not read radar subscriptions: %s', error.name)
        return json(storageError, 503)
      }
    },
  })
  ctx.connection.fetch.register({
    path: RADAR_SOURCES_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    async fetch(request) {
      try {
        if (request.method === 'POST') {
          const action = parseRadarMutation(await request.json().catch(() => undefined))
          if (!action) return json({ ok: false, reason: 'invalid' }, 400)
          switch (action.action) {
            case 'set-public':
              workspace.setPublicTrend(action.platform, action.enabled)
              break
            case 'save':
              if (!workspace.saveRadarSource(action)) return json({ ok: false, reason: 'invalid' }, 409)
              break
            case 'save-feed':
              if (!workspace.saveRadarFeed(action)) return json({ ok: false, reason: 'invalid' }, 409)
              break
            case 'remove':
              if (!workspace.deleteRadarSource(action.id)) return json({ ok: false, reason: 'notFound' }, 404)
              break
            case 'remove-feed':
              if (!workspace.deleteRadarFeed(action.id)) return json({ ok: false, reason: 'notFound' }, 404)
              break
            case 'set-feed':
              if (!workspace.setRadarFeed(action.id, action.enabled)) return json({ ok: false, reason: 'notFound' }, 404)
              break
          }
        }
        return Response.json({ ok: true, sources: workspace.radarSources(), feeds: workspace.radarFeeds(), publicTrends: publicTrendSettings() },
          { headers: { 'cache-control': 'no-store' } })
      } catch (error) {
        if (!(error instanceof Error)) throw error
        return json(storageError, 503)
      }
    },
  })
  const manualOnly = () => Response.json({ state: 'blocked', reason: 'disabled' },
    { status: 403, headers: { 'cache-control': 'no-store' } })
  ctx.connection.fetch.register({
    path: EDITORIAL_HANDOFF_PATH, methods: ['POST'], requestBody: 'buffered',
    fetch: request => publicationDiagnostics.track(request, 'handoff', async () => {
      if (!automaticPublishing) return manualOnly()
      try {
        return await publicationHandoff.fetch(request)
      } catch (error) {
        ctx.logger.warn('Publication handoff did not return a result: %s', error instanceof Error ? error.name : 'Error')
        return Response.json({ state: 'uncertain', reason: 'transport' }, { status: 503, headers: { 'cache-control': 'no-store' } })
      }
    }),
  })
  for (const platform of directPublishPlatforms) {
    ctx.connection.fetch.register({
      path: EDITORIAL_SUBMIT_PATHS[platform], methods: ['POST'], requestBody: 'buffered',
      fetch: request => publicationDiagnostics.track(request, 'submit', async () => {
        if (!automaticPublishing) return manualOnly()
        try {
          return await publishEditorial(request, platform, editorial, platformAccounts.submit, lifetime.signal, publicationHandoff.blocksDirect)
        } catch (error) {
          ctx.logger.warn('Platform submission did not return a result (%s, %s)', platform, error instanceof Error ? error.name : 'Error')
          return Response.json({ state: 'uncertain', reason: 'transport' }, { status: 503, headers: { 'cache-control': 'no-store' } })
        }
      }, platform),
    })
  }

  for (const platform of ['jinritoutiao', 'gongzhonghao'] as const) {
    ctx.connection.fetch.register({
      path: EDITORIAL_PLATFORM_DRAFT_PATHS[platform], methods: ['POST'], requestBody: 'buffered',
      fetch: request => publicationDiagnostics.track(request, 'draft', async () => {
        if (!automaticPublishing) return manualOnly()
        try {
          return await savePlatformEditorialDraft(request, editorial, platform, platformAccounts.savePlatformDraft, lifetime.signal)
        } catch (error) {
          ctx.logger.warn('Platform draft did not return a result (%s, %s)', platform, error instanceof Error ? error.name : 'Error')
          return Response.json({ state: 'uncertain', reason: 'transport' }, { status: 503, headers: { 'cache-control': 'no-store' } })
        }
      }, platform),
    })
  }
  ctx.connection.fetch.register({
    path: MANUAL_PUBLICATION_PATH, methods: ['GET'], requestBody: 'buffered',
    async fetch(request) {
      try {
        return manualPublicationResponse(request, editorial, studio)
      } catch (error) {
        ctx.logger.warn('Manual publication package could not be opened: %s', error instanceof Error ? error.name : 'Error')
        return Response.json({ ok: false, reason: 'unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } })
      }
    },
  })
  ctx.connection.fetch.register({
    path: EDITORIAL_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    async fetch(request) {
      let reply: EditorialResult
      try {
        const historyId = request.method === 'GET' ? new URL(request.url).searchParams.get('publicationHistory') : null
        if (historyId !== null) {
          if (!isEditorialId(historyId)) return Response.json({ ok: false, reason: 'invalid' }, { status: 400, headers: { 'cache-control': 'no-store' } })
          const post = editorial.snapshot().posts.find(post => post.id === historyId)
          return Response.json({ ok: true, history: post ? publicationDiagnostics.read(post.id) : [] }, { headers: { 'cache-control': 'no-store' } })
        }
        reply = request.method === 'GET'
          ? { ok: true, snapshot: editorial.snapshot() }
          : editorial.write(await request.json().catch(() => undefined))
      } catch (error) {
        ctx.logger.warn('Could not open the editorial workspace: %s', error instanceof Error ? error.name : 'Error')
        reply = { ok: false, reason: 'storage' }
      }
      const status = reply.ok ? 200 : reply.reason === 'conflict' ? 409 : reply.reason === 'storage' ? 503 : 400
      const result = reply.ok ? { ...reply, snapshot: { ...reply.snapshot, draftStorageScope, automaticPublishing } } : reply
      return Response.json(result, { status, headers: { 'cache-control': 'no-store' } })
    },
  })

  let archiveWorkspace: StudioArchiveHandler | undefined
  ctx.inject(['workspaceFiles', 'sessions', 'sandboxPolicy'], (scope) => {
    scope.effect(() => {
      archiveWorkspace = (action, signal) => archiveStudioWorkspaceFile(scope, studio, action, AbortSignal.any([signal, lifetime.signal]))
      return () => { archiveWorkspace = undefined }
    }, 'redfox-social: Studio WorkspaceFiles archival')
  })
  async function serveStudio(request: Request): Promise<Response> {
    try {
      return await studioResponse(studio, request, archiveWorkspace)
    } catch (error) {
      ctx.logger.warn('Could not open the content studio: %s', error instanceof Error ? error.name : 'Error')
      return Response.json({ ok: false, reason: 'storage' }, { status: 503, headers: { 'cache-control': 'no-store' } })
    }
  }
  ctx.connection.fetch.register({ path: STUDIO_PATH, methods: ['GET', 'POST'], requestBody: 'buffered', fetch: serveStudio })
  ctx.connection.fetch.register({ path: STUDIO_UPLOAD_PATH, methods: ['POST'], requestBody: 'streaming', fetch: serveStudio })

  ctx.connection.fetch.register({
    path: WORKSPACE_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    async fetch(request) {
      try {
        const query = new URL(request.url).searchParams
        if (request.method === 'GET' && query.get('view') === 'skill') {
          const instructions = await skills.detail(query.get('name') ?? '')
          return instructions === undefined
            ? json({ ok: false, reason: 'notFound' }, 404)
            : json({ ok: true, view: 'skill', instructions })
        }
        const result = request.method === 'GET'
          ? readWorkspace(query.get('view'), skills.catalog, workspace)
          : writeWorkspace(await request.json().catch(() => undefined), skills.catalog, workspace)
        return json(result, result.ok ? 200 : 400)
      } catch (error) {
        ctx.logger.warn('Social workspace operation failed: %s', error instanceof Error ? error.message : String(error))
        return json(storageError, 503)
      }
    },
  })

  ctx.connection.fetch.register({
    path: BREAKDOWN_PATH, methods: ['POST'], requestBody: 'buffered',
    fetch: request => analyzePost(ctx, request, ctx.profileContext.dir, lifetime.signal, config.timeoutMs),
  })
  ctx.connection.fetch.register({
    path: ADAPT_POST_PATH, methods: ['POST'], requestBody: 'buffered',
    fetch: request => analyzePost(ctx, request, ctx.profileContext.dir, lifetime.signal, config.timeoutMs, 'adapt'),
  })
  ctx.connection.fetch.register({
    path: ADAPT_POSTS_PATH, methods: ['POST'], requestBody: 'buffered',
    fetch: request => adaptPosts(ctx, request, ctx.profileContext.dir, lifetime.signal, config.writingBatchTimeoutMs),
  })
  ctx.connection.fetch.register({
    path: REVIEW_POST_PATH, methods: ['POST'], requestBody: 'buffered',
    fetch: request => reviewPost(ctx, request, ctx.profileContext.dir, lifetime.signal, config.timeoutMs, config.writingBatchTimeoutMs),
  })

  ctx.connection.fetch.register({
    path: IMAGE_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    async fetch(request) {
      if (request.method === 'GET') {
        try {
          const image = readWorkspaceImage(workspace, new URL(request.url).searchParams.get('id'))
          return image
            ? new Response(Uint8Array.from(image.bytes), { headers: { 'content-type': image.type, 'cache-control': 'private, max-age=3600',
              'x-content-type-options': 'nosniff' } })
            : json({ ok: false, reason: 'notFound' }, 404)
        } catch (error) {
          ctx.logger.warn('Social workspace image read failed: %s', error instanceof Error ? error.message : String(error))
          return json(storageError, 503)
        }
      }
      try {
        const input: unknown = await request.json().catch(() => undefined)
        const signal = AbortSignal.any([lifetime.signal, request.signal])
        const result = await generateWorkspaceImage(input, ctx.apiiImage, workspace, signal)
        return json(result, result.ok ? 200 : result.reason === 'invalid' ? 400 : 503)
      } catch (error) {
        ctx.logger.warn('Social workspace image generation failed: %s', error instanceof Error ? error.message : String(error))
        return json(storageError, 503)
      }
    },
  })

  ctx.connection.fetch.register({
    path: ARCHIVE_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    async fetch(request) {
      try {
        const result = request.method === 'GET'
          ? readArchive(history, new URL(request.url).searchParams)
          : await writeArchive(history, await request.json().catch(() => undefined), async (task) => {
            const refreshed = await check(task, await activeKey())
            if (refreshed.task) return { ok: true, view: 'task', task: refreshed.task }
            if (!refreshed.result.ok) return refreshed.result
            return { ok: true, view: 'task', task }
          })
        return json(result)
      } catch (error) {
        ctx.logger.warn('RedFox archive operation failed: %s', error instanceof Error ? error.message : String(error))
        return json(storageError, 503)
      }
    },
  })

  ctx.connection.fetch.register({
    path: SETTINGS_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    async fetch(request) {
      if (request.method === 'GET') {
        try {
          return json({ ok: true, ...await status() })
        } catch (error) {
          if (error instanceof Error) return json(storageError, 503)
          throw error
        }
      }
      const body: unknown = await request.json().catch(() => undefined)
      if (!(typeof body === 'object' && body !== null && 'key' in body)) return json({ ok: false, reason: 'invalid' }, 400)
      const key = typeof body.key === 'string' ? body.key.trim() : body.key
      if (key !== null && (typeof key !== 'string' || !validKey.test(key))) return json({ ok: false, reason: 'invalid' }, 400)
      try {
        if (key === null) {
          await credentials.deleteRecord(keyId)
          return json({ ok: true, source: environmentKey() ? 'environment' : 'none' })
        }
        await credentials.modifyRecord(keyId, () => Promise.resolve({ kind: 'api-key', key }))
        return json({ ok: true, source: 'saved' })
      } catch (error) {
        if (error instanceof Error) return json(storageError, 503)
        throw error
      }
    },
  })

  ctx.connection.fetch.register({
    path: QUERY_PATH, methods: ['POST'], requestBody: 'buffered',
    async fetch(request) {
      const input: unknown = await request.json().catch(() => undefined)
      const query = resolveQuery(input)
      if (!query.ok) return json({ ok: false, reason: 'invalid', fields: query.fields }, 400)
      const key = await activeKey()
      if (typeof key !== 'string') return json(key, key.reason === 'storage' ? 503 : 409)
      try {
        if (query.parent && !history.hasResult(query.parent)) return json({ ok: false, reason: 'notFound' }, 404)
        const providerId = query.parameters.taskId
        const existing = providerId && checkedTasks.has(query.operation.id) && history.taskByProvider(query.operation.id, providerId)
        if (existing) {
          const checked = await check(existing, key)
          return json(checked.result)
        }
        const at = Date.now()
        const parameters = Object.fromEntries(Object.entries(query.parameters).map(([field, value]) => [field, value.replaceAll(key, '[redacted]')]))
        const savedQuery = { ...query, parameters }
        const submitted = submittedTasks.has(query.operation.id)
        const id = history.begin(savedQuery, at, at + config.timeoutMs * 2)
        // A dispatched submission can succeed after the browser stops waiting, so keep the Host request alive.
        const result = await send(query, key, submitted ? undefined : request.signal)
        if (lifetime.signal.aborted) return json({ ok: false, reason: 'cancelled' })
        const task = history.finish(id, savedQuery, result, Date.now(), config.taskPollIntervalMs)
        return json(result.ok ? { ...result, runId: id, ...(task && { task }) } : result)
      } catch (error) {
        ctx.logger.warn('RedFox query persistence failed: %s', error instanceof Error ? error.message : String(error))
        return json(storageError, 503)
      }
    },
  })
}
