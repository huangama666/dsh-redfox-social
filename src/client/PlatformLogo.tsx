/** Platform marks shipped with the workbench. */
import { IconGlobeOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import type { ReactNode } from 'react'
import baijiahao from './assets/baijiahao.png'
import bilibili from './assets/bilibili.svg'
import douyin from './assets/douyin.svg'
import facebook from './assets/facebook.svg'
import gongzhonghao from './assets/gongzhonghao.svg'
import instagram from './assets/instagram.svg'
import jinritoutiao from './assets/jinritoutiao.svg'
import kuaishou from './assets/kuaishou.svg'
import shipinhao from './assets/shipinhao.svg'
import tiktok from './assets/tool-tiktok.svg'
import weibo from './assets/weibo.svg'
import x from './assets/x-twitter.svg'
import xiaohongshu from './assets/xiaohongshu.png'
import youtube from './assets/youtube.svg'
import zhihu from './assets/zhihu.svg'
import type { PlatformId } from './locales.ts'

const logos: Readonly<Partial<Record<string, string>>> = {
  douyin, xiaohongshu, gongzhonghao, shipinhao, kuaishou, bilibili, jinritoutiao, weibo, baijiahao, zhihu,
  'tool-tiktok': tiktok, Youtube: youtube, 'X(Twitter)': x, Instagram: instagram, facebook,
} satisfies Record<Exclude<PlatformId, 'all'>, string>

/** Render a brand mark beside its visible platform name.
 * @param props - Catalog platform identifier.
 * @returns A decorative, bundled platform mark.
 */
export function PlatformLogo({ platform }: { readonly platform: string }): ReactNode {
  const source = Object.hasOwn(logos, platform) ? logos[platform] : undefined
  return <span className="rf-platform-logo" data-platform={platform} aria-hidden="true">
    {source ? <img src={source} alt="" /> : <IconGlobeOutlineRegular size={16} />}
  </span>
}
