/** Edit a saved list of platform topic names. */
import { Button, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useState } from 'react'
import { editorialTopicLimits, readPublicationTopics } from '../editorial-contract.ts'
import css from './EditorialPages.module.css'

/** Render editable topic chips with an optional shared-topic reset.
 * @param props - Effective topics, edit handlers and localized labels.
 * @returns Topic entry and the selected list.
 */
export function EditorialTopics({ t, topics, disabled, onChange, onReset }: PropsLocale<'redfox-social'> & {
  readonly topics: readonly string[]
  readonly disabled: boolean
  readonly onChange: (topics: readonly string[]) => void
  readonly onReset?: (() => void) | undefined
}) {
  const [input, setInput] = useState('')
  const [invalid, setInvalid] = useState(false)
  function add(): void {
    const additions = input.split(/[,，\n]/u).filter(item => item.trim())
    const next = readPublicationTopics([...new Set([...topics, ...additions])])
    if (!next || !additions.length) {
      setInvalid(true)
      return
    }
    onChange(next)
    setInput('')
    setInvalid(false)
  }

  return <div className={css.topicEditor}>
    <div className={css.actions}>
      <strong>{t('editorialTopics')}</strong>
      {onReset && <Button size="sm" variant="ghost" disabled={disabled} onClick={onReset}>{t('editorialUseSharedTopics')}</Button>}
    </div>
    {topics.length > 0 && <ul className={css.topicList}>
      {topics.map(topic => <li key={topic}>
        <span>#{topic}</span>
        <button type="button" disabled={disabled} aria-label={t('editorialRemoveTopic', { topic })}
          onClick={() => { onChange(topics.filter(item => item !== topic)); setInvalid(false) }}>×</button>
      </li>)}
    </ul>}
    <div className={css.actions}>
      <Input value={input} maxLength={editorialTopicLimits.count * (editorialTopicLimits.name * 2 + 1)}
        aria-label={t('editorialTopics')} placeholder={t('editorialTopicPlaceholder')} aria-invalid={invalid || undefined}
        disabled={disabled} onChange={event => { setInput(event.currentTarget.value); setInvalid(false) }}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing && input.trim()) {
            event.preventDefault()
            add()
          }
        }} />
      <Button type="button" size="sm" variant="outline" disabled={disabled || !input.trim()} onClick={add}>{t('editorialAddTopic')}</Button>
    </div>
    {invalid && <small role="alert">{t('editorialTopicInvalid')}</small>}
  </div>
}
