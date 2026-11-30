/** Map provider response fields to the inputs of documented follow-up operations. */
import { operationById } from '../catalog.ts'
import { providerRecord, providerText, type ProviderRow } from '../result-records.ts'
import type { Fields, Operation } from '../types.ts'
import type { CopyKey } from './locales.ts'

type Rule = readonly [label: CopyKey, operationId: string, parameter: string, ...paths: string[]]

const rules: Readonly<Record<string, readonly Rule[]>> = {
  douyin: [
    ['nextWork', '0OT1E306', 'workId', 'workId', 'aweme_id'],
    ['nextWork', 'FK67XDVQ', 'videoId', 'videoId'],
    ['nextAuthor', 'XUT4CECZ', 'accountId', 'authorId', 'accountId', 'authorUid', 'uniqueName', 'uid', 'shortId'],
    ['nextAuthorWorks', 'QEQLCKD6', 'secUserId', 'authorSecUid', 'secUid', 'secUserId'],
    ['nextAuthorWorks', 'QEQLCKD6', 'accountId', 'authorId', 'accountId'],
    ['nextAuthorWorks', 'QEQLCKD6', 'authorUrl', 'authorLink'],
    ['nextAuthorWorks', 'QSL2ZSXM', 'userId', 'authorUid', 'userId', 'uid'],
    ['nextMedia', '0W27H3O6', 'url', 'workUrl', 'opusUrl'],
    ['nextTranscript', '8DCJW2ZF', 'url', 'workUrl', 'opusUrl'],
  ],
  xiaohongshu: [
    ['nextWork', 'KR1LPTBF', 'workId', 'workId', 'noteId'],
    ['nextComments', '5AM3X4HZ', 'opusId', 'workId', 'noteId'],
    ['nextAuthor', '4IVIDHEN', 'accountId', 'accountId', 'redId'],
    ['nextAuthorWorks', 'XN3ULENA', 'userid', 'accountUserid', 'userId'],
    ['nextAuthorWorks', 'XN3ULENA', 'redId', 'accountId', 'redId'],
    ['nextAuthorCandidates', '439NFLBD', 'keyword', 'accountNickname', 'nickname'],
    ['nextMedia', 'QPNFJRG1', 'url', 'workUrl'],
    ['nextTranscript', 'DCZW5V7A', 'url', 'workUrl'],
  ],
  gongzhonghao: [
    ['nextWork', 'I3CIBRI2', 'articleUrl', 'articleUrl', 'workUrl'],
    ['nextWork', 'XEO0QQNF', 'workUuid', 'workUuid'],
    ['nextAuthor', 'KUQYSQNX', 'bizInfo', 'bizInfo', 'bizKey'],
    ['nextAuthorWorks', '8IQD0BJC', 'bizInfo', 'bizInfo', 'bizKey'],
    ['nextAuthor', 'KUQYSQNX', 'account', 'wechatId', 'account'],
    ['nextAuthorWorks', 'XNV30XZ3', 'account', 'wechatId', 'account'],
  ],
  shipinhao: [
    ['nextWork', 'OE4KUEUO', 'videoId', 'videoId'],
    ['nextAuthorWorks', 'OVUTOTCV', 'nickname', 'nickname'],
    ['nextAuthorCandidates', 'NL4I3533', 'accountName', 'nickname'],
    ['nextMedia', 'API_1793673491594', 'objectId', 'objectId'],
    ['nextShare', 'API_1793673380197', 'objectId', 'objectId'],
    ['nextResolveId', 'API_1793672541460', 'eid', 'exportId', 'eid'],
    ['nextTranscript', 'HR8CU3GG', 'url', 'shortUrl', 'shareUrl', 'shareLink'],
    ['nextWork', 'MH5YA9DL', 'url', 'shortUrl', 'shareUrl', 'shareLink'],
  ],
  kuaishou: [
    ['nextWork', 'UOM99OQI', 'photoId', 'photoId'],
    ['nextAuthorWorks', '27DQ6SF9', 'kwaiId', 'kwaiId'],
    ['nextAuthorWorks', '27DQ6SF9', 'threeXId', 'threeXId'],
    ['nextAuthorCandidates', 'GU17EVLV', 'accountName', 'nickname'],
    ['nextMedia', '0ZIWOO8P', 'url', 'shareUrl', 'workUrl'],
    ['nextTranscript', '8TUUDDCJ', 'url', 'shareUrl', 'workUrl'],
  ],
  bilibili: [
    ['nextWork', 'TIN1NMTZ', 'bvId', 'bvId', 'bvid'],
    ['nextAuthor', 'EH53TOT7', 'mid', 'authorId', 'mid'],
    ['nextAuthorWorks', 'VPA67I98', 'mid', 'authorId', 'mid'],
    ['nextMedia', 'CWX77QIH', 'url', 'workUrl', '$biliUrl'],
    ['nextCaptions', 'API_1792053861083', 'url', 'workUrl', '$biliUrl'],
    ['nextTranscript', 'SQ4FHFZX', 'url', 'workUrl', '$biliUrl'],
  ],
  jinritoutiao: [
    ['nextWork', 'PAB6Z75Y', 'opusId', 'opusId', 'workId'],
    ['nextComments', 'ZMFVK589', 'opusId', 'opusId', 'workId'],
    ['nextAuthor', 'API_1793776226054', 'uid', 'authorUid', 'uid'],
    ['nextAuthorWorks', 'R1IGR09H', 'token', 'secUid', 'token', '$toutiaoToken'],
    ['nextResolveAccount', 'API_1794205132166', 'token', 'secUid', 'token', '$toutiaoToken'],
  ],
  weibo: [
    ['nextWork', 'API_1789098514899', 'opusId', 'opusId'],
    ['nextAuthor', 'API_1789098515117', 'userId', 'uid', 'userId'],
  ],
  baijiahao: [
    ['nextWork', 'API_1789097000710', 'articleId', '$baijiaArticle'],
    ['nextWork', 'API_1789097000761', 'svId', 'svId'],
    ['nextAuthor', 'API_1789097000814', 'uk', 'uk', 'secUid'],
  ],
  zhihu: [
    ['nextWork', 'API_1792651427872', 'articleId', 'articleId', 'opusId'],
    ['nextComments', 'API_1792651427970', 'articleId', 'articleId', 'opusId'],
    ['nextAuthor', 'API_1792651512423', 'userId', 'authorUid', 'uid', 'userId', 'urlToken', 'authorSecId'],
  ],
  'tool-tiktok': [
    ['nextTopic', 'API_1790149158205', 'ch_id', 'topicId', 'ch_id'],
    ['nextWork', '6SE9WIHJ', 'awemeId', 'workId', 'awemeId'],
    ['nextComments', 'API_1790581645603', 'aweme_id', 'workId', 'awemeId'],
    ['nextReplies', 'API_1791446025175', 'commentId', 'commentId'],
    ['nextAuthorWorks', 'R473NUE9', 'secUserId', 'authorData.secUserId', 'userData.secUserId', 'secUserId'],
    ['nextFollowing', 'API_1790577699794', 'secUserId', 'authorData.secUserId', 'userData.secUserId', 'secUserId'],
    ['nextMedia', 'MQMDU19Q', 'url', 'shareLink'],
  ],
  Youtube: [
    ['nextWork', '609DF2IR', 'videoId', 'videoId'],
    ['nextComments', 'WULKP6JP', 'videoId', 'videoId'],
    ['nextCaptions', 'API_1792051516512', 'url', '$youtubeUrl'],
    ['nextMedia', 'D52IUEIM', 'url', '$youtubeUrl'],
  ],
  'X(Twitter)': [
    ['nextWork', 'QCP75W33', 'tweetId', 'tweetId'],
    ['nextComments', 'ABJQXHUE', 'tweetId', 'tweetId'],
    ['nextAuthor', 'AKFHJMXQ', 'screenName', 'author.username', 'user.username', 'username'],
    ['nextAuthor', 'AKFHJMXQ', 'restId', 'author.userId', 'user.userId', 'userId'],
    ['nextAuthorWorks', 'API_1790148502632', 'screenName', 'author.username', 'user.username', 'username'],
    ['nextAuthorWorks', 'API_1790148502632', 'restId', 'author.userId', 'user.userId', 'userId'],
    ['nextFollowing', '5QY3G5TY', 'screenName', 'author.username', 'user.username', 'username'],
    ['nextMedia', '7UW1PT1F', 'url', '$tweetUrl'],
  ],
  Instagram: [
    ['nextWork', 'Z9M88QI8', 'codeOrUrl', 'code', 'shortcode', 'permalink'],
    ['nextComments', 'U1SGKF2G', 'codeOrUrl', 'code', 'shortcode', 'permalink'],
    ['nextAuthor', '3YJT69FL', 'username', 'user.username', 'username'],
    ['nextMedia', 'UUSP1G1P', 'url', 'permalink', '$instagramUrl'],
  ],
  facebook: [
    ['nextAuthorWorks', 'API_1792563817196', 'pageId', 'pageId', 'author.id'],
    ['nextAuthor', 'API_1792563817086', 'url', '$facebookPage'],
    ['nextWork', 'API_1792563817307', 'url', 'permalink', 'postUrl'],
    ['nextComments', 'API_1792563817430', 'feedbackId', 'feedbackId'],
    ['nextComments', 'API_1792563817430', 'url', 'permalink', 'postUrl'],
  ],
}

const crossSearch: Readonly<Record<string, readonly [string, string]>> = {
  douyin: ['774OBKK0', 'keyword'], kuaishou: ['ZWR31P2A', 'keyword'], weibo: ['TXQPVGJG', 'keyword'],
  baijiahao: ['API_1789097000858', 'keyWord'], zhihu: ['API_1789095347662', 'keyword'],
  bilibili: ['LEN9QXR3', 'keyword'], jinritoutiao: ['28CFGF5I', 'keyword'], xiaohongshu: ['384C6W6B', 'keyword'],
}
const hotPlatform: Readonly<Record<string, string>> = {
  快手: 'kuaishou', 抖音: 'douyin', 微博: 'weibo', 小红书: 'xiaohongshu', 百度: 'baijiahao', 百度百家: 'baijiahao',
  B站: 'bilibili', 哔哩哔哩: 'bilibili', 知乎: 'zhihu', 今日头条: 'jinritoutiao', 头条: 'jinritoutiao',
}

function at(value: unknown, path: string): string | undefined {
  return providerText(path.split('.').reduce<unknown>((result, key) => providerRecord(result)?.[key], value))
}

function lookup(value: unknown, path: string): string | undefined {
  if (path === '$biliUrl') {
    const id = at(value, 'bvId') ?? at(value, 'bvid')
    return id && /^BV[\w]+$/.test(id) ? `https://www.bilibili.com/video/${id}` : undefined
  }
  if (path === '$youtubeUrl') {
    const id = at(value, 'videoId')
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : undefined
  }
  if (path === '$tweetUrl') {
    const id = at(value, 'tweetId')
    return id && /^\d+$/.test(id) ? `https://x.com/i/status/${id}` : undefined
  }
  if (path === '$instagramUrl') {
    const id = at(value, 'code') ?? at(value, 'shortcode')
    return id && /^[\w-]+$/.test(id) ? `https://www.instagram.com/p/${id}/` : undefined
  }
  if (path === '$facebookPage') {
    const id = at(value, 'author.id') ?? at(value, 'pageId')
    return id && /^\d+$/.test(id) ? `https://www.facebook.com/${id}` : undefined
  }
  if (path === '$baijiaArticle') {
    const id = at(value, 'opusId')
    const url = URL.parse(at(value, 'titleLink') ?? '')
    return id && url?.hostname === 'baijiahao.baidu.com' && url.searchParams.get('id') === id ? id : undefined
  }
  if (path === '$toutiaoToken') {
    const url = URL.parse(at(value, 'homeUrl') ?? '')
    const token = url?.hostname === 'www.toutiao.com' ? /^\/c\/user\/token\/([\w-]+)\/?$/.exec(url.pathname)?.[1] : undefined
    return token
  }
  return at(value, path)
}

type Action = {
  readonly label: CopyKey
  readonly operation: Operation
  readonly fields: Fields
  readonly platform?: string
}

function hotSearch(row: ProviderRow): Action[] {
  const raw = providerRecord(row.value)?.hotSpotList
  const sources = row.platform ? [{ platform: row.platform, value: row.value }]
    : Array.isArray(raw) ? raw.map((value: unknown) => ({ platform: hotPlatform[at(value, 'platName') ?? ''], value })) : []
  const visited = new Set<string>()
  return sources.flatMap(({ platform, value }) => {
    if (!platform || visited.has(platform)) return []
    const target = crossSearch[platform]
    if (!target) return []
    const [id, parameter] = target
    const query = operationById(id)
    const term = at(value, 'title') ?? at(value, 'keyword') ?? at(value, 'word')
    if (!query || !term) return []
    visited.add(platform)
    return [{ label: 'nextSearch', operation: query, fields: { [parameter]: term }, platform }]
  })
}

/** One follow-up with confirmed values ready to review and submit.
 * @param operation - The operation that produced this row.
 * @param row - Original provider row with any cross-platform attribution.
 * @param sent - Conditions submitted for the source response.
 * @returns Available next operations in display order.
 */
export function workflowActions(operation: Operation, row: ProviderRow, sent: Fields): readonly Action[] {
  if (operation.platform === 'all') return hotSearch(row)
  const platform = row.platform ?? operation.platform
  const emitted = new Set<CopyKey>()
  return (rules[platform] ?? []).flatMap(([label, target, parameter, ...paths]) => {
    if (target === operation.id || emitted.has(label)) return []
    if (label === 'nextAuthorCandidates' && (emitted.has('nextAuthor') || platform !== 'xiaohongshu' && emitted.has('nextAuthorWorks'))) return []
    if (operation.category === 'comment' && label === 'nextComments') return []
    if (platform === 'shipinhao' && label === 'nextAuthorWorks' && operation.category !== 'account') return []
    if (platform === 'zhihu' && operation.id === 'API_1789095347662' && ['nextWork', 'nextComments'].includes(label) && sent.vertical !== 'article') return []
    const value = paths.map(path => lookup(row.value, path)).find((value): value is string => Boolean(value))
    const next = operationById(target)
    if (!value || !next || !next.parameters.some(field => field.name === parameter)) return []
    if (['url', 'articleUrl', 'authorUrl'].includes(parameter) && !/^https?:\/\//i.test(value)) return []
    const fields: Record<string, string> = { [parameter]: value }
    if (target === '4IVIDHEN') {
      const userId = at(row.value, 'accountUserid') ?? at(row.value, 'userId')
      if (userId) fields.userId = userId
    }
    if (label === 'nextReplies') {
      const item = at(row.value, 'workId') ?? sent.aweme_id ?? sent.itemId
      if (!item) return []
      fields.itemId = item
    }
    emitted.add(label)
    return [{ label, operation: next, fields }]
  })
}
