/** Complete an active Douyin publication's SMS challenge from the workbench. */
import { Button, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { DouyinVerificationAction, DouyinVerificationPrompt, PlatformAccountStatus } from '../platform-account-contract.ts'
import { requestPlatformAccounts } from './platform-accounts-api.ts'
import type { CopyKey } from './locales.ts'
import css from './EditorialPages.module.css'

/** Show the matching native SMS control or hand off other verification methods to Douyin.
 * @param props - Current submission lifetime and localized labels.
 * @returns A scoped SMS form or a notice to complete the official prompt.
 */
export function DouyinPublicationVerification({ t, active }: PropsLocale<'redfox-social'> & { readonly active: boolean }): ReactNode {
  const [waiting, setWaiting] = useState<PlatformAccountStatus>()
  useEffect(() => {
    if (!active) return
    const control = new AbortController()
    let timer: number | undefined
    async function read(): Promise<void> {
      const result = await requestPlatformAccounts(control.signal)
      if (control.signal.aborted) return
      if (result.ok) setWaiting(result.accounts.find(account => account.platform === 'douyin' && account.verificationPending))
      timer = window.setTimeout(() => { void read() }, 1800)
    }
    void read()
    return () => {
      control.abort()
      if (timer !== undefined) window.clearTimeout(timer)
      setWaiting(undefined)
    }
  }, [active])
  if (!active || !waiting) return null
  const prompt = waiting.verificationPrompt
  return prompt ? <SmsForm key={prompt.id} t={t} prompt={prompt} />
    : <p role="status" className={css.notice}>{t('editorialDouyinVerificationPending')}</p>
}

function SmsForm({ t, prompt }: PropsLocale<'redfox-social'> & { readonly prompt: DouyinVerificationPrompt }): ReactNode {
  const request = useRef<AbortController>()
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState<CopyKey>()
  const [failed, setFailed] = useState(false)
  useEffect(() => () => request.current?.abort(), [])

  async function submit(operation: DouyinVerificationAction['operation']): Promise<void> {
    if (request.current || (operation === 'confirm' ? !prompt.canConfirm || !/^\d{4,6}$/u.test(code) : !prompt.canSend)) return
    const controller = new AbortController()
    request.current = controller
    const action = { action: 'douyin-sms', id: prompt.id } as const
    setBusy(true)
    setNotice(undefined)
    setCode('')
    try {
      const result = await requestPlatformAccounts(controller.signal,
        operation === 'confirm' ? { ...action, operation, code } : { ...action, operation })
      if (controller.signal.aborted) return
      setFailed(!result.ok)
      setNotice(result.ok ? operation === 'confirm' ? 'editorialDouyinCodeSubmitted' : 'editorialDouyinCodeRequested'
        : 'editorialDouyinCodeUnavailable')
    } finally {
      request.current = undefined
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return <div className={css.form} aria-busy={busy}>
    <p className={css.notice}>{t('editorialDouyinSmsPrompt')}</p>
    {prompt.canSend && <Button size="sm" variant="outline" className={css.fitAction} disabled={busy}
      onClick={() => { void submit('send') }}>{t('editorialDouyinSendCode')}</Button>}
    {prompt.canConfirm && <form className={css.inlineForm} onSubmit={event => { event.preventDefault(); void submit('confirm') }}>
      <label>{t('editorialDouyinCode')}<Input value={code} maxLength={6} inputMode="numeric" autoComplete="one-time-code"
        disabled={busy} onChange={event => { setCode(event.currentTarget.value.replace(/[^0-9]/gu, '').slice(0, 6)) }} /></label>
      <Button size="sm" type="submit" variant="primary" disabled={busy || code.length < 4}>{t('editorialDouyinSubmitCode')}</Button>
    </form>}
    {notice && <p role={failed ? 'alert' : 'status'}>{t(notice)}</p>}
  </div>
}
