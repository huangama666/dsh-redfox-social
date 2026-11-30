import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type EditorialPlatform, type EditorialPost } from '../editorial-contract.ts';
import { type EditorialMediaIndex } from './EditorialMedia.tsx';
/** Show the per-platform review and manually export the exact reviewed revision.
 * @param props - Saved post, target platform, optional media preview, and editing state.
 * @returns Review, clipboard, official editor, and downloadable packaging actions.
 */
export declare function ManualPublication({ t, post, platform, name, disabled, approved, media, requestedReview, onCloseReview, onReviewed }: PropsLocale<'redfox-social'> & {
    readonly post: EditorialPost;
    readonly platform: EditorialPlatform;
    readonly name: string;
    readonly disabled: boolean;
    readonly approved: boolean;
    readonly requestedReview: boolean;
    readonly onCloseReview: () => void;
    readonly media: EditorialMediaIndex;
    readonly onReviewed: (reviewed: boolean) => void;
}): ReactNode;
