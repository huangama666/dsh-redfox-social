/** Track a single explicit query and cancel its browser wait on context changes. */
import { useEffect, useRef, useState } from 'react'
import type { Fields, Operation } from '../types.ts'
import type { Failure, ResultReference, RunId, SavedTask } from '../wire.ts'
import { queryRedfox } from './api.ts'
import { requestFields } from './form.ts'

type LiveState = {
  readonly pending: boolean
  readonly body?: string
  readonly sent?: Fields
  readonly runId?: RunId
  readonly task?: SavedTask
  readonly failure?: Failure
}

/** Keep the last successful response for the current operation through errors.
 * @returns Query state, submit, cancel, and context reset controls.
 */
export function useLiveQuery() {
  const [state, setState] = useState<LiveState>({ pending: false })
  const active = useRef<AbortController | undefined>(undefined)

  useEffect(() => () => { active.current?.abort() }, [])

  function reset(): void {
    active.current?.abort()
    active.current = undefined
    setState({ pending: false })
  }

  function cancel(): void {
    active.current?.abort()
    active.current = undefined
    setState(prior => ({ ...prior, pending: false, failure: { ok: false, reason: 'cancelled' } }))
  }

  async function run(operation: Operation, parameters: Fields, parent?: ResultReference): Promise<Failure | undefined> {
    if (active.current) return undefined
    const controller = new AbortController()
    active.current = controller
    setState(prior => ({ ...prior, pending: true }))
    try {
      const result = await queryRedfox(operation, requestFields(operation, parameters), controller.signal, parent)
      if (controller.signal.aborted) return undefined
      if (result.ok) {
        setState({ pending: false, body: result.body, sent: parameters,
          ...(result.runId && { runId: result.runId }), ...(result.task && { task: result.task }) })
        return undefined
      }
      setState(prior => ({ ...prior, pending: false, failure: result }))
      return result
    } finally {
      if (active.current === controller) active.current = undefined
    }
  }

  return { ...state, run, reset, cancel }
}
