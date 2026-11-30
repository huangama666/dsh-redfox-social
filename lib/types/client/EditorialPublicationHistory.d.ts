import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import type { EditorialPlatform, EditorialPostId, PublicationDiagnostic, PublicationDiagnosticOutcome } from '../editorial-contract.ts';
/** Find the latest refusal that the owner may explicitly ask the Host to retry.
 * @param rows - Newest-first publication diagnostics.
 * @param platform - Exact platform selected for publication.
 * @returns The rejected generation when no newer work may have been submitted.
 */
export declare function retryablePublication(rows: readonly PublicationDiagnostic[] | undefined, platform: EditorialPlatform): {
    retryId: import("../platform-account-contract.ts").PublicationRetryId;
    code: number;
} | undefined;
/** Read the newest operation that can permit or prohibit another submission.
 * @param rows - Newest-first publication diagnostics.
 * @param platform - Selected creator platform.
 * @returns The newest resolved or potentially submitted publication state.
 */
export declare function latestPublicationAttempt(rows: readonly PublicationDiagnostic[] | undefined, platform: EditorialPlatform): PublicationDiagnosticOutcome | undefined;
/** Load local diagnostics for the current saved post and refresh them on demand.
 * @param postId - Current saved post, when one is selected.
 * @param revision - Refresh key for newly selected or saved versions.
 * @returns Current completed fetch and a user-triggered refresh.
 */
export declare function usePublicationHistory(postId: EditorialPostId | undefined, revision?: number): {
    current: {
        readonly postId: EditorialPostId;
        readonly rows: readonly PublicationDiagnostic[] | undefined;
    } | undefined;
    refresh: () => void;
};
/** Display operations for a saved draft without exposing request bodies or browser data.
 * @param props - Saved post identity and its localized platform labels.
 * @returns A collapsible newest-first publication log.
 */
export declare function EditorialPublicationHistory({ t, postId, revision, nameOf }: PropsLocale<'redfox-social'> & {
    readonly postId: EditorialPostId;
    readonly revision: number;
    readonly nameOf: (platform: EditorialPlatform) => string;
}): ReactNode;
