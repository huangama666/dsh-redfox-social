/** Attach the social workbench to the Harness Web layout. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-api-workspace-files/remote'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import { Settings } from './Settings.tsx'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-documentpreview/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { ArchiveWorkspaceFile, type ArchiveWorkspaceFileInjected } from './ArchiveWorkspaceFile.tsx'
import { NS, dictionaries, type CopyKey } from './locales.ts'
import { SocialHub } from './SocialHub.tsx'
import { archiveStudioFile } from './studio-api.ts'
import { SidebarIcon } from './Workbench.tsx'
import styles from './workbench.css?inline'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** RedFox social workbench and credential form. */
    'redfox-social': CopyKey
  }
}

/** Client services that own panels and their interface copy. */
export const inject = ['slots', 'locale', 'uiWorkspace']

/** Register the main panel, sidebar entry, and credential section for this plugin's lifetime.
 * @param ctx - Client context owning the registrations.
 */
export function apply(ctx: Context): void {
  const panel = NS as MainPanelId
  ctx.effect(() => ctx.locale.register(NS, dictionaries), 'redfox-social: locale')
  ctx.effect(() => {
    const style = document.createElement('style')
    style.textContent = styles
    document.head.append(style)
    return () => { style.remove() }
  }, 'redfox-social: styles')
  const t = ctx.locale.bind(NS)
  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main', key: panel, locale: NS,
    inject: () => ({
      launchDraft: (prompt: string) => {
        ctx.uiWorkspace.startSession(undefined, prompt ? { prompt, whenDraftExists: 'append' } : undefined)
      },
      launchSkill: (skill: string, input: string) => {
        ctx.uiWorkspace.startSession(undefined, {
          prompt: t('skillDraft', { skill, input }), whenDraftExists: 'append',
        })
      },
    }),
  }, SocialHub))
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: panel, order: 21, locale: NS, label: () => t('title'),
  }, SidebarIcon))
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section', id: NS, order: 61, label: () => t('title'), locale: NS,
  }, Settings))
  ctx.inject(['remote', 'remote.workspaceFiles'], scope => {
    const archiveSource: ArchiveWorkspaceFileInjected['archiveSource'] = (sessionId, path, projectId, signal) =>
      archiveStudioFile({ action: 'archive-workspace-file', sessionId, path, projectId }, signal)
    scope.slots.inject('sidebar.right.tab.document.actions', () => scope.slots.register({
      name: 'sidebar.right.tab.document.actions', id: 'redfox-social.archive', locale: NS,
      inject: () => ({ archiveSource }),
    }, ArchiveWorkspaceFile))
  })
}
