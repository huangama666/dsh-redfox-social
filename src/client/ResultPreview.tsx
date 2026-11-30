/** Render provider media and article text in the result detail pane. */
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { createElement, useState, type ReactNode } from 'react'
import { publicMediaUrl, type ResultArticleBody, type ResultContent } from './result-content.ts'

type Translate = PropsLocale<'redfox-social'>['t']

const articleTags = new Set([
  'div', 'section', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'hr', 'ol', 'ul', 'li', 'blockquote',
  'strong', 'b', 'em', 'i', 'u', 'del', 's', 'small', 'sub', 'sup', 'span', 'pre', 'code', 'figure', 'figcaption',
  'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'dl', 'dt', 'dd',
])
const hiddenTags = new Set(['script', 'style', 'template', 'noscript', 'iframe', 'object', 'embed', 'svg', 'math', 'form'])
const sentences = new Intl.Segmenter(undefined, { granularity: 'sentence' })

function articleLink(value: string | null): string | undefined {
  const url = value && URL.parse(value.startsWith('//') ? `https:${value}` : value)
  return url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined
}

function ArticleImage({ src, alt, t }: { readonly src: string; readonly alt?: string | undefined; readonly t: Translate }): ReactNode {
  const [failed, setFailed] = useState(false)
  return failed ? <a href={src} target="_blank" rel="noreferrer">{t('openImage')}</a>
    : <img src={src} alt={alt ?? t('resultImage')} loading="lazy" referrerPolicy="no-referrer" onError={() => { setFailed(true) }} />
}

function paragraphs(source: string): string[] {
  const result: string[] = []
  for (const line of source.split(/\r\n?|\n/)) {
    let paragraph = ''
    for (const { segment } of sentences.segment(line)) {
      if (paragraph.length >= 180) {
        result.push(paragraph.trim())
        paragraph = ''
      }
      paragraph += segment
    }
    if (paragraph.trim()) result.push(paragraph.trim())
  }
  return result
}

function renderArticle(body: ResultArticleBody, t: Translate): { readonly nodes: ReactNode; readonly embedded: ReadonlySet<string> } {
  const embedded = new Set<string>()
  if (!body.html) {
    return { nodes: paragraphs(body.source).map((paragraph, index) => <p key={index}>{paragraph}</p>), embedded }
  }

  const template = document.createElement('template')
  template.innerHTML = body.source
  function render(node: Node, key: string, depth: number): ReactNode {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent
    if (!(node instanceof Element) || depth >= 28 || hiddenTags.has(node.localName)) return null
    if (node.localName === 'img') {
      const source = [node.getAttribute('data-src'), node.getAttribute('src')]
        .flatMap(value => value ? publicMediaUrl(value) ?? [] : [])[0]
      if (!source) return null
      embedded.add(source)
      return <ArticleImage key={key} src={source} t={t} alt={node.getAttribute('alt') ?? undefined} />
    }
    const children = Array.from(node.childNodes, (child, index) => render(child, `${key}.${index}`, depth + 1))
    if (node.localName === 'a') {
      const url = articleLink(node.getAttribute('href'))
      return url ? <a key={key} href={url} target="_blank" rel="noreferrer">{children}</a> : children
    }
    if (node.localName === 'br' || node.localName === 'hr') return createElement(node.localName, { key })
    return articleTags.has(node.localName) ? createElement(node.localName, { key }, children) : children
  }
  return { nodes: Array.from(template.content.childNodes, (node, index) => render(node, String(index), 0)), embedded }
}

function InlineVideo({ t, content, findVideo }: {
  readonly t: Translate
  readonly content: ResultContent
  readonly findVideo?: (() => void) | undefined
}): ReactNode {
  const [candidate, setCandidate] = useState(0)
  const video = content.videos[candidate]
  return <div className="rf-video-preview">
    {!video && content.videos.length > 0 && content.cover && <div className="rf-image-gallery" data-single="true">
      <ArticleImage key={content.cover} src={content.cover} t={t} />
    </div>}
    {video ? <video key={video} src={video} poster={content.cover} controls playsInline preload="none" tabIndex={0}
      aria-label={t('resultVideo')}
      onError={() => { setCandidate(index => index + 1) }} /> : <div className="rf-media-unavailable">
      <p>{t(content.videos.length ? 'videoLoadFailed' : 'videoUnavailable')}</p>
      {findVideo && <Button variant="outline" size="sm" onClick={findVideo}>{t('queryWorkDetail')}</Button>}
    </div>}
    {content.original && <a href={content.original} target="_blank" rel="noreferrer">{t('openOriginal')}</a>}
    {!video && !content.original && content.videos[0]
      && <a href={content.videos[0]} target="_blank" rel="noreferrer">{t('openVideo')}</a>}
  </div>
}

/** Place playable media, photos and structured article markup above the result's metadata.
 * @param props - Provider content, localized text, and an optional documented detail lookup.
 * @returns Inline previews backed by the current result.
 */
export function ResultPreview({ t, content, findVideo }: {
  readonly t: Translate
  readonly content: ResultContent
  readonly findVideo?: (() => void) | undefined
}): ReactNode {
  const article = content.body && renderArticle(content.body, t)
  const showVideo = content.videos.length > 0 || findVideo !== undefined
  const images = [...new Set([...(!content.videos.length && content.cover ? [content.cover] : []), ...content.images])]
    .filter(image => !article || !article.embedded.has(image))
  return <div className="rf-content-preview">
    {showVideo && <InlineVideo key={content.videos.join('\0')} t={t} content={content} findVideo={findVideo} />}
    {article && <article className="rf-article" aria-label={t('articleBody')}>{article.nodes}</article>}
    {images.length > 0 && <div className="rf-image-gallery" data-single={images.length === 1} aria-label={t('resultImages')}>
      {images.map(image => <ArticleImage key={image} src={image} t={t} />)}
    </div>}
    {!showVideo && content.original && <a href={content.original} target="_blank" rel="noreferrer">{t('openOriginal')}</a>}
  </div>
}
