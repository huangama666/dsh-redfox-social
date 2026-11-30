/** Read creator data from first-party pages without disturbing an open creator tab. */
import { setTimeout as delay } from 'node:timers/promises'
import type { Locator, Page } from 'playwright-core'
import {
  CREATOR_RECENT_LIMIT, creatorCount, creatorTotals, readCreatorWork, type CreatorSyncIssue, type CreatorWork,
} from './creator-data-contract.ts'
import { rememberCreatorWork, type CreatorCollectedSnapshot } from './creator-data.ts'

const xOrigin = 'https://x.com'
const zhihuOrigin = 'https://www.zhihu.com'
const xHandle = /^[A-Za-z0-9_]{1,15}$/
const signInPath = /(?:^|\/)(?:login|logout|signin|sign-in|passport)(?:\/|$)/iu
type Reason = CreatorSyncIssue['reason']
type StageRead<T> = { readonly value: T } | { readonly reason: Reason }
type WorksRead = { readonly recent?: readonly CreatorWork[]; readonly reason?: Reason }
type XCount = { readonly exact?: number; readonly estimated?: number }
type XProfileCounts = { readonly followers: XCount; readonly following: XCount; readonly posts: XCount }
type ZhihuMetrics = { readonly followers: number | undefined; readonly likes: number | undefined; readonly views: number | undefined }

const readPollMs = 300

class CreatorPageFailure extends Error {
  constructor(readonly reason: Reason) { super(reason) }
}

/** Parse a whole display count without estimating abbreviated values.
 * @param input - Numeric text from an official creator page.
 * @returns An exact count, or undefined for unavailable or abbreviated text.
 */
export function creatorIntegerText(input: string | null | undefined): number | undefined {
  const value = input?.normalize('NFKC').trim()
  if (!value || !/^(?:[0-9]+|[0-9]{1,3}(?:[, ]+[0-9]{3})+)$/.test(value)) return
  return creatorCount(Number(value.replace(/[, ]/g, '')))
}

function uniqueExact(values: readonly (number | undefined)[]): number | undefined {
  const exact = new Set(values.filter(value => value !== undefined))
  if (exact.size === 1) return exact.values().next().value
}

function xLinkTarget(value: string): URL | undefined {
  try {
    const target = new URL(value, xOrigin)
    return target.origin === xOrigin && !target.username && !target.password ? target : undefined
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
  }
}

/** Inspect an additional first-party page without navigating the user's current draft.
 * @param owner - The verified account's browser page.
 * @param signal - Cancellation before starting a new tab.
 * @param inspect - Bounded work in the temporary tab.
 * @returns The inspected value, if the page stayed available.
 */
export async function detachedCreatorRead<T>(
  owner: Page, signal: AbortSignal, inspect: (tab: Page) => Promise<T>,
): Promise<T | undefined> {
  if (signal.aborted) return
  let tab: Page | undefined
  try {
    tab = await owner.context().newPage()
    if (!signal.aborted) return await inspect(tab)
  } catch (error) {
    if (!(error instanceof Error)) throw error
  } finally {
    if (tab && !tab.isClosed()) {
      await tab.close().catch(error => {
        if (!tab?.isClosed()) throw error
      })
    }
  }
}

function browserFailure(error: unknown): Reason {
  if (!(error instanceof Error)) throw error
  if (error instanceof CreatorPageFailure) return error.reason
  return error.name === 'TimeoutError' ? 'timeout' : 'unavailable'
}

async function pollCreator<T>(
  read: () => Promise<T>, ready: (value: T) => boolean, timeout: number, signal: AbortSignal,
): Promise<T> {
  const deadline = performance.now() + timeout
  for (;;) {
    signal.throwIfAborted()
    const value = await read()
    const remaining = deadline - performance.now()
    if (ready(value) || remaining <= 0) return value
    await delay(Math.min(readPollMs, remaining), undefined, { signal })
  }
}

async function readStage<T>(owner: Page, signal: AbortSignal, inspect: (tab: Page) => Promise<T>): Promise<StageRead<T>> {
  try {
    const result = await detachedCreatorRead(owner, signal, async (tab): Promise<StageRead<T>> => {
      try {
        return { value: await inspect(tab) }
      } catch (error) {
        return { reason: browserFailure(error) }
      }
    })
    return result ?? { reason: 'unavailable' }
  } catch (error) {
    return { reason: browserFailure(error) }
  }
}

async function openCreatorTab(
  tab: Page, origin: string, path: string, timeout: number, signal: AbortSignal, ignoreCase = false,
): Promise<void> {
  if (signal.aborted) throw new CreatorPageFailure('unavailable')
  const response = await tab.goto(origin + path, { waitUntil: 'domcontentloaded', timeout })
  if (response?.status() === 401) throw new CreatorPageFailure('signInRequired')
  requireCreatorPage(tab, origin, path, ignoreCase)
  if (response?.ok() === false || signal.aborted) throw new CreatorPageFailure('unavailable')
}

function requireCreatorPage(tab: Page, origin: string, path: string, ignoreCase = false): void {
  const target = new URL(tab.url())
  if (signInPath.test(target.pathname)) throw new CreatorPageFailure('signInRequired')
  const pathname = target.pathname.replace(/\/$/u, '')
  const matches = ignoreCase ? pathname.toLowerCase() === path.toLowerCase() : pathname === path
  if (target.origin !== origin || !matches) throw new CreatorPageFailure('navigation')
}

function uniqueXHandle(candidates: readonly string[]): string | undefined {
  const handles = new Map<string, string>()
  for (const candidate of candidates) {
    if (xHandle.test(candidate)) handles.set(candidate.toLowerCase(), candidate)
  }
  if (handles.size > 1) throw new CreatorPageFailure('mismatch')
  if (handles.size === 1) return handles.values().next().value
}

function xIdentityControls(page: Page) {
  return {
    links: page.getByTestId('AppTabBar_Profile_Link').filter({ visible: true }),
    account: page.getByTestId('SideNav_AccountSwitcher_Button').filter({ visible: true }),
  }
}

async function xNativeHandle(page: Page): Promise<string | undefined> {
  if (new URL(page.url()).origin !== xOrigin) return
  const { links, account } = xIdentityControls(page)
  const [paths, selected] = await Promise.all([
    links.evaluateAll(nodes => nodes.flatMap(node => node instanceof HTMLAnchorElement ? [node.href] : [])),
    account.evaluateAll(nodes => nodes.flatMap(node => (node instanceof HTMLElement ? node.innerText : '')
      .split(/\r?\n/u).map(line => line.trim()).filter(line => /^@[A-Za-z0-9_]{1,15}$/u.test(line)))),
  ])
  return uniqueXHandle([
    ...paths.flatMap(url => {
      const path = xLinkTarget(url)?.pathname.slice(1).replace(/\/$/u, '')
      return path === undefined ? [] : [path]
    }),
    ...selected.map(text => text.slice(1)),
  ])
}

async function resolveXIdentity(page: Page, timeout: number, signal: AbortSignal): Promise<StageRead<string>> {
  const origin = new URL(page.url())
  if (signInPath.test(origin.pathname)) return { reason: 'signInRequired' }
  if (origin.origin !== xOrigin) return { reason: 'navigation' }
  try {
    const { links, account } = xIdentityControls(page)
    await links.or(account).first().waitFor({ state: 'visible', timeout })
    const native = await xNativeHandle(page)
    if (native) return { value: native }
  } catch (error) {
    const reason = browserFailure(error)
    if (reason === 'mismatch' || reason === 'signInRequired' || signal.aborted) return { reason }
  }
  return readStage(page, signal, async (tab) => {
    const settings = '/settings/profile'
    await openCreatorTab(tab, xOrigin, settings, timeout, signal)
    const { account } = xIdentityControls(tab)
    await account.first().waitFor({ state: 'visible', timeout })
    const own = await pollCreator(async () => {
      requireCreatorPage(tab, xOrigin, settings)
      const native = await xNativeHandle(tab)
      const title = await tab.title()
      const titled = Array.from(title.matchAll(/\(@([A-Za-z0-9_]{1,15})\)/gu), match => match[1] ?? '')
      return uniqueXHandle([...(native ? [native] : []), ...titled])
    }, value => value !== undefined, timeout, signal)
    if (!own) throw new CreatorPageFailure('unverified')
    requireCreatorPage(tab, xOrigin, settings)
    return own
  })
}

async function xIdentityIssue(page: Page, handle: string, timeout: number, signal: AbortSignal): Promise<CreatorSyncIssue | undefined> {
  const current = await resolveXIdentity(page, timeout, signal)
  if ('value' in current && current.value.toLowerCase() === handle.toLowerCase()) return
  const reason = 'reason' in current ? current.reason : 'mismatch'
  return { stage: reason === 'signInRequired' ? 'session' : 'identity', reason }
}

function xCount(value: string | null | undefined): XCount {
  const exact = creatorIntegerText(value)
  if (exact !== undefined) return { exact }
  const approximate = value?.normalize('NFKC').trim().toLowerCase()
    .match(/^([0-9]+(?:\.[0-9]+)?)\s*([kwmb万亿])$/u)
  if (!approximate) return {}
  const suffix = approximate[2]
  const units: Readonly<Record<string, number>> = { k: 1000, w: 10_000, 万: 10_000, m: 1_000_000, 亿: 100_000_000, b: 1_000_000_000 }
  const unit = suffix ? units[suffix] : undefined
  const estimated = unit === undefined ? undefined : creatorCount(Math.round(Number(approximate[1]) * unit))
  return estimated === undefined ? {} : { estimated }
}

function bestXCount(candidates: readonly XCount[]): XCount {
  const exact = new Set(candidates.flatMap(item => item.exact === undefined ? [] : [item.exact]))
  const value = exact.size === 1 ? exact.values().next().value : undefined
  if (value !== undefined) return { exact: value }
  if (exact.size > 1) return {}
  const estimated = uniqueExact(candidates.map(item => item.estimated))
  return estimated === undefined ? {} : { estimated }
}

function mergeXCount(first: XCount, current: XCount): XCount {
  if (first.exact !== undefined) return first
  if (current.exact !== undefined || first.estimated === undefined) return current
  return first
}

const xNumber = '([0-9][0-9,. ]*?(?:\\s*[kKwWmMbB万亿])?)'

async function xLinkCount(link: Locator, label: string): Promise<XCount> {
  const labels = new RegExp('^' + xNumber + '\\s*(?:' + label + ')$', 'iu')
  const plainLabel = new RegExp('^(?:' + label + ')$', 'iu')
  const rows = await link.evaluateAll(nodes => nodes.flatMap(node => node instanceof HTMLAnchorElement ? [{
    verifiedOnlyPath: node.pathname.endsWith('/verified_followers'),
    values: [node.getAttribute('title'), node.getAttribute('aria-label'), node.textContent,
      ...Array.from(node.querySelectorAll('[title]'), item => item.getAttribute('title'))],
  }] : []))
  return bestXCount(rows.flatMap(row => {
    const values = row.values.map(value => value?.normalize('NFKC').trim())
    if (row.verifiedOnlyPath && !values.some(value => value && (labels.test(value) || plainLabel.test(value)))) return []
    return values.map(value => xCount(value?.match(labels)?.[1] ?? value))
  }))
}

function xTimeline(page: Page) {
  const column = page.getByTestId('primaryColumn')
  const articles = column.locator('article[data-testid="tweet"]').filter({ visible: true })
  const empty = column.getByTestId('emptyState').getByText(
    /^(?:No posts yet|You haven['’]t posted yet|@[A-Za-z0-9_]+ hasn['’]t posted yet|尚未发帖|还没有发帖|尚未发布任何帖子)[.!。！]?$/iu,
  ).filter({ visible: true })
  return { column, articles, empty }
}

async function visibleXWorks(articles: Locator) {
  return articles.evaluateAll((nodes, limit) => nodes.slice(0, limit).map(article => {
    const time = article.querySelector('[data-testid="User-Name"] time') ?? article.querySelector('time')
    const post = time?.closest('a[href]')
    const text = article.querySelector('[data-testid="tweetText"]')?.textContent ?? ''
    const values = (selector: string): (string | null)[] => {
      const control = article.querySelector(selector)
      return control ? [control.getAttribute('aria-label'), control.getAttribute('title'), control.textContent,
        ...Array.from(control.querySelectorAll('span'), span => span.textContent)] : []
    }
    return {
      href: post?.getAttribute('href'),
      date: time?.getAttribute('datetime') ?? '',
      title: text.trim(),
      likes: values('[data-testid="like"], [data-testid="unlike"]'),
      comments: values('[data-testid="reply"]'),
      shares: values('[data-testid="retweet"], [data-testid="unretweet"]'),
      views: values('a[href$="/analytics"]'),
    }
  }), CREATOR_RECENT_LIMIT * 4)
}

function xWorkMetric(values: readonly (string | null)[], label: string): number | undefined {
  const labels = new RegExp('^' + xNumber + '\\s*(?:' + label + ')(?:[\\s,.，。]|$)', 'iu')
  return uniqueExact(values.map(value => creatorIntegerText(value?.normalize('NFKC').trim().match(labels)?.[1] ?? value)))
}

async function xWorks(
  page: Page, handle: string, posts: number | undefined, timeout: number, signal: AbortSignal,
): Promise<WorksRead> {
  const { articles, empty } = xTimeline(page)
  if (posts !== 0) await articles.or(empty).first().waitFor({ state: 'visible', timeout })
  const emptyVisible = await empty.count() > 0
  let raw = await visibleXWorks(articles)
  const hadVisible = raw.length > 0
  const works = new Map<string, CreatorWork>()
  let reason: Reason | undefined
  function capture(rows: Awaited<ReturnType<typeof visibleXWorks>>): void {
    for (const row of rows.sort((left, right) => (Date.parse(right.date) || 0) - (Date.parse(left.date) || 0))) {
      const target = row.href ? xLinkTarget(row.href) : undefined
      if (!target || !/^\/[A-Za-z0-9_]{1,15}\/status\/[1-9][0-9]*$/u.test(target.pathname)) {
        reason ??= 'unverified'
        continue
      }
      if (target.pathname.split('/')[1]?.toLowerCase() !== handle.toLowerCase()) continue
      const work = readCreatorWork('x', { title: row.title, url: target.origin + target.pathname,
        likes: xWorkMetric(row.likes, 'likes?|赞|点赞'),
        comments: xWorkMetric(row.comments, 'repl(?:y|ies)|回复'),
        views: xWorkMetric(row.views, 'views?|查看|浏览'),
        shares: xWorkMetric(row.shares, 'reposts?|retweets?|转发|转帖'),
      })
      if (!rememberCreatorWork(works, work)) reason ??= 'unverified'
    }
  }
  capture(raw)
  const limit = posts === undefined ? CREATOR_RECENT_LIMIT : Math.min(posts, CREATOR_RECENT_LIMIT)
  for (let turn = 0; turn < 3 && works.size < limit && !emptyVisible; turn += 1) {
    requireCreatorPage(page, xOrigin, '/' + handle, true)
    if (signal.aborted) break
    try {
      const visible = new Set(raw.flatMap(row => row.href ? [row.href] : []))
      await page.evaluate(() => { window.scrollBy(0, Math.max(400, Math.floor(window.innerHeight * 0.9))) })
      raw = await pollCreator(() => visibleXWorks(articles),
        rows => rows.some(row => row.href !== undefined && row.href !== null && !visible.has(row.href)),
        Math.min(timeout, 2500), signal)
      capture(raw)
    } catch (error) {
      reason ??= browserFailure(error)
      break
    }
  }
  if (works.size > 0) {
    if (posts === 0 || emptyVisible) reason = 'mismatch'
    if (posts !== undefined && works.size < limit) reason ??= 'missing'
    return { recent: [...works.values()].slice(0, CREATOR_RECENT_LIMIT), ...(reason && { reason }) }
  }
  if (posts === 0 && !reason) return { recent: [] }
  if (emptyVisible && posts === undefined && !hadVisible) return { recent: [] }
  return { reason: emptyVisible ? 'mismatch' : reason ?? 'missing' }
}

function observed(count: XCount): boolean {
  return count.exact !== undefined || count.estimated !== undefined
}

async function xProfileCounts(tab: Page, owner: string, timeout: number, signal: AbortSignal): Promise<XProfileCounts> {
  const { column } = xTimeline(tab)
  const profileLink = (...paths: string[]): Locator => column.locator(paths.flatMap(path =>
    [`a[href="/${owner}/${path}" i]`, `a[href="${xOrigin}/${owner}/${path}" i]`]).join(', ')).filter({ visible: true })
  const following = profileLink('following')
  const followers = profileLink('followers', 'verified_followers')
  const firstHeading = column.getByRole('heading').filter({ visible: true }).first()
  const header = tab.getByTestId('TopNavBar').or(firstHeading.locator('..')).filter({ visible: true })
  const postLabel = new RegExp('(?:^|\\n)\\s*' + xNumber + '\\s*(?:Posts?|Tweets?|帖子|推文)\\s*(?=\\n|$)', 'giu')
  let counts: XProfileCounts = { following: {}, followers: {}, posts: {} }
  return pollCreator(async () => {
    requireCreatorPage(tab, xOrigin, '/' + owner, true)
    const [audience, follows, headings] = await Promise.all([
      xLinkCount(followers, 'Followers?|关注者|粉丝'),
      xLinkCount(following, 'Following|正在关注|关注'),
      header.evaluateAll(nodes => nodes.flatMap(node => {
        if (!(node instanceof HTMLElement)) return []
        const names = new Set(Array.from(node.querySelectorAll('h1, h2, [role="heading"]'), item => item.textContent?.trim()))
        return [node.innerText.split(/\r?\n/u).filter(line => !names.has(line.trim())).join('\n')]
      })),
    ])
    const posts = bestXCount(headings.flatMap(text =>
      Array.from(text.normalize('NFKC').matchAll(postLabel), match => xCount(match[1]))))
    counts = { followers: mergeXCount(counts.followers, audience), following: mergeXCount(counts.following, follows),
      posts: mergeXCount(counts.posts, posts) }
    return counts
  }, value => observed(value.followers) && observed(value.posts), timeout, signal)
}

/** Read the signed-in X account's own profile and visible post metrics in a separate tab.
 * @param page - Already verified X session with the account switcher visible.
 * @param timeout - Limit for a page navigation or ready marker.
 * @param signal - Cancels new page operations.
 * @param collect - Inspect the profile's counters and timeline in addition to verifying its identity.
 * @param reportIdentityIssue - Optional sink for the diagnostic when no owner handle could be verified.
 * @returns Verified profile identity and any observed creator data.
 */
export async function readXCreator(
  page: Page, timeout: number, signal: AbortSignal, collect = true, reportIdentityIssue?: (issue: CreatorSyncIssue) => void,
): Promise<{
  readonly identity: string; readonly name: string; readonly creator?: CreatorCollectedSnapshot; readonly issues?: readonly CreatorSyncIssue[]
} | undefined> {
  if (signal.aborted) return
  const resolved = await resolveXIdentity(page, timeout, signal)
  if (signal.aborted) return
  if ('reason' in resolved) {
    reportIdentityIssue?.({ stage: resolved.reason === 'signInRequired' ? 'session' : 'identity', reason: resolved.reason })
    return
  }
  const owner = resolved.value
  const identity = 'x:' + owner.toLowerCase()
  const name = '@' + owner
  if (!collect) return { identity, name }
  const result = await readStage(page, signal, async (tab) => {
    await openCreatorTab(tab, xOrigin, '/' + owner, timeout, signal, true)
    const { column, articles, empty } = xTimeline(tab)
    const heading = column.getByTestId('UserName').filter({ visible: true })
    await heading.or(articles).or(empty).first().waitFor({ state: 'visible', timeout })
    const sessionIssue = await xIdentityIssue(tab, owner, timeout, signal)
    if (sessionIssue) return { issues: [sessionIssue] }
    const counts: StageRead<XProfileCounts> = await xProfileCounts(tab, owner, timeout, signal)
      .then(value => ({ value }), (error: unknown) => ({ reason: browserFailure(error) }))
    const values: XProfileCounts = 'value' in counts ? counts.value : { following: {}, followers: {}, posts: {} }
    const { following, followers, posts } = values
    const works = await xWorks(tab, owner, posts.exact, timeout, signal).catch((error: unknown): WorksRead => ({ reason: browserFailure(error) }))
    requireCreatorPage(tab, xOrigin, '/' + owner, true)
    const currentIssue = await xIdentityIssue(tab, owner, timeout, signal) ?? await xIdentityIssue(page, owner, timeout, signal)
    if (currentIssue) return { issues: [currentIssue] }
    const issues: CreatorSyncIssue[] = []
    if (!observed(followers)) issues.push({ stage: 'followers', reason: 'reason' in counts ? counts.reason : 'missing' })
    if (!observed(posts)) issues.push({ stage: 'dashboard', reason: 'reason' in counts ? counts.reason : 'missing' })
    if (works.reason) issues.push({ stage: 'works', reason: works.reason })
    const approximateMetrics = creatorTotals({ followers: followers.estimated, following: following.estimated,
      posts: works.reason === 'mismatch' ? undefined : posts.estimated })
    const creator: CreatorCollectedSnapshot = { capturedAt: Date.now(),
      metrics: creatorTotals({ followers: followers.exact, following: following.exact,
        posts: works.reason === 'mismatch' ? undefined : posts.exact }),
      ...(Object.keys(approximateMetrics).length > 0 && { approximateMetrics }),
      ...(works.recent !== undefined && { recent: works.recent }), ...(issues.length > 0 && { issues }) }
    return { creator, ...(issues.length > 0 && { issues }) }
  })
  if (signal.aborted) return
  if ('reason' in result) return { identity, name, issues: [{ stage: result.reason === 'signInRequired' ? 'session' : 'dashboard',
    reason: result.reason }] }
  return { identity, name, ...result.value }
}

function zhihuTotal(text: string, label: string): number | undefined {
  const lines = text.normalize('NFKC').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  return uniqueExact(lines.flatMap((line, index) => {
    const cleaned = line.replace(/[:：]$/, '')
    if (cleaned === label) return [creatorIntegerText(lines[index + 1])]
    return cleaned.startsWith(label) ? [creatorIntegerText(cleaned.slice(label.length).replace(/^:/, '').trim())] : []
  }))
}

async function zhihuContent(tab: Page): Promise<Locator> {
  const main = tab.getByRole('main').filter({ visible: true })
  return await main.count() === 1 ? main : tab.locator('body')
}

async function stableZhihuMetrics(
  tab: Page, path: string, content: Locator, parse: (text: string) => ZhihuMetrics,
  complete: (metrics: ZhihuMetrics) => boolean, timeout: number, signal: AbortSignal,
): Promise<ZhihuMetrics> {
  let previous: ZhihuMetrics = { followers: undefined, likes: undefined, views: undefined }
  let stable = previous
  await pollCreator(async () => {
    requireCreatorPage(tab, zhihuOrigin, path)
    const current = parse(await content.innerText({ timeout }))
    requireCreatorPage(tab, zhihuOrigin, path)
    stable = {
      followers: current.followers === previous.followers ? current.followers : undefined,
      likes: current.likes === previous.likes ? current.likes : undefined,
      views: current.views === previous.views ? current.views : undefined,
    }
    previous = current
    return stable
  }, complete, timeout, signal)
  if (stable.followers === undefined && stable.likes === undefined && stable.views === undefined
    && (previous.followers !== undefined || previous.likes !== undefined || previous.views !== undefined)) {
    throw new CreatorPageFailure('timeout')
  }
  return stable
}

async function zhihuOverview(tab: Page, timeout: number, signal: AbortSignal): Promise<ZhihuMetrics> {
  const path = '/creator/analytics'
  await openCreatorTab(tab, zhihuOrigin, path, timeout, signal)
  const content = await zhihuContent(tab)
  const lifetime = content.getByText('累计', { exact: true }).filter({ visible: true })
  const totals = content.getByText(/^(?:赞同总量|阅读总量|关注者总数)(?:\s*[:：]?\s*[0-9０-９][0-9０-９,， ]*)?$/u).filter({ visible: true })
  await lifetime.or(totals).first().waitFor({ state: 'visible', timeout })
  requireCreatorPage(tab, zhihuOrigin, path)
  const cumulative = await lifetime.count() === 1
  if (cumulative) await lifetime.click({ timeout })
  else await totals.first().waitFor({ state: 'visible', timeout })
  return stableZhihuMetrics(tab, path, content, text => ({
    followers: zhihuTotal(text, '关注者总数') ?? (cumulative ? zhihuTotal(text, '关注者') ?? zhihuTotal(text, '粉丝') : undefined),
    likes: zhihuTotal(text, '赞同总量') ?? (cumulative ? zhihuTotal(text, '赞同') : undefined),
    views: zhihuTotal(text, '阅读总量'),
  }), metrics => metrics.likes !== undefined && metrics.views !== undefined, timeout, signal)
}

async function zhihuAudience(tab: Page, timeout: number, signal: AbortSignal): Promise<number | undefined> {
  const path = '/creator/followers'
  await openCreatorTab(tab, zhihuOrigin, path, timeout, signal)
  const content = await zhihuContent(tab)
  const followers = content.getByText(/^关注者(?:总数)?(?:\s*[:：]?\s*[0-9０-９][0-9０-９,， ]*)?$/u).filter({ visible: true })
  await followers.first().waitFor({ state: 'visible', timeout })
  const totals = await stableZhihuMetrics(tab, path, content,
    text => ({ followers: zhihuTotal(text, '关注者总数') ?? zhihuTotal(text, '关注者'), likes: undefined, views: undefined }),
    metrics => metrics.followers !== undefined, timeout, signal)
  return totals.followers
}

function zhihuWorkMetrics(text: string) {
  const labels = ['阅读', '赞同', '评论'] as const
  function collect(pattern: RegExp, labelIndex: number): ReadonlyMap<string, number> {
    const rows = Array.from(text.matchAll(pattern))
    const counts = new Map<string, number>()
    for (const label of labels) {
      const exact = uniqueExact(rows.filter(row => row[labelIndex] === label).map(row => creatorIntegerText(row[3 - labelIndex])))
      if (exact !== undefined) counts.set(label, exact)
    }
    return counts
  }
  // An adjacent metric's number can match in the opposite direction. Prefer the order
  // that accounts for more labels in this row and omit conflicts when equally complete.
  const numberFirst = collect(/(?:^|\s)([0-9][0-9, ]*)\s*(阅读|赞同|评论)(?=\s|$)/gu, 2)
  const labelFirst = collect(/(?:^|\s)(阅读|赞同|评论)[:： ]*([0-9]+(?:[, ][0-9]{3})*)(?![ ,]*[0-9])(?=\s|$)/gu, 1)
  const best = numberFirst.size > labelFirst.size ? numberFirst : labelFirst.size > numberFirst.size ? labelFirst : undefined
  const count = (label: typeof labels[number]): number | undefined => best
    ? best.get(label) : uniqueExact([numberFirst.get(label), labelFirst.get(label)])
  return { views: count('阅读'), likes: count('赞同'), comments: count('评论') }
}

async function zhihuWorks(tab: Page, timeout: number, signal: AbortSignal): Promise<WorksRead> {
  await openCreatorTab(tab, zhihuOrigin, '/creator/manage/creation/all', timeout, signal)
  const scope = await zhihuContent(tab)
  const links = scope.locator('a[href*="zhuanlan.zhihu.com/p/"], a[href*="/answer/"]').filter({ visible: true })
  const empty = scope.getByText(
    /^(?:暂无创作(?:内容|记录)?|暂无作品|暂无已发布作品|暂无已发布的内容|尚未发布作品|尚未发布任何内容)[。！]?$/u,
  ).filter({ visible: true })
  await links.or(empty).first().waitFor({ state: 'visible', timeout })
  const emptyVisible = await empty.count() > 0
  const rows = await links.evaluateAll((nodes, limit) => {
    const articlePath = /\/p\/[1-9][0-9]*$|\/question\/[1-9][0-9]*\/answer\/[1-9][0-9]*$/
    return nodes.slice(0, limit).flatMap(node => {
      if (!(node instanceof HTMLAnchorElement) || !node.getClientRects().length) return []
      const title = node.innerText.trim().split('\n')[0] ?? ''
      let counts = ''
      let pending = false
      let parent = node.parentElement
      for (let depth = 0; parent && depth < 5; depth += 1, parent = parent.parentElement) {
        const works = new Set(Array.from(parent.querySelectorAll('a[href]'), anchor => {
          if (!(anchor instanceof HTMLAnchorElement) || !articlePath.test(anchor.pathname)) return ''
          return anchor.origin + anchor.pathname
        }).filter(Boolean))
        if (works.size > 1) break
        const text = parent.innerText.trim().slice(0, 1200)
        if (/(?:^|\n)\s*(?:待发布|审核中|审核未通过|草稿|未发布|已撤回|仅自己可见)\s*(?:\n|$)/.test(text)) {
          pending = true
          break
        }
        if (!counts && /[0-9]\s*(?:阅读|赞同|评论)|(?:阅读|赞同|评论)[:： ]+[0-9]/.test(text)) {
          counts = text
        }
      }
      return [{ title, url: node.origin + node.pathname, counts, pending }]
    })
  }, CREATOR_RECENT_LIMIT * 5)
  requireCreatorPage(tab, zhihuOrigin, '/creator/manage/creation/all')
  const works = new Map<string, CreatorWork>()
  let invalid = false
  for (const row of rows) {
    if (row.pending) continue
    const work = readCreatorWork('zhihu', { title: row.title, url: row.url, ...zhihuWorkMetrics(row.counts.normalize('NFKC')) })
    if (!rememberCreatorWork(works, work)) invalid = true
    if (works.size === CREATOR_RECENT_LIMIT) break
  }
  if (works.size > 0) return emptyVisible ? { reason: 'mismatch' }
    : { recent: [...works.values()], ...(invalid && { reason: 'unverified' }) }
  if (emptyVisible && !invalid) return { recent: [] }
  return { reason: invalid ? 'unverified' : 'missing' }
}

/** Read lifetime totals and visible works from a signed-in Zhihu creator center.
 * @param page - Browser with a verified own-account identity.
 * @param account - Own-account fields returned by Zhihu.
 * @param timeout - Limit per independent creator operation.
 * @param signal - Cancels additional browser work.
 * @returns Observed totals and works from the current creator session.
 */
export async function readZhihuCreator(
  page: Page, account: Readonly<Record<string, unknown>>, timeout: number, signal: AbortSignal,
): Promise<CreatorCollectedSnapshot | undefined> {
  const accountCount = (value: unknown): number | undefined =>
    typeof value === 'string' ? creatorIntegerText(value) : creatorCount(value)
  const list = readStage(page, signal, tab => zhihuWorks(tab, timeout, signal))
  const overview = await readStage(page, signal, tab => zhihuOverview(tab, timeout, signal))
  const totals = 'value' in overview ? overview.value : undefined
  const audience = totals?.followers === undefined
    ? await readStage(page, signal, tab => zhihuAudience(tab, timeout, signal)) : undefined
  const works = await list
  if (signal.aborted) return
  const selectedFollowers = audience && 'value' in audience ? audience.value : undefined
  const metrics = creatorTotals({ followers: totals?.followers ?? selectedFollowers ?? accountCount(account.follower_count),
    following: accountCount(account.following_count), likes: totals?.likes ?? accountCount(account.voteup_count), views: totals?.views })
  const recent = 'value' in works ? works.value.recent : undefined
  const issues: CreatorSyncIssue[] = []
  if (metrics.followers === undefined) {
    issues.push({ stage: 'followers', reason: audience && 'reason' in audience ? audience.reason : 'missing' })
  }
  if (metrics.likes === undefined || metrics.views === undefined) {
    issues.push({ stage: 'dashboard', reason: 'reason' in overview ? overview.reason : 'missing' })
  }
  const worksIssue = 'reason' in works ? works.reason : works.value.reason
  if (worksIssue) issues.push({ stage: 'works', reason: worksIssue })
  return { capturedAt: Date.now(), metrics, ...(recent !== undefined && { recent }), ...(issues.length > 0 && { issues }) }
}
