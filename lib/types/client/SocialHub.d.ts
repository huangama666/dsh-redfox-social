import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
/** Navigation callback projected from the DSH Workspace service. */
export interface SocialHubInjected {
    /** Open a DSH draft that loads one installed social skill. */
    readonly launchSkill: (skill: string, input: string) => void;
    /** Open or reuse the editable DSH conversation draft. */
    readonly launchDraft: (prompt: string) => void;
}
/** Render the standalone workbench and RedFox data center.
 * @param props - Localized copy and DSH skill navigation.
 * @returns Main plugin page.
 */
export declare function SocialHub({ t, launchSkill, launchDraft }: PropsLocale<'redfox-social'> & SocialHubInjected): ReactNode;
