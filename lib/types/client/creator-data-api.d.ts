/** Same-origin client for the dedicated creator data route. */
import { type CreatorDataResult } from '../creator-data-contract.ts';
import { type PlatformAccountId } from '../platform-account-contract.ts';
/** Load saved observations or request a refresh of one platform.
 * @param signal - Cancels the client wait and the requested collection.
 * @param platform - A single platform to refresh. Omit to read saved observations.
 * @returns Validated observations and stage diagnostics, or a local route failure.
 */
export declare function requestCreatorData(signal: AbortSignal, platform?: PlatformAccountId): Promise<CreatorDataResult>;
