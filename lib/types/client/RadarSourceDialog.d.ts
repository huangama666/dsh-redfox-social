import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { type ReactNode } from 'react';
import { type PublicTrendPlatform, type PublicTrendSettings } from '../public-trends.ts';
import { type RadarFeed, type RadarSource, type RadarSourceSettings } from '../radar-sources.ts';
/** Manage public and manually supplied trend sources within the current profile.
 * @param props - Saved sources, locale, and update and close callbacks.
 * @returns The source list and editor.
 */
export declare function RadarSourceDialog({ t, sources, feeds, publicSettings, publicName, onUpdate, onClose }: PropsLocale<'redfox-social'> & {
    readonly sources: readonly RadarSource[];
    readonly feeds: readonly RadarFeed[];
    readonly publicSettings?: PublicTrendSettings | undefined;
    readonly publicName: (platform: PublicTrendPlatform) => string;
    readonly onUpdate: (settings: RadarSourceSettings, changed?: 'public' | 'feed') => void;
    readonly onClose: () => void;
}): ReactNode;
