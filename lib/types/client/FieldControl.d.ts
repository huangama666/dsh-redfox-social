import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import type { FormField } from './form.ts';
type Translate = PropsLocale<'redfox-social'>['t'];
/** Render a localized, typed field shared by primary and related queries.
 * @param props - Field definition, value, validation, and change handler.
 * @returns The matching editable control.
 */
export declare function FieldControl({ field, t, value, invalid, disabled, change }: {
    readonly field: FormField;
    readonly t: Translate;
    readonly value: string;
    readonly invalid: boolean;
    readonly disabled: boolean;
    readonly change: (value: string) => void;
}): ReactNode;
export {};
