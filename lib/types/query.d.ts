import type { Fields, Operation } from './types.ts';
import type { ResultReference, RunId } from './wire.ts';
/** A verified destination and encoded request, ready for one provider call. */
export interface ResolvedQuery {
    readonly ok: true;
    readonly operation: Operation;
    readonly parameters: Fields;
    readonly parent?: ResultReference | undefined;
    readonly url: URL;
    readonly method: Operation['method'];
    readonly body: string | undefined;
}
type InvalidQuery = {
    readonly ok: false;
    readonly fields: readonly string[];
};
/** Validate a serialized local query ID.
 * @param value - Input from a request or query string.
 * @returns A run ID when the input is a UUID.
 */
export declare function parseRunId(value: unknown): RunId | undefined;
/** Validate a serialized link to a saved result.
 * @param value - Input from a request.
 * @returns A run ID with a nonnegative result index.
 */
export declare function parseResultReference(value: unknown): ResultReference | undefined;
/** Check input against the operation catalog and apply provider parameter placement.
 * @param input - JSON body containing an interface ID and editable string fields.
 * @returns The exact outgoing request, or invalid field names for highlighting.
 */
export declare function resolveQuery(input: unknown): ResolvedQuery | InvalidQuery;
export {};
