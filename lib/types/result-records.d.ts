/** Read provider records and identifiers identically on the Host and Client. */
import type { Fields, Operation } from './types.ts';
/** JSON object returned by a provider operation. */
export type ProviderRecord = Readonly<Record<string, unknown>>;
/** A row in provider response order, optionally attributed by a cross-platform list. */
export interface ProviderRow {
    readonly value: unknown;
    readonly platform?: string;
}
/** RedFox's numeric ranking-source codes and their canonical platform IDs. */
export declare const hotPlatforms: Readonly<Record<string, string>>;
/** Extract an object without treating arrays or primitives as named fields.
 * @param value - Value from a provider response.
 * @returns Own fields of the object, when present.
 */
export declare function providerRecord(value: unknown): ProviderRecord | undefined;
/** Read a scalar string or a finite number as display or lookup text.
 * @param value - Candidate field value.
 * @returns Trimmed text, including zero, when present.
 */
export declare function providerText(value: unknown): string | undefined;
/** Read the first usable value among provider field aliases in priority order.
 * @param record - Provider object containing the named fields.
 * @param keys - Field names in preferred order.
 * @returns The first available scalar.
 */
export declare function firstProviderText(record: ProviderRecord, keys: readonly string[]): string | undefined;
/** Decode JSON with exact decimal text for identifiers outside JavaScript's safe integer range.
 * @param body - A complete JSON response.
 * @returns Parsed provider value.
 */
export declare function parseProvider(body: string): unknown;
/** Read query rows and envelope metadata without collapsing exact IDs.
 * @param body - Successful provider payload, already bounded by the Host.
 * @param operation - Query that determines which embedded arrays are primary results.
 * @param sent - Submitted filters, including an explicit platform for a platform hot list.
 * @returns Root and inner fields together with ordered rows for display and indexing.
 */
export declare function providerRows(body: string, operation?: Operation, sent?: Fields): {
    readonly root: ProviderRecord | undefined;
    readonly metadata: ProviderRecord | undefined;
    readonly rows: readonly ProviderRow[];
};
