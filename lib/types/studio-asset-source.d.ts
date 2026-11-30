import { Readable } from 'node:stream';
import type { StudioAssetSource } from './studio-store.ts';
/** Load a legacy blob or a small file for browser operations that require a byte array.
 * @param source - Database-authorized file identity.
 * @param limit - Maximum bytes allowed by the caller.
 * @returns Bytes in memory or undefined when the asset exceeds that limit.
 */
export declare function readStudioAsset(source: StudioAssetSource, limit: number): Uint8Array | undefined;
/** Open a complete asset or one HTTP byte range without materializing disk files.
 * @param source - Database-authorized file identity.
 * @param signal - Stops the disk read when the consumer leaves.
 * @param range - Inclusive byte offsets, limited to the verified file size.
 * @returns An owned Node stream whose close releases any file descriptor.
 */
export declare function streamStudioAsset(source: StudioAssetSource, signal: AbortSignal, range?: {
    readonly from: number;
    readonly to: number;
}): Readable;
/** Adapt a byte stream to the Fetch response consumed by the owner route.
 * @param stream - Node stream that closes its source on cancellation.
 * @returns A byte-counted stream for Fetch without expanding its queue under backpressure.
 */
export declare function studioResponseBody(stream: Readable): ReadableStream<Uint8Array>;
