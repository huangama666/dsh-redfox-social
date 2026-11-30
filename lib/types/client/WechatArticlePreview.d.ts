/** Preview the sanitized WeChat markup used by local publications and ZIP exports. */
import { type ReactNode } from 'react';
import type { WechatDraftTheme } from '../editorial-contract.ts';
import type { StudioArtifact } from '../studio-contract.ts';
import { type WechatPackageMetadata } from '../wechat-package-html.ts';
/** Render byline, inline marks, original link, and selected Studio images.
 * @param props - Current WeChat draft content and resolved Studio image metadata.
 * @returns The passive formatted preview.
 */
export declare function WechatArticlePreview({ title, body, theme, metadata, images }: {
    readonly title: string;
    readonly body: string;
    readonly theme: WechatDraftTheme;
    readonly metadata: WechatPackageMetadata;
    readonly images: readonly StudioArtifact[];
}): ReactNode;
