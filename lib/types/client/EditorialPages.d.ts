import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type EditorialPlatform, type EditorialPost, type EditorialSnapshot } from '../editorial-contract.ts';
import type { SocialAccount } from '../wire.ts';
/** Editorial navigation keys owned by the surrounding workbench. */
export type EditorialView = 'ideas' | 'publish';
type Translate = PropsLocale<'redfox-social'>['t'];
/** Render saved ideas or the platform publication editor.
 * @param props - Selected page, profile data, and the creator-center handoff.
 * @returns The active editorial page with its editing controls.
 */
export declare function EditorialPages(props: {
    readonly view: EditorialView;
    readonly accounts: readonly SocialAccount[];
    readonly snapshot: EditorialSnapshot | undefined;
    readonly initialPost?: EditorialPost;
    readonly onSnapshot: (snapshot: EditorialSnapshot) => void;
    readonly onViewChange: (view: EditorialView) => void;
    readonly t: Translate;
    readonly creatorUrls?: Readonly<Partial<Record<EditorialPlatform, string>>>;
    readonly onAccounts?: () => void;
}): ReactNode;
export {};
