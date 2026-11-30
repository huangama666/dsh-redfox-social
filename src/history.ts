/** Profile-local query history, indexed response rows, and durable task leases. */
import { randomUUID } from 'node:crypto'
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from 'node:sqlite'
import type { ResolvedQuery } from './query.ts'
import { firstProviderText, providerRecord, providerRows, providerText } from './result-records.ts'
import { describeTask, submittedTasks } from './task-catalog.ts'
import type { Category, Fields } from './types.ts'
import { ARCHIVE_PAGE_SIZE } from './wire.ts'
import type {
  FailureReason, ProviderTaskId, QueryResult, ResultReference, RunId, RunState, SavedResult, SavedRun, SavedTask, TaskState,
} from './wire.ts'

const SCHEMA_VERSION = 1
const PAGE_SIZE = ARCHIVE_PAGE_SIZE
type SqlRow = Record<string, SQLOutputValue>
type IndexedRow = Pick<SavedResult, 'platform' | 'category' | 'title' | 'author' | 'publishedAt'> & {
  readonly excerpt: string
  readonly entity: string | undefined
}
type QueryFilter = {
  readonly platform: string | undefined
  readonly category: Category | undefined
  readonly term: string | undefined
  readonly author: string | undefined
  readonly from: number | undefined
  readonly to: number | undefined
  readonly publishedFrom: string | undefined
  readonly publishedTo: string | undefined
  readonly offset: number
}

function openHistory(profile: string): DatabaseSync {
  const directory = join(profile, 'redfox-social')
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const path = join(directory, 'history.sqlite')
  closeSync(openSync(path, 'a', 0o600))
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout = 1800; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;')
    const version = db.prepare('PRAGMA user_version').get()?.user_version
    if (version === 0) db.exec(`
      CREATE TABLE runs (
        id TEXT PRIMARY KEY,
        operation_id TEXT NOT NULL, platform TEXT NOT NULL, category TEXT NOT NULL,
        parameters TEXT NOT NULL CHECK (json_valid(parameters)),
        parent_run_id TEXT REFERENCES runs(id), parent_position INTEGER,
        state TEXT NOT NULL CHECK (state IN ('running','succeeded','failed','interrupted')),
        created_at INTEGER NOT NULL, lease_until INTEGER NOT NULL, finished_at INTEGER,
        reason TEXT, row_count INTEGER NOT NULL DEFAULT 0,
        body TEXT CHECK (body IS NULL OR json_valid(body)),
        CHECK ((parent_run_id IS NULL) = (parent_position IS NULL))
      ) STRICT;
      CREATE INDEX runs_recency ON runs(created_at DESC, id DESC);
      CREATE INDEX runs_parent ON runs(parent_run_id, parent_position, created_at DESC);
      CREATE TABLE records (
        row_id INTEGER PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE, position INTEGER NOT NULL,
        platform TEXT NOT NULL, category TEXT NOT NULL, entity TEXT,
        title TEXT NOT NULL, author TEXT, published_at TEXT, captured_at INTEGER NOT NULL,
        UNIQUE (run_id, position)
      ) STRICT;
      CREATE INDEX records_recency ON records(captured_at DESC, row_id DESC);
      CREATE INDEX records_facets ON records(platform, category, captured_at DESC, row_id DESC);
      CREATE INDEX records_entity ON records(entity, captured_at DESC, row_id DESC) WHERE entity IS NOT NULL;
      CREATE VIRTUAL TABLE record_search USING fts5(title, author, excerpt, tokenize='trigram');
      CREATE TABLE tasks (
        id TEXT PRIMARY KEY REFERENCES runs(id) ON DELETE CASCADE,
        result_operation_id TEXT NOT NULL, provider_id TEXT,
        state TEXT NOT NULL CHECK (state IN ('submitting','pending','processing','completed','failed','uncertain')),
        visible_at INTEGER, checked_at INTEGER, next_check_at INTEGER, attempts INTEGER NOT NULL DEFAULT 0,
        claim TEXT, lease_until INTEGER,
        output_run_id TEXT REFERENCES runs(id), reason TEXT, UNIQUE(result_operation_id, provider_id),
        CHECK ((claim IS NULL) = (lease_until IS NULL))
      ) STRICT;
      CREATE INDEX tasks_due ON tasks(next_check_at) WHERE state IN ('pending','processing') AND provider_id IS NOT NULL;
      PRAGMA user_version = ${SCHEMA_VERSION};
    `)
    else if (version !== SCHEMA_VERSION) throw new Error('Unsupported social data database version')
    db.exec('COMMIT')
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

const runDeletable = `(r.state <> 'running' AND NOT EXISTS (
  SELECT 1 FROM tasks active WHERE active.id = r.id AND active.state IN ('submitting', 'pending', 'processing')
))`
const runColumns = `r.id, r.operation_id, r.platform, r.category, r.parameters, r.parent_run_id, r.parent_position,
  r.state, r.reason, r.created_at, r.finished_at, r.row_count, ${runDeletable} AS deletable`
const taskColumns = 't.*, r.operation_id, r.platform, r.parameters, r.parent_run_id, r.parent_position, r.created_at'
const recordColumns = 'd.run_id, d.position, d.platform, d.category, d.title, d.author, d.published_at, d.captured_at'

function parentOf(row: SqlRow): ResultReference | undefined {
  return typeof row.parent_run_id === 'string' && typeof row.parent_position === 'number'
    ? { runId: row.parent_run_id as RunId, index: row.parent_position } : undefined
}

function preparedFields(value: SQLOutputValue | undefined): Fields {
  const decoded: unknown = JSON.parse(String(value))
  const record = providerRecord(decoded)
  return Object.fromEntries(Object.entries(record ?? {}).flatMap(([key, field]) => typeof field === 'string' ? [[key, field]] : []))
}

function runOf(row: SqlRow): SavedRun {
  return {
    id: row.id as RunId, operationId: String(row.operation_id), platform: String(row.platform), category: row.category as Category,
    parameters: preparedFields(row.parameters), createdAt: Number(row.created_at), finishedAt: number(row.finished_at),
    count: Number(row.row_count), state: row.state as RunState, reason: row.reason as FailureReason | null ?? undefined,
    parent: parentOf(row), deletable: row.deletable === 1,
  }
}

function taskOf(row: SqlRow): SavedTask {
  return {
    id: row.id as RunId, providerId: row.provider_id as ProviderTaskId | null ?? undefined,
    submitOperationId: String(row.operation_id), resultOperationId: String(row.result_operation_id), platform: String(row.platform),
    parameters: preparedFields(row.parameters), state: row.state as TaskState, submittedAt: Number(row.created_at),
    visibleAt: number(row.visible_at), checkedAt: number(row.checked_at), nextCheckAt: number(row.next_check_at),
    outputRunId: row.output_run_id as RunId | null ?? undefined, reason: row.reason as FailureReason | null ?? undefined,
    parent: parentOf(row),
  }
}

function number(value: SQLOutputValue | undefined): number | undefined {
  return typeof value === 'number' ? value : undefined
}

function resultOf(row: SqlRow): SavedResult {
  return {
    runId: row.run_id as RunId, index: Number(row.position), platform: String(row.platform), category: row.category as Category,
    title: String(row.title), author: typeof row.author === 'string' ? row.author : undefined,
    publishedAt: typeof row.published_at === 'string' ? row.published_at : undefined, capturedAt: Number(row.captured_at),
  }
}

const dateKeys = ['publishTime', 'publishDate', 'publishedAt', 'publishedTime', 'workPublishTime', 'createTime', 'create_time_str',
  'createdAt', 'created', 'gmtCreate', 'takenAtDate', 'timestamp', 'takenAt', 'create_time', 'date']
type Keys = Readonly<Record<string, readonly (readonly string[])[]>>
const workKeys: Keys = {
  douyin: [['workId', 'awemeId', 'aweme_id', 'videoId']], xiaohongshu: [['workId', 'noteId']],
  gongzhonghao: [['workUuid'], ['articleUrl', 'workUrl']], shipinhao: [['videoId'], ['objectId'], ['exportId', 'eid']],
  kuaishou: [['photoId']], bilibili: [['bvId', 'bvid']], jinritoutiao: [['opusId', 'workId']],
  weibo: [['opusId'], ['mblogid']], baijiahao: [['opusId', 'articleId'], ['svId']], zhihu: [['articleId']],
  'tool-tiktok': [['workId', 'awemeId', 'aweme_id']], Youtube: [['videoId']], 'X(Twitter)': [['tweetId']],
  Instagram: [['code', 'shortcode'], ['mediaId']], facebook: [['postId'], ['feedbackId']],
}
const accountKeys: Keys = {
  douyin: [['uid', 'userId'], ['secUid', 'secUserId'], ['accountId', 'uniqueName']],
  xiaohongshu: [['userId', 'accountUserid'], ['accountId', 'redId']], gongzhonghao: [['bizInfo', 'bizKey'], ['wechatId', 'account']],
  kuaishou: [['threeXId'], ['kwaiId']], bilibili: [['mid', 'userId']], jinritoutiao: [['uid'], ['secUid', 'token']],
  weibo: [['uid', 'userId']], baijiahao: [['uk', 'secUid']], zhihu: [['uid', 'userId', 'urlToken']],
  'tool-tiktok': [['secUserId'], ['userId']], 'X(Twitter)': [['userId', 'restId'], ['username', 'screenName']],
  Instagram: [['id', 'userId'], ['username']], facebook: [['pageId']],
}
const detailKeys: Readonly<Record<string, readonly string[]>> = {
  '0OT1E306': ['workId'], UOM99OQI: ['photoId'], OE4KUEUO: ['videoId'], KR1LPTBF: ['workId'],
  TIN1NMTZ: ['bvId'], PAB6Z75Y: ['opusId'], I3CIBRI2: ['articleUrl'], XEO0QQNF: ['workUuid'],
  API_1792651427872: ['articleId'], QCP75W33: ['tweetId'], '609DF2IR': ['videoId'],
}

function identity(query: ResolvedQuery, platform: string, record: Readonly<Record<string, unknown>>): string | undefined {
  const { category, id: operationId } = query.operation
  if (category === 'media' || query.operation.platform === 'all') return undefined
  const type = category === 'rank' ? 'content' : category
  const keys = type === 'account' ? accountKeys[platform] : type === 'comment' ? [['commentId', 'cid', 'comment_id']] : workKeys[platform]
  for (const names of keys ?? []) {
    const sent = detailKeys[operationId]?.filter(name => names.includes(name)) ?? []
    const value = firstProviderText(record, names) ?? firstProviderText(query.parameters, sent)
    if (value) return JSON.stringify([platform, type, names[0], value])
  }
  return undefined
}

function publication(value: string | undefined): string | undefined {
  if (!value) return undefined
  if (/^\d{10}(?:\d{3})?$/.test(value)) return new Date(Number(value) * (value.length === 10 ? 1000 : 1)).toISOString()
  return value.slice(0, 64)
}

function indexRows(query: ResolvedQuery, body: string): IndexedRow[] {
  return providerRows(body, query.operation, query.parameters).rows.map(({ value, platform: group }) => {
    const platform = group ?? query.operation.platform
    const category = query.operation.category
    const record = providerRecord(value) ?? {}
    const authorRecord = providerRecord(record.author) ?? providerRecord(record.authorData) ?? providerRecord(record.user) ?? {}
    const author = firstProviderText(record, ['authorName', 'authorNickname', 'accountNickname', 'accountName', 'publisherName', 'nickname'])
      ?? firstProviderText(authorRecord, ['nickname', 'username', 'name', 'userName', 'displayName'])
    const excerpt = firstProviderText(record, ['articleContent', 'content', 'workDesc', 'caption', 'captionText', 'description', 'text', 'summary', 'signature'])
      ?? providerText(value) ?? ''
    const title = firstProviderText(record, ['title', 'articleTitle', 'workTitle', 'videoTitle', 'hotWord', 'word'])
      ?? (category === 'account' ? author : undefined) ?? excerpt.split('\n')[0] ?? ''
    return {
      platform, category, title: title.slice(0, 240), author: author?.slice(0, 200), excerpt: excerpt.slice(0, 16_384),
      publishedAt: publication(firstProviderText(record, dateKeys)),
      entity: identity(query, platform, record),
    }
  })
}

function constraints(filter: QueryFilter, alias: 'r' | 'd'): { sql: string; args: SQLInputValue[] } {
  const parts: string[] = []
  const args: SQLInputValue[] = []
  function add(clause: string, value: SQLInputValue | undefined): void {
    if (value === undefined) return
    parts.push(clause)
    args.push(value)
  }
  const date = alias === 'r' ? 'r.created_at' : 'd.captured_at'
  add(`${alias}.platform = ?`, filter.platform)
  add(`${alias}.category = ?`, filter.category)
  add(`${date} >= ?`, filter.from)
  add(`${date} < ?`, filter.to)
  if (alias === 'r') add('instr(lower(r.parameters), lower(?)) > 0', filter.term)
  else {
    add('instr(lower(d.author), lower(?)) > 0', filter.author)
    add('d.published_at >= ?', filter.publishedFrom)
    add('d.published_at < ?', filter.publishedTo)
    if (filter.term && Array.from(filter.term).length >= 3) {
      add('d.row_id IN (SELECT rowid FROM record_search WHERE record_search MATCH ?)', `"${filter.term.replaceAll('"', '""')}"`)
    } else add("d.row_id IN (SELECT rowid FROM record_search WHERE instr(lower(title || ' ' || author || ' ' || excerpt), lower(?)) > 0)", filter.term)
  }
  return { sql: parts.length ? `WHERE ${parts.join(' AND ')}` : '', args }
}

function page<T>(rows: SqlRow[], convert: (row: SqlRow) => T): { items: T[]; more: boolean } {
  return { items: rows.slice(0, PAGE_SIZE).map(convert), more: rows.length > PAGE_SIZE }
}

/** Create the transactional store for one profile.
 * @param profile - Active Harness profile directory.
 * @returns Query, task, search, and disposal operations over one private SQLite database.
 */
export function createHistory(profile: string) {
  const db = openHistory(profile)
  let closed = false

  function transaction<T>(work: () => T): T {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  function task(id: RunId): SavedTask | undefined {
    const row = db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id WHERE t.id = ?`).get(id)
    return row && taskOf(row)
  }

  function hasResult(reference: ResultReference): boolean {
    return db.prepare('SELECT 1 FROM records WHERE run_id = ? AND position = ?').get(reference.runId, reference.index) !== undefined
  }

  function insertRun(query: ResolvedQuery, at: number, expiry: number): RunId {
    const id = randomUUID() as RunId
    db.prepare(`INSERT INTO runs (
      id, operation_id, platform, category, parameters, parent_run_id, parent_position, state, created_at, lease_until
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'running', ?, ?)`).run(
      id, query.operation.id, query.operation.platform, query.operation.category, JSON.stringify(query.parameters),
      query.parent?.runId ?? null, query.parent?.index ?? null, at, expiry,
    )
    return id
  }

  function expire(at: number): void {
    db.prepare(`UPDATE tasks SET state = 'uncertain', reason = 'taskUncertain'
      WHERE state = 'submitting' AND id IN (SELECT id FROM runs WHERE lease_until <= ?)`).run(at)
    db.prepare(`UPDATE runs SET state = 'interrupted', finished_at = ?, reason = 'timeout'
      WHERE state = 'running' AND lease_until <= ?`).run(at, at)
  }

  function recordRun(id: RunId, query: ResolvedQuery, result: QueryResult, at: number, index: boolean): void {
    const rows = result.ok && index ? indexRows(query, result.body) : []
    const updated = db.prepare('UPDATE runs SET state = ?, finished_at = ?, reason = ?, row_count = ?, body = ? WHERE id = ?').run(
      result.ok ? 'succeeded' : 'failed', at, result.ok ? null : result.reason, rows.length, result.ok ? result.body : null, id,
    )
    if (!updated.changes || !rows.length) return
    const add = db.prepare(`INSERT INTO records (run_id, position, platform, category, entity, title, author, published_at, captured_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    const tokens = db.prepare('INSERT INTO record_search(rowid,title,author,excerpt) VALUES (?, ?, ?, ?)')
    rows.forEach((row, position) => {
      const inserted = add.run(id, position, row.platform, row.category, row.entity ?? null, row.title, row.author ?? null,
        row.publishedAt ?? null, at)
      tokens.run(inserted.lastInsertRowid, row.title, row.author ?? '', row.excerpt)
    })
  }

  return {
    hasResult, expire, task,
    begin(query: ResolvedQuery, at: number, expiry: number): RunId {
      return transaction(() => {
        const id = insertRun(query, at, expiry)
        const pair = submittedTasks.get(query.operation.id)
        if (pair) db.prepare("INSERT INTO tasks(id,result_operation_id,state) VALUES (?,?,'submitting')").run(id, pair.result.id)
        return id
      })
    },
    finish(id: RunId, query: ResolvedQuery, result: QueryResult, at: number, pollDelay: number): SavedTask | undefined {
      return transaction(() => {
        const pair = submittedTasks.get(query.operation.id)
        recordRun(id, query, result, at, pair === undefined)
        if (!pair) return undefined
        const observed = result.ok ? describeTask(result.body) : undefined
        const providerId = observed?.providerId
        if (providerId) {
          const existing = db.prepare('SELECT id FROM tasks WHERE result_operation_id = ? AND provider_id = ?').get(pair.result.id, providerId)
          if (existing) {
            db.prepare("UPDATE tasks SET state = 'uncertain', reason = 'taskUncertain' WHERE id = ?").run(id)
            return task(existing.id as RunId)
          }
          const readyAt = observed.visibleAt
          db.prepare(`UPDATE tasks SET provider_id = ?, state = 'pending', visible_at = ?, next_check_at = ?, reason = NULL
            WHERE id = ?`).run(providerId, readyAt ?? null, Math.max(readyAt ?? 0, at + pollDelay), id)
        } else {
          const definitive = !result.ok && ['auth', 'forbidden', 'balance', 'providerParameters', 'rateLimit'].includes(result.reason)
          db.prepare('UPDATE tasks SET state = ?, reason = ? WHERE id = ?').run(
            definitive ? 'failed' : 'uncertain', result.ok ? 'taskUncertain' : result.reason, id,
          )
        }
        return task(id)
      })
    },
    due(at: number): SavedTask | undefined {
      const row = db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id
        WHERE t.state IN ('pending','processing') AND t.next_check_at <= ? AND (t.lease_until IS NULL OR t.lease_until <= ?)
        ORDER BY t.next_check_at LIMIT 1`).get(at, at)
      return row && taskOf(row)
    },
    claim(id: RunId, at: number, expires: number): string | undefined {
      const claim = randomUUID()
      const changed = db.prepare(`UPDATE tasks SET claim = ?, lease_until = ?
        WHERE id = ? AND provider_id IS NOT NULL AND state IN ('pending','processing')
          AND (lease_until IS NULL OR lease_until <= ?)`).run(claim, expires, id, at)
      return changed.changes ? claim : undefined
    },
    taskByProvider(operationId: string, providerId: string): SavedTask | undefined {
      const row = db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id
        WHERE t.result_operation_id = ? AND t.provider_id = ?`).get(operationId, providerId)
      return row && taskOf(row)
    },
    finishCheck(id: RunId, claim: string, query: ResolvedQuery, result: QueryResult, at: number,
      delay: number, maxDelay: number, maxChecks: number): SavedTask | undefined {
      return transaction(() => {
        const current = db.prepare(`SELECT t.attempts, t.provider_id, t.state, r.parent_run_id, r.parent_position
          FROM tasks t JOIN runs r ON r.id = t.id WHERE t.id = ? AND t.claim = ?`).get(id, claim)
        if (!current) return task(id)
        const observation = result.ok ? describeTask(result.body) : undefined
        const matched = !observation?.providerId || observation.providerId === current.provider_id
        const state = matched ? observation?.state ?? current.state as TaskState : current.state as TaskState
        const reason = result.ok ? (observation?.state && matched ? null : 'invalidResponse') : result.reason
        const attempts = Number(current.attempts) + 1
        const canRetry = attempts < maxChecks && (state === 'pending' || state === 'processing')
          && (reason === null || ['network', 'timeout', 'cancelled', 'rateLimit', 'provider', 'invalidResponse'].includes(reason))
        const wait = Math.min(delay * 2 ** Math.min(attempts - 1, 12), maxDelay)
        const next = canRetry ? Math.max(observation?.visibleAt ?? 0, at + wait) : null
        let output: RunId | undefined
        if (state === 'completed' && result.ok) {
          output = insertRun({ ...query, parent: parentOf(current) }, at, at)
          recordRun(output, query, result, at, true)
        }
        db.prepare(`UPDATE tasks SET state = ?, checked_at = ?, next_check_at = ?, attempts = ?, reason = ?,
          claim = NULL, lease_until = NULL, output_run_id = COALESCE(?, output_run_id) WHERE id = ?`).run(
          state, at, next, attempts, reason, output ?? null, id,
        )
        return task(id)
      })
    },
    deleteRuns(ids: readonly RunId[]): number | undefined {
      return transaction(() => {
        const selected = 'SELECT value FROM json_each(?)'
        const values = JSON.stringify(ids)
        if (db.prepare(`SELECT 1 FROM runs r WHERE r.id IN (${selected}) AND NOT ${runDeletable}`).get(values)) return undefined
        db.prepare(`UPDATE runs SET parent_run_id = NULL, parent_position = NULL WHERE parent_run_id IN (${selected})`).run(values)
        db.prepare(`UPDATE tasks SET output_run_id = NULL WHERE output_run_id IN (${selected})`).run(values)
        db.prepare(`DELETE FROM record_search WHERE rowid IN (SELECT row_id FROM records WHERE run_id IN (${selected}))`).run(values)
        return Number(db.prepare(`DELETE FROM runs WHERE id IN (${selected})`).run(values).changes)
      })
    },
    attach(id: RunId, providerId: ProviderTaskId, at: number): SavedTask | undefined {
      return transaction(() => {
        const existing = task(id)
        if (!existing || existing.state !== 'uncertain' || existing.providerId) return undefined
        if (db.prepare('SELECT 1 FROM tasks WHERE result_operation_id = ? AND provider_id = ?').get(existing.resultOperationId, providerId)) {
          return undefined
        }
        db.prepare('UPDATE tasks SET provider_id = ?, state = \'pending\', next_check_at = ?, reason = NULL WHERE id = ?')
          .run(providerId, at, id)
        return task(id)
      })
    },
    run(id: RunId): { run: SavedRun; body: string } | undefined {
      const row = db.prepare(`SELECT ${runColumns}, r.body FROM runs r WHERE r.id = ?`).get(id)
      return row && typeof row.body === 'string' ? { run: runOf(row), body: row.body } : undefined
    },
    history(filter: QueryFilter) {
      const { sql, args } = constraints(filter, 'r')
      return page(db.prepare(`SELECT ${runColumns} FROM runs r ${sql} ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`)
        .all(...args, PAGE_SIZE + 1, filter.offset), runOf)
    },
    records(filter: QueryFilter) {
      const { sql, args } = constraints(filter, 'd')
      return page(db.prepare(`SELECT ${recordColumns} FROM records d ${sql} ORDER BY d.captured_at DESC, d.row_id DESC LIMIT ? OFFSET ?`)
        .all(...args, PAGE_SIZE + 1, filter.offset), resultOf)
    },
    tasks(filter: QueryFilter) {
      const { sql, args } = constraints(filter, 'r')
      return page(db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id ${sql}
        ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`).all(...args, PAGE_SIZE + 1, filter.offset), taskOf)
    },
    related(source: ResultReference, offset: number) {
      const same = `(r.parent_run_id = ? AND r.parent_position = ?) OR EXISTS (
        SELECT 1 FROM records src JOIN records origin ON origin.entity = src.entity
        WHERE src.run_id = ? AND src.position = ? AND origin.run_id = r.parent_run_id AND origin.position = r.parent_position
      )`
      const values = [source.runId, source.index, source.runId, source.index, PAGE_SIZE + 1, offset] as const
      return {
        runs: page(db.prepare(`SELECT ${runColumns} FROM runs r WHERE (${same}) AND r.body IS NOT NULL
          ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`).all(...values), runOf),
        tasks: page(db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id WHERE ${same}
          ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`).all(...values), taskOf),
        observations: page(db.prepare(`SELECT ${recordColumns} FROM records src JOIN records d ON d.entity = src.entity
          WHERE src.run_id = ? AND src.position = ? AND src.row_id <> d.row_id
          ORDER BY d.captured_at DESC, d.row_id DESC LIMIT ? OFFSET ?`)
          .all(source.runId, source.index, PAGE_SIZE + 1, offset), resultOf),
      }
    },
    close(): void {
      if (closed) return
      closed = true
      db.close()
    },
  }
}

/** Store instance owned by one Host activation. */
export type History = ReturnType<typeof createHistory>
