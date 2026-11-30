import { type PublicTrendItem } from './public-trends.ts';
import type { RadarFeedKind } from './radar-sources.ts';
/** Decode one subscription's ordered topics for the radar.
 * @param kind - The owner-selected feed format.
 * @param body - Bounded decoded response text.
 * @param url - Final response address used to resolve relative links.
 * @returns Up to ten safe topic titles and links in source order.
 */
export declare function parseRadarFeed(kind: RadarFeedKind, body: string, url: string): readonly PublicTrendItem[];
