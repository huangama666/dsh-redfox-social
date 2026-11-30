import type { History } from './history.ts';
import { type ArchiveResult, type SavedTask } from './wire.ts';
/** Select an archive result with a validated local query and filters.
 * @param history - Store for the active profile.
 * @param params - Search parameters from an authenticated owner request.
 * @returns One page of summaries or a complete saved response.
 */
export declare function readArchive(history: History, params: URLSearchParams): ArchiveResult;
/** Apply a task action or atomically remove selected queries and their saved data.
 * @param history - Store that owns the task.
 * @param input - Authenticated owner's JSON request body.
 * @param refresh - A single read-only check of an accepted task.
 * @returns Task state, deleted query count, or a safe failure. An active query or task prevents the entire deletion.
 */
export declare function writeArchive(history: History, input: unknown, refresh: (task: SavedTask) => Promise<ArchiveResult>): Promise<ArchiveResult>;
