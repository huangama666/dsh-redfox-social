import { type PublicationRetryId, type ComposerDraft, type PlatformSubmissionBlockedReason, type PlatformSubmissionRequest, type PlatformSubmissionResult, type PublicationUncertainReason } from './platform-account-contract.ts';
type ClickOutcome = string | undefined | {
    readonly state: 'not-attempted';
    readonly reason: PlatformSubmissionBlockedReason;
} | {
    readonly state: 'accepted';
    readonly id: string;
} | {
    readonly state: 'rejected';
    readonly code: number;
} | {
    readonly state: 'uncertain';
    readonly reason: PublicationUncertainReason;
};
type BrowserAttempt = PlatformSubmissionRequest | {
    readonly platform: 'bilibili';
    readonly draft: ComposerDraft;
    readonly retryId?: PublicationRetryId;
};
/** Recover a prior click claim or a verified public link under the platform's lease.
 * @param path - Attempt file in the owner's profile.
 * @param request - Exact saved content and attempt identity.
 * @returns Prior outcome, or undefined if no attempt has been claimed.
 */
export declare function readPublicationReceipt(path: string, request: BrowserAttempt): Promise<PlatformSubmissionResult | undefined>;
/** Record a claim before clicking the platform's publish control once.
 * @param path - New attempt file protected by the owner's platform lease.
 * @param request - Exact content in the prepared browser page.
 * @param signal - Cancellation before the click releases the claim.
 * @param clickAndRead - Click the reviewed control and return evidence, or report a definite refusal before any click.
 * @returns Verified receipt, a cancelled pre-click outcome, or an uncertain outcome that prevents another click.
 */
export declare function commitBrowserPublication(path: string, request: BrowserAttempt, signal: AbortSignal, clickAndRead: () => Promise<ClickOutcome>): Promise<PlatformSubmissionResult>;
export {};
