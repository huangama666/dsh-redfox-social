/** Attach the social workbench to the Harness Web layout. */
import type { Context } from '@deepseek-ai/cordis';
import { type CopyKey } from './locales.ts';
declare module '@deepseek-ai/dsh-client-ui-slots' {
    interface LocaleNamespaceMap {
        /** RedFox social workbench and credential form. */
        'redfox-social': CopyKey;
    }
}
/** Client services that own panels and their interface copy. */
export declare const inject: string[];
/** Register the main panel, sidebar entry, and credential section for this plugin's lifetime.
 * @param ctx - Client context owning the registrations.
 */
export declare function apply(ctx: Context): void;
