import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type EditorialPlatform, type EditorialPost } from '../editorial-contract.ts';
import { type PlatformAccountStatus } from '../platform-account-contract.ts';
import type { SocialAccount } from '../wire.ts';
import { type EditorialMediaIndex } from './EditorialMedia.tsx';
import type { CopyKey } from './locales.ts';
/** Displayable publication progress or outcome for one platform. */
export type BatchPublicationReport = {
    readonly label: CopyKey;
    readonly url?: string;
    readonly id?: string;
    readonly code?: number;
};
/** Confirm each selected mode against one saved revision and report results separately.
 * @param props - Approved draft, attachment metadata, account labels, and close and refresh callbacks.
 * @returns A review dialog with a cancellable, ordered submission queue.
 */
export declare function EditorialBatchPublish({ t, post, media, accounts, creatorStatuses, saveToutiaoDraft, nameOf, onClose, onFinished, onReport }: PropsLocale<'redfox-social'> & {
    readonly post: EditorialPost;
    readonly media: EditorialMediaIndex;
    readonly accounts: readonly SocialAccount[];
    readonly creatorStatuses: readonly PlatformAccountStatus[];
    readonly saveToutiaoDraft: boolean;
    readonly nameOf: (platform: EditorialPlatform) => string;
    readonly onClose: () => void;
    readonly onFinished: (id: EditorialPost['id']) => void;
    readonly onReport: (platform: EditorialPlatform, value: BatchPublicationReport) => void;
}): ReactNode;
