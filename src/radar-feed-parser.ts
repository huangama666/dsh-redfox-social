/** Normalize public RSS, Atom, RDF, and JSON subscriptions without rendering their content. */
import { SaxesParser, type SaxesTagNS } from 'saxes'
import { editorialObject } from './editorial-contract.ts'
import { RADAR_TOPIC_LIMIT, readPublicTrendItem, type PublicTrendItem } from './public-trends.ts'
import type { RadarFeedKind } from './radar-sources.ts'

const atom = 'http://www.w3.org/2005/Atom'
const rdf = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
const rssOne = 'http://purl.org/rss/1.0/'
const xml = 'http://www.w3.org/XML/1998/namespace'

function linkOf(value: string | undefined, base: string): string {
  if (!value?.trim() || value.length > 2_048) return ''
  try {
    const url = new URL(value.trim(), base)
    return url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 2_048 ? url.href : ''
  } catch (error) {
    if (error instanceof TypeError) return ''
    throw error
  }
}

function attribute(tag: SaxesTagNS, name: string, uri = ''): string | undefined {
  return Object.values(tag.attributes).find(item => item.local === name && item.uri === uri)?.value
}

function addItem(items: PublicTrendItem[], seen: Set<string>, text: string, url: string): void {
  const title = text.trim().replace(/\s+/gu, ' ').slice(0, 160)
  if (!title || seen.has(title) || items.length >= RADAR_TOPIC_LIMIT) return
  const item = readPublicTrendItem({ title, url })
  if (!item) return
  seen.add(title)
  items.push(item)
}

function readJson(text: string, base: string): readonly PublicTrendItem[] {
  const payload: unknown = JSON.parse(text)
  const rows = Array.isArray(payload) ? payload : editorialObject(payload)?.items
  if (!Array.isArray(rows)) throw new Error('Subscription has no item list')
  const items: PublicTrendItem[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    const item = editorialObject(row)
    if (typeof item?.title !== 'string') continue
    const link = typeof item.url === 'string' ? item.url : typeof item.external_url === 'string' ? item.external_url : undefined
    addItem(items, seen, item.title, linkOf(link, base))
    if (items.length === RADAR_TOPIC_LIMIT) break
  }
  return items
}

function readXml(text: string, url: string): readonly PublicTrendItem[] {
  const items: PublicTrendItem[] = []
  const seen = new Set<string>()
  const stack: { name: string; base: string }[] = []
  let format: 'atom' | 'rss' | 'rdf' | undefined
  let entry: { depth: number; title: string; link: string } | undefined
  let field: { key: 'title' | 'link'; depth: number; text: string; base: string } | undefined
  let nodes = 0
  const parser = new SaxesParser({ xmlns: true })
  parser.on('doctype', () => { throw new Error('DTD declarations are unsupported') })
  parser.on('opentag', tag => {
    if (++nodes > 12_000 || stack.length >= 32) throw new Error('Subscription XML is too complex')
    const base = stack.at(-1)?.base ?? url
    stack.push({ name: tag.local, base: linkOf(attribute(tag, 'base', xml), base) || base })
    const depth = stack.length
    if (depth === 1) {
      if (tag.local === 'feed' && tag.uri === atom) format = 'atom'
      else if (tag.local === 'rss' && !tag.uri) format = 'rss'
      else if (tag.local === 'RDF' && tag.uri === rdf) format = 'rdf'
      else throw new Error('Unrecognized subscription format')
    }
    if (items.length >= RADAR_TOPIC_LIMIT) return
    const feedItem = format === 'atom' ? depth === 2 && tag.local === 'entry' && tag.uri === atom
      : format === 'rdf' ? depth === 2 && tag.local === 'item' && tag.uri === rssOne
        : depth === 3 && stack[1]?.name === 'channel' && tag.local === 'item' && !tag.uri
    if (feedItem) {
      entry = { depth, title: '', link: '' }
      return
    }
    if (!entry || depth !== entry.depth + 1) return
    const entryBase = stack.at(-1)?.base ?? base
    if (tag.local === 'title' && !entry.title) field = { key: 'title', depth, text: '', base: entryBase }
    if (tag.local !== 'link' || entry.link) return
    if (format === 'atom') {
      const rel = attribute(tag, 'rel')
      if (!rel || rel === 'alternate') entry.link = linkOf(attribute(tag, 'href'), entryBase)
    } else field = { key: 'link', depth, text: '', base: entryBase }
  })
  function append(value: string): void {
    if (field && field.text.length < 2_048) field.text += value.slice(0, 2_048 - field.text.length)
  }
  parser.on('text', append)
  parser.on('cdata', append)
  parser.on('closetag', () => {
    const depth = stack.length
    if (entry && field?.depth === depth) {
      if (field.key === 'title') entry.title = field.text
      else entry.link = linkOf(field.text, field.base)
      field = undefined
    }
    if (entry?.depth === depth) {
      addItem(items, seen, entry.title, entry.link)
      entry = undefined
    }
    stack.pop()
  })
  parser.write(text).close()
  if (!format) throw new Error('Subscription has no root element')
  return items
}

/** Decode one subscription's ordered topics for the radar.
 * @param kind - The owner-selected feed format.
 * @param body - Bounded decoded response text.
 * @param url - Final response address used to resolve relative links.
 * @returns Up to ten safe topic titles and links in source order.
 */
export function parseRadarFeed(kind: RadarFeedKind, body: string, url: string): readonly PublicTrendItem[] {
  return kind === 'json' ? readJson(body, url) : readXml(body, url)
}
