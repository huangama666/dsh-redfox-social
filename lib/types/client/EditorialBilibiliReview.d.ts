import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import type { EditorialPost, PublicationHandoffResult } from '../editorial-contract.ts';
import type { ComposerDraft, PublicationRetryId } from '../platform-account-contract.ts';
import { type EditorialMediaIndex } from './EditorialMedia.tsx';
/** Confirm the settings already selected in Bilibili's native editor.
 * @param props - Saved draft, prepared video, current handoff, and outcome callback.
 * @returns The review button and explicit confirmation dialog.
 */
export declare function EditorialBilibiliReview({ t, post, draft, media, disabled, rejection, onOutcome }: PropsLocale<'redfox-social'> & {
    readonly post: EditorialPost;
    readonly draft: ComposerDraft;
    readonly media: EditorialMediaIndex;
    readonly disabled: boolean;
    readonly rejection?: {
        readonly retryId: PublicationRetryId;
        readonly code: number;
    };
    readonly onOutcome: (result: PublicationHandoffResult) => void;
}): ReactNode;
