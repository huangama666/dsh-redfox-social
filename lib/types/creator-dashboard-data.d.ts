import type { Page } from 'playwright-core';
import { type CreatorSnapshot, type CreatorSyncIssue } from './creator-data-contract.ts';
import type { PlatformAccountId } from './platform-account-contract.ts';
/** Domestic creator evidence with independent warnings for the portions that could not be read. */
export type DomesticCreator = {
    readonly state: 'verified';
    readonly identity?: string;
    readonly name?: string;
    readonly creator?: CreatorSnapshot;
    readonly issues?: readonly CreatorSyncIssue[];
} | {
    readonly state: 'signInRequired' | 'unverified';
    readonly issues: readonly CreatorSyncIssue[];
};
/** Read the signed-in platform's own creator data in an independent tab.
 * @param page - Page in the dedicated creator browser.
 * @param platform - Requested account platform.
 * @param timeout - Limit for each first-party page operation.
 * @param signal - Cancels further navigation when the check ends.
 * @param collect - Whether to read metrics and published works after checking account sign-in.
 * @returns Login and independently verified observations, or undefined for an unsupported platform.
 */
export declare function readDomesticCreator(page: Page, platform: PlatformAccountId, timeout: number, signal: AbortSignal, collect?: boolean): Promise<DomesticCreator | undefined>;
