/** Edit public ranking preferences and sources populated from pasted topics. */
import { Button, Checkbox, Input, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { publicTrendPlatforms, type PublicTrendPlatform, type PublicTrendSettings } from '../public-trends.ts'
import { radarFeedKinds, radarFeedLimits, radarLimits,
  type RadarAction, type RadarFeed, type RadarFeedKind, type RadarSource, type RadarSourceSettings,
} from '../radar-sources.ts'
import { radarSources } from './api.ts'
import { failureLabels, type CopyKey } from './locales.ts'
import css from './SocialHub.module.css'

type ManagedSource = RadarSource | RadarFeed
type SourceKind = 'manual' | RadarFeedKind
const kindLabels = { manual: 'deskTrendManual', rss: 'deskFeedRss', json: 'deskFeedJson' } as const

/** Manage public and manually supplied trend sources within the current profile.
 * @param props - Saved sources, locale, and update and close callbacks.
 * @returns The source list and editor.
 */
export function RadarSourceDialog({ t, sources, feeds, publicSettings, publicName, onUpdate, onClose }: PropsLocale<'redfox-social'> & {
  readonly sources: readonly RadarSource[]
  readonly feeds: readonly RadarFeed[]
  readonly publicSettings?: PublicTrendSettings | undefined
  readonly publicName: (platform: PublicTrendPlatform) => string
  readonly onUpdate: (settings: RadarSourceSettings, changed?: 'public' | 'feed') => void
  readonly onClose: () => void
}): ReactNode {
  const [editing, setEditing] = useState<ManagedSource | 'new'>()
  const [kind, setKind] = useState<SourceKind>('manual')
  const [removing, setRemoving] = useState<ManagedSource>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<CopyKey>()
  const active = useRef<AbortController>()
  useEffect(() => () => { active.current?.abort() }, [])

  async function change(action: RadarAction): Promise<void> {
    if (active.current) return
    const control = new AbortController()
    active.current = control
    setBusy(true)
    setNotice(undefined)
    try {
      const result = await radarSources(control.signal, action)
      if (control.signal.aborted) return
      if (result.ok) {
        const changed = action.action === 'set-public' ? 'public'
          : action.action === 'save-feed' || action.action === 'remove-feed' || action.action === 'set-feed' ? 'feed' : undefined
        onUpdate(result, changed)
        setEditing(undefined)
        setRemoving(undefined)
      } else setNotice(result.reason === 'invalid'
        ? action.action === 'save-feed' ? 'deskFeedInvalid' : 'deskTrendSourceInvalid' : failureLabels[result.reason])
    } finally {
      active.current = undefined
      if (!control.signal.aborted) setBusy(false)
    }
  }

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!editing || busy) return
    const data = new FormData(event.currentTarget)
    const name = data.get('name')
    if (typeof name !== 'string') return
    const identity = editing === 'new' ? {} : { id: editing.id }
    if (kind === 'manual') {
      const topics = data.get('topics')
      if (typeof topics === 'string') void change({ action: 'save', name, topics, ...identity })
    } else {
      const url = data.get('url')
      if (typeof url === 'string') void change({ action: 'save-feed', name, kind, url, ...identity })
    }
  }

  function edit(source: ManagedSource | 'new', initial: SourceKind): void {
    setEditing(source)
    setKind(initial)
    setNotice(undefined)
  }

  return <Modal open title={t('deskTrendManage')} description={t('deskTrendManageHelp')} closeLabel={t('close')}
    onClose={() => { if (!busy) onClose() }}>
    <div className={css.sourceManager}>
      {notice && <p role="alert">{t(notice)}</p>}
      {removing ? <div className={css.sourceManager}>
        <p>{t('deskTrendRemoveSource', { name: removing.name })}</p>
        <div className={css.deskActions}>
          <Button variant="outline" disabled={busy} onClick={() => { setRemoving(undefined); setNotice(undefined) }}>{t('cancel')}</Button>
          <Button variant="primary" disabled={busy} onClick={() => {
            void change({ action: 'kind' in removing ? 'remove-feed' : 'remove', id: removing.id })
          }}>{t('remove')}</Button>
        </div>
      </div> : editing ? <form key={editing === 'new' ? 'new' : editing.id} className={css.sourceManager} onSubmit={save}>
        <label>{t('deskTrendSourceName')}
          <Input name="name" defaultValue={editing === 'new' ? '' : editing.name} maxLength={radarLimits.name} required disabled={busy} />
        </label>
        {(editing === 'new' || 'kind' in editing) && <label>{t('deskFeedKind')}
          <select className={css.sourceSelect} value={kind} onChange={event => {
            const next = radarFeedKinds.find(item => item === event.currentTarget.value)
            setKind(next ?? 'manual')
          }} disabled={busy}>
            {editing === 'new' && <option value="manual" disabled={sources.length >= radarLimits.sources}>{t(kindLabels.manual)}</option>}
            {radarFeedKinds.map(value => <option key={value} value={value} disabled={editing === 'new' && feeds.length >= radarFeedLimits.sources}>
              {t(kindLabels[value])}
            </option>)}
          </select>
        </label>}
        {kind === 'manual' ? <label>{t('deskTrendManual')}
          <textarea name="topics" placeholder={t('deskTrendManualHint')} rows={6} maxLength={radarLimits.text} required disabled={busy}
            defaultValue={editing !== 'new' && 'topics' in editing ? editing.topics.join('\n') : ''} />
        </label> : <label>{t('deskFeedUrl')}
          <Input name="url" type="url" placeholder="https://" maxLength={radarFeedLimits.url} required disabled={busy}
            defaultValue={editing !== 'new' && 'kind' in editing ? editing.url : ''} />
          {kind === 'json' && <small>{t('deskFeedJsonHint')}</small>}
        </label>}
        <div className={css.deskActions}>
          <Button variant="outline" disabled={busy} onClick={() => { setEditing(undefined); setNotice(undefined) }}>{t('cancel')}</Button>
          <Button type="submit" variant="primary" disabled={busy}>{t(busy ? 'studioSaving' : 'save')}</Button>
        </div>
      </form> : <>
        {publicSettings && <fieldset className={css.publicSourceSettings}>
          <legend>{t('deskPublicTrends')}</legend>
          {publicSettings.enabled ? <div className={css.publicSourceOptions}>
            {publicTrendPlatforms.map(platform => <Checkbox key={platform} className={css.publicSourceOption}
              label={publicName(platform)} checked={!publicSettings.disabled.includes(platform)} disabled={busy}
              onChange={enabled => { void change({ action: 'set-public', platform, enabled }) }} />)}
          </div> : <p>{t('deskPublicSourcesDisabled')}</p>}
        </fieldset>}
        <section className={css.sourceManager}>
          <h3>{t('deskFeedSources')}</h3>
          {feeds.length > 0 ? <ul className={css.sourceRows}>{feeds.map(feed => <li key={feed.id}>
            <Checkbox className={css.publicSourceOption} checked={feed.enabled} label={feed.name}
              disabled={busy} onChange={enabled => { void change({ action: 'set-feed', id: feed.id, enabled }) }} />
            <div className={css.deskActions}>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => { edit(feed, feed.kind) }}>{t('edit')}</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setRemoving(feed) }}>{t('remove')}</Button>
            </div>
          </li>)}</ul> : <p>{t('deskFeedNoSources')}</p>}
        </section>
        <section className={css.sourceManager}>
          <h3>{t('deskTrendManualSources')}</h3>
          {sources.length > 0 ? <ul className={css.sourceRows}>{sources.map(source => <li key={source.id}>
            <span>{source.name}</span>
            <div className={css.deskActions}>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => { edit(source, 'manual') }}>{t('edit')}</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setRemoving(source) }}>{t('remove')}</Button>
            </div>
          </li>)}</ul> : <p>{t('deskTrendNoManualSources')}</p>}
        </section>
        <div className={css.deskActions}>
          <Button variant="primary" disabled={busy || (sources.length >= radarLimits.sources && feeds.length >= radarFeedLimits.sources)}
            onClick={() => { edit('new', feeds.length < radarFeedLimits.sources ? 'rss' : 'manual') }}>{t('deskTrendAddSource')}</Button>
        </div>
      </>}
    </div>
  </Modal>
}
