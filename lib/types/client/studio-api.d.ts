import { type StudioAction, type StudioArtifact, type StudioArtifactId, type StudioWorkspaceArchive, type StudioProjectId, type StudioResult } from '../studio-contract.ts';
type Failed = Extract<StudioResult, {
    readonly ok: false;
}>;
type TextResult = {
    readonly ok: true;
    readonly text: string;
    readonly partial: boolean;
} | Failed;
/** Read the current project and artifact index.
 * @param signal - Cancels the read.
 * @returns Persisted data or a safe connection or storage failure.
 */
export declare function getStudio(signal: AbortSignal): Promise<StudioResult>;
/** Apply one validated plugin-owned mutation.
 * @param action - Project, draft, or persona change.
 * @param signal - Cancels the browser wait.
 * @returns Updated index or operation failure.
 */
export declare function changeStudio(action: StudioAction, signal: AbortSignal): Promise<StudioResult>;
/** Archive a Session file on the Host and return its updated library index.
 * @param action - Selected Session file and destination project.
 * @param signal - Cancels the underlying file transfer.
 * @returns The updated content library or a safe failure.
 */
export declare function archiveStudioFile(action: StudioWorkspaceArchive, signal: AbortSignal): Promise<StudioResult>;
/** Transfer one local file into a saved project.
 * @param projectId - Destination project.
 * @param file - File the user chose.
 * @param signal - Cancels the transfer.
 * @returns Updated index or a safe failure.
 */
export declare function uploadStudioAsset(projectId: StudioProjectId, file: File, signal: AbortSignal): Promise<StudioResult>;
/** Build a same-origin preview or download URL for one already indexed artifact.
 * @param id - Saved artifact identity.
 * @param download - Request a downloadable attachment.
 * @returns Owner-only asset URL.
 */
export declare function studioArtifactUrl(id: StudioArtifactId, download?: boolean): string;
/** Load editable text or a bounded source preview.
 * @param item - Selected text artifact.
 * @param signal - Cancels the preview.
 * @returns UTF-8 text, a partial-preview indicator, or failure.
 */
export declare function getStudioText(item: StudioArtifact, signal: AbortSignal): Promise<TextResult>;
export {};
