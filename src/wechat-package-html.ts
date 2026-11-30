/** Passive WeChat article markup for a package preview or rich-text clipboard handoff. */
import type { PostVariant, WechatDraftTheme } from './editorial-contract.ts'
import { referencedStudioImage, type StudioArtifactId } from './studio-contract.ts'
import { renderWechatMarkdown } from './wechat-markdown.ts'
import { wechatStyle } from './wechat-style.ts'

/** Reviewed local image and its portable path or inline raster URL. */
export interface WechatPackageImage {
  readonly id: StudioArtifactId
  readonly name: string
  readonly src: string
}

/** Optional byline and original-link metadata shown with a WeChat version. */
export type WechatPackageMetadata = Pick<PostVariant, 'wechatKind' | 'wechatAuthor' | 'wechatSourceUrl'>

const imageTag = /<img src="([^"]*)" alt="([^"]*)"[^>]*>/gu

/** Identify Markdown's explicit library image references.
 * @param body - Saved article Markdown.
 * @returns Local image IDs required for its portable HTML.
 */
export function wechatPackageReferences(body: string): ReadonlySet<StudioArtifactId> {
  const references = new Set<StudioArtifactId>()
  for (const [, source] of renderWechatMarkdown(body).matchAll(imageTag)) {
    if (!source) continue
    const id = referencedStudioImage(source)
    if (id) references.add(id)
  }
  return references
}

function escapeMarkup(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function imageMarkup(source: string, escapedLabel: string): string {
  return `<img src="${escapeMarkup(source)}" alt="${escapedLabel}" style="max-width:100%;height:auto;vertical-align:middle" />`
}

function originalLink(value: string | undefined): string {
  if (!value) return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch (error) {
    if (error instanceof TypeError) return ''
    throw error
  }
}

/** Render sanitized Markdown with inline styles and reviewed media only.
 * @param title - Plain title of the saved platform revision.
 * @param body - Markdown authored in the editorial editor.
 * @param images - Images selected for the revision with safe, producer-owned URLs.
 * @param theme - Saved article palette shared with the DSH WeChat editor.
 * @param document - Include standalone HTML chrome, rather than the clipboard article fragment.
 * @param metadata - Optional author and original-link fields.
 * @returns Passive article markup without executable elements or remote image requests.
 */
export function renderWechatPackageHtml(
  title: string, body: string, images: readonly WechatPackageImage[], theme: WechatDraftTheme, document: boolean,
  metadata: WechatPackageMetadata = {},
): string {
  const { accent, ink, muted, tint } = wechatStyle[theme]
  const paragraph = 'margin:0 0 1em;overflow-wrap:anywhere'
  const inlineStyles: Readonly<Record<string, string>> = {
    h1: `color:${accent};font-size:24px;font-weight:600;margin:1.2em 0 .6em;line-height:1.4`,
    h2: `color:${accent};font-size:21px;font-weight:600;margin:1.2em 0 .6em;line-height:1.45`,
    h3: `color:${accent};font-size:18px;font-weight:600;margin:1em 0 .5em;line-height:1.5`,
    p: paragraph,
    blockquote: `margin:1em 0;padding:.6em 1em;border-left:3px solid ${accent};background:${tint};color:${muted}`,
    pre: `margin:1em 0;padding:.75em;background:${tint};white-space:pre-wrap;overflow-wrap:anywhere`,
    table: 'border-collapse:collapse;width:100%;margin:1em 0',
    td: `border:1px solid ${muted};padding:.35em .55em`,
    th: `border:1px solid ${muted};padding:.35em .55em;background:${tint}`,
    a: `color:${accent};text-decoration:underline`,
  }
  const used = new Set<StudioArtifactId>()
  const markup = renderWechatMarkdown(body, theme)
    .replace(imageTag, (_tag, source: string, escapedAlt: string) => {
      if (metadata.wechatKind === 'image') return escapedAlt
      const id = referencedStudioImage(source)
      const matches = images.filter(image => id ? image.id === id : image.name === source || encodeURI(image.name) === source)
      const image = matches.length === 1 ? matches[0] : undefined
      if (!image) return escapedAlt ? `<span>${escapedAlt}</span>` : ''
      used.add(image.id)
      return imageMarkup(image.src, escapedAlt || escapeMarkup(image.name))
    })
    .replace(/<([a-z][a-z0-9]*)(?=[\s>])/gu, (tag, name: string) => {
      const style = Object.hasOwn(inlineStyles, name) ? inlineStyles[name] : undefined
      return style ? `${tag} style="${style}"` : tag
    })
  const extra = images.filter(image => !used.has(image.id)).map(image =>
    `<p style="${paragraph}">${imageMarkup(image.src, escapeMarkup(image.name))}</p>`).join('\n')
  const heading = title ? `<h1 style="${inlineStyles.h1}">${escapeMarkup(title)}</h1>` : ''
  const byline = metadata.wechatAuthor ? `<p style="color:${muted};margin:0 0 1.25em">${escapeMarkup(metadata.wechatAuthor)}</p>` : ''
  const sourceUrl = originalLink(metadata.wechatSourceUrl)
  const source = sourceUrl ? `<p><a style="${inlineStyles.a}" href="${escapeMarkup(sourceUrl)}">${escapeMarkup(sourceUrl)}</a></p>` : ''
  const article = `<article style="box-sizing:border-box;margin:0 auto;max-width:740px;padding:24px;color:${ink};font-size:16px;line-height:1.85">${heading}${byline}${markup}${extra}${source}</article>`
  if (!document) return article
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: file: 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escapeMarkup(title)}</title>
</head><body>${article}</body></html>
`
}
