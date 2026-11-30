/** Store author-provided login passwords in DSH credentials and pass them to the designated first-party browser. */
import { credentialKey, type CredentialProvider } from '@deepseek-ai/dsh-credentials'
import { editorialObject } from './editorial-contract.ts'
import {
  isPlatformAccountId, PLATFORM_ACCOUNT_IDS, PLATFORM_PASSWORD_LIMIT, type PlatformAccountId, type PlatformPasswordResult,
} from './platform-account-contract.ts'

function key(platform: PlatformAccountId) {
  return credentialKey('redfox-social', `${platform}-login`)
}

function isPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= PLATFORM_PASSWORD_LIMIT && !/[\0\r\n]/.test(value)
}

function reply(result: PlatformPasswordResult, status = 200): Response {
  return Response.json(result, { status, headers: { 'cache-control': 'no-store' } })
}

/** Create the password route without exposing secrets in any response.
 * @param credentials - DSH's persistent profile credential provider.
 * @param fill - Fill a unique sign-in field in the already open creator browser.
 * @returns The owner-only GET and POST handler.
 */
export function platformPasswordRoute(
  credentials: Pick<CredentialProvider, 'readRecord' | 'modifyRecord' | 'deleteRecord' | 'listRecords'>,
  fill: (platform: PlatformAccountId, password: string, signal: AbortSignal) => Promise<'filled' | 'loginRequired' | 'busy'>,
): (request: Request) => Promise<Response> {
  return async request => {
    try {
      if (request.method === 'POST') {
        const input = editorialObject(await request.json().catch(() => undefined))
        if (!input || !isPlatformAccountId(input.platform)) return reply({ ok: false, reason: 'invalid' }, 400)
        const platform = input.platform
        const id = key(platform)
        if (input.action === 'save' && isPassword(input.password)) {
          const password = input.password
          await credentials.modifyRecord(id, async () => ({ kind: 'grant', payload: { password } }))
        } else if (input.action === 'remove') {
          await credentials.deleteRecord(id)
        } else if (input.action === 'fill') {
          const record = await credentials.readRecord(id)
          const password = record?.kind === 'grant' ? editorialObject(record.payload)?.password : undefined
          if (!isPassword(password)) return reply({ ok: false, reason: 'invalid' }, 400)
          const outcome = await fill(platform, password, request.signal)
          if (outcome !== 'filled') return reply({ ok: false, reason: outcome }, 409)
        } else return reply({ ok: false, reason: 'invalid' }, 400)
      }
      const stored = new Set((await credentials.listRecords()).filter(entry => entry.kind === 'grant').map(entry => entry.key))
      return reply({ ok: true, saved: PLATFORM_ACCOUNT_IDS.filter(platform => stored.has(key(platform))) })
    } catch (error) {
      if (!(error instanceof Error)) throw error
      return reply({ ok: false, reason: 'storage' }, 503)
    }
  }
}
