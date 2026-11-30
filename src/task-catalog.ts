/** Exact submission and result pairs from the documented asynchronous operations. */
import { operationById } from './catalog.ts'
import { firstProviderText, providerRows } from './result-records.ts'
import type { Operation } from './types.ts'

/** Catalog operations for one asynchronous task type. */
export interface TaskPair {
  readonly submit: Operation
  readonly result: Operation
}

const ids = [
  ['5AM3X4HZ', 'LO93CE5K'],
  ['8DCJW2ZF', 'D4YT0XVJ'],
  ['DCZW5V7A', '9UHXOXSF'],
  ['HR8CU3GG', '6QSXFDZV'],
  ['8TUUDDCJ', 'PNNXJ463'],
  ['SQ4FHFZX', 'YYXG62WO'],
] as const

/** Asynchronous pairs keyed by submission operation ID. */
export const submittedTasks: ReadonlyMap<string, TaskPair> = new Map(ids.map(([submitId, resultId]) => {
  const submit = operationById(submitId)
  const result = operationById(resultId)
  if (!submit || !result || submit.platform !== result.platform || !result.parameters.some(field => field.name === 'taskId')) {
    throw new Error(`Invalid RedFox task pair ${submitId}/${resultId}`)
  }
  return [submitId, { submit, result }]
}))

/** Asynchronous pairs keyed by result operation ID. */
export const checkedTasks: ReadonlyMap<string, TaskPair> = new Map([...submittedTasks.values()].map(pair => [pair.result.id, pair]))

function readyTime(value: string | undefined): number | undefined {
  if (!value) return undefined
  const date = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}+08:00` : value
  const timestamp = Date.parse(date)
  return Number.isFinite(timestamp) ? timestamp : undefined
}

/** Read identifiers, readiness, and the explicit business state from a task response.
 * @param body - Validated provider JSON from submission or a result check.
 * @returns Task ID, earliest query time, and a recognized state when supplied.
 */
export function describeTask(body: string): {
  readonly providerId: string | undefined
  readonly visibleAt: number | undefined
  readonly state: 'pending' | 'processing' | 'completed' | 'failed' | undefined
} {
  const { root, metadata } = providerRows(body)
  const status = firstProviderText(metadata ?? {}, ['status', 'taskStatus']) ?? firstProviderText(root ?? {}, ['status', 'taskStatus'])
  const lowered = status?.toLowerCase()
  const state = ['succeeded', 'success', 'completed'].includes(lowered ?? '') ? 'completed'
    : ['failed', 'cancelled', 'canceled'].includes(lowered ?? '') ? 'failed'
      : lowered === 'processing' ? 'processing' : ['pending', 'queued'].includes(lowered ?? '') ? 'pending' : undefined
  return {
    providerId: firstProviderText(metadata ?? {}, ['taskId', 'task_id']) ?? firstProviderText(root ?? {}, ['taskId', 'task_id']),
    visibleAt: readyTime(firstProviderText(metadata ?? {}, ['visibleAfterTime']) ?? firstProviderText(root ?? {}, ['visibleAfterTime'])),
    state,
  }
}
