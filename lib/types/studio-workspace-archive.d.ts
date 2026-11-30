/** Move a DSH previewed file into Studio through the Session-scoped filesystem reader. */
import type { Context } from '@deepseek-ai/cordis';
import type { StudioResult, StudioWorkspaceArchive } from './studio-contract.ts';
import type { StudioStore } from './studio-store.ts';
/** Archive the selected generation without moving source bytes through the browser.
 * @param ctx - Owner-route context resolving Session headers and WorkspaceFiles.
 * @param store - Destination Studio profile storage.
 * @param action - Validated destination and file address.
 * @param signal - Cancellation from the owner request or plugin lifetime.
 * @returns A committed file only after every read matches the initial Session file version.
 */
export declare function archiveStudioWorkspaceFile(ctx: Context, store: StudioStore, action: StudioWorkspaceArchive, signal: AbortSignal): Promise<StudioResult>;
