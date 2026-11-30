import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type RunId, type SavedTask } from '../wire.ts';
type Translate = PropsLocale<'redfox-social'>['t'];
type OpenSaved = (id: RunId, index?: number) => void;
/** Display a persisted value in the browser's date and time format.
 * @param milliseconds - Unix timestamp from SQLite.
 * @returns Localized timestamp.
 */
export declare function formatArchiveTime(milliseconds: number): string;
/** Look up the platform label without showing transport names for known platforms.
 * @param platform - Catalog platform ID.
 * @param t - Localized workbench copy.
 * @returns The corresponding platform name.
 */
export declare function platformTitle(platform: string, t: Translate): string;
/** Display and manage one saved task in the center or its originating result.
 * @param props - Task snapshot and actions to view associated records or refresh the list.
 * @returns A task summary with eligible actions and its durable status.
 */
export declare function TaskCard({ task, t, open, refresh }: {
    readonly task: SavedTask;
    readonly t: Translate;
    readonly open: OpenSaved;
    readonly refresh: () => void;
}): ReactNode;
/** Watch the receipt of a newly submitted task while the online form stays open.
 * @param props - Submitted task, source or output navigation, and locale.
 * @returns The receipt with its latest persisted status.
 */
export declare function TaskReceipt({ task, t, open }: {
    readonly task: SavedTask;
    readonly t: Translate;
    readonly open: OpenSaved;
}): ReactNode;
/** Display indexed results or durable tasks for the selected workbench section.
 * @param props - Section, locale, and saved result navigation.
 * @returns Filters, local result listings, and task controls.
 */
export declare function ArchivePanel({ section, active, t, open }: {
    readonly section: 'tasks' | 'library';
    readonly active: boolean;
    readonly t: Translate;
    readonly open: OpenSaved;
}): ReactNode;
export {};
