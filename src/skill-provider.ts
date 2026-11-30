/** Self-contained social media skill definitions registered for this plugin's lifetime. */
import { readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BUNDLED_SKILL_RANK, type SkillCandidate, type SkillDefinition, type SkillProvider,
} from '@deepseek-ai/dsh-skill'
import type { SkillCatalogEntry, SkillLayer } from './wire.ts'

const providerName = 'redfox-social'
const knownLayers = new Set<SkillLayer>(['discover', 'plan', 'produce', 'publish', 'attribute', 'general'])

interface ParsedSkill {
  readonly description: string
  readonly layer: SkillLayer
  readonly bodyOffset: number
}

function packedSkillNames(): readonly string[] {
  const manifest: unknown = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  if (!manifest || typeof manifest !== 'object' || !('files' in manifest) || !Array.isArray(manifest.files)) {
    throw new Error('redfox-social: package files are required for skill registration')
  }
  const names = new Set<string>()
  for (const value of manifest.files) {
    if (typeof value !== 'string') throw new Error('redfox-social: invalid package file entry')
    if (value === 'skills' || value === 'skills/builtin' || value === 'skills/shared') {
      throw new Error('redfox-social: list bundled skill resources individually')
    }
    if (!value.startsWith('skills/builtin/')) continue
    const name = /^skills\/builtin\/([a-z0-9-]+)$/u.exec(value)?.[1]
    if (!name || names.has(name)) throw new Error(`redfox-social: invalid bundled skill entry ${value}`)
    names.add(name)
  }
  return [...names]
}

/** Catalog and provider built from the package-owned skill resources. */
export interface SocialSkillBundle {
  /** UI-safe skill summaries in display order. */
  readonly catalog: readonly SkillCatalogEntry[]
  /** Lazy provider registered with the shared DSH skill registry. */
  readonly provider: SkillProvider
  /** Read the visible instructions for one exact catalog entry. */
  detail(name: string): Promise<string | undefined>
}

function unquote(value: string): string {
  const trimmed = value.trim()
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const decoded: unknown = JSON.parse(trimmed)
      if (typeof decoded === 'string') return decoded
    } catch (_error) {
      // YAML also permits quoted strings that are not JSON; keep their text below.
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) return trimmed.slice(1, -1).replaceAll("''", "'")
  return trimmed
}

function field(frontmatter: string, name: string): string | undefined {
  const lines = frontmatter.split(/\r?\n/u)
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (!line?.startsWith(`${name}:`)) continue
    const value = line.slice(name.length + 1).trim()
    if (value !== '>' && value !== '>-' && value !== '|' && value !== '|-') return unquote(value)
    const block: string[] = []
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      const next = lines[cursor] ?? ''
      if (next && !/^\s/u.test(next)) break
      block.push(next.trim())
    }
    return block.filter(Boolean).join(value.startsWith('|') ? '\n' : ' ')
  }
  return undefined
}

function parseSkill(raw: string, path: string): ParsedSkill {
  const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw)
  if (!header?.[1]) throw new Error(`redfox-social: ${path} has no skill frontmatter`)
  const description = field(header[1], 'description')
  if (!description) throw new Error(`redfox-social: ${path} has no skill description`)
  const declaredLayer = field(header[1], 'layer')
  const layer = declaredLayer && knownLayers.has(declaredLayer as SkillLayer) ? declaredLayer as SkillLayer : 'general'
  return { description, layer, bodyOffset: header[0].length }
}

function runtimeGuidance(root: string, directory: string, name: string): string {
  const image = name === 'ai-image-gen'
    ? 'Use the DSH image_generate, image_edit, and image_task tools. Do not run an Easel image script or request another image API key.'
    : 'Use the current DSH model and its registered tools. Use input supplied by the user, local resources, and first-party pages. Do not use separate service APIs, public aggregation APIs, existing external-tool account data, or separately configured credentials.'
  return [
    '## Installed DSH runtime',
    '',
    `This skill is installed by the self-media data center. Its resource root is ${JSON.stringify(root)}.`,
    `Resolve paths beginning with \`skills/shared/\` from ${JSON.stringify(join(root, 'shared'))}, and resolve skill-relative resources from ${JSON.stringify(directory)}.`,
    'Read and write work products in the current DSH workspace. Use the resource paths above to locate scripts. Do not look for another application’s workspace, accounts, profiles, or configuration.',
    image,
  ].join('\n')
}

/** Build the filtered skill catalog and lazy provider from packaged resources.
 * @returns The catalog shown in the plugin and the provider mounted on `ctx.skills`.
 */
export function createSocialSkillBundle(): SocialSkillBundle {
  const root = fileURLToPath(new URL('../skills/', import.meta.url))
  const builtin = join(root, 'builtin')
  const candidates: SkillCandidate[] = []
  const catalog: SkillCatalogEntry[] = []
  const skillFiles = new Map<string, string>()
  for (const name of packedSkillNames()) {
    const directory = join(builtin, name)
    const path = join(directory, 'SKILL.md')
    const parsed = parseSkill(readFileSync(path, 'utf8'), path)
    skillFiles.set(name, path)
    candidates.push({
      name, description: parsed.description,
      invocation: { modelInvocable: true, userInvocable: true },
      provider: providerName, source: 'bundled', rank: BUNDLED_SKILL_RANK,
      resourceBase: { kind: 'directory', path: directory.split(sep).join('/') },
      locator: { path, directory }, metadata: { layer: parsed.layer },
    })
    catalog.push({ name, description: parsed.description, layer: parsed.layer, image: name === 'ai-image-gen' })
  }
  if (!catalog.some(entry => entry.image)) throw new Error('redfox-social: the DSH image skill is missing')
  const provider: SkillProvider = {
    name: providerName,
    list: () => Promise.resolve(candidates),
    async get(candidate, options): Promise<SkillDefinition> {
      const locator = candidate.locator
      if (!(typeof locator === 'object' && locator !== null && 'path' in locator && typeof locator.path === 'string'
        && 'directory' in locator && typeof locator.directory === 'string')) {
        throw new Error(`redfox-social: invalid locator for ${candidate.name}`)
      }
      const raw = await readFile(locator.path, { encoding: 'utf8', signal: options.signal })
      const parsed = parseSkill(raw, locator.path)
      const { rank: _rank, locator: _locator, ...summary } = candidate
      return { ...summary, content: `${runtimeGuidance(root, locator.directory, candidate.name)}\n\n${raw.slice(parsed.bodyOffset).trim()}` }
    },
  }
  return {
    catalog, provider,
    async detail(name) {
      const path = skillFiles.get(name)
      if (!path) return undefined
      const raw = await readFile(path, 'utf8')
      return raw.slice(parseSkill(raw, path).bodyOffset).trim()
    },
  }
}
