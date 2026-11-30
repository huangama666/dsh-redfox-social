/** Read formatted text in the content library without executing uploaded HTML. */
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import DOMPurify from 'dompurify'
import { useMemo, useState, type ReactNode } from 'react'
import { EditorialRichText } from './EditorialRichText.tsx'
import css from './StudioPages.module.css'

const staticPolicy = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; form-action 'none'; base-uri 'none'"

function staticHtml(source: string): string {
  const sanitized = DOMPurify.sanitize(source, {
    WHOLE_DOCUMENT: true,
    FORBID_TAGS: ['noscript', 'base', 'link', 'meta', 'iframe', 'frame', 'object', 'embed', 'set', 'animate', 'animateMotion', 'animateTransform'],
    FORBID_ATTR: ['href', 'xlink:href', 'srcset', 'action', 'formaction'],
    ALLOWED_URI_REGEXP: /^data:(?:image|audio|video|font)\//i,
  })
  const parsed = new DOMParser().parseFromString(sanitized, 'text/html')
  const policy = parsed.createElement('meta')
  policy.httpEquiv = 'Content-Security-Policy'
  policy.content = staticPolicy
  parsed.head.prepend(policy)
  return `<!doctype html>${parsed.documentElement.outerHTML}`
}

/** Show an uploaded Markdown or HTML document and its original source.
 * @param props - The bounded text loaded by the library and its display name.
 * @returns The formatted preview with a source toggle.
 */
export function StudioDocumentPreview({ t, title, text, kind }: PropsLocale<'redfox-social'> & {
  readonly title: string
  readonly text: string
  readonly kind: 'markdown' | 'html'
}): ReactNode {
  const [showSource, setShowSource] = useState(false)
  const html = useMemo(() => kind === 'html' && !showSource ? staticHtml(text) : undefined, [kind, text, showSource])
  return <div className={css.documentPreview}>
    <div className={css.actions}>
      {kind === 'html' && !showSource && <small className={css.muted}>{t('studioStaticPreview')}</small>}
      <Button size="sm" variant="outline" type="button" onClick={() => { setShowSource(value => !value) }}>
        {t(showSource ? 'studioPreview' : 'studioViewSource')}
      </Button>
    </div>
    {showSource ? <pre className={css.previewText}>{text}</pre>
      : kind === 'markdown' ? <EditorialRichText t={t} label={title} value={text} disabled preview />
        : <iframe className={css.previewFrame} title={title} srcDoc={html} sandbox="" />}
  </div>
}
