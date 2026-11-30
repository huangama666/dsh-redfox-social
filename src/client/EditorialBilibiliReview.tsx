/** Review the official Bilibili form before committing its pending submission. */
import { Button, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { BilibiliReview, EditorialPost, PublicationHandoffResult } from '../editorial-contract.ts'
import type { ComposerDraft, PublicationRetryId } from '../platform-account-contract.ts'
import { requestBilibiliReview, requestPublicationHandoff } from './editorial-api.ts'
import { EditorialMediaList, type EditorialMediaIndex } from './EditorialMedia.tsx'
import { publicationFailureReport } from './publication-failure.ts'
import css from './EditorialPages.module.css'

/** Confirm the settings already selected in Bilibili's native editor.
 * @param props - Saved draft, prepared video, current handoff, and outcome callback.
 * @returns The review button and explicit confirmation dialog.
 */
export function EditorialBilibiliReview({ t, post, draft, media, disabled, rejection, onOutcome }: PropsLocale<'redfox-social'> & {
  readonly post: EditorialPost
  readonly draft: ComposerDraft
  readonly media: EditorialMediaIndex
  readonly disabled: boolean
  readonly rejection?: { readonly retryId: PublicationRetryId; readonly code: number }
  readonly onOutcome: (result: PublicationHandoffResult) => void
}): ReactNode {
  const active = useRef<AbortController>()
  const [review, setReview] = useState<{ readonly token: string; readonly settings: BilibiliReview; readonly revision: number }>()
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<ReturnType<typeof publicationFailureReport>>()
  const [retryCode, setRetryCode] = useState<number>()
  useEffect(() => () => { active.current?.abort() }, [])

  async function act(token?: string): Promise<void> {
    if (active.current || disabled) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setFeedback(undefined)
    if (token) setReview(undefined)
    try {
      if (!token && rejection) {
        const opened = await requestPublicationHandoff('open', post, 'bilibili', controller.signal, rejection.retryId)
        if (controller.signal.aborted) return
        if (opened.state === 'blocked') { setFeedback(publicationFailureReport(opened)); return }
        onOutcome(opened)
        if (opened.state !== 'waiting') return
        setRetryCode(rejection.code)
      }
      const result = await requestBilibiliReview(post, controller.signal, token)
      if (controller.signal.aborted) return
      if (result.state === 'reviewed') setReview({ token: result.token, settings: result.settings, revision: post.revision })
      else if (result.state === 'blocked') setFeedback(publicationFailureReport(result))
      else {
        if (result.state !== 'waiting') setRetryCode(undefined)
        onOutcome(result)
      }
    } finally {
      active.current = undefined
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return <div className={css.form}>
    <div className={css.actions}>
      <Button size="sm" variant="primary" disabled={disabled || busy} onClick={() => { void act() }}>
        {t(busy ? 'platformAccountsBusyAction' : rejection ? 'publicationRetryAction' : 'editorialBilibiliReview')}
      </Button>
    </div>
    {feedback && <p role="alert">{t(feedback.label, feedback.code === undefined ? undefined : { code: feedback.code })}</p>}
    <Modal open={review !== undefined} title={t('editorialBilibiliReview')} closeLabel={t('close')} onClose={() => { setReview(undefined) }}>
      {review && <section className={css.preview}>
        {retryCode !== undefined && <p>{t('publicationRetryReview', { code: retryCode })}</p>}
        <strong>{draft.title}</strong>
        {draft.body && <p className={css.previewText}>{draft.body}</p>}
        <EditorialMediaList t={t} ids={draft.mediaAssets ?? []} index={media} preview />
        <dl className={css.counts}>
          <div><dt>{t('editorialBilibiliCategory')}</dt><dd>{review.settings.category}</dd></div>
          <div><dt>{t('editorialBilibiliDeclaration')}</dt><dd>{review.settings.declaration}</dd></div>
          <div><dt>{t('editorialBilibiliTags')}</dt><dd>{review.settings.tags.join(' · ')}</dd></div>
        </dl>
      </section>}
      <div className={css.actions}>
        <Button onClick={() => { setReview(undefined) }}>{t('close')}</Button>
        <Button variant="primary" disabled={!review || review.revision !== post.revision || disabled || busy}
          onClick={() => { if (review) void act(review.token) }}>{t(retryCode === undefined ? 'editorialBilibiliConfirm' : 'publicationRetryConfirm')}</Button>
      </div>
    </Modal>
  </div>
}
