/** Validation and mutations for plugin-owned social workspace data. */
import type { ContentItemId, ContentStage, Failure, SkillCatalogEntry, SocialAccountId, WorkspaceResult } from './wire.ts'
import type { createWorkspaceStore } from './workspace-store.ts'

type Store = ReturnType<typeof createWorkspaceStore>
type Input = Readonly<Record<string, unknown>>
const accountPlatforms = new Set([
  'douyin', 'xiaohongshu', 'gongzhonghao', 'shipinhao', 'kuaishou', 'bilibili', 'jinritoutiao', 'weibo', 'zhihu', 'x', 'juejin',
])
const contentPlatforms = new Set(['all', ...accountPlatforms])
const stages = new Set<ContentStage>(['idea', 'draft', 'scheduled', 'published'])
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu
const invalid: Failure = { ok: false, reason: 'invalid' }

function record(value: unknown): Input | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Input : undefined
}

function text(value: unknown, max: number, required = true): string | undefined {
  if (typeof value !== 'string') return required ? undefined : ''
  const trimmed = value.trim()
  if ((required && !trimmed) || trimmed.length > max) return undefined
  return trimmed
}

function optionalUrl(value: unknown): string | undefined | false {
  const raw = text(value, 2048, false)
  if (raw === undefined || !raw) return raw
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' || url.username || url.password) return false
    return url.href
  } catch {
    return false
  }
}

function snapshot(store: Store): WorkspaceResult {
  return { ok: true, view: 'snapshot', snapshot: store.snapshot() }
}

/** Read the workbench snapshot or the filtered package skill catalog.
 * @param view - Requested read view.
 * @param catalog - Package-owned skill summaries.
 * @param store - Profile-local workspace store.
 * @returns One safe browser response.
 */
export function readWorkspace(view: string | null, catalog: readonly SkillCatalogEntry[], store: Store): WorkspaceResult {
  return view === 'skills' ? { ok: true, view: 'skills', skills: catalog } : snapshot(store)
}

/** Validate and apply one browser-requested workbench mutation.
 * @param value - Parsed request body.
 * @param catalog - Skills this plugin permits the browser to launch.
 * @param store - Profile-local workspace store.
 * @returns Updated workspace state or a structured validation failure.
 */
export function writeWorkspace(value: unknown, catalog: readonly SkillCatalogEntry[], store: Store): WorkspaceResult {
  const input = record(value)
  if (!input || typeof input.action !== 'string') return invalid
  switch (input.action) {
    case 'save-account': {
      const id = input.id === undefined ? undefined : typeof input.id === 'string' && idPattern.test(input.id)
        ? input.id as SocialAccountId : false
      const platform = text(input.platform, 40)
      const displayName = text(input.displayName, 80)
      const handle = text(input.handle, 80, false)
      const profileUrl = optionalUrl(input.profileUrl)
      const state = input.state === 'planned' || input.state === 'connected' ? input.state : undefined
      if (id === false || !platform || !accountPlatforms.has(platform) || !displayName || handle === undefined
        || profileUrl === false || !state) return invalid
      store.saveAccount({ ...(id && { id }), platform, displayName, ...(handle && { handle }),
        ...(profileUrl && { profileUrl }), state })
      return snapshot(store)
    }
    case 'delete-account': {
      if (typeof input.id !== 'string' || !idPattern.test(input.id)) return invalid
      store.deleteAccount(input.id as SocialAccountId)
      return snapshot(store)
    }
    case 'save-content': {
      const id = input.id === undefined ? undefined : typeof input.id === 'string' && idPattern.test(input.id)
        ? input.id as ContentItemId : false
      const title = text(input.title, 160)
      const platform = text(input.platform, 40)
      const stage = typeof input.stage === 'string' && stages.has(input.stage as ContentStage) ? input.stage as ContentStage : undefined
      const scheduledFor = text(input.scheduledFor, 40, false)
      if (id === false || !title || !platform || !contentPlatforms.has(platform) || !stage || scheduledFor === undefined
        || (scheduledFor && !Number.isFinite(Date.parse(scheduledFor)))) return invalid
      store.saveContent({ ...(id && { id }), title, platform, stage, ...(scheduledFor && { scheduledFor }) })
      return snapshot(store)
    }
    case 'delete-content': {
      if (typeof input.id !== 'string' || !idPattern.test(input.id)) return invalid
      store.deleteContent(input.id as ContentItemId)
      return snapshot(store)
    }
    case 'launch-skill': {
      const skillName = text(input.skillName, 100)
      const skillInput = text(input.input, 4000)
      if (!skillName || !skillInput || !catalog.some(entry => entry.name === skillName)) return invalid
      store.recordSkillLaunch(skillName, skillInput)
      return snapshot(store)
    }
    default:
      return invalid
  }
}
