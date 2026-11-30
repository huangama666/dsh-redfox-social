/** Plugin-owned self-media workspace, accounts, skills, and data-center navigation. */
import {
  Button, IconDatabaseOutlineRegular, IconEditOutlineRegular,
  IconGlobeOutlineRegular, IconLayersOutlineRegular, IconLinkOutlineRegular, IconPlusOutlineRegular,
  IconSearchOutlineRegular, IconSparkleRegular, IconTrashOutlineRegular, IconUserOutlineRegular, Input, Modal, SegmentedTabs,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import type { CreatorPlatformData } from '../creator-data-contract.ts'
import type { EditorialSnapshot } from '../editorial-contract.ts'
import type { PlatformAccountId, PlatformAccountStatus } from '../platform-account-contract.ts'
import { homeTrendPlatforms, publicTrendPlatforms, type PublicTrendGroup, type PublicTrendPlatform, type PublicTrendSettings } from '../public-trends.ts'
import type {
  Failure, SkillCatalogEntry, SkillLayer, SocialAccount,
  SocialWorkspaceSnapshot,
} from '../wire.ts'
import type { RadarFeed, RadarFeedResult, RadarSource, RadarSourceSettings } from '../radar-sources.ts'
import { changeSocialWorkspace, generateSocialImage, getSocialWorkspace, radarSources,
  requestPublicTrends, requestRadarFeeds, socialImageUrl } from './api.ts'
import { LatestTrends, manualTopics, TrendsView } from './DiscoveryPages.tsx'
import { EditorialPages } from './EditorialPages.tsx'
import { changeEditorial, getEditorial } from './editorial-api.ts'
import { PlatformAccounts } from './PlatformAccounts.tsx'
import { CreatorOverview } from './CreatorOverview.tsx'
import { failureLabels, platformGroups, type CopyKey } from './locales.ts'
import { Workbench } from './Workbench.tsx'
import { skillTitle } from './skill-titles.ts'
import css from './SocialHub.module.css'

type HubView = 'home' | 'skills' | 'accounts' | 'trends' | 'ideas' |
  'publish' | 'notes' | 'data'
type DeleteTarget = { readonly id: string }
type AccountDraft = Pick<SocialAccount, 'platform' | 'displayName' | 'state'> & {
  readonly id?: string
  readonly handle: string
  readonly profileUrl: string
}
/** Navigation callback projected from the DSH Workspace service. */
export interface SocialHubInjected {
  /** Open a DSH draft that loads one installed social skill. */
  readonly launchSkill: (skill: string, input: string) => void
  /** Open or reuse the editable DSH conversation draft. */
  readonly launchDraft: (prompt: string) => void
}

const accountPlatformIds = [
  'xiaohongshu', 'douyin', 'gongzhonghao', 'shipinhao', 'kuaishou', 'bilibili', 'jinritoutiao', 'weibo', 'zhihu', 'x', 'juejin',
] as const
const loginUrls: Readonly<Record<typeof accountPlatformIds[number], string>> = {
  xiaohongshu: 'https://creator.xiaohongshu.com', douyin: 'https://creator.douyin.com',
  gongzhonghao: 'https://mp.weixin.qq.com', shipinhao: 'https://channels.weixin.qq.com',
  kuaishou: 'https://cp.kuaishou.com', bilibili: 'https://member.bilibili.com',
  jinritoutiao: 'https://mp.toutiao.com', weibo: 'https://weibo.com', zhihu: 'https://www.zhihu.com/creator',
  x: 'https://x.com/compose/post', juejin: 'https://juejin.cn/editor/drafts/new?v=2',
}
const emptySnapshot: SocialWorkspaceSnapshot = { accounts: [], content: [], skillLaunches: [], images: [] }
const layerLabels = {
  discover: 'layerDiscover', plan: 'layerPlan', produce: 'layerProduce', publish: 'layerPublish',
  attribute: 'layerAttribute', general: 'layerGeneral',
} as const satisfies Record<SkillLayer, CopyKey>
const allPlatforms: readonly { readonly id: string; readonly label: CopyKey }[] =
  platformGroups.flatMap<{ readonly id: string; readonly label: CopyKey }>(group => group.entries)

function platformLabel(id: string): CopyKey | undefined {
  if (id === 'juejin') return 'platformAccountsJuejin'
  if (id === 'x') return 'twitter'
  return allPlatforms.find(entry => entry.id === id)?.label
}

function displayTime(value: number | string | undefined): string {
  if (value === undefined) return ''
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? String(value) : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

function dataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => { typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read')) })
    reader.addEventListener('error', () => { reject(reader.error ?? new Error('read')) })
    reader.readAsDataURL(file)
  })
}

/** Render the standalone workbench and RedFox data center.
 * @param props - Localized copy and DSH skill navigation.
 * @returns Main plugin page.
 */
export function SocialHub({ t, launchSkill, launchDraft }: PropsLocale<'redfox-social'> & SocialHubInjected): ReactNode {
  const active = useRef(new Set<AbortController>())
  const [view, setView] = useState<HubView>('home')
  const [snapshot, setSnapshot] = useState<SocialWorkspaceSnapshot>(emptySnapshot)
  const [skills, setSkills] = useState<readonly SkillCatalogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [failure, setFailure] = useState<Failure>()
  const [mutating, setMutating] = useState(false)
  const [accountDraft, setAccountDraft] = useState<AccountDraft>()
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>()
  const [selectedSkill, setSelectedSkill] = useState<SkillCatalogEntry>()
  const [skillInput, setSkillInput] = useState('')
  const [skillQuery, setSkillQuery] = useState('')
  const [skillLayer, setSkillLayer] = useState<SkillLayer | 'all'>('all')
  const [imagePrompt, setImagePrompt] = useState('')
  const [imageAspect, setImageAspect] = useState('3:4')
  const [imageReference, setImageReference] = useState<string>()
  const [imageReferenceName, setImageReferenceName] = useState('')
  const [imageFailure, setImageFailure] = useState<CopyKey>()
  const [imageBusy, setImageBusy] = useState(false)
  const [editorial, setEditorial] = useState<EditorialSnapshot>()
  const [platformAccounts, setPlatformAccounts] = useState<readonly PlatformAccountStatus[]>()
  const [creatorPlatforms, setCreatorPlatforms] = useState<readonly CreatorPlatformData[]>()
  const [creatorPlatform, setCreatorPlatform] = useState<PlatformAccountId>()
  const [sources, setSources] = useState<readonly RadarSource[]>([])
  const [feeds, setFeeds] = useState<readonly RadarFeed[]>([])
  const [feedResults, setFeedResults] = useState<readonly RadarFeedResult[]>([])
  const [feedLoading, setFeedLoading] = useState(true)
  const [feedFailure, setFeedFailure] = useState(false)
  const feedRequest = useRef<AbortController>()
  const [sourcesLoading, setSourcesLoading] = useState(true)
  const [sourceFailure, setSourceFailure] = useState<Failure>()
  const [publicGroups, setPublicGroups] = useState<readonly PublicTrendGroup[]>([])
  const [publicSettings, setPublicSettings] = useState<PublicTrendSettings>()
  const [publicLoading, setPublicLoading] = useState(true)
  const [publicFailure, setPublicFailure] = useState(false)
  const publicRequest = useRef<AbortController>()
  const radarVisible = view === 'home' || view === 'trends'
  const livePublicGroups = publicSettings?.enabled ? publicGroups.filter(group => !publicSettings.disabled.includes(group.platform)) : []

  const loadPublic = useCallback((source?: 'all' | PublicTrendPlatform, refresh = false): void => {
    publicRequest.current?.abort()
    const controller = new AbortController()
    publicRequest.current = controller
    setPublicLoading(true)
    setPublicFailure(false)
    void requestPublicTrends(controller.signal, source, refresh).then(result => {
      if (controller.signal.aborted) return
      if (!result.ok) {
        setPublicFailure(true)
        return
      }
      setPublicSettings(result.settings)
      setPublicGroups(previous => {
        if (!result.settings.enabled) return []
        const groups = new Map(previous.filter(group => !result.settings.disabled.includes(group.platform))
          .map(group => [group.platform, group]))
        for (const group of result.groups) groups.set(group.platform, group)
        return publicTrendPlatforms.flatMap(platform => groups.get(platform) ?? [])
      })
    }).finally(() => {
      if (publicRequest.current === controller) {
        publicRequest.current = undefined
        setPublicLoading(false)
      }
    })
  }, [])

  useEffect(() => {
    if (view !== 'home' && view !== 'trends') return
    loadPublic(view === 'trends' ? 'all' : undefined)
    return () => {
      publicRequest.current?.abort()
      publicRequest.current = undefined
    }
  }, [view, loadPublic])

  const loadFeeds = useCallback((refresh = false): void => {
    feedRequest.current?.abort()
    const controller = new AbortController()
    feedRequest.current = controller
    setFeedLoading(true)
    setFeedFailure(false)
    void requestRadarFeeds(controller.signal, refresh).then(result => {
      if (controller.signal.aborted) return
      if (result.ok) setFeedResults(result.feeds)
      else setFeedFailure(true)
    }).finally(() => {
      if (feedRequest.current === controller) {
        feedRequest.current = undefined
        setFeedLoading(false)
      }
    })
  }, [])

  useEffect(() => {
    if (!radarVisible) return
    loadFeeds()
    return () => {
      feedRequest.current?.abort()
      feedRequest.current = undefined
    }
  }, [radarVisible, loadFeeds])

  const applyRadarSources = useCallback(({ sources, feeds, publicTrends }: RadarSourceSettings, changed?: 'public' | 'feed'): void => {
    setSources(sources)
    setFeeds(feeds)
    setPublicSettings(publicTrends)
    setSourceFailure(undefined)
    if (changed === 'public') loadPublic('all')
    if (changed === 'feed') {
      setFeedResults([])
      loadFeeds()
    }
  }, [loadPublic, loadFeeds])

  useEffect(() => {
    if (!radarVisible) return
    const control = new AbortController()
    setSourcesLoading(true)
    setSourceFailure(undefined)
    void radarSources(control.signal).then(result => {
      if (control.signal.aborted) return
      if (result.ok) applyRadarSources(result)
      else setSourceFailure(result)
    }).finally(() => { if (!control.signal.aborted) setSourcesLoading(false) })
    return () => control.abort()
  }, [radarVisible, applyRadarSources])

  useEffect(() => {
    if (view !== 'home') return
    const control = new AbortController()
    const signal = control.signal
    void getEditorial(signal).then(value => { if (!signal.aborted && value.ok) setEditorial(value.snapshot) })
    return () => control.abort()
  }, [view])

  useEffect(() => () => { for (const controller of active.current) controller.abort() }, [])

  async function runRequest<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
    const controller = new AbortController()
    active.current.add(controller)
    try {
      return await work(controller.signal)
    } finally {
      active.current.delete(controller)
    }
  }

  async function loadSnapshot(): Promise<void> {
    const result = await runRequest(signal => getSocialWorkspace(signal))
    if (!result || !result.ok || result.view !== 'snapshot') {
      if (result && !result.ok) setFailure(result)
      return
    }
    setSnapshot(result.snapshot)
    setFailure(undefined)
  }

  useEffect(() => {
    let mounted = true
    void Promise.all([
      runRequest(signal => getSocialWorkspace(signal)),
      runRequest(signal => getSocialWorkspace(signal, 'skills')),
    ]).then(([workspace, catalog]) => {
      if (!mounted) return
      if (workspace?.ok && workspace.view === 'snapshot') setSnapshot(workspace.snapshot)
      else if (workspace && !workspace.ok) setFailure(workspace)
      if (catalog?.ok && catalog.view === 'skills') setSkills(catalog.skills)
      else if (catalog && !catalog.ok) setFailure(catalog)
      setLoading(false)
    })
    return () => { mounted = false }
  // This initial read owns one request generation; later mutations replace the snapshot directly.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function mutate(action: Readonly<Record<string, unknown>>): Promise<boolean> {
    if (mutating) return false
    setMutating(true)
    try {
      const result = await runRequest(signal => changeSocialWorkspace(action, signal))
      if (!result || !result.ok || result.view !== 'snapshot') {
        if (result && !result.ok) setFailure(result)
        return false
      }
      setSnapshot(result.snapshot)
      setFailure(undefined)
      return true
    } finally {
      setMutating(false)
    }
  }

  const filteredSkills = useMemo(() => {
    const query = skillQuery.trim().toLocaleLowerCase()
    return skills.filter(skill => (skillLayer === 'all' || skill.layer === skillLayer)
      && (!query || (skillTitle(skill.name) + ' ' + skill.name).toLocaleLowerCase().includes(query) || skill.description.toLocaleLowerCase().includes(query)))
  }, [skillLayer, skillQuery, skills])
  const pendingIdeas = editorial?.ideas.filter(item => item.stage !== 'archived') ?? []
  const verifiedAccounts = creatorPlatforms?.filter(account => account.accountState === 'verified') ?? []

  function newAccount(): void {
    setAccountDraft({ platform: 'xiaohongshu', displayName: '', handle: '', profileUrl: '', state: 'planned' })
  }

  function editAccount(account: SocialAccount): void {
    setAccountDraft({ id: account.id, platform: account.platform, displayName: account.displayName,
      handle: account.handle ?? '', profileUrl: account.profileUrl ?? '', state: 'planned' })
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!accountDraft?.displayName.trim()) return
    const saved = await mutate({ action: 'save-account', ...accountDraft })
    if (saved) setAccountDraft(undefined)
  }

  async function confirmDelete(): Promise<void> {
    if (!deleteTarget) return
    const saved = await mutate({ action: 'delete-account', id: deleteTarget.id })
    if (saved) setDeleteTarget(undefined)
  }

  async function chooseReference(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setImageFailure('imageReferenceInvalid')
      return
    }
    try {
      setImageReference(await dataUrl(file))
      setImageReferenceName(file.name)
      setImageFailure(undefined)
    } catch (_error) {
      setImageFailure('imageReferenceInvalid')
    }
  }

  async function submitImage(): Promise<void> {
    if (!imagePrompt.trim() || imageBusy) return
    setImageBusy(true)
    setImageFailure(undefined)
    try {
      const result = await runRequest(signal => generateSocialImage({
        prompt: imagePrompt.trim(), aspectRatio: imageAspect, requestId: crypto.randomUUID(),
        ...(imageReference && { reference: imageReference }),
      }, signal))
      if (!result) return
      if (!result.ok) {
        setImageFailure(failureLabels[result.reason])
        return
      }
      if (result.generation.state === 'failed' || result.generation.state === 'interrupted') setImageFailure('liveProvider')
      await loadSnapshot()
    } finally {
      setImageBusy(false)
    }
  }

  async function openSkill(): Promise<void> {
    if (!selectedSkill || !skillInput.trim() || mutating) return
    const recorded = await mutate({ action: 'launch-skill', skillName: selectedSkill.name, input: skillInput.trim() })
    if (!recorded) return
    launchSkill(selectedSkill.name, skillInput.trim())
    setSelectedSkill(undefined)
  }

  async function saveIdea(title: string, notes: string, sourceUrl = ''): Promise<boolean> {
    const value = await runRequest(signal => changeEditorial(signal, {
      action: 'save', kind: 'idea', fields: { title, notes, sourceUrl, stage: 'inbox' },
    }))
    if (!value?.ok) return false
    setEditorial(value.snapshot)
    return true
  }

  function draftTrend(title: string): void {
    launchDraft(t('deskTrendDraft', { title: JSON.stringify(title) }))
  }

  const navigation = [
    ['home', 'hubHome'], ['skills', 'hubSkills'], ['accounts', 'hubAccounts'],
    ['trends', 'deskTrends'], ['ideas', 'deskIdeas'], ['publish', 'deskPublish'],
  ] as const
  const layersId = useId()
  const layerTab = (value: SkillLayer | 'all', label: CopyKey) =>
    ({ value, label: t(label), id: layersId + '-' + value, panelId: layersId + '-results' })
  const layerTabs = (Object.keys(layerLabels) as SkillLayer[]).map(layer => layerTab(layer, layerLabels[layer]))

  return <section className={css.hub}>
    <header className={css.header}>
      <h1>{t('title')}</h1>
      <Button variant={view === 'data' ? 'outline' : 'primary'} icon={<IconDatabaseOutlineRegular size={16} />}
        onClick={() => { setView(view === 'data' ? 'home' : 'data') }}>
        {t(view === 'data' ? 'backWorkbench' : 'dataCenter')}
      </Button>
    </header>
    {view !== 'data' && <nav className={css.deskNav} aria-label={t('scopeName')}>
      {navigation.map(([page, label]) => <Button key={page} size="md" variant={view === page ? 'outline' : 'ghost'}
        aria-current={view === page ? 'page' : undefined} onClick={() => { setView(page) }}>{t(label)}</Button>)}
    </nav>}
    {failure && <p className={css.error} role="alert">{t(failureLabels[failure.reason])}</p>}
    {view === 'data' ? <div className={css.dataCenter}><Workbench t={t} /></div> : <div id="rf-hub-panel" className={css.body}>
      {view === 'home' ? <>
        <section className={css.hero}>
          <h2>{t('hubHome')}</h2>
        </section>
        <section className={css.stats}>
          {[[t('deskPendingIdeas'), editorial ? pendingIdeas.length : '—', <IconLayersOutlineRegular size={18} key="ideas" />],
            [t('deskAccounts'), creatorPlatforms ? verifiedAccounts.length : '—', <IconUserOutlineRegular size={18} key="accounts" />]].map(([label, value, icon]) =>
            <div className={css.stat} key={String(label)}><span>{icon}</span><strong>{value}</strong><small>{label}</small></div>)}
        </section>
        <div className={css.homeGrid}>
          <LatestTrends t={t} topics={manualTopics(sources)}
            publicGroups={livePublicGroups.filter(group => homeTrendPlatforms.includes(group.platform))}
            feeds={feeds} feedResults={feedResults} feedFailure={feedFailure}
            publicFailure={publicFailure} loading={sourcesLoading || publicLoading || feedLoading}
            onRadar={() => { setView('trends') }} onDraft={draftTrend} />
          <section className={css.panel}>
            <div className={css.panelHeader}><h2>{t('deskPendingIdeas')}</h2>
              <Button size="sm" variant="ghost" onClick={() => { setView('ideas') }}>{t('deskOpen')}</Button></div>
            <div className={css.rows}>{pendingIdeas.length === 0 ? <p className={css.empty}>{t('deskNoRows')}</p> : pendingIdeas.slice(0, 4).map(idea =>
              <div className={css.row} key={idea.id}><div><strong>{idea.title}</strong></div></div>)}</div>
          </section>
          <CreatorOverview t={t} platforms={creatorPlatforms} setPlatforms={setCreatorPlatforms}
            platform={creatorPlatform} onPlatform={setCreatorPlatform} onAccounts={() => { setView('accounts') }}
            platformName={id => t(platformLabel(id) ?? 'hubAccounts')} />
        </div>
      </> : view === 'trends' ? <TrendsView t={t} sources={sources} sourcesLoading={sourcesLoading}
        setSources={applyRadarSources} sourceFailure={sourceFailure?.reason}
        feeds={feeds} feedResults={feedResults} feedLoading={feedLoading} feedFailure={feedFailure} onRefreshFeeds={() => { loadFeeds(true) }}
        publicGroups={livePublicGroups} publicSettings={publicSettings}
        publicLoading={publicLoading} publicFailure={publicFailure} onRefreshPublic={platform => { loadPublic(platform ?? 'all', true) }}
        onDraft={draftTrend} saveIdea={saveIdea} />
      : view === 'ideas' || view === 'publish' ?
        <EditorialPages view={view} t={t} snapshot={editorial} onSnapshot={setEditorial} onViewChange={setView}
          accounts={snapshot.accounts} creatorUrls={loginUrls} onAccounts={() => { setView('accounts') }} />
      : view === 'accounts' ? <>
        <PlatformAccounts t={t} accounts={platformAccounts} onAccounts={setPlatformAccounts} />
        <div className={css.deskActions}><Button size="sm" variant="outline" onClick={() => { setView('notes') }}>{t('deskLegacyAccounts')}</Button></div>
      </> : loading ? <div className={css.empty}>{t('loadingLibrary')}</div> : view === 'notes' ? <>
        <div className={css.pageIntro}><div><h2>{t('accountsTitle')}</h2><p>{t('accountsSubtitle')}</p></div>
          <Button variant="primary" icon={<IconPlusOutlineRegular size={15} />} onClick={newAccount}>{t('addAccount')}</Button></div>
        <p className={css.notice}><IconGlobeOutlineRegular size={15} />{t('credentialsNotice')}</p>
        {snapshot.accounts.length === 0 ? <p className={css.empty}>{t('noAccounts')}</p> : <div className={css.accountGrid}>
          {snapshot.accounts.map(account => {
            const label = platformLabel(account.platform)
            const login = loginUrls[account.platform as keyof typeof loginUrls]
            return <article className={css.accountCard} key={account.id}>
              <div className={css.cardTop}><span className={css.accountIcon}><IconUserOutlineRegular size={20} /></span>
                <span className={css.planned}>{t('deskAccountNote')}</span></div>
              <h3>{account.displayName}</h3><p>{label ? t(label) : account.platform}{account.handle ? ` · ${account.handle}` : ''}</p>
              <div className={css.cardActions}>
                {login && <Button size="sm" variant="outline" icon={<IconLinkOutlineRegular size={14} />}
                  onClick={() => { window.open(login, '_blank', 'noopener,noreferrer') }}>{t('openPlatform')}</Button>}
                <Button size="sm" variant="ghost" icon={<IconEditOutlineRegular size={14} />} onClick={() => { editAccount(account) }}>{t('edit')}</Button>
                <Button size="sm" variant="ghost" icon={<IconTrashOutlineRegular size={14} />}
                  onClick={() => { setDeleteTarget({ id: account.id }) }}>{t('remove')}</Button>
              </div>
              {account.profileUrl && <a href={account.profileUrl} target="_blank" rel="noreferrer">{account.profileUrl}</a>}
            </article>
          })}
        </div>}
      </> : <>
        <div className={css.pageIntro}><div><h2>{t('skillsTitle')}</h2><p>{t('skillsSummary', { count: skills.length })}</p></div>
          <Button size="sm" variant="outline" onClick={() => {
            const image = skills.find(skill => skill.image)
            if (image) { setSelectedSkill(image); setImageFailure(undefined) }
          }}>{t('quickImage')}</Button>
        </div>
        <div className={css.skillTools}>
          <Input value={skillQuery} onChange={event => { setSkillQuery(event.currentTarget.value) }} placeholder={t('skillSearch')}
            aria-label={t('skillSearch')} icon={<IconSearchOutlineRegular size={15} />} />
          <div className={css.skillLayerBar}>
            <SegmentedTabs value={skillLayer} onChange={setSkillLayer} items={[layerTab('all', 'allLayers'), ...layerTabs]}
              label={t('allLayers')} className={css.skillLayerTabs} />
          </div>
        </div>
        <div id={layersId + '-results'} role="tabpanel" aria-labelledby={layersId + '-' + skillLayer}>
          {filteredSkills.length === 0 ? <p className={css.empty}>{t('noSkills')}</p> : <div className={css.skillGrid}>
          {filteredSkills.map(skill => <button type="button" className={css.skillCard} key={skill.name} onClick={() => {
            setSelectedSkill(skill); setSkillInput(''); setImageFailure(undefined)
          }}><span className={css.skillIcon}>{skill.image ? <IconSparkleRegular size={22} /> : <IconLayersOutlineRegular size={22} />}</span>
            <span><strong>{skillTitle(skill.name)}</strong><small>{t(layerLabels[skill.layer])}</small><p>{skill.description}</p></span></button>)}
        </div>}
        </div>
      </>}
    </div>}

    <Modal open={accountDraft !== undefined} onClose={() => { setAccountDraft(undefined) }} title={t(accountDraft?.id ? 'editAccount' : 'addAccount')}
      closeLabel={t('close')}>
      {accountDraft && <form className={css.form} onSubmit={(event) => { void saveAccount(event) }}>
        <label><span>{t('contentPlatform')}</span><select value={accountDraft.platform} onChange={event => {
          setAccountDraft(current => current && { ...current, platform: event.currentTarget.value })
        }}>{accountPlatformIds.map(id => <option key={id} value={id}>{t(platformLabel(id) ?? 'platforms')}</option>)}</select></label>
        <label><span>{t('accountName')}</span><Input required maxLength={80} value={accountDraft.displayName} onChange={event => {
          setAccountDraft(current => current && { ...current, displayName: event.currentTarget.value })
        }} /></label>
        <label><span>{t('accountHandle')}</span><Input maxLength={80} value={accountDraft.handle} onChange={event => {
          setAccountDraft(current => current && { ...current, handle: event.currentTarget.value })
        }} /></label>
        <label><span>{t('accountUrl')}</span><Input type="url" maxLength={2048} value={accountDraft.profileUrl} onChange={event => {
          setAccountDraft(current => current && { ...current, profileUrl: event.currentTarget.value })
        }} /></label>
        <div className={css.formActions}><Button variant="ghost" onClick={() => { setAccountDraft(undefined) }}>{t('cancel')}</Button>
          <Button type="submit" variant="primary" disabled={mutating || !accountDraft.displayName.trim()}>{t('save')}</Button></div>
      </form>}
    </Modal>

    <Modal open={deleteTarget !== undefined} onClose={() => { setDeleteTarget(undefined) }} title={t('deleteTitle')} closeLabel={t('close')}>
      <div className={css.confirm}><p>{t('deleteNotice')}</p><div className={css.formActions}>
        <Button variant="ghost" onClick={() => { setDeleteTarget(undefined) }}>{t('cancel')}</Button>
        <Button variant="primary" disabled={mutating} onClick={() => { void confirmDelete() }}>{t('deleteConfirm')}</Button>
      </div></div>
    </Modal>

    <Modal open={selectedSkill !== undefined} onClose={() => { if (!imageBusy) setSelectedSkill(undefined) }}
      title={selectedSkill ? skillTitle(selectedSkill.name) : t('useSkill')} closeLabel={t('close')}
      className={css.skillModal ?? ''} contentClassName={css.skillModalContent ?? ''}
      footer={selectedSkill && (selectedSkill.image
        ? <Button variant="primary" disabled={imageBusy || !imagePrompt.trim()} icon={<IconSparkleRegular size={15} />}
          onClick={() => { void submitImage() }}>{t(imageBusy ? 'generatingImage' : 'generateImage')}</Button>
        : <Button variant="primary" disabled={mutating || !skillInput.trim()} onClick={() => { void openSkill() }}>{t('openDsh')}</Button>)}>
      {selectedSkill && <div className={css.skillDetail}>
        <p>{selectedSkill.description}</p>
        {selectedSkill.image ? <>
          <label><span>{t('imagePrompt')}</span><textarea rows={5} maxLength={4000} value={imagePrompt}
            onChange={event => { setImagePrompt(event.currentTarget.value) }} /></label>
          <label><span>{t('imageAspect')}</span><select value={imageAspect} onChange={event => { setImageAspect(event.currentTarget.value) }}>
            {['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'].map(ratio => <option key={ratio}>{ratio}</option>)}
          </select></label>
          <div className={css.reference}><span>{t('imageReference')}</span><label className={css.fileButton}>{t('chooseImage')}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { void chooseReference(event) }} /></label>
            {imageReferenceName && <><small>{imageReferenceName}</small><Button size="sm" variant="ghost" onClick={() => {
              setImageReference(undefined); setImageReferenceName('')
            }}>{t('removeReference')}</Button></>}
          </div>
          {imageFailure && <p className={css.error} role="alert">{t(imageFailure)}</p>}
          <section className={css.imageHistory}><h3>{t('imageHistory')}</h3>
            {snapshot.images.length === 0 ? <p className={css.empty}>{t('noImages')}</p> : <div className={css.imageGrid}>
              {snapshot.images.map(image => <article key={image.id}>
                {image.hasImage ? <a href={socialImageUrl(image.id)} target="_blank" rel="noreferrer">
                  <img src={socialImageUrl(image.id)} alt={image.prompt} /></a> : <div className={css.imagePlaceholder}>{image.state}</div>}
                <p>{image.prompt}</p><small>{image.aspectRatio} · {displayTime(image.createdAt)}</small>
                {image.error && <span className={css.imageError}>{image.error}</span>}
              </article>)}
            </div>}
          </section>
        </> : <>
          <label><span>{t('skillInput')}</span><textarea rows={7} maxLength={4000} value={skillInput}
            onChange={event => { setSkillInput(event.currentTarget.value) }} /></label>
        </>}
      </div>}
    </Modal>
  </section>
}
