import { type EditorialResult, type EditorialSnapshot } from './editorial-contract.ts';
/** Create a lazy editorial store under the active DSH profile.
 * @param profile - Profile directory that owns the database.
 * @returns Snapshot and mutation methods, and an idempotent disposer.
 */
export declare function createEditorialStore(profile: string): {
    snapshot: () => EditorialSnapshot;
    write: (input: unknown) => EditorialResult;
    close(): void;
};
