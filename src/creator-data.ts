/** First-party creator measurements fetched using the dedicated signed-in profile. */
import type { Page } from 'playwright-core'
import {
  CREATOR_RECENT_LIMIT, creatorCount, creatorTotals, readCreatorSubmission, readCreatorWork,
  type CreatorSnapshot, type CreatorSubmission, type CreatorSyncIssue, type CreatorWork,
} from './creator-data-contract.ts'
import { isBilibiliSubmissionId } from './platform-account-contract.ts'
import { providerRecord } from './result-records.ts'

type PlatformPayload = Readonly<Record<string, unknown>>
type IssueReason = CreatorSyncIssue['reason']
type PayloadReply = { readonly ok: true; readonly payload: PlatformPayload } | { readonly ok: false; readonly reason: IssueReason }
type ListRead<T> = { readonly values?: readonly T[]; readonly reason?: IssueReason }
type ReadOnlyQuery = { readonly referer: string; readonly data?: Readonly<Record<string, unknown>> }

/** An exact snapshot alongside the collector stages that could not be verified. */
export type CreatorCollectedSnapshot = CreatorSnapshot & { readonly issues?: readonly CreatorSyncIssue[] }

/** Read the signed-in platform response and keep transport and sign-in failures distinct.
 * @param page - Platform-specific browser session.
 * @param url - The first-party endpoint already used by this collector.
 * @param timeout - Maximum HTTP wait.
 * @param query - Official page referer and optional read-only POST criteria.
 * @returns The parsed response or an allowlisted reason for an unsuccessful request.
 */
export async function readCreatorPayload(page: Page, url: string, timeout: number, query?: ReadOnlyQuery): Promise<PayloadReply> {
  const options = { timeout, maxRedirects: 0, ...(query && { headers: { Referer: query.referer } }) }
  try {
    const response = query?.data === undefined ? await page.request.get(url, options)
      : await page.request.post(url, { ...options, data: query.data })
    try {
      if (!response.ok()) return { ok: false, reason: response.status() === 401 ? 'signInRequired' : 'unavailable' }
      const body = await response.text()
      if (body.length > 2 * 1024 * 1024) return { ok: false, reason: 'unverified' }
      const payload = providerRecord(JSON.parse(body, (key, value: unknown, context?: { readonly source?: string }) => {
        const source = context?.source
        // Keep Juejin article and user IDs exact when JSON encodes them as integers.
        return (key === 'article_id' || key === 'user_id') && typeof value === 'number'
          && source !== undefined && /^[1-9][0-9]{0,30}$/u.test(source) ? source : value
      }))
      return payload ? { ok: true, payload } : { ok: false, reason: 'unverified' }
    } finally {
      await response.dispose()
    }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return { ok: false, reason: error instanceof SyntaxError ? 'unverified' : error.name === 'TimeoutError' ? 'timeout' : 'unavailable' }
  }
}

/** Read JSON from a first-party creator endpoint with the current browser's cookies.
 * @param page - Dedicated first-party account browser.
 * @param url - Fixed platform endpoint or URL built from a validated platform identifier.
 * @param timeout - Limit for this request.
 * @param query - Official page referer and optional read-only POST criteria.
 * @returns The platform reply if the request succeeded.
 */
export async function creatorJson(
  page: Page, url: string, timeout: number, query?: ReadOnlyQuery,
): Promise<PlatformPayload | undefined> {
  const reply = await readCreatorPayload(page, url, timeout, query)
  return reply.ok ? reply.payload : undefined
}

function bilibiliData(reply: PayloadReply): PlatformPayload | undefined {
  if (reply.ok && reply.payload.code === 0) return providerRecord(reply.payload.data)
}

function bilibiliIssue(reply: PayloadReply): IssueReason {
  if (!reply.ok) return reply.reason
  if (reply.payload.code === -101) return 'signInRequired'
  return reply.payload.code === 0 ? 'missing' : 'unverified'
}

function workId(value: unknown): string {
  return typeof value === 'string' ? value : creatorCount(value) !== undefined ? String(value) : ''
}

function count(value: unknown): number | undefined {
  return creatorCount(typeof value === 'string' && /^[0-9]+$/u.test(value) ? Number(value) : value)
}

/** Keep the first verified work for a permalink and fill only its missing fields.
 * @param works - Ordered collection of validated works.
 * @param work - Another normalized row for an actual work.
 * @returns Whether the row has a recognized permalink.
 */
export function rememberCreatorWork(works: Map<string, CreatorWork>, work: CreatorWork | undefined): boolean {
  if (!work?.url) return false
  const previous = works.get(work.url)
  works.set(work.url, previous ? { ...work, ...previous, title: previous.title || work.title } : work)
  return true
}

function recentWorks(
  rows: unknown, total: number | undefined, parse: (item: PlatformPayload) => CreatorWork | 'mismatch' | undefined,
): ListRead<CreatorWork> {
  if (!Array.isArray(rows)) return { reason: 'missing' }
  if (rows.length === 0) return total ? { reason: 'mismatch' } : { values: [] }
  const works = new Map<string, CreatorWork>()
  let reason: IssueReason | undefined
  for (const value of rows) {
    const row = providerRecord(value)
    const item = row && parse(row)
    if (item === 'mismatch') return { reason: 'mismatch' }
    if (!rememberCreatorWork(works, item)) reason ??= 'unverified'
    if (works.size === CREATOR_RECENT_LIMIT) break
  }
  if (total === 0 && works.size) reason = 'mismatch'
  return { ...(works.size && { values: [...works.values()] }), ...(reason && { reason }) }
}

function bilibiliArchive(row: PlatformPayload): PlatformPayload {
  return providerRecord(row.Archive) ?? providerRecord(row.archive) ?? row
}

function bilibiliArchiveRows(archives: PlatformPayload | undefined): unknown {
  return Array.isArray(archives?.arc_audits) ? archives.arc_audits : archives?.archives
}

function archiveState(value: unknown): number | undefined {
  const numeric = typeof value === 'string' && /^-?[0-9]+$/u.test(value) ? Number(value) : value
  return typeof numeric === 'number' && Number.isSafeInteger(numeric) ? numeric : undefined
}

function bilibiliSubmissions(archives: PlatformPayload, mid: number): ListRead<CreatorSubmission> {
  const rows = bilibiliArchiveRows(archives)
  if (!Array.isArray(rows)) return { reason: 'missing' }
  const submissions = new Map<string, CreatorSubmission>()
  let invalid = false
  for (const value of rows) {
    const row = providerRecord(value)
    const archive = row && bilibiliArchive(row)
    const state = archiveState(archive?.state)
    if (!archive || state === undefined) {
      invalid = true
      continue
    }
    if (archive.mid !== undefined && count(archive.mid) !== mid) return { reason: 'mismatch' }
    const status = state === -1 || state === -2 || state === -30 ? 'reviewing'
      : state === -4 ? 'rejected' : undefined
    if (!status) continue
    const aid = workId(archive.aid)
    const id = isBilibiliSubmissionId(archive.bvid) ? archive.bvid : aid && 'av' + aid
    const ctime = count(archive.ctime)
    const item = readCreatorSubmission({ id, title: archive.title, status, submittedAt: ctime === undefined ? undefined : ctime * 1000 })
    if (item) submissions.set(item.id, item)
    else invalid = true
    if (submissions.size === CREATOR_RECENT_LIMIT) break
  }
  return { ...(!invalid || submissions.size > 0 ? { values: [...submissions.values()] } : {}), ...(invalid && { reason: 'unverified' }) }
}

function addIssue(issues: CreatorSyncIssue[], stage: CreatorSyncIssue['stage'], reason?: IssueReason): void {
  if (reason && !issues.some(item => item.stage === stage)) issues.push({ stage, reason })
}
/** Read own-account totals and published archives from the Bilibili creator center.
 * @param page - Verified Bilibili browser.
 * @param mid - Numeric identity read from the signed-in navigation data.
 * @param timeout - Limit per independent first-party request.
 * @returns Observed metrics and published videos.
 */
export async function bilibiliCreatorSnapshot(page: Page, mid: number, timeout: number): Promise<CreatorCollectedSnapshot> {
  const archivesUrl = 'https://member.bilibili.com/x/web/archives'
  const [navReply, statsReply, archivesReply, submissionsReply] = await Promise.all([
    readCreatorPayload(page, 'https://api.bilibili.com/x/web-interface/nav/stat', timeout),
    readCreatorPayload(page, 'https://member.bilibili.com/x/web/index/stat', timeout),
    readCreatorPayload(page, `${archivesUrl}?status=pubed&pn=1&ps=${CREATOR_RECENT_LIMIT}`, timeout),
    readCreatorPayload(page, `${archivesUrl}?status=is_pubing,not_pubed&pn=1&ps=${CREATOR_RECENT_LIMIT}&coop=1&interactive=1`, timeout),
  ])
  const nav = bilibiliData(navReply)
  const navMatches = nav?.mid === undefined || count(nav.mid) === mid
  const navFollowers = navMatches ? count(nav?.follower) : undefined
  const navFollowing = navMatches ? count(nav?.following) : undefined
  const relationReply = navFollowers === undefined || navFollowing === undefined
    ? await readCreatorPayload(page, `https://api.bilibili.com/x/relation/stat?vmid=${mid}`, timeout) : undefined
  const relation = relationReply && bilibiliData(relationReply)
  const relationMatches = relation?.mid === undefined || count(relation.mid) === mid
  const followers = navFollowers ?? (relationMatches ? count(relation?.follower) : undefined)
  const following = navFollowing ?? (relationMatches ? count(relation?.following) : undefined)
  const stats = bilibiliData(statsReply)
  const archives = bilibiliData(archivesReply)
  const posts = count(providerRecord(archives?.page)?.count)
  const recent = recentWorks(bilibiliArchiveRows(archives), posts, (value) => {
    const archive = bilibiliArchive(value)
    if (archive.mid !== undefined && count(archive.mid) !== mid) return 'mismatch'
    if (archive.state !== undefined && archiveState(archive.state) !== 0) return
    const stats = providerRecord(value.stat) ?? providerRecord(value.Stat) ?? providerRecord(archive.stat)
    return readCreatorWork('bilibili', { title: archive.title, url: 'https://www.bilibili.com/video/' + workId(archive.bvid ?? value.bvid),
      cover: archive.cover,
      views: count(stats?.view), likes: count(stats?.like), comments: count(stats?.reply) })
  })
  const metrics = creatorTotals({ followers, following, likes: count(stats?.total_like), views: count(stats?.total_click),
    posts: posts === 0 && recent.values?.length ? undefined : posts })
  const submissionData = bilibiliData(submissionsReply)
  const submissions = submissionData && bilibiliSubmissions(submissionData, mid)
  const issues: CreatorSyncIssue[] = []
  if (followers === undefined) {
    addIssue(issues, 'followers', !navMatches || !relationMatches ? 'mismatch'
      : relation ? 'missing' : bilibiliIssue(relationReply ?? navReply))
  }
  if (metrics.likes === undefined || metrics.views === undefined) addIssue(issues, 'dashboard', bilibiliIssue(statsReply))
  addIssue(issues, 'works', archives ? recent.reason : bilibiliIssue(archivesReply))
  addIssue(issues, 'works', submissionData ? submissions?.reason : bilibiliIssue(submissionsReply))
  return { capturedAt: Date.now(), metrics, ...(recent.values && { recent: recent.values }),
    ...(submissions?.values && { submissions: submissions.values }), ...(issues.length && { issues }) }
}

function juejinWork(value: PlatformPayload, userId: string): CreatorWork | 'mismatch' | undefined {
  const article = providerRecord(value.article_info)
  if (!article) return
  const author = article.user_id ?? providerRecord(value.author_user_info)?.user_id
  if (author !== undefined && workId(author) !== userId) return 'mismatch'
  return readCreatorWork('juejin', { title: article.title, url: 'https://juejin.cn/post/' + workId(article.article_id ?? value.article_id),
    views: count(article.view_count), likes: count(article.digg_count), comments: count(article.comment_count) })
}

function completeJuejinWorks(result: PlatformPayload | undefined, userId: string): readonly CreatorWork[] | undefined {
  if (result?.has_more !== false || !Array.isArray(result.data)) return
  const works = result.data.map((row: unknown) => {
    const value = providerRecord(row)
    return value && juejinWork(value, userId)
  })
  if (works.every(work => work !== undefined && work !== 'mismatch')
    && new Set(works.map(work => work.url)).size === works.length) return works
}

function sumWorkCounts(works: readonly CreatorWork[] | undefined, key: 'views' | 'likes'): number | undefined {
  if (!works) return
  const counts = works.map(work => work[key])
  if (counts.every(value => value !== undefined)) return creatorCount(counts.reduce((sum, value) => sum + value, 0))
}

/** Read creator totals and recent published articles for the verified Juejin identity.
 * @param page - Current Juejin browser.
 * @param userId - Identity returned for the signed-in user.
 * @param account - Own-account overview returned by Juejin.
 * @param timeout - Limit for the article list request.
 * @returns Observed metrics and published articles.
 */
export async function juejinCreatorSnapshot(
  page: Page, userId: string, account: PlatformPayload, timeout: number,
): Promise<CreatorCollectedSnapshot> {
  const reply = await readCreatorPayload(page, 'https://api.juejin.cn/content_api/v1/article/query_list', timeout, {
    referer: 'https://juejin.cn/', data: { user_id: userId, sort_type: 2, cursor: '0', limit: 20 },
  })
  const result = reply.ok && reply.payload.err_no === 0 ? reply.payload : undefined
  const declaredPosts = count(account.post_article_count) ?? count(result?.count)
  const fullList = completeJuejinWorks(result, userId)
  const complete = declaredPosts === undefined || fullList?.length === declaredPosts ? fullList : undefined
  const posts = declaredPosts ?? complete?.length
  const recent = recentWorks(result?.data, posts, value => juejinWork(value, userId))
  const metrics = creatorTotals({ followers: count(account.follower_count), following: count(account.followee_count),
    likes: count(account.got_digg_count) ?? sumWorkCounts(complete, 'likes'),
    views: count(account.got_view_count) ?? sumWorkCounts(complete, 'views'),
    posts: posts === 0 && recent.values?.length ? undefined : posts })
  const issues: CreatorSyncIssue[] = []
  if (metrics.followers === undefined) addIssue(issues, 'followers', 'missing')
  if (metrics.likes === undefined || metrics.views === undefined) addIssue(issues, 'dashboard', 'missing')
  addIssue(issues, 'works', !reply.ok ? reply.reason : !result ? 'unverified' : recent.reason)
  return { capturedAt: Date.now(), metrics, ...(recent.values && { recent: recent.values }), ...(issues.length && { issues }) }
}
