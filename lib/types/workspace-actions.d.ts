/** Validation and mutations for plugin-owned social workspace data. */
import type { SkillCatalogEntry, WorkspaceResult } from './wire.ts';
import type { createWorkspaceStore } from './workspace-store.ts';
type Store = ReturnType<typeof createWorkspaceStore>;
/** Read the workbench snapshot or the filtered package skill catalog.
 * @param view - Requested read view.
 * @param catalog - Package-owned skill summaries.
 * @param store - Profile-local workspace store.
 * @returns One safe browser response.
 */
export declare function readWorkspace(view: string | null, catalog: readonly SkillCatalogEntry[], store: Store): WorkspaceResult;
/** Validate and apply one browser-requested workbench mutation.
 * @param value - Parsed request body.
 * @param catalog - Skills this plugin permits the browser to launch.
 * @param store - Profile-local workspace store.
 * @returns Updated workspace state or a structured validation failure.
 */
export declare function writeWorkspace(value: unknown, catalog: readonly SkillCatalogEntry[], store: Store): WorkspaceResult;
export {};
