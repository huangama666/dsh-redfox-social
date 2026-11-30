/** Confirm and report one public submission of a saved platform draft. */
import { Button, Checkbox, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useMemo, useRef, useState } from 'react'
import { sameDirectSubmission, type DirectSubmissionDraft, type EditorialPost, type EditorialSubmissionResult } from '../editorial-contract.ts'
import type { DirectPublishPlatform, PublicationRetryId } from '../platform-account-contract.ts'
import { requestEditorialReview } from './api.ts'
import { publishPlatformPost } from './editorial-api.ts'
import { EditorialMediaList, type EditorialMediaIndex } from './EditorialMedia.tsx'
import { latestPublicationAttempt, retryablePublication, usePublicationHistory } from './EditorialPublicationHistory.tsx'
import { SubmissionReviewNotice, submissionReview, type SubmissionReview } from './EditorialPreflight.tsx'
import { publicationFailureReport, restorePublicationFailure } from './publication-failure.ts'
import { DouyinPublicationVerification } from './DouyinPublicationVerification.tsx'
import css from './EditorialPages.module.css'

type Confirmation = {
  readonly post: EditorialPost
  readonly platform: DirectPublishPlatform
  readonly draft: DirectSubmissionDraft
  readonly review: SubmissionReview
  readonly manual: boolean
  readonly retry?: { readonly retryId: PublicationRetryId; readonly code: number }
}

/** Render explicit confirmation and the result of a platform submission.
 * @param props - Exact saved draft, reviewed text, and refresh callback.
 * @returns Action and status for the current platform version.
 */
export function EditorialDirectSubmit({ t, post, platform, name, draft, mediaIndex, disabled, onPublished }: PropsLocale<'redfox-social'> & {
  readonly post: EditorialPost | undefined
  readonly platform: DirectPublishPlatform
  readonly name: string
  readonly draft: DirectSubmissionDraft | undefined
  readonly mediaIndex: EditorialMediaIndex
  readonly disabled: boolean
  readonly onPublished: (id: EditorialPost['id']) => void
}) {
  const [confirmation, setConfirmation] = useState<Confirmation>()
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState<{ readonly key: string; readonly result: EditorialSubmissionResult }>()
  const postId = post?.id
  const revision = post?.revision
  const key = `${postId}/${revision}/${platform}`
  const restored = useMemo(() => postId !== undefined && revision !== undefined
    ? restorePublicationFailure({ id: postId, revision }, platform) : undefined, [postId, revision, platform])
  const result = busy ? undefined : attempt?.key === key ? attempt.result : restored
  const { current: history, refresh: refreshHistory } = usePublicationHistory(postId, revision)
  const previous = latestPublicationAttempt(history?.rows, platform)
  const unresolved = previous?.state === 'started' || previous?.state === 'uncertain'
  const alreadySubmitted = previous?.state === 'accepted' || previous?.state === 'published'
  const retry = unresolved || alreadySubmitted ? undefined
    : result?.state === 'rejected' && result.retryId !== undefined ? { retryId: result.retryId, code: result.code }
    : result?.state === 'uncertain' || result?.state === 'published' || result?.state === 'accepted'
      || (result?.state === 'blocked' && result.reason === 'retryUnavailable') ? undefined : retryablePublication(history?.rows, platform)
  const failure = result?.state === 'blocked' || result?.state === 'uncertain' || result?.state === 'rejected'
    ? publicationFailureReport(result)
    : !busy && unresolved ? publicationFailureReport({ state: 'uncertain', reason: previous.state === 'uncertain' ? previous.reason : 'priorAttempt' }) : undefined
  const active = useRef<AbortController>()
  const reviewing = useRef<AbortController>()
  const locked = disabled || !draft || !post || busy || unresolved || alreadySubmitted
  const reviewed = confirmation?.review.state === 'checked' || (confirmation?.manual === true
    && (confirmation.review.state === 'failed' || confirmation.review.state === 'stopped'))
  const unchanged = confirmation !== undefined && platform === confirmation.platform && post?.id === confirmation.post.id
    && post.revision === confirmation.post.revision && sameDirectSubmission(draft, confirmation.draft)

  useEffect(() => () => { active.current?.abort(); reviewing.current?.abort() }, [])

  function stopReview(): void {
    reviewing.current?.abort()
    reviewing.current = undefined
    setConfirmation(value => value && { ...value, review: { state: 'stopped' } })
  }

  function close(): void {
    reviewing.current?.abort()
    reviewing.current = undefined
    setConfirmation(undefined)
  }

  async function check(saved: EditorialPost, input: DirectSubmissionDraft, rejectedAttempt = retry): Promise<void> {
    if (reviewing.current) return
    const controller = new AbortController()
    reviewing.current = controller
    setConfirmation({ post: saved, platform, draft: input, review: { state: 'checking' }, manual: false,
      ...(rejectedAttempt && { retry: rejectedAttempt }) })
    try {
      const value = await requestEditorialReview({ title: input.title, text: input.body, platform,
        ...(input.topics?.length && { topics: input.topics }), ...(input.juejin && { summary: input.juejin.summary }),
      }, controller.signal)
      if (reviewing.current === controller && !controller.signal.aborted) {
        setConfirmation(current => current && { ...current, review: submissionReview(value) })
      }
    } finally {
      if (reviewing.current === controller) reviewing.current = undefined
    }
  }

  async function confirm(): Promise<void> {
    if (locked || !confirmation || !unchanged || !reviewed || active.current) return
    const saved = confirmation.post
    const control = new AbortController()
    active.current = control
    setConfirmation(undefined)
    setBusy(true)
    try {
      const value = await publishPlatformPost(saved, confirmation.platform, control.signal, confirmation.retry?.retryId)
      if (control.signal.aborted) return
      setAttempt({ key, result: value })
      refreshHistory()
      if ((value.state === 'published' || value.state === 'accepted') && value.saved) onPublished(saved.id)
    } finally {
      if (active.current === control) active.current = undefined
      if (!control.signal.aborted) setBusy(false)
    }
  }

  return <div className={css.form}>
    <Button size="sm" variant="primary" className={css.fitAction}
      disabled={locked || result?.state === 'published' || result?.state === 'accepted' || result?.state === 'uncertain'
        || (result?.state === 'rejected' && retry === undefined)}
      onClick={() => { if (post && draft) void check(post, draft) }}>
      {t(busy ? 'editorialDirectSubmitting' : retry ? 'publicationRetryAction' : 'editorialDirectSubmit', { platform: name })}</Button>
    <DouyinPublicationVerification t={t} active={platform === 'douyin' && busy} />
    {confirmation && <Modal open onClose={close}
      title={t('editorialDirectConfirmTitle', { platform: name })} closeLabel={t('close')}
      footer={<div className={css.actions}>
        <Button onClick={close}>{t('close')}</Button>
        {confirmation.review.state === 'checking' && <Button variant="outline" onClick={stopReview}>
          {t('editorialDirectReviewStop')}</Button>}
        {(confirmation.review.state === 'failed' || confirmation.review.state === 'stopped') &&
          <Button variant="outline" disabled={locked || !unchanged}
            onClick={() => { void check(confirmation.post, confirmation.draft, confirmation.retry) }}>{t('editorialDirectReviewRetry')}</Button>}
        <Button variant="primary" disabled={locked || !unchanged || !reviewed} onClick={() => { void confirm() }}>
          {t(confirmation.retry ? 'publicationRetryConfirm' : 'editorialDirectConfirm')}</Button>
      </div>}>
      <p>{t('editorialDirectConfirmText', { platform: name })}</p>
      {confirmation.retry && <p>{t('publicationRetryReview', { code: confirmation.retry.code })}</p>}
      <section className={css.preview}>
        <strong>{confirmation.draft.title}</strong>
        {confirmation.draft.body && <p className={css.previewText}>{confirmation.draft.body}</p>}
        {!!confirmation.draft.topics?.length && <dl className={css.counts}>
          <div><dt>{t('editorialTopics')}</dt><dd>{confirmation.draft.topics.join(' · ')}</dd></div>
        </dl>}
        {confirmation.draft.juejin && <dl className={css.counts}>
          <div><dt>{t('editorialJuejinCategory')}</dt><dd>{confirmation.draft.juejin.category}</dd></div>
          <div><dt>{t('editorialJuejinTag')}</dt><dd>{confirmation.draft.juejin.tag}</dd></div>
          <div><dt>{t('editorialJuejinSummary')}</dt><dd>{confirmation.draft.juejin.summary}</dd></div>
        </dl>}
        <EditorialMediaList t={t} ids={confirmation.draft.mediaAssets} index={mediaIndex} preview />
      </section>
      <p>{t('editorialDirectReviewIntro')}</p>
      {!unchanged && <p role="alert" className={css.notice}>{t('editorialPreflightChanged')}</p>}
      <SubmissionReviewNotice t={t} review={confirmation.review} />
      {(confirmation.review.state === 'failed' || confirmation.review.state === 'stopped') && <Checkbox
        label={t('editorialDirectReviewAcknowledge')} checked={confirmation.manual} disabled={locked || !unchanged}
        onChange={manual => { setConfirmation(value => value && { ...value, manual }) }} />}
    </Modal>}
    {result?.state === 'published' && <p role="status">{t(result.saved ? 'editorialDirectPublished' : 'editorialDirectUnsaved', { platform: name })}{' '}
      <a href={result.url} target="_blank" rel="noreferrer">{t('editorialResultLink')}</a></p>}
    {result?.state === 'accepted' && <p role="status">{t(result.saved ? 'editorialCreatorAccepted' : 'editorialCreatorAcceptedUnsaved',
      { platform: name, id: result.id })}</p>}
    {failure && <p role="alert">{t(failure.label, failure.code === undefined ? undefined : { code: failure.code })}</p>}
  </div>
}
