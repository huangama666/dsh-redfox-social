/** Review and run the saved platform versions of one editorial post. */
import { Button, Checkbox, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  bilibiliBatchSettings, directSubmissionDraft, platformDraftContent, publicationHandoffContent, publicationHandoffPlatforms, publicationTextFor,
  type EditorialPlatform, type EditorialPost, type EditorialSubmissionResult, type PostVariant,
  type PublicationHandoffResult, type PlatformDraftResult,
} from '../editorial-contract.ts'
import { directPublishPlatforms, supportsWechatDraftMedia, type PlatformAccountStatus } from '../platform-account-contract.ts'
import type { SocialAccount } from '../wire.ts'
import { requestEditorialReview } from './api.ts'
import { EditorialMediaList, type EditorialMediaIndex } from './EditorialMedia.tsx'
import { latestPublicationAttempt, retryablePublication, usePublicationHistory } from './EditorialPublicationHistory.tsx'
import { SubmissionReviewNotice, submissionReview, type SubmissionReview } from './EditorialPreflight.tsx'
import { getEditorial, publishBilibiliBatch, publishPlatformPost, requestPublicationHandoff, savePlatformDraft } from './editorial-api.ts'
import { resolveEditorialComposer } from './editorial-composer-plan.ts'
import type { CopyKey } from './locales.ts'
import { requestPlatformAccounts } from './platform-accounts-api.ts'
import { publicationFailureReport } from './publication-failure.ts'
import { DouyinPublicationVerification } from './DouyinPublicationVerification.tsx'
import css from './EditorialPages.module.css'

const modes = {
  prepare: 'editorialBatchPrepare', tracked: 'editorialBatchTracked', direct: 'editorialBatchDirect', draft: 'editorialBatchDraft',
  retry: 'publicationRetryBatch',
} as const
type Mode = keyof typeof modes
type Receipt = EditorialSubmissionResult | PublicationHandoffResult | PlatformDraftResult
/** Displayable publication progress or outcome for one platform. */
export type BatchPublicationReport = { readonly label: CopyKey; readonly url?: string; readonly id?: string; readonly code?: number }

function reviewed(post: EditorialPost, variant: PostVariant) {
  const { title, body, topics } = publicationTextFor(post, variant)
  const assets = (variant.platform === 'gongzhonghao' ? platformDraftContent(post, 'gongzhonghao')?.mediaAssets : undefined)
    ?? variant.mediaAssets ?? post.mediaAssets
  const juejin = variant.platform === 'juejin' ? directSubmissionDraft(post, 'juejin')?.juejin ?? variant.juejin : undefined
  const snapshot = JSON.stringify([title, body, topics, assets, post.media, variant.accountId, variant.publication,
    variant.platformDraft, juejin, variant.wechatTheme, variant.wechatKind, variant.wechatAuthor, variant.wechatSourceUrl])
  const bilibili = variant.platform === 'bilibili' ? bilibiliBatchSettings(topics) : undefined
  return { title, body, topics, assets, snapshot, variant, juejin, bilibili }
}

type Target = ReturnType<typeof reviewed> & { readonly choices: readonly Mode[]; readonly rejection?: NonNullable<ReturnType<typeof retryablePublication>> }

function targetFor(post: EditorialPost, variant: PostVariant, media: EditorialMediaIndex,
  history: Parameters<typeof retryablePublication>[0]): Target {
  const input = reviewed(post, variant)
  const choices: Mode[] = []
  const prior = latestPublicationAttempt(history, variant.platform)
  const rejection = retryablePublication(history, variant.platform)
  const canSubmit = prior?.state !== 'started' && prior?.state !== 'uncertain' && prior?.state !== 'published' && prior?.state !== 'accepted'
  if (variant.publication.state !== 'draft' && variant.publication.state !== 'scheduled') return { ...input, choices }
  choices.push('prepare')
  if (variant.platformDraft) return { ...input, choices }
  const { mediaReady, missingMedia } = resolveEditorialComposer(variant.platform, input.title, input.body, input.assets, media)
  const handoff = publicationHandoffPlatforms.find(platform => platform === variant.platform)
  if (handoff && publicationHandoffContent(post, handoff)
    && ((handoff !== 'bilibili' && handoff !== 'xiaohongshu') || mediaReady)) {
    choices.push('tracked')
    if (input.bilibili && canSubmit) choices.push(rejection ? 'retry' : 'direct')
  }
  if (!missingMedia && (input.assets.length === 0 || mediaReady)) {
    const platform = directPublishPlatforms.find(value => value === variant.platform)
    if (platform && canSubmit && directSubmissionDraft(post, platform)) choices.push(rejection ? 'retry' : 'direct')
  }
  const platform = variant.platform
  const wechatMedia = input.assets.flatMap(id => {
    const file = media.assets.get(id)
    return file ? [file] : []
  })
  if ((platform === 'jinritoutiao' || platform === 'gongzhonghao') && !missingMedia && platformDraftContent(post, platform)
    && (platform === 'jinritoutiao' ? !input.assets.length || mediaReady : supportsWechatDraftMedia(wechatMedia))) choices.push('draft')
  return { ...input, choices, ...(rejection && { rejection }) }
}

function reportReceipt(result: Receipt): BatchPublicationReport {
  switch (result.state) {
    case 'published': return { label: result.saved ? 'editorialPublished' : 'editorialBatchUnrecorded', url: result.url }
    case 'accepted': return { label: result.saved ? 'editorialSubmitted' : 'editorialBatchUnrecorded', id: result.id }
    case 'saved': return { label: 'editorialBatchDraftSaved', id: result.id }
    case 'waiting': return { label: 'editorialBatchReviewInEditor' }
    case 'rejected': case 'uncertain': case 'blocked': return publicationFailureReport(result)
    case 'closed': return { label: 'editorialBatchUncertain' }
    case 'idle': return { label: 'editorialBatchFailed' }
  }
}

async function send(
  post: EditorialPost, target: Target, mode: Mode, media: EditorialMediaIndex, signal: AbortSignal,
): Promise<BatchPublicationReport> {
  const platform = target.variant.platform
  if (mode === 'direct' || mode === 'retry') {
    const retryId = mode === 'retry' ? target.rejection?.retryId : undefined
    if (mode === 'retry' && retryId === undefined) return publicationFailureReport({ state: 'blocked', reason: 'retryUnavailable' })
    if (target.bilibili) return reportReceipt(await publishBilibiliBatch(post, target.bilibili, signal, retryId))
    const direct = directPublishPlatforms.find(value => value === platform)
    if (direct) return reportReceipt(await publishPlatformPost(post, direct, signal, retryId))
  }
  if (mode === 'tracked') {
    const handoff = publicationHandoffPlatforms.find(value => value === platform)
    if (handoff) return reportReceipt(await requestPublicationHandoff('open', post, handoff, signal))
  }
  if (mode === 'draft' && (platform === 'jinritoutiao' || platform === 'gongzhonghao')) {
    return reportReceipt(await savePlatformDraft(post, platform, signal))
  }
  if (mode === 'prepare') {
    const { draft } = resolveEditorialComposer(platform, target.title, target.body, target.assets, media)
    const reply = await requestPlatformAccounts(signal, target.variant.platformDraft || target.variant.wechatKind === 'image' ? { action: 'open', platform }
      : { action: 'publish', platform, ...(draft && { draft: { ...draft, ...(target.topics.length && { topics: target.topics }) } }) })
    if (!reply.ok) return publicationFailureReport({ state: 'blocked', reason: reply.reason })
    if (reply.preparationReason) return publicationFailureReport({ state: 'blocked', reason: reply.preparationReason })
    return { label: reply.prepared === true ? 'editorialBatchReviewInEditor' : 'editorialBatchEditorOpened' }
  }
  return { label: 'editorialBatchFailed' }
}

/** Confirm each selected mode against one saved revision and report results separately.
 * @param props - Approved draft, attachment metadata, account labels, and close and refresh callbacks.
 * @returns A review dialog with a cancellable, ordered submission queue.
 */
export function EditorialBatchPublish({ t, post, media, accounts, creatorStatuses, saveToutiaoDraft, nameOf, onClose, onFinished, onReport }: PropsLocale<'redfox-social'> & {
  readonly post: EditorialPost
  readonly media: EditorialMediaIndex
  readonly accounts: readonly SocialAccount[]
  readonly creatorStatuses: readonly PlatformAccountStatus[]
  readonly saveToutiaoDraft: boolean
  readonly nameOf: (platform: EditorialPlatform) => string
  readonly onClose: () => void
  readonly onFinished: (id: EditorialPost['id']) => void
  readonly onReport: (platform: EditorialPlatform, value: BatchPublicationReport) => void
}): ReactNode {
  const { current: history } = usePublicationHistory(post.id, post.revision)
  const targets = post.variants.map(variant => targetFor(post, variant, media, history?.rows))
  const [choices, setChoices] = useState<Partial<Record<EditorialPlatform, Mode | ''>>>({})
  const [reports, setReports] = useState<Partial<Record<EditorialPlatform, BatchPublicationReport>>>()
  const [running, setRunning] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [preflight, setPreflight] = useState<{
    readonly key: string; readonly versions: Partial<Record<EditorialPlatform, SubmissionReview>>
  }>()
  const [manual, setManual] = useState<readonly EditorialPlatform[]>([])
  const [checking, setChecking] = useState(false)
  const reviewing = useRef<AbortController>()
  const active = useRef<AbortController>()
  function selectedMode(target: Target): Mode | '' {
    const { platform } = target.variant
    const selected = choices[platform]
    if (selected !== undefined) return selected && target.choices.includes(selected) ? selected : ''
    if (!history || !creatorStatuses.some(account => account.platform === platform && account.state === 'verified')) return ''
    if (platform === 'jinritoutiao' && saveToutiaoDraft) return target.choices.includes('draft') ? 'draft' : ''
    if (target.choices.includes('direct')) return 'direct'
    if (platform === 'gongzhonghao' && target.choices.includes('draft')) return 'draft'
    return ''
  }

  const queue = targets.flatMap(target => {
    const platform = target.variant.platform
    const mode = selectedMode(target)
    return mode && target.choices.includes(mode) ? [{ target, platform, mode }] : []
  })
  const direct = queue.filter(item => item.mode === 'direct' || item.mode === 'retry')
  const reviewKey = JSON.stringify([post.id, post.revision, direct.map(item => [item.platform, item.mode, item.target.rejection?.retryId, item.target.snapshot])])
  const reviews = preflight?.key === reviewKey ? preflight.versions : undefined
  const ready = direct.every(({ platform }) => {
    const state = reviews?.[platform]?.state
    return state === 'checked' || ((state === 'failed' || state === 'stopped') && manual.includes(platform))
  })

  useEffect(() => () => {
    active.current?.abort()
    active.current = undefined
    reviewing.current?.abort()
    reviewing.current = undefined
  }, [])

  function close(): void {
    if (active.current) {
      setStopping(true)
      active.current.abort()
    } else {
      reviewing.current?.abort()
      reviewing.current = undefined
      onClose()
    }
  }

  async function review(): Promise<void> {
    if (!direct.length || checking || reviewing.current || reports) return
    const control = new AbortController()
    reviewing.current = control
    setChecking(true)
    setManual([])
    setPreflight({ key: reviewKey, versions: Object.fromEntries(direct.map(({ platform }) => [platform, { state: 'queued' } satisfies SubmissionReview])) })

    function update(platform: EditorialPlatform, value: SubmissionReview): void {
      if (reviewing.current === control) setPreflight(current =>
        current?.key === reviewKey ? { key: reviewKey, versions: { ...current.versions, [platform]: value } } : current)
    }

    try {
      for (const { platform, target } of direct) {
        if (control.signal.aborted) {
          update(platform, { state: 'stopped' })
          continue
        }
        update(platform, { state: 'checking' })
        const topics = target.bilibili?.tags ?? target.topics
        const result = await requestEditorialReview({ title: target.title, text: target.body, platform,
          ...(topics.length && { topics }), ...(target.juejin && { summary: target.juejin.summary }),
        }, control.signal)
        update(platform, control.signal.aborted ? { state: 'stopped' } : submissionReview(result))
      }
    } finally {
      if (reviewing.current === control) {
        reviewing.current = undefined
        setChecking(false)
      }
    }
  }

  async function run(): Promise<void> {
    if (reports || active.current || !queue.length || checking || !ready) return
    const control = new AbortController()
    const { signal } = control
    active.current = control
    setChoices(Object.fromEntries(targets.map(target => [target.variant.platform, selectedMode(target)])))
    setRunning(true)
    const queued = { label: 'editorialBatchQueued' } satisfies BatchPublicationReport
    setReports(Object.fromEntries(queue.map(({ platform }) => [platform, queued])))
    function report(platform: EditorialPlatform, value: BatchPublicationReport): void {
      if (active.current !== control) return
      setReports(current => ({ ...current, [platform]: value }))
      onReport(platform, value)
    }
    try {
      for (const { platform } of queue) onReport(platform, queued)
      for (const { platform, mode, target } of queue) {
        if (signal.aborted) {
          report(platform, { label: 'editorialBatchStopped' })
          continue
        }
        const latest = await getEditorial(signal)
        if (signal.aborted) {
          report(platform, { label: 'editorialBatchStopped' })
          continue
        }
        if (!latest.ok) {
          report(platform, { label: 'editorialBatchFailed' })
          continue
        }
        const updated = latest.snapshot.posts.find(item => item.id === post.id)
        const variant = updated?.variants.find(item => item.platform === platform)
        if (!updated || !variant || reviewed(updated, variant).snapshot !== target.snapshot) {
          report(platform, { label: 'editorialBatchChanged' })
          continue
        }
        report(platform, { label: 'editorialBatchWorking' })
        try {
          const result = await send(updated, target, mode, media, signal)
          report(platform, result)
        } catch (error) {
          if (!(error instanceof Error)) throw error
          report(platform, { label: mode === 'direct' || mode === 'retry' || mode === 'draft' ? 'editorialBatchUncertain' : 'editorialBatchFailed' })
        }
      }
    } finally {
      if (active.current === control) {
        active.current = undefined
        setRunning(false)
        onFinished(post.id)
      }
    }
  }

  return <Modal open onClose={close} title={t('editorialBatchReview')} closeLabel={t(running ? 'editorialBatchStop' : 'close')}
    description={t('editorialBatchIntro')} className={css.batchModal ?? ''} contentClassName={css.batchModalContent ?? ''}
    footer={<div className={css.actions}>
      <Button onClick={close} disabled={stopping && running}>{t(running ? 'editorialBatchStop' : 'close')}</Button>
      {!reports && checking && <Button variant="outline" onClick={() => { reviewing.current?.abort() }}>
        {t('editorialDirectReviewStop')}
      </Button>}
      {!reports && !checking && reviews && <Button variant="outline" onClick={() => { setPreflight(undefined); setManual([]) }}>
        {t('editorialBatchEditSelections')}
      </Button>}
      {!reports && direct.length > 0 && !reviews && <Button variant="primary" disabled={checking} onClick={() => { void review() }}>
        {t('editorialBatchReviewSelected')}
      </Button>}
      {!reports && (reviews || direct.length === 0) && <Button variant="primary" disabled={!queue.length || checking || !ready}
        onClick={() => { void run() }}>{t('editorialBatchConfirm', { count: queue.length })}</Button>}
    </div>}>
    {!reports && direct.length > 0 && <>
      <p className={css.notice}>{t('editorialBatchPublic', { count: direct.length })}</p>
      <p>{t('editorialBatchReviewDirect')}</p>
    </>}
    <DouyinPublicationVerification t={t} active={running && queue.some(item => item.platform === 'douyin' && (item.mode === 'direct' || item.mode === 'retry'))} />
    <ul className={css.batchTargets}>{targets.map(target => {
      const { platform, accountId, publication } = target.variant
      const name = nameOf(platform)
      const account = accounts.find(value => value.id === accountId)
      const report = reports?.[platform]
      const advisory = reviews?.[platform]
      const mode = selectedMode(target)
      return <li className={css.batchTarget} key={platform}>
        <div className={css.batchHeader}>
          <strong>{name}</strong>
          {!reports && target.choices.length > 0 && <select className={css.control} aria-label={t('editorialBatchAction', { platform: name })}
            value={mode ?? ''} disabled={checking || !!reviews} onChange={change => {
              const next = target.choices.find(value => value === change.currentTarget.value)
              setChoices(current => ({ ...current, [platform]: next ?? '' }))
            }}>
            <option value="">{t('editorialBatchSkip')}</option>
            {target.choices.map(mode => <option value={mode} key={mode}>{t(modes[mode])}</option>)}
          </select>}
          {reports && mode && <small>{t(modes[mode])}</small>}
        </div>
        {account && <small>{account.displayName}</small>}
        {!reports && mode === 'retry' && target.rejection && <p>{t('publicationRetryReview', { code: target.rejection.code })}</p>}
        {!reports && (mode === 'direct' || mode === 'retry') && target.bilibili && <>
          <p className={css.muted}>{t('editorialBilibiliBatchSettings')}</p>
          <dl className={css.counts}>
            <div><dt>{t('editorialBilibiliCategory')}</dt><dd>{target.bilibili.category}</dd></div>
            <div><dt>{t('editorialBilibiliDeclaration')}</dt><dd>{target.bilibili.declaration}</dd></div>
            <div><dt>{t('editorialBilibiliTags')}</dt><dd>{target.bilibili.tags.join(' · ')}</dd></div>
          </dl>
        </>}
        {report ? <div className={css.actions} role="status">
          <span>{t(report.label, report.code === undefined ? undefined : { code: report.code })}</span>
          {report.id && <small>{report.id}</small>}
          {report.url && <a href={report.url} target="_blank" rel="noreferrer">{t('editorialResultLink')}</a>}
        </div> : !target.choices.length && <small>{t(publication.state === 'published' ? 'editorialPublished' : 'editorialBatchHasOutcome')}</small>}
        <details className={css.batchDetails}>
          <summary>{target.title}</summary>
          {target.body && <p className={css.previewText}>{target.body}</p>}
          {target.topics.length > 0 && <dl className={css.counts}>
            <div><dt>{t('editorialTopics')}</dt><dd>{target.topics.join(' · ')}</dd></div>
          </dl>}
          {target.juejin && <dl className={css.counts}>
            <div><dt>{t('editorialJuejinCategory')}</dt><dd>{target.juejin.category}</dd></div>
            <div><dt>{t('editorialJuejinTag')}</dt><dd>{target.juejin.tag}</dd></div>
            <div><dt>{t('editorialJuejinSummary')}</dt><dd>{target.juejin.summary}</dd></div>
          </dl>}
          <EditorialMediaList t={t} ids={target.assets} index={media} />
          {post.media.length > 0 && <ul className={css.mediaList}>{post.media.map(url => <li key={url}>
            <a href={url} target="_blank" rel="noreferrer">{url}</a>
          </li>)}</ul>}
        </details>
        {!reports && advisory && <>
          <SubmissionReviewNotice t={t} review={advisory} />
          {(advisory.state === 'failed' || advisory.state === 'stopped') && <Checkbox
            checked={manual.includes(platform)} label={t('editorialDirectReviewAcknowledge')} disabled={checking}
            onChange={value => { setManual(current => value ? [...current, platform] : current.filter(item => item !== platform)) }} />}
        </>}
      </li>
    })}</ul>
  </Modal>
}
