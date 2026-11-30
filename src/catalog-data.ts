/** Public RedFox social display metadata captured on 2026-11-15 from the API docs index. */
import type { Operation } from './types.ts'

/** Documented entries in the 15 social platform groups and the cross-platform ranking group. */
export const socialOperations: readonly Operation[] = [
  {
    id: 'P5CHB3BZ', platform: 'douyin', name: '搜索关键词获取抖音账号 (优质库)',
    category: 'account', method: 'POST', path: '/story/api/dyData/searchUser', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '示例关键词' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: '_0' },
    ],
  },
  {
    id: 'L6OUNUN1', platform: 'douyin', name: '搜索关键词获取抖音账号 (广域库)',
    category: 'account', method: 'POST', path: '/story/api/dy/data/searchAccount', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '罗志祥' },
      { name: 'pageNum', type: 'integer', example: '1' },
      { name: 'pageSize', type: 'integer', example: '10' },
    ],
  },
  {
    id: 'QEQLCKD6', platform: 'douyin', name: '获取抖音账号作品列表 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/dyData/queryWorkList', tags: ['T+1', '优质库'],
    parameters: [
      { name: 'accountId', type: 'string', example: 'nxpt260212' },
      { name: 'authorUrl', type: 'string' },
      { name: 'secUserId', type: 'string', example: 'MS4wLjABAAAAt31q5fSMDcrB41MMNuisAIymY61Avrq0zJb1wOKVukq7TQKRfz9Jn7Kxw04a0vPh' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: 'default' },
    ],
  },
  {
    id: 'QSL2ZSXM', platform: 'douyin', name: '获取抖音账号作品列表 (广域库)',
    category: 'content', method: 'POST', path: '/story/api/dy/data/listWorkByAccount', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'userId', type: 'string', example: '3822358551859599' },
      { name: 'uniqueName', type: 'string', example: 'luoyonghao' },
      { name: 'shortId', type: 'string' },
      { name: 'pageNum', type: 'integer', example: '1' },
      { name: 'pageSize', type: 'integer', example: '10' },
      { name: 'startDate', type: 'string', example: '2026-07-01' },
      { name: 'endDate', type: 'string', example: '2026-07-20' },
    ],
  },
  {
    id: '774OBKK0', platform: 'douyin', name: '搜索关键词获取抖音作品 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/dyData/searchArticle', tags: ['T+1', '优质库'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '示例关键词' },
      { name: 'startDate', type: 'string', example: 'yyyy-MM-dd' },
      { name: 'endDate', type: 'string', example: 'yyyy-MM-dd' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: 'default' },
    ],
  },
  {
    id: 'OWIBYU1V', platform: 'douyin', name: '搜索关键词获取抖音作品 (广域库)',
    category: 'content', method: 'POST', path: '/story/api/dy/data/searchWork', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'keyword', type: 'string', example: '美食' },
      { name: 'exactMatch', type: 'boolean' },
      { name: 'startDate', type: 'string', example: '2026-01-01' },
      { name: 'endDate', type: 'string', example: '2026-07-21' },
      { name: 'pageNum', type: 'integer', example: '1' },
      { name: 'pageSize', type: 'integer', example: '10' },
    ],
  },
  {
    id: '0OT1E306', platform: 'douyin', name: '获取抖音作品内容详情 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/dyData/queryWork', tags: ['T+1', '优质库'],
    parameters: [
      { name: 'workId', type: 'string', example: '10000123456789' },
      { name: 'workUrl', type: 'string', example: 'https://example.com/example' },
    ],
  },
  {
    id: 'FK67XDVQ', platform: 'douyin', name: '获取抖音作品内容详情 (广域库)',
    category: 'content', method: 'POST', path: '/story/api/dy/data/workDetail', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'videoId', type: 'string', required: true, example: '7663047997038644499' },
    ],
  },
  {
    id: '20060017', platform: 'douyin', name: '抖音热门账号推荐（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/dyData/query', tags: ['T+1'],
    parameters: [
      { name: 'dateType', type: 'string', required: true, example: 'days' },
      { name: 'rankDate', type: 'string', required: true, example: '2026-08-16' },
      { name: 'type', type: 'string', required: true, example: '个人才艺' },
    ],
  },
  {
    id: 'HUCIASU', platform: 'douyin', name: '抖音每日热门作品榜（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/dy/search/likesRank', tags: ['T+1'],
    parameters: [
      { name: 'type', type: 'string', required: true, example: '二次元' },
      { name: 'startTime', type: 'string', required: true, example: '2026-08-11' },
      { name: 'endTime', type: 'string', required: true, example: '2026-08-12' },
    ],
  },
  {
    id: 'XUT4CECZ', platform: 'douyin', name: '获取抖音账号信息 (优质库)',
    category: 'account', method: 'POST', path: '/story/api/dyData/queryUser', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'accountId', type: 'string', required: true, example: 'dy_user123' },
    ],
  },
  {
    id: 'I8P3HTVH', platform: 'douyin', name: 'AI垂类——搜索抖音AI相关作品（优质库）',
    category: 'content', method: 'POST', path: '/story/api/parseWork/queryDyAiMsgs', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: 'AI' },
      { name: 'pageNum', type: 'integer', example: '1' },
      { name: 'pageSize', type: 'integer', example: '20' },
      { name: 'startTime', type: 'string', example: '2026-06-01 00:00:00' },
      { name: 'endTime', type: 'string', example: '2026-06-02 00:00:00' },
    ],
  },
  {
    id: '0W27H3O6', platform: 'douyin', name: '抖音视频下载',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoDownload/douyin',
    parameters: [
      { name: 'url', type: 'string', required: true },
    ],
  },
  {
    id: 'WD6UT8DQ', platform: 'douyin', name: '抖音每日点赞飙升榜（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/dy/search/getDailyRank', tags: ['T+1'],
    parameters: [
      { name: 'type', type: 'string', example: '全部' },
      { name: 'startTime', type: 'string', example: '2026-08-20' },
    ],
  },
  {
    id: '0ZB9S2FW', platform: 'douyin', name: '抖音七日点赞飙升榜（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/dy/search/getWeeklyRank', tags: ['T+1'],
    parameters: [
      { name: 'type', type: 'string', example: '全部' },
      { name: 'startTime', type: 'string', example: '2026-08-17' },
    ],
  },
  {
    id: '8DCJW2ZF', platform: 'douyin', name: '视频提文案-提交任务',
    category: 'media', method: 'POST', path: '/story/api/parseWork/audioTextExtract/submit/douyin',
    parameters: [
      { name: 'url', type: 'string', required: true },
    ],
  },
  {
    id: 'D4YT0XVJ', platform: 'douyin', name: '视频提文案-查询结果',
    category: 'media', method: 'POST', path: '/story/api/parseWork/audioTextExtract/result/douyin',
    parameters: [
      { name: 'taskId', type: 'string', required: true, example: '08fbd9bb8b4f41fd80c0a0baf1b26cd1' },
    ],
  },
  {
    id: '20060016', platform: 'xiaohongshu', name: '小红书热门账号推荐（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/xhsData/query', tags: ['T+1'],
    parameters: [
      { name: 'dateType', type: 'integer', example: '1' },
      { name: 'rankDate', type: 'string', example: '2026-08-16' },
      { name: 'type', type: 'string', example: '综合全部' },
    ],
  },
  {
    id: '4IVIDHEN', platform: 'xiaohongshu', name: '获取小红书账号信息 (优质库)',
    category: 'account', method: 'POST', path: '/story/api/xhsUser/queryAccountDetail', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'accountId', type: 'string', required: true, example: 'rosy1109' },
      { name: 'userId', type: 'string', example: '5a73c5fa4eacab4c4ccc9778' },
    ],
  },
  {
    id: 'KR1LPTBF', platform: 'xiaohongshu', name: '获取小红书作品内容详情 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/xhsUser/queryWorkDetail', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'workId', type: 'string', example: '6a03be1b0000000035033163' },
      { name: 'workLink', type: 'string', example: 'https://www.xiaohongshu.com/explore/6a2ac3020000000035022d8e' },
    ],
  },
  {
    id: '439NFLBD', platform: 'xiaohongshu', name: '搜索关键词获取小红书账号 (优质库)',
    category: 'account', method: 'POST', path: '/story/api/xhsUser/searchUser', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '赵露思' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: '_0' },
    ],
  },
  {
    id: '384C6W6B', platform: 'xiaohongshu', name: '搜索关键词获取小红书作品 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/xhsUser/searchArticle', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '美食' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: '_0' },
      { name: 'exactMatch', type: 'boolean', example: 'false' },
    ],
  },
  {
    id: '047JJ3UA', platform: 'xiaohongshu', name: 'AI垂类——搜索小红书AI相关作品',
    category: 'content', method: 'POST', path: '/story/api/parseWork/queryXhsAiMsgs', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: 'AI' },
      { name: 'pageNum', type: 'integer', example: '1' },
      { name: 'pageSize', type: 'integer', example: '20' },
      { name: 'startTime', type: 'string', required: true, example: '2026-06-01 00:00:00' },
      { name: 'endTime', type: 'string', required: true, example: '2026-06-02 00:00:00' },
    ],
  },
  {
    id: 'QPNFJRG1', platform: 'xiaohongshu', name: '小红书视频下载',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoDownload/xhs',
    parameters: [
      { name: 'url', type: 'string', required: true },
    ],
  },
  {
    id: '5AM3X4HZ', platform: 'xiaohongshu', name: '获取小红书一级评论（广域库）-（提交任务）',
    category: 'comment', method: 'POST', path: '/story/api/xhs/commentSubmit', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'opusId', type: 'string', required: true, example: '6a546c340000000007022631' },
      { name: 'dataNum', type: 'integer', required: true, example: '20' },
    ],
  },
  {
    id: 'LO93CE5K', platform: 'xiaohongshu', name: '获取小红书一级评论（广域库）-（查询结果）',
    category: 'comment', method: 'POST', path: '/story/api/xhs/commentResult', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'taskId', query: true, type: 'string', required: true, example: 'xxxxx' },
    ],
  },
  {
    id: '3X8FGEEM', platform: 'xiaohongshu', name: '小红书爆款笔记洞察（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/xhs/search/search', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'keyword', type: 'string', example: 'AIGC创业' },
      { name: 'pageNum', type: 'integer', example: '1' },
      { name: 'pageSize', type: 'integer', example: '10' },
      { name: 'startDate', type: 'string', example: '2026-07-01' },
      { name: 'endDate', type: 'string', example: '2026-07-31' },
    ],
  },
  {
    id: 'LBYLC5AK', platform: 'xiaohongshu', name: '小红书七日爆款笔记（优质库）',
    category: 'rank', method: 'GET', path: '/story/api/cozeSkill/getXhsCozeSkillDataSeven', tags: ['T+1'],
    parameters: [
      { name: 'rankDate', type: 'string', example: '2026-08-10' },
      { name: 'category', type: 'string', example: '综合全部' },
    ],
  },
  {
    id: 'XN3ULENA', platform: 'xiaohongshu', name: '查询小红书账号作品列表（优质库）',
    category: 'content', method: 'POST', path: '/story/api/xhsUser/queryWorkList', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'redId', type: 'string', example: 'rosy1109' },
      { name: 'userid', type: 'string', example: '5a73c5fa4eacab4c4ccc9778' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string' },
      { name: 'publishTimeStart', type: 'string', example: '2026-07-01 00:00:00' },
      { name: 'publishTimeEnd', type: 'string', example: '2026-08-01 00:00:00' },
    ],
  },
  {
    id: 'P3W2W18P', platform: 'xiaohongshu', name: '小红书黑马爆文榜（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/cozeSkill/getLowPowderExplosiveArticle', tags: ['T+1'],
    parameters: [
      { name: 'category', type: 'string', required: true, example: '潮流鞋包' },
      { name: 'rankDate', type: 'string', required: true, example: '2026-09-08' },
    ],
  },
  {
    id: 'AEA6YE0J', platform: 'xiaohongshu', name: '小红书每日爆款笔记榜单（优质库）',
    category: 'rank', method: 'GET', path: '/story/api/cozeSkill/getXhsCozeSkillDataOne', tags: ['T+1'],
    parameters: [
      { name: 'rankDate', type: 'string', required: true, example: '2026-08-25' },
      { name: 'category', type: 'string', required: true, example: '综合全部' },
    ],
  },
  {
    id: 'DCZW5V7A', platform: 'xiaohongshu', name: '视频提文案-提交任务',
    category: 'media', method: 'POST', path: '/story/api/parseWork/audioTextExtract/submit/xhs',
    parameters: [
      { name: 'url', type: 'string', required: true },
    ],
  },
  {
    id: '9UHXOXSF', platform: 'xiaohongshu', name: '视频提文案-查询结果',
    category: 'media', method: 'POST', path: '/story/api/parseWork/audioTextExtract/result/xhs',
    parameters: [
      { name: 'taskId', type: 'string', required: true, example: '08fbd9bb8b4f41fd80c0a0baf1b26cd1' },
    ],
  },
  {
    id: '6C4A77XR', platform: 'gongzhonghao', name: '获取公众号账号信息 (优质库)',
    category: 'account', method: 'POST', path: '/story/api/gzhData/queryUser', tags: ['T+1', '优质库'],
    parameters: [
      { name: 'account', type: 'string', required: true, example: 'rmrbwx' },
      { name: 'accountName', type: 'string', example: '科研云' },
    ],
  },
  {
    id: 'KUQYSQNX', platform: 'gongzhonghao', name: '获取公众号账号信息 (广域库)',
    category: 'account', method: 'POST', path: '/story/api/gzh/data/accountInfo', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'account', type: 'string', example: 'duhaoshu' },
      { name: 'wxId', type: 'string', example: 'gh_5c7e8b7f586b' },
      { name: 'bizInfo', type: 'string', example: 'MjM5MDMyMzg2MA==' },
    ],
  },
  {
    id: 'XEO0QQNF', platform: 'gongzhonghao', name: '根据作品uuid获取公众号作品 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/gzhData/queryWork', tags: ['T+1', '优质库'],
    parameters: [
      { name: 'workUuid', type: 'string', required: true, example: '7018B165C5D5BF9BE0B9D3158EBE47EA' },
    ],
  },
  {
    id: '1LDQ7E1C', platform: 'gongzhonghao', name: '根据作品uuid获取公众号作品 (广域库)',
    category: 'content', method: 'POST', path: '/story/api/gzh/data/workDetail', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'workUuid', type: 'string', required: true, example: '361A2B123A064DDA8D842E892D3ABF33' },
    ],
  },
  {
    id: 'DNVPQZEZ', platform: 'gongzhonghao', name: '搜索关键词获取公众号账号 (优质库)',
    category: 'account', method: 'POST', path: '/story/api/gzhData/searchUser', tags: ['T+1', '优质库'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '人工智能' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: '_0' },
    ],
  },
  {
    id: '5Y84NI1D', platform: 'gongzhonghao', name: '搜索关键词获取公众号账号 (广域库)',
    category: 'account', method: 'POST', path: '/story/api/gzh/data/searchUser', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '十点读书' },
      { name: 'offset', type: 'integer', example: '0' },
    ],
  },
  {
    id: 'PW97QFBS', platform: 'gongzhonghao', name: '搜索关键词获取公众号作品 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/gzhData/searchArticle', tags: ['T+1', '优质库'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '人工智能' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: '_0' },
      { name: 'exactMatch', type: 'boolean', example: 'false' },
    ],
  },
  {
    id: 'FVQ8D4W5', platform: 'gongzhonghao', name: '搜索关键词获取公众号作品 (广域库)',
    category: 'content', method: 'POST', path: '/story/api/gzh/data/searchArticle', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '人工智能' },
      { name: 'exactMatch', type: 'boolean', example: 'false' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: '0' },
    ],
  },
  {
    id: 'XNV30XZ3', platform: 'gongzhonghao', name: '获取公众号账号作品列表 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/gzhData/queryWorkList', tags: ['T+1', '优质库'],
    parameters: [
      { name: 'account', type: 'string', required: true, example: 'rmrbwx' },
      { name: 'accountName', type: 'string', example: '科研云' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: '_0' },
      { name: 'publishTimeStart', type: 'string', example: '2026-04-01' },
      { name: 'publishTimeEnd', type: 'string', example: '2026-05-01' },
    ],
  },
  {
    id: '8IQD0BJC', platform: 'gongzhonghao', name: '获取公众号账号作品列表 (广域库)',
    category: 'content', method: 'POST', path: '/story/api/gzh/data/queryWorkList', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'account', type: 'string', example: 'duhaoshu' },
      { name: 'wxId', type: 'string', example: 'gh_5c7e8b7f586b' },
      { name: 'bizInfo', type: 'string', example: 'MjM5MDMyMzg2MA==' },
      { name: 'offset', type: 'integer', example: '0' },
      { name: 'sortType', type: 'string', example: '2' },
    ],
  },
  {
    id: 'IE0887SO', platform: 'gongzhonghao', name: 'AI垂类——搜索公众号AI相关作品（优质库）',
    category: 'content', method: 'POST', path: '/story/api/parseWork/queryAiMsgs', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '人工智能' },
      { name: 'pageNum', type: 'integer', required: true, example: '1' },
      { name: 'pageSize', type: 'integer', required: true, example: '20' },
      { name: 'startTime', type: 'string', example: '2026-06-01 00:00:00' },
      { name: 'endTime', type: 'string', example: '2026-06-01 23:59:59' },
    ],
  },
  {
    id: 'I3CIBRI2', platform: 'gongzhonghao', name: '根据作品地址获取公众号作品（实时）',
    category: 'content', method: 'POST', path: '/story/api/gzh/ability/temp/article/content', limited: true,
    parameters: [
      { name: 'articleUrl', type: 'string', required: true, example: 'https://mp.weixin.qq.com/s/i4pZP3kBuMnxr-1js8200w' },
    ],
  },
  {
    id: 'ZIGAGYYT', platform: 'gongzhonghao', name: '公众号10W+文章推荐（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/cozeSkill/getTenWReadingRank', tags: ['T+1'],
    parameters: [
      { name: 'type', type: 'string', required: true, example: '知识百科' },
      { name: 'startDate', type: 'string', required: true, example: '2026-08-23' },
      { name: 'endDate', type: 'string', required: true, example: '2026-08-24' },
    ],
  },
  {
    id: 'OFFSPQ0U', platform: 'gongzhonghao', name: '公众号原创爆款文章推荐（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/cozeSkill/getOriginalRank', tags: ['T+1'],
    parameters: [
      { name: 'type', type: 'string', required: true, example: '知识百科' },
      { name: 'startDate', type: 'string', required: true, example: '2026-08-23' },
      { name: 'endDate', type: 'string', required: true, example: '2026-08-24' },
    ],
  },
  {
    id: 'DL4YNCTQ', platform: 'gongzhonghao', name: '公众号阅读增长榜单（优质库）',
    category: 'rank', method: 'GET', path: '/story/api/cozeSkill/getGzhCozeSkillDataRaise', tags: ['T+1'],
    parameters: [
      { name: 'rankDate', type: 'string', required: true, example: '2026-08-25' },
    ],
  },
  {
    id: 'JBGBKQ4B', platform: 'gongzhonghao', name: '公众号综合实力榜（优质库）',
    category: 'rank', method: 'GET', path: '/story/api/cozeSkill/getGzhCozeSkillDataIndex', tags: ['T+1'],
    parameters: [
      { name: 'rankType', type: 'string', required: true, example: 'day' },
      { name: 'rankDate', type: 'string', required: true, example: '2026-08-25' },
      { name: 'category', type: 'string', required: true, example: '人文资讯' },
    ],
  },
  {
    id: 'API_1789637464311', platform: 'gongzhonghao', name: '公众号头条增长榜（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/gzh/heima/rankList',
    parameters: [
      { name: 'page', type: 'integer', example: '1' },
      { name: 'rank_date', type: 'string', example: '2026-09-07 00:00:00' },
      { name: 'author_type', type: 'string', example: '人文资讯' },
      { name: 'sort', type: 'string' },
    ],
  },
  {
    id: 'U2NJ13MW', platform: 'shipinhao', name: '视频号视频下载',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoDownload/sph',
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://weixin.qq.com/sph/As0liHeOg6' },
    ],
  },
  {
    id: 'E7G00COY', platform: 'shipinhao', name: '搜索关键词获取视频号作品 (广域库)',
    category: 'content', method: 'POST', path: '/story/api/sphAllData/searchWork', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '美食' },
      { name: 'sort', type: 'string', example: '最新' },
      { name: 'page', type: 'integer', example: '1' },
      { name: 'size', type: 'integer', example: '20' },
      { name: 'exactMatch', type: 'boolean' },
    ],
  },
  {
    id: 'NL4I3533', platform: 'shipinhao', name: '搜索关键词获取视频号账号 (广域库)',
    category: 'account', method: 'POST', path: '/story/api/sphAllData/searchUser', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'accountName', type: 'string', required: true, example: '人民日报' },
      { name: 'page', type: 'integer', example: '1' },
      { name: 'pageSize', type: 'integer', example: '20' },
    ],
  },
  {
    id: 'OE4KUEUO', platform: 'shipinhao', name: '获取视频号作品内容详情 (广域库)',
    category: 'content', method: 'POST', path: '/story/api/sphAllData/queryWorkDetail', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'videoId', type: 'string', required: true, example: '25240980491157348' },
    ],
  },
  {
    id: 'OVUTOTCV', platform: 'shipinhao', name: '获取视频号账号作品列表 (广域库)',
    category: 'content', method: 'POST', path: '/story/api/sphAllData/queryWorkList', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'nickname', type: 'string', required: true, example: '人民日报' },
      { name: 'page', type: 'integer', example: '1' },
      { name: 'size', type: 'integer', example: '20' },
    ],
  },
  {
    id: 'HR8CU3GG', platform: 'shipinhao', name: '链接提文案-提交任务（实时）',
    category: 'media', method: 'POST', path: '/story/api/parseWork/sphSubtitle/submit',
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://weixin.qq.com/sph/As0liHeOg6' },
    ],
  },
  {
    id: '6QSXFDZV', platform: 'shipinhao', name: '链接提文案-查询结果（实时）',
    category: 'media', method: 'POST', path: '/story/api/parseWork/sphSubtitle/result',
    parameters: [
      { name: 'taskId', type: 'string', required: true, example: '08fbd9bb8b4f41fd80c0a0baf1b26cd1' },
    ],
  },
  {
    id: 'MH5YA9DL', platform: 'shipinhao', name: '视频号作品链接更新详情（实时）',
    category: 'content', method: 'POST', path: '/story/api/sph/ability/workLinkDetail', limited: true,
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://weixin.qq.com/sph/A5SIRRYThj' },
    ],
  },
  {
    id: 'API_1793672541460', platform: 'shipinhao', name: '获取视频号objectId',
    category: 'media', method: 'POST', path: '/story/api/sph/ability/eidToObjectId',
    parameters: [
      { name: 'eid', type: 'string', example: 'export/UzFfBgAAxNOnYDAif3yzjMzT4DCKPtNC6oGQxH41FMCrpaLicQ' },
    ],
  },
  {
    id: 'API_1793673380197', platform: 'shipinhao', name: '获取视频号分享链接',
    category: 'media', method: 'POST', path: '/story/api/sph/ability/objectIdToShortUrl',
    parameters: [
      { name: 'objectId', type: 'string', required: true, example: '14964503453899164167' },
    ],
  },
  {
    id: 'API_1793673491594', platform: 'shipinhao', name: '获取视频号视频下载链接',
    category: 'media', method: 'POST', path: '/story/api/sph/ability/objectIdToVideoUrl',
    parameters: [
      { name: 'objectId', type: 'string', example: '14964503453899164167' },
    ],
  },
  {
    id: 'API_1793673572855', platform: 'shipinhao', name: '获取微信桌面客户端可打开的作品链接',
    category: 'media', method: 'POST', path: '/story/api/sph/ability/eidToChannelsUrl',
    parameters: [
      { name: 'eid', type: 'string', example: 'export/UzFfBgAAxMmAZERLKSu6jMzT4DCLbmxb4hCd-baT08Fds2etfw' },
    ],
  },
  {
    id: '0ZIWOO8P', platform: 'kuaishou', name: '快手视频下载',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoDownload/kuaishou',
    parameters: [
      { name: 'url', type: 'string', required: true },
    ],
  },
  {
    id: 'GU17EVLV', platform: 'kuaishou', name: '快手账号搜索（广域库）',
    category: 'account', method: 'POST', path: '/story/api/ksAllData/searchUser', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'accountName', type: 'string', required: true, example: '人民日报' },
      { name: 'page', type: 'integer', required: true, example: '1' },
      { name: 'pageSize', type: 'integer', required: true, example: '20' },
    ],
  },
  {
    id: '27DQ6SF9', platform: 'kuaishou', name: '快手按账号获取作品列表(广域库)',
    category: 'content', method: 'POST', path: '/story/api/ksAllData/queryWorkList', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'kwaiId', type: 'string', example: 'rmrbxmtzx' },
      { name: 'threeXId', type: 'string', example: '3x4wxhrrzefrq4y' },
      { name: 'page', type: 'integer', required: true, example: '1' },
      { name: 'size', type: 'integer', required: true, example: '10' },
    ],
  },
  {
    id: 'UOM99OQI', platform: 'kuaishou', name: '快手按作品获取正文详情（广域库）',
    category: 'content', method: 'POST', path: '/story/api/ksAllData/queryWorkDetail', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'photoId', type: 'string', required: true, example: '5250352942870296762' },
    ],
  },
  {
    id: 'ZWR31P2A', platform: 'kuaishou', name: '快手按关键词搜索作品（广域库）',
    category: 'content', method: 'POST', path: '/story/api/ksAllData/searchWork', tags: ['T+1'], limited: true,
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '三角洲' },
      { name: 'page', type: 'integer', required: true, example: '1' },
      { name: 'size', type: 'integer', required: true, example: '20' },
      { name: 'sort', type: 'string', required: true, example: '综合' },
    ],
  },
  {
    id: '8TUUDDCJ', platform: 'kuaishou', name: '视频提文案-提交任务',
    category: 'media', method: 'POST', path: '/story/api/parseWork/audioTextExtract/submit/kuaishou',
    parameters: [
      { name: 'url', type: 'string', required: true },
    ],
  },
  {
    id: 'PNNXJ463', platform: 'kuaishou', name: '视频提文案-查询结果',
    category: 'media', method: 'POST', path: '/story/api/parseWork/audioTextExtract/result/kuaishou',
    parameters: [
      { name: 'taskId', type: 'string', required: true, example: '08fbd9bb8b4f41fd80c0a0baf1b26cd1' },
    ],
  },
  {
    id: 'TIN1NMTZ', platform: 'bilibili', name: '获取哔哩哔哩作品内容详情 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/bili/data/workDetail', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'bvId', type: 'string', example: 'BV1ghJg6hEWV' },
      { name: 'workUrl', type: 'string', example: 'https://www.bilibili.com/video/BV1ghJg6hEWV/?spm_id_from=333.1007.tianma.1-1-1.click' },
    ],
  },
  {
    id: 'EH53TOT7', platform: 'bilibili', name: '获取哔哩哔哩账号信息 (优质库)',
    category: 'account', method: 'POST', path: '/story/api/bili/data/accountDetail', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'mid', type: 'string', required: true, example: '946974' },
    ],
  },
  {
    id: 'ZXJLJQ21', platform: 'bilibili', name: '搜索关键词获取哔哩哔哩账号 (优质库)',
    category: 'account', method: 'POST', path: '/story/api/bili/data/accountSearch', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '影视飓风' },
      { name: 'page', type: 'string', required: true, example: '1' },
      { name: 'pageSize', type: 'integer', example: '10' },
      { name: 'order', type: 'string', example: 'follower' },
    ],
  },
  {
    id: 'LEN9QXR3', platform: 'bilibili', name: '搜索关键词获取哔哩哔哩作品 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/bili/data/workSearch', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '羽绒服' },
      { name: 'exactMatch', type: 'boolean' },
      { name: 'page', type: 'string', required: true, example: '1' },
      { name: 'pageSize', type: 'integer', example: '10' },
      { name: 'order', type: 'string', example: 'time' },
    ],
  },
  {
    id: 'VPA67I98', platform: 'bilibili', name: '获取哔哩哔哩账号作品列表 (优质库)',
    category: 'content', method: 'POST', path: '/story/api/bili/data/accountWorkList', tags: ['优质库', 'T+1'],
    parameters: [
      { name: 'mid', type: 'string', example: '946974' },
      { name: 'accountUrl', type: 'string', example: 'https://space.bilibili.com/946974?spm_id_from=333.788.upinfo.head.click' },
      { name: 'page', type: 'integer', example: '1' },
      { name: 'pageSize', type: 'integer', example: '10' },
      { name: 'order', type: 'string', example: 'time' },
    ],
  },
  {
    id: 'CWX77QIH', platform: 'bilibili', name: '哔哩哔哩视频下载',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoDownload/bilibili',
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://www.bilibili.com/video/BV1AmSSBMEqo/' },
    ],
  },
  {
    id: '9Q2PQBKU', platform: 'bilibili', name: '获取哔哩哔哩音频地址（实时）',
    category: 'media', method: 'POST', path: '/story/api/parseWork/audioExtract/bilibili',
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://www.bilibili.com/video/BV1L1bD61Emd' },
    ],
  },
  {
    id: 'SQ4FHFZX', platform: 'bilibili', name: '链接提文案-提交任务',
    category: 'media', method: 'POST', path: '/story/api/parseWork/bilibiliSubtitle/submit',
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://www.bilibili.com/video/BV1L1bD61Emd' },
    ],
  },
  {
    id: 'YYXG62WO', platform: 'bilibili', name: '链接提文案-查询结果',
    category: 'media', method: 'POST', path: '/story/api/parseWork/bilibiliSubtitle/result',
    parameters: [
      { name: 'taskId', type: 'string', required: true, example: '9600331947cb41dba77d082e6aa72c64' },
    ],
  },
  {
    id: 'API_1792053861083', platform: 'bilibili', name: '哔哩哔哩视频字幕提取（实时）',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoSubtitle/bili',
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://www.bilibili.com/video/BV1ZmrxB6Eyy' },
    ],
  },
  {
    id: '28CFGF5I', platform: 'jinritoutiao', name: '搜索今日头条作品列表 (实时)',
    category: 'content', method: 'POST', path: '/story/api/toutiao/searchWork', limited: true,
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '羽绒服' },
      { name: 'offset', type: 'string', required: true, example: '0' },
    ],
  },
  {
    id: 'PAB6Z75Y', platform: 'jinritoutiao', name: '获取今日头条作品内容详情 (实时)',
    category: 'content', method: 'POST', path: '/story/api/toutiao/workDetail', limited: true,
    parameters: [
      { name: 'opusId', type: 'string', required: true, example: '7657068025711051306' },
    ],
  },
  {
    id: 'ZMFVK589', platform: 'jinritoutiao', name: '获取今日头条作品评论 (实时)',
    category: 'comment', method: 'POST', path: '/story/api/toutiao/workComment', limited: true,
    parameters: [
      { name: 'opusId', type: 'string', required: true, example: '7667285947545731584' },
      { name: 'offset', type: 'string', example: '0' },
    ],
  },
  {
    id: '4QS1F8DE', platform: 'jinritoutiao', name: '获取今日头条关键词搜索账号 (实时)',
    category: 'account', method: 'POST', path: '/story/api/toutiao/searchAccount', limited: true,
    parameters: [
      { name: 'name', type: 'string', required: true, example: '南浔' },
      { name: 'offset', type: 'string', example: '0' },
      { name: 'searchId', type: 'string' },
    ],
  },
  {
    id: 'R1IGR09H', platform: 'jinritoutiao', name: '获取今日头条账号作品列表 (实时)',
    category: 'content', method: 'POST', path: '/story/api/toutiao/userWorkList', limited: true,
    parameters: [
      { name: 'category', type: 'string', required: true, example: 'profile_all' },
      { name: 'token', type: 'string', required: true, example: 'MS4wLjABAAAA3KU9ifwN12G41E6PJRpZgIfzVrXWQ4WPF66ns54c0uw' },
      { name: 'offset', type: 'string', required: true, example: '0' },
    ],
  },
  {
    id: 'API_1793776226054', platform: 'jinritoutiao', name: '获取今日头条账号详情',
    category: 'account', method: 'POST', path: '/story/api/toutiao/accountDetail', limited: true,
    parameters: [
      { name: 'uid', type: 'string', required: true, example: '95953206977' },
    ],
  },
  {
    id: 'API_1794205132166', platform: 'jinritoutiao', name: '今日头条账号token转uid',
    category: 'account', method: 'POST', path: '/story/api/toutiao/tokenToUid', limited: true,
    parameters: [
      { name: 'token', type: 'string', required: true, example: 'MS4wLjABAAAAha-cmGWXuCx_sGK9sH8UvpmE3YBcidADDi4D24veLvM' },
    ],
  },
  {
    id: '9Y4EX7RW', platform: 'all', name: '全网聚合热点TOP10列表（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/hotKeyword/list',
    parameters: [
      { name: 'startDate', type: 'string', required: true, example: '2026-08-19 00:00:00' },
      { name: 'endDate', type: 'string', required: true, example: '2026-08-20 00:00:00' },
    ],
  },
  {
    id: 'W94P1QH1', platform: 'all', name: '全网关键词热搜查询（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/hotSpot/getListByPlatformWithKeyword',
    parameters: [
      { name: 'platforms', type: 'object', required: true, example: '[]' },
      { name: 'keywords', type: 'object', required: true, example: '["三星"]' },
      { name: 'startDate', type: 'string', required: true, example: '2026-08-03' },
      { name: 'endDate', type: 'string', required: true, example: '2026-08-17' },
    ],
  },
  {
    id: 'S28Q6HUD', platform: 'all', name: '各平台热点榜（优质库）',
    category: 'rank', method: 'GET', path: '/story/api/hotSpot/getListByPlatform',
    parameters: [
      { name: 'platform', type: 'integer', required: true, example: '2' },
      { name: 'startDate', type: 'string', required: true, example: '2026-08-26' },
      { name: 'endDate', type: 'string', required: true, example: '2026-08-27' },
    ],
  },
  {
    id: 'MQMDU19Q', platform: 'tool-tiktok', name: 'TikTok视频下载',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoDownload/tiktok',
    parameters: [
      { name: 'url', type: 'string', required: true },
    ],
  },
  {
    id: '6SE9WIHJ', platform: 'tool-tiktok', name: 'TikTok获取单个作品数据',
    category: 'content', method: 'POST', path: '/story/api/tiktok/ability/awemeDetail',
    parameters: [
      { name: 'awemeId', type: 'string', required: true, example: '7350810998023949599' },
    ],
  },
  {
    id: 'R473NUE9', platform: 'tool-tiktok', name: 'TikTok获取用户主页作品数据',
    category: 'content', method: 'POST', path: '/story/api/tiktok/ability/userAwemeList',
    parameters: [
      { name: 'secUserId', type: 'string', required: true, example: 'MS4wLjABAAAAv7iSuuXDJGDvJkmH_vz1qkDZYo1apxgzaxdBSeIuPiM' },
    ],
  },
  {
    id: 'PXZXY8KQ', platform: 'tool-tiktok', name: 'TikTok关键词视频搜索',
    category: 'content', method: 'POST', path: '/story/api/tiktok/ability/searchVideo',
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: 'NVIDIA' },
      { name: 'offset', type: 'string', example: '0' },
      { name: 'count', type: 'string', example: '20' },
      { name: 'sortType', type: 'string', example: '0' },
      { name: 'publishTime', type: 'string', example: '0' },
      { name: 'region', type: 'string', example: 'US' },
    ],
  },
  {
    id: 'VBBTYLMV', platform: 'tool-tiktok', name: 'TikTok关键词搜索用户',
    category: 'account', method: 'POST', path: '/story/api/tiktok/ability/searchUser',
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '南浔' },
      { name: 'offset', type: 'string', required: true, example: '0' },
      { name: 'count', type: 'string', required: true, example: '20' },
      { name: 'followerCountFilter', type: 'integer' },
      { name: 'profileTypeFilter', type: 'integer' },
      { name: 'otherPrefFilter', type: 'integer' },
    ],
  },
  {
    id: 'API_1790149158205', platform: 'tool-tiktok', name: '获取指定话题作品数据',
    category: 'content', method: 'POST', path: '/story/api/tiktok/ability/topicAwemeList',
    parameters: [
      { name: 'ch_id', type: 'integer', example: '7551' },
      { name: 'cursor', type: 'integer', example: '0' },
      { name: 'region', type: 'string' },
    ],
  },
  {
    id: 'API_1790149281139', platform: 'tool-tiktok', name: '指定关键词话题搜索',
    category: 'content', method: 'POST', path: '/story/api/tiktok/ability/searchTopic',
    parameters: [
      { name: 'keyword', type: 'string', example: 'cat' },
      { name: 'offset', type: 'integer', example: '0' },
    ],
  },
  {
    id: 'API_1790577699794', platform: 'tool-tiktok', name: '获取指定用户的关注列表数据',
    category: 'account', method: 'POST', path: '/story/api/tiktok/ability/userFollowing',
    parameters: [
      { name: 'userId', type: 'string', example: '6748953635118187521' },
      { name: 'secUserId', type: 'string', example: 'MS4wLjABAAAA...' },
      { name: 'minTime', type: 'string', required: true, example: '0' },
      { name: 'pageToken', empty: true, type: 'string', required: true },
    ],
  },
  {
    id: 'API_1790581450500', platform: 'tool-tiktok', name: '获取用户喜欢作品数据',
    category: 'content', method: 'POST', path: '/story/api/tiktok/ability/userFavoriteAwemeList',
    parameters: [
      { name: 'sec_user_id', type: 'string', example: 'MS4wLjABAAAA-RkTGCGXLuLKRM5Xcuuwm7Mclg51I2ECO1RqOA7mJHuXFz99nztdi077Z2XmYHZV' },
      { name: 'max_cursor', type: 'integer', example: '0' },
    ],
  },
  {
    id: 'API_1790581645603', platform: 'tool-tiktok', name: '获取单个视频评论数据',
    category: 'comment', method: 'POST', path: '/story/api/tiktok/ability/commentList',
    parameters: [
      { name: 'aweme_id', type: 'string', example: '7326156045968067873' },
      { name: 'cursor', type: 'integer', example: '0' },
    ],
  },
  {
    id: 'API_1791446025175', platform: 'tool-tiktok', name: '获取指定视频的评论回复数据',
    category: 'comment', method: 'POST', path: '/story/api/tiktok/ability/commentReply',
    parameters: [
      { name: 'itemId', type: 'string', required: true, example: '7326156045968067873' },
      { name: 'commentId', type: 'string', required: true, example: '7327061675382260482' },
      { name: 'cursor', type: 'integer', required: true, example: '0' },
      { name: 'count', type: 'integer', required: true, example: '10' },
    ],
  },
  {
    id: '7UW1PT1F', platform: 'X(Twitter)', name: 'X(Twitter)视频下载',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoDownload/x',
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://x.com/chiikawa_movie/status/2076962843841470561' },
    ],
  },
  {
    id: 'ABJQXHUE', platform: 'X(Twitter)', name: 'X(Twitter)获取评论',
    category: 'comment', method: 'POST', path: '/story/api/x/tweetComments', limited: true,
    parameters: [
      { name: 'tweetId', type: 'string', required: true, example: '2076962843841470561' },
      { name: 'cursor', type: 'string' },
    ],
  },
  {
    id: 'AKFHJMXQ', platform: 'X(Twitter)', name: 'X(Twitter)获取用户信息',
    category: 'account', method: 'POST', path: '/story/api/x/userInfo', limited: true,
    parameters: [
      { name: 'screenName', type: 'string', example: 'elonmusk' },
      { name: 'restId', type: 'string' },
    ],
  },
  {
    id: '5K5EG87P', platform: 'X(Twitter)', name: 'X(Twitter)搜索推文',
    category: 'content', method: 'POST', path: '/story/api/x/search', limited: true,
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '南浔' },
      { name: 'searchType', type: 'string', example: 'Top' },
      { name: 'cursor', type: 'string' },
    ],
  },
  {
    id: 'QCP75W33', platform: 'X(Twitter)', name: 'X(Twitter)获取单个推文详情',
    category: 'content', method: 'POST', path: '/story/api/x/tweetDetail', limited: true,
    parameters: [
      { name: 'tweetId', type: 'string', required: true, example: '2076962843841470561' },
    ],
  },
  {
    id: 'API_1790063277084', platform: 'X(Twitter)', name: 'X（Twitter）热门账号榜（优质库）',
    category: 'rank', method: 'POST', path: '/story/api/x/hotAccount/rankList',
    parameters: [
      { name: 'pageNum', type: 'integer', required: true, example: '1' },
      { name: 'rankDate', type: 'string', required: true, example: '2026-09-20' },
      { name: 'gender', type: 'string', required: true, example: 'all' },
      { name: 'category', type: 'string', required: true, example: 'all' },
    ],
  },
  {
    id: '5QY3G5TY', platform: 'X(Twitter)', name: 'X(Twitter)获取用户关注列表',
    category: 'account', method: 'POST', path: '/story/api/x/userFollowing', limited: true,
    parameters: [
      { name: 'screenName', type: 'string', required: true, example: 'elonmusk' },
      { name: 'cursor', type: 'string' },
    ],
  },
  {
    id: 'API_1790148502632', platform: 'X(Twitter)', name: 'X(Twitter)获取用户发帖',
    category: 'content', method: 'POST', path: '/story/api/x/userTimeline', limited: true,
    parameters: [
      { name: 'screenName', type: 'string', example: 'elonmusk' },
      { name: 'restId', type: 'string', example: '44196397' },
      { name: 'cursor', type: 'string' },
    ],
  },
  {
    id: 'D52IUEIM', platform: 'Youtube', name: 'YouTube视频下载',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoDownload/youtube',
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    ],
  },
  {
    id: 'GC5SC5HS', platform: 'Youtube', name: 'Youtube搜索视频',
    category: 'content', method: 'POST', path: '/story/api/youtube/searchVideo', limited: true,
    parameters: [
      { name: 'searchQuery', type: 'string', required: true, example: '南浔' },
      { name: 'continuationToken', type: 'string', example: 'null' },
    ],
  },
  {
    id: '609DF2IR', platform: 'Youtube', name: 'Youtube获取视频详情',
    category: 'content', method: 'POST', path: '/story/api/youtube/videoDetail', limited: true,
    parameters: [
      { name: 'videoId', type: 'string', required: true, example: 'sa8AzBK4dao' },
    ],
  },
  {
    id: 'WULKP6JP', platform: 'Youtube', name: 'Youtube获取视频评论',
    category: 'comment', method: 'POST', path: '/story/api/youtube/videoComments', limited: true,
    parameters: [
      { name: 'videoId', type: 'string', required: true, example: 'sa8AzBK4dao' },
      { name: 'languageCode', type: 'string', example: 'zh-CN' },
      { name: 'countryCode', type: 'string', example: 'US' },
      { name: 'sortBy', type: 'string', example: 'top' },
      { name: 'continuationToken', type: 'string' },
    ],
  },
  {
    id: 'API_1792051516512', platform: 'Youtube', name: 'YouTube视频字幕提取',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoSubtitle/youtube', limited: true,
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://www.youtube.com/watch?v=jNQXAC9IVRw' },
    ],
  },
  {
    id: 'UUSP1G1P', platform: 'Instagram', name: 'Instagram视频下载',
    category: 'media', method: 'POST', path: '/story/api/parseWork/videoDownload/instagram',
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://www.instagram.com/reel/Dasg6uZuD5B/?utm_source=ig_web_button_share_sheet' },
    ],
  },
  {
    id: 'GM0TISWI', platform: 'Instagram', name: 'Instagram综合搜索',
    category: 'content', method: 'POST', path: '/story/api/ins/search', limited: true,
    parameters: [
      { name: 'keyword', type: 'string', required: true, example: '南浔' },
      { name: 'paginationToken', type: 'string' },
    ],
  },
  {
    id: '3YJT69FL', platform: 'Instagram', name: 'Instagram获取用户信息',
    category: 'account', method: 'POST', path: '/story/api/ins/userInfo', limited: true,
    parameters: [
      { name: 'username', type: 'string', example: 'nbaplaytalk' },
      { name: 'userId', type: 'string' },
    ],
  },
  {
    id: 'Z9M88QI8', platform: 'Instagram', name: 'Instagram获取帖子详情',
    category: 'content', method: 'POST', path: '/story/api/ins/postDetail', limited: true,
    parameters: [
      { name: 'codeOrUrl', type: 'string', required: true, example: 'DPi5REKCali' },
    ],
  },
  {
    id: 'U1SGKF2G', platform: 'Instagram', name: 'Instagram获取帖子评论',
    category: 'comment', method: 'POST', path: '/story/api/ins/postComment', limited: true,
    parameters: [
      { name: 'codeOrUrl', type: 'string', required: true, example: 'DPi5REKCali' },
      { name: 'sortBy', type: 'string', required: true, example: 'recent' },
      { name: 'paginationToken', type: 'string' },
    ],
  },
  {
    id: 'API_1792563817086', platform: 'facebook', name: 'Facebook获取主页信息',
    category: 'account', method: 'POST', path: '/story/api/fb/userInfo', limited: true,
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://www.facebook.com/profile.php?id=100044377571572' },
    ],
  },
  {
    id: 'API_1792563817196', platform: 'facebook', name: 'Facebook获取主页帖子列表',
    category: 'content', method: 'POST', path: '/story/api/fb/userPosts', limited: true,
    parameters: [
      { name: 'url', type: 'string', example: 'https://www.facebook.com/profile.php?id=100044377571572' },
      { name: 'pageId', type: 'string' },
      { name: 'cursor', type: 'string' },
    ],
  },
  {
    id: 'API_1792563817307', platform: 'facebook', name: 'Facebook获取帖子详情',
    category: 'content', method: 'POST', path: '/story/api/fb/postDetail', limited: true,
    parameters: [
      { name: 'url', type: 'string', required: true, example: 'https://www.facebook.com/reel/1746412686633900' },
    ],
  },
  {
    id: 'API_1792563817430', platform: 'facebook', name: 'Facebook获取帖子评论',
    category: 'comment', method: 'POST', path: '/story/api/fb/postComment', limited: true,
    parameters: [
      { name: 'url', type: 'string', example: 'https://www.facebook.com/reel/1746412686633900' },
      { name: 'feedbackId', type: 'string' },
      { name: 'cursor', type: 'string' },
    ],
  },
  {
    id: 'API_1789098514899', platform: 'weibo', name: '微博内容详情',
    category: 'content', method: 'POST', path: '/story/api/weibo/ability/opusDetail',
    parameters: [
      { name: 'opusId', type: 'string', required: true, example: '4853504474875930' },
    ],
  },
  {
    id: 'API_1789098515117', platform: 'weibo', name: '微博用户详情',
    category: 'account', method: 'POST', path: '/story/api/weibo/ability/userDetail',
    parameters: [
      { name: 'userId', type: 'string', required: true, example: '5809057042' },
    ],
  },
  {
    id: 'API_1789098515245', platform: 'weibo', name: '微博账号搜索',
    category: 'account', method: 'POST', path: '/story/api/weibo/ability/accountSearch',
    parameters: [
      { name: 'page', type: 'integer', required: true, example: '1' },
      { name: 'keyword', type: 'string', required: true, example: '汽水音乐' },
    ],
  },
  {
    id: 'TXQPVGJG', platform: 'weibo', name: '微博关键词搜索作品',
    category: 'content', method: 'POST', path: '/story/api/weibo/ability/searchWork', limited: true,
    parameters: [
      { name: 'searchType', type: 'string', example: '61' },
      { name: 'page', type: 'string', example: '1' },
      { name: 'keyword', type: 'string', example: '中国散打队六金' },
      { name: 'extParam', type: 'string' },
    ],
  },
  {
    id: 'UAQ90A1F', platform: 'weibo', name: '微博热搜',
    category: 'rank', method: 'POST', path: '/story/api/weibo/ability/hotSearch', limited: true,
    parameters: [
    ],
  },
  {
    id: 'API_1789097000710', platform: 'baijiahao', name: '百家号作品内容html',
    category: 'content', method: 'POST', path: '/story/api/bjh/ability/opusHtml',
    parameters: [
      { name: 'articleId', type: 'string', required: true, example: '9621063017501319103' },
    ],
  },
  {
    id: 'API_1789097000761', platform: 'baijiahao', name: '百家号视频详情',
    category: 'content', method: 'POST', path: '/story/api/bjh/ability/videoDetail',
    parameters: [
      { name: 'svId', type: 'string', required: true, example: '6545855778289255184' },
    ],
  },
  {
    id: 'API_1789097000814', platform: 'baijiahao', name: '百家号账号信息',
    category: 'account', method: 'POST', path: '/story/api/bjh/ability/accountDetail',
    parameters: [
      { name: 'uk', type: 'string', required: true, example: '9gJcrgWYB68XUdK-f8p4hw' },
    ],
  },
  {
    id: 'API_1789097000858', platform: 'baijiahao', name: '百家号关键词搜索作品',
    category: 'content', method: 'POST', path: '/story/api/bjh/ability/searchWork',
    parameters: [
      { name: 'sort', type: 'string', example: '2' },
      { name: 'pn', type: 'string', required: true, example: '0' },
      { name: 'keyWord', type: 'string', required: true, example: '鸿蒙智行' },
    ],
  },
  {
    id: 'API_1789097000885', platform: 'baijiahao', name: '百家号账号关键词搜索',
    category: 'account', method: 'POST', path: '/story/api/bjh/ability/accountSearch',
    parameters: [
      { name: 'page', type: 'string', required: true, example: '0' },
      { name: 'keyword', type: 'string', required: true, example: '头条' },
    ],
  },
  {
    id: 'API_1789095347662', platform: 'zhihu', name: '知乎关键词搜索作品',
    category: 'content', method: 'POST', path: '/story/api/zhihu/ability/searchWork',
    parameters: [
      { name: 'offset', type: 'string', required: true, example: '0' },
      { name: 'sort', type: 'string' },
      { name: 'timeInterval', type: 'string' },
      { name: 'vertical', type: 'string' },
      { name: 'keyword', type: 'string', required: true, example: '未来' },
    ],
  },
  {
    id: 'API_1792651427872', platform: 'zhihu', name: '知乎文章详情',
    category: 'content', method: 'POST', path: '/story/api/zhihu/ability/articleDetail',
    parameters: [
      { name: 'articleId', type: 'string', required: true, example: '2074146944805500249' },
    ],
  },
  {
    id: 'API_1792651427970', platform: 'zhihu', name: '知乎评论详情',
    category: 'comment', method: 'POST', path: '/story/api/zhihu/ability/articleComment',
    parameters: [
      { name: 'articleId', type: 'string', required: true, example: '2074146944805500249' },
      { name: 'nextUrl', type: 'string' },
    ],
  },
  {
    id: 'API_1792651512423', platform: 'zhihu', name: '知乎账号详情',
    category: 'account', method: 'POST', path: '/story/api/zhihu/ability/accountDetail',
    parameters: [
      { name: 'userId', type: 'string', required: true, example: 'he-jia-lei-80' },
    ],
  },
  {
    id: 'API_1792651658984', platform: 'zhihu', name: '获取知乎搜索热点',
    category: 'rank', method: 'POST', path: '/story/api/zhihu/ability/hotSearch',
    parameters: [
    ],
  },
]
