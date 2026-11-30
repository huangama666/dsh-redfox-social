import type { ArchiveResult } from '../wire.ts';
/** Refresh one locally indexed view when its filters or revision change.
 * @param query - Serialized search parameters, or undefined to suspend reading.
 * @param revision - Local revision advanced after an explicit refresh or write.
 * @param live - Update task state periodically while this view is shown.
 * @returns The latest request outcome for the current view.
 */
export declare function useArchive(query: string | undefined, revision: number, live?: boolean): ArchiveResult | undefined;
