/** Creator sync status and sample time for the workbench overview. */
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import type { ReactNode } from 'react';
import type { CreatorPlatformData, CreatorSyncIssue } from '../creator-data-contract.ts';
/** Display the latest synchronization attempt independently of the cached observation.
 * @param props - Projected account data and whether the user has started a fresh data check.
 * @returns Synchronization state, collection time, and any platform-specific issues.
 */
export declare function CreatorSyncDetails({ t, account, checking }: PropsLocale<'redfox-social'> & {
    readonly account: CreatorPlatformData;
    readonly checking?: boolean;
}): ReactNode;
/** Display only the failed stages of a completed collection.
 * @param props - Localized copy and the latest collection issues.
 * @returns Stage and reason pairs, or no list for a complete read.
 */
export declare function CreatorSyncIssues({ t, issues }: PropsLocale<'redfox-social'> & {
    readonly issues: readonly CreatorSyncIssue[];
}): ReactNode;
