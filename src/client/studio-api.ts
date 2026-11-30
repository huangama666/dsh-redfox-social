/** Same-origin client requests for the profile's content library. */
import { providerRecord } from '../result-records.ts'
import {
  STUDIO_ASSET_BYTES, STUDIO_DRAFT_LENGTH, STUDIO_PATH, STUDIO_TITLE_LENGTH, STUDIO_UPLOAD_PATH, STUDIO_VIDEO_BYTES,
  isStudioId, isStudioVideoType, studioAssetTypes, studioFailures,
  type StudioAction, type StudioArtifact, type StudioArtifactId, type StudioFailure, type StudioWorkspaceArchive,
  type StudioProject, type StudioProjectId, type StudioResult,
} from '../studio-contract.ts'

type Failed = Extract<StudioResult, { readonly ok: false }>
type TextResult = { readonly ok: true; readonly text: string; readonly partial: boolean } | Failed
const mediaTypes = new Set<string>(Object.values(studioAssetTypes))
const textPreviewBytes = STUDIO_DRAFT_LENGTH * 4

function route(path: string): URL {
  return new URL(path.slice(1), document.baseURI)
}

function projectRow(value: unknown): value is StudioProject {
  const row = providerRecord(value)
  return !!row && isStudioId(row.id) && typeof row.title === 'string'
    && typeof row.description === 'string' && typeof row.updatedAt === 'number'
}

function artifactRow(value: unknown): value is StudioArtifact {
  const row = providerRecord(value)
  return !!row && isStudioId(row.id) && isStudioId(row.projectId) && typeof row.title === 'string'
    && (row.kind === 'draft' || row.kind === 'asset') && typeof row.mediaType === 'string' && mediaTypes.has(row.mediaType)
    && typeof row.bytes === 'number' && typeof row.updatedAt === 'number'
}

function readStudio(value: unknown): StudioResult {
  const response = providerRecord(value)
  if (response?.ok === false && studioFailures.some(reason => reason === response.reason)) {
    return { ok: false, reason: response.reason as StudioFailure }
  }
  if (response?.ok !== true) return { ok: false, reason: 'offline' }
  const index = providerRecord(response.snapshot)
  if (!index || !Array.isArray(index.projects) || !index.projects.every(projectRow)
    || !Array.isArray(index.artifacts) || !index.artifacts.every(artifactRow)) {
    return { ok: false, reason: 'offline' }
  }
  return { ok: true, snapshot: {
    projects: index.projects, artifacts: index.artifacts,
  },
  ...(isStudioId(response.projectId) && { projectId: response.projectId as StudioProjectId }),
  ...(isStudioId(response.artifactId) && { artifactId: response.artifactId as StudioArtifactId }),
  }
}

function fetchStudio(url: URL | string, signal: AbortSignal, body?: { data: BodyInit; type: string }, headers?: HeadersInit): Promise<Response> {
  return fetch(url, {
    credentials: 'same-origin', redirect: 'error', signal,
    ...(headers && { headers }),
    ...(body && { method: 'POST', headers: { 'content-type': body.type }, body: body.data }),
  })
}

function failureFromStatus(status: number): Failed {
  if (status === 401 || status === 403) return { ok: false, reason: 'session' }
  if (status === 404) return { ok: false, reason: 'notFound' }
  if (status === 413) return { ok: false, reason: 'tooLarge' }
  if (status === 415) return { ok: false, reason: 'unsupported' }
  return { ok: false, reason: 'offline' }
}

async function requestStudio(url: URL, signal: AbortSignal, body?: { data: BodyInit; type: string }): Promise<StudioResult> {
  try {
    const response = await fetchStudio(url, signal, body)
    const result = readStudio(await response.json().catch(() => undefined))
    return !result.ok && result.reason === 'offline' ? failureFromStatus(response.status) : result
  } catch (error) {
    if (error instanceof Error) return { ok: false, reason: signal.aborted ? 'cancelled' : 'offline' }
    throw error
  }
}

/** Read the current project and artifact index.
 * @param signal - Cancels the read.
 * @returns Persisted data or a safe connection or storage failure.
 */
export function getStudio(signal: AbortSignal): Promise<StudioResult> {
  return requestStudio(route(STUDIO_PATH), signal)
}

/** Apply one validated plugin-owned mutation.
 * @param action - Project, draft, or persona change.
 * @param signal - Cancels the browser wait.
 * @returns Updated index or operation failure.
 */
export function changeStudio(action: StudioAction, signal: AbortSignal): Promise<StudioResult> {
  return requestStudio(route(STUDIO_PATH), signal, { type: 'application/json', data: JSON.stringify(action) })
}

/** Archive a Session file on the Host and return its updated library index.
 * @param action - Selected Session file and destination project.
 * @param signal - Cancels the underlying file transfer.
 * @returns The updated content library or a safe failure.
 */
export function archiveStudioFile(action: StudioWorkspaceArchive, signal: AbortSignal): Promise<StudioResult> {
  return requestStudio(route(STUDIO_PATH), signal, { type: 'application/json', data: JSON.stringify(action) })
}

/** Transfer one local file into a saved project.
 * @param projectId - Destination project.
 * @param file - File the user chose.
 * @param signal - Cancels the transfer.
 * @returns Updated index or a safe failure.
 */
export function uploadStudioAsset(projectId: StudioProjectId, file: File, signal: AbortSignal): Promise<StudioResult> {
  if (file.name.length > STUDIO_TITLE_LENGTH) return Promise.resolve({ ok: false, reason: 'invalid' })
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  const type = Object.hasOwn(studioAssetTypes, extension) ? studioAssetTypes[extension as keyof typeof studioAssetTypes] : undefined
  if (type === undefined) return Promise.resolve({ ok: false, reason: 'unsupported' })
  const limit = isStudioVideoType(type) ? STUDIO_VIDEO_BYTES : STUDIO_ASSET_BYTES
  if (file.size > limit) return Promise.resolve({ ok: false, reason: 'tooLarge' })
  const url = route(STUDIO_UPLOAD_PATH)
  url.search = new URLSearchParams({ project: projectId, name: file.name }).toString()
  return requestStudio(url, signal, { type: 'application/octet-stream', data: file })
}

/** Build a same-origin preview or download URL for one already indexed artifact.
 * @param id - Saved artifact identity.
 * @param download - Request a downloadable attachment.
 * @returns Owner-only asset URL.
 */
export function studioArtifactUrl(id: StudioArtifactId, download = false): string {
  const url = route(STUDIO_PATH)
  url.search = new URLSearchParams({ artifact: id, ...(download && { download: '1' }) }).toString()
  return url.href
}

/** Load editable text or a bounded source preview.
 * @param item - Selected text artifact.
 * @param signal - Cancels the preview.
 * @returns UTF-8 text, a partial-preview indicator, or failure.
 */
export async function getStudioText(item: StudioArtifact, signal: AbortSignal): Promise<TextResult> {
  const partial = item.bytes > textPreviewBytes
  try {
    const response = await fetchStudio(studioArtifactUrl(item.id), signal, undefined,
      partial ? { Range: `bytes=0-${textPreviewBytes - 1}` } : undefined)
    if (!response.ok) {
      if (response.status === 503) return { ok: false, reason: 'storage' }
      return failureFromStatus(response.status)
    }
    return { ok: true, text: await response.text(), partial }
  } catch (error) {
    if (error instanceof Error) return { ok: false, reason: signal.aborted ? 'cancelled' : 'offline' }
    throw error
  }
}
