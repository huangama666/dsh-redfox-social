import type { createEditorialStore } from './editorial-store.ts';
import type { StudioStore } from './studio-store.ts';
/** Serve one explicitly reviewed platform revision through Connection's owner admission.
 * @param request - Owner request naming the platform, post, revision, and export format.
 * @param editorial - Plugin-owned saved posts.
 * @param studio - Plugin-owned media vault read by artifact ID.
 * @returns A validation result, ZIP stream, or standalone WeChat article.
 */
export declare function manualPublicationResponse(request: Request, editorial: ReturnType<typeof createEditorialStore>, studio: StudioStore): Response;
