/** Move a DSH previewed file into Studio through the Session-scoped filesystem reader. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-workspace-files'
import type {} from '@deepseek-ai/dsh-sandbox-policy'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { StudioResult, StudioWorkspaceArchive } from './studio-contract.ts'
import { saveStudioStream } from './studio-routes.ts'
import type { StudioStore } from './studio-store.ts'

const ARCHIVE_WINDOW_BYTES = 2 * 1024 * 1024

class SourceError extends Error {
  constructor(readonly reason: 'notFound' | 'sourceChanged') { super(reason) }
}

function readLimit(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'workspace-file/too-large'
    || !('details' in error) || typeof error.details !== 'object' || error.details === null || !('limit' in error.details)) return
  const limit = error.details.limit
  return typeof limit === 'number' && Number.isSafeInteger(limit) && limit > 0 ? limit : undefined
}

/** Archive the selected generation without moving source bytes through the browser.
 * @param ctx - Owner-route context resolving Session headers and WorkspaceFiles.
 * @param store - Destination Studio profile storage.
 * @param action - Validated destination and file address.
 * @param signal - Cancellation from the owner request or plugin lifetime.
 * @returns A committed file only after every read matches the initial Session file version.
 */
export async function archiveStudioWorkspaceFile(
  ctx: Context, store: StudioStore, action: StudioWorkspaceArchive, signal: AbortSignal,
): Promise<StudioResult> {
  const sessionId = action.sessionId as SessionId
  const live = ctx.sessions.get(sessionId)?.header
  const stored = live ? undefined : await ctx.get('sessionPersistence')?.stat(sessionId)
  const header = live ?? stored?.header
  if (!header) return { ok: false, reason: 'notFound' }
  const scope = { sessionId, workspaceRoot: header.cwd ?? ctx.sandboxPolicy.workspaceRoot }
  const reader = ctx.workspaceFiles
  const initial = await reader.stat(scope, action.path, signal).catch(() => undefined)
  if (!initial) return { ok: false, reason: signal.aborted ? 'cancelled' : 'notFound' }
  const name = initial.absolutePath.split(/[\\/]/u).at(-1) ?? ''

  async function* source(expected: NonNullable<typeof initial>): AsyncGenerator<Uint8Array> {
    let offset = 0
    let window = ARCHIVE_WINDOW_BYTES
    while (true) {
      signal.throwIfAborted()
      let page: Awaited<ReturnType<typeof reader.readBytes>>
      try {
        const length = Math.min(window, Math.max(1, (expected.bytes ?? offset + window) - offset))
        page = await reader.readBytes(scope, action.path, { range: { offset, length } }, signal)
      } catch (error) {
        const limit = readLimit(error)
        if (limit && limit < window) {
          window = limit
          continue
        }
        throw new SourceError('notFound')
      }
      if (page.offset !== offset || page.version !== expected.version || page.absolutePath !== expected.absolutePath
        || page.bytes !== expected.bytes || page.data.byteLength > window || (!page.data.byteLength && !page.eof)) {
        throw new SourceError('sourceChanged')
      }
      offset += page.data.byteLength
      yield page.data
      if (page.eof) break
    }
    const final = await reader.stat(scope, action.path, signal).catch(() => undefined)
    if (!final || final.version !== expected.version || final.absolutePath !== expected.absolutePath
      || final.bytes !== expected.bytes || (expected.bytes !== undefined && offset !== expected.bytes)) {
      throw new SourceError('sourceChanged')
    }
  }

  try {
    return await saveStudioStream(store, action.projectId, name, source(initial), signal, initial.bytes)
  } catch (error) {
    if (error instanceof SourceError) return { ok: false, reason: error.reason }
    throw error
  }
}
