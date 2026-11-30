/** Durable click claims and first-party publication receipts for the owner profile. */
import { createHash, randomBytes } from 'node:crypto'
import { lstat, open, readFile, rename, rm } from 'node:fs/promises'
import { editorialObject } from './editorial-contract.ts'
import { acceptsSubmissionId, isAcceptedSubmissionId, isBilibiliSubmissionId, isPlatformPostUrl, isPublicationRejectionCode,
  isPublicationRetryId, type PublicationRetryId,
  type ComposerDraft, type PlatformSubmissionBlockedReason, type PlatformSubmissionRequest, type PlatformSubmissionResult,
  type PublicationUncertainReason } from './platform-account-contract.ts'

const uncertain = { ok: false, state: 'uncertain', reason: 'receipt' } as const
const priorAttempt = { ok: false, state: 'uncertain', reason: 'priorAttempt' } as const
const cancelled = { ok: false, state: 'blocked', reason: 'offline' } as const
const retryUnavailable = { ok: false, state: 'blocked', reason: 'retryUnavailable' } as const
const retainedRefusals = 24

type ClickOutcome = string | undefined | {
  readonly state: 'not-attempted'
  readonly reason: PlatformSubmissionBlockedReason
} | { readonly state: 'accepted'; readonly id: string }
  | { readonly state: 'rejected'; readonly code: number }
  | { readonly state: 'uncertain'; readonly reason: PublicationUncertainReason }

type BrowserAttempt = PlatformSubmissionRequest | {
  readonly platform: 'bilibili'; readonly draft: ComposerDraft; readonly retryId?: PublicationRetryId
}

type Refusal = { readonly retryId: PublicationRetryId; readonly code: number; readonly at: number }
type ReceiptRecord = { readonly value: Readonly<Record<string, unknown>>; readonly fileTime: number }

async function readRecord(path: string): Promise<ReceiptRecord | null | undefined> {
  const info = await lstat(path).catch(error => {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
  })
  if (!info) return
  if (!info.isFile() || info.size > 8192) return null
  const value = editorialObject(await readFile(path, 'utf8').then(text => JSON.parse(text), () => null).catch(() => null))
  return value ? { value, fileTime: Math.floor(info.mtimeMs) } : null
}

function refusal(path: string, record: ReceiptRecord): Refusal | undefined {
  const { value, fileTime } = record
  if (typeof value.fingerprint !== 'string' || !/^(?:[a-z-]+:)?[a-f0-9]{64}$/.test(value.fingerprint)
    || !isPublicationRejectionCode(value.rejectionCode) || value.id !== undefined || value.url !== undefined) return
  const at = typeof value.rejectedAt === 'number' && Number.isSafeInteger(value.rejectedAt) ? value.rejectedAt : fileTime
  const legacyId = createHash('sha256').update(JSON.stringify([path, value.fingerprint, value.rejectionCode, fileTime])).digest('hex')
  const retryId = value.retryId ?? legacyId
  if (isPublicationRetryId(retryId)) return { retryId, at, code: value.rejectionCode }
}

function priorRefusals(current: ReceiptRecord, rejected: Refusal): readonly Refusal[] {
  const history: Refusal[] = []
  if (Array.isArray(current.value.refusals)) {
    for (const item of current.value.refusals.slice(-retainedRefusals + 1)) {
      const row = editorialObject(item)
      if (isPublicationRetryId(row?.retryId) && isPublicationRejectionCode(row?.code) && typeof row?.at === 'number'
        && Number.isSafeInteger(row.at)) history.push({ retryId: row.retryId, code: row.code, at: row.at })
    }
  }
  history.push(rejected)
  return history
}

async function writeRecord(path: string, value: object): Promise<void> {
  const temporary = `${path}.tmp`
  await rm(temporary, { force: true })
  const file = await open(temporary, 'wx', 0o600)
  try {
    await file.writeFile(JSON.stringify(value))
    await file.sync()
  } finally {
    await file.close()
  }
  await rename(temporary, path)
}

function validReceiptId(platform: BrowserAttempt['platform'], value: unknown): value is string {
  return platform === 'bilibili' ? isBilibiliSubmissionId(value) : isAcceptedSubmissionId(platform, value)
}

function fingerprint(request: BrowserAttempt): string {
  if (request.platform === 'juejin') {
    const content = JSON.stringify([request.draft.title, request.draft.body, request.options])
    return 'juejin:' + createHash('sha256').update(content).digest('hex')
  }
  if (request.platform === 'x' && request.mediaAssets.length > 0) {
    const content = JSON.stringify([request.text, request.mediaAssets])
    return 'x-images:' + createHash('sha256').update(content).digest('hex')
  }
  if (request.platform === 'jinritoutiao' || request.platform === 'xiaohongshu' || request.platform === 'douyin'
    || request.platform === 'kuaishou' || request.platform === 'shipinhao' || request.platform === 'bilibili') {
    const topics = request.draft.topics
    const content = JSON.stringify([request.draft.title, request.draft.body, request.draft.mediaAssets ?? [],
      ...(topics?.length ? [topics] : [])])
    const platform = request.platform === 'jinritoutiao' ? 'toutiao' : request.platform
    return platform + ':' + createHash('sha256').update(content).digest('hex')
  }
  const content = request.platform === 'x' ? request.text : JSON.stringify([request.draft.title, request.draft.body])
  return createHash('sha256').update(content).digest('hex')
}

/** Recover a prior click claim or a verified public link under the platform's lease.
 * @param path - Attempt file in the owner's profile.
 * @param request - Exact saved content and attempt identity.
 * @returns Prior outcome, or undefined if no attempt has been claimed.
 */
export async function readPublicationReceipt(path: string, request: BrowserAttempt): Promise<PlatformSubmissionResult | undefined> {
  const record = await readRecord(path)
  if (record === undefined) return request.retryId === undefined ? undefined : retryUnavailable
  if (record === null) return priorAttempt
  const rejected = refusal(path, record)
  if (rejected) {
    if (request.retryId !== undefined) return request.retryId === rejected.retryId ? undefined : retryUnavailable
    return { ok: false, state: 'rejected', code: rejected.code, retryId: rejected.retryId }
  }
  const entry = record.value
  if (entry.fingerprint !== fingerprint(request)) return priorAttempt
  if ('rejectionCode' in entry) return priorAttempt
  if ('id' in entry) {
    return validReceiptId(request.platform, entry.id) ? { ok: true, state: 'accepted', id: entry.id } : priorAttempt
  }
  return request.platform !== 'bilibili' && 'url' in entry && isPlatformPostUrl(request.platform, entry.url)
    ? { ok: true, state: 'submitted', url: entry.url } : priorAttempt
}

/** Record a claim before clicking the platform's publish control once.
 * @param path - New attempt file protected by the owner's platform lease.
 * @param request - Exact content in the prepared browser page.
 * @param signal - Cancellation before the click releases the claim.
 * @param clickAndRead - Click the reviewed control and return evidence, or report a definite refusal before any click.
 * @returns Verified receipt, a cancelled pre-click outcome, or an uncertain outcome that prevents another click.
 */
export async function commitBrowserPublication(
  path: string, request: BrowserAttempt, signal: AbortSignal, clickAndRead: () => Promise<ClickOutcome>,
): Promise<PlatformSubmissionResult> {
  if (signal.aborted) return cancelled
  const hash = fingerprint(request)
  let previous: ReceiptRecord | undefined
  let base: { readonly fingerprint: string; readonly refusals?: readonly Refusal[] } = { fingerprint: hash }
  if (request.retryId !== undefined) {
    const record = await readRecord(path)
    const rejected = record ? refusal(path, record) : undefined
    if (!record || !rejected || rejected.retryId !== request.retryId) return retryUnavailable
    previous = record
    base = { fingerprint: hash, refusals: priorRefusals(record, rejected) }
    await writeRecord(path, base)
  } else {
    const claim = await open(path, 'wx', 0o600)
    try {
      await claim.writeFile(JSON.stringify(base))
      await claim.sync()
    } finally {
      await claim.close()
    }
  }
  const release = async (): Promise<void> => {
    if (previous) {
      const rejected = refusal(path, previous)
      await writeRecord(path, { ...previous.value, retryId: rejected?.retryId, rejectedAt: rejected?.at })
    } else await rm(path, { force: true })
  }
  if (signal.aborted) {
    await release()
    return cancelled
  }

  try {
    const outcome = await clickAndRead()
    if (typeof outcome === 'object' && outcome.state === 'not-attempted') {
      await release()
      return { ok: false, state: 'blocked', reason: outcome.reason }
    }
    if (typeof outcome === 'object' && outcome.state === 'uncertain') return { ok: false, ...outcome }
    if (typeof outcome === 'object' && outcome.state === 'rejected' && isPublicationRejectionCode(outcome.code)) {
      const retryId = randomBytes(32).toString('hex') as PublicationRetryId
      await writeRecord(path, { ...base, rejectionCode: outcome.code, retryId, rejectedAt: Date.now() })
      return { ok: false, state: 'rejected', code: outcome.code, retryId }
    }
    const proof = typeof outcome === 'object' && outcome.state === 'accepted' && validReceiptId(request.platform, outcome.id) ? { id: outcome.id }
        : request.platform !== 'bilibili' && !acceptsSubmissionId(request.platform) && isPlatformPostUrl(request.platform, outcome)
          ? { url: outcome } : undefined
    if (!proof) return uncertain
    await writeRecord(path, { ...base, ...proof })
    return proof.id === undefined ? { ok: true, state: 'submitted', url: proof.url } : { ok: true, state: 'accepted', id: proof.id }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return uncertain
  }
}
