/** Platform variants, local scheduling, and manual publication handoff. */
import { Button, Checkbox, Input, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  publicationHandoffContent, publicationHandoffPlatforms, directSubmissionDraft, editorialLimits, editorialPlatforms,
  fitsPublicationText, juejinOptionLimits, readPostFields, sameDirectSubmission, platformDraftContent, publicationTextFor, publicationTextLength, publicationTextLimits,
  resolveJuejinArticleOptions, suggestedPublicationTitle, wechatAuthorLimit, wechatDraftKinds, wechatDraftThemes,
  type PublicationHandoffResult, type EditorialPlatform, type EditorialSubmissionBlockedReason,
  type EditorialPost, type EditorialResult, type EditorialSnapshot, type PostFields, type PostVariant, type Publication, type PlatformDraftResult,
} from '../editorial-contract.ts'
import { directPublishPlatforms, domesticMediaComposers, PLATFORM_ARTICLE_MEDIA_LIMIT, supportsWechatDraftMedia,
  type JuejinArticleOptions, type PlatformAccountStatus } from '../platform-account-contract.ts'
import { manualPublicationContent } from '../manual-publication-contract.ts'
import type { StudioArtifactId, StudioResult } from '../studio-contract.ts'
import type { SocialAccount } from '../wire.ts'
import { requestPublicationHandoff, savePlatformDraft, type EditorialAction } from './editorial-api.ts'
import { requestAdaptedPost } from './api.ts'
import { EditorialBatchPublish, type BatchPublicationReport } from './EditorialBatchPublish.tsx'
import { EditorialBatchRewrite, rewritableVersions } from './EditorialBatchRewrite.tsx'
import { EditorialPreflight } from './EditorialPreflight.tsx'
import { EditorialRichText } from './EditorialRichText.tsx'
import { EditorialTopics } from './EditorialTopics.tsx'
import { EditorialManualBoard } from './EditorialManualBoard.tsx'
import { wechatStyle } from '../wechat-style.ts'
import { EditorialMediaList, EditorialMediaPicker, type EditorialMediaIndex } from './EditorialMedia.tsx'
import { EditorialDirectSubmit } from './EditorialDirectSubmit.tsx'
import { EditorialBilibiliReview } from './EditorialBilibiliReview.tsx'
import { EditorialPublicationHistory } from './EditorialPublicationHistory.tsx'
import { createPostDraft, type PostDraft } from './editorial-draft-recovery.ts'
import { editorialAssetWarning, editorialSubmissionRequirements, resolveEditorialComposer } from './editorial-composer-plan.ts'
import { EditorialPlatformWorks } from './EditorialPlatformWorks.tsx'
import { localDateTime } from './editorial-calendar.ts'
import type { CopyKey } from './locales.ts'
import { requestPlatformAccounts } from './platform-accounts-api.ts'
import { publicationFailureReport } from './publication-failure.ts'
import { WechatArticlePreview } from './WechatArticlePreview.tsx'
import { getStudio, studioArtifactUrl } from './studio-api.ts'
import css from './EditorialPages.module.css'

/** Platform labels already used by the surrounding workbench. */
export const platformKeys: Record<EditorialPlatform, CopyKey> = {
  xiaohongshu: 'xhs', douyin: 'douyin', gongzhonghao: 'wechat', shipinhao: 'channels',
  kuaishou: 'kuaishou', bilibili: 'bili', jinritoutiao: 'toutiao', weibo: 'weibo', zhihu: 'zhihu',
  x: 'twitter', juejin: 'platformAccountsJuejin',
}

type Translate = PropsLocale<'redfox-social'>['t']
type Saved = Extract<EditorialResult, { ok: true }>
type Filter = 'all' | 'draft' | 'scheduled' | 'due' | 'submitted' | 'reviewing' | 'rejected' | 'published'
const filters: Record<Filter, CopyKey> = {
  all: 'editorialAllDrafts', draft: 'editorialDraft', scheduled: 'editorialScheduledDrafts', due: 'editorialDueDrafts', submitted: 'editorialSubmitted',
  reviewing: 'editorialReviewing', rejected: 'editorialRejected', published: 'editorialPublishedDrafts',
}

/** Choose display copy for a platform publication state.
 * @param publication - Saved state and timestamp.
 * @param now - Current time in milliseconds.
 * @returns Copy key including the due state of a local schedule.
 */
export function publicationLabel(publication: Publication, now: number): CopyKey {
  switch (publication.state) {
    case 'draft': return 'editorialDraft'
    case 'submitted': return 'editorialSubmitted'
    case 'reviewing': return 'editorialReviewing'
    case 'rejected': return 'editorialRejected'
    case 'published': return 'editorialPublished'
    case 'scheduled': return Date.parse(publication.at) <= now ? 'editorialDue' : 'editorialScheduled'
  }
}

function mediaLinks(value: string): readonly string[] {
  return [...new Set(value.split(/\r?\n/u).map(line => line.trim()).filter(Boolean))]
}

function makeVariant(platform: EditorialPlatform): PostVariant {
  return { platform, title: '', body: '', accountId: '', publication: { state: 'draft' } }
}

function replaces(post: PostDraft, variant: PostVariant): PostDraft {
  const variants = post.variants.some(item => item.platform === variant.platform)
    ? post.variants.map(item => item.platform === variant.platform ? variant : item) : [...post.variants, variant]
  return { ...post, variants }
}

function matches(post: EditorialPost, filter: Filter, now: number): boolean {
  if (filter === 'all' || (filter === 'draft' && !post.variants.length)) return true
  return post.variants.some(({ publication }) => {
    if (filter === 'due') return publication.state === 'scheduled' && Date.parse(publication.at) <= now
    return publication.state === filter
  })
}

function downloadReview(t: Translate, post: PostFields, variant: PostVariant, index: EditorialMediaIndex): void {
  const when = variant.publication.state === 'draft' ? '' : new Date(variant.publication.at).toLocaleString()
  const assetRows = (variant.mediaAssets ?? post.mediaAssets).map(id => {
    const title = index.assets.get(id)?.title
    if (!title) return '- ' + t('editorialMediaMissing')
    const label = title.replace(/[\\\[\]]/gu, match => '\\' + match)
    return '- [' + label + '](<' + studioArtifactUrl(id, true) + '>)'
  })
  const text = [
    '# ' + (variant.title || post.title), '',
    t('contentPlatform') + ' — ' + t(platformKeys[variant.platform]),
    ...(when ? [t(publicationLabel(variant.publication, Date.now())) + ' — ' + when] : []),
    '', variant.body || post.body, '',
    ...(post.media.length ? ['## ' + t('editorialMedia'), ...post.media.map(link => '- ' + link), ''] : []),
    ...(assetRows.length ? ['## ' + t('editorialAttachedMedia'), ...assetRows, ''] : []),
    ...(variant.publication.state === 'published' ? [t('editorialResultLink') + ' — ' + variant.publication.url, ''] : []),
  ].join('\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = t('editorialDefaultDraftName') + '-' + variant.platform + '.md'
  link.click()
  window.setTimeout(() => { URL.revokeObjectURL(url) }, 1000)
}

type PublishProps = {
  readonly t: Translate
  readonly snapshot: EditorialSnapshot
  readonly accounts: readonly SocialAccount[]
  readonly post: PostDraft
  readonly platform: EditorialPlatform | undefined
  readonly clock: number
  readonly locked: boolean
  readonly busy: boolean
  readonly onPost: (post: PostDraft) => void
  readonly onPlatform: (platform: EditorialPlatform | undefined) => void
  readonly onOpen: (post?: EditorialPost, platform?: EditorialPlatform) => void
  readonly onDelete: (post: EditorialPost) => void
  readonly onPublished: (postId: EditorialPost['id']) => void
  readonly onAccounts?: (() => void) | undefined
  readonly save: (action: EditorialAction) => Promise<Saved | undefined>
  readonly creatorUrls?: Readonly<Partial<Record<EditorialPlatform, string>>>
}

type DraftDestination = { readonly post?: EditorialPost; readonly platform?: EditorialPlatform | undefined }
type PlatformPanel = { readonly platform: EditorialPlatform; readonly action: 'edit' | 'publish' }

function versionStatus(post: PostDraft, variant: PostVariant, index: EditorialMediaIndex, clock: number): CopyKey {
  if (variant.publication.state !== 'draft') return publicationLabel(variant.publication, clock)
  if (variant.platformDraft?.state === 'saved') return 'editorialBatchDraftSaved'
  if (variant.platformDraft?.state === 'pending') return 'editorialVersionPending'
  const { title, body, topics } = publicationTextFor(post, variant)
  const assets = variant.mediaAssets ?? post.mediaAssets
  if (!title || !(body || assets.length || post.mediaText.trim())) return 'editorialVersionNeedsContent'
  if (!fitsPublicationText(variant.platform, title, body)) return 'editorialVersionTextIssue'
  if ((variant.platform === 'jinritoutiao' && topics.length > 5) || (variant.platform === 'kuaishou' && topics.length > 4)) {
    return 'editorialVersionTopicIssue'
  }
  const assetIssue = editorialAssetWarning(variant.platform, assets, index)
  if (assetIssue) return assetIssue === 'editorialPreflightLoadingAssets' ? assetIssue : 'editorialVersionNeedsMedia'
  return 'editorialVersionReady'
}

function creatorStatus(account: PlatformAccountStatus | undefined): CopyKey {
  if (account?.state === 'verified') return 'platformAccountsVerified'
  if (account?.state === 'saved' && account.verifiedAt !== undefined) return 'editorialSavedAccount'
  if (account?.state === 'empty' || account?.state === 'signInRequired') return 'platformAccountsSignInRequired'
  return 'editorialAccountNotChecked'
}

/** Render the draft list and the selected post's shared and platform-specific fields.
 * @param props - Latest stored records, editable values, and host callbacks.
 * @returns Publication editor and manual handoff controls.
 */
export function EditorialPublish({
  t, snapshot, accounts, post, platform, clock, locked, busy, onPost, onPlatform, onOpen,
  onDelete, onPublished, onAccounts, save, creatorUrls,
}: PublishProps): ReactNode {
  const [filter, setFilter] = useState<Filter>('all')
  const [activePanel, setActivePanel] = useState<PlatformPanel>()
  const [removeTarget, setRemoveTarget] = useState<EditorialPlatform>()
  const [clearOpen, setClearOpen] = useState(false)
  const [copyStatus, setCopyStatus] = useState<{ platform: EditorialPlatform; label: CopyKey }>()
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [destination, setDestination] = useState<DraftDestination>()
  const [studio, setStudio] = useState<StudioResult>()
  const [assetRequest, setAssetRequest] = useState(0)
  const [selection, setSelection] = useState<'shared' | EditorialPlatform>()
  const [batchPost, setBatchPost] = useState<EditorialPost>()
  const [batchReports, setBatchReports] = useState<{
    readonly id: EditorialPost['id']
    readonly platforms: Partial<Record<EditorialPlatform, BatchPublicationReport>>
  }>()
  const [rewritePost, setRewritePost] = useState<PostDraft>()
  const [reviewPost, setReviewPost] = useState<PostDraft>()
  const [manual, setManual] = useState(false)
  const [manualReviewTarget, setManualReviewTarget] = useState<{
    id: EditorialPost['id']; revision: number; platform: EditorialPlatform
  }>()
  const [saveToutiaoDraft, setSaveToutiaoDraft] = useState(false)
  const [manualApproval, setManualApproval] = useState<{
    readonly postId: EditorialPost['id']
    readonly versions: Partial<Record<EditorialPlatform, string>>
  }>()
  const [creatorStatuses, setCreatorStatuses] = useState<readonly PlatformAccountStatus[]>([])
  const drafts = snapshot.posts.filter(post => matches(post, filter, clock))
  const variant = post.variants.find(item => item.platform === platform) ?? post.variants[0]
  const source = snapshot.ideas.find(idea => idea.id === post.ideaId)
  const automaticAllowed = snapshot.automaticPublishing !== false
  const manualMode = !automaticAllowed || manual
  const currentFields = parsed(post)
  const batchReady = !!post?.stored && currentFields !== undefined
    && JSON.stringify(currentFields) === JSON.stringify(readPostFields(post.stored))
  const savedForReview = post?.stored
  const manualApproved = new Set<EditorialPlatform>()
  if (batchReady && savedForReview && manualApproval?.postId === savedForReview.id) {
    for (const { platform } of savedForReview.variants) {
      const content = manualPublicationContent(savedForReview, platform)
      if (content && manualApproval.versions[platform] === JSON.stringify(content)) manualApproved.add(platform)
    }
  }
  const hasUnsavedWork = !!post && !batchReady && !!(post.stored || post.title.trim() || post.body.trim()
    || post.mediaText.trim() || post.mediaAssets.length || post.topics?.length || post.variants.length)
  const mediaIndex = useMemo<EditorialMediaIndex>(() => ({
    state: studio === undefined ? 'loading' : studio.ok ? 'ready' : 'failed',
    projects: studio?.ok ? studio.snapshot.projects : [],
    assets: new Map(studio?.ok ? studio.snapshot.artifacts.filter(item => item.kind === 'asset'
      && (item.mediaType.startsWith('image/') || item.mediaType.startsWith('video/'))).map(item => [item.id, item]) : []),
  }), [studio])

  useEffect(() => {
    const controller = new AbortController()
    void getStudio(controller.signal).then(result => {
      if (!controller.signal.aborted) setStudio(result)
    })
    return () => controller.abort()
  }, [assetRequest])

  const hasTargets = post.variants.length > 0
  useEffect(() => {
    if (!hasTargets || manualMode) return
    const controller = new AbortController()
    const load = () => { void requestPlatformAccounts(controller.signal).then(result => {
      if (result.ok && !controller.signal.aborted) setCreatorStatuses(result.accounts)
    }) }
    load()
    window.addEventListener('focus', load)
    return () => {
      window.removeEventListener('focus', load)
      controller.abort()
    }
  }, [hasTargets, manualMode])

  function reloadAssets(): void {
    setStudio(undefined)
    setAssetRequest(current => current + 1)
  }

  function selectMedia(scope: 'shared' | EditorialPlatform): void {
    setSelection(current => current === scope ? undefined : scope)
  }

  const mediaLimit = Math.max(0, editorialLimits.media - mediaLinks(post.mediaText).length)
  const selectedVariant = post.variants.find(item => item.platform === selection)

  function applyAssets(ids: readonly StudioArtifactId[]): void {
    if (selection === 'shared') onPost({ ...post, mediaAssets: ids })
    else if (selectedVariant) onPost(replaces(post, { ...selectedVariant, mediaAssets: ids }))
    setSelection(undefined)
  }

  function inheritAssets(item: PostVariant): void {
    const { mediaAssets: _removed, ...inherited } = item
    onPost(replaces(post, inherited))
  }

  async function persist(value: PostDraft): Promise<EditorialPost | undefined> {
    const fields = parsed(value)
    if (!fields) return
    const stored = value.stored
    const result = await save({ action: 'save', kind: 'post', fields,
      ...(stored && { id: stored.id, revision: stored.revision }) })
    const updated = result?.snapshot.posts.find(item => item.id === result.changedId)
    if (updated) onPost(createPostDraft(updated))
    return updated
  }

  async function openBatch(): Promise<void> {
    if (locked || manualMode) return
    const saved = batchReady ? post.stored : await persist(post)
    if (saved) setBatchPost(saved)
  }

  async function prepareManualReview(target: EditorialPlatform): Promise<void> {
    if (locked || !manualMode) return
    const saved = await persist(post)
    if (saved) setManualReviewTarget({ id: saved.id, revision: saved.revision, platform: target })
  }

  async function writeManualVersion(target: EditorialPlatform, update: (variant: PostVariant) => PostVariant | undefined): Promise<boolean> {
    if (!batchReady || locked || !manualMode) return false
    const variant = post.variants.find(item => item.platform === target)
    const updated = variant && update(variant)
    return updated !== undefined && !!await persist(replaces(post, updated))
  }

  function openDraft(target: DraftDestination): void {
    setDestination(undefined)
    setActivePanel(undefined)
    setCopyStatus(undefined)
    setReviewPost(undefined)
    setRewritePost(undefined)
    setManualReviewTarget(undefined)
    onOpen(target.post, target.platform)
  }

  function requestDraft(target: DraftDestination): void {
    setLibraryOpen(false)
    if (target.post && target.post.id === post.stored?.id) {
      if (target.platform) showPlatform(target.platform, 'publish')
    } else if (hasUnsavedWork) setDestination(target)
    else openDraft(target)
  }

  function showPlatform(target: EditorialPlatform, action: PlatformPanel['action']): void {
    onPlatform(target)
    setActivePanel(current => current?.platform === target && current.action === action ? undefined : { platform: target, action })
  }

  function removeVariant(value: EditorialPlatform): void {
    const item = post.variants.find(item => item.platform === value)
    if (!item || item.publication.state !== 'draft' || item.platformDraft) return
    const variants = post.variants.filter(item => item.platform !== value)
    onPost({ ...post, variants })
    if (value === variant?.platform) onPlatform(variants[0]?.platform)
    if (activePanel?.platform === value) setActivePanel(undefined)
  }

  function togglePlatform(value: EditorialPlatform): void {
    const selected = post.variants.find(item => item.platform === value)
    if (!selected) {
      onPost(replaces(post, makeVariant(value)))
      onPlatform(value)
    } else if (selected.publication.state === 'draft' && !selected.platformDraft) {
      if (JSON.stringify(selected) === JSON.stringify(makeVariant(value))) removeVariant(value)
      else setRemoveTarget(value)
    }
  }

  async function copyPlatform(item: PostVariant): Promise<void> {
    const { title, body, topics } = publicationTextFor(post, item)
    const text = [title, body, topics.map(topic => '#' + topic).join(' ')].filter(Boolean).join('\n\n')
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopyStatus({ platform: item.platform, label: 'editorialCopied' })
    } catch (error) {
      if (!(error instanceof Error)) throw error
      setCopyStatus({ platform: item.platform, label: 'editorialCopyFailed' })
    }
  }

  function clearText(): void {
    const { topics: _topics, ...base } = post
    const variants = post.variants.map(item => {
      if (item.publication.state !== 'draft' || item.platformDraft) return item
      const { topics: _topics, ...fields } = item
      return { ...fields, title: '', body: '' }
    })
    onPost({ ...base, title: '', body: '', variants })
    setClearOpen(false)
  }

  function renderPlatformEditor(item: PostVariant, panel: PlatformPanel['action']): ReactNode {
    return <VariantEditor key={(post.stored?.id ?? 'new') + ':' + item.platform + ':' + (post.stored?.revision ?? 0)}
      t={t} post={post} variant={item} accounts={accounts} clock={clock} locked={locked} busy={busy} persist={async draft => !!await persist(draft)}
      panel={panel} mediaIndex={mediaIndex} creator={creatorStatuses.find(account => account.platform === item.platform)} onAccounts={onAccounts}
      onChooseAssets={() => { selectMedia(item.platform) }} onInheritAssets={() => { inheritAssets(item) }} onPublished={onPublished}
      onReloadAssets={reloadAssets} onAssetSnapshot={snapshot => { setStudio({ ok: true, snapshot }) }}
      onEdit={value => { onPost(replaces(post, value)) }}
      {...(creatorUrls?.[item.platform] && { creatorUrl: creatorUrls[item.platform] })} />
  }

  const draftRecords = <div className={css.form}>
    <select className={`${css.control} ${css.fitAction}`} aria-label={t('editorialFilterDrafts')} value={filter} onChange={change => {
      const value = Object.keys(filters).find(value => value === change.currentTarget.value) as Filter | undefined
      if (value) setFilter(value)
    }}>
      {Object.entries(filters).map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}
    </select>
    {drafts.length === 0 && <p className={css.muted}>{t(snapshot.posts.length ? 'editorialNoDraftMatches' : 'editorialNoDrafts')}</p>}
    <ul className={css.drafts}>{drafts.map(item => {
      const target = filter === 'all' ? item.variants[0] : item.variants.find(({ publication }) =>
        filter === 'due' ? publication.state === 'scheduled' && Date.parse(publication.at) <= clock : publication.state === filter)
      const current = item.id === post?.stored?.id
      return <li key={item.id}>
        <button type="button" disabled={busy} className={css.recordButton}
          aria-current={current || undefined} onClick={() => {
            requestDraft({ post: item, platform: target?.platform })
          }}>
          <strong>{item.title}</strong>
          <span className={css.recordStates}>{item.variants.length ? item.variants.map(itemVersion =>
            <small key={itemVersion.platform}>{t(platformKeys[itemVersion.platform])} · {t(publicationLabel(itemVersion.publication, clock))}</small>,
          ) : <small>{t('editorialDraft')}</small>}</span>
        </button>
      </li>
    })}</ul>
  </div>

  return <div className={css.publishLayout}>
    <div className={css.modeBar}>
      <div className={css.modeChoices} role="group" aria-label={t('editorialPublicationMode')}>
        <Button size="sm" variant={!manualMode ? 'outline' : 'ghost'} aria-pressed={!manualMode} disabled={!automaticAllowed || busy}
          onClick={() => { setManual(false); setActivePanel(undefined); setManualReviewTarget(undefined) }}>{t('editorialAutomaticMode')}</Button>
        <Button size="sm" variant={manualMode ? 'outline' : 'ghost'} aria-pressed={manualMode} disabled={busy}
          onClick={() => { setManual(true); setActivePanel(undefined) }}>{t('editorialManualMode')}</Button>
      </div>
      {!automaticAllowed && <small className={css.muted}>{t('editorialManualOnly')}</small>}
      <div className={css.actions}>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => { setLibraryOpen(true) }}>{t('editorialDraftLibrary')}</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => { requestDraft({}) }}>{t('editorialAddDraft')}</Button>
      </div>
    </div>
    <div className={css.publishColumns}>
      <section className={css.masterColumn} aria-label={t('editorialSharedDraft')}>
        <div className={css.header}><div>
          <h2>{t('editorialPublish')}</h2>
          <p>{t(manualMode ? 'editorialManualCenterIntro' : 'editorialPublishIntro')}</p>
        </div></div>
        {source && <p className={css.muted}>{t('editorialOrigin')} · {source.title}</p>}
        <form className={css.form} onSubmit={submit => { submit.preventDefault(); void persist(post) }}>
          <label>{t('editorialTitle')}<Input maxLength={editorialLimits.title} value={post.title} disabled={busy}
            placeholder={t('editorialTitleFallback')}
            onChange={change => { onPost({ ...post, title: change.currentTarget.value }) }} /></label>
          <div className={css.form}>
            <span>{t('editorialBody')}</span>
            <EditorialRichText key={post.stored?.id ?? 'new'} t={t} label={t('editorialBody')} value={post.body} disabled={busy}
              imagePicker={{
                index: mediaIndex, attached: post.mediaAssets, limit: mediaLimit, onRetry: reloadAssets,
                onSnapshot: snapshot => { setStudio({ ok: true, snapshot }) },
                onInsert: (body, id) => { onPost({ ...post, body, mediaAssets: [...new Set([...post.mediaAssets, id])] }) },
              }}
              onChange={body => { onPost({ ...post, body }) }} />
          </div>
          <EditorialTopics t={t} topics={post.topics ?? []} disabled={busy} onChange={topics => { onPost({ ...post, topics }) }} />
          <div className={css.form}>
            <span>{t('editorialChoosePlatform')}</span>
            <div className={css.platformOptions} role="group" aria-label={t('editorialChoosePlatform')}>
              {editorialPlatforms.map(value => {
                const item = post.variants.find(candidate => candidate.platform === value)
                return <Button key={value} type="button" size="sm" variant={item ? 'outline' : 'ghost'} aria-pressed={!!item}
                  disabled={busy || !!item && (item.publication.state !== 'draft' || !!item.platformDraft)}
                  onClick={() => { togglePlatform(value) }}>{t(platformKeys[value])}</Button>
              })}
            </div>
            {!manualMode && post.variants.some(item => item.platform === 'jinritoutiao' && !item.platformDraft
              && (item.publication.state === 'draft' || item.publication.state === 'scheduled')) &&
              <Checkbox checked={saveToutiaoDraft} disabled={busy} label={t('editorialToutiaoSaveDraft')}
                onChange={setSaveToutiaoDraft} />}
          </div>
          <div className={css.form}>
            <div className={css.sectionHeader}>
              <span>{t('editorialAttachedMedia')} · {t('editorialAssetCount', { count: post.mediaAssets.length })}</span>
              <Button type="button" size="sm" variant="outline" aria-expanded={selection === 'shared'} disabled={busy}
                onClick={() => { selectMedia('shared') }}>
                {t(selection === 'shared' ? 'editorialHideAssets' : 'editorialChooseAssets')}
              </Button>
            </div>
            <EditorialMediaList t={t} ids={post.mediaAssets} index={mediaIndex} disabled={busy} preview
              onRemove={id => { onPost({ ...post, mediaAssets: post.mediaAssets.filter(value => value !== id) }) }} />
            {selection === 'shared' && <EditorialMediaPicker t={t} index={mediaIndex} onApply={applyAssets} inline
              selected={post.mediaAssets} limit={mediaLimit} onClose={() => { setSelection(undefined) }} onRetry={reloadAssets}
              onSnapshot={snapshot => { setStudio({ ok: true, snapshot }) }} />}
          </div>
          <details className={css.publishDisclosure}>
            <summary>{t('editorialMedia')}{post.mediaText.trim() && ` (${mediaLinks(post.mediaText).length})`}</summary>
            <div className={css.form}>
              <label>{t('editorialMediaHint')}
                <textarea className={css.control} rows={3} maxLength={(editorialLimits.link + 1) * editorialLimits.media}
                  value={post.mediaText} disabled={busy} onChange={change => { onPost({ ...post, mediaText: change.currentTarget.value }) }} />
              </label>
            </div>
          </details>
          {!currentFields && (post.title.trim() || post.body.trim()) && <p className={css.notice}>{t('editorialInvalid')}</p>}
          <div className={css.actions}>
            <Button type="button" size="sm" variant={manualMode ? 'primary' : 'outline'} disabled={locked || !post.body.trim()
              || post.body.length > editorialLimits.body || post.title.length > editorialLimits.title || !rewritableVersions(post).length}
              aria-expanded={!!rewritePost}
              onClick={() => { setRewritePost(rewritePost ? undefined : post) }}>{t('editorialBatchRewrite')}</Button>
            <Button type="button" size="sm" variant="outline" disabled={locked || !(post.title.trim() || post.body.trim()
              || post.variants.some(item => item.title.trim() || item.body.trim()))}
              aria-expanded={!!reviewPost}
              onClick={() => { setReviewPost(reviewPost ? undefined : post) }}>{t('editorialRunPreflight')}</Button>
            <Button type="submit" size="sm" variant="outline" disabled={locked || !currentFields || batchReady}>{t('editorialSaveDraft')}</Button>
            {!manualMode && <Button type="button" size="sm" variant="primary"
              disabled={locked || !currentFields || !post.variants.some(item => item.publication.state === 'draft' || item.publication.state === 'scheduled')}
              onClick={() => { void openBatch() }}>{t('editorialBatchReview')}</Button>}
            <Button type="button" size="sm" variant="ghost" disabled={locked || !(post.title || post.body || post.topics?.length
              || post.variants.some(item => item.publication.state === 'draft' && !item.platformDraft && (item.title || item.body || item.topics?.length)))}
              onClick={() => { setClearOpen(true) }}>{t('editorialClearCopy')}</Button>
          </div>
          <small role="status">{t(busy ? 'editorialSaving' : batchReady ? 'editorialSaved' : hasUnsavedWork ? 'editorialUnsaved' : 'editorialDraft')}</small>
        </form>
        {reviewPost && <EditorialPreflight t={t} post={reviewPost} current={reviewPost === post && !locked}
          platform={variant?.platform} media={mediaIndex} nameOf={value => t(platformKeys[value])} onClose={() => { setReviewPost(undefined) }} />}
        {rewritePost && <EditorialBatchRewrite t={t} post={rewritePost} current={rewritePost === post && !locked}
          nameOf={platform => t(platformKeys[platform])} onClose={() => { setRewritePost(undefined) }}
          onApply={versions => {
            if (rewritePost !== post || locked) return
            const newBodies = new Map(versions.map(({ platform, body }) => [platform, body]))
            onPost({ ...post, variants: post.variants.map(item => {
              const body = newBodies.get(item.platform)
              return body === undefined ? item : { ...item, body }
            }) })
            setRewritePost(undefined)
          }} />}
        {post.stored && <EditorialPublicationHistory t={t} postId={post.stored.id} revision={post.stored.revision}
          nameOf={value => t(platformKeys[value])} />}
      </section>
      <section className={css.previewColumn} aria-label={t('editorialVersionStage')}>
        {post.variants.length === 0 ? <p className={css.emptyPreview}>{t('editorialNoVersions')}</p>
          : manualMode ? <EditorialManualBoard key={savedForReview?.id ?? 'new'} t={t} draft={post} post={savedForReview} media={mediaIndex}
            disabled={locked || !batchReady} editDisabled={locked} approved={manualApproved} nameOf={value => t(platformKeys[value])}
            canPrepareReview={!locked && !!currentFields && !batchReady}
            requestedReview={manualReviewTarget?.id === savedForReview?.id && manualReviewTarget?.revision === savedForReview?.revision
              ? manualReviewTarget?.platform : undefined}
            onPrepareReview={target => { void prepareManualReview(target) }}
            onCloseReview={() => { setManualReviewTarget(undefined) }}
            renderPreview={item => <PublicationPreview t={t} post={post} variant={item} media={mediaIndex} />}
            renderEditor={item => renderPlatformEditor(item, 'edit')}
            onRecord={(target, url) => manualApproved.has(target) ? writeManualVersion(target, item => ({
              ...item, publication: { state: 'published', url,
                at: item.publication.state === 'published' ? item.publication.at : new Date().toISOString() },
            })) : Promise.resolve(false)}
            onReview={(target, approved) => {
              if (!savedForReview) return
              setManualApproval(current => {
                const versions = current?.postId === savedForReview.id ? { ...current.versions } : {}
                if (approved) versions[target] = JSON.stringify(manualPublicationContent(savedForReview, target))
                else delete versions[target]
                return { postId: savedForReview.id, versions }
              })
            }} />
          : post.variants.map(item => {
            const creator = creatorStatuses.find(account => account.platform === item.platform)
            const report = batchReports?.id === post.stored?.id ? batchReports?.platforms[item.platform] : undefined
            const active = activePanel?.platform === item.platform ? activePanel.action : undefined
            const preview = publicationTextFor(post, item)
            const limits = publicationTextLimits[item.platform]
            const max = limits?.combined ?? limits?.body
            const length = limits?.combined === undefined ? Array.from(preview.body).length : publicationTextLength(preview.title, preview.body)
            return <article key={item.platform} className={css.platformPreview}>
              <header className={css.platformPreviewHeader}>
                <div className={css.platformPreviewStatus}>
                  <h3>{t(platformKeys[item.platform])}</h3>
                  <small>{t(creatorStatus(creator))}</small>
                  <small>{t(versionStatus(post, item, mediaIndex, clock))}</small>
                </div>
                <small className={css.characterCount} data-over={!fitsPublicationText(item.platform, preview.title, preview.body)}>
                  {max === undefined ? t('editorialPreviewCount', { count: length }) : `${length}/${max}`}
                </small>
              </header>
              <PublicationPreview t={t} post={post} variant={item} media={mediaIndex} />
              {report && <div className={css.previewResult} role="status">
                <span>{t(report.label, report.code === undefined ? undefined : { code: report.code })}</span>
                {report.id && <small>{report.id}</small>}
                {report.url && <a href={report.url} target="_blank" rel="noreferrer">{t('editorialResultLink')}</a>}
              </div>}
              <footer className={css.platformPreviewFooter}>
                <Button size="sm" variant="ghost" aria-expanded={active === 'edit'}
                  onClick={() => { showPlatform(item.platform, 'edit') }}>{t(active === 'edit' ? 'editorialDoneVersion' : 'manualEditVersion')}</Button>
                <Button size="sm" variant="ghost" disabled={!preview.title && !preview.body}
                  onClick={() => { void copyPlatform(item) }}>{t('editorialCopy')}</Button>
                <Button size="sm" variant="outline" aria-expanded={active === 'publish'}
                  onClick={() => { showPlatform(item.platform, 'publish') }}>{t('editorialNextReview')}</Button>
                {copyStatus?.platform === item.platform && <small className={css.muted} role="status">{t(copyStatus.label)}</small>}
              </footer>
              {active && renderPlatformEditor(item, active)}
            </article>
          })}
      </section>
    </div>
      <Modal open={libraryOpen} onClose={() => { setLibraryOpen(false) }} title={t('editorialDraftLibrary')}
        closeLabel={t('close')} className={css.batchModal ?? ''} contentClassName={css.batchModalContent ?? ''}>
        {draftRecords}
        {post.stored && <Button size="sm" variant="ghost" disabled={busy}
          onClick={() => { if (post.stored) { setLibraryOpen(false); onDelete(post.stored) } }}>{t('editorialRemoveCurrentDraft')}</Button>}
      </Modal>
      <Modal open={removeTarget !== undefined} onClose={() => { setRemoveTarget(undefined) }}
        title={t('editorialRemovePlatform')} description={t('editorialRemoveVersionConfirm')} closeLabel={t('close')} tone="warning"
        footer={<Button variant="primary" disabled={busy} onClick={() => {
          if (removeTarget) removeVariant(removeTarget)
          setRemoveTarget(undefined)
        }}>{t('remove')}</Button>} />
      <Modal open={clearOpen} onClose={() => { setClearOpen(false) }}
        title={t('editorialClearCopy')} description={t('editorialClearCopyConfirm')} closeLabel={t('close')} tone="warning"
        footer={<Button variant="primary" disabled={locked} onClick={clearText}>{t('editorialClearCopy')}</Button>} />
      <Modal open={destination !== undefined} onClose={() => { setDestination(undefined) }} tone="warning"
        title={t('editorialSwitchDraftTitle')} description={t('editorialSwitchDraftBody')} closeLabel={t('close')} footer={<>
          <Button variant="outline" data-modal-autofocus onClick={() => { setDestination(undefined) }}>{t('editorialKeepEditing')}</Button>
          <Button variant="primary" onClick={() => { if (destination) openDraft(destination) }}>{t('editorialDiscardChanges')}</Button>
        </>} />
      {selectedVariant && <EditorialMediaPicker t={t} index={mediaIndex} onApply={applyAssets}
        selected={selectedVariant.mediaAssets ?? post.mediaAssets} limit={mediaLimit}
        onClose={() => { setSelection(undefined) }} onRetry={reloadAssets}
              onSnapshot={snapshot => { setStudio({ ok: true, snapshot }) }} />}
      {batchPost && <EditorialBatchPublish t={t} post={batchPost} media={mediaIndex} accounts={accounts}
        creatorStatuses={creatorStatuses} saveToutiaoDraft={saveToutiaoDraft}
        nameOf={platform => t(platformKeys[platform])} onClose={() => { setBatchPost(undefined) }} onFinished={onPublished}
        onReport={(platform, value) => { setBatchReports(current => ({
          id: batchPost.id, platforms: { ...(current?.id === batchPost.id && current.platforms), [platform]: value },
        })) }} />}

  </div>
}

function parsed(post: PostDraft): PostFields | undefined {
  return readPostFields({
    title: post.title.trim() || suggestedPublicationTitle(post.body), body: post.body, topics: post.topics,
    media: mediaLinks(post.mediaText), mediaAssets: post.mediaAssets,
    variants: post.variants, ideaId: post.ideaId,
  })
}

const themeNames = {
    'refined-blue': 'editorialWechatThemeBlue', ink: 'editorialWechatThemeInk', warm: 'editorialWechatThemeWarm',
  } as const

function PublicationPreview({ t, post, variant, media }: {
  readonly t: Translate
  readonly post: PostDraft
  readonly variant: PostVariant
  readonly media: EditorialMediaIndex
}): ReactNode {
  const { title, body, topics } = publicationTextFor(post, variant)
  const attachments = variant.mediaAssets ?? post.mediaAssets
  const theme = variant.wechatTheme ?? 'refined-blue'
  const previewArticle = variant.platform === 'gongzhonghao' && variant.wechatKind !== 'image' && (title || body)
  const links = mediaLinks(post.mediaText)
  return <div className={css.platformPreviewBody}>
    {previewArticle ? <div className={css.wechatPreview}
      style={{ color: wechatStyle[theme].ink, backgroundColor: wechatStyle[theme].tint }}>
      <WechatArticlePreview title={title} body={body} theme={theme} metadata={variant} images={attachments.flatMap(id => {
        const asset = media.assets.get(id)
        return asset ? [asset] : []
      })} />
    </div> : <>
      {title && <strong>{title}</strong>}
      {body && (variant.platform === 'juejin'
        ? <EditorialRichText t={t} label={t('editorialPreview')} value={body} disabled preview />
        : <p className={css.previewText}>{body}</p>)}
    </>}
    {!title && !body && !attachments.length && !links.length && <p className={css.muted}>{t('editorialPreviewEmpty')}</p>}
    {topics.length > 0 && <ul className={css.topicList} aria-label={t('editorialTopics')}>
      {topics.map(topic => <li key={topic}>#{topic}</li>)}
    </ul>}
    {attachments.length > 0 && <EditorialMediaList t={t} ids={attachments} index={media} preview />}
    {links.length > 0 && <ul className={css.mediaList}>{links.map(link => <li key={link}>{link}</li>)}</ul>}
  </div>
}

function VariantEditor({ t, post, variant, accounts, clock, locked, busy, onEdit, onPublished, persist, creatorUrl,
  panel, mediaIndex, creator, onAccounts,
  onChooseAssets, onInheritAssets, onReloadAssets, onAssetSnapshot }: {
  readonly t: Translate
  readonly post: PostDraft
  readonly variant: PostVariant
  readonly accounts: readonly SocialAccount[]
  readonly clock: number
  readonly locked: boolean
  readonly busy: boolean
  readonly onEdit: (value: PostVariant) => void
  readonly onPublished: (id: EditorialPost['id']) => void
  readonly persist: (post: PostDraft) => Promise<boolean>
  readonly creatorUrl?: string
  readonly panel: PlatformPanel['action']
  readonly mediaIndex: EditorialMediaIndex
  readonly creator: PlatformAccountStatus | undefined
  readonly onAccounts?: (() => void) | undefined
  readonly onChooseAssets: () => void
  readonly onInheritAssets: () => void
  readonly onReloadAssets: () => void
  readonly onAssetSnapshot: (snapshot: Extract<StudioResult, { ok: true }>['snapshot']) => void
}): ReactNode {
  const [schedule, setSchedule] = useState(variant.publication.state === 'scheduled' ? localDateTime(variant.publication.at)
    : '')
  const [publishedUrl, setPublishedUrl] = useState(variant.publication.state === 'published' ? variant.publication.url : '')
  const [feedback, setFeedback] = useState<CopyKey>()
  const [composerFailure, setComposerFailure] = useState<EditorialSubmissionBlockedReason>()
  const [opening, setOpening] = useState(false)
  const [transfer, setTransfer] = useState<{ readonly selected: number; readonly requested: number; readonly prepared: boolean }>()
  const [rewrite, setRewrite] = useState<string>()
  const [rewriting, setRewriting] = useState(false)
  const [handoff, setHandoff] = useState<PublicationHandoffResult>()
  const [handoffRequest, setHandoffRequest] = useState(0)
  const [draftOutcome, setDraftOutcome] = useState<PlatformDraftResult>()
  const composer = useRef<AbortController>()
  const adaptation = useRef<AbortController>()
  const refreshedResult = useRef<string>()
  const { title, body, topics } = publicationTextFor(post, variant)
  const sourceBody = variant.body.trim() || post.body.trim()
  const juejin = variant.juejin ?? { category: '', tag: '', summary: '' }
  const suggestedJuejin = resolveJuejinArticleOptions(title, sourceBody, topics)
  const media = mediaLinks(post.mediaText)
  const assets = variant.mediaAssets ?? post.mediaAssets
  const mediaCount = media.length + assets.length
  const { draft: composerDraft, mediaReady, missingMedia: hasMissingAsset } = resolveEditorialComposer(
    variant.platform, title, body, assets, mediaIndex, topics,
  )
  const platformAccounts = accounts.filter(account => account.platform === variant.platform)
  const account = platformAccounts.find(item => item.id === variant.accountId)
  const fields = parsed(post)
  const contentReady = !!title && !!(body || mediaCount)
  const ready = contentReady && !!fields && !hasMissingAsset
  const scheduleAt = Date.parse(schedule)
  const published = (): Publication => ({ state: 'published', url: publishedUrl,
    at: variant.publication.state === 'published' ? variant.publication.at : new Date().toISOString() })
  const canPublish = !!parsed(replaces(post, { ...variant, publication: published() }))
  const directPlatform = directPublishPlatforms.find(value => value === variant.platform)
  const directDraft = directPlatform && fields ? directSubmissionDraft(fields, directPlatform) : undefined
  const savedDirect = directPlatform && post.stored ? directSubmissionDraft(post.stored, directPlatform) : undefined
  const savedVariant = post.stored?.variants.find(item => item.platform === variant.platform)
  const savedForPublish = directDraft !== undefined && sameDirectSubmission(savedDirect, directDraft)
    && savedVariant?.accountId === variant.accountId
  const handoffPlatform = publicationHandoffPlatforms.find(value => value === variant.platform)
  const currentHandoff = handoffPlatform && fields ? publicationHandoffContent(fields, handoffPlatform) : undefined
  const savedHandoff = handoffPlatform && post.stored ? publicationHandoffContent(post.stored, handoffPlatform) : undefined
  const submitted = variant.publication.state === 'submitted' || variant.publication.state === 'reviewing'
  const bilibiliId = 'bilibiliId' in variant.publication ? variant.publication.bilibiliId : undefined
  const creatorPostId = variant.publication.state === 'submitted' ? variant.publication.creatorPostId : undefined
  const knownWorkId = bilibiliId ?? creatorPostId
  const handoffActive = handoff?.state === 'waiting' || handoff?.state === 'rejected'
  const canResumeHandoff = handoffActive || handoff?.state === 'uncertain'
  const unchanged = fields !== undefined && post.stored !== undefined
    && JSON.stringify(fields) === JSON.stringify(readPostFields(post.stored))
  const stillUnchanged = useRef(unchanged)
  useEffect(() => { stillUnchanged.current = unchanged }, [unchanged])
  const toutiao = variant.platform === 'jinritoutiao'
  const wechat = variant.platform === 'gongzhonghao'
  const imageMessage = wechat && variant.wechatKind === 'image'
  const draftPlatform = toutiao ? 'jinritoutiao' : wechat ? 'gongzhonghao' : undefined
  const platformDraft = variant.platformDraft
  const draftSavedId = platformDraft?.state === 'saved' ? platformDraft.id : draftOutcome?.state === 'saved' ? draftOutcome.id : undefined
  const draftPending = platformDraft?.state === 'pending' || draftOutcome?.state === 'uncertain'
  const draftFailure = draftOutcome?.state === 'blocked' || draftOutcome?.state === 'uncertain' ? publicationFailureReport(draftOutcome) : undefined
  const handoffFailure = handoff?.state === 'blocked' || handoff?.state === 'uncertain' || handoff?.state === 'rejected'
    ? publicationFailureReport(handoff) : undefined
  const hasDraftReceipt = !!draftSavedId || draftPending
  const canTrackHandoff = !submitted && !bilibiliId && currentHandoff !== undefined && currentHandoff.snapshot === savedHandoff?.snapshot
    && savedHandoff.variant.accountId === variant.accountId && (handoffPlatform !== 'bilibili' || mediaReady)
  const creatorDraft = draftPlatform && fields ? platformDraftContent(fields, draftPlatform) : undefined
  const wechatAssetIds = wechat && creatorDraft ? creatorDraft.mediaAssets ?? [] : []
  const wechatAssets = wechatAssetIds.flatMap(id => {
    const item = mediaIndex.assets.get(id)
    return item ? [item] : []
  })
  const wechatCoverReady = wechatAssets.length === wechatAssetIds.length && supportsWechatDraftMedia(wechatAssets)
  const canSavePlatformDraft = creatorDraft && !hasDraftReceipt && unchanged
    && (wechat ? wechatCoverReady : assets.length === 0 || mediaReady)
  const xImagesReady = variant.platform === 'x' && mediaReady
    && assets.every(id => mediaIndex.assets.get(id)?.mediaType.startsWith('image/'))
  const domesticMedia = domesticMediaComposers.some(item => item === variant.platform)
  const canPrepare = !imageMessage && !!fields && !!composerDraft && !submitted && !bilibiliId
    && !hasDraftReceipt && variant.publication.state !== 'published'
  const transferringMedia = canPrepare && mediaReady
  const preparingImages = transferringMedia && xImagesReady
  const manualMedia = media.length > 0 || (assets.length > 0 && !transferringMedia)
  const platformName = t(platformKeys[variant.platform])
  const requirements = imageMessage ? 'editorialWechatImageGuide' : editorialSubmissionRequirements[variant.platform]
  const assetIssue = editorialAssetWarning(variant.platform, assets, mediaIndex)
  const textFits = fitsPublicationText(variant.platform, title, body)
  const editableOutcome = variant.publication.state === 'draft' || variant.publication.state === 'scheduled'
  const showDirect = !!directPlatform && editableOutcome
  const showPlatformDraft = !!draftPlatform && !imageMessage && !hasDraftReceipt && editableOutcome
  const theme = variant.wechatTheme ?? 'refined-blue'

  useEffect(() => () => { composer.current?.abort(); adaptation.current?.abort() }, [])

  useEffect(() => {
    const saved = post.stored
    if (panel !== 'publish' || !handoffPlatform || !saved || variant.publication.state === 'published') return
    const controller = new AbortController()
    let timer: number | undefined
    let uncertainChecks = 0
    async function poll(): Promise<void> {
      if (!saved || !handoffPlatform) return
      const result = await requestPublicationHandoff('status', saved, handoffPlatform, controller.signal)
      if (controller.signal.aborted) return
      setHandoff(result)
      if (result.state === 'waiting' || result.state === 'rejected' || (result.state === 'uncertain' && uncertainChecks++ < 4)) {
        timer = window.setTimeout(() => { void poll() }, 2500)
      }
    }
    void poll()
    return () => {
      controller.abort()
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [panel, handoffPlatform, handoffRequest, post.stored, variant.publication.state])

  useEffect(() => {
    if (!post.stored || !unchanged || (handoff?.state !== 'published' && handoff?.state !== 'accepted') || !handoff.saved) return
    const receipt = handoff.state === 'published' ? handoff.url : handoff.id
    if (refreshedResult.current === receipt || receipt === knownWorkId) return
    refreshedResult.current = receipt
    onPublished(post.stored.id)
  }, [knownWorkId, handoff, onPublished, post.stored, unchanged])

  async function adapt(): Promise<void> {
    if (!sourceBody || adaptation.current) return
    const control = new AbortController()
    adaptation.current = control
    setRewriting(true)
    setRewrite(undefined)
    setFeedback(undefined)
    try {
      const result = await requestAdaptedPost({ title, text: sourceBody, platform: variant.platform }, control.signal)
      if (control.signal.aborted) return
      if (result.ok) setRewrite(result.text)
      else setFeedback(result.reason === 'modelMissing' ? 'deskBreakdownMissing' : 'editorialRewriteFailed')
    } finally {
      if (adaptation.current === control) adaptation.current = undefined
      if (!control.signal.aborted) setRewriting(false)
    }
  }

  async function open(): Promise<void> {
    if (composer.current) return
    const controller = new AbortController()
    composer.current = controller
    setOpening(true)
    setFeedback(undefined)
    setComposerFailure(undefined)
    setTransfer(undefined)
    try {
      if (handoffPlatform && post.stored && (canTrackHandoff || canResumeHandoff)) {
        const result = await requestPublicationHandoff('open', post.stored, handoffPlatform, controller.signal)
        if (!controller.signal.aborted) {
          setHandoff(result)
          if (result.state === 'waiting' || result.state === 'rejected' || result.state === 'uncertain') setHandoffRequest(value => value + 1)
        }
        return
      }
      const result = await requestPlatformAccounts(controller.signal, {
        action: imageMessage || hasDraftReceipt || bilibiliId ? 'open' : 'publish', platform: variant.platform,
        ...(canPrepare && { draft: composerDraft }),
      })
      if (controller.signal.aborted) return
      if (!result.ok) setComposerFailure(result.reason)
      else {
        if (result.preparationReason) setComposerFailure(result.preparationReason)
        if ((domesticMedia || toutiao) && result.mediaSelected && result.mediaSelected <= assets.length) {
          setTransfer({ selected: result.mediaSelected, requested: assets.length, prepared: result.prepared === true && !manualMedia })
        } else if (result.prepared === true) setFeedback(preparingImages && !manualMedia ? 'editorialComposerImagesPrepared'
          : manualMedia ? 'editorialComposerPrepareRemainingMedia' : 'editorialComposerPrepared')
        else if (!result.preparationReason && !hasDraftReceipt && !bilibiliId) {
          setFeedback(canPrepare ? 'editorialComposerNotFilled' : 'editorialComposerOpened')
        }
      }
    } catch (error) {
      if (!(error instanceof Error)) throw error
      if (!controller.signal.aborted) setFeedback('editorialComposerFailed')
    } finally {
      if (!controller.signal.aborted) setOpening(false)
      composer.current = undefined
    }
  }

  async function saveInPlatform(): Promise<void> {
    if (!post.stored || !draftPlatform || !canSavePlatformDraft || composer.current) return
    const controller = new AbortController()
    composer.current = controller
    setOpening(true)
    setFeedback(undefined)
    setComposerFailure(undefined)
    try {
      const outcome = await savePlatformDraft(post.stored, draftPlatform, controller.signal)
      if (controller.signal.aborted) return
      setDraftOutcome(outcome)
      if (outcome.state !== 'blocked' && stillUnchanged.current) onPublished(post.stored.id)
    } finally {
      composer.current = undefined
      if (!controller.signal.aborted) setOpening(false)
    }
  }

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText([title, body].filter(Boolean).join('\n\n'))
      setFeedback('editorialCopied')
    } catch (error) {
      if (!(error instanceof Error)) throw error
      setFeedback('editorialCopyFailed')
    }
  }

  function savePublication(publication: Publication): void {
    void persist(replaces(post, { ...variant, publication }))
  }

  function editJuejin(field: keyof JuejinArticleOptions, value: string): void {
    onEdit({ ...variant, juejin: { ...juejin, [field]: value } })
  }

  if (panel === 'edit') return <section className={css.platformEditor} aria-label={t('manualEditVersion')}>
    {requirements && <p className={css.versionGuidance}>{t(requirements)}</p>}
    <div className={css.form}>
        <label>{t('editorialPlatformTitle')}<Input maxLength={editorialLimits.title} value={variant.title} disabled={busy}
          placeholder={t('editorialUseSharedTitle')} onChange={change => { onEdit({ ...variant, title: change.currentTarget.value }) }} /></label>
        <div className={css.form}>
          <span>{t('editorialPlatformBody')}</span>
          <small>{t('editorialUseSharedBody')}</small>
          <EditorialRichText t={t} label={t('editorialPlatformBody')} value={variant.body} disabled={busy}
            {...(wechat && !imageMessage && { imagePicker: {
              index: mediaIndex, attached: assets, pngOrJpeg: true,
              limit: Math.min(PLATFORM_ARTICLE_MEDIA_LIMIT, Math.max(0, editorialLimits.media - media.length)),
              inheritedBody: post.body, onRetry: onReloadAssets, onSnapshot: onAssetSnapshot,
              onInsert: (body, id) => { onEdit({ ...variant, body, mediaAssets: [...new Set([...assets, id])] }) },
            } })}
            images={assets.flatMap(id => {
              const asset = mediaIndex.assets.get(id)
              return asset?.mediaType.startsWith('image/') ? [asset] : []
            })}
            onChange={body => { onEdit({ ...variant, body }) }} />
        </div>
        <EditorialTopics t={t} topics={topics} disabled={busy}
          onChange={names => { onEdit({ ...variant, topics: names }) }} onReset={variant.topics !== undefined ? () => {
            const { topics: _topics, ...inherited } = variant
            onEdit(inherited)
          } : undefined} />
        {wechat && <>
          <div className={css.twoFields}>
            <label>{t('editorialWechatKind')}
              <select className={css.control} value={variant.wechatKind ?? 'article'} disabled={busy || hasDraftReceipt} onChange={(event) => {
                const next = wechatDraftKinds.find(value => value === event.currentTarget.value)
                if (next) onEdit({ ...variant, wechatKind: next })
              }}>
                <option value="article">{t('editorialWechatArticle')}</option>
                <option value="image">{t('editorialWechatImage')}</option>
              </select>
            </label>
            <label>{t('editorialWechatTheme')}
              <select className={css.control} value={theme} disabled={busy} onChange={(event) => {
                const next = wechatDraftThemes.find(value => value === event.currentTarget.value)
                if (next) onEdit({ ...variant, wechatTheme: next })
              }}>
                {wechatDraftThemes.map(value => <option value={value} key={value}>{t(themeNames[value])}</option>)}
              </select>
            </label>
          </div>
          <div className={css.twoFields}>
            <label>{t('editorialWechatAuthor')}<Input maxLength={wechatAuthorLimit} value={variant.wechatAuthor ?? ''} disabled={busy}
              onChange={(event) => { onEdit({ ...variant, wechatAuthor: event.currentTarget.value }) }} /></label>
            <label>{t('editorialWechatSource')}<Input type="url" maxLength={editorialLimits.link}
              value={variant.wechatSourceUrl ?? ''} disabled={busy}
              onChange={(event) => { onEdit({ ...variant, wechatSourceUrl: event.currentTarget.value }) }} /></label>
          </div>
          {!imageMessage && <small>{t('editorialWechatMarkers')}</small>}
        </>}
        {variant.platform === 'juejin' && <>
          <div className={css.twoFields}>
            <label>{t('editorialJuejinCategory')}<Input maxLength={juejinOptionLimits.category} value={juejin.category} disabled={busy}
              placeholder={suggestedJuejin.category}
              onChange={change => { editJuejin('category', change.currentTarget.value) }} /></label>
            <label>{t('editorialJuejinTag')}<Input maxLength={juejinOptionLimits.tag} value={juejin.tag} disabled={busy}
              placeholder={suggestedJuejin.tag}
              onChange={change => { editJuejin('tag', change.currentTarget.value) }} /></label>
          </div>
          <label>{t('editorialJuejinSummary')}<textarea className={css.control} rows={3} maxLength={juejinOptionLimits.summary}
            value={juejin.summary} placeholder={suggestedJuejin.summary} disabled={busy}
            onChange={change => { editJuejin('summary', change.currentTarget.value) }} /></label>
        </>}
        <div className={css.actions}>
          <Button type="button" size="sm" variant="outline" disabled={busy}
            onClick={onChooseAssets}>{t('editorialChoosePlatformAssets')}</Button>
          {variant.mediaAssets !== undefined ?
            <Button type="button" size="sm" disabled={busy} onClick={onInheritAssets}>{t('editorialInheritAssets')}</Button>
            : <small>{t('editorialUsingSharedAssets')}</small>}
        </div>
        <Button size="sm" variant="outline" className={css.fitAction} disabled={locked || rewriting || !sourceBody}
          onClick={() => { void adapt() }}>{t(rewriting ? 'editorialRewriting' : 'editorialRewrite')}</Button>
        {rewrite && <div className={css.form}>
          <p className={css.previewText}>{rewrite}</p>
          <div className={css.actions}>
            <Button size="sm" variant="primary" disabled={locked} onClick={() => {
              onEdit({ ...variant, body: rewrite })
              setRewrite(undefined)
            }}>{t('editorialUseRewrite')}</Button>
            <Button size="sm" onClick={() => { setRewrite(undefined) }}>{t('close')}</Button>
          </div>
        </div>}
        {platformAccounts.length > 0 || variant.accountId ? <details className={css.publishDisclosure}>
          <summary>{t('editorialAccount')}{account && ` · ${account.displayName}`}</summary>
          <div className={css.form}>
            <label>{t('editorialAccountScope')}
              <select className={css.control} value={variant.accountId} disabled={busy} onChange={change => {
                const choice = platformAccounts.find(item => item.id === change.currentTarget.value)
                onEdit({ ...variant, accountId: choice?.id ?? '' })
              }}>
                <option value="">{t('editorialNoAccount')}</option>
                {variant.accountId && !account && <option value={variant.accountId}>{t('editorialMissingAccount')}</option>}
                {platformAccounts.map(item => <option value={item.id} key={item.id}>{item.displayName}</option>)}
              </select>
            </label>
          </div>
        </details> : null}
    </div>
  </section>
  return <section className={css.platformEditor} aria-label={t('editorialNextReview')}>
    <div className={css.sectionHeader}>
      <h4>{editableOutcome ? t('editorialSubmissionFor', { platform: platformName }) : t('editorialSubmissionDetails')}</h4>
      <div className={css.publicationState}>
        <strong>{t(publicationLabel(variant.publication, clock))}</strong>
        {variant.publication.state !== 'draft' && <time dateTime={variant.publication.at}>
          {new Date(variant.publication.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
        </time>}
        {variant.publication.state === 'published' &&
          <a href={variant.publication.url} target="_blank" rel="noreferrer">{t('editorialResultLink')}</a>}
      </div>
    </div>
    <div className={css.preflight}>
        {editableOutcome && <>
          <div className={css.actions}>
            <span>{t(creatorStatus(creator))}{creator?.name && ` · ${creator.name}`}</span>
            {onAccounts && <Button size="sm" variant="ghost" onClick={onAccounts}>{t('quickAccounts')}</Button>}
          </div>
          <p className={css.muted}>{t('editorialAccountScope')}</p>
          <dl className={css.counts}>
            <div><dt>{t('editorialTitleCount')}</dt><dd>{Array.from(title).length}</dd></div>
            <div><dt>{t('editorialBodyCount')}</dt><dd>{Array.from(body).length}</dd></div>
            <div><dt>{t('editorialMediaCount')}</dt><dd>{mediaCount}</dd></div>
          </dl>
          {!contentReady && <p className={css.notice}>
            {t(title ? 'editorialVersionNeedsContent' : 'editorialPreflightMissingTitle')}
          </p>}
          {!textFits && <p className={css.notice}>{t('editorialPreflightTextBounds')}</p>}
          {assetIssue && <p className={css.notice}>{t(assetIssue)}</p>}
          {((toutiao && topics.length > 5) || (variant.platform === 'kuaishou' && topics.length > 4))
            && <p className={css.notice}>{t('editorialPlatformTopicLimit', { count: toutiao ? 5 : 4 })}</p>}
          {contentReady && !fields && <p className={css.notice}>{t('editorialInvalid')}</p>}
          {requirements && <p>{t(requirements)}</p>}
          {ready && textFits && !assetIssue && (showDirect && directDraft ? !savedForPublish : !unchanged) &&
            <p>{t('editorialVersionNeedsSave')}</p>}
        </>}
        <div className={css.automaticActions}>
          {directPlatform && showDirect && <EditorialDirectSubmit
            t={t} post={post.stored} draft={directDraft} mediaIndex={mediaIndex} platform={directPlatform} name={platformName}
            disabled={locked || opening || !ready || !savedForPublish || handoffActive || handoff?.state === 'published'
              || hasDraftReceipt || (assets.length > 0 && !mediaReady)}
            onPublished={id => { if (stillUnchanged.current) onPublished(id) }} />}
          <div className={css.actions}>
            {showPlatformDraft && <Button size="sm" variant={showDirect ? 'outline' : 'primary'}
              disabled={locked || opening || !canSavePlatformDraft} onClick={() => { void saveInPlatform() }}>
              {t(wechat ? 'editorialWechatSaveDraft' : 'editorialToutiaoSaveDraft')}
            </Button>}
            <Button size="sm" variant={editableOutcome && !showDirect && !showPlatformDraft ? 'primary' : 'outline'}
              disabled={opening} onClick={() => { void open() }}>
              {t(imageMessage ? 'editorialWechatImageOpen'
                : canResumeHandoff ? 'editorialContinueHandoff' : canTrackHandoff ? handoffPlatform === 'bilibili' ? 'editorialBilibiliHandoff' : 'editorialOpenHandoff'
                : preparingImages ? 'editorialPrepareImages' : transferringMedia ? 'editorialPrepareMedia'
                  : canPrepare ? 'editorialPrepareComposer' : 'editorialOpenComposer')}
            </Button>
          </div>
          {feedback && <p role="status">{t(feedback)}</p>}
          {composerFailure && <p role="alert">{t(publicationFailureReport({ state: 'blocked', reason: composerFailure }).label)}</p>}
          {toutiao && !hasDraftReceipt && (media.length > 0 || (assets.length > 0 && mediaIndex.state === 'ready' && !mediaReady))
            && <p>{t('editorialToutiaoMedia')}</p>}
          {draftSavedId && <p role="status">{t(wechat ? 'editorialWechatDraftSaved' : 'editorialToutiaoSaved', { id: draftSavedId })}</p>}
          {draftFailure && <p role="alert">{t(draftFailure.label, draftFailure.code === undefined ? undefined : { code: draftFailure.code })}</p>}
          {draftPending && !draftSavedId && !draftFailure && <p role="status">{t(wechat ? 'editorialWechatDraftPending' : 'editorialToutiaoPending')}</p>}
          {transfer && <p role="status">{transfer.prepared && transfer.selected === transfer.requested
            ? t('editorialMediaTransferComplete', { count: transfer.selected })
            : t('editorialMediaTransferPartial', { count: transfer.selected, total: transfer.requested })}</p>}
          {handoff?.state === 'waiting' && <p role="status">{t(handoffPlatform === 'bilibili' ? 'editorialBilibiliWaiting' : 'editorialHandoffWaiting')}</p>}
          {handoffFailure && <p role="alert">{t(handoffFailure.label, handoffFailure.code === undefined ? undefined : { code: handoffFailure.code })}</p>}
          {handoff?.state === 'closed' && <p role="status">{t('editorialHandoffClosed')}</p>}
          {handoff?.state === 'published' && <p role="status">{t(handoff.saved ? 'editorialHandoffSaved' : 'editorialHandoffUnsaved')}{' '}
            <a href={handoff.url} target="_blank" rel="noreferrer">{t('editorialResultLink')}</a></p>}
          {handoff?.state === 'accepted' && handoff.id !== knownWorkId && <p role="status">{handoffPlatform === 'bilibili'
            ? t(handoff.saved ? 'editorialBilibiliAccepted' : 'editorialBilibiliUnsaved', { id: handoff.id })
            : t(handoff.saved ? 'editorialCreatorAccepted' : 'editorialCreatorAcceptedUnsaved', { id: handoff.id, platform: t(platformKeys[variant.platform]) })}</p>}
          {handoffPlatform === 'bilibili' && post.stored && savedHandoff && (handoff?.state === 'waiting' || handoff?.state === 'rejected') &&
            <EditorialBilibiliReview t={t} post={post.stored} draft={savedHandoff.draft} media={mediaIndex}
              {...(handoff.state === 'rejected' && handoff.retryId !== undefined && handoff.code !== undefined
                && { rejection: { retryId: handoff.retryId, code: handoff.code } })}
              disabled={locked || opening || !canTrackHandoff} onOutcome={result => { setHandoff(result); setHandoffRequest(value => value + 1) }} />}
        </div>
        {variant.publication.state === 'submitted' && variant.publication.toutiaoId &&
          <small>{t('editorialToutiaoSubmissionId', { id: variant.publication.toutiaoId })}</small>}
        {creatorPostId && <small>{t('editorialCreatorSubmissionId', { id: creatorPostId })}</small>}
        {bilibiliId && <small>{t('editorialBilibiliSubmissionId', { id: bilibiliId })}</small>}
    </div>
    {editableOutcome && <details className={css.publishDisclosure}>
      <summary>{t('editorialScheduleSection')}</summary>
      <div className={css.inlineForm}>
        <label>{t('editorialSchedule')}<Input type="datetime-local" value={schedule} disabled={busy}
          onChange={change => { setSchedule(change.currentTarget.value) }} /></label>
        <Button size="sm" variant="outline" disabled={locked || !ready || !Number.isFinite(scheduleAt)} onClick={() => {
          if (Number.isFinite(scheduleAt)) savePublication({ state: 'scheduled', at: new Date(scheduleAt).toISOString() })
        }}>{t('editorialApplySchedule')}</Button>
        {variant.publication.state === 'scheduled' && <Button size="sm" disabled={locked} onClick={() => {
          savePublication({ state: 'draft' })
        }}>{t('editorialClearSchedule')}</Button>}
      </div>
    </details>}
    <details className={css.publishDisclosure}>
      <summary>{t('editorialRecordSection')}</summary>
      <div className={css.form}>
        <p className={css.muted}>{t('editorialManualIntro')}</p>
        {variant.publication.state !== 'published' && <>
          <div className={css.actions}>
            {submitted || variant.publication.state === 'rejected' ? <Button size="sm" disabled={locked || !unchanged || handoffActive} onClick={() => {
              savePublication({ state: 'draft' })
            }}>{t('editorialResetSubmission')}</Button> : <Button size="sm" variant="outline"
              disabled={locked || !unchanged || !ready || handoffActive} onClick={() => {
                savePublication({ state: 'submitted', at: new Date().toISOString() })
              }}>{t('editorialRecordSubmitted')}</Button>}
          </div>
          <EditorialPlatformWorks key={variant.accountId}
            t={t} platform={variant.platform} title={title} disabled={locked || !unchanged || handoffActive}
            {...(knownWorkId && { knownId: knownWorkId })} onRecord={savePublication} />
        </>}
        <div className={css.inlineForm}>
          <label>{t('editorialResultLink')}<Input type="url" maxLength={editorialLimits.link} value={publishedUrl} disabled={busy}
            onChange={change => { setPublishedUrl(change.currentTarget.value) }} /></label>
          <Button size="sm" variant="outline" disabled={locked || !canPublish} onClick={() => { savePublication(published()) }}>
            {t(variant.publication.state === 'published' ? 'editorialEditPublished' : 'editorialRecordPublished')}
          </Button>
        </div>
      </div>
    </details>
    <details className={css.publishDisclosure}>
      <summary>{t('editorialExportSection')}</summary>
      <div className={css.actions}>
        <Button size="sm" variant="outline" disabled={!title && !body} onClick={() => { void copy() }}>{t('editorialCopy')}</Button>
        <Button size="sm" variant="outline" disabled={!fields || hasMissingAsset} onClick={() => {
          if (fields && !hasMissingAsset) downloadReview(t, fields, variant, mediaIndex)
        }}>{t('editorialExport')}</Button>
        {creatorUrl && <a href={creatorUrl} target="_blank" rel="noreferrer">{t('editorialComposerLink')}</a>}
      </div>
    </details>
  </section>
}
