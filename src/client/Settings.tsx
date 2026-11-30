/** RedFox credentials in the native Harness Settings modal. */
import { Button, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { Failure, KeyStatus } from '../wire.ts'
import { keySettings } from './api.ts'
import { failureLabels } from './locales.ts'

/** Read, replace, or remove a secret through the authenticated Host.
 * @param props - Workbench locale bindings.
 * @returns Key controls with presence and failure feedback.
 */
export function Settings({ t }: PropsLocale<'redfox-social'>): ReactNode {
  const id = useId()
  const [status, setStatus] = useState<KeyStatus>()
  const [failure, setFailure] = useState<Failure>()
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | undefined>(undefined)

  useEffect(() => {
    const controller = new AbortController()
    active.current = controller
    void keySettings(controller.signal).then((result) => {
      if (controller.signal.aborted) return
      active.current = undefined
      if (result.ok) setStatus(result)
      else setFailure(result)
    })
    return () => {
      active.current?.abort()
      active.current = undefined
    }
  }, [])

  async function update(value: string | null): Promise<void> {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setFailure(undefined)
    setBusy(true)
    try {
      const result = await keySettings(controller.signal, value)
      if (controller.signal.aborted) return
      if (result.ok) {
        setStatus(result)
        setKey('')
      } else {
        setFailure(result)
      }
    } finally {
      active.current = undefined
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  const disabled = busy || (!status && !failure)
  return <form className="rf-settings" onSubmit={(event) => {
    event.preventDefault()
    if (key.trim() && !disabled) void update(key)
  }}>
    <div className="rf-settings-heading">
      <label htmlFor={id}>{t('keySettings')}</label>
      <span role="status">{status?.source === 'saved' ? t('keyStored') : status?.source === 'environment' ? t('keyEnvironment')
        : status?.source === 'none' ? t('keyUnset') : failure ? '' : t('keyLoading')}</span>
    </div>
    <Input id={id} type="password" autoComplete="new-password" spellCheck={false} maxLength={512}
      value={key} disabled={disabled} onChange={(event) => { setKey(event.currentTarget.value) }} />
    <div className="rf-key-tools">
      <Button type="submit" variant="primary" disabled={disabled || !key.trim()}>{t('keySave')}</Button>
      {status?.source === 'saved' && <Button variant="outline" disabled={busy} onClick={() => { void update(null) }}>{t('keyRemove')}</Button>}
    </div>
    {failure && <p className="rf-error" role="alert">{t(failure.reason === 'invalid' ? 'keyInvalid' : failureLabels[failure.reason])}</p>}
    <a href="https://redfox.hk/settings/api-keys" target="_blank" rel="noreferrer">{t('keyGet')}</a>
  </form>
}
