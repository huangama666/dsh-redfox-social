import { type Page } from 'playwright-core';
import { type PlatformAccountFailure, type PlatformAccountId, type ComposerDraft, type PlatformSubmissionBlockedReason, type PlatformSubmissionRequest, type PlatformSubmissionResult, type PublicationRetryId } from './platform-account-contract.ts';
import { type CreatorPlatformData } from './creator-data-contract.ts';
import { type BilibiliReview, type PublicationHandoffPlatform, type EditorialPostId, type PlatformDraftEditor, type PlatformDraftResult } from './editorial-contract.ts';
import type { StudioStore } from './studio-store.ts';
interface AccountBrowserOptions {
    /** Deadline for each browser launch, navigation, and verification operation. */
    readonly timeoutMs: number;
    /** Deadline for first-party video uploads or owner verification. */
    readonly uploadTimeoutMs: number;
    /** False disables automatic editor opening and draft transfer through the account route. */
    readonly allowPublishing?: boolean;
    /** Read an authorized library attachment before transferring it to the platform. */
    readonly readAsset: StudioStore['artifact'];
    /** Report an operation failure without including page, profile, or credential data. */
    readonly report: (reason: PlatformAccountFailure, platform: PlatformAccountId | undefined) => void;
}
type HandoffPreparation = {
    readonly prepared: true;
} | {
    readonly prepared: false;
    readonly reason: PlatformSubmissionBlockedReason;
};
/** Open, inspect, and remove browser profiles owned by the current DSH profile.
 * Creator data is collected on explicit request. Failed reads leave saved observations available.
 * @param profileDir - Current DSH profile directory.
 * @param options - Browser deadlines and diagnostic owner.
 * @returns The account route, creator data operations, publication operations, and browser disposer.
 */
export declare function createPlatformAccounts(profileDir: string, options: AccountBrowserOptions): {
    fetch(request: Request): Promise<Response>;
    listCreatorData(): Promise<readonly CreatorPlatformData[]>;
    syncCreatorData(platform: PlatformAccountId, signal: AbortSignal): Promise<CreatorPlatformData>;
    fillPassword(platform: PlatformAccountId, password: string, signal: AbortSignal): Promise<'filled' | 'loginRequired' | 'busy'>;
    submit(command: PlatformSubmissionRequest, signal: AbortSignal): Promise<PlatformSubmissionResult>;
    readBilibiliAttempt(id: EditorialPostId, draft: ComposerDraft, retryId?: PublicationRetryId): Promise<PlatformSubmissionResult | undefined>;
    submitBilibiliHandoff(page: Page, id: EditorialPostId, draft: ComposerDraft, approved: BilibiliReview, signal: AbortSignal, batch?: boolean, retryId?: PublicationRetryId): Promise<PlatformSubmissionResult>;
    prepareHandoff(platform: PublicationHandoffPlatform, postId: EditorialPostId, draft: ComposerDraft, signal: AbortSignal, onPrepared: (page: Page) => void, retryId?: PublicationRetryId): Promise<HandoffPreparation>;
    savePlatformDraft(platform: PlatformDraftEditor, draft: ComposerDraft, signal: AbortSignal, reserve: () => boolean): Promise<PlatformDraftResult>;
    dispose(): Promise<void>;
};
export {};
