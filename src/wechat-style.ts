/** Offline typography for WeChat Official Accounts articles. */
import type { WechatDraftTheme } from './editorial-contract.ts'

/** Style colors and spacing for official drafts, portable HTML and the workbench preview. */
export const wechatStyle = {
  'refined-blue': { accent: '#1d4e89', ink: '#223044', muted: '#5d748e', tint: '#edf5ff' },
  ink: { accent: '#303336', ink: '#242629', muted: '#666a6e', tint: '#f1f2f4' },
  warm: { accent: '#945028', ink: '#403126', muted: '#76594a', tint: '#fff3e8' },
} as const satisfies Record<WechatDraftTheme, { readonly accent: string; readonly ink: string; readonly muted: string; readonly tint: string }>
