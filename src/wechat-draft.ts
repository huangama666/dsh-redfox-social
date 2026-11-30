/** Create one article draft in the signed-in WeChat Official Account. */
import type { APIResponse, Page } from 'playwright-core'
import type { ComposerFile } from './composer-draft.ts'
import { editorialObject, type PlatformDraftResult } from './editorial-contract.ts'
import { isDecimalArticleId, type ComposerDraft } from './platform-account-contract.ts'
import { STUDIO_IMAGE_PREFIX } from './studio-contract.ts'
import { renderWechatMarkdown } from './wechat-markdown.ts'
import { wechatStyle } from './wechat-style.ts'

const origin = 'https://mp.weixin.qq.com'
const unavailable = { state: 'blocked', reason: 'unavailable' } as const
const badMedia = { state: 'blocked', reason: 'media' } as const
const uncertain = { state: 'uncertain' } as const

function mpUrl(path: string, query: Record<string, string>): URL {
  const url = new URL(path, origin)
  url.search = new URLSearchParams(query).toString()
  return url
}

function hostedImage(value: unknown): string | undefined {
  if (typeof value !== 'string') return
  try {
    const url = new URL(value)
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.port || url.username || url.password
      || (url.hostname !== 'mmbiz.qpic.cn' && url.hostname !== 'mmbiz.qlogo.cn')) return
    url.protocol = 'https:'
    return url.href
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
  }
}

async function responseRecord(response: APIResponse) {
  try {
    if (!response.ok()) return
    const text = await response.text()
    if (text.length > 64 * 1024) return
    return editorialObject(JSON.parse(text, (key, value: unknown, context?: { readonly source?: string }) =>
      (key === 'appMsgId' || key === 'appmsgid' || key === 'app_id') && typeof value === 'number'
        && isDecimalArticleId(context?.source) ? context.source : value))
  } finally {
    await response.dispose()
  }
}

function editorField(html: string, key: 'ticket' | 'user_name'): string | undefined {
  return new RegExp('(?:^|[^\\w])' + key + '["\']?\\s*[:=]\\s*["\']?([\\w%.-]+)', 'u').exec(html)?.[1]
}

/** Use the existing official browser session to upload the cover and save a draft.
 * @param page - Official site page in the owner's account browser.
 * @param draft - Approved Markdown article and attachment selection.
 * @param images - Cover first, followed by library body images.
 * @param timeout - Deadline per creator-server request.
 * @param signal - Prevents further writes after cancellation.
 * @param reserve - Reserve the approved revision before creating the draft.
 * @returns Platform draft receipt or the outcome of a failed write.
 */
export async function saveWechatBrowserDraft(
  page: Page, draft: ComposerDraft, images: readonly ComposerFile[], timeout: number, signal: AbortSignal, reserve: () => boolean,
): Promise<PlatformDraftResult> {
  const home = new URL(page.url())
  const token = home.searchParams.get('token')
  if (home.origin !== origin || home.pathname !== '/cgi-bin/home' || !token || !/^\d{1,24}$/.test(token)) {
    return { state: 'blocked', reason: 'signInRequired' }
  }
  const samePage = () => !signal.aborted && page.url() === home.href
  const common = { token, lang: 'zh_CN', f: 'json' }
  const editor = mpUrl('/cgi-bin/appmsg', { t: 'media/appmsg_edit_v2', action: 'edit', isNew: '1', type: '77', createType: '0', token, lang: 'zh_CN' })
  const loaded = await page.request.get(editor.href, { timeout, maxRedirects: 0, headers: { Referer: home.href } })
  let html: string
  try {
    if (!loaded.ok()) return unavailable
    html = await loaded.text()
  } finally {
    await loaded.dispose()
  }
  const ticket = editorField(html, 'ticket')
  const account = editorField(html, 'user_name')
  if (!ticket || !account || !samePage()) return unavailable
  if (!images.length) return badMedia

  const prepared = await page.evaluate(({ markup, names, ids, prefix }) => {
    const template = document.createElement('template')
    template.innerHTML = markup
    const used = new Set<number>()
    for (const image of template.content.querySelectorAll('img')) {
      const path = image.getAttribute('src')?.replace(/^\.\//, '')
      const indexes = names.flatMap((name, index) => {
        const matches = path?.startsWith(prefix) ? prefix + ids[index] === path : name === path || encodeURI(name) === path
        return matches ? [index] : []
      })
      if (indexes.length !== 1) return
      const index = indexes[0]!
      used.add(index)
      image.removeAttribute('src')
      image.setAttribute('data-draft-asset', String(index))
    }
    for (let index = 1; index < names.length; index += 1) {
      if (used.has(index)) continue
      const paragraph = document.createElement('p')
      const image = document.createElement('img')
      image.setAttribute('alt', '')
      image.setAttribute('data-draft-asset', String(index))
      paragraph.append(image)
      template.content.append(paragraph)
    }
    return template.innerHTML
  }, { markup: renderWechatMarkdown(draft.body, draft.wechatTheme),
    names: images.map(image => image.name), ids: draft.mediaAssets ?? [], prefix: STUDIO_IMAGE_PREFIX })
  if (prepared === undefined) return badMedia
  if (!samePage()) return unavailable
  const sources: string[] = []
  let coverId: string | undefined
  for (const [index, file] of images.entries()) {
    if (!samePage()) return unavailable
    if (!('buffer' in file)) return badMedia
    const upload = mpUrl('/cgi-bin/filetransfer', { ...common, action: 'upload_material', scene: '8', writetype: 'doublewrite',
      groupid: '1', ticket_id: account, ticket, svr_time: String(Date.now()) })
    const response = await page.request.post(upload.href, { timeout, maxRedirects: 0, headers: { Referer: editor.href }, multipart: { file } })
      .then(responseRecord).catch(() => undefined)
    if (!response) return badMedia
    const status = editorialObject(response.base_resp)?.ret
    if (status !== undefined && status !== 0 && status !== '0') return badMedia
    const content = editorialObject(response.content)
    const cdn = hostedImage(response.cdn_url ?? content?.cdn_url)
    if (!cdn) return badMedia
    sources.push(cdn)
    if (index === 0) {
      const candidate = typeof response.content === 'string' ? response.content : content?.media_id ?? response.media_id
      if (typeof candidate !== 'string' || !/^[\w-]{1,256}$/.test(candidate)) return badMedia
      coverId = candidate
    }
  }
  const cover = sources[0]
  if (!cover || !coverId || !samePage()) return unavailable
  const body = await page.evaluate(({ markup, src, theme }) => {
    const template = document.createElement('template')
    template.innerHTML = markup
    for (const image of template.content.querySelectorAll('img[data-draft-asset]')) {
      const source = src[Number(image.getAttribute('data-draft-asset'))]
      if (!source) return
      image.setAttribute('src', source)
      image.removeAttribute('data-draft-asset')
    }
    const article = document.createElement('section')
    article.style.cssText = `color:${theme.ink};font-size:16px;line-height:1.85;word-break:break-word;`
    article.append(template.content)
    const styles = {
      'h1,h2,h3,h4': `color:${theme.accent};font-weight:600;line-height:1.45;margin:24px 0 12px;`,
      p: 'margin:0 0 15px;line-height:1.85;',
      blockquote: `margin:18px 0;padding:10px 15px;border-left:3px solid ${theme.accent};background:${theme.tint};color:${theme.muted};`,
      hr: `border:0;border-top:1px solid ${theme.accent};opacity:.35;margin:24px 0;`,
      'pre,code': `background:${theme.tint};white-space:pre-wrap;word-break:break-word;`,
      'ol,ul': 'margin:5px 0 16px;padding-left:24px;',
      img: 'max-width:100%;height:auto;border-radius:4px;',
      'th,td': `padding:6px;border:1px solid ${theme.muted};`,
    }
    for (const [selector, style] of Object.entries(styles)) {
      for (const node of article.querySelectorAll(selector)) node.setAttribute('style', style)
    }
    return article.outerHTML
  }, { markup: prepared, src: sources, theme: wechatStyle[draft.wechatTheme ?? 'refined-blue'] })
  if (!body || !samePage()) return unavailable

  const submit = mpUrl('/cgi-bin/operate_appmsg', { ...common, t: 'ajax-response', sub: 'create', type: '10', ajax: '1' })
  const form = {
    ...common, ajax: '1', random: String(Date.now() % 1_000_000), AppMsgId: '', count: '1', data_seq: '0', operate_from: 'Chrome',
    isnew: '1', articlenum: '1', title0: draft.title, author0: draft.wechatAuthor ?? '',
    digest0: Array.from(draft.body).slice(0, 100).join(''),
    content0: body, sourceurl0: draft.wechatSourceUrl ?? '', show_cover_pic0: '0',
    thumb_media_id0: coverId, shortvideofileid0: '', copyright_type0: '0',
    fileid0: '', need_open_comment0: '0', only_fans_can_comment0: '0', can_reward0: '0',
    cdn_url0: cover, cdn_235_1_url0: cover, cdn_1_1_url0: cover, cdn_16_9_url0: cover,
  }
  if (!reserve()) return { state: 'blocked', reason: 'conflict' }
  const result = await page.request.post(submit.href, { timeout, maxRedirects: 0,
    headers: { Referer: editor.href, 'X-Requested-With': 'XMLHttpRequest' }, form }).then(responseRecord).catch(() => undefined)
  const ret = result?.ret ?? editorialObject(result?.base_resp)?.ret
  if (ret !== 0 && ret !== '0') return typeof ret === 'number' || typeof ret === 'string' ? unavailable : uncertain
  const id = result?.appMsgId ?? result?.appmsgid ?? result?.app_id
  return isDecimalArticleId(id) ? { state: 'saved', id } : uncertain
}
