import type { Operation } from './types.ts';
/** Catalog operations for one asynchronous task type. */
export interface TaskPair {
    readonly submit: Operation;
    readonly result: Operation;
}
/** Asynchronous pairs keyed by submission operation ID. */
export declare const submittedTasks: ReadonlyMap<string, TaskPair>;
/** Asynchronous pairs keyed by result operation ID. */
export declare const checkedTasks: ReadonlyMap<string, TaskPair>;
/** Read identifiers, readiness, and the explicit business state from a task response.
 * @param body - Validated provider JSON from submission or a result check.
 * @returns Task ID, earliest query time, and a recognized state when supplied.
 */
export declare function describeTask(body: string): {
    readonly providerId: string | undefined;
    readonly visibleAt: number | undefined;
    readonly state: 'pending' | 'processing' | 'completed' | 'failed' | undefined;
};
