import type { Page } from 'playwright-core';
import { type CreatorSyncIssue } from './creator-data-contract.ts';
import { type CreatorCollectedSnapshot } from './creator-data.ts';
/** Parse a whole display count without estimating abbreviated values.
 * @param input - Numeric text from an official creator page.
 * @returns An exact count, or undefined for unavailable or abbreviated text.
 */
export declare function creatorIntegerText(input: string | null | undefined): number | undefined;
/** Inspect an additional first-party page without navigating the user's current draft.
 * @param owner - The verified account's browser page.
 * @param signal - Cancellation before starting a new tab.
 * @param inspect - Bounded work in the temporary tab.
 * @returns The inspected value, if the page stayed available.
 */
export declare function detachedCreatorRead<T>(owner: Page, signal: AbortSignal, inspect: (tab: Page) => Promise<T>): Promise<T | undefined>;
/** Read the signed-in X account's own profile and visible post metrics in a separate tab.
 * @param page - Already verified X session with the account switcher visible.
 * @param timeout - Limit for a page navigation or ready marker.
 * @param signal - Cancels new page operations.
 * @param collect - Inspect the profile's counters and timeline in addition to verifying its identity.
 * @param reportIdentityIssue - Optional sink for the diagnostic when no owner handle could be verified.
 * @returns Verified profile identity and any observed creator data.
 */
export declare function readXCreator(page: Page, timeout: number, signal: AbortSignal, collect?: boolean, reportIdentityIssue?: (issue: CreatorSyncIssue) => void): Promise<{
    readonly identity: string;
    readonly name: string;
    readonly creator?: CreatorCollectedSnapshot;
    readonly issues?: readonly CreatorSyncIssue[];
} | undefined>;
/** Read lifetime totals and visible works from a signed-in Zhihu creator center.
 * @param page - Browser with a verified own-account identity.
 * @param account - Own-account fields returned by Zhihu.
 * @param timeout - Limit per independent creator operation.
 * @param signal - Cancels additional browser work.
 * @returns Observed totals and works from the current creator session.
 */
export declare function readZhihuCreator(page: Page, account: Readonly<Record<string, unknown>>, timeout: number, signal: AbortSignal): Promise<CreatorCollectedSnapshot | undefined>;
