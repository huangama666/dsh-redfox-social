/** Select and deliver image and video assets from the content library. */
import { Button, Input, Modal, StateDot } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { studioAssetTypes, type StudioArtifact, type StudioArtifactId, type StudioSnapshot } from '../studio-contract.ts'
import { changeStudio, studioArtifactUrl, uploadStudioAsset } from './studio-api.ts'
import { studioFailureLabels } from './studio-locales.ts'
import type { CopyKey } from './locales.ts'
import css from './EditorialPages.module.css'

/** A reusable content-library lookup for the active publish page. */
export type EditorialMediaIndex = {
  readonly assets: ReadonlyMap<StudioArtifactId, StudioArtifact>
  readonly projects: StudioSnapshot['projects']
  readonly state: 'loading' | 'ready' | 'failed'
}

type Translate = PropsLocale<'redfox-social'>['t']
const articleImages = ['.png', '.jpg', '.jpeg'] as const
const libraryImages = Object.entries(studioAssetTypes).filter(([, type]) => type.startsWith('image/')).map(([extension]) => extension)

/** Show attached files, with same-origin previews and original downloads.
 * @param props - Ordered selection and any editing action exposed by the caller.
 * @returns A list with clear feedback for unavailable attachments.
 */
export function EditorialMediaList({ t, ids, index, onRemove, disabled, preview }: {
  readonly t: Translate
  readonly ids: readonly StudioArtifactId[]
  readonly index: EditorialMediaIndex
  readonly onRemove?: (id: StudioArtifactId) => void
  readonly disabled?: boolean
  readonly preview?: boolean
}): ReactNode {
  if (!ids.length) return null
  return <ul className={css.mediaList}>
    {ids.map(id => {
      const asset = index.assets.get(id)
      return <li className={css.assetRow} key={id}>
        {asset ? <>
          {preview && asset.mediaType.startsWith('image/') &&
            <img className={css.assetThumb} loading="lazy" src={studioArtifactUrl(id)} alt="" />}
          <a className={css.assetName} title={asset.title} href={studioArtifactUrl(id)} target="_blank" rel="noreferrer">{asset.title}</a>
          {preview && <a href={studioArtifactUrl(id, true)} aria-label={t('editorialDownloadAsset', { name: asset.title })}>
            {t('editorialDownloadAssetAction')}
          </a>}
        </> : <span className={css.assetName}>{t(index.state === 'failed' ? 'editorialMediaLoadFailed'
          : index.state === 'loading' ? 'editorialMediaLoading' : 'editorialMediaMissing')}</span>}
        {onRemove && <Button type="button" size="sm" disabled={disabled === true}
          aria-label={t('editorialRemoveAsset', { name: asset?.title ?? t('editorialMediaMissing') })}
          onClick={() => { onRemove(id) }}>{t('remove')}</Button>}
      </li>
    })}
  </ul>
}

/** Pick files from any content-library project before applying the selection to a draft.
 * @param props - Current library index, selection limit, and terminal dialog actions.
 * @returns A picker with a local selection until the user applies it.
 */
export function EditorialMediaPicker({ t, index, selected, limit, inline, imageOnly, onApply, onClose, onRetry, onSnapshot }: {
  readonly t: Translate
  readonly index: EditorialMediaIndex
  readonly selected: readonly StudioArtifactId[]
  readonly limit: number
  readonly inline?: boolean
  readonly imageOnly?: { readonly pngOrJpeg?: true; readonly restrictTo?: readonly StudioArtifactId[] }
  readonly onApply: (ids: readonly StudioArtifactId[]) => void
  readonly onClose: () => void
  readonly onRetry: () => void
  readonly onSnapshot: (snapshot: StudioSnapshot) => void
}): ReactNode {
  const [ids, setIds] = useState(selected)
  const [query, setQuery] = useState('')
  const inputGroup = useId()
  const upload = useRef<AbortController>()
  const [uploading, setUploading] = useState(false)
  const [failure, setFailure] = useState<CopyKey>()
  const formats = imageOnly?.pngOrJpeg ? articleImages : imageOnly ? libraryImages : Object.keys(studioAssetTypes)
  const imageHint = imageOnly?.restrictTo ? 'editorialArticleImageLimit'
    : imageOnly?.pngOrJpeg ? 'editorialArticleImageType' : 'editorialLibraryImageType'
  useEffect(() => () => {
    const pending = upload.current
    upload.current = undefined
    pending?.abort()
  }, [])

  async function addFile(file: File): Promise<void> {
    if (upload.current || imageOnly?.restrictTo || (!imageOnly && ids.length >= limit)) return
    if (imageOnly && !formats.some(extension => file.name.toLowerCase().endsWith(extension))) {
      setFailure(imageHint)
      return
    }
    const controller = new AbortController()
    upload.current = controller
    const { signal } = controller
    setUploading(true)
    setFailure(undefined)
    try {
      let destination = index.projects[0]?.id
      if (!destination) {
        const created = await changeStudio({ action: 'save-project', title: t('editorialDefaultAssetProject'), description: '' }, signal)
        if (signal.aborted) return
        if (!created.ok || !created.projectId) {
          setFailure(created.ok ? 'studioStorage' : studioFailureLabels[created.reason])
          return
        }
        onSnapshot(created.snapshot)
        destination = created.projectId
      }
      const result = await uploadStudioAsset(destination, file, signal)
      if (signal.aborted) return
      if (result.ok && result.artifactId) {
        onSnapshot(result.snapshot)
        const added = result.artifactId
        setIds(current => imageOnly ? [added] : current.includes(added) || current.length >= limit ? current : [...current, added])
      } else setFailure(result.ok ? 'studioStorage' : studioFailureLabels[result.reason])
    } finally {
      if (upload.current === controller) {
        upload.current = undefined
        setUploading(false)
      }
    }
  }

  const projectNames = new Map(index.projects.map(project => [project.id, project.title]))
  const search = query.trim().toLocaleLowerCase()
  const matches = Array.from(index.assets.values()).filter(item => {
    if (imageOnly && (!item.mediaType.startsWith('image/')
      || (imageOnly.pngOrJpeg && item.mediaType !== 'image/png' && item.mediaType !== 'image/jpeg')
      || (imageOnly.restrictTo && !imageOnly.restrictTo.includes(item.id)))) return false
    return item.title.toLocaleLowerCase().includes(search) || projectNames.get(item.projectId)?.toLocaleLowerCase().includes(search)
  })

  function toggle(id: StudioArtifactId): void {
    setIds(current => imageOnly ? [id] : current.includes(id) ? current.filter(item => item !== id)
      : current.length < limit ? [...current, id] : current)
  }

  const picker = <div className={css.form}>
      <Input data-modal-autofocus value={query} placeholder={t('editorialFindAssets')} aria-label={t('editorialFindAssets')}
        onChange={event => { setQuery(event.currentTarget.value) }} />
      {index.state === 'ready' && !imageOnly?.restrictTo && <label className={css.attachUpload}>
        <span>{t(uploading ? 'studioSaving' : 'editorialUploadAsset')}</span>
        <input type="file" accept={formats.join(',')} disabled={uploading || (!imageOnly && ids.length >= limit)}
          onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void addFile(file)
          }} />
      </label>}
      {failure && <p className={css.notice} role="alert">{t(failure)}</p>}
      {index.state === 'loading' ? <div className={css.assetStatus} role="status" aria-label={t('editorialMediaLoading')}><StateDot state="ongoing" /></div>
        : index.state === 'failed' ? <div className={css.actions}>
          <p role="status">{t('editorialMediaLoadFailed')}</p>
          <Button type="button" size="sm" onClick={onRetry}>{t('editorialRetryAssets')}</Button>
        </div> : matches.length === 0 ? <p className={css.muted}>{t(search ? 'editorialAssetsNoMatch' : 'editorialAssetsEmpty')}</p>
          : <ul className={inline ? css.inlineAssetOptions : css.assetOptions}>{matches.map(item => {
            const checked = ids.includes(item.id)
            return <li key={item.id}>
              <label className={css.assetOption}>
                <input type={imageOnly ? 'radio' : 'checkbox'} name={inputGroup} checked={checked}
                  disabled={imageOnly ? uploading : !checked && ids.length >= limit}
                  onChange={() => { toggle(item.id) }} />
                {(inline || imageOnly) && item.mediaType.startsWith('image/') &&
                  <img className={css.assetThumb} src={studioArtifactUrl(item.id)} alt="" loading="lazy" />}
                <span className={css.assetName}>{item.title}</span>
                <small className={css.assetName}>{projectNames.get(item.projectId)}</small>
              </label>
            </li>
          })}</ul>}
      <div className={css.actions}>
        <Button type="button" variant="primary"
          disabled={uploading || index.state !== 'ready' || ids.length > limit || (!!imageOnly && ids.length !== 1)}
          onClick={() => { onApply(ids) }}>{t(imageOnly ? 'editorialInsertImage' : 'editorialApplyAssets')}</Button>
        <Button type="button" onClick={onClose}>{t('close')}</Button>
        {!imageOnly && <small>{t('editorialSelectedAssets', { count: ids.length, limit })}</small>}
      </div>
    </div>
  return inline ? picker : <Modal open onClose={onClose}
    title={t(imageOnly ? 'editorialInsertImage' : 'editorialChooseAssets')}
    {...(imageOnly && { description: t(imageHint) })}
    closeLabel={t('close')}>{picker}</Modal>
}
