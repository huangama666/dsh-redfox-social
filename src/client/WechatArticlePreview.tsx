/** Preview the sanitized WeChat markup used by local publications and ZIP exports. */
import { useMemo, type ReactNode } from 'react'
import type { WechatDraftTheme } from '../editorial-contract.ts'
import type { StudioArtifact } from '../studio-contract.ts'
import { renderWechatPackageHtml, type WechatPackageMetadata } from '../wechat-package-html.ts'
import { studioArtifactUrl } from './studio-api.ts'

/** Render byline, inline marks, original link, and selected Studio images.
 * @param props - Current WeChat draft content and resolved Studio image metadata.
 * @returns The passive formatted preview.
 */
export function WechatArticlePreview({ title, body, theme, metadata, images }: {
  readonly title: string
  readonly body: string
  readonly theme: WechatDraftTheme
  readonly metadata: WechatPackageMetadata
  readonly images: readonly StudioArtifact[]
}): ReactNode {
  const html = useMemo(() => renderWechatPackageHtml(title, body, images
    .filter(item => item.mediaType.startsWith('image/'))
    .map(item => ({ id: item.id, name: item.title, src: studioArtifactUrl(item.id) })), theme, false, metadata),
  [title, body, theme, metadata, images])
  return <div dangerouslySetInnerHTML={{ __html: html }} />
}
