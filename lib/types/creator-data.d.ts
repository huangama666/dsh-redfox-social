/** First-party creator measurements fetched using the dedicated signed-in profile. */
import type { Page } from 'playwright-core';
import { type CreatorSnapshot, type CreatorSyncIssue, type CreatorWork } from './creator-data-contract.ts';
type PlatformPayload = Readonly<Record<string, unknown>>;
type IssueReason = CreatorSyncIssue['reason'];
type PayloadReply = {
    readonly ok: true;
    readonly payload: PlatformPayload;
} | {
    readonly ok: false;
    readonly reason: IssueReason;
};
type ReadOnlyQuery = {
    readonly referer: string;
    readonly data?: Readonly<Record<string, unknown>>;
};
/** An exact snapshot alongside the collector stages that could not be verified. */
export type CreatorCollectedSnapshot = CreatorSnapshot & {
    readonly issues?: readonly CreatorSyncIssue[];
};
/** Read the signed-in platform response and keep transport and sign-in failures distinct.
 * @param page - Platform-specific browser session.
 * @param url - The first-party endpoint already used by this collector.
 * @param timeout - Maximum HTTP wait.
 * @param query - Official page referer and optional read-only POST criteria.
 * @returns The parsed response or an allowlisted reason for an unsuccessful request.
 */
export declare function readCreatorPayload(page: Page, url: string, timeout: number, query?: ReadOnlyQuery): Promise<PayloadReply>;
/** Read JSON from a first-party creator endpoint with the current browser's cookies.
 * @param page - Dedicated first-party account browser.
 * @param url - Fixed platform endpoint or URL built from a validated platform identifier.
 * @param timeout - Limit for this request.
 * @param query - Official page referer and optional read-only POST criteria.
 * @returns The platform reply if the request succeeded.
 */
export declare function creatorJson(page: Page, url: string, timeout: number, query?: ReadOnlyQuery): Promise<PlatformPayload | undefined>;
/** Keep the first verified work for a permalink and fill only its missing fields.
 * @param works - Ordered collection of validated works.
 * @param work - Another normalized row for an actual work.
 * @returns Whether the row has a recognized permalink.
 */
export declare function rememberCreatorWork(works: Map<string, CreatorWork>, work: CreatorWork | undefined): boolean;
/** Read own-account totals and published archives from the Bilibili creator center.
 * @param page - Verified Bilibili browser.
 * @param mid - Numeric identity read from the signed-in navigation data.
 * @param timeout - Limit per independent first-party request.
 * @returns Observed metrics and published videos.
 */
export declare function bilibiliCreatorSnapshot(page: Page, mid: number, timeout: number): Promise<CreatorCollectedSnapshot>;
/** Read creator totals and recent published articles for the verified Juejin identity.
 * @param page - Current Juejin browser.
 * @param userId - Identity returned for the signed-in user.
 * @param account - Own-account overview returned by Juejin.
 * @param timeout - Limit for the article list request.
 * @returns Observed metrics and published articles.
 */
export declare function juejinCreatorSnapshot(page: Page, userId: string, account: PlatformPayload, timeout: number): Promise<CreatorCollectedSnapshot>;
export {};
