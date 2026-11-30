/** Present provider records without exposing their transport field names. */
import { type ProviderRow } from '../result-records.ts';
import type { Fields, Operation } from '../types.ts';
import { type ResultContent } from './result-content.ts';
/** Readable detail row backed by provider data. */
export interface ResultField {
    readonly label: string;
    readonly value: string;
    readonly url?: string;
    readonly group?: string;
    readonly context?: string;
}
/** Details and identifying copy for one record in the query results. */
export interface ResultRow {
    readonly source: ProviderRow;
    readonly title?: string;
    readonly subtitle?: string;
    readonly fields: readonly ResultField[];
    readonly content?: ResultContent;
}
/** Overview and continuation data from one successful response. */
export interface ResponseOverview {
    readonly rows: readonly ResultRow[];
    readonly count: number;
    readonly pageFields?: Fields;
}
/** Read the business data and any supported next page without altering the response.
 * @param operation - Catalog entry that produced the response.
 * @param body - JSON text accepted by the Host.
 * @param sent - Editable values used in the successful query.
 * @returns Chinese display fields and continuation data.
 */
export declare function describeResponse(operation: Operation, body: string, sent: Fields): ResponseOverview;
