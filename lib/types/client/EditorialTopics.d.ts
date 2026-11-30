import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
/** Render editable topic chips with an optional shared-topic reset.
 * @param props - Effective topics, edit handlers and localized labels.
 * @returns Topic entry and the selected list.
 */
export declare function EditorialTopics({ t, topics, disabled, onChange, onReset }: PropsLocale<'redfox-social'> & {
    readonly topics: readonly string[];
    readonly disabled: boolean;
    readonly onChange: (topics: readonly string[]) => void;
    readonly onReset?: (() => void) | undefined;
}): import("react").JSX.Element;
