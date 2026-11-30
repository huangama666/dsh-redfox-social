/** Map the provider catalog to human-readable form controls and request values. */
import type { Fields, Operation } from '../types.ts';
import { type Choice } from './locales/fields.ts';
/** The form meaning of a single documented request parameter. */
export interface FormField {
    readonly name: string;
    readonly label: string;
    readonly hint?: string;
    readonly kind: 'text' | 'integer' | 'date' | 'datetime-local' | 'select' | 'platforms' | 'keywords';
    readonly choices?: readonly Choice[];
    readonly required: boolean;
    readonly advanced: boolean;
}
/** Resolve all input controls for one catalog operation.
 * @param operation - Catalog entry selected by the user.
 * @returns A Chinese label, form control, and validation rule for every request field.
 */
export declare function fieldsFor(operation: Operation): readonly FormField[];
/** Present the action without redundant method, platform, and implementation terminology.
 * @param operation - Selected catalog entry.
 * @returns User-facing operation title.
 */
export declare function actionName(operation: Operation): string;
/** Choose the documented starting values for paging and batch size.
 * @param operation - Newly selected catalog entry.
 * @returns Defaults only for required controls with a documented first-page value.
 */
export declare function initialFields(operation: Operation): Fields;
/** Find fields that need user attention and any required alternatives.
 * @param operation - Operation owning the inputs.
 * @param fields - Current form values before submission.
 * @returns Missing or invalid controls and whether a required alternative was left blank.
 */
export declare function validateFields(operation: Operation, fields: Fields): {
    invalid: readonly string[];
    alternatives: boolean;
};
/** Read the controls that can satisfy an alternative lookup.
 * @param operation - Operation selected in the form.
 * @returns Parameter names in the alternative group, if present.
 */
export declare function lookupAlternatives(operation: Operation): readonly string[];
/** Encode visible controls for the existing Host request path.
 * @param operation - Selected catalog operation.
 * @param fields - Editable inputs whose code names are internal.
 * @returns Documented provider field names and serialized values.
 */
export declare function requestFields(operation: Operation, fields: Fields): Fields;
