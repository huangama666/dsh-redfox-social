import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import type { SessionId } from '@deepseek-ai/dsh-session/types';
import { type ReactNode } from 'react';
import { type StudioProjectId, type StudioResult } from '../studio-contract.ts';
/** A versioned, bounded Host transfer using the Session's file permissions. */
export type ArchiveWorkspaceFileInjected = {
    readonly archiveSource: (session: SessionId, path: string, projectId: StudioProjectId, signal: AbortSignal) => Promise<StudioResult>;
};
type Locale = PropsLocale<'redfox-social'>;
type ArchiveProps = PropsRuntime<'sidebar.right.tab.document.actions'> & Locale & InjectFace<ArchiveWorkspaceFileInjected>;
/** Offer a content-library action for supported files in DSH's document preview.
 * @param props - Authorized Session file address, locale, and bounded file reader.
 * @returns The file action and its project picker.
 */
export declare function ArchiveWorkspaceFile({ absolutePath, sessionId, archiveSource, t }: ArchiveProps): ReactNode;
export {};
