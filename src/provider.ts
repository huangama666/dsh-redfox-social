/** Send one RedFox call and validate a bounded provider response before displaying it. */
import type { ResolvedQuery } from './query.ts'
import type { FailureReason, QueryResult } from './wire.ts'

function failure(code: number): FailureReason {
  if ([401, 3103, 3105, 3106].includes(code)) return 'auth'
  if (code === 403) return 'forbidden'
  if ([3201, 3202, 3210].includes(code)) return 'balance'
  if (code === 429 || code === 4004) return 'rateLimit'
  if ([400, 1001, 1002, 1003].includes(code)) return 'providerParameters'
  return 'provider'
}

/** Decode a provider response within a byte limit.
 * @param response - Response whose body belongs to the caller.
 * @param limit - Maximum bytes to accept.
 * @returns UTF-8 text or undefined if the body exceeds the limit.
 */
export async function readResponseBody(response: Response, limit: number): Promise<string | undefined> {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let bytes = 0
  try {
    for (;;) {
      const read = await reader.read()
      if (read.done) return Buffer.concat(chunks, bytes).toString('utf8')
      bytes += read.value.byteLength
      if (bytes > limit) {
        await reader.cancel()
        return undefined
      }
      chunks.push(read.value)
    }
  } finally {
    reader.releaseLock()
  }
}

/** Forward one request with no automatic retry and preserve exact JSON numbers.
 * @param query - Resolved catalog entry and its serialized request.
 * @param key - Host-owned credential for RedFox.
 * @param send - Fetch transport.
 * @param signal - Caller, timeout, and plugin lifetime cancellation.
 * @param maxBytes - Maximum UTF-8 bytes accepted from RedFox.
 * @returns Original JSON text on success or a safe structured failure.
 */
export async function requestRedfox(
  query: ResolvedQuery, key: string, send: typeof fetch, signal: AbortSignal, maxBytes = 4 * 1024 * 1024,
): Promise<QueryResult> {
  try {
    signal.throwIfAborted()
    const headers = { REDFOX_API_KEY: key, accept: 'application/json' }
    const response = await send(query.url, {
      method: query.method, signal, redirect: 'error',
      ...(query.body === undefined ? { headers } : { headers: { ...headers, 'content-type': 'application/json' }, body: query.body }),
    })
    const body = await readResponseBody(response, maxBytes)
    if (body === undefined) return { ok: false, reason: 'tooLarge' }
    let payload: unknown
    try {
      payload = JSON.parse(body)
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      return response.ok ? { ok: false, reason: 'invalidResponse' }
        : { ok: false, reason: failure(response.status), code: response.status }
    }
    const rawCode = payload && typeof payload === 'object' && 'code' in payload ? payload.code : undefined
    const code = typeof rawCode === 'number' && Number.isSafeInteger(rawCode) ? rawCode : undefined
    if (code !== undefined && code !== 2000 && code !== 200) return { ok: false, reason: failure(code), code }
    if (!response.ok) return { ok: false, reason: failure(response.status), code: response.status }
    if (payload === null || typeof payload !== 'object') return { ok: false, reason: 'invalidResponse' }
    return { ok: true, body: body.replaceAll(key, '[redacted]') }
  } catch (error) {
    if (signal.aborted) {
      const reason: unknown = signal.reason
      return { ok: false, reason: reason instanceof DOMException && reason.name === 'TimeoutError' ? 'timeout' : 'cancelled' }
    }
    if (error instanceof Error) return { ok: false, reason: 'network' }
    throw error
  }
}
