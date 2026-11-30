import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import type { EditorialPlatform, Publication } from '../editorial-contract.ts';
/** Read creator works on demand and let the owner select the result for this draft.
 * @param props - Platform, current draft title, and callback for saving a selected outcome.
 * @returns An account lookup and explicit outcome selection.
 */
export declare function EditorialPlatformWorks({ t, platform, title, disabled, knownId, onRecord }: {
    readonly t: PropsLocale<'redfox-social'>['t'];
    readonly platform: EditorialPlatform;
    readonly title: string;
    readonly disabled: boolean;
    readonly knownId?: string;
    readonly onRecord: (publication: Publication) => void;
}): ReactNode;
