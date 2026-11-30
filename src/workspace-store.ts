/** Profile-local account, content, skill-launch, and image history storage. */
import { createHash, randomUUID } from 'node:crypto'
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite'
import { publicTrendPlatforms, type PublicTrendPlatform } from './public-trends.ts'
import {
  radarFeedLimits, radarLimits, readRadarFeed, readRadarSource,
  type RadarFeed, type RadarSource, type RadarSourceId,
} from './radar-sources.ts'
import type {
  ContentItem, ContentItemId, ContentStage, ImageGeneration, ImageGenerationId, SkillLaunch, SkillLaunchId,
  SocialAccount, SocialAccountId, SocialAccountState, SocialWorkspaceSnapshot,
} from './wire.ts'

const SCHEMA_VERSION = 4
const HISTORY_LIMIT = 12
const RUN_EXPIRY_MS = 10 * 60 * 1000
type Row = Record<string, SQLOutputValue>

/** Account values accepted after Host request validation. */
export interface SocialAccountInput {
  readonly id?: SocialAccountId | undefined
  readonly platform: string
  readonly displayName: string
  readonly handle?: string | undefined
  readonly profileUrl?: string | undefined
  readonly state: SocialAccountState
}

/** Content values accepted after Host request validation. */
export interface ContentItemInput {
  readonly id?: ContentItemId | undefined
  readonly title: string
  readonly platform: string
  readonly stage: ContentStage
  readonly scheduledFor?: string | undefined
}

/** Image request values retained before the external call starts. */
export interface ImageGenerationInput {
  readonly requestKey: string
  readonly prompt: string
  readonly aspectRatio: string
  readonly model: string
  readonly referenceType?: string | undefined
  readonly referenceBytes?: Buffer | undefined
}

/** Idempotent image request claim returned before generation. */
export type ImageClaim =
  | { readonly kind: 'created'; readonly id: ImageGenerationId }
  | { readonly kind: 'existing'; readonly generation: ImageGeneration }
  | { readonly kind: 'conflict' }

function openStore(profile: string): DatabaseSync {
  const directory = join(profile, 'redfox-social')
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const path = join(directory, 'workspace.sqlite')
  closeSync(openSync(path, 'a', 0o600))
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout = 1800; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;')
    const version = db.prepare('PRAGMA user_version').get()?.user_version
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 0 || version > SCHEMA_VERSION) {
      throw new Error('Unsupported social workspace database version')
    }
    if (version === 0) db.exec(`
      CREATE TABLE accounts (
        id TEXT PRIMARY KEY, platform TEXT NOT NULL, display_name TEXT NOT NULL,
        handle TEXT, profile_url TEXT,
        state TEXT NOT NULL CHECK (state IN ('planned','connected')),
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX accounts_updated ON accounts(updated_at DESC, id DESC);
      CREATE TABLE content_items (
        id TEXT PRIMARY KEY, title TEXT NOT NULL, platform TEXT NOT NULL,
        stage TEXT NOT NULL CHECK (stage IN ('idea','draft','scheduled','published')),
        scheduled_for TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX content_updated ON content_items(updated_at DESC, id DESC);
      CREATE TABLE skill_launches (
        id TEXT PRIMARY KEY, skill_name TEXT NOT NULL, input TEXT NOT NULL, created_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX skill_launches_recent ON skill_launches(created_at DESC, id DESC);
      CREATE TABLE image_generations (
        id TEXT PRIMARY KEY, request_key TEXT NOT NULL UNIQUE, fingerprint TEXT NOT NULL,
        prompt TEXT NOT NULL, aspect_ratio TEXT NOT NULL, model TEXT NOT NULL,
        reference_type TEXT NOT NULL, reference_bytes BLOB NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('running','succeeded','failed','interrupted')),
        created_at INTEGER NOT NULL, finished_at INTEGER,
        result_type TEXT, result_bytes BLOB, error_message TEXT,
        CHECK ((result_type IS NULL) = (result_bytes IS NULL)),
        CHECK ((state = 'succeeded') = (result_bytes IS NOT NULL))
      ) STRICT;
      CREATE INDEX image_generations_recent ON image_generations(created_at DESC, id DESC);
    `)
    if (version === 0 || version === 1) db.exec(`
      CREATE TABLE radar_sources (
        id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE, topics TEXT NOT NULL, updated_at INTEGER NOT NULL
      ) STRICT;
    `)
    if (version < 3) db.exec(`
      CREATE TABLE disabled_public_trends (platform TEXT PRIMARY KEY) STRICT;
    `)
    if (version < 4) db.exec(`
      CREATE TABLE radar_feeds (
        id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE,
        kind TEXT NOT NULL CHECK(kind IN ('rss','json')), url TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1))
      ) STRICT;
      PRAGMA user_version = ${SCHEMA_VERSION};
    `)
    db.exec('COMMIT')
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

function optionalString(value: SQLOutputValue | undefined): string | undefined {
  return typeof value === 'string' && value ? value : undefined
}

function accountOf(row: Row): SocialAccount {
  return {
    id: row.id as SocialAccountId, platform: String(row.platform), displayName: String(row.display_name),
    handle: optionalString(row.handle), profileUrl: optionalString(row.profile_url), state: row.state as SocialAccountState,
    createdAt: Number(row.created_at), updatedAt: Number(row.updated_at),
  }
}

function contentOf(row: Row): ContentItem {
  return {
    id: row.id as ContentItemId, title: String(row.title), platform: String(row.platform), stage: row.stage as ContentStage,
    scheduledFor: optionalString(row.scheduled_for), createdAt: Number(row.created_at), updatedAt: Number(row.updated_at),
  }
}

function launchOf(row: Row): SkillLaunch {
  return { id: row.id as SkillLaunchId, skillName: String(row.skill_name), input: String(row.input), createdAt: Number(row.created_at) }
}

function imageOf(row: Row): ImageGeneration {
  return {
    id: row.id as ImageGenerationId, prompt: String(row.prompt), aspectRatio: String(row.aspect_ratio), model: String(row.model),
    state: row.state as ImageGeneration['state'], hasReference: Boolean(String(row.reference_type)),
    createdAt: Number(row.created_at), finishedAt: typeof row.finished_at === 'number' ? row.finished_at : undefined,
    error: optionalString(row.error_message), hasImage: row.result_bytes !== null && row.result_bytes !== undefined,
  }
}

/** Open the current profile's social workspace store.
 * @param profile - Active Harness profile directory.
 * @returns Durable mutations and reads closed with the owning plugin.
 */
export function createWorkspaceStore(profile: string) {
  const db = openStore(profile)
  const imageColumns = 'id,prompt,aspect_ratio,model,reference_type,state,created_at,finished_at,error_message,result_bytes'
  const expireImages = (now = Date.now()): void => {
    db.prepare("UPDATE image_generations SET state='interrupted',finished_at=?,error_message=? WHERE state='running' AND created_at < ?")
      .run(now, '上次生成已中断，请重新生成。', now - RUN_EXPIRY_MS)
  }
  expireImages()

  function snapshot(): SocialWorkspaceSnapshot {
    expireImages()
    return {
      accounts: db.prepare('SELECT * FROM accounts ORDER BY updated_at DESC, id DESC').all().map(accountOf),
      content: db.prepare('SELECT * FROM content_items ORDER BY updated_at DESC, id DESC').all().map(contentOf),
      skillLaunches: db.prepare('SELECT * FROM skill_launches ORDER BY created_at DESC, id DESC LIMIT ?').all(HISTORY_LIMIT).map(launchOf),
      images: db.prepare(`SELECT ${imageColumns} FROM image_generations ORDER BY created_at DESC, id DESC LIMIT ?`)
        .all(HISTORY_LIMIT).map(imageOf),
    }
  }

  function generation(id: ImageGenerationId): ImageGeneration | undefined {
    const row = db.prepare(`SELECT ${imageColumns} FROM image_generations WHERE id = ?`).get(id)
    return row && imageOf(row)
  }

  return {
    snapshot,
    radarSources(): readonly RadarSource[] {
      return db.prepare('SELECT id,name,topics,updated_at AS updatedAt FROM radar_sources ORDER BY updated_at DESC, id').all().map(row => {
        const source = readRadarSource({ ...row, topics: JSON.parse(String(row.topics)) })
        if (!source) throw new Error('Invalid saved radar source')
        return source
      })
    },
    saveRadarSource(source: { readonly id?: RadarSourceId; readonly name: string; readonly topics: readonly string[] }): boolean {
      const serialized = JSON.stringify(source.topics)
      if (source.id !== undefined) {
        return db.prepare(`UPDATE OR IGNORE radar_sources SET name=?,topics=?,updated_at=? WHERE id=?`)
          .run(source.name, serialized, Date.now(), source.id).changes > 0
      }
      return db.prepare(`INSERT OR IGNORE INTO radar_sources(id,name,topics,updated_at)
        SELECT ?,?,?,? WHERE (SELECT count(*) FROM radar_sources) < ?`)
        .run(randomUUID(), source.name, serialized, Date.now(), radarLimits.sources).changes > 0
    },
    deleteRadarSource(id: RadarSourceId): boolean {
      return db.prepare('DELETE FROM radar_sources WHERE id=?').run(id).changes > 0
    },
    disabledPublicTrends(): readonly PublicTrendPlatform[] {
      const disabled = new Set(db.prepare('SELECT platform FROM disabled_public_trends').all().map(row => row.platform))
      return publicTrendPlatforms.filter(platform => disabled.has(platform))
    },
    setPublicTrend(platform: PublicTrendPlatform, enabled: boolean): void {
      if (enabled) db.prepare('DELETE FROM disabled_public_trends WHERE platform=?').run(platform)
      else db.prepare('INSERT OR IGNORE INTO disabled_public_trends(platform) VALUES (?)').run(platform)
    },
    radarFeeds(): readonly RadarFeed[] {
      return db.prepare('SELECT * FROM radar_feeds ORDER BY name,id').all().flatMap(row =>
        readRadarFeed({ ...row, enabled: row.enabled === 1 }) ?? [])
    },
    saveRadarFeed(feed: Pick<RadarFeed, 'name' | 'kind' | 'url'> & { readonly id?: RadarSourceId }): boolean {
      if (feed.id) return db.prepare('UPDATE OR IGNORE radar_feeds SET name=?,kind=?,url=? WHERE id=?')
        .run(feed.name, feed.kind, feed.url, feed.id).changes > 0
      return db.prepare(`INSERT OR IGNORE INTO radar_feeds(id,name,kind,url)
        SELECT ?,?,?,? WHERE (SELECT count(*) FROM radar_feeds) < ?`)
        .run(randomUUID(), feed.name, feed.kind, feed.url, radarFeedLimits.sources).changes > 0
    },
    setRadarFeed(id: RadarSourceId, enabled: boolean): boolean {
      return db.prepare('UPDATE radar_feeds SET enabled=? WHERE id=?').run(enabled ? 1 : 0, id).changes > 0
    },
    deleteRadarFeed(id: RadarSourceId): boolean {
      return db.prepare('DELETE FROM radar_feeds WHERE id=?').run(id).changes > 0
    },
    saveAccount(input: SocialAccountInput, now = Date.now()): SocialAccount {
      const id = input.id ?? randomUUID() as SocialAccountId
      db.prepare(`INSERT INTO accounts(id,platform,display_name,handle,profile_url,state,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET platform=excluded.platform,display_name=excluded.display_name,
        handle=excluded.handle,profile_url=excluded.profile_url,state=excluded.state,updated_at=excluded.updated_at`)
        .run(id, input.platform, input.displayName, input.handle ?? null, input.profileUrl ?? null, input.state, now, now)
      const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id)
      if (!row) throw new Error('Saved social account is unavailable')
      return accountOf(row)
    },
    deleteAccount(id: SocialAccountId): boolean {
      return db.prepare('DELETE FROM accounts WHERE id = ?').run(id).changes > 0
    },
    saveContent(input: ContentItemInput, now = Date.now()): ContentItem {
      const id = input.id ?? randomUUID() as ContentItemId
      db.prepare(`INSERT INTO content_items(id,title,platform,stage,scheduled_for,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,platform=excluded.platform,
        stage=excluded.stage,scheduled_for=excluded.scheduled_for,updated_at=excluded.updated_at`)
        .run(id, input.title, input.platform, input.stage, input.scheduledFor ?? null, now, now)
      const row = db.prepare('SELECT * FROM content_items WHERE id = ?').get(id)
      if (!row) throw new Error('Saved content item is unavailable')
      return contentOf(row)
    },
    deleteContent(id: ContentItemId): boolean {
      return db.prepare('DELETE FROM content_items WHERE id = ?').run(id).changes > 0
    },
    recordSkillLaunch(skillName: string, input: string, now = Date.now()): SkillLaunch {
      const id = randomUUID() as SkillLaunchId
      db.prepare('INSERT INTO skill_launches(id,skill_name,input,created_at) VALUES (?,?,?,?)').run(id, skillName, input, now)
      return { id, skillName, input, createdAt: now }
    },
    beginImage(input: ImageGenerationInput, now = Date.now()): ImageClaim {
      expireImages(now)
      const referenceType = input.referenceType ?? ''
      const referenceBytes = input.referenceBytes ?? Buffer.alloc(0)
      const fingerprint = createHash('sha256')
        .update(JSON.stringify([input.prompt, input.aspectRatio, input.model, referenceType])).update(referenceBytes).digest('hex')
      const id = randomUUID() as ImageGenerationId
      const inserted = db.prepare(`INSERT INTO image_generations(
        id,request_key,fingerprint,prompt,aspect_ratio,model,reference_type,reference_bytes,state,created_at
      ) VALUES (?,?,?,?,?,?,?,?,'running',?) ON CONFLICT(request_key) DO NOTHING RETURNING id`)
        .get(id, input.requestKey, fingerprint, input.prompt, input.aspectRatio, input.model, referenceType, referenceBytes, now)
      if (inserted) return { kind: 'created', id }
      const existing = db.prepare(`SELECT fingerprint,${imageColumns} FROM image_generations WHERE request_key = ?`).get(input.requestKey)
      if (!existing || existing.fingerprint !== fingerprint) return { kind: 'conflict' }
      return { kind: 'existing', generation: imageOf(existing) }
    },
    succeedImage(id: ImageGenerationId, type: string, bytes: Buffer, now = Date.now()): ImageGeneration | undefined {
      db.prepare("UPDATE image_generations SET state='succeeded',result_type=?,result_bytes=?,finished_at=?,error_message=NULL WHERE id=? AND state='running'")
        .run(type, bytes, now, id)
      return generation(id)
    },
    failImage(id: ImageGenerationId, error: string, interrupted = false, now = Date.now()): ImageGeneration | undefined {
      db.prepare("UPDATE image_generations SET state=?,finished_at=?,error_message=? WHERE id=? AND state='running'")
        .run(interrupted ? 'interrupted' : 'failed', now, error, id)
      return generation(id)
    },
    image(id: ImageGenerationId): { readonly type: string; readonly bytes: Buffer } | undefined {
      const row = db.prepare('SELECT result_type,result_bytes FROM image_generations WHERE id = ? AND result_bytes IS NOT NULL').get(id)
      if (!row || typeof row.result_type !== 'string' || !(row.result_bytes instanceof Uint8Array)) return undefined
      return { type: row.result_type, bytes: Buffer.from(row.result_bytes) }
    },
    generation,
    close(): void { db.close() },
  }
}
