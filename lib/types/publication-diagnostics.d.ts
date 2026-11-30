import { type EditorialPlatform, type EditorialPostId, type PublicationDiagnostic } from './editorial-contract.ts';
/** Record publication statuses without draft, account names, network bodies, or credentials.
 * @param profile - Current DSH profile directory.
 * @param report - Safe diagnostic storage failure logger.
 * @returns Operation wrapper, per-post reader, and idempotent disposer.
 */
export declare function createPublicationDiagnostics(profile: string, report: () => void): {
    read(postId: EditorialPostId): readonly PublicationDiagnostic[];
    observe(postId: EditorialPostId, platform: EditorialPlatform, revision: number, value: unknown): void;
    track(request: Request, action: "submit" | "handoff" | "draft", handle: () => Promise<Response>, boundPlatform?: EditorialPlatform): Promise<Response>;
    close(): void;
};
