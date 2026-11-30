/** Read bounded bytes or open a stream from a database-authorized Studio artifact. */
import { closeSync, constants, createReadStream, fstatSync, openSync, readSync } from 'node:fs'
import { Readable } from 'node:stream'
import type { StudioAssetSource } from './studio-store.ts'

function openAsset(source: Extract<StudioAssetSource, { storage: 'file' }>): number {
  const fd = openSync(source.path, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.size !== source.bytes) throw new Error('Studio artifact changed while opening')
    return fd
  } catch (error) {
    closeSync(fd)
    throw error
  }
}

/** Load a legacy blob or a small file for browser operations that require a byte array.
 * @param source - Database-authorized file identity.
 * @param limit - Maximum bytes allowed by the caller.
 * @returns Bytes in memory or undefined when the asset exceeds that limit.
 */
export function readStudioAsset(source: StudioAssetSource, limit: number): Uint8Array | undefined {
  if (source.bytes > limit) return undefined
  if (source.storage === 'blob') return source.data
  const fd = openAsset(source)
  try {
    const bytes = Buffer.allocUnsafe(source.bytes)
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, offset)
      if (!count) throw new Error('Studio artifact became shorter while reading')
      offset += count
    }
    return bytes
  } finally {
    closeSync(fd)
  }
}

/** Open a complete asset or one HTTP byte range without materializing disk files.
 * @param source - Database-authorized file identity.
 * @param signal - Stops the disk read when the consumer leaves.
 * @param range - Inclusive byte offsets, limited to the verified file size.
 * @returns An owned Node stream whose close releases any file descriptor.
 */
export function streamStudioAsset(
  source: StudioAssetSource, signal: AbortSignal, range?: { readonly from: number; readonly to: number },
): Readable {
  if (source.storage === 'blob') {
    const data = range ? source.data.subarray(range.from, range.to + 1) : source.data
    return Readable.from([data], { objectMode: false, signal })
  }
  const fd = openAsset(source)
  try {
    return createReadStream(source.path, { fd, signal, start: range?.from ?? 0, end: range?.to ?? source.bytes - 1 })
  } catch (error) {
    closeSync(fd)
    throw error
  }
}

/** Adapt a byte stream to the Fetch response consumed by the owner route.
 * @param stream - Node stream that closes its source on cancellation.
 * @returns A byte-counted stream for Fetch without expanding its queue under backpressure.
 */
export function studioResponseBody(stream: Readable): ReadableStream<Uint8Array> {
  return Readable.toWeb(stream, {
    strategy: { highWaterMark: stream.readableHighWaterMark, size: (chunk: Uint8Array) => chunk.byteLength },
  }) as ReadableStream<Uint8Array>
}
