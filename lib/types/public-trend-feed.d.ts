import { type PublicTrendGroup, type PublicTrendPlatform } from './public-trends.ts';
/** Create one profile's public ranking reader.
 * @param lifetime - Cancels work when the plugin unloads.
 * @param options - Provider deadline, response size, and cache retention policy.
 * @returns A reader that shares a single in-flight fetch per source.
 */
export declare function createPublicTrendReader(lifetime: AbortSignal, options: {
    readonly timeoutMs: number;
    readonly maxResponseBytes: number;
    readonly cacheMs: number;
    readonly staleMs: number;
}): (platform: PublicTrendPlatform, refresh: boolean) => Promise<PublicTrendGroup>;
