/** Bounded profile-local history of owner publication operations and their safe results. */
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { editorialObject, isEditorialId, editorialPlatforms, readPublicationDiagnostic, readPublicationDiagnosticOutcome,
  type EditorialPlatform, type EditorialPostId, type PublicationDiagnostic, type PublicationDiagnosticAction,
  type PublicationDiagnosticOutcome } from './editorial-contract.ts'

const SCHEMA_VERSION = 1
const perPlatform = 24
const profileLimit = 8192
const perPost = 264

function openDiagnostics(profile: string): DatabaseSync {
  const root = join(profile, 'redfox-social')
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const path = join(root, 'publication-diagnostics.sqlite')
  closeSync(openSync(path, 'a', 0o600))
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout = 1800; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;')
    const version = db.prepare('PRAGMA user_version').get()?.user_version
    if (version === 0) db.exec(`
      CREATE TABLE publication_operations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        revision INTEGER NOT NULL,
        action TEXT NOT NULL,
        at INTEGER NOT NULL,
        outcome TEXT NOT NULL CHECK (json_valid(outcome))
      ) STRICT;
      CREATE INDEX publication_post_index ON publication_operations(post_id, platform, id DESC);
      PRAGMA user_version = ${SCHEMA_VERSION};
    `)
    else if (version !== SCHEMA_VERSION) throw new Error('Unsupported RedFox publication history version')
    db.exec('COMMIT')
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

type Selection = { readonly postId: EditorialPostId; readonly platform: EditorialPlatform; readonly revision: number; readonly action: PublicationDiagnosticAction }

/** Record publication statuses without draft, account names, network bodies, or credentials.
 * @param profile - Current DSH profile directory.
 * @param report - Safe diagnostic storage failure logger.
 * @returns Operation wrapper, per-post reader, and idempotent disposer.
 */
export function createPublicationDiagnostics(profile: string, report: () => void) {
  let opened: DatabaseSync | undefined
  let closed = false
  const db = (): DatabaseSync => {
    if (closed) throw new Error('RedFox publication history is closed')
    return opened ??= openDiagnostics(profile)
  }

  function start(selection: Selection, outcome: PublicationDiagnosticOutcome): number | bigint {
    const store = db()
    store.exec('BEGIN IMMEDIATE')
    try {
      const id = store.prepare('INSERT INTO publication_operations(post_id,platform,revision,action,at,outcome) VALUES (?,?,?,?,?,?)')
        .run(selection.postId, selection.platform, selection.revision, selection.action, Date.now(), JSON.stringify(outcome)).lastInsertRowid
      store.prepare(`DELETE FROM publication_operations WHERE id IN (
        SELECT id FROM publication_operations WHERE post_id = ? AND platform = ? ORDER BY id DESC LIMIT -1 OFFSET ?
      )`).run(selection.postId, selection.platform, perPlatform)
      store.prepare(`DELETE FROM publication_operations WHERE id <= COALESCE((
        SELECT id FROM publication_operations ORDER BY id DESC LIMIT 1 OFFSET ?
      ), 0)`).run(profileLimit)
      store.exec('COMMIT')
      return id
    } catch (error) {
      if (store.isTransaction) store.exec('ROLLBACK')
      throw error
    }
  }

  function finish(id: number | bigint, outcome: PublicationDiagnosticOutcome): void {
    if (closed) return
    try {
      db().prepare('UPDATE publication_operations SET outcome = ? WHERE id = ?').run(JSON.stringify(outcome), id)
    } catch (error) {
      if (!(error instanceof Error)) throw error
      report()
    }
  }

  return {
    read(postId: EditorialPostId): readonly PublicationDiagnostic[] {
      const rows = db().prepare('SELECT platform,revision,action,at,outcome FROM publication_operations WHERE post_id=? ORDER BY id DESC LIMIT ?')
        .all(postId, perPost)
      return rows.flatMap(row => {
        const diagnostic = readPublicationDiagnostic({ ...row, outcome: JSON.parse(String(row.outcome)) })
        return diagnostic ? [diagnostic] : []
      })
    },
    observe(postId: EditorialPostId, platform: EditorialPlatform, revision: number, value: unknown): void {
      if (closed) return
      const outcome = readPublicationDiagnosticOutcome(value)
      if (!outcome) return
      try { start({ postId, platform, revision, action: 'observe' }, outcome) } catch (error) {
        if (!(error instanceof Error)) throw error
        report()
      }
    },
    async track(request: Request, action: 'submit' | 'handoff' | 'draft', handle: () => Promise<Response>,
      boundPlatform?: EditorialPlatform): Promise<Response> {
      const input = editorialObject(await request.clone().json().catch(() => undefined))
      const platform = boundPlatform ?? editorialPlatforms.find(platform => platform === input?.platform)
      const step = action === 'handoff' ? input?.action === 'open' || input?.action === 'review' || input?.action === 'confirm' ? input.action : undefined
        : action === 'submit' && input?.retryId !== undefined ? 'retry' : action
      if (!step || !platform || !isEditorialId(input?.postId) || typeof input.revision !== 'number'
        || !Number.isSafeInteger(input.revision) || input.revision < 1) return handle()
      const recordedAction = step === 'open' && input.retryId !== undefined ? 'retry' : step
      let id: number | bigint
      try {
        id = start({ postId: input.postId as EditorialPostId, platform, revision: input.revision, action: recordedAction }, { state: 'started' })
      } catch (error) {
        if (!(error instanceof Error)) throw error
        report()
        return Response.json({ state: 'blocked', reason: 'storage' }, { status: 503, headers: { 'cache-control': 'no-store' } })
      }
      try {
        const response = await handle()
        const value: unknown = await response.clone().json().catch(() => undefined)
        finish(id, readPublicationDiagnosticOutcome(value) ?? { state: 'uncertain', reason: 'transport' })
        return response
      } catch (error) {
        finish(id, { state: 'uncertain', reason: 'transport' })
        throw error
      }
    },
    close(): void {
      closed = true
      opened?.close()
    },
  }
}
