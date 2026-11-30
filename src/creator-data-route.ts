/** Transport for creator observations and explicit synchronization. */
import type { CreatorDataResult, CreatorPlatformData } from './creator-data-contract.ts'
import { isPlatformAccountId, type PlatformAccountId } from './platform-account-contract.ts'
import { providerRecord } from './result-records.ts'

function json(result: CreatorDataResult, status = 200): Response {
  return Response.json(result, { status, headers: {
    'cache-control': 'no-store',
    'x-redfox-creator-sync-version': '2',
  } })
}

/** Serve the owner-authenticated creator data route.
 * @param data - Saved projections and the browser service's serialized per-platform collection operation.
 * @param signal - Aborts the route when the plugin unloads.
 * @returns A handler for cached GET and one-platform POST synchronization.
 */
export function creatorDataRoute(data: {
  listCreatorData(): Promise<readonly CreatorPlatformData[]>
  syncCreatorData(platform: PlatformAccountId, signal: AbortSignal): Promise<CreatorPlatformData>
}, signal: AbortSignal): (request: Request) => Promise<Response> {
  return async request => {
    const control = AbortSignal.any([signal, request.signal])
    if (control.aborted) return json({ ok: false, reason: 'offline' }, 503)
    if (request.method === 'GET') return json({ ok: true, platforms: await data.listCreatorData() })
    if (request.method !== 'POST') return json({ ok: false, reason: 'invalid' }, 405)
    const body: unknown = await request.json().catch((error: unknown) => {
      if (!(error instanceof Error)) throw error
      return undefined
    })
    if (control.aborted) return json({ ok: false, reason: 'offline' }, 503)
    const platform = providerRecord(body)?.platform
    if (!isPlatformAccountId(platform)) return json({ ok: false, reason: 'invalid' }, 400)
    return json({ ok: true, platforms: [await data.syncCreatorData(platform, control)] })
  }
}
