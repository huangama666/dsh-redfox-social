import type { Fields, Operation } from '../types.ts';
import type { Failure, ResultReference, RunId, SavedTask } from '../wire.ts';
/** Keep the last successful response for the current operation through errors.
 * @returns Query state, submit, cancel, and context reset controls.
 */
export declare function useLiveQuery(): {
    run: (operation: Operation, parameters: Fields, parent?: ResultReference) => Promise<Failure | undefined>;
    reset: () => void;
    cancel: () => void;
    pending: boolean;
    body?: string;
    sent?: Fields;
    runId?: RunId;
    task?: SavedTask;
    failure?: Failure;
};
