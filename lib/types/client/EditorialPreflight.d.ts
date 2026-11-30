import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type EditorialPlatform } from '../editorial-contract.ts';
import type { BreakdownResult } from '../wire.ts';
import type { PostDraft } from './editorial-draft-recovery.ts';
import type { EditorialMediaIndex } from './EditorialMedia.tsx';
/** Check the local text and media, then optionally request an advisory model review.
 * @param props - Source draft snapshot, initial platform selection, and asset metadata.
 * @returns An inline review of the current draft.
 */
export declare function EditorialPreflight({ t, post, current, platform, nameOf, media, onClose }: PropsLocale<'redfox-social'> & {
    readonly post: PostDraft;
    readonly current: boolean;
    readonly platform: EditorialPlatform | undefined;
    readonly nameOf: (platform: EditorialPlatform) => string;
    readonly media: EditorialMediaIndex;
    readonly onClose: () => void;
}): ReactNode;
/** Status of an advisory review for the exact text in a direct submission preview. */
export type SubmissionReview = {
    readonly state: 'queued' | 'checking' | 'stopped';
} | {
    readonly state: 'checked';
    readonly text: string;
} | {
    readonly state: 'failed';
    readonly reason: Extract<BreakdownResult, {
        ok: false;
    }>['reason'];
};
/** Convert a model result into a confirmation status.
 * @param result - Advice or a structured failure returned by the Host.
 * @returns The completed or unavailable advisory state.
 */
export declare function submissionReview(result: BreakdownResult): SubmissionReview;
/** Render advice and report interruptions or missing model access.
 * @param props - Localized copy and the current advisory state.
 * @returns Read-only advice or the status of the check.
 */
export declare function SubmissionReviewNotice({ t, review }: PropsLocale<'redfox-social'> & {
    readonly review: SubmissionReview;
}): ReactNode;
