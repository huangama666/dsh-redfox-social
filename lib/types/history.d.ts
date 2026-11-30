import type { ResolvedQuery } from './query.ts';
import type { Category } from './types.ts';
import type { ProviderTaskId, QueryResult, ResultReference, RunId, SavedResult, SavedRun, SavedTask } from './wire.ts';
type QueryFilter = {
    readonly platform: string | undefined;
    readonly category: Category | undefined;
    readonly term: string | undefined;
    readonly author: string | undefined;
    readonly from: number | undefined;
    readonly to: number | undefined;
    readonly publishedFrom: string | undefined;
    readonly publishedTo: string | undefined;
    readonly offset: number;
};
/** Create the transactional store for one profile.
 * @param profile - Active Harness profile directory.
 * @returns Query, task, search, and disposal operations over one private SQLite database.
 */
export declare function createHistory(profile: string): {
    hasResult: (reference: ResultReference) => boolean;
    expire: (at: number) => void;
    task: (id: RunId) => SavedTask | undefined;
    begin(query: ResolvedQuery, at: number, expiry: number): RunId;
    finish(id: RunId, query: ResolvedQuery, result: QueryResult, at: number, pollDelay: number): SavedTask | undefined;
    due(at: number): SavedTask | undefined;
    claim(id: RunId, at: number, expires: number): string | undefined;
    taskByProvider(operationId: string, providerId: string): SavedTask | undefined;
    finishCheck(id: RunId, claim: string, query: ResolvedQuery, result: QueryResult, at: number, delay: number, maxDelay: number, maxChecks: number): SavedTask | undefined;
    deleteRuns(ids: readonly RunId[]): number | undefined;
    attach(id: RunId, providerId: ProviderTaskId, at: number): SavedTask | undefined;
    run(id: RunId): {
        run: SavedRun;
        body: string;
    } | undefined;
    history(filter: QueryFilter): {
        items: SavedRun[];
        more: boolean;
    };
    records(filter: QueryFilter): {
        items: SavedResult[];
        more: boolean;
    };
    tasks(filter: QueryFilter): {
        items: SavedTask[];
        more: boolean;
    };
    related(source: ResultReference, offset: number): {
        runs: {
            items: SavedRun[];
            more: boolean;
        };
        tasks: {
            items: SavedTask[];
            more: boolean;
        };
        observations: {
            items: SavedResult[];
            more: boolean;
        };
    };
    close(): void;
};
/** Store instance owned by one Host activation. */
export type History = ReturnType<typeof createHistory>;
export {};
