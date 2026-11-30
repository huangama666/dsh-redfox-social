import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type PlatformAccountId } from '../platform-account-contract.ts';
/** Edit or fill a password without requesting its stored value.
 * @param props - Selected creator platform and localized modal controls.
 * @returns The password form with explicit save, fill, and remove controls.
 */
export declare function PlatformPasswordDialog({ t, platform, name, onClose }: PropsLocale<'redfox-social'> & {
    readonly platform: PlatformAccountId;
    readonly name: string;
    readonly onClose: () => void;
}): ReactNode;
