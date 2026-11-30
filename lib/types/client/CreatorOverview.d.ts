import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { type CreatorPlatformData } from '../creator-data-contract.ts';
import type { PlatformAccountId } from '../platform-account-contract.ts';
/** Read and refresh platform totals, comparisons, and published works.
 * @param props - Saved account data, selected platform, and navigation to the sign-in controls.
 * @returns Creator data panel inside the workbench.
 */
export declare function CreatorOverview({ t, platforms, platform, platformName, onPlatform, onAccounts, setPlatforms }: PropsLocale<'redfox-social'> & {
    readonly platforms: readonly CreatorPlatformData[] | undefined;
    readonly platform: PlatformAccountId | undefined;
    readonly onPlatform: (platform: PlatformAccountId) => void;
    readonly platformName: (platform: PlatformAccountId) => string;
    readonly onAccounts: () => void;
    readonly setPlatforms: Dispatch<SetStateAction<readonly CreatorPlatformData[] | undefined>>;
}): ReactNode;
