/** Resolve which parts of a local draft can be transferred to a creator editor. */
import {
  composerDraftPlatforms, domesticMediaComposers, supportsComposerMedia, supportsWechatDraftMedia,
  type ComposerDraft, type PlatformAccountId,
} from '../platform-account-contract.ts'
import type { StudioArtifactId } from '../studio-contract.ts'
import type { EditorialMediaIndex } from './EditorialMedia.tsx'
import type { CopyKey } from './locales.ts'

/** Identify attachment conditions that require owner attention before platform review.
 * @param platform - Selected platform, or the shared draft when blank.
 * @param assets - Effective library attachments in their saved order.
 * @param index - Latest metadata for library files.
 * @returns The corresponding localized warning, when applicable.
 */
export function editorialAssetWarning(
  platform: PlatformAccountId | '', assets: readonly StudioArtifactId[], index: EditorialMediaIndex,
): 'editorialPreflightLoadingAssets' | 'editorialCheckAssets' | 'editorialPreflightPlatformAssets' | undefined {
  if (assets.length && index.state === 'loading') return 'editorialPreflightLoadingAssets'
  const files = assets.flatMap(id => {
    const file = index.assets.get(id)
    return file ? [file] : []
  })
  if (assets.length && (index.state !== 'ready' || files.length !== assets.length)) return 'editorialCheckAssets'
  if (platform === 'gongzhonghao') return supportsWechatDraftMedia(files) ? undefined : 'editorialPreflightPlatformAssets'
  const mandatory = domesticMediaComposers.some(item => item === platform)
  const optional = platform === 'x' || platform === 'jinritoutiao'
  if (platform && (mandatory || (optional && assets.length)) && !supportsComposerMedia(platform, files)) {
    return 'editorialPreflightPlatformAssets'
  }
}

/** Platform-specific requirements surfaced while editing and reviewing the draft. */
export const editorialSubmissionRequirements: Readonly<Partial<Record<PlatformAccountId, CopyKey>>> = {
  x: 'editorialXRequirements', zhihu: 'editorialZhihuRequirements', jinritoutiao: 'editorialToutiaoRequirements',
  juejin: 'editorialJuejinRequirements', xiaohongshu: 'editorialXhsRequirements', douyin: 'editorialDouyinRequirements',
  kuaishou: 'editorialKuaishouRequirements', shipinhao: 'editorialChannelsRequirements',
  gongzhonghao: 'editorialWechatCoverHint', bilibili: 'editorialBilibiliMediaRequirement',
}

/** Match ordered draft assets to the attachment rules of the official editor.
 * @param platform - Selected creator platform.
 * @param title - Effective draft title.
 * @param body - Effective draft body.
 * @param assets - Shared or overridden attachment identities in their reviewed order.
 * @param index - Latest metadata for library files.
 * @returns A supported composer payload and the availability of selected files.
 */
export function resolveEditorialComposer(
  platform: PlatformAccountId, title: string, body: string, assets: readonly StudioArtifactId[], index: EditorialMediaIndex,
  topics: readonly string[] = [],
): { readonly draft?: ComposerDraft; readonly mediaReady: boolean; readonly missingMedia: boolean } {
  const files = assets.flatMap(id => {
    const asset = index.assets.get(id)
    return asset ? [asset] : []
  })
  const missingMedia = files.length !== assets.length
  const mediaReady = !missingMedia && supportsComposerMedia(platform, files)
  const domestic = domesticMediaComposers.some(item => item === platform)
  const textOnly = composerDraftPlatforms.some(item => item === platform)
  const fitsText = platform === 'x' ? Array.from([title, body].filter(Boolean).join('\n\n')).length <= 280
    : !!body || platform === 'weibo' || (platform === 'jinritoutiao' && mediaReady)
  const available = !!title && (domestic ? mediaReady : textOnly && fitsText)
  return { mediaReady, missingMedia, ...(available && { draft: { title, body, ...(topics.length && { topics }),
    ...(mediaReady && { mediaAssets: assets }) } }) }
}
