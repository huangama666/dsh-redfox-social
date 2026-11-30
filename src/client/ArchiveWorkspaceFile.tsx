/** Save a previewed DSH workspace file in a selected content-library project. */
import { Button, Input, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { STUDIO_TITLE_LENGTH, studioAssetTypes, type StudioProject, type StudioProjectId, type StudioResult } from '../studio-contract.ts'
import type { CopyKey } from './locales.ts'
import { changeStudio, getStudio } from './studio-api.ts'
import { studioFailureLabels } from './studio-locales.ts'
import css from './StudioPages.module.css'

/** A versioned, bounded Host transfer using the Session's file permissions. */
export type ArchiveWorkspaceFileInjected = {
  readonly archiveSource: (session: SessionId, path: string, projectId: StudioProjectId, signal: AbortSignal) => Promise<StudioResult>
}

type Locale = PropsLocale<'redfox-social'>
type ArchiveProps = PropsRuntime<'sidebar.right.tab.document.actions'> & Locale & InjectFace<ArchiveWorkspaceFileInjected>

/** Offer a content-library action for supported files in DSH's document preview.
 * @param props - Authorized Session file address, locale, and bounded file reader.
 * @returns The file action and its project picker.
 */
export function ArchiveWorkspaceFile({ absolutePath, sessionId, archiveSource, t }: ArchiveProps): ReactNode {
  const [openedPath, setOpenedPath] = useState<string>()
  const name = absolutePath.split(/[\\/]/u).at(-1) ?? ''
  const extension = name.slice(name.lastIndexOf('.')).toLowerCase()
  if (!name || name.length > STUDIO_TITLE_LENGTH || !Object.hasOwn(studioAssetTypes, extension)) return null
  return <>
    <Button size="sm" variant="ghost" onClick={() => { setOpenedPath(absolutePath) }}>{t('studioArchiveFile')}</Button>
    {openedPath === absolutePath && <ProjectPicker key={absolutePath} t={t} name={name}
      archive={(projectId, signal) => archiveSource(sessionId, absolutePath, projectId, signal)}
      onClose={() => { setOpenedPath(undefined) }} />}
  </>
}

function ProjectPicker({ t, name, archive, onClose }: Locale & {
  readonly name: string
  readonly archive: (projectId: StudioProjectId, signal: AbortSignal) => Promise<StudioResult>
  readonly onClose: () => void
}): ReactNode {
  const [projects, setProjects] = useState<readonly StudioProject[]>()
  const [projectId, setProjectId] = useState<StudioProjectId | ''>('')
  const [title, setTitle] = useState('')
  const [failure, setFailure] = useState<CopyKey>()
  const [working, setWorking] = useState(false)
  const [saved, setSaved] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const active = useRef<AbortController>()

  useEffect(() => {
    const controller = new AbortController()
    void getStudio(controller.signal).then(result => {
      if (controller.signal.aborted) return
      if (!result.ok) {
        setFailure(studioFailureLabels[result.reason])
        return
      }
      setProjects(result.snapshot.projects)
      setProjectId(result.snapshot.projects[0]?.id ?? '')
    })
    return () => { controller.abort() }
  }, [attempt])
  useEffect(() => () => { active.current?.abort(); active.current = undefined }, [])

  const ready = projects !== undefined && (!!projectId || !!title.trim())

  async function save(): Promise<void> {
    if (!ready || active.current || saved) return
    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    setWorking(true)
    setFailure(undefined)
    try {
      let destination = projectId
      if (!destination) {
        const created = await changeStudio({ action: 'save-project', title: title.trim(), description: '' }, signal)
        if (signal.aborted) return
        if (!created.ok || !created.projectId) {
          setFailure(created.ok ? 'studioStorage' : studioFailureLabels[created.reason])
          return
        }
        destination = created.projectId
        setProjects(created.snapshot.projects)
        setProjectId(destination)
      }
      const result = await archive(destination, signal)
      if (signal.aborted) return
      if (result.ok) setSaved(true)
      else setFailure(result.reason === 'notFound' ? 'studioArchiveReadFailed' : studioFailureLabels[result.reason])
    } finally {
      if (active.current === controller) {
        active.current = undefined
        setWorking(false)
      }
    }
  }

  function close(): void {
    if (!active.current) onClose()
  }

  return <Modal open onClose={close} title={t('studioArchiveFile')} closeLabel={t('close')} description={name}
    footer={<div className={css.actions}>
      <Button variant="ghost" onClick={close} disabled={working}>{t('close')}</Button>
      {working && <Button variant="outline" onClick={() => { active.current?.abort() }}>{t('studioArchiveStop')}</Button>}
      {!saved && projects !== undefined && <Button variant="primary" disabled={working || !ready}
        onClick={() => { void save() }}>{t(working ? 'studioSaving' : 'save')}</Button>}
    </div>}>
    {saved ? <p role="status">{t('studioArchiveSaved')}</p> : <div className={css.fields}>
      {failure && <p className={css.notice} role="alert">{t(failure)}</p>}
      {projects === undefined ? failure
        ? <Button size="sm" variant="outline" onClick={() => { setFailure(undefined); setAttempt(value => value + 1) }}>
          {t('refreshSaved')}
        </Button>
        : <p role="status" className={css.muted}>{t('studioLoading')}</p>
        : <>
          <label className={css.field}><span>{t('studioArchiveProject')}</span>
            <select className={css.projectSelect} disabled={working} value={projectId} onChange={event => {
              const value = projects.find(item => item.id === event.currentTarget.value)?.id
              setProjectId(value ?? '')
            }}>
              {projects.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              <option value="">{t('studioNewProject')}</option>
            </select>
          </label>
          {!projectId && <label className={css.field}><span>{t('studioProjectName')}</span>
            <Input maxLength={STUDIO_TITLE_LENGTH} value={title} disabled={working}
              onChange={event => { setTitle(event.currentTarget.value) }} />
          </label>}
        </>}
    </div>}
  </Modal>
}
