import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type StudioArtifact, type StudioArtifactId, type StudioSnapshot } from '../studio-contract.ts';
/** A reusable content-library lookup for the active publish page. */
export type EditorialMediaIndex = {
    readonly assets: ReadonlyMap<StudioArtifactId, StudioArtifact>;
    readonly projects: StudioSnapshot['projects'];
    readonly state: 'loading' | 'ready' | 'failed';
};
type Translate = PropsLocale<'redfox-social'>['t'];
/** Show attached files, with same-origin previews and original downloads.
 * @param props - Ordered selection and any editing action exposed by the caller.
 * @returns A list with clear feedback for unavailable attachments.
 */
export declare function EditorialMediaList({ t, ids, index, onRemove, disabled, preview }: {
    readonly t: Translate;
    readonly ids: readonly StudioArtifactId[];
    readonly index: EditorialMediaIndex;
    readonly onRemove?: (id: StudioArtifactId) => void;
    readonly disabled?: boolean;
    readonly preview?: boolean;
}): ReactNode;
/** Pick files from any content-library project before applying the selection to a draft.
 * @param props - Current library index, selection limit, and terminal dialog actions.
 * @returns A picker with a local selection until the user applies it.
 */
export declare function EditorialMediaPicker({ t, index, selected, limit, inline, imageOnly, onApply, onClose, onRetry, onSnapshot }: {
    readonly t: Translate;
    readonly index: EditorialMediaIndex;
    readonly selected: readonly StudioArtifactId[];
    readonly limit: number;
    readonly inline?: boolean;
    readonly imageOnly?: {
        readonly pngOrJpeg?: true;
        readonly restrictTo?: readonly StudioArtifactId[];
    };
    readonly onApply: (ids: readonly StudioArtifactId[]) => void;
    readonly onClose: () => void;
    readonly onRetry: () => void;
    readonly onSnapshot: (snapshot: StudioSnapshot) => void;
}): ReactNode;
export {};
