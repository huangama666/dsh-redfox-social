import { type PublicTrendPlatform } from './public-trends.ts';
import { type RadarFeed, type RadarSource, type RadarSourceId } from './radar-sources.ts';
import type { ContentItem, ContentItemId, ContentStage, ImageGeneration, ImageGenerationId, SkillLaunch, SocialAccount, SocialAccountId, SocialAccountState, SocialWorkspaceSnapshot } from './wire.ts';
/** Account values accepted after Host request validation. */
export interface SocialAccountInput {
    readonly id?: SocialAccountId | undefined;
    readonly platform: string;
    readonly displayName: string;
    readonly handle?: string | undefined;
    readonly profileUrl?: string | undefined;
    readonly state: SocialAccountState;
}
/** Content values accepted after Host request validation. */
export interface ContentItemInput {
    readonly id?: ContentItemId | undefined;
    readonly title: string;
    readonly platform: string;
    readonly stage: ContentStage;
    readonly scheduledFor?: string | undefined;
}
/** Image request values retained before the external call starts. */
export interface ImageGenerationInput {
    readonly requestKey: string;
    readonly prompt: string;
    readonly aspectRatio: string;
    readonly model: string;
    readonly referenceType?: string | undefined;
    readonly referenceBytes?: Buffer | undefined;
}
/** Idempotent image request claim returned before generation. */
export type ImageClaim = {
    readonly kind: 'created';
    readonly id: ImageGenerationId;
} | {
    readonly kind: 'existing';
    readonly generation: ImageGeneration;
} | {
    readonly kind: 'conflict';
};
/** Open the current profile's social workspace store.
 * @param profile - Active Harness profile directory.
 * @returns Durable mutations and reads closed with the owning plugin.
 */
export declare function createWorkspaceStore(profile: string): {
    snapshot: () => SocialWorkspaceSnapshot;
    radarSources(): readonly RadarSource[];
    saveRadarSource(source: {
        readonly id?: RadarSourceId;
        readonly name: string;
        readonly topics: readonly string[];
    }): boolean;
    deleteRadarSource(id: RadarSourceId): boolean;
    disabledPublicTrends(): readonly PublicTrendPlatform[];
    setPublicTrend(platform: PublicTrendPlatform, enabled: boolean): void;
    radarFeeds(): readonly RadarFeed[];
    saveRadarFeed(feed: Pick<RadarFeed, "name" | "kind" | "url"> & {
        readonly id?: RadarSourceId;
    }): boolean;
    setRadarFeed(id: RadarSourceId, enabled: boolean): boolean;
    deleteRadarFeed(id: RadarSourceId): boolean;
    saveAccount(input: SocialAccountInput, now?: number): SocialAccount;
    deleteAccount(id: SocialAccountId): boolean;
    saveContent(input: ContentItemInput, now?: number): ContentItem;
    deleteContent(id: ContentItemId): boolean;
    recordSkillLaunch(skillName: string, input: string, now?: number): SkillLaunch;
    beginImage(input: ImageGenerationInput, now?: number): ImageClaim;
    succeedImage(id: ImageGenerationId, type: string, bytes: Buffer, now?: number): ImageGeneration | undefined;
    failImage(id: ImageGenerationId, error: string, interrupted?: boolean, now?: number): ImageGeneration | undefined;
    image(id: ImageGenerationId): {
        readonly type: string;
        readonly bytes: Buffer;
    } | undefined;
    generation: (id: ImageGenerationId) => ImageGeneration | undefined;
    close(): void;
};
