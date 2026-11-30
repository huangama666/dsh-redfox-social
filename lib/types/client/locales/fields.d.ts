/** Chinese copy for the RedFox form. Provider parameter names stay in the transport. */
type FieldCopy = readonly [label: string, hint?: string];
/** Default label and help text for each supported request parameter. */
export declare const inputCopy: Readonly<Record<string, FieldCopy>>;
/** Labels where the same provider parameter has a different business meaning. */
export declare const specificInputCopy: Readonly<Record<string, Readonly<Record<string, FieldCopy>>>>;
/** Choices display Chinese labels while sending provider values. */
export type Choice = readonly [value: string, label: string];
/** Shared choices whose meanings are the same across every occurrence. */
export declare const inputChoices: Readonly<Record<string, readonly Choice[]>>;
/** Operation-specific choices reflect each platform's documented semantics. */
export declare const operationChoices: Readonly<Record<string, Readonly<Record<string, readonly Choice[]>>>>;
/** Friendly action names for catalog entries that use technical names or long titles. */
export declare const operationCopy: Readonly<Record<string, string>>;
export {};
