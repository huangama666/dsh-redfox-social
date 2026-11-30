import { type RadarFeed, type RadarFeedResult } from './radar-sources.ts';
/** Create one reader for profile-local subscriptions.
 * @param lifetime - Stop all fetching when the plugin unloads.
 * @param options - Time and size limits shared with the public radar.
 * @returns Fetch enabled sources with per-source caches and isolated errors.
 */
export declare function createRadarFeedReader(lifetime: AbortSignal, options: {
    readonly timeoutMs: number;
    readonly maxResponseBytes: number;
    readonly cacheMs: number;
    readonly staleMs: number;
}): (feeds: readonly RadarFeed[], refresh: boolean) => Promise<readonly RadarFeedResult[]>;
