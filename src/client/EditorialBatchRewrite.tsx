/** Generate and compare platform-specific rewrites before editing the working draft. */
import { Button, Checkbox } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { EditorialPlatform, PostVariant } from '../editorial-contract.ts'
import type { BatchAdaptResult } from '../wire.ts'
import { requestAdaptedPosts } from './api.ts'
import type { PostDraft } from './editorial-draft-recovery.ts'
import type { CopyKey } from './locales.ts'
import css from './EditorialPages.module.css'

type Versions = Extract<BatchAdaptResult, { ok: true }>['versions']
const failureLabels = {
  invalid: 'editorialInvalid', modelMissing: 'editorialBatchRewriteNoModel',
  modelFailed: 'editorialRewriteFailed', cancelled: 'editorialBatchRewriteInterrupted',
  sensitiveContent: 'editorialSensitiveContent',
} as const satisfies Record<Extract<BatchAdaptResult, { ok: false }>['reason'], CopyKey>

/** Identify versions without a platform draft or publication result.
 * @param post - Working publication draft.
 * @returns Platform variants eligible for batch rewriting.
 */
export function rewritableVersions(post: PostDraft): readonly PostVariant[] {
  return post.variants.filter(item => !item.platformDraft
    && (item.publication.state === 'draft' || item.publication.state === 'scheduled'))
}

/** Generate for selected platforms and apply only the versions the owner accepts.
 * @param props - Working source snapshot, platform labels, and apply and close callbacks.
 * @returns The inline adaptation controls and generated text.
 */
export function EditorialBatchRewrite({ t, post, current, nameOf, onApply, onClose }: PropsLocale<'redfox-social'> & {
  readonly post: PostDraft
  readonly current: boolean
  readonly nameOf: (platform: EditorialPlatform) => string
  readonly onApply: (versions: Versions) => void
  readonly onClose: () => void
}): ReactNode {
  const targets = rewritableVersions(post)
  const active = useRef<AbortController>()
  const [selected, setSelected] = useState<readonly EditorialPlatform[]>(() => targets.map(item => item.platform))
  const [accepted, setAccepted] = useState<readonly EditorialPlatform[]>([])
  const [result, setResult] = useState<Versions>([])
  const [partials, setPartials] = useState<Partial<Record<EditorialPlatform, string>>>({})
  const [working, setWorking] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [notice, setNotice] = useState<CopyKey>()
  const hasPreviews = result.length > 0 || Object.keys(partials).length > 0
  const acceptedVersions = result.filter(item => accepted.includes(item.platform))
  const missing = targets.filter(item => selected.includes(item.platform)
    && !result.some(version => version.platform === item.platform))

  useEffect(() => () => { active.current?.abort(); active.current = undefined }, [])

  async function generate(): Promise<void> {
    if (active.current || !current || !missing.length) return
    const controller = new AbortController()
    active.current = controller
    setWorking(true)
    setStopping(false)
    setNotice(undefined)
    try {
      const reply = await requestAdaptedPosts({ title: post.title, text: post.body,
        targets: missing.map(item => ({ platform: item.platform, title: item.title || post.title })),
      }, controller.signal, version => {
        if (active.current === controller && !controller.signal.aborted) setResult(items => [...items, version])
      }, chunk => {
        if (active.current === controller && !controller.signal.aborted) {
          setPartials(items => ({ ...items, [chunk.platform]: (chunk.reset ? '' : items[chunk.platform] ?? '') + chunk.text }))
        }
      })
      if (!controller.signal.aborted && !reply.ok) setNotice(failureLabels[reply.reason])
    } finally {
      if (active.current === controller) {
        active.current = undefined
        setWorking(false)
      }
    }
  }

  function stop(): void {
    if (!active.current) return
    setStopping(true)
    active.current.abort()
    setNotice('editorialBatchRewriteStopped')
  }

  return <section className={css.card} aria-label={t('editorialBatchRewrite')}>
    <h3>{t('editorialBatchRewrite')}</h3>
    <p className={css.muted}>{t(hasPreviews ? 'editorialBatchRewriteReview' : 'editorialBatchRewriteSelect')}</p>
    {!current && <p className={css.notice} role="alert">{t('editorialBatchRewriteChanged')}</p>}
    {notice && <p className={css.notice} role="status">{t(notice)}</p>}
    {working && <p role="status">{t('editorialRewriteProgress', { ready: result.length, total: selected.length })}</p>}
    {hasPreviews ? <ul className={css.batchTargets}>{targets.flatMap(({ platform }) => {
      const version = result.find(item => item.platform === platform)
      const partial = partials[platform]
      if (!version && !partial) return []
      const name = nameOf(platform)
      return [<li key={platform} className={css.batchTarget}>
        {version ? <Checkbox checked={accepted.includes(platform)} label={t('editorialBatchRewriteAccept', { platform: name })}
          disabled={!current} onChange={checked => {
            setAccepted(items => checked ? [...items, platform] : items.filter(item => item !== platform))
          }} /> : <small className={css.muted}>{t(working ? 'editorialRewritePartial' : 'editorialRewritePartialStopped')}</small>}
        <details className={css.batchDetails} open={!!partial}>
          <summary>{t('editorialBatchRewritePreview', { platform: name })}</summary>
          <p className={css.batchRewriteText}>{version?.body ?? partial}</p>
        </details>
      </li>]
    })}</ul> : <div className={css.platforms}>{targets.map(({ platform }) =>
      <Checkbox key={platform} label={nameOf(platform)} checked={selected.includes(platform)} disabled={working || !current}
        onChange={checked => {
          setSelected(items => checked ? [...items, platform] : items.filter(item => item !== platform))
        }} />)}</div>}
    {!working && hasPreviews && missing.length > 0 && <p role="status" className={css.muted}>{t('editorialBatchRewriteMissing', {
      platforms: missing.map(item => nameOf(item.platform)).join(', '),
    })}</p>}
    <div className={css.actions}>
      <Button onClick={onClose}>{t('close')}</Button>
      {working ? <Button variant="outline" disabled={stopping} onClick={stop}>{t('editorialBatchRewriteStop')}</Button> : <>
        {missing.length > 0 && <Button variant={result.length ? 'outline' : 'primary'} disabled={!current}
          onClick={() => { void generate() }}>{t('editorialBatchRewriteGenerate', { count: missing.length })}</Button>}
        {result.length > 0 && <Button variant="primary" disabled={!current || !acceptedVersions.length}
          onClick={() => { onApply(acceptedVersions) }}>{t('editorialBatchRewriteApply', { count: acceptedVersions.length })}</Button>}
      </>}
    </div>
  </section>
}
