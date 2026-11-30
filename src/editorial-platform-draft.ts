/** Reserve a reviewed article and record its creator draft identifier. */
import {
  editorialObject, isEditorialId, platformDraftContent, type EditorialPost,
  type PlatformDraft, type PlatformDraftEditor, type PlatformDraftResult,
} from './editorial-contract.ts'
import type { createEditorialStore } from './editorial-store.ts'
import type { createPlatformAccounts } from './platform-accounts.ts'
import { blocksSensitivePublication } from './publication-guard.ts'

type Store = ReturnType<typeof createEditorialStore>
type Save = ReturnType<typeof createPlatformAccounts>['savePlatformDraft']
const conflict = { state: 'blocked', reason: 'conflict' } as const

function writeReceipt(store: Store, post: EditorialPost, platform: PlatformDraftEditor, receipt?: PlatformDraft): boolean {
  const variants = post.variants.map(variant => {
    if (variant.platform !== platform) return variant
    const { platformDraft: _previous, ...fields } = variant
    return receipt ? { ...fields, platformDraft: receipt } : fields
  })
  return store.write({ kind: 'post', action: 'save', id: post.id, revision: post.revision, fields: { ...post, variants } }).ok
}

function reply(result: PlatformDraftResult): Response {
  return Response.json(result, { status: result.state === 'blocked' ? 409 : 200, headers: { 'cache-control': 'no-store' } })
}

/** Save one selected article revision in the owner's creator draft box.
 * @param request - Owner request naming the reviewed saved post revision.
 * @param store - Profile-local editorial store.
 * @param platform - Creator draft box addressed by this route.
 * @param save - Official editor in the dedicated account browser profile.
 * @param lifetime - Plugin cancellation signal.
 * @returns Verified autosave identifier or a result that preserves the outcome if the platform cannot confirm it.
 */
export async function savePlatformEditorialDraft(
  request: Request, store: Store, platform: PlatformDraftEditor, save: Save, lifetime: AbortSignal,
): Promise<Response> {
  const input = editorialObject(await request.json().catch(() => undefined))
  if (!isEditorialId(input?.postId) || typeof input.revision !== 'number' || !Number.isSafeInteger(input.revision)) {
    return reply({ state: 'blocked', reason: 'invalid' })
  }
  const signal = AbortSignal.any([request.signal, lifetime])
  if (signal.aborted) return reply({ state: 'blocked', reason: 'unavailable' })
  const post = store.snapshot().posts.find(value => value.id === input.postId)
  const target = post?.variants.find(value => value.platform === platform)
  if (!post || !target) return reply({ state: 'blocked', reason: 'invalid' })
  if (target.platformDraft?.state === 'saved') return reply({ state: 'saved', id: target.platformDraft.id })
  if (target.platformDraft?.state === 'pending') return reply({ state: 'uncertain' })
  if (post.revision !== input.revision) return reply(conflict)
  const draft = platformDraftContent(post, platform)
  if (!draft) return reply({ state: 'blocked', reason: 'invalid' })
  if (blocksSensitivePublication(draft, [draft.wechatAuthor ?? '', draft.wechatSourceUrl ?? ''])) {
    return reply({ state: 'blocked', reason: 'sensitiveContent' })
  }
  const reservation = { state: 'pending', at: new Date().toISOString() } as const
  const result = await save(platform, draft, signal, () => !signal.aborted && writeReceipt(store, post, platform, reservation))
  if (!lifetime.aborted && result.state !== 'uncertain') {
    const current = store.snapshot().posts.find(value => value.id === post.id)
    const currentTarget = current?.variants.find(value => value.platform === platform)
    if (current && currentTarget?.platformDraft?.state === 'pending' && currentTarget.platformDraft.at === reservation.at
      && currentTarget.accountId === target.accountId) {
      writeReceipt(store, current, platform, result.state === 'saved' ? { state: 'saved', at: reservation.at, id: result.id } : undefined)
    }
  }
  return reply(result)
}
