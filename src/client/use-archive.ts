/** Load a local data view with cancellation and optional refresh while visible. */
import { useEffect, useState } from 'react'
import type { ArchiveResult } from '../wire.ts'
import { getArchive } from './api.ts'

/** Refresh one locally indexed view when its filters or revision change.
 * @param query - Serialized search parameters, or undefined to suspend reading.
 * @param revision - Local revision advanced after an explicit refresh or write.
 * @param live - Update task state periodically while this view is shown.
 * @returns The latest request outcome for the current view.
 */
export function useArchive(query: string | undefined, revision: number, live = false): ArchiveResult | undefined {
  const [loaded, setLoaded] = useState<{ query: string; result: ArchiveResult }>()
  useEffect(() => {
    if (query === undefined) return
    const controller = new AbortController()
    async function load(source: string): Promise<void> {
      const result = await getArchive(new URLSearchParams(source), controller.signal)
      if (!controller.signal.aborted) setLoaded({ query: source, result })
    }
    void load(query)
    const timer = live ? setInterval(() => { void load(query) }, 5000) : undefined
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [query, revision, live])
  return loaded?.query === query ? loaded?.result : undefined
}
