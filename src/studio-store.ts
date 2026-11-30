/** SQLite storage for projects, draft text, and uploads owned by this plugin. */
import { randomUUID } from 'node:crypto'
import { closeSync, lstatSync, mkdirSync, openSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { extname, join } from 'node:path'
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite'
import {
  isStudioId, studioAssetTypes,
  type StudioAction, type StudioArtifact, type StudioArtifactId, type StudioMediaType,
  type StudioProject, type StudioProjectId, type StudioResult, type StudioSnapshot,
} from './studio-contract.ts'

const SCHEMA_VERSION = 2
const mediaTypes = new Set<string>(Object.values(studioAssetTypes))
type Row = Record<string, SQLOutputValue>
type MutationIds = { projectId?: StudioProjectId; artifactId?: StudioArtifactId }
/** Host-held storage for one artifact. Only database rows can resolve an on-disk media path. */
export type StudioAssetSource = StudioArtifact & (
  | { readonly storage: 'blob'; readonly data: Uint8Array }
  | { readonly storage: 'file'; readonly path: string }
)

function assertNever(_value: never): never {
  throw new Error('Unknown content library action')
}

function openStudio(directory: string): DatabaseSync {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const path = join(directory, 'studio.sqlite')
  closeSync(openSync(path, 'a', 0o600))
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout = 1800; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; BEGIN IMMEDIATE;')
    const version = db.prepare('PRAGMA user_version').get()?.user_version
    if (version === 0) db.exec(`
      CREATE TABLE projects (
        id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, updated_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX projects_recent ON projects(updated_at DESC, id DESC);
      CREATE TABLE artifacts (
        id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('draft','asset')),
        media_type TEXT NOT NULL, data BLOB NOT NULL, updated_at INTEGER NOT NULL,
        file_bytes INTEGER CHECK (file_bytes IS NULL OR (kind = 'asset' AND length(data) = 0 AND file_bytes > 0))
      ) STRICT;
      CREATE INDEX artifacts_project ON artifacts(project_id, updated_at DESC, id DESC);
      CREATE TABLE personas (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, dimensions TEXT NOT NULL, created_at INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE preferences (
        slot INTEGER PRIMARY KEY CHECK (slot = 1),
        active_persona TEXT REFERENCES personas(id) ON DELETE SET NULL
      ) STRICT;
      INSERT INTO preferences (slot, active_persona) VALUES (1, NULL);
      PRAGMA user_version = ${SCHEMA_VERSION};
    `)
    else if (version === 1) db.exec(`
      ALTER TABLE artifacts ADD COLUMN file_bytes INTEGER
        CHECK (file_bytes IS NULL OR (kind = 'asset' AND length(data) = 0 AND file_bytes > 0));
      PRAGMA user_version = ${SCHEMA_VERSION};
    `)
    else if (version !== SCHEMA_VERSION) throw new Error('Unsupported content library database version')
    db.exec('COMMIT')
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

function text(row: Row, key: string): string {
  const value = row[key]
  if (typeof value !== 'string') throw new Error('Invalid stored content library text')
  return value
}

function integer(row: Row, key: string): number {
  const value = row[key]
  if (typeof value !== 'number') throw new Error('Invalid stored content library number')
  return value
}

function mediaType(row: Row): StudioMediaType {
  const value = text(row, 'media_type')
  if (!mediaTypes.has(value)) throw new Error('Unsupported stored content library media type')
  return value as StudioMediaType
}

function projectOf(row: Row): StudioProject {
  return { id: text(row, 'id') as StudioProjectId, title: text(row, 'title'),
    description: text(row, 'description'), updatedAt: integer(row, 'updated_at') }
}

function artifactKind(row: Row): StudioArtifact['kind'] {
  const kind = text(row, 'kind')
  if (kind !== 'asset' && kind !== 'draft') throw new Error('Invalid stored content library artifact kind')
  return kind
}

function artifactOf(row: Row): StudioArtifact {
  return { id: text(row, 'id') as StudioArtifactId, projectId: text(row, 'project_id') as StudioProjectId,
    title: text(row, 'title'), kind: artifactKind(row), mediaType: mediaType(row),
    bytes: integer(row, 'bytes'), updatedAt: integer(row, 'updated_at') }
}

const artifactColumns = 'id, project_id, title, kind, media_type, COALESCE(file_bytes, length(data)) AS bytes, updated_at'

function abandonedStage(name: string): boolean {
  const owner = /^\.(\d+)\.([0-9a-f-]+)\.upload$/u.exec(name)
  if (!owner || !isStudioId(owner[2])) return false
  const pid = Number(owner[1])
  if (!Number.isSafeInteger(pid) || pid <= 0 || pid > 0x7fffffff || pid === process.pid) return false
  try {
    process.kill(pid, 0)
    return false
  } catch (error) {
    return error instanceof Error && 'code' in error && error.code === 'ESRCH'
  }
}

/** Open the profile's studio vault. The caller owns closing it.
 * @param profile - Resolved DSH profile directory.
 * @returns A synchronous store whose mutations return the committed index or a missing item.
 */
export function createStudioStore(profile: string) {
  const directory = join(profile, 'redfox-social')
  const assetDirectory = join(directory, 'studio-assets')
  mkdirSync(assetDirectory, { recursive: true, mode: 0o700 })
  const db = openStudio(directory)
  const projectExists = db.prepare('SELECT 1 FROM projects WHERE id = ?')
  const touchProject = db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?')
  const insertArtifact = db.prepare('INSERT INTO artifacts (id, project_id, title, kind, media_type, data, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
  const diskArtifact = db.prepare('SELECT id, title FROM artifacts WHERE id = ? AND file_bytes IS NOT NULL')
  const readArtifact = db.prepare(`SELECT ${artifactColumns}, file_bytes FROM artifacts WHERE id = ?`)

  function filePath(id: string, title: string): string {
    const extension = extname(title).toLowerCase()
    if (!isStudioId(id) || !Object.hasOwn(studioAssetTypes, extension)) throw new Error('Invalid stored content library file name')
    return join(assetDirectory, id + extension)
  }

  function removeFile(row: Row): void {
    rmSync(filePath(text(row, 'id'), text(row, 'title')), { force: true })
  }

  function locateArtifact(id: StudioArtifactId): { item: StudioArtifact; path?: string } | undefined {
    const row = readArtifact.get(id)
    if (!row) return undefined
    const item = artifactOf(row)
    if (row.file_bytes === null) return { item }
    const path = filePath(id, item.title)
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (!stat?.isFile() || stat.size !== item.bytes) return undefined
    return { item, path }
  }

  function index(): StudioSnapshot {
    return {
      projects: db.prepare('SELECT * FROM projects ORDER BY updated_at DESC, id DESC').all().map(projectOf),
      artifacts: db.prepare(`SELECT ${artifactColumns}
        FROM artifacts ORDER BY updated_at DESC, id DESC`).all().map(artifactOf),
    }
  }

  function transaction<T>(work: () => T, mode: 'deferred' | 'immediate'): T {
    db.exec(mode === 'deferred' ? 'BEGIN' : 'BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK')
      throw error
    }
  }

  function mutate(work: () => MutationIds | undefined): StudioResult {
    return transaction(() => {
      const ids = work()
      return ids ? { ok: true, snapshot: index(), ...ids } : { ok: false, reason: 'notFound' }
    }, 'immediate')
  }

  try {
    transaction(() => {
      for (const entry of readdirSync(assetDirectory, { withFileTypes: true })) {
        if (!entry.isFile()) continue
        const extension = extname(entry.name)
        const id = entry.name.slice(0, -extension.length)
        const orphaned = isStudioId(id) && Object.hasOwn(studioAssetTypes, extension) && !diskArtifact.get(id)
        if (orphaned || abandonedStage(entry.name)) {
          rmSync(join(assetDirectory, entry.name), { force: true })
        }
      }
    }, 'immediate')
  } catch (error) {
    db.close()
    throw error
  }

  return {
    snapshot(): StudioSnapshot {
      return transaction(index, 'deferred')
    },
    hasProject(id: StudioProjectId): boolean {
      return projectExists.get(id) !== undefined
    },
    apply(input: StudioAction): StudioResult {
      const files: Row[] = []
      const result = mutate(() => {
        const now = Date.now()
        switch (input.action) {
          case 'save-project': {
            if (input.id !== undefined) {
              const saved = db.prepare('UPDATE projects SET title = ?, description = ?, updated_at = ? WHERE id = ?')
                .run(input.title, input.description, now, input.id)
              return saved.changes ? { projectId: input.id } : undefined
            }
            const projectId = randomUUID() as StudioProjectId
            db.prepare('INSERT INTO projects (id, title, description, updated_at) VALUES (?, ?, ?, ?)')
              .run(projectId, input.title, input.description, now)
            return { projectId }
          }
          case 'save-draft': {
            if (!projectExists.get(input.projectId)) return undefined
            const artifactId = input.id ?? randomUUID() as StudioArtifactId
            const data = Buffer.from(input.text)
            if (input.id !== undefined) {
              const saved = db.prepare("UPDATE artifacts SET title = ?, data = ?, updated_at = ? WHERE id = ? AND project_id = ? AND kind = 'draft'")
                .run(input.title, data, now, artifactId, input.projectId)
              if (!saved.changes) return undefined
            } else {
              insertArtifact.run(artifactId, input.projectId, input.title, 'draft', 'text/plain', data, now)
            }
            touchProject.run(now, input.projectId)
            return { artifactId, projectId: input.projectId }
          }
          case 'delete-project':
            files.push(...db.prepare('SELECT id, title FROM artifacts WHERE project_id = ? AND file_bytes IS NOT NULL').all(input.id))
            return db.prepare('DELETE FROM projects WHERE id = ?').run(input.id).changes ? {} : undefined
          case 'delete-artifact': {
            const file = diskArtifact.get(input.id)
            if (file) files.push(file)
            const deleted = db.prepare('DELETE FROM artifacts WHERE id = ? RETURNING project_id').get(input.id)
            if (!deleted) return undefined
            touchProject.run(now, text(deleted, 'project_id'))
            return {}
          }
          default:
            return assertNever(input)
        }
      })
      if (result.ok) for (const file of files) removeFile(file)
      return result
    },
    upload(projectId: StudioProjectId, title: string, type: StudioMediaType, data: Uint8Array): StudioResult {
      return mutate(() => {
        if (!projectExists.get(projectId)) return undefined
        const artifactId = randomUUID() as StudioArtifactId
        const now = Date.now()
        insertArtifact.run(artifactId, projectId, title, 'asset', type, data, now)
        touchProject.run(now, projectId)
        return { artifactId, projectId }
      })
    },
    stagePath(): string {
      return join(assetDirectory, `.${process.pid}.${randomUUID()}.upload`)
    },
    uploadFile(projectId: StudioProjectId, title: string, type: StudioMediaType, staged: string, bytes: number): StudioResult {
      let destination: string | undefined
      try {
        return mutate(() => {
          if (!projectExists.get(projectId)) return undefined
          const artifactId = randomUUID() as StudioArtifactId
          const now = Date.now()
          const path = filePath(artifactId, title)
          renameSync(staged, path)
          destination = path
          db.prepare(`INSERT INTO artifacts (id, project_id, title, kind, media_type, data, updated_at, file_bytes)
            VALUES (?, ?, ?, 'asset', ?, x'', ?, ?)`).run(artifactId, projectId, title, type, now, bytes)
          touchProject.run(now, projectId)
          return { artifactId, projectId }
        })
      } catch (error) {
        if (destination) rmSync(destination, { force: true })
        throw error
      }
    },
    artifactInfo(id: StudioArtifactId): StudioArtifact | undefined {
      return locateArtifact(id)?.item
    },
    artifact(id: StudioArtifactId): StudioAssetSource | undefined {
      const located = locateArtifact(id)
      if (!located) return undefined
      const { item, path } = located
      if (path) return { ...item, storage: 'file', path }
      const row = db.prepare('SELECT data FROM artifacts WHERE id = ?').get(id)
      if (!row) return undefined
      if (!(row.data instanceof Uint8Array)) throw new Error('Invalid stored content library bytes')
      return { ...item, storage: 'blob', data: row.data }
    },
    close(): void { db.close() },
  }
}

/** Profile-local store shared by the owner-only studio route. */
export type StudioStore = ReturnType<typeof createStudioStore>
