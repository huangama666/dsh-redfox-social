import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
/** Show the matching native SMS control or hand off other verification methods to Douyin.
 * @param props - Current submission lifetime and localized labels.
 * @returns A scoped SMS form or a notice to complete the official prompt.
 */
export declare function DouyinPublicationVerification({ t, active }: PropsLocale<'redfox-social'> & {
    readonly active: boolean;
}): ReactNode;
