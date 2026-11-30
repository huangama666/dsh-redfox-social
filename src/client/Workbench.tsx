/** The RedFox workbench sends the operation selected in its localized form. */
import {
  Button, IconPanelLeftOutlineRegular, IconSearchOutlineRegular, IconSettingsOutlineRegular,
  Input, Modal, SegmentedTabs,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { categories, documentationUrl, operationById, operations } from '../catalog.ts'
import type { Category, Fields, Operation } from '../types.ts'
import type { RunId } from '../wire.ts'
import { ArchivePanel, TaskReceipt } from './ArchivePanel.tsx'
import { FieldControl } from './FieldControl.tsx'
import { actionName, fieldsFor, initialFields, lookupAlternatives, validateFields, type FormField } from './form.ts'
import { categoryLabels, platformGroups } from './locales.ts'
import { LiveResults, SavedResultDialog } from './LiveResults.tsx'
import { PlatformLogo } from './PlatformLogo.tsx'
import { useLiveQuery } from './use-live-query.ts'

const platforms = platformGroups.flatMap(group => [...group.entries])
const defaultOperation = operationById('774OBKK0')
if (!defaultOperation) throw new Error('Missing the default RedFox workbench operation')
const initialOperation: Operation = defaultOperation
type Section = 'query' | 'tasks' | 'library'
const cursorFields = new Set(['offset', 'pn', 'cursor', 'max_cursor', 'minTime', 'pageToken', 'paginationToken',
  'continuationToken', 'searchId', 'nextUrl'])
const quantityFields = new Set(['page', 'pageNum', 'pageSize', 'size', 'count', 'dataNum'])

function preferredOperation(entries: readonly Operation[], category: Category): Operation | undefined {
  const choices = entries.filter(entry => entry.category === category)
  if (category === 'content' || category === 'account') {
    return choices.find(entry => entry.parameters.some(field => ['keyword', 'keyWord', 'searchQuery', 'accountName', 'name'].includes(field.name)))
      ?? choices[0]
  }
  return choices[0]
}

/** Render the launcher glyph at the size owned by the sidebar.
 * @param props - The sidebar's presentation values.
 * @returns The search glyph.
 */
export function SidebarIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <IconSearchOutlineRegular size={size} />
}

/** Select a platform and business action, then submit its form to RedFox.
 * @param props - Localized copy supplied by the main panel registration.
 * @returns Platform navigation, query form, and real results.
 */
export function Workbench({ t }: PropsLocale<'redfox-social'>): ReactNode {
  const root = useId()
  const live = useLiveQuery()
  const [section, setSection] = useState<Section>('query')
  const [saved, setSaved] = useState<{ id: RunId; index?: number }>()
  const [operation, setOperation] = useState<Operation>(initialOperation)
  const [parameters, setParameters] = useState<Fields>(() => initialFields(initialOperation))
  const [platformFilter, setPlatformFilter] = useState('')
  const [platformPicker, setPlatformPicker] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const [validation, setValidation] = useState<ReturnType<typeof validateFields> | undefined>()
  const scope = operations.filter(entry => entry.platform === operation.platform)
  const availableCategories = categories.filter(category => scope.some(entry => entry.category === category))
  const platform = platforms.find(entry => entry.id === operation.platform)
  const operationChoices = scope.filter(entry => entry.category === operation.category)
  const formFields = fieldsFor(operation)
  const mainFields = formFields.filter(field => !cursorFields.has(field.name))
  const advanced = formFields.filter(field => cursorFields.has(field.name))
  const alternatives = lookupAlternatives(operation)
  const invalidFields = validation?.invalid ?? live.failure?.fields ?? []
  const visiblePlatforms = platformGroups.map(group => ({ ...group,
    entries: group.entries.filter(entry => t(entry.label).toLocaleLowerCase().includes(platformFilter.toLocaleLowerCase().trim())),
  }))
  const [firstTab, ...otherTabs] = availableCategories.map(category => ({
    value: category, label: t(categoryLabels[category]), id: `${root}-${category}`, panelId: `${root}-panel`,
  }))

  function choose(entry: Operation, nextFields: Fields = {}): void {
    if (live.pending) return
    live.reset()
    setOperation(entry)
    setParameters({ ...initialFields(entry), ...nextFields })
    setShowMore(false)
    setValidation(undefined)
  }

  function openPlatform(platformId: string): void {
    if (live.pending) return
    setPlatformPicker(false)
    if (operation.platform === platformId) return
    const entries = operations.filter(entry => entry.platform === platformId)
    const next = preferredOperation(entries, operation.category) ?? entries[0]
    if (next) choose(next)
  }

  function selectCategory(category: Category): void {
    if (category === operation.category) return
    const next = preferredOperation(scope, category)
    if (next) choose(next)
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (live.pending) return
    const result = validateFields(operation, parameters)
    setValidation(result.invalid.length ? result : undefined)
    if (result.invalid.length) {
      if (advanced.some(field => result.invalid.includes(field.name))) setShowMore(true)
      return
    }
    void live.run(operation, parameters).then((failure) => {
      if (advanced.some(field => failure?.fields?.includes(field.name))) setShowMore(true)
    })
  }

  function fieldControl(field: FormField): ReactNode {
    return <FieldControl key={field.name} field={field} t={t} value={parameters[field.name] ?? ''}
      invalid={invalidFields.includes(field.name)} disabled={live.pending} change={(value) => {
        setParameters(current => ({ ...current, [field.name]: value }))
        setValidation(undefined)
      }} />
  }

  const visibleMainFields = mainFields.filter(field => !alternatives.includes(field.name))
  const keyword = visibleMainFields.find(field => field.kind === 'text'
    && ['keyword', 'keyWord', 'searchQuery', 'accountName', 'name'].includes(field.name))
  const remainingFields = visibleMainFields.filter(field => field !== keyword)
  const quantities = remainingFields.filter(field => quantityFields.has(field.name))
  const dates = remainingFields.filter(field => field.kind === 'date' || field.kind === 'datetime-local')
  const filters = remainingFields.filter(field => !quantities.includes(field) && !dates.includes(field))
  const platformName = platform ? t(platform.label) : t('platforms')
  const platformOptions = <>
    <Input value={platformFilter} aria-label={t('filterPlatforms')} placeholder={t('filterPlatforms')}
      onChange={(event) => { setPlatformFilter(event.currentTarget.value) }} />
    <div className="rf-platform-list">
      {visiblePlatforms.map(group => group.entries.length > 0 && (
        <section key={group.label} className="rf-platform-group">
          <h3>{t(group.label)}</h3>
          {group.entries.map(entry => (
            <button type="button" className="rf-platform" key={entry.id} aria-pressed={operation.platform === entry.id}
              disabled={live.pending} onClick={() => { openPlatform(entry.id) }}>
              <PlatformLogo platform={entry.id} />
              <span>{t(entry.label)}</span>
            </button>
          ))}
        </section>
      ))}
      {visiblePlatforms.every(group => group.entries.length === 0) && <p className="rf-no-platforms">{t('noPlatforms')}</p>}
    </div>
  </>

  return <section className="rf-workbench" aria-labelledby={`${root}-title`}>
    <div className="rf-page">
      <header className="rf-heading"><h1 id={`${root}-title`}>{t('title')}</h1></header>
          <SegmentedTabs<Section> label={t('scopeName')} size="sm" className="rf-workbench-tabs"
            value={section} onChange={setSection} items={[
              { value: 'query', label: t('online'), id: `${root}-query`, panelId: `${root}-query-view` },
              { value: 'tasks', label: t('taskCenter'), id: `${root}-tasks`, panelId: `${root}-tasks-view` },
              { value: 'library', label: t('dataLibrary'), id: `${root}-library`, panelId: `${root}-library-view` },
            ]} />
      <div className="rf-layout" data-archive={section !== 'query'}>
        <aside className="rf-platforms" aria-label={t('platforms')} hidden={section !== 'query'}>
          <h2>{t('platforms')}</h2>
          {platformOptions}
        </aside>
        <div className="rf-main">
          <div id={`${root}-query-view`} role="tabpanel" aria-labelledby={`${root}-query`} hidden={section !== 'query'}>
            <header className="rf-query-header">
              <div className="rf-platform-heading">
                <PlatformLogo platform={operation.platform} />
                <h2>{platformName}</h2>
              </div>
              <Button variant="outline" size="sm" className="rf-open-platforms" aria-haspopup="dialog" disabled={live.pending}
                icon={<IconPanelLeftOutlineRegular size={14} />} onClick={() => { setPlatformPicker(true) }}>{t('changePlatform')}</Button>
              {firstTab && <SegmentedTabs<Category> items={[firstTab, ...otherTabs]} value={operation.category}
                onChange={selectCategory} label={t('scope')} className="rf-tabs" size="sm" />}
            </header>
            <div className="rf-panel" id={`${root}-panel`} role="tabpanel" aria-labelledby={`${root}-${operation.category}`}>
              <form className="rf-query" onSubmit={submit} noValidate>
                <div className="rf-query-body">
                  <div className="rf-fields rf-primary-fields">
                    <label className="rf-field">
                      <span>{t('operation')}</span>
                      <select aria-label={t('operation')} value={operation.id} disabled={live.pending} onChange={(event) => {
                        const selected = operationById(event.currentTarget.value)
                        if (selected) choose(selected)
                      }}>
                        {operationChoices.map(entry => <option value={entry.id} key={entry.id}>{actionName(entry)}</option>)}
                      </select>
                    </label>
                    {keyword && fieldControl(keyword)}
                  </div>
                  {operation.limited && <p className="rf-limited">{t('limited')}</p>}
                  {alternatives.length > 0 && <fieldset className="rf-lookup">
                    <legend>{t('lookupAlternatives')}</legend>
                    <div className="rf-fields">{mainFields.filter(field => alternatives.includes(field.name)).map(fieldControl)}</div>
                  </fieldset>}
                  {filters.length > 0 && <fieldset className="rf-query-section">
                    <legend>{t('filterGroup')}</legend><div className="rf-fields">{filters.map(fieldControl)}</div>
                  </fieldset>}
                  {dates.length > 0 && <fieldset className="rf-query-section">
                    <legend>{t('dateGroup')}</legend><div className="rf-fields">{dates.map(fieldControl)}</div>
                  </fieldset>}
                  {quantities.length > 0 && <fieldset className="rf-query-section">
                    <legend>{t('quantityGroup')}</legend><div className="rf-fields">{quantities.map(fieldControl)}</div>
                  </fieldset>}
                  {advanced.length > 0 && <div id={`${root}-more`} className="rf-fields" hidden={!showMore}>
                    {advanced.map(fieldControl)}
                  </div>}
                  {validation && <p className="rf-error" role="alert">{t(validation.alternatives ? 'missingAlternative' : 'liveInvalid')}</p>}
                </div>
                <div className="rf-form-footer">
                  <div className="rf-form-utilities">
                    {advanced.length > 0 && <Button variant="ghost" size="sm" aria-expanded={showMore} aria-controls={`${root}-more`}
                      icon={<IconSettingsOutlineRegular size={14} />} onClick={() => { setShowMore(current => !current) }}>
                      {t('cursorGroup')}
                    </Button>}
                    <a className="rf-docs" href={documentationUrl(operation)} target="_blank" rel="noreferrer">{t('docs')}</a>
                  </div>
                  <div className="rf-query-actions">
                    <Button variant="ghost" disabled={live.pending} onClick={() => { choose(operation) }}>{t('reset')}</Button>
                    <Button type="submit" variant="primary" disabled={live.pending}
                      icon={<IconSearchOutlineRegular size={16} />}>{t('runLive')}</Button>
                    {live.pending && <Button variant="outline" onClick={live.cancel}>{t('cancel')}</Button>}
                  </div>
                </div>
              </form>
              <p className="rf-cost">{t('liveCost')}</p>
              {live.task && <div className="rf-task-receipt">
                <TaskReceipt key={live.task.id} t={t} task={live.task} open={(id, index) => {
                  setSaved({ id, ...(index !== undefined && { index }) })
                }} />
              </div>}
              {(!live.task || live.pending || live.failure) && <LiveResults t={t} operation={operation}
                body={live.task ? undefined : live.body} sent={live.sent} runId={live.runId}
                failure={live.failure} pending={live.pending}
                nextPage={(fields) => {
                  setParameters(fields)
                  setValidation(undefined)
                  void live.run(operation, fields)
                }} />}
            </div>
          </div>
          {(['tasks', 'library'] as const).map(value => <div id={`${root}-${value}-view`} role="tabpanel"
            aria-labelledby={`${root}-${value}`} hidden={section !== value} key={value}>
            <ArchivePanel section={value} active={section === value} t={t}
              open={(id, index) => { setSaved({ id, ...(index !== undefined && { index }) }) }} />
          </div>)}
        </div>
      </div>
    </div>
    <Modal open={platformPicker} onClose={() => { setPlatformPicker(false) }} title={t('platforms')} closeLabel={t('close')}
      className="rf-platform-picker">
      {platformPicker && platformOptions}
    </Modal>
    {saved && <SavedResultDialog key={`${saved.id}:${saved.index ?? ''}`} id={saved.id} index={saved.index} t={t}
      close={() => { setSaved(undefined) }} />}
  </section>
}
