/** Same-origin client for the dedicated creator data route. */
import { CREATOR_DATA_PATH, readCreatorData, readCreatorSyncStatus, type CreatorDataResult, type CreatorPlatformData } from '../creator-data-contract.ts'
import { isPlatformAccountId, platformAccountStates, PLATFORM_ACCOUNT_IDS, type PlatformAccountId } from '../platform-account-contract.ts'
import { providerRecord } from '../result-records.ts'

function readPlatform(value: unknown): CreatorPlatformData | undefined {
  const row = providerRecord(value)
  if (!row || !isPlatformAccountId(row.platform) || (row.name !== undefined && typeof row.name !== 'string')) return
  const accountState = platformAccountStates.find(state => state === row.accountState)
  if (accountState === undefined) return
  const creator = readCreatorData(row.platform, row.creator)
  const creatorSync = readCreatorSyncStatus(row.creatorSync)
  if ((row.creator !== undefined && !creator) || (row.creatorSync !== undefined && !creatorSync)) return
  return { platform: row.platform, accountState, ...(row.name && { name: row.name }), ...(creator && { creator }),
    ...(creatorSync && { creatorSync }) }
}

/** Load saved observations or request a refresh of one platform.
 * @param signal - Cancels the client wait and the requested collection.
 * @param platform - A single platform to refresh. Omit to read saved observations.
 * @returns Validated observations and stage diagnostics, or a local route failure.
 */
export async function requestCreatorData(signal: AbortSignal, platform?: PlatformAccountId): Promise<CreatorDataResult> {
  try {
    const response = await fetch(new URL(CREATOR_DATA_PATH.slice(1), document.baseURI), {
      credentials: 'same-origin', redirect: 'error', signal,
      ...(platform !== undefined && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ platform }) }),
    })
    if (response.status === 401 || response.status === 403) return { ok: false, reason: 'session' }
    const value: unknown = await response.json()
    const data = providerRecord(value)
    if (data?.ok === true && Array.isArray(data.platforms)
      && data.platforms.length === (platform === undefined ? PLATFORM_ACCOUNT_IDS.length : 1)) {
      const platforms = data.platforms.map(readPlatform)
      if (platforms.every(row => row !== undefined)
        && (platform === undefined ? new Set(platforms.map(row => row.platform)).size === PLATFORM_ACCOUNT_IDS.length
          : platforms[0]?.platform === platform && platforms[0]?.creatorSync !== undefined)) return { ok: true, platforms }
    }
    if (data?.ok === false && (data.reason === 'invalid' || data.reason === 'offline')) return { ok: false, reason: data.reason }
  } catch (error) {
    if (!(error instanceof Error)) throw error
  }
  return { ok: false, reason: 'offline' }
}
