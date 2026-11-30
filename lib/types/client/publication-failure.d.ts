/** Validated publication diagnostics shared across individual and batch feedback. */
import { type EditorialPost, type EditorialSubmissionResult } from '../editorial-contract.ts';
import { type DirectPublishPlatform } from '../platform-account-contract.ts';
import type { CopyKey } from './locales.ts';
type Failure = Extract<EditorialSubmissionResult, {
    state: 'blocked' | 'uncertain';
}> | {
    readonly state: 'rejected';
    readonly code?: number;
};
type StoredFailure = Extract<EditorialSubmissionResult, {
    state: 'blocked' | 'uncertain' | 'rejected';
}>;
type DraftRevision = Pick<EditorialPost, 'id' | 'revision'>;
/** Select the owner-visible message for a safe diagnostic from the publish workflow.
 * @param failure - Validated blockage, unresolved attempt, or platform decline.
 * @returns The localized copy key and optional numeric response code.
 */
export declare function publicationFailureReport(failure: Failure): {
    readonly label: CopyKey;
    readonly code?: number;
};
/** Validate publication failure metadata before rendering or retaining it in the browser.
 * @param value - Untrusted wire or browser storage value.
 * @returns The known safe fields, or undefined for a different result.
 */
export declare function readPublicationFailure(value: unknown): StoredFailure | undefined;
/** Restore a recent publication failure for this exact draft in the current browser tab.
 * @param post - Current saved draft identity and revision.
 * @param platform - Platform used for the attempt.
 * @returns The previous safe diagnostic when it is still available.
 */
export declare function restorePublicationFailure(post: DraftRevision, platform: DirectPublishPlatform): StoredFailure | undefined;
/** Retain only the latest safe failure for this draft revision in the current browser tab.
 * @param post - Saved draft identity and revision used for the attempt.
 * @param platform - Platform selected for public submission.
 * @param outcome - Result whose allowlisted failure state is saved or whose receipt clears feedback.
 */
export declare function rememberPublicationFailure(post: DraftRevision, platform: DirectPublishPlatform, outcome: EditorialSubmissionResult): void;
export {};
