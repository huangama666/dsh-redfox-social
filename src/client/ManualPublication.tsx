/** Review one saved platform revision before copying or exporting its content. */
import { Button, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fitsPublicationText, type EditorialPlatform, type EditorialPost } from '../editorial-contract.ts'
import {
  MANUAL_PUBLICATION_PATH, manualBodyText, manualCreatorUrls, manualFullText, manualPublicationContent, manualTopicText,
  type ManualPublicationFailure, type ManualPublicationFormat,
} from '../manual-publication-contract.ts'
import { providerRecord } from '../result-records.ts'
import { EditorialMediaList, type EditorialMediaIndex } from './EditorialMedia.tsx'
import { EditorialRichText } from './EditorialRichText.tsx'
import { WechatArticlePreview } from './WechatArticlePreview.tsx'
import type { CopyKey } from './locales.ts'
import { startManualPackageDownload } from './manual-package-download.ts'
import css from './EditorialPages.module.css'

type Work = 'check' | 'zip' | 'html' | 'clipboard'
type Notice = { readonly label: CopyKey; readonly error?: true }
const failures = {
  invalid: 'manualPackageInvalid', conflict: 'manualPackageConflict', media: 'manualPackageMedia',
  imageMessageMedia: 'manualImageMessageMedia',
  tooLarge: 'manualPackageTooLarge', archiveTooLarge: 'manualArchiveTooLarge', unavailable: 'manualPackageUnavailable',
} as const satisfies Record<ManualPublicationFailure, CopyKey>

function packageUrl(post: EditorialPost, platform: EditorialPlatform, format: ManualPublicationFormat): URL {
  const url = new URL(MANUAL_PUBLICATION_PATH.slice(1), document.baseURI)
  url.search = new URLSearchParams({ postId: post.id, revision: String(post.revision), platform, format, reviewed: 'true' }).toString()
  return url
}

async function requestPackage(url: URL, signal: AbortSignal): Promise<Response | Notice> {
  try {
    const response = await fetch(url, { signal, credentials: 'same-origin', redirect: 'error' })
    if (response.ok) return response
    const payload = providerRecord(await response.json().catch(() => undefined))
    const reason = Object.keys(failures).find(key => key === payload?.reason) as ManualPublicationFailure | undefined
    return { label: failures[reason ?? 'unavailable'], error: true }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return { label: failures.unavailable, error: true }
  }
}

/** Show the per-platform review and manually export the exact reviewed revision.
 * @param props - Saved post, target platform, optional media preview, and editing state.
 * @returns Review, clipboard, official editor, and downloadable packaging actions.
 */
export function ManualPublication({ t, post, platform, name, disabled, approved, media, requestedReview, onCloseReview, onReviewed }: PropsLocale<'redfox-social'> & {
  readonly post: EditorialPost
  readonly platform: EditorialPlatform
  readonly name: string
  readonly disabled: boolean
  readonly approved: boolean
  readonly requestedReview: boolean
  readonly onCloseReview: () => void
  readonly media: EditorialMediaIndex
  readonly onReviewed: (reviewed: boolean) => void
}): ReactNode {
  const content = manualPublicationContent(post, platform)
  const request = useRef<AbortController>()
  const [reviewing, setReviewing] = useState(false)
  const [busy, setBusy] = useState<Work>()
  const [notice, setNotice] = useState<Notice>()
  const reviewed = approved && !disabled
  const reviewOpen = requestedReview || reviewing
  const wechat = platform === 'gongzhonghao'
  const article = wechat && content?.wechatKind === 'article'
  const imageMessage = wechat && content?.wechatKind === 'image'
  const home = manualCreatorUrls[platform]
  const topics = content && manualTopicText(content.topics)
  const copyBody = content && manualBodyText(content)
  const full = content && manualFullText(content)

  useEffect(() => () => {
    const pending = request.current
    request.current = undefined
    pending?.abort()
  }, [])

  useEffect(() => {
    if (disabled) request.current?.abort()
  }, [disabled])

  function begin(work: Work): AbortController | undefined {
    if (disabled || request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(work)
    setNotice(undefined)
    return controller
  }

  function finish(controller: AbortController): void {
    if (request.current !== controller) return
    request.current = undefined
    setBusy(undefined)
  }

  function closeReview(): void {
    setReviewing(false)
    if (requestedReview) onCloseReview()
  }

  function withdraw(): void {
    onReviewed(false)
    setNotice(undefined)
  }

  async function confirmReview(): Promise<void> {
    const controller = begin('check')
    if (!controller) return
    try {
      const result = await requestPackage(packageUrl(post, platform, 'check'), controller.signal)
      if (controller.signal.aborted) return
      if (!(result instanceof Response)) {
        setNotice(result)
        return
      }
      onReviewed(true)
      closeReview()
    } finally {
      finish(controller)
    }
  }

  async function copyText(value: string): Promise<void> {
    if (!reviewed || !value || busy) return
    try {
      await navigator.clipboard.writeText(value)
      setNotice({ label: 'editorialCopied' })
    } catch (error) {
      if (!(error instanceof Error)) throw error
      setNotice({ label: 'editorialCopyFailed', error: true })
    }
  }

  async function copyRich(): Promise<void> {
    if (!reviewed || !content) return
    const controller = begin('clipboard')
    if (!controller) return
    let hostFailure: Notice | undefined
    try {
      const clipboard = (navigator as Partial<Navigator>).clipboard
      if (typeof ClipboardItem !== 'function' || !clipboard) {
        setNotice({ label: 'manualRichFailed', error: true })
        return
      }
      const html = requestPackage(packageUrl(post, platform, 'clipboard'), controller.signal).then(async (response) => {
        if (response instanceof Response) return new Blob([await response.text()], { type: 'text/html' })
        hostFailure = response
        throw new Error('Manual package HTML unavailable')
      })
      try {
        await clipboard.write([new ClipboardItem({
          'text/html': html,
          'text/plain': new Blob([[content.title, content.body].filter(Boolean).join('\n\n')], { type: 'text/plain' }),
        })])
        if (!controller.signal.aborted) setNotice({ label: 'manualRichCopied' })
      } catch (error) {
        void html.catch(() => undefined)
        if (!(error instanceof Error)) throw error
        if (!controller.signal.aborted) setNotice(hostFailure ?? { label: 'manualRichFailed', error: true })
      }
    } finally {
      controller.abort()
      finish(controller)
    }
  }

  async function download(format: 'zip' | 'html'): Promise<void> {
    if (!reviewed) return
    const controller = begin(format)
    if (!controller) return
    try {
      const url = packageUrl(post, platform, format)
      const result = await requestPackage(packageUrl(post, platform, format === 'zip' ? 'check' : 'check-html'), controller.signal)
      if (controller.signal.aborted) return
      if (!(result instanceof Response)) {
        setNotice(result)
        return
      }
      const filename = `redfox-${platform}-${post.id.slice(0, 8)}-r${post.revision}.${format}`
      startManualPackageDownload(url, filename)
      setNotice({ label: 'manualDownloadStarted' })
    } catch (error) {
      if (!(error instanceof Error)) throw error
      if (!controller.signal.aborted) setNotice({ label: failures.unavailable, error: true })
    } finally {
      finish(controller)
    }
  }

  if (!content) return <p className={css.muted}>{t('editorialVersionNeedsContent')}</p>
  const feedback = notice && <p className={notice.error ? css.notice : css.muted} role={notice.error ? 'alert' : 'status'}>{t(notice.label)}</p>
  return <div className={css.form}>
    <div className={css.actions}>
      <Button size="sm" variant={reviewed ? 'outline' : 'primary'} disabled={disabled || !!busy}
        onClick={() => { setNotice(undefined); setReviewing(true) }}>{t('manualReviewTitle')}</Button>
      {reviewed && <Button size="sm" variant="ghost" disabled={!!busy} onClick={withdraw}>{t('manualClearReview')}</Button>}
    </div>
    {reviewed && <>
      <div className={css.actions}>
        <Button size="sm" variant="outline" disabled={!content.title || !!busy} onClick={() => { void copyText(content.title) }}>{t('manualCopyTitle')}</Button>
        <Button size="sm" variant="outline" disabled={!copyBody || !!busy} onClick={() => { if (copyBody) void copyText(copyBody) }}>{t('manualCopyBody')}</Button>
        <Button size="sm" variant="outline" disabled={!full || !!busy} onClick={() => { if (full) void copyText(full) }}>{t('manualCopyFull')}</Button>
        {!!topics && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => { void copyText(topics) }}>{t('manualCopyTopics')}</Button>}
        {article && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => { void copyRich() }}>{t('manualCopyRich')}</Button>}
      </div>
      <div className={css.actions}>
        <Button size="sm" variant="outline" disabled={!!busy} onClick={() => { void download('zip') }}>
          {t(busy === 'zip' ? 'manualDownloading' : 'manualDownloadZip')}
        </Button>
        {article && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => { void download('html') }}>
          {t(busy === 'html' ? 'manualDownloading' : 'manualDownloadHtml')}
        </Button>}
        <a href={home} target="_blank" rel="noreferrer">{t(imageMessage ? 'editorialWechatImageOpen' : 'editorialComposerLink')}</a>
      </div>
      <p className={css.muted}>{t(imageMessage ? 'editorialWechatImageGuide' : 'manualTips')}</p>
    </>}
    {!reviewOpen && feedback}
    {reviewOpen && !disabled && <Modal open onClose={() => { if (!busy) closeReview() }} title={t('manualReviewPlatform', { platform: name })} closeLabel={t('close')}
      className={css.batchModal ?? ''} contentClassName={css.batchModalContent ?? ''}
      description={t('manualReviewDescription')} footer={<div className={css.actions}>
        <Button disabled={!!busy} onClick={closeReview}>{t('close')}</Button>
        <Button variant="primary" disabled={disabled || !!busy} onClick={() => { void confirmReview() }}>{t('manualConfirmReview')}</Button>
      </div>}>
      <div className={css.form} aria-busy={busy === 'check'}>
        <p className={css.muted}>{t('manualReviewRevision', { revision: post.revision })}</p>
        <aside className={css.preview}>
          {article ? <WechatArticlePreview title={content.title} body={content.body} theme={content.wechatTheme}
            metadata={content} images={content.mediaAssets.flatMap(id => {
              const item = media.assets.get(id)
              return item ? [item] : []
            })} /> : <>
            {content.title && <strong>{content.title}</strong>}
            {content.body && (platform === 'juejin'
              ? <EditorialRichText t={t} label={t('editorialPreview')} value={content.body} disabled preview />
              : <p className={css.previewText}>{content.body}</p>)}
          </>}
          {!!topics && <div><p>{t('manualTopics')}</p><p className={css.previewText}>{topics}</p></div>}
          <EditorialMediaList t={t} ids={content.mediaAssets} index={media} preview />
          {!!content.mediaLinks.length && <ul className={css.mediaList}>{content.mediaLinks.map(link => <li key={link}>
            <a href={link} target="_blank" rel="noreferrer">{link}</a>
          </li>)}</ul>}
        </aside>
        {!fitsPublicationText(platform, content.title, content.body) && <p className={css.notice}>{t('editorialPreflightTextBounds')}</p>}
        {feedback}
      </div>
    </Modal>}
  </div>
}
