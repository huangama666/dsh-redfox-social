/** Review the current draft before choosing a publishing action. */
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { editorialLimits, fitsPublicationText, publicationTextFor, publicationTextLength, publicationTextLimits,
  resolveJuejinArticleOptions, suggestedPublicationTitle, type EditorialPlatform } from '../editorial-contract.ts'
import type { BreakdownResult } from '../wire.ts'
import { requestEditorialReview } from './api.ts'
import { editorialAssetWarning } from './editorial-composer-plan.ts'
import type { PostDraft } from './editorial-draft-recovery.ts'
import type { EditorialMediaIndex } from './EditorialMedia.tsx'
import { EditorialRichText } from './EditorialRichText.tsx'
import type { CopyKey } from './locales.ts'
import css from './EditorialPages.module.css'

const reviewFailures = {
  invalid: 'editorialInvalid', modelMissing: 'editorialBatchRewriteNoModel',
  modelFailed: 'editorialPreflightFailed', cancelled: 'editorialPreflightStopped',
  sensitiveContent: 'editorialSensitiveContent',
} as const satisfies Record<Extract<BreakdownResult, { ok: false }>['reason'], CopyKey>

/** Check the local text and media, then optionally request an advisory model review.
 * @param props - Source draft snapshot, initial platform selection, and asset metadata.
 * @returns An inline review of the current draft.
 */
export function EditorialPreflight({ t, post, current, platform, nameOf, media, onClose }: PropsLocale<'redfox-social'> & {
  readonly post: PostDraft
  readonly current: boolean
  readonly platform: EditorialPlatform | undefined
  readonly nameOf: (platform: EditorialPlatform) => string
  readonly media: EditorialMediaIndex
  readonly onClose: () => void
}): ReactNode {
  const active = useRef<AbortController>()
  const [target, setTarget] = useState<EditorialPlatform | ''>(platform ?? '')
  const [report, setReport] = useState<string>()
  const [notice, setNotice] = useState<CopyKey>()
  const [working, setWorking] = useState(false)
  const variant = post.variants.find(item => item.platform === target)
  const { title, body, topics } = variant ? publicationTextFor(post, variant) : {
    title: post.title.trim() || suggestedPublicationTitle(post.body), body: post.body.trim(), topics: post.topics ?? [],
  }
  const summary = variant?.platform === 'juejin' ? resolveJuejinArticleOptions(title, body, topics, variant.juejin).summary : undefined
  const assets = variant?.mediaAssets ?? post.mediaAssets
  const links = new Set(post.mediaText.trim().split(/\s*\r?\n\s*/u).filter(Boolean)).size
  const limits = target ? publicationTextLimits[target] : undefined
  const textFits = target ? fitsPublicationText(target, title, body) : true
  const assetCheck = editorialAssetWarning(target, assets, media)
  const validInput = (title || body) && title.length <= editorialLimits.title && body.length <= editorialLimits.body

  useEffect(() => () => { active.current?.abort(); active.current = undefined }, [])

  async function run(): Promise<void> {
    if (active.current || !validInput || !current) return
    const controller = new AbortController()
    active.current = controller
    setWorking(true)
    setNotice(undefined)
    setReport(undefined)
    try {
      const result = await requestEditorialReview({ title, text: body, ...(target && { platform: target }),
        ...(topics.length && { topics }), ...(summary && { summary }) }, controller.signal)
      if (controller.signal.aborted) return
      if (result.ok) setReport(result.text)
      else setNotice(reviewFailures[result.reason])
    } finally {
      if (active.current === controller) {
        active.current = undefined
        setWorking(false)
      }
    }
  }

  return <section className={css.card} aria-label={t('editorialRunPreflight')}>
    <h3>{t('editorialRunPreflight')}</h3>
    <p className={css.muted}>{t('editorialPreflightIntro')}</p>
    <div className={css.form}>
      <label>{t('editorialPreflightVersion')}
        <select className={css.control} value={target} disabled={working || !current} onChange={event => {
          const value = post.variants.find(item => item.platform === event.currentTarget.value)?.platform
          setTarget(value ?? '')
          setReport(undefined)
          setNotice(undefined)
        }}>
          <option value="">{t('editorialWorkingDraft')}</option>
          {post.variants.map(item => <option key={item.platform} value={item.platform}>{nameOf(item.platform)}</option>)}
        </select>
      </label>
      <dl className={css.counts}>
        <div><dt>{t('editorialTitleCount')}</dt><dd>{Array.from(title).length}{limits?.title !== undefined && ` / ${limits.title}`}</dd></div>
        <div><dt>{t('editorialBodyCount')}</dt><dd>{Array.from(body).length}{limits?.body !== undefined && ` / ${limits.body}`}</dd></div>
        {limits?.combined !== undefined && <div><dt>{t('editorialPreflightCombined')}</dt><dd>{publicationTextLength(title, body)} / {limits.combined}</dd></div>}
        <div><dt>{t('editorialMediaCount')}</dt><dd>{assets.length + links}</dd></div>
      </dl>
      {!title && <p className={css.notice}>{t('editorialPreflightMissingTitle')}</p>}
      {!textFits && <p className={css.notice}>{t('editorialPreflightTextBounds')}</p>}
      {assetCheck && <p className={css.muted}>{t(assetCheck)}</p>}
      {!current && <p role="alert" className={css.notice}>{t('editorialPreflightChanged')}</p>}
      {notice && <p role="status" className={css.notice}>{t(notice)}</p>}
      {working && <p role="status">{t('editorialPreflightWorking')}</p>}
      {report && <EditorialRichText t={t} label={t('editorialRunPreflight')} value={report} disabled preview />}
    </div>
    <div className={css.actions}>
      <Button onClick={onClose}>{t('close')}</Button>
      {working ? <Button variant="outline" onClick={() => {
        active.current?.abort()
        setNotice('editorialPreflightStopped')
      }}>{t('editorialBatchRewriteStop')}</Button> : <Button variant="primary" disabled={!validInput || !current}
        onClick={() => { void run() }}>{t('editorialPreflightRunModel')}</Button>}
    </div>
  </section>
}

/** Status of an advisory review for the exact text in a direct submission preview. */
export type SubmissionReview =
  | { readonly state: 'queued' | 'checking' | 'stopped' }
  | { readonly state: 'checked'; readonly text: string }
  | { readonly state: 'failed'; readonly reason: Extract<BreakdownResult, { ok: false }>['reason'] }

/** Convert a model result into a confirmation status.
 * @param result - Advice or a structured failure returned by the Host.
 * @returns The completed or unavailable advisory state.
 */
export function submissionReview(result: BreakdownResult): SubmissionReview {
  if (result.ok) return { state: 'checked', text: result.text }
  return { state: 'failed', reason: result.reason }
}

/** Render advice and report interruptions or missing model access.
 * @param props - Localized copy and the current advisory state.
 * @returns Read-only advice or the status of the check.
 */
export function SubmissionReviewNotice({ t, review }: PropsLocale<'redfox-social'> & { readonly review: SubmissionReview }): ReactNode {
  if (review.state === 'checked') {
    return <details className={css.batchDetails} open>
      <summary>{t('editorialDirectModelReview')}</summary>
      <EditorialRichText t={t} label={t('editorialDirectModelReview')} value={review.text} disabled preview />
    </details>
  }
  const label = review.state === 'failed' ? review.reason === 'modelMissing' ? 'editorialDirectReviewNoModel' : reviewFailures[review.reason]
    : review.state === 'queued' ? 'editorialBatchReviewPending'
      : review.state === 'checking' ? 'editorialPreflightWorking' : 'editorialBatchReviewStopped'
  return <p className={css.notice} role="status">{t(label)}</p>
}
