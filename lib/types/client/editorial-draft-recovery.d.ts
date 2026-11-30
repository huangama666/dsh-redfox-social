/** Browser recovery for one working publication draft in the active DSH profile. */
import { type EditorialIdea, type EditorialPlatform, type EditorialPost, type EditorialSnapshot, type PostFields } from '../editorial-contract.ts';
/** A draft with media input retained in its original multiline form. */
export type PostDraft = Omit<PostFields, 'media'> & {
    readonly stored?: EditorialPost;
    readonly mediaText: string;
};
type RestoredDraft = {
    readonly draft: PostDraft;
    readonly platform: EditorialPlatform | undefined;
    readonly kind: 'saved' | 'edits' | 'copy';
};
/** Prepare editable values around a saved post or a newly selected idea.
 * @param stored - Saved post to edit, if one exists.
 * @param origin - Idea to develop into a new draft.
 * @returns Editor inputs and the saved revision they came from.
 */
export declare function createPostDraft(stored?: EditorialPost, origin?: EditorialIdea): PostDraft;
/** Restore the browser editor against the authoritative profile revision.
 * @param scope - Profile-specific storage scope returned by the Host.
 * @param snapshot - Current saved publication and idea records.
 * @returns The previous editor selection and any uncommitted edits.
 */
export declare function restoreWorkingDraft(scope: string, snapshot: EditorialSnapshot): RestoredDraft | undefined;
/** Save the working fields separately from the stored publication and all platform receipts.
 * @param scope - Profile-specific storage scope returned by the Host.
 * @param draft - The currently open editor, or undefined after removing it.
 * @param platform - Selected platform version.
 * @returns Whether the current browser cache was written.
 */
export declare function cacheWorkingDraft(scope: string, draft: PostDraft | undefined, platform: EditorialPlatform | undefined): boolean;
export {};
