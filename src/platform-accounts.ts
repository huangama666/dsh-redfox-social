/** Owner-only first-party creator sign-in through per-platform browser profiles. */
import { randomUUID } from 'node:crypto'
import { closeSync, constants, lstatSync, openSync } from 'node:fs'
import { lstat, mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { chromium, type BrowserContext, type Page } from 'playwright-core'
import { submitBilibiliReview } from './bilibili-handoff.ts'
import {
  composerDraftPlatforms, composerMediaLimit, domesticMediaComposers, isPlatformAccountId,
  PLATFORM_ACCOUNT_IDS, PLATFORM_ARTICLE_MEDIA_LIMIT,
  supportsComposerMedia, supportsWechatDraftMedia,
  type PlatformAccountAction, type PlatformAccountFailure,
  type PlatformAccountId, type PlatformAccountStatus, type PlatformAccountsRequest, type PlatformAccountsResult,
  type ComposerDraft, type PlatformSubmissionBlockedReason, type PlatformSubmissionRequest, type PlatformSubmissionResult, type PublicationRetryId,
} from './platform-account-contract.ts'
import { prepareComposerDraft, type ComposerFile } from './composer-draft.ts'
import { readXCreator, readZhihuCreator } from './creator-browser-data.ts'
import { readDomesticCreator } from './creator-dashboard-data.ts'
import { submitCreatorVideoFromBrowser } from './creator-video-submission.ts'
import { submitDomesticMediaFromBrowser } from './domestic-submission.ts'
import { actOnDouyinSms, hasDouyinVerification, readDouyinSmsPrompt } from './douyin-verification.ts'
import {
  creatorCount as count, creatorProjection, readCreatorHistory, readCreatorSnapshot, readCreatorSyncStatus, retainCreatorHistory,
  type CreatorObservation, type CreatorPlatformData, type CreatorSnapshot, type CreatorSyncIssue, type CreatorSyncStatus,
} from './creator-data-contract.ts'
import { bilibiliCreatorSnapshot, juejinCreatorSnapshot, readCreatorPayload } from './creator-data.ts'
import {
  editorialLimits, isEditorialId, readPostMediaAssets, readPublicationTopics, type BilibiliReview, type PublicationHandoffPlatform,
  type EditorialPostId, type PlatformDraftEditor, type PlatformDraftResult,
} from './editorial-contract.ts'
import { prepareDomesticComposer } from './media-composer.ts'
import { submitJuejinFromBrowser } from './juejin-submission.ts'
import { readStudioAsset } from './studio-asset-source.ts'
import { isStudioVideoType, STUDIO_ASSET_BYTES, type StudioArtifactId } from './studio-contract.ts'
import type { StudioStore } from './studio-store.ts'
import { readPublicationReceipt } from './publication-receipt.ts'
import { blocksSensitivePublication } from './publication-guard.ts'
import { saveToutiaoBrowserDraft, submitToutiaoFromBrowser } from './toutiao-editor.ts'
import { saveWechatBrowserDraft } from './wechat-draft.ts'
import { submitXFromBrowser } from './x-submission.ts'
import { submitZhihuFromBrowser } from './zhihu-submission.ts'

interface Platform {
  readonly home: string
  readonly composer?: string
  readonly markers?: readonly string[]
  readonly dashboardPath?: RegExp
}

const platforms: Readonly<Record<PlatformAccountId, Platform>> = {
  xiaohongshu: { home: 'https://creator.xiaohongshu.com/new/home', composer: '/publish/publish?source=official', dashboardPath: /^\/(?:new\/)?(?:home|publish|manage|statistics)(?:\/|$)/,
    markers: ['发布笔记', '笔记管理', '数据看板'] },
  douyin: { home: 'https://creator.douyin.com/', composer: '/creator-micro/content/upload', dashboardPath: /^\/creator-micro\//,
    markers: ['发布作品', '作品管理', '数据中心'] },
  gongzhonghao: { home: 'https://mp.weixin.qq.com/' },
  shipinhao: { home: 'https://channels.weixin.qq.com/', composer: '/platform/post/list', dashboardPath: /^\/platform\//,
    markers: ['发表视频', '内容管理', '数据中心'] },
  kuaishou: { home: 'https://cp.kuaishou.com/', composer: '/article/publish/video', dashboardPath: /^\/(?:article|profile|data)\//,
    markers: ['发布视频', '作品管理', '数据中心'] },
  bilibili: { home: 'https://member.bilibili.com/', composer: '/platform/upload/video/frame' },
  jinritoutiao: { home: 'https://mp.toutiao.com/', composer: '/profile_v4/graphic/publish', dashboardPath: /^\/profile_v4\//,
    markers: ['发布作品', '作品管理', '数据中心'] },
  weibo: { home: 'https://weibo.com/', dashboardPath: /^\/(?:mygroups|u)\//, markers: ['我的主页', '我的粉丝', '创作中心'] },
  zhihu: { home: 'https://www.zhihu.com/creator', composer: 'https://zhuanlan.zhihu.com/write', dashboardPath: /^\/creator(?:\/|$)/,
    markers: ['创作管理', '数据分析', '收益中心'] },
  x: { home: 'https://x.com/home', composer: '/compose/post' },
  juejin: { home: 'https://juejin.cn/creator/home', composer: '/editor/drafts/new?v=2' },
}

interface AccountDetails {
  readonly name?: string
  readonly followers?: number
}

interface PlatformFollowerObservation {
  readonly capturedAt: number
  readonly count: number
}

interface Verification extends AccountDetails {
  readonly verifiedAt: number
  readonly identity?: string
  readonly followerHistory?: readonly PlatformFollowerObservation[]
  readonly creator?: CreatorSnapshot
  readonly creatorHistory?: readonly CreatorObservation[]
}

interface BrowserSession {
  readonly context: BrowserContext
  readonly lease: DatabaseSync
  closed: boolean
  verification?: { readonly id: string; readonly page: Page; readonly signal: AbortSignal; busy?: true }
}

interface AccountBrowserOptions {
  /** Deadline for each browser launch, navigation, and verification operation. */
  readonly timeoutMs: number
  /** Deadline for first-party video uploads or owner verification. */
  readonly uploadTimeoutMs: number
  /** False disables automatic editor opening and draft transfer through the account route. */
  readonly allowPublishing?: boolean
  /** Read an authorized library attachment before transferring it to the platform. */
  readonly readAsset: StudioStore['artifact']
  /** Report an operation failure without including page, profile, or credential data. */
  readonly report: (reason: PlatformAccountFailure, platform: PlatformAccountId | undefined) => void
}

type PublicationHandoffCommand = {
  readonly action: 'publication-handoff'
  readonly platform: PublicationHandoffPlatform
  readonly postId: EditorialPostId
  readonly draft: ComposerDraft
  readonly onPrepared: (page: Page) => void
  readonly retryId?: PublicationRetryId
}

type HandoffPreparation = { readonly prepared: true }
  | { readonly prepared: false; readonly reason: PlatformSubmissionBlockedReason }

type PlatformDraftCommand = {
  readonly action: 'platform-draft'
  readonly platform: PlatformDraftEditor
  readonly draft: ComposerDraft
  readonly reserve: () => boolean
}

type CreatorSyncCommand = { readonly action: 'sync-creator'; readonly platform: PlatformAccountId }
type CompletedCreatorSync = Exclude<CreatorSyncStatus, { readonly state: 'syncing' }>

class AccountBrowserError extends Error {
  constructor(readonly reason: PlatformAccountFailure, readonly creatorIssue?: CreatorSyncIssue) { super(reason) }
}

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

function parseAction(input: unknown): PlatformAccountsRequest | undefined {
  const value = object(input)
  if (value?.action === 'douyin-sms') {
    if (!isEditorialId(value.id)) return
    if (value.operation === 'send') return { action: 'douyin-sms', id: value.id, operation: 'send' }
    if (value.operation === 'confirm' && typeof value.code === 'string' && /^\d{4,6}$/u.test(value.code)) {
      return { action: 'douyin-sms', id: value.id, operation: 'confirm', code: value.code }
    }
    return
  }
  if (!value || !isPlatformAccountId(value.platform)) return
  const { action, platform } = value
  if (action !== 'publish') {
    if (action === 'open' || action === 'verify' || action === 'clear') return { action, platform }
    return
  }
  if (value.draft === undefined) return { action, platform }
  const draft = object(value.draft)
  const domestic = domesticMediaComposers.some(item => item === platform)
  if ((!domestic && !composerDraftPlatforms.some(supported => supported === platform))
    || typeof draft?.title !== 'string' || typeof draft.body !== 'string'
    || draft.title.length > editorialLimits.title || draft.body.length > editorialLimits.body) return
  const title = draft.title.trim()
  const body = draft.body.trim()
  const topics = draft.topics === undefined ? [] : readPublicationTopics(draft.topics)
  if (!topics || (platform === 'jinritoutiao' && topics.length > 5)) return
  const mediaAssets = draft.mediaAssets === undefined ? [] : readPostMediaAssets(draft.mediaAssets)
  if (!mediaAssets || mediaAssets.length > composerMediaLimit(platform) || (domestic && mediaAssets.length === 0)) return
  if (!title || (platform === 'x' ? Array.from([title, body].filter(Boolean).join('\n\n')).length > 280
    : !domestic && platform !== 'weibo' && !body && !(platform === 'jinritoutiao' && mediaAssets.length))) return
  const reviewed = { title, body, ...(topics.length && { topics }), ...(mediaAssets.length > 0 && { mediaAssets }) }
  if (blocksSensitivePublication(reviewed)) return
  return { action, platform, draft: reviewed }
}

function absent(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

function accountDetails(name: unknown, followers: unknown): AccountDetails {
  const label = typeof name === 'string' ? name.trim().slice(0, 150) : ''
  const total = count(followers)
  return { ...(label && { name: label }), ...(total !== undefined && { followers: total }) }
}

function observation(value: unknown): value is PlatformFollowerObservation {
  const row = object(value)
  return row !== undefined && count(row.capturedAt) !== undefined && count(row.count) !== undefined
}

function validIdentity(value: unknown, platform: PlatformAccountId): value is string {
  if (typeof value !== 'string') return false
  if (platform === 'x') return /^x:[a-z0-9_]{1,15}$/.test(value)
  if (platform === 'zhihu') return /^zhihu:[A-Za-z0-9_-]{1,96}$/.test(value)
  const prefix = platform + ':'
  if (value.startsWith(prefix)) return /^[A-Za-z0-9_.-]{1,64}$/.test(value.slice(prefix.length))
  return /^[1-9][0-9]{0,30}$/.test(value)
}

const utcDayMs = 24 * 60 * 60 * 1000

function updatedVerification(checked: Extract<CheckResult, { state: 'verified' }>, previous: Verification | undefined, verifiedAt: number): Verification {
  const { identity, followers, name } = checked
  const details = accountDetails(name, followers)
  const fresh = measuredCreator(checked.creator)
  if (identity === undefined) return { verifiedAt, ...details, ...(fresh && { creator: fresh }) }
  const day = Math.floor(verifiedAt / utcDayMs)
  const same = previous?.identity === identity ? previous : undefined
  const history = same?.followerHistory ?? []
  const followerHistory = history.filter(row => {
    const priorDay = Math.floor(row.capturedAt / utcDayMs)
    return priorDay >= day - 7 && (followers === undefined ? priorDay <= day : priorDay < day)
  })
  if (followers !== undefined) followerHistory.push({ capturedAt: verifiedAt, count: followers })
  const creator = fresh ?? same?.creator
  const previousSamples = same?.creatorHistory ?? history.map(row => ({ capturedAt: row.capturedAt, metrics: { followers: row.count } }))
  const creatorHistory = fresh && Object.keys(fresh.metrics).length > 0 ? retainCreatorHistory(previousSamples, fresh) : previousSamples
  return { verifiedAt, identity, ...details,
    ...(followerHistory.length > 0 && { followerHistory }),
    ...(creator && { creator, creatorHistory }) }
}

function measuredCreator(sample: CreatorSnapshot | undefined): CreatorSnapshot | undefined {
  if (sample && (sample.recent !== undefined || sample.submissions !== undefined || sample.weekly !== undefined || sample.daily !== undefined
    || Object.keys(sample.metrics).length > 0 || (sample.approximateMetrics && Object.keys(sample.approximateMetrics).length > 0))) return sample
}

function savedSample(record: Verification | undefined): CreatorSnapshot | undefined {
  return record?.creator ?? (record?.followers === undefined ? undefined : {
    capturedAt: record.verifiedAt, metrics: { followers: record.followers },
  })
}

async function directory(path: string): Promise<boolean> {
  const info = await lstat(path).catch(error => { if (!absent(error)) throw error })
  if (!info) return false
  if (!info.isDirectory()) throw new AccountBrowserError('storage')
  return true
}

async function ensureDirectory(path: string): Promise<void> {
  await mkdir(path, { mode: 0o700 }).catch(error => { if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error })
  await directory(path)
}

async function readVerification(profile: string, platform: PlatformAccountId, includeData = true): Promise<Verification | undefined> {
  const path = join(profile, 'last-verified.json')
  const info = await lstat(path).catch(error => { if (!absent(error)) throw error })
  if (!info) return
  if (!info.isFile() || info.size > 96 * 1024) throw new AccountBrowserError('storage')
  const bytes = await readFile(path, 'utf8').catch(error => { if (!absent(error)) throw error })
  if (bytes === undefined) return
  const value = object(JSON.parse(bytes))
  if (!value || typeof value.verifiedAt !== 'number' || count(value.verifiedAt) === undefined
    || (value.name !== undefined && (typeof value.name !== 'string' || value.name.length > 150))
    || (value.identity !== undefined && !validIdentity(value.identity, platform))) {
    throw new AccountBrowserError('storage')
  }
  const login = { verifiedAt: value.verifiedAt, ...accountDetails(value.name, undefined),
    ...(typeof value.identity === 'string' && { identity: value.identity }) }
  if (!includeData) return login
  if ((value.followers !== undefined && count(value.followers) === undefined)
    || (value.followerHistory !== undefined && (!Array.isArray(value.followerHistory)
      || value.followerHistory.length > 8 || !value.followerHistory.every(observation)))) throw new AccountBrowserError('storage')
  const creator = value.creator === undefined ? undefined : readCreatorSnapshot(platform, value.creator)
  const creatorHistory = value.creatorHistory === undefined ? undefined : readCreatorHistory(value.creatorHistory)
  if ((value.creator !== undefined && creator === undefined)
    || (value.creatorHistory !== undefined && creatorHistory === undefined)) throw new AccountBrowserError('storage')
  return { ...login, ...accountDetails(undefined, value.followers),
    ...(Array.isArray(value.followerHistory) && { followerHistory: value.followerHistory }),
    ...(creator && { creator }), ...(creatorHistory && { creatorHistory }) }
}

async function saveVerification(profile: string, verification: Verification): Promise<void> {
  const path = join(profile, 'last-verified.json')
  const temporary = `${path}.tmp`
  await rm(temporary, { force: true })
  await writeFile(temporary, JSON.stringify(verification), { mode: 0o600, flag: 'wx' })
  await rename(temporary, path)
}

async function readCreatorSyncRecord(path: string): Promise<CompletedCreatorSync | undefined> {
  const info = await lstat(path).catch(error => { if (!absent(error)) throw error })
  if (!info) return
  if (!info.isFile() || info.size > 4096) throw new AccountBrowserError('storage')
  const bytes = await readFile(path, 'utf8').catch(error => { if (!absent(error)) throw error })
  if (bytes === undefined) return
  const status = readCreatorSyncStatus(JSON.parse(bytes))
  if (!status || status.state === 'syncing') throw new AccountBrowserError('storage')
  return status
}

async function saveCreatorSyncRecord(path: string, status: CompletedCreatorSync): Promise<void> {
  const temporary = `${path}.${randomUUID()}.tmp`
  const file = await open(temporary, 'wx', 0o600)
  try {
    try {
      await file.writeFile(JSON.stringify(status))
    } finally {
      await file.close()
    }
    await rename(temporary, path)
  } catch (error) {
    await rm(temporary, { force: true }).catch(cleanupError => { if (!absent(cleanupError)) throw cleanupError })
    throw error
  }
}

function failedSync(issue: CreatorSyncIssue): CompletedCreatorSync {
  return { state: 'failed', checkedAt: Date.now(), issues: [issue] }
}

function withSyncStorageIssue(status: CompletedCreatorSync, dataReadable: boolean): CompletedCreatorSync {
  const issue = { stage: 'storage', reason: 'storage' } as const
  const issues = status.issues.some(item => item.stage === 'storage') ? status.issues : [...status.issues, issue]
  return { ...status, state: !dataReadable || status.state === 'failed' ? 'failed' : 'partial', issues }
}

function acquireLease(path: string): DatabaseSync {
  const entry = lstatSync(path, { throwIfNoEntry: false })
  if (entry && !entry.isFile()) throw new AccountBrowserError('storage')
  const flags = constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY | (process.platform === 'win32' ? 0 : constants.O_NOFOLLOW)
  closeSync(openSync(path, flags, 0o600))
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout = 0; BEGIN IMMEDIATE;')
    return db
  } catch (error) {
    db.close()
    if (error instanceof Error && 'errcode' in error && error.errcode === 5) throw new AccountBrowserError('busy')
    throw error
  }
}

async function openBrowser(profile: string, timeout: number): Promise<BrowserContext> {
  const deadline = performance.now() + timeout
  const env = Object.fromEntries(Object.entries(process.env).flatMap(([name, value]) =>
    value !== undefined && !/KEY|SECRET|TOKEN|PASSWORD|COOKIE/iu.test(name) ? [[name, value]] : []))
  for (const channel of ['chrome', 'msedge', undefined]) {
    const remaining = Math.ceil(deadline - performance.now())
    if (remaining <= 0) break
    try {
      return await chromium.launchPersistentContext(profile, {
        ...(channel !== undefined && { channel }), headless: false, timeout: remaining, viewport: null, acceptDownloads: false,
        env, chromiumSandbox: true, ignoreDefaultArgs: ['--password-store=basic', '--use-mock-keychain'],
      })
    } catch (error) {
      if (channel === undefined || !(error instanceof Error)) throw new AccountBrowserError('browser')
    }
  }
  throw new AccountBrowserError('browser')
}

function officialPage(page: Page, platform: Platform): boolean {
  const web = new URL(page.url())
  return web.origin === new URL(platform.home).origin
    || (platform.composer !== undefined && web.origin === new URL(platform.composer, platform.home).origin)
}

async function fillOfficialPassword(page: Page, platform: Platform, password: string, timeout: number, signal: AbortSignal): Promise<boolean> {
  const origin = new URL(platform.home).origin
  if (signal.aborted || new URL(page.url()).origin !== origin) return false
  const fields = page.locator('input[type="password"]:not([autocomplete="new-password"])').filter({ visible: true })
  if (await fields.count() !== 1) return false
  const field = await fields.elementHandle({ timeout })
  if (!field) return false
  try {
    const isLogin = await field.evaluate((input, expected) => {
      if (!(input instanceof HTMLInputElement) || input.value || input.disabled || input.readOnly || location.origin !== expected) return false
      const form = input.form
      if (form && new URL(form.action, location.href).origin !== expected) return false
      const parent = form ?? input.closest('[role="dialog"]')
      const buttons = parent?.querySelectorAll('button, input[type="submit"], [role="button"]') ?? []
      return /(?:^|\/)(?:login|signin|sign-in)(?:\/|$)/i.test(location.pathname) || Array.from(buttons).some(button => {
        const label = (button instanceof HTMLInputElement ? button.value : button.textContent)?.trim()
        return label !== undefined && /^(?:登录|登入|登錄|继续登录|log in|sign in)$/i.test(label)
      })
    }, origin)
    if (!isLogin || signal.aborted || new URL(page.url()).origin !== origin) return false
    await field.fill(password, { timeout })
    await page.bringToFront().catch(() => undefined)
    return true
  } finally {
    await field.dispose()
  }
}

type CheckResult = ({ readonly state: 'signInRequired' | 'unverified' }
  | ({ readonly state: 'verified'; readonly identity?: string; readonly creator?: CreatorSnapshot } & AccountDetails))
  & { readonly issues?: readonly CreatorSyncIssue[] }

const signInRequired: CheckResult = { state: 'signInRequired', issues: [{ stage: 'session', reason: 'signInRequired' }] }
const unverified: CheckResult = { state: 'unverified', issues: [{ stage: 'identity', reason: 'unverified' }] }

function identityFailure(reason: CreatorSyncIssue['reason']): CheckResult {
  return reason === 'signInRequired' ? signInRequired : { state: 'unverified', issues: [{ stage: 'identity', reason }] }
}

function verifiedSnapshot(
  identity: string, name: unknown, snapshot?: CreatorSnapshot & { readonly issues?: readonly CreatorSyncIssue[] },
  fallbackIssues?: readonly CreatorSyncIssue[],
): CheckResult {
  if (!snapshot) return { state: 'verified', identity, ...accountDetails(name, undefined), ...(fallbackIssues && { issues: fallbackIssues }) }
  const { issues, ...creator } = snapshot
  const diagnostics = issues ?? fallbackIssues
  return { state: 'verified', identity, ...accountDetails(name, creator.metrics.followers), creator,
    ...(diagnostics && { issues: diagnostics }) }
}

function numericCreatorId(value: unknown): string | undefined {
  if (typeof value === 'string' && /^[1-9][0-9]{0,30}$/u.test(value)) return value
  const number = count(value)
  if (number) return String(number)
}

async function verify(page: Page, id: PlatformAccountId, timeout: number, signal: AbortSignal, collect: boolean): Promise<CheckResult> {
  if (signal.aborted || page.isClosed()) return unverified
  const platform = platforms[id]
  let identityIssue: CheckResult | undefined
  if (id === 'bilibili') {
    const ownUrl = 'https://api.bilibili.com/x/web-interface/nav'
    const reply = await readCreatorPayload(page, ownUrl, timeout)
    if (!reply.ok) identityIssue = identityFailure(reply.reason)
    const payload = reply.ok ? reply.payload : undefined
    const account = object(payload?.data)
    if (payload?.code === 0 && account?.isLogin === true) {
      const identity = numericCreatorId(account.mid)
      const mid = identity === undefined ? undefined : count(Number(identity))
      if (!identity || !mid) return { state: 'verified', ...accountDetails(account.uname, undefined),
        issues: [{ stage: 'identity', reason: 'unverified' }] }
      if (!collect) return verifiedSnapshot(identity, account.uname)
      const creator = await bilibiliCreatorSnapshot(page, mid, timeout)
      if (signal.aborted) return unverified
      const refreshed = await readCreatorPayload(page, ownUrl, timeout)
      if (!refreshed.ok) return identityFailure(refreshed.reason)
      const current = refreshed.payload.code === 0 ? object(refreshed.payload.data) : undefined
      if (current?.isLogin === false) return signInRequired
      if (current?.isLogin !== true || numericCreatorId(current.mid) !== identity) {
        return { state: 'unverified', issues: [{ stage: 'identity', reason: current ? 'mismatch' : 'unverified' }] }
      }
      return verifiedSnapshot(identity, account.uname, creator)
    }
    if (account?.isLogin === false || payload?.code === -101) return signInRequired
  }
  if (id === 'juejin') {
    const ownUrl = 'https://api.juejin.cn/user_api/v1/user/get?aid=2608&uuid=0&spider=0'
    const request = { referer: 'https://juejin.cn/' }
    const reply = await readCreatorPayload(page, ownUrl, timeout, request)
    if (!reply.ok) identityIssue = identityFailure(reply.reason)
    const payload = reply.ok ? reply.payload : undefined
    const account = object(payload?.data)
    const identity = numericCreatorId(account?.user_id)
    if (payload?.err_no === 0 && account && identity) {
      if (!collect) return verifiedSnapshot(identity, account.user_name)
      const creator = await juejinCreatorSnapshot(page, identity, account, timeout)
      if (signal.aborted) return unverified
      const refreshed = await readCreatorPayload(page, ownUrl, timeout, request)
      if (!refreshed.ok) return identityFailure(refreshed.reason)
      const current = refreshed.payload.err_no === 0 ? object(refreshed.payload.data) : undefined
      if (numericCreatorId(current?.user_id) !== identity) return {
        state: 'unverified', issues: [{ stage: 'identity', reason: current ? 'mismatch' : 'unverified' }] }
      return verifiedSnapshot(identity, account.user_name, creator)
    }
  }
  if (id === 'zhihu') {
    const ownAccountUrl = 'https://www.zhihu.com/api/v4/me'
    const reply = await readCreatorPayload(page, ownAccountUrl, timeout)
    if (!reply.ok) identityIssue = identityFailure(reply.reason)
    const account = reply.ok ? reply.payload : undefined
    if (account && !account.error && typeof account.id === 'string') {
      const identity = 'zhihu:' + account.id
      if (validIdentity(identity, id)) {
        if (!collect) return verifiedSnapshot(identity, account.name)
        const creator = await readZhihuCreator(page, account, timeout, signal)
        if (signal.aborted) return unverified
        if (creator) {
          const refreshed = await readCreatorPayload(page, ownAccountUrl, timeout)
          if (!refreshed.ok) return identityFailure(refreshed.reason)
          const current = refreshed.payload
          if (current.id !== account.id || current.error) return identityFailure(typeof current.id === 'string' ? 'mismatch' : 'unverified')
        }
        return verifiedSnapshot(identity, account.name, creator)
      }
    }
  }
  if (identityIssue?.state === 'signInRequired') return identityIssue
  const url = new URL(page.url())
  if (id === 'x' && officialPage(page, platform)) {
    let reported: CreatorSyncIssue | undefined
    const snapshot = await readXCreator(page, timeout, signal, collect, issue => { reported = issue })
    if (reported?.reason === 'signInRequired' || snapshot?.issues?.some(issue =>
      issue.stage === 'session' && issue.reason === 'signInRequired')) return signInRequired
    if (reported?.reason === 'mismatch') return { state: 'unverified', issues: [reported] }
    if (snapshot?.issues?.some(issue => issue.stage === 'identity')) {
      return { state: 'unverified', issues: snapshot.issues }
    }
    if (snapshot) return verifiedSnapshot(snapshot.identity, snapshot.name, snapshot.creator, snapshot.issues)
    if (reported) identityIssue = { state: 'unverified', issues: [reported] }
    if (await page.getByTestId('SideNav_AccountSwitcher_Button').isVisible()) {
      return { state: 'verified', issues: [reported ?? { stage: 'identity', reason: 'unverified' }] }
    }
  }
  const domestic = await readDomesticCreator(page, id, timeout, signal, collect)
  if (domestic?.state === 'verified') return { ...domestic, ...accountDetails(domestic.name, domestic.creator?.metrics.followers) }
  if (domestic?.state === 'signInRequired') return domestic
  if (!officialPage(page, platform)) return domestic ?? identityIssue ?? { state: 'unverified', issues: [{ stage: 'dashboard', reason: 'navigation' }] }
  if (/(?:^|\/)(?:login|signin)(?:\/|$)/i.test(url.pathname)) return signInRequired
  if (id === 'douyin' && await hasDouyinVerification(page)) return signInRequired
  const text = await page.locator('body').innerText({ timeout })
  if (/扫码登录|请先登录|账号密码登录|手机号登录|使用微信登录|登录后查看|登录超时|登录已过期/.test(text)) return signInRequired
  if (id === 'gongzhonghao' && url.pathname === '/cgi-bin/home' && /^[0-9]+$/.test(url.searchParams.get('token') ?? '')
    && /内容管理|发表记录|新的创作|草稿箱/.test(text)) return { state: 'verified', ...(domestic?.issues && { issues: domestic.issues }) }
  if (platform.dashboardPath?.test(url.pathname) && platform.markers && platform.markers.filter(marker => text.includes(marker)).length >= 2) {
    return { state: 'verified', ...(domestic?.issues && { issues: domestic.issues }) }
  }
  return domestic ?? identityIssue ?? unverified
}

/** Open, inspect, and remove browser profiles owned by the current DSH profile.
 * Creator data is collected on explicit request. Failed reads leave saved observations available.
 * @param profileDir - Current DSH profile directory.
 * @param options - Browser deadlines and diagnostic owner.
 * @returns The account route, creator data operations, publication operations, and browser disposer.
 */
export function createPlatformAccounts(profileDir: string, options: AccountBrowserOptions): {
  fetch(request: Request): Promise<Response>
  listCreatorData(): Promise<readonly CreatorPlatformData[]>
  syncCreatorData(platform: PlatformAccountId, signal: AbortSignal): Promise<CreatorPlatformData>
  fillPassword(platform: PlatformAccountId, password: string, signal: AbortSignal): Promise<'filled' | 'loginRequired' | 'busy'>
  submit(command: PlatformSubmissionRequest, signal: AbortSignal): Promise<PlatformSubmissionResult>
  readBilibiliAttempt(id: EditorialPostId, draft: ComposerDraft, retryId?: PublicationRetryId): Promise<PlatformSubmissionResult | undefined>
  submitBilibiliHandoff(page: Page, id: EditorialPostId, draft: ComposerDraft, approved: BilibiliReview, signal: AbortSignal,
    batch?: boolean, retryId?: PublicationRetryId): Promise<PlatformSubmissionResult>
  prepareHandoff(
    platform: PublicationHandoffPlatform, postId: EditorialPostId, draft: ComposerDraft, signal: AbortSignal, onPrepared: (page: Page) => void,
    retryId?: PublicationRetryId,
  ): Promise<HandoffPreparation>
  savePlatformDraft(platform: PlatformDraftEditor, draft: ComposerDraft, signal: AbortSignal, reserve: () => boolean): Promise<PlatformDraftResult>
  dispose(): Promise<void>
} {
  const pluginRoot = join(profileDir, 'redfox-social')
  const root = join(pluginRoot, 'platform-accounts')
  const bilibiliAttempts = join(root, 'bilibili-submissions')
  const sessions = new Map<PlatformAccountId, BrowserSession>()
  const loginChecks = new Map<PlatformAccountId, { state: CheckResult['state']; verifiedAt?: number }>()
  const creatorSyncs = new Map<PlatformAccountId, CreatorSyncStatus>()
  type Preparation = { readonly prepared: boolean; readonly mediaSelected?: number; readonly preparationReason?: PlatformSubmissionBlockedReason }
  type BrowserResult = void | PlatformSubmissionResult | Preparation | { readonly draftResult: PlatformDraftResult }
    | { readonly creatorSync: CompletedCreatorSync }
  const pending = new Map<PlatformAccountId, Promise<unknown>>()
  const lifetime = new AbortController()
  let disposed = false

  function composerFiles(platform: PlatformAccountId, ids: readonly StudioArtifactId[], wechatDraft = false): readonly ComposerFile[] | undefined {
    if (!ids.length) return wechatDraft ? undefined : []
    if (ids.length > (wechatDraft ? PLATFORM_ARTICLE_MEDIA_LIMIT : composerMediaLimit(platform))) return
    const files = []
    for (const id of ids) {
      const asset = options.readAsset(id)
      if (!asset || asset.kind !== 'asset') return
      files.push(asset)
    }
    if (!(wechatDraft ? supportsWechatDraftMedia(files) : supportsComposerMedia(platform, files))) return
    const selected: ComposerFile[] = []
    for (const file of files) {
      if (file.storage === 'file' && isStudioVideoType(file.mediaType)) {
        selected.push({ name: basename(file.path), mimeType: file.mediaType, path: file.path })
      } else {
        const data = readStudioAsset(file, STUDIO_ASSET_BYTES)
        if (!data) return
        selected.push({ name: file.title, mimeType: file.mediaType, buffer: Buffer.from(data.buffer, data.byteOffset, data.byteLength) })
      }
    }
    return selected
  }

  function release(platform: PlatformAccountId, session: BrowserSession): void {
    sessions.delete(platform)
    session.lease.close()
  }

  async function readProfile(platform: PlatformAccountId, browserOpen: boolean, includeData: boolean): Promise<{
    state: PlatformAccountStatus['state']; previous?: Verification; storageError?: true
  }> {
    const profile = join(root, platform)
    const state = loginChecks.get(platform)?.state ?? (browserOpen ? 'open' : 'saved')
    try {
      if (!await directory(profile)) return { state: 'empty' }
      const previous = await readVerification(profile, platform, includeData)
      return { state, ...(previous && { previous }) }
    } catch (error) {
      if (!(error instanceof Error)) throw error
      return { state, storageError: true }
    }
  }

  async function status(platform: PlatformAccountId): Promise<PlatformAccountStatus> {
    const session = sessions.get(platform)
    const browserOpen = session !== undefined && !session.closed
    const { state, previous } = await readProfile(platform, browserOpen, false)
    if (state === 'empty') return { platform, state, browserOpen: false }
    const verification = browserOpen && !session.verification?.signal.aborted ? session.verification : undefined
    const verificationPrompt = verification && await readDouyinSmsPrompt(verification.page, verification.id).catch(error => {
      if (!(error instanceof Error)) throw error
      return undefined
    })
    const verifiedAt = loginChecks.get(platform)?.verifiedAt ?? previous?.verifiedAt
    return { platform, browserOpen, state, ...(verifiedAt !== undefined && { verifiedAt }),
      ...(verification && { verificationPending: true, ...(verificationPrompt && { verificationPrompt }) }),
      ...(previous?.name && { name: previous.name }) }
  }

  async function creatorStatus(platform: PlatformAccountId): Promise<CreatorPlatformData> {
    let creatorSync = creatorSyncs.get(platform)
    const session = sessions.get(platform)
    const { state: accountState, previous, storageError } = await readProfile(platform, session !== undefined && !session.closed, true)
    if (!creatorSync) {
      try {
        creatorSync = await readCreatorSyncRecord(creatorSyncPath(platform))
      } catch (error) {
        if (!(error instanceof Error)) throw error
        creatorSync = failedSync({ stage: 'storage', reason: 'storage' })
      }
    }
    if (storageError && creatorSync?.state !== 'syncing') {
      creatorSync = creatorSync ? withSyncStorageIssue(creatorSync, false) : failedSync({ stage: 'storage', reason: 'storage' })
    }
    const sample = savedSample(previous)
    const history = previous?.creatorHistory ?? previous?.followerHistory?.map(row => ({
      capturedAt: row.capturedAt, metrics: { followers: row.count },
    })) ?? []
    return { platform, accountState, ...(creatorSync && { creatorSync }),
      ...(sample && { creator: creatorProjection(sample, history) }),
      ...(previous?.name && { name: previous.name }) }
  }

  function creatorSyncPath(platform: PlatformAccountId): string {
    return join(root, `${platform}.creator-sync.json`)
  }

  async function clearCreatorSync(platform: PlatformAccountId): Promise<void> {
    await rm(creatorSyncPath(platform), { force: true })
    creatorSyncs.delete(platform)
  }

  function accountStatuses(): Promise<readonly PlatformAccountStatus[]> {
    return Promise.all(PLATFORM_ACCOUNT_IDS.map(status))
  }

  async function inspectPlatform(
    platform: PlatformAccountId, session: BrowserSession, page: Page, signal: AbortSignal, collect: boolean,
  ): Promise<{ checked: CheckResult; accountChanged: boolean } | undefined> {
    const checked = await verify(page, platform, options.timeoutMs, signal, collect).catch((error): CheckResult => {
      if (!(error instanceof Error)) throw error
      return { state: 'unverified', issues: [{ stage: 'dashboard', reason: error.name === 'TimeoutError' ? 'timeout' : 'unavailable' }] }
    })
    if (signal.aborted || session.closed) return
    const profile = join(root, platform)
    const verifiedAt = checked.state === 'verified' ? Date.now() : loginChecks.get(platform)?.verifiedAt
    const creatorSignInRequired = checked.issues?.some(issue => issue.stage === 'session' && issue.reason === 'signInRequired')
    loginChecks.set(platform, { state: creatorSignInRequired ? 'signInRequired' : checked.state, ...(verifiedAt !== undefined && { verifiedAt }) })
    if (checked.state !== 'verified' || verifiedAt === undefined) return { checked, accountChanged: false }
    const previous = await readVerification(profile, platform)
    if (signal.aborted || session.closed) return
    const accountChanged = previous?.identity !== undefined && checked.identity !== undefined && previous.identity !== checked.identity
    if (!previous || measuredCreator(checked.creator) || accountChanged) {
      await saveVerification(profile, updatedVerification(checked, previous, verifiedAt))
    } else if (checked.identity !== undefined && previous.identity === checked.identity) {
      const creator = savedSample(previous)
      await saveVerification(profile, { ...previous, verifiedAt, ...(checked.name && { name: checked.name }), ...(creator && { creator }) })
    }
    return { checked, accountChanged }
  }

  async function verifyLogin(platform: PlatformAccountId, session: BrowserSession, page: Page, signal: AbortSignal): Promise<void> {
    if ((await inspectPlatform(platform, session, page, signal, false))?.accountChanged) await clearCreatorSync(platform)
  }

  async function collectCreator(platform: PlatformAccountId, session: BrowserSession, page: Page, signal: AbortSignal): Promise<CompletedCreatorSync> {
    const result = await inspectPlatform(platform, session, page, signal, true)
    if (!result) return failedSync({ stage: 'session', reason: 'unavailable' })
    const { checked } = result
    const sample = checked.state === 'verified' ? measuredCreator(checked.creator) : undefined
    const byStage = new Map((checked.issues ?? []).map(issue => [issue.stage, issue]))
    const blocked = byStage.has('session') || byStage.has('dashboard') || byStage.has('identity')
    if (checked.state === 'verified' && (sample || !blocked)) {
      if ((sample?.metrics.followers ?? sample?.approximateMetrics?.followers) === undefined && !byStage.has('followers')) {
        byStage.set('followers', { stage: 'followers', reason: 'missing' })
      }
      if (sample?.recent === undefined && !byStage.has('works')) byStage.set('works', { stage: 'works', reason: 'missing' })
    }
    if (!sample && !byStage.size) byStage.set('identity', { stage: 'identity', reason: 'unverified' })
    const issues = Array.from(byStage.values())
    return { state: sample ? issues.length ? 'partial' : 'synced' : 'failed', checkedAt: Date.now(), issues }
  }

  async function perform(
    command: PlatformAccountAction | PlatformSubmissionRequest | PublicationHandoffCommand | PlatformDraftCommand | CreatorSyncCommand,
    signal: AbortSignal,
  ): Promise<BrowserResult> {
    const { action, platform: id } = command
    const profile = join(root, id)
    const platform = platforms[id]
    const reading = action === 'sync-creator' || action === 'verify'
    await ensureDirectory(pluginRoot)
    await ensureDirectory(root)
    let session = sessions.get(id)
    const lease = session?.lease ?? acquireLease(join(root, `${id}.sqlite`))
    try {
      const exists = await directory(profile)
      const submissionDir = join(root, `${id}-submissions`)
      const submissionPath = action === 'submit' ? join(submissionDir, `${command.attemptId}.json`) : undefined
      if (submissionPath !== undefined && action === 'submit') {
        await ensureDirectory(submissionDir)
        const previous = await readPublicationReceipt(submissionPath, command)
        if (previous) return previous
        if (!exists) return { ok: false, state: 'blocked', reason: 'signInRequired' }
      }
      if (action === 'platform-draft' && !exists) return { draftResult: { state: 'blocked', reason: 'signInRequired' } }
      if (action === 'publication-handoff' && (id === 'zhihu' || id === 'juejin' || id === 'xiaohongshu' || id === 'bilibili')) {
        const path = join(submissionDir, `${command.postId}.json`)
        const previous = id === 'bilibili' && command.retryId !== undefined
          ? await readPublicationReceipt(path, { platform: id, draft: command.draft, retryId: command.retryId })
          : await lstat(path).catch(error => { if (!absent(error)) throw error })
        if (previous) return { prepared: false, preparationReason: command.retryId !== undefined ? 'retryUnavailable' : 'composer' }
      }
      if (action === 'clear') {
        if (session && !session.closed) await session.context.close().catch(() => { throw new AccountBrowserError('browser') })
        if (exists) await rm(profile, { recursive: true, force: true })
        loginChecks.delete(id)
        await clearCreatorSync(id)
        return
      }
      if (reading && !exists) {
        if (action === 'sync-creator') return { creatorSync: failedSync({ stage: 'session', reason: 'signInRequired' }) }
        return
      }
      const submissionImages = action === 'submit'
        ? composerFiles(id, command.platform === 'x' ? command.mediaAssets : command.draft.mediaAssets ?? []) : []
      if (submissionImages === undefined) return { ok: false, state: 'blocked', reason: 'media' }
      const draftImages = action === 'platform-draft' ? composerFiles(id, command.draft.mediaAssets ?? [], id === 'gongzhonghao') : []
      if (draftImages === undefined) return { draftResult: { state: 'blocked', reason: 'media' } }
      if (!exists) await ensureDirectory(profile)
      if (!session || session.closed) {
        const context = await openBrowser(profile, options.timeoutMs)
        const opened: BrowserSession = { context, lease, closed: false }
        sessions.set(id, opened)
        context.once('close', () => {
          opened.closed = true
          if (sessions.get(id) === opened && !pending.has(id)) release(id, opened)
        })
        session = opened
      }
      const pages = session.context.pages()
      const existing = reading
        ? pages.findLast(page => !page.isClosed() && officialPage(page, platform))
        : pages.find(page => !page.isClosed() && officialPage(page, platform))
      const compose = action === 'publish' || action === 'submit' || action === 'publication-handoff' || action === 'platform-draft'
      const target = compose ? new URL(platform.composer ?? platform.home, platform.home).href : platform.home
      const page = (compose ? undefined : existing)
        ?? pages.find(value => value.url() === 'about:blank') ?? await session.context.newPage().catch(error => {
          if (!(error instanceof Error)) throw error
          throw new AccountBrowserError('browser')
        })
      const collectorOpensSource = action === 'sync-creator' && id !== 'x' && id !== 'zhihu'
      if (page !== existing && !collectorOpensSource) {
        const navigate = (url: string) => page.goto(url, { waitUntil: 'domcontentloaded', timeout: options.timeoutMs })
        await (async () => {
          const response = await navigate(target)
          if (response && response.status() >= 400) {
            if (target === platform.home) throw new AccountBrowserError('navigation')
            const fallback = await navigate(platform.home)
            if (fallback && fallback.status() >= 400) throw new AccountBrowserError('navigation')
          }
        })().catch(error => {
          if (!(error instanceof Error)) throw error
          throw new AccountBrowserError('navigation', { stage: 'dashboard', reason: error.name === 'TimeoutError' ? 'timeout' : 'navigation' })
        })
      }
      if (action === 'publication-handoff') {
        let prepared: boolean
        let preparationReason: PlatformSubmissionBlockedReason = 'editorContent'
        if (id === 'bilibili' || id === 'xiaohongshu') {
          const files = composerFiles(id, command.draft.mediaAssets ?? [])
          if (!files?.length) return { prepared: false, preparationReason: 'media' }
          const transfer = await prepareDomesticComposer(page, id, target, command.draft, files,
            files.some(file => isStudioVideoType(file.mimeType)) ? options.uploadTimeoutMs : options.timeoutMs, signal)
          prepared = transfer.prepared && transfer.mediaSelected === files.length
          preparationReason = transfer.prepared ? 'media' : transfer.preparationReason
        } else {
          prepared = await prepareComposerDraft(page, id, target, command.draft, [], options.timeoutMs, signal)
        }
        if (prepared && !signal.aborted) command.onPrepared(page)
        await page.bringToFront().catch(() => { throw new AccountBrowserError('browser') })
        if (signal.aborted) return { prepared: false, preparationReason: 'offline' }
        return prepared ? { prepared: true } : { prepared: false, preparationReason }
      }
      if (!reading) await page.bringToFront().catch(() => { throw new AccountBrowserError('browser') })
      if (action === 'platform-draft') {
        const write = command.platform === 'gongzhonghao' ? saveWechatBrowserDraft : saveToutiaoBrowserDraft
        return { draftResult: await write(page, command.draft, draftImages, options.timeoutMs, signal, command.reserve) }
      }
      if (submissionPath !== undefined && action === 'submit') {
        switch (command.platform) {
          case 'x': return await submitXFromBrowser(page, submissionPath, command, submissionImages,
            options.timeoutMs, options.uploadTimeoutMs, signal)
          case 'zhihu': return await submitZhihuFromBrowser(page, submissionPath, command, options.timeoutMs, signal)
          case 'jinritoutiao': return await submitToutiaoFromBrowser(page, submissionPath, command, submissionImages, options.timeoutMs, signal)
          case 'juejin': return await submitJuejinFromBrowser(page, submissionPath, command, options.timeoutMs, signal)
          case 'xiaohongshu': case 'douyin':
            return await submitDomesticMediaFromBrowser(page, target, submissionPath, command, submissionImages,
              options.timeoutMs, options.uploadTimeoutMs, signal, visible => {
                if (!session || command.platform !== 'douyin') return
                if (visible) session.verification = { id: randomUUID(), page, signal }
                else if (session.verification?.page === page) delete session.verification
              })
          case 'kuaishou': case 'shipinhao':
            return await submitCreatorVideoFromBrowser(page, target, submissionPath, command, submissionImages,
              options.timeoutMs, options.uploadTimeoutMs, signal)
        }
      }
      if (action === 'publish' && command.draft !== undefined) {
        try {
          const files = composerFiles(id, command.draft.mediaAssets ?? [])
          if (!files) return { prepared: false, preparationReason: 'media' }
          const domestic = domesticMediaComposers.find(item => item === id)
          if (domestic) return await prepareDomesticComposer(page, domestic, target, command.draft, files,
            files.some(file => isStudioVideoType(file.mimeType)) ? options.uploadTimeoutMs : options.timeoutMs, signal)
          const prepared = await prepareComposerDraft(page, id, target, command.draft, files,
            files.some(file => isStudioVideoType(file.mimeType)) ? options.uploadTimeoutMs : options.timeoutMs, signal)
          return { prepared, ...(prepared && files.length > 0 && { mediaSelected: files.length }),
            ...(!prepared && { preparationReason: signal.aborted ? 'offline' as const : 'editorContent' as const }) }
        } catch (error) {
          if (!(error instanceof Error)) throw error
          return { prepared: false, preparationReason: signal.aborted ? 'offline' : 'composer' }
        }
      }
      if (action === 'verify') await verifyLogin(id, session, page, signal)
      if (action === 'sync-creator') return { creatorSync: await collectCreator(id, session, page, signal) }
    } finally {
      if (session?.closed) release(id, session)
      else if (!session) lease.close()
    }
  }

  function json(result: PlatformAccountsResult, statusCode = 200): Response {
    return Response.json(result, { status: statusCode, headers: { 'cache-control': 'no-store' } })
  }

  return {
    listCreatorData() {
      return Promise.all(PLATFORM_ACCOUNT_IDS.map(creatorStatus))
    },
    async syncCreatorData(platform, signal) {
      const control = AbortSignal.any([signal, lifetime.signal])
      if (control.aborted || pending.has(platform)) {
        const reason = control.aborted ? 'unavailable' : 'busy'
        return { ...await creatorStatus(platform), creatorSync: failedSync({ stage: 'session', reason }) }
      }
      creatorSyncs.set(platform, { state: 'syncing' })
      const operation = (async () => {
        let result: CompletedCreatorSync
        try {
          const outcome = await perform({ action: 'sync-creator', platform }, control)
          result = outcome && 'creatorSync' in outcome
            ? outcome.creatorSync : failedSync({ stage: 'session', reason: 'unavailable' })
        } catch (error) {
          if (!(error instanceof Error)) throw error
          const reason = error instanceof AccountBrowserError ? error.reason : 'storage'
          if (reason === 'busy') return { ...await creatorStatus(platform), creatorSync: failedSync({ stage: 'session', reason }) }
          options.report(reason, platform)
          const issue = error instanceof AccountBrowserError ? error.creatorIssue : undefined
          result = failedSync(issue ?? (reason === 'storage' ? { stage: 'storage', reason }
            : { stage: 'session', reason: reason === 'browser' ? reason : 'unavailable' }))
        }
        try {
          await saveCreatorSyncRecord(creatorSyncPath(platform), result)
        } catch (error) {
          if (!(error instanceof Error)) throw error
          options.report('storage', platform)
          result = withSyncStorageIssue(result, true)
        }
        creatorSyncs.set(platform, result)
        return creatorStatus(platform)
      })()
      pending.set(platform, operation)
      try {
        return await operation
      } finally {
        pending.delete(platform)
        if (creatorSyncs.get(platform)?.state === 'syncing') creatorSyncs.delete(platform)
        const session = sessions.get(platform)
        if (session?.closed) release(platform, session)
      }
    },
    readBilibiliAttempt(id, draft, retryId) {
      return readPublicationReceipt(join(bilibiliAttempts, `${id}.json`), { platform: 'bilibili', draft, ...(retryId && { retryId }) })
    },
    async submitBilibiliHandoff(page, id, draft, approved, signal, batch, retryId) {
      const live = sessions.get('bilibili')
      if (disposed || signal.aborted || !live || live.closed || page.isClosed() || page.context() !== live.context) {
        return { ok: false, state: 'blocked', reason: 'offline' }
      }
      if (pending.has('bilibili')) return { ok: false, state: 'blocked', reason: 'busy' }
      const control = AbortSignal.any([signal, lifetime.signal])
      const operation = (async () => {
        const path = join(bilibiliAttempts, `${id}.json`)
        await ensureDirectory(bilibiliAttempts)
        const attempt = await readPublicationReceipt(path, { platform: 'bilibili', draft, ...(retryId && { retryId }) })
        return attempt ?? await submitBilibiliReview(page, path, draft, approved, options.timeoutMs, control, batch, retryId)
      })()
      pending.set('bilibili', operation)
      try {
        return await operation
      } catch (error) {
        if (!(error instanceof Error)) throw error
        options.report('storage', 'bilibili')
        return { ok: false, state: 'uncertain', reason: 'receipt' }
      } finally {
        pending.delete('bilibili')
        if (live.closed) release('bilibili', live)
      }
    },
    async fillPassword(platform, password, signal) {
      if (disposed || signal.aborted) return 'loginRequired'
      if (pending.has(platform)) return 'busy'
      const session = sessions.get(platform)
      if (!session || session.closed) return 'loginRequired'
      const control = AbortSignal.any([signal, lifetime.signal])
      const operation = (async () => {
        const tabs = session.context.pages().filter(page => !page.isClosed() && officialPage(page, platforms[platform]))
        for (const page of tabs.reverse()) {
          if (control.aborted) break
          if (await fillOfficialPassword(page, platforms[platform], password, options.timeoutMs, control)) return true
        }
        return false
      })()
      pending.set(platform, operation)
      try {
        return await operation ? 'filled' : 'loginRequired'
      } catch (error) {
        if (!(error instanceof Error)) throw error
        return 'loginRequired'
      } finally {
        pending.delete(platform)
        if (session.closed) release(platform, session)
      }
    },
    async fetch(request) {
      let platform: PlatformAccountId | undefined
      let preparation: Preparation | undefined
      try {
        if (disposed) return json({ ok: false, reason: 'offline' }, 503)
        if (request.method === 'POST') {
          const action = parseAction(await request.json().catch(() => undefined))
          if (!action) return json({ ok: false, reason: 'invalid' }, 400)
          if (action.action === 'douyin-sms') {
            const session = sessions.get('douyin')
            const verification = session?.verification
            if (options.allowPublishing === false || !session || !verification || verification.id !== action.id) {
              return json({ ok: false, reason: 'invalid' }, 409)
            }
            if (verification.busy) return json({ ok: false, reason: 'busy' }, 409)
            const active = () => !disposed && !session.closed && !request.signal.aborted && !verification.signal.aborted
              && session.verification === verification && sessions.get('douyin') === session
            verification.busy = true
            try {
              if (await actOnDouyinSms(verification.page, action, options.timeoutMs, active)) return json({ ok: true, accounts: [] })
              return json({ ok: false, reason: 'invalid' }, 409)
            } catch (error) {
              if (!(error instanceof Error)) throw error
              return json({ ok: false, reason: 'browser' }, 409)
            } finally {
              delete verification.busy
            }
          }
          if (action.action === 'publish' && options.allowPublishing === false) return json({ ok: false, reason: 'invalid' }, 400)
          if (disposed) return json({ ok: false, reason: 'offline' }, 503)
          platform = action.platform
          if (pending.has(platform)) return json({ ok: false, reason: 'busy' }, 409)
          const operation = perform(action, AbortSignal.any([request.signal, lifetime.signal]))
          pending.set(platform, operation)
          try {
            const outcome = await operation
            if (outcome && 'prepared' in outcome) preparation = outcome
          } finally {
            pending.delete(platform)
          }
        }
        return json({ ok: true, accounts: await accountStatuses(), ...preparation })
      } catch (error) {
        if (!(error instanceof Error)) throw error
        const reason = error instanceof AccountBrowserError ? error.reason : 'storage'
        if (reason !== 'busy') options.report(reason, platform)
        return json({ ok: false, reason }, reason === 'busy' ? 409 : 503)
      }
    },
    async submit(command, signal) {
      if (disposed || signal.aborted) return { ok: false, state: 'blocked', reason: 'offline' }
      const { platform } = command
      if (pending.has(platform)) return { ok: false, state: 'blocked', reason: 'busy' }
      const operation = perform(command, AbortSignal.any([signal, lifetime.signal]))
      pending.set(platform, operation)
      try {
        const submitted = await operation
        return submitted && 'state' in submitted ? submitted : { ok: false, state: 'blocked', reason: 'storage' }
      } catch (error) {
        const reason = error instanceof AccountBrowserError ? error.reason : 'storage'
        if (reason !== 'busy') options.report(reason, platform)
        return { ok: false, state: 'blocked', reason }
      } finally {
        pending.delete(platform)
      }
    },
    async prepareHandoff(platform, postId, draft, signal, onPrepared, retryId) {
      if (disposed || signal.aborted) return { prepared: false, reason: 'offline' }
      if (pending.has(platform)) return { prepared: false, reason: 'busy' }
      const operation = perform({ action: 'publication-handoff', platform, postId, draft, onPrepared, ...(retryId && { retryId }) },
        AbortSignal.any([signal, lifetime.signal]))
      pending.set(platform, operation)
      try {
        const result = await operation
        if (result && 'prepared' in result) return result.prepared ? { prepared: true } : { prepared: false, reason: result.preparationReason ?? 'composer' }
        return { prepared: false, reason: 'composer' }
      } catch (error) {
        const reason = error instanceof AccountBrowserError ? error.reason : 'navigation'
        if (reason !== 'busy') options.report(reason, platform)
        return { prepared: false, reason }
      } finally {
        pending.delete(platform)
      }
    },
    async savePlatformDraft(platform, draft, signal, reserve) {
      if (disposed || signal.aborted || pending.has(platform)) return { state: 'blocked', reason: 'unavailable' }
      let claimed = false
      const operation = perform({ action: 'platform-draft', platform, draft, reserve: () => { claimed = reserve(); return claimed } },
        AbortSignal.any([signal, lifetime.signal]))
      pending.set(platform, operation)
      try {
        const result = await operation
        return result && 'draftResult' in result ? result.draftResult : { state: 'uncertain' }
      } catch (error) {
        options.report(error instanceof AccountBrowserError ? error.reason : 'navigation', platform)
        return claimed ? { state: 'uncertain' } : { state: 'blocked', reason: 'unavailable' }
      } finally {
        pending.delete(platform)
      }
    },
    async dispose() {
      disposed = true
      lifetime.abort()
      await Promise.allSettled(pending.values())
      await Promise.all([...sessions].map(async ([platform, session]) => {
        try {
          await session.context.close()
        } catch (error) {
          options.report('browser', platform)
        }
      }))
    },
  }
}
