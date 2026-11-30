/** Markdown compilation for WeChat's colors and paired inline emphasis markers. */
import { micromark } from 'micromark'
import { gfm, gfmHtml } from 'micromark-extension-gfm'
import type { Construct, Extension, HtmlExtension, State } from 'micromark-util-types'
import type { WechatDraftTheme } from './editorial-contract.ts'
import { referencedStudioImage, type StudioArtifactId } from './studio-contract.ts'
import { wechatStyle } from './wechat-style.ts'

declare module 'micromark-util-types' {
  interface TokenTypeMap {
    wechatInlineHighlight: 'wechatInlineHighlight'
  }
}

const markerSymbol = 'wechatInlineHighlight'
const markers = ['=', '+', '%', '&', '!', '@', '^'] as const

function pairedMarker(marker: number): Construct {
  return {
    name: markerSymbol,
    tokenize(effects, ok, nok) {
      let hasText = false
      const close: State = (code) => {
        if (code !== marker) return next(code)
        if (!hasText) return nok(code)
        effects.consume(code)
        effects.exit(markerSymbol)
        return ok
      }
      const escaped: State = (code) => {
        if (code === null || code < -2) return nok(code)
        hasText = true
        effects.consume(code)
        return next
      }
      const next: State = (code) => {
        if (code === null || code < -2) return nok(code)
        effects.consume(code)
        if (code === marker) return close
        hasText = true
        return code === 92 ? escaped : next
      }
      const second: State = (code) => {
        if (code !== marker) return nok(code)
        effects.consume(code)
        return next
      }
      return (code) => {
        effects.enter(markerSymbol)
        effects.consume(code)
        return second
      }
    },
  }
}

const syntax: Extension = { text: Object.fromEntries(markers.map(marker => [marker.charCodeAt(0), pairedMarker(marker.charCodeAt(0))])) }

function highlightHtml(theme: WechatDraftTheme): HtmlExtension {
  const { accent } = wechatStyle[theme]
  const styles: Readonly<Record<string, string>> = {
    '=': 'color:#5f4300;background:#fff1a8',
    '+': `text-decoration:underline;text-decoration-color:${accent};text-underline-offset:.18em`,
    '%': 'color:#783252;background:#fde2ec',
    '&': 'color:#21543f;background:#ddf4e8',
    '!': 'color:#b33239',
    '@': 'color:#1e5797',
    '^': 'color:#a94e21',
  }
  return { exit: {
    wechatInlineHighlight(token) {
      const value = this.sliceSerialize(token)
      const style = styles[value.charAt(0)]
      if (style) this.tag(`<span style="${style}">`)
      this.raw(this.encode(value.slice(2, -2).replace(/\\([\\=+%&!@^])/gu, '$1')))
      if (style) this.tag('</span>')
    },
  } }
}

/** Compile WeChat Markdown with escaped user content and no raw HTML.
 * @param source - Original article Markdown.
 * @param theme - Theme supplying the underline and emphasis palette.
 * @returns Renderer-owned HTML with GFM and WeChat inline highlights.
 */
export function renderWechatMarkdown(source: string, theme: WechatDraftTheme = 'refined-blue'): string {
  return micromark(source, { extensions: [gfm(), syntax], htmlExtensions: [gfmHtml(), highlightHtml(theme)] })
}

/** Find local images emitted by the article renderer.
 * @param source - Article Markdown.
 * @returns Unique library image references in document order.
 */
export function wechatInlineImages(source: string): readonly StudioArtifactId[] {
  const images = new Set<StudioArtifactId>()
  for (const [, path] of renderWechatMarkdown(source).matchAll(/<img src="([^"]*)"/gu)) {
    const id = path && referencedStudioImage(path)
    if (id) images.add(id)
  }
  return [...images]
}
