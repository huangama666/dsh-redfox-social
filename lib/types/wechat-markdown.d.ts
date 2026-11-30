import type { WechatDraftTheme } from './editorial-contract.ts';
import { type StudioArtifactId } from './studio-contract.ts';
declare module 'micromark-util-types' {
    interface TokenTypeMap {
        wechatInlineHighlight: 'wechatInlineHighlight';
    }
}
/** Compile WeChat Markdown with escaped user content and no raw HTML.
 * @param source - Original article Markdown.
 * @param theme - Theme supplying the underline and emphasis palette.
 * @returns Renderer-owned HTML with GFM and WeChat inline highlights.
 */
export declare function renderWechatMarkdown(source: string, theme?: WechatDraftTheme): string;
/** Find local images emitted by the article renderer.
 * @param source - Article Markdown.
 * @returns Unique library image references in document order.
 */
export declare function wechatInlineImages(source: string): readonly StudioArtifactId[];
