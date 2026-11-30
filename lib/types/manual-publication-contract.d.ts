/** Reply formats and official destinations for a reviewed platform draft. */
import { type EditorialPlatform, type PostFields } from './editorial-contract.ts';
/** Owner-only export route for the selected saved revision. */
export declare const MANUAL_PUBLICATION_PATH = "/api/redfox-social.editorial-manual-package";
/** Maximum combined media bytes in a manual publication ZIP. */
export declare const MANUAL_PACKAGE_MEDIA_BYTES: number;
/** Official creator destinations included with a publication package. */
export declare const manualCreatorUrls: {
    readonly xiaohongshu: "https://creator.xiaohongshu.com/publish/publish?source=official";
    readonly douyin: "https://creator.douyin.com/creator-micro/content/upload";
    readonly gongzhonghao: "https://mp.weixin.qq.com";
    readonly shipinhao: "https://channels.weixin.qq.com/platform/post/create";
    readonly kuaishou: "https://cp.kuaishou.com/article/publish/video";
    readonly bilibili: "https://member.bilibili.com";
    readonly jinritoutiao: "https://mp.toutiao.com/profile_v4/graphic/publish";
    readonly weibo: "https://weibo.com";
    readonly zhihu: "https://zhuanlan.zhihu.com/write";
    readonly x: "https://x.com/compose/post";
    readonly juejin: "https://juejin.cn/editor/drafts/new?v=2";
};
/** ZIP, a standalone article, or owner-only validation and clipboard responses. */
export type ManualPublicationFormat = 'zip' | 'html' | 'clipboard' | 'check' | 'check-html';
/** Saved-revision, media, and connection errors presented by manual handoff. */
export type ManualPublicationFailure = 'invalid' | 'conflict' | 'media' | 'imageMessageMedia' | 'tooLarge' | 'archiveTooLarge' | 'unavailable';
/** Resolve the values to review, copy, and export for a platform.
 * @param post - Validated editorial fields.
 * @param platform - Target platform with its own overrides.
 * @returns Effective fields, or undefined when there is no version or publishable content.
 */
export declare function manualPublicationContent(post: PostFields, platform: EditorialPlatform): {
    wechatSourceUrl?: string;
    wechatAuthor?: string;
    title: string;
    body: string;
    sourceBody: string;
    topics: readonly string[];
    mediaAssets: readonly import("./studio-contract.ts").StudioArtifactId[];
    mediaLinks: readonly string[];
    wechatTheme: "refined-blue" | "ink" | "warm";
    wechatKind: "article" | "image";
} | undefined;
/** Format topics as plain-text hashtags.
 * @param topics - Saved topic names.
 * @returns Plain text suitable for the post caption or topic picker.
 */
export declare function manualTopicText(topics: readonly string[]): string;
/** Copy the reviewed body with each missing hashtag appended once.
 * @param content - Saved source text and selected topics.
 * @returns Plain text preserving source text and existing hashtags.
 */
export declare function manualBodyText(content: NonNullable<ReturnType<typeof manualPublicationContent>>): string;
/** Compose a copy-ready full draft with the reviewed title.
 * @param content - Reviewed platform title, body, and topics.
 * @returns Title and copy-ready body as plain text.
 */
export declare function manualFullText(content: NonNullable<ReturnType<typeof manualPublicationContent>>): string;
