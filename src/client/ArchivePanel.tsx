/** Local query history, indexed records, and the persistent task center. */
import { Button, Checkbox, Input, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { categories, operationById } from '../catalog.ts'
import { ARCHIVE_PAGE_SIZE, type RunId, type SavedRun, type SavedTask } from '../wire.ts'
import { changeTask, deleteHistory } from './api.ts'
import { actionName, fieldsFor } from './form.ts'
import { categoryLabels, failureLabels, platformGroups, type CopyKey } from './locales.ts'
import { PlatformLogo } from './PlatformLogo.tsx'
import { useArchive } from './use-archive.ts'

type Translate = PropsLocale<'redfox-social'>['t']
type DateField = 'from' | 'to' | 'publishedFrom' | 'publishedTo'
type View = 'records' | 'history' | 'tasks'
type OpenSaved = (id: RunId, index?: number) => void
const platforms = platformGroups.flatMap(group => [...group.entries])
const taskStates: Record<SavedTask['state'], CopyKey> = {
  submitting: 'taskSubmitting', pending: 'taskPending', processing: 'taskProcessing',
  completed: 'taskCompleted', failed: 'taskFailed', uncertain: 'taskUncertain',
}
const runStates: Record<SavedRun['state'], CopyKey> = {
  running: 'runRunning', succeeded: 'runSucceeded', failed: 'runFailed', interrupted: 'runInterrupted',
}
const dateFields: readonly [DateField, CopyKey][] = [
  ['from', 'capturedFrom'], ['to', 'capturedTo'], ['publishedFrom', 'publishedFrom'], ['publishedTo', 'publishedTo'],
]
const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'medium' })

/** Display a persisted value in the browser's date and time format.
 * @param milliseconds - Unix timestamp from SQLite.
 * @returns Localized timestamp.
 */
export function formatArchiveTime(milliseconds: number): string {
  return time.format(milliseconds)
}

/** Look up the platform label without showing transport names for known platforms.
 * @param platform - Catalog platform ID.
 * @param t - Localized workbench copy.
 * @returns The corresponding platform name.
 */
export function platformTitle(platform: string, t: Translate): string {
  const option = platforms.find(candidate => candidate.id === platform)
  return option ? t(option.label) : platform
}

function operationTitle(id: string): string {
  const operation = operationById(id)
  return operation ? actionName(operation) : id
}

function Parameters({ operationId, values, t }: {
  readonly operationId: string
  readonly values: SavedRun['parameters']
  readonly t: Translate
}): ReactNode {
  const operation = operationById(operationId)
  const fields = operation ? fieldsFor(operation) : []
  const shown = fields.flatMap((field) => {
    const value = values[field.name]
    if (!value || ['cursor', 'max_cursor', 'searchId', 'pageToken', 'paginationToken', 'continuationToken', 'nextUrl'].includes(field.name)) return []
    return [[field.name, field.label, field.choices?.find(([encoded]) => encoded === value)?.[1] ?? value]]
  })
  if (shown.length === 0) return null
  return <details className="rf-archive-parameters">
    <summary>{t('summaryParameters')}</summary>
    <dl className="rf-archive-data">{shown.map(([key, label, value]) => <div key={key}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </details>
}

/** Display and manage one saved task in the center or its originating result.
 * @param props - Task snapshot and actions to view associated records or refresh the list.
 * @returns A task summary with eligible actions and its durable status.
 */
export function TaskCard({ task, t, open, refresh }: {
  readonly task: SavedTask
  readonly t: Translate
  readonly open: OpenSaved
  readonly refresh: () => void
}): ReactNode {
  const [pending, setPending] = useState(false)
  const [reason, setReason] = useState<CopyKey>()
  const [providerId, setProviderId] = useState('')
  const active = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => { active.current?.abort() }, [])

  async function update(action: 'refresh' | 'attach'): Promise<void> {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setPending(true)
    setReason(undefined)
    try {
      const outcome = await changeTask({ action, id: task.id, ...(action === 'attach' && { providerId }) }, controller.signal)
      if (controller.signal.aborted) return
      if (!outcome.ok) setReason(failureLabels[outcome.reason])
      refresh()
    } finally {
      if (!controller.signal.aborted) setPending(false)
      active.current = undefined
    }
  }

  const canCheck = task.providerId && (task.state === 'pending' || task.state === 'processing')
  return <article className="rf-saved-card">
    <header>
      <PlatformLogo platform={task.platform} />
      <div><p>{platformTitle(task.platform, t)}</p><h3>{operationTitle(task.submitOperationId)}</h3></div>
      <span className="rf-archive-state">{t(taskStates[task.state])}</span>
    </header>
    <dl className="rf-archive-data">
      <div><dt>{t('submittedAt')}</dt><dd>{formatArchiveTime(task.submittedAt)}</dd></div>
      {task.providerId && <div><dt>{t('externalTaskId')}</dt><dd>{task.providerId}</dd></div>}
      {task.visibleAt !== undefined && <div><dt>{t('readyAt')}</dt><dd>{formatArchiveTime(task.visibleAt)}</dd></div>}
      {task.checkedAt !== undefined && <div><dt>{t('checkedAt')}</dt><dd>{formatArchiveTime(task.checkedAt)}</dd></div>}
      {task.nextCheckAt !== undefined && <div><dt>{t('nextCheckAt')}</dt><dd>{formatArchiveTime(task.nextCheckAt)}</dd></div>}
    </dl>
    <Parameters operationId={task.submitOperationId} values={task.parameters} t={t} />
    {reason && <p className="rf-error" role="alert">{t(reason)}</p>}
    {task.reason && <p className="rf-archive-note">{t(failureLabels[task.reason])}</p>}
    <div className="rf-archive-actions">
      {task.parent && <Button size="sm" variant="outline" onClick={() => {
        if (task.parent) open(task.parent.runId, task.parent.index)
      }}>{t('sourceResult')}</Button>}
      {task.outputRunId && <Button size="sm" variant="outline" onClick={() => {
        if (task.outputRunId) open(task.outputRunId)
      }}>{t('taskOutput')}</Button>}
      {canCheck && <Button size="sm" variant="outline" disabled={pending}
        onClick={() => { void update('refresh') }}>{t('checkTask')}</Button>}
      {task.state === 'uncertain' && !task.providerId && <label className="rf-field">
        <span>{t('externalTaskId')}</span>
        <Input value={providerId} onChange={(event) => { setProviderId(event.currentTarget.value) }} />
      </label>}
      {task.state === 'uncertain' && !task.providerId && <Button size="sm" variant="outline"
        disabled={pending || !providerId.trim()} onClick={() => { void update('attach') }}>{t('recoverTask')}</Button>}
    </div>
  </article>
}

/** Watch the receipt of a newly submitted task while the online form stays open.
 * @param props - Submitted task, source or output navigation, and locale.
 * @returns The receipt with its latest persisted status.
 */
export function TaskReceipt({ task, t, open }: {
  readonly task: SavedTask
  readonly t: Translate
  readonly open: OpenSaved
}): ReactNode {
  const [revision, setRevision] = useState(0)
  const search = new URLSearchParams({ view: 'task', id: task.id })
  const saved = useArchive(search.toString(), revision, true)
  if (saved && !saved.ok && saved.reason === 'notFound') return null
  return <TaskCard task={saved?.ok && saved.view === 'task' ? saved.task : task} t={t} open={open}
    refresh={() => { setRevision(value => value + 1) }} />
}

function HistoryList({ runs, t, open, refresh }: {
  readonly runs: readonly SavedRun[]
  readonly t: Translate
  readonly open: OpenSaved
  readonly refresh: () => void
}): ReactNode {
  const [selection, setSelection] = useState<ReadonlySet<RunId>>(() => new Set())
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState<{ count: number } | { error: CopyKey }>()
  const activeDelete = useRef<AbortController | undefined>(undefined)
  const completion = useRef<HTMLParagraphElement>(null)
  useEffect(() => () => { activeDelete.current?.abort() }, [])
  useEffect(() => { completion.current?.focus() }, [notice])

  const eligible = runs.filter(run => run.deletable).map(run => run.id)
  const selected = eligible.filter(id => selection.has(id))
  const count = String(selected.length)

  async function remove(): Promise<void> {
    if (activeDelete.current || !selected.length) return
    const controller = new AbortController()
    activeDelete.current = controller
    setPending(true)
    setNotice(undefined)
    try {
      const outcome = await deleteHistory(selected, controller.signal)
      if (controller.signal.aborted) return
      if (outcome.ok && outcome.view === 'deletedHistory') {
        setNotice({ count: outcome.count })
        setSelection(new Set())
      } else {
        setNotice({ error: outcome.ok ? 'liveInvalidResponse' : failureLabels[outcome.reason] })
      }
      setConfirming(false)
      refresh()
    } finally {
      if (!controller.signal.aborted) setPending(false)
      activeDelete.current = undefined
    }
  }

  return <div className="rf-saved-list">
    {runs.length > 0 && <div className="rf-history-batch">
      <Checkbox checked={eligible.length > 0 && selected.length === eligible.length} disabled={!eligible.length || pending}
        label={t('selectHistoryPage')} onChange={(checked) => { setSelection(new Set(checked ? eligible : [])) }} />
      <span className="rf-archive-note" aria-live="polite">{t('historySelection').replace('{count}', count)}</span>
      <Button size="sm" variant="outline" disabled={!selected.length || pending} onClick={() => {
        setNotice(undefined)
        setConfirming(true)
      }}>{t('deleteHistory')}</Button>
    </div>}
    {notice && 'error' in notice && <p className="rf-error" role="alert">{t(notice.error)}</p>}
    {notice && 'count' in notice && <p className="rf-archive-note" tabIndex={-1} ref={completion} role="status">
      {notice.count ? t('deleteHistoryDone').replace('{count}', String(notice.count)) : t('deleteHistoryGone')}
    </p>}
    {runs.map(run => <article className="rf-saved-card" key={run.id}>
      <header>
        <label className="rf-history-selector">
          <input type="checkbox" checked={run.deletable && selection.has(run.id)} disabled={!run.deletable || pending}
            aria-label={`${t('selectHistoryRun')} · ${operationTitle(run.operationId)} · ${formatArchiveTime(run.createdAt)}`}
            onChange={({ currentTarget: { checked } }) => {
              setSelection((previous) => {
                const next = new Set(previous)
                if (checked) next.add(run.id)
                else next.delete(run.id)
                return next
              })
            }} />
        </label>
        <PlatformLogo platform={run.platform} />
        <div><p>{platformTitle(run.platform, t)}</p><h3>{operationTitle(run.operationId)}</h3></div>
        <span className="rf-archive-state">{t(!run.deletable && run.state === 'succeeded' ? 'historyTaskActive' : runStates[run.state])}</span>
      </header>
      <p>{formatArchiveTime(run.createdAt)} · {run.count} {t('matches')}</p>
      {run.reason && <p>{t(failureLabels[run.reason])}</p>}
      <Parameters operationId={run.operationId} values={run.parameters} t={t} />
      {run.state === 'succeeded' && <div className="rf-archive-actions">
        <Button size="sm" variant="outline" onClick={() => { open(run.id) }}>{t('openSaved')}</Button>
      </div>}
    </article>)}
    <Modal open={confirming} onClose={() => { setConfirming(false) }} closeLabel={t('close')} tone="warning"
      title={t('deleteHistoryTitle')} description={t('deleteHistoryNotice').replace('{count}', count)}
      footer={<>
        <Button variant="outline" data-modal-autofocus onClick={() => { setConfirming(false) }}>{t('deleteHistoryCancel')}</Button>
        <Button variant="primary" disabled={pending || !selected.length} onClick={() => { void remove() }}>
          {t(pending ? 'deleteHistoryProgress' : 'deleteHistoryConfirm')}
        </Button>
      </>} />
  </div>
}

/** Display indexed results or durable tasks for the selected workbench section.
 * @param props - Section, locale, and saved result navigation.
 * @returns Filters, local result listings, and task controls.
 */
export function ArchivePanel({ section, active, t, open }: {
  readonly section: 'tasks' | 'library'
  readonly active: boolean
  readonly t: Translate
  readonly open: OpenSaved
}): ReactNode {
  const [libraryView, setLibraryView] = useState<'records' | 'history'>('records')
  const [filters, setFilters] = useState('')
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const view: View = section === 'tasks' ? 'tasks' : libraryView
  const search = new URLSearchParams(filters)
  search.set('view', view)
  search.set('offset', String(offset))
  const result = useArchive(active ? search.toString() : undefined, revision, view === 'tasks')
  const refresh = () => { setRevision(value => value + 1) }

  function filter(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const params = new URLSearchParams()
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value !== 'string' || !value.trim()) continue
      params.set(name, value.trim())
      if (name === 'from' || name === 'to') {
        const boundary = new Date(`${value}T00:00:00`)
        if (name === 'to') boundary.setDate(boundary.getDate() + 1)
        params.set(`${name}Offset`, String(boundary.getTimezoneOffset()))
      }
    }
    setFilters(params.toString())
    setOffset(0)
    refresh()
  }

  const empty = result?.ok && (('records' in result && !result.records.length)
    || ('runs' in result && !result.runs.length) || ('tasks' in result && !result.tasks.length))

  return <section className="rf-archive" hidden={!active} aria-label={t(section === 'tasks' ? 'taskCenter' : 'dataLibrary')}>
    <header className="rf-archive-heading">
      <h2>{t(section === 'tasks' ? 'taskCenter' : 'dataLibrary')}</h2>
      {section === 'library' && <div className="rf-archive-actions">
        {(['records', 'history'] as const).map(value => <Button key={value} size="sm"
          variant={libraryView === value ? 'primary' : 'outline'} aria-pressed={libraryView === value}
          onClick={() => { setLibraryView(value); setOffset(0) }}>
          {t(value === 'records' ? 'savedRecords' : 'queryHistory')}
        </Button>)}
      </div>}
    </header>
    <form className="rf-archive-form" onSubmit={filter}>
      <label className="rf-field"><span>{t('searchTerm')}</span><Input name="q" /></label>
      <label className="rf-field"><span>{t('sourcePlatform')}</span>
        <select name="platform"><option value="">{t('allPlatforms')}</option>
          {platforms.map(platform => <option value={platform.id} key={platform.id}>{t(platform.label)}</option>)}
        </select>
      </label>
      {view !== 'tasks' && <label className="rf-field"><span>{t('dataType')}</span>
        <select name="category"><option value="">{t('allTypes')}</option>
          {categories.map(category => <option value={category} key={category}>{t(categoryLabels[category])}</option>)}
        </select>
      </label>}
      {view === 'records' && <label className="rf-field"><span>{t('authorName')}</span><Input name="author" /></label>}
      {dateFields.filter(([name]) => view === 'records' || name === 'from' || name === 'to').map(([name, label]) =>
        <label className="rf-field" key={name}><span>{t(label)}</span><Input name={name} type="date" /></label>)}
      <div className="rf-archive-actions">
        <Button type="submit" variant="primary">{t('searchSaved')}</Button>
        <Button variant="outline" onClick={refresh}>{t('refreshSaved')}</Button>
      </div>
    </form>
    {!result && <p className="rf-archive-note" role="status">{t('loadingLibrary')}</p>}
    {result && !result.ok && <p className="rf-error" role="alert">{t(failureLabels[result.reason])}</p>}
    {empty && <p className="rf-empty">{t('savedEmpty')}</p>}
    {result?.ok && result.view === 'tasks' && <div className="rf-saved-list">
      {result.tasks.map(task => <TaskCard key={task.id} task={task} t={t} open={open} refresh={refresh} />)}
    </div>}
    {result?.ok && result.view === 'history' && <HistoryList key={search.toString()} runs={result.runs} t={t} open={open} refresh={refresh} />}
    {result?.ok && result.view === 'records' && result.records.length > 0 && <div className="rf-result-table">
      <table aria-label={t('savedRecords')}>
        <thead><tr><th scope="col">{t('recordTitle')}</th><th scope="col">{t('dataType')}</th><th scope="col">{t('capturedAt')}</th></tr></thead>
        <tbody>{result.records.map(record => <tr key={`${record.runId}:${record.index}`}>
          <td><button className="rf-record" type="button" onClick={() => { open(record.runId, record.index) }}>
            <PlatformLogo platform={record.platform} />
            <span className="rf-record-info"><strong>{record.title || t('liveRecord')}</strong>
              <span>{record.author ? `${platformTitle(record.platform, t)} · ${record.author}` : platformTitle(record.platform, t)}</span>
            </span>
          </button></td>
          <td>{t(categoryLabels[record.category])}</td><td>{formatArchiveTime(record.capturedAt)}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    {result?.ok && 'more' in result && (result.more || offset > 0) && <div className="rf-archive-actions">
      <Button variant="outline" disabled={offset === 0} onClick={() => { setOffset(value => value - ARCHIVE_PAGE_SIZE) }}>{t('prevPage')}</Button>
      <Button variant="outline" disabled={!result.more} onClick={() => { setOffset(value => value + ARCHIVE_PAGE_SIZE) }}>{t('nextPage')}</Button>
    </div>}
  </section>
}
