/** Passive WeChat article markup for a package preview or rich-text clipboard handoff. */
import type { PostVariant, WechatDraftTheme } from './editorial-contract.ts';
import { type StudioArtifactId } from './studio-contract.ts';
/** Reviewed local image and its portable path or inline raster URL. */
export interface WechatPackageImage {
    readonly id: StudioArtifactId;
    readonly name: string;
    readonly src: string;
}
/** Optional byline and original-link metadata shown with a WeChat version. */
export type WechatPackageMetadata = Pick<PostVariant, 'wechatKind' | 'wechatAuthor' | 'wechatSourceUrl'>;
/** Identify Markdown's explicit library image references.
 * @param body - Saved article Markdown.
 * @returns Local image IDs required for its portable HTML.
 */
export declare function wechatPackageReferences(body: string): ReadonlySet<StudioArtifactId>;
/** Render sanitized Markdown with inline styles and reviewed media only.
 * @param title - Plain title of the saved platform revision.
 * @param body - Markdown authored in the editorial editor.
 * @param images - Images selected for the revision with safe, producer-owned URLs.
 * @param theme - Saved article palette shared with the DSH WeChat editor.
 * @param document - Include standalone HTML chrome, rather than the clipboard article fragment.
 * @param metadata - Optional author and original-link fields.
 * @returns Passive article markup without executable elements or remote image requests.
 */
export declare function renderWechatPackageHtml(title: string, body: string, images: readonly WechatPackageImage[], theme: WechatDraftTheme, document: boolean, metadata?: WechatPackageMetadata): string;
