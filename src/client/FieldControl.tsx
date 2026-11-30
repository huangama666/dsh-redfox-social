/** Render catalog fields in the query and follow-up forms. */
import { Input } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useId, type ReactNode } from 'react'
import type { FormField } from './form.ts'

type Translate = PropsLocale<'redfox-social'>['t']

/** Render a localized, typed field shared by primary and related queries.
 * @param props - Field definition, value, validation, and change handler.
 * @returns The matching editable control.
 */
export function FieldControl({ field, t, value, invalid, disabled, change }: {
  readonly field: FormField
  readonly t: Translate
  readonly value: string
  readonly invalid: boolean
  readonly disabled: boolean
  readonly change: (value: string) => void
}): ReactNode {
  const id = useId()
  const describedBy = field.hint ? `${id}-hint` : undefined
  if (field.kind === 'platforms') {
    const selected = new Set(value ? value.split(',') : [])
    return <fieldset className="rf-field rf-multi" aria-describedby={describedBy} disabled={disabled}>
      <legend>{field.label}</legend>
      <div className="rf-checks">
        {field.choices?.map(([code, label]) => <label key={code}>
          <input type="checkbox" checked={selected.has(code)} onChange={(event) => {
            if (event.currentTarget.checked) selected.add(code)
            else selected.delete(code)
            change([...selected].join(','))
          }} />
          <span>{label}</span>
        </label>)}
      </div>
      {field.hint && <small id={describedBy}>{field.hint}</small>}
    </fieldset>
  }
  const common = {
    id, value, required: field.required, 'aria-invalid': invalid, 'aria-describedby': describedBy, disabled,
  }
  return <div className="rf-field">
    <label htmlFor={id}>{field.label}{field.required && <span className="rf-required" aria-hidden="true"> *</span>}</label>
    {field.kind === 'select'
      ? <select {...common} onChange={(event) => { change(event.currentTarget.value) }}>
        <option value="">{t(field.required ? 'chooseValue' : 'useDefault')}</option>
        {field.choices?.map(([code, label]) => <option value={code} key={code}>{label}</option>)}
      </select>
      : field.kind === 'keywords'
        ? <textarea {...common} rows={2} onChange={(event) => { change(event.currentTarget.value) }} />
        : <Input {...common} type={field.kind === 'date' || field.kind === 'datetime-local' ? field.kind : 'text'}
          inputMode={field.kind === 'integer' ? 'numeric' : undefined}
          onChange={(event) => { change(event.currentTarget.value) }} />}
    {field.hint && <small id={describedBy}>{field.hint}</small>}
  </div>
}
