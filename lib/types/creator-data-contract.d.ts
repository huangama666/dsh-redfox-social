/** Verified first-party account totals, saved comparisons, and published works. */
import { type PlatformAccountFailure, type PlatformAccountId, type PlatformAccountStatus } from './platform-account-contract.ts';
/** Owner-only DSH route for saved observations and explicit first-party synchronization. */
export declare const CREATOR_DATA_PATH = "/api/redfox-social.creator-data";
/** Saved observations and last synchronization status for a platform. */
export interface CreatorPlatformData {
    readonly platform: PlatformAccountId;
    readonly accountState: PlatformAccountStatus['state'];
    readonly name?: string;
    readonly creator?: CreatorData;
    readonly creatorSync?: CreatorSyncStatus;
}
/** GET returns all platforms. POST returns only the requested platform and its latest attempt. */
export type CreatorDataResult = {
    readonly ok: true;
    readonly platforms: readonly CreatorPlatformData[];
} | {
    readonly ok: false;
    readonly reason: Extract<PlatformAccountFailure, 'invalid' | 'offline' | 'session'>;
};
/** Metric labels with comparable first-party totals, ordered for display. */
export declare const creatorMetricKeys: readonly ["followers", "following", "likes", "likesAndSaves", "views", "posts"];
/** One quantity supplied by a creator platform. */
export type CreatorMetric = typeof creatorMetricKeys[number];
declare const creatorSyncStages: readonly ["session", "dashboard", "identity", "followers", "works", "storage"];
declare const creatorSyncReasons: readonly ["signInRequired", "browser", "navigation", "timeout", "missing", "unverified", "mismatch", "busy", "storage", "unavailable", "accountIdMissing", "responseMissing", "responseInvalid", "counterTimeout"];
declare const creatorSyncSources: readonly ["creatorHome", "publicationList", "articleAnalytics", "audienceAnalytics", "accountSettings"];
/** A failed part of the most recent attempt to read creator data. */
export type CreatorSyncIssue = {
    readonly stage: typeof creatorSyncStages[number];
    readonly reason: typeof creatorSyncReasons[number];
    /** A known first-party page involved in the failure. */
    readonly source?: typeof creatorSyncSources[number];
};
/** In-memory progress or the most recent completed creator sync outcome. */
export type CreatorSyncStatus = {
    readonly state: 'syncing';
} | {
    readonly state: 'synced' | 'partial' | 'failed';
    readonly checkedAt: number;
    readonly issues: readonly CreatorSyncIssue[];
};
/** Parse a creator synchronization outcome without accepting arbitrary platform text.
 * @param value - Status returned by the owner-only data route.
 * @returns Validated diagnostic fields or undefined for an invalid status.
 */
export declare function readCreatorSyncStatus(value: unknown): CreatorSyncStatus | undefined;
/** Counts available in a platform's weekly report or successive local observations. */
export declare const creatorWeeklyKeys: readonly ["impressions", "views", "likes", "comments", "saves", "shares", "followers", "profileVisits", "following", "likesAndSaves", "posts"];
/** One recognized measure reported for the recent seven-day period. */
export type CreatorWeeklyKey = typeof creatorWeeklyKeys[number];
/** Exact signed value or platform-formatted count and its previous-period change. */
export interface CreatorWeeklyMetric {
    readonly key: CreatorWeeklyKey;
    readonly value: string;
    readonly comparison?: string;
}
/** Distinguish platform reporting from changes between local observations. */
export interface CreatorWeekly {
    readonly source: 'platform' | 'history';
    readonly metrics: readonly CreatorWeeklyMetric[];
}
/** Totals or signed changes for the metrics actually observed. */
export type CreatorMetrics = Readonly<Partial<Record<CreatorMetric, number>>>;
/** Supported observation windows, with comparisons anchored to UTC calendar days. */
export declare const creatorWindows: readonly ["last", "day", "week", "month", "year"];
/** Time relative to the newest observation. */
export type CreatorWindow = typeof creatorWindows[number];
/** A saved observation of the same verified creator account. */
export interface CreatorObservation {
    readonly capturedAt: number;
    readonly metrics: CreatorMetrics;
}
/** Project count and link returned for an actual published work. */
export interface CreatorWork {
    readonly title: string;
    /** Public permalink, when the creator center exposes one. */
    readonly url?: string;
    readonly cover?: string;
    readonly views?: number;
    readonly likes?: number;
    readonly comments?: number;
    readonly shares?: number;
}
/** A Bilibili submission visible in the signed-in creator center. */
export interface CreatorSubmission {
    readonly id: string;
    readonly title: string;
    readonly status: 'reviewing' | 'rejected';
    readonly submittedAt: number;
}
/** Latest observed creator data from an explicit synchronization. */
export interface CreatorSnapshot extends CreatorObservation {
    /** Estimated totals from abbreviated platform labels, for display only. */
    readonly approximateMetrics?: CreatorMetrics;
    /** Omitted when the platform did not return a published-works list. */
    readonly recent?: readonly CreatorWork[];
    readonly submissions?: readonly CreatorSubmission[];
    /** Platform figures explicitly reported for yesterday. */
    readonly daily?: Omit<CreatorWeekly, 'source'> & {
        readonly source: 'platform';
    };
    readonly weekly?: CreatorWeekly;
}
/** Delta from an independently recorded time for the same account. */
export interface CreatorComparison {
    readonly since: number;
    readonly changes: CreatorMetrics;
}
/** Account totals and comparisons displayed by the workbench. */
export interface CreatorData extends CreatorSnapshot {
    readonly comparisons: Readonly<Partial<Record<CreatorWindow, CreatorComparison>>>;
}
/** Maximum number of published works retained per account. */
export declare const CREATOR_RECENT_LIMIT = 6;
/** One UTC day for each date in the supported history window plus the prior check. */
export declare const CREATOR_HISTORY_LIMIT = 367;
/** Normalize a count or change formatted by a first-party dashboard.
 * @param value - A visible count, signed change, or percentage.
 * @returns The supported metric text without introducing numerical precision.
 */
export declare function creatorWeeklyValue(value: unknown): string | undefined;
/** Read a nonnegative, exact platform count.
 * @param value - Value received in platform or profile data.
 * @returns The count when available.
 */
export declare function creatorCount(value: unknown): number | undefined;
/** Select recognized, exact totals from a first-party result.
 * @param values - Fields mapped from that platform's own response.
 * @returns Only totals actually returned by the platform.
 */
export declare function creatorTotals(values: Readonly<Partial<Record<CreatorMetric, unknown>>>): CreatorMetrics;
/** Normalize one published work and its available counters.
 * @param platform - Platform owning the work URL.
 * @param value - Title, canonical URL, and count fields.
 * @returns A link safe to open from the workbench, or undefined for an unsupported item.
 */
export declare function readCreatorWork(platform: PlatformAccountId, value: unknown): CreatorWork | undefined;
/** Decode an unpublished Bilibili submission identifier and status.
 * @param value - Submission fields translated from the creator archive.
 * @returns The observed submission when the fields are valid.
 */
export declare function readCreatorSubmission(value: unknown): CreatorSubmission | undefined;
/** Decode the latest saved creator sample without accepting arbitrary URLs.
 * @param platform - Platform owning the saved sample.
 * @param value - Stored value or same-origin response fields.
 * @returns Valid totals and recent works, or undefined for an invalid sample.
 */
export declare function readCreatorSnapshot(platform: PlatformAccountId, value: unknown): CreatorSnapshot | undefined;
/** Decode bounded creator history in ascending time order.
 * @param value - Stored observations.
 * @returns The valid history or undefined for an invalid file.
 */
export declare function readCreatorHistory(value: unknown): readonly CreatorObservation[] | undefined;
/** Retain one observation per UTC day and the previous same-day check.
 * @param history - Prior observations of the same verified identity.
 * @param current - Latest sample.
 * @returns History with the latest sample last.
 */
export declare function retainCreatorHistory(history: readonly CreatorObservation[], current: CreatorObservation): readonly CreatorObservation[];
/** Compare exact recorded observations without filling absent history with zeroes.
 * @param current - Latest sample supplied by the first-party platform.
 * @param history - Comparable history from the same verified identity.
 * @returns Workbench data with available comparison windows.
 */
export declare function creatorProjection(current: CreatorSnapshot, history: readonly CreatorObservation[]): CreatorData;
/** Decode the owner-only creator data response for an account.
 * @param platform - Account platform.
 * @param value - Creator data from the Host.
 * @returns Valid totals, works, and comparisons, or undefined for invalid data.
 */
export declare function readCreatorData(platform: PlatformAccountId, value: unknown): CreatorData | undefined;
export {};
