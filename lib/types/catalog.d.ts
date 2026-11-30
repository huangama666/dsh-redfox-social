import type { Category, Operation } from './types.ts';
/** The public RedFox origin used for documentation links and upstream requests. */
export declare const REDFOX = "https://redfox.hk";
/** Frozen allowlist of documented social operations. */
export declare const operations: readonly Operation[];
/** Categories in the order shown by the workbench. */
export declare const categories: readonly Category[];
/** Locate an allowlisted operation by its vendor-issued document number.
 * @param id - Interface number from the public documentation.
 * @returns Matching operation, if the workbench covers it.
 */
export declare function operationById(id: string): Operation | undefined;
/** Link directly to the provider's public request contract.
 * @param operation - Catalog operation to display.
 * @returns Public documentation URL.
 */
export declare function documentationUrl(operation: Operation): string;
