import { type StudioProjectId, type StudioResult, type StudioWorkspaceArchive } from './studio-contract.ts';
import type { StudioStore } from './studio-store.ts';
/** Validate and atomically commit an authorized asset stream to a saved project.
 * @param store - Profile-local Studio store owning the staged file.
 * @param projectId - Previously validated destination project.
 * @param name - Source basename, which determines the allowed media type.
 * @param source - Authorized stream with backpressure and completion validation.
 * @param signal - Cancels staging before a database record exists.
 * @param length - Known byte size, when available.
 * @returns The committed project snapshot or a validation failure.
 */
export declare function saveStudioStream(store: StudioStore, projectId: StudioProjectId, name: string, source: AsyncIterable<Uint8Array>, signal: AbortSignal, length?: number): Promise<StudioResult>;
/** An owner-only archive action delegated to the Session's WorkspaceFiles service. */
export type StudioArchiveHandler = (input: StudioWorkspaceArchive, signal: AbortSignal) => Promise<StudioResult>;
/** Process an admitted owner's studio request. Unexpected storage failures reach the caller.
 * @param store - The profile's open studio store.
 * @param request - Request admitted by the owner-only Connection carrier.
 * @param archiveWorkspace - Authorized Session-file reader, available in Web profile compositions.
 * @returns Library index, committed mutation, preview bytes, or a safe validation failure.
 */
export declare function studioResponse(store: StudioStore, request: Request, archiveWorkspace?: StudioArchiveHandler): Promise<Response>;
