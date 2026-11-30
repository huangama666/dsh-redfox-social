import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type ResultContent } from './result-content.ts';
type Translate = PropsLocale<'redfox-social'>['t'];
/** Place playable media, photos and structured article markup above the result's metadata.
 * @param props - Provider content, localized text, and an optional documented detail lookup.
 * @returns Inline previews backed by the current result.
 */
export declare function ResultPreview({ t, content, findVideo }: {
    readonly t: Translate;
    readonly content: ResultContent;
    readonly findVideo?: (() => void) | undefined;
}): ReactNode;
export {};
