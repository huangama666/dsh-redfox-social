/** Profile-local public ranking preferences and manually collected topics. */
import type { Branded } from '@deepseek-ai/dsh-brand';
import { type PublicTrendItem, type PublicTrendPlatform, type PublicTrendSettings } from './public-trends.ts';
/** Owner-only route for managing trend sources. */
export declare const RADAR_SOURCES_PATH = "/api/redfox-social.radar-sources";
/** Owner-only route for the current results of configured subscriptions. */
export declare const RADAR_FEEDS_PATH = "/api/redfox-social.radar-feeds";
/** Bounds for source names and pasted topics. */
export declare const radarLimits: {
    readonly sources: 8;
    readonly name: 60;
    readonly text: 16000;
    readonly topic: 160;
    readonly topics: 80;
};
/** Bounds for configured subscriptions and their HTTPS addresses. */
export declare const radarFeedLimits: {
    readonly sources: 8;
    readonly url: 2048;
};
/** Identity of a saved manual radar source. */
export type RadarSourceId = Branded<'RadarSourceId'>;
/** Named, dated list of owner-supplied topics. */
export interface RadarSource {
    readonly id: RadarSourceId;
    readonly name: string;
    readonly topics: readonly string[];
    readonly updatedAt: number;
}
/** Formats accepted for subscribed topic lists. */
export declare const radarFeedKinds: readonly ["rss", "json"];
/** The format selected when adding a subscription. */
export type RadarFeedKind = typeof radarFeedKinds[number];
/** Owner-managed source of RSS, Atom, or JSON topics. */
export interface RadarFeed {
    readonly id: RadarSourceId;
    readonly name: string;
    readonly kind: RadarFeedKind;
    readonly url: string;
    readonly enabled: boolean;
}
/** One subscription's latest available result. */
export type RadarFeedResult = {
    readonly id: RadarSourceId;
} & ({
    readonly status: 'fresh' | 'stale';
    readonly capturedAt: number;
    readonly items: readonly PublicTrendItem[];
} | {
    readonly status: 'unavailable';
});
/** The full set of source preferences returned by the management route. */
export interface RadarSourceSettings {
    readonly sources: readonly RadarSource[];
    readonly feeds: readonly RadarFeed[];
    readonly publicTrends: PublicTrendSettings;
}
/** Save or remove a manual source, or toggle a public ranking. */
export type RadarAction = {
    readonly action: 'save';
    readonly id?: RadarSourceId;
    readonly name: string;
    readonly topics: string;
} | {
    readonly action: 'remove';
    readonly id: RadarSourceId;
} | {
    readonly action: 'set-public';
    readonly platform: PublicTrendPlatform;
    readonly enabled: boolean;
} | {
    readonly action: 'save-feed';
    readonly id?: RadarSourceId;
    readonly name: string;
    readonly kind: RadarFeedKind;
    readonly url: string;
} | {
    readonly action: 'remove-feed';
    readonly id: RadarSourceId;
} | {
    readonly action: 'set-feed';
    readonly id: RadarSourceId;
    readonly enabled: boolean;
};
/** Normalize the subscription URL without accepting credentials or a fragment.
 * @param value - User-supplied subscription address.
 * @returns The HTTPS URL to read or undefined for an invalid entry.
 */
export declare function radarFeedUrl(value: unknown): string | undefined;
/** Parse a bounded source mutation at the owner route.
 * @param input - JSON request body.
 * @returns Validated source identity, name, and deduplicated topics.
 */
export declare function parseRadarMutation(input: unknown): {
    readonly action: "remove";
    readonly id: RadarSourceId;
    readonly enabled?: never;
    readonly platform?: never;
} | {
    readonly action: "remove-feed";
    readonly id: RadarSourceId;
    readonly enabled?: never;
    readonly platform?: never;
} | {
    readonly action: "set-feed";
    readonly id: RadarSourceId;
    readonly enabled: boolean;
    readonly platform?: never;
} | {
    readonly action: "set-public";
    readonly platform: "zhihu" | "bilibili" | "jinritoutiao" | "douyin" | "weibo" | "aihot" | "baidu";
    readonly enabled: boolean;
    readonly id?: never;
} | {
    readonly id?: RadarSourceId;
    readonly action: "save-feed";
    readonly name: string;
    readonly kind: "json" | "rss";
    readonly url: string;
    readonly enabled?: never;
    readonly platform?: never;
} | {
    readonly name: string;
    readonly topics: string[];
    readonly id?: RadarSourceId;
    readonly action: "save";
    readonly enabled?: never;
    readonly platform?: never;
} | undefined;
/** Validate a subscription read from storage or returned to the browser.
 * @param value - Subscription fields.
 * @returns The configured source when its fields are usable.
 */
export declare function readRadarFeed(value: unknown): RadarFeed | undefined;
/** Validate one subscription result returned by the owner route.
 * @param value - Source ID, status, and normalized items.
 * @returns The validated result when supported.
 */
export declare function readRadarFeedResult(value: unknown): RadarFeedResult | undefined;
/** Validate a source read from the profile or returned to the Client.
 * @param value - Source fields read from storage or received over the wire.
 * @returns A validated manual source.
 */
export declare function readRadarSource(value: unknown): RadarSource | undefined;
