/** Resolve which parts of a local draft can be transferred to a creator editor. */
import { type ComposerDraft, type PlatformAccountId } from '../platform-account-contract.ts';
import type { StudioArtifactId } from '../studio-contract.ts';
import type { EditorialMediaIndex } from './EditorialMedia.tsx';
import type { CopyKey } from './locales.ts';
/** Identify attachment conditions that require owner attention before platform review.
 * @param platform - Selected platform, or the shared draft when blank.
 * @param assets - Effective library attachments in their saved order.
 * @param index - Latest metadata for library files.
 * @returns The corresponding localized warning, when applicable.
 */
export declare function editorialAssetWarning(platform: PlatformAccountId | '', assets: readonly StudioArtifactId[], index: EditorialMediaIndex): 'editorialPreflightLoadingAssets' | 'editorialCheckAssets' | 'editorialPreflightPlatformAssets' | undefined;
/** Platform-specific requirements surfaced while editing and reviewing the draft. */
export declare const editorialSubmissionRequirements: Readonly<Partial<Record<PlatformAccountId, CopyKey>>>;
/** Match ordered draft assets to the attachment rules of the official editor.
 * @param platform - Selected creator platform.
 * @param title - Effective draft title.
 * @param body - Effective draft body.
 * @param assets - Shared or overridden attachment identities in their reviewed order.
 * @param index - Latest metadata for library files.
 * @returns A supported composer payload and the availability of selected files.
 */
export declare function resolveEditorialComposer(platform: PlatformAccountId, title: string, body: string, assets: readonly StudioArtifactId[], index: EditorialMediaIndex, topics?: readonly string[]): {
    readonly draft?: ComposerDraft;
    readonly mediaReady: boolean;
    readonly missingMedia: boolean;
};
