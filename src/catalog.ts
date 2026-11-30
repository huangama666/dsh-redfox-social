/** RedFox social catalog and browser-safe lookups. */
import { socialOperations } from './catalog-data.ts'
import type { Category, Operation } from './types.ts'

/** The public RedFox origin used for documentation links and upstream requests. */
export const REDFOX = 'https://redfox.hk'

/** Frozen allowlist of documented social operations. */
export const operations: readonly Operation[] = socialOperations

/** Categories in the order shown by the workbench. */
export const categories: readonly Category[] = ['content', 'account', 'rank', 'comment', 'media']

/** Locate an allowlisted operation by its vendor-issued document number.
 * @param id - Interface number from the public documentation.
 * @returns Matching operation, if the workbench covers it.
 */
export function operationById(id: string): Operation | undefined {
  return operations.find(operation => operation.id === id)
}

/** Link directly to the provider's public request contract.
 * @param operation - Catalog operation to display.
 * @returns Public documentation URL.
 */
export function documentationUrl(operation: Operation): string {
  return new URL(`/apis/${encodeURIComponent(operation.platform)}/${operation.id}`, REDFOX).href
}
