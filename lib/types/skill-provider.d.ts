import { type SkillProvider } from '@deepseek-ai/dsh-skill';
import type { SkillCatalogEntry } from './wire.ts';
/** Catalog and provider built from the package-owned skill resources. */
export interface SocialSkillBundle {
    /** UI-safe skill summaries in display order. */
    readonly catalog: readonly SkillCatalogEntry[];
    /** Lazy provider registered with the shared DSH skill registry. */
    readonly provider: SkillProvider;
    /** Read the visible instructions for one exact catalog entry. */
    detail(name: string): Promise<string | undefined>;
}
/** Build the filtered skill catalog and lazy provider from packaged resources.
 * @returns The catalog shown in the plugin and the provider mounted on `ctx.skills`.
 */
export declare function createSocialSkillBundle(): SocialSkillBundle;
