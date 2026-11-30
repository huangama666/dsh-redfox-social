import type { Context } from '@deepseek-ai/cordis';
/** Run a tool-free breakdown or draft adaptation in the current model.
 * @param ctx - Plugin context with the configured Harness model and Agent factory.
 * @param request - Authenticated text request and connection lifetime.
 * @param directory - Plugin-owned current directory for the Session.
 * @param lifetime - Plugin lifetime signal.
 * @param timeoutMs - Bound on the model turn.
 * @param task - The route-owned writing operation.
 * @returns Saved Session output, or a failure without provider details.
 */
export declare function analyzePost(ctx: Context, request: Request, directory: string, lifetime: AbortSignal, timeoutMs: number, task?: 'breakdown' | 'adapt'): Promise<Response>;
/** Adapt the shared draft to the selected platforms in a single tool-free Session turn.
 * @param ctx - Plugin context with the configured Harness model and Agent factory.
 * @param request - Authenticated source and selected platforms.
 * @param directory - Plugin-owned current directory for the Session.
 * @param lifetime - Plugin lifetime signal.
 * @param timeoutMs - Bound on the model turn.
 * @returns Validated platform versions. NDJSON clients receive complete previews as they arrive, then a terminal status.
 */
export declare function adaptPosts(ctx: Context, request: Request, directory: string, lifetime: AbortSignal, timeoutMs: number): Promise<Response>;
/** Return advisory content review for one draft or for the selected versions together.
 * @param ctx - Plugin context with the configured Harness model and Agent factory.
 * @param request - Authenticated draft text and any target platforms.
 * @param directory - Plugin-owned current directory for the Session.
 * @param lifetime - Plugin lifetime signal.
 * @param timeoutMs - Bound on a single-version review.
 * @param batchTimeoutMs - Bound on the review of all selected versions in one model turn.
 * @returns A structured advisory report or a failure without provider details.
 */
export declare function reviewPost(ctx: Context, request: Request, directory: string, lifetime: AbortSignal, timeoutMs: number, batchTimeoutMs?: number): Promise<Response>;
