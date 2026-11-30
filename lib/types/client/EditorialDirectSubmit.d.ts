import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type DirectSubmissionDraft, type EditorialPost } from '../editorial-contract.ts';
import type { DirectPublishPlatform } from '../platform-account-contract.ts';
import { type EditorialMediaIndex } from './EditorialMedia.tsx';
/** Render explicit confirmation and the result of a platform submission.
 * @param props - Exact saved draft, reviewed text, and refresh callback.
 * @returns Action and status for the current platform version.
 */
export declare function EditorialDirectSubmit({ t, post, platform, name, draft, mediaIndex, disabled, onPublished }: PropsLocale<'redfox-social'> & {
    readonly post: EditorialPost | undefined;
    readonly platform: DirectPublishPlatform;
    readonly name: string;
    readonly draft: DirectSubmissionDraft | undefined;
    readonly mediaIndex: EditorialMediaIndex;
    readonly disabled: boolean;
    readonly onPublished: (id: EditorialPost['id']) => void;
}): import("react").JSX.Element;
