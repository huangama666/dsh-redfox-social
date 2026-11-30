/** Native workbench pages for ideas and publication. */
import { Button, Input, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  editorialLimits, ideaStages, readIdeaFields, type EditorialFailure,
  type EditorialIdea, type EditorialPlatform, type EditorialPost, type EditorialResult, type EditorialSnapshot,
  type IdeaFields, type IdeaStage,
} from '../editorial-contract.ts'
import type { SocialAccount } from '../wire.ts'
import { changeEditorial, getEditorial, type EditorialAction } from './editorial-api.ts'
import { EditorialPublish } from './EditorialPublish.tsx'
import { cacheWorkingDraft, createPostDraft, restoreWorkingDraft, type PostDraft } from './editorial-draft-recovery.ts'
import type { CopyKey } from './locales.ts'
import css from './EditorialPages.module.css'

/** Editorial navigation keys owned by the surrounding workbench. */
export type EditorialView = 'ideas' | 'publish'

type Translate = PropsLocale<'redfox-social'>['t']
type SaveResult = Extract<EditorialResult, { ok: true }>
type Save = (action: EditorialAction) => Promise<SaveResult | undefined>
type IdeaDraft = { readonly stored?: EditorialIdea; readonly fields: IdeaFields }
type RemoveTarget = { readonly kind: 'idea' | 'post'; readonly id: string; readonly revision: number }

const ideaLabels: Record<IdeaStage, CopyKey> = {
  inbox: 'editorialInbox', research: 'editorialResearch', ready: 'editorialReady', archived: 'editorialArchived',
}
const viewCopy: Record<EditorialView, readonly [CopyKey, CopyKey]> = {
  ideas: ['editorialIdeas', 'editorialIdeaIntro'],
  publish: ['editorialPublish', 'editorialPublishIntro'],
}
const failureCopy: Record<EditorialFailure, CopyKey> = {
  conflict: 'editorialConflict', invalid: 'editorialInvalid', storage: 'editorialStorage',
  offline: 'editorialOffline', session: 'editorialSession',
}
const ideaFilter = (idea: EditorialIdea, query: string): boolean =>
  [idea.title, idea.notes, idea.sourceUrl].some(field => field.toLocaleLowerCase().includes(query))

/** Render saved ideas or the platform publication editor.
 * @param props - Selected page, profile data, and the creator-center handoff.
 * @returns The active editorial page with its editing controls.
 */
export function EditorialPages(props: {
  readonly view: EditorialView
  readonly accounts: readonly SocialAccount[]
  readonly snapshot: EditorialSnapshot | undefined
  readonly initialPost?: EditorialPost
  readonly onSnapshot: (snapshot: EditorialSnapshot) => void
  readonly onViewChange: (view: EditorialView) => void
  readonly t: Translate
  readonly creatorUrls?: Readonly<Partial<Record<EditorialPlatform, string>>>
  readonly onAccounts?: () => void
}): ReactNode {
  const { view, accounts, onSnapshot, onViewChange, t, creatorUrls } = props
  const [loaded, setLoaded] = useState<EditorialSnapshot | undefined>(props.snapshot)
  const [clock, setClock] = useState(Date.now)
  const ideaFormId = useId()
  const [query, setQuery] = useState('')
  const [idea, setIdea] = useState<IdeaDraft>()
  const [post, setPost] = useState<PostDraft | undefined>(() => props.initialPost ? createPostDraft(props.initialPost) : undefined)
  const [platform, setPlatform] = useState<EditorialPlatform | undefined>(() => props.initialPost?.variants[0]?.platform)
  const [deleting, setDeleting] = useState<RemoveTarget>()
  const [failure, setFailure] = useState<EditorialFailure>()
  const [busy, setBusy] = useState(false)
  const [recoveryNotice, setRecoveryNotice] = useState<'edits' | 'copy'>()
  const [cacheFailed, setCacheFailed] = useState(false)
  const pending = useRef<AbortController>()
  const draftScope = useRef<string>()
  const openedExplicitly = useRef(props.initialPost !== undefined)
  const snapshot = props.snapshot ?? loaded

  useLayoutEffect(() => {
    const scope = snapshot?.draftStorageScope
    if (!snapshot || !scope || view !== 'publish') return
    if (draftScope.current !== scope) {
      const switched = draftScope.current !== undefined
      draftScope.current = scope
      if (switched || (!openedExplicitly.current && !post)) {
        const recovered = restoreWorkingDraft(scope, snapshot)
        setPost(recovered?.draft)
        setPlatform(recovered?.platform)
        setRecoveryNotice(recovered?.kind === 'edits' || recovered?.kind === 'copy' ? recovered.kind : undefined)
        setCacheFailed(false)
        if (switched || recovered) return
      }
    }
    if (post) setCacheFailed(!cacheWorkingDraft(scope, post, platform))
  }, [snapshot, view, post, platform])

  useEffect(() => {
    const timer = window.setInterval(() => { setClock(Date.now()) }, 60_000)
    return () => { window.clearInterval(timer); pending.current?.abort(); pending.current = undefined }
  }, [])

  function accept(snapshot: EditorialSnapshot): void {
    setLoaded(snapshot)
    onSnapshot(snapshot)
  }

  async function refresh(publishedId?: EditorialPost['id']): Promise<void> {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    try {
      const result = await getEditorial(controller.signal)
      if (controller.signal.aborted) return
      if (result.ok) {
        accept(result.snapshot)
        if (publishedId) {
          const published = result.snapshot.posts.find(item => item.id === publishedId)
          if (published) setPost(current => current?.stored?.id === publishedId ? createPostDraft(published) : current)
        }
        setFailure(undefined)
      } else setFailure(result.reason)
    } finally {
      if (pending.current === controller) {
        pending.current = undefined
        setBusy(false)
      }
    }
  }

  useEffect(() => {
    if (!snapshot) void refresh()
    // A failed initial load waits for an explicit refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot === undefined])

  const save: Save = async action => {
    if (pending.current) return undefined
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    try {
      const result = await changeEditorial(controller.signal, action)
      if (controller.signal.aborted) return undefined
      if (result.ok) {
        accept(result.snapshot)
        setFailure(undefined)
        if (action.kind === 'post') setRecoveryNotice(undefined)
        return result
      }
      setFailure(result.reason)
      return undefined
    } finally {
      if (pending.current === controller) {
        pending.current = undefined
        setBusy(false)
      }
    }
  }

  function openPost(value?: EditorialPost, target?: EditorialPlatform, origin?: EditorialIdea): void {
    openedExplicitly.current = true
    setPost(createPostDraft(value, origin))
    setPlatform(target ?? value?.variants[0]?.platform)
    setRecoveryNotice(undefined)
    if (failure === 'invalid') setFailure(undefined)
    if (view !== 'publish') onViewChange('publish')
  }

  function addIdea(stage: IdeaStage = 'inbox'): void {
    setIdea({ fields: { title: '', stage, sourceUrl: '', notes: '' } })
  }

  async function saveIdea(): Promise<void> {
    if (!idea) return
    const fields = readIdeaFields(idea.fields)
    if (!fields) { setFailure('invalid'); return }
    const stored = idea.stored
    if (await save({ kind: 'idea', action: 'save', fields,
      ...(stored && { id: stored.id, revision: stored.revision }) })) setIdea(undefined)
  }

  async function moveIdea(item: EditorialIdea, stage: IdeaStage): Promise<void> {
    if (item.stage === stage) return
    const { id, revision, title, sourceUrl, notes } = item
    await save({ action: 'save', kind: 'idea', id, revision, fields: { title, sourceUrl, notes, stage } })
  }

  async function remove(): Promise<void> {
    if (!deleting || !await save({ action: 'delete', ...deleting })) return
    if (deleting.kind === 'idea') setIdea(undefined)
    if (deleting.kind === 'post' && deleting.id === post?.stored?.id) {
      if (snapshot?.draftStorageScope) cacheWorkingDraft(snapshot.draftStorageScope, undefined, undefined)
      setPost(undefined)
      setPlatform(undefined)
    }
    setDeleting(undefined)
  }

  const [title, subtitle] = viewCopy[view]
  const notice = failure && <div className={css.notice} role="alert">
    <span>{t(failureCopy[failure])}</span>
    {failure !== 'invalid' && <Button size="sm" variant="outline" disabled={busy} onClick={() => { void refresh() }}>
      {t('editorialRetry')}
    </Button>}
  </div>
  const locked = busy || (!!failure && failure !== 'invalid')

  return <section className={css.page} aria-busy={!snapshot && busy}>
    {(view === 'ideas' || !snapshot) && <div className={css.header}>
      <div><h2>{t(title)}</h2>{view === 'ideas' && <p>{t(subtitle)}</p>}</div>
      {snapshot && view === 'ideas' && <Button variant="primary" disabled={busy} onClick={() => {
        addIdea()
      }}>{t('editorialAddIdea')}</Button>}
    </div>}
    {!idea && !deleting && notice}
    {view === 'publish' && recoveryNotice && <p role="status" className={css.notice}>
      {t(recoveryNotice === 'copy' ? 'editorialRecoveryCopy' : 'editorialRecoveryRestored')}</p>}
    {view === 'publish' && cacheFailed && <p role="status" className={css.notice}>{t('editorialRecoveryUnavailable')}</p>}
    {!snapshot && !failure && <p role="status">{t('editorialLoading')}</p>}
    {snapshot && view === 'ideas' && <>
      <Input type="search" aria-label={t('editorialFindIdea')} placeholder={t('editorialFindIdea')} className={css.ideaSearch ?? ''}
        value={query} onChange={change => { setQuery(change.currentTarget.value) }} />
      <div className={css.board}>{ideaStages.map(stage => {
        const ideas = snapshot.ideas.filter(item => item.stage === stage && ideaFilter(item, query.trim().toLocaleLowerCase()))
        return <section className={css.lane} key={stage} onDragOver={change => {
          if (!locked) change.preventDefault()
        }} onDrop={change => {
          change.preventDefault()
          const id = change.dataTransfer.getData('text/redfox-idea')
          const item = snapshot.ideas.find(record => record.id === id)
          if (item && !locked) void moveIdea(item, stage)
        }}>
          <h3>{t(ideaLabels[stage])} <span>{ideas.length}</span></h3>
          {ideas.length === 0 && <p className={css.muted}>{t('editorialEmptyLane')}</p>}
          {ideas.map(item => <article className={css.ideaCard} key={item.id} draggable={!locked}
            onDragStart={change => { change.dataTransfer.setData('text/redfox-idea', item.id) }}>
            <button type="button" className={css.cardTitle} onClick={() => {
              setFailure(undefined)
              setIdea({ stored: item, fields: item })
            }}>{item.title}</button>
            {item.notes && <p>{item.notes}</p>}
            <div className={css.actions}>
              {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">{t('editorialOpenSource')}</a>}
              <Button size="sm" onClick={() => { openPost(undefined, undefined, item) }}>{t('editorialUseIdea')}</Button>
            </div>
            <select className={css.control} aria-label={t('contentStage')} value={stage} disabled={locked}
              onChange={change => {
                const next = ideaStages.find(value => value === change.currentTarget.value)
                if (next) void moveIdea(item, next)
              }}>
              {ideaStages.map(value => <option key={value} value={value}>{t(ideaLabels[value])}</option>)}
            </select>
          </article>)}
        </section>
      })}</div>
    </>}
    {snapshot && view === 'publish' && <EditorialPublish
      t={t} snapshot={snapshot} accounts={accounts} post={post ?? createPostDraft()} platform={platform} clock={clock}
      locked={locked} busy={busy} onPost={setPost} onPlatform={setPlatform}
      onOpen={openPost} onDelete={item => { setDeleting({ kind: 'post', id: item.id, revision: item.revision }) }}
      onPublished={id => { void refresh(id) }}
      save={save} onAccounts={props.onAccounts} {...(creatorUrls && { creatorUrls })}
    />}
    <Modal open={!!idea && !deleting} onClose={() => { if (!busy) { setIdea(undefined); setFailure(undefined) } }}
      title={t(idea?.stored ? 'editorialEditIdea' : 'editorialAddIdea')} closeLabel={t('close')}
      className={css.ideaDialog ?? ''} contentClassName={css.ideaDialogContent ?? ''}
      footer={idea && !deleting && <>
        {idea.stored && <Button variant="ghost" disabled={locked} onClick={() => {
          if (idea.stored) setDeleting({ kind: 'idea', id: idea.stored.id, revision: idea.stored.revision })
        }}>{t('remove')}</Button>}
        <Button variant="outline" disabled={busy} onClick={() => { setIdea(undefined); setFailure(undefined) }}>{t('cancel')}</Button>
        <Button variant="primary" type="submit" form={ideaFormId} disabled={locked}>{t('save')}</Button>
      </>}>
      {idea && <form id={ideaFormId} className={css.form} onSubmit={submit => { submit.preventDefault(); void saveIdea() }}>
        <label>{t('editorialTitle')}<Input data-modal-autofocus required maxLength={editorialLimits.title}
          value={idea.fields.title} onChange={change => { setIdea({ ...idea, fields: { ...idea.fields, title: change.currentTarget.value } }) }} />
        </label>
        <label>{t('contentStage')}<select className={css.control} value={idea.fields.stage} onChange={change => {
          const stage = ideaStages.find(value => value === change.currentTarget.value)
          if (stage) setIdea({ ...idea, fields: { ...idea.fields, stage } })
        }}>{ideaStages.map(stage => <option value={stage} key={stage}>{t(ideaLabels[stage])}</option>)}</select></label>
        <label>{t('editorialSource')}<Input type="url" maxLength={editorialLimits.link} value={idea.fields.sourceUrl}
          onChange={change => { setIdea({ ...idea, fields: { ...idea.fields, sourceUrl: change.currentTarget.value } }) }} />
        </label>
        <label>{t('editorialNotes')}<textarea className={css.control} rows={4} maxLength={editorialLimits.notes}
          value={idea.fields.notes} onChange={change => { setIdea({ ...idea, fields: { ...idea.fields, notes: change.currentTarget.value } }) }} />
        </label>
        {notice}
      </form>}
    </Modal>
    <Modal open={!!deleting} onClose={() => { if (!busy) setDeleting(undefined) }}
      title={t('editorialDelete')} description={t('editorialDeleteDescription')} closeLabel={t('close')} tone="warning">
      {deleting?.kind === 'idea' && <p>{t('editorialDeleteLinked')}</p>}
      {notice}
      <div className={css.actions}>
        <Button disabled={busy} onClick={() => { setDeleting(undefined) }}>{t('close')}</Button>
        <Button variant="primary" disabled={locked} onClick={() => { void remove() }}>{t('remove')}</Button>
      </div>
    </Modal>
  </section>
}
