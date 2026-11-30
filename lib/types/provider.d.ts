/** Send one RedFox call and validate a bounded provider response before displaying it. */
import type { ResolvedQuery } from './query.ts';
import type { QueryResult } from './wire.ts';
/** Decode a provider response within a byte limit.
 * @param response - Response whose body belongs to the caller.
 * @param limit - Maximum bytes to accept.
 * @returns UTF-8 text or undefined if the body exceeds the limit.
 */
export declare function readResponseBody(response: Response, limit: number): Promise<string | undefined>;
/** Forward one request with no automatic retry and preserve exact JSON numbers.
 * @param query - Resolved catalog entry and its serialized request.
 * @param key - Host-owned credential for RedFox.
 * @param send - Fetch transport.
 * @param signal - Caller, timeout, and plugin lifetime cancellation.
 * @param maxBytes - Maximum UTF-8 bytes accepted from RedFox.
 * @returns Original JSON text on success or a safe structured failure.
 */
export declare function requestRedfox(query: ResolvedQuery, key: string, send: typeof fetch, signal: AbortSignal, maxBytes?: number): Promise<QueryResult>;
