/** Reserve a reviewed article and record its creator draft identifier. */
import { type PlatformDraftEditor } from './editorial-contract.ts';
import type { createEditorialStore } from './editorial-store.ts';
import type { createPlatformAccounts } from './platform-accounts.ts';
type Store = ReturnType<typeof createEditorialStore>;
type Save = ReturnType<typeof createPlatformAccounts>['savePlatformDraft'];
/** Save one selected article revision in the owner's creator draft box.
 * @param request - Owner request naming the reviewed saved post revision.
 * @param store - Profile-local editorial store.
 * @param platform - Creator draft box addressed by this route.
 * @param save - Official editor in the dedicated account browser profile.
 * @param lifetime - Plugin cancellation signal.
 * @returns Verified autosave identifier or a result that preserves the outcome if the platform cannot confirm it.
 */
export declare function savePlatformEditorialDraft(request: Request, store: Store, platform: PlatformDraftEditor, save: Save, lifetime: AbortSignal): Promise<Response>;
export {};
