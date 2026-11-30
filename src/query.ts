/** Decode form fields and resolve an allowlisted RedFox request. */
import { operationById, REDFOX } from './catalog.ts'
import type { Fields, Operation, Parameter } from './types.ts'
import type { ResultReference, RunId } from './wire.ts'

/** A verified destination and encoded request, ready for one provider call. */
export interface ResolvedQuery {
  readonly ok: true
  readonly operation: Operation
  readonly parameters: Fields
  readonly parent?: ResultReference | undefined
  readonly url: URL
  readonly method: Operation['method']
  readonly body: string | undefined
}

type InvalidQuery = { readonly ok: false; readonly fields: readonly string[] }

const integer = /^-?(?:0|[1-9]\d*)$/

/** Validate a serialized local query ID.
 * @param value - Input from a request or query string.
 * @returns A run ID when the input is a UUID.
 */
export function parseRunId(value: unknown): RunId | undefined {
  return typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
    ? value as RunId : undefined
}

/** Validate a serialized link to a saved result.
 * @param value - Input from a request.
 * @returns A run ID with a nonnegative result index.
 */
export function parseResultReference(value: unknown): ResultReference | undefined {
  if (!value || typeof value !== 'object' || !('runId' in value) || !('index' in value)) return undefined
  const runId = parseRunId(value.runId)
  return runId && typeof value.index === 'number' && Number.isSafeInteger(value.index) && value.index >= 0
    ? { runId, index: value.index } : undefined
}

function encodeField(field: Parameter, value: string): string | undefined {
  if (field.type === 'string') return JSON.stringify(value)
  if (field.type === 'integer') return integer.test(value) ? value : undefined
  if (field.type === 'boolean') return value === 'true' || value === 'false' ? value : undefined
  try {
    const parsed: unknown = JSON.parse(value)
    return parsed !== null && typeof parsed === 'object' ? value : undefined
  } catch (error) {
    if (error instanceof SyntaxError) return undefined
    throw error
  }
}

/** Check input against the operation catalog and apply provider parameter placement.
 * @param input - JSON body containing an interface ID and editable string fields.
 * @returns The exact outgoing request, or invalid field names for highlighting.
 */
export function resolveQuery(input: unknown): ResolvedQuery | InvalidQuery {
  if (typeof input !== 'object' || input === null || !('operationId' in input) || typeof input.operationId !== 'string'
    || !('parameters' in input) || typeof input.parameters !== 'object' || input.parameters === null || Array.isArray(input.parameters)) {
    return { ok: false, fields: [] }
  }
  const operation = operationById(input.operationId)
  if (!operation) return { ok: false, fields: [] }
  const parent = 'parent' in input ? parseResultReference(input.parent) : undefined
  if ('parent' in input && !parent) return { ok: false, fields: [] }
  const values = new Map<string, unknown>(Object.entries(input.parameters))
  if ([...values.keys()].some(name => !operation.parameters.some(field => field.name === name))) return { ok: false, fields: [] }

  const url = new URL(operation.path, REDFOX)
  const entries: string[] = []
  const parameters: Record<string, string> = {}
  const invalid: string[] = []
  for (const field of operation.parameters) {
    const raw = values.get(field.name)
    const value = typeof raw === 'string' ? raw.trim() : undefined
    if (raw === undefined || value === '') {
      if (field.empty) entries.push(`${JSON.stringify(field.name)}:""`)
      else if (field.required) invalid.push(field.name)
      continue
    }
    const encoded = value === undefined ? undefined : encodeField(field, value)
    if (encoded === undefined || value === undefined) invalid.push(field.name)
    else {
      parameters[field.name] = value
      if (operation.method === 'GET' || field.query) url.searchParams.set(field.name, value)
      else entries.push(`${JSON.stringify(field.name)}:${encoded}`)
    }
  }
  if (invalid.length > 0) return { ok: false, fields: invalid }
  const queryOnly = operation.parameters.length > 0 && operation.parameters.every(field => field.query)
  const body = operation.method === 'POST' && !queryOnly ? `{${entries.join(',')}}` : undefined
  return { ok: true, operation, parameters, ...(parent && { parent }), url, method: operation.method, body }
}
