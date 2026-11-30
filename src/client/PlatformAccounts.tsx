/** Creator account status and explicit actions for the dedicated platform browser. */
import { Button, Menu, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  type PlatformAccountAction, type PlatformAccountFailure, type PlatformAccountId,
  type PlatformAccountStatus,
} from '../platform-account-contract.ts'
import type { CopyKey } from './locales.ts'
import { PlatformLogo } from './PlatformLogo.tsx'
import { PlatformPasswordDialog } from './PlatformPasswordDialog.tsx'
import { platformAccountFailureLabels, requestPlatformAccounts } from './platform-accounts-api.ts'
import css from './PlatformAccounts.module.css'

const labels = {
  xiaohongshu: 'xhs', douyin: 'douyin', gongzhonghao: 'wechat', shipinhao: 'channels', kuaishou: 'kuaishou',
  bilibili: 'bili', jinritoutiao: 'toutiao', weibo: 'weibo', zhihu: 'zhihu', x: 'twitter', juejin: 'platformAccountsJuejin',
} as const satisfies Record<PlatformAccountId, CopyKey>

const states = {
  empty: 'platformAccountsEmpty', saved: 'platformAccountsSaved', open: 'platformAccountsBrowserOpen',
  verified: 'platformAccountsVerified', signInRequired: 'platformAccountsSignInRequired', unverified: 'platformAccountsUnverified',
} as const satisfies Record<PlatformAccountStatus['state'], CopyKey>

/** Manage one dedicated first-party browser profile per supported platform.
 * @param props - Localized copy and account updates.
 * @returns Session status cards and browser controls.
 */
export function PlatformAccounts({ t, accounts, onAccounts }: PropsLocale<'redfox-social'> & {
  readonly accounts: readonly PlatformAccountStatus[] | undefined
  readonly onAccounts: (accounts: readonly PlatformAccountStatus[]) => void
}): ReactNode {
  const active = useRef<{ controller: AbortController; manual: boolean }>()
  const [pending, setPending] = useState<PlatformAccountAction>()
  const [failure, setFailure] = useState<{ reason: PlatformAccountFailure; platform?: PlatformAccountId }>()
  const [menu, setMenu] = useState<PlatformAccountId>()
  const [clear, setClear] = useState<PlatformAccountId>()
  const [password, setPassword] = useState<PlatformAccountId>()

  const request = useCallback(async (action?: PlatformAccountAction) => {
    if (active.current && (active.current.manual || !action)) return
    active.current?.controller.abort()
    const controller = new AbortController()
    active.current = { controller, manual: action !== undefined }
    setPending(action)
    setFailure(current => action || current?.platform === undefined ? undefined : current)
    try {
      const result = await requestPlatformAccounts(controller.signal, action)
      if (controller.signal.aborted) return
      if (result.ok) onAccounts(result.accounts)
      else setFailure({ reason: result.reason, ...(action && { platform: action.platform }) })
    } finally {
      if (active.current?.controller === controller) active.current = undefined
      if (!controller.signal.aborted) {
        setPending(undefined)
      }
    }
  }, [onAccounts])

  useEffect(() => {
    const refresh = () => { void request() }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      active.current?.controller.abort()
      active.current = undefined
    }
  }, [request])

  const busy = pending !== undefined
  return <section className={css.accounts} aria-label={t('platformAccountsHeading')}>
    <header className={css.heading}>
      <h2>{t('platformAccountsHeading')}</h2>
      <p>{t('platformAccountsIntro')}</p>
    </header>
    {failure !== undefined && failure.platform === undefined && <div className={css.error} role="alert">
      <span>{t(platformAccountFailureLabels[failure.reason])}</span>
      {accounts === undefined && <Button size="sm" variant="outline" disabled={busy} onClick={() => { void request() }}>{t('refreshSaved')}</Button>}
    </div>}
    {accounts === undefined && failure === undefined && <p role="status" className={css.muted}>{t('platformAccountsLoading')}</p>}
    {accounts !== undefined && <div className={css.grid}>
      {accounts.map(account => {
        const operating = pending?.platform === account.platform
        const verifying = operating && pending?.action === 'verify'
        const hasProfile = account.state !== 'empty'
        return <article className={css.card} key={account.platform} aria-busy={operating}>
          <div className={css.cardMain}>
            <PlatformLogo platform={account.platform === 'x' ? 'X(Twitter)' : account.platform} />
            <div className={css.cardTitle}>
              <h3>{t(labels[account.platform])}</h3>
              {account.name && <span className={css.muted}>{account.name}</span>}
            </div>
          </div>
          <p className={css.status} data-state={account.state} role="status">
            {t(states[account.state])}
          </p>
          {operating && <p className={css.muted} role="status">
            {t(verifying ? 'platformAccountsVerifyingLogin' : 'platformAccountsBusyAction')}
          </p>}
          {failure?.platform === account.platform && <p className={css.muted} role="alert">
            {t(platformAccountFailureLabels[failure.reason])}
          </p>}
          {account.verifiedAt !== undefined && <p className={css.muted}>
            {t('platformAccountsLastVerified', { date: new Date(account.verifiedAt).toLocaleString() })}
          </p>}
          <div className={css.actions}>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => {
              void request({ action: 'open', platform: account.platform })
            }}>{t(account.state === 'verified' ? 'platformAccountsOpen' : 'platformAccountsLogin')}</Button>
            {hasProfile && <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
              void request({ action: 'verify', platform: account.platform })
            }}>{t('platformAccountsVerifyLogin')}</Button>}
            <Menu open={menu === account.platform} portal autoFocus align="end" onClose={() => { setMenu(undefined) }}
              anchor={<Button size="sm" variant="ghost" disabled={busy} aria-haspopup="menu" aria-expanded={menu === account.platform}
                onClick={() => { setMenu(current => current === account.platform ? undefined : account.platform) }}>
                {t('platformAccountsMore')}
              </Button>}
              items={[
                { id: 'password', label: t('platformPasswordManage') },
                ...(hasProfile ? [{ id: 'clear', label: t('platformAccountsClear'), danger: true }] : []),
              ]}
              onSelect={id => {
                setMenu(undefined)
                if (id === 'password') setPassword(account.platform)
                if (id === 'clear') setClear(account.platform)
              }} />
          </div>
        </article>
      })}
    </div>}
    {password && <PlatformPasswordDialog t={t} platform={password} name={t(labels[password])}
      onClose={() => { setPassword(undefined) }} />}
    <Modal open={clear !== undefined} onClose={() => { if (pending === undefined) setClear(undefined) }} closeLabel={t('close')}
      title={t('platformAccountsClearTitle')} description={t('platformAccountsClearBody')} tone="warning" footer={<>
        <Button variant="outline" data-modal-autofocus disabled={pending !== undefined} onClick={() => { setClear(undefined) }}>
          {t('deleteHistoryCancel')}
        </Button>
        <Button variant="primary" disabled={clear === undefined || busy} onClick={() => {
          if (clear !== undefined && !active.current?.manual) {
            setClear(undefined)
            void request({ action: 'clear', platform: clear })
          }
        }}>{t(pending === undefined ? 'platformAccountsClear' : 'platformAccountsClearing')}</Button>
      </>} />
  </section>
}
