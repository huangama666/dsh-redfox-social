import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type PlatformAccountStatus } from '../platform-account-contract.ts';
/** Manage one dedicated first-party browser profile per supported platform.
 * @param props - Localized copy and account updates.
 * @returns Session status cards and browser controls.
 */
export declare function PlatformAccounts({ t, accounts, onAccounts }: PropsLocale<'redfox-social'> & {
    readonly accounts: readonly PlatformAccountStatus[] | undefined;
    readonly onAccounts: (accounts: readonly PlatformAccountStatus[]) => void;
}): ReactNode;
