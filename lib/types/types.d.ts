/** RedFox catalog fields and editable values. */
/** A category in the workbench's operation picker. */
export type Category = 'content' | 'account' | 'rank' | 'comment' | 'media';
/** Editable values keyed internally by their provider parameter names. */
export type Fields = Readonly<Record<string, string>>;
/** A documented input and its placement in the RedFox request. */
export interface Parameter {
    readonly name: string;
    readonly type: 'string' | 'integer' | 'boolean' | 'object';
    readonly query?: true;
    readonly empty?: true;
    readonly required?: true;
    readonly example?: string;
}
/** A visible RedFox interface and its presentation metadata. */
export interface Operation {
    readonly id: string;
    readonly platform: string;
    readonly name: string;
    readonly category: Category;
    readonly method: 'GET' | 'POST';
    readonly path: string;
    readonly parameters: readonly Parameter[];
    readonly tags?: readonly string[];
    readonly limited?: true;
}
