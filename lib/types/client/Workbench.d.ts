import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
/** Render the launcher glyph at the size owned by the sidebar.
 * @param props - The sidebar's presentation values.
 * @returns The search glyph.
 */
export declare function SidebarIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode;
/** Select a platform and business action, then submit its form to RedFox.
 * @param props - Localized copy supplied by the main panel registration.
 * @returns Platform navigation, query form, and real results.
 */
export declare function Workbench({ t }: PropsLocale<'redfox-social'>): ReactNode;
