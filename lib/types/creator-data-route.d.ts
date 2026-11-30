/** Transport for creator observations and explicit synchronization. */
import type { CreatorPlatformData } from './creator-data-contract.ts';
import { type PlatformAccountId } from './platform-account-contract.ts';
/** Serve the owner-authenticated creator data route.
 * @param data - Saved projections and the browser service's serialized per-platform collection operation.
 * @param signal - Aborts the route when the plugin unloads.
 * @returns A handler for cached GET and one-platform POST synchronization.
 */
export declare function creatorDataRoute(data: {
    listCreatorData(): Promise<readonly CreatorPlatformData[]>;
    syncCreatorData(platform: PlatformAccountId, signal: AbortSignal): Promise<CreatorPlatformData>;
}, signal: AbortSignal): (request: Request) => Promise<Response>;
