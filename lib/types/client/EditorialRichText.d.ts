import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type StudioArtifact, type StudioArtifactId, type StudioSnapshot } from '../studio-contract.ts';
import { type EditorialMediaIndex } from './EditorialMedia.tsx';
/** Retain library images that appear as Markdown image nodes, in document order.
 * @param markdown - Saved content-library draft.
 * @returns Unique library references for the new publication draft.
 */
export declare function referencedStudioImages(markdown: string): readonly StudioArtifactId[];
/** Edit the formatted body or its Markdown source without replacing the active selection.
 * @param props - Localized controls and the Markdown body owned by the surrounding draft.
 * @returns The formatting controls and editable body.
 */
export declare function EditorialRichText({ t, label, value, disabled, images, imagePicker, preview, onChange }: PropsLocale<'redfox-social'> & {
    readonly label: string;
    readonly value: string;
    readonly disabled: boolean;
    readonly images?: readonly StudioArtifact[];
    readonly imagePicker?: {
        readonly index: EditorialMediaIndex;
        readonly attached: readonly StudioArtifactId[];
        readonly limit: number;
        readonly pngOrJpeg?: true;
        readonly inheritedBody?: string;
        readonly onRetry: () => void;
        readonly onSnapshot: (snapshot: StudioSnapshot) => void;
        readonly onInsert: (body: string, image: StudioArtifactId) => void;
    };
    readonly preview?: true;
    readonly onChange?: (text: string) => void;
}): ReactNode;
