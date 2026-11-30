/** Owner-only public ranking route. */
export declare const PUBLIC_TRENDS_PATH = "/api/redfox-social.public-trends";
/** Maximum ranked topics used from one source in the trend radar. */
export declare const RADAR_TOPIC_LIMIT = 10;
/** Platform identifiers supported by the built-in public ranking provider. */
export declare const publicTrendPlatforms: readonly ["weibo", "douyin", "zhihu", "aihot", "bilibili", "baidu", "jinritoutiao"];
/** Public ranking loaded by this workbench. */
export type PublicTrendPlatform = typeof publicTrendPlatforms[number];
/** Rankings selected by default on the workbench home. */
export declare const homeTrendPlatforms: readonly PublicTrendPlatform[];
/** Public ranking policy and the owner's persistent per-source preferences. */
export interface PublicTrendSettings {
    readonly enabled: boolean;
    readonly disabled: readonly PublicTrendPlatform[];
}
/** Read public trend settings from the Host response.
 * @param value - Decoded settings object.
 * @returns The validated public ranking policy and preferences.
 */
export declare function readPublicTrendSettings(value: unknown): PublicTrendSettings | undefined;
/** A title and optional HTTPS link and heat value from one ranking. */
export interface PublicTrendItem {
    readonly title: string;
    readonly url: string;
    readonly heat?: string;
    readonly rank?: number;
}
/** Latest usable observation for a source and the state of its latest attempt. */
export type PublicTrendGroup = {
    readonly platform: PublicTrendPlatform;
} & ({
    readonly status: 'fresh' | 'stale';
    readonly capturedAt: number;
    readonly items: readonly PublicTrendItem[];
} | {
    readonly status: 'unavailable';
});
/** Parse an item from a Host response before showing it in the Client.
 * @param value - The item fields returned by the ranking route.
 * @returns A title with a validated HTTPS link when present.
 */
export declare function readPublicTrendItem(value: unknown): PublicTrendItem | undefined;
/** Read a source result at the same-origin response boundary.
 * @param value - Decoded ranking result.
 * @returns The validated result for one of the built-in rankings.
 */
export declare function readPublicTrendGroup(value: unknown): PublicTrendGroup | undefined;
