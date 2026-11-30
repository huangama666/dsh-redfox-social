import { type EditorialPostId, type PublicationHandoffPlatform, type PublicationHandoffResult } from './editorial-contract.ts';
import type { createEditorialStore } from './editorial-store.ts';
import type { createPlatformAccounts } from './platform-accounts.ts';
/** Create the owner-only route for opening and tracking official publication handoffs.
 * @param editorial - Profile-local saved drafts.
 * @param browser - Dedicated account browser that prepares the official editor.
 * @param timeout - Readback deadline after an observed article navigation.
 * @param lifetime - Ends when the plugin stops accepting browser and storage work.
 * @param uploadTimeout - Deadline for a Bilibili batch's native release control to become ready.
 * @param recordObservation - Retain safe terminal outcomes observed in the official editor.
 * @returns Handler for opening and reading drafts, and the active review check for direct submissions.
 */
export declare function createPublicationHandoff(editorial: ReturnType<typeof createEditorialStore>, browser: ReturnType<typeof createPlatformAccounts>, timeout: number, lifetime: AbortSignal, uploadTimeout?: number, recordObservation?: (id: EditorialPostId, platform: PublicationHandoffPlatform, revision: number, outcome: PublicationHandoffResult) => void): {
    fetch(request: Request): Promise<Response>;
    blocksDirect(postId: string, platform: string): boolean;
};
