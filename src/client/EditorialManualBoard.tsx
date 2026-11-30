/** Review and export the platform versions of one saved publication draft. */
import { Button, Checkbox, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { editorialLimits, publicationTextFor, publicationTextLength, publicationTextLimits, fitsPublicationText, resolveJuejinArticleOptions, type EditorialPlatform, type EditorialPost, type PostVariant } from '../editorial-contract.ts'
import { manualPublicationContent } from '../manual-publication-contract.ts'
import { requestEditorialReviews } from './api.ts'
import type { PostDraft } from './editorial-draft-recovery.ts'
import type { EditorialMediaIndex } from './EditorialMedia.tsx'
import { SubmissionReviewNotice, submissionReview, type SubmissionReview } from './EditorialPreflight.tsx'
import { EditorialRichText } from './EditorialRichText.tsx'
import { ManualPublication } from './ManualPublication.tsx'
import css from './EditorialPages.module.css'

type Translate = PropsLocale<'redfox-social'>['t']
type ReviewEntry = { readonly fingerprint: string; readonly review: SubmissionReview }

/** Show approval, model advice, and the export actions for every saved version.
 * @param props - Saved revision, approved platforms, and guarded write callbacks.
 * @returns The manual review workbench for the saved draft.
 */
export function EditorialManualBoard({ t, draft, post, media, approved, disabled, editDisabled, nameOf, renderPreview,
  renderEditor, canPrepareReview, requestedReview, onPrepareReview, onCloseReview, onReview, onRecord }: PropsLocale<'redfox-social'> & {
  readonly draft: PostDraft
  readonly post: EditorialPost | undefined
  readonly media: EditorialMediaIndex
  readonly approved: ReadonlySet<EditorialPlatform>
  readonly disabled: boolean
  readonly editDisabled: boolean
  readonly canPrepareReview: boolean
  readonly requestedReview: EditorialPlatform | undefined
  readonly onPrepareReview: (platform: EditorialPlatform) => void
  readonly onCloseReview: () => void
  readonly renderPreview: (variant: PostVariant) => ReactNode
  readonly nameOf: (platform: EditorialPlatform) => string
  readonly onReview: (platform: EditorialPlatform, value: boolean) => void
  readonly renderEditor: (variant: PostVariant) => ReactNode
  readonly onRecord: (platform: EditorialPlatform, url: string) => Promise<boolean>
}): ReactNode {
  const versions = draft.variants.map(variant => {
    const content = post && manualPublicationContent(post, variant.platform)
    return { variant, content, fingerprint: JSON.stringify([content, variant.juejin]) }
  })
  const [excluded, setExcluded] = useState<readonly EditorialPlatform[]>([])
  const [reports, setReports] = useState<Partial<Record<EditorialPlatform, ReviewEntry>>>({})
  const [comparison, setComparison] = useState<{ readonly selection: string; readonly text: string }>()
  const [checking, setChecking] = useState(false)
  const [edit, setEdit] = useState<EditorialPlatform>()
  const current = useRef<AbortController>()
  const included = versions.filter(({ content, variant }) => (content?.title || content?.body) && !excluded.includes(variant.platform))
  const selection = JSON.stringify(included.map(({ variant, fingerprint }) => [variant.platform, fingerprint]))

  useEffect(() => () => { current.current?.abort(); current.current = undefined }, [])

  useEffect(() => {
    if (disabled) current.current?.abort()
  }, [disabled])

  async function runChecks(): Promise<void> {
    if (disabled || edit || current.current || !included.length) return
    const controller = new AbortController()
    const { signal } = controller
    current.current = controller
    setChecking(true)
    setComparison(undefined)
    function report(makeReview: (platform: EditorialPlatform) => SubmissionReview): void {
      if (current.current !== controller) return
      const entries = included.map(({ variant, fingerprint }) => [
        variant.platform, { fingerprint, review: makeReview(variant.platform) },
      ])
      setReports(previous => ({ ...previous, ...Object.fromEntries(entries) }))
    }
    report(() => ({ state: 'checking' }))
    try {
      const input = included.flatMap(({ variant, content }) => {
        if (!content) return []
        const { platform } = variant
        const summary = platform === 'juejin'
          ? resolveJuejinArticleOptions(content.title, content.body, content.topics, variant.juejin).summary : undefined
        return [{ platform, title: content.title, text: content.sourceBody, topics: content.topics, ...(summary && { summary }) }]
      })
      const result = await requestEditorialReviews(input, signal)
      if (signal.aborted) report(() => ({ state: 'stopped' }))
      else if (!result.ok) report(() => submissionReview(result))
      else if (current.current === controller) {
        setComparison({ selection, text: result.comparison })
        report(platform => {
          const entry = result.versions.find(item => item.platform === platform)
          return entry ? { state: 'checked', text: entry.advice } : { state: 'failed', reason: 'modelFailed' }
        })
      }
    } finally {
      if (current.current === controller) {
        current.current = undefined
        setChecking(false)
      }
    }
  }

  return <>
    <div className={css.batchHeader}>
      <p className={css.muted} role="status">{t('manualReviewProgress', { reviewed: approved.size, total: versions.length })}</p>
      {checking
        ? <Button size="sm" variant="outline" onClick={() => { current.current?.abort() }}>{t('manualStopChecks')}</Button>
        : <Button size="sm" variant="outline" disabled={disabled || !!edit || !included.length}
          onClick={() => { void runChecks() }}>{t('manualCheckSelected', { count: included.length })}</Button>}
    </div>
    {!disabled && comparison?.selection === selection && <details className={css.batchDetails} open>
      <summary>{t('manualVersionComparison')}</summary>
      <EditorialRichText t={t} label={t('manualVersionComparison')} value={comparison.text} disabled preview />
    </details>}
    {versions.map(({ variant, content, fingerprint }) => {
      const { platform } = variant
      const name = nameOf(platform)
      const reviewed = approved.has(platform) && !disabled
      const advice = reports[platform]
      const editable = !variant.platformDraft && (variant.publication.state === 'draft' || variant.publication.state === 'scheduled')
      const editing = edit === platform
      const preview = publicationTextFor(draft, variant)
      const limits = publicationTextLimits[platform]
      const max = limits?.combined ?? limits?.body
      const count = limits?.combined === undefined ? Array.from(preview.body).length : publicationTextLength(preview.title, preview.body)
      return <article key={platform} className={css.platformPreview}>
        <header className={css.platformPreviewHeader}>
          <div className={css.platformPreviewStatus}>
            <h3>{name}</h3>
            <small>{t(reviewed ? 'manualReviewed' : 'manualAwaitingReview')}</small>
          </div>
          <small className={css.characterCount} data-over={!fitsPublicationText(platform, preview.title, preview.body)}>
            {max === undefined ? t('editorialPreviewCount', { count }) : `${count}/${max}`}
          </small>
        </header>
        {renderPreview(variant)}
        <div className={css.platformEditor}>
          <div className={css.actions}>
            {editable && <Button size="sm" variant="outline" aria-expanded={editing} disabled={editDisabled || checking}
              onClick={() => { setEdit(editing ? undefined : platform) }}>{t(editing ? 'editorialDoneVersion' : 'manualEditVersion')}</Button>}
            {(content?.title || content?.body) && <Checkbox checked={!excluded.includes(platform)} disabled={disabled || checking}
              label={t('manualCheckPlatform', { platform: name })} onChange={value => {
                setExcluded(previous => value ? previous.filter(item => item !== platform) : [...previous, platform])
              }} />}
          </div>
        {disabled && <Button size="sm" variant="primary" disabled={!canPrepareReview || editing || (!preview.title && !preview.body)}
          onClick={() => { onPrepareReview(platform) }}>{t('manualReviewTitle')}</Button>}
        {!disabled && advice?.fingerprint === fingerprint && <SubmissionReviewNotice t={t} review={advice.review} />}
        {post && !disabled && <>
          <ManualPublication t={t} post={post} platform={platform} name={name} disabled={editing} approved={reviewed} media={media}
            requestedReview={requestedReview === platform} onCloseReview={onCloseReview} onReviewed={value => { onReview(platform, value) }} />
          <ManualResult t={t} variant={variant} canRecord={reviewed && !editing} disabled={editDisabled}
            onRecord={url => onRecord(platform, url)} />
        </>}
        </div>
        {editing && editable && renderEditor(variant)}
      </article>
    })}
  </>
}

function ManualResult({ t, variant, canRecord, disabled, onRecord }: {
  readonly t: Translate
  readonly variant: PostVariant
  readonly canRecord: boolean
  readonly disabled: boolean
  readonly onRecord: (url: string) => Promise<boolean>
}): ReactNode {
  const published = variant.publication.state === 'published' ? variant.publication.url : ''
  const [url, setUrl] = useState(published)
  const [invalid, setInvalid] = useState(false)

  useEffect(() => { setUrl(published); setInvalid(false) }, [published])

  return <>
    {published && <p><a href={published} target="_blank" rel="noreferrer">{t('editorialResultLink')}</a></p>}
    {(canRecord || !!url.trim()) && <form className={css.inlineForm} onSubmit={event => {
      event.preventDefault()
      if (!canRecord || disabled) return
      const target = URL.canParse(url) ? new URL(url) : undefined
      if (target?.protocol !== 'https:' || target.username || target.password || target.href.length > editorialLimits.link) {
        setInvalid(true)
        return
      }
      void onRecord(target.href)
    }}>
      <label>{t('editorialResultLink')}
        <Input type="url" placeholder="https://" maxLength={editorialLimits.link} required value={url}
          onChange={event => { setUrl(event.currentTarget.value); setInvalid(false) }} disabled={disabled || !canRecord} />
      </label>
      <Button type="submit" size="sm" variant="outline" disabled={disabled || !canRecord || !url.trim() || url === published}>
        {t(published ? 'editorialEditPublished' : 'editorialRecordPublished')}
      </Button>
      {invalid && <p className={css.notice} role="alert">{t('editorialInvalid')}</p>}
    </form>}
  </>
}
