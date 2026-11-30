import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type EditorialPlatform, type EditorialPost, type PostVariant } from '../editorial-contract.ts';
import type { PostDraft } from './editorial-draft-recovery.ts';
import type { EditorialMediaIndex } from './EditorialMedia.tsx';
/** Show approval, model advice, and the export actions for every saved version.
 * @param props - Saved revision, approved platforms, and guarded write callbacks.
 * @returns The manual review workbench for the saved draft.
 */
export declare function EditorialManualBoard({ t, draft, post, media, approved, disabled, editDisabled, nameOf, renderPreview, renderEditor, canPrepareReview, requestedReview, onPrepareReview, onCloseReview, onReview, onRecord }: PropsLocale<'redfox-social'> & {
    readonly draft: PostDraft;
    readonly post: EditorialPost | undefined;
    readonly media: EditorialMediaIndex;
    readonly approved: ReadonlySet<EditorialPlatform>;
    readonly disabled: boolean;
    readonly editDisabled: boolean;
    readonly canPrepareReview: boolean;
    readonly requestedReview: EditorialPlatform | undefined;
    readonly onPrepareReview: (platform: EditorialPlatform) => void;
    readonly onCloseReview: () => void;
    readonly renderPreview: (variant: PostVariant) => ReactNode;
    readonly nameOf: (platform: EditorialPlatform) => string;
    readonly onReview: (platform: EditorialPlatform, value: boolean) => void;
    readonly renderEditor: (variant: PostVariant) => ReactNode;
    readonly onRecord: (platform: EditorialPlatform, url: string) => Promise<boolean>;
}): ReactNode;
