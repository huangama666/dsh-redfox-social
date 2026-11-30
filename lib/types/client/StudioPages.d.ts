import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type StudioProjectId } from '../studio-contract.ts';
type Locale = PropsLocale<'redfox-social'>;
type PublishDraft = (title: string, body: string) => Promise<'saved' | 'invalid' | 'failed'>;
type StudioProps = Locale & {
    readonly onDraft: (prompt: string) => void;
    readonly onPublish: PublishDraft;
};
/** Browse the content vault, manage projects, and preview local drafts and files.
 * @param props - Localized copy, optional dashboard selection, and DSH draft navigation.
 * @returns The native content library.
 */
export declare function ContentLibrary({ t, initialProject, onDraft, onPublish }: StudioProps & {
    readonly initialProject?: StudioProjectId | undefined;
}): ReactNode;
export {};
