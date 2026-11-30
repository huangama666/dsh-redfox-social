/** Result tables and a continuous, navigable detail dialog. */
import { Button, IconSearchOutlineRegular, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { operationById } from '../catalog.ts'
import { checkedTasks, submittedTasks } from '../task-catalog.ts'
import type { Category, Fields, Operation } from '../types.ts'
import { ARCHIVE_PAGE_SIZE, type Failure, type ResultReference, type RunId } from '../wire.ts'
import { getArchive, queryRedfox } from './api.ts'
import { formatArchiveTime, platformTitle, TaskCard } from './ArchivePanel.tsx'
import { FieldControl } from './FieldControl.tsx'
import { actionName, fieldsFor, initialFields, requestFields, validateFields } from './form.ts'
import { failureLabels, type CopyKey } from './locales.ts'
import { resultCopy } from './locales/results.ts'
import { PlatformLogo } from './PlatformLogo.tsx'
import { ResultPreview } from './ResultPreview.tsx'
import { describeResponse, type ResponseOverview, type ResultField, type ResultRow } from './response.ts'
import { useArchive } from './use-archive.ts'
import { workflowActions } from './workflow.ts'

type Translate = PropsLocale<'redfox-social'>['t']
type Follow = (operation: Operation, fields: Fields) => void

type ResultView = {
  readonly operation: Operation
  readonly overview: ResponseOverview
  readonly sent: Fields
  readonly runId?: RunId | undefined
  readonly index?: number | undefined
  readonly capturedAt?: number | undefined
  readonly parent?: ResultReference | undefined
  readonly savedParameters?: boolean
}

type LiveProps = PropsLocale<'redfox-social'> & {
  readonly operation: Operation
  readonly body: string | undefined
  readonly sent: Fields | undefined
  readonly runId: RunId | undefined
  readonly failure: Failure | undefined
  readonly pending: boolean
  readonly nextPage: (fields: Fields) => void
}

type Column = readonly [label: CopyKey, ...fields: string[]]
const timeline: Column = ['resultDate', 'publishtime', 'firstranktime']
const likes: Column = ['resultLikes', 'likecount', 'totalfavorited']
const columns: Record<Category, readonly Column[]> = {
  content: [timeline, likes, ['resultComments', 'commentcount']],
  account: [['resultFollowers', 'followercount'], likes, ['resultPosts', 'awemecount', 'tweetcount']],
  rank: [['resultRank', 'position'], ['resultHeat', 'hotcount'], timeline],
  comment: [timeline, likes, ['resultReplies', 'replycount']],
  media: [['resultFormat', 'format'], ['resultDuration', 'duration']],
}

function fieldFor(row: ResultRow, [, ...keys]: Column): ResultField | undefined {
  return row.fields.find(field => !field.url && keys.some(key => resultCopy.get(key) === field.label))
}

function summaryValue(field: ResultField | undefined, column: Column): string {
  if (!field) return '—'
  const { value } = field
  return column[0] === 'resultDate' && /^\d{4}-\d{2}-\d{2}(?:[T ]|$)/.test(value) ? value.slice(0, 10) : value
}

function Cover({ source, platform }: { readonly source: string | undefined; readonly platform: string }): ReactNode {
  const [failed, setFailed] = useState(false)
  return <span className="rf-cover">
    {source && !failed ? <img src={source} alt="" loading="lazy" referrerPolicy="no-referrer"
      onError={() => { setFailed(true) }} /> : <PlatformLogo platform={platform} />}
  </span>
}

const RESULT_PAGE_SIZE = 50

function ResultTable({ view, t, open }: {
  readonly view: ResultView
  readonly t: Translate
  readonly open: (index: number) => void
}): ReactNode {
  const { overview, operation } = view
  const [start, setStart] = useState<{ overview: ResponseOverview; offset: number }>()
  const offset = start?.overview === overview ? start.offset : 0
  const visible = columns[operation.category].filter(column => overview.rows.some(row => fieldFor(row, column)))
  if (!overview.rows.length) return <p className="rf-empty">{t('liveNoResults')}</p>
  return <>
    <div className="rf-result-table">
      <table aria-label={t('result')}>
        <thead><tr>
          <th scope="col">{t(operation.category)}</th>
          {visible.map(([label]) => <th className="rf-summary-cell" scope="col" key={label}>{t(label)}</th>)}
        </tr></thead>
        <tbody>{overview.rows.slice(offset, offset + RESULT_PAGE_SIZE).map((entry, position) => {
          const index = offset + position
          const source = entry.content?.cover ?? entry.content?.images[0] ?? entry.content?.avatar
          return <tr key={index}>
            <td><button type="button" className="rf-record" aria-haspopup="dialog" onClick={() => { open(index) }}>
              <Cover key={source} source={source} platform={entry.source.platform ?? operation.platform} />
              <span className="rf-record-info">
                <strong>{entry.title?.slice(0, 240) || `${t('liveRecord')} ${index + 1}`}</strong>
                {entry.subtitle && <span>{entry.subtitle.slice(0, 160)}</span>}
              </span>
            </button></td>
            {visible.map(column => <td className="rf-summary-cell" key={column[0]}>{summaryValue(fieldFor(entry, column), column)}</td>)}
          </tr>
        })}</tbody>
      </table>
    </div>
    {overview.rows.length > RESULT_PAGE_SIZE && <div className="rf-actions rf-archive-actions">
      <Button size="sm" variant="outline" disabled={!offset}
        onClick={() => { setStart({ overview, offset: offset - RESULT_PAGE_SIZE }) }}>{t('prevPage')}</Button>
      <Button size="sm" variant="outline" disabled={offset + RESULT_PAGE_SIZE >= overview.rows.length}
        onClick={() => { setStart({ overview, offset: offset + RESULT_PAGE_SIZE }) }}>{t('nextPage')}</Button>
    </div>}
  </>
}

const bodyLabels = new Set(['articlecontent', 'content', 'clearcontent', 'workdesc', 'caption', 'text', 'transcript']
  .map(key => resultCopy.get(key)))

function fieldGroup(field: ResultField): CopyKey {
  if (field.group) return 'groupStructured'
  if (/点赞|评论数|转发|分享|收藏|投币|弹幕|回复数|播放|阅读|浏览|热度|互动|排名|打赏|下载数/.test(field.label)) return 'groupMetrics'
  if (/账号|作者|昵称|粉丝|关注|认证|地区|省份|城市|头像|性别|年龄/.test(field.label)) return 'groupAccount'
  if (/图片|链接|视频|封面|下载|音频|时长|格式|清晰度|画面|字幕/.test(field.label)) return 'groupMedia'
  return 'groupRecord'
}

function FieldsView({ row, t }: { readonly row: ResultRow; readonly t: Translate }): ReactNode {
  const groups = new Map<string, ResultField[]>()
  for (const field of row.fields) {
    if (!field.group && row.content?.body && bodyLabels.has(field.label)) continue
    const title = field.group || t(fieldGroup(field))
    const bucket = groups.get(title) ?? []
    bucket.push(field)
    groups.set(title, bucket)
  }
  return <div className="rf-field-groups">
    {[...groups].map(([title, fields]) => <details key={title} className="rf-field-group" open={!fields[0]?.group}>
      <summary>{title}</summary>
      <dl className="rf-archive-data">
        {fields.map(({ label, value, url, context }, index) => <div key={index}>
          <dt>{label}{context && <small className="rf-field-context">{context}</small>}</dt>
          <dd>{url ? <a href={url} target="_blank" rel="noreferrer">{t('linkOpen')}</a> : value}</dd>
        </div>)}
      </dl>
    </details>)}
  </div>
}

type Draft = { readonly operation: Operation; readonly values: Fields }

function FollowForm({ draft, t, pending, submit, dismiss }: {
  readonly draft: Draft
  readonly t: Translate
  readonly pending: boolean
  readonly submit: Follow
  readonly dismiss: () => void
}): ReactNode {
  const [values, setValues] = useState<Fields>(() => ({ ...initialFields(draft.operation), ...draft.values }))
  const [invalid, setInvalid] = useState<readonly string[]>([])
  const fields = fieldsFor(draft.operation)
  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const check = validateFields(draft.operation, values)
    setInvalid(check.invalid)
    if (!check.invalid.length) submit(draft.operation, values)
  }
  return <form className="rf-follow-form" noValidate onSubmit={onSubmit}>
    <h4>{actionName(draft.operation)}</h4>
    <div className="rf-fields">
      {fields.map(field => <FieldControl key={field.name} field={field} t={t} value={values[field.name] ?? ''}
        disabled={pending || Object.hasOwn(draft.values, field.name)} invalid={invalid.includes(field.name)} change={(value) => {
          setValues(current => ({ ...current, [field.name]: value }))
          setInvalid([])
        }} />)}
    </div>
    {invalid.length > 0 && <p className="rf-error" role="alert">{t('liveInvalid')}</p>}
    <div className="rf-archive-actions">
      <Button variant="outline" disabled={pending} onClick={dismiss}>{t('cancelFollow')}</Button>
      <Button variant="primary" type="submit" disabled={pending}>{t('followSubmit')}</Button>
    </div>
  </form>
}

function ResultsDialog({ initial, t, close }: {
  readonly initial: ResultView
  readonly t: Translate
  readonly close: () => void
}): ReactNode {
  const [trail, setTrail] = useState<readonly ResultView[]>([initial])
  const current = trail.at(-1) ?? initial
  const row = current.index === undefined ? undefined : current.overview.rows[current.index]
  const source = current.runId && current.index !== undefined ? { runId: current.runId, index: current.index } : undefined
  const [draft, setDraft] = useState<Draft>()
  const [revision, setRevision] = useState(0)
  const [relatedPage, setRelatedPage] = useState<{ view: ResultView; offset: number }>()
  const [failure, setFailure] = useState<Failure>()
  const [pending, setPending] = useState(false)
  const controller = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => { controller.current?.abort() }, [])
  const offset = relatedPage?.view === current ? relatedPage.offset : 0
  const related = useArchive(source ? new URLSearchParams({
    view: 'related', id: source.runId, index: String(source.index), offset: String(offset),
  }).toString()
    : undefined, revision, true)
  const actions = row ? workflowActions(current.operation, row.source, current.sent) : []

  function move(view: ResultView): void {
    setDraft(undefined)
    setFailure(undefined)
    setTrail(previous => [...previous, view])
  }

  async function execute(work: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (controller.current) return
    const request = new AbortController()
    controller.current = request
    setFailure(undefined)
    setPending(true)
    try {
      await work(request.signal)
    } finally {
      if (!request.signal.aborted) setPending(false)
      controller.current = undefined
    }
  }

  function run(operation: Operation, fields: Fields, parent = source, savedParameters = false): void {
    void execute(async (signal) => {
      const result = await queryRedfox(operation, savedParameters ? fields : requestFields(operation, fields), signal, parent)
      if (signal.aborted) return
      if (!result.ok) {
        setFailure(result)
        setRevision(value => value + 1)
        return
      }
      if (result.task) {
        setDraft(undefined)
        setRevision(value => value + 1)
        return
      }
      const overview = describeResponse(operation, result.body, fields)
      move({ operation, sent: fields, overview, runId: result.runId, parent, capturedAt: Date.now(), savedParameters,
        index: overview.rows.length === 1 ? 0 : undefined })
    })
  }

  function openSaved(id: RunId, index?: number): void {
    void execute(async (signal) => {
      const result = await getArchive(new URLSearchParams({ view: 'run', id }), signal)
      if (signal.aborted) return
      if (!result.ok) {  setFailure(result); return }
      if (result.view !== 'run') return
      const { run: saved, body } = result
      const operation = operationById(saved.operationId)
      if (!operation) {  setFailure({ ok: false, reason: 'notFound' }); return }
      const overview = describeResponse(operation, body, saved.parameters)
      move({ operation, sent: saved.parameters, overview, runId: id, parent: saved.parent,
        capturedAt: saved.finishedAt, savedParameters: true, index: index ?? (overview.rows.length === 1 ? 0 : undefined) })
    })
  }

  const kuaishou = actions.find(action => action.operation.id === 'UOM99OQI')
  const resultPreview = row?.content && (row.content.body || row.content.cover || row.content.videos.length
    || row.content.images.length || row.content.original)
    ? row.content : kuaishou ? { images: [], videos: [] } : undefined
  const refresh = () => { setRevision(value => value + 1) }
  const canRefresh = current.savedParameters && !submittedTasks.has(current.operation.id) && !checkedTasks.has(current.operation.id)

  return <Modal open onClose={close} title={t('details')} closeLabel={t('close')}
    className="rf-detail-dialog" contentClassName="rf-detail-dialog-content">
    <div className="rf-detail">
      {(trail.length > 1 || current.parent || canRefresh) && <div className="rf-archive-actions">
        {trail.length > 1 && <Button size="sm" variant="outline" disabled={pending} onClick={() => {
          setDraft(undefined)
          setFailure(undefined)
          setTrail(previous => previous.slice(0, -1))
        }}>{t('backDetail')}</Button>}
        {trail.length === 1 && current.parent && <Button size="sm" variant="outline" disabled={pending} onClick={() => {
          if (current.parent) openSaved(current.parent.runId, current.parent.index)
        }}>{t('sourceResult')}</Button>}
        {canRefresh && <Button size="sm" variant="outline" disabled={pending} onClick={() => {
          run(current.operation, current.sent, current.parent, true)
        }}>{t('refreshOnline')}</Button>}
      </div>}
      {failure && <p className="rf-error" role="alert">{t(failureLabels[failure.reason])}</p>}
      {pending && <p role="status">{t('running')}</p>}
      {row ? <>
        <div className="rf-detail-header">
          <PlatformLogo platform={row.source.platform ?? current.operation.platform} />
          <h3>{row.title ?? actionName(current.operation)}</h3>
        </div>
        {row.subtitle && <p>{row.subtitle}</p>}
        {current.capturedAt !== undefined && <p>{t('storedAt')} · {formatArchiveTime(current.capturedAt)}</p>}
        {actions.length > 0 && <section className="rf-related">
          <h4>{t('continueResearch')}</h4>
          <div className="rf-archive-actions">{actions.map(action => <Button key={action.operation.id} variant="outline" size="sm"
            disabled={pending} onClick={() => { setDraft({ operation: action.operation, values: action.fields }) }}>
            {action.platform ? `${t(action.label)} · ${platformTitle(action.platform, t)}` : t(action.label)}
          </Button>)}</div>
        </section>}
        {draft && <FollowForm key={draft.operation.id} draft={draft} t={t} pending={pending}
          submit={run} dismiss={() => { setDraft(undefined) }} />}
        {resultPreview && <ResultPreview t={t} content={resultPreview} findVideo={kuaishou ? () => {
          setDraft({ operation: kuaishou.operation, values: kuaishou.fields })
        } : undefined} />}
        {source && related?.ok && related.view === 'related' &&
          (related.runs.length > 0 || related.tasks.length > 0 || related.observations.length > 0 || offset > 0) &&
        <section className="rf-related">
          <h4>{t('savedRelated')}</h4>
          <ul className="rf-related-runs">
            {related.runs.filter(saved => !related.tasks.some(task => task.id === saved.id || task.outputRunId === saved.id))
              .map(saved => <li key={saved.id}>
                <Button size="sm" variant="outline" onClick={() => { openSaved(saved.id) }}>
                  {actionName(operationById(saved.operationId) ?? current.operation)}
                </Button>
                <span>{formatArchiveTime(saved.createdAt)} · {saved.count} {t('matches')}</span>
              </li>)}
          </ul>
          {related.tasks.map(task => <TaskCard key={task.id} task={task} t={t} open={openSaved} refresh={refresh} />)}
          {related.observations.length > 0 && <details className="rf-field-group">
            <summary>{t('priorObservations')}</summary>
            <ul className="rf-related-runs">
              {related.observations.map(item => <li key={`${item.runId}-${item.index}`}>
                <Button size="sm" variant="outline" onClick={() => { openSaved(item.runId, item.index) }}>
                  {formatArchiveTime(item.capturedAt)}
                </Button>
              </li>)}
            </ul>
          </details>}
          {(offset > 0 || related.more) && <div className="rf-archive-actions">
            <Button size="sm" variant="outline" disabled={!offset}
              onClick={() => { setRelatedPage({ view: current, offset: offset - ARCHIVE_PAGE_SIZE }) }}>{t('prevPage')}</Button>
            <Button size="sm" variant="outline" disabled={!related.more}
              onClick={() => { setRelatedPage({ view: current, offset: offset + ARCHIVE_PAGE_SIZE }) }}>{t('nextPage')}</Button>
          </div>}
        </section>}
        <FieldsView row={row} t={t} />
      </> : <>
        <h3>{actionName(current.operation)}</h3>
        <ResultTable view={current} t={t} open={(index) => { move({ ...current, index }) }} />
      </>}
      {current.overview.pageFields && trail.length > 1 && <div className="rf-actions">
        <Button variant="outline" disabled={pending} onClick={() => {
          if (current.overview.pageFields) run(current.operation, current.overview.pageFields, current.parent, current.savedParameters)
        }}>{t('queryNext')}</Button>
      </div>}
    </div>
  </Modal>
}

/** Open an archived page or specific response row with the same detail workflow.
 * @param props - Saved run selection, locale, and close callback.
 * @returns A saved response dialog with local loading and failure states.
 */
export function SavedResultDialog({ id, index, t, close }: {
  readonly id: RunId
  readonly index?: number | undefined
  readonly t: Translate
  readonly close: () => void
}): ReactNode {
  const saved = useArchive(new URLSearchParams({ view: 'run', id }).toString(), 0)
  if (saved?.ok && saved.view === 'run') {
    const operation = operationById(saved.run.operationId)
    if (operation) {
      const overview = describeResponse(operation, saved.body, saved.run.parameters)
      return <ResultsDialog t={t} close={close} initial={{
        operation, overview, sent: saved.run.parameters, runId: id, parent: saved.run.parent, capturedAt: saved.run.finishedAt,
        index: index ?? (overview.rows.length === 1 ? 0 : undefined), savedParameters: true,
      }} />
    }
  }
  return <Modal open onClose={close} title={t('openSaved')} closeLabel={t('close')} className="rf-detail-dialog">
    <p role={saved ? 'alert' : 'status'}>{t(!saved ? 'loadingLibrary' : saved.ok ? 'liveNotFound' : failureLabels[saved.reason])}</p>
  </Modal>
}

/** Show results and open the selected row while leaving the main query intact.
 * @param props - Active query and commands for continuing upstream pagination.
 * @returns Result status, table, pagination, and the selected detail dialog.
 */
export function LiveResults({ t, operation, body, sent, runId, failure, pending, nextPage }: LiveProps): ReactNode {
  const overview = useMemo(() => body === undefined ? undefined : describeResponse(operation, body, sent ?? {}), [body, operation, sent])
  const [selection, setSelection] = useState<{ overview: ResponseOverview; index: number }>()
  const view = overview ? { operation, overview, sent: sent ?? {}, runId } : undefined
  return <section className="rf-results" aria-busy={pending}>
    <header className="rf-results-header"><div>
      <h2>{t('result')}</h2>
      <span className="rf-result-count" role="status">{pending ? t('running')
        : overview ? `${overview.count} ${t(overview.count === 1 ? 'oneMatch' : 'matches')}` : ''}</span>
    </div></header>
    {failure && <p className="rf-error rf-live-error" role="alert">{t(failureLabels[failure.reason])}</p>}
    {!view && !pending && !failure && <div className="rf-empty">
      <IconSearchOutlineRegular size={20} /><p>{t('liveEmpty')}</p>
    </div>}
    {view && <ResultTable view={view} t={t} open={(index) => { setSelection({ overview: view.overview, index }) }} />}
    {overview?.pageFields && <div className="rf-actions">
      <Button variant="outline" disabled={pending} onClick={() => {
        if (overview.pageFields) nextPage(overview.pageFields)
      }}>{t('queryNext')}</Button>
    </div>}
    {view && selection?.overview === view.overview && <ResultsDialog t={t} initial={{ ...view, index: selection.index }}
      close={() => { setSelection(undefined) }} />}
  </section>
}
