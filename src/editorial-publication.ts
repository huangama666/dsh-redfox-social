/** Submit saved editorial content through a first-party composer and commit its receipt. */
import {
  directSubmissionDraft, editorialObject, isEditorialId, sameDirectSubmission,
  type EditorialPlatform, type EditorialPost, type EditorialPostId, type EditorialSubmissionResult,
  type PostVariant, type Publication,
} from './editorial-contract.ts'
import type { createEditorialStore } from './editorial-store.ts'
import { blocksSensitivePublication } from './publication-guard.ts'
import {
  acceptsSubmissionId, isAcceptedSubmissionId, isPlatformPostUrl, isPublicationRetryId, type AcceptedSubmissionPlatform,
  type DirectPublishPlatform, type PlatformSubmissionRequest, type PlatformSubmissionResult,
} from './platform-account-contract.ts'

type EditorialStore = ReturnType<typeof createEditorialStore>

function reply(value: EditorialSubmissionResult, status = 200): Response {
  return Response.json(value, { status, headers: { 'cache-control': 'no-store' } })
}

/** Save a first-party publication only on the matching local draft and account.
 * @param store - Plugin-owned editorial store.
 * @param id - Saved post identifier.
 * @param platform - Platform that returned the receipt.
 * @param accountId - Account selection at the start of the handoff.
 * @param sameVersion - Predicate checking that the current saved content still matches.
 * @param url - Validated first-party permalink.
 * @returns Whether the permalink was already saved or committed to the current record.
 */
export function saveEditorialReceipt(
  store: EditorialStore, id: EditorialPostId, platform: EditorialPlatform, accountId: PostVariant['accountId'],
  sameVersion: (post: EditorialPost) => boolean, url: string,
): boolean {
  return saveOutcome(store, id, platform, accountId, sameVersion, { state: 'published', at: new Date().toISOString(), url })
}

/** Save a verified platform submission without implying it has passed review.
 * @param store - Plugin-owned editorial store.
 * @param id - Saved post identifier.
 * @param platform - Platform returning the acceptance.
 * @param accountId - Account selection when the draft was handed off.
 * @param sameVersion - Predicate checking the current saved text and attachments.
 * @param identifier - Validated platform submission identifier.
 * @returns Whether the receipt is attached to the matching local record.
 */
export function saveEditorialAcceptance(
  store: EditorialStore, id: EditorialPostId, platform: 'bilibili' | AcceptedSubmissionPlatform, accountId: PostVariant['accountId'],
  sameVersion: (post: EditorialPost) => boolean, identifier: string,
): boolean {
  const fields = platform === 'bilibili' ? { bilibiliId: identifier }
    : platform === 'jinritoutiao' ? { toutiaoId: identifier } : { creatorPostId: identifier }
  return saveOutcome(store, id, platform, accountId, sameVersion, { state: 'submitted', at: new Date().toISOString(), ...fields })
}

function saveOutcome(
  store: EditorialStore, id: EditorialPostId, platform: EditorialPlatform, accountId: PostVariant['accountId'],
  sameVersion: (post: EditorialPost) => boolean, publication: Extract<Publication, { state: 'published' | 'submitted' }>,
): boolean {
  const current = store.snapshot().posts.find(item => item.id === id)
  if (!current) return false
  const variant = current.variants.find(item => item.platform === platform)
  if (!variant || variant.accountId !== accountId) return false
  if (variant.publication.state === 'published') return publication.state === 'published' && variant.publication.url === publication.url
  if (publication.state === 'submitted') {
    const previous = variant.publication
    if (previous.state === 'reviewing' || previous.state === 'rejected') return false
    if (previous.state === 'submitted' && (previous.toutiaoId || previous.bilibiliId || previous.creatorPostId)) {
      return previous.toutiaoId === publication.toutiaoId && previous.bilibiliId === publication.bilibiliId
        && previous.creatorPostId === publication.creatorPostId
    }
  }
  if (!sameVersion(current)) return false
  return store.write({
    kind: 'post', action: 'save', id, revision: current.revision,
    fields: { ...current, variants: current.variants.map(item => item.platform === platform ? { ...item, publication } : item) },
  }).ok
}

/** Submit the reviewed revision once and record the platform's evidence.
 * @param request - Owner request naming a saved revision and confirming public submission.
 * @param platform - Platform bound to this owner route.
 * @param editorial - Plugin-owned post store.
 * @param submit - Browser publisher with a durable claim for the saved post.
 * @param lifetime - Ends when the plugin stops accepting work or writing records.
 * @param handoffActive - Whether the saved draft is already in the official editor for manual publication.
 * @returns A verified receipt or a safe report stating whether the outcome remains unknown.
 */
export async function publishEditorial(
  request: Request, platform: DirectPublishPlatform, editorial: EditorialStore,
  submit: (command: PlatformSubmissionRequest, signal: AbortSignal) => Promise<PlatformSubmissionResult>,
  lifetime: AbortSignal, handoffActive: (postId: EditorialPostId, platform: DirectPublishPlatform) => boolean,
): Promise<Response> {
  const input = editorialObject(await request.json().catch(() => undefined))
  if (!input || !isEditorialId(input.postId) || typeof input.revision !== 'number' || !Number.isSafeInteger(input.revision)
    || input.confirmed !== true || (input.retryId !== undefined && !isPublicationRetryId(input.retryId))) {
    return reply({ state: 'blocked', reason: 'invalid' }, 400)
  }
  const signal = AbortSignal.any([request.signal, lifetime])
  if (signal.aborted) return reply({ state: 'blocked', reason: 'offline' }, 503)
  const post = editorial.snapshot().posts.find(item => item.id === input.postId)
  const variant = post?.variants.find(item => item.platform === platform)
  if (!post || !variant) return reply({ state: 'blocked', reason: 'invalid' }, 404)
  if (variant.publication.state === 'published' && isPlatformPostUrl(platform, variant.publication.url)) {
    return reply({ state: 'published', url: variant.publication.url, saved: true })
  }
  if (variant.publication.state === 'submitted') {
    const priorId = variant.publication.toutiaoId ?? variant.publication.creatorPostId
    if (isAcceptedSubmissionId(platform, priorId)) return reply({ state: 'accepted', id: priorId, saved: true })
  }
  if (post.revision !== input.revision) return reply({ state: 'blocked', reason: 'conflict' }, 409)
  if (variant.publication.state !== 'draft' && variant.publication.state !== 'scheduled') {
    return reply({ state: 'blocked', reason: 'conflict' }, 409)
  }
  if (handoffActive(post.id, platform)) return reply({ state: 'blocked', reason: 'conflict' }, 409)
  const draft = directSubmissionDraft(post, platform)
  if (!draft) return reply({ state: 'blocked', reason: 'invalid' }, 400)
  const details = draft.juejin
  if (blocksSensitivePublication(draft, details ? [details.category, details.tag, details.summary] : [])) {
    return reply({ state: 'blocked', reason: 'sensitiveContent' }, 422)
  }

  const base = { action: 'submit', attemptId: post.id, ...(isPublicationRetryId(input.retryId) && { retryId: input.retryId }) } as const
  let command: PlatformSubmissionRequest
  if (platform === 'x') {
    command = { ...base, platform, text: [draft.title, draft.body].filter(Boolean).join('\n\n'), mediaAssets: draft.mediaAssets }
  } else if (platform === 'juejin') {
    if (!draft.juejin) return reply({ state: 'blocked', reason: 'invalid' }, 400)
    command = { ...base, platform, draft, options: draft.juejin }
  } else command = { ...base, platform, draft }
  const result = await submit(command, signal)
  if (result.state === 'accepted' && acceptsSubmissionId(platform)
    && isAcceptedSubmissionId(platform, result.id)) {
    let saved = false
    try {
      saved = !lifetime.aborted && saveEditorialAcceptance(editorial, post.id, platform, variant.accountId,
        current => sameDirectSubmission(directSubmissionDraft(current, platform), draft), result.id)
    } catch (error) {
      if (!(error instanceof Error)) throw error
    }
    return reply({ state: 'accepted', id: result.id, saved })
  }
  if (result.state === 'submitted' && isPlatformPostUrl(platform, result.url)) {
    try {
      return reply({ state: 'published', url: result.url,
        saved: !lifetime.aborted && saveEditorialReceipt(editorial, post.id, platform, variant.accountId,
          current => sameDirectSubmission(directSubmissionDraft(current, platform), draft), result.url) })
    } catch (error) {
      if (!(error instanceof Error)) throw error
      return reply({ state: 'published', url: result.url, saved: false })
    }
  }
  if (result.state === 'blocked') return reply({ state: 'blocked', reason: result.reason }, 409)
  if (result.state === 'rejected') return reply({ state: 'rejected', code: result.code, retryId: result.retryId }, 422)
  return reply({ state: 'uncertain', reason: result.state === 'uncertain' ? result.reason : 'receipt' }, 202)
}
