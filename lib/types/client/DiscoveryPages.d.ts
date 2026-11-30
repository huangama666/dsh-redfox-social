import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type PublicTrendGroup, type PublicTrendPlatform, type PublicTrendSettings } from '../public-trends.ts';
import type { RadarFeed, RadarFeedResult, RadarSource, RadarSourceSettings } from '../radar-sources.ts';
import type { FailureReason } from '../wire.ts';
/** Display-safe topic that can be captured as an idea. */
export interface DiscoveryTopic {
    readonly title: string;
    readonly url: string;
    readonly source: string;
    readonly capturedAt?: number;
    readonly sourceName?: string;
    readonly heat?: string;
    readonly rank?: number;
}
type Locale = PropsLocale<'redfox-social'>;
type SaveIdea = (title: string, notes: string, sourceUrl?: string) => Promise<boolean>;
/** Turn owner-managed manual sources into the same view consumed by home and the radar.
 * @param sources - Named topic lists saved in the active profile.
 * @returns The saved topics in source order.
 */
export declare function manualTopics(sources: readonly RadarSource[]): readonly DiscoveryTopic[];
/** Render the home preview by source, with at most three links to drafts per source.
 * @param props - Saved topics and workbench navigation callbacks.
 * @returns Source groups and a link to the full radar.
 */
export declare function LatestTrends({ t, topics, publicGroups, publicFailure, feeds, feedResults, feedFailure, loading, onRadar, onDraft }: Locale & {
    readonly topics: readonly DiscoveryTopic[];
    readonly publicGroups: readonly PublicTrendGroup[];
    readonly publicFailure: boolean;
    readonly feeds: readonly RadarFeed[];
    readonly feedResults: readonly RadarFeedResult[];
    readonly feedFailure: boolean;
    readonly loading: boolean;
    readonly onRadar: () => void;
    readonly onDraft: (title: string) => void;
}): import("react").JSX.Element;
/** Render topics from enabled public, subscribed, and local sources.
 * @param props - Topic data, draft navigation and persistence callbacks.
 * @returns The trend radar.
 */
export declare function TrendsView({ t, sources, setSources, sourcesLoading, sourceFailure, publicGroups, publicSettings, publicLoading, publicFailure, onRefreshPublic, feeds, feedResults, feedLoading, feedFailure, onRefreshFeeds, onDraft, saveIdea }: Locale & {
    readonly sources: readonly RadarSource[];
    readonly setSources: (settings: RadarSourceSettings, changed?: 'public' | 'feed') => void;
    readonly sourcesLoading: boolean;
    readonly sourceFailure?: FailureReason | undefined;
    readonly publicGroups: readonly PublicTrendGroup[];
    readonly publicSettings?: PublicTrendSettings | undefined;
    readonly publicLoading: boolean;
    readonly publicFailure: boolean;
    readonly onRefreshPublic: (platform?: PublicTrendPlatform) => void;
    readonly feeds: readonly RadarFeed[];
    readonly feedResults: readonly RadarFeedResult[];
    readonly feedLoading: boolean;
    readonly feedFailure: boolean;
    readonly onRefreshFeeds: () => void;
    readonly onDraft: (prompt: string) => void;
    readonly saveIdea: SaveIdea;
}): import("react").JSX.Element;
export {};
