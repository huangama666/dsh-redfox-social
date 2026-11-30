/** Observe submission from an official editor explicitly opened for one saved draft. */
import { randomUUID } from 'node:crypto'
import type { Frame, Page, Request as BrowserRequest, Response as BrowserResponse } from 'playwright-core'
import { applyBilibiliOriginalDeclaration } from './bilibili-defaults.ts'
import { bilibiliReviewProblem, inspectBilibiliBatchReview, inspectBilibiliReview, watchBilibiliSubmission } from './bilibili-handoff.ts'
import { isReviewedXhsRequest, readXhsNoteReceipt } from './domestic-submission.ts'
import {
  bilibiliBatchSettings, publicationHandoffContent, publicationHandoffPlatforms, editorialObject, isPublicationHandoffUrl, isEditorialId, readBilibiliReview, sameBilibiliSettings,
  type BilibiliReview, type EditorialPost, type EditorialPostId, type PublicationHandoffPlatform, type PublicationHandoffResult, type PostVariant,
} from './editorial-contract.ts'
import { saveEditorialAcceptance, saveEditorialReceipt } from './editorial-publication.ts'
import type { createEditorialStore } from './editorial-store.ts'
import { blocksSensitivePublication } from './publication-guard.ts'
import { isAcceptedSubmissionId, isPublicationRetryId, type ComposerDraft, type PublicationRetryId } from './platform-account-contract.ts'
import type { createPlatformAccounts } from './platform-accounts.ts'

type Observation = 'rejected' | 'closed' | { readonly url: string } | { readonly id: string }
type Active = {
  readonly snapshot: string
  readonly accountId: PostVariant['accountId']
  readonly retryId?: PublicationRetryId
  result: PublicationHandoffResult
  page?: Page
  biliReview?: { readonly token: string; readonly settings: BilibiliReview; readonly revision: number; readonly batch: boolean }
  reviewing?: true
  confirming?: true
}

type ArticlePlatform = Exclude<PublicationHandoffPlatform, 'bilibili'>

function editorId(platform: ArticlePlatform, url: URL): string | undefined {
  if (platform === 'juejin' && url.origin === 'https://juejin.cn') {
    if (url.pathname === '/editor/drafts/new') return ''
    return /^\/editor\/drafts\/([1-9][0-9]{0,31})$/.exec(url.pathname)?.[1]
  }
  if (platform === 'zhihu' && url.origin === 'https://zhuanlan.zhihu.com') {
    if (url.pathname === '/write') return ''
    return /^\/p\/([1-9][0-9]{0,31})\/edit$/.exec(url.pathname)?.[1]
  }
  if (platform === 'xiaohongshu' && url.origin === 'https://creator.xiaohongshu.com' && /^\/publish\/publish\/?$/.test(url.pathname)) return ''
}

function decimalId(value: unknown): string | undefined {
  const id = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value
  if (typeof id === 'string' && /^[1-9][0-9]{0,31}$/.test(id)) return id
}

function watchArticle(
  page: Page, platform: ArticlePlatform, draft: ComposerDraft, timeout: number, lifetime: AbortSignal,
  done: (outcome: Observation) => void,
): void {
  if (lifetime.aborted) return
  let active = true
  let editor = editorId(platform, new URL(page.url()))
  if (editor === undefined) {
    done('closed')
    return
  }
  let leftEditor = false
  const submitted = new WeakSet<BrowserRequest>()
  let trackedRequests = 0
  let reading = false

  function cleanup(): void {
    active = false
    lifetime.removeEventListener('abort', cleanup)
    page.off('request', onRequest)
    page.off('response', onResponse)
    page.off('requestfailed', onRequestFailed)
    page.off('framenavigated', onFrame)
    page.off('close', onClose)
  }

  function finish(outcome: Observation): void {
    if (!active) return
    if (outcome !== 'rejected') cleanup()
    done(outcome)
  }

  function onClose(): void {
    leftEditor = true
    if (trackedRequests === 0 && !reading) finish('closed')
  }

  function onRequest(request: BrowserRequest): void {
    if (leftEditor || platform === 'zhihu' || request.method() !== 'POST') return
    const current = editorId(platform, new URL(page.url()))
    if (current === undefined || (editor !== '' && current !== editor)) return
    if (platform === 'xiaohongshu') {
      if (!isReviewedXhsRequest(page, request, draft)) return
    } else {
      const target = new URL(request.url())
      if (target.origin !== 'https://api.juejin.cn' || target.pathname !== '/content_api/v1/article/publish') return
      try {
        const fields = editorialObject(request.postDataJSON())
        const draftId = decimalId(fields?.draft_id)
        if (draftId !== undefined && current !== '' && draftId !== current) return
      } catch (error) {
        if (!(error instanceof Error)) throw error
        return
      }
    }
    submitted.add(request)
    trackedRequests += 1
  }

  function settleRequest(request: BrowserRequest): void {
    if (!submitted.delete(request)) return
    trackedRequests -= 1
    if (trackedRequests === 0 && leftEditor && !reading) finish('closed')
  }

  function onRequestFailed(request: BrowserRequest): void {
    settleRequest(request)
  }

  function onResponse(response: BrowserResponse): void {
    const request = response.request()
    if (!submitted.has(request)) return
    void (async () => {
      try {
        if (!response.ok()) return
        if (platform === 'xiaohongshu') {
          const received = await readXhsNoteReceipt(response)
          if (received) finish({ id: received.id })
          return
        }
        const body = editorialObject(await response.json())
        if (typeof body?.err_no === 'number' && body.err_no !== 0) {
          finish('rejected')
          return
        }
        const id = body?.err_no === 0 ? decimalId(editorialObject(body.data)?.article_id) : undefined
        if (id) finish({ url: 'https://juejin.cn/post/' + id })
      } catch (error) {
        if (!(error instanceof Error)) finish('closed')
      } finally {
        settleRequest(request)
      }
    })()
  }

  function onFrame(frame: Frame): void {
    if (frame !== page.mainFrame() || !active) return
    const target = new URL(frame.url())
    const current = editorId(platform, target)
    if (current !== undefined && !leftEditor && (!editor || current === editor)) {
      if (current) editor = current
      return
    }
    leftEditor = true
    const url = target.origin + target.pathname
    if (platform !== 'zhihu' || !isPublicationHandoffUrl(platform, url) || (editor && target.pathname !== '/p/' + editor)) {
      if (!trackedRequests && !reading) finish('closed')
      return
    }
    if (reading) return
    reading = true
    void (async () => {
      try {
        const heading = page.getByRole('heading', { name: draft.title, exact: true, level: 1 }).filter({ visible: true })
        await heading.waitFor({ state: 'visible', timeout })
        const currentUrl = new URL(page.url())
        if (currentUrl.origin + currentUrl.pathname === url) finish({ url })
      } catch (error) {
        if (!(error instanceof Error)) finish('closed')
      } finally {
        reading = false
        if (active) finish('closed')
      }
    })()
  }

  page.on('request', onRequest)
  page.on('response', onResponse)
  page.on('requestfailed', onRequestFailed)
  page.on('framenavigated', onFrame)
  page.on('close', onClose)
  lifetime.addEventListener('abort', cleanup, { once: true })
}

function reply(result: PublicationHandoffResult): Response {
  return Response.json(result, { status: result.state === 'blocked' ? 409 : 200, headers: { 'cache-control': 'no-store' } })
}

/** Create the owner-only route for opening and tracking official publication handoffs.
 * @param editorial - Profile-local saved drafts.
 * @param browser - Dedicated account browser that prepares the official editor.
 * @param timeout - Readback deadline after an observed article navigation.
 * @param lifetime - Ends when the plugin stops accepting browser and storage work.
 * @param uploadTimeout - Deadline for a Bilibili batch's native release control to become ready.
 * @param recordObservation - Retain safe terminal outcomes observed in the official editor.
 * @returns Handler for opening and reading drafts, and the active review check for direct submissions.
 */
export function createPublicationHandoff(
  editorial: ReturnType<typeof createEditorialStore>, browser: ReturnType<typeof createPlatformAccounts>,
  timeout: number, lifetime: AbortSignal, uploadTimeout = timeout,
  recordObservation?: (id: EditorialPostId, platform: PublicationHandoffPlatform, revision: number, outcome: PublicationHandoffResult) => void,
): {
  fetch(request: Request): Promise<Response>
  blocksDirect(postId: string, platform: string): boolean
} {
  const active = new Map<string, Active>()
  async function fetch(request: Request): Promise<Response> {
    const input = editorialObject(await request.json().catch(() => undefined))
    const platform = publicationHandoffPlatforms.find(item => item === input?.platform)
    const biliAction = input?.action === 'review' || input?.action === 'confirm'
    if (!input || !platform || !isEditorialId(input.postId)
      || (input.action !== 'open' && input.action !== 'status' && (!biliAction || platform !== 'bilibili'))
      || typeof input.revision !== 'number' || !Number.isSafeInteger(input.revision)) {
      return reply({ state: 'blocked', reason: 'invalid' })
    }
    const batch = input.batchSettings === undefined ? undefined : readBilibiliReview(input.batchSettings)
    if (input.batchSettings !== undefined && (!batch || platform !== 'bilibili' || input.action !== 'review' || input.confirmed !== true)) {
      return reply({ state: 'blocked', reason: 'invalid' })
    }
    const retryId = isPublicationRetryId(input.retryId) ? input.retryId : undefined
    if (input.retryId !== undefined && (!retryId || platform !== 'bilibili' || input.action !== 'open' || input.confirmed !== true)) {
      return reply({ state: 'blocked', reason: 'invalid' })
    }
    const signal = AbortSignal.any([request.signal, lifetime])
    if (signal.aborted) return reply({ state: 'blocked', reason: 'unavailable' })
    const post = editorial.snapshot().posts.find(item => item.id === input.postId)
    const variant = post?.variants.find(item => item.platform === platform)
    if (!post || !variant) return reply({ state: 'blocked', reason: 'invalid' })
    if (variant.publication.state === 'published' && isPublicationHandoffUrl(platform, variant.publication.url)) {
      return reply({ state: 'published', url: variant.publication.url, saved: true })
    }
    if (platform === 'bilibili' && (variant.publication.state === 'submitted' || variant.publication.state === 'reviewing'
      || variant.publication.state === 'rejected') && variant.publication.bilibiliId) {
      return reply({ state: 'accepted', id: variant.publication.bilibiliId, saved: true })
    }
    if (platform === 'xiaohongshu' && variant.publication.state === 'submitted'
      && isAcceptedSubmissionId(platform, variant.publication.creatorPostId)) {
      return reply({ state: 'accepted', id: variant.publication.creatorPostId, saved: true })
    }
    if (post.revision !== input.revision) return reply({ state: 'blocked', reason: 'conflict' })
    const content = publicationHandoffContent(post, platform)
    if (!content) return reply({ state: 'blocked', reason: 'invalid' })
    if (batch && !sameBilibiliSettings(batch, bilibiliBatchSettings(content.draft.topics ?? []))) {
      return reply({ state: 'blocked', reason: 'conflict' })
    }
    if ((input.action === 'open' || input.action === 'confirm' || batch) && blocksSensitivePublication(content.draft)) {
      return reply({ state: 'blocked', reason: 'sensitiveContent' })
    }
    const key = platform + ':' + post.id
    const existing = active.get(key)
    const priorOutcome = existing?.result
    if (priorOutcome?.state === 'published' || priorOutcome?.state === 'accepted') return reply(priorOutcome)
    const newRetry = retryId !== undefined && existing?.retryId !== retryId
    if (newRetry && (existing?.reviewing || existing?.confirming)) return reply({ state: 'blocked', reason: 'busy' })
    if (platform === 'bilibili' && (!existing?.page || newRetry)) {
      const prior = await browser.readBilibiliAttempt(post.id, content.draft, retryId)
      if (prior?.state === 'accepted') return reply({ state: 'accepted', id: prior.id,
        saved: !signal.aborted && saveEditorialAcceptance(editorial, post.id, platform, variant.accountId,
          current => publicationHandoffContent(current, platform)?.snapshot === content.snapshot, prior.id) })
      if (prior?.state === 'rejected') return reply({ state: 'rejected', code: prior.code, retryId: prior.retryId })
      if (prior?.state === 'uncertain') return reply({ state: 'uncertain', reason: prior.reason })
      if (prior?.state === 'blocked') return reply({ state: 'blocked', reason: prior.reason })
    }
    if (!newRetry && existing && existing.page && !existing.page.isClosed()) {
      if (existing.snapshot !== content.snapshot || existing.accountId !== variant.accountId) {
        return reply({ state: 'blocked', reason: 'conflict' })
      }
      if (input.action === 'open') await existing.page.bringToFront()
      if (platform === 'bilibili' && biliAction) {
        if (existing.reviewing || existing.confirming || existing.result.state === 'uncertain') return reply(existing.result)
        if (input.action === 'review') {
          const page = existing.page
          const current = (): boolean => {
            if (signal.aborted || page.isClosed() || active.get(key) !== existing || existing.page !== page) return false
            return editorial.snapshot().posts.find(item => item.id === post.id)?.revision === post.revision
          }
          if (batch && existing.result.state !== 'waiting') return reply(existing.result)
          delete existing.biliReview
          existing.reviewing = true
          try {
            if (batch) {
              await applyBilibiliOriginalDeclaration(page, timeout, current).catch(error => {
                if (!(error instanceof Error)) throw error
              })
            }
            if (!current()) return reply({ state: 'blocked', reason: 'conflict' })
            const settings = await (batch ? inspectBilibiliBatchReview(page, content.draft, batch, uploadTimeout, signal)
              : inspectBilibiliReview(page, content.draft)).catch(error => {
              if (!(error instanceof Error)) throw error
              return undefined
            })
            if (!current()) return reply({ state: 'blocked', reason: 'conflict' })
            if (!settings || (batch && !sameBilibiliSettings(settings, batch))) {
              await page.bringToFront()
              const reason = await bilibiliReviewProblem(page, content.draft, batch)
              return reply({ state: 'blocked', reason })
            }
            const token = randomUUID()
            existing.biliReview = { token, settings, revision: post.revision, batch: batch !== undefined }
            return Response.json({ state: 'reviewed', token, settings }, { headers: { 'cache-control': 'no-store' } })
          } finally {
            delete existing.reviewing
          }
        }
        const review = existing.biliReview
        if (!review || input.confirmed !== true || input.token !== review.token || review.revision !== post.revision) {
          return reply({ state: 'blocked', reason: 'conflict' })
        }
        delete existing.biliReview
        existing.confirming = true
        try {
          const outcome = await browser.submitBilibiliHandoff(existing.page, post.id, content.draft, review.settings, signal, review.batch, existing.retryId)
          if (outcome.state === 'accepted') {
            let saved = false
            try {
              saved = !lifetime.aborted && saveEditorialAcceptance(editorial, post.id, platform, variant.accountId,
                current => publicationHandoffContent(current, platform)?.snapshot === content.snapshot, outcome.id)
            } catch (error) {
              if (!(error instanceof Error)) throw error
            }
            existing.result = { state: 'accepted', id: outcome.id, saved }
            delete existing.page
            if (saved && active.get(key) === existing) active.delete(key)
          } else if (outcome.state === 'uncertain' && existing.result.state !== 'accepted') {
            existing.result = { state: 'uncertain', reason: outcome.reason }
          } else if (outcome.state === 'rejected' && existing.result.state !== 'accepted') {
            existing.result = { state: 'rejected', code: outcome.code, retryId: outcome.retryId }
          } else if (outcome.state === 'blocked' && existing.result.state !== 'accepted') {
            return reply({ state: 'blocked', reason: outcome.reason === 'invalid' ? 'conflict' : outcome.reason })
          }
          return reply(existing.result)
        } finally {
          delete existing.confirming
        }
      }
      return reply(existing.result)
    }
    if (biliAction) return reply({ state: 'blocked', reason: 'unavailable' })
    if (input.action === 'status') return reply(existing?.result ?? { state: 'idle' })
    if (variant.publication.state === 'submitted' || variant.publication.state === 'reviewing') {
      return reply({ state: 'blocked', reason: 'conflict' })
    }
    const handoff: Active = { snapshot: content.snapshot, accountId: variant.accountId, result: { state: 'waiting' },
      ...(retryId && { retryId }) }
    const prepared = await browser.prepareHandoff(platform, post.id, content.draft, signal, page => {
      handoff.page = page
      active.set(key, handoff)
      const record = (outcome: Observation): void => {
        if (lifetime.aborted || active.get(key) !== handoff || (platform === 'bilibili' && handoff.confirming)) return
        if (typeof outcome === 'string') {
          handoff.result = { state: outcome }
          recordObservation?.(post.id, platform, post.revision, handoff.result)
          if (outcome === 'closed') delete handoff.page
          return
        }
        const same = (current: EditorialPost) => publicationHandoffContent(current, platform)?.snapshot === handoff.snapshot
        let result: PublicationHandoffResult
        try {
          if ('id' in outcome) {
            if (platform !== 'bilibili' && platform !== 'xiaohongshu') return
            const saved = saveEditorialAcceptance(editorial, post.id, platform, handoff.accountId, same, outcome.id)
            result = { state: 'accepted', id: outcome.id, saved }
          } else {
            const saved = saveEditorialReceipt(editorial, post.id, platform, handoff.accountId, same, outcome.url)
            result = { state: 'published', url: outcome.url, saved }
          }
        } catch (error) {
          if (!(error instanceof Error)) throw error
          result = 'id' in outcome ? { state: 'accepted', id: outcome.id, saved: false }
            : { state: 'published', url: outcome.url, saved: false }
        }
        handoff.result = result
        recordObservation?.(post.id, platform, post.revision, result)
        delete handoff.page
        if (result.saved) active.delete(key)
      }
      if (platform === 'bilibili') watchBilibiliSubmission(page, content.draft, lifetime, record)
      else watchArticle(page, platform, content.draft, timeout, lifetime, record)
    }, retryId)
    return reply(prepared.prepared ? handoff.result : { state: 'blocked', reason: prepared.reason })
  }
  return {
    fetch,
    blocksDirect(postId, platform) {
      const handoff = active.get(platform + ':' + postId)
      return handoff?.result.state === 'published' || handoff?.result.state === 'accepted'
        || (handoff?.page !== undefined && !handoff.page.isClosed())
    },
  }
}
