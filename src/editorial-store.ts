/** Profile-local editorial storage; writes use optimistic revisions under a single SQLite transaction. */
import { randomUUID } from 'node:crypto'
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  editorialObject, isEditorialId, readEditorialSnapshot, readIdeaFields, readPostFields,
  type EditorialResult, type EditorialSnapshot, type IdeaFields, type PostFields,
} from './editorial-contract.ts'

const SCHEMA_VERSION = 1
const kinds = ['idea', 'post'] as const
type Kind = typeof kinds[number]
type Fields = IdeaFields | PostFields

function openEditorial(profile: string): DatabaseSync {
  const directory = join(profile, 'redfox-social')
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const path = join(directory, 'editorial.sqlite')
  closeSync(openSync(path, 'a', 0o600))
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout = 1800; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;')
    const version = db.prepare('PRAGMA user_version').get()?.user_version
    if (version === 0) db.exec(`
      CREATE TABLE editorial_records (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('idea', 'event', 'post')),
        revision INTEGER NOT NULL CHECK (revision > 0),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        fields TEXT NOT NULL CHECK (json_valid(fields))
      ) STRICT;
      CREATE INDEX editorial_updated ON editorial_records(updated_at DESC, id DESC);
      PRAGMA user_version = ${SCHEMA_VERSION};
    `)
    else if (version !== SCHEMA_VERSION) throw new Error('Unsupported RedFox editorial database version')
    db.exec('COMMIT')
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

function readSnapshot(db: DatabaseSync): EditorialSnapshot {
  const records: Record<Kind, Readonly<Record<string, unknown>>[]> = { idea: [], post: [] }
  for (const row of db.prepare('SELECT * FROM editorial_records WHERE kind != \'event\' ORDER BY updated_at DESC, id DESC').iterate()) {
    const kind = kinds.find(value => value === row.kind)
    const value: unknown = JSON.parse(String(row.fields))
    const fields = editorialObject(value)
    if (!kind || !fields) throw new Error('Invalid RedFox editorial record')
    records[kind].push({ ...fields, id: row.id, revision: row.revision, createdAt: row.created_at, updatedAt: row.updated_at })
  }
  const snapshot = readEditorialSnapshot({ ideas: records.idea, posts: records.post })
  if (!snapshot) throw new Error('Invalid RedFox editorial snapshot')
  return snapshot
}

function readFields(kind: Kind, input: unknown): Fields | undefined {
  switch (kind) {
    case 'idea': return readIdeaFields(input)
    case 'post': return readPostFields(input)
  }
}

function mutate(db: DatabaseSync, payload: unknown): EditorialResult {
  const input = editorialObject(payload)
  const kind = kinds.find(value => value === input?.kind)
  if (!input || !kind) return { ok: false, reason: 'invalid' }

  const id = input.id
  const revision = input.revision
  if (id === undefined ? revision !== undefined : !isEditorialId(id) || typeof revision !== 'number'
    || !Number.isSafeInteger(revision) || revision < 1) return { ok: false, reason: 'invalid' }
  const deleting = input.action === 'delete'
  const fields = deleting ? undefined : readFields(kind, input.fields)
  if (deleting ? id === undefined : input.action !== 'save' || !fields) return { ok: false, reason: 'invalid' }

  db.exec('BEGIN IMMEDIATE')
  try {
    const at = Date.now()
    const changedId = id === undefined ? randomUUID() : String(id)
    const changed = id === undefined
      ? db.prepare('INSERT INTO editorial_records VALUES (?, ?, 1, ?, ?, ?)').run(changedId, kind, at, at, JSON.stringify(fields))
      : deleting
        ? db.prepare('DELETE FROM editorial_records WHERE id = ? AND kind = ? AND revision = ?').run(String(id), kind, Number(revision))
        : db.prepare(`
          UPDATE editorial_records SET fields = ?, updated_at = ?, revision = revision + 1
          WHERE id = ? AND kind = ? AND revision = ?
        `).run(JSON.stringify(fields), at, String(id), kind, Number(revision))
    if (changed.changes === 0) {
      db.exec('ROLLBACK')
      return { ok: false, reason: 'conflict' }
    }
    const snapshot = readSnapshot(db)
    db.exec('COMMIT')
    return { ok: true, snapshot, changedId }
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

/** Create a lazy editorial store under the active DSH profile.
 * @param profile - Profile directory that owns the database.
 * @returns Snapshot and mutation methods, and an idempotent disposer.
 */
export function createEditorialStore(profile: string) {
  let db: DatabaseSync | undefined
  return {
    snapshot: (): EditorialSnapshot => readSnapshot(db ??= openEditorial(profile)),
    write: (input: unknown): EditorialResult => mutate(db ??= openEditorial(profile), input),
    close(): void {
      db?.close()
      db = undefined
    },
  }
}
