import { type StudioAction, type StudioArtifact, type StudioArtifactId, type StudioMediaType, type StudioProjectId, type StudioResult, type StudioSnapshot } from './studio-contract.ts';
/** Host-held storage for one artifact. Only database rows can resolve an on-disk media path. */
export type StudioAssetSource = StudioArtifact & ({
    readonly storage: 'blob';
    readonly data: Uint8Array;
} | {
    readonly storage: 'file';
    readonly path: string;
});
/** Open the profile's studio vault. The caller owns closing it.
 * @param profile - Resolved DSH profile directory.
 * @returns A synchronous store whose mutations return the committed index or a missing item.
 */
export declare function createStudioStore(profile: string): {
    snapshot(): StudioSnapshot;
    hasProject(id: StudioProjectId): boolean;
    apply(input: StudioAction): StudioResult;
    upload(projectId: StudioProjectId, title: string, type: StudioMediaType, data: Uint8Array): StudioResult;
    stagePath(): string;
    uploadFile(projectId: StudioProjectId, title: string, type: StudioMediaType, staged: string, bytes: number): StudioResult;
    artifactInfo(id: StudioArtifactId): StudioArtifact | undefined;
    artifact(id: StudioArtifactId): StudioAssetSource | undefined;
    close(): void;
};
/** Profile-local store shared by the owner-only studio route. */
export type StudioStore = ReturnType<typeof createStudioStore>;
