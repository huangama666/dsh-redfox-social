/** Content library with editable DSH draft handoffs. */
import { Button, Input, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  STUDIO_ASSET_BYTES, STUDIO_FIELD_LENGTH, STUDIO_TITLE_LENGTH, STUDIO_VIDEO_BYTES, studioAssetTypes,
  type StudioAction, type StudioArtifact, type StudioFailure,
  type StudioProject, type StudioProjectId, type StudioResult, type StudioSnapshot,
} from '../studio-contract.ts'
import { changeStudio, getStudio, getStudioText, studioArtifactUrl, uploadStudioAsset } from './studio-api.ts'
import { EditorialRichText } from './EditorialRichText.tsx'
import { StudioDocumentPreview } from './StudioDocumentPreview.tsx'
import { studioFailureLabels } from './studio-locales.ts'
import css from './StudioPages.module.css'

type Locale = PropsLocale<'redfox-social'>
type PublishDraft = (title: string, body: string) => Promise<'saved' | 'invalid' | 'failed'>
type StudioProps = Locale & { readonly onDraft: (prompt: string) => void; readonly onPublish: PublishDraft }
type Success = Extract<StudioResult, { readonly ok: true }>
type Deletion = Extract<StudioAction, { action: 'delete-project' | 'delete-artifact' }>
type DeleteTarget = { readonly action: Deletion; readonly title: string }
type LibraryDialog =
  | { readonly view: 'project'; readonly item?: StudioProject }
  | { readonly view: 'draft'; readonly project: StudioProject; readonly item?: StudioArtifact }
  | { readonly view: 'preview'; readonly project: StudioProject; readonly item: StudioArtifact }
  | { readonly view: 'delete'; readonly target: DeleteTarget }

const draftTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const acceptedFiles = Object.keys(studioAssetTypes).join(',')
const uploadLimit = String(STUDIO_ASSET_BYTES / 1024 / 1024)
const videoLimit = String(STUDIO_VIDEO_BYTES / 1024 / 1024 / 1024)

function useStudio() {
  const request = useRef<AbortController>()
  const [snapshot, setSnapshot] = useState<StudioSnapshot>()
  const [failure, setFailure] = useState<StudioFailure>()
  const [pending, setPending] = useState(true)
  const execute = useCallback(async (operation: (signal: AbortSignal) => Promise<StudioResult>): Promise<Success | undefined> => {
    if (request.current) return undefined
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setFailure(undefined)
    try {
      const result = await operation(controller.signal)
      if (controller.signal.aborted) return undefined
      if (!result.ok) {
        setFailure(result.reason)
        return undefined
      }
      setSnapshot(result.snapshot)
      return result
    } finally {
      if (request.current === controller) {
        request.current = undefined
        setPending(false)
      }
    }
  }, [])
  const refresh = useCallback(() => { void execute(getStudio) }, [execute])
  useEffect(() => {
    refresh()
    return () => {
      request.current?.abort()
      request.current = undefined
    }
  }, [refresh])
  return { snapshot, failure, pending, execute, refresh, clearFailure: () => { setFailure(undefined) } }
}

function StudioStatus({ t, failure, loading, retry }: Locale & {
  readonly failure?: StudioFailure | undefined
  readonly loading?: boolean | undefined
  readonly retry?: (() => void) | undefined
}): ReactNode {
  if (failure) return <div className={css.notice}>
    <p role="alert">{t(studioFailureLabels[failure])}</p>
    {retry && <Button size="sm" variant="ghost" onClick={retry}>{t('refreshSaved')}</Button>}
  </div>
  return loading ? <p role="status" className={css.muted}>{t('studioLoading')}</p> : null
}

function editValue(form: FormData, name: string): string {
  const value = form.get(name)
  return typeof value === 'string' ? value : ''
}

function EditorForm({ t, busy, failure, children, onSave, onClose }: Locale & {
  readonly busy: boolean
  readonly failure?: StudioFailure | undefined
  readonly children: ReactNode
  readonly onSave: (form: FormData) => void
  readonly onClose: () => void
}): ReactNode {
  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!busy) onSave(new FormData(event.currentTarget))
  }
  return <form className={css.form} onSubmit={submit}>
    <fieldset disabled={busy} className={css.fields}>{children}</fieldset>
    <StudioStatus t={t} failure={failure} />
    <div className={css.actions}>
      <Button variant="ghost" disabled={busy} onClick={onClose}>{t('close')}</Button>
      <Button type="submit" variant="primary" disabled={busy}>{t(busy ? 'studioSaving' : 'save')}</Button>
    </div>
  </form>
}

function DeleteDialog({ t, target, pending, failure, onClose, onDelete }: Locale & {
  readonly target: DeleteTarget
  readonly pending: boolean
  readonly failure?: StudioFailure | undefined
  readonly onClose: () => void
  readonly onDelete: (action: Deletion) => void
}): ReactNode {
  const labels = {
    'delete-project': 'studioProjectDelete', 'delete-artifact': 'studioArtifactDelete',
  } as const
  return <Modal open onClose={onClose} title={t('deleteTitle')} closeLabel={t('close')} tone="warning"
    description={t(labels[target.action.action], { name: target.title })} footer={
      <>
        <Button variant="ghost" disabled={pending} onClick={onClose}>{t('close')}</Button>
        <Button variant="primary" disabled={pending} onClick={() => { onDelete(target.action) }}>{t('deleteConfirm')}</Button>
      </>
    }>
    <StudioStatus t={t} failure={failure} />
  </Modal>
}

function useArtifactText(item: StudioArtifact | undefined) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof getStudioText>>>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!item) return undefined
    const controller = new AbortController()
    void getStudioText(item, controller.signal).then(value => {
      if (!controller.signal.aborted) setResult(value)
    })
    return () => { controller.abort() }
  }, [item, attempt])
  return { result, retry: () => { setResult(undefined); setAttempt(current => current + 1) } }
}

function DraftEditor({ t, item, images, busy, failure, onClose, onSave }: Locale & {
  readonly item?: StudioArtifact | undefined
  readonly images: readonly StudioArtifact[]
  readonly busy: boolean
  readonly failure?: StudioFailure | undefined
  readonly onClose: () => void
  readonly onSave: (form: FormData) => void
}): ReactNode {
  const text = useArtifactText(item)
  const [edited, setEdited] = useState<string>()
  const body = edited ?? (text.result?.ok ? text.result.text : '')
  return <Modal open onClose={onClose} title={t(item ? 'studioEditDraft' : 'studioNewDraft')} closeLabel={t('close')}
    className={css.wideDialog ?? ''} contentClassName={css.scrollDialog ?? ''}>
    {item && !text.result?.ok
      ? <StudioStatus t={t} loading={!text.result} failure={text.result?.reason} retry={text.retry} />
      : <EditorForm t={t} busy={busy} failure={failure} onClose={onClose} onSave={onSave}>
        <label className={css.field}>
          <span>{t('studioDraftTitle')}</span>
          <Input name="title" required maxLength={STUDIO_TITLE_LENGTH} defaultValue={item?.title} />
        </label>
        <div className={css.field}>
          <span>{t('studioDraftText')}</span>
          <EditorialRichText t={t} label={t('studioDraftText')} value={body} disabled={busy} images={images} onChange={setEdited} />
          <input type="hidden" name="text" value={body} />
        </div>
      </EditorForm>}
  </Modal>
}

function FilePreview({ t, item, onClose, onEdit, onDraft, onPublish }: Locale & {
  readonly item: StudioArtifact
  readonly onClose: () => void
  readonly onEdit: () => void
  readonly onDraft: (body: string) => void
  readonly onPublish: PublishDraft
}): ReactNode {
  const text = useArtifactText(item.mediaType === 'text/plain' ? item : undefined)
  const [failed, setFailed] = useState(false)
  const [creating, setCreating] = useState(false)
  const [publishFailure, setPublishFailure] = useState<'invalid' | 'failed'>()
  const transfer = useRef(false)
  const url = studioArtifactUrl(item.id)
  const mediaError = () => { setFailed(true) }
  const body = text.result?.ok ? text.result.text : undefined
  const documentKind = /\.html?$/i.test(item.title) ? 'html' : /\.(?:md|markdown)$/i.test(item.title) ? 'markdown' : undefined
  const completeDraft = item.kind === 'draft' && text.result?.ok && !text.result.partial

  async function createPublication(): Promise<void> {
    if (!completeDraft || body === undefined || transfer.current) return
    transfer.current = true
    setCreating(true)
    setPublishFailure(undefined)
    try {
      const result = await onPublish(item.title, body)
      if (result !== 'saved') setPublishFailure(result)
    } finally {
      transfer.current = false
      setCreating(false)
    }
  }
  let preview: ReactNode
  if (failed) preview = <p role="status">{t('studioMediaUnavailable')}</p>
  else if (item.mediaType.startsWith('image/')) preview = <img src={url} alt={item.title} onError={mediaError} className={css.previewImage} />
  else if (item.mediaType.startsWith('video/')) preview = <video src={url} controls preload="metadata" aria-label={item.title} onError={mediaError} />
  else if (item.mediaType.startsWith('audio/')) preview = <audio src={url} controls preload="metadata" aria-label={item.title} onError={mediaError} />
  else if (item.mediaType === 'text/plain') preview = text.result?.ok ? <>
    {item.kind === 'draft' ? <EditorialRichText t={t} label={t('studioDraftText')} value={text.result.text} disabled preview />
      : documentKind ? <StudioDocumentPreview t={t} title={item.title} text={text.result.text} kind={documentKind} />
        : <pre className={css.previewText}>{text.result.text}</pre>}
    {text.result.partial && <p className={css.muted}>{t('studioPartialPreview')}</p>}
  </> : <StudioStatus t={t} loading={!text.result} failure={text.result?.reason} retry={text.retry} />
  else preview = <p className={css.muted}>{t('studioDocumentPreview')}</p>
  return <Modal open onClose={() => { if (!creating) onClose() }} title={item.title} closeLabel={t('close')}
    className={css.wideDialog ?? ''} contentClassName={css.scrollDialog ?? ''}
    footer={<div className={css.actions}>
      <a className={css.download} href={studioArtifactUrl(item.id, true)} download>{t('studioDownload')}</a>
      {item.kind === 'draft' && <Button variant="outline" disabled={creating} onClick={onEdit}>{t('studioEditDraft')}</Button>}
      {item.kind === 'draft' && body !== undefined && <Button variant="outline" disabled={creating} onClick={() => { onDraft(body) }}>
        {t('studioContinue')}
      </Button>}
      {completeDraft && <Button variant="primary" disabled={creating} onClick={() => { void createPublication() }}>
        {t(creating ? 'studioSaving' : 'studioStartPublication')}
      </Button>}
    </div>}>
    <div className={css.preview}>{preview}</div>
    {publishFailure && <p role="alert">{t(publishFailure === 'invalid' ? 'studioPublicationTooLarge' : 'studioPublicationFailed')}</p>}
  </Modal>
}

/** Browse the content vault, manage projects, and preview local drafts and files.
 * @param props - Localized copy, optional dashboard selection, and DSH draft navigation.
 * @returns The native content library.
 */
export function ContentLibrary({ t, initialProject, onDraft, onPublish }: StudioProps & {
  readonly initialProject?: StudioProjectId | undefined
}): ReactNode {
  const studio = useStudio()
  const { snapshot, pending, failure } = studio
  const [projectId, selectProject] = useState(initialProject)
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<LibraryDialog>()
  const fileInput = useRef<HTMLInputElement>(null)
  const uploadHint = useId()
  const needle = search.trim().toLocaleLowerCase()
  const projects = snapshot?.projects.filter(entry => `${entry.title} ${entry.description}`.toLocaleLowerCase().includes(needle)) ?? []
  const project = projects.find(entry => entry.id === projectId) ?? projects[0]
  const artifacts = snapshot?.artifacts.filter(entry => entry.projectId === project?.id) ?? []

  function open(next: LibraryDialog): void {
    studio.clearFailure()
    setDialog(next)
  }

  function close(): void {
    if (!pending) {
      setDialog(undefined)
      studio.clearFailure()
    }
  }

  async function save(action: StudioAction): Promise<void> {
    const result = await studio.execute(signal => changeStudio(action, signal))
    if (!result) return
    if (result.projectId) selectProject(result.projectId)
    if (action.action === 'save-project') setSearch('')
    setDialog(undefined)
  }

  function launch(selected: StudioProject, text?: { readonly title: string; readonly body: string }): void {
    const request = text ? t('studioDraftRequest') : t('studioProjectRequest')
    const context = [t('studioProjectContext', { title: selected.title }), selected.description].filter(Boolean).join('\n')
    const saved = text ? `${t('studioDraftContext', { title: text.title })}\n${text.body}` : undefined
    onDraft([request, context, saved].filter(Boolean).join('\n\n'))
  }

  return <section className={css.page}>
    <header className={css.heading}>
      <div>
        <h2>{t('studioLibrary')}</h2>
        <p>{t('studioLibraryBody')}</p>
      </div>
      <Button variant="primary" disabled={pending} onClick={() => { open({ view: 'project' }) }}>{t('studioNewProject')}</Button>
    </header>
    {!dialog && <StudioStatus t={t} failure={failure} loading={pending && !snapshot} retry={studio.refresh} />}
    {snapshot && (snapshot.projects.length ? <div className={css.libraryLayout}>
      <div className={css.listPane}>
        <h3>{t('studioProjects')}</h3>
        <Input value={search} type="search" aria-label={t('studioFindProject')} placeholder={t('studioFindProject')}
          onChange={event => { setSearch(event.currentTarget.value) }} />
        <ul className={css.itemList}>
          {projects.map(entry => <li key={entry.id}>
            <button type="button" className={css.selectRow} aria-pressed={entry.id === project?.id}
              onClick={() => { selectProject(entry.id) }}>
              <span>{entry.title}</span>
              <time dateTime={new Date(entry.updatedAt).toISOString()}>{draftTime.format(entry.updatedAt)}</time>
            </button>
          </li>)}
        </ul>
        {projects.length === 0 && <p className={css.muted}>{t('studioNoProjectsFound')}</p>}
      </div>
      {project && <div className={css.details}>
        <div className={css.heading}>
          <div>
            <h3>{project.title}</h3>
            {project.description && <p className={css.multiline}>{project.description}</p>}
          </div>
          <div className={css.actions}>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => { launch(project) }}>{t('studioContinue')}</Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => { open({ view: 'project', item: project }) }}>{t('edit')}</Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => {
              open({ view: 'delete', target: { action: { action: 'delete-project', id: project.id }, title: project.title } })
            }}>{t('remove')}</Button>
          </div>
        </div>
        <div className={css.section}>
          <div className={css.heading}>
            <h3>{t('studioArtifacts')}</h3>
            <div className={css.actions}>
              <Button size="sm" variant="primary" disabled={pending} onClick={() => { open({ view: 'draft', project }) }}>{t('studioNewDraft')}</Button>
              <Button size="sm" variant="outline" disabled={pending} aria-describedby={uploadHint}
                onClick={() => { fileInput.current?.click() }}>{t('studioUpload')}</Button>
            </div>
          </div>
          <input ref={fileInput} type="file" accept={acceptedFiles} hidden onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void studio.execute(signal => uploadStudioAsset(project.id, file, signal))
          }} />
          <p id={uploadHint} className={css.muted}>{t('studioUploadHint', { limit: uploadLimit, videoLimit })}</p>
          {pending && !dialog && <p role="status" className={css.muted}>{t('studioSaving')}</p>}
          {artifacts.length ? <ul className={css.itemList}>
            {artifacts.map(item => <li key={item.id} className={css.artifact}>
              <div>
                <h4>{item.kind === 'draft'
                  ? <button type="button" className={css.draftTitle} disabled={pending} onClick={() => {
                    open({ view: 'draft', project, item })
                  }}>{item.title}</button>
                  : item.title}</h4>
                <p className={css.fileMeta}>
                  {t(item.kind === 'draft' ? 'studioDraftKind' : 'studioAssetKind')}
                  <time dateTime={new Date(item.updatedAt).toISOString()}>{draftTime.format(item.updatedAt)}</time>
                </p>
              </div>
              <div className={css.actions}>
                <Button size="sm" variant={item.kind === 'draft' ? 'ghost' : 'outline'} disabled={pending}
                  onClick={() => { open({ view: 'preview', project, item }) }}>{t('studioPreview')}</Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => {
                  open({ view: 'delete', target: { action: { action: 'delete-artifact', id: item.id }, title: item.title } })
                }}>{t('remove')}</Button>
              </div>
            </li>)}
          </ul> : <p className={css.muted}>{t('studioNoArtifacts')}</p>}
        </div>
      </div>}
    </div> : <p className={css.empty}>{t('studioNoProjects')}</p>)}
    {dialog?.view === 'project' && <Modal open onClose={close} title={t(dialog.item ? 'studioEditProject' : 'studioNewProject')}
      closeLabel={t('close')}>
      <EditorForm t={t} busy={pending} failure={failure} onClose={close} onSave={form => {
        void save({ action: 'save-project', title: editValue(form, 'title'), description: editValue(form, 'description'),
          ...(dialog.item && { id: dialog.item.id }) })
      }}>
        <label className={css.field}>
          <span>{t('studioProjectName')}</span>
          <Input name="title" required maxLength={STUDIO_TITLE_LENGTH} defaultValue={dialog.item?.title} />
        </label>
        <label className={css.field}>
          <span>{t('studioProjectDescription')}</span>
          <textarea name="description" rows={4} maxLength={STUDIO_FIELD_LENGTH} defaultValue={dialog.item?.description} />
        </label>
      </EditorForm>
    </Modal>}
    {dialog?.view === 'draft' && <DraftEditor key={dialog.item?.id ?? dialog.project.id} t={t} item={dialog.item}
      images={snapshot?.artifacts.filter(item => item.projectId === dialog.project.id && item.kind === 'asset' && item.mediaType.startsWith('image/')) ?? []}
      busy={pending} failure={failure} onClose={close} onSave={form => {
        void save({ action: 'save-draft', projectId: dialog.project.id, title: editValue(form, 'title'), text: editValue(form, 'text'),
          ...(dialog.item && { id: dialog.item.id }) })
      }} />}
    {dialog?.view === 'preview' && <FilePreview key={dialog.item.id} t={t} item={dialog.item} onClose={close}
      onEdit={() => { open({ view: 'draft', project: dialog.project, item: dialog.item }) }}
      onDraft={body => { close(); launch(dialog.project, { title: dialog.item.title, body }) }} onPublish={onPublish} />}
    {dialog?.view === 'delete' && <DeleteDialog t={t} target={dialog.target} pending={pending} failure={failure} onClose={close}
      onDelete={action => { void save(action) }} />}
  </section>
}
