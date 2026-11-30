/** Wire values for the profile-local content library. */
import type { Branded } from '@deepseek-ai/dsh-brand';
/** Owner-only route for project and artifact data. */
export declare const STUDIO_PATH = "/api/redfox-social.studio";
/** Owner-only streaming upload route with a bounded binary body. */
export declare const STUDIO_UPLOAD_PATH = "/api/redfox-social.studio-upload";
/** Maximum bytes for in-memory assets and non-video library uploads. */
export declare const STUDIO_ASSET_BYTES: number;
/** Maximum bytes carried by one disk-backed library video upload. */
export declare const STUDIO_VIDEO_BYTES: number;
/** Maximum number of attachments saved with one editorial version. */
export declare const STUDIO_POST_ATTACHMENTS = 32;
/** Maximum characters in a project name or displayed artifact name. */
export declare const STUDIO_TITLE_LENGTH = 180;
/** Maximum characters in an editable text draft. */
export declare const STUDIO_DRAFT_LENGTH = 65536;
/** Maximum characters in one project description or persona dimension. */
export declare const STUDIO_FIELD_LENGTH = 2000;
/** File types the library can import and deliver through the same-origin route. */
export declare const studioAssetTypes: {
    readonly '.png': "image/png";
    readonly '.jpg': "image/jpeg";
    readonly '.jpeg': "image/jpeg";
    readonly '.webp': "image/webp";
    readonly '.gif': "image/gif";
    readonly '.bmp': "image/bmp";
    readonly '.avif': "image/avif";
    readonly '.mp4': "video/mp4";
    readonly '.m4v': "video/mp4";
    readonly '.mov': "video/quicktime";
    readonly '.webm': "video/webm";
    readonly '.mkv': "video/x-matroska";
    readonly '.avi': "video/x-msvideo";
    readonly '.flv': "video/x-flv";
    readonly '.ts': "video/mp2t";
    readonly '.mp3': "audio/mpeg";
    readonly '.wav': "audio/wav";
    readonly '.pdf': "application/pdf";
    readonly '.txt': "text/plain";
    readonly '.md': "text/plain";
    readonly '.markdown': "text/plain";
    readonly '.csv': "text/plain";
    readonly '.json': "text/plain";
    readonly '.html': "text/plain";
    readonly '.htm': "text/plain";
};
/** MIME type recognized from a downloaded artifact. Text and HTML source use plain text. */
export type StudioMediaType = typeof studioAssetTypes[keyof typeof studioAssetTypes];
/** Video MIME types recognized by the content library. */
export type StudioVideoType = Extract<StudioMediaType, `video/${string}`>;
/** Check the supported content-library video container type.
 * @param value - MIME type offered by the content library.
 * @returns Whether this is an allowed video MIME type.
 */
export declare function isStudioVideoType(value: string | undefined): value is StudioVideoType;
/** Persistent content library project identity. */
export type StudioProjectId = Branded<'redfox-social.studio-project'>;
/** Identity of one saved draft or uploaded asset. */
export type StudioArtifactId = Branded<'redfox-social.studio-artifact'>;
/** A collection of drafts and uploads with its own editing context. */
export interface StudioProject {
    readonly id: StudioProjectId;
    readonly title: string;
    readonly description: string;
    readonly updatedAt: number;
}
/** A saved draft or upload, without its bytes. */
export interface StudioArtifact {
    readonly id: StudioArtifactId;
    readonly projectId: StudioProjectId;
    readonly title: string;
    readonly kind: 'draft' | 'asset';
    readonly mediaType: StudioMediaType;
    readonly bytes: number;
    readonly updatedAt: number;
}
/** Index data for the dashboard and content library. */
export interface StudioSnapshot {
    readonly projects: readonly StudioProject[];
    readonly artifacts: readonly StudioArtifact[];
}
/** Project values accepted by the content library. */
export type StudioProjectInput = Omit<StudioProject, 'id' | 'updatedAt'> & {
    readonly id?: StudioProjectId;
};
/** Editable draft and the project that owns it. */
export interface StudioDraftInput {
    readonly id?: StudioArtifactId;
    readonly projectId: StudioProjectId;
    readonly title: string;
    readonly text: string;
}
/** Copy a previewed Session file into a content-library project. */
export interface StudioWorkspaceArchive {
    readonly action: 'archive-workspace-file';
    readonly projectId: StudioProjectId;
    readonly sessionId: string;
    readonly path: string;
}
/** One content library mutation. Uploads carry raw file bytes separately. */
export type StudioAction = ({
    readonly action: 'save-project';
} & StudioProjectInput) | ({
    readonly action: 'save-draft';
} & StudioDraftInput) | {
    readonly action: 'delete-project';
    readonly id: StudioProjectId;
} | {
    readonly action: 'delete-artifact';
    readonly id: StudioArtifactId;
};
/** Stable failures used to present a localized response to the browser. */
export declare const studioFailures: readonly ["invalid", "tooLarge", "unsupported", "notFound", "sourceChanged", "storage", "offline", "session", "cancelled"];
/** A library or persona operation failure. */
export type StudioFailure = typeof studioFailures[number];
/** A complete updated index or an expected failure without local paths. */
export type StudioResult = {
    readonly ok: true;
    readonly snapshot: StudioSnapshot;
    readonly projectId?: StudioProjectId;
    readonly artifactId?: StudioArtifactId;
} | {
    readonly ok: false;
    readonly reason: StudioFailure;
};
/** Check the syntax of an opaque studio identifier at a transport or storage boundary.
 * @param value - Untrusted identifier.
 * @returns Whether it has the syntax of a Host-generated UUID.
 */
export declare function isStudioId(value: unknown): value is string;
/** Relative Markdown image path used to retain a library image by identity. */
export declare const STUDIO_IMAGE_PREFIX = "dsh-studio/";
/** Read one image path produced by the library editor.
 * @param path - Image destination stored in Markdown.
 * @returns Library asset ID when the path is a local reference.
 */
export declare function referencedStudioImage(path: string): StudioArtifactId | undefined;
