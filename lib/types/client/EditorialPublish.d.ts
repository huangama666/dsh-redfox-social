import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type EditorialPlatform, type EditorialPost, type EditorialResult, type EditorialSnapshot, type Publication } from '../editorial-contract.ts';
import type { SocialAccount } from '../wire.ts';
import { type EditorialAction } from './editorial-api.ts';
import { type PostDraft } from './editorial-draft-recovery.ts';
import type { CopyKey } from './locales.ts';
/** Platform labels already used by the surrounding workbench. */
export declare const platformKeys: Record<EditorialPlatform, CopyKey>;
type Translate = PropsLocale<'redfox-social'>['t'];
type Saved = Extract<EditorialResult, {
    ok: true;
}>;
/** Choose display copy for a platform publication state.
 * @param publication - Saved state and timestamp.
 * @param now - Current time in milliseconds.
 * @returns Copy key including the due state of a local schedule.
 */
export declare function publicationLabel(publication: Publication, now: number): CopyKey;
type PublishProps = {
    readonly t: Translate;
    readonly snapshot: EditorialSnapshot;
    readonly accounts: readonly SocialAccount[];
    readonly post: PostDraft;
    readonly platform: EditorialPlatform | undefined;
    readonly clock: number;
    readonly locked: boolean;
    readonly busy: boolean;
    readonly onPost: (post: PostDraft) => void;
    readonly onPlatform: (platform: EditorialPlatform | undefined) => void;
    readonly onOpen: (post?: EditorialPost, platform?: EditorialPlatform) => void;
    readonly onDelete: (post: EditorialPost) => void;
    readonly onPublished: (postId: EditorialPost['id']) => void;
    readonly onAccounts?: (() => void) | undefined;
    readonly save: (action: EditorialAction) => Promise<Saved | undefined>;
    readonly creatorUrls?: Readonly<Partial<Record<EditorialPlatform, string>>>;
};
/** Render the draft list and the selected post's shared and platform-specific fields.
 * @param props - Latest stored records, editable values, and host callbacks.
 * @returns Publication editor and manual handoff controls.
 */
export declare function EditorialPublish({ t, snapshot, accounts, post, platform, clock, locked, busy, onPost, onPlatform, onOpen, onDelete, onPublished, onAccounts, save, creatorUrls, }: PublishProps): ReactNode;
export {};
