/** Map the provider catalog to human-readable form controls and request values. */
import type { Fields, Operation, Parameter } from '../types.ts'
import { inputChoices, inputCopy, operationChoices, operationCopy, specificInputCopy, type Choice } from './locales/fields.ts'

const pageFields = new Set(['page', 'pageNum', 'pageSize', 'size', 'count', 'offset', 'pn', 'cursor', 'max_cursor',
  'minTime', 'pageToken', 'paginationToken', 'continuationToken', 'searchId', 'nextUrl'])
const dateFields = new Set(['startDate', 'endDate', 'startTime', 'endTime', 'publishTimeStart', 'publishTimeEnd', 'rankDate', 'rank_date'])
const lookupGroups: Readonly<Record<string, readonly string[]>> = {
  QEQLCKD6: ['accountId', 'authorUrl', 'secUserId'],
  QSL2ZSXM: ['userId', 'uniqueName', 'shortId'],
  '0OT1E306': ['workId', 'workUrl'],
  KR1LPTBF: ['workId', 'workLink'],
  XN3ULENA: ['redId', 'userid'],
  KUQYSQNX: ['account', 'wxId', 'bizInfo'],
  '8IQD0BJC': ['account', 'wxId', 'bizInfo'],
  '27DQ6SF9': ['kwaiId', 'threeXId'],
  TIN1NMTZ: ['bvId', 'workUrl'],
  VPA67I98: ['mid', 'accountUrl'],
  API_1790577699794: ['userId', 'secUserId'],
  AKFHJMXQ: ['screenName', 'restId'],
  API_1790148502632: ['screenName', 'restId'],
  '3YJT69FL': ['username', 'userId'],
  API_1792563817196: ['url', 'pageId'],
  API_1792563817430: ['url', 'feedbackId'],
}

const documentedRequired: Readonly<Record<string, readonly string[]>> = {
  OWIBYU1V: ['keyword'],
  API_1789637464311: ['page', 'rank_date'],
  API_1793672541460: ['eid'],
  API_1793673491594: ['objectId'],
  API_1793673572855: ['eid'],
  API_1790149158205: ['ch_id', 'cursor'],
  API_1790149281139: ['keyword', 'offset'],
  API_1790581450500: ['sec_user_id', 'max_cursor'],
  API_1790581645603: ['aweme_id', 'cursor'],
  TXQPVGJG: ['searchType', 'page', 'keyword'],
}

function regions(): readonly Choice[] {
  const names = new Intl.DisplayNames('zh-CN', { type: 'region', fallback: 'none' })
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
  return letters.flatMap(first => letters.flatMap((second): Choice[] => {
    const code = first + second
    const name = names.of(code)
    return name ? [[code, name]] : []
  })).sort((a, b) => a[1].localeCompare(b[1], 'zh-CN'))
}

const regionOptions = regions()

function languages(): readonly Choice[] {
  const names = new Intl.DisplayNames('zh-CN', { type: 'language' })
  return 'zh-CN zh-TW zh-HK en-US en-GB ja-JP ko-KR fr-FR de-DE es-ES pt-BR id-ID vi-VN th-TH ms-MY ar-SA it-IT nl-NL ru-RU hi-IN'
    .split(' ').map(code => [code, names.of(code) ?? code])
}

/** The form meaning of a single documented request parameter. */
export interface FormField {
  readonly name: string
  readonly label: string
  readonly hint?: string
  readonly kind: 'text' | 'integer' | 'date' | 'datetime-local' | 'select' | 'platforms' | 'keywords'
  readonly choices?: readonly Choice[]
  readonly required: boolean
  readonly advanced: boolean
}

/** Resolve all input controls for one catalog operation.
 * @param operation - Catalog entry selected by the user.
 * @returns A Chinese label, form control, and validation rule for every request field.
 */
export function fieldsFor(operation: Operation): readonly FormField[] {
  const group = lookupGroups[operation.id]
  return operation.parameters.map((parameter) => {
    const { name } = parameter
    const copy = specificInputCopy[operation.id]?.[name] ?? inputCopy[name]
    if (!copy) throw new Error(`Missing RedFox field presentation for ${operation.id}:${name}`)
    const [label, hint] = copy
    const choices = operationChoices[operation.id]?.[name] ?? inputChoices[name]
      ?? ((name === 'countryCode' || name === 'region') ? regionOptions : name === 'languageCode' ? languages() : undefined)
    const date = dateFields.has(name)
    const kind = name === 'platforms' || name === 'keywords' ? name : choices ? 'select'
      : date ? (parameter.example?.includes(':') ? 'datetime-local' : 'date')
        : parameter.type === 'integer' || pageFields.has(name) && ['page', 'pageNum', 'pageSize', 'size', 'count', 'pn'].includes(name)
          ? 'integer' : 'text'
    const required = !parameter.empty && name !== 'platforms'
      && (parameter.required === true || documentedRequired[operation.id]?.includes(name) === true)
    return {
      name, label, kind, required, ...(hint && { hint }), ...(choices && { choices }),
      advanced: pageFields.has(name) && !group?.includes(name),
    }
  })
}

/** Present the action without redundant method, platform, and implementation terminology.
 * @param operation - Selected catalog entry.
 * @returns User-facing operation title.
 */
export function actionName(operation: Operation): string {
  return operationCopy[operation.id] ?? operation.name
    .replace(/搜索关键词获取/g, '按关键词找')
    .replace(/（优质库）|\s*\(优质库\)/g, '（精选库）')
    .replace(/\s*\(广域库\)/g, '（广域库）')
    .replace(/\s+|（广域库）-（提交任务）/g, '')
}

/** Choose the documented starting values for paging and batch size.
 * @param operation - Newly selected catalog entry.
 * @returns Defaults only for required controls with a documented first-page value.
 */
export function initialFields(operation: Operation): Fields {
  const defaults = fieldsFor(operation).filter(field => field.advanced && field.required)
  return Object.fromEntries(defaults.flatMap((field) => {
    const example = operation.parameters.find(parameter => parameter.name === field.name)?.example
    return example && /^\d+$/.test(example) ? [[field.name, example]] : []
  }))
}

/** Find fields that need user attention and any required alternatives.
 * @param operation - Operation owning the inputs.
 * @param fields - Current form values before submission.
 * @returns Missing or invalid controls and whether a required alternative was left blank.
 */
export function validateFields(operation: Operation, fields: Fields): { invalid: readonly string[]; alternatives: boolean } {
  const group = lookupGroups[operation.id]
  const alternatives = group !== undefined && !group.some(name => fields[name]?.trim())
  const invalid = fieldsFor(operation).filter((field) => {
    const value = fields[field.name]?.trim()
    if (!value) return field.required || alternatives && group.includes(field.name)
    if (field.kind === 'keywords') return !keywordList(value).length
    if (field.kind === 'integer') return !/^-?\d+$/.test(value) || field.name === 'dataNum' && Number(value) <= 0
    return false
  }).map(field => field.name)
  return { invalid, alternatives }
}

/** Read the controls that can satisfy an alternative lookup.
 * @param operation - Operation selected in the form.
 * @returns Parameter names in the alternative group, if present.
 */
export function lookupAlternatives(operation: Operation): readonly string[] {
  return lookupGroups[operation.id] ?? []
}

function keywordList(value: string): string[] {
  return value.split(/[、，,\n]+/u).map(word => word.trim()).filter(Boolean)
}

function encodeInput(parameter: Parameter, field: FormField, value: string): string {
  if (field.kind === 'keywords') return JSON.stringify(keywordList(value))
  if (field.kind === 'platforms') return JSON.stringify(value ? value.split(',').map(Number) : [])
  if (field.kind === 'datetime-local') return value.replace('T', ' ') + (value.length === 16 ? ':00' : '')
  if (parameter.type === 'integer' && field.kind === 'integer') return value.replace(/^(-?)0+(?=\d)/, '$1')
  return value
}

/** Encode visible controls for the existing Host request path.
 * @param operation - Selected catalog operation.
 * @param fields - Editable inputs whose code names are internal.
 * @returns Documented provider field names and serialized values.
 */
export function requestFields(operation: Operation, fields: Fields): Fields {
  const byName = new Map(fieldsFor(operation).map(field => [field.name, field]))
  return Object.fromEntries(operation.parameters.flatMap((parameter) => {
    const field = byName.get(parameter.name)
    const value = fields[parameter.name]?.trim() ?? ''
    return field && (value || field.kind === 'platforms') ? [[parameter.name, encodeInput(parameter, field, value)]] : []
  }))
}
