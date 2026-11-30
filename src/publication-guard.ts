/** Check publication text for credentials and private service URLs before a platform write. */
import { isIP } from 'node:net'
import type { ComposerDraft } from './platform-account-contract.ts'

const credentialAssignment = /\b(?:(?:[A-Z][A-Z0-9_]*_)?(?:API[-_ ]?KEY|ACCESS_TOKEN|AUTH_TOKEN|CLIENT[-_ ]?SECRET|PASSWORD))\b\s*[:=]\s*["']?([A-Za-z0-9_.~+/-]{16,512})/giu
const bearer = /\b(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{24,}|xox[baprs]-[A-Za-z0-9-]{20,}|AKIA[A-Z0-9]{16})\b/u
const privateKey = /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/u
const supportedEnvironmentKeys = ['DEEPSEEK_API_KEY', 'REDFOX_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY']

function privateServiceUrl(candidate: string): boolean {
  try {
    const url = new URL(candidate)
    if (url.username || url.password) return true
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
    if (host.endsWith('.internal') || host.endsWith('.local')) return true
    if (isIP(host) === 4) {
      const [a, b] = host.split('.').map(Number)
      return a === 10 || (a === 172 && b !== undefined && b >= 16 && b <= 31)
        || (a === 192 && b === 168) || (a === 169 && b === 254)
    }
    return isIP(host) === 6 && /^f[cd]|^fe[89ab]/u.test(host)
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
    return false
  }
}

/** Check text without returning the matched value to callers or logs.
 * @param draft - Text and topic names to send to the platform.
 * @param additional - Additional public submission metadata such as the article summary.
 * @returns Whether this write must stop for owner review.
 */
export function blocksSensitivePublication(draft: ComposerDraft, additional: readonly string[] = []): boolean {
  const secrets = supportedEnvironmentKeys.flatMap(key => {
    const value = process.env[key]?.trim()
    return value && value.length >= 12 ? [value] : []
  })
  return [draft.title, draft.body, ...(draft.topics ?? []), ...additional].some(text =>
    secrets.some(secret => text.includes(secret)) || privateKey.test(text) || bearer.test(text)
    || Array.from(text.matchAll(credentialAssignment)).some(match => !/^(?:your|example|placeholder|replace|dummy|changeme|test)[-_]/i.test(match[1] ?? ''))
    || (text.match(/https?:\/\/[^\s<>"'）】]+/giu) ?? []).some(privateServiceUrl),
  )
}
