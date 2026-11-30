import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
/** Show an uploaded Markdown or HTML document and its original source.
 * @param props - The bounded text loaded by the library and its display name.
 * @returns The formatted preview with a source toggle.
 */
export declare function StudioDocumentPreview({ t, title, text, kind }: PropsLocale<'redfox-social'> & {
    readonly title: string;
    readonly text: string;
    readonly kind: 'markdown' | 'html';
}): ReactNode;
