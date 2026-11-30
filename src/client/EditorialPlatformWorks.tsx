/** Record a work or submission selected from the signed-in creator account. */
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { EditorialPlatform, Publication } from '../editorial-contract.ts'
import type { CreatorPlatformData, CreatorSyncIssue } from '../creator-data-contract.ts'
import type { CopyKey } from './locales.ts'
import { requestCreatorData } from './creator-data-api.ts'
import { CreatorSyncIssues } from './CreatorSyncDetails.tsx'
import css from './EditorialPages.module.css'

type Choice = {
  readonly key: string
  readonly title: string
  readonly status: CopyKey
  readonly workId?: string
  readonly publication: Exclude<Publication, { readonly state: 'draft' | 'scheduled' }>
}

function workChoices(account: CreatorPlatformData): Choice[] {
  const creator = account.creator
  if (!creator) return []
  const capturedAt = new Date(creator.capturedAt).toISOString()
  const works: Choice[] = (creator.recent ?? []).flatMap(work => work.url ? [{
    key: work.url, title: work.title || work.url, status: 'editorialPublished',
    ...(['bilibili', 'xiaohongshu', 'douyin', 'kuaishou'].some(platform => platform === account.platform)
      && { workId: work.url.slice(work.url.lastIndexOf('/') + 1) }),
    publication: { state: 'published', at: capturedAt, url: work.url },
  }] : [])
  for (const item of creator.submissions ?? []) {
    const submitted = item.status === 'reviewing'
    works.push({ key: item.id, title: item.title, status: submitted ? 'editorialReviewing' : 'editorialRejected', workId: item.id,
      publication: { state: item.status, at: new Date(item.submittedAt).toISOString(), bilibiliId: item.id } })
  }
  return works
}

/** Read creator works on demand and let the owner select the result for this draft.
 * @param props - Platform, current draft title, and callback for saving a selected outcome.
 * @returns An account lookup and explicit outcome selection.
 */
export function EditorialPlatformWorks({ t, platform, title, disabled, knownId, onRecord }: {
  readonly t: PropsLocale<'redfox-social'>['t']
  readonly platform: EditorialPlatform
  readonly title: string
  readonly disabled: boolean
  readonly knownId?: string
  readonly onRecord: (publication: Publication) => void
}): ReactNode {
  const [account, setAccount] = useState<CreatorPlatformData>()
  const [feedback, setFeedback] = useState<CopyKey>()
  const [issues, setIssues] = useState<readonly CreatorSyncIssue[]>([])
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(false)
  const pending = useRef<AbortController>()
  useEffect(() => () => pending.current?.abort(), [])
  const choices = account ? workChoices(account) : []
  const ordered = [...choices.filter(item => item.title === title), ...choices.filter(item => item.title !== title)]
  const choice = choices.find(item => item.key === selected)

  async function check(): Promise<void> {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setLoading(true)
    setFeedback(undefined)
    setIssues([])
    setAccount(undefined)
    setSelected('')
    try {
      const result = await requestCreatorData(controller.signal, platform)
      if (controller.signal.aborted) return
      const confirmed = result.ok ? result.platforms[0] : undefined
      const sync = confirmed?.creatorSync
      if (sync && sync.state !== 'syncing') setIssues(sync.issues.filter(issue => issue.stage !== 'followers'))
      if (confirmed?.accountState === 'verified' && (sync?.state === 'synced' || sync?.state === 'partial')) {
        setAccount(confirmed)
        const returned = workChoices(confirmed)
        if (!returned.length) setFeedback(sync.issues.some(issue => issue.stage === 'works') ? 'editorialWorksFailed' : 'editorialWorksEmpty')
        if (knownId) setSelected(returned.find(item => item.workId === knownId)?.key ?? '')
      } else {
        setFeedback(confirmed?.accountState === 'empty' || confirmed?.accountState === 'signInRequired'
          ? 'editorialWorksSignIn' : 'editorialWorksFailed')
      }
    } finally {
      pending.current = undefined
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return <div className={css.form}>
    <div className={css.actions}>
      <Button size="sm" variant="outline" disabled={disabled || loading} onClick={() => { void check() }}>
        {t(loading ? 'editorialCheckingWorks' : 'editorialCheckWorks')}
      </Button>
      {account?.name && <small>{account.name}</small>}
      {account?.creator && <small>{t('editorialWorksCapturedAt', { date: new Date(account.creator.capturedAt).toLocaleString() })}</small>}
    </div>
    {feedback && <small role="status">{t(feedback)}</small>}
    <CreatorSyncIssues t={t} issues={issues} />
    {ordered.length > 0 && <div className={css.inlineForm}>
      <label>{t('editorialChooseWork')}
        <select className={css.control} value={selected} disabled={disabled} onChange={change => { setSelected(change.currentTarget.value) }}>
          <option value="">{t('editorialNoWorkSelected')}</option>
          {ordered.map(item => <option key={item.key} value={item.key}>{item.title} · {t(item.status)}
            {item.publication.state !== 'published' && ' · ' + new Date(item.publication.at).toLocaleString()}
          </option>)}
        </select>
      </label>
      {choice?.publication.state === 'published' && <a href={choice.publication.url} target="_blank" rel="noreferrer">{t('editorialResultLink')}</a>}
      <Button size="sm" variant="outline" disabled={disabled || !choice} onClick={() => {
        if (choice) onRecord(choice.publication)
      }}>{t('editorialRecordWork')}</Button>
    </div>}
  </div>
}
