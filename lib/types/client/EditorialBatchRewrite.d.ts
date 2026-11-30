import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import type { EditorialPlatform, PostVariant } from '../editorial-contract.ts';
import type { BatchAdaptResult } from '../wire.ts';
import type { PostDraft } from './editorial-draft-recovery.ts';
type Versions = Extract<BatchAdaptResult, {
    ok: true;
}>['versions'];
/** Identify versions without a platform draft or publication result.
 * @param post - Working publication draft.
 * @returns Platform variants eligible for batch rewriting.
 */
export declare function rewritableVersions(post: PostDraft): readonly PostVariant[];
/** Generate for selected platforms and apply only the versions the owner accepts.
 * @param props - Working source snapshot, platform labels, and apply and close callbacks.
 * @returns The inline adaptation controls and generated text.
 */
export declare function EditorialBatchRewrite({ t, post, current, nameOf, onApply, onClose }: PropsLocale<'redfox-social'> & {
    readonly post: PostDraft;
    readonly current: boolean;
    readonly nameOf: (platform: EditorialPlatform) => string;
    readonly onApply: (versions: Versions) => void;
    readonly onClose: () => void;
}): ReactNode;
export {};
