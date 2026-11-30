import { type ProviderRow } from '../result-records.ts';
import type { Fields, Operation } from '../types.ts';
import type { CopyKey } from './locales.ts';
type Action = {
    readonly label: CopyKey;
    readonly operation: Operation;
    readonly fields: Fields;
    readonly platform?: string;
};
/** One follow-up with confirmed values ready to review and submit.
 * @param operation - The operation that produced this row.
 * @param row - Original provider row with any cross-platform attribution.
 * @param sent - Conditions submitted for the source response.
 * @returns Available next operations in display order.
 */
export declare function workflowActions(operation: Operation, row: ProviderRow, sent: Fields): readonly Action[];
export {};
