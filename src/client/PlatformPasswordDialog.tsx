/** Manage one password for the dedicated creator browser. */
import { Button, Input, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { PLATFORM_PASSWORD_LIMIT, type PlatformAccountId, type PlatformPasswordAction, type PlatformPasswordResult } from '../platform-account-contract.ts'
import type { CopyKey } from './locales.ts'
import { requestPlatformPasswords } from './platform-accounts-api.ts'
import css from './PlatformAccounts.module.css'

const errors = {
  invalid: 'platformPasswordInvalid', storage: 'platformPasswordStorage', loginRequired: 'platformPasswordLoginRequired',
  busy: 'platformAccountsBusy', offline: 'platformAccountsOffline', session: 'platformAccountsSession',
} as const satisfies Record<Extract<PlatformPasswordResult, { ok: false }>['reason'], CopyKey>

const success = { save: 'platformPasswordSaved', remove: 'platformPasswordRemoved', fill: 'platformPasswordFilled' } as const

/** Edit or fill a password without requesting its stored value.
 * @param props - Selected creator platform and localized modal controls.
 * @returns The password form with explicit save, fill, and remove controls.
 */
export function PlatformPasswordDialog({ t, platform, name, onClose }: PropsLocale<'redfox-social'> & {
  readonly platform: PlatformAccountId
  readonly name: string
  readonly onClose: () => void
}): ReactNode {
  const active = useRef<AbortController>()
  const [saved, setSaved] = useState<boolean>()
  const [busy, setBusy] = useState(true)
  const [notice, setNotice] = useState<{ readonly label: CopyKey; readonly failure: boolean }>()

  const request = useCallback(async (action?: PlatformPasswordAction): Promise<boolean> => {
    if (active.current) return false
    const controller = new AbortController()
    active.current = controller
    setNotice(undefined)
    setBusy(true)
    try {
      const result = await requestPlatformPasswords(controller.signal, action)
      if (controller.signal.aborted) return false
      if (!result.ok) {
        setNotice({ label: errors[result.reason], failure: true })
        return false
      }
      setSaved(result.saved.includes(platform))
      if (action) setNotice({ label: success[action.action], failure: false })
      return true
    } finally {
      if (active.current === controller) active.current = undefined
      if (!controller.signal.aborted) setBusy(false)
    }
  }, [platform])

  useEffect(() => {
    void request()
    return () => {
      active.current?.abort()
      active.current = undefined
    }
  }, [request])

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const form = event.currentTarget
    const password = new FormData(form).get('password')
    if (typeof password === 'string' && password && await request({ action: 'save', platform, password })) form.reset()
  }

  return <Modal open onClose={() => { if (!busy) onClose() }} closeLabel={t('close')}
    title={t('platformPasswordTitle', { platform: name })} description={t('platformPasswordDescription')}>
    <form className={css.passwordForm} onSubmit={event => { void save(event) }}>
      {saved !== undefined && <p className={css.muted}>{t(saved ? 'platformPasswordStored' : 'platformPasswordEmpty')}</p>}
      <label>
        <span>{t('platformPasswordInput')}</span>
        <Input name="password" type="password" autoComplete="off" required maxLength={PLATFORM_PASSWORD_LIMIT} disabled={busy} />
      </label>
      {notice && <p role={notice.failure ? 'alert' : 'status'} className={css.muted}>{t(notice.label)}</p>}
      <div className={css.actions}>
        <Button variant="primary" type="submit" disabled={busy}>{t('platformPasswordSave')}</Button>
        {saved && <>
          <Button variant="outline" type="button" disabled={busy} onClick={() => { void request({ action: 'fill', platform }) }}>
            {t('platformPasswordFill')}
          </Button>
          <Button variant="ghost" type="button" disabled={busy} onClick={() => { void request({ action: 'remove', platform }) }}>
            {t('platformPasswordRemove')}
          </Button>
        </>}
      </div>
    </form>
  </Modal>
}
