/** Fetch explicit owner subscriptions and keep the most recent usable result per source. */
import { lookup } from 'node:dns'
import { request } from 'node:https'
import type { IncomingMessage } from 'node:http'
import { isIP, type LookupFunction } from 'node:net'
import ipaddr from 'ipaddr.js'
import { parseRadarFeed } from './radar-feed-parser.ts'
import { radarFeedUrl, type RadarFeed, type RadarFeedResult, type RadarSourceId } from './radar-sources.ts'

const publicAddress = (value: string): boolean => ipaddr.isValid(value) && ipaddr.process(value).range() === 'unicast'

const publicLookup: LookupFunction = (host, options, done) => {
  lookup(host, { all: true, ...(options.family && { family: options.family }) }, (error, answers) => {
    if (error) return done(error, '')
    const first = answers[0]
    if (!first || answers.some(answer => !publicAddress(answer.address))) return done(new Error('Subscription must use a public address'), '')
    if (options.all) return done(null, answers)
    done(null, first.address, first.family)
  })
}

function get(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  const host = url.hostname.replace(/^\[|\]$/gu, '')
  if ((isIP(host) && !publicAddress(host)) || (!isIP(host) && !host.includes('.'))) {
    throw new Error('Subscription must use a public address')
  }
  return new Promise((resolve, reject) => {
    const call = request(url, {
      agent: false, lookup: publicLookup, signal,
      headers: { accept: 'application/rss+xml, application/atom+xml, application/xml, application/feed+json, application/json, text/xml',
        'accept-encoding': 'identity', 'user-agent': 'DeepSeek-Harness/RedFox-Radar' },
    }, resolve)
    call.on('error', reject)
    call.end()
  })
}

async function download(input: string, maxBytes: number, signal: AbortSignal): Promise<{ url: string; text: string }> {
  let url = new URL(input)
  for (let redirect = 0; redirect <= 3; redirect += 1) {
    const response = await get(url, signal)
    const status = response.statusCode ?? 0
    if ([301, 302, 303, 307, 308].includes(status) && response.headers.location) {
      response.destroy()
      const next = radarFeedUrl(new URL(response.headers.location, url).href)
      if (!next) throw new Error('Unsupported subscription redirect')
      url = new URL(next)
      continue
    }
    if (status < 200 || status >= 300 || Number(response.headers['content-length']) > maxBytes) {
      response.destroy()
      throw new Error('Subscription response was rejected')
    }
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of response) {
      if (!Buffer.isBuffer(chunk)) throw new Error('Unexpected subscription response')
      size += chunk.byteLength
      if (size > maxBytes) throw new Error('Subscription response is too large')
      chunks.push(chunk)
    }
    const body = Buffer.concat(chunks, size)
    const mimeCharset = /charset\s*=\s*["']?([\w-]+)/iu.exec(response.headers['content-type'] ?? '')?.[1]
    const xmlCharset = /^\s*<\?xml [^>]*?encoding\s*=\s*["']([\w-]+)["']/iu.exec(body.subarray(0, 256).toString('ascii'))?.[1]
    const charset = mimeCharset ?? xmlCharset ?? (body[0] === 0xff && body[1] === 0xfe ? 'utf-16le'
      : body[0] === 0xfe && body[1] === 0xff ? 'utf-16be' : 'utf-8')
    return { url: url.href, text: new TextDecoder(charset, { fatal: true }).decode(body) }
  }
  throw new Error('Subscription redirected too many times')
}

type Observation = Extract<RadarFeedResult, { status: 'fresh' | 'stale' }>
interface Entry {
  readonly key: string
  attempt: number
  result?: Observation
  failed?: boolean
  pending?: Promise<RadarFeedResult> | undefined
}

/** Create one reader for profile-local subscriptions.
 * @param lifetime - Stop all fetching when the plugin unloads.
 * @param options - Time and size limits shared with the public radar.
 * @returns Fetch enabled sources with per-source caches and isolated errors.
 */
export function createRadarFeedReader(lifetime: AbortSignal, options: {
  readonly timeoutMs: number
  readonly maxResponseBytes: number
  readonly cacheMs: number
  readonly staleMs: number
}) {
  const entries = new Map<RadarSourceId, Entry>()

  function display(id: RadarSourceId, entry: Entry): RadarFeedResult {
    if (!entry.result || Date.now() - entry.result.capturedAt >= options.staleMs) return { id, status: 'unavailable' }
    return { ...entry.result, status: entry.failed ? 'stale' : 'fresh' }
  }

  async function load(feed: RadarFeed, entry: Entry): Promise<RadarFeedResult> {
    try {
      const signal = AbortSignal.any([lifetime, AbortSignal.timeout(options.timeoutMs)])
      const { text, url } = await download(feed.url, options.maxResponseBytes, signal)
      entry.result = { id: feed.id, status: 'fresh', capturedAt: Date.now(), items: parseRadarFeed(feed.kind, text, url) }
      entry.failed = false
    } catch (error) {
      if (!(error instanceof Error)) throw error
      entry.failed = true
    } finally {
      entry.attempt = Date.now()
    }
    return display(feed.id, entry)
  }

  function read(feed: RadarFeed, refresh: boolean): Promise<RadarFeedResult> {
    const key = feed.kind + '\0' + feed.url
    const cached = entries.get(feed.id)
    const entry: Entry = cached?.key === key ? cached : { key, attempt: 0 }
    entries.set(feed.id, entry)
    if (entry.pending) return entry.pending
    if (Date.now() - entry.attempt < (refresh || entry.failed ? 30_000 : options.cacheMs)) {
      return Promise.resolve(display(feed.id, entry))
    }
    entry.pending = load(feed, entry).finally(() => { entry.pending = undefined })
    return entry.pending
  }

  return async function readFeeds(feeds: readonly RadarFeed[], refresh: boolean): Promise<readonly RadarFeedResult[]> {
    const active = feeds.filter(feed => feed.enabled)
    for (const id of entries.keys()) if (!active.some(feed => feed.id === id)) entries.delete(id)
    return Promise.all(active.map(feed => read(feed, refresh)))
  }
}
