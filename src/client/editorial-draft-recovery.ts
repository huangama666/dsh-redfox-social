/** Browser recovery for one working publication draft in the active DSH profile. */
import {
  editorialLimits, editorialObject, editorialPlatforms, isEditorialId, readPostFields,
  type EditorialIdea, type EditorialPlatform, type EditorialPost, type EditorialSnapshot, type PostFields, type PostVariant,
} from '../editorial-contract.ts'

/** A draft with media input retained in its original multiline form. */
export type PostDraft = Omit<PostFields, 'media'> & { readonly stored?: EditorialPost; readonly mediaText: string }

type EditableVariant = Omit<PostVariant, 'publication' | 'platformDraft'>
type WorkingFields = Omit<PostDraft, 'stored' | 'variants'> & { readonly variants: readonly EditableVariant[] }
type RecoveryEntry = {
  readonly base?: { readonly id: string; readonly revision: number }
  readonly platform?: EditorialPlatform
  readonly edits?: WorkingFields
}
type RestoredDraft = { readonly draft: PostDraft; readonly platform: EditorialPlatform | undefined; readonly kind: 'saved' | 'edits' | 'copy' }

const draftBytes = 2_000_000
const key = (scope: string): string => `dsh.redfox-social.working-post.v1.${scope}`

/** Prepare editable values around a saved post or a newly selected idea.
 * @param stored - Saved post to edit, if one exists.
 * @param origin - Idea to develop into a new draft.
 * @returns Editor inputs and the saved revision they came from.
 */
export function createPostDraft(stored?: EditorialPost, origin?: EditorialIdea): PostDraft {
  return {
    ...(stored && { stored }),
    title: stored?.title ?? origin?.title ?? '',
    body: stored?.body ?? origin?.notes ?? '',
    ...(stored?.topics?.length && { topics: stored.topics }),
    mediaText: stored?.media.join('\n') ?? '',
    mediaAssets: stored?.mediaAssets ?? [],
    ideaId: stored?.ideaId ?? origin?.id ?? '',
    variants: stored?.variants ?? [],
  }
}

function workingFields(post: PostDraft): WorkingFields {
  const { title, body, topics, mediaText, mediaAssets, ideaId } = post
  const variants = post.variants.map(({ publication: _publication, platformDraft: _receipt, ...fields }) => fields)
  return { title, body, ...(topics?.length && { topics }), mediaText, mediaAssets, ideaId, variants }
}

function readWorkingFields(value: unknown): WorkingFields | undefined {
  const edit = editorialObject(value)
  if (!edit || typeof edit.title !== 'string' || typeof edit.body !== 'string' || typeof edit.mediaText !== 'string'
    || edit.title.length > editorialLimits.title || edit.mediaText.length > (editorialLimits.link + 1) * editorialLimits.media
    || !Array.isArray(edit.variants) || edit.variants.length > editorialPlatforms.length) return
  const rawVariants = edit.variants.map(editorialObject)
  if (!rawVariants.every(variant => variant !== undefined && typeof variant.title === 'string' && typeof variant.body === 'string'
    && variant.title.length <= editorialLimits.title)) return
  const valid = readPostFields({ ...edit, title: 'recovery', body: '', media: [],
    variants: rawVariants.map(variant => ({ ...variant, title: '', body: '', publication: { state: 'draft' } })) })
  if (!valid) return
  const variants = valid.variants.map(({ publication: _publication, platformDraft: _receipt, ...variant }, index) => ({
    ...variant, title: String(rawVariants[index]!.title), body: String(rawVariants[index]!.body),
  }))
  return { title: edit.title, body: edit.body, ...(valid.topics?.length && { topics: valid.topics }),
    mediaText: edit.mediaText, mediaAssets: valid.mediaAssets, ideaId: valid.ideaId, variants }
}

function parseRecovery(raw: string): RecoveryEntry | undefined {
  if (raw.length > draftBytes) return
  const row = editorialObject(JSON.parse(raw))
  if (!row) return
  let base: RecoveryEntry['base']
  if (row.base !== undefined) {
    const stored = editorialObject(row.base)
    if (!isEditorialId(stored?.id) || typeof stored?.revision !== 'number' || !Number.isSafeInteger(stored.revision) || stored.revision <= 0) return
    base = { id: stored.id, revision: stored.revision }
  }
  const edits = row.edits === undefined ? undefined : readWorkingFields(row.edits)
  if ((row.edits !== undefined && !edits) || (!base && !edits)) return
  const platform = editorialPlatforms.find(value => value === row.platform)
  return { ...(base && { base }), ...(platform && { platform }), ...(edits && { edits }) }
}

function readRecovery(scope: string): RecoveryEntry | undefined {
  for (const area of ['sessionStorage', 'localStorage'] as const) {
    try {
      const raw = window[area].getItem(key(scope))
      const recovered = raw ? parseRecovery(raw) : undefined
      if (recovered) return recovered
    } catch (error) {
      if (!(error instanceof Error)) throw error
    }
  }
}

/** Restore the browser editor against the authoritative profile revision.
 * @param scope - Profile-specific storage scope returned by the Host.
 * @param snapshot - Current saved publication and idea records.
 * @returns The previous editor selection and any uncommitted edits.
 */
export function restoreWorkingDraft(scope: string, snapshot: EditorialSnapshot): RestoredDraft | undefined {
  const entry = readRecovery(scope)
  if (!entry) return
  const stored = snapshot.posts.find(post => post.id === entry.base?.id)
  if (!entry.edits) {
    if (stored) return { draft: createPostDraft(stored), platform: entry.platform ?? stored.variants[0]?.platform, kind: 'saved' }
    return
  }
  const unchanged = stored !== undefined && stored.revision === entry.base?.revision
  const fields = entry.edits
  const variants: PostVariant[] = fields.variants.map(variant => {
    const saved = unchanged ? stored.variants.find(item => item.platform === variant.platform) : undefined
    return { ...variant, publication: saved?.publication ?? { state: 'draft' },
      ...(saved?.platformDraft && { platformDraft: saved.platformDraft }) }
  })
  return {
    draft: { ...fields, variants, ideaId: snapshot.ideas.some(idea => idea.id === fields.ideaId) ? fields.ideaId : '',
      ...(unchanged && { stored }) },
    platform: variants.find(variant => variant.platform === entry.platform)?.platform ?? variants[0]?.platform,
    kind: entry.base && !unchanged ? 'copy' : 'edits',
  }
}

/** Save the working fields separately from the stored publication and all platform receipts.
 * @param scope - Profile-specific storage scope returned by the Host.
 * @param draft - The currently open editor, or undefined after removing it.
 * @param platform - Selected platform version.
 * @returns Whether the current browser cache was written.
 */
export function cacheWorkingDraft(scope: string, draft: PostDraft | undefined, platform: EditorialPlatform | undefined): boolean {
  const stored = draft?.stored
  const fields = draft && workingFields(draft)
  const previous = workingFields(createPostDraft(stored))
  const changed = fields !== undefined && JSON.stringify(fields) !== JSON.stringify(previous)
  const serialized = stored || changed ? JSON.stringify({
    ...(stored && { base: { id: stored.id, revision: stored.revision } }), ...(platform && { platform }),
    ...(changed && { edits: fields }),
  } satisfies RecoveryEntry) : undefined
  if (serialized !== undefined && serialized.length > draftBytes) return false

  let cached = false
  for (const area of ['sessionStorage', 'localStorage'] as const) {
    try {
      if (serialized === undefined) window[area].removeItem(key(scope))
      else window[area].setItem(key(scope), serialized)
      if (area === 'localStorage') cached = true
    } catch (error) {
      if (!(error instanceof Error)) throw error
    }
  }
  return cached
}
