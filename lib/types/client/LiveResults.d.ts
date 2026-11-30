import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import type { Fields, Operation } from '../types.ts';
import { type Failure, type RunId } from '../wire.ts';
type Translate = PropsLocale<'redfox-social'>['t'];
type LiveProps = PropsLocale<'redfox-social'> & {
    readonly operation: Operation;
    readonly body: string | undefined;
    readonly sent: Fields | undefined;
    readonly runId: RunId | undefined;
    readonly failure: Failure | undefined;
    readonly pending: boolean;
    readonly nextPage: (fields: Fields) => void;
};
/** Open an archived page or specific response row with the same detail workflow.
 * @param props - Saved run selection, locale, and close callback.
 * @returns A saved response dialog with local loading and failure states.
 */
export declare function SavedResultDialog({ id, index, t, close }: {
    readonly id: RunId;
    readonly index?: number | undefined;
    readonly t: Translate;
    readonly close: () => void;
}): ReactNode;
/** Show results and open the selected row while leaving the main query intact.
 * @param props - Active query and commands for continuing upstream pagination.
 * @returns Result status, table, pagination, and the selected detail dialog.
 */
export declare function LiveResults({ t, operation, body, sent, runId, failure, pending, nextPage }: LiveProps): ReactNode;
export {};
