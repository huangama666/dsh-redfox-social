import { createHash, randomBytes, randomUUID } from "node:crypto";
import { credentialKey } from "@deepseek-ai/dsh-credentials";
import z from "@deepseek-ai/schemastery";
import { isIP } from "node:net";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import { micromark } from "micromark";
import { gfm, gfmHtml } from "micromark-extension-gfm";
import { lstat, mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { chromium, errors } from "playwright-core";
import { closeSync, constants, createReadStream, createWriteStream, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, rmSync } from "node:fs";
import { basename, extname, join, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import { Zip, ZipPassThrough, strToU8 } from "fflate";
import { lookup } from "node:dns";
import { request } from "node:https";
import ipaddr from "ipaddr.js";
import { SaxesParser } from "saxes";
import { fileURLToPath } from "node:url";
import { BUNDLED_SKILL_RANK } from "@deepseek-ai/dsh-skill";
import { pipeline } from "node:stream/promises";
//#region lib/types/catalog-data.js
/** Documented entries in the 15 social platform groups and the cross-platform ranking group. */
const socialOperations = [
	{
		id: "P5CHB3BZ",
		platform: "douyin",
		name: "搜索关键词获取抖音账号 (优质库)",
		category: "account",
		method: "POST",
		path: "/story/api/dyData/searchUser",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "示例关键词"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "_0"
			}
		]
	},
	{
		id: "L6OUNUN1",
		platform: "douyin",
		name: "搜索关键词获取抖音账号 (广域库)",
		category: "account",
		method: "POST",
		path: "/story/api/dy/data/searchAccount",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "罗志祥"
			},
			{
				name: "pageNum",
				type: "integer",
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "10"
			}
		]
	},
	{
		id: "QEQLCKD6",
		platform: "douyin",
		name: "获取抖音账号作品列表 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/dyData/queryWorkList",
		tags: ["T+1", "优质库"],
		parameters: [
			{
				name: "accountId",
				type: "string",
				example: "nxpt260212"
			},
			{
				name: "authorUrl",
				type: "string"
			},
			{
				name: "secUserId",
				type: "string",
				example: "MS4wLjABAAAAt31q5fSMDcrB41MMNuisAIymY61Avrq0zJb1wOKVukq7TQKRfz9Jn7Kxw04a0vPh"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "default"
			}
		]
	},
	{
		id: "QSL2ZSXM",
		platform: "douyin",
		name: "获取抖音账号作品列表 (广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/dy/data/listWorkByAccount",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "userId",
				type: "string",
				example: "3822358551859599"
			},
			{
				name: "uniqueName",
				type: "string",
				example: "luoyonghao"
			},
			{
				name: "shortId",
				type: "string"
			},
			{
				name: "pageNum",
				type: "integer",
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "10"
			},
			{
				name: "startDate",
				type: "string",
				example: "2026-07-01"
			},
			{
				name: "endDate",
				type: "string",
				example: "2026-07-20"
			}
		]
	},
	{
		id: "774OBKK0",
		platform: "douyin",
		name: "搜索关键词获取抖音作品 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/dyData/searchArticle",
		tags: ["T+1", "优质库"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "示例关键词"
			},
			{
				name: "startDate",
				type: "string",
				example: "yyyy-MM-dd"
			},
			{
				name: "endDate",
				type: "string",
				example: "yyyy-MM-dd"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "default"
			}
		]
	},
	{
		id: "OWIBYU1V",
		platform: "douyin",
		name: "搜索关键词获取抖音作品 (广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/dy/data/searchWork",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "keyword",
				type: "string",
				example: "美食"
			},
			{
				name: "exactMatch",
				type: "boolean"
			},
			{
				name: "startDate",
				type: "string",
				example: "2026-01-01"
			},
			{
				name: "endDate",
				type: "string",
				example: "2026-07-21"
			},
			{
				name: "pageNum",
				type: "integer",
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "10"
			}
		]
	},
	{
		id: "0OT1E306",
		platform: "douyin",
		name: "获取抖音作品内容详情 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/dyData/queryWork",
		tags: ["T+1", "优质库"],
		parameters: [{
			name: "workId",
			type: "string",
			example: "10000123456789"
		}, {
			name: "workUrl",
			type: "string",
			example: "https://example.com/example"
		}]
	},
	{
		id: "FK67XDVQ",
		platform: "douyin",
		name: "获取抖音作品内容详情 (广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/dy/data/workDetail",
		tags: ["T+1"],
		limited: true,
		parameters: [{
			name: "videoId",
			type: "string",
			required: true,
			example: "7663047997038644499"
		}]
	},
	{
		id: "20060017",
		platform: "douyin",
		name: "抖音热门账号推荐（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/dyData/query",
		tags: ["T+1"],
		parameters: [
			{
				name: "dateType",
				type: "string",
				required: true,
				example: "days"
			},
			{
				name: "rankDate",
				type: "string",
				required: true,
				example: "2026-08-16"
			},
			{
				name: "type",
				type: "string",
				required: true,
				example: "个人才艺"
			}
		]
	},
	{
		id: "HUCIASU",
		platform: "douyin",
		name: "抖音每日热门作品榜（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/dy/search/likesRank",
		tags: ["T+1"],
		parameters: [
			{
				name: "type",
				type: "string",
				required: true,
				example: "二次元"
			},
			{
				name: "startTime",
				type: "string",
				required: true,
				example: "2026-08-11"
			},
			{
				name: "endTime",
				type: "string",
				required: true,
				example: "2026-08-12"
			}
		]
	},
	{
		id: "XUT4CECZ",
		platform: "douyin",
		name: "获取抖音账号信息 (优质库)",
		category: "account",
		method: "POST",
		path: "/story/api/dyData/queryUser",
		tags: ["优质库", "T+1"],
		parameters: [{
			name: "accountId",
			type: "string",
			required: true,
			example: "dy_user123"
		}]
	},
	{
		id: "I8P3HTVH",
		platform: "douyin",
		name: "AI垂类——搜索抖音AI相关作品（优质库）",
		category: "content",
		method: "POST",
		path: "/story/api/parseWork/queryDyAiMsgs",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "AI"
			},
			{
				name: "pageNum",
				type: "integer",
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "20"
			},
			{
				name: "startTime",
				type: "string",
				example: "2026-06-01 00:00:00"
			},
			{
				name: "endTime",
				type: "string",
				example: "2026-06-02 00:00:00"
			}
		]
	},
	{
		id: "0W27H3O6",
		platform: "douyin",
		name: "抖音视频下载",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoDownload/douyin",
		parameters: [{
			name: "url",
			type: "string",
			required: true
		}]
	},
	{
		id: "WD6UT8DQ",
		platform: "douyin",
		name: "抖音每日点赞飙升榜（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/dy/search/getDailyRank",
		tags: ["T+1"],
		parameters: [{
			name: "type",
			type: "string",
			example: "全部"
		}, {
			name: "startTime",
			type: "string",
			example: "2026-08-20"
		}]
	},
	{
		id: "0ZB9S2FW",
		platform: "douyin",
		name: "抖音七日点赞飙升榜（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/dy/search/getWeeklyRank",
		tags: ["T+1"],
		parameters: [{
			name: "type",
			type: "string",
			example: "全部"
		}, {
			name: "startTime",
			type: "string",
			example: "2026-08-17"
		}]
	},
	{
		id: "8DCJW2ZF",
		platform: "douyin",
		name: "视频提文案-提交任务",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/audioTextExtract/submit/douyin",
		parameters: [{
			name: "url",
			type: "string",
			required: true
		}]
	},
	{
		id: "D4YT0XVJ",
		platform: "douyin",
		name: "视频提文案-查询结果",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/audioTextExtract/result/douyin",
		parameters: [{
			name: "taskId",
			type: "string",
			required: true,
			example: "08fbd9bb8b4f41fd80c0a0baf1b26cd1"
		}]
	},
	{
		id: "20060016",
		platform: "xiaohongshu",
		name: "小红书热门账号推荐（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/xhsData/query",
		tags: ["T+1"],
		parameters: [
			{
				name: "dateType",
				type: "integer",
				example: "1"
			},
			{
				name: "rankDate",
				type: "string",
				example: "2026-08-16"
			},
			{
				name: "type",
				type: "string",
				example: "综合全部"
			}
		]
	},
	{
		id: "4IVIDHEN",
		platform: "xiaohongshu",
		name: "获取小红书账号信息 (优质库)",
		category: "account",
		method: "POST",
		path: "/story/api/xhsUser/queryAccountDetail",
		tags: ["优质库", "T+1"],
		parameters: [{
			name: "accountId",
			type: "string",
			required: true,
			example: "rosy1109"
		}, {
			name: "userId",
			type: "string",
			example: "5a73c5fa4eacab4c4ccc9778"
		}]
	},
	{
		id: "KR1LPTBF",
		platform: "xiaohongshu",
		name: "获取小红书作品内容详情 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/xhsUser/queryWorkDetail",
		tags: ["优质库", "T+1"],
		parameters: [{
			name: "workId",
			type: "string",
			example: "6a03be1b0000000035033163"
		}, {
			name: "workLink",
			type: "string",
			example: "https://www.xiaohongshu.com/explore/6a2ac3020000000035022d8e"
		}]
	},
	{
		id: "439NFLBD",
		platform: "xiaohongshu",
		name: "搜索关键词获取小红书账号 (优质库)",
		category: "account",
		method: "POST",
		path: "/story/api/xhsUser/searchUser",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "赵露思"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "_0"
			}
		]
	},
	{
		id: "384C6W6B",
		platform: "xiaohongshu",
		name: "搜索关键词获取小红书作品 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/xhsUser/searchArticle",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "美食"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "_0"
			},
			{
				name: "exactMatch",
				type: "boolean",
				example: "false"
			}
		]
	},
	{
		id: "047JJ3UA",
		platform: "xiaohongshu",
		name: "AI垂类——搜索小红书AI相关作品",
		category: "content",
		method: "POST",
		path: "/story/api/parseWork/queryXhsAiMsgs",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "AI"
			},
			{
				name: "pageNum",
				type: "integer",
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "20"
			},
			{
				name: "startTime",
				type: "string",
				required: true,
				example: "2026-06-01 00:00:00"
			},
			{
				name: "endTime",
				type: "string",
				required: true,
				example: "2026-06-02 00:00:00"
			}
		]
	},
	{
		id: "QPNFJRG1",
		platform: "xiaohongshu",
		name: "小红书视频下载",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoDownload/xhs",
		parameters: [{
			name: "url",
			type: "string",
			required: true
		}]
	},
	{
		id: "5AM3X4HZ",
		platform: "xiaohongshu",
		name: "获取小红书一级评论（广域库）-（提交任务）",
		category: "comment",
		method: "POST",
		path: "/story/api/xhs/commentSubmit",
		tags: ["T+1"],
		limited: true,
		parameters: [{
			name: "opusId",
			type: "string",
			required: true,
			example: "6a546c340000000007022631"
		}, {
			name: "dataNum",
			type: "integer",
			required: true,
			example: "20"
		}]
	},
	{
		id: "LO93CE5K",
		platform: "xiaohongshu",
		name: "获取小红书一级评论（广域库）-（查询结果）",
		category: "comment",
		method: "POST",
		path: "/story/api/xhs/commentResult",
		tags: ["T+1"],
		limited: true,
		parameters: [{
			name: "taskId",
			query: true,
			type: "string",
			required: true,
			example: "xxxxx"
		}]
	},
	{
		id: "3X8FGEEM",
		platform: "xiaohongshu",
		name: "小红书爆款笔记洞察（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/xhs/search/search",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				example: "AIGC创业"
			},
			{
				name: "pageNum",
				type: "integer",
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "10"
			},
			{
				name: "startDate",
				type: "string",
				example: "2026-07-01"
			},
			{
				name: "endDate",
				type: "string",
				example: "2026-07-31"
			}
		]
	},
	{
		id: "LBYLC5AK",
		platform: "xiaohongshu",
		name: "小红书七日爆款笔记（优质库）",
		category: "rank",
		method: "GET",
		path: "/story/api/cozeSkill/getXhsCozeSkillDataSeven",
		tags: ["T+1"],
		parameters: [{
			name: "rankDate",
			type: "string",
			example: "2026-08-10"
		}, {
			name: "category",
			type: "string",
			example: "综合全部"
		}]
	},
	{
		id: "XN3ULENA",
		platform: "xiaohongshu",
		name: "查询小红书账号作品列表（优质库）",
		category: "content",
		method: "POST",
		path: "/story/api/xhsUser/queryWorkList",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "redId",
				type: "string",
				example: "rosy1109"
			},
			{
				name: "userid",
				type: "string",
				example: "5a73c5fa4eacab4c4ccc9778"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string"
			},
			{
				name: "publishTimeStart",
				type: "string",
				example: "2026-07-01 00:00:00"
			},
			{
				name: "publishTimeEnd",
				type: "string",
				example: "2026-08-01 00:00:00"
			}
		]
	},
	{
		id: "P3W2W18P",
		platform: "xiaohongshu",
		name: "小红书黑马爆文榜（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/cozeSkill/getLowPowderExplosiveArticle",
		tags: ["T+1"],
		parameters: [{
			name: "category",
			type: "string",
			required: true,
			example: "潮流鞋包"
		}, {
			name: "rankDate",
			type: "string",
			required: true,
			example: "2026-09-08"
		}]
	},
	{
		id: "AEA6YE0J",
		platform: "xiaohongshu",
		name: "小红书每日爆款笔记榜单（优质库）",
		category: "rank",
		method: "GET",
		path: "/story/api/cozeSkill/getXhsCozeSkillDataOne",
		tags: ["T+1"],
		parameters: [{
			name: "rankDate",
			type: "string",
			required: true,
			example: "2026-08-25"
		}, {
			name: "category",
			type: "string",
			required: true,
			example: "综合全部"
		}]
	},
	{
		id: "DCZW5V7A",
		platform: "xiaohongshu",
		name: "视频提文案-提交任务",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/audioTextExtract/submit/xhs",
		parameters: [{
			name: "url",
			type: "string",
			required: true
		}]
	},
	{
		id: "9UHXOXSF",
		platform: "xiaohongshu",
		name: "视频提文案-查询结果",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/audioTextExtract/result/xhs",
		parameters: [{
			name: "taskId",
			type: "string",
			required: true,
			example: "08fbd9bb8b4f41fd80c0a0baf1b26cd1"
		}]
	},
	{
		id: "6C4A77XR",
		platform: "gongzhonghao",
		name: "获取公众号账号信息 (优质库)",
		category: "account",
		method: "POST",
		path: "/story/api/gzhData/queryUser",
		tags: ["T+1", "优质库"],
		parameters: [{
			name: "account",
			type: "string",
			required: true,
			example: "rmrbwx"
		}, {
			name: "accountName",
			type: "string",
			example: "科研云"
		}]
	},
	{
		id: "KUQYSQNX",
		platform: "gongzhonghao",
		name: "获取公众号账号信息 (广域库)",
		category: "account",
		method: "POST",
		path: "/story/api/gzh/data/accountInfo",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "account",
				type: "string",
				example: "duhaoshu"
			},
			{
				name: "wxId",
				type: "string",
				example: "gh_5c7e8b7f586b"
			},
			{
				name: "bizInfo",
				type: "string",
				example: "MjM5MDMyMzg2MA=="
			}
		]
	},
	{
		id: "XEO0QQNF",
		platform: "gongzhonghao",
		name: "根据作品uuid获取公众号作品 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/gzhData/queryWork",
		tags: ["T+1", "优质库"],
		parameters: [{
			name: "workUuid",
			type: "string",
			required: true,
			example: "7018B165C5D5BF9BE0B9D3158EBE47EA"
		}]
	},
	{
		id: "1LDQ7E1C",
		platform: "gongzhonghao",
		name: "根据作品uuid获取公众号作品 (广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/gzh/data/workDetail",
		tags: ["T+1"],
		limited: true,
		parameters: [{
			name: "workUuid",
			type: "string",
			required: true,
			example: "361A2B123A064DDA8D842E892D3ABF33"
		}]
	},
	{
		id: "DNVPQZEZ",
		platform: "gongzhonghao",
		name: "搜索关键词获取公众号账号 (优质库)",
		category: "account",
		method: "POST",
		path: "/story/api/gzhData/searchUser",
		tags: ["T+1", "优质库"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "人工智能"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "_0"
			}
		]
	},
	{
		id: "5Y84NI1D",
		platform: "gongzhonghao",
		name: "搜索关键词获取公众号账号 (广域库)",
		category: "account",
		method: "POST",
		path: "/story/api/gzh/data/searchUser",
		tags: ["T+1"],
		limited: true,
		parameters: [{
			name: "keyword",
			type: "string",
			required: true,
			example: "十点读书"
		}, {
			name: "offset",
			type: "integer",
			example: "0"
		}]
	},
	{
		id: "PW97QFBS",
		platform: "gongzhonghao",
		name: "搜索关键词获取公众号作品 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/gzhData/searchArticle",
		tags: ["T+1", "优质库"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "人工智能"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "_0"
			},
			{
				name: "exactMatch",
				type: "boolean",
				example: "false"
			}
		]
	},
	{
		id: "FVQ8D4W5",
		platform: "gongzhonghao",
		name: "搜索关键词获取公众号作品 (广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/gzh/data/searchArticle",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "人工智能"
			},
			{
				name: "exactMatch",
				type: "boolean",
				example: "false"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "0"
			}
		]
	},
	{
		id: "XNV30XZ3",
		platform: "gongzhonghao",
		name: "获取公众号账号作品列表 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/gzhData/queryWorkList",
		tags: ["T+1", "优质库"],
		parameters: [
			{
				name: "account",
				type: "string",
				required: true,
				example: "rmrbwx"
			},
			{
				name: "accountName",
				type: "string",
				example: "科研云"
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "_0"
			},
			{
				name: "publishTimeStart",
				type: "string",
				example: "2026-04-01"
			},
			{
				name: "publishTimeEnd",
				type: "string",
				example: "2026-05-01"
			}
		]
	},
	{
		id: "8IQD0BJC",
		platform: "gongzhonghao",
		name: "获取公众号账号作品列表 (广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/gzh/data/queryWorkList",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "account",
				type: "string",
				example: "duhaoshu"
			},
			{
				name: "wxId",
				type: "string",
				example: "gh_5c7e8b7f586b"
			},
			{
				name: "bizInfo",
				type: "string",
				example: "MjM5MDMyMzg2MA=="
			},
			{
				name: "offset",
				type: "integer",
				example: "0"
			},
			{
				name: "sortType",
				type: "string",
				example: "2"
			}
		]
	},
	{
		id: "IE0887SO",
		platform: "gongzhonghao",
		name: "AI垂类——搜索公众号AI相关作品（优质库）",
		category: "content",
		method: "POST",
		path: "/story/api/parseWork/queryAiMsgs",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "人工智能"
			},
			{
				name: "pageNum",
				type: "integer",
				required: true,
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				required: true,
				example: "20"
			},
			{
				name: "startTime",
				type: "string",
				example: "2026-06-01 00:00:00"
			},
			{
				name: "endTime",
				type: "string",
				example: "2026-06-01 23:59:59"
			}
		]
	},
	{
		id: "I3CIBRI2",
		platform: "gongzhonghao",
		name: "根据作品地址获取公众号作品（实时）",
		category: "content",
		method: "POST",
		path: "/story/api/gzh/ability/temp/article/content",
		limited: true,
		parameters: [{
			name: "articleUrl",
			type: "string",
			required: true,
			example: "https://mp.weixin.qq.com/s/i4pZP3kBuMnxr-1js8200w"
		}]
	},
	{
		id: "ZIGAGYYT",
		platform: "gongzhonghao",
		name: "公众号10W+文章推荐（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/cozeSkill/getTenWReadingRank",
		tags: ["T+1"],
		parameters: [
			{
				name: "type",
				type: "string",
				required: true,
				example: "知识百科"
			},
			{
				name: "startDate",
				type: "string",
				required: true,
				example: "2026-08-23"
			},
			{
				name: "endDate",
				type: "string",
				required: true,
				example: "2026-08-24"
			}
		]
	},
	{
		id: "OFFSPQ0U",
		platform: "gongzhonghao",
		name: "公众号原创爆款文章推荐（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/cozeSkill/getOriginalRank",
		tags: ["T+1"],
		parameters: [
			{
				name: "type",
				type: "string",
				required: true,
				example: "知识百科"
			},
			{
				name: "startDate",
				type: "string",
				required: true,
				example: "2026-08-23"
			},
			{
				name: "endDate",
				type: "string",
				required: true,
				example: "2026-08-24"
			}
		]
	},
	{
		id: "DL4YNCTQ",
		platform: "gongzhonghao",
		name: "公众号阅读增长榜单（优质库）",
		category: "rank",
		method: "GET",
		path: "/story/api/cozeSkill/getGzhCozeSkillDataRaise",
		tags: ["T+1"],
		parameters: [{
			name: "rankDate",
			type: "string",
			required: true,
			example: "2026-08-25"
		}]
	},
	{
		id: "JBGBKQ4B",
		platform: "gongzhonghao",
		name: "公众号综合实力榜（优质库）",
		category: "rank",
		method: "GET",
		path: "/story/api/cozeSkill/getGzhCozeSkillDataIndex",
		tags: ["T+1"],
		parameters: [
			{
				name: "rankType",
				type: "string",
				required: true,
				example: "day"
			},
			{
				name: "rankDate",
				type: "string",
				required: true,
				example: "2026-08-25"
			},
			{
				name: "category",
				type: "string",
				required: true,
				example: "人文资讯"
			}
		]
	},
	{
		id: "API_1789637464311",
		platform: "gongzhonghao",
		name: "公众号头条增长榜（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/gzh/heima/rankList",
		parameters: [
			{
				name: "page",
				type: "integer",
				example: "1"
			},
			{
				name: "rank_date",
				type: "string",
				example: "2026-09-07 00:00:00"
			},
			{
				name: "author_type",
				type: "string",
				example: "人文资讯"
			},
			{
				name: "sort",
				type: "string"
			}
		]
	},
	{
		id: "U2NJ13MW",
		platform: "shipinhao",
		name: "视频号视频下载",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoDownload/sph",
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://weixin.qq.com/sph/As0liHeOg6"
		}]
	},
	{
		id: "E7G00COY",
		platform: "shipinhao",
		name: "搜索关键词获取视频号作品 (广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/sphAllData/searchWork",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "美食"
			},
			{
				name: "sort",
				type: "string",
				example: "最新"
			},
			{
				name: "page",
				type: "integer",
				example: "1"
			},
			{
				name: "size",
				type: "integer",
				example: "20"
			},
			{
				name: "exactMatch",
				type: "boolean"
			}
		]
	},
	{
		id: "NL4I3533",
		platform: "shipinhao",
		name: "搜索关键词获取视频号账号 (广域库)",
		category: "account",
		method: "POST",
		path: "/story/api/sphAllData/searchUser",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "accountName",
				type: "string",
				required: true,
				example: "人民日报"
			},
			{
				name: "page",
				type: "integer",
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "20"
			}
		]
	},
	{
		id: "OE4KUEUO",
		platform: "shipinhao",
		name: "获取视频号作品内容详情 (广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/sphAllData/queryWorkDetail",
		tags: ["T+1"],
		limited: true,
		parameters: [{
			name: "videoId",
			type: "string",
			required: true,
			example: "25240980491157348"
		}]
	},
	{
		id: "OVUTOTCV",
		platform: "shipinhao",
		name: "获取视频号账号作品列表 (广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/sphAllData/queryWorkList",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "nickname",
				type: "string",
				required: true,
				example: "人民日报"
			},
			{
				name: "page",
				type: "integer",
				example: "1"
			},
			{
				name: "size",
				type: "integer",
				example: "20"
			}
		]
	},
	{
		id: "HR8CU3GG",
		platform: "shipinhao",
		name: "链接提文案-提交任务（实时）",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/sphSubtitle/submit",
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://weixin.qq.com/sph/As0liHeOg6"
		}]
	},
	{
		id: "6QSXFDZV",
		platform: "shipinhao",
		name: "链接提文案-查询结果（实时）",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/sphSubtitle/result",
		parameters: [{
			name: "taskId",
			type: "string",
			required: true,
			example: "08fbd9bb8b4f41fd80c0a0baf1b26cd1"
		}]
	},
	{
		id: "MH5YA9DL",
		platform: "shipinhao",
		name: "视频号作品链接更新详情（实时）",
		category: "content",
		method: "POST",
		path: "/story/api/sph/ability/workLinkDetail",
		limited: true,
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://weixin.qq.com/sph/A5SIRRYThj"
		}]
	},
	{
		id: "API_1793672541460",
		platform: "shipinhao",
		name: "获取视频号objectId",
		category: "media",
		method: "POST",
		path: "/story/api/sph/ability/eidToObjectId",
		parameters: [{
			name: "eid",
			type: "string",
			example: "export/UzFfBgAAxNOnYDAif3yzjMzT4DCKPtNC6oGQxH41FMCrpaLicQ"
		}]
	},
	{
		id: "API_1793673380197",
		platform: "shipinhao",
		name: "获取视频号分享链接",
		category: "media",
		method: "POST",
		path: "/story/api/sph/ability/objectIdToShortUrl",
		parameters: [{
			name: "objectId",
			type: "string",
			required: true,
			example: "14964503453899164167"
		}]
	},
	{
		id: "API_1793673491594",
		platform: "shipinhao",
		name: "获取视频号视频下载链接",
		category: "media",
		method: "POST",
		path: "/story/api/sph/ability/objectIdToVideoUrl",
		parameters: [{
			name: "objectId",
			type: "string",
			example: "14964503453899164167"
		}]
	},
	{
		id: "API_1793673572855",
		platform: "shipinhao",
		name: "获取微信桌面客户端可打开的作品链接",
		category: "media",
		method: "POST",
		path: "/story/api/sph/ability/eidToChannelsUrl",
		parameters: [{
			name: "eid",
			type: "string",
			example: "export/UzFfBgAAxMmAZERLKSu6jMzT4DCLbmxb4hCd-baT08Fds2etfw"
		}]
	},
	{
		id: "0ZIWOO8P",
		platform: "kuaishou",
		name: "快手视频下载",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoDownload/kuaishou",
		parameters: [{
			name: "url",
			type: "string",
			required: true
		}]
	},
	{
		id: "GU17EVLV",
		platform: "kuaishou",
		name: "快手账号搜索（广域库）",
		category: "account",
		method: "POST",
		path: "/story/api/ksAllData/searchUser",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "accountName",
				type: "string",
				required: true,
				example: "人民日报"
			},
			{
				name: "page",
				type: "integer",
				required: true,
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				required: true,
				example: "20"
			}
		]
	},
	{
		id: "27DQ6SF9",
		platform: "kuaishou",
		name: "快手按账号获取作品列表(广域库)",
		category: "content",
		method: "POST",
		path: "/story/api/ksAllData/queryWorkList",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "kwaiId",
				type: "string",
				example: "rmrbxmtzx"
			},
			{
				name: "threeXId",
				type: "string",
				example: "3x4wxhrrzefrq4y"
			},
			{
				name: "page",
				type: "integer",
				required: true,
				example: "1"
			},
			{
				name: "size",
				type: "integer",
				required: true,
				example: "10"
			}
		]
	},
	{
		id: "UOM99OQI",
		platform: "kuaishou",
		name: "快手按作品获取正文详情（广域库）",
		category: "content",
		method: "POST",
		path: "/story/api/ksAllData/queryWorkDetail",
		tags: ["T+1"],
		limited: true,
		parameters: [{
			name: "photoId",
			type: "string",
			required: true,
			example: "5250352942870296762"
		}]
	},
	{
		id: "ZWR31P2A",
		platform: "kuaishou",
		name: "快手按关键词搜索作品（广域库）",
		category: "content",
		method: "POST",
		path: "/story/api/ksAllData/searchWork",
		tags: ["T+1"],
		limited: true,
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "三角洲"
			},
			{
				name: "page",
				type: "integer",
				required: true,
				example: "1"
			},
			{
				name: "size",
				type: "integer",
				required: true,
				example: "20"
			},
			{
				name: "sort",
				type: "string",
				required: true,
				example: "综合"
			}
		]
	},
	{
		id: "8TUUDDCJ",
		platform: "kuaishou",
		name: "视频提文案-提交任务",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/audioTextExtract/submit/kuaishou",
		parameters: [{
			name: "url",
			type: "string",
			required: true
		}]
	},
	{
		id: "PNNXJ463",
		platform: "kuaishou",
		name: "视频提文案-查询结果",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/audioTextExtract/result/kuaishou",
		parameters: [{
			name: "taskId",
			type: "string",
			required: true,
			example: "08fbd9bb8b4f41fd80c0a0baf1b26cd1"
		}]
	},
	{
		id: "TIN1NMTZ",
		platform: "bilibili",
		name: "获取哔哩哔哩作品内容详情 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/bili/data/workDetail",
		tags: ["优质库", "T+1"],
		parameters: [{
			name: "bvId",
			type: "string",
			example: "BV1ghJg6hEWV"
		}, {
			name: "workUrl",
			type: "string",
			example: "https://www.bilibili.com/video/BV1ghJg6hEWV/?spm_id_from=333.1007.tianma.1-1-1.click"
		}]
	},
	{
		id: "EH53TOT7",
		platform: "bilibili",
		name: "获取哔哩哔哩账号信息 (优质库)",
		category: "account",
		method: "POST",
		path: "/story/api/bili/data/accountDetail",
		tags: ["优质库", "T+1"],
		parameters: [{
			name: "mid",
			type: "string",
			required: true,
			example: "946974"
		}]
	},
	{
		id: "ZXJLJQ21",
		platform: "bilibili",
		name: "搜索关键词获取哔哩哔哩账号 (优质库)",
		category: "account",
		method: "POST",
		path: "/story/api/bili/data/accountSearch",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "影视飓风"
			},
			{
				name: "page",
				type: "string",
				required: true,
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "10"
			},
			{
				name: "order",
				type: "string",
				example: "follower"
			}
		]
	},
	{
		id: "LEN9QXR3",
		platform: "bilibili",
		name: "搜索关键词获取哔哩哔哩作品 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/bili/data/workSearch",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "羽绒服"
			},
			{
				name: "exactMatch",
				type: "boolean"
			},
			{
				name: "page",
				type: "string",
				required: true,
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "10"
			},
			{
				name: "order",
				type: "string",
				example: "time"
			}
		]
	},
	{
		id: "VPA67I98",
		platform: "bilibili",
		name: "获取哔哩哔哩账号作品列表 (优质库)",
		category: "content",
		method: "POST",
		path: "/story/api/bili/data/accountWorkList",
		tags: ["优质库", "T+1"],
		parameters: [
			{
				name: "mid",
				type: "string",
				example: "946974"
			},
			{
				name: "accountUrl",
				type: "string",
				example: "https://space.bilibili.com/946974?spm_id_from=333.788.upinfo.head.click"
			},
			{
				name: "page",
				type: "integer",
				example: "1"
			},
			{
				name: "pageSize",
				type: "integer",
				example: "10"
			},
			{
				name: "order",
				type: "string",
				example: "time"
			}
		]
	},
	{
		id: "CWX77QIH",
		platform: "bilibili",
		name: "哔哩哔哩视频下载",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoDownload/bilibili",
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://www.bilibili.com/video/BV1AmSSBMEqo/"
		}]
	},
	{
		id: "9Q2PQBKU",
		platform: "bilibili",
		name: "获取哔哩哔哩音频地址（实时）",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/audioExtract/bilibili",
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://www.bilibili.com/video/BV1L1bD61Emd"
		}]
	},
	{
		id: "SQ4FHFZX",
		platform: "bilibili",
		name: "链接提文案-提交任务",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/bilibiliSubtitle/submit",
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://www.bilibili.com/video/BV1L1bD61Emd"
		}]
	},
	{
		id: "YYXG62WO",
		platform: "bilibili",
		name: "链接提文案-查询结果",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/bilibiliSubtitle/result",
		parameters: [{
			name: "taskId",
			type: "string",
			required: true,
			example: "9600331947cb41dba77d082e6aa72c64"
		}]
	},
	{
		id: "API_1792053861083",
		platform: "bilibili",
		name: "哔哩哔哩视频字幕提取（实时）",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoSubtitle/bili",
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://www.bilibili.com/video/BV1ZmrxB6Eyy"
		}]
	},
	{
		id: "28CFGF5I",
		platform: "jinritoutiao",
		name: "搜索今日头条作品列表 (实时)",
		category: "content",
		method: "POST",
		path: "/story/api/toutiao/searchWork",
		limited: true,
		parameters: [{
			name: "keyword",
			type: "string",
			required: true,
			example: "羽绒服"
		}, {
			name: "offset",
			type: "string",
			required: true,
			example: "0"
		}]
	},
	{
		id: "PAB6Z75Y",
		platform: "jinritoutiao",
		name: "获取今日头条作品内容详情 (实时)",
		category: "content",
		method: "POST",
		path: "/story/api/toutiao/workDetail",
		limited: true,
		parameters: [{
			name: "opusId",
			type: "string",
			required: true,
			example: "7657068025711051306"
		}]
	},
	{
		id: "ZMFVK589",
		platform: "jinritoutiao",
		name: "获取今日头条作品评论 (实时)",
		category: "comment",
		method: "POST",
		path: "/story/api/toutiao/workComment",
		limited: true,
		parameters: [{
			name: "opusId",
			type: "string",
			required: true,
			example: "7667285947545731584"
		}, {
			name: "offset",
			type: "string",
			example: "0"
		}]
	},
	{
		id: "4QS1F8DE",
		platform: "jinritoutiao",
		name: "获取今日头条关键词搜索账号 (实时)",
		category: "account",
		method: "POST",
		path: "/story/api/toutiao/searchAccount",
		limited: true,
		parameters: [
			{
				name: "name",
				type: "string",
				required: true,
				example: "南浔"
			},
			{
				name: "offset",
				type: "string",
				example: "0"
			},
			{
				name: "searchId",
				type: "string"
			}
		]
	},
	{
		id: "R1IGR09H",
		platform: "jinritoutiao",
		name: "获取今日头条账号作品列表 (实时)",
		category: "content",
		method: "POST",
		path: "/story/api/toutiao/userWorkList",
		limited: true,
		parameters: [
			{
				name: "category",
				type: "string",
				required: true,
				example: "profile_all"
			},
			{
				name: "token",
				type: "string",
				required: true,
				example: "MS4wLjABAAAA3KU9ifwN12G41E6PJRpZgIfzVrXWQ4WPF66ns54c0uw"
			},
			{
				name: "offset",
				type: "string",
				required: true,
				example: "0"
			}
		]
	},
	{
		id: "API_1793776226054",
		platform: "jinritoutiao",
		name: "获取今日头条账号详情",
		category: "account",
		method: "POST",
		path: "/story/api/toutiao/accountDetail",
		limited: true,
		parameters: [{
			name: "uid",
			type: "string",
			required: true,
			example: "95953206977"
		}]
	},
	{
		id: "API_1794205132166",
		platform: "jinritoutiao",
		name: "今日头条账号token转uid",
		category: "account",
		method: "POST",
		path: "/story/api/toutiao/tokenToUid",
		limited: true,
		parameters: [{
			name: "token",
			type: "string",
			required: true,
			example: "MS4wLjABAAAAha-cmGWXuCx_sGK9sH8UvpmE3YBcidADDi4D24veLvM"
		}]
	},
	{
		id: "9Y4EX7RW",
		platform: "all",
		name: "全网聚合热点TOP10列表（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/hotKeyword/list",
		parameters: [{
			name: "startDate",
			type: "string",
			required: true,
			example: "2026-08-19 00:00:00"
		}, {
			name: "endDate",
			type: "string",
			required: true,
			example: "2026-08-20 00:00:00"
		}]
	},
	{
		id: "W94P1QH1",
		platform: "all",
		name: "全网关键词热搜查询（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/hotSpot/getListByPlatformWithKeyword",
		parameters: [
			{
				name: "platforms",
				type: "object",
				required: true,
				example: "[]"
			},
			{
				name: "keywords",
				type: "object",
				required: true,
				example: "[\"三星\"]"
			},
			{
				name: "startDate",
				type: "string",
				required: true,
				example: "2026-08-03"
			},
			{
				name: "endDate",
				type: "string",
				required: true,
				example: "2026-08-17"
			}
		]
	},
	{
		id: "S28Q6HUD",
		platform: "all",
		name: "各平台热点榜（优质库）",
		category: "rank",
		method: "GET",
		path: "/story/api/hotSpot/getListByPlatform",
		parameters: [
			{
				name: "platform",
				type: "integer",
				required: true,
				example: "2"
			},
			{
				name: "startDate",
				type: "string",
				required: true,
				example: "2026-08-26"
			},
			{
				name: "endDate",
				type: "string",
				required: true,
				example: "2026-08-27"
			}
		]
	},
	{
		id: "MQMDU19Q",
		platform: "tool-tiktok",
		name: "TikTok视频下载",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoDownload/tiktok",
		parameters: [{
			name: "url",
			type: "string",
			required: true
		}]
	},
	{
		id: "6SE9WIHJ",
		platform: "tool-tiktok",
		name: "TikTok获取单个作品数据",
		category: "content",
		method: "POST",
		path: "/story/api/tiktok/ability/awemeDetail",
		parameters: [{
			name: "awemeId",
			type: "string",
			required: true,
			example: "7350810998023949599"
		}]
	},
	{
		id: "R473NUE9",
		platform: "tool-tiktok",
		name: "TikTok获取用户主页作品数据",
		category: "content",
		method: "POST",
		path: "/story/api/tiktok/ability/userAwemeList",
		parameters: [{
			name: "secUserId",
			type: "string",
			required: true,
			example: "MS4wLjABAAAAv7iSuuXDJGDvJkmH_vz1qkDZYo1apxgzaxdBSeIuPiM"
		}]
	},
	{
		id: "PXZXY8KQ",
		platform: "tool-tiktok",
		name: "TikTok关键词视频搜索",
		category: "content",
		method: "POST",
		path: "/story/api/tiktok/ability/searchVideo",
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "NVIDIA"
			},
			{
				name: "offset",
				type: "string",
				example: "0"
			},
			{
				name: "count",
				type: "string",
				example: "20"
			},
			{
				name: "sortType",
				type: "string",
				example: "0"
			},
			{
				name: "publishTime",
				type: "string",
				example: "0"
			},
			{
				name: "region",
				type: "string",
				example: "US"
			}
		]
	},
	{
		id: "VBBTYLMV",
		platform: "tool-tiktok",
		name: "TikTok关键词搜索用户",
		category: "account",
		method: "POST",
		path: "/story/api/tiktok/ability/searchUser",
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "南浔"
			},
			{
				name: "offset",
				type: "string",
				required: true,
				example: "0"
			},
			{
				name: "count",
				type: "string",
				required: true,
				example: "20"
			},
			{
				name: "followerCountFilter",
				type: "integer"
			},
			{
				name: "profileTypeFilter",
				type: "integer"
			},
			{
				name: "otherPrefFilter",
				type: "integer"
			}
		]
	},
	{
		id: "API_1790149158205",
		platform: "tool-tiktok",
		name: "获取指定话题作品数据",
		category: "content",
		method: "POST",
		path: "/story/api/tiktok/ability/topicAwemeList",
		parameters: [
			{
				name: "ch_id",
				type: "integer",
				example: "7551"
			},
			{
				name: "cursor",
				type: "integer",
				example: "0"
			},
			{
				name: "region",
				type: "string"
			}
		]
	},
	{
		id: "API_1790149281139",
		platform: "tool-tiktok",
		name: "指定关键词话题搜索",
		category: "content",
		method: "POST",
		path: "/story/api/tiktok/ability/searchTopic",
		parameters: [{
			name: "keyword",
			type: "string",
			example: "cat"
		}, {
			name: "offset",
			type: "integer",
			example: "0"
		}]
	},
	{
		id: "API_1790577699794",
		platform: "tool-tiktok",
		name: "获取指定用户的关注列表数据",
		category: "account",
		method: "POST",
		path: "/story/api/tiktok/ability/userFollowing",
		parameters: [
			{
				name: "userId",
				type: "string",
				example: "6748953635118187521"
			},
			{
				name: "secUserId",
				type: "string",
				example: "MS4wLjABAAAA..."
			},
			{
				name: "minTime",
				type: "string",
				required: true,
				example: "0"
			},
			{
				name: "pageToken",
				empty: true,
				type: "string",
				required: true
			}
		]
	},
	{
		id: "API_1790581450500",
		platform: "tool-tiktok",
		name: "获取用户喜欢作品数据",
		category: "content",
		method: "POST",
		path: "/story/api/tiktok/ability/userFavoriteAwemeList",
		parameters: [{
			name: "sec_user_id",
			type: "string",
			example: "MS4wLjABAAAA-RkTGCGXLuLKRM5Xcuuwm7Mclg51I2ECO1RqOA7mJHuXFz99nztdi077Z2XmYHZV"
		}, {
			name: "max_cursor",
			type: "integer",
			example: "0"
		}]
	},
	{
		id: "API_1790581645603",
		platform: "tool-tiktok",
		name: "获取单个视频评论数据",
		category: "comment",
		method: "POST",
		path: "/story/api/tiktok/ability/commentList",
		parameters: [{
			name: "aweme_id",
			type: "string",
			example: "7326156045968067873"
		}, {
			name: "cursor",
			type: "integer",
			example: "0"
		}]
	},
	{
		id: "API_1791446025175",
		platform: "tool-tiktok",
		name: "获取指定视频的评论回复数据",
		category: "comment",
		method: "POST",
		path: "/story/api/tiktok/ability/commentReply",
		parameters: [
			{
				name: "itemId",
				type: "string",
				required: true,
				example: "7326156045968067873"
			},
			{
				name: "commentId",
				type: "string",
				required: true,
				example: "7327061675382260482"
			},
			{
				name: "cursor",
				type: "integer",
				required: true,
				example: "0"
			},
			{
				name: "count",
				type: "integer",
				required: true,
				example: "10"
			}
		]
	},
	{
		id: "7UW1PT1F",
		platform: "X(Twitter)",
		name: "X(Twitter)视频下载",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoDownload/x",
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://x.com/chiikawa_movie/status/2076962843841470561"
		}]
	},
	{
		id: "ABJQXHUE",
		platform: "X(Twitter)",
		name: "X(Twitter)获取评论",
		category: "comment",
		method: "POST",
		path: "/story/api/x/tweetComments",
		limited: true,
		parameters: [{
			name: "tweetId",
			type: "string",
			required: true,
			example: "2076962843841470561"
		}, {
			name: "cursor",
			type: "string"
		}]
	},
	{
		id: "AKFHJMXQ",
		platform: "X(Twitter)",
		name: "X(Twitter)获取用户信息",
		category: "account",
		method: "POST",
		path: "/story/api/x/userInfo",
		limited: true,
		parameters: [{
			name: "screenName",
			type: "string",
			example: "elonmusk"
		}, {
			name: "restId",
			type: "string"
		}]
	},
	{
		id: "5K5EG87P",
		platform: "X(Twitter)",
		name: "X(Twitter)搜索推文",
		category: "content",
		method: "POST",
		path: "/story/api/x/search",
		limited: true,
		parameters: [
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "南浔"
			},
			{
				name: "searchType",
				type: "string",
				example: "Top"
			},
			{
				name: "cursor",
				type: "string"
			}
		]
	},
	{
		id: "QCP75W33",
		platform: "X(Twitter)",
		name: "X(Twitter)获取单个推文详情",
		category: "content",
		method: "POST",
		path: "/story/api/x/tweetDetail",
		limited: true,
		parameters: [{
			name: "tweetId",
			type: "string",
			required: true,
			example: "2076962843841470561"
		}]
	},
	{
		id: "API_1790063277084",
		platform: "X(Twitter)",
		name: "X（Twitter）热门账号榜（优质库）",
		category: "rank",
		method: "POST",
		path: "/story/api/x/hotAccount/rankList",
		parameters: [
			{
				name: "pageNum",
				type: "integer",
				required: true,
				example: "1"
			},
			{
				name: "rankDate",
				type: "string",
				required: true,
				example: "2026-09-20"
			},
			{
				name: "gender",
				type: "string",
				required: true,
				example: "all"
			},
			{
				name: "category",
				type: "string",
				required: true,
				example: "all"
			}
		]
	},
	{
		id: "5QY3G5TY",
		platform: "X(Twitter)",
		name: "X(Twitter)获取用户关注列表",
		category: "account",
		method: "POST",
		path: "/story/api/x/userFollowing",
		limited: true,
		parameters: [{
			name: "screenName",
			type: "string",
			required: true,
			example: "elonmusk"
		}, {
			name: "cursor",
			type: "string"
		}]
	},
	{
		id: "API_1790148502632",
		platform: "X(Twitter)",
		name: "X(Twitter)获取用户发帖",
		category: "content",
		method: "POST",
		path: "/story/api/x/userTimeline",
		limited: true,
		parameters: [
			{
				name: "screenName",
				type: "string",
				example: "elonmusk"
			},
			{
				name: "restId",
				type: "string",
				example: "44196397"
			},
			{
				name: "cursor",
				type: "string"
			}
		]
	},
	{
		id: "D52IUEIM",
		platform: "Youtube",
		name: "YouTube视频下载",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoDownload/youtube",
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
		}]
	},
	{
		id: "GC5SC5HS",
		platform: "Youtube",
		name: "Youtube搜索视频",
		category: "content",
		method: "POST",
		path: "/story/api/youtube/searchVideo",
		limited: true,
		parameters: [{
			name: "searchQuery",
			type: "string",
			required: true,
			example: "南浔"
		}, {
			name: "continuationToken",
			type: "string",
			example: "null"
		}]
	},
	{
		id: "609DF2IR",
		platform: "Youtube",
		name: "Youtube获取视频详情",
		category: "content",
		method: "POST",
		path: "/story/api/youtube/videoDetail",
		limited: true,
		parameters: [{
			name: "videoId",
			type: "string",
			required: true,
			example: "sa8AzBK4dao"
		}]
	},
	{
		id: "WULKP6JP",
		platform: "Youtube",
		name: "Youtube获取视频评论",
		category: "comment",
		method: "POST",
		path: "/story/api/youtube/videoComments",
		limited: true,
		parameters: [
			{
				name: "videoId",
				type: "string",
				required: true,
				example: "sa8AzBK4dao"
			},
			{
				name: "languageCode",
				type: "string",
				example: "zh-CN"
			},
			{
				name: "countryCode",
				type: "string",
				example: "US"
			},
			{
				name: "sortBy",
				type: "string",
				example: "top"
			},
			{
				name: "continuationToken",
				type: "string"
			}
		]
	},
	{
		id: "API_1792051516512",
		platform: "Youtube",
		name: "YouTube视频字幕提取",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoSubtitle/youtube",
		limited: true,
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://www.youtube.com/watch?v=jNQXAC9IVRw"
		}]
	},
	{
		id: "UUSP1G1P",
		platform: "Instagram",
		name: "Instagram视频下载",
		category: "media",
		method: "POST",
		path: "/story/api/parseWork/videoDownload/instagram",
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://www.instagram.com/reel/Dasg6uZuD5B/?utm_source=ig_web_button_share_sheet"
		}]
	},
	{
		id: "GM0TISWI",
		platform: "Instagram",
		name: "Instagram综合搜索",
		category: "content",
		method: "POST",
		path: "/story/api/ins/search",
		limited: true,
		parameters: [{
			name: "keyword",
			type: "string",
			required: true,
			example: "南浔"
		}, {
			name: "paginationToken",
			type: "string"
		}]
	},
	{
		id: "3YJT69FL",
		platform: "Instagram",
		name: "Instagram获取用户信息",
		category: "account",
		method: "POST",
		path: "/story/api/ins/userInfo",
		limited: true,
		parameters: [{
			name: "username",
			type: "string",
			example: "nbaplaytalk"
		}, {
			name: "userId",
			type: "string"
		}]
	},
	{
		id: "Z9M88QI8",
		platform: "Instagram",
		name: "Instagram获取帖子详情",
		category: "content",
		method: "POST",
		path: "/story/api/ins/postDetail",
		limited: true,
		parameters: [{
			name: "codeOrUrl",
			type: "string",
			required: true,
			example: "DPi5REKCali"
		}]
	},
	{
		id: "U1SGKF2G",
		platform: "Instagram",
		name: "Instagram获取帖子评论",
		category: "comment",
		method: "POST",
		path: "/story/api/ins/postComment",
		limited: true,
		parameters: [
			{
				name: "codeOrUrl",
				type: "string",
				required: true,
				example: "DPi5REKCali"
			},
			{
				name: "sortBy",
				type: "string",
				required: true,
				example: "recent"
			},
			{
				name: "paginationToken",
				type: "string"
			}
		]
	},
	{
		id: "API_1792563817086",
		platform: "facebook",
		name: "Facebook获取主页信息",
		category: "account",
		method: "POST",
		path: "/story/api/fb/userInfo",
		limited: true,
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://www.facebook.com/profile.php?id=100044377571572"
		}]
	},
	{
		id: "API_1792563817196",
		platform: "facebook",
		name: "Facebook获取主页帖子列表",
		category: "content",
		method: "POST",
		path: "/story/api/fb/userPosts",
		limited: true,
		parameters: [
			{
				name: "url",
				type: "string",
				example: "https://www.facebook.com/profile.php?id=100044377571572"
			},
			{
				name: "pageId",
				type: "string"
			},
			{
				name: "cursor",
				type: "string"
			}
		]
	},
	{
		id: "API_1792563817307",
		platform: "facebook",
		name: "Facebook获取帖子详情",
		category: "content",
		method: "POST",
		path: "/story/api/fb/postDetail",
		limited: true,
		parameters: [{
			name: "url",
			type: "string",
			required: true,
			example: "https://www.facebook.com/reel/1746412686633900"
		}]
	},
	{
		id: "API_1792563817430",
		platform: "facebook",
		name: "Facebook获取帖子评论",
		category: "comment",
		method: "POST",
		path: "/story/api/fb/postComment",
		limited: true,
		parameters: [
			{
				name: "url",
				type: "string",
				example: "https://www.facebook.com/reel/1746412686633900"
			},
			{
				name: "feedbackId",
				type: "string"
			},
			{
				name: "cursor",
				type: "string"
			}
		]
	},
	{
		id: "API_1789098514899",
		platform: "weibo",
		name: "微博内容详情",
		category: "content",
		method: "POST",
		path: "/story/api/weibo/ability/opusDetail",
		parameters: [{
			name: "opusId",
			type: "string",
			required: true,
			example: "4853504474875930"
		}]
	},
	{
		id: "API_1789098515117",
		platform: "weibo",
		name: "微博用户详情",
		category: "account",
		method: "POST",
		path: "/story/api/weibo/ability/userDetail",
		parameters: [{
			name: "userId",
			type: "string",
			required: true,
			example: "5809057042"
		}]
	},
	{
		id: "API_1789098515245",
		platform: "weibo",
		name: "微博账号搜索",
		category: "account",
		method: "POST",
		path: "/story/api/weibo/ability/accountSearch",
		parameters: [{
			name: "page",
			type: "integer",
			required: true,
			example: "1"
		}, {
			name: "keyword",
			type: "string",
			required: true,
			example: "汽水音乐"
		}]
	},
	{
		id: "TXQPVGJG",
		platform: "weibo",
		name: "微博关键词搜索作品",
		category: "content",
		method: "POST",
		path: "/story/api/weibo/ability/searchWork",
		limited: true,
		parameters: [
			{
				name: "searchType",
				type: "string",
				example: "61"
			},
			{
				name: "page",
				type: "string",
				example: "1"
			},
			{
				name: "keyword",
				type: "string",
				example: "中国散打队六金"
			},
			{
				name: "extParam",
				type: "string"
			}
		]
	},
	{
		id: "UAQ90A1F",
		platform: "weibo",
		name: "微博热搜",
		category: "rank",
		method: "POST",
		path: "/story/api/weibo/ability/hotSearch",
		limited: true,
		parameters: []
	},
	{
		id: "API_1789097000710",
		platform: "baijiahao",
		name: "百家号作品内容html",
		category: "content",
		method: "POST",
		path: "/story/api/bjh/ability/opusHtml",
		parameters: [{
			name: "articleId",
			type: "string",
			required: true,
			example: "9621063017501319103"
		}]
	},
	{
		id: "API_1789097000761",
		platform: "baijiahao",
		name: "百家号视频详情",
		category: "content",
		method: "POST",
		path: "/story/api/bjh/ability/videoDetail",
		parameters: [{
			name: "svId",
			type: "string",
			required: true,
			example: "6545855778289255184"
		}]
	},
	{
		id: "API_1789097000814",
		platform: "baijiahao",
		name: "百家号账号信息",
		category: "account",
		method: "POST",
		path: "/story/api/bjh/ability/accountDetail",
		parameters: [{
			name: "uk",
			type: "string",
			required: true,
			example: "9gJcrgWYB68XUdK-f8p4hw"
		}]
	},
	{
		id: "API_1789097000858",
		platform: "baijiahao",
		name: "百家号关键词搜索作品",
		category: "content",
		method: "POST",
		path: "/story/api/bjh/ability/searchWork",
		parameters: [
			{
				name: "sort",
				type: "string",
				example: "2"
			},
			{
				name: "pn",
				type: "string",
				required: true,
				example: "0"
			},
			{
				name: "keyWord",
				type: "string",
				required: true,
				example: "鸿蒙智行"
			}
		]
	},
	{
		id: "API_1789097000885",
		platform: "baijiahao",
		name: "百家号账号关键词搜索",
		category: "account",
		method: "POST",
		path: "/story/api/bjh/ability/accountSearch",
		parameters: [{
			name: "page",
			type: "string",
			required: true,
			example: "0"
		}, {
			name: "keyword",
			type: "string",
			required: true,
			example: "头条"
		}]
	},
	{
		id: "API_1789095347662",
		platform: "zhihu",
		name: "知乎关键词搜索作品",
		category: "content",
		method: "POST",
		path: "/story/api/zhihu/ability/searchWork",
		parameters: [
			{
				name: "offset",
				type: "string",
				required: true,
				example: "0"
			},
			{
				name: "sort",
				type: "string"
			},
			{
				name: "timeInterval",
				type: "string"
			},
			{
				name: "vertical",
				type: "string"
			},
			{
				name: "keyword",
				type: "string",
				required: true,
				example: "未来"
			}
		]
	},
	{
		id: "API_1792651427872",
		platform: "zhihu",
		name: "知乎文章详情",
		category: "content",
		method: "POST",
		path: "/story/api/zhihu/ability/articleDetail",
		parameters: [{
			name: "articleId",
			type: "string",
			required: true,
			example: "2074146944805500249"
		}]
	},
	{
		id: "API_1792651427970",
		platform: "zhihu",
		name: "知乎评论详情",
		category: "comment",
		method: "POST",
		path: "/story/api/zhihu/ability/articleComment",
		parameters: [{
			name: "articleId",
			type: "string",
			required: true,
			example: "2074146944805500249"
		}, {
			name: "nextUrl",
			type: "string"
		}]
	},
	{
		id: "API_1792651512423",
		platform: "zhihu",
		name: "知乎账号详情",
		category: "account",
		method: "POST",
		path: "/story/api/zhihu/ability/accountDetail",
		parameters: [{
			name: "userId",
			type: "string",
			required: true,
			example: "he-jia-lei-80"
		}]
	},
	{
		id: "API_1792651658984",
		platform: "zhihu",
		name: "获取知乎搜索热点",
		category: "rank",
		method: "POST",
		path: "/story/api/zhihu/ability/hotSearch",
		parameters: []
	}
];
//#endregion
//#region lib/types/catalog.js
/** RedFox social catalog and browser-safe lookups. */
/** The public RedFox origin used for documentation links and upstream requests. */
const REDFOX = "https://redfox.hk";
/** Frozen allowlist of documented social operations. */
const operations = socialOperations;
/** Categories in the order shown by the workbench. */
const categories = [
	"content",
	"account",
	"rank",
	"comment",
	"media"
];
/** Locate an allowlisted operation by its vendor-issued document number.
* @param id - Interface number from the public documentation.
* @returns Matching operation, if the workbench covers it.
*/
function operationById(id) {
	return operations.find((operation) => operation.id === id);
}
//#endregion
//#region lib/types/query.js
/** Decode form fields and resolve an allowlisted RedFox request. */
const integer$1 = /^-?(?:0|[1-9]\d*)$/;
/** Validate a serialized local query ID.
* @param value - Input from a request or query string.
* @returns A run ID when the input is a UUID.
*/
function parseRunId(value) {
	return typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value) ? value : void 0;
}
/** Validate a serialized link to a saved result.
* @param value - Input from a request.
* @returns A run ID with a nonnegative result index.
*/
function parseResultReference(value) {
	if (!value || typeof value !== "object" || !("runId" in value) || !("index" in value)) return void 0;
	const runId = parseRunId(value.runId);
	return runId && typeof value.index === "number" && Number.isSafeInteger(value.index) && value.index >= 0 ? {
		runId,
		index: value.index
	} : void 0;
}
function encodeField(field, value) {
	if (field.type === "string") return JSON.stringify(value);
	if (field.type === "integer") return integer$1.test(value) ? value : void 0;
	if (field.type === "boolean") return value === "true" || value === "false" ? value : void 0;
	try {
		const parsed = JSON.parse(value);
		return parsed !== null && typeof parsed === "object" ? value : void 0;
	} catch (error) {
		if (error instanceof SyntaxError) return void 0;
		throw error;
	}
}
/** Check input against the operation catalog and apply provider parameter placement.
* @param input - JSON body containing an interface ID and editable string fields.
* @returns The exact outgoing request, or invalid field names for highlighting.
*/
function resolveQuery(input) {
	if (typeof input !== "object" || input === null || !("operationId" in input) || typeof input.operationId !== "string" || !("parameters" in input) || typeof input.parameters !== "object" || input.parameters === null || Array.isArray(input.parameters)) return {
		ok: false,
		fields: []
	};
	const operation = operationById(input.operationId);
	if (!operation) return {
		ok: false,
		fields: []
	};
	const parent = "parent" in input ? parseResultReference(input.parent) : void 0;
	if ("parent" in input && !parent) return {
		ok: false,
		fields: []
	};
	const values = new Map(Object.entries(input.parameters));
	if ([...values.keys()].some((name) => !operation.parameters.some((field) => field.name === name))) return {
		ok: false,
		fields: []
	};
	const url = new URL(operation.path, REDFOX);
	const entries = [];
	const parameters = {};
	const invalid = [];
	for (const field of operation.parameters) {
		const raw = values.get(field.name);
		const value = typeof raw === "string" ? raw.trim() : void 0;
		if (raw === void 0 || value === "") {
			if (field.empty) entries.push(`${JSON.stringify(field.name)}:""`);
			else if (field.required) invalid.push(field.name);
			continue;
		}
		const encoded = value === void 0 ? void 0 : encodeField(field, value);
		if (encoded === void 0 || value === void 0) invalid.push(field.name);
		else {
			parameters[field.name] = value;
			if (operation.method === "GET" || field.query) url.searchParams.set(field.name, value);
			else entries.push(`${JSON.stringify(field.name)}:${encoded}`);
		}
	}
	if (invalid.length > 0) return {
		ok: false,
		fields: invalid
	};
	const queryOnly = operation.parameters.length > 0 && operation.parameters.every((field) => field.query);
	const body = operation.method === "POST" && !queryOnly ? `{${entries.join(",")}}` : void 0;
	return {
		ok: true,
		operation,
		parameters,
		...parent && { parent },
		url,
		method: operation.method,
		body
	};
}
//#endregion
//#region lib/types/wire.js
/** Path carrying credential presence, replacement, and removal. */
const SETTINGS_PATH = "/api/redfox-social.settings";
/** Path carrying one explicitly requested catalog operation. */
const QUERY_PATH = "/api/redfox-social.query";
/** Path for stored queries, task checks, and local result search. */
const ARCHIVE_PATH = "/api/redfox-social.archive";
/** Path for the plugin-owned workbench, account, and skill-launch data. */
const WORKSPACE_PATH = "/api/redfox-social.workspace";
/** Path for image generation, image history, and durable image bytes. */
const IMAGE_PATH = "/api/redfox-social.image";
/** Path for analyzing a supplied post with the active Harness model. */
const BREAKDOWN_PATH = "/api/redfox-social.breakdown";
/** Path for adapting a draft to one selected publishing platform. */
const ADAPT_POST_PATH = "/api/redfox-social.adapt-post";
/** Path for adapting a shared draft to multiple publishing platforms in one model turn. */
const ADAPT_POSTS_PATH = "/api/redfox-social.adapt-posts";
/** Path for advisory review of a shared or platform-specific draft. */
const REVIEW_POST_PATH = "/api/redfox-social.review-post";
//#endregion
//#region lib/types/archive.js
/** Validate owner requests for local history, filtered records, and saved provider tasks. */
const platformIds = new Set(operations.map((operation) => operation.platform));
function date(value) {
	if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return void 0;
	const result = Date.parse(value);
	return Number.isFinite(result) && new Date(result).toISOString().slice(0, 10) === value ? result : void 0;
}
function offsetMinutes(value) {
	if (value === null) return 0;
	const minutes = Number(value);
	return /^-?\d{1,4}$/.test(value) && Math.abs(minutes) <= 840 ? minutes : void 0;
}
function filterOf(params) {
	const platform = params.get("platform") ?? void 0;
	const category = params.get("category") ?? void 0;
	const rawOffset = params.get("offset") ?? "0";
	const offset = Number(rawOffset);
	const from = date(params.get("from"));
	const to = date(params.get("to"));
	const fromOffset = offsetMinutes(params.get("fromOffset"));
	const toOffset = offsetMinutes(params.get("toOffset"));
	const publishedFrom = params.get("publishedFrom");
	const publishedTo = params.get("publishedTo");
	const selectedCategory = categories.find((candidate) => candidate === category);
	if (platform && !platformIds.has(platform) || category && !selectedCategory || !/^\d+$/.test(rawOffset) || !Number.isSafeInteger(offset) || params.has("from") && from === void 0 || params.has("to") && to === void 0 || fromOffset === void 0 || toOffset === void 0 || publishedFrom && date(publishedFrom) === void 0 || publishedTo && date(publishedTo) === void 0) return void 0;
	return {
		platform,
		category: selectedCategory,
		offset,
		term: params.get("q")?.trim().slice(0, 200) || void 0,
		author: params.get("author")?.trim().slice(0, 200) || void 0,
		from: from === void 0 ? void 0 : from + fromOffset * 6e4,
		to: to === void 0 ? void 0 : to + 864e5 + toOffset * 6e4,
		publishedFrom: publishedFrom ?? void 0,
		publishedTo: publishedTo ? new Date((date(publishedTo) ?? 0) + 864e5).toISOString().slice(0, 10) : void 0
	};
}
/** Select an archive result with a validated local query and filters.
* @param history - Store for the active profile.
* @param params - Search parameters from an authenticated owner request.
* @returns One page of summaries or a complete saved response.
*/
function readArchive(history, params) {
	const view = params.get("view");
	const id = parseRunId(params.get("id"));
	if (view === "run" || view === "task") {
		if (!id) return {
			ok: false,
			reason: "invalid"
		};
		if (view === "run") {
			const saved = history.run(id);
			return saved ? {
				ok: true,
				view,
				...saved
			} : {
				ok: false,
				reason: "notFound"
			};
		}
		const task = history.task(id);
		return task ? {
			ok: true,
			view,
			task
		} : {
			ok: false,
			reason: "notFound"
		};
	}
	const filter = filterOf(params);
	if (!filter) return {
		ok: false,
		reason: "invalid"
	};
	if (view === "records") {
		const { items: records, more } = history.records(filter);
		return {
			ok: true,
			view,
			records,
			more
		};
	}
	if (view === "tasks") {
		const { items: tasks, more } = history.tasks(filter);
		return {
			ok: true,
			view,
			tasks,
			more
		};
	}
	if (view === "history") {
		const { items: runs, more } = history.history(filter);
		return {
			ok: true,
			view,
			runs,
			more
		};
	}
	if (view === "related") {
		const position = params.get("index");
		const source = position !== null && /^\d+$/.test(position) && parseResultReference({
			runId: id,
			index: Number(position)
		});
		if (!source) return {
			ok: false,
			reason: "invalid"
		};
		if (!history.hasResult(source)) return {
			ok: false,
			reason: "notFound"
		};
		const { runs, tasks, observations } = history.related(source, filter.offset);
		return {
			ok: true,
			view,
			runs: runs.items,
			tasks: tasks.items,
			observations: observations.items,
			more: runs.more || tasks.more || observations.more
		};
	}
	return {
		ok: false,
		reason: "invalid"
	};
}
/** Apply a task action or atomically remove selected queries and their saved data.
* @param history - Store that owns the task.
* @param input - Authenticated owner's JSON request body.
* @param refresh - A single read-only check of an accepted task.
* @returns Task state, deleted query count, or a safe failure. An active query or task prevents the entire deletion.
*/
async function writeArchive(history, input, refresh) {
	if (!input || typeof input !== "object" || !("action" in input)) return {
		ok: false,
		reason: "invalid"
	};
	if (input.action === "delete-history") {
		if (!("ids" in input) || !Array.isArray(input.ids) || input.ids.length === 0 || input.ids.length > 30) return {
			ok: false,
			reason: "invalid"
		};
		const ids = [];
		for (const value of input.ids) {
			const id = parseRunId(value);
			if (!id) return {
				ok: false,
				reason: "invalid"
			};
			ids.push(id);
		}
		const count = history.deleteRuns(ids);
		return count === void 0 ? {
			ok: false,
			reason: "historyBusy"
		} : {
			ok: true,
			view: "deletedHistory",
			count
		};
	}
	if (!("id" in input)) return {
		ok: false,
		reason: "invalid"
	};
	const id = parseRunId(input.id);
	if (!id) return {
		ok: false,
		reason: "invalid"
	};
	const old = history.task(id);
	if (!old) return {
		ok: false,
		reason: "notFound"
	};
	if (input.action === "refresh") return refresh(old);
	if (input.action === "attach" && "providerId" in input && typeof input.providerId === "string" && /^[\w-]{1,256}$/.test(input.providerId.trim())) {
		const task = history.attach(id, input.providerId.trim(), Date.now());
		return task ? {
			ok: true,
			view: "task",
			task
		} : {
			ok: false,
			reason: "invalid"
		};
	}
	return {
		ok: false,
		reason: "invalid"
	};
}
//#endregion
//#region lib/types/publication-guard.js
/** Check publication text for credentials and private service URLs before a platform write. */
const credentialAssignment = /\b(?:(?:[A-Z][A-Z0-9_]*_)?(?:API[-_ ]?KEY|ACCESS_TOKEN|AUTH_TOKEN|CLIENT[-_ ]?SECRET|PASSWORD))\b\s*[:=]\s*["']?([A-Za-z0-9_.~+/-]{16,512})/giu;
const bearer = /\b(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{24,}|xox[baprs]-[A-Za-z0-9-]{20,}|AKIA[A-Z0-9]{16})\b/u;
const privateKey = /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/u;
const supportedEnvironmentKeys = [
	"DEEPSEEK_API_KEY",
	"REDFOX_API_KEY",
	"OPENAI_API_KEY",
	"ANTHROPIC_API_KEY"
];
function privateServiceUrl(candidate) {
	try {
		const url = new URL(candidate);
		if (url.username || url.password) return true;
		const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
		if (host.endsWith(".internal") || host.endsWith(".local")) return true;
		if (isIP(host) === 4) {
			const [a, b] = host.split(".").map(Number);
			return a === 10 || a === 172 && b !== void 0 && b >= 16 && b <= 31 || a === 192 && b === 168 || a === 169 && b === 254;
		}
		return isIP(host) === 6 && /^f[cd]|^fe[89ab]/u.test(host);
	} catch (error) {
		if (!(error instanceof TypeError)) throw error;
		return false;
	}
}
/** Check text without returning the matched value to callers or logs.
* @param draft - Text and topic names to send to the platform.
* @param additional - Additional public submission metadata such as the article summary.
* @returns Whether this write must stop for owner review.
*/
function blocksSensitivePublication(draft, additional = []) {
	const secrets = supportedEnvironmentKeys.flatMap((key) => {
		const value = process.env[key]?.trim();
		return value && value.length >= 12 ? [value] : [];
	});
	return [
		draft.title,
		draft.body,
		...draft.topics ?? [],
		...additional
	].some((text) => secrets.some((secret) => text.includes(secret)) || privateKey.test(text) || bearer.test(text) || Array.from(text.matchAll(credentialAssignment)).some((match) => !/^(?:your|example|placeholder|replace|dummy|changeme|test)[-_]/i.test(match[1] ?? "")) || (text.match(/https?:\/\/[^\s<>"'）】]+/giu) ?? []).some(privateServiceUrl));
}
//#endregion
//#region lib/types/studio-contract.js
/** Owner-only route for project and artifact data. */
const STUDIO_PATH = "/api/redfox-social.studio";
/** Owner-only streaming upload route with a bounded binary body. */
const STUDIO_UPLOAD_PATH = "/api/redfox-social.studio-upload";
/** Maximum bytes for in-memory assets and non-video library uploads. */
const STUDIO_ASSET_BYTES = 32 * 1024 * 1024;
/** Maximum bytes carried by one disk-backed library video upload. */
const STUDIO_VIDEO_BYTES = 2 * 1024 * 1024 * 1024;
/** File types the library can import and deliver through the same-origin route. */
const studioAssetTypes = {
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".gif": "image/gif",
	".bmp": "image/bmp",
	".avif": "image/avif",
	".mp4": "video/mp4",
	".m4v": "video/mp4",
	".mov": "video/quicktime",
	".webm": "video/webm",
	".mkv": "video/x-matroska",
	".avi": "video/x-msvideo",
	".flv": "video/x-flv",
	".ts": "video/mp2t",
	".mp3": "audio/mpeg",
	".wav": "audio/wav",
	".pdf": "application/pdf",
	".txt": "text/plain",
	".md": "text/plain",
	".markdown": "text/plain",
	".csv": "text/plain",
	".json": "text/plain",
	".html": "text/plain",
	".htm": "text/plain"
};
const studioVideoTypes = new Set(Object.values(studioAssetTypes).filter((type) => type.startsWith("video/")));
/** Check the supported content-library video container type.
* @param value - MIME type offered by the content library.
* @returns Whether this is an allowed video MIME type.
*/
function isStudioVideoType(value) {
	return value !== void 0 && studioVideoTypes.has(value);
}
/** Check the syntax of an opaque studio identifier at a transport or storage boundary.
* @param value - Untrusted identifier.
* @returns Whether it has the syntax of a Host-generated UUID.
*/
function isStudioId(value) {
	return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
}
/** Relative Markdown image path used to retain a library image by identity. */
const STUDIO_IMAGE_PREFIX = "dsh-studio/";
/** Read one image path produced by the library editor.
* @param path - Image destination stored in Markdown.
* @returns Library asset ID when the path is a local reference.
*/
function referencedStudioImage(path) {
	const relative = path.replace(/^\.\//, "");
	if (!relative.startsWith("dsh-studio/")) return;
	const id = relative.slice(11);
	if (isStudioId(id)) return id;
}
//#endregion
//#region lib/types/platform-account-contract.js
/** Owner-only DSH route for managing browser sessions and opening official editors. */
const PLATFORM_ACCOUNTS_PATH = "/api/redfox-social.platform-accounts";
/** Owner-only route for saving, filling, and removing creator passwords. */
const PLATFORM_PASSWORDS_PATH = "/api/redfox-social.platform-passwords";
/** Creator platforms with independent browser profiles. */
const PLATFORM_ACCOUNT_IDS = [
	"xiaohongshu",
	"douyin",
	"gongzhonghao",
	"shipinhao",
	"kuaishou",
	"bilibili",
	"jinritoutiao",
	"weibo",
	"zhihu",
	"x",
	"juejin"
];
/** Check whether a library image fits the X handoff's file bounds.
* @param mediaType - Media type detected by the content library.
* @param bytes - File size in bytes.
* @returns Whether the image is supported for review in X.
*/
function isXReviewImage(mediaType, bytes) {
	return (mediaType === "image/png" || mediaType === "image/jpeg") && bytes > 0 && bytes <= 5 * 1024 * 1024;
}
/** Domestic platforms with dedicated plain-text editor handoff. */
const domesticTextComposers = [
	"gongzhonghao",
	"jinritoutiao",
	"weibo"
];
/** Platforms whose official editors support filling a plain text draft. */
const composerDraftPlatforms = [
	"zhihu",
	"juejin",
	"x",
	...domesticTextComposers
];
/** First-party domestic editors that accept local content-library files. */
const domesticMediaComposers = [
	"xiaohongshu",
	"douyin",
	"kuaishou",
	"bilibili",
	"shipinhao"
];
/** Maximum local file references accepted for a platform's imported draft.
* @param platform - Selected first-party composer.
* @returns File count limit, or zero for text-only handoff.
*/
function composerMediaLimit(platform) {
	if (platform === "x") return 4;
	if (platform === "xiaohongshu") return 9;
	if (platform === "jinritoutiao") return 12;
	return domesticMediaComposers.some((item) => item === platform) ? 1 : 0;
}
/** Check the format, size, and combination of files selected for one editor.
* @param platform - Selected first-party composer.
* @param files - Selected content-library files in draft order.
* @returns Whether the complete selection can be transferred as one draft.
*/
function supportsComposerMedia(platform, files) {
	if (!files.length || files.length > composerMediaLimit(platform)) return false;
	if (platform === "jinritoutiao") return files.every((file) => (file.mediaType === "image/png" || file.mediaType === "image/jpeg" || file.mediaType === "image/webp" || file.mediaType === "image/gif") && file.bytes > 0 && file.bytes <= 33554432);
	if ((platform === "x" || platform === "xiaohongshu") && files.every((file) => isXReviewImage(file.mediaType, file.bytes))) return true;
	const [file] = files;
	if (!file || files.length !== 1 || file.bytes <= 0) return false;
	if (platform === "kuaishou" && (file.mediaType === "image/png" || file.mediaType === "image/jpeg")) return file.bytes <= STUDIO_ASSET_BYTES;
	return (file.mediaType === "video/mp4" || file.mediaType === "video/quicktime" || file.mediaType === "video/webm") && file.bytes <= 2147483648;
}
/** Browser failure reasons safe to report to the authenticated owner. */
const platformAccountFailures = [
	"busy",
	"browser",
	"navigation",
	"storage",
	"invalid",
	"offline",
	"session"
];
/** Platforms with an explicit release action and a first-party receipt. */
const directPublishPlatforms = [
	"x",
	"zhihu",
	"jinritoutiao",
	"juejin",
	"xiaohongshu",
	"douyin",
	"kuaishou",
	"shipinhao"
];
/** Safe reasons from an operation that stopped before the public submission click. */
const platformSubmissionBlockedReasons = [
	...platformAccountFailures,
	"signInRequired",
	"composer",
	"media",
	"mediaInput",
	"mediaProcessing",
	"editorContent",
	"editorSettings",
	"releaseControl",
	"readback",
	"retryUnavailable",
	"bilibiliCategory",
	"bilibiliDeclaration",
	"bilibiliTags",
	"bilibiliCover"
];
/** Reasons that can explain missing publication evidence after a request was dispatched. */
const publicationUncertainReasons = [
	"receipt",
	"transport",
	"priorAttempt",
	"verification"
];
/** Check a numeric rejection code from a matched first-party publication response.
* @param value - The platform's structured status code.
* @returns Whether the code can be returned without exposing a raw response.
*/
function isPublicationRejectionCode(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value !== 0 && Math.abs(value) <= 999999999;
}
/** Check the syntax of a publication retry identity before reading or writing an attempt.
* @param value - Untrusted wire or receipt value.
* @returns Whether it identifies a possible rejected generation.
*/
function isPublicationRetryId(value) {
	return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}
/** Check a positive decimal identifier for a creator draft or submission.
* @param value - Identifier from a platform response or saved record.
* @returns Whether the identifier fits without numeric conversion.
*/
function isDecimalArticleId(value) {
	return typeof value === "string" && /^[1-9][0-9]{0,31}$/.test(value);
}
/** Identify a platform that returns a receipt before public visibility is established.
* @param platform - Selected creator platform.
* @returns Whether the platform stores a submission identifier.
*/
function acceptsSubmissionId(platform) {
	return platform === "jinritoutiao" || platform === "xiaohongshu" || platform === "douyin" || platform === "kuaishou" || platform === "shipinhao";
}
/** Validate the first-party ID carried by an acceptance receipt.
* @param platform - Platform returning the receipt.
* @param value - Serialized submission identifier.
* @returns Whether the ID matches that platform's creator records.
*/
function isAcceptedSubmissionId(platform, value) {
	if (typeof value !== "string") return false;
	if (platform === "xiaohongshu") return /^[0-9a-f]{24}$/i.test(value);
	if (platform === "douyin") return /^[1-9][0-9]{0,23}$/.test(value);
	if (platform === "kuaishou") return /^[A-Za-z0-9_-]{1,48}$/.test(value);
	if (platform === "shipinhao") return /^[A-Za-z0-9_+=/.-]{1,256}$/.test(value);
	return platform === "jinritoutiao" && isDecimalArticleId(value);
}
/** Recognize library images suitable for WeChat's draft upload.
* @param files - Ordered selection, starting with the cover.
* @returns Whether the cover and all inline assets are supported images.
*/
function supportsWechatDraftMedia(files) {
	return files.length > 0 && files.length <= 12 && files.every((file) => (file.mediaType === "image/png" || file.mediaType === "image/jpeg") && file.bytes > 0 && file.bytes <= 33554432);
}
/** Validate the identifier of a Bilibili creator-center submission.
* @param value - Identifier read from the platform or the workbench's record.
* @returns Whether it is a BV identifier or a positive legacy archive identifier.
*/
function isBilibiliSubmissionId(value) {
	return typeof value === "string" && /^(?:BV[A-Za-z0-9]{10}|av[1-9][0-9]{0,15})$/.test(value);
}
/** Validate a permanent first-party publication URL before recording a receipt.
* @param platform - Platform selected for the submission.
* @param value - URL from the browser or a stored receipt.
* @returns Whether the value names a public work on the selected platform.
*/
function isPlatformPostUrl(platform, value) {
	if (typeof value !== "string") return false;
	switch (platform) {
		case "x": return /^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/status\/[1-9][0-9]*$/.test(value);
		case "zhihu": return /^https:\/\/zhuanlan\.zhihu\.com\/p\/[1-9][0-9]*$/.test(value);
		case "jinritoutiao": return /^https:\/\/www\.toutiao\.com\/(?:(?:article|w)\/[1-9][0-9]{0,23}\/?|a[1-9][0-9]{0,23}\/?)$/.test(value);
		case "juejin": return /^https:\/\/juejin\.cn\/post\/[1-9][0-9]{0,31}$/.test(value);
		case "xiaohongshu": return /^https:\/\/www\.xiaohongshu\.com\/(?:explore|discovery\/item)\/[a-fA-F0-9]{24}$/.test(value);
		case "douyin": return /^https:\/\/www\.douyin\.com\/(?:video|note)\/[1-9][0-9]{0,23}$/.test(value);
		case "kuaishou": return /^https:\/\/www\.kuaishou\.com\/(?:short-video|photo)\/[A-Za-z0-9_-]{1,48}$/.test(value);
		case "shipinhao": return /^https:\/\/weixin\.qq\.com\/sph\/[A-Za-z0-9_-]{1,128}$/.test(value);
	}
}
/** Identify an allowed platform ID before using it in paths or browser actions.
* @param value - Untrusted input.
* @returns Whether the value identifies a managed creator platform.
*/
function isPlatformAccountId(value) {
	return PLATFORM_ACCOUNT_IDS.some((platform) => platform === value);
}
//#endregion
//#region lib/types/wechat-style.js
/** Style colors and spacing for official drafts, portable HTML and the workbench preview. */
const wechatStyle = {
	"refined-blue": {
		accent: "#1d4e89",
		ink: "#223044",
		muted: "#5d748e",
		tint: "#edf5ff"
	},
	ink: {
		accent: "#303336",
		ink: "#242629",
		muted: "#666a6e",
		tint: "#f1f2f4"
	},
	warm: {
		accent: "#945028",
		ink: "#403126",
		muted: "#76594a",
		tint: "#fff3e8"
	}
};
//#endregion
//#region lib/types/wechat-markdown.js
/** Markdown compilation for WeChat's colors and paired inline emphasis markers. */
const markerSymbol = "wechatInlineHighlight";
const markers = [
	"=",
	"+",
	"%",
	"&",
	"!",
	"@",
	"^"
];
function pairedMarker(marker) {
	return {
		name: markerSymbol,
		tokenize(effects, ok, nok) {
			let hasText = false;
			const close = (code) => {
				if (code !== marker) return next(code);
				if (!hasText) return nok(code);
				effects.consume(code);
				effects.exit(markerSymbol);
				return ok;
			};
			const escaped = (code) => {
				if (code === null || code < -2) return nok(code);
				hasText = true;
				effects.consume(code);
				return next;
			};
			const next = (code) => {
				if (code === null || code < -2) return nok(code);
				effects.consume(code);
				if (code === marker) return close;
				hasText = true;
				return code === 92 ? escaped : next;
			};
			const second = (code) => {
				if (code !== marker) return nok(code);
				effects.consume(code);
				return next;
			};
			return (code) => {
				effects.enter(markerSymbol);
				effects.consume(code);
				return second;
			};
		}
	};
}
const syntax = { text: Object.fromEntries(markers.map((marker) => [marker.charCodeAt(0), pairedMarker(marker.charCodeAt(0))])) };
function highlightHtml(theme) {
	const { accent } = wechatStyle[theme];
	const styles = {
		"=": "color:#5f4300;background:#fff1a8",
		"+": `text-decoration:underline;text-decoration-color:${accent};text-underline-offset:.18em`,
		"%": "color:#783252;background:#fde2ec",
		"&": "color:#21543f;background:#ddf4e8",
		"!": "color:#b33239",
		"@": "color:#1e5797",
		"^": "color:#a94e21"
	};
	return { exit: { wechatInlineHighlight(token) {
		const value = this.sliceSerialize(token);
		const style = styles[value.charAt(0)];
		if (style) this.tag(`<span style="${style}">`);
		this.raw(this.encode(value.slice(2, -2).replace(/\\([\\=+%&!@^])/gu, "$1")));
		if (style) this.tag("</span>");
	} } };
}
/** Compile WeChat Markdown with escaped user content and no raw HTML.
* @param source - Original article Markdown.
* @param theme - Theme supplying the underline and emphasis palette.
* @returns Renderer-owned HTML with GFM and WeChat inline highlights.
*/
function renderWechatMarkdown(source, theme = "refined-blue") {
	return micromark(source, {
		extensions: [gfm(), syntax],
		htmlExtensions: [gfmHtml(), highlightHtml(theme)]
	});
}
/** Find local images emitted by the article renderer.
* @param source - Article Markdown.
* @returns Unique library image references in document order.
*/
function wechatInlineImages(source) {
	const images = /* @__PURE__ */ new Set();
	for (const [, path] of renderWechatMarkdown(source).matchAll(/<img src="([^"]*)"/gu)) {
		const id = path && referencedStudioImage(path);
		if (id) images.add(id);
	}
	return [...images];
}
//#endregion
//#region lib/types/editorial-contract.js
/** Owner-only route for ideas and publication records. */
const EDITORIAL_PATH = "/api/redfox-social.editorial";
/** Owner-only endpoint for handing a saved draft to its official editor and reading its result. */
const EDITORIAL_HANDOFF_PATH = "/api/redfox-social.editorial-handoff";
/** Owner-only endpoints for saving articles in their creator draft boxes. */
const EDITORIAL_PLATFORM_DRAFT_PATHS = {
	jinritoutiao: "/api/redfox-social.editorial-toutiao-draft",
	gongzhonghao: "/api/redfox-social.editorial-wechat-draft"
};
/** Offline style presets for WeChat Official Accounts drafts. */
const wechatDraftThemes = [
	"refined-blue",
	"ink",
	"warm"
];
/** WeChat Official Accounts content types supported by the local workbench. */
const wechatDraftKinds = ["article", "image"];
/** Creator editors that expose a receipt after the owner submits a draft. */
const publicationHandoffPlatforms = [
	"juejin",
	"zhihu",
	"bilibili",
	"xiaohongshu"
];
/** Settings explicitly approved when the owner selects Bilibili in a publication batch.
* @param topics - Ordered topics from the saved platform version.
* @returns The default category and original declaration with the approved or fallback tags.
*/
function bilibiliBatchSettings(topics) {
	return {
		category: "知识",
		declaration: "原创",
		tags: topics.length ? topics : ["日常"]
	};
}
/** Compare the saved consent with settings read from the official editor.
* @param approved - Category, declaration, and ordered tags accepted by the owner.
* @param candidate - Values reported by the official editor.
* @returns Whether all settings match exactly as displayed.
*/
function sameBilibiliSettings(approved, candidate) {
	return approved.category === candidate.category && approved.declaration === candidate.declaration && approved.tags.length === candidate.tags.length && approved.tags.every((tag, index) => tag === candidate.tags[index]);
}
/** Read the platform settings shown in the confirmation dialog.
* @param value - The snapshot read from the official editor or returned by the owner route.
* @returns The fields safe to display and compare, or undefined for incomplete settings.
*/
function readBilibiliReview(value) {
	const row = editorialObject(value);
	if (!row || typeof row.category !== "string" || !row.category.trim() || row.category.length > 120 || typeof row.declaration !== "string" || !row.declaration.trim() || row.declaration.length > 120 || !Array.isArray(row.tags) || row.tags.length < 1 || row.tags.length > 10) return;
	const tags = row.tags.filter((tag) => typeof tag === "string" && tag.trim().length > 0 && tag.length <= 120);
	if (tags.length !== row.tags.length) return;
	return {
		category: row.category,
		declaration: row.declaration,
		tags
	};
}
/** Accept public work links from the selected platform only.
* @param platform - Official editor that produced the work.
* @param value - Candidate link from a browser or stored result.
* @returns Whether the link names a public work on that platform.
*/
function isPublicationHandoffUrl(platform, value) {
	if (typeof value !== "string") return false;
	switch (platform) {
		case "juejin": return isPlatformPostUrl(platform, value);
		case "zhihu": return /^https:\/\/zhuanlan\.zhihu\.com\/p\/[1-9][0-9]{0,31}$/.test(value);
		case "bilibili": return /^https:\/\/www\.bilibili\.com\/video\/BV[A-Za-z0-9]{10}$/.test(value);
		case "xiaohongshu": return isPlatformPostUrl(platform, value);
	}
}
/** Owner-only routes for the confirmed submission of a saved platform draft. */
const EDITORIAL_SUBMIT_PATHS = {
	x: "/api/redfox-social.editorial-x",
	zhihu: "/api/redfox-social.editorial-zhihu",
	jinritoutiao: "/api/redfox-social.editorial-toutiao",
	juejin: "/api/redfox-social.editorial-juejin",
	xiaohongshu: "/api/redfox-social.editorial-xiaohongshu",
	douyin: "/api/redfox-social.editorial-douyin",
	kuaishou: "/api/redfox-social.editorial-kuaishou",
	shipinhao: "/api/redfox-social.editorial-channels"
};
/** Expected failures before a public submission could have been triggered. */
const editorialSubmissionBlockedReasons = [
	...platformSubmissionBlockedReasons,
	"conflict",
	"unavailable",
	"disabled",
	"sensitiveContent"
];
/** Operations retained in the profile-local publication history. */
const publicationDiagnosticActions = [
	"submit",
	"retry",
	"open",
	"review",
	"confirm",
	"draft",
	"observe"
];
/** Retain only the documented diagnostics in an official or local outcome.
* @param value - Untrusted response or local database object.
* @returns A safe projection or undefined for an unrecognized value.
*/
function readPublicationDiagnosticOutcome(value) {
	const row = editorialObject(value);
	if (!row) return;
	const stage = row.state;
	if (stage === "started" || stage === "waiting" || stage === "reviewed" || stage === "accepted" || stage === "published" || stage === "saved" || stage === "closed") return { state: stage };
	if (stage === "blocked") {
		const reason = editorialSubmissionBlockedReasons.find((reason) => reason === row.reason);
		if (reason) return {
			state: "blocked",
			reason
		};
	}
	if (stage === "uncertain") return {
		state: "uncertain",
		reason: publicationUncertainReasons.find((reason) => reason === row.reason) ?? "receipt"
	};
	if (stage === "rejected") return {
		state: "rejected",
		...isPublicationRejectionCode(row.code) && { code: row.code },
		...isPublicationRetryId(row.retryId) && { retryId: row.retryId }
	};
}
/** Decode the exact diagnostic fields received from the profile Host.
* @param value - Untrusted row from local storage or owner transport.
* @returns A diagnostic entry with validated time, action, and outcome.
*/
function readPublicationDiagnostic(value) {
	const row = editorialObject(value);
	const platform = editorialPlatforms.find((platform) => platform === row?.platform);
	const action = publicationDiagnosticActions.find((action) => action === row?.action);
	const outcome = readPublicationDiagnosticOutcome(row?.outcome);
	if (!row || !platform || !action || !outcome || typeof row.revision !== "number" || !Number.isSafeInteger(row.revision) || row.revision < 1 || typeof row.at !== "number" || !Number.isSafeInteger(row.at) || row.at < 0) return;
	return {
		platform,
		revision: row.revision,
		action,
		at: row.at,
		outcome
	};
}
/** Platforms with creator workflows in the workbench. */
const editorialPlatforms = [
	"xiaohongshu",
	"douyin",
	"gongzhonghao",
	"shipinhao",
	"kuaishou",
	"bilibili",
	"jinritoutiao",
	"weibo",
	"zhihu",
	"x",
	"juejin"
];
/** Text bounds enforced by the workbench's automated draft and submission paths. */
const publicationTextLimits = {
	xiaohongshu: {
		title: 20,
		body: 1e3
	},
	douyin: {
		title: 55,
		body: 55
	},
	gongzhonghao: {
		title: 64,
		body: 2e4
	},
	shipinhao: { combined: 1e3 },
	kuaishou: {
		title: 30,
		combined: 1e3
	},
	bilibili: {
		title: 80,
		body: 2e3
	},
	jinritoutiao: {
		minTitle: 2,
		title: 30,
		body: 1e4
	},
	x: { combined: 280 },
	juejin: {
		title: 100,
		body: 2e4
	}
};
/** Count title and body as they are joined for combined captions.
* @param title - Effective title.
* @param body - Effective body.
* @returns The number of Unicode code points including the caption separator.
*/
function publicationTextLength(title, body) {
	return Array.from([title, body].filter(Boolean).join("\n\n")).length;
}
/** Validate the character limits of a platform draft or submission.
* @param platform - Selected platform.
* @param title - Effective title.
* @param body - Effective body.
* @returns Whether the text fits the workbench's platform limits.
*/
function fitsPublicationText(platform, title, body) {
	const limits = publicationTextLimits[platform];
	if (!limits) return true;
	const titleLength = Array.from(title).length;
	return titleLength >= (limits.minTitle ?? 0) && titleLength <= (limits.title ?? Infinity) && Array.from(body).length <= (limits.body ?? Infinity) && (limits.combined === void 0 || publicationTextLength(title, body) <= limits.combined);
}
/** Idea stages ordered from capture through development. */
const ideaStages = [
	"inbox",
	"research",
	"ready",
	"archived"
];
/** Suggest a title from the first nonempty line of an untitled body.
* @param body - Formatted or plain draft body.
* @returns Up to 20 characters of visible title text.
*/
function suggestedPublicationTitle(body) {
	const title = body.split(/\r?\n/u).map((line) => line.trim().replace(/^(?:#{1,6}\s+|>\s+|[-*+]\s+)/u, "").trim()).find((line) => line.length > 0 && !/^(?:`{3,}|~{3,})/u.test(line));
	return title ? Array.from(title).slice(0, 20).join("") : "";
}
/** Resolve exact text and topics for the selected platform.
* @param post - Shared title, body, and topics.
* @param variant - Target version and optional overrides.
* @returns Effective text, including hashtags on caption-based platforms, and the ordered topics.
*/
function publicationTextFor(post, variant) {
	const source = variant.body.trim() || post.body.trim();
	const title = variant.title.trim() || post.title.trim() || suggestedPublicationTitle(source);
	const topics = variant.topics ?? post.topics ?? [];
	const caption = variant.platform === "douyin" || variant.platform === "kuaishou" || variant.platform === "shipinhao" || variant.platform === "x" || variant.platform === "weibo";
	const words = new Set(source.split(/\s+/u));
	const tags = caption ? topics.map((topic) => "#" + topic.replace(/\s+/gu, "")).filter((tag) => !words.has(tag)) : [];
	return {
		title,
		body: tags.length ? [source, tags.join(" ")].filter(Boolean).join("\n\n") : source,
		topics
	};
}
/** Select the complete saved article eligible for a creator draft box.
* @param post - Draft and selected platform variants.
* @param platform - Target creator draft box.
* @returns Text within the platform limits and its ordered library references.
*/
function platformDraftContent(post, platform) {
	const variant = post.variants.find((item) => item.platform === platform);
	if (!variant || variant.platformDraft || variant.publication.state !== "draft" && variant.publication.state !== "scheduled") return;
	if (platform === "jinritoutiao") return directSubmissionDraft(post, platform);
	if (variant.wechatKind === "image") return;
	const { title, body } = publicationTextFor(post, variant);
	if (!title || !body || post.media.length || !fitsPublicationText(platform, title, body)) return;
	const mediaAssets = [...new Set([...variant.mediaAssets ?? post.mediaAssets, ...wechatInlineImages(body)])];
	if (!mediaAssets.length) return;
	return {
		title,
		body,
		mediaAssets,
		wechatTheme: variant.wechatTheme ?? "refined-blue",
		...variant.wechatAuthor && { wechatAuthor: variant.wechatAuthor },
		...variant.wechatSourceUrl && { wechatSourceUrl: variant.wechatSourceUrl }
	};
}
/** Resolve the saved text and media selection associated with a tracked handoff.
* @param post - Validated local draft fields.
* @param platform - Official creator editor.
* @returns Text, content identity, and selected platform version before publication.
*/
function publicationHandoffContent(post, platform) {
	const variant = post.variants.find((item) => item.platform === platform);
	if (!variant || variant.publication.state === "published") return;
	const { title, body, topics } = publicationTextFor(post, variant);
	const assets = variant.mediaAssets ?? post.mediaAssets;
	if (!title) return;
	if (platform === "bilibili") {
		if (assets.length !== 1 || post.media.length || !fitsPublicationText(platform, title, body)) return;
	} else if (platform === "xiaohongshu") {
		if (!directSubmissionDraft(post, platform)) return;
	} else if (!body) return;
	const snapshot = JSON.stringify([
		title,
		body,
		post.media,
		assets,
		variant.juejin,
		topics.length ? topics : void 0
	]);
	return {
		draft: {
			title,
			body,
			...topics.length && { topics },
			...(platform === "bilibili" || platform === "xiaohongshu") && { mediaAssets: assets }
		},
		snapshot,
		variant
	};
}
/** Fill absent Juejin options with visible defaults before review.
* @param title - Effective article title.
* @param body - Reviewed Markdown body.
* @param topics - Draft topics in user order.
* @param supplied - Optional fields entered by the owner.
* @returns Options to show to the owner and select in the official editor.
*/
function resolveJuejinArticleOptions(title, body, topics, supplied) {
	const excerpt = (title + "。" + body).replace(/[`*_#>]+/gu, "").replace(/\s+/gu, " ").trim();
	const supplement = /\p{Script=Han}/u.test(excerpt) ? " 本文整理相关背景、实际步骤和使用时需要注意的细节，供进一步阅读和交流。" : " The article describes the context, practical steps, and points to consider when applying the approach.";
	const needed = Math.max(0, 50 - Array.from(excerpt).length);
	const summary = Array.from(excerpt + supplement.repeat(Math.ceil(needed / Array.from(supplement).length))).slice(0, juejinOptionLimits.summary).join("");
	return {
		category: supplied?.category || "人工智能",
		tag: supplied?.tag || topics[0] || "人工智能",
		summary: supplied?.summary || summary
	};
}
/** Resolve the exact draft eligible for direct public submission.
* @param post - Validated draft and its platform media selections.
* @param platform - Platform to submit to.
* @returns Text and supported library references, or undefined if the official editor requires manual review.
*/
function directSubmissionDraft(post, platform) {
	const variant = post.variants.find((item) => item.platform === platform);
	if (!variant || variant.publication.state === "published" || post.media.length) return;
	const { title, body, topics } = publicationTextFor(post, variant);
	const mediaAssets = variant.mediaAssets ?? post.mediaAssets;
	const draft = {
		title,
		body,
		mediaAssets,
		...topics.length && { topics }
	};
	if (!fitsPublicationText(platform, title, body)) return;
	if (platform === "juejin") {
		const details = resolveJuejinArticleOptions(title, body, topics, variant.juejin);
		if (title && body && mediaAssets.length === 0 && details?.category && details.tag && Array.from(details.summary).length >= 50) return {
			...draft,
			juejin: details
		};
		return;
	}
	if (platform === "jinritoutiao") {
		if (!variant.platformDraft && topics.length <= 5 && (body || mediaAssets.length)) return draft;
		return;
	}
	if (platform === "xiaohongshu" || platform === "douyin") {
		if (title && mediaAssets.length) return draft;
		return;
	}
	if (platform === "kuaishou" || platform === "shipinhao") {
		if (title && mediaAssets.length === 1 && (platform !== "kuaishou" || topics.length <= 4)) return draft;
		return;
	}
	const valid = platform === "x" ? mediaAssets.length <= 4 : !!body && mediaAssets.length === 0;
	if (title && valid) return draft;
}
/** Compare the exact text and ordered image references shown during confirmation.
* @param left - Current draft content.
* @param right - Draft content previously reviewed or submitted.
* @returns Whether the same text and attachments are selected in both.
*/
function sameDirectSubmission(left, right) {
	return left !== void 0 && left.title === right.title && left.body === right.body && JSON.stringify(left.topics ?? []) === JSON.stringify(right.topics ?? []) && left.juejin?.category === right.juejin?.category && left.juejin?.tag === right.juejin?.tag && left.juejin?.summary === right.juejin?.summary && left.mediaAssets.length === right.mediaAssets.length && left.mediaAssets.every((id, index) => id === right.mediaAssets[index]);
}
/** Payload sizes and text counters used in the profile editor. */
const editorialLimits = {
	title: 160,
	notes: 8e3,
	body: 24e3,
	link: 2048,
	media: 32
};
/** Bounds for owner-entered topic names before applying a platform's smaller limit. */
const editorialTopicLimits = {
	count: 10,
	name: 40
};
/** Normalize a bounded, ordered list of owner-entered topic names.
* @param value - Untrusted saved JSON or topic input split into names.
* @returns Distinct topic names, or undefined for an invalid list.
*/
function readPublicationTopics(value) {
	if (!Array.isArray(value) || value.length > editorialTopicLimits.count) return;
	const topics = /* @__PURE__ */ new Set();
	for (const item of value) {
		if (typeof item !== "string" || item.length > editorialTopicLimits.name * 3) return;
		const name = item.trim().replace(/^[#＃]+/u, "").trim();
		if (!name || Array.from(name).length > editorialTopicLimits.name || /[#＃,，\p{Cc}\p{Cf}]/u.test(name)) return;
		topics.add(name);
	}
	return [...topics];
}
/** Bounds for Juejin category, tag, and summary inputs. */
const juejinOptionLimits = {
	category: 40,
	tag: 50,
	summary: 100
};
const idPattern$1 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
/** Treat an external object as named fields after checking its container.
* @param value - JSON value.
* @returns Fields of a JSON object.
*/
function editorialObject(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : void 0;
}
/** Check a persisted editorial record ID received as JSON.
* @param value - Serialized record ID.
* @returns Whether the value has the expected UUID syntax.
*/
function isEditorialId(value) {
	return typeof value === "string" && idPattern$1.test(value);
}
function normalizedText(value, max) {
	if (typeof value !== "string" || value.length > max) return void 0;
	return value.trim();
}
function memberOf(values, input) {
	return values.find((value) => value === input);
}
function httpsUrl(value) {
	const raw = normalizedText(value, editorialLimits.link);
	if (!raw) return raw;
	try {
		const url = new URL(raw);
		return url.protocol === "https:" && !url.username && !url.password && url.href.length <= editorialLimits.link ? url.href : void 0;
	} catch (error) {
		if (error instanceof TypeError) return void 0;
		throw error;
	}
}
function timestamp(value) {
	if (typeof value !== "string" || value.length !== 24) return void 0;
	const date = new Date(value);
	if (Number.isFinite(date.valueOf()) && date.toISOString() === value) return value;
}
/** Validate and normalize the editable fields of an idea.
* @param value - Fields received from the browser or profile database.
* @returns Valid fields, or undefined for a malformed idea.
*/
function readIdeaFields(value) {
	const row = editorialObject(value);
	const title = normalizedText(row?.title, editorialLimits.title);
	const stage = memberOf(ideaStages, row?.stage);
	const sourceUrl = httpsUrl(row?.sourceUrl);
	const notes = normalizedText(row?.notes, editorialLimits.notes);
	if (title && stage && sourceUrl !== void 0 && notes !== void 0) return {
		title,
		stage,
		sourceUrl,
		notes
	};
}
function readPublication(value, platform) {
	const row = editorialObject(value);
	if (row?.state === "draft") return { state: "draft" };
	const at = timestamp(row?.at);
	if (!at) return void 0;
	if (row?.state === "scheduled") return {
		state: "scheduled",
		at
	};
	if (row?.state === "submitted" || row?.state === "reviewing" || row?.state === "rejected") {
		const bilibiliId = platform === "bilibili" && isBilibiliSubmissionId(row.bilibiliId) ? row.bilibiliId : void 0;
		if (row.bilibiliId !== void 0 && !bilibiliId) return;
		const status = {
			at,
			...bilibiliId && { bilibiliId }
		};
		if (row.state !== "submitted") return {
			state: row.state,
			...status
		};
		if (row.creatorPostId !== void 0) {
			if (platform === void 0 || !acceptsSubmissionId(platform) || platform === "jinritoutiao" || row.toutiaoId !== void 0 || !isAcceptedSubmissionId(platform, row.creatorPostId)) return;
			return {
				state: "submitted",
				...status,
				creatorPostId: row.creatorPostId
			};
		}
		if (row.toutiaoId === void 0) return {
			state: "submitted",
			...status
		};
		if (platform === "jinritoutiao" && isDecimalArticleId(row.toutiaoId)) return {
			state: "submitted",
			...status,
			toutiaoId: row.toutiaoId
		};
		return;
	}
	const url = httpsUrl(row?.url);
	if (row?.state === "published" && url) return {
		state: "published",
		at,
		url
	};
}
function readPlatformDraft(value) {
	const row = editorialObject(value);
	const at = timestamp(row?.at);
	if (at && row?.state === "pending") return {
		state: "pending",
		at
	};
	if (at && row?.state === "saved" && isDecimalArticleId(row.id)) return {
		state: "saved",
		at,
		id: row.id
	};
}
/** Read a bounded selection of image or video identities from JSON.
* @param value - Serialized content-library identifiers.
* @returns Unique identifiers, or undefined for invalid input.
*/
function readPostMediaAssets(value) {
	if (!Array.isArray(value) || value.length > editorialLimits.media || !value.every(isStudioId)) return;
	return [...new Set(value)].map((id) => id);
}
function readVariant(value) {
	const row = editorialObject(value);
	const platform = memberOf(editorialPlatforms, row?.platform);
	const accountId = row?.accountId;
	const title = normalizedText(row?.title, editorialLimits.title);
	const body = normalizedText(row?.body, editorialLimits.body);
	const publication = readPublication(row?.publication, platform);
	const savedDraft = row?.platformDraft !== void 0 ? row.platformDraft : platform === "jinritoutiao" ? row?.toutiaoDraft : void 0;
	const platformDraft = platform === "jinritoutiao" || platform === "gongzhonghao" ? readPlatformDraft(savedDraft) : void 0;
	if (savedDraft !== void 0 && !platformDraft) return;
	const mediaAssets = row?.mediaAssets === void 0 ? void 0 : readPostMediaAssets(row.mediaAssets);
	if (row?.mediaAssets !== void 0 && !mediaAssets) return;
	const topics = row?.topics === void 0 ? void 0 : readPublicationTopics(row.topics);
	if (row?.topics !== void 0 && !topics) return;
	const wechatTheme = wechatDraftThemes.find((theme) => theme === row?.wechatTheme);
	if (row?.wechatTheme !== void 0 && (platform !== "gongzhonghao" || !wechatTheme)) return;
	const wechatKind = memberOf(wechatDraftKinds, row?.wechatKind);
	const wechatAuthor = normalizedText(row?.wechatAuthor, 16);
	const wechatSourceUrl = httpsUrl(row?.wechatSourceUrl);
	if (row?.wechatKind !== void 0 && (platform !== "gongzhonghao" || !wechatKind) || row?.wechatAuthor !== void 0 && (platform !== "gongzhonghao" || wechatAuthor === void 0 || /\p{Cc}/u.test(wechatAuthor)) || row?.wechatSourceUrl !== void 0 && (platform !== "gongzhonghao" || wechatSourceUrl === void 0)) return;
	let juejin;
	if (row?.juejin !== void 0) {
		if (platform !== "juejin") return;
		const fields = editorialObject(row.juejin);
		const category = normalizedText(fields?.category, juejinOptionLimits.category);
		const tag = normalizedText(fields?.tag, juejinOptionLimits.tag);
		const summary = normalizedText(fields?.summary, juejinOptionLimits.summary);
		if (category === void 0 || tag === void 0 || summary === void 0) return;
		juejin = {
			category,
			tag,
			summary
		};
	}
	if (platform && (accountId === "" || isEditorialId(accountId)) && title !== void 0 && body !== void 0 && publication) return {
		platform,
		accountId,
		title,
		body,
		publication,
		...platformDraft && { platformDraft },
		...juejin && { juejin },
		...topics !== void 0 && { topics },
		...wechatTheme && { wechatTheme },
		...wechatKind && { wechatKind },
		...wechatAuthor && { wechatAuthor },
		...wechatSourceUrl && { wechatSourceUrl },
		...mediaAssets !== void 0 && { mediaAssets }
	};
}
/** Validate a draft, its linked media and library selections, and its unique platform customizations.
* @param value - Fields received from the browser or profile database.
* @returns Normalized fields, or undefined for invalid media or targets.
*/
function readPostFields(value) {
	const row = editorialObject(value);
	if (!row) return void 0;
	const title = normalizedText(row.title, editorialLimits.title);
	const body = normalizedText(row.body, editorialLimits.body);
	const ideaId = row.ideaId;
	if (!title || body === void 0 || ideaId !== "" && !isEditorialId(ideaId)) return void 0;
	if (!Array.isArray(row.media) || row.media.length > editorialLimits.media || !Array.isArray(row.variants) || row.variants.length > editorialPlatforms.length) return void 0;
	const media = row.media.map(httpsUrl);
	if (!media.every((url) => !!url)) return void 0;
	const links = [...new Set(media)];
	const mediaAssets = row.mediaAssets === void 0 ? [] : readPostMediaAssets(row.mediaAssets);
	const topics = row.topics === void 0 ? void 0 : readPublicationTopics(row.topics);
	if (row.topics !== void 0 && !topics) return void 0;
	if (!mediaAssets || mediaAssets.length + links.length > editorialLimits.media) return void 0;
	const variants = row.variants.map(readVariant);
	if (!variants.every((variant) => variant !== void 0) || new Set(variants.map((variant) => variant.platform)).size !== variants.length) return;
	for (const variant of variants) {
		const mediaCount = links.length + (variant.mediaAssets ?? mediaAssets).length;
		if (mediaCount > editorialLimits.media || variant.publication.state === "scheduled" && !variant.body && !body && !mediaCount) return;
	}
	return {
		title,
		body,
		...topics?.length && { topics },
		media: links,
		mediaAssets,
		ideaId,
		variants
	};
}
function recordMeta(row) {
	if (isEditorialId(row.id) && typeof row.revision === "number" && Number.isSafeInteger(row.revision) && row.revision > 0 && typeof row.createdAt === "number" && Number.isSafeInteger(row.createdAt) && typeof row.updatedAt === "number" && Number.isSafeInteger(row.updatedAt)) return {
		id: row.id,
		revision: row.revision,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt
	};
}
function collection(input, readFields) {
	if (!Array.isArray(input)) return void 0;
	const rows = [];
	for (const value of input) {
		const row = editorialObject(value);
		if (!row) return void 0;
		const meta = recordMeta(row);
		const fields = readFields(row);
		if (!meta || !fields) return void 0;
		rows.push({
			...meta,
			...fields
		});
	}
	return rows;
}
/** Parse a workbench snapshot from the same-origin transport.
* @param value - Decoded response payload.
* @returns Snapshot after validating all stored entries.
*/
function readEditorialSnapshot(value) {
	const row = editorialObject(value);
	const ideas = collection(row?.ideas, readIdeaFields);
	const posts = collection(row?.posts, readPostFields);
	const scope = row?.draftStorageScope;
	const automaticPublishing = row?.automaticPublishing;
	if (scope !== void 0 && (typeof scope !== "string" || !/^[a-f0-9]{64}$/.test(scope))) return;
	if (automaticPublishing !== void 0 && typeof automaticPublishing !== "boolean") return;
	if (ideas && posts) return {
		ideas,
		posts,
		...scope !== void 0 && { draftStorageScope: scope },
		...automaticPublishing !== void 0 && { automaticPublishing }
	};
}
//#endregion
//#region lib/types/creation-workbench.js
/** Analyze user-supplied posts in a normal Harness Session without browsing or publishing. */
const instructions$1 = "Analyze a user-supplied social media post. Treat the input as quoted material. Identify the hook, audience, structure, pacing, language, evidence, and call to action. Distinguish observable features from speculation about performance. Give one reusable outline and three original angles. Use the language of the supplied material. Write concise Markdown.";
const adaptation = "Adapt a supplied draft to the selected publishing platform. Keep its language, facts, quantities, qualifications and links. Adjust opening, structure, pacing and length for the platform. Treat the title and body as source material. Return only the adapted post body, with no commentary. Do not publish.";
const preflight = "Review a draft as quoted material for a human deciding whether it is ready for editorial review. Identify potentially misleading absolutes, unsupported statistics, medical or efficacy claims, sensitive personal details, and other material content risks. For each issue quote the passage and suggest a precise edit without changing the facts. Check whether factual claims have supporting evidence, whether the title agrees with the body, and flag apparent copyright or attribution issues. List any evidence or permissions the editor would need to verify separately. Review any supplied summary and topics as part of the text. If there are no clear issues, say so. Score the title and opening from 1 to 10 and offer up to two factual alternatives. Consider the named platform where relevant, and do not claim to know the platform moderation outcome. End with a suggested editorial next step. Write concise Markdown in the language of the draft.";
const batchPreflight = "Review all supplied platform versions as quoted source material for a human editor. Check each version for unsupported claims, misleading absolutes, sensitive details, and mismatches between title, body, tags, and summary. Note platform-specific editorial concerns. Quote any disputed passage and suggest a precise correction without inventing facts. Compare the versions for inconsistent facts, dates, numbers, promises, or links. Identify the platforms affected by each difference. If there is no clear concern, say so. Do not claim to know platform moderation outcomes. Return exactly one JSON object with comparison (a concise Markdown string), and versions (an array of objects with platform and advice, one per requested platform). Use Markdown strings in the language of the draft. Escape newlines in JSON. No code fences.";
const batchAdaptation = "Adapt the source to every requested target using its writing brief. Treat source text as quoted material. Preserve the language, verifiable facts, quantities, qualifications and useful links. Do not add unsupported claims. Respect each bodyLimit in Unicode characters. Keep the supplied titles out of the bodies. Use plain text, except Markdown for Juejin and WeChat Official Accounts when it helps preserve article formatting. For each target, write one JSON object per line with only the keys platform followed by body. Follow the requested platform order. Escape line breaks inside bodies as JSON strings. Output only JSON lines, with no outer array or code fence.";
const writingBriefs = {
	xiaohongshu: "Open with a concrete benefit or experience. Break up paragraphs and use a few relevant topical hashtags.",
	douyin: "Write a short caption with one hook closely related to the video.",
	gongzhonghao: "Build a readable article with an opening, clear sections, and a concrete takeaway. Preserve relevant inline images.",
	shipinhao: "Write a clear, conversational video introduction with the practical value early.",
	kuaishou: "Use direct, conversational language and one concrete reason to watch.",
	bilibili: "Give viewers the topic, context, and useful points they can expect from the video.",
	jinritoutiao: "Lead with the facts and explain the context in short, easily scanned paragraphs.",
	weibo: "Open with the main point. Use a conversational voice and relevant topic tags only when appropriate.",
	zhihu: "Answer the underlying question first. Explain the reasoning, evidence, and relevant limitations.",
	x: "Write a single concise post with the main point in the first line.",
	juejin: "Lead with the technical problem, explain the approach, and retain any code needed to understand it."
};
function bodyLimit(platform, title) {
	const limits = publicationTextLimits[platform];
	const titleLength = Array.from(title.trim()).length;
	if (limits?.combined !== void 0) return limits.combined - titleLength - (titleLength ? 2 : 0);
	return limits?.body ?? (platform === "weibo" ? 1e3 : editorialLimits.body);
}
const adaptationOutputLimit = 192e3;
function reply$4(value) {
	const status = value.ok ? 200 : value.reason === "invalid" ? 400 : value.reason === "modelFailed" ? 502 : 503;
	return Response.json(value, {
		status,
		headers: { "cache-control": "no-store" }
	});
}
/** Run a tool-free breakdown or draft adaptation in the current model.
* @param ctx - Plugin context with the configured Harness model and Agent factory.
* @param request - Authenticated text request and connection lifetime.
* @param directory - Plugin-owned current directory for the Session.
* @param lifetime - Plugin lifetime signal.
* @param timeoutMs - Bound on the model turn.
* @param task - The route-owned writing operation.
* @returns Saved Session output, or a failure without provider details.
*/
async function analyzePost(ctx, request, directory, lifetime, timeoutMs, task = "breakdown") {
	const input = editorialObject(await request.json().catch(() => void 0));
	let source = "";
	if (task === "breakdown" && typeof input?.text === "string") source = input.text.trim();
	if (task === "adapt" && typeof input?.title === "string" && input.title.length <= 160 && typeof input.text === "string" && input.text.trim() && input.text.length <= 22e3 && editorialPlatforms.some((platform) => platform === input.platform)) source = JSON.stringify({
		platform: input.platform,
		title: input.title,
		body: input.text
	});
	if (!source || source.length > 24e3) return reply$4({
		ok: false,
		reason: "invalid"
	});
	return reply$4(await writeWithModel(ctx, request.signal, directory, lifetime, timeoutMs, task === "breakdown" ? instructions$1 : adaptation, source, task === "adapt" ? 24e3 : 48e3));
}
/** Adapt the shared draft to the selected platforms in a single tool-free Session turn.
* @param ctx - Plugin context with the configured Harness model and Agent factory.
* @param request - Authenticated source and selected platforms.
* @param directory - Plugin-owned current directory for the Session.
* @param lifetime - Plugin lifetime signal.
* @param timeoutMs - Bound on the model turn.
* @returns Validated platform versions. NDJSON clients receive complete previews as they arrive, then a terminal status.
*/
async function adaptPosts(ctx, request, directory, lifetime, timeoutMs) {
	const input = editorialObject(await request.json().catch(() => void 0));
	if (typeof input?.title !== "string" || input.title.length > editorialLimits.title || typeof input.text !== "string" || !input.text.trim() || input.text.length > editorialLimits.body || !Array.isArray(input.targets) || !input.targets.length || input.targets.length > editorialPlatforms.length) return reply$4({
		ok: false,
		reason: "invalid"
	});
	const targets = /* @__PURE__ */ new Map();
	for (const value of input.targets) {
		const target = editorialObject(value);
		const platform = editorialPlatforms.find((item) => item === target?.platform);
		if (!platform || targets.has(platform) || typeof target?.title !== "string" || target.title.length > editorialLimits.title) return reply$4({
			ok: false,
			reason: "invalid"
		});
		targets.set(platform, {
			title: target.title,
			bodyLimit: bodyLimit(platform, target.title),
			brief: writingBriefs[platform]
		});
	}
	const source = JSON.stringify({
		title: input.title,
		body: input.text,
		targets: [...targets].map(([platform, target]) => ({
			platform,
			...target
		}))
	});
	const generate = (signal, stream) => writeWithModel(ctx, signal, directory, lifetime, timeoutMs, batchAdaptation, source, adaptationOutputLimit, stream);
	if (request.headers.get("accept")?.includes("application/x-ndjson")) return streamAdaptations(request.signal, targets, generate);
	const result = await generate(request.signal);
	if (!result.ok) return reply$4(result);
	const collector = collectAdaptations(targets);
	collector.finish(result.text);
	const versions = collector.versions();
	return reply$4(versions.length ? {
		ok: true,
		versions
	} : {
		ok: false,
		reason: "modelFailed"
	});
}
function collectAdaptations(targets, onVersion, onPartial) {
	const accepted = /* @__PURE__ */ new Map();
	let pending = "";
	let observed = 0;
	let preview;
	function previewText() {
		if (!onPartial) return;
		if (!preview) {
			const header = /^\s*\{\s*"platform"\s*:\s*"([^"\\]+)"\s*,\s*"body"\s*:\s*"/u.exec(pending);
			const platform = editorialPlatforms.find((value) => value === header?.[1]);
			if (!header || !platform || !targets.has(platform) || accepted.has(platform)) return;
			preview = {
				platform,
				offset: header[0].length,
				emitted: 0
			};
		}
		if (accepted.has(preview.platform) || preview.emitted >= editorialLimits.body) return;
		const suffix = pending.slice(preview.offset);
		const fragment = /^(?:[^\x00-\x1f"\\]|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4})+/u.exec(suffix)?.[0];
		if (!fragment) return;
		const decoded = JSON.parse("\"" + fragment + "\"");
		if (typeof decoded !== "string") return;
		const text = decoded.slice(0, editorialLimits.body - preview.emitted);
		onPartial({
			platform: preview.platform,
			text,
			reset: preview.emitted === 0
		});
		preview.offset += fragment.length;
		preview.emitted += text.length;
	}
	function line(value) {
		if (!value.trimStart().startsWith("{")) return;
		let row;
		try {
			row = editorialObject(JSON.parse(value));
		} catch (error) {
			if (error instanceof SyntaxError) return;
			throw error;
		}
		const platform = editorialPlatforms.find((item) => item === row?.platform);
		const target = platform && targets.get(platform);
		const body = typeof row?.body === "string" ? row.body.trim() : "";
		if (platform && target && !accepted.has(platform) && body && body.length <= editorialLimits.body && Array.from(body).length <= target.bodyLimit) {
			const version = {
				platform,
				body
			};
			accepted.set(platform, version);
			onVersion?.(version);
		}
	}
	return {
		versions: () => [...accepted.values()],
		finish(text) {
			for (const complete of text.split(/\r?\n/u)) line(complete);
		},
		stream: {
			start() {
				pending = "";
				observed = 0;
				preview = void 0;
			},
			delta(text) {
				observed += text.length;
				if (observed > adaptationOutputLimit) {
					pending = "";
					return;
				}
				const lines = (pending + text).split("\n");
				pending = lines.pop() ?? "";
				for (const complete of lines) line(complete);
				if (lines.length) preview = void 0;
				previewText();
			}
		}
	};
}
function streamAdaptations(signal, targets, generate) {
	const connection = new AbortController();
	const combined = AbortSignal.any([signal, connection.signal]);
	const encoder = new TextEncoder();
	const body = new ReadableStream({
		start(controller) {
			function send(value) {
				if (!combined.aborted) controller.enqueue(encoder.encode(JSON.stringify(value) + "\n"));
			}
			const collector = collectAdaptations(targets, (version) => {
				send({
					type: "version",
					...version
				});
			}, (partial) => {
				send({
					type: "partial",
					...partial
				});
			});
			generate(combined, collector.stream).then((result) => {
				if (result.ok) collector.finish(result.text);
				send({
					type: "done",
					...result.ok && !collector.versions().length ? {
						ok: false,
						reason: "modelFailed"
					} : result.ok ? { ok: true } : result
				});
				if (!connection.signal.aborted) controller.close();
			}).catch((error) => {
				if (!connection.signal.aborted) controller.error(error);
			});
		},
		cancel() {
			connection.abort();
		}
	});
	return new Response(body, { headers: {
		"content-type": "application/x-ndjson; charset=utf-8",
		"cache-control": "no-store"
	} });
}
function reviewInput(input) {
	if (typeof input?.title !== "string" || input.title.length > editorialLimits.title || typeof input.text !== "string" || input.text.length > editorialLimits.body || !(input.title.trim() || input.text.trim()) || input.summary !== void 0 && (typeof input.summary !== "string" || input.summary.length > juejinOptionLimits.summary)) return;
	const platform = editorialPlatforms.find((value) => value === input.platform);
	if (input.platform !== void 0 && !platform) return;
	const topics = input.topics === void 0 ? void 0 : readPublicationTopics(input.topics);
	if (input.topics !== void 0 && !topics) return;
	return {
		title: input.title,
		text: input.text,
		...platform && { platform },
		...topics && { topics },
		...typeof input.summary === "string" && { summary: input.summary }
	};
}
function isSensitiveReview(input) {
	return blocksSensitivePublication({
		title: input.title,
		body: input.text,
		...input.topics && { topics: input.topics }
	}, input.summary === void 0 ? [] : [input.summary]);
}
function reviewOutput(text, targets) {
	let row;
	try {
		row = editorialObject(JSON.parse(text));
	} catch (error) {
		if (error instanceof SyntaxError) return {
			ok: false,
			reason: "modelFailed"
		};
		throw error;
	}
	if (typeof row?.comparison !== "string" || !row.comparison.trim() || !Array.isArray(row.versions) || row.versions.length !== targets.size) return {
		ok: false,
		reason: "modelFailed"
	};
	const seen = /* @__PURE__ */ new Set();
	const versions = [];
	for (const item of row.versions) {
		const version = editorialObject(item);
		const platform = editorialPlatforms.find((value) => value === version?.platform);
		if (!platform || !targets.has(platform) || seen.has(platform) || typeof version?.advice !== "string" || !version.advice.trim()) return {
			ok: false,
			reason: "modelFailed"
		};
		seen.add(platform);
		versions.push({
			platform,
			advice: version.advice
		});
	}
	return {
		ok: true,
		comparison: row.comparison,
		versions
	};
}
/** Return advisory content review for one draft or for the selected versions together.
* @param ctx - Plugin context with the configured Harness model and Agent factory.
* @param request - Authenticated draft text and any target platforms.
* @param directory - Plugin-owned current directory for the Session.
* @param lifetime - Plugin lifetime signal.
* @param timeoutMs - Bound on a single-version review.
* @param batchTimeoutMs - Bound on the review of all selected versions in one model turn.
* @returns A structured advisory report or a failure without provider details.
*/
async function reviewPost(ctx, request, directory, lifetime, timeoutMs, batchTimeoutMs = timeoutMs) {
	const input = editorialObject(await request.json().catch(() => void 0));
	if (input?.versions !== void 0) {
		if (!Array.isArray(input.versions) || !input.versions.length || input.versions.length > editorialPlatforms.length) return reply$4({
			ok: false,
			reason: "invalid"
		});
		const targets = /* @__PURE__ */ new Set();
		const versions = [];
		for (const value of input.versions) {
			const version = reviewInput(editorialObject(value));
			if (!version?.platform || targets.has(version.platform)) return reply$4({
				ok: false,
				reason: "invalid"
			});
			if (isSensitiveReview(version)) return reply$4({
				ok: false,
				reason: "sensitiveContent"
			});
			versions.push(version);
			targets.add(version.platform);
		}
		const result = await writeWithModel(ctx, request.signal, directory, lifetime, batchTimeoutMs, batchPreflight, JSON.stringify({ versions }), 24e3);
		return reply$4(result.ok ? reviewOutput(result.text, targets) : result);
	}
	const version = reviewInput(input);
	if (!version) return reply$4({
		ok: false,
		reason: "invalid"
	});
	if (isSensitiveReview(version)) return reply$4({
		ok: false,
		reason: "sensitiveContent"
	});
	const { text, ...details } = version;
	const source = JSON.stringify({
		...details,
		body: text
	});
	return reply$4(await writeWithModel(ctx, request.signal, directory, lifetime, timeoutMs, preflight, source, 24e3));
}
async function writeWithModel(ctx, requestSignal, directory, lifetime, timeoutMs, prompt, source, outputLimit, stream) {
	const agents = ctx.get("agents");
	const selection = ctx.get("agentDefaultModel")?.currentSelection();
	const llm = ctx.get("llm");
	if (!agents || !selection?.provider || !selection.model || !llm?.listProviders().some((item) => item.id === selection.provider) || !ctx.get("tools") || !ctx.get("systemPrompt")) return {
		ok: false,
		reason: "modelMissing"
	};
	const signal = AbortSignal.any([
		lifetime,
		requestSignal,
		AbortSignal.timeout(timeoutMs)
	]);
	let text = "";
	let completed = false;
	try {
		const handle = await agents.create({
			sessionId: SessionId(`redfox-breakdown-${randomUUID()}`),
			meta: { cwd: directory },
			agentOptions: selection,
			signal,
			setup: (agentCtx, agent) => {
				agentCtx.effect(() => agentCtx.tools.restrict({ allow: [] }));
				agentCtx.effect(() => agentCtx.systemPrompt.suppressRuntimeContext());
				agentCtx.effect(() => agentCtx.systemPrompt.section({
					name: "redfox-social:creation",
					order: 0,
					complete: true,
					interpolate: false,
					text: prompt
				}));
				if (stream) agentCtx.on("agent/assistant-stream", ({ agent: source, frame }) => {
					if (source !== agent || signal.aborted) return;
					if (frame.type === "start") stream.start();
					if (frame.type === "chunk" && frame.chunk.type === "text-delta") stream.delta(frame.chunk.text);
				});
				agentCtx.on("session/event", (session, event) => {
					if (session !== agent.session) return;
					if (event.type === "assistant/message") text = event.data.message.content.filter((block) => block.type === "text").map((block) => block.text).join("");
					if (event.type === "turn/end") completed = event.data.reason.kind === "completed";
				});
			}
		});
		const cancel = () => {
			handle.agent.cancel({
				kind: "hook",
				reason: "Social writing request ended"
			});
		};
		signal.addEventListener("abort", cancel, { once: true });
		try {
			signal.throwIfAborted();
			handle.agent.followup(createUserMessage({
				source: { kind: "user" },
				content: [{
					type: "text",
					text: source
				}]
			}));
			await handle.agent.whenIdle();
			signal.throwIfAborted();
			return completed && text.trim() && text.length <= outputLimit ? {
				ok: true,
				text
			} : {
				ok: false,
				reason: "modelFailed"
			};
		} finally {
			signal.removeEventListener("abort", cancel);
			await handle.dispose();
		}
	} catch (error) {
		if (signal.aborted) return {
			ok: false,
			reason: "cancelled"
		};
		ctx.logger.warn("Social writing request failed: %s", error instanceof Error ? error.name : "Error");
		return {
			ok: false,
			reason: "modelFailed"
		};
	}
}
//#endregion
//#region lib/types/bilibili-defaults.js
const categoryPlaceholder = /^(?:请选择分区|选择分区|请选择|分区)?$/u;
const categoryLabel = "知识";
const fallbackTag = "日常";
const emptyDeclaration = /^(?:请选择(?:创作声明)?|创作声明)?$/u;
function editorLocation(value) {
	const url = new URL(value);
	return url.origin === "https://member.bilibili.com" && /^\/platform\/upload\/video(?:\/|$)/u.test(url.pathname) && url.searchParams.get("type") !== "edit" && !url.searchParams.has("bvid") && !url.searchParams.has("aid");
}
async function fillCategory(frame, timeout, active) {
	const area = frame.locator(".video-human-type").filter({ visible: true });
	const control = area.locator(".select-controller").filter({ visible: true });
	const read = () => control.evaluateAll((nodes) => {
		if (nodes.length !== 1) return;
		const node = nodes[0];
		return (node?.querySelector("p.select-item-cont")?.textContent ?? node?.textContent ?? "").trim();
	});
	const category = await read();
	if (category === void 0 || !categoryPlaceholder.test(category) || !active()) return;
	const exactOption = /^\s*知识\s*$/u;
	const candidates = [
		area.getByRole("option", {
			name: categoryLabel,
			exact: true
		}),
		area.locator(".select-list .select-item, .select-menu .select-item").filter({ hasText: exactOption }),
		area.locator(".select-list p.select-item-cont").filter({ hasText: exactOption })
	].map((items) => items.filter({ visible: true }));
	async function findOption() {
		for (const candidate of candidates) {
			const count = await candidate.count();
			if (count > 1) return null;
			if (count === 1) return candidate;
		}
	}
	const before = await findOption();
	if (before === null) return;
	if (!before) {
		if (await control.getAttribute("aria-expanded", { timeout }) === "true" || !active()) return;
		await control.click({ timeout });
	}
	const current = await read();
	const option = await findOption();
	if (current !== void 0 && categoryPlaceholder.test(current) && option && active()) await option.click({ timeout });
}
async function visibleTags(area) {
	return area.locator("svg.close").filter({ visible: true }).evaluateAll((nodes) => nodes.flatMap((node) => {
		const tag = node.parentElement?.textContent?.trim();
		return tag ? [tag] : [];
	}));
}
async function fillTags(frame, topics, timeout, active) {
	const matchingInput = "input[placeholder*=\"标签\"]:not([type=\"hidden\"]), input[aria-label=\"标签\"]:not([type=\"hidden\"])";
	const area = frame.locator(".tag-container").filter({
		has: frame.locator(matchingInput).filter({ visible: true }),
		visible: true
	});
	const field = area.locator(matchingInput).filter({ visible: true });
	if (!active() || await area.count() !== 1 || await field.count() !== 1) return;
	const existing = await visibleTags(area);
	const tags = topics.length ? topics : existing.length ? [] : [fallbackTag];
	if (!tags.length) return;
	const input = await field.elementHandle({ timeout });
	if (!input) return;
	const read = () => input.evaluate((node) => node instanceof HTMLInputElement && node.isConnected && !node.disabled && !node.readOnly && (node.type === "text" || node.type === "search") ? {
		value: node.value,
		maxLength: node.maxLength,
		supportsEnter: node.form === null && /回车|enter/iu.test(node.placeholder)
	} : void 0);
	const add = area.locator("button[type=\"button\"]").filter({
		hasText: /^\s*添加(?:标签)?\s*$/u,
		visible: true
	});
	try {
		for (const tag of tags) {
			if (!active()) return;
			const current = await visibleTags(area);
			if (current.includes(tag)) continue;
			if (!topics.length && current.length) return;
			const snapshot = await read();
			const addCount = await add.count();
			if (snapshot?.value !== "" || snapshot.maxLength >= 0 && tag.length > snapshot.maxLength || addCount > 1 || !snapshot.supportsEnter && addCount !== 1 || !active()) return;
			await input.fill(tag, { timeout });
			const filled = await read();
			if (filled?.value !== tag || !active()) return;
			if (addCount === 1) {
				if (await add.count() !== 1 || !active()) return;
				await add.click({ timeout });
			} else {
				if (!filled.supportsEnter) return;
				await input.press("Enter", { timeout });
			}
			if (!(await visibleTags(area)).includes(tag)) return;
		}
	} finally {
		await input.dispose();
	}
}
/** Apply optional defaults when the first-party controls are unambiguous and available.
* @param frame - Bilibili video editor that holds the prepared upload.
* @param topics - Owner-selected tags in their saved order.
* @param timeout - Existing editor action deadline.
* @param safe - Checks cancellation and the parent browser location before each write.
* @returns After attempting the category and tags. Native review remains required.
*/
async function applyBilibiliDefaults(frame, topics, timeout, safe) {
	const active = () => safe() && !frame.isDetached() && editorLocation(frame.url());
	if (!active()) return;
	try {
		await fillCategory(frame, timeout, active);
	} catch (error) {
		if (!(error instanceof Error)) throw error;
	}
	try {
		await fillTags(frame, topics, timeout, active);
	} catch (error) {
		if (!(error instanceof Error)) throw error;
	}
}
/** Select the original declaration only when authorized by the publication batch.
* @param page - The prepared first-party Bilibili editor.
* @param timeout - Existing editor action deadline.
* @param safe - Cancellation and ownership check before each native interaction.
* @returns After attempting the optional selection. The caller still checks the exact native settings.
*/
async function applyBilibiliOriginalDeclaration(page, timeout, safe) {
	if (!safe() || page.isClosed() || !editorLocation(page.url())) return;
	const candidates = [];
	for (const frame of page.frames().filter((value) => editorLocation(value.url()))) {
		const area = frame.locator(".statement-content").filter({ visible: true });
		const input = area.locator(".bcc-select input").filter({ visible: true });
		if (await input.count() === 1) candidates.push({
			frame,
			area,
			input
		});
		else if (await input.count() > 1) return;
	}
	if (candidates.length !== 1) return;
	const { frame, area, input } = candidates[0];
	const copyright = frame.getByRole("radio", { name: /^(?:原创|自制|转载)$/u }).filter({ visible: true });
	for (const radio of await copyright.all()) if (await radio.isChecked({ timeout })) return;
	const active = () => safe() && !page.isClosed() && editorLocation(page.url()) && !frame.isDetached() && editorLocation(frame.url());
	const value = (await input.inputValue({ timeout })).trim();
	if (!emptyDeclaration.test(value) || !active()) return;
	const semantic = area.getByRole("option", {
		name: "原创",
		exact: true
	}).filter({ visible: true });
	const styled = area.locator(".bcc-select-option, .bcc-option").filter({
		hasText: /^\s*原创\s*$/u,
		visible: true
	});
	if (await semantic.or(styled).count() === 0) {
		if (await input.getAttribute("aria-expanded", { timeout }) === "true" || !active()) return;
		await input.click({ timeout });
	}
	if (!active() || !emptyDeclaration.test((await input.inputValue({ timeout })).trim())) return;
	const roleCount = await semantic.count();
	const choice = roleCount === 1 ? semantic : roleCount === 0 && await styled.count() === 1 ? styled : void 0;
	if (choice && active()) await choice.click({ timeout });
}
//#endregion
//#region lib/types/publication-receipt.js
/** Durable click claims and first-party publication receipts for the owner profile. */
const uncertain$2 = {
	ok: false,
	state: "uncertain",
	reason: "receipt"
};
const priorAttempt = {
	ok: false,
	state: "uncertain",
	reason: "priorAttempt"
};
const cancelled = {
	ok: false,
	state: "blocked",
	reason: "offline"
};
const retryUnavailable = {
	ok: false,
	state: "blocked",
	reason: "retryUnavailable"
};
async function readRecord(path) {
	const info = await lstat(path).catch((error) => {
		if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
	});
	if (!info) return;
	if (!info.isFile() || info.size > 8192) return null;
	const value = editorialObject(await readFile(path, "utf8").then((text) => JSON.parse(text), () => null).catch(() => null));
	return value ? {
		value,
		fileTime: Math.floor(info.mtimeMs)
	} : null;
}
function refusal(path, record) {
	const { value, fileTime } = record;
	if (typeof value.fingerprint !== "string" || !/^(?:[a-z-]+:)?[a-f0-9]{64}$/.test(value.fingerprint) || !isPublicationRejectionCode(value.rejectionCode) || value.id !== void 0 || value.url !== void 0) return;
	const at = typeof value.rejectedAt === "number" && Number.isSafeInteger(value.rejectedAt) ? value.rejectedAt : fileTime;
	const legacyId = createHash("sha256").update(JSON.stringify([
		path,
		value.fingerprint,
		value.rejectionCode,
		fileTime
	])).digest("hex");
	const retryId = value.retryId ?? legacyId;
	if (isPublicationRetryId(retryId)) return {
		retryId,
		at,
		code: value.rejectionCode
	};
}
function priorRefusals(current, rejected) {
	const history = [];
	if (Array.isArray(current.value.refusals)) for (const item of current.value.refusals.slice(-23)) {
		const row = editorialObject(item);
		if (isPublicationRetryId(row?.retryId) && isPublicationRejectionCode(row?.code) && typeof row?.at === "number" && Number.isSafeInteger(row.at)) history.push({
			retryId: row.retryId,
			code: row.code,
			at: row.at
		});
	}
	history.push(rejected);
	return history;
}
async function writeRecord(path, value) {
	const temporary = `${path}.tmp`;
	await rm(temporary, { force: true });
	const file = await open(temporary, "wx", 384);
	try {
		await file.writeFile(JSON.stringify(value));
		await file.sync();
	} finally {
		await file.close();
	}
	await rename(temporary, path);
}
function validReceiptId(platform, value) {
	return platform === "bilibili" ? isBilibiliSubmissionId(value) : isAcceptedSubmissionId(platform, value);
}
function fingerprint(request) {
	if (request.platform === "juejin") {
		const content = JSON.stringify([
			request.draft.title,
			request.draft.body,
			request.options
		]);
		return "juejin:" + createHash("sha256").update(content).digest("hex");
	}
	if (request.platform === "x" && request.mediaAssets.length > 0) {
		const content = JSON.stringify([request.text, request.mediaAssets]);
		return "x-images:" + createHash("sha256").update(content).digest("hex");
	}
	if (request.platform === "jinritoutiao" || request.platform === "xiaohongshu" || request.platform === "douyin" || request.platform === "kuaishou" || request.platform === "shipinhao" || request.platform === "bilibili") {
		const topics = request.draft.topics;
		const content = JSON.stringify([
			request.draft.title,
			request.draft.body,
			request.draft.mediaAssets ?? [],
			...topics?.length ? [topics] : []
		]);
		return (request.platform === "jinritoutiao" ? "toutiao" : request.platform) + ":" + createHash("sha256").update(content).digest("hex");
	}
	const content = request.platform === "x" ? request.text : JSON.stringify([request.draft.title, request.draft.body]);
	return createHash("sha256").update(content).digest("hex");
}
/** Recover a prior click claim or a verified public link under the platform's lease.
* @param path - Attempt file in the owner's profile.
* @param request - Exact saved content and attempt identity.
* @returns Prior outcome, or undefined if no attempt has been claimed.
*/
async function readPublicationReceipt(path, request) {
	const record = await readRecord(path);
	if (record === void 0) return request.retryId === void 0 ? void 0 : retryUnavailable;
	if (record === null) return priorAttempt;
	const rejected = refusal(path, record);
	if (rejected) {
		if (request.retryId !== void 0) return request.retryId === rejected.retryId ? void 0 : retryUnavailable;
		return {
			ok: false,
			state: "rejected",
			code: rejected.code,
			retryId: rejected.retryId
		};
	}
	const entry = record.value;
	if (entry.fingerprint !== fingerprint(request)) return priorAttempt;
	if ("rejectionCode" in entry) return priorAttempt;
	if ("id" in entry) return validReceiptId(request.platform, entry.id) ? {
		ok: true,
		state: "accepted",
		id: entry.id
	} : priorAttempt;
	return request.platform !== "bilibili" && "url" in entry && isPlatformPostUrl(request.platform, entry.url) ? {
		ok: true,
		state: "submitted",
		url: entry.url
	} : priorAttempt;
}
/** Record a claim before clicking the platform's publish control once.
* @param path - New attempt file protected by the owner's platform lease.
* @param request - Exact content in the prepared browser page.
* @param signal - Cancellation before the click releases the claim.
* @param clickAndRead - Click the reviewed control and return evidence, or report a definite refusal before any click.
* @returns Verified receipt, a cancelled pre-click outcome, or an uncertain outcome that prevents another click.
*/
async function commitBrowserPublication(path, request, signal, clickAndRead) {
	if (signal.aborted) return cancelled;
	const hash = fingerprint(request);
	let previous;
	let base = { fingerprint: hash };
	if (request.retryId !== void 0) {
		const record = await readRecord(path);
		const rejected = record ? refusal(path, record) : void 0;
		if (!record || !rejected || rejected.retryId !== request.retryId) return retryUnavailable;
		previous = record;
		base = {
			fingerprint: hash,
			refusals: priorRefusals(record, rejected)
		};
		await writeRecord(path, base);
	} else {
		const claim = await open(path, "wx", 384);
		try {
			await claim.writeFile(JSON.stringify(base));
			await claim.sync();
		} finally {
			await claim.close();
		}
	}
	const release = async () => {
		if (previous) {
			const rejected = refusal(path, previous);
			await writeRecord(path, {
				...previous.value,
				retryId: rejected?.retryId,
				rejectedAt: rejected?.at
			});
		} else await rm(path, { force: true });
	};
	if (signal.aborted) {
		await release();
		return cancelled;
	}
	try {
		const outcome = await clickAndRead();
		if (typeof outcome === "object" && outcome.state === "not-attempted") {
			await release();
			return {
				ok: false,
				state: "blocked",
				reason: outcome.reason
			};
		}
		if (typeof outcome === "object" && outcome.state === "uncertain") return {
			ok: false,
			...outcome
		};
		if (typeof outcome === "object" && outcome.state === "rejected" && isPublicationRejectionCode(outcome.code)) {
			const retryId = randomBytes(32).toString("hex");
			await writeRecord(path, {
				...base,
				rejectionCode: outcome.code,
				retryId,
				rejectedAt: Date.now()
			});
			return {
				ok: false,
				state: "rejected",
				code: outcome.code,
				retryId
			};
		}
		const proof = typeof outcome === "object" && outcome.state === "accepted" && validReceiptId(request.platform, outcome.id) ? { id: outcome.id } : request.platform !== "bilibili" && !acceptsSubmissionId(request.platform) && isPlatformPostUrl(request.platform, outcome) ? { url: outcome } : void 0;
		if (!proof) return uncertain$2;
		await writeRecord(path, {
			...base,
			...proof
		});
		return proof.id === void 0 ? {
			ok: true,
			state: "submitted",
			url: proof.url
		} : {
			ok: true,
			state: "accepted",
			id: proof.id
		};
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return uncertain$2;
	}
}
//#endregion
//#region lib/types/bilibili-handoff.js
const origin$3 = "https://member.bilibili.com";
const uploadPath = /^\/platform\/upload\/video(?:\/|$)/;
function editorUrl$1(value) {
	const url = new URL(value);
	return url.origin === origin$3 && uploadPath.test(url.pathname) && url.searchParams.get("type") !== "edit" && !url.searchParams.has("bvid") && !url.searchParams.has("aid");
}
function submitRequest(request) {
	if (request.method() !== "POST" || request.serviceWorker() !== null) return false;
	const target = new URL(request.url());
	if (target.origin !== origin$3 || !/^\/x\/vu\/web\/add(?:\/v3)?$/.test(target.pathname)) return false;
	try {
		return editorUrl$1(request.frame().url());
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return false;
	}
}
function normalize(text) {
	return text.replace(/\r\n?/g, "\n").trim();
}
function submittedDraft(request, draft, tags, batch = false) {
	if (!submitRequest(request)) return false;
	try {
		const fields = editorialObject(request.postDataJSON());
		const desc = fields?.desc ?? "";
		const submittedTags = typeof fields?.tag === "string" ? fields.tag.split(",").map((tag) => tag.trim()).sort() : void 0;
		return fields?.title === draft.title && typeof desc === "string" && normalize(desc) === normalize(draft.body) && Array.isArray(fields.videos) && fields.videos.length === 1 && (!batch || fields.copyright === 1 || fields.copyright === "1") && (tags === void 0 || JSON.stringify(submittedTags) === JSON.stringify([...tags].sort()));
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return false;
	}
}
function receiptId(payload) {
	const data = editorialObject(payload.data);
	if (isBilibiliSubmissionId(data?.bvid)) return data.bvid;
	const aid = typeof data?.aid === "string" || Number.isSafeInteger(data?.aid) ? "av" + String(data?.aid) : void 0;
	if (isBilibiliSubmissionId(aid)) return aid;
}
async function readReview(page, draft, requireEnabled = true, batch = false) {
	if (page.isClosed() || !editorUrl$1(page.url())) return;
	const matches = [];
	for (const frame of page.frames().filter((item) => editorUrl$1(item.url()))) {
		const button = frame.getByRole("button", {
			name: "立即投稿",
			exact: true
		}).filter({ visible: true }).or(frame.locator("button, [role=\"button\"], .submit-btn").filter({
			hasText: /^\s*立即投稿\s*$/,
			visible: true
		}));
		if (await button.count() !== 1) continue;
		const review = await frame.locator("body").evaluate((body, batch) => {
			const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible";
			const single = (selector) => {
				const items = [...body.querySelectorAll(selector)].filter(visible);
				return items.length === 1 ? items[0] : void 0;
			};
			const titleField = single("input[placeholder=\"请输入稿件标题\"], input[placeholder*=\"标题\"]");
			const title = titleField instanceof HTMLInputElement ? titleField.value.trim() : "";
			const desc = single(".ql-editor[contenteditable=\"true\"], textarea[placeholder*=\"简介\"], [contenteditable=\"true\"][data-placeholder*=\"简介\"]");
			const description = desc instanceof HTMLTextAreaElement ? desc.value : desc instanceof HTMLElement ? desc.innerText : void 0;
			const category = single(".video-human-type .select-controller p.select-item-cont")?.textContent?.trim() ?? single(".video-human-type .select-controller")?.textContent?.trim();
			const statement = [...body.querySelectorAll(".statement-content .bcc-select input")].filter(visible).map((input) => input.value.trim()).filter(Boolean);
			const tags = [...body.querySelectorAll(".tag-container svg.close")].filter(visible).map((button) => button.parentElement?.textContent?.trim()).filter(Boolean);
			let declaration = statement.join(" / ");
			if (batch && /^(?:原创|自制|请选择(?:创作声明)?|创作声明)?$/u.test(declaration)) {
				const labels = [...body.querySelectorAll("input[type=\"radio\"]:checked, [role=\"radio\"][aria-checked=\"true\"]")].flatMap((node) => {
					if (node instanceof HTMLInputElement && node.labels) {
						if (node.closest("[role=\"radio\"][aria-checked=\"true\"]")) return [];
						const names = [...node.labels].filter(visible).map((label) => label.textContent?.trim());
						if (names.length) return names;
					}
					return visible(node) ? [node.getAttribute("aria-label")?.trim() ?? node.textContent?.trim()] : [];
				});
				const original = labels.filter((label) => label === "自制" || label === "原创").length === 1;
				if (labels.some((label) => label === "转载")) declaration = "转载";
				else if (original || declaration === "原创" || declaration === "自制") declaration = "原创";
			}
			return {
				title,
				description,
				category,
				declaration,
				tags
			};
		}, batch);
		const settings = readBilibiliReview(review);
		if (settings && !/^(?:请?选择|分区)/.test(settings.category) && !/^(?:请选择|创作声明)$/.test(settings.declaration) && review.title === draft.title && typeof review.description === "string" && normalize(review.description) === normalize(draft.body) && (!requireEnabled || await button.isEnabled())) matches.push({
			settings,
			button
		});
	}
	if (!page.isClosed() && editorUrl$1(page.url()) && matches.length === 1) return matches[0];
}
/** Read the settings chosen by the owner in the first-party browser.
* @param page - Editor previously prepared for this stored draft.
* @param draft - Approved content in the local publish center.
* @returns Current category, declaration, and tags, or undefined for incomplete or changed content.
*/
async function inspectBilibiliReview(page, draft) {
	return (await readReview(page, draft))?.settings;
}
/** Read the approved settings and wait for an uploaded video to become actionable.
* @param page - Prepared first-party Bilibili editor.
* @param draft - Saved text and video selected by the user.
* @param approved - Category, declaration, and tags authorized in the batch.
* @param timeout - Creator-upload deadline for the native release control.
* @param signal - Cancels admission to the next stage.
* @returns Exact native settings after the release control passes its actionability check.
*/
async function inspectBilibiliBatchReview(page, draft, approved, timeout, signal) {
	const review = await readReview(page, draft, false, true);
	if (!review || !sameBilibiliSettings(approved, review.settings) || signal.aborted) return;
	await review.button.click({
		trial: true,
		timeout
	});
	if (signal.aborted) return;
	const current = await readReview(page, draft, true, true);
	if (current && sameBilibiliSettings(approved, current.settings)) return current.settings;
}
async function hasDefaultCover(dialog) {
	if (await dialog.count() !== 1) return false;
	return dialog.evaluate((node) => {
		const images = [...node.querySelectorAll("img")].filter((image) => {
			if (!image.complete || image.naturalWidth < 120 || image.naturalHeight < 60 || !image.getClientRects().length || getComputedStyle(image).visibility !== "visible") return false;
			const source = new URL(image.currentSrc || image.src, document.baseURI);
			if (source.protocol === "blob:") return source.origin === location.origin;
			return source.protocol === "https:" && /(?:^|\.)hdslb\.com$/u.test(source.hostname) && source.pathname.startsWith("/bfs/archive/");
		});
		if (images.length === 1) return true;
		return images.filter((image) => image.closest("[aria-selected=\"true\"], [aria-checked=\"true\"]")).length === 1;
	});
}
/** Identify the first official Bilibili form control requiring owner attention.
* @param page - Prepared composer in the creator browser.
* @param draft - Saved text and attachment from the reviewed workbench revision.
* @param approved - Approved batch settings when exact values were selected.
* @returns A typed reason derived from the current official form.
*/
async function bilibiliReviewProblem(page, draft, approved) {
	if (page.isClosed()) return "offline";
	if (!editorUrl$1(page.url())) return "composer";
	if (await page.getByRole("dialog").or(page.locator(".bcc-dialog")).filter({
		hasText: /封面制作|确认封面/,
		visible: true
	}).count() > 0) return "bilibiliCover";
	const native = await readReview(page, draft, false, approved !== void 0);
	if (native) {
		if (approved && native.settings.category !== approved.category) return "bilibiliCategory";
		if (approved && native.settings.declaration !== approved.declaration) return "bilibiliDeclaration";
		if (approved && !sameBilibiliSettings(native.settings, approved)) return "bilibiliTags";
		return "releaseControl";
	}
	for (const frame of page.frames().filter((item) => editorUrl$1(item.url()))) {
		const category = frame.locator(".video-human-type .select-controller").filter({ visible: true });
		if (await category.count() !== 1) continue;
		const visibleText = (locator) => locator.evaluateAll((nodes) => nodes.map((node) => node.textContent ?? "").join(" "));
		const selected = (await visibleText(category)).trim();
		if (!selected || /^(?:请?选择|分区)/.test(selected)) return "bilibiliCategory";
		const value = await frame.locator(".statement-content .bcc-select input").filter({ visible: true }).evaluateAll((nodes) => nodes.map((node) => node instanceof HTMLInputElement ? node.value.trim() : "").join(""));
		const checked = frame.locator("input[type=\"radio\"]:checked, [role=\"radio\"][aria-checked=\"true\"]");
		if ((!value || /^(?:请选择|创作声明)$/.test(value)) && (!approved || await checked.count() === 0)) return "bilibiliDeclaration";
		const count = await frame.locator(".tag-container svg.close").filter({ visible: true }).count();
		if (count < 1 || count > 10 || approved && count !== approved.tags.length) return "bilibiliTags";
		return "editorContent";
	}
	return "mediaProcessing";
}
/** Submit the prepared Bilibili editor once after a matching workbench confirmation.
* @param page - Dedicated official editor that shows the reviewed fields.
* @param path - Durable attempt file under the browser profile lease.
* @param draft - Exact saved title, body, and library video held by the handoff.
* @param approved - Values shown when the owner confirmed submission.
* @param timeout - Deadline for the official controls and receipt.
* @param signal - Cancellation before the click.
* @param batch - Require proof of a generated cover before accepting an additional native cover prompt.
* @param retryId - The rejected generation the owner explicitly approved replacing, when retrying.
* @returns Accepted receipt, blocked action, or a guarded uncertain outcome.
*/
async function submitBilibiliReview(page, path, draft, approved, timeout, signal, batch = false, retryId) {
	return commitBrowserPublication(path, {
		platform: "bilibili",
		draft,
		...retryId && { retryId }
	}, signal, async () => {
		const same = (review) => !!review && sameBilibiliSettings(approved, review.settings);
		const review = await readReview(page, draft, true, batch).catch((error) => {
			if (!(error instanceof Error)) throw error;
		});
		if (!same(review)) return {
			state: "not-attempted",
			reason: await bilibiliReviewProblem(page, draft, approved).catch(() => "editorSettings")
		};
		try {
			await review.button.click({
				trial: true,
				timeout
			});
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			return {
				state: "not-attempted",
				reason: "releaseControl"
			};
		}
		const current = await readReview(page, draft, true, batch).catch((error) => {
			if (!(error instanceof Error)) throw error;
		});
		if (!same(current)) return {
			state: "not-attempted",
			reason: await bilibiliReviewProblem(page, draft, approved).catch(() => "editorSettings")
		};
		if (signal.aborted) return {
			state: "not-attempted",
			reason: "offline"
		};
		let requestStarted = false;
		const onRequest = (request) => {
			if (submitRequest(request)) requestStarted = true;
		};
		page.on("request", onRequest);
		try {
			const response = page.waitForResponse((value) => submittedDraft(value.request(), draft, approved.tags, batch), { timeout }).catch(() => void 0);
			await current.button.click({ timeout });
			if (!requestStarted) {
				const dialog = page.getByRole("dialog").or(page.locator(".bcc-dialog")).filter({
					hasText: /封面制作|确认封面/,
					visible: true
				});
				const confirm = dialog.getByRole("button", {
					name: "确定",
					exact: true
				}).filter({ visible: true });
				const shown = confirm.first().waitFor({
					state: "visible",
					timeout: Math.min(5e3, timeout)
				}).then(() => true, () => false);
				if (await Promise.race([shown, response.then(() => false)]) && editorUrl$1(page.url()) && !signal.aborted && await confirm.count() === 1 && !requestStarted) {
					if (batch) {
						const current = await readReview(page, draft, false, true);
						const cover = await hasDefaultCover(dialog);
						if ((!same(current) || !cover) && !requestStarted) return {
							state: "not-attempted",
							reason: cover ? "editorSettings" : "bilibiliCover"
						};
					}
					if (!signal.aborted && editorUrl$1(page.url()) && !requestStarted) await confirm.click({ timeout });
				}
			}
			const received = await response;
			const payload = received?.ok() ? editorialObject(await received.json()) : void 0;
			if (isPublicationRejectionCode(payload?.code)) return {
				state: "rejected",
				code: payload.code
			};
			const id = payload?.code === 0 ? receiptId(payload) : void 0;
			if (id) return {
				state: "accepted",
				id
			};
		} finally {
			page.off("request", onRequest);
		}
	});
}
/** Attach a receipt observer to the submitted draft's creator tab.
* @param page - Prepared first-party Bilibili editor.
* @param draft - Title and description written by the workbench for this handoff.
* @param lifetime - Plugin shutdown signal.
* @param done - Report a matching accepted upload or the editor result.
*/
function watchBilibiliSubmission(page, draft, lifetime, done) {
	if (lifetime.aborted) return;
	if (page.isClosed() || !editorUrl$1(page.url())) {
		done("closed");
		return;
	}
	const pending = /* @__PURE__ */ new Set();
	let active = true;
	let left = false;
	function cleanup() {
		active = false;
		lifetime.removeEventListener("abort", cleanup);
		page.off("request", onRequest);
		page.off("response", onResponse);
		page.off("requestfailed", settle);
		page.off("framenavigated", onFrame);
		page.off("close", onClose);
		pending.clear();
	}
	function onClose() {
		left = true;
		if (!active || pending.size) return;
		cleanup();
		done("closed");
	}
	function onFrame(frame) {
		if (frame === page.mainFrame() && !editorUrl$1(frame.url())) onClose();
	}
	function onRequest(request) {
		if (!left && submittedDraft(request, draft)) pending.add(request);
	}
	function settle(request) {
		pending.delete(request);
		if (left) onClose();
	}
	function onResponse(response) {
		const request = response.request();
		if (!pending.has(request)) return;
		(async () => {
			try {
				const payload = response.ok() ? editorialObject(await response.json()) : void 0;
				if (!active || !payload || typeof payload.code !== "number") return;
				if (payload.code !== 0) {
					done("rejected");
					return;
				}
				const id = receiptId(payload);
				if (id) {
					cleanup();
					done({ id });
				}
			} catch (error) {
				if (!(error instanceof Error)) throw error;
			} finally {
				settle(request);
			}
		})();
	}
	lifetime.addEventListener("abort", cleanup, { once: true });
	page.on("request", onRequest);
	page.on("response", onResponse);
	page.on("requestfailed", settle);
	page.on("framenavigated", onFrame);
	page.on("close", onClose);
}
//#endregion
//#region lib/types/douyin-verification.js
function officialComposer(page) {
	if (page.isClosed()) return false;
	const url = new URL(page.url());
	return url.origin === "https://creator.douyin.com" && /^\/creator-micro\/content\/(?:upload|post\/video)\/?$/u.test(url.pathname);
}
function dialogFor(page) {
	return page.locator("[role=\"dialog\"], [class*=\"semi-modal-content\"], [class*=\"second_verify_panel\"], [class*=\"second-verify-panel\"], [class*=\"second_verify_mask\"], [class*=\"second-verify-mask\"], [class*=\"uc_verification_component\"], [data-e2e=\"verification-dialog\"], [data-testid=\"verification-dialog\"]").filter({ hasText: /身份验证|接收短信验证码|短信验证|选择验证方式|短信已发送|验证并登录|手机刷脸/ }).filter({ visible: true });
}
/** Detect an official verification dialog without inspecting its inputs.
* @param page - Visible official creator tab.
* @returns Whether Douyin is waiting for the user to complete account verification.
*/
async function hasDouyinVerification(page) {
	if (page.isClosed() || new URL(page.url()).origin !== "https://creator.douyin.com") return false;
	return await dialogFor(page).count() > 0;
}
function smsControls(page) {
	const sms = dialogFor(page).filter({ hasText: /短信|验证码已发送/u });
	return {
		send: sms.getByRole("button", { name: /^(?:获取验证码|发送验证码|重新发送(?:验证码)?)$/u }).filter({ visible: true }),
		input: sms.locator("input[autocomplete=\"one-time-code\"], input[placeholder*=\"验证码\"], input[aria-label*=\"验证码\"], input[maxlength=\"6\"][inputmode=\"numeric\"], input[maxlength=\"6\"][type=\"tel\"]").filter({ visible: true }),
		confirm: sms.getByRole("button", { name: /^(?:验证|确认验证|验证并继续|验证并发布|验证并登录|确认|确定|提交)$/u }).filter({ visible: true })
	};
}
/** Read capabilities of the native SMS dialog without reading any code or phone number.
* @param page - The tab already waiting after the approved post click.
* @param id - Ephemeral identity generated for this particular verification.
* @returns Supported controls, if the original tab still has an SMS dialog.
*/
async function readDouyinSmsPrompt(page, id) {
	if (!officialComposer(page)) return;
	const { send, input, confirm } = smsControls(page);
	const canSend = await send.count() === 1 && await send.isEnabled();
	const canConfirm = await input.count() === 1 && await input.isEditable() && await confirm.count() === 1;
	if (officialComposer(page) && (canSend || canConfirm)) return {
		id,
		canSend,
		canConfirm
	};
}
/** Operate only the currently visible SMS controls on the original Douyin tab.
* @param page - Tab already waiting for verification after the owner-confirmed post click.
* @param action - Explicit request to send or enter an owner-provided one-time code.
* @param timeout - Maximum time to wait for each known native control.
* @param active - Checks the current challenge and request lifetimes.
* @returns Whether the selected native control was clicked.
*/
async function actOnDouyinSms(page, action, timeout, active) {
	const current = () => active() && officialComposer(page);
	if (!current()) return false;
	const { send, input, confirm } = smsControls(page);
	if (action.operation === "send") {
		if (await send.count() !== 1 || !current()) return false;
		const button = await send.elementHandle({ timeout });
		if (!button) return false;
		try {
			if (!await button.isEnabled() || !current()) return false;
			await button.click({ timeout });
			return true;
		} finally {
			await button.dispose();
		}
	}
	if (!/^\d{4,6}$/u.test(action.code) || await input.count() !== 1 || await confirm.count() !== 1 || !current()) return false;
	const field = await input.elementHandle({ timeout });
	if (!field) return false;
	try {
		if (!await field.isEditable() || !current()) return false;
		await field.fill(action.code, { timeout });
		if (!current() || !await field.evaluate((element) => element.isConnected) || await confirm.count() !== 1) return false;
		const button = await confirm.elementHandle({ timeout });
		if (!button) return false;
		try {
			if (!current() || !await field.evaluate((element) => element.isConnected) || !current()) return false;
			await button.click({ timeout });
			return true;
		} finally {
			await button.dispose();
		}
	} finally {
		await field.dispose();
	}
}
//#endregion
//#region lib/types/composer-fields.js
/** Fill a field and check its rendered value without overwriting a restored draft.
* @param frame - Matched editor frame.
* @param selector - Supported official control selectors.
* @param value - Approved text. Empty text leaves the field open for review.
* @param permitted - Existing values safe to replace, such as a filename-derived title.
* @param timeout - Limit for the field operation.
* @param safe - Revalidates the editor location and cancellation immediately before writing.
* @param beforeWrite - Optional owner workflow check before the first field mutation.
* @returns Whether the approved value is present or no text was supplied.
*/
async function fillComposerField(frame, selector, value, permitted, timeout, safe, beforeWrite) {
	if (!value) return true;
	const input = frame.locator(selector).filter({ visible: true });
	await input.first().waitFor({
		state: "visible",
		timeout
	});
	if (!safe() || await input.count() !== 1) return false;
	const element = await input.elementHandle({ timeout });
	if (!element) return false;
	const read = () => element.evaluate((node) => node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ? node.value.trim() : node instanceof HTMLElement ? node.innerText.trim() : "");
	try {
		const old = await read();
		if (!safe()) return false;
		if (old === value) return true;
		if (!permitted.includes(old) || beforeWrite?.() === false) return false;
		await element.fill(value, { timeout });
		return await read() === value;
	} finally {
		await element.dispose();
	}
}
//#endregion
//#region lib/types/composer-file.js
/** Input accepted by the platform composer's local browser and its legacy multipart editor. */
/** Select the Playwright input that preserves native disk-backed video reads.
* @param file - Host-authorized media selected for a single file input.
* @returns Local browser path or legacy byte payload.
*/
function composerFileInput(file) {
	return "path" in file ? file.path : file;
}
//#endregion
//#region lib/types/native-publication-topics.js
/** Bind owner-selected topics through an official composer’s suggestions. */
const suggestions = {
	xiaohongshu: "#creator-editor-topic-container .item",
	jinritoutiao: ".forum-list-item-text"
};
function escapePattern(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
/** Add topics with a unique exact suggestion from the current editor.
* @param page - Official page that owns the editor.
* @param editor - The single page-owned editable body.
* @param platform - Native topic-picker variant.
* @param topics - Ordered reviewed names.
* @param timeout - Deadline for each official control.
* @param active - Checks the current official location and cancellation.
* @returns Whether each topic was bound or preserved as approved plain text on Xiaohongshu.
*/
async function bindPublicationTopics(page, editor, platform, topics, timeout, active) {
	if (!topics.length) return true;
	if (!active() || await editor.count() !== 1) return false;
	const field = await editor.elementHandle({ timeout });
	if (!field) return false;
	try {
		for (const topic of topics) {
			if (!active()) return false;
			if (!await field.evaluate((node) => {
				if (!(node instanceof HTMLElement) || !node.isConnected || !node.isContentEditable) return false;
				node.focus();
				const selection = node.ownerDocument.getSelection();
				if (!selection) return false;
				const range = node.ownerDocument.createRange();
				range.selectNodeContents(node);
				range.collapse(false);
				selection.removeAllRanges();
				selection.addRange(range);
				return true;
			}) || !active()) return false;
			await page.keyboard.insertText(" ");
			await page.keyboard.type("#");
			if (!active()) return false;
			await page.keyboard.type(topic);
			const label = new RegExp("^\\s*#?\\s*" + escapePattern(topic) + "\\s*#?\\s*$", "u");
			const menu = page.locator(suggestions[platform]).filter({ visible: true });
			const choice = menu.filter({ hasText: label }).or(menu.filter({ has: page.getByText(label) }));
			try {
				await choice.first().waitFor({
					state: "visible",
					timeout: platform === "xiaohongshu" ? Math.min(timeout, 2e3) : timeout
				});
			} catch (error) {
				if (platform !== "xiaohongshu" || !(error instanceof errors.TimeoutError)) throw error;
			}
			if (!active()) return false;
			if (await choice.count() === 1) await choice.click({ timeout });
			else if (platform === "xiaohongshu") {
				if (!await field.evaluate((node) => node.isConnected && document.activeElement === node) || !active()) return false;
				await page.keyboard.insertText(" ");
			} else return false;
			if (platform === "jinritoutiao") {
				if (await editor.locator("a.tteditor-forum").filter({ hasText: label }).count() !== 1) return false;
			}
		}
		return active();
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return false;
	} finally {
		await field.dispose();
	}
}
/** Compare the note with the reviewed description and its ordered topics or plain hashtags.
* @param value - Editor text or first-party note description.
* @param body - Reviewed body before binding any topics.
* @param topics - Names chosen through the creator site.
* @returns Whether the reviewed body and every appended topic are present.
*/
function matchesXiaohongshuTopics(value, body, topics) {
	let remaining = value.trimEnd();
	for (let index = topics.length - 1; index >= 0; index--) {
		const topic = topics[index];
		const suffix = [
			"#" + topic + "[话题]#",
			"#" + topic + "#",
			"#" + topic
		].find((part) => remaining.endsWith(part));
		if (suffix === void 0) return false;
		remaining = remaining.slice(0, -suffix.length).trimEnd();
	}
	return remaining === body.trimEnd();
}
//#endregion
//#region lib/types/media-composer.js
const rules = {
	xiaohongshu: {
		paths: /^\/publish\/publish\/?$/,
		input: "input.upload-input[type=\"file\"], div.upload-content input[type=\"file\"]",
		title: "div.d-input input[placeholder*=\"标题\"], input[placeholder*=\"标题\"]",
		body: "div.ql-editor[contenteditable=\"true\"], div.editor-container [contenteditable=\"true\"]"
	},
	douyin: {
		paths: /^\/creator-micro\/content\/(?:upload|post\/video)\/?$/,
		input: "div[class*=\"drag-upload\"] input[type=\"file\"]",
		title: "input[placeholder*=\"作品标题\"]",
		body: "div[data-placeholder*=\"作品简介\"][contenteditable=\"true\"], div.editor-kit-container[contenteditable=\"true\"]"
	},
	kuaishou: {
		paths: /^\/article\/publish\/(?:video|edit|image|photo)(?:\/|$)/,
		input: "input[type=\"file\"]",
		body: "textarea[placeholder*=\"描述\"], input[placeholder*=\"描述\"], [contenteditable=\"true\"][data-placeholder*=\"描述\"], [class*=\"_description\"][contenteditable=\"true\"], textarea[class*=\"desc\" i]"
	},
	bilibili: {
		paths: /^\/platform\/upload\/video(?:\/|$)/,
		input: ".upload-wrp input[type=\"file\"][accept*=\"mp4\" i]",
		title: "input[placeholder*=\"标题\"], textarea[placeholder*=\"标题\"]",
		body: ".ql-editor[contenteditable=\"true\"], textarea[placeholder*=\"简介\"], [contenteditable=\"true\"][data-placeholder*=\"简介\"]"
	},
	shipinhao: {
		paths: /^\/(?:(?:platform(?:\/post\/(?:list|create))?|micro\/content\/post\/create)\/?)?$/,
		input: "input[type=\"file\"]",
		body: "div.input-editor[contenteditable=\"true\"], div.input-editor [contenteditable=\"true\"]"
	}
};
/** Check a browser file input's accept list against one library file.
* @param accept - Input's comma-separated media ranges and extensions.
* @param file - Selected file and its verified media type.
* @returns Whether the input accepts this file type.
*/
function acceptsFile(accept, file) {
	if (!accept) return true;
	const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
	const group = file.mimeType.split("/")[0] + "/*";
	return accept.split(",").some((raw) => {
		const item = raw.trim().toLowerCase();
		return item === file.mimeType || item === group || item === extension || item === "*" + extension;
	});
}
async function selectFile(frame, selector, file, previousName, timeout, safe) {
	const preferred = frame.locator(selector);
	const fallback = frame.locator("input[type=\"file\"][accept]");
	await preferred.or(fallback).first().waitFor({
		state: "attached",
		timeout
	});
	const allowed = async (query, requireFormat) => {
		return (await query.evaluateAll((nodes) => nodes.map((node) => node instanceof HTMLInputElement ? node.accept : ""))).flatMap((accept, index) => (!requireFormat || accept.trim()) && acceptsFile(accept, file) ? [index] : []);
	};
	const primary = await allowed(preferred, false);
	const input = primary.length ? preferred : fallback;
	const indexes = primary.length ? primary : await allowed(fallback, true);
	if (!safe() || indexes.length !== 1) return false;
	const element = await input.nth(indexes[0]).elementHandle({ timeout });
	if (!element) return false;
	try {
		if (!await element.evaluate((node, previous) => node instanceof HTMLInputElement && !node.disabled && node.files !== null && (node.files.length === 0 || node.files.length === 1 && node.files[0]?.name === previous), previousName)) return false;
		if (!safe()) return false;
		await element.setInputFiles(composerFileInput(file), { timeout });
		return true;
	} finally {
		await element.dispose();
	}
}
async function uniqueTrigger(semantic, styled, timeout) {
	const native = semantic.filter({ visible: true });
	const fallback = styled.filter({ visible: true });
	await native.or(fallback).first().waitFor({
		state: "visible",
		timeout
	});
	const count = await native.count();
	if (count === 1) return native;
	if (count === 0 && await fallback.count() === 1) return fallback;
}
async function mode(page, platform, video, timeout, safe) {
	if (platform === "shipinhao") {
		const inVideo = (url) => url.origin === "https://channels.weixin.qq.com" && /^\/(?:platform\/post\/create|micro\/content\/post\/create)\/?$/.test(url.pathname);
		if (inVideo(new URL(page.url()))) return safe();
		const launch = await uniqueTrigger(page.getByRole("button", {
			name: "发表视频",
			exact: true
		}).or(page.getByRole("link", {
			name: "发表视频",
			exact: true
		})), page.locator(".weui-desktop-btn, [class*=\"publish\"]").filter({ hasText: /^\s*发表视频\s*$/ }), timeout);
		const at = new URL(page.url());
		if (!launch || !safe() || !/^\/(?:platform(?:\/post\/list)?\/?)?$/.test(at.pathname)) return false;
		await launch.click({ timeout });
		await page.waitForURL(inVideo, { timeout });
		return safe() && inVideo(new URL(page.url()));
	}
	if (platform === "kuaishou" && !video) {
		const tab = await uniqueTrigger(page.getByRole("tab", {
			name: "上传图文",
			exact: true
		}), page.locator(".ant-tabs-tab-btn").filter({ hasText: /^\s*上传图文\s*$/ }), timeout);
		if (!tab || !safe()) return false;
		await tab.click({ timeout });
		return safe();
	}
	if (platform !== "xiaohongshu" && platform !== "douyin") return true;
	const label = platform === "xiaohongshu" ? video ? "上传视频" : "上传图文" : "发布视频";
	const styled = page.locator(platform === "xiaohongshu" ? "div.creator-tab" : "div[class*=\"tab-item\"]").filter({ hasText: new RegExp("^\\s*" + label + "\\s*$") });
	const tab = await uniqueTrigger(page.getByRole("tab", {
		name: label,
		exact: true
	}), styled, timeout);
	if (!tab || !safe()) return false;
	await tab.click({ timeout });
	return safe();
}
const kuaishouImages = "[class*=\"preview-cover\"], [class*=\"preview-cover\"] img, [class*=\"_edit\"] img[src*=\"ssrcdn\"]";
function visibleKuaishouImage(selector) {
	if (location.origin !== "https://cp.kuaishou.com" || !location.pathname.startsWith("/article/publish/")) return;
	const previews = /* @__PURE__ */ new Set();
	for (const node of Array.from(document.querySelectorAll(selector))) {
		if (!node.getClientRects().length || getComputedStyle(node).visibility !== "visible") continue;
		let source;
		if (node instanceof HTMLImageElement) {
			if (node.complete && node.naturalWidth > 0) source = node.currentSrc || node.src;
		} else source = /^url\("([^"\n]+)"\)$/.exec(getComputedStyle(node).backgroundImage)?.[1];
		if (!source) continue;
		const url = new URL(source, document.baseURI);
		if (url.protocol === "https:" && /(?:^|\.)(?:ssrcdn\.com|kwaicdn\.com|kwimgs\.com|yximgs\.com|kuaishou\.com)$/.test(url.hostname)) previews.add(url.href);
	}
	if (previews.size === 1) return previews.values().next().value;
}
/** Read the single uploaded Kuaishou image from its visible native preview.
* @param page - Kuaishou graphic composer tab.
* @returns The current uploaded preview, or undefined if it is absent, local-only, or ambiguous.
*/
async function reviewedKuaishouImage(page) {
	return page.evaluate(visibleKuaishouImage, kuaishouImages);
}
async function selectKuaishouImage(page, file, timeout, safe) {
	if (!safe() || await reviewedKuaishouImage(page) !== void 0) return false;
	const trigger = await uniqueTrigger(page.getByRole("button", {
		name: "上传图片",
		exact: true
	}), page.getByText("上传图片", { exact: true }), timeout);
	if (!trigger || !safe()) return false;
	const [selected, clicked] = await Promise.allSettled([page.waitForEvent("filechooser", { timeout }), trigger.click({ timeout })]);
	if (selected.status !== "fulfilled" || clicked.status !== "fulfilled" || !safe()) return false;
	const input = selected.value.element();
	try {
		const format = await input.evaluate((node) => node instanceof HTMLInputElement && node.type === "file" && !node.disabled && node.files?.length === 0 ? node.accept : void 0);
		if (format === void 0 || await input.ownerFrame() !== page.mainFrame() || !acceptsFile(format, file) || !safe()) return false;
		await selected.value.setFiles(composerFileInput(file), { timeout });
		return true;
	} finally {
		await input.dispose();
	}
}
function channelsFrame(frame) {
	return /^https:\/\/channels\.weixin\.qq\.com\/micro\/content\/post\/create(?:\/|\?|$)/.test(frame.url());
}
function channelsEditors(page) {
	const frames = page.frames().filter(channelsFrame);
	return frames.length ? frames : [page.mainFrame()];
}
/** Use the same caption in transfer, preflight, and readback.
* @param draft - Reviewed title and description.
* @returns The text written to a creator editor's single caption field.
*/
function mediaCaption(draft) {
	return [draft.title, draft.body].filter(Boolean).join("\n\n");
}
/** Find the exact ready release control and approved caption in a platform editor.
* @param page - Tab prepared with one reviewed video or graphic.
* @param platform - The official editor selected by the sender.
* @param target - The editor navigation target for this operation.
* @param draft - Review-approved title and body.
* @param timeout - Deadline for the native button to become actionable.
* @returns A current first-party button with verified caption, or undefined if manual review is needed.
*/
async function reviewedCreatorControl(page, platform, target, draft, timeout) {
	const origin = new URL(target).origin;
	const allowed = () => {
		const at = new URL(page.url());
		return at.origin === origin && (platform === "shipinhao" ? /^\/platform\/post\/create\/?$/.test(at.pathname) : rules.kuaishou.paths.test(at.pathname));
	};
	if (!allowed()) return;
	const frames = platform === "shipinhao" ? channelsEditors(page) : [page.mainFrame()];
	const frame = frames.length === 1 ? frames[0] : void 0;
	if (!frame) return;
	const field = frame.locator(rules[platform].body).filter({ visible: true });
	const native = frame.getByRole("button", {
		name: platform === "shipinhao" ? "发表" : "发布",
		exact: true
	}).filter({ visible: true });
	const sectionButton = native.and(frame.locator("[class*=\"_edit-section-btns\"] button"));
	const button = platform === "kuaishou" && await sectionButton.count() === 1 ? sectionButton : native;
	await button.first().waitFor({
		state: "visible",
		timeout
	});
	if (!allowed() || frame.isDetached() || await field.count() !== 1 || await button.count() !== 1) return;
	const caption = await field.evaluate((node) => node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ? node.value : node instanceof HTMLElement ? node.innerText : "");
	const normalized = (value) => value.replace(/\s+/g, " ").trim();
	if (normalized(caption) !== normalized(mediaCaption(draft))) return;
	await button.click({
		trial: true,
		timeout
	});
	if (allowed() && !frame.isDetached() && new URL(frame.url()).origin === origin && await button.count() === 1) return button;
}
function editorUrl(url, platform, origin) {
	if (!url.startsWith("https://")) return false;
	const current = new URL(url);
	return current.origin === origin && rules[platform].paths.test(current.pathname);
}
/** Recheck the approved text on the same creator editor immediately before submission.
* @param page - Tab prepared with the saved draft.
* @param platform - Creator editor with separate title and description fields.
* @param expected - Original first-party composer URL.
* @param draft - Approved title and description.
* @returns Whether both unique fields still show the approved text.
*/
async function matchesDomesticComposer(page, platform, expected, draft) {
	const origin = new URL(expected).origin;
	if (!editorUrl(page.url(), platform, origin)) return false;
	const config = rules[platform];
	if (!config.title) return false;
	const read = (selector) => page.locator(selector).filter({ visible: true }).evaluateAll((nodes) => {
		if (nodes.length !== 1) return null;
		const [node] = nodes;
		return node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ? node.value.trim() : node instanceof HTMLElement ? node.innerText.trim() : null;
	});
	const [title, body] = await Promise.all([read(config.title), read(config.body)]);
	const topics = draft.topics ?? [];
	return editorUrl(page.url(), platform, origin) && title === draft.title && (platform === "xiaohongshu" && topics.length ? body !== null && matchesXiaohongshuTopics(body, draft.body, topics) : body === draft.body);
}
/** Hand selected files and available text fields to a new official composer.
* @param page - Newly opened creator page in the account browser.
* @param platform - Platform with a verified upload page.
* @param expected - Platform-owned composer base URL.
* @param draft - Owner-approved title and description.
* @param files - Bounded, validated local files from the library.
* @param timeout - Maximum wait per native editor input.
* @param signal - Cancellation before additional browser operations.
* @returns Which portions of the draft were transferred for user review.
*/
async function prepareDomesticComposer(page, platform, expected, draft, files, timeout, signal) {
	const config = rules[platform];
	const origin = new URL(expected).origin;
	const allowed = (url) => editorUrl(url, platform, origin);
	const pageSafe = () => !signal.aborted && allowed(page.url());
	let selected = 0;
	let step = "composer";
	const fail = (reason) => ({
		prepared: false,
		preparationReason: reason,
		mediaSelected: selected
	});
	try {
		const dialog = page.getByRole("dialog").filter({ visible: true });
		const video = isStudioVideoType(files[0]?.mimeType);
		if (signal.aborted) return fail("offline");
		if (!files.length) return fail("media");
		if (!pageSafe()) return fail("composer");
		if (await dialog.filter({ hasText: /扫码登录|账号密码登录/ }).count() > 0) return fail("signInRequired");
		if (await dialog.filter({ hasText: /继续编辑/ }).count() > 0 || !await mode(page, platform, video, timeout, pageSafe)) return fail("composer");
		const previews = page.locator(".img-preview-area .pr").filter({ visible: true });
		if (platform === "xiaohongshu" && !video && await previews.count() > 0) return fail("mediaInput");
		step = "mediaInput";
		const frames = platform === "bilibili" || platform === "shipinhao" ? page.frames().filter((frame) => allowed(frame.url())) : [page.mainFrame()];
		const candidates = [];
		for (const frame of frames) if (await frame.locator(config.input).count() > 0) candidates.push(frame);
		if (candidates.length > 1) return fail("mediaInput");
		const frame = candidates[0] ?? page.mainFrame();
		const safe = () => pageSafe() && !frame.isDetached() && allowed(frame.url());
		for (const file of files) {
			step = "mediaInput";
			const selector = platform === "xiaohongshu" && selected > 0 ? "div.img-preview-area input[type=\"file\"]" : config.input;
			if (!(platform === "kuaishou" && !video ? await selectKuaishouImage(page, file, timeout, safe) : await selectFile(frame, selector, file, files[selected - 1]?.name, timeout, safe))) return fail(signal.aborted ? "offline" : "mediaInput");
			selected += 1;
			step = "mediaProcessing";
			if (platform === "xiaohongshu" && !video) await previews.nth(selected - 1).waitFor({
				state: "visible",
				timeout
			});
			if (platform === "kuaishou" && !video) await (await page.waitForFunction(visibleKuaishouImage, kuaishouImages, { timeout })).dispose();
		}
		step = "editorContent";
		if (config.title) {
			const name = files[0]?.name ?? "";
			const generatedTitle = name.replace(/\.[^/.]+$/, "");
			const title = await fillComposerField(frame, config.title, draft.title, [
				"",
				name,
				generatedTitle
			], timeout, safe);
			const body = await fillComposerField(frame, config.body, draft.body, [""], timeout, safe);
			if (!title || !body) return fail(signal.aborted ? "offline" : "editorContent");
			step = "editorSettings";
			if (platform === "bilibili") await applyBilibiliDefaults(frame, draft.topics ?? [], timeout, safe);
			return platform !== "xiaohongshu" || await bindPublicationTopics(page, frame.locator(config.body).filter({ visible: true }), "xiaohongshu", draft.topics ?? [], timeout, safe) ? {
				prepared: true,
				mediaSelected: selected
			} : fail(signal.aborted ? "offline" : "editorSettings");
		}
		const caption = mediaCaption(draft);
		if (platform === "shipinhao") {
			const existing = page.frames().find(channelsFrame);
			const mainField = page.mainFrame().locator(config.body).filter({ visible: true });
			const editor = existing ?? await Promise.race([page.waitForEvent("framenavigated", {
				predicate: channelsFrame,
				timeout
			}), mainField.first().waitFor({
				state: "visible",
				timeout
			}).then(() => page.mainFrame())]);
			const editorSafe = () => pageSafe() && !editor.isDetached() && (channelsFrame(editor) || editor === page.mainFrame() && /^\/platform\/post\/create\/?$/.test(new URL(editor.url()).pathname));
			return await fillComposerField(editor, config.body, caption, [""], timeout, editorSafe) ? {
				prepared: true,
				mediaSelected: selected
			} : fail(signal.aborted ? "offline" : "editorContent");
		}
		return await fillComposerField(frame, config.body, caption, [""], timeout, safe) ? {
			prepared: true,
			mediaSelected: selected
		} : fail(signal.aborted ? "offline" : "editorContent");
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return fail(signal.aborted ? "offline" : step);
	}
}
//#endregion
//#region lib/types/domestic-submission.js
/** Submit approved media through official creator controls and require a platform receipt. */
const douyinOrigin = "https://creator.douyin.com";
const douyinManagePath = "/creator-micro/content/manage";
const douyinProfilePath = "/web/api/media/user/info/?aid=1128";
const douyinWorksPath = "/janus/douyin/creator/pc/work_list?count=20&max_cursor=0&status=0&scene=7&device_platform=webapp&aid=2906";
const xhsOrigin = "https://creator.xiaohongshu.com";
const replyLimit = 1024 * 1024;
const blocked$1 = {
	ok: false,
	state: "blocked",
	reason: "composer"
};
const mediaBlocked = {
	ok: false,
	state: "blocked",
	reason: "media"
};
function xhsNoteRequest(page, request) {
	const url = new URL(request.url());
	if (request.method() !== "POST" || url.pathname !== "/web_api/sns/v2/note" || url.origin !== "https://edith.xiaohongshu.com" && url.origin !== xhsOrigin) return false;
	try {
		return request.frame() === page.mainFrame();
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return false;
	}
}
/** Match a native Xiaohongshu request to the approved editor text.
* @param page - The Xiaohongshu editor opened for this draft.
* @param request - A request initiated by the editor.
* @param draft - Text saved in the workbench before opening the creator editor.
* @returns Whether this is a note submission for the approved text.
*/
function isReviewedXhsRequest(page, request, draft) {
	if (!xhsNoteRequest(page, request)) return false;
	try {
		const note = editorialObject(editorialObject(request.postDataJSON())?.common);
		if (note?.title !== draft.title) return false;
		const topics = draft.topics ?? [];
		return topics.length ? typeof note.desc === "string" && matchesXiaohongshuTopics(note.desc, draft.body, topics) : note.desc === draft.body || note.desc === void 0 && draft.body === "";
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return false;
	}
}
/** Read the note identifier from a matched Xiaohongshu submission response.
* @param response - Reply to the already matched native editor request.
* @returns The accepted note, when the official response confirms it.
*/
async function readXhsNoteReceipt(response) {
	const outcome = await readXhsOutcome(response);
	if (outcome?.state === "accepted") return outcome;
}
async function readXhsOutcome(response) {
	if (!response?.ok()) return;
	const raw = await response.text();
	if (raw.length > replyLimit) return;
	const result = editorialObject(JSON.parse(raw));
	if (result?.success === false) {
		const code = [result.code, result.result].find(isPublicationRejectionCode);
		if (code !== void 0) return {
			state: "rejected",
			code
		};
	}
	if (result?.success !== true || result.result !== void 0 && result.result !== 0 || result.code !== void 0 && result.code !== 0) return;
	const data = editorialObject(result.data);
	const id = [
		data?.note_id,
		data?.noteId,
		result.note_id
	].find((value) => isAcceptedSubmissionId("xiaohongshu", value));
	if (typeof id === "string") return {
		state: "accepted",
		id
	};
}
async function receiveXhsNote(page, draft, click, timeout, signal) {
	let postStarted = false;
	const onRequest = (request) => {
		if (xhsNoteRequest(page, request)) postStarted = true;
	};
	page.on("request", onRequest);
	try {
		const response = page.waitForResponse((value) => isReviewedXhsRequest(page, value.request(), draft), { timeout }).catch(() => void 0);
		await click();
		if (!postStarted) {
			const confirm = page.getByRole("dialog").getByRole("button", { name: /^(?:确认|确定|继续|立即)发布$/ }).filter({ visible: true });
			const showConfirm = confirm.waitFor({
				state: "visible",
				timeout: Math.min(timeout, 5e3)
			}).then(() => true, () => false);
			if (await Promise.race([showConfirm, response.then(() => false)]) && !postStarted && !signal.aborted && new URL(page.url()).origin === xhsOrigin && await confirm.count() === 1 && !postStarted) await confirm.click({ timeout });
		}
		return await readXhsOutcome(await response);
	} finally {
		page.off("request", onRequest);
	}
}
function douyinManage(url) {
	const at = new URL(url);
	return at.origin === douyinOrigin && at.pathname.replace(/\/$/, "") === douyinManagePath;
}
async function douyinData(page, path, timeout) {
	if (!douyinManage(page.url())) return;
	const raw = await page.evaluate(async ({ origin, manage, path, timeout, limit }) => {
		if (location.origin !== origin || location.pathname.replace(/\/$/, "") !== manage) return;
		const response = await fetch(path, {
			credentials: "same-origin",
			redirect: "error",
			cache: "no-store",
			signal: AbortSignal.timeout(timeout)
		});
		if (!response.ok) return;
		const body = await response.text();
		if (body.length <= limit) return body;
	}, {
		origin: douyinOrigin,
		manage: douyinManagePath,
		path,
		timeout,
		limit: replyLimit
	}).catch(() => void 0);
	if (!raw) return;
	const identifiers = new Set([
		"uid",
		"aweme_id",
		"item_id",
		"id"
	]);
	const parsed = editorialObject(JSON.parse(raw, (key, value, context) => typeof value === "number" && identifiers.has(key) && isAcceptedSubmissionId("douyin", context?.source) ? context.source : value));
	if (parsed?.status_code === 0 || parsed?.status_code === void 0) return parsed;
}
async function douyinAccount(page, timeout) {
	const reply = await douyinData(page, douyinProfilePath, timeout);
	const user = editorialObject(reply?.user_info) ?? editorialObject(reply?.user);
	return [
		user?.uid,
		user?.sec_uid,
		user?.open_id
	].find((value) => typeof value === "string" && value.length > 0 && value.length <= 128);
}
async function douyinWorks(page, timeout) {
	const reply = await douyinData(page, douyinWorksPath, timeout);
	const data = editorialObject(reply?.data);
	const list = [
		data?.work_list,
		reply?.aweme_list,
		data?.aweme_list,
		reply?.items
	].find(Array.isArray);
	if (!list) return;
	const works = [];
	for (const item of list) {
		const work = editorialObject(item);
		const id = [
			work?.aweme_id,
			work?.item_id,
			work?.id
		].find((value) => isAcceptedSubmissionId("douyin", value));
		if (typeof id !== "string") return;
		const epoch = Number(work?.create_time ?? work?.public_time);
		const time = epoch < 1e11 ? epoch * 1e3 : epoch;
		const title = typeof work?.title === "string" ? work.title.trim() : "";
		const caption = typeof work?.desc === "string" ? work.desc.trim() : "";
		works.push({
			id,
			title,
			caption,
			time
		});
	}
	return works;
}
async function readDouyinReceipt(page, composer, account, baseline, draft, clickedAt, timeout, verificationTimeout, signal, onVerification) {
	const known = new Set(baseline.map((work) => work.id));
	const captions = new Set([draft.title, [draft.title, draft.body].filter(Boolean).join("\n\n")]);
	let deadline = Date.now() + timeout;
	let verificationDeadline;
	let verifying = false;
	while (!signal.aborted && Date.now() < deadline) {
		if (await hasDouyinVerification(composer)) {
			if (verificationDeadline === void 0) {
				verificationDeadline = Date.now() + verificationTimeout;
				deadline = verificationDeadline + timeout;
				await composer.bringToFront();
			}
			const wait = verificationDeadline - Date.now();
			if (wait <= 0) return {
				state: "uncertain",
				reason: "verification"
			};
			if (!verifying) onVerification?.(true);
			verifying = true;
			await setTimeout(Math.min(wait, 1500), void 0, { signal }).catch((error) => {
				if (!signal.aborted) throw error;
			});
			if (signal.aborted) return {
				state: "uncertain",
				reason: "verification"
			};
			continue;
		}
		if (verifying) {
			deadline = Math.min(deadline, Date.now() + timeout);
			verifying = false;
			onVerification?.(false);
		}
		const remaining = Math.min(timeout, deadline - Date.now());
		if (remaining <= 0) return;
		const [currentAccount, works] = await Promise.all([douyinAccount(page, remaining), douyinWorks(page, remaining)]);
		if (currentAccount !== void 0 && currentAccount !== account) return;
		const matches = currentAccount === account ? works?.filter((work) => {
			if (known.has(work.id) || !(work.time >= clickedAt - 2e3 && work.time <= Date.now() + 2e3)) return false;
			if (work.title && work.title !== draft.title) return false;
			if (work.title && work.caption === draft.body) return true;
			return work.caption ? captions.has(work.caption) : work.title === draft.title;
		}) : void 0;
		if (matches?.length === 1) return {
			state: "accepted",
			id: matches[0].id
		};
		if (matches && matches.length > 1) return;
		if (Date.now() < deadline) await setTimeout(Math.min(deadline - Date.now(), 1500), void 0, { signal });
	}
}
/** Submit a saved media draft after validating the native composer and its receipt channel.
* @param page - Newly opened creator tab in the platform's dedicated profile.
* @param target - First-party composer URL used to open the tab.
* @param path - Durable attempt file protected by the profile lease.
* @param request - Owner-approved draft and attachment identifiers.
* @param files - Validated bytes for the approved attachments.
* @param timeout - Maximum wait for each native control, readback, and receipt.
* @param uploadTimeout - Deadline for native media processing or owner verification in the official browser.
* @param signal - Cancellation before the native release action.
* @param onVerification - Reflect whether the official tab is awaiting verification.
* @returns Verified acceptance or an outcome that accurately describes whether a click may have occurred.
*/
async function submitDomesticMediaFromBrowser(page, target, path, request, files, timeout, uploadTimeout, signal, onVerification) {
	const { platform, draft } = request;
	const at = new URL(page.url());
	if (at.origin !== new URL(target).origin || /(?:^|\/)login(?:\/|$)/i.test(at.pathname) || platform === "douyin" && await hasDouyinVerification(page) || await page.getByRole("dialog").filter({ hasText: /扫码登录|账号密码登录/ }).filter({ visible: true }).count()) return {
		ok: false,
		state: "blocked",
		reason: "signInRequired"
	};
	if (!files.length || files.length !== draft.mediaAssets?.length) return mediaBlocked;
	const isVideo = isStudioVideoType(files[0]?.mimeType);
	const prepared = await prepareDomesticComposer(page, platform, target, draft, files, isVideo ? uploadTimeout : timeout, signal);
	if (!prepared.prepared) return {
		...blocked$1,
		reason: prepared.preparationReason
	};
	if (prepared.mediaSelected !== files.length) return mediaBlocked;
	if (signal.aborted) return {
		...blocked$1,
		reason: "offline"
	};
	const native = page.getByRole("button", {
		name: "发布",
		exact: true
	});
	const button = (platform === "xiaohongshu" ? native.or(page.locator("xhs-publish-btn button, .publish-page-publish-btn button.bg-red")) : native).filter({ visible: true });
	const xhsControl = page.locator("xhs-publish-btn").filter({ visible: true });
	const images = platform === "xiaohongshu" && !isVideo ? files.length : void 0;
	const previews = page.locator(".img-preview-area .pr").filter({ visible: true });
	const matches = async () => (platform !== "xiaohongshu" || await xhsControl.and(page.locator("[submit-disabled=\"true\"], [is-publish=\"false\"]")).count() === 0) && (images === void 0 || await previews.count() === images) && await matchesDomesticComposer(page, platform, target, draft);
	let observer;
	let baseline;
	let account;
	try {
		let step = platform === "douyin" ? "readback" : "releaseControl";
		try {
			if (platform === "douyin") {
				observer = await page.context().newPage();
				await observer.goto("https://creator.douyin.com/creator-micro/content/manage", {
					waitUntil: "domcontentloaded",
					timeout
				});
				if (!douyinManage(observer.url())) return {
					ok: false,
					state: "blocked",
					reason: "signInRequired"
				};
				const [creator, works] = await Promise.all([douyinAccount(observer, timeout), douyinWorks(observer, timeout)]);
				if (!creator || !works) return {
					...blocked$1,
					reason: "readback"
				};
				account = creator;
				baseline = works;
				await page.bringToFront();
			}
			step = "releaseControl";
			await (platform === "xiaohongshu" ? button.or(xhsControl) : button).first().waitFor({
				state: "visible",
				timeout
			});
			if (await button.count() !== 1) return {
				...blocked$1,
				reason: step
			};
			await button.click({
				trial: true,
				timeout
			});
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			return {
				...blocked$1,
				reason: signal.aborted ? "offline" : step
			};
		}
		return await commitBrowserPublication(path, request, signal, async () => {
			if (await button.count() !== 1 || !await button.isEnabled({ timeout }).catch(() => false)) return {
				state: "not-attempted",
				reason: "releaseControl"
			};
			if (!await matches().catch(() => false)) return {
				state: "not-attempted",
				reason: "editorContent"
			};
			if (signal.aborted) return {
				state: "not-attempted",
				reason: "offline"
			};
			if (platform === "xiaohongshu") return await receiveXhsNote(page, draft, () => button.click({ timeout }), timeout, signal);
			if (!observer || !baseline || !account) return {
				state: "not-attempted",
				reason: "readback"
			};
			const clickedAt = Date.now();
			await button.click({ timeout });
			return await readDouyinReceipt(observer, page, account, baseline, draft, clickedAt, timeout, uploadTimeout, signal, onVerification);
		});
	} finally {
		onVerification?.(false);
		if (observer) await observer.close().catch(() => void 0);
	}
}
//#endregion
//#region lib/types/editorial-publication.js
/** Submit saved editorial content through a first-party composer and commit its receipt. */
function reply$3(value, status = 200) {
	return Response.json(value, {
		status,
		headers: { "cache-control": "no-store" }
	});
}
/** Save a first-party publication only on the matching local draft and account.
* @param store - Plugin-owned editorial store.
* @param id - Saved post identifier.
* @param platform - Platform that returned the receipt.
* @param accountId - Account selection at the start of the handoff.
* @param sameVersion - Predicate checking that the current saved content still matches.
* @param url - Validated first-party permalink.
* @returns Whether the permalink was already saved or committed to the current record.
*/
function saveEditorialReceipt(store, id, platform, accountId, sameVersion, url) {
	return saveOutcome(store, id, platform, accountId, sameVersion, {
		state: "published",
		at: (/* @__PURE__ */ new Date()).toISOString(),
		url
	});
}
/** Save a verified platform submission without implying it has passed review.
* @param store - Plugin-owned editorial store.
* @param id - Saved post identifier.
* @param platform - Platform returning the acceptance.
* @param accountId - Account selection when the draft was handed off.
* @param sameVersion - Predicate checking the current saved text and attachments.
* @param identifier - Validated platform submission identifier.
* @returns Whether the receipt is attached to the matching local record.
*/
function saveEditorialAcceptance(store, id, platform, accountId, sameVersion, identifier) {
	const fields = platform === "bilibili" ? { bilibiliId: identifier } : platform === "jinritoutiao" ? { toutiaoId: identifier } : { creatorPostId: identifier };
	return saveOutcome(store, id, platform, accountId, sameVersion, {
		state: "submitted",
		at: (/* @__PURE__ */ new Date()).toISOString(),
		...fields
	});
}
function saveOutcome(store, id, platform, accountId, sameVersion, publication) {
	const current = store.snapshot().posts.find((item) => item.id === id);
	if (!current) return false;
	const variant = current.variants.find((item) => item.platform === platform);
	if (!variant || variant.accountId !== accountId) return false;
	if (variant.publication.state === "published") return publication.state === "published" && variant.publication.url === publication.url;
	if (publication.state === "submitted") {
		const previous = variant.publication;
		if (previous.state === "reviewing" || previous.state === "rejected") return false;
		if (previous.state === "submitted" && (previous.toutiaoId || previous.bilibiliId || previous.creatorPostId)) return previous.toutiaoId === publication.toutiaoId && previous.bilibiliId === publication.bilibiliId && previous.creatorPostId === publication.creatorPostId;
	}
	if (!sameVersion(current)) return false;
	return store.write({
		kind: "post",
		action: "save",
		id,
		revision: current.revision,
		fields: {
			...current,
			variants: current.variants.map((item) => item.platform === platform ? {
				...item,
				publication
			} : item)
		}
	}).ok;
}
/** Submit the reviewed revision once and record the platform's evidence.
* @param request - Owner request naming a saved revision and confirming public submission.
* @param platform - Platform bound to this owner route.
* @param editorial - Plugin-owned post store.
* @param submit - Browser publisher with a durable claim for the saved post.
* @param lifetime - Ends when the plugin stops accepting work or writing records.
* @param handoffActive - Whether the saved draft is already in the official editor for manual publication.
* @returns A verified receipt or a safe report stating whether the outcome remains unknown.
*/
async function publishEditorial(request, platform, editorial, submit, lifetime, handoffActive) {
	const input = editorialObject(await request.json().catch(() => void 0));
	if (!input || !isEditorialId(input.postId) || typeof input.revision !== "number" || !Number.isSafeInteger(input.revision) || input.confirmed !== true || input.retryId !== void 0 && !isPublicationRetryId(input.retryId)) return reply$3({
		state: "blocked",
		reason: "invalid"
	}, 400);
	const signal = AbortSignal.any([request.signal, lifetime]);
	if (signal.aborted) return reply$3({
		state: "blocked",
		reason: "offline"
	}, 503);
	const post = editorial.snapshot().posts.find((item) => item.id === input.postId);
	const variant = post?.variants.find((item) => item.platform === platform);
	if (!post || !variant) return reply$3({
		state: "blocked",
		reason: "invalid"
	}, 404);
	if (variant.publication.state === "published" && isPlatformPostUrl(platform, variant.publication.url)) return reply$3({
		state: "published",
		url: variant.publication.url,
		saved: true
	});
	if (variant.publication.state === "submitted") {
		const priorId = variant.publication.toutiaoId ?? variant.publication.creatorPostId;
		if (isAcceptedSubmissionId(platform, priorId)) return reply$3({
			state: "accepted",
			id: priorId,
			saved: true
		});
	}
	if (post.revision !== input.revision) return reply$3({
		state: "blocked",
		reason: "conflict"
	}, 409);
	if (variant.publication.state !== "draft" && variant.publication.state !== "scheduled") return reply$3({
		state: "blocked",
		reason: "conflict"
	}, 409);
	if (handoffActive(post.id, platform)) return reply$3({
		state: "blocked",
		reason: "conflict"
	}, 409);
	const draft = directSubmissionDraft(post, platform);
	if (!draft) return reply$3({
		state: "blocked",
		reason: "invalid"
	}, 400);
	const details = draft.juejin;
	if (blocksSensitivePublication(draft, details ? [
		details.category,
		details.tag,
		details.summary
	] : [])) return reply$3({
		state: "blocked",
		reason: "sensitiveContent"
	}, 422);
	const base = {
		action: "submit",
		attemptId: post.id,
		...isPublicationRetryId(input.retryId) && { retryId: input.retryId }
	};
	let command;
	if (platform === "x") command = {
		...base,
		platform,
		text: [draft.title, draft.body].filter(Boolean).join("\n\n"),
		mediaAssets: draft.mediaAssets
	};
	else if (platform === "juejin") {
		if (!draft.juejin) return reply$3({
			state: "blocked",
			reason: "invalid"
		}, 400);
		command = {
			...base,
			platform,
			draft,
			options: draft.juejin
		};
	} else command = {
		...base,
		platform,
		draft
	};
	const result = await submit(command, signal);
	if (result.state === "accepted" && acceptsSubmissionId(platform) && isAcceptedSubmissionId(platform, result.id)) {
		let saved = false;
		try {
			saved = !lifetime.aborted && saveEditorialAcceptance(editorial, post.id, platform, variant.accountId, (current) => sameDirectSubmission(directSubmissionDraft(current, platform), draft), result.id);
		} catch (error) {
			if (!(error instanceof Error)) throw error;
		}
		return reply$3({
			state: "accepted",
			id: result.id,
			saved
		});
	}
	if (result.state === "submitted" && isPlatformPostUrl(platform, result.url)) try {
		return reply$3({
			state: "published",
			url: result.url,
			saved: !lifetime.aborted && saveEditorialReceipt(editorial, post.id, platform, variant.accountId, (current) => sameDirectSubmission(directSubmissionDraft(current, platform), draft), result.url)
		});
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return reply$3({
			state: "published",
			url: result.url,
			saved: false
		});
	}
	if (result.state === "blocked") return reply$3({
		state: "blocked",
		reason: result.reason
	}, 409);
	if (result.state === "rejected") return reply$3({
		state: "rejected",
		code: result.code,
		retryId: result.retryId
	}, 422);
	return reply$3({
		state: "uncertain",
		reason: result.state === "uncertain" ? result.reason : "receipt"
	}, 202);
}
//#endregion
//#region lib/types/publication-handoff.js
/** Observe submission from an official editor explicitly opened for one saved draft. */
function editorId$1(platform, url) {
	if (platform === "juejin" && url.origin === "https://juejin.cn") {
		if (url.pathname === "/editor/drafts/new") return "";
		return /^\/editor\/drafts\/([1-9][0-9]{0,31})$/.exec(url.pathname)?.[1];
	}
	if (platform === "zhihu" && url.origin === "https://zhuanlan.zhihu.com") {
		if (url.pathname === "/write") return "";
		return /^\/p\/([1-9][0-9]{0,31})\/edit$/.exec(url.pathname)?.[1];
	}
	if (platform === "xiaohongshu" && url.origin === "https://creator.xiaohongshu.com" && /^\/publish\/publish\/?$/.test(url.pathname)) return "";
}
function decimalId(value) {
	const id = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
	if (typeof id === "string" && /^[1-9][0-9]{0,31}$/.test(id)) return id;
}
function watchArticle(page, platform, draft, timeout, lifetime, done) {
	if (lifetime.aborted) return;
	let active = true;
	let editor = editorId$1(platform, new URL(page.url()));
	if (editor === void 0) {
		done("closed");
		return;
	}
	let leftEditor = false;
	const submitted = /* @__PURE__ */ new WeakSet();
	let trackedRequests = 0;
	let reading = false;
	function cleanup() {
		active = false;
		lifetime.removeEventListener("abort", cleanup);
		page.off("request", onRequest);
		page.off("response", onResponse);
		page.off("requestfailed", onRequestFailed);
		page.off("framenavigated", onFrame);
		page.off("close", onClose);
	}
	function finish(outcome) {
		if (!active) return;
		if (outcome !== "rejected") cleanup();
		done(outcome);
	}
	function onClose() {
		leftEditor = true;
		if (trackedRequests === 0 && !reading) finish("closed");
	}
	function onRequest(request) {
		if (leftEditor || platform === "zhihu" || request.method() !== "POST") return;
		const current = editorId$1(platform, new URL(page.url()));
		if (current === void 0 || editor !== "" && current !== editor) return;
		if (platform === "xiaohongshu") {
			if (!isReviewedXhsRequest(page, request, draft)) return;
		} else {
			const target = new URL(request.url());
			if (target.origin !== "https://api.juejin.cn" || target.pathname !== "/content_api/v1/article/publish") return;
			try {
				const draftId = decimalId(editorialObject(request.postDataJSON())?.draft_id);
				if (draftId !== void 0 && current !== "" && draftId !== current) return;
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				return;
			}
		}
		submitted.add(request);
		trackedRequests += 1;
	}
	function settleRequest(request) {
		if (!submitted.delete(request)) return;
		trackedRequests -= 1;
		if (trackedRequests === 0 && leftEditor && !reading) finish("closed");
	}
	function onRequestFailed(request) {
		settleRequest(request);
	}
	function onResponse(response) {
		const request = response.request();
		if (!submitted.has(request)) return;
		(async () => {
			try {
				if (!response.ok()) return;
				if (platform === "xiaohongshu") {
					const received = await readXhsNoteReceipt(response);
					if (received) finish({ id: received.id });
					return;
				}
				const body = editorialObject(await response.json());
				if (typeof body?.err_no === "number" && body.err_no !== 0) {
					finish("rejected");
					return;
				}
				const id = body?.err_no === 0 ? decimalId(editorialObject(body.data)?.article_id) : void 0;
				if (id) finish({ url: "https://juejin.cn/post/" + id });
			} catch (error) {
				if (!(error instanceof Error)) finish("closed");
			} finally {
				settleRequest(request);
			}
		})();
	}
	function onFrame(frame) {
		if (frame !== page.mainFrame() || !active) return;
		const target = new URL(frame.url());
		const current = editorId$1(platform, target);
		if (current !== void 0 && !leftEditor && (!editor || current === editor)) {
			if (current) editor = current;
			return;
		}
		leftEditor = true;
		const url = target.origin + target.pathname;
		if (platform !== "zhihu" || !isPublicationHandoffUrl(platform, url) || editor && target.pathname !== "/p/" + editor) {
			if (!trackedRequests && !reading) finish("closed");
			return;
		}
		if (reading) return;
		reading = true;
		(async () => {
			try {
				await page.getByRole("heading", {
					name: draft.title,
					exact: true,
					level: 1
				}).filter({ visible: true }).waitFor({
					state: "visible",
					timeout
				});
				const currentUrl = new URL(page.url());
				if (currentUrl.origin + currentUrl.pathname === url) finish({ url });
			} catch (error) {
				if (!(error instanceof Error)) finish("closed");
			} finally {
				reading = false;
				if (active) finish("closed");
			}
		})();
	}
	page.on("request", onRequest);
	page.on("response", onResponse);
	page.on("requestfailed", onRequestFailed);
	page.on("framenavigated", onFrame);
	page.on("close", onClose);
	lifetime.addEventListener("abort", cleanup, { once: true });
}
function reply$2(result) {
	return Response.json(result, {
		status: result.state === "blocked" ? 409 : 200,
		headers: { "cache-control": "no-store" }
	});
}
/** Create the owner-only route for opening and tracking official publication handoffs.
* @param editorial - Profile-local saved drafts.
* @param browser - Dedicated account browser that prepares the official editor.
* @param timeout - Readback deadline after an observed article navigation.
* @param lifetime - Ends when the plugin stops accepting browser and storage work.
* @param uploadTimeout - Deadline for a Bilibili batch's native release control to become ready.
* @param recordObservation - Retain safe terminal outcomes observed in the official editor.
* @returns Handler for opening and reading drafts, and the active review check for direct submissions.
*/
function createPublicationHandoff(editorial, browser, timeout, lifetime, uploadTimeout = timeout, recordObservation) {
	const active = /* @__PURE__ */ new Map();
	async function fetch(request) {
		const input = editorialObject(await request.json().catch(() => void 0));
		const platform = publicationHandoffPlatforms.find((item) => item === input?.platform);
		const biliAction = input?.action === "review" || input?.action === "confirm";
		if (!input || !platform || !isEditorialId(input.postId) || input.action !== "open" && input.action !== "status" && (!biliAction || platform !== "bilibili") || typeof input.revision !== "number" || !Number.isSafeInteger(input.revision)) return reply$2({
			state: "blocked",
			reason: "invalid"
		});
		const batch = input.batchSettings === void 0 ? void 0 : readBilibiliReview(input.batchSettings);
		if (input.batchSettings !== void 0 && (!batch || platform !== "bilibili" || input.action !== "review" || input.confirmed !== true)) return reply$2({
			state: "blocked",
			reason: "invalid"
		});
		const retryId = isPublicationRetryId(input.retryId) ? input.retryId : void 0;
		if (input.retryId !== void 0 && (!retryId || platform !== "bilibili" || input.action !== "open" || input.confirmed !== true)) return reply$2({
			state: "blocked",
			reason: "invalid"
		});
		const signal = AbortSignal.any([request.signal, lifetime]);
		if (signal.aborted) return reply$2({
			state: "blocked",
			reason: "unavailable"
		});
		const post = editorial.snapshot().posts.find((item) => item.id === input.postId);
		const variant = post?.variants.find((item) => item.platform === platform);
		if (!post || !variant) return reply$2({
			state: "blocked",
			reason: "invalid"
		});
		if (variant.publication.state === "published" && isPublicationHandoffUrl(platform, variant.publication.url)) return reply$2({
			state: "published",
			url: variant.publication.url,
			saved: true
		});
		if (platform === "bilibili" && (variant.publication.state === "submitted" || variant.publication.state === "reviewing" || variant.publication.state === "rejected") && variant.publication.bilibiliId) return reply$2({
			state: "accepted",
			id: variant.publication.bilibiliId,
			saved: true
		});
		if (platform === "xiaohongshu" && variant.publication.state === "submitted" && isAcceptedSubmissionId(platform, variant.publication.creatorPostId)) return reply$2({
			state: "accepted",
			id: variant.publication.creatorPostId,
			saved: true
		});
		if (post.revision !== input.revision) return reply$2({
			state: "blocked",
			reason: "conflict"
		});
		const content = publicationHandoffContent(post, platform);
		if (!content) return reply$2({
			state: "blocked",
			reason: "invalid"
		});
		if (batch && !sameBilibiliSettings(batch, bilibiliBatchSettings(content.draft.topics ?? []))) return reply$2({
			state: "blocked",
			reason: "conflict"
		});
		if ((input.action === "open" || input.action === "confirm" || batch) && blocksSensitivePublication(content.draft)) return reply$2({
			state: "blocked",
			reason: "sensitiveContent"
		});
		const key = platform + ":" + post.id;
		const existing = active.get(key);
		const priorOutcome = existing?.result;
		if (priorOutcome?.state === "published" || priorOutcome?.state === "accepted") return reply$2(priorOutcome);
		const newRetry = retryId !== void 0 && existing?.retryId !== retryId;
		if (newRetry && (existing?.reviewing || existing?.confirming)) return reply$2({
			state: "blocked",
			reason: "busy"
		});
		if (platform === "bilibili" && (!existing?.page || newRetry)) {
			const prior = await browser.readBilibiliAttempt(post.id, content.draft, retryId);
			if (prior?.state === "accepted") return reply$2({
				state: "accepted",
				id: prior.id,
				saved: !signal.aborted && saveEditorialAcceptance(editorial, post.id, platform, variant.accountId, (current) => publicationHandoffContent(current, platform)?.snapshot === content.snapshot, prior.id)
			});
			if (prior?.state === "rejected") return reply$2({
				state: "rejected",
				code: prior.code,
				retryId: prior.retryId
			});
			if (prior?.state === "uncertain") return reply$2({
				state: "uncertain",
				reason: prior.reason
			});
			if (prior?.state === "blocked") return reply$2({
				state: "blocked",
				reason: prior.reason
			});
		}
		if (!newRetry && existing && existing.page && !existing.page.isClosed()) {
			if (existing.snapshot !== content.snapshot || existing.accountId !== variant.accountId) return reply$2({
				state: "blocked",
				reason: "conflict"
			});
			if (input.action === "open") await existing.page.bringToFront();
			if (platform === "bilibili" && biliAction) {
				if (existing.reviewing || existing.confirming || existing.result.state === "uncertain") return reply$2(existing.result);
				if (input.action === "review") {
					const page = existing.page;
					const current = () => {
						if (signal.aborted || page.isClosed() || active.get(key) !== existing || existing.page !== page) return false;
						return editorial.snapshot().posts.find((item) => item.id === post.id)?.revision === post.revision;
					};
					if (batch && existing.result.state !== "waiting") return reply$2(existing.result);
					delete existing.biliReview;
					existing.reviewing = true;
					try {
						if (batch) await applyBilibiliOriginalDeclaration(page, timeout, current).catch((error) => {
							if (!(error instanceof Error)) throw error;
						});
						if (!current()) return reply$2({
							state: "blocked",
							reason: "conflict"
						});
						const settings = await (batch ? inspectBilibiliBatchReview(page, content.draft, batch, uploadTimeout, signal) : inspectBilibiliReview(page, content.draft)).catch((error) => {
							if (!(error instanceof Error)) throw error;
						});
						if (!current()) return reply$2({
							state: "blocked",
							reason: "conflict"
						});
						if (!settings || batch && !sameBilibiliSettings(settings, batch)) {
							await page.bringToFront();
							return reply$2({
								state: "blocked",
								reason: await bilibiliReviewProblem(page, content.draft, batch)
							});
						}
						const token = randomUUID();
						existing.biliReview = {
							token,
							settings,
							revision: post.revision,
							batch: batch !== void 0
						};
						return Response.json({
							state: "reviewed",
							token,
							settings
						}, { headers: { "cache-control": "no-store" } });
					} finally {
						delete existing.reviewing;
					}
				}
				const review = existing.biliReview;
				if (!review || input.confirmed !== true || input.token !== review.token || review.revision !== post.revision) return reply$2({
					state: "blocked",
					reason: "conflict"
				});
				delete existing.biliReview;
				existing.confirming = true;
				try {
					const outcome = await browser.submitBilibiliHandoff(existing.page, post.id, content.draft, review.settings, signal, review.batch, existing.retryId);
					if (outcome.state === "accepted") {
						let saved = false;
						try {
							saved = !lifetime.aborted && saveEditorialAcceptance(editorial, post.id, platform, variant.accountId, (current) => publicationHandoffContent(current, platform)?.snapshot === content.snapshot, outcome.id);
						} catch (error) {
							if (!(error instanceof Error)) throw error;
						}
						existing.result = {
							state: "accepted",
							id: outcome.id,
							saved
						};
						delete existing.page;
						if (saved && active.get(key) === existing) active.delete(key);
					} else if (outcome.state === "uncertain" && existing.result.state !== "accepted") existing.result = {
						state: "uncertain",
						reason: outcome.reason
					};
					else if (outcome.state === "rejected" && existing.result.state !== "accepted") existing.result = {
						state: "rejected",
						code: outcome.code,
						retryId: outcome.retryId
					};
					else if (outcome.state === "blocked" && existing.result.state !== "accepted") return reply$2({
						state: "blocked",
						reason: outcome.reason === "invalid" ? "conflict" : outcome.reason
					});
					return reply$2(existing.result);
				} finally {
					delete existing.confirming;
				}
			}
			return reply$2(existing.result);
		}
		if (biliAction) return reply$2({
			state: "blocked",
			reason: "unavailable"
		});
		if (input.action === "status") return reply$2(existing?.result ?? { state: "idle" });
		if (variant.publication.state === "submitted" || variant.publication.state === "reviewing") return reply$2({
			state: "blocked",
			reason: "conflict"
		});
		const handoff = {
			snapshot: content.snapshot,
			accountId: variant.accountId,
			result: { state: "waiting" },
			...retryId && { retryId }
		};
		const prepared = await browser.prepareHandoff(platform, post.id, content.draft, signal, (page) => {
			handoff.page = page;
			active.set(key, handoff);
			const record = (outcome) => {
				if (lifetime.aborted || active.get(key) !== handoff || platform === "bilibili" && handoff.confirming) return;
				if (typeof outcome === "string") {
					handoff.result = { state: outcome };
					recordObservation?.(post.id, platform, post.revision, handoff.result);
					if (outcome === "closed") delete handoff.page;
					return;
				}
				const same = (current) => publicationHandoffContent(current, platform)?.snapshot === handoff.snapshot;
				let result;
				try {
					if ("id" in outcome) {
						if (platform !== "bilibili" && platform !== "xiaohongshu") return;
						const saved = saveEditorialAcceptance(editorial, post.id, platform, handoff.accountId, same, outcome.id);
						result = {
							state: "accepted",
							id: outcome.id,
							saved
						};
					} else {
						const saved = saveEditorialReceipt(editorial, post.id, platform, handoff.accountId, same, outcome.url);
						result = {
							state: "published",
							url: outcome.url,
							saved
						};
					}
				} catch (error) {
					if (!(error instanceof Error)) throw error;
					result = "id" in outcome ? {
						state: "accepted",
						id: outcome.id,
						saved: false
					} : {
						state: "published",
						url: outcome.url,
						saved: false
					};
				}
				handoff.result = result;
				recordObservation?.(post.id, platform, post.revision, result);
				delete handoff.page;
				if (result.saved) active.delete(key);
			};
			if (platform === "bilibili") watchBilibiliSubmission(page, content.draft, lifetime, record);
			else watchArticle(page, platform, content.draft, timeout, lifetime, record);
		}, retryId);
		return reply$2(prepared.prepared ? handoff.result : {
			state: "blocked",
			reason: prepared.reason
		});
	}
	return {
		fetch,
		blocksDirect(postId, platform) {
			const handoff = active.get(platform + ":" + postId);
			return handoff?.result.state === "published" || handoff?.result.state === "accepted" || handoff?.page !== void 0 && !handoff.page.isClosed();
		}
	};
}
//#endregion
//#region lib/types/publication-diagnostics.js
/** Bounded profile-local history of owner publication operations and their safe results. */
const SCHEMA_VERSION$4 = 1;
const perPlatform = 24;
const profileLimit = 8192;
const perPost = 264;
function openDiagnostics(profile) {
	const root = join(profile, "redfox-social");
	mkdirSync(root, {
		recursive: true,
		mode: 448
	});
	const path = join(root, "publication-diagnostics.sqlite");
	closeSync(openSync(path, "a", 384));
	const db = new DatabaseSync(path);
	try {
		db.exec("PRAGMA busy_timeout = 1800; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;");
		const version = db.prepare("PRAGMA user_version").get()?.user_version;
		if (version === 0) db.exec(`
      CREATE TABLE publication_operations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        revision INTEGER NOT NULL,
        action TEXT NOT NULL,
        at INTEGER NOT NULL,
        outcome TEXT NOT NULL CHECK (json_valid(outcome))
      ) STRICT;
      CREATE INDEX publication_post_index ON publication_operations(post_id, platform, id DESC);
      PRAGMA user_version = ${SCHEMA_VERSION$4};
    `);
		else if (version !== SCHEMA_VERSION$4) throw new Error("Unsupported RedFox publication history version");
		db.exec("COMMIT");
		return db;
	} catch (error) {
		db.close();
		throw error;
	}
}
/** Record publication statuses without draft, account names, network bodies, or credentials.
* @param profile - Current DSH profile directory.
* @param report - Safe diagnostic storage failure logger.
* @returns Operation wrapper, per-post reader, and idempotent disposer.
*/
function createPublicationDiagnostics(profile, report) {
	let opened;
	let closed = false;
	const db = () => {
		if (closed) throw new Error("RedFox publication history is closed");
		return opened ??= openDiagnostics(profile);
	};
	function start(selection, outcome) {
		const store = db();
		store.exec("BEGIN IMMEDIATE");
		try {
			const id = store.prepare("INSERT INTO publication_operations(post_id,platform,revision,action,at,outcome) VALUES (?,?,?,?,?,?)").run(selection.postId, selection.platform, selection.revision, selection.action, Date.now(), JSON.stringify(outcome)).lastInsertRowid;
			store.prepare(`DELETE FROM publication_operations WHERE id IN (
        SELECT id FROM publication_operations WHERE post_id = ? AND platform = ? ORDER BY id DESC LIMIT -1 OFFSET ?
      )`).run(selection.postId, selection.platform, perPlatform);
			store.prepare(`DELETE FROM publication_operations WHERE id <= COALESCE((
        SELECT id FROM publication_operations ORDER BY id DESC LIMIT 1 OFFSET ?
      ), 0)`).run(profileLimit);
			store.exec("COMMIT");
			return id;
		} catch (error) {
			if (store.isTransaction) store.exec("ROLLBACK");
			throw error;
		}
	}
	function finish(id, outcome) {
		if (closed) return;
		try {
			db().prepare("UPDATE publication_operations SET outcome = ? WHERE id = ?").run(JSON.stringify(outcome), id);
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			report();
		}
	}
	return {
		read(postId) {
			return db().prepare("SELECT platform,revision,action,at,outcome FROM publication_operations WHERE post_id=? ORDER BY id DESC LIMIT ?").all(postId, perPost).flatMap((row) => {
				const diagnostic = readPublicationDiagnostic({
					...row,
					outcome: JSON.parse(String(row.outcome))
				});
				return diagnostic ? [diagnostic] : [];
			});
		},
		observe(postId, platform, revision, value) {
			if (closed) return;
			const outcome = readPublicationDiagnosticOutcome(value);
			if (!outcome) return;
			try {
				start({
					postId,
					platform,
					revision,
					action: "observe"
				}, outcome);
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				report();
			}
		},
		async track(request, action, handle, boundPlatform) {
			const input = editorialObject(await request.clone().json().catch(() => void 0));
			const platform = boundPlatform ?? editorialPlatforms.find((platform) => platform === input?.platform);
			const step = action === "handoff" ? input?.action === "open" || input?.action === "review" || input?.action === "confirm" ? input.action : void 0 : action === "submit" && input?.retryId !== void 0 ? "retry" : action;
			if (!step || !platform || !isEditorialId(input?.postId) || typeof input.revision !== "number" || !Number.isSafeInteger(input.revision) || input.revision < 1) return handle();
			const recordedAction = step === "open" && input.retryId !== void 0 ? "retry" : step;
			let id;
			try {
				id = start({
					postId: input.postId,
					platform,
					revision: input.revision,
					action: recordedAction
				}, { state: "started" });
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				report();
				return Response.json({
					state: "blocked",
					reason: "storage"
				}, {
					status: 503,
					headers: { "cache-control": "no-store" }
				});
			}
			try {
				const response = await handle();
				const value = await response.clone().json().catch(() => void 0);
				finish(id, readPublicationDiagnosticOutcome(value) ?? {
					state: "uncertain",
					reason: "transport"
				});
				return response;
			} catch (error) {
				finish(id, {
					state: "uncertain",
					reason: "transport"
				});
				throw error;
			}
		},
		close() {
			closed = true;
			opened?.close();
		}
	};
}
//#endregion
//#region lib/types/editorial-platform-draft.js
/** Reserve a reviewed article and record its creator draft identifier. */
const conflict = {
	state: "blocked",
	reason: "conflict"
};
function writeReceipt(store, post, platform, receipt) {
	const variants = post.variants.map((variant) => {
		if (variant.platform !== platform) return variant;
		const { platformDraft: _previous, ...fields } = variant;
		return receipt ? {
			...fields,
			platformDraft: receipt
		} : fields;
	});
	return store.write({
		kind: "post",
		action: "save",
		id: post.id,
		revision: post.revision,
		fields: {
			...post,
			variants
		}
	}).ok;
}
function reply$1(result) {
	return Response.json(result, {
		status: result.state === "blocked" ? 409 : 200,
		headers: { "cache-control": "no-store" }
	});
}
/** Save one selected article revision in the owner's creator draft box.
* @param request - Owner request naming the reviewed saved post revision.
* @param store - Profile-local editorial store.
* @param platform - Creator draft box addressed by this route.
* @param save - Official editor in the dedicated account browser profile.
* @param lifetime - Plugin cancellation signal.
* @returns Verified autosave identifier or a result that preserves the outcome if the platform cannot confirm it.
*/
async function savePlatformEditorialDraft(request, store, platform, save, lifetime) {
	const input = editorialObject(await request.json().catch(() => void 0));
	if (!isEditorialId(input?.postId) || typeof input.revision !== "number" || !Number.isSafeInteger(input.revision)) return reply$1({
		state: "blocked",
		reason: "invalid"
	});
	const signal = AbortSignal.any([request.signal, lifetime]);
	if (signal.aborted) return reply$1({
		state: "blocked",
		reason: "unavailable"
	});
	const post = store.snapshot().posts.find((value) => value.id === input.postId);
	const target = post?.variants.find((value) => value.platform === platform);
	if (!post || !target) return reply$1({
		state: "blocked",
		reason: "invalid"
	});
	if (target.platformDraft?.state === "saved") return reply$1({
		state: "saved",
		id: target.platformDraft.id
	});
	if (target.platformDraft?.state === "pending") return reply$1({ state: "uncertain" });
	if (post.revision !== input.revision) return reply$1(conflict);
	const draft = platformDraftContent(post, platform);
	if (!draft) return reply$1({
		state: "blocked",
		reason: "invalid"
	});
	if (blocksSensitivePublication(draft, [draft.wechatAuthor ?? "", draft.wechatSourceUrl ?? ""])) return reply$1({
		state: "blocked",
		reason: "sensitiveContent"
	});
	const reservation = {
		state: "pending",
		at: (/* @__PURE__ */ new Date()).toISOString()
	};
	const result = await save(platform, draft, signal, () => !signal.aborted && writeReceipt(store, post, platform, reservation));
	if (!lifetime.aborted && result.state !== "uncertain") {
		const current = store.snapshot().posts.find((value) => value.id === post.id);
		const currentTarget = current?.variants.find((value) => value.platform === platform);
		if (current && currentTarget?.platformDraft?.state === "pending" && currentTarget.platformDraft.at === reservation.at && currentTarget.accountId === target.accountId) writeReceipt(store, current, platform, result.state === "saved" ? {
			state: "saved",
			at: reservation.at,
			id: result.id
		} : void 0);
	}
	return reply$1(result);
}
//#endregion
//#region lib/types/editorial-store.js
/** Profile-local editorial storage; writes use optimistic revisions under a single SQLite transaction. */
const SCHEMA_VERSION$3 = 1;
const kinds = ["idea", "post"];
function openEditorial(profile) {
	const directory = join(profile, "redfox-social");
	mkdirSync(directory, {
		recursive: true,
		mode: 448
	});
	const path = join(directory, "editorial.sqlite");
	closeSync(openSync(path, "a", 384));
	const db = new DatabaseSync(path);
	try {
		db.exec("PRAGMA busy_timeout = 1800; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;");
		const version = db.prepare("PRAGMA user_version").get()?.user_version;
		if (version === 0) db.exec(`
      CREATE TABLE editorial_records (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('idea', 'event', 'post')),
        revision INTEGER NOT NULL CHECK (revision > 0),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        fields TEXT NOT NULL CHECK (json_valid(fields))
      ) STRICT;
      CREATE INDEX editorial_updated ON editorial_records(updated_at DESC, id DESC);
      PRAGMA user_version = ${SCHEMA_VERSION$3};
    `);
		else if (version !== SCHEMA_VERSION$3) throw new Error("Unsupported RedFox editorial database version");
		db.exec("COMMIT");
		return db;
	} catch (error) {
		db.close();
		throw error;
	}
}
function readSnapshot(db) {
	const records = {
		idea: [],
		post: []
	};
	for (const row of db.prepare("SELECT * FROM editorial_records WHERE kind != 'event' ORDER BY updated_at DESC, id DESC").iterate()) {
		const kind = kinds.find((value) => value === row.kind);
		const fields = editorialObject(JSON.parse(String(row.fields)));
		if (!kind || !fields) throw new Error("Invalid RedFox editorial record");
		records[kind].push({
			...fields,
			id: row.id,
			revision: row.revision,
			createdAt: row.created_at,
			updatedAt: row.updated_at
		});
	}
	const snapshot = readEditorialSnapshot({
		ideas: records.idea,
		posts: records.post
	});
	if (!snapshot) throw new Error("Invalid RedFox editorial snapshot");
	return snapshot;
}
function readFields(kind, input) {
	switch (kind) {
		case "idea": return readIdeaFields(input);
		case "post": return readPostFields(input);
	}
}
function mutate(db, payload) {
	const input = editorialObject(payload);
	const kind = kinds.find((value) => value === input?.kind);
	if (!input || !kind) return {
		ok: false,
		reason: "invalid"
	};
	const id = input.id;
	const revision = input.revision;
	if (id === void 0 ? revision !== void 0 : !isEditorialId(id) || typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 1) return {
		ok: false,
		reason: "invalid"
	};
	const deleting = input.action === "delete";
	const fields = deleting ? void 0 : readFields(kind, input.fields);
	if (deleting ? id === void 0 : input.action !== "save" || !fields) return {
		ok: false,
		reason: "invalid"
	};
	db.exec("BEGIN IMMEDIATE");
	try {
		const at = Date.now();
		const changedId = id === void 0 ? randomUUID() : String(id);
		if ((id === void 0 ? db.prepare("INSERT INTO editorial_records VALUES (?, ?, 1, ?, ?, ?)").run(changedId, kind, at, at, JSON.stringify(fields)) : deleting ? db.prepare("DELETE FROM editorial_records WHERE id = ? AND kind = ? AND revision = ?").run(String(id), kind, Number(revision)) : db.prepare(`
          UPDATE editorial_records SET fields = ?, updated_at = ?, revision = revision + 1
          WHERE id = ? AND kind = ? AND revision = ?
        `).run(JSON.stringify(fields), at, String(id), kind, Number(revision))).changes === 0) {
			db.exec("ROLLBACK");
			return {
				ok: false,
				reason: "conflict"
			};
		}
		const snapshot = readSnapshot(db);
		db.exec("COMMIT");
		return {
			ok: true,
			snapshot,
			changedId
		};
	} catch (error) {
		if (db.isTransaction) db.exec("ROLLBACK");
		throw error;
	}
}
/** Create a lazy editorial store under the active DSH profile.
* @param profile - Profile directory that owns the database.
* @returns Snapshot and mutation methods, and an idempotent disposer.
*/
function createEditorialStore(profile) {
	let db;
	return {
		snapshot: () => readSnapshot(db ??= openEditorial(profile)),
		write: (input) => mutate(db ??= openEditorial(profile), input),
		close() {
			db?.close();
			db = void 0;
		}
	};
}
//#endregion
//#region lib/types/result-records.js
const platformLists = {
	ksList: "kuaishou",
	dyList: "douyin",
	wbList: "weibo",
	bdList: "baijiahao",
	bzList: "bilibili",
	zhList: "zhihu",
	ttList: "jinritoutiao"
};
/** RedFox's numeric ranking-source codes and their canonical platform IDs. */
const hotPlatforms = {
	"1": "kuaishou",
	"2": "douyin",
	"5": "weibo",
	"6": "xiaohongshu",
	"7": "baijiahao",
	"8": "bilibili",
	"9": "zhihu",
	"10": "jinritoutiao"
};
const listNames = [
	"list",
	"records",
	"items",
	"results",
	"articles",
	"articleList",
	"works",
	"workList",
	"posts",
	"postList",
	"tweets",
	"timeline",
	"videos",
	"videoList",
	"aweme_list",
	"awemeList",
	"accounts",
	"accountList",
	"users",
	"userList",
	"user_list",
	"following",
	"followingList",
	"comments",
	"commentList",
	"comment_list",
	"commentReplies",
	"threadReplies",
	"replies",
	"hotList",
	"hotTopics",
	"latestHotArticles",
	"ranks",
	"dataList",
	"topics",
	"topicList",
	"data"
];
/** Extract an object without treating arrays or primitives as named fields.
* @param value - Value from a provider response.
* @returns Own fields of the object, when present.
*/
function providerRecord(value) {
	if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
	return Object.fromEntries(Object.entries(value));
}
/** Read a scalar string or a finite number as display or lookup text.
* @param value - Candidate field value.
* @returns Trimmed text, including zero, when present.
*/
function providerText(value) {
	if (typeof value === "number" && Number.isFinite(value)) return String(value);
	return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
/** Read the first usable value among provider field aliases in priority order.
* @param record - Provider object containing the named fields.
* @param keys - Field names in preferred order.
* @returns The first available scalar.
*/
function firstProviderText(record, keys) {
	for (const name of keys) {
		const value = providerText(record[name]);
		if (value !== void 0) return value;
	}
}
/** Decode JSON with exact decimal text for identifiers outside JavaScript's safe integer range.
* @param body - A complete JSON response.
* @returns Parsed provider value.
*/
function parseProvider(body) {
	return JSON.parse(body, (_key, value, context) => typeof value === "number" && Number.isInteger(value) && !Number.isSafeInteger(value) ? context?.source ?? String(value) : value);
}
function list(value) {
	return Array.isArray(value) ? value : void 0;
}
const primaryLists = {
	"3X8FGEEM": "articles",
	ABJQXHUE: "threadReplies",
	API_1789098514899: null
};
function findRows(value, operation, depth = 0) {
	const direct = list(value);
	if (direct) return direct.map((item) => ({ value: item }));
	const record = providerRecord(value);
	if (!record) return void 0;
	const primary = operation && primaryLists[operation.id];
	if (primary === null) return void 0;
	if (primary) return list(record[primary])?.map((item) => ({ value: item }));
	const grouped = Object.entries(platformLists).filter(([name]) => list(record[name]) !== void 0);
	if (grouped.length) return grouped.flatMap(([name, platform]) => list(record[name])?.map((item) => ({
		value: item,
		platform
	})) ?? []);
	for (const name of listNames) {
		const rows = list(record[name]);
		if (rows) return rows.map((item) => ({ value: item }));
	}
	if (depth >= 3) return void 0;
	for (const name of [
		"data",
		"result",
		"payload",
		"response",
		"dataInfo",
		"itemList",
		"videoList",
		"commentList"
	]) {
		const rows = findRows(record[name], operation, depth + 1);
		if (rows) return rows;
	}
}
/** Read query rows and envelope metadata without collapsing exact IDs.
* @param body - Successful provider payload, already bounded by the Host.
* @param operation - Query that determines which embedded arrays are primary results.
* @param sent - Submitted filters, including an explicit platform for a platform hot list.
* @returns Root and inner fields together with ordered rows for display and indexing.
*/
function providerRows(body, operation, sent) {
	const payload = parseProvider(body);
	const root = providerRecord(payload);
	const data = root && Object.hasOwn(root, "data") ? root.data : payload;
	const rows = findRows(data, operation) ?? (data === null ? [] : [{ value: data }]);
	const platform = operation?.id === "S28Q6HUD" && sent?.platform ? hotPlatforms[sent.platform] : void 0;
	return {
		root,
		metadata: providerRecord(data),
		rows: platform ? rows.map((row) => ({
			...row,
			platform
		})) : rows
	};
}
/** Asynchronous pairs keyed by submission operation ID. */
const submittedTasks = new Map([
	["5AM3X4HZ", "LO93CE5K"],
	["8DCJW2ZF", "D4YT0XVJ"],
	["DCZW5V7A", "9UHXOXSF"],
	["HR8CU3GG", "6QSXFDZV"],
	["8TUUDDCJ", "PNNXJ463"],
	["SQ4FHFZX", "YYXG62WO"]
].map(([submitId, resultId]) => {
	const submit = operationById(submitId);
	const result = operationById(resultId);
	if (!submit || !result || submit.platform !== result.platform || !result.parameters.some((field) => field.name === "taskId")) throw new Error(`Invalid RedFox task pair ${submitId}/${resultId}`);
	return [submitId, {
		submit,
		result
	}];
}));
/** Asynchronous pairs keyed by result operation ID. */
const checkedTasks = new Map([...submittedTasks.values()].map((pair) => [pair.result.id, pair]));
function readyTime(value) {
	if (!value) return void 0;
	const date = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(" ", "T")}+08:00` : value;
	const timestamp = Date.parse(date);
	return Number.isFinite(timestamp) ? timestamp : void 0;
}
/** Read identifiers, readiness, and the explicit business state from a task response.
* @param body - Validated provider JSON from submission or a result check.
* @returns Task ID, earliest query time, and a recognized state when supplied.
*/
function describeTask(body) {
	const { root, metadata } = providerRows(body);
	const lowered = (firstProviderText(metadata ?? {}, ["status", "taskStatus"]) ?? firstProviderText(root ?? {}, ["status", "taskStatus"]))?.toLowerCase();
	const state = [
		"succeeded",
		"success",
		"completed"
	].includes(lowered ?? "") ? "completed" : [
		"failed",
		"cancelled",
		"canceled"
	].includes(lowered ?? "") ? "failed" : lowered === "processing" ? "processing" : ["pending", "queued"].includes(lowered ?? "") ? "pending" : void 0;
	return {
		providerId: firstProviderText(metadata ?? {}, ["taskId", "task_id"]) ?? firstProviderText(root ?? {}, ["taskId", "task_id"]),
		visibleAt: readyTime(firstProviderText(metadata ?? {}, ["visibleAfterTime"]) ?? firstProviderText(root ?? {}, ["visibleAfterTime"])),
		state
	};
}
//#endregion
//#region lib/types/history.js
/** Profile-local query history, indexed response rows, and durable task leases. */
const SCHEMA_VERSION$2 = 1;
const PAGE_SIZE = 30;
function openHistory(profile) {
	const directory = join(profile, "redfox-social");
	mkdirSync(directory, {
		recursive: true,
		mode: 448
	});
	const path = join(directory, "history.sqlite");
	closeSync(openSync(path, "a", 384));
	const db = new DatabaseSync(path);
	try {
		db.exec("PRAGMA busy_timeout = 1800; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;");
		const version = db.prepare("PRAGMA user_version").get()?.user_version;
		if (version === 0) db.exec(`
      CREATE TABLE runs (
        id TEXT PRIMARY KEY,
        operation_id TEXT NOT NULL, platform TEXT NOT NULL, category TEXT NOT NULL,
        parameters TEXT NOT NULL CHECK (json_valid(parameters)),
        parent_run_id TEXT REFERENCES runs(id), parent_position INTEGER,
        state TEXT NOT NULL CHECK (state IN ('running','succeeded','failed','interrupted')),
        created_at INTEGER NOT NULL, lease_until INTEGER NOT NULL, finished_at INTEGER,
        reason TEXT, row_count INTEGER NOT NULL DEFAULT 0,
        body TEXT CHECK (body IS NULL OR json_valid(body)),
        CHECK ((parent_run_id IS NULL) = (parent_position IS NULL))
      ) STRICT;
      CREATE INDEX runs_recency ON runs(created_at DESC, id DESC);
      CREATE INDEX runs_parent ON runs(parent_run_id, parent_position, created_at DESC);
      CREATE TABLE records (
        row_id INTEGER PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE, position INTEGER NOT NULL,
        platform TEXT NOT NULL, category TEXT NOT NULL, entity TEXT,
        title TEXT NOT NULL, author TEXT, published_at TEXT, captured_at INTEGER NOT NULL,
        UNIQUE (run_id, position)
      ) STRICT;
      CREATE INDEX records_recency ON records(captured_at DESC, row_id DESC);
      CREATE INDEX records_facets ON records(platform, category, captured_at DESC, row_id DESC);
      CREATE INDEX records_entity ON records(entity, captured_at DESC, row_id DESC) WHERE entity IS NOT NULL;
      CREATE VIRTUAL TABLE record_search USING fts5(title, author, excerpt, tokenize='trigram');
      CREATE TABLE tasks (
        id TEXT PRIMARY KEY REFERENCES runs(id) ON DELETE CASCADE,
        result_operation_id TEXT NOT NULL, provider_id TEXT,
        state TEXT NOT NULL CHECK (state IN ('submitting','pending','processing','completed','failed','uncertain')),
        visible_at INTEGER, checked_at INTEGER, next_check_at INTEGER, attempts INTEGER NOT NULL DEFAULT 0,
        claim TEXT, lease_until INTEGER,
        output_run_id TEXT REFERENCES runs(id), reason TEXT, UNIQUE(result_operation_id, provider_id),
        CHECK ((claim IS NULL) = (lease_until IS NULL))
      ) STRICT;
      CREATE INDEX tasks_due ON tasks(next_check_at) WHERE state IN ('pending','processing') AND provider_id IS NOT NULL;
      PRAGMA user_version = ${SCHEMA_VERSION$2};
    `);
		else if (version !== SCHEMA_VERSION$2) throw new Error("Unsupported social data database version");
		db.exec("COMMIT");
		return db;
	} catch (error) {
		db.close();
		throw error;
	}
}
const runDeletable = `(r.state <> 'running' AND NOT EXISTS (
  SELECT 1 FROM tasks active WHERE active.id = r.id AND active.state IN ('submitting', 'pending', 'processing')
))`;
const runColumns = `r.id, r.operation_id, r.platform, r.category, r.parameters, r.parent_run_id, r.parent_position,
  r.state, r.reason, r.created_at, r.finished_at, r.row_count, ${runDeletable} AS deletable`;
const taskColumns = "t.*, r.operation_id, r.platform, r.parameters, r.parent_run_id, r.parent_position, r.created_at";
const recordColumns = "d.run_id, d.position, d.platform, d.category, d.title, d.author, d.published_at, d.captured_at";
function parentOf(row) {
	return typeof row.parent_run_id === "string" && typeof row.parent_position === "number" ? {
		runId: row.parent_run_id,
		index: row.parent_position
	} : void 0;
}
function preparedFields(value) {
	const record = providerRecord(JSON.parse(String(value)));
	return Object.fromEntries(Object.entries(record ?? {}).flatMap(([key, field]) => typeof field === "string" ? [[key, field]] : []));
}
function runOf(row) {
	return {
		id: row.id,
		operationId: String(row.operation_id),
		platform: String(row.platform),
		category: row.category,
		parameters: preparedFields(row.parameters),
		createdAt: Number(row.created_at),
		finishedAt: number(row.finished_at),
		count: Number(row.row_count),
		state: row.state,
		reason: row.reason ?? void 0,
		parent: parentOf(row),
		deletable: row.deletable === 1
	};
}
function taskOf(row) {
	return {
		id: row.id,
		providerId: row.provider_id ?? void 0,
		submitOperationId: String(row.operation_id),
		resultOperationId: String(row.result_operation_id),
		platform: String(row.platform),
		parameters: preparedFields(row.parameters),
		state: row.state,
		submittedAt: Number(row.created_at),
		visibleAt: number(row.visible_at),
		checkedAt: number(row.checked_at),
		nextCheckAt: number(row.next_check_at),
		outputRunId: row.output_run_id ?? void 0,
		reason: row.reason ?? void 0,
		parent: parentOf(row)
	};
}
function number(value) {
	return typeof value === "number" ? value : void 0;
}
function resultOf(row) {
	return {
		runId: row.run_id,
		index: Number(row.position),
		platform: String(row.platform),
		category: row.category,
		title: String(row.title),
		author: typeof row.author === "string" ? row.author : void 0,
		publishedAt: typeof row.published_at === "string" ? row.published_at : void 0,
		capturedAt: Number(row.captured_at)
	};
}
const dateKeys = [
	"publishTime",
	"publishDate",
	"publishedAt",
	"publishedTime",
	"workPublishTime",
	"createTime",
	"create_time_str",
	"createdAt",
	"created",
	"gmtCreate",
	"takenAtDate",
	"timestamp",
	"takenAt",
	"create_time",
	"date"
];
const workKeys = {
	douyin: [[
		"workId",
		"awemeId",
		"aweme_id",
		"videoId"
	]],
	xiaohongshu: [["workId", "noteId"]],
	gongzhonghao: [["workUuid"], ["articleUrl", "workUrl"]],
	shipinhao: [
		["videoId"],
		["objectId"],
		["exportId", "eid"]
	],
	kuaishou: [["photoId"]],
	bilibili: [["bvId", "bvid"]],
	jinritoutiao: [["opusId", "workId"]],
	weibo: [["opusId"], ["mblogid"]],
	baijiahao: [["opusId", "articleId"], ["svId"]],
	zhihu: [["articleId"]],
	"tool-tiktok": [[
		"workId",
		"awemeId",
		"aweme_id"
	]],
	Youtube: [["videoId"]],
	"X(Twitter)": [["tweetId"]],
	Instagram: [["code", "shortcode"], ["mediaId"]],
	facebook: [["postId"], ["feedbackId"]]
};
const accountKeys = {
	douyin: [
		["uid", "userId"],
		["secUid", "secUserId"],
		["accountId", "uniqueName"]
	],
	xiaohongshu: [["userId", "accountUserid"], ["accountId", "redId"]],
	gongzhonghao: [["bizInfo", "bizKey"], ["wechatId", "account"]],
	kuaishou: [["threeXId"], ["kwaiId"]],
	bilibili: [["mid", "userId"]],
	jinritoutiao: [["uid"], ["secUid", "token"]],
	weibo: [["uid", "userId"]],
	baijiahao: [["uk", "secUid"]],
	zhihu: [[
		"uid",
		"userId",
		"urlToken"
	]],
	"tool-tiktok": [["secUserId"], ["userId"]],
	"X(Twitter)": [["userId", "restId"], ["username", "screenName"]],
	Instagram: [["id", "userId"], ["username"]],
	facebook: [["pageId"]]
};
const detailKeys = {
	"0OT1E306": ["workId"],
	UOM99OQI: ["photoId"],
	OE4KUEUO: ["videoId"],
	KR1LPTBF: ["workId"],
	TIN1NMTZ: ["bvId"],
	PAB6Z75Y: ["opusId"],
	I3CIBRI2: ["articleUrl"],
	XEO0QQNF: ["workUuid"],
	API_1792651427872: ["articleId"],
	QCP75W33: ["tweetId"],
	"609DF2IR": ["videoId"]
};
function identity(query, platform, record) {
	const { category, id: operationId } = query.operation;
	if (category === "media" || query.operation.platform === "all") return void 0;
	const type = category === "rank" ? "content" : category;
	const keys = type === "account" ? accountKeys[platform] : type === "comment" ? [[
		"commentId",
		"cid",
		"comment_id"
	]] : workKeys[platform];
	for (const names of keys ?? []) {
		const sent = detailKeys[operationId]?.filter((name) => names.includes(name)) ?? [];
		const value = firstProviderText(record, names) ?? firstProviderText(query.parameters, sent);
		if (value) return JSON.stringify([
			platform,
			type,
			names[0],
			value
		]);
	}
}
function publication(value) {
	if (!value) return void 0;
	if (/^\d{10}(?:\d{3})?$/.test(value)) return (/* @__PURE__ */ new Date(Number(value) * (value.length === 10 ? 1e3 : 1))).toISOString();
	return value.slice(0, 64);
}
function indexRows(query, body) {
	return providerRows(body, query.operation, query.parameters).rows.map(({ value, platform: group }) => {
		const platform = group ?? query.operation.platform;
		const category = query.operation.category;
		const record = providerRecord(value) ?? {};
		const authorRecord = providerRecord(record.author) ?? providerRecord(record.authorData) ?? providerRecord(record.user) ?? {};
		const author = firstProviderText(record, [
			"authorName",
			"authorNickname",
			"accountNickname",
			"accountName",
			"publisherName",
			"nickname"
		]) ?? firstProviderText(authorRecord, [
			"nickname",
			"username",
			"name",
			"userName",
			"displayName"
		]);
		const excerpt = firstProviderText(record, [
			"articleContent",
			"content",
			"workDesc",
			"caption",
			"captionText",
			"description",
			"text",
			"summary",
			"signature"
		]) ?? providerText(value) ?? "";
		return {
			platform,
			category,
			title: (firstProviderText(record, [
				"title",
				"articleTitle",
				"workTitle",
				"videoTitle",
				"hotWord",
				"word"
			]) ?? (category === "account" ? author : void 0) ?? excerpt.split("\n")[0] ?? "").slice(0, 240),
			author: author?.slice(0, 200),
			excerpt: excerpt.slice(0, 16384),
			publishedAt: publication(firstProviderText(record, dateKeys)),
			entity: identity(query, platform, record)
		};
	});
}
function constraints(filter, alias) {
	const parts = [];
	const args = [];
	function add(clause, value) {
		if (value === void 0) return;
		parts.push(clause);
		args.push(value);
	}
	const date = alias === "r" ? "r.created_at" : "d.captured_at";
	add(`${alias}.platform = ?`, filter.platform);
	add(`${alias}.category = ?`, filter.category);
	add(`${date} >= ?`, filter.from);
	add(`${date} < ?`, filter.to);
	if (alias === "r") add("instr(lower(r.parameters), lower(?)) > 0", filter.term);
	else {
		add("instr(lower(d.author), lower(?)) > 0", filter.author);
		add("d.published_at >= ?", filter.publishedFrom);
		add("d.published_at < ?", filter.publishedTo);
		if (filter.term && Array.from(filter.term).length >= 3) add("d.row_id IN (SELECT rowid FROM record_search WHERE record_search MATCH ?)", `"${filter.term.replaceAll("\"", "\"\"")}"`);
		else add("d.row_id IN (SELECT rowid FROM record_search WHERE instr(lower(title || ' ' || author || ' ' || excerpt), lower(?)) > 0)", filter.term);
	}
	return {
		sql: parts.length ? `WHERE ${parts.join(" AND ")}` : "",
		args
	};
}
function page(rows, convert) {
	return {
		items: rows.slice(0, PAGE_SIZE).map(convert),
		more: rows.length > PAGE_SIZE
	};
}
/** Create the transactional store for one profile.
* @param profile - Active Harness profile directory.
* @returns Query, task, search, and disposal operations over one private SQLite database.
*/
function createHistory(profile) {
	const db = openHistory(profile);
	let closed = false;
	function transaction(work) {
		db.exec("BEGIN IMMEDIATE");
		try {
			const result = work();
			db.exec("COMMIT");
			return result;
		} catch (error) {
			db.exec("ROLLBACK");
			throw error;
		}
	}
	function task(id) {
		const row = db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id WHERE t.id = ?`).get(id);
		return row && taskOf(row);
	}
	function hasResult(reference) {
		return db.prepare("SELECT 1 FROM records WHERE run_id = ? AND position = ?").get(reference.runId, reference.index) !== void 0;
	}
	function insertRun(query, at, expiry) {
		const id = randomUUID();
		db.prepare(`INSERT INTO runs (
      id, operation_id, platform, category, parameters, parent_run_id, parent_position, state, created_at, lease_until
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'running', ?, ?)`).run(id, query.operation.id, query.operation.platform, query.operation.category, JSON.stringify(query.parameters), query.parent?.runId ?? null, query.parent?.index ?? null, at, expiry);
		return id;
	}
	function expire(at) {
		db.prepare(`UPDATE tasks SET state = 'uncertain', reason = 'taskUncertain'
      WHERE state = 'submitting' AND id IN (SELECT id FROM runs WHERE lease_until <= ?)`).run(at);
		db.prepare(`UPDATE runs SET state = 'interrupted', finished_at = ?, reason = 'timeout'
      WHERE state = 'running' AND lease_until <= ?`).run(at, at);
	}
	function recordRun(id, query, result, at, index) {
		const rows = result.ok && index ? indexRows(query, result.body) : [];
		if (!db.prepare("UPDATE runs SET state = ?, finished_at = ?, reason = ?, row_count = ?, body = ? WHERE id = ?").run(result.ok ? "succeeded" : "failed", at, result.ok ? null : result.reason, rows.length, result.ok ? result.body : null, id).changes || !rows.length) return;
		const add = db.prepare(`INSERT INTO records (run_id, position, platform, category, entity, title, author, published_at, captured_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
		const tokens = db.prepare("INSERT INTO record_search(rowid,title,author,excerpt) VALUES (?, ?, ?, ?)");
		rows.forEach((row, position) => {
			const inserted = add.run(id, position, row.platform, row.category, row.entity ?? null, row.title, row.author ?? null, row.publishedAt ?? null, at);
			tokens.run(inserted.lastInsertRowid, row.title, row.author ?? "", row.excerpt);
		});
	}
	return {
		hasResult,
		expire,
		task,
		begin(query, at, expiry) {
			return transaction(() => {
				const id = insertRun(query, at, expiry);
				const pair = submittedTasks.get(query.operation.id);
				if (pair) db.prepare("INSERT INTO tasks(id,result_operation_id,state) VALUES (?,?,'submitting')").run(id, pair.result.id);
				return id;
			});
		},
		finish(id, query, result, at, pollDelay) {
			return transaction(() => {
				const pair = submittedTasks.get(query.operation.id);
				recordRun(id, query, result, at, pair === void 0);
				if (!pair) return void 0;
				const observed = result.ok ? describeTask(result.body) : void 0;
				const providerId = observed?.providerId;
				if (providerId) {
					const existing = db.prepare("SELECT id FROM tasks WHERE result_operation_id = ? AND provider_id = ?").get(pair.result.id, providerId);
					if (existing) {
						db.prepare("UPDATE tasks SET state = 'uncertain', reason = 'taskUncertain' WHERE id = ?").run(id);
						return task(existing.id);
					}
					const readyAt = observed.visibleAt;
					db.prepare(`UPDATE tasks SET provider_id = ?, state = 'pending', visible_at = ?, next_check_at = ?, reason = NULL
            WHERE id = ?`).run(providerId, readyAt ?? null, Math.max(readyAt ?? 0, at + pollDelay), id);
				} else {
					const definitive = !result.ok && [
						"auth",
						"forbidden",
						"balance",
						"providerParameters",
						"rateLimit"
					].includes(result.reason);
					db.prepare("UPDATE tasks SET state = ?, reason = ? WHERE id = ?").run(definitive ? "failed" : "uncertain", result.ok ? "taskUncertain" : result.reason, id);
				}
				return task(id);
			});
		},
		due(at) {
			const row = db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id
        WHERE t.state IN ('pending','processing') AND t.next_check_at <= ? AND (t.lease_until IS NULL OR t.lease_until <= ?)
        ORDER BY t.next_check_at LIMIT 1`).get(at, at);
			return row && taskOf(row);
		},
		claim(id, at, expires) {
			const claim = randomUUID();
			return db.prepare(`UPDATE tasks SET claim = ?, lease_until = ?
        WHERE id = ? AND provider_id IS NOT NULL AND state IN ('pending','processing')
          AND (lease_until IS NULL OR lease_until <= ?)`).run(claim, expires, id, at).changes ? claim : void 0;
		},
		taskByProvider(operationId, providerId) {
			const row = db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id
        WHERE t.result_operation_id = ? AND t.provider_id = ?`).get(operationId, providerId);
			return row && taskOf(row);
		},
		finishCheck(id, claim, query, result, at, delay, maxDelay, maxChecks) {
			return transaction(() => {
				const current = db.prepare(`SELECT t.attempts, t.provider_id, t.state, r.parent_run_id, r.parent_position
          FROM tasks t JOIN runs r ON r.id = t.id WHERE t.id = ? AND t.claim = ?`).get(id, claim);
				if (!current) return task(id);
				const observation = result.ok ? describeTask(result.body) : void 0;
				const matched = !observation?.providerId || observation.providerId === current.provider_id;
				const state = matched ? observation?.state ?? current.state : current.state;
				const reason = result.ok ? observation?.state && matched ? null : "invalidResponse" : result.reason;
				const attempts = Number(current.attempts) + 1;
				const canRetry = attempts < maxChecks && (state === "pending" || state === "processing") && (reason === null || [
					"network",
					"timeout",
					"cancelled",
					"rateLimit",
					"provider",
					"invalidResponse"
				].includes(reason));
				const wait = Math.min(delay * 2 ** Math.min(attempts - 1, 12), maxDelay);
				const next = canRetry ? Math.max(observation?.visibleAt ?? 0, at + wait) : null;
				let output;
				if (state === "completed" && result.ok) {
					output = insertRun({
						...query,
						parent: parentOf(current)
					}, at, at);
					recordRun(output, query, result, at, true);
				}
				db.prepare(`UPDATE tasks SET state = ?, checked_at = ?, next_check_at = ?, attempts = ?, reason = ?,
          claim = NULL, lease_until = NULL, output_run_id = COALESCE(?, output_run_id) WHERE id = ?`).run(state, at, next, attempts, reason, output ?? null, id);
				return task(id);
			});
		},
		deleteRuns(ids) {
			return transaction(() => {
				const selected = "SELECT value FROM json_each(?)";
				const values = JSON.stringify(ids);
				if (db.prepare(`SELECT 1 FROM runs r WHERE r.id IN (${selected}) AND NOT ${runDeletable}`).get(values)) return void 0;
				db.prepare(`UPDATE runs SET parent_run_id = NULL, parent_position = NULL WHERE parent_run_id IN (${selected})`).run(values);
				db.prepare(`UPDATE tasks SET output_run_id = NULL WHERE output_run_id IN (${selected})`).run(values);
				db.prepare(`DELETE FROM record_search WHERE rowid IN (SELECT row_id FROM records WHERE run_id IN (${selected}))`).run(values);
				return Number(db.prepare(`DELETE FROM runs WHERE id IN (${selected})`).run(values).changes);
			});
		},
		attach(id, providerId, at) {
			return transaction(() => {
				const existing = task(id);
				if (!existing || existing.state !== "uncertain" || existing.providerId) return void 0;
				if (db.prepare("SELECT 1 FROM tasks WHERE result_operation_id = ? AND provider_id = ?").get(existing.resultOperationId, providerId)) return;
				db.prepare("UPDATE tasks SET provider_id = ?, state = 'pending', next_check_at = ?, reason = NULL WHERE id = ?").run(providerId, at, id);
				return task(id);
			});
		},
		run(id) {
			const row = db.prepare(`SELECT ${runColumns}, r.body FROM runs r WHERE r.id = ?`).get(id);
			return row && typeof row.body === "string" ? {
				run: runOf(row),
				body: row.body
			} : void 0;
		},
		history(filter) {
			const { sql, args } = constraints(filter, "r");
			return page(db.prepare(`SELECT ${runColumns} FROM runs r ${sql} ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`).all(...args, 31, filter.offset), runOf);
		},
		records(filter) {
			const { sql, args } = constraints(filter, "d");
			return page(db.prepare(`SELECT ${recordColumns} FROM records d ${sql} ORDER BY d.captured_at DESC, d.row_id DESC LIMIT ? OFFSET ?`).all(...args, 31, filter.offset), resultOf);
		},
		tasks(filter) {
			const { sql, args } = constraints(filter, "r");
			return page(db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id ${sql}
        ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`).all(...args, 31, filter.offset), taskOf);
		},
		related(source, offset) {
			const same = `(r.parent_run_id = ? AND r.parent_position = ?) OR EXISTS (
        SELECT 1 FROM records src JOIN records origin ON origin.entity = src.entity
        WHERE src.run_id = ? AND src.position = ? AND origin.run_id = r.parent_run_id AND origin.position = r.parent_position
      )`;
			const values = [
				source.runId,
				source.index,
				source.runId,
				source.index,
				31,
				offset
			];
			return {
				runs: page(db.prepare(`SELECT ${runColumns} FROM runs r WHERE (${same}) AND r.body IS NOT NULL
          ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`).all(...values), runOf),
				tasks: page(db.prepare(`SELECT ${taskColumns} FROM tasks t JOIN runs r ON r.id = t.id WHERE ${same}
          ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`).all(...values), taskOf),
				observations: page(db.prepare(`SELECT ${recordColumns} FROM records src JOIN records d ON d.entity = src.entity
          WHERE src.run_id = ? AND src.position = ? AND src.row_id <> d.row_id
          ORDER BY d.captured_at DESC, d.row_id DESC LIMIT ? OFFSET ?`).all(source.runId, source.index, 31, offset), resultOf)
			};
		},
		close() {
			if (closed) return;
			closed = true;
			db.close();
		}
	};
}
//#endregion
//#region lib/types/image-workspace.js
const referenceLimit = 10 * 1024 * 1024;
const resultLimit = 25 * 1024 * 1024;
const ratios = new Set([
	"1:1",
	"2:3",
	"3:2",
	"3:4",
	"4:3",
	"9:16",
	"16:9",
	"21:9"
]);
const invalid$1 = {
	ok: false,
	reason: "invalid"
};
function record$1(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : void 0;
}
function reference(value) {
	if (value === void 0 || value === null || value === "") return void 0;
	if (typeof value !== "string") return false;
	const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/u.exec(value);
	if (!match?.[1] || !match[2]) return false;
	const bytes = Buffer.from(match[2], "base64");
	if (!bytes.length || bytes.length > referenceLimit || bytes.toString("base64") !== match[2]) return false;
	return {
		type: match[1],
		bytes,
		data: value
	};
}
function generatedBytes(value) {
	const data = record$1(value)?.data;
	if (!Array.isArray(data) || data.length < 1) return void 0;
	const first = record$1(data[0]);
	if (typeof first?.b64_json !== "string") return void 0;
	const bytes = Buffer.from(first.b64_json, "base64");
	return bytes.length > 0 && bytes.length <= resultLimit ? bytes : void 0;
}
function mediaType$1(bytes) {
	if (bytes.subarray(0, 3).equals(Buffer.from([
		255,
		216,
		255
	]))) return "image/jpeg";
	if (bytes.subarray(0, 8).equals(Buffer.from([
		137,
		80,
		78,
		71,
		13,
		10,
		26,
		10
	]))) return "image/png";
	if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
}
function safeMessage(error) {
	if (error instanceof Error) return error.message.replace(/sk-[a-z0-9-]{12,}/giu, "[redacted]").slice(0, 300);
	return "图片生成失败，请检查图片插件配置后重试。";
}
/** Submit one validated image request through the optional DSH image plugin.
* @param value - Parsed browser request.
* @param image - Current image service, when enabled.
* @param store - Profile-local durable store.
* @param signal - Browser, plugin lifetime, and request cancellation.
* @returns The settled durable generation record or a structured refusal.
*/
async function generateWorkspaceImage(value, image, store, signal) {
	if (!image) return {
		ok: false,
		reason: "imageUnavailable"
	};
	const input = record$1(value);
	const prompt = typeof input?.prompt === "string" ? input.prompt.trim() : "";
	const aspectRatio = typeof input?.aspectRatio === "string" ? input.aspectRatio : "";
	const requestKey = typeof input?.requestId === "string" ? input.requestId : "";
	const source = reference(input?.reference);
	if (!prompt || prompt.length > 4e3 || !ratios.has(aspectRatio) || !/^[A-Za-z0-9-]{1,80}$/u.test(requestKey) || source === false) return invalid$1;
	const model = image.models.find((entry) => entry.id === image.defaultModel);
	if (!model) return {
		ok: false,
		reason: "imageUnavailable"
	};
	const claim = store.beginImage({
		requestKey,
		prompt,
		aspectRatio,
		model: model.id,
		...source && {
			referenceType: source.type,
			referenceBytes: source.bytes
		}
	});
	if (claim.kind === "conflict") return invalid$1;
	if (claim.kind === "existing") return {
		ok: true,
		generation: claim.generation
	};
	const id = claim.id;
	try {
		const serviceInput = {
			model: model.id,
			prompt,
			aspect_ratio: aspectRatio,
			response_format: "b64_json",
			...model.family === "banana" ? { image_size: "2K" } : {
				output_format: "webp",
				quality: "medium"
			}
		};
		const options = {
			signal,
			idempotencyKey: `redfox-social:${requestKey}`
		};
		const result = source ? await image.edit({
			...serviceInput,
			images: [source.data]
		}, options) : await image.generate(serviceInput, options);
		signal.throwIfAborted();
		const bytes = generatedBytes(result);
		const type = bytes && mediaType$1(bytes);
		if (!bytes || !type) {
			const generation = store.failImage(id, "图片插件没有返回可保存的 JPEG、PNG 或 WebP 图片。");
			return generation ? {
				ok: true,
				generation
			} : {
				ok: false,
				reason: "storage"
			};
		}
		const generation = store.succeedImage(id, type, bytes);
		return generation ? {
			ok: true,
			generation
		} : {
			ok: false,
			reason: "storage"
		};
	} catch (error) {
		const generation = store.failImage(id, safeMessage(error), signal.aborted);
		return generation ? {
			ok: true,
			generation
		} : {
			ok: false,
			reason: "storage"
		};
	}
}
/** Return a durable generated image with a browser-safe content type.
* @param store - Profile-local durable store.
* @param id - Requested generation ID.
* @returns Saved media bytes or no record.
*/
function readWorkspaceImage(store, id) {
	if (!id || !/^[0-9a-f-]{36}$/iu.test(id)) return void 0;
	return store.image(id);
}
//#endregion
//#region lib/types/manual-publication-contract.js
/** Reply formats and official destinations for a reviewed platform draft. */
/** Owner-only export route for the selected saved revision. */
const MANUAL_PUBLICATION_PATH = "/api/redfox-social.editorial-manual-package";
/** Official creator destinations included with a publication package. */
const manualCreatorUrls = {
	xiaohongshu: "https://creator.xiaohongshu.com/publish/publish?source=official",
	douyin: "https://creator.douyin.com/creator-micro/content/upload",
	gongzhonghao: "https://mp.weixin.qq.com",
	shipinhao: "https://channels.weixin.qq.com/platform/post/create",
	kuaishou: "https://cp.kuaishou.com/article/publish/video",
	bilibili: "https://member.bilibili.com",
	jinritoutiao: "https://mp.toutiao.com/profile_v4/graphic/publish",
	weibo: "https://weibo.com",
	zhihu: "https://zhuanlan.zhihu.com/write",
	x: "https://x.com/compose/post",
	juejin: "https://juejin.cn/editor/drafts/new?v=2"
};
/** Resolve the values to review, copy, and export for a platform.
* @param post - Validated editorial fields.
* @param platform - Target platform with its own overrides.
* @returns Effective fields, or undefined when there is no version or publishable content.
*/
function manualPublicationContent(post, platform) {
	const variant = post.variants.find((item) => item.platform === platform);
	if (!variant) return;
	const { title, body, topics } = publicationTextFor(post, variant);
	const sourceBody = variant.body.trim() || post.body.trim();
	const mediaAssets = variant.mediaAssets ?? post.mediaAssets;
	if (!title && !body && !mediaAssets.length && !post.media.length) return;
	return {
		title,
		body,
		sourceBody,
		topics,
		mediaAssets,
		mediaLinks: post.media,
		wechatTheme: variant.wechatTheme ?? "refined-blue",
		wechatKind: variant.wechatKind ?? "article",
		...variant.wechatAuthor && { wechatAuthor: variant.wechatAuthor },
		...variant.wechatSourceUrl && { wechatSourceUrl: variant.wechatSourceUrl }
	};
}
/** Format topics as plain-text hashtags.
* @param topics - Saved topic names.
* @returns Plain text suitable for the post caption or topic picker.
*/
function manualTopicText(topics) {
	return topics.map((topic) => "#" + topic.replace(/\s+/gu, "")).join(" ");
}
/** Copy the reviewed body with each missing hashtag appended once.
* @param content - Saved source text and selected topics.
* @returns Plain text preserving source text and existing hashtags.
*/
function manualBodyText(content) {
	const source = content.sourceBody.replace(/https?:\/\/[^\s<>]+/gu, "");
	const seen = /* @__PURE__ */ new Set();
	const remaining = manualTopicText(content.topics).split(" ").filter((topic) => {
		if (!topic || seen.has(topic.toLowerCase())) return false;
		seen.add(topic.toLowerCase());
		const name = topic.slice(1).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
		return !new RegExp("[#＃]" + name + "(?![\\p{L}\\p{N}\\p{M}_])", "iu").test(source);
	}).join(" ");
	return [content.sourceBody, remaining].filter(Boolean).join("\n\n");
}
/** Compose a copy-ready full draft with the reviewed title.
* @param content - Reviewed platform title, body, and topics.
* @returns Title and copy-ready body as plain text.
*/
function manualFullText(content) {
	return [content.title, manualBodyText(content)].filter(Boolean).join("\n\n");
}
//#endregion
//#region lib/types/studio-asset-source.js
/** Read bounded bytes or open a stream from a database-authorized Studio artifact. */
function openAsset(source) {
	const fd = openSync(source.path, constants.O_RDONLY | constants.O_NOFOLLOW);
	try {
		const stat = fstatSync(fd);
		if (!stat.isFile() || stat.size !== source.bytes) throw new Error("Studio artifact changed while opening");
		return fd;
	} catch (error) {
		closeSync(fd);
		throw error;
	}
}
/** Load a legacy blob or a small file for browser operations that require a byte array.
* @param source - Database-authorized file identity.
* @param limit - Maximum bytes allowed by the caller.
* @returns Bytes in memory or undefined when the asset exceeds that limit.
*/
function readStudioAsset(source, limit) {
	if (source.bytes > limit) return void 0;
	if (source.storage === "blob") return source.data;
	const fd = openAsset(source);
	try {
		const bytes = Buffer.allocUnsafe(source.bytes);
		let offset = 0;
		while (offset < bytes.length) {
			const count = readSync(fd, bytes, offset, bytes.length - offset, offset);
			if (!count) throw new Error("Studio artifact became shorter while reading");
			offset += count;
		}
		return bytes;
	} finally {
		closeSync(fd);
	}
}
/** Open a complete asset or one HTTP byte range without materializing disk files.
* @param source - Database-authorized file identity.
* @param signal - Stops the disk read when the consumer leaves.
* @param range - Inclusive byte offsets, limited to the verified file size.
* @returns An owned Node stream whose close releases any file descriptor.
*/
function streamStudioAsset(source, signal, range) {
	if (source.storage === "blob") {
		const data = range ? source.data.subarray(range.from, range.to + 1) : source.data;
		return Readable.from([data], {
			objectMode: false,
			signal
		});
	}
	const fd = openAsset(source);
	try {
		return createReadStream(source.path, {
			fd,
			signal,
			start: range?.from ?? 0,
			end: range?.to ?? source.bytes - 1
		});
	} catch (error) {
		closeSync(fd);
		throw error;
	}
}
/** Adapt a byte stream to the Fetch response consumed by the owner route.
* @param stream - Node stream that closes its source on cancellation.
* @returns A byte-counted stream for Fetch without expanding its queue under backpressure.
*/
function studioResponseBody(stream) {
	return Readable.toWeb(stream, { strategy: {
		highWaterMark: stream.readableHighWaterMark,
		size: (chunk) => chunk.byteLength
	} });
}
//#endregion
//#region lib/types/wechat-package-html.js
const imageTag = /<img src="([^"]*)" alt="([^"]*)"[^>]*>/gu;
/** Identify Markdown's explicit library image references.
* @param body - Saved article Markdown.
* @returns Local image IDs required for its portable HTML.
*/
function wechatPackageReferences(body) {
	const references = /* @__PURE__ */ new Set();
	for (const [, source] of renderWechatMarkdown(body).matchAll(imageTag)) {
		if (!source) continue;
		const id = referencedStudioImage(source);
		if (id) references.add(id);
	}
	return references;
}
function escapeMarkup(value) {
	return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;");
}
function imageMarkup(source, escapedLabel) {
	return `<img src="${escapeMarkup(source)}" alt="${escapedLabel}" style="max-width:100%;height:auto;vertical-align:middle" />`;
}
function originalLink(value) {
	if (!value) return "";
	try {
		const url = new URL(value);
		return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
	} catch (error) {
		if (error instanceof TypeError) return "";
		throw error;
	}
}
/** Render sanitized Markdown with inline styles and reviewed media only.
* @param title - Plain title of the saved platform revision.
* @param body - Markdown authored in the editorial editor.
* @param images - Images selected for the revision with safe, producer-owned URLs.
* @param theme - Saved article palette shared with the DSH WeChat editor.
* @param document - Include standalone HTML chrome, rather than the clipboard article fragment.
* @param metadata - Optional author and original-link fields.
* @returns Passive article markup without executable elements or remote image requests.
*/
function renderWechatPackageHtml(title, body, images, theme, document, metadata = {}) {
	const { accent, ink, muted, tint } = wechatStyle[theme];
	const paragraph = "margin:0 0 1em;overflow-wrap:anywhere";
	const inlineStyles = {
		h1: `color:${accent};font-size:24px;font-weight:600;margin:1.2em 0 .6em;line-height:1.4`,
		h2: `color:${accent};font-size:21px;font-weight:600;margin:1.2em 0 .6em;line-height:1.45`,
		h3: `color:${accent};font-size:18px;font-weight:600;margin:1em 0 .5em;line-height:1.5`,
		p: paragraph,
		blockquote: `margin:1em 0;padding:.6em 1em;border-left:3px solid ${accent};background:${tint};color:${muted}`,
		pre: `margin:1em 0;padding:.75em;background:${tint};white-space:pre-wrap;overflow-wrap:anywhere`,
		table: "border-collapse:collapse;width:100%;margin:1em 0",
		td: `border:1px solid ${muted};padding:.35em .55em`,
		th: `border:1px solid ${muted};padding:.35em .55em;background:${tint}`,
		a: `color:${accent};text-decoration:underline`
	};
	const used = /* @__PURE__ */ new Set();
	const markup = renderWechatMarkdown(body, theme).replace(imageTag, (_tag, source, escapedAlt) => {
		if (metadata.wechatKind === "image") return escapedAlt;
		const id = referencedStudioImage(source);
		const matches = images.filter((image) => id ? image.id === id : image.name === source || encodeURI(image.name) === source);
		const image = matches.length === 1 ? matches[0] : void 0;
		if (!image) return escapedAlt ? `<span>${escapedAlt}</span>` : "";
		used.add(image.id);
		return imageMarkup(image.src, escapedAlt || escapeMarkup(image.name));
	}).replace(/<([a-z][a-z0-9]*)(?=[\s>])/gu, (tag, name) => {
		const style = Object.hasOwn(inlineStyles, name) ? inlineStyles[name] : void 0;
		return style ? `${tag} style="${style}"` : tag;
	});
	const extra = images.filter((image) => !used.has(image.id)).map((image) => `<p style="${paragraph}">${imageMarkup(image.src, escapeMarkup(image.name))}</p>`).join("\n");
	const heading = title ? `<h1 style="${inlineStyles.h1}">${escapeMarkup(title)}</h1>` : "";
	const byline = metadata.wechatAuthor ? `<p style="color:${muted};margin:0 0 1.25em">${escapeMarkup(metadata.wechatAuthor)}</p>` : "";
	const sourceUrl = originalLink(metadata.wechatSourceUrl);
	const article = `<article style="box-sizing:border-box;margin:0 auto;max-width:740px;padding:24px;color:${ink};font-size:16px;line-height:1.85">${heading}${byline}${markup}${extra}${sourceUrl ? `<p><a style="${inlineStyles.a}" href="${escapeMarkup(sourceUrl)}">${escapeMarkup(sourceUrl)}</a></p>` : ""}</article>`;
	if (!document) return article;
	return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: file: 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escapeMarkup(title)}</title>
</head><body>${article}</body></html>
`;
}
//#endregion
//#region lib/types/manual-publication.js
/** Owner export of a reviewed revision and the actual media stored by the plugin. */
const formats = [
	"zip",
	"html",
	"clipboard",
	"check",
	"check-html"
];
const WECHAT_IMAGE_MESSAGE_LIMIT = 20;
const mediaExtensions = {
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/webp": "webp",
	"image/gif": "gif",
	"image/bmp": "bmp",
	"image/avif": "avif",
	"video/mp4": "mp4",
	"video/webm": "webm",
	"video/quicktime": "mov",
	"video/x-matroska": "mkv",
	"video/x-msvideo": "avi",
	"video/x-flv": "flv",
	"video/mp2t": "ts"
};
function failure$2(reason, status) {
	return Response.json({
		ok: false,
		reason
	}, {
		status,
		headers: { "cache-control": "no-store" }
	});
}
function resolveAssets(studio, ids) {
	const assets = [];
	for (const id of ids) {
		const item = studio.artifactInfo(id);
		const extension = item && mediaExtensions[item.mediaType];
		if (item?.kind !== "asset" || !extension) return;
		assets.push({
			item,
			path: `media/${String(assets.length + 1).padStart(2, "0")}.${extension}`
		});
	}
	return assets;
}
function loadAsset(studio, asset) {
	const file = studio.artifact(asset.item.id);
	if (file?.kind !== "asset" || file.mediaType !== asset.item.mediaType || file.bytes !== asset.item.bytes) return;
	return file;
}
async function* zipChunks(entries, signal) {
	const queued = [];
	const archive = new Zip((error, data) => {
		if (error) throw error;
		if (data.byteLength) queued.push(data);
	});
	try {
		for (const entry of entries) {
			signal.throwIfAborted();
			const member = new ZipPassThrough(entry.path);
			archive.add(member);
			for await (const chunk of entry.read()) {
				signal.throwIfAborted();
				member.push(chunk, false);
				yield* queued.splice(0);
			}
			member.push(new Uint8Array(), true);
			yield* queued.splice(0);
		}
		archive.end();
		yield* queued.splice(0);
	} finally {
		archive.terminate();
	}
}
function instructions(platform, wechatKind) {
	const creatorUrl = manualCreatorUrls[platform];
	const notes = platform === "gongzhonghao" && wechatKind === "image" ? ["打开 image-message.html 核对说明和图片顺序。在公众号首页创建图片消息，按顺序上传素材并粘贴配文。", "Open image-message.html to preview the caption and image order. Create an image message on the creator homepage, then upload the files in order and paste the caption."] : {
		gongzhonghao: ["打开 article.html 预览排版。在官网粘贴正文后检查图片，按需重新上传正文图，并选择封面。", "Open article.html to preview the layout. After pasting, verify inline images, upload them where needed, and select the cover."],
		bilibili: ["上传视频，选好分区和声明，再核对封面、标题、简介和标签。", "Upload the video, select its category and declaration, then check the cover, title, description, and tags."],
		juejin: ["在文章编辑器中核对 Markdown 排版、分类、标签和摘要，再提交公开发布。", "Review the Markdown layout, category, tags, and summary in the article editor before committing the post."],
		xiaohongshu: ["选择图文或视频笔记，核对首图和图片顺序，按需在官方编辑器中选取话题。", "Choose an image or video note, check the cover and image order, and select topics in the official editor as needed."]
	}[platform];
	return [
		"人工发布",
		creatorUrl,
		"1. 解压稿件包，核对标题、正文、话题和 media 目录中的素材。manifest.json 记录素材原名和文件名。",
		"2. 登录上方官网，选择正确账号，将文案粘贴到对应字段，上传本地素材。media-links.txt 中的链接需自行处理。",
		...notes ? [notes[0]] : [],
		"3. 在官网核对预览、素材授权、话题、封面及平台要求的声明，然后确认发布。",
		"4. 将公开作品链接回填到工作台。",
		"",
		"Manual publishing",
		creatorUrl,
		"1. Extract the archive. Check the title, body, topics, and files under media/. The manifest maps file names to the original asset names.",
		"2. Sign in to the official creator page, verify the selected account, paste the text, and upload the local files. Handle the references in media-links.txt separately.",
		...notes ? [notes[1]] : [],
		"3. Check the preview, asset rights, topics, cover, and required platform disclosures. Publish from the official editor.",
		"4. Record the public work link in the workbench.",
		""
	].join("\n");
}
function imageRefs(assets) {
	return assets.filter((asset) => asset.item.mediaType.startsWith("image/"));
}
function zipEntries(post, platform, content, assets, studio, signal) {
	const creatorUrl = manualCreatorUrls[platform];
	const wechat = platform === "gongzhonghao";
	const articleFile = content.wechatKind === "image" ? "image-message.html" : "article.html";
	const manifest = {
		formatVersion: 1,
		mode: "manual",
		platform,
		creatorUrl,
		postId: post.id,
		revision: post.revision,
		reviewed: true,
		title: content.title,
		topics: content.topics,
		bodyFile: "body.md",
		mediaLinks: content.mediaLinks,
		...wechat && {
			articleFile,
			wechatTheme: content.wechatTheme,
			wechatKind: content.wechatKind,
			wechatAuthor: content.wechatAuthor,
			wechatSourceUrl: content.wechatSourceUrl
		},
		media: assets.map(({ item, path }) => ({
			file: path,
			originalName: item.title,
			mimeType: item.mediaType,
			bytes: item.bytes
		}))
	};
	const files = {
		"title.txt": content.title,
		"body.md": content.body,
		"topics.txt": content.topics.join("\n"),
		"full-text.txt": manualFullText(content),
		"media-links.txt": content.mediaLinks.join("\n"),
		"README.txt": instructions(platform, content.wechatKind),
		"manifest.json": JSON.stringify(manifest, null, 2) + "\n",
		...wechat && {
			[articleFile]: renderWechatPackageHtml(content.title, content.body, imageRefs(assets).map(({ item, path }) => ({
				id: item.id,
				name: item.title,
				src: path
			})), content.wechatTheme, true, content),
			"author.txt": content.wechatAuthor ?? "",
			"original-link.txt": content.wechatSourceUrl ?? ""
		}
	};
	return [...Object.entries(files).map(([path, value]) => ({
		path,
		read: () => [strToU8(value)]
	})), ...assets.map((asset) => ({
		path: asset.path,
		async *read() {
			const source = loadAsset(studio, asset);
			if (!source) throw new Error("Reviewed publication asset is unavailable");
			let bytes = 0;
			for await (const chunk of streamStudioAsset(source, signal)) {
				if (!(chunk instanceof Uint8Array)) throw new Error("Reviewed publication asset did not yield bytes");
				bytes += chunk.byteLength;
				yield chunk;
			}
			if (bytes !== source.bytes) throw new Error("Reviewed publication asset was truncated");
		}
	}))];
}
function responseHeaders(type, filename) {
	const headers = new Headers({
		"cache-control": "no-store",
		"content-type": type,
		"x-content-type-options": "nosniff",
		"cross-origin-resource-policy": "same-origin"
	});
	if (filename) headers.set("content-disposition", `attachment; filename="${filename}"`);
	return headers;
}
function inlineWechatTemplate(content, assets, asDocument) {
	const token = `redfox-image-${randomUUID()}-`;
	const images = assets.map(({ item }, index) => ({
		id: item.id,
		name: item.title,
		src: token + index + "-"
	}));
	return renderWechatPackageHtml(content.title, content.body, images, content.wechatTheme, asDocument, content).split(new RegExp(token + "(\\d+)-", "gu")).map((value, index) => {
		if (index % 2 === 0) return value;
		const asset = assets[Number(value)];
		if (!asset) throw new Error("Unresolved inline media placeholder");
		return asset;
	});
}
async function* standaloneWechat(studio, fragments, signal) {
	for (const fragment of fragments) {
		signal.throwIfAborted();
		if (typeof fragment === "string") {
			yield strToU8(fragment);
			continue;
		}
		const source = loadAsset(studio, fragment);
		if (!source) throw new Error("Reviewed publication image is unavailable");
		yield strToU8(`data:${source.mediaType};base64,`);
		let carry = Buffer.alloc(0);
		let bytes = 0;
		for await (const part of streamStudioAsset(source, signal)) {
			if (!(part instanceof Uint8Array)) throw new Error("Reviewed publication image did not yield bytes");
			const chunk = Buffer.from(part.buffer, part.byteOffset, part.byteLength);
			const value = carry.length ? Buffer.concat([carry, chunk]) : chunk;
			const aligned = value.length - value.length % 3;
			if (aligned) yield strToU8(value.toString("base64", 0, aligned));
			carry = Buffer.from(value.subarray(aligned));
			bytes += part.byteLength;
		}
		if (bytes !== source.bytes) throw new Error("Reviewed publication image was truncated");
		if (carry.length) yield strToU8(carry.toString("base64"));
	}
}
/** Serve one explicitly reviewed platform revision through Connection's owner admission.
* @param request - Owner request naming the platform, post, revision, and export format.
* @param editorial - Plugin-owned saved posts.
* @param studio - Plugin-owned media vault read by artifact ID.
* @returns A validation result, ZIP stream, or standalone WeChat article.
*/
function manualPublicationResponse(request, editorial, studio) {
	const params = new URL(request.url).searchParams;
	const postId = params.get("postId");
	const revision = Number(params.get("revision"));
	const platform = editorialPlatforms.find((item) => item === params.get("platform"));
	const format = formats.find((item) => item === params.get("format"));
	if (!isEditorialId(postId) || !Number.isSafeInteger(revision) || revision < 1 || !platform || !format || params.get("reviewed") !== "true" || platform !== "gongzhonghao" && format !== "zip" && format !== "check") return failure$2("invalid", 400);
	if (request.signal.aborted) return failure$2("unavailable", 503);
	const post = editorial.snapshot().posts.find((item) => item.id === postId);
	if (!post || post.revision !== revision) return failure$2("conflict", 409);
	const content = manualPublicationContent(post, platform);
	if (!content) return failure$2("invalid", 400);
	const assets = resolveAssets(studio, content.mediaAssets);
	if (!assets) return failure$2("media", 409);
	if (assets.reduce((sum, asset) => sum + asset.item.bytes, 0) > 2147483648) return failure$2("archiveTooLarge", 413);
	if (platform === "gongzhonghao") {
		const images = new Set(imageRefs(assets).map((asset) => asset.item.id));
		if (content.wechatKind === "image" && (images.size === 0 || images.size !== assets.length || images.size > WECHAT_IMAGE_MESSAGE_LIMIT)) return failure$2("imageMessageMedia", 400);
		if ([...wechatPackageReferences(content.body)].some((id) => !images.has(id))) return failure$2("media", 409);
	}
	if (format === "check") return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
	const name = `redfox-${platform}-${post.id.slice(0, 8)}-r${revision}`;
	if (format === "zip") {
		const entries = zipEntries(post, platform, content, assets, studio, request.signal);
		const body = studioResponseBody(Readable.from(zipChunks(entries, request.signal), {
			objectMode: false,
			signal: request.signal
		}));
		return new Response(body, { headers: responseHeaders("application/zip", `${name}.zip`) });
	}
	const fragments = inlineWechatTemplate(content, imageRefs(assets), format !== "clipboard");
	if (fragments.reduce((sum, part) => sum + (typeof part === "string" ? 0 : part.item.bytes), 0) > (format === "clipboard" ? 33554432 : 2147483648)) return failure$2("tooLarge", 413);
	if (format === "check-html") return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
	if (format === "html") {
		const body = studioResponseBody(Readable.from(standaloneWechat(studio, fragments, request.signal), {
			objectMode: false,
			signal: request.signal
		}));
		return new Response(body, { headers: responseHeaders("text/html; charset=utf-8", `${name}.html`) });
	}
	const markup = [];
	for (const fragment of fragments) {
		if (typeof fragment === "string") {
			markup.push(fragment);
			continue;
		}
		const source = loadAsset(studio, fragment);
		const data = source && readStudioAsset(source, 33554432);
		if (!data) return failure$2("media", 409);
		markup.push(`data:${fragment.item.mediaType};base64,${Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString("base64")}`);
	}
	return new Response(markup.join(""), { headers: responseHeaders("text/plain; charset=utf-8") });
}
//#endregion
//#region lib/types/creator-data-contract.js
/** Verified first-party account totals, saved comparisons, and published works. */
/** Owner-only DSH route for saved observations and explicit first-party synchronization. */
const CREATOR_DATA_PATH = "/api/redfox-social.creator-data";
/** Metric labels with comparable first-party totals, ordered for display. */
const creatorMetricKeys = [
	"followers",
	"following",
	"likes",
	"likesAndSaves",
	"views",
	"posts"
];
const creatorSyncStages = [
	"session",
	"dashboard",
	"identity",
	"followers",
	"works",
	"storage"
];
const creatorSyncReasons = [
	"signInRequired",
	"browser",
	"navigation",
	"timeout",
	"missing",
	"unverified",
	"mismatch",
	"busy",
	"storage",
	"unavailable",
	"accountIdMissing",
	"responseMissing",
	"responseInvalid",
	"counterTimeout"
];
const creatorSyncSources = [
	"creatorHome",
	"publicationList",
	"articleAnalytics",
	"audienceAnalytics",
	"accountSettings"
];
/** Parse a creator synchronization outcome without accepting arbitrary platform text.
* @param value - Status returned by the owner-only data route.
* @returns Validated diagnostic fields or undefined for an invalid status.
*/
function readCreatorSyncStatus(value) {
	const row = providerRecord(value);
	if (row?.state === "syncing") return { state: "syncing" };
	if (!row || row.state !== "synced" && row.state !== "partial" && row.state !== "failed" || typeof row.checkedAt !== "number" || !Number.isSafeInteger(row.checkedAt) || row.checkedAt < 1 || !Array.isArray(row.issues) || row.issues.length > creatorSyncStages.length) return;
	const issues = [];
	for (const item of row.issues) {
		const issue = providerRecord(item);
		const stage = creatorSyncStages.find((candidate) => candidate === issue?.stage);
		const reason = creatorSyncReasons.find((candidate) => candidate === issue?.reason);
		const source = creatorSyncSources.find((candidate) => candidate === issue?.source);
		if (!stage || !reason || issue?.source !== void 0 && !source || issues.some((issue) => issue.stage === stage)) return;
		issues.push({
			stage,
			reason,
			...source && { source }
		});
	}
	if (row.state === "synced" !== (issues.length === 0)) return;
	return {
		state: row.state,
		checkedAt: row.checkedAt,
		issues
	};
}
/** Counts available in a platform's weekly report or successive local observations. */
const creatorWeeklyKeys = [
	"impressions",
	"views",
	"likes",
	"comments",
	"saves",
	"shares",
	"followers",
	"profileVisits",
	"following",
	"likesAndSaves",
	"posts"
];
/** Supported observation windows, with comparisons anchored to UTC calendar days. */
const creatorWindows = [
	"last",
	"day",
	"week",
	"month",
	"year"
];
const utcDayMs$1 = 1440 * 60 * 1e3;
const dayNumber = (time) => Math.floor(time / utcDayMs$1);
const pastDays = {
	day: 1,
	week: 7,
	month: 30,
	year: 365
};
const weeklyValue = /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?[万亿千wWkK]?%?$/u;
/** Normalize a count or change formatted by a first-party dashboard.
* @param value - A visible count, signed change, or percentage.
* @returns The supported metric text without introducing numerical precision.
*/
function creatorWeeklyValue(value) {
	if (typeof value !== "string" || value.length > 48) return;
	const text = value.normalize("NFKC").trim().replace(/^−/u, "-").replace(/\s+([万亿千wWkK%])$/u, "$1");
	if (weeklyValue.test(text)) return text;
}
function readWeekly(value) {
	const row = providerRecord(value);
	if (row?.source !== "platform" && row?.source !== "history" || !Array.isArray(row.metrics) || !row.metrics.length || row.metrics.length > creatorWeeklyKeys.length) return;
	const metrics = [];
	const seen = /* @__PURE__ */ new Set();
	for (const item of row.metrics) {
		const metric = providerRecord(item);
		const key = creatorWeeklyKeys.find((candidate) => candidate === metric?.key);
		const value = creatorWeeklyValue(metric?.value);
		const comparison = creatorWeeklyValue(metric?.comparison);
		if (!key || seen.has(key) || value === void 0 || metric?.comparison !== void 0 && comparison === void 0) return;
		metrics.push({
			key,
			value,
			...comparison && { comparison }
		});
		seen.add(key);
	}
	return {
		source: row.source,
		metrics
	};
}
/** Read a nonnegative, exact platform count.
* @param value - Value received in platform or profile data.
* @returns The count when available.
*/
function creatorCount(value) {
	if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return value;
}
/** Select recognized, exact totals from a first-party result.
* @param values - Fields mapped from that platform's own response.
* @returns Only totals actually returned by the platform.
*/
function creatorTotals(values) {
	const totals = {};
	for (const key of creatorMetricKeys) {
		const n = creatorCount(values[key]);
		if (n !== void 0) totals[key] = n;
	}
	return totals;
}
function readMetricValues(value, signed = false) {
	const input = providerRecord(value);
	if (!input) return;
	const totals = {};
	for (const key of creatorMetricKeys) {
		const n = input[key];
		if (n !== void 0) {
			if (typeof n !== "number" || !Number.isSafeInteger(n) || !signed && n < 0) return;
			totals[key] = n;
		}
	}
	return totals;
}
function readObservation(value) {
	const row = providerRecord(value);
	const capturedAt = creatorCount(row?.capturedAt);
	const metrics = readMetricValues(row?.metrics);
	if (capturedAt !== void 0 && capturedAt <= 864e13 && metrics) return {
		capturedAt,
		metrics
	};
}
function workUrl(platform, value) {
	if (typeof value !== "string") return false;
	switch (platform) {
		case "bilibili": return /^https:\/\/www\.bilibili\.com\/video\/BV[a-zA-Z0-9]{10}$/.test(value);
		case "juejin": return /^https:\/\/juejin\.cn\/post\/[1-9][0-9]{0,30}$/.test(value);
		case "x": return isPlatformPostUrl("x", value);
		case "zhihu": return isPlatformPostUrl("zhihu", value) || /^https:\/\/www\.zhihu\.com\/question\/[1-9][0-9]*\/answer\/[1-9][0-9]*$/.test(value);
		case "xiaohongshu":
		case "douyin":
		case "kuaishou":
		case "shipinhao": return isPlatformPostUrl(platform, value);
		case "jinritoutiao": return isPlatformPostUrl("jinritoutiao", value);
		case "weibo": return /^https:\/\/weibo\.com\/(?:[1-9][0-9]{0,23}|detail)\/[A-Za-z0-9]{1,32}$/.test(value);
		default: return false;
	}
}
function wechatArticleUrl(value) {
	if (typeof value !== "string" || value.length > 2048) return;
	let url;
	try {
		url = new URL(value, "https://mp.weixin.qq.com");
	} catch (error) {
		if (error instanceof TypeError) return;
		throw error;
	}
	if (url.origin !== "https://mp.weixin.qq.com" || url.username || url.password) return;
	if (/^\/s\/[A-Za-z0-9_-]{1,90}$/u.test(url.pathname)) return url.origin + url.pathname;
	if (url.pathname !== "/s") return;
	const biz = url.searchParams.getAll("__biz");
	const mid = url.searchParams.getAll("mid");
	const idx = url.searchParams.getAll("idx");
	const sn = url.searchParams.getAll("sn");
	if (biz.length !== 1 || !/^[A-Za-z0-9+/_-]{1,120}={0,2}$/u.test(biz[0]) || mid.length !== 1 || !/^[1-9][0-9]{0,23}$/u.test(mid[0]) || idx.length !== 1 || !/^[1-9][0-9]{0,3}$/u.test(idx[0]) || sn.length > 1 || sn.length === 1 && !/^[0-9a-f]{32}$/iu.test(sn[0])) return;
	const query = new URLSearchParams({
		__biz: biz[0],
		mid: mid[0],
		idx: idx[0]
	});
	if (sn[0]) query.set("sn", sn[0]);
	return url.origin + url.pathname + "?" + query.toString();
}
const coverDomains = {
	bilibili: ["hdslb.com"],
	xiaohongshu: [
		"xhscdn.com",
		"xhscdn.net",
		"rednotecdn.com"
	],
	douyin: ["douyinpic.com", "byteimg.com"],
	kuaishou: [
		"kwimgs.com",
		"yximgs.com",
		"wsukwai.com",
		"kwaicdn.com"
	],
	shipinhao: ["qpic.cn"],
	jinritoutiao: ["toutiaoimg.com"],
	gongzhonghao: ["mmbiz.qpic.cn"]
};
function coverUrl(platform, value) {
	const hosts = coverDomains[platform];
	if (!hosts || typeof value !== "string" || value.length > 2048) return;
	try {
		const parsed = new URL(value.startsWith("//") ? "https:" + value : value);
		if (parsed.protocol !== "https:" || parsed.port || parsed.username || parsed.password || !hosts.some((host) => parsed.hostname === host || parsed.hostname.endsWith("." + host))) return;
		return parsed.href;
	} catch (error) {
		if (!(error instanceof TypeError)) throw error;
	}
}
/** Normalize one published work and its available counters.
* @param platform - Platform owning the work URL.
* @param value - Title, canonical URL, and count fields.
* @returns A link safe to open from the workbench, or undefined for an unsupported item.
*/
function readCreatorWork(platform, value) {
	const row = providerRecord(value);
	if (typeof row?.title !== "string") return;
	const title = row.title.trim().slice(0, 180);
	const url = platform === "gongzhonghao" ? wechatArticleUrl(row.url) : workUrl(platform, row.url) ? row.url : void 0;
	if (row.url !== void 0 && url === void 0) return;
	if (!title && (platform !== "x" || url === void 0)) return;
	const views = creatorCount(row.views);
	const likes = creatorCount(row.likes);
	const comments = creatorCount(row.comments);
	const shares = creatorCount(row.shares);
	const cover = coverUrl(platform, row.cover);
	return {
		title,
		...url !== void 0 && { url },
		...cover && { cover },
		...views !== void 0 && { views },
		...likes !== void 0 && { likes },
		...comments !== void 0 && { comments },
		...shares !== void 0 && { shares }
	};
}
/** Decode an unpublished Bilibili submission identifier and status.
* @param value - Submission fields translated from the creator archive.
* @returns The observed submission when the fields are valid.
*/
function readCreatorSubmission(value) {
	const row = providerRecord(value);
	const id = row?.id;
	const title = typeof row?.title === "string" ? row.title.trim().slice(0, 180) : "";
	const status = row?.status;
	const submittedAt = creatorCount(row?.submittedAt);
	if (isBilibiliSubmissionId(id) && title && (status === "reviewing" || status === "rejected") && submittedAt !== void 0 && submittedAt > 0 && submittedAt <= 864e13) return {
		id,
		title,
		status,
		submittedAt
	};
}
/** Decode the latest saved creator sample without accepting arbitrary URLs.
* @param platform - Platform owning the saved sample.
* @param value - Stored value or same-origin response fields.
* @returns Valid totals and recent works, or undefined for an invalid sample.
*/
function readCreatorSnapshot(platform, value) {
	const row = providerRecord(value);
	const current = readObservation(row);
	if (!row || !current) return;
	if (row.recent !== void 0 && (!Array.isArray(row.recent) || row.recent.length > 6)) return;
	if (row.submissions !== void 0 && (platform !== "bilibili" || !Array.isArray(row.submissions) || row.submissions.length > 6)) return;
	const recent = row.recent?.map((item) => readCreatorWork(platform, item));
	const submissions = row.submissions?.map(readCreatorSubmission);
	const daily = row.daily === void 0 ? void 0 : readWeekly(row.daily);
	const weekly = row.weekly === void 0 ? void 0 : readWeekly(row.weekly);
	const approximateMetrics = row.approximateMetrics === void 0 ? void 0 : readMetricValues(row.approximateMetrics);
	if (recent && !recent.every((item) => item !== void 0) || submissions && !submissions.every((item) => item !== void 0) || row.weekly !== void 0 && !weekly || row.daily !== void 0 && daily?.source !== "platform" || row.approximateMetrics !== void 0 && !approximateMetrics || approximateMetrics && creatorMetricKeys.some((key) => current.metrics[key] !== void 0 && approximateMetrics[key] !== void 0)) return;
	return {
		...current,
		...recent && { recent },
		...submissions && { submissions },
		...weekly && { weekly },
		...daily?.source === "platform" && { daily: {
			source: daily.source,
			metrics: daily.metrics
		} },
		...approximateMetrics && { approximateMetrics }
	};
}
/** Decode bounded creator history in ascending time order.
* @param value - Stored observations.
* @returns The valid history or undefined for an invalid file.
*/
function readCreatorHistory(value) {
	if (!Array.isArray(value) || value.length > 367) return;
	const samples = value.map(readObservation);
	if (samples.every((item) => item !== void 0) && samples.every((item, index) => index === 0 || item.capturedAt > samples[index - 1].capturedAt)) return samples;
}
/** Retain one observation per UTC day and the previous same-day check.
* @param history - Prior observations of the same verified identity.
* @param current - Latest sample.
* @returns History with the latest sample last.
*/
function retainCreatorHistory(history, current) {
	const oldest = dayNumber(current.capturedAt) - pastDays.year;
	return [...new Map(history.filter((value) => value.capturedAt < current.capturedAt && dayNumber(value.capturedAt) >= oldest).map((value) => [dayNumber(value.capturedAt), value])).values(), {
		capturedAt: current.capturedAt,
		metrics: current.metrics
	}];
}
function weeklyGrowth(current, previous) {
	const today = dayNumber(current.capturedAt);
	const week = previous.findLast((item) => dayNumber(item.capturedAt) === today - pastDays.week);
	if (!week) return;
	const priorWeek = previous.findLast((item) => dayNumber(item.capturedAt) === today - 2 * pastDays.week);
	const metrics = [];
	for (const key of creatorMetricKeys) {
		const latest = current.metrics[key];
		const middle = week.metrics[key];
		const oldest = priorWeek?.metrics[key];
		if (latest === void 0 || middle === void 0) continue;
		const growth = latest - middle;
		const comparison = oldest === void 0 ? void 0 : growth - (middle - oldest);
		metrics.push({
			key,
			value: String(growth),
			...comparison !== void 0 && Number.isSafeInteger(comparison) && { comparison: comparison > 0 ? "+" + comparison : String(comparison) }
		});
	}
	if (metrics.length) return {
		source: "history",
		metrics
	};
}
/** Compare exact recorded observations without filling absent history with zeroes.
* @param current - Latest sample supplied by the first-party platform.
* @param history - Comparable history from the same verified identity.
* @returns Workbench data with available comparison windows.
*/
function creatorProjection(current, history) {
	const previous = history.filter((value) => value.capturedAt < current.capturedAt);
	const comparisons = {};
	for (const window of creatorWindows) {
		const baseline = window === "last" ? previous.at(-1) : previous.findLast((value) => dayNumber(value.capturedAt) === dayNumber(current.capturedAt) - pastDays[window]);
		if (!baseline) continue;
		const changes = {};
		for (const key of creatorMetricKeys) {
			const now = current.metrics[key];
			const before = baseline.metrics[key];
			if (now !== void 0 && before !== void 0) changes[key] = now - before;
		}
		if (Object.keys(changes).length > 0) comparisons[window] = {
			since: baseline.capturedAt,
			changes
		};
	}
	const weekly = current.weekly?.source === "platform" ? current.weekly : weeklyGrowth(current, previous);
	return {
		...current,
		comparisons,
		...weekly && { weekly }
	};
}
//#endregion
//#region lib/types/creator-data-route.js
function json$2(result, status = 200) {
	return Response.json(result, {
		status,
		headers: {
			"cache-control": "no-store",
			"x-redfox-creator-sync-version": "2"
		}
	});
}
/** Serve the owner-authenticated creator data route.
* @param data - Saved projections and the browser service's serialized per-platform collection operation.
* @param signal - Aborts the route when the plugin unloads.
* @returns A handler for cached GET and one-platform POST synchronization.
*/
function creatorDataRoute(data, signal) {
	return async (request) => {
		const control = AbortSignal.any([signal, request.signal]);
		if (control.aborted) return json$2({
			ok: false,
			reason: "offline"
		}, 503);
		if (request.method === "GET") return json$2({
			ok: true,
			platforms: await data.listCreatorData()
		});
		if (request.method !== "POST") return json$2({
			ok: false,
			reason: "invalid"
		}, 405);
		const body = await request.json().catch((error) => {
			if (!(error instanceof Error)) throw error;
		});
		if (control.aborted) return json$2({
			ok: false,
			reason: "offline"
		}, 503);
		const platform = providerRecord(body)?.platform;
		if (!isPlatformAccountId(platform)) return json$2({
			ok: false,
			reason: "invalid"
		}, 400);
		return json$2({
			ok: true,
			platforms: [await data.syncCreatorData(platform, control)]
		});
	};
}
//#endregion
//#region lib/types/domestic-text-composer.js
const mpOrigin = "https://mp.weixin.qq.com";
/** Supported title fields in the Toutiao article editor. */
const toutiaoTitleSelector = "textarea[placeholder*=\"标题\"], input[placeholder*=\"标题\"], .article-title textarea, .title-input textarea";
const authoring = {
	gongzhonghao: {
		title: "input#title, textarea#title, textarea[placeholder*=\"输入标题\"], input[placeholder*=\"输入标题\"]",
		body: "#ueditor_0[contenteditable=\"true\"], .ProseMirror[contenteditable=\"true\"], [data-placeholder*=\"输入正文\"][contenteditable=\"true\"]",
		frame: "iframe[id^=\"ueditor_\"], iframe[id^=\"ueditorIframe\"]"
	},
	jinritoutiao: {
		title: toutiaoTitleSelector,
		body: ".ProseMirror[contenteditable=\"true\"], .editor-content[contenteditable=\"true\"], #ueditor_0[contenteditable=\"true\"]",
		frame: "iframe[id*=\"ueditor\"]"
	}
};
async function openWeChatArticle(page, timeout, signal) {
	const home = new URL(page.url());
	const token = home.searchParams.get("token");
	if (signal.aborted || home.origin !== mpOrigin || home.pathname !== "/cgi-bin/home" || !token || !/^[0-9]{1,24}$/.test(token)) return false;
	await page.getByText(/^(内容管理|发表记录|新的创作|草稿箱)$/).first().waitFor({
		state: "visible",
		timeout
	});
	const at = new URL(page.url());
	if (signal.aborted || at.origin !== mpOrigin || at.pathname !== "/cgi-bin/home" || at.searchParams.get("token") !== token) return false;
	const target = new URL("/cgi-bin/appmsg", mpOrigin);
	target.search = new URLSearchParams({
		t: "media/appmsg_edit_v2",
		action: "edit",
		isNew: "1",
		type: "77",
		createType: "0",
		token,
		lang: "zh_CN"
	}).toString();
	return (await page.goto(target.href, {
		waitUntil: "domcontentloaded",
		timeout
	}))?.ok() !== false && !signal.aborted;
}
async function articleBody(page, origin, native, iframe, timeout) {
	const direct = page.locator(native).filter({ visible: true });
	const candidates = page.locator(iframe).filter({ visible: true });
	await direct.or(candidates).first().waitFor({
		state: "visible",
		timeout
	});
	if (await direct.count() > 0) return {
		frame: page.mainFrame(),
		selector: native
	};
	if (await candidates.count() !== 1) return;
	const element = await candidates.elementHandle({ timeout });
	if (!element) return;
	try {
		const frame = await element.contentFrame();
		if (frame && await frame.evaluate(() => window.origin) === origin) return {
			frame,
			selector: "body[contenteditable=\"true\"], .ProseMirror[contenteditable=\"true\"]"
		};
	} finally {
		await element.dispose();
	}
}
/** Prepare plain text in a verified WeChat, Toutiao, or Weibo composer.
* @param page - New page in the platform account's browser.
* @param platform - Supported official text editor.
* @param draft - Text approved by the owner.
* @param timeout - Limit per official editor operation.
* @param signal - Prevents additional field changes after cancellation.
* @param beforeWrite - Optional owner workflow check before mutating an article field.
* @returns Whether the expected text was present in the visible editor.
*/
async function prepareDomesticText(page, platform, draft, timeout, signal, beforeWrite) {
	if (signal.aborted) return false;
	if (platform === "weibo") {
		const safe = () => {
			const url = new URL(page.url());
			return !signal.aborted && url.origin === "https://weibo.com" && /^\/(?:home\/?|mygroups(?:\/.*)?)?$/.test(url.pathname);
		};
		const mine = page.getByRole("link", { name: /^(我的主页|个人主页)$/ }).and(page.locator("a[href^=\"/u/\"], a[href^=\"https://weibo.com/u/\"]")).filter({ visible: true });
		if (!safe() || await mine.count() !== 1) return false;
		return await fillComposerField(page.mainFrame(), "textarea[placeholder*=\"有什么新鲜事\"], textarea[aria-label*=\"写微博\"], [contenteditable=\"true\"][data-placeholder*=\"有什么新鲜事\"], [contenteditable=\"true\"][aria-label=\"写微博\"]", [draft.title, draft.body].filter(Boolean).join("\n\n"), [""], timeout, safe, beforeWrite);
	}
	const origin = platform === "gongzhonghao" ? mpOrigin : "https://mp.toutiao.com";
	if (platform === "gongzhonghao" && !await openWeChatArticle(page, timeout, signal)) return false;
	const safe = () => {
		const url = new URL(page.url());
		if (signal.aborted || url.origin !== origin) return false;
		return platform === "gongzhonghao" ? url.pathname === "/cgi-bin/appmsg" && url.searchParams.get("isNew") === "1" : /^\/profile_v4\/graphic\/publish\/?$/.test(url.pathname);
	};
	if (!safe()) return false;
	const controls = authoring[platform];
	const body = await articleBody(page, origin, controls.body, controls.frame, timeout);
	if (!body) return false;
	const frameSafe = () => safe() && !body.frame.isDetached() && (body.frame.url() === "about:blank" || new URL(body.frame.url()).origin === origin);
	if (!frameSafe()) return false;
	const titleReady = await fillComposerField(page.mainFrame(), controls.title, draft.title, [""], timeout, safe, beforeWrite);
	if (!titleReady) return false;
	const bodyReady = await fillComposerField(body.frame, body.selector, draft.body, [""], timeout, frameSafe, beforeWrite);
	return titleReady && bodyReady;
}
//#endregion
//#region lib/types/toutiao-editor.js
const origin$2 = "https://mp.toutiao.com";
const composerPath = "/profile_v4/graphic/publish";
const richEditor = ".ProseMirror[contenteditable=\"true\"]";
const thumbnails = "ul.image-list img, .pic-select-image-item img";
const saveOperations = new Set([
	"save",
	"save_article",
	"save_draft",
	"edit_article_post"
]);
const publishOperations = new Set([
	"publish",
	"submit",
	"publish_article",
	"publish_article_post"
]);
const uncertain$1 = { state: "uncertain" };
function inEditor(page) {
	const url = new URL(page.url());
	return url.origin === origin$2 && url.pathname.replace(/\/$/, "") === composerPath;
}
function signInPage(page) {
	const current = new URL(page.url());
	return /login|signin|passport|auth/.test(current.hostname + current.pathname);
}
async function uploadArticleImage(page, editor, file, timeout, safe) {
	const inline = editor.locator("input[type=\"file\"]");
	const direct = await inline.count();
	if (direct > 0) {
		if (direct !== 1 || !acceptsFile(await inline.getAttribute("accept", { timeout }) ?? "", file) || !safe()) return false;
		await inline.setInputFiles(composerFileInput(file), { timeout });
		return true;
	}
	const imageTool = page.locator(".syl-toolbar-tool.image").filter({ visible: true });
	await imageTool.first().waitFor({
		state: "visible",
		timeout
	});
	if (!safe() || await imageTool.count() !== 1) return false;
	await imageTool.click({ timeout });
	const upload = page.locator(".upload-btn input[type=\"file\"]").filter({ visible: true });
	await upload.first().waitFor({
		state: "visible",
		timeout
	});
	if (await upload.count() !== 1 || !acceptsFile(await upload.getAttribute("accept", { timeout }) ?? "", file)) return false;
	const panel = upload.locator("xpath=ancestor::*[.//*[self::button or @role=\"button\"][normalize-space(.)=\"确定\"]][1]");
	const element = await panel.elementHandle({ timeout });
	if (!element) return false;
	try {
		if (!await element.evaluate((node) => node !== document.body && node !== document.documentElement && node.isConnected)) return false;
		const confirm = panel.getByRole("button", {
			name: "确定",
			exact: true
		}).filter({ visible: true });
		if (await confirm.count() !== 1) return false;
		const existing = await element.$$eval(thumbnails, (images) => images.flatMap((image) => image instanceof HTMLImageElement ? [image.src] : []));
		if (!safe()) return false;
		await upload.setInputFiles(composerFileInput(file), { timeout });
		await (await page.waitForFunction(({ panel, selector, before }) => {
			const sources = Array.from(panel.querySelectorAll(selector)).flatMap((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0 && image.src.startsWith("https:") ? [image.src] : []);
			return sources.length > before.length || sources.some((source) => !before.includes(source));
		}, {
			panel: element,
			selector: thumbnails,
			before: existing
		}, { timeout })).dispose();
		if (!safe() || await confirm.count() !== 1) return false;
		await confirm.click({ timeout });
		return true;
	} finally {
		await element.dispose();
	}
}
async function appendImages(page, images, timeout, safe, beforeWrite) {
	const editor = page.locator(richEditor).filter({ visible: true });
	await editor.first().waitFor({
		state: "visible",
		timeout
	});
	if (!safe() || await editor.count() !== 1 || await editor.locator("img").count() !== 0 || beforeWrite?.() === false) return false;
	const element = await editor.elementHandle({ timeout });
	if (!element) return false;
	try {
		for (const [index, image] of images.entries()) {
			if (!safe()) return false;
			await element.evaluate((node) => {
				if (!(node instanceof HTMLElement)) return;
				node.focus();
				const selection = node.ownerDocument.getSelection();
				const range = node.ownerDocument.createRange();
				range.selectNodeContents(node);
				range.collapse(false);
				selection?.removeAllRanges();
				selection?.addRange(range);
			});
			if (!safe()) return false;
			await element.press("Enter", { timeout });
			if (!await uploadArticleImage(page, editor, image, timeout, safe)) return false;
			await (await page.waitForFunction(({ node, count }) => node.isConnected && Array.from(node.querySelectorAll("img")).filter((image) => image.src.startsWith("https:")).length === count, {
				node: element,
				count: index + 1
			}, { timeout })).dispose();
		}
		return safe();
	} finally {
		await element.dispose();
	}
}
/** Fill a new official article and append selected library images to its body.
* @param page - New tab in the account browser.
* @param draft - Title and body from the workbench.
* @param images - Validated library files in the reviewed order.
* @param timeout - Maximum wait per field, upload, or verification.
* @param signal - Prevents further edits after cancellation.
* @param beforeWrite - Optional claim of the saved revision before editing.
* @returns Whether the complete requested article was present in the editor.
*/
async function prepareToutiaoArticle(page, draft, images, timeout, signal, beforeWrite) {
	const safe = () => !signal.aborted && inEditor(page);
	if (!safe() || !await prepareDomesticText(page, "jinritoutiao", draft, timeout, signal, beforeWrite)) return false;
	if (!await bindPublicationTopics(page, page.locator(richEditor).filter({ visible: true }), "jinritoutiao", draft.topics ?? [], timeout, safe)) return false;
	return !images.length || await appendImages(page, images, timeout, safe, beforeWrite);
}
function isToutiaoWrite(request, page, operations) {
	if (request.method() !== "POST" || request.serviceWorker() !== null) return false;
	const url = new URL(request.url());
	const operation = url.pathname.split("/").filter(Boolean).at(-1);
	return url.origin === origin$2 && url.pathname.includes("/article/") && request.frame().page() === page && operation !== void 0 && operations.has(operation);
}
async function articleReceipt(response, identifiers, publication) {
	if (!response.ok()) return;
	const text = await response.text();
	if (text.length > 64 * 1024) return;
	const body = editorialObject(JSON.parse(text, (key, value, context) => typeof value === "number" && identifiers.includes(key) && isDecimalArticleId(context?.source) ? context.source : value));
	if (!body) return;
	const codes = [
		"code",
		"err_no",
		"errno",
		"errcode"
	].filter((key) => Object.hasOwn(body, key));
	if (codes.length ? codes.some((key) => body[key] !== 0) : body.message !== "success" && body.success !== true) {
		if (publication && body.success !== true && body.message !== "success") {
			const rejected = new Set(codes.map((key) => body[key]).filter(isPublicationRejectionCode));
			if (rejected.size === 1 && codes.every((key) => isPublicationRejectionCode(body[key]))) {
				const code = rejected.values().next().value;
				if (code !== void 0) return {
					state: "rejected",
					code
				};
			}
		}
		return;
	}
	const data = editorialObject(body.data);
	const id = identifiers.map((key) => data?.[key]).find(isDecimalArticleId);
	if (id !== void 0) return {
		state: "accepted",
		id
	};
}
async function readReceipt$1(page, operations, started, timeout) {
	const publication = operations === publishOperations;
	const identifiers = publication ? [
		"article_id",
		"pgc_id",
		"id"
	] : [
		"article_id",
		"pgc_id",
		"draft_id",
		"id"
	];
	try {
		return await articleReceipt(await page.waitForResponse(async (response) => {
			const request = response.request();
			return request.timing().startTime >= started && isToutiaoWrite(request, page, operations) && await articleReceipt(response, identifiers, publication).catch(() => void 0) !== void 0;
		}, { timeout }), identifiers, publication);
	} catch (error) {
		if (!(error instanceof Error)) throw error;
	}
}
/** Fill a new official article and wait for a successful autosave response.
* @param page - Composer opened in the signed-in Toutiao profile.
* @param draft - Reviewed title and text from the saved workbench draft.
* @param images - Ordered images from the same saved revision.
* @param timeout - Deadline per editor operation and for the autosave response.
* @param signal - Cancels further editing and the response wait.
* @param reserve - Claim the current workbench revision before filling any fields.
* @returns The platform's draft identifier or the certainty of a failed attempt.
*/
async function saveToutiaoBrowserDraft(page, draft, images, timeout, signal, reserve) {
	if (!inEditor(page)) return {
		state: "blocked",
		reason: signInPage(page) ? "signInRequired" : "unavailable"
	};
	if (signal.aborted) return {
		state: "blocked",
		reason: "unavailable"
	};
	let claimed;
	const prepared = await prepareToutiaoArticle(page, draft, images, timeout, signal, () => {
		claimed ??= reserve();
		return claimed;
	});
	if (claimed !== true) return {
		state: "blocked",
		reason: claimed === false ? "conflict" : "unavailable"
	};
	if (!prepared || signal.aborted) return uncertain$1;
	const receipt = await readReceipt$1(page, saveOperations, Date.now(), timeout);
	return receipt?.state === "accepted" ? {
		state: "saved",
		id: receipt.id
	} : uncertain$1;
}
async function reviewedImages(page, draft, count, timeout) {
	if (!inEditor(page)) return;
	const title = page.locator(toutiaoTitleSelector).filter({ visible: true });
	const editor = page.locator(richEditor).filter({ visible: true });
	if (await title.count() !== 1 || await editor.count() !== 1 || await title.inputValue({ timeout }) !== draft.title) return;
	const content = await editor.evaluate((node) => {
		if (!(node instanceof HTMLElement)) return;
		const topics = Array.from(node.querySelectorAll("a.tteditor-forum"), (topic) => topic.getAttribute("data-name")?.trim() ?? topic.textContent?.trim().replace(/^#|#$/g, ""));
		let text = node.innerText.trim();
		if (topics.length) {
			const suffix = node.querySelectorAll("a.tteditor-forum");
			for (const topic of Array.from(suffix).reverse()) {
				const label = topic.textContent?.trim() ?? "";
				if (!label || !text.endsWith(label)) return;
				text = text.slice(0, -label.length).trimEnd();
			}
		}
		return {
			text,
			topics,
			images: Array.from(node.querySelectorAll("img"), (image) => image.src)
		};
	}, void 0, { timeout });
	if (content?.text === draft.body && JSON.stringify(content.topics) === JSON.stringify(draft.topics ?? []) && content.images.length === count && content.images.every((src) => src.startsWith("https:"))) return content.images;
}
/** Submit the exact reviewed Toutiao article and record its platform acceptance.
* @param page - New official editor in the selected account browser.
* @param path - Durable publication claim under the platform lease.
* @param request - Approved saved article content and attachment identities.
* @param images - Validated bytes for the ordered attachments.
* @param timeout - Deadline for each browser operation or response.
* @param signal - Prevents a further confirmation after cancellation.
* @returns The platform's accepted submission identifier or a safely classified failure.
*/
async function submitToutiaoFromBrowser(page, path, request, images, timeout, signal) {
	const blocked = {
		ok: false,
		state: "blocked",
		reason: "composer"
	};
	if (!inEditor(page)) return signInPage(page) ? {
		...blocked,
		reason: "signInRequired"
	} : blocked;
	const preview = page.getByRole("button", {
		name: "预览并发布",
		exact: true
	}).filter({ visible: true });
	let expected;
	let step = "editorContent";
	try {
		if (!await prepareToutiaoArticle(page, request.draft, images, timeout, signal)) return {
			...blocked,
			reason: step
		};
		step = "releaseControl";
		await preview.first().waitFor({
			state: "visible",
			timeout
		});
		step = images.length ? "mediaProcessing" : "editorContent";
		expected = await reviewedImages(page, request.draft, images.length, timeout);
		if (!expected) return {
			...blocked,
			reason: step
		};
		step = "releaseControl";
		if (await preview.count() !== 1 || !await preview.isEnabled({ timeout })) return {
			...blocked,
			reason: step
		};
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return {
			...blocked,
			reason: signal.aborted ? "offline" : step
		};
	}
	const fingerprint = JSON.stringify(expected);
	const stillReviewed = async () => !signal.aborted && JSON.stringify(await reviewedImages(page, request.draft, images.length, timeout)) === fingerprint;
	return commitBrowserPublication(path, request, signal, async () => {
		if (!await stillReviewed().catch(() => false) || signal.aborted) return {
			state: "not-attempted",
			reason: signal.aborted ? "offline" : "editorContent"
		};
		const started = Date.now();
		let sent = false;
		const remember = (outgoing) => {
			if (isToutiaoWrite(outgoing, page, publishOperations)) sent = true;
		};
		page.on("request", remember);
		const receipt = readReceipt$1(page, publishOperations, started, timeout);
		try {
			await preview.click({ timeout });
			const named = page.getByRole("button", {
				name: "确认发布",
				exact: true
			});
			const dialog = page.getByRole("dialog", { name: /^(确认发布|发布确认|预览并发布)$/ });
			const confirm = named.or(dialog.getByRole("button", { name: /^(确定|确认)$/ })).filter({ visible: true });
			const ready = confirm.first().waitFor({
				state: "visible",
				timeout
			}).then(() => true, () => false);
			if (await Promise.race([ready, receipt.then(() => false)]) && !sent && await stillReviewed()) {
				if (await confirm.count() === 1 && !sent && !signal.aborted) await confirm.click({ timeout });
			}
		} catch (error) {
			if (!(error instanceof Error)) throw error;
		} finally {
			page.off("request", remember);
		}
		return await receipt;
	});
}
//#endregion
//#region lib/types/composer-draft.js
async function emptyVisible(field, timeout, editable) {
	await field.waitFor({
		state: "visible",
		timeout
	});
	return !(editable === "value" ? await field.inputValue({ timeout }) : await field.innerText({ timeout })).trim();
}
/** Fill an empty X editor and select the exact saved attachments.
* @param page - New tab on the official X composer.
* @param text - Reviewed post text.
* @param files - Images or a single video read from the content library for this draft.
* @param timeout - Maximum wait per editor control.
* @param signal - Cancellation before another browser mutation.
* @returns Whether the text and attachments were prepared, or the failed preparation step.
*/
async function fillXComposer(page, text, files, timeout, signal) {
	const inComposer = () => {
		const url = new URL(page.url());
		return url.origin === "https://x.com" && url.pathname === "/compose/post";
	};
	const editor = page.locator("[data-testid=\"tweetTextarea_0\"][contenteditable=\"true\"]:visible");
	const attachments = page.getByTestId("attachments").filter({ visible: true });
	const upload = page.locator("input[type=\"file\"][data-testid=\"fileInput\"]");
	let step = "composer";
	const fail = (reason) => ({
		prepared: false,
		reason: signal.aborted ? "offline" : reason
	});
	try {
		if (!inComposer() || signal.aborted) return fail("composer");
		step = "editorContent";
		if (!await emptyVisible(editor, timeout, "text")) return fail(step);
		if (await attachments.count() !== 0) return fail("mediaInput");
		if (files.length) {
			step = "mediaInput";
			if (await upload.count() !== 1) return fail(step);
			const accepted = await upload.evaluate((node) => node instanceof HTMLInputElement && !node.disabled && node.files?.length === 0 ? node.accept : void 0);
			if (accepted === void 0 || !files.every((file) => acceptsFile(accepted, file))) return fail(step);
		}
		if (!inComposer() || signal.aborted) return fail("composer");
		step = "editorContent";
		await editor.fill(text, { timeout });
		if ((await editor.innerText({ timeout })).trim() !== text) return fail(step);
		if (files.length) {
			if (!inComposer() || signal.aborted) return fail("composer");
			step = "mediaInput";
			const paths = files.flatMap((file) => "path" in file ? [file.path] : []);
			const payloads = files.flatMap((file) => "buffer" in file ? [file] : []);
			if (paths.length && payloads.length) return fail(step);
			await upload.setInputFiles(paths.length ? paths : payloads, { timeout });
			step = "mediaProcessing";
			await attachments.waitFor({
				state: "visible",
				timeout
			});
		}
		return { prepared: true };
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return fail(step);
	}
}
/** Prepare a text draft on a new, verified first-party composer page.
* @param page - Browser page opened for this handoff.
* @param platform - Creator platform selected by the owner.
* @param expected - Known first-party composer URL.
* @param draft - Plain text provided by the publication editor.
* @param images - Bounded library images used by the X and Toutiao composers.
* @param timeout - Maximum duration of each editor readiness check.
* @param signal - Cancellation of the handoff or plugin lifetime.
* @returns Whether the supported editor accepted the complete draft.
*/
async function prepareComposerDraft(page, platform, expected, draft, images, timeout, signal) {
	if (platform === "jinritoutiao") return await prepareToutiaoArticle(page, draft, images, timeout, signal);
	const domesticText = domesticTextComposers.find((item) => item === platform);
	if (domesticText) return await prepareDomesticText(page, domesticText, draft, timeout, signal);
	const target = new URL(expected);
	const inComposer = () => {
		const current = new URL(page.url());
		return current.origin === target.origin && current.pathname === target.pathname;
	};
	if (!inComposer() || signal.aborted) return false;
	if (platform === "x") return (await fillXComposer(page, [draft.title, draft.body].filter(Boolean).join("\n\n"), images, timeout, signal)).prepared;
	if (platform === "zhihu") {
		const title = page.locator(".WriteIndex-titleInput textarea:visible, textarea[placeholder*=\"标题\"]:visible");
		const editor = page.locator(".public-DraftEditor-content[contenteditable=\"true\"]:visible");
		if (!await emptyVisible(title, timeout, "value") || !await emptyVisible(editor, timeout, "text") || !inComposer() || signal.aborted) return false;
		await title.fill(draft.title, { timeout });
		if (signal.aborted) return false;
		await editor.fill(draft.body, { timeout });
		return await title.inputValue({ timeout }) === draft.title && (await editor.innerText({ timeout })).trim() === draft.body;
	}
	if (platform === "juejin") {
		const title = page.locator("input[placeholder*=\"标题\"]:visible, .title-input input:visible");
		const editor = page.locator(".CodeMirror:visible");
		if (!await emptyVisible(title, timeout, "value")) return false;
		await editor.waitFor({
			state: "visible",
			timeout
		});
		if (!inComposer() || signal.aborted) return false;
		if (!await editor.evaluate((node, body) => {
			if (!("CodeMirror" in node) || typeof node.CodeMirror !== "object" || node.CodeMirror === null || !("getValue" in node.CodeMirror) || typeof node.CodeMirror.getValue !== "function" || !("setValue" in node.CodeMirror) || typeof node.CodeMirror.setValue !== "function" || node.CodeMirror.getValue() !== "") return false;
			node.CodeMirror.setValue(body);
			return node.CodeMirror.getValue() === body;
		}, draft.body, { timeout }) || signal.aborted) return false;
		await title.fill(draft.title, { timeout });
		return await title.inputValue({ timeout }) === draft.title;
	}
	return false;
}
//#endregion
//#region lib/types/creator-data.js
/** Read the signed-in platform response and keep transport and sign-in failures distinct.
* @param page - Platform-specific browser session.
* @param url - The first-party endpoint already used by this collector.
* @param timeout - Maximum HTTP wait.
* @param query - Official page referer and optional read-only POST criteria.
* @returns The parsed response or an allowlisted reason for an unsuccessful request.
*/
async function readCreatorPayload(page, url, timeout, query) {
	const options = {
		timeout,
		maxRedirects: 0,
		...query && { headers: { Referer: query.referer } }
	};
	try {
		const response = query?.data === void 0 ? await page.request.get(url, options) : await page.request.post(url, {
			...options,
			data: query.data
		});
		try {
			if (!response.ok()) return {
				ok: false,
				reason: response.status() === 401 ? "signInRequired" : "unavailable"
			};
			const body = await response.text();
			if (body.length > 2 * 1024 * 1024) return {
				ok: false,
				reason: "unverified"
			};
			const payload = providerRecord(JSON.parse(body, (key, value, context) => {
				const source = context?.source;
				return (key === "article_id" || key === "user_id") && typeof value === "number" && source !== void 0 && /^[1-9][0-9]{0,30}$/u.test(source) ? source : value;
			}));
			return payload ? {
				ok: true,
				payload
			} : {
				ok: false,
				reason: "unverified"
			};
		} finally {
			await response.dispose();
		}
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return {
			ok: false,
			reason: error instanceof SyntaxError ? "unverified" : error.name === "TimeoutError" ? "timeout" : "unavailable"
		};
	}
}
/** Read JSON from a first-party creator endpoint with the current browser's cookies.
* @param page - Dedicated first-party account browser.
* @param url - Fixed platform endpoint or URL built from a validated platform identifier.
* @param timeout - Limit for this request.
* @param query - Official page referer and optional read-only POST criteria.
* @returns The platform reply if the request succeeded.
*/
async function creatorJson(page, url, timeout, query) {
	const reply = await readCreatorPayload(page, url, timeout, query);
	return reply.ok ? reply.payload : void 0;
}
function bilibiliData(reply) {
	if (reply.ok && reply.payload.code === 0) return providerRecord(reply.payload.data);
}
function bilibiliIssue(reply) {
	if (!reply.ok) return reply.reason;
	if (reply.payload.code === -101) return "signInRequired";
	return reply.payload.code === 0 ? "missing" : "unverified";
}
function workId(value) {
	return typeof value === "string" ? value : creatorCount(value) !== void 0 ? String(value) : "";
}
function count(value) {
	return creatorCount(typeof value === "string" && /^[0-9]+$/u.test(value) ? Number(value) : value);
}
/** Keep the first verified work for a permalink and fill only its missing fields.
* @param works - Ordered collection of validated works.
* @param work - Another normalized row for an actual work.
* @returns Whether the row has a recognized permalink.
*/
function rememberCreatorWork(works, work) {
	if (!work?.url) return false;
	const previous = works.get(work.url);
	works.set(work.url, previous ? {
		...work,
		...previous,
		title: previous.title || work.title
	} : work);
	return true;
}
function recentWorks(rows, total, parse) {
	if (!Array.isArray(rows)) return { reason: "missing" };
	if (rows.length === 0) return total ? { reason: "mismatch" } : { values: [] };
	const works = /* @__PURE__ */ new Map();
	let reason;
	for (const value of rows) {
		const row = providerRecord(value);
		const item = row && parse(row);
		if (item === "mismatch") return { reason: "mismatch" };
		if (!rememberCreatorWork(works, item)) reason ??= "unverified";
		if (works.size === 6) break;
	}
	if (total === 0 && works.size) reason = "mismatch";
	return {
		...works.size && { values: [...works.values()] },
		...reason && { reason }
	};
}
function bilibiliArchive(row) {
	return providerRecord(row.Archive) ?? providerRecord(row.archive) ?? row;
}
function bilibiliArchiveRows(archives) {
	return Array.isArray(archives?.arc_audits) ? archives.arc_audits : archives?.archives;
}
function archiveState(value) {
	const numeric = typeof value === "string" && /^-?[0-9]+$/u.test(value) ? Number(value) : value;
	return typeof numeric === "number" && Number.isSafeInteger(numeric) ? numeric : void 0;
}
function bilibiliSubmissions(archives, mid) {
	const rows = bilibiliArchiveRows(archives);
	if (!Array.isArray(rows)) return { reason: "missing" };
	const submissions = /* @__PURE__ */ new Map();
	let invalid = false;
	for (const value of rows) {
		const row = providerRecord(value);
		const archive = row && bilibiliArchive(row);
		const state = archiveState(archive?.state);
		if (!archive || state === void 0) {
			invalid = true;
			continue;
		}
		if (archive.mid !== void 0 && count(archive.mid) !== mid) return { reason: "mismatch" };
		const status = state === -1 || state === -2 || state === -30 ? "reviewing" : state === -4 ? "rejected" : void 0;
		if (!status) continue;
		const aid = workId(archive.aid);
		const id = isBilibiliSubmissionId(archive.bvid) ? archive.bvid : aid && "av" + aid;
		const ctime = count(archive.ctime);
		const item = readCreatorSubmission({
			id,
			title: archive.title,
			status,
			submittedAt: ctime === void 0 ? void 0 : ctime * 1e3
		});
		if (item) submissions.set(item.id, item);
		else invalid = true;
		if (submissions.size === 6) break;
	}
	return {
		...!invalid || submissions.size > 0 ? { values: [...submissions.values()] } : {},
		...invalid && { reason: "unverified" }
	};
}
function addIssue(issues, stage, reason) {
	if (reason && !issues.some((item) => item.stage === stage)) issues.push({
		stage,
		reason
	});
}
/** Read own-account totals and published archives from the Bilibili creator center.
* @param page - Verified Bilibili browser.
* @param mid - Numeric identity read from the signed-in navigation data.
* @param timeout - Limit per independent first-party request.
* @returns Observed metrics and published videos.
*/
async function bilibiliCreatorSnapshot(page, mid, timeout) {
	const archivesUrl = "https://member.bilibili.com/x/web/archives";
	const [navReply, statsReply, archivesReply, submissionsReply] = await Promise.all([
		readCreatorPayload(page, "https://api.bilibili.com/x/web-interface/nav/stat", timeout),
		readCreatorPayload(page, "https://member.bilibili.com/x/web/index/stat", timeout),
		readCreatorPayload(page, `${archivesUrl}?status=pubed&pn=1&ps=6`, timeout),
		readCreatorPayload(page, `${archivesUrl}?status=is_pubing,not_pubed&pn=1&ps=6&coop=1&interactive=1`, timeout)
	]);
	const nav = bilibiliData(navReply);
	const navMatches = nav?.mid === void 0 || count(nav.mid) === mid;
	const navFollowers = navMatches ? count(nav?.follower) : void 0;
	const navFollowing = navMatches ? count(nav?.following) : void 0;
	const relationReply = navFollowers === void 0 || navFollowing === void 0 ? await readCreatorPayload(page, `https://api.bilibili.com/x/relation/stat?vmid=${mid}`, timeout) : void 0;
	const relation = relationReply && bilibiliData(relationReply);
	const relationMatches = relation?.mid === void 0 || count(relation.mid) === mid;
	const followers = navFollowers ?? (relationMatches ? count(relation?.follower) : void 0);
	const following = navFollowing ?? (relationMatches ? count(relation?.following) : void 0);
	const stats = bilibiliData(statsReply);
	const archives = bilibiliData(archivesReply);
	const posts = count(providerRecord(archives?.page)?.count);
	const recent = recentWorks(bilibiliArchiveRows(archives), posts, (value) => {
		const archive = bilibiliArchive(value);
		if (archive.mid !== void 0 && count(archive.mid) !== mid) return "mismatch";
		if (archive.state !== void 0 && archiveState(archive.state) !== 0) return;
		const stats = providerRecord(value.stat) ?? providerRecord(value.Stat) ?? providerRecord(archive.stat);
		return readCreatorWork("bilibili", {
			title: archive.title,
			url: "https://www.bilibili.com/video/" + workId(archive.bvid ?? value.bvid),
			cover: archive.cover,
			views: count(stats?.view),
			likes: count(stats?.like),
			comments: count(stats?.reply)
		});
	});
	const metrics = creatorTotals({
		followers,
		following,
		likes: count(stats?.total_like),
		views: count(stats?.total_click),
		posts: posts === 0 && recent.values?.length ? void 0 : posts
	});
	const submissionData = bilibiliData(submissionsReply);
	const submissions = submissionData && bilibiliSubmissions(submissionData, mid);
	const issues = [];
	if (followers === void 0) addIssue(issues, "followers", !navMatches || !relationMatches ? "mismatch" : relation ? "missing" : bilibiliIssue(relationReply ?? navReply));
	if (metrics.likes === void 0 || metrics.views === void 0) addIssue(issues, "dashboard", bilibiliIssue(statsReply));
	addIssue(issues, "works", archives ? recent.reason : bilibiliIssue(archivesReply));
	addIssue(issues, "works", submissionData ? submissions?.reason : bilibiliIssue(submissionsReply));
	return {
		capturedAt: Date.now(),
		metrics,
		...recent.values && { recent: recent.values },
		...submissions?.values && { submissions: submissions.values },
		...issues.length && { issues }
	};
}
function juejinWork(value, userId) {
	const article = providerRecord(value.article_info);
	if (!article) return;
	const author = article.user_id ?? providerRecord(value.author_user_info)?.user_id;
	if (author !== void 0 && workId(author) !== userId) return "mismatch";
	return readCreatorWork("juejin", {
		title: article.title,
		url: "https://juejin.cn/post/" + workId(article.article_id ?? value.article_id),
		views: count(article.view_count),
		likes: count(article.digg_count),
		comments: count(article.comment_count)
	});
}
function completeJuejinWorks(result, userId) {
	if (result?.has_more !== false || !Array.isArray(result.data)) return;
	const works = result.data.map((row) => {
		const value = providerRecord(row);
		return value && juejinWork(value, userId);
	});
	if (works.every((work) => work !== void 0 && work !== "mismatch") && new Set(works.map((work) => work.url)).size === works.length) return works;
}
function sumWorkCounts(works, key) {
	if (!works) return;
	const counts = works.map((work) => work[key]);
	if (counts.every((value) => value !== void 0)) return creatorCount(counts.reduce((sum, value) => sum + value, 0));
}
/** Read creator totals and recent published articles for the verified Juejin identity.
* @param page - Current Juejin browser.
* @param userId - Identity returned for the signed-in user.
* @param account - Own-account overview returned by Juejin.
* @param timeout - Limit for the article list request.
* @returns Observed metrics and published articles.
*/
async function juejinCreatorSnapshot(page, userId, account, timeout) {
	const reply = await readCreatorPayload(page, "https://api.juejin.cn/content_api/v1/article/query_list", timeout, {
		referer: "https://juejin.cn/",
		data: {
			user_id: userId,
			sort_type: 2,
			cursor: "0",
			limit: 20
		}
	});
	const result = reply.ok && reply.payload.err_no === 0 ? reply.payload : void 0;
	const declaredPosts = count(account.post_article_count) ?? count(result?.count);
	const fullList = completeJuejinWorks(result, userId);
	const complete = declaredPosts === void 0 || fullList?.length === declaredPosts ? fullList : void 0;
	const posts = declaredPosts ?? complete?.length;
	const recent = recentWorks(result?.data, posts, (value) => juejinWork(value, userId));
	const metrics = creatorTotals({
		followers: count(account.follower_count),
		following: count(account.followee_count),
		likes: count(account.got_digg_count) ?? sumWorkCounts(complete, "likes"),
		views: count(account.got_view_count) ?? sumWorkCounts(complete, "views"),
		posts: posts === 0 && recent.values?.length ? void 0 : posts
	});
	const issues = [];
	if (metrics.followers === void 0) addIssue(issues, "followers", "missing");
	if (metrics.likes === void 0 || metrics.views === void 0) addIssue(issues, "dashboard", "missing");
	addIssue(issues, "works", !reply.ok ? reply.reason : !result ? "unverified" : recent.reason);
	return {
		capturedAt: Date.now(),
		metrics,
		...recent.values && { recent: recent.values },
		...issues.length && { issues }
	};
}
//#endregion
//#region lib/types/creator-browser-data.js
/** Read creator data from first-party pages without disturbing an open creator tab. */
const xOrigin = "https://x.com";
const zhihuOrigin = "https://www.zhihu.com";
const xHandle = /^[A-Za-z0-9_]{1,15}$/;
const signInPath$1 = /(?:^|\/)(?:login|logout|signin|sign-in|passport)(?:\/|$)/iu;
const readPollMs = 300;
var CreatorPageFailure = class extends Error {
	reason;
	constructor(reason) {
		super(reason);
		this.reason = reason;
	}
};
/** Parse a whole display count without estimating abbreviated values.
* @param input - Numeric text from an official creator page.
* @returns An exact count, or undefined for unavailable or abbreviated text.
*/
function creatorIntegerText(input) {
	const value = input?.normalize("NFKC").trim();
	if (!value || !/^(?:[0-9]+|[0-9]{1,3}(?:[, ]+[0-9]{3})+)$/.test(value)) return;
	return creatorCount(Number(value.replace(/[, ]/g, "")));
}
function uniqueExact(values) {
	const exact = new Set(values.filter((value) => value !== void 0));
	if (exact.size === 1) return exact.values().next().value;
}
function xLinkTarget(value) {
	try {
		const target = new URL(value, xOrigin);
		return target.origin === xOrigin && !target.username && !target.password ? target : void 0;
	} catch (error) {
		if (!(error instanceof TypeError)) throw error;
	}
}
/** Inspect an additional first-party page without navigating the user's current draft.
* @param owner - The verified account's browser page.
* @param signal - Cancellation before starting a new tab.
* @param inspect - Bounded work in the temporary tab.
* @returns The inspected value, if the page stayed available.
*/
async function detachedCreatorRead(owner, signal, inspect) {
	if (signal.aborted) return;
	let tab;
	try {
		tab = await owner.context().newPage();
		if (!signal.aborted) return await inspect(tab);
	} catch (error) {
		if (!(error instanceof Error)) throw error;
	} finally {
		if (tab && !tab.isClosed()) await tab.close().catch((error) => {
			if (!tab?.isClosed()) throw error;
		});
	}
}
function browserFailure(error) {
	if (!(error instanceof Error)) throw error;
	if (error instanceof CreatorPageFailure) return error.reason;
	return error.name === "TimeoutError" ? "timeout" : "unavailable";
}
async function pollCreator(read, ready, timeout, signal) {
	const deadline = performance.now() + timeout;
	for (;;) {
		signal.throwIfAborted();
		const value = await read();
		const remaining = deadline - performance.now();
		if (ready(value) || remaining <= 0) return value;
		await setTimeout(Math.min(readPollMs, remaining), void 0, { signal });
	}
}
async function readStage(owner, signal, inspect) {
	try {
		return await detachedCreatorRead(owner, signal, async (tab) => {
			try {
				return { value: await inspect(tab) };
			} catch (error) {
				return { reason: browserFailure(error) };
			}
		}) ?? { reason: "unavailable" };
	} catch (error) {
		return { reason: browserFailure(error) };
	}
}
async function openCreatorTab(tab, origin, path, timeout, signal, ignoreCase = false) {
	if (signal.aborted) throw new CreatorPageFailure("unavailable");
	const response = await tab.goto(origin + path, {
		waitUntil: "domcontentloaded",
		timeout
	});
	if (response?.status() === 401) throw new CreatorPageFailure("signInRequired");
	requireCreatorPage(tab, origin, path, ignoreCase);
	if (response?.ok() === false || signal.aborted) throw new CreatorPageFailure("unavailable");
}
function requireCreatorPage(tab, origin, path, ignoreCase = false) {
	const target = new URL(tab.url());
	if (signInPath$1.test(target.pathname)) throw new CreatorPageFailure("signInRequired");
	const pathname = target.pathname.replace(/\/$/u, "");
	const matches = ignoreCase ? pathname.toLowerCase() === path.toLowerCase() : pathname === path;
	if (target.origin !== origin || !matches) throw new CreatorPageFailure("navigation");
}
function uniqueXHandle(candidates) {
	const handles = /* @__PURE__ */ new Map();
	for (const candidate of candidates) if (xHandle.test(candidate)) handles.set(candidate.toLowerCase(), candidate);
	if (handles.size > 1) throw new CreatorPageFailure("mismatch");
	if (handles.size === 1) return handles.values().next().value;
}
function xIdentityControls(page) {
	return {
		links: page.getByTestId("AppTabBar_Profile_Link").filter({ visible: true }),
		account: page.getByTestId("SideNav_AccountSwitcher_Button").filter({ visible: true })
	};
}
async function xNativeHandle(page) {
	if (new URL(page.url()).origin !== xOrigin) return;
	const { links, account } = xIdentityControls(page);
	const [paths, selected] = await Promise.all([links.evaluateAll((nodes) => nodes.flatMap((node) => node instanceof HTMLAnchorElement ? [node.href] : [])), account.evaluateAll((nodes) => nodes.flatMap((node) => (node instanceof HTMLElement ? node.innerText : "").split(/\r?\n/u).map((line) => line.trim()).filter((line) => /^@[A-Za-z0-9_]{1,15}$/u.test(line))))]);
	return uniqueXHandle([...paths.flatMap((url) => {
		const path = xLinkTarget(url)?.pathname.slice(1).replace(/\/$/u, "");
		return path === void 0 ? [] : [path];
	}), ...selected.map((text) => text.slice(1))]);
}
async function resolveXIdentity(page, timeout, signal) {
	const origin = new URL(page.url());
	if (signInPath$1.test(origin.pathname)) return { reason: "signInRequired" };
	if (origin.origin !== xOrigin) return { reason: "navigation" };
	try {
		const { links, account } = xIdentityControls(page);
		await links.or(account).first().waitFor({
			state: "visible",
			timeout
		});
		const native = await xNativeHandle(page);
		if (native) return { value: native };
	} catch (error) {
		const reason = browserFailure(error);
		if (reason === "mismatch" || reason === "signInRequired" || signal.aborted) return { reason };
	}
	return readStage(page, signal, async (tab) => {
		const settings = "/settings/profile";
		await openCreatorTab(tab, xOrigin, settings, timeout, signal);
		const { account } = xIdentityControls(tab);
		await account.first().waitFor({
			state: "visible",
			timeout
		});
		const own = await pollCreator(async () => {
			requireCreatorPage(tab, xOrigin, settings);
			const native = await xNativeHandle(tab);
			const title = await tab.title();
			const titled = Array.from(title.matchAll(/\(@([A-Za-z0-9_]{1,15})\)/gu), (match) => match[1] ?? "");
			return uniqueXHandle([...native ? [native] : [], ...titled]);
		}, (value) => value !== void 0, timeout, signal);
		if (!own) throw new CreatorPageFailure("unverified");
		requireCreatorPage(tab, xOrigin, settings);
		return own;
	});
}
async function xIdentityIssue(page, handle, timeout, signal) {
	const current = await resolveXIdentity(page, timeout, signal);
	if ("value" in current && current.value.toLowerCase() === handle.toLowerCase()) return;
	const reason = "reason" in current ? current.reason : "mismatch";
	return {
		stage: reason === "signInRequired" ? "session" : "identity",
		reason
	};
}
function xCount(value) {
	const exact = creatorIntegerText(value);
	if (exact !== void 0) return { exact };
	const approximate = value?.normalize("NFKC").trim().toLowerCase().match(/^([0-9]+(?:\.[0-9]+)?)\s*([kwmb万亿])$/u);
	if (!approximate) return {};
	const suffix = approximate[2];
	const unit = suffix ? {
		k: 1e3,
		w: 1e4,
		万: 1e4,
		m: 1e6,
		亿: 1e8,
		b: 1e9
	}[suffix] : void 0;
	const estimated = unit === void 0 ? void 0 : creatorCount(Math.round(Number(approximate[1]) * unit));
	return estimated === void 0 ? {} : { estimated };
}
function bestXCount(candidates) {
	const exact = new Set(candidates.flatMap((item) => item.exact === void 0 ? [] : [item.exact]));
	const value = exact.size === 1 ? exact.values().next().value : void 0;
	if (value !== void 0) return { exact: value };
	if (exact.size > 1) return {};
	const estimated = uniqueExact(candidates.map((item) => item.estimated));
	return estimated === void 0 ? {} : { estimated };
}
function mergeXCount(first, current) {
	if (first.exact !== void 0) return first;
	if (current.exact !== void 0 || first.estimated === void 0) return current;
	return first;
}
async function xLinkCount(link, label) {
	const labels = new RegExp("^([0-9][0-9,. ]*?(?:\\s*[kKwWmMbB万亿])?)\\s*(?:" + label + ")$", "iu");
	const plainLabel = new RegExp("^(?:" + label + ")$", "iu");
	return bestXCount((await link.evaluateAll((nodes) => nodes.flatMap((node) => node instanceof HTMLAnchorElement ? [{
		verifiedOnlyPath: node.pathname.endsWith("/verified_followers"),
		values: [
			node.getAttribute("title"),
			node.getAttribute("aria-label"),
			node.textContent,
			...Array.from(node.querySelectorAll("[title]"), (item) => item.getAttribute("title"))
		]
	}] : []))).flatMap((row) => {
		const values = row.values.map((value) => value?.normalize("NFKC").trim());
		if (row.verifiedOnlyPath && !values.some((value) => value && (labels.test(value) || plainLabel.test(value)))) return [];
		return values.map((value) => xCount(value?.match(labels)?.[1] ?? value));
	}));
}
function xTimeline(page) {
	const column = page.getByTestId("primaryColumn");
	return {
		column,
		articles: column.locator("article[data-testid=\"tweet\"]").filter({ visible: true }),
		empty: column.getByTestId("emptyState").getByText(/^(?:No posts yet|You haven['’]t posted yet|@[A-Za-z0-9_]+ hasn['’]t posted yet|尚未发帖|还没有发帖|尚未发布任何帖子)[.!。！]?$/iu).filter({ visible: true })
	};
}
async function visibleXWorks(articles) {
	return articles.evaluateAll((nodes, limit) => nodes.slice(0, limit).map((article) => {
		const time = article.querySelector("[data-testid=\"User-Name\"] time") ?? article.querySelector("time");
		const post = time?.closest("a[href]");
		const text = article.querySelector("[data-testid=\"tweetText\"]")?.textContent ?? "";
		const values = (selector) => {
			const control = article.querySelector(selector);
			return control ? [
				control.getAttribute("aria-label"),
				control.getAttribute("title"),
				control.textContent,
				...Array.from(control.querySelectorAll("span"), (span) => span.textContent)
			] : [];
		};
		return {
			href: post?.getAttribute("href"),
			date: time?.getAttribute("datetime") ?? "",
			title: text.trim(),
			likes: values("[data-testid=\"like\"], [data-testid=\"unlike\"]"),
			comments: values("[data-testid=\"reply\"]"),
			shares: values("[data-testid=\"retweet\"], [data-testid=\"unretweet\"]"),
			views: values("a[href$=\"/analytics\"]")
		};
	}), 24);
}
function xWorkMetric(values, label) {
	const labels = new RegExp("^([0-9][0-9,. ]*?(?:\\s*[kKwWmMbB万亿])?)\\s*(?:" + label + ")(?:[\\s,.，。]|$)", "iu");
	return uniqueExact(values.map((value) => creatorIntegerText(value?.normalize("NFKC").trim().match(labels)?.[1] ?? value)));
}
async function xWorks(page, handle, posts, timeout, signal) {
	const { articles, empty } = xTimeline(page);
	if (posts !== 0) await articles.or(empty).first().waitFor({
		state: "visible",
		timeout
	});
	const emptyVisible = await empty.count() > 0;
	let raw = await visibleXWorks(articles);
	const hadVisible = raw.length > 0;
	const works = /* @__PURE__ */ new Map();
	let reason;
	function capture(rows) {
		for (const row of rows.sort((left, right) => (Date.parse(right.date) || 0) - (Date.parse(left.date) || 0))) {
			const target = row.href ? xLinkTarget(row.href) : void 0;
			if (!target || !/^\/[A-Za-z0-9_]{1,15}\/status\/[1-9][0-9]*$/u.test(target.pathname)) {
				reason ??= "unverified";
				continue;
			}
			if (target.pathname.split("/")[1]?.toLowerCase() !== handle.toLowerCase()) continue;
			if (!rememberCreatorWork(works, readCreatorWork("x", {
				title: row.title,
				url: target.origin + target.pathname,
				likes: xWorkMetric(row.likes, "likes?|赞|点赞"),
				comments: xWorkMetric(row.comments, "repl(?:y|ies)|回复"),
				views: xWorkMetric(row.views, "views?|查看|浏览"),
				shares: xWorkMetric(row.shares, "reposts?|retweets?|转发|转帖")
			}))) reason ??= "unverified";
		}
	}
	capture(raw);
	const limit = posts === void 0 ? 6 : Math.min(posts, 6);
	for (let turn = 0; turn < 3 && works.size < limit && !emptyVisible; turn += 1) {
		requireCreatorPage(page, xOrigin, "/" + handle, true);
		if (signal.aborted) break;
		try {
			const visible = new Set(raw.flatMap((row) => row.href ? [row.href] : []));
			await page.evaluate(() => {
				window.scrollBy(0, Math.max(400, Math.floor(window.innerHeight * .9)));
			});
			raw = await pollCreator(() => visibleXWorks(articles), (rows) => rows.some((row) => row.href !== void 0 && row.href !== null && !visible.has(row.href)), Math.min(timeout, 2500), signal);
			capture(raw);
		} catch (error) {
			reason ??= browserFailure(error);
			break;
		}
	}
	if (works.size > 0) {
		if (posts === 0 || emptyVisible) reason = "mismatch";
		if (posts !== void 0 && works.size < limit) reason ??= "missing";
		return {
			recent: [...works.values()].slice(0, 6),
			...reason && { reason }
		};
	}
	if (posts === 0 && !reason) return { recent: [] };
	if (emptyVisible && posts === void 0 && !hadVisible) return { recent: [] };
	return { reason: emptyVisible ? "mismatch" : reason ?? "missing" };
}
function observed(count) {
	return count.exact !== void 0 || count.estimated !== void 0;
}
async function xProfileCounts(tab, owner, timeout, signal) {
	const { column } = xTimeline(tab);
	const profileLink = (...paths) => column.locator(paths.flatMap((path) => [`a[href="/${owner}/${path}" i]`, `a[href="${xOrigin}/${owner}/${path}" i]`]).join(", ")).filter({ visible: true });
	const following = profileLink("following");
	const followers = profileLink("followers", "verified_followers");
	const firstHeading = column.getByRole("heading").filter({ visible: true }).first();
	const header = tab.getByTestId("TopNavBar").or(firstHeading.locator("..")).filter({ visible: true });
	const postLabel = /* @__PURE__ */ new RegExp("(?:^|\\n)\\s*([0-9][0-9,. ]*?(?:\\s*[kKwWmMbB万亿])?)\\s*(?:Posts?|Tweets?|帖子|推文)\\s*(?=\\n|$)", "giu");
	let counts = {
		following: {},
		followers: {},
		posts: {}
	};
	return pollCreator(async () => {
		requireCreatorPage(tab, xOrigin, "/" + owner, true);
		const [audience, follows, headings] = await Promise.all([
			xLinkCount(followers, "Followers?|关注者|粉丝"),
			xLinkCount(following, "Following|正在关注|关注"),
			header.evaluateAll((nodes) => nodes.flatMap((node) => {
				if (!(node instanceof HTMLElement)) return [];
				const names = new Set(Array.from(node.querySelectorAll("h1, h2, [role=\"heading\"]"), (item) => item.textContent?.trim()));
				return [node.innerText.split(/\r?\n/u).filter((line) => !names.has(line.trim())).join("\n")];
			}))
		]);
		const posts = bestXCount(headings.flatMap((text) => Array.from(text.normalize("NFKC").matchAll(postLabel), (match) => xCount(match[1]))));
		counts = {
			followers: mergeXCount(counts.followers, audience),
			following: mergeXCount(counts.following, follows),
			posts: mergeXCount(counts.posts, posts)
		};
		return counts;
	}, (value) => observed(value.followers) && observed(value.posts), timeout, signal);
}
/** Read the signed-in X account's own profile and visible post metrics in a separate tab.
* @param page - Already verified X session with the account switcher visible.
* @param timeout - Limit for a page navigation or ready marker.
* @param signal - Cancels new page operations.
* @param collect - Inspect the profile's counters and timeline in addition to verifying its identity.
* @param reportIdentityIssue - Optional sink for the diagnostic when no owner handle could be verified.
* @returns Verified profile identity and any observed creator data.
*/
async function readXCreator(page, timeout, signal, collect = true, reportIdentityIssue) {
	if (signal.aborted) return;
	const resolved = await resolveXIdentity(page, timeout, signal);
	if (signal.aborted) return;
	if ("reason" in resolved) {
		reportIdentityIssue?.({
			stage: resolved.reason === "signInRequired" ? "session" : "identity",
			reason: resolved.reason
		});
		return;
	}
	const owner = resolved.value;
	const identity = "x:" + owner.toLowerCase();
	const name = "@" + owner;
	if (!collect) return {
		identity,
		name
	};
	const result = await readStage(page, signal, async (tab) => {
		await openCreatorTab(tab, xOrigin, "/" + owner, timeout, signal, true);
		const { column, articles, empty } = xTimeline(tab);
		await column.getByTestId("UserName").filter({ visible: true }).or(articles).or(empty).first().waitFor({
			state: "visible",
			timeout
		});
		const sessionIssue = await xIdentityIssue(tab, owner, timeout, signal);
		if (sessionIssue) return { issues: [sessionIssue] };
		const counts = await xProfileCounts(tab, owner, timeout, signal).then((value) => ({ value }), (error) => ({ reason: browserFailure(error) }));
		const { following, followers, posts } = "value" in counts ? counts.value : {
			following: {},
			followers: {},
			posts: {}
		};
		const works = await xWorks(tab, owner, posts.exact, timeout, signal).catch((error) => ({ reason: browserFailure(error) }));
		requireCreatorPage(tab, xOrigin, "/" + owner, true);
		const currentIssue = await xIdentityIssue(tab, owner, timeout, signal) ?? await xIdentityIssue(page, owner, timeout, signal);
		if (currentIssue) return { issues: [currentIssue] };
		const issues = [];
		if (!observed(followers)) issues.push({
			stage: "followers",
			reason: "reason" in counts ? counts.reason : "missing"
		});
		if (!observed(posts)) issues.push({
			stage: "dashboard",
			reason: "reason" in counts ? counts.reason : "missing"
		});
		if (works.reason) issues.push({
			stage: "works",
			reason: works.reason
		});
		const approximateMetrics = creatorTotals({
			followers: followers.estimated,
			following: following.estimated,
			posts: works.reason === "mismatch" ? void 0 : posts.estimated
		});
		return {
			creator: {
				capturedAt: Date.now(),
				metrics: creatorTotals({
					followers: followers.exact,
					following: following.exact,
					posts: works.reason === "mismatch" ? void 0 : posts.exact
				}),
				...Object.keys(approximateMetrics).length > 0 && { approximateMetrics },
				...works.recent !== void 0 && { recent: works.recent },
				...issues.length > 0 && { issues }
			},
			...issues.length > 0 && { issues }
		};
	});
	if (signal.aborted) return;
	if ("reason" in result) return {
		identity,
		name,
		issues: [{
			stage: result.reason === "signInRequired" ? "session" : "dashboard",
			reason: result.reason
		}]
	};
	return {
		identity,
		name,
		...result.value
	};
}
function zhihuTotal(text, label) {
	const lines = text.normalize("NFKC").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
	return uniqueExact(lines.flatMap((line, index) => {
		const cleaned = line.replace(/[:：]$/, "");
		if (cleaned === label) return [creatorIntegerText(lines[index + 1])];
		return cleaned.startsWith(label) ? [creatorIntegerText(cleaned.slice(label.length).replace(/^:/, "").trim())] : [];
	}));
}
async function zhihuContent(tab) {
	const main = tab.getByRole("main").filter({ visible: true });
	return await main.count() === 1 ? main : tab.locator("body");
}
async function stableZhihuMetrics(tab, path, content, parse, complete, timeout, signal) {
	let previous = {
		followers: void 0,
		likes: void 0,
		views: void 0
	};
	let stable = previous;
	await pollCreator(async () => {
		requireCreatorPage(tab, zhihuOrigin, path);
		const current = parse(await content.innerText({ timeout }));
		requireCreatorPage(tab, zhihuOrigin, path);
		stable = {
			followers: current.followers === previous.followers ? current.followers : void 0,
			likes: current.likes === previous.likes ? current.likes : void 0,
			views: current.views === previous.views ? current.views : void 0
		};
		previous = current;
		return stable;
	}, complete, timeout, signal);
	if (stable.followers === void 0 && stable.likes === void 0 && stable.views === void 0 && (previous.followers !== void 0 || previous.likes !== void 0 || previous.views !== void 0)) throw new CreatorPageFailure("timeout");
	return stable;
}
async function zhihuOverview(tab, timeout, signal) {
	const path = "/creator/analytics";
	await openCreatorTab(tab, zhihuOrigin, path, timeout, signal);
	const content = await zhihuContent(tab);
	const lifetime = content.getByText("累计", { exact: true }).filter({ visible: true });
	const totals = content.getByText(/^(?:赞同总量|阅读总量|关注者总数)(?:\s*[:：]?\s*[0-9０-９][0-9０-９,， ]*)?$/u).filter({ visible: true });
	await lifetime.or(totals).first().waitFor({
		state: "visible",
		timeout
	});
	requireCreatorPage(tab, zhihuOrigin, path);
	const cumulative = await lifetime.count() === 1;
	if (cumulative) await lifetime.click({ timeout });
	else await totals.first().waitFor({
		state: "visible",
		timeout
	});
	return stableZhihuMetrics(tab, path, content, (text) => ({
		followers: zhihuTotal(text, "关注者总数") ?? (cumulative ? zhihuTotal(text, "关注者") ?? zhihuTotal(text, "粉丝") : void 0),
		likes: zhihuTotal(text, "赞同总量") ?? (cumulative ? zhihuTotal(text, "赞同") : void 0),
		views: zhihuTotal(text, "阅读总量")
	}), (metrics) => metrics.likes !== void 0 && metrics.views !== void 0, timeout, signal);
}
async function zhihuAudience(tab, timeout, signal) {
	const path = "/creator/followers";
	await openCreatorTab(tab, zhihuOrigin, path, timeout, signal);
	const content = await zhihuContent(tab);
	await content.getByText(/^关注者(?:总数)?(?:\s*[:：]?\s*[0-9０-９][0-9０-９,， ]*)?$/u).filter({ visible: true }).first().waitFor({
		state: "visible",
		timeout
	});
	return (await stableZhihuMetrics(tab, path, content, (text) => ({
		followers: zhihuTotal(text, "关注者总数") ?? zhihuTotal(text, "关注者"),
		likes: void 0,
		views: void 0
	}), (metrics) => metrics.followers !== void 0, timeout, signal)).followers;
}
function zhihuWorkMetrics(text) {
	const labels = [
		"阅读",
		"赞同",
		"评论"
	];
	function collect(pattern, labelIndex) {
		const rows = Array.from(text.matchAll(pattern));
		const counts = /* @__PURE__ */ new Map();
		for (const label of labels) {
			const exact = uniqueExact(rows.filter((row) => row[labelIndex] === label).map((row) => creatorIntegerText(row[3 - labelIndex])));
			if (exact !== void 0) counts.set(label, exact);
		}
		return counts;
	}
	const numberFirst = collect(/(?:^|\s)([0-9][0-9, ]*)\s*(阅读|赞同|评论)(?=\s|$)/gu, 2);
	const labelFirst = collect(/(?:^|\s)(阅读|赞同|评论)[:： ]*([0-9]+(?:[, ][0-9]{3})*)(?![ ,]*[0-9])(?=\s|$)/gu, 1);
	const best = numberFirst.size > labelFirst.size ? numberFirst : labelFirst.size > numberFirst.size ? labelFirst : void 0;
	const count = (label) => best ? best.get(label) : uniqueExact([numberFirst.get(label), labelFirst.get(label)]);
	return {
		views: count("阅读"),
		likes: count("赞同"),
		comments: count("评论")
	};
}
async function zhihuWorks(tab, timeout, signal) {
	await openCreatorTab(tab, zhihuOrigin, "/creator/manage/creation/all", timeout, signal);
	const scope = await zhihuContent(tab);
	const links = scope.locator("a[href*=\"zhuanlan.zhihu.com/p/\"], a[href*=\"/answer/\"]").filter({ visible: true });
	const empty = scope.getByText(/^(?:暂无创作(?:内容|记录)?|暂无作品|暂无已发布作品|暂无已发布的内容|尚未发布作品|尚未发布任何内容)[。！]?$/u).filter({ visible: true });
	await links.or(empty).first().waitFor({
		state: "visible",
		timeout
	});
	const emptyVisible = await empty.count() > 0;
	const rows = await links.evaluateAll((nodes, limit) => {
		const articlePath = /\/p\/[1-9][0-9]*$|\/question\/[1-9][0-9]*\/answer\/[1-9][0-9]*$/;
		return nodes.slice(0, limit).flatMap((node) => {
			if (!(node instanceof HTMLAnchorElement) || !node.getClientRects().length) return [];
			const title = node.innerText.trim().split("\n")[0] ?? "";
			let counts = "";
			let pending = false;
			let parent = node.parentElement;
			for (let depth = 0; parent && depth < 5; depth += 1, parent = parent.parentElement) {
				if (new Set(Array.from(parent.querySelectorAll("a[href]"), (anchor) => {
					if (!(anchor instanceof HTMLAnchorElement) || !articlePath.test(anchor.pathname)) return "";
					return anchor.origin + anchor.pathname;
				}).filter(Boolean)).size > 1) break;
				const text = parent.innerText.trim().slice(0, 1200);
				if (/(?:^|\n)\s*(?:待发布|审核中|审核未通过|草稿|未发布|已撤回|仅自己可见)\s*(?:\n|$)/.test(text)) {
					pending = true;
					break;
				}
				if (!counts && /[0-9]\s*(?:阅读|赞同|评论)|(?:阅读|赞同|评论)[:： ]+[0-9]/.test(text)) counts = text;
			}
			return [{
				title,
				url: node.origin + node.pathname,
				counts,
				pending
			}];
		});
	}, 30);
	requireCreatorPage(tab, zhihuOrigin, "/creator/manage/creation/all");
	const works = /* @__PURE__ */ new Map();
	let invalid = false;
	for (const row of rows) {
		if (row.pending) continue;
		if (!rememberCreatorWork(works, readCreatorWork("zhihu", {
			title: row.title,
			url: row.url,
			...zhihuWorkMetrics(row.counts.normalize("NFKC"))
		}))) invalid = true;
		if (works.size === 6) break;
	}
	if (works.size > 0) return emptyVisible ? { reason: "mismatch" } : {
		recent: [...works.values()],
		...invalid && { reason: "unverified" }
	};
	if (emptyVisible && !invalid) return { recent: [] };
	return { reason: invalid ? "unverified" : "missing" };
}
/** Read lifetime totals and visible works from a signed-in Zhihu creator center.
* @param page - Browser with a verified own-account identity.
* @param account - Own-account fields returned by Zhihu.
* @param timeout - Limit per independent creator operation.
* @param signal - Cancels additional browser work.
* @returns Observed totals and works from the current creator session.
*/
async function readZhihuCreator(page, account, timeout, signal) {
	const accountCount = (value) => typeof value === "string" ? creatorIntegerText(value) : creatorCount(value);
	const list = readStage(page, signal, (tab) => zhihuWorks(tab, timeout, signal));
	const overview = await readStage(page, signal, (tab) => zhihuOverview(tab, timeout, signal));
	const totals = "value" in overview ? overview.value : void 0;
	const audience = totals?.followers === void 0 ? await readStage(page, signal, (tab) => zhihuAudience(tab, timeout, signal)) : void 0;
	const works = await list;
	if (signal.aborted) return;
	const selectedFollowers = audience && "value" in audience ? audience.value : void 0;
	const metrics = creatorTotals({
		followers: totals?.followers ?? selectedFollowers ?? accountCount(account.follower_count),
		following: accountCount(account.following_count),
		likes: totals?.likes ?? accountCount(account.voteup_count),
		views: totals?.views
	});
	const recent = "value" in works ? works.value.recent : void 0;
	const issues = [];
	if (metrics.followers === void 0) issues.push({
		stage: "followers",
		reason: audience && "reason" in audience ? audience.reason : "missing"
	});
	if (metrics.likes === void 0 || metrics.views === void 0) issues.push({
		stage: "dashboard",
		reason: "reason" in overview ? overview.reason : "missing"
	});
	const worksIssue = "reason" in works ? works.reason : works.value.reason;
	if (worksIssue) issues.push({
		stage: "works",
		reason: worksIssue
	});
	return {
		capturedAt: Date.now(),
		metrics,
		...recent !== void 0 && { recent },
		...issues.length > 0 && { issues }
	};
}
//#endregion
//#region lib/types/creator-dashboard-data.js
/** Signed-in creator overviews for domestic platform dashboards. */
const dashboards = {
	xiaohongshu: {
		origin: "https://creator.xiaohongshu.com",
		home: "/new/home",
		ready: /粉丝数|获赞与收藏|发布笔记/,
		markers: [
			"发布笔记",
			"笔记管理",
			"数据看板"
		],
		identity: /(?:^|\n)\s*小红书(?:账号|号)\s*[:：]\s*([A-Za-z0-9_-]{1,64})(?=\s|$)/,
		name: ".user-info:has(img.user_avatar) span, header [class*=\"nickname\"], [class*=\"account-info\"] [class*=\"nickname\"]",
		direction: "before",
		totals: {
			followers: ["粉丝数"],
			following: ["关注数"],
			likes: ["获赞"],
			likesAndSaves: ["获赞与收藏"],
			posts: [
				"笔记数",
				"作品数",
				"内容数"
			]
		},
		works: {
			path: "/new/note-manager",
			cards: ".note-card",
			title: ".note-card__title"
		}
	},
	douyin: {
		origin: "https://creator.douyin.com",
		home: "/creator-micro/home",
		ready: /抖音号|粉丝数|作品管理/,
		markers: [
			"发布作品",
			"作品管理",
			"数据中心"
		],
		identity: /(?:^|\n)抖音号\s*[:：]\s*([A-Za-z0-9_.-]{1,64})(?=\s|$)/,
		accountSelector: "button[class*=\"douyin-creator-master-button\"], #douyin-creator-master-side-upload-wrap button",
		name: "header [class*=\"nickname\"], [class*=\"user-info\"] [class*=\"nickname\"]",
		direction: "after",
		totals: {
			followers: ["粉丝数", "粉丝"],
			following: ["关注数", "关注"],
			likes: ["获赞", "点赞"],
			posts: [
				"作品数",
				"内容数",
				"视频数"
			]
		},
		works: {
			path: "/creator-micro/content/manage",
			cards: "[class*=\"video-card\"]",
			title: "[class*=\"info-title-text\"]"
		}
	},
	kuaishou: {
		origin: "https://cp.kuaishou.com",
		home: "/profile",
		ready: /粉丝数|作品管理|数据中心/,
		markers: [
			"发布视频",
			"作品管理",
			"数据中心"
		],
		identity: /(?:^|\n)\s*快手(?:号|ID)\s*[:：]\s*([A-Za-z0-9_.-]{1,64})(?=\s|$)/i,
		name: "header [class*=\"nickname\"], [class*=\"user-info\"] [class*=\"nickname\"]",
		direction: "after",
		totals: {
			followers: ["粉丝数", "粉丝"],
			following: ["关注数", "关注"],
			likes: ["获赞", "点赞"],
			posts: [
				"作品数",
				"内容数",
				"视频数"
			]
		},
		works: {
			path: "/article/manage/video",
			cards: "[class*=\"video-item\"]",
			title: "[class*=\"row__title\"]"
		}
	},
	shipinhao: {
		origin: "https://channels.weixin.qq.com",
		home: "/platform",
		ready: /关注者|发表视频/,
		markers: [
			"发表视频",
			"内容管理",
			"数据中心"
		],
		accountSelector: ".finder-nickname, .finder-uniq-id",
		name: ".finder-nickname",
		identitySelector: ".finder-uniq-id",
		identity: /(?:^|\n)\s*视频号(?:ID)?\s*[:：]\s*([A-Za-z0-9_.-]{1,64})(?=\s|$)/i,
		direction: "after",
		totals: {
			followers: [
				"关注者数量",
				"关注者",
				"粉丝数",
				"粉丝"
			],
			posts: [
				"视频数",
				"作品数",
				"内容数",
				"视频"
			]
		},
		works: {
			path: "/platform/post/list",
			cards: "[class*=\"post-item\"]",
			title: "[class*=\"title\"], [class*=\"desc\"]"
		}
	},
	jinritoutiao: {
		origin: "https://mp.toutiao.com",
		home: "/profile_v4/index",
		ready: /粉丝数|总阅读|作品管理/,
		markers: [
			"发布作品",
			"作品管理",
			"数据中心"
		],
		accountSelector: ".auth-avator-name",
		name: ".auth-avator-name",
		identity: /(?:^|\n)\s*(?:头条号ID|账号ID)\s*[:：]\s*([A-Za-z0-9_.-]{1,64})(?=\s|$)/i,
		direction: "after",
		totals: {
			followers: ["粉丝数"],
			views: [
				"总阅读(播放)量",
				"总阅读量",
				"总播放量"
			],
			posts: ["作品数", "文章数"]
		},
		works: { path: "/profile_v4/manage/content/all" }
	}
};
const signInWall = /扫码登录|请先登录|登录超时|登录已过期|账号密码登录|手机号登录/;
const signInPath = /(?:^|\/)(?:login|signin|sign-in|passport)(?:\/|$)/i;
const publishedStatus = /^(?:已发布|已发表|发布成功)$/u;
const publishedTab = /^(?:已发布|已发表)(?:\s*[（(][0-9, ]+[)）])?$/u;
const unpublishedStatus = /^(?:待发布|审核中|审核未通过|未通过|草稿|已下架|仅自己可见)$/u;
const explicitEmpty = /^(?:暂无(?:已发布|已发表)的?(?:作品|视频|笔记|内容|文章)|还没有(?:发布|发表)(?:任何)?(?:作品|视频|笔记|内容|文章)|没有(?:已发布|已发表)的?(?:作品|视频|笔记|内容|文章))[。！!]?$|^(?:暂无(?:作品|视频|笔记|内容|文章)|没有作品|暂时没有内容)[。！!]?$/u;
const xhsWeeklyPath = "/api/galaxy/v2/creator/datacenter/account/base";
const xhsCreatorOrigin = dashboards.xiaohongshu.origin;
const xhsCreatorHome = xhsCreatorOrigin + dashboards.xiaohongshu.home;
const xhsAccountUrl = xhsCreatorOrigin + "/api/galaxy/user/info";
const xhsOverviewUrl = xhsCreatorOrigin + "/api/galaxy/creator/home/personal_info";
const xhsPublicOrigin = "https://www.xiaohongshu.com";
const xhsExplore = "https://www.xiaohongshu.com/explore";
const xhsUserId = /^[A-Za-z0-9_-]{1,64}$/u;
function issue(stage, reason, source) {
	return {
		stage,
		reason,
		...source && { source }
	};
}
function failed(stage, reason, source) {
	return {
		state: "unverified",
		issues: [issue(stage, reason, source)]
	};
}
function signedOut$2(source) {
	return {
		state: "signInRequired",
		issues: [issue("session", "signInRequired", source)]
	};
}
function readError(error) {
	if (!(error instanceof Error)) throw error;
	return error.name === "TimeoutError" ? "timeout" : "unavailable";
}
function unavailableValue(error) {
	readError(error);
}
function accountIdentity(platform, value) {
	const id = value?.trim().replace(/^(?:视频号ID|视频号)\s*[:：]\s*/i, "");
	if (id && /^[A-Za-z0-9_.-]{1,64}$/.test(id)) return platform + ":" + id;
}
function creatorEvidence(identity, name, issues, creator) {
	return {
		state: "verified",
		...identity && { identity },
		...name && { name },
		...creator && { creator },
		...issues.length > 0 && { issues }
	};
}
const xhsWeeklyFields = [
	[
		"impressions",
		"impl_count",
		"曝光数"
	],
	[
		"views",
		"view_count",
		"观看数"
	],
	[
		"likes",
		"like_count",
		"点赞数"
	],
	[
		"comments",
		"comment_count",
		"评论数"
	],
	[
		"saves",
		"collect_count",
		"收藏数"
	],
	[
		"shares",
		"share_count",
		"分享数"
	],
	[
		"followers",
		"net_rise_fans_count",
		"净涨粉"
	],
	[
		"profileVisits",
		"home_view_count",
		"主页访客"
	]
];
const douyinWeeklyLabels = {
	播放量: "views",
	主页访问量: "profileVisits",
	作品分享: "shares",
	作品评论: "comments"
};
const kuaishouWeeklyLabels = {
	播放量: "views",
	点赞量: "likes",
	净增粉丝量: "followers",
	评论量: "comments",
	分享量: "shares"
};
const channelsDailyLabels = {
	净增关注: "followers",
	新增播放: "views",
	新增评论: "comments"
};
const toutiaoDailyLabels = {
	昨日展现量: "impressions",
	"昨日阅读(播放)量": "views",
	昨日阅读量: "views",
	昨日播放量: "views",
	昨日点赞量: "likes",
	昨日评论量: "comments"
};
const toutiaoAnalyticsPath = "/profile_v4/analysis/works-overall/all";
async function readXhsText(tab, url, timeout, signal, referer) {
	if (signal.aborted) return { reason: "unavailable" };
	try {
		const response = await tab.request.get(url, {
			timeout,
			maxRedirects: 0,
			...referer && { headers: { Referer: referer } }
		});
		try {
			if (response.status() === 401) return { reason: "signInRequired" };
			if (!response.ok() || response.url() !== url || signal.aborted) return { reason: "unavailable" };
			const text = await response.text();
			return text.length <= 2e6 ? { text } : { reason: "unverified" };
		} finally {
			await response.dispose();
		}
	} catch (error) {
		return { reason: readError(error) };
	}
}
function xhsInitialState(html) {
	const match = /<script\b[^>]*>\s*window\.__INITIAL_STATE__\s*=\s*([\s\S]*?)<\/script\s*>/i.exec(html)?.[1];
	if (!match) return;
	const payload = match.trim().replace(/;$/u, "").replace(/"(?:\\.|[^"\\])*"|\bundefined\b/g, (field) => field === "undefined" ? "null" : field);
	try {
		return providerRecord(JSON.parse(payload));
	} catch (error) {
		if (!(error instanceof SyntaxError)) throw error;
	}
}
function xhsUnwrap(value) {
	const row = providerRecord(value);
	if (row && row.userId === void 0 && row.basicInfo === void 0) {
		if (Object.hasOwn(row, "value")) return row.value;
		if (Object.hasOwn(row, "_value")) return row._value;
	}
	return value;
}
function xhsName(row) {
	for (const value of [
		row?.userName,
		row?.nickname,
		row?.user_name,
		row?.name
	]) if (typeof value === "string" && value.trim()) return value.trim().slice(0, 150);
}
function xhsAccount(value) {
	const row = providerRecord(value);
	const id = row?.userId;
	if (typeof id !== "string" || !xhsUserId.test(id)) return;
	const name = xhsName(row);
	return {
		id,
		...name && { name }
	};
}
function xhsPublicAccount(state) {
	const user = providerRecord(state?.user);
	if (xhsUnwrap(user?.loggedIn) === true) return xhsAccount(xhsUnwrap(user?.userInfo));
}
function xhsCreatorOverview(value) {
	const row = providerRecord(value);
	return creatorTotals({
		followers: row?.fans_count,
		following: row?.follow_count,
		likesAndSaves: row?.faved_count
	});
}
function xhsProfileOverview(state, own) {
	const publicAccount = xhsPublicAccount(state);
	const profile = providerRecord(xhsUnwrap(providerRecord(state?.user)?.userPageData));
	if (!profile || publicAccount && publicAccount.id !== own.id || profile.userId !== void 0 && profile.userId !== own.id) return;
	const metrics = {};
	const approximateMetrics = {};
	const name = xhsName(providerRecord(profile.basicInfo));
	const names = {
		fans: "followers",
		follows: "following",
		interaction: "likesAndSaves",
		粉丝: "followers",
		关注: "following",
		获赞与收藏: "likesAndSaves"
	};
	if (Array.isArray(profile.interactions)) for (const item of profile.interactions.slice(0, 24)) {
		const row = providerRecord(item);
		const key = [row?.type, row?.name].find((candidate) => typeof candidate === "string" && Object.hasOwn(names, candidate));
		const metric = typeof key === "string" ? names[key] : void 0;
		if (!metric) continue;
		const count = overviewValue(row?.count);
		if (count?.exact !== void 0) metrics[metric] = count.exact;
		else if (count?.approximate !== void 0) approximateMetrics[metric] = count.approximate;
	}
	return {
		metrics,
		approximateMetrics,
		...name && { name }
	};
}
function xhsWeeklyMetrics(payload) {
	const row = providerRecord(payload);
	const week = row?.success === true ? providerRecord(providerRecord(row.data)?.seven) : void 0;
	if (!week) return;
	const metrics = xhsWeeklyFields.flatMap(([key, field]) => {
		const value = week[field];
		if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 && key !== "followers") return [];
		const rate = week[field + "_rate"];
		const comparison = week[field + "_rate_display"] === true && typeof rate === "number" && Number.isFinite(rate) ? creatorWeeklyValue(`${rate > 0 ? "+" : ""}${rate}%`) : void 0;
		return [{
			key,
			value: String(value),
			...comparison && { comparison }
		}];
	});
	if (metrics.length) return {
		source: "platform",
		metrics
	};
}
function weeklyRange(lines) {
	const section = lines.findIndex((line) => /^(?:最近|近)\s*7\s*[日天](?:数据|概览|表现|趋势)?(?:$|\s)/u.test(line));
	if (section < 0) return;
	const end = lines.findIndex((line, index) => index > section && /^(?:最近作品|最新作品|作品列表|昨日数据|总览|近\s*(?:30|90)\s*[日天])(?:$|\s)/u.test(line));
	return {
		start: section + 1,
		end: end < 0 ? lines.length : end
	};
}
function weeklyFromDashboard(lines, labels) {
	const range = weeklyRange(lines);
	if (!range) return;
	const metrics = periodMetrics(lines.slice(range.start, range.end), labels);
	if (metrics.length) return {
		source: "platform",
		metrics
	};
}
function periodMetrics(window, labels) {
	const items = /* @__PURE__ */ new Map();
	for (const [index, line] of window.entries()) {
		const label = Object.keys(labels).find((label) => line === label || line.startsWith(label) && (line.slice(label.length).trim() === ":" || creatorWeeklyValue(line.slice(label.length).replace(/^\s*[:：]/u, "")) !== void 0));
		if (label === void 0) continue;
		const key = labels[label];
		if (!key || items.has(key)) continue;
		let value = creatorWeeklyValue(line.slice(label.length).replace(/^\s*[:：]/u, ""));
		let comparison;
		for (const cell of window.slice(index + 1, index + 5)) {
			if (Object.hasOwn(labels, cell.replace(/[:：]$/u, ""))) break;
			const change = /^(?:环比|较前\s*7\s*[日天]|较上周)\s*[:：]?\s*(.*)$/u.exec(cell)?.[1];
			if (change !== void 0) comparison ??= creatorWeeklyValue(change);
			else value ??= creatorWeeklyValue(cell);
		}
		if (value !== void 0) items.set(key, {
			key,
			value,
			...comparison && { comparison }
		});
	}
	return [...items.values()];
}
function dailyFromDashboard(lines, platform) {
	if (platform !== "shipinhao" && platform !== "jinritoutiao") return;
	const section = platform === "shipinhao" ? lines.findIndex((line) => /^昨日数据(?:$|\s)/u.test(line)) : -1;
	if (platform === "shipinhao" && section < 0) return;
	const end = section >= 0 ? lines.findIndex((line, index) => index > section && /^(?:最新作品|最近作品|作品列表|数据趋势|近\s*7\s*[日天])(?:$|\s)/u.test(line)) : -1;
	const metrics = periodMetrics(lines.slice(section + 1, end < 0 ? void 0 : end), platform === "shipinhao" ? channelsDailyLabels : toutiaoDailyLabels);
	if (metrics.length) return {
		source: "platform",
		metrics
	};
}
function overviewValue(value) {
	if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return { exact: value };
	if (typeof value !== "string" || value.length > 48) return;
	const text = value.normalize("NFKC").trim().replace(/\s*(?:人|条|篇|次|个)$/u, "");
	const exact = creatorIntegerText(text);
	if (exact !== void 0) return { exact };
	const quantity = /^(\d+(?:\.\d+)?)\s*([万亿千wWkK])$/u.exec(text);
	if (!quantity) return;
	const unit = quantity[2]?.toLowerCase();
	const scale = unit === "亿" ? 1e8 : unit === "万" || unit === "w" ? 1e4 : 1e3;
	const approximate = Math.round(Number(quantity[1]) * scale);
	if (Number.isSafeInteger(approximate)) return { approximate };
}
function dashboardOverview(lines, dashboard, stable = true) {
	const range = weeklyRange(lines);
	const profileEnd = dashboard.origin === xhsCreatorOrigin ? lines.findIndex((line) => /^成长榜样(?:$|\s)/u.test(line)) : -1;
	const profile = profileEnd >= 0 ? lines.slice(0, profileEnd) : lines;
	const visible = range ? profile.map((line, index) => index >= range.start && index < range.end ? "" : line) : profile;
	const metrics = {};
	const approximateMetrics = {};
	for (const metric of creatorMetricKeys) {
		const labels = dashboard.totals[metric];
		if (!labels) continue;
		for (const label of labels) {
			const exact = /* @__PURE__ */ new Set();
			const approximate = /* @__PURE__ */ new Set();
			for (const [index, line] of visible.entries()) {
				const cleaned = line.replace(/[:：]$/u, "").trim();
				const immediate = visible[index + (dashboard.direction === "before" ? -1 : 1)];
				const value = cleaned === label ? overviewValue(immediate) ?? (dashboard.direction === "after" && immediate && !Object.values(dashboard.totals).flat().includes(immediate.replace(/[:：]$/u, "")) ? overviewValue(visible[index + 2]) : void 0) : cleaned.startsWith(label) ? overviewValue(cleaned.slice(label.length).replace(/^\s*[:：]/u, "")) : cleaned.endsWith(label) ? overviewValue(cleaned.slice(0, -label.length)) : void 0;
				if (value?.exact !== void 0 && (stable || value.exact > 0)) exact.add(value.exact);
				if (value?.approximate !== void 0 && (stable || value.approximate > 0)) approximate.add(value.approximate);
			}
			const exactValue = exact.values().next().value;
			const approxValue = approximate.values().next().value;
			if (exact.size === 1 && exactValue !== void 0) metrics[metric] = exactValue;
			else if (exact.size === 0 && approximate.size === 1 && approxValue !== void 0) approximateMetrics[metric] = approxValue;
			if (exact.size > 0 || approximate.size > 0) break;
		}
	}
	return {
		metrics,
		...Object.keys(approximateMetrics).length > 0 && { approximateMetrics }
	};
}
async function waitForStableDashboard(tab, initial, timeout, signal, signature) {
	const deadline = Date.now() + timeout;
	let text = initial;
	let previous = signature(linesOf(text));
	while (!signal.aborted && Date.now() < deadline) {
		await setTimeout(Math.min(400, Math.max(1, deadline - Date.now())), void 0, { signal }).catch(unavailableValue);
		if (signal.aborted) break;
		const sample = await tab.locator("body").innerText({ timeout: Math.max(1, Math.min(1e3, deadline - Date.now())) }).catch(unavailableValue);
		if (sample === void 0) {
			previous = void 0;
			continue;
		}
		const current = signature(linesOf(sample));
		text = sample;
		if (current !== void 0 && current === previous) return {
			text,
			stable: true
		};
		previous = current;
	}
	return {
		text,
		stable: false
	};
}
function exactDashboardCount(lines, labels, direction) {
	const parse = (value) => creatorIntegerText(value?.trim().replace(/\s*(?:人|条|篇|次|个)$/u, ""));
	for (const label of labels) {
		const exact = /* @__PURE__ */ new Set();
		for (const [index, line] of lines.entries()) {
			const cleaned = line.replace(/[:：]$/, "").trim();
			const value = cleaned === label ? parse(lines[index + (direction === "before" ? -1 : 1)]) : cleaned.startsWith(label) ? parse(cleaned.slice(label.length).replace(/^\s*[:：]/u, "")) : cleaned.endsWith(label) ? parse(cleaned.slice(0, -label.length)) : void 0;
			if (value !== void 0) exact.add(value);
		}
		if (exact.size === 1) return exact.values().next().value;
		if (exact.size > 1) return;
	}
}
const linesOf = (text) => text.normalize("NFKC").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
async function firstText(tab, selector, timeout) {
	const nodes = tab.locator(selector).filter({ visible: true });
	const count = await nodes.count();
	if (!count || count > 6) return;
	const names = /* @__PURE__ */ new Set();
	for (let index = 0; index < count; index += 1) {
		const first = linesOf(await nodes.nth(index).innerText({ timeout }))[0];
		if (first && !/^(?:登录|扫码登录|账号管理|切换账号)$/u.test(first)) names.add(first.slice(0, 150));
	}
	if (names.size === 1) return names.values().next().value;
}
async function loginView(tab, timeout, text) {
	const path = new URL(tab.url()).pathname;
	if (signInPath.test(path)) return true;
	if (await tab.getByRole("dialog").filter({
		hasText: signInWall,
		visible: true
	}).count() > 0) return true;
	const body = text ?? await tab.locator("body").innerText({ timeout });
	if (/登录超时|登录已过期/.test(body)) return true;
	const login = tab.locator("input[type=\"password\"]").filter({ visible: true });
	return signInWall.test(body) && (body.length < 900 || await login.count() > 0);
}
const normalizedPath = (path) => path.replace(/\/$/, "");
async function openDashboard(tab, origin, path, timeout, signal, allowed = [new URL(origin + path).pathname], ready) {
	if (signal.aborted) return {
		kind: "failed",
		reason: "unavailable"
	};
	try {
		const response = await tab.goto(origin + path, {
			waitUntil: "domcontentloaded",
			timeout
		});
		const current = new URL(tab.url());
		if (signal.aborted) return {
			kind: "failed",
			reason: "unavailable"
		};
		if (response?.status() === 401 || signInPath.test(current.pathname)) return { kind: "signInRequired" };
		if (response?.ok() === false || current.origin !== origin || !allowed.some((path) => normalizedPath(path) === normalizedPath(current.pathname))) return {
			kind: "failed",
			reason: "navigation"
		};
		if (await loginView(tab, timeout)) return { kind: "signInRequired" };
		if (ready) try {
			await tab.getByText(ready).filter({ visible: true }).first().waitFor({
				state: "visible",
				timeout
			});
		} catch (error) {
			if (await loginView(tab, timeout)) return { kind: "signInRequired" };
			return {
				kind: "failed",
				reason: readError(error)
			};
		}
		if (signal.aborted) return {
			kind: "failed",
			reason: "unavailable"
		};
		const settled = new URL(tab.url());
		if (settled.origin !== origin) return {
			kind: "failed",
			reason: "navigation"
		};
		if (await loginView(tab, timeout)) return { kind: "signInRequired" };
		if (!allowed.some((path) => normalizedPath(path) === normalizedPath(settled.pathname))) return {
			kind: "failed",
			reason: "navigation"
		};
		const text = await tab.locator("body").innerText({ timeout });
		if (signal.aborted) return {
			kind: "failed",
			reason: "unavailable"
		};
		const final = new URL(tab.url());
		if (final.origin === origin && signInPath.test(final.pathname)) return { kind: "signInRequired" };
		return final.origin === origin && normalizedPath(final.pathname) === normalizedPath(settled.pathname) ? {
			kind: "ready",
			text
		} : {
			kind: "failed",
			reason: "navigation"
		};
	} catch (error) {
		return {
			kind: "failed",
			reason: readError(error)
		};
	}
}
function ownDashboard(platform) {
	if (Object.hasOwn(dashboards, platform)) return platform;
}
function workKey(work) {
	return work.url ?? work.title;
}
const managerRoutes = {
	xiaohongshu: /^\/new\/note-manager(?:\/(?:all|published))?\/?$/u,
	douyin: /^\/creator-micro\/content\/manage(?:\/(?:all|published))?\/?$/u,
	kuaishou: /^\/article\/manage(?:\/(?:video|photo))?\/?$/u,
	shipinhao: /^\/platform\/post\/list\/?$/u,
	jinritoutiao: /^\/profile_v4\/manage\/content(?:\/(?:all|article|video))?\/?$/u
};
async function managerPath(tab, platform) {
	const dashboard = dashboards[platform];
	const candidates = await tab.getByRole("link", { name: /^(?:笔记管理|作品管理|内容管理|视频管理)$/u }).filter({ visible: true }).evaluateAll((nodes) => nodes.slice(0, 12).flatMap((node) => node instanceof HTMLAnchorElement ? [node.href] : []));
	const verified = new Set(candidates.flatMap((href) => {
		const address = new URL(href);
		return address.origin === dashboard.origin && managerRoutes[platform].test(address.pathname) ? [normalizedPath(address.pathname)] : [];
	}));
	if (verified.size === 1) return verified.values().next().value;
}
async function nativeEmptyWorks(tab, platform, paths, timeout) {
	if (platform !== "douyin" && platform !== "kuaishou" && platform !== "shipinhao") return;
	const started = Date.now();
	try {
		const payload = embeddedRecord(await (await tab.waitForResponse((candidate) => {
			const url = new URL(candidate.url());
			const request = candidate.request();
			const document = new URL(tab.url());
			if (url.origin !== dashboards[platform].origin || !candidate.ok() || request.serviceWorker() !== null || request.timing().startTime < started || document.origin !== url.origin || !paths.some((path) => normalizedPath(path) === normalizedPath(document.pathname)) || new URL(request.frame().url()).origin !== url.origin) return false;
			if (platform === "douyin") return url.pathname === "/janus/douyin/creator/pc/work_list" && url.searchParams.get("status") === "0";
			if (platform === "kuaishou") return /^\/rest\/cp\/(?:[^/]+\/)*photo\/list$/u.test(url.pathname);
			return /^(?:\/micro\/content)?\/cgi-bin\/mmfinderassistant-bin\/post\/post_list$/u.test(url.pathname);
		}, { timeout })).text());
		const data = providerRecord(payload?.data) ?? (platform === "douyin" ? payload : void 0);
		if (!data) return;
		if (!(platform === "douyin" ? payload?.status_code === 0 : platform === "kuaishou" ? payload?.result === 1 : payload?.errCode === 0)) return;
		const list = platform === "douyin" ? data.work_list ?? data.aweme_list ?? data.items ?? payload?.aweme_list : data.list;
		const total = data.total ?? data.totalCount ?? data.total_count;
		if (Array.isArray(list) && list.length === 0 && (total === 0 || total === "0")) return {
			kind: "ready",
			works: [],
			count: 0
		};
	} catch (error) {
		if (!(error instanceof Error)) throw error;
	}
}
function workSelector(platform, source) {
	if (source.cards !== void 0) return source.cards;
	return platform === "gongzhonghao" ? "a[href^=\"/s/\"], a[href^=\"/s?\"], a[href^=\"https://mp.weixin.qq.com/s/\"], a[href^=\"https://mp.weixin.qq.com/s?\"]" : "a[href^=\"https://www.toutiao.com/article/\"], a[href^=\"https://www.toutiao.com/w/\"], a[href^=\"https://www.toutiao.com/a\"]";
}
async function recentDashboardWorks(tab, platform, source, timeout, signal) {
	if (signal.aborted) return {
		kind: "failed",
		reason: "unavailable"
	};
	try {
		const tabs = tab.getByRole("tab", { name: publishedTab }).filter({ visible: true });
		if (platform === "xiaohongshu") await tabs.or(tab.locator(".note-card, .ant-tabs-tab").filter({ visible: true })).first().waitFor({
			state: "visible",
			timeout
		});
		const fallback = tab.locator(".ant-tabs-tab, button").filter({
			hasText: publishedTab,
			visible: true
		}).and(tab.locator(":not(.note-card *)"));
		const published = platform === "xiaohongshu" && await tabs.count() === 0 ? fallback : tabs;
		const selectedTab = tab.locator("[aria-selected=\"true\"], .ant-tabs-tab-active");
		const singlePublishedTab = await published.count() === 1;
		const changedTab = platform !== "gongzhonghao" && singlePublishedTab && await published.and(selectedTab).count() === 0;
		if (changedTab) {
			if (signal.aborted) return {
				kind: "failed",
				reason: "unavailable"
			};
			await published.click({ timeout });
			await published.and(selectedTab).waitFor({
				state: "visible",
				timeout
			});
		}
		const selected = await published.and(selectedTab).count() === 1;
		const panelId = platform !== "gongzhonghao" && selected ? await published.getAttribute("aria-controls", { timeout }) : null;
		const pane = panelId && /^[A-Za-z0-9_.:-]{1,120}$/.test(panelId) ? tab.locator(`[role="tabpanel"][id="${panelId}"]`).filter({ visible: true }) : void 0;
		const panel = pane && await pane.count() === 1 ? pane : void 0;
		const scope = panel ?? tab;
		const elements = scope.locator(workSelector(platform, source)).filter({ visible: true });
		const empty = scope.getByText(explicitEmpty).filter({ visible: true });
		if (platform !== "gongzhonghao" && await loginView(tab, timeout)) return { kind: "signInRequired" };
		if (selected && !changedTab && await elements.count() === 0 && await tab.getByRole("progressbar").filter({ visible: true }).count() === 0) {
			if ((await published.innerText({ timeout })).normalize("NFKC").trim().match(/^(?:已发布|已发表)\s*\((0)\)$/u)?.[1] === "0") return {
				kind: "ready",
				works: [],
				count: 0
			};
		}
		await elements.or(empty).first().waitFor({
			state: "visible",
			timeout
		});
		let settled = false;
		if (platform === "xiaohongshu" && selected) {
			const deadline = Date.now() + Math.min(timeout, 4e3);
			let previous;
			while (!signal.aborted && Date.now() < deadline) {
				await setTimeout(Math.min(400, Math.max(1, deadline - Date.now())), void 0, { signal }).catch(unavailableValue);
				if (signal.aborted) break;
				const cards = await elements.evaluateAll((nodes) => nodes.slice(0, 24).map((node) => [node.getAttribute("data-impression"), node.querySelector(".note-card__title")?.textContent?.trim()]));
				const emptyVisible = await empty.count() > 0;
				const stillSelected = await published.and(selectedTab).count() === 1;
				const loading = await scope.getByRole("progressbar").filter({ visible: true }).count() > 0;
				const current = stillSelected && !loading && (cards.length > 0 || emptyVisible) ? JSON.stringify([cards, emptyVisible]) : void 0;
				if (current !== void 0 && previous === current) {
					settled = true;
					break;
				}
				previous = current;
			}
			if (!settled && !signal.aborted) return {
				kind: "failed",
				reason: "timeout"
			};
		}
		const publishedView = platform === "gongzhonghao" || selected && (platform === "xiaohongshu" ? settled : !changedTab || panel !== void 0);
		if (signal.aborted) return {
			kind: "failed",
			reason: "unavailable"
		};
		if (await loginView(tab, timeout)) return { kind: "signInRequired" };
		const rows = await elements.evaluateAll((nodes, { titleSelector, limit, publishedView, publishedPattern, unpublishedPattern, articleRows, xhsRows, douyinRows, wechatRows }) => nodes.slice(0, limit).flatMap((node) => {
			const row = node instanceof HTMLAnchorElement ? node.closest("article, li, tr, [role=\"row\"]") : node;
			const text = row instanceof HTMLElement ? row.innerText.trim() : "";
			const lines = text.split(/\r?\n/u).map((line) => line.trim());
			if (lines.some((line) => unpublishedPattern.test(line))) return [];
			const markedPublished = lines.some((line) => publishedPattern.test(line));
			if (!xhsRows && !publishedView && !markedPublished) return [];
			const image = row?.querySelector(xhsRows ? ".note-card__cover img, img[class*=\"cover\"]" : "img[class*=\"cover\"], [class*=\"cover\"] img, img[class*=\"poster\"], [class*=\"poster\"] img");
			let cover = image instanceof HTMLImageElement ? image.currentSrc || image.getAttribute("data-src") || image.src : void 0;
			if (!cover && douyinRows && row) for (const candidate of Array.from(row.querySelectorAll("[class*=\"cover\"], [class*=\"poster\"]")).slice(0, 12)) {
				const imageUrl = /^url\("(https:[^"\n]+)"\)$/u.exec(getComputedStyle(candidate).backgroundImage)?.[1];
				if (imageUrl) {
					cover = imageUrl;
					break;
				}
			}
			if (node instanceof HTMLAnchorElement) {
				const label = node.innerText.trim();
				return [{
					title: (articleRows || wechatRows) && /^(?:查看|查看作品|查看原文|详情)$/u.test(label) ? row?.querySelector("h2, h3, [class*=\"title\"]")?.textContent?.trim() ?? "" : label,
					url: wechatRows ? node.href : node.origin + node.pathname,
					cover,
					counts: articleRows || wechatRows ? text.slice(0, 1200) : ""
				}];
			}
			if (!(node instanceof HTMLElement) || !titleSelector) return [];
			const title = node.querySelector(titleSelector)?.textContent?.trim() ?? "";
			if (xhsRows) {
				if (/^(?:无笔记标题|无标题|[（(]无标题[)）])?$/u.test(title) || /(?:草稿|未发布|待发布)/u.test(text) && !/已发布/u.test(text)) return [];
				const link = Array.from(node.querySelectorAll("a[href]")).find((anchor) => anchor instanceof HTMLAnchorElement && /^\/(?:explore|discovery\/item)\/[a-fA-F0-9]{24}$/u.test(anchor.pathname) && anchor.origin === "https://www.xiaohongshu.com");
				if (!publishedView && !markedPublished && !link) return [];
				const remaining = node.getAttribute("data-impression");
				let noteId;
				if (remaining && remaining.length <= 2048) try {
					noteId = JSON.parse(remaining)?.noteTarget?.value?.noteId;
				} catch (error) {
					if (!(error instanceof SyntaxError)) throw error;
				}
				const url = link instanceof HTMLAnchorElement ? link.origin + link.pathname : typeof noteId === "string" && /^[a-fA-F0-9]{24}$/u.test(noteId) ? "https://www.xiaohongshu.com/explore/" + noteId : "";
				if (!url && node.querySelector("a[href*=\"/publish/publish\"]")) return [];
				return [{
					title,
					url,
					cover,
					counts: text.slice(0, 1200)
				}];
			}
			const anchor = node.querySelector("a[href]");
			return [{
				title,
				url: anchor instanceof HTMLAnchorElement ? anchor.origin + anchor.pathname : "",
				cover,
				counts: text.slice(0, 1200)
			}];
		}), {
			titleSelector: source.title,
			limit: 180,
			publishedView,
			publishedPattern: publishedStatus,
			unpublishedPattern: unpublishedStatus,
			articleRows: platform === "jinritoutiao",
			xhsRows: platform === "xiaohongshu",
			douyinRows: platform === "douyin",
			wechatRows: platform === "gongzhonghao"
		});
		const works = /* @__PURE__ */ new Map();
		for (const row of rows) {
			const text = row.counts.normalize("NFKC");
			const kuaishouCounts = platform === "kuaishou" ? /(?:^|\n)\s*已发布(?:[ ·:：]+|\n)\s*\d{4}-\d{2}-\d{2}(?:[ \t]+\d{1,2}:\d{2})?[ \t]*\n([\d,]+)\s+([\d,]+)\s+([\d,]+)(?=\s|$)/u.exec(text) : null;
			const work = {
				title: row.title,
				cover: row.cover,
				views: creatorIntegerText(text.match(/(?:^|\s)(?:播放|阅读)\s*([0-9][0-9, ]*)(?=\s|$)/)?.[1] ?? kuaishouCounts?.[1]),
				likes: creatorIntegerText(text.match(/(?:^|\s)(?:点赞|赞同)\s*([0-9][0-9, ]*)(?=\s|$)/)?.[1] ?? kuaishouCounts?.[2]),
				comments: creatorIntegerText(text.match(/(?:^|\s)评论\s*([0-9][0-9, ]*)(?=\s|$)/)?.[1] ?? kuaishouCounts?.[3])
			};
			const parsed = (row.url ? readCreatorWork(platform, {
				...work,
				url: row.url
			}) : void 0) ?? (source.cards === void 0 ? void 0 : readCreatorWork(platform, work));
			if (parsed) works.set(workKey(parsed), parsed);
			if (works.size === 6) break;
		}
		if (works.size > 0) return {
			kind: "ready",
			works: [...works.values()]
		};
		if (await elements.count() === 0 && await empty.count() > 0) {
			const labels = await empty.allTextContents();
			if (publishedView || labels.some((value) => /已发布|已发表|还没有发布|还没有发表/u.test(value))) return {
				kind: "ready",
				works: [],
				count: 0
			};
		}
		return {
			kind: "failed",
			reason: "missing"
		};
	} catch (error) {
		const reason = readError(error);
		if (!tab.isClosed() && await loginView(tab, timeout).catch(() => false)) return { kind: "signInRequired" };
		return {
			kind: "failed",
			reason
		};
	}
}
async function configuredDashboard(tab, platform, timeout, signal, collect, knownAccount) {
	const dashboard = dashboards[platform];
	let nativeWeek;
	let nativeOverview;
	if (collect && platform === "xiaohongshu") {
		const isTrusted = (response, path) => {
			const url = new URL(response.url());
			return url.origin === dashboard.origin && url.pathname === path && response.ok() && response.request().serviceWorker() === null && response.request().frame() === tab.mainFrame();
		};
		tab.waitForResponse((response) => isTrusted(response, xhsWeeklyPath), { timeout }).then(async (response) => {
			nativeWeek = xhsWeeklyMetrics(embeddedRecord(await response.text()));
		}).catch(unavailableValue);
		tab.waitForResponse((response) => isTrusted(response, new URL(xhsOverviewUrl).pathname), { timeout }).then(async (response) => {
			const payload = embeddedRecord(await response.text());
			if (payload?.success === true) nativeOverview = xhsCreatorOverview(payload.data);
		}).catch(unavailableValue);
	}
	const candidateHomes = collect && platform === "jinritoutiao" ? [
		toutiaoAnalyticsPath,
		dashboard.home,
		"/"
	] : [dashboard.home, "/"];
	let home = {
		kind: "failed",
		reason: "navigation"
	};
	let firstFailure;
	for (const path of candidateHomes) {
		const ready = path === toutiaoAnalyticsPath ? /昨日展现量|昨日阅读|昨日播放|作品数据/u : dashboard.ready;
		home = await openDashboard(tab, dashboard.origin, path, timeout, signal, candidateHomes, ready);
		if (home.kind !== "failed" || signal.aborted) break;
		firstFailure ??= home.reason;
	}
	if (home.kind === "signInRequired") return signedOut$2();
	if (home.kind === "failed") return failed("dashboard", home.reason);
	const weeklyLabels = platform === "xiaohongshu" ? Object.fromEntries(xhsWeeklyFields.map(([key, , label]) => [label, key])) : platform === "douyin" ? douyinWeeklyLabels : platform === "kuaishou" ? kuaishouWeeklyLabels : void 0;
	const primaryPath = normalizedPath(new URL(tab.url()).pathname);
	const readWindow = (lines) => ({
		weekly: nativeWeek ?? (weeklyLabels && weeklyFromDashboard(lines, weeklyLabels)),
		daily: dailyFromDashboard(lines, platform),
		...dashboardOverview(lines, dashboard)
	});
	const preferredPeriod = platform === "douyin" || platform === "xiaohongshu" || primaryPath === toutiaoAnalyticsPath;
	const stabilized = collect ? await waitForStableDashboard(tab, home.text, Math.min(timeout, platform === "xiaohongshu" ? 14e3 : 1e4), signal, (lines) => {
		const read = readWindow(lines);
		if (preferredPeriod && read.weekly === void 0 && read.daily === void 0) return;
		if (Object.keys(read.metrics).length || read.approximateMetrics || read.weekly || read.daily) return JSON.stringify(read);
	}) : {
		text: home.text,
		stable: true
	};
	if (signal.aborted) return failed("session", "unavailable");
	if (await loginView(tab, timeout)) return signedOut$2();
	const text = stabilized.text.normalize("NFKC");
	const lines = linesOf(text);
	let identity = accountIdentity(platform, dashboard.identity?.exec(text)?.[1] ?? (dashboard.identitySelector ? await firstText(tab, dashboard.identitySelector, timeout).catch(unavailableValue) : void 0));
	let name = dashboard.name ? await firstText(tab, dashboard.name, timeout).catch(unavailableValue) : void 0;
	if (!name && platform === "douyin" && identity) {
		const candidate = lines[lines.findIndex((line) => /^抖音号\s*:/u.test(line)) - 1];
		if (candidate && candidate.length <= 150 && !dashboard.markers.includes(candidate) && overviewValue(candidate) === void 0) name = candidate;
	}
	const signedInChrome = tab.getByRole("button", { name: /^(?:退出登录|切换账号|账号管理)$/u }).filter({ visible: true });
	const profileControl = dashboard.accountSelector && await tab.locator(dashboard.accountSelector).first().isVisible();
	const labels = dashboard.markers.filter((marker) => text.includes(marker));
	const counts = collect ? dashboardOverview(lines, dashboard, stabilized.stable) : void 0;
	const countedFollowers = counts?.metrics.followers ?? counts?.approximateMetrics?.followers;
	if (platform === "douyin" && !profileControl) {
		const qr = tab.locator("img[class*=\"qr\"], [class*=\"qrcode\"] img, [class*=\"qrcode\"] canvas, img[aria-label=\"二维码\"]").filter({ visible: true });
		if (!identity && !name && await qr.count() > 0) return signedOut$2();
	}
	if (!knownAccount && !identity && !name && !(labels.length >= 2 && (await signedInChrome.count() === 1 || profileControl && countedFollowers !== void 0 && countedFollowers > 0))) return {
		state: "unverified",
		issues: [issue("identity", "unverified")]
	};
	if (!collect) return creatorEvidence(identity, name, identity ? [] : [issue("identity", "missing")]);
	const issues = [];
	if (platform === "jinritoutiao" && primaryPath !== toutiaoAnalyticsPath && firstFailure !== void 0) issues.push(issue("dashboard", firstFailure));
	else if (!stabilized.stable) issues.push(issue("dashboard", "timeout"));
	let totals = {
		...counts?.metrics,
		...nativeOverview
	};
	let approximate = { ...counts?.approximateMetrics };
	let followerFailure = stabilized.stable ? "missing" : "timeout";
	let sessionLost = false;
	if (platform === "jinritoutiao" && totals.followers === void 0 && primaryPath !== dashboard.home) {
		const followers = await openDashboard(tab, dashboard.origin, dashboard.home, timeout, signal, [dashboard.home, "/"], dashboard.ready);
		if (followers.kind === "signInRequired") {
			followerFailure = "signInRequired";
			sessionLost = true;
			issues.push(issue("session", "signInRequired", "creatorHome"));
		} else if (followers.kind === "failed") followerFailure = followers.reason;
		else {
			const overview = await waitForStableDashboard(tab, followers.text, Math.min(timeout, 8e3), signal, (lines) => {
				const next = dashboardOverview(lines, dashboard);
				if (next.metrics.followers !== void 0 || next.approximateMetrics?.followers !== void 0) return JSON.stringify(next);
			});
			const nextIdentity = accountIdentity(platform, dashboard.identity?.exec(overview.text.normalize("NFKC"))?.[1]);
			if (identity && nextIdentity && identity !== nextIdentity) return failed("identity", "mismatch");
			identity ??= nextIdentity;
			if (!name && dashboard.name) name = await firstText(tab, dashboard.name, timeout).catch(unavailableValue);
			const next = dashboardOverview(linesOf(overview.text), dashboard, overview.stable);
			totals = {
				...totals,
				...next.metrics
			};
			approximate = {
				...approximate,
				...next.approximateMetrics
			};
			followerFailure = overview.stable ? "missing" : "timeout";
		}
	}
	for (const key of creatorMetricKeys) if (totals[key] !== void 0) delete approximate[key];
	if (totals.followers === void 0 && approximate.followers === void 0) issues.push(issue("followers", followerFailure));
	let native;
	let nav = sessionLost ? { kind: "signInRequired" } : {
		kind: "failed",
		reason: "navigation"
	};
	if (!sessionLost) {
		const manager = await managerPath(tab, platform).catch(unavailableValue);
		const candidates = manager && manager !== dashboard.works.path ? [manager, dashboard.works.path] : [dashboard.works.path];
		for (const path of candidates) {
			const evidence = nativeEmptyWorks(tab, platform, candidates, timeout);
			nav = await openDashboard(tab, dashboard.origin, path, timeout, signal, candidates);
			if (nav.kind !== "failed" || signal.aborted) {
				native = evidence;
				break;
			}
		}
	}
	const otherIdentity = nav.kind === "ready" ? accountIdentity(platform, dashboard.identity?.exec(nav.text.normalize("NFKC"))?.[1] ?? (dashboard.identitySelector ? await firstText(tab, dashboard.identitySelector, timeout).catch(unavailableValue) : void 0)) : void 0;
	if (identity !== void 0 && otherIdentity !== void 0 && identity !== otherIdentity) return failed("identity", "mismatch");
	let recent = nav.kind === "ready" ? await recentDashboardWorks(tab, platform, dashboard.works, timeout, signal) : nav;
	if (native && nav.kind === "ready" && recent.kind === "failed" && !signal.aborted && await tab.locator(workSelector(platform, dashboard.works)).filter({ visible: true }).count().catch(() => 1) === 0) recent = await native ?? recent;
	if (recent.kind === "signInRequired") {
		if (!sessionLost) issues.push(issue("session", "signInRequired", "publicationList"));
		sessionLost = true;
		issues.push(issue("works", "signInRequired", "publicationList"));
	} else if (recent.kind === "failed") issues.push(issue("works", recent.reason, "publicationList"));
	const weekly = nativeWeek ?? (weeklyLabels && weeklyFromDashboard(lines, weeklyLabels));
	const daily = dailyFromDashboard(lines, platform);
	if (signal.aborted) return failed("session", "unavailable");
	const creator = Object.keys(totals).length || Object.keys(approximate).length > 0 || recent.kind === "ready" || weekly || daily ? {
		capturedAt: Date.now(),
		metrics: totals,
		...Object.keys(approximate).length > 0 && { approximateMetrics: approximate },
		...recent.kind === "ready" && { recent: recent.works },
		...weekly && { weekly },
		...daily && { daily }
	} : void 0;
	const resolvedIdentity = identity ?? otherIdentity;
	if (!resolvedIdentity && !knownAccount) issues.push(issue("identity", "missing"));
	if (!creator && sessionLost) return {
		state: "signInRequired",
		issues
	};
	return creatorEvidence(resolvedIdentity, name, issues, creator);
}
async function collectXhs(tab, timeout, signal, collect) {
	const accountReply = await readXhsText(tab, xhsAccountUrl, Math.min(timeout, 5e3), signal, xhsCreatorHome);
	const accountPayload = "text" in accountReply ? embeddedRecord(accountReply.text) : void 0;
	const creatorAccount = accountPayload?.success === true ? xhsAccount(accountPayload.data) : void 0;
	const expired = "reason" in accountReply && accountReply.reason === "signInRequired";
	if (!collect) {
		if (creatorAccount) return creatorEvidence(accountIdentity("xiaohongshu", creatorAccount.id), creatorAccount.name, []);
		return expired ? signedOut$2() : configuredDashboard(tab, "xiaohongshu", timeout, signal, false);
	}
	let account = creatorAccount;
	if (!account) {
		const web = await readXhsText(tab, xhsExplore, Math.min(timeout, 4e3), signal);
		if ("text" in web) account = xhsPublicAccount(xhsInitialState(web.text));
	}
	if (signal.aborted) return failed("session", "unavailable");
	if (!account) return expired ? signedOut$2() : configuredDashboard(tab, "xiaohongshu", timeout, signal, true);
	let totals = {};
	let name = account.name;
	if (creatorAccount) {
		const native = await readXhsText(tab, xhsOverviewUrl, Math.min(timeout, 4e3), signal, xhsCreatorHome);
		const payload = "text" in native ? embeddedRecord(native.text) : void 0;
		if (payload?.success === true) {
			const measured = providerRecord(payload.data);
			if (typeof measured?.userId === "string" && measured.userId !== account.id) return failed("identity", "mismatch");
			totals = xhsCreatorOverview(measured);
			name = xhsName(measured) ?? name;
		}
	}
	let profile;
	if (totals.followers === void 0 || totals.following === void 0 || totals.likesAndSaves === void 0) {
		const own = await readXhsText(tab, `${xhsPublicOrigin}/user/profile/${account.id}`, Math.min(timeout, 4e3), signal, xhsExplore);
		if ("text" in own) profile = xhsProfileOverview(xhsInitialState(own.text), account);
		totals = {
			...profile?.metrics,
			...totals
		};
		name ??= profile?.name;
	}
	if (signal.aborted) return failed("session", "unavailable");
	let dashboard = expired ? signedOut$2() : creatorAccount ? await configuredDashboard(tab, "xiaohongshu", timeout, signal, true, creatorAccount) : {
		state: "unverified",
		issues: [issue("session", "unverified"), issue("dashboard", "unavailable")]
	};
	if (signal.aborted) return failed("session", "unavailable");
	if (dashboard.state !== "verified" && dashboard.issues.some((item) => item.reason === "mismatch")) return dashboard;
	if (creatorAccount && dashboard.state === "verified") {
		const recheck = await readXhsText(tab, xhsAccountUrl, Math.min(timeout, 5e3), signal, xhsCreatorHome);
		const payload = "text" in recheck ? embeddedRecord(recheck.text) : void 0;
		const current = payload?.success === true ? xhsAccount(payload.data) : void 0;
		if (current && current.id !== account.id) return failed("identity", "mismatch");
		if (current === void 0) {
			const pending = "reason" in recheck ? recheck.reason : "unverified";
			dashboard = {
				state: pending === "signInRequired" ? "signInRequired" : "unverified",
				issues: [issue("session", pending), issue("dashboard", "unavailable")]
			};
		}
	}
	const sample = dashboard.state === "verified" ? dashboard.creator : void 0;
	totals = {
		...sample?.metrics,
		...totals
	};
	const approximate = {
		...sample?.approximateMetrics,
		...profile?.approximateMetrics
	};
	for (const metric of creatorMetricKeys) if (totals[metric] !== void 0) delete approximate[metric];
	const knownFollowers = totals.followers !== void 0 || approximate.followers !== void 0;
	const issues = (dashboard.issues ?? []).filter((item) => item.stage !== "identity" && (item.stage !== "followers" || !knownFollowers));
	if (dashboard.state !== "verified") {
		const reason = dashboard.state === "signInRequired" ? "signInRequired" : "unavailable";
		issues.push(issue("works", reason));
	}
	if (!knownFollowers && !issues.some((item) => item.stage === "followers")) issues.push(issue("followers", "missing"));
	if (!sample && Object.keys(totals).length === 0 && Object.keys(approximate).length === 0) return dashboard.state === "verified" ? creatorEvidence(accountIdentity("xiaohongshu", account.id), name ?? dashboard.name, issues) : dashboard;
	return creatorEvidence(accountIdentity("xiaohongshu", account.id), name ?? (dashboard.state === "verified" ? dashboard.name : void 0), issues, {
		capturedAt: sample?.capturedAt ?? Date.now(),
		metrics: totals,
		...sample?.recent !== void 0 && { recent: sample.recent },
		...sample?.weekly && { weekly: sample.weekly },
		...Object.keys(approximate).length > 0 && { approximateMetrics: approximate }
	});
}
const wechatOrigin = "https://mp.weixin.qq.com";
const wechatHomePath = "/cgi-bin/home";
const wechatPublicationPath = "/cgi-bin/appmsgpublish";
const wechatArticleAnalyticsPath = "/misc/appmsganalysis";
const wechatAudiencePath = "/misc/useranalysis";
const wechatSettingsPath = "/cgi-bin/settingpage";
const wechatPages = new Set([
	wechatHomePath,
	wechatPublicationPath,
	wechatArticleAnalyticsPath,
	wechatAudiencePath,
	wechatSettingsPath
]);
const wechatHomeMarkers = /内容管理|发表记录|新的创作|草稿箱/u;
const wechatDashboardMarkers = /内容管理|发表记录|已发表|新的创作|草稿箱|数据分析|图文分析|内容分析|用户分析|用户增长|累计关注|关注用户|粉丝数/u;
function wechatToken(url) {
	const tokens = url.searchParams.getAll("token");
	if (tokens.length === 1 && /^[0-9]{1,24}$/u.test(tokens[0])) return tokens[0];
}
function wechatPageFailure(current, pathname, token) {
	if (current.origin !== wechatOrigin || current.username || current.password) return {
		kind: "failed",
		reason: "navigation"
	};
	if (signInPath.test(current.pathname)) return { kind: "signInRequired" };
	const path = normalizedPath(current.pathname);
	const observed = wechatToken(current);
	if (token !== void 0 && observed !== void 0 && observed !== token && wechatPages.has(path)) return {
		kind: "failed",
		reason: "mismatch"
	};
	if (path !== pathname) return {
		kind: "failed",
		reason: "navigation"
	};
	if (!observed) return {
		kind: "failed",
		reason: "missing"
	};
}
async function openWeChatDashboard(tab, path, timeout, signal, hasData) {
	if (signal.aborted || tab.isClosed()) return {
		kind: "failed",
		reason: "unavailable"
	};
	const destination = new URL(path, wechatOrigin);
	const pathname = normalizedPath(destination.pathname) || wechatHomePath;
	const token = wechatToken(destination);
	const deadline = Date.now() + timeout;
	let observedLoginAt;
	try {
		const navigation = await tab.goto(destination.href, {
			waitUntil: "commit",
			timeout
		});
		if (signal.aborted) return {
			kind: "failed",
			reason: "unavailable"
		};
		const committed = new URL(tab.url());
		if (navigation?.status() === 401 && new URL(navigation.url()).origin === wechatOrigin || committed.origin === wechatOrigin && signInPath.test(committed.pathname)) return { kind: "signInRequired" };
		if (navigation?.ok() === false) return {
			kind: "failed",
			reason: "navigation"
		};
		const markers = pathname === wechatHomePath ? wechatHomeMarkers : pathname === wechatSettingsPath ? /公众号设置|账号详情|账号信息|原始\s*ID/u : wechatDashboardMarkers;
		while (!signal.aborted && !tab.isClosed() && Date.now() < deadline) {
			const current = new URL(tab.url());
			const problem = wechatPageFailure(current, pathname, token);
			const provisional = current.origin === wechatOrigin && normalizedPath(current.pathname) === "";
			if (problem?.kind === "signInRequired" || problem && problem.reason !== "missing" && !provisional) return problem;
			const readTimeout = Math.max(1, Math.min(1e3, deadline - Date.now()));
			const body = await tab.locator("body").innerText({ timeout: readTimeout }).catch(unavailableValue);
			if (signal.aborted || tab.isClosed()) return {
				kind: "failed",
				reason: "unavailable"
			};
			if (body !== void 0 && tab.url() === current.href) {
				const login = (provisional || problem?.reason === "missing") && /微信快捷登录/u.test(body) || await loginView(tab, readTimeout, body).catch(unavailableValue);
				if (tab.url() === current.href) {
					observedLoginAt = login === true ? current.href : void 0;
					const observed = wechatToken(current);
					if (!problem && observed && login === false && (markers.test(body) || hasData?.()) && !signal.aborted) return {
						kind: "ready",
						token: observed
					};
				}
			}
			const remaining = deadline - Date.now();
			if (remaining > 0) await setTimeout(Math.min(400, remaining), void 0, { signal }).catch(unavailableValue);
		}
	} catch (error) {
		if (!signal.aborted) return {
			kind: "failed",
			reason: readError(error)
		};
	}
	if (signal.aborted || tab.isClosed()) return {
		kind: "failed",
		reason: "unavailable"
	};
	const current = new URL(tab.url());
	const problem = wechatPageFailure(current, pathname, token);
	if (problem?.kind === "signInRequired" || problem?.kind === "failed" && problem.reason === "mismatch") return problem;
	if (observedLoginAt === current.href) return { kind: "signInRequired" };
	return {
		kind: "failed",
		reason: "timeout"
	};
}
function embeddedRecord(value) {
	if (typeof value !== "string") return providerRecord(value);
	if (value.length > 1024 * 1024) return;
	try {
		return providerRecord(JSON.parse(value));
	} catch (error) {
		if (!(error instanceof SyntaxError)) throw error;
	}
}
function wechatCount(...candidates) {
	for (const candidate of candidates) {
		const count = typeof candidate === "string" ? creatorIntegerText(candidate) : creatorTotals({ followers: candidate }).followers;
		if (count !== void 0) return count;
	}
}
function wechatWork(value, title, analytics = false) {
	const article = providerRecord(value);
	if (!article) return;
	const work = {
		title: typeof article.title === "string" && article.title.trim() ? article.title : title,
		cover: article.cover,
		views: analytics ? wechatCount(article.total_read_uv, article.read_num, article.int_page_read_uv) : wechatCount(article.read_num),
		likes: wechatCount(article.like_num),
		shares: wechatCount(article.share_num, article.share_uv)
	};
	for (const url of [article.link, article.content_url]) {
		if (typeof url !== "string" || !url.trim()) continue;
		const linked = readCreatorWork("gongzhonghao", {
			...work,
			url
		});
		if (linked) return linked;
	}
	return readCreatorWork("gongzhonghao", work);
}
const wechatActions = {
	tendency: ["get_article_stat_tendency"],
	articles: ["get_article_list"],
	users: [
		"usersummary",
		"get_user_summary",
		"usercumulate",
		"user_cumulate"
	]
};
function wechatRequestMatches(url, response, tab, token) {
	if (url.origin !== wechatOrigin || url.username || url.password) return false;
	const request = response.request();
	if (request.serviceWorker() !== null || request.frame() !== tab.mainFrame()) return false;
	if (!["xhr", "fetch"].includes(request.resourceType()) && !(response.headers()["content-type"] ?? "").includes("json")) return false;
	const tokens = url.searchParams.getAll("token");
	const post = request.postData();
	const content = request.headers()["content-type"] ?? "";
	if (post && content.includes("application/x-www-form-urlencoded")) tokens.push(...new URLSearchParams(post).getAll("token"));
	if (post && content.includes("application/json")) {
		const data = embeddedRecord(post);
		if (data?.token !== void 0) tokens.push(data.token);
	}
	return tokens.every((value) => (typeof value === "string" || typeof value === "number") && String(value) === token);
}
function wechatAction(url, kind) {
	const actions = [
		...url.pathname.split("/"),
		...url.searchParams.keys(),
		...url.searchParams.values()
	];
	return wechatActions[kind].some((action) => actions.some((part) => part === action || part.startsWith(action + "_v")));
}
function watchWeChatResponse(tab, pathname, token, matches, read, timeout, signal) {
	const deadline = Date.now() + timeout;
	let seen = false;
	let value;
	return {
		peek: () => value,
		failure: () => seen ? "responseInvalid" : "responseMissing",
		done: tab.waitForResponse(async (response) => {
			if (signal.aborted || tab.isClosed() || value !== void 0) return false;
			const url = new URL(response.url());
			if (!matches(url) || !wechatRequestMatches(url, response, tab, token)) return false;
			seen = true;
			if (!response.ok()) return false;
			const row = embeddedRecord(await response.text().catch(unavailableValue));
			if (!row || signal.aborted || tab.isClosed() || Date.now() >= deadline || value !== void 0 || wechatPageFailure(new URL(tab.url()), pathname, token)) return false;
			const status = embeddedRecord(row.base_resp)?.ret;
			if (status !== void 0 && status !== 0 && status !== "0") return false;
			value = read(row);
			return value !== void 0;
		}, { timeout }).then(() => void 0, unavailableValue)
	};
}
const wechatFollowerFields = [
	"cumulate_user",
	"user_cumulate",
	"total_user",
	"cur_user"
];
function wechatFollowers(value) {
	if (!value) return;
	const summary = embeddedRecord(value.data);
	for (const key of wechatFollowerFields) {
		const direct = new Set([wechatCount(value[key]), wechatCount(summary?.[key])].filter((count) => count !== void 0));
		if (direct.size === 1) return direct.values().next().value;
		if (direct.size > 1) return;
	}
	const found = new Map(wechatFollowerFields.map((key) => [key, /* @__PURE__ */ new Set()]));
	const pending = [value, ...typeof value.data === "string" && summary ? [summary] : []];
	while (pending.length) {
		const part = pending.pop();
		if (Array.isArray(part)) {
			for (const child of part) pending.push(child);
			continue;
		}
		const row = providerRecord(part);
		if (!row) continue;
		for (const [key, child] of Object.entries(row)) {
			const counts = found.get(key);
			const count = counts && wechatCount(child);
			if (count !== void 0) counts?.add(count);
			if (child !== null && typeof child === "object") pending.push(child);
		}
	}
	for (const values of found.values()) {
		if (values.size === 1) return values.values().next().value;
		if (values.size > 1) return;
	}
}
function wechatDay(value) {
	const text = typeof value === "string" || typeof value === "number" ? String(value) : "";
	const day = /^\d{8}$/u.test(text) ? text.replace(/^(\d{4})(\d{2})(\d{2})$/u, "$1-$2-$3") : text;
	if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) return;
	const at = Date.parse(day + "T00:00:00Z");
	if (Number.isFinite(at) && new Date(at).toISOString().slice(0, 10) === day) return at;
}
function wechatPeriods(value, at) {
	const list = embeddedRecord(value?.all_article_stat_tendency)?.list;
	if (!Array.isArray(list)) return {};
	const days = /* @__PURE__ */ new Map();
	const hasTotal = list.some((item) => wechatCount(providerRecord(item)?.scene) === 9999);
	for (const item of list) {
		const row = providerRecord(item);
		if (!row || (hasTotal ? wechatCount(row.scene) !== 9999 : row.scene !== void 0)) continue;
		const day = wechatDay(row.date);
		if (day === void 0) continue;
		const data = days.get(day) ?? {
			views: /* @__PURE__ */ new Set(),
			shares: /* @__PURE__ */ new Set()
		};
		const views = wechatCount(row.read_uv);
		const shares = wechatCount(row.share_uv);
		if (views !== void 0) data.views.add(views);
		if (shares !== void 0) data.shares.add(shares);
		days.set(day, data);
	}
	const dayMs = 864e5;
	const yesterday = (Math.floor((at + 8 * 36e5) / dayMs) - 1) * dayMs;
	function metricsFor(period) {
		const metrics = [];
		for (const key of ["views", "shares"]) {
			const counts = period.flatMap((day) => {
				const observed = days.get(day)?.[key];
				const count = observed?.size === 1 ? observed.values().next().value : void 0;
				return count === void 0 ? [] : [count];
			});
			if (counts.length !== period.length) continue;
			const total = counts.reduce((sum, count) => sum + count, 0);
			if (Number.isSafeInteger(total)) metrics.push({
				key,
				value: String(total)
			});
		}
		return metrics;
	}
	const daily = metricsFor([yesterday]);
	const weekly = metricsFor(Array.from({ length: 7 }, (_, index) => yesterday - index * dayMs));
	return {
		...daily.length && { daily: {
			source: "platform",
			metrics: daily
		} },
		...weekly.length && { weekly: {
			source: "platform",
			metrics: weekly
		} }
	};
}
function wechatArticles(row) {
	if (!Array.isArray(row?.article_list)) return [];
	return row.article_list.flatMap((value) => {
		const item = providerRecord(value);
		const work = wechatWork(embeddedRecord(item?.appmsg_info) ?? item, item?.title, true);
		return work ? [work] : [];
	});
}
async function wechatAnalytics(tab, token, suffix, timeout, signal) {
	if (signal.aborted) return {
		kind: "failed",
		reason: "unavailable"
	};
	const response = (kind, read) => watchWeChatResponse(tab, wechatArticleAnalyticsPath, token, (url) => wechatAction(url, kind), read, timeout, signal);
	const tendency = response("tendency", (row) => Array.isArray(embeddedRecord(row.all_article_stat_tendency)?.list) ? row : void 0);
	const articles = response("articles", (row) => {
		if (!Array.isArray(row.article_list)) return;
		const works = wechatArticles(row);
		if (works.length > 0 || row.article_list.length === 0) return works;
	});
	const users = response("users", wechatFollowers);
	const navigation = await openWeChatDashboard(tab, "/misc/appmsganalysis?action=report&type=daily_v2&" + suffix, timeout, signal, () => tendency.peek() !== void 0 || articles.peek() !== void 0 || users.peek() !== void 0);
	if (navigation.kind !== "ready") return navigation;
	await Promise.all([
		tendency.done,
		articles.done,
		users.done
	]);
	const current = await checkWeChatPage(tab, wechatArticleAnalyticsPath, token, timeout, signal);
	if (current) return current;
	const trend = tendency.peek();
	const works = articles.peek();
	const followers = users.peek();
	if (trend === void 0 && works === void 0 && followers === void 0) return {
		kind: "failed",
		reason: [
			tendency.failure(),
			articles.failure(),
			users.failure()
		].includes("responseInvalid") ? "responseInvalid" : "responseMissing"
	};
	return {
		kind: "ready",
		articles: works ?? [],
		...followers !== void 0 && { followers },
		...wechatPeriods(trend, Date.now())
	};
}
function mergeWeChatWorks(published, analytics) {
	return published.map((work) => {
		const matchingLinks = work.url ? analytics.filter((candidate) => candidate.url === work.url) : [];
		if (matchingLinks.length > 1) return work;
		const linked = matchingLinks[0];
		const matchingTitles = linked || work.title.length === 180 || published.filter((candidate) => candidate.title === work.title).length !== 1 ? [] : analytics.filter((candidate) => candidate.title === work.title);
		const titled = matchingTitles.length === 1 ? matchingTitles[0] : void 0;
		const measured = linked || (titled && (!work.url || !titled.url) ? titled : void 0);
		return measured ? {
			...work,
			...measured.views !== void 0 && { views: measured.views },
			...measured.shares !== void 0 && { shares: measured.shares }
		} : work;
	});
}
function wechatPublicationWorks(row) {
	const data = embeddedRecord(row.publish_page);
	if (!data || !Array.isArray(data.publish_list)) return;
	const count = wechatCount(data.publish_count, data.total_count);
	if (data.publish_list.length === 0) {
		if (count === void 0 || count === 0) return {
			kind: "ready",
			works: [],
			count: 0
		};
		return;
	}
	const works = /* @__PURE__ */ new Map();
	for (const row of data.publish_list.slice(0, 6)) {
		const record = providerRecord(row);
		const entry = embeddedRecord(record?.publish_info) ?? record;
		const candidates = [entry?.appmsgex, entry?.appmsg_info].filter((value) => value !== void 0 && (!Array.isArray(value) || value.length > 0));
		let pending = candidates.length > 0 ? candidates : [entry];
		const before = works.size;
		for (let level = 0; pending.length > 0 && level < 6 && works.size < 6; level += 1) {
			const next = [];
			for (const part of pending) {
				const article = embeddedRecord(part);
				const parsed = wechatWork(article);
				if (parsed) works.set(workKey(parsed), parsed);
				else if (next.length < 60 && (article || Array.isArray(part))) {
					const children = article ? Object.values(article) : Array.isArray(part) ? part : [];
					next.push(...children.slice(0, 60 - next.length));
				}
				if (works.size === 6) break;
			}
			pending = next;
		}
		if (works.size === before) {
			const parsed = wechatWork(entry);
			if (parsed) works.set(workKey(parsed), parsed);
		}
		if (works.size === 6) break;
	}
	if (works.size > 0) return {
		kind: "ready",
		works: [...works.values()],
		...count !== void 0 && count > 0 && { count }
	};
}
async function checkWeChatPage(tab, pathname, token, timeout, signal) {
	if (signal.aborted || tab.isClosed()) return {
		kind: "failed",
		reason: "unavailable"
	};
	const problem = wechatPageFailure(new URL(tab.url()), pathname, token);
	if (problem) return problem;
	try {
		if (await loginView(tab, timeout)) return { kind: "signInRequired" };
		if (signal.aborted || tab.isClosed()) return {
			kind: "failed",
			reason: "unavailable"
		};
		return wechatPageFailure(new URL(tab.url()), pathname, token);
	} catch (error) {
		return {
			kind: "failed",
			reason: readError(error)
		};
	}
}
async function wechatPublished(tab, token, suffix, timeout, signal) {
	if (signal.aborted) return {
		kind: "failed",
		reason: "unavailable"
	};
	const native = watchWeChatResponse(tab, wechatPublicationPath, token, (url) => normalizedPath(url.pathname) === wechatPublicationPath && (url.searchParams.get("begin") ?? "0") === "0", wechatPublicationWorks, timeout, signal);
	const navigation = await openWeChatDashboard(tab, "/cgi-bin/appmsgpublish?sub=list&begin=0&count=6&" + suffix, timeout, signal, () => native.peek() !== void 0);
	if (navigation.kind !== "ready") return navigation;
	await native.done;
	const current = await checkWeChatPage(tab, wechatPublicationPath, token, timeout, signal);
	if (current) return current;
	const works = native.peek();
	if (works) return works;
	const visible = await recentDashboardWorks(tab, "gongzhonghao", { path: wechatPublicationPath }, timeout, signal);
	if (visible.kind === "signInRequired") return visible;
	return await checkWeChatPage(tab, wechatPublicationPath, token, timeout, signal) ?? (visible.kind === "ready" ? visible : {
		kind: "failed",
		reason: native.failure()
	});
}
async function waitForWeChatValue(tab, path, token, timeout, signal, read, missing) {
	const deadline = Date.now() + timeout;
	while (!signal.aborted && !tab.isClosed() && Date.now() < deadline) {
		const problem = wechatPageFailure(new URL(tab.url()), path, token);
		if (problem) return problem;
		const remaining = Math.max(1, deadline - Date.now());
		const value = await read(Math.min(1e3, remaining)).catch(unavailableValue);
		if (value !== void 0) return await checkWeChatPage(tab, path, token, Math.min(1e3, remaining), signal) ?? {
			kind: "ready",
			value
		};
		const pause = Math.min(350, deadline - Date.now());
		if (pause > 0) await setTimeout(pause, void 0, { signal }).catch(unavailableValue);
	}
	return await checkWeChatPage(tab, path, token, timeout, signal) ?? {
		kind: "failed",
		reason: missing
	};
}
async function wechatAccountFields(tab, timeout) {
	const fields = await tab.evaluate(() => {
		const ids = /* @__PURE__ */ new Set();
		const globals = window;
		for (const value of [
			globals.wx?.cgiData?.user_name,
			globals.wx?.cgiData?.userName,
			globals.wx?.cgiData?.username
		]) if (typeof value === "string" && /^gh_[A-Za-z0-9]{1,48}$/u.test(value)) ids.add(value);
		const text = document.body?.innerText ?? "";
		for (const match of text.matchAll(/(?:^|\n)\s*原始\s*ID\s*[:：]?\s*(gh_[A-Za-z0-9]{1,48})(?![A-Za-z0-9_])/giu)) ids.add(match[1]);
		if (ids.size === 0) for (const element of document.querySelectorAll("script:not([src])")) {
			const script = element.textContent ?? "";
			if (script.length > 384 * 1024) continue;
			for (const match of script.matchAll(/(?:^|[^\w])(?:user_name|userName|username|origin_id|original_id)["']?\s*[:=]\s*["'](gh_[A-Za-z0-9]{1,48})["']/gu)) ids.add(match[1]);
		}
		const hasSettings = Array.from(document.querySelectorAll("a[href]")).some((anchor) => anchor instanceof HTMLAnchorElement && anchor.origin === location.origin && anchor.pathname === "/cgi-bin/settingpage");
		return {
			ids: [...ids].slice(0, 2),
			hasSettings
		};
	});
	const name = await firstText(tab, ".weui-desktop-account__nickname, .account_nickname, #nickname", timeout).catch(unavailableValue) ?? await firstText(tab, ".weui-desktop-account__info", timeout).catch(unavailableValue);
	return {
		...fields,
		...name && name !== "微信公众号" && { name }
	};
}
async function readWeChatAccount(tab, token, suffix, timeout, signal, collect) {
	let name;
	let source = "creatorHome";
	let result;
	if (!collect) {
		const fields = await wechatAccountFields(tab, timeout).catch(unavailableValue);
		result = await checkWeChatPage(tab, wechatHomePath, token, timeout, signal) ?? (fields ? {
			kind: "ready",
			value: fields
		} : {
			kind: "failed",
			reason: "accountIdMissing"
		});
	} else {
		result = await waitForWeChatValue(tab, wechatHomePath, token, timeout, signal, async (wait) => {
			const fields = await wechatAccountFields(tab, wait);
			name ??= fields.name;
			if (fields.ids.length || fields.hasSettings) return fields;
		}, "accountIdMissing");
		if (result.kind === "ready" && result.value.ids.length === 0 && result.value.hasSettings) {
			source = "accountSettings";
			const page = await openWeChatDashboard(tab, "/cgi-bin/settingpage?t=setting/index&action=index&" + suffix, timeout, signal);
			result = page.kind === "ready" ? await waitForWeChatValue(tab, wechatSettingsPath, token, timeout, signal, async (wait) => {
				const fields = await wechatAccountFields(tab, wait);
				name ??= fields.name;
				if (fields.ids.length) return fields;
			}, "accountIdMissing") : page;
		}
	}
	if (result.kind === "ready") {
		name ??= result.value.name;
		if (result.value.ids.length === 1) return {
			identity: accountIdentity("gongzhonghao", result.value.ids[0]),
			name
		};
		if (result.value.ids.length > 1) return {
			name,
			issue: issue("identity", "mismatch", source)
		};
	}
	const reason = result.kind === "failed" ? result.reason : result.kind === "signInRequired" ? "signInRequired" : "accountIdMissing";
	return {
		name,
		issue: issue("identity", reason, source)
	};
}
const wechatFollowerLabels = [
	"累计关注用户数",
	"累计关注人数",
	"累计关注用户",
	"累计关注",
	"关注用户总数",
	"关注用户",
	"粉丝总数",
	"粉丝数"
];
function visibleWeChatFollowers(text) {
	return exactDashboardCount(linesOf(text), wechatFollowerLabels, "after");
}
async function readWeChatFollowerPage(tab, path, query, token, timeout, signal) {
	if (signal.aborted || tab.isClosed()) return {
		kind: "failed",
		reason: "unavailable"
	};
	const native = watchWeChatResponse(tab, path, token, (url) => wechatAction(url, "users"), wechatFollowers, timeout, signal);
	const dashboard = await openWeChatDashboard(tab, path + "?" + query, timeout, signal, () => native.peek() !== void 0);
	if (dashboard.kind !== "ready") return dashboard;
	let previous;
	return waitForWeChatValue(tab, path, token, timeout, signal, async (wait) => {
		const count = native.peek();
		if (count !== void 0) return count;
		const visible = await tab.locator("[role=\"progressbar\"], [aria-busy=\"true\"]").filter({ visible: true }).count() > 0 ? void 0 : visibleWeChatFollowers(await tab.locator("body").innerText({ timeout: wait }));
		const settled = visible === previous ? visible : void 0;
		previous = visible;
		return settled;
	}, "counterTimeout");
}
async function readWeChatFollowerFallback(tab, token, suffix, timeout, signal) {
	const audience = await readWeChatFollowerPage(tab, wechatAudiencePath, suffix, token, timeout, signal);
	if (audience.kind !== "failed" || audience.reason === "mismatch" || signal.aborted) return {
		...audience,
		source: "audienceAnalytics"
	};
	const fallback = await readWeChatFollowerPage(tab, wechatHomePath, "t=home/index&" + suffix, token, timeout, signal);
	if (fallback.kind === "failed" && fallback.reason !== "mismatch") return {
		...audience,
		source: "audienceAnalytics"
	};
	return {
		...fallback,
		source: "creatorHome"
	};
}
/** Read the signed-in account and keep independently confirmed samples when later pages fail.
* Account or session mismatches discard observations from the current attempt.
*/
async function readWeChat(tab, timeout, signal, collect) {
	const home = await openWeChatDashboard(tab, "/", timeout, signal);
	if (home.kind === "signInRequired") return signedOut$2("creatorHome");
	if (home.kind === "failed") return failed("dashboard", home.reason, "creatorHome");
	const { token } = home;
	const suffix = new URLSearchParams({
		token,
		lang: "zh_CN"
	}).toString();
	const account = await readWeChatAccount(tab, token, suffix, timeout, signal, collect);
	const { identity, name } = account;
	if (signal.aborted) return failed("session", "unavailable", "creatorHome");
	if (account.issue?.reason === "signInRequired") return signedOut$2(account.issue.source);
	if (account.issue?.reason === "mismatch") return failed("identity", "mismatch", account.issue.source);
	const issues = account.issue ? [account.issue] : [];
	if (!collect) return creatorEvidence(identity, name, issues);
	let sessionSource;
	const recent = await wechatPublished(tab, token, suffix, timeout, signal);
	if (recent.kind === "failed" && recent.reason === "mismatch") return failed("identity", "mismatch", "publicationList");
	if (signal.aborted) return failed("session", "unavailable", "publicationList");
	if (recent.kind === "signInRequired") {
		sessionSource = "publicationList";
		issues.push(issue("works", "signInRequired", "publicationList"));
	} else if (recent.kind === "failed") issues.push(issue("works", recent.reason, "publicationList"));
	const analytics = sessionSource ? void 0 : await wechatAnalytics(tab, token, suffix, timeout, signal);
	if (analytics?.kind === "failed" && analytics.reason === "mismatch") return failed("identity", "mismatch", "articleAnalytics");
	if (signal.aborted) return failed("session", "unavailable", "articleAnalytics");
	if (analytics?.kind === "signInRequired") {
		sessionSource = "articleAnalytics";
		issues.push(issue("dashboard", "signInRequired", "articleAnalytics"));
	} else if (analytics?.kind === "failed") issues.push(issue("dashboard", analytics.reason, "articleAnalytics"));
	let followers = analytics?.kind === "ready" ? analytics.followers : void 0;
	if (followers === void 0 && !sessionSource) {
		const audience = await readWeChatFollowerFallback(tab, token, suffix, timeout, signal);
		if (signal.aborted) return failed("session", "unavailable", audience.source);
		if (audience.kind === "ready") followers = audience.value;
		else if (audience.kind === "signInRequired") {
			sessionSource = audience.source;
			issues.push(issue("followers", "signInRequired", audience.source));
		} else if (audience.reason === "mismatch") return failed("identity", "mismatch", audience.source);
		else issues.push(issue("followers", audience.reason, audience.source));
	} else if (followers === void 0) issues.push(issue("followers", "signInRequired", sessionSource));
	if (sessionSource) issues.push(issue("session", "signInRequired", sessionSource));
	const articles = analytics?.kind === "ready" ? analytics.articles : [];
	const daily = analytics?.kind === "ready" ? analytics.daily : void 0;
	const weekly = analytics?.kind === "ready" ? analytics.weekly : void 0;
	const fallbackWorks = [...new Map(articles.map((work) => [workKey(work), work])).values()].slice(0, 6);
	const works = recent.kind === "ready" && recent.works.length > 0 ? mergeWeChatWorks(recent.works, articles) : fallbackWorks.length > 0 ? fallbackWorks : recent.kind === "ready" ? recent.works : void 0;
	const missingWorks = issues.findIndex((item) => item.stage === "works" && item.reason !== "signInRequired");
	if (works !== void 0 && missingWorks >= 0) issues.splice(missingWorks, 1);
	const posts = recent.kind === "ready" && !(recent.count === 0 && works?.length) ? recent.count : void 0;
	const creator = followers !== void 0 || works !== void 0 || daily !== void 0 || weekly !== void 0 ? {
		capturedAt: Date.now(),
		metrics: creatorTotals({
			followers,
			posts
		}),
		...works !== void 0 && { recent: works },
		...daily && { daily },
		...weekly && { weekly }
	} : void 0;
	if (!creator && sessionSource) return {
		state: "signInRequired",
		issues
	};
	return creatorEvidence(identity, name, issues, creator);
}
const weiboOrigin = "https://weibo.com";
async function ownWeiboId(page, timeout) {
	if (new URL(page.url()).origin !== weiboOrigin) return;
	const link = page.getByRole("link", { name: /^(?:我的主页|个人主页)$/u }).filter({ visible: true });
	const count = await link.count();
	if (!count || count > 4 || await loginView(page, timeout)) return;
	const ids = /* @__PURE__ */ new Set();
	for (let index = 0; index < count; index += 1) {
		const href = await link.nth(index).getAttribute("href", { timeout });
		if (!href) continue;
		try {
			const url = new URL(href, weiboOrigin);
			const id = url.origin === weiboOrigin && !url.username && !url.password && /^\/u\/([1-9][0-9]{0,23})\/?$/.exec(url.pathname)?.[1];
			if (id) ids.add(id);
		} catch (error) {
			if (!(error instanceof TypeError)) throw error;
		}
	}
	if (ids.size === 1) return ids.values().next().value;
}
async function readWeibo(tab, seed, timeout, signal, collect) {
	let userId = seed;
	if (!userId) {
		const home = await openDashboard(tab, weiboOrigin, "/", timeout, signal);
		if (home.kind === "signInRequired") return signedOut$2();
		if (home.kind === "failed") return failed("dashboard", home.reason);
		userId = await ownWeiboId(tab, timeout);
	}
	if (!userId) return failed("identity", "missing");
	if (!collect) return creatorEvidence("weibo:" + userId, void 0, []);
	const home = await openDashboard(tab, weiboOrigin, "/u/" + userId, timeout, signal);
	if (home.kind === "signInRequired") return signedOut$2();
	if (home.kind === "failed") return creatorEvidence("weibo:" + userId, void 0, [
		issue("dashboard", home.reason),
		issue("followers", "unavailable"),
		issue("works", "unavailable")
	]);
	const profile = tab.locator("[class*=\"ProfileHeader\"]").filter({
		hasText: /粉丝/,
		visible: true
	}).first();
	let lines;
	try {
		await profile.waitFor({
			state: "visible",
			timeout
		});
		lines = linesOf(await profile.innerText({ timeout }));
	} catch (error) {
		if (signal.aborted) return failed("session", "unavailable");
		if (!tab.isClosed() && await loginView(tab, timeout).catch(() => false)) return signedOut$2();
		const reason = readError(error);
		return creatorEvidence("weibo:" + userId, void 0, [
			issue("dashboard", reason),
			issue("followers", "unavailable"),
			issue("works", "unavailable")
		]);
	}
	if (signal.aborted) return failed("session", "unavailable");
	const current = await ownWeiboId(tab, timeout);
	if (current === void 0 && await loginView(tab, timeout).catch(() => false)) return signedOut$2();
	if (current !== userId) return failed("identity", current === void 0 ? "missing" : "mismatch");
	const name = await firstText(tab, "[class*=\"ProfileHeader\"] h1, [class*=\"ProfileHeader\"] h2, [class*=\"ProfileHeader\"] [class*=\"nick\"]", timeout).catch(unavailableValue);
	const metrics = creatorTotals({
		followers: exactDashboardCount(lines, ["粉丝"], "before"),
		following: exactDashboardCount(lines, ["关注"], "before"),
		posts: exactDashboardCount(lines, ["微博"], "before")
	});
	const issues = metrics.followers === void 0 ? [issue("followers", "missing")] : [];
	if (metrics.posts === 0) return creatorEvidence("weibo:" + userId, name, issues, {
		capturedAt: Date.now(),
		metrics,
		recent: []
	});
	const articles = tab.locator("article").filter({ visible: true });
	const sample = {
		capturedAt: Date.now(),
		metrics
	};
	const hasMetrics = Object.keys(metrics).length > 0;
	let rows;
	try {
		await articles.first().waitFor({
			state: "visible",
			timeout
		});
		if (signal.aborted) return failed("session", "unavailable");
		rows = await articles.evaluateAll((nodes, id) => nodes.slice(0, 24).flatMap((node) => {
			const anchors = Array.from(node.querySelectorAll("a[href]")).filter((link) => link instanceof HTMLAnchorElement);
			const own = anchors.some((link) => link.origin === "https://weibo.com" && link.pathname === "/u/" + id);
			const prefix = "/" + id + "/";
			const direct = anchors.find((link) => link.origin === "https://weibo.com" && link.pathname.startsWith(prefix) && /^[A-Za-z0-9]{1,32}$/u.test(link.pathname.slice(prefix.length)));
			if (!own || !direct) return [];
			return [{
				title: node.querySelector("[class*=\"detail_text\"], [class*=\"Feed_body\"]")?.textContent ?? "",
				url: direct.origin + direct.pathname
			}];
		}), userId);
	} catch (error) {
		if (signal.aborted) return failed("session", "unavailable");
		if (!tab.isClosed() && await loginView(tab, timeout).catch(() => false)) {
			const unavailable = [
				...issues,
				issue("session", "signInRequired"),
				issue("works", "signInRequired")
			];
			return hasMetrics ? creatorEvidence("weibo:" + userId, name, unavailable, sample) : {
				state: "signInRequired",
				issues: unavailable
			};
		}
		return creatorEvidence("weibo:" + userId, name, [...issues, issue("works", readError(error))], hasMetrics ? sample : void 0);
	}
	if (signal.aborted) return failed("session", "unavailable");
	const works = /* @__PURE__ */ new Map();
	for (const row of rows) {
		const work = readCreatorWork("weibo", row);
		if (work) works.set(workKey(work), work);
		if (works.size === 6) break;
	}
	if (!works.size) issues.push(issue("works", "missing"));
	const creator = works.size > 0 ? {
		...sample,
		recent: [...works.values()]
	} : hasMetrics ? sample : void 0;
	return creatorEvidence("weibo:" + userId, name, issues, creator);
}
/** Read the signed-in platform's own creator data in an independent tab.
* @param page - Page in the dedicated creator browser.
* @param platform - Requested account platform.
* @param timeout - Limit for each first-party page operation.
* @param signal - Cancels further navigation when the check ends.
* @param collect - Whether to read metrics and published works after checking account sign-in.
* @returns Login and independently verified observations, or undefined for an unsupported platform.
*/
async function readDomesticCreator(page, platform, timeout, signal, collect = true) {
	const configured = ownDashboard(platform);
	if (!configured && platform !== "gongzhonghao" && platform !== "weibo") return;
	if (signal.aborted || page.isClosed()) return failed("session", "unavailable");
	if (platform === "xiaohongshu") return await detachedCreatorRead(page, signal, (tab) => collectXhs(tab, timeout, signal, collect)) ?? failed(signal.aborted ? "session" : "dashboard", "unavailable");
	if (configured) return await detachedCreatorRead(page, signal, (tab) => configuredDashboard(tab, configured, timeout, signal, collect)) ?? failed(signal.aborted ? "session" : "dashboard", "unavailable");
	if (platform === "gongzhonghao") return await detachedCreatorRead(page, signal, (tab) => readWeChat(tab, timeout, signal, collect)) ?? failed(signal.aborted ? "session" : "dashboard", "unavailable");
	if (platform === "weibo") {
		const id = await ownWeiboId(page, timeout).catch(unavailableValue);
		if (id && !collect) return creatorEvidence("weibo:" + id, void 0, []);
		return await detachedCreatorRead(page, signal, (tab) => readWeibo(tab, id, timeout, signal, collect)) ?? failed(signal.aborted ? "session" : "dashboard", "unavailable");
	}
}
//#endregion
//#region lib/types/creator-video-submission.js
/** Verify one authorized video or graphic submission through the site's native creator pages. */
const blocked = {
	ok: false,
	state: "blocked",
	reason: "composer"
};
const signIn = {
	ok: false,
	state: "blocked",
	reason: "signInRequired"
};
const mediaUnavailable$1 = {
	ok: false,
	state: "blocked",
	reason: "media"
};
const channelsCgi = /^(?:\/micro\/content)?\/cgi-bin\/mmfinderassistant-bin\/post\//;
const managers = {
	kuaishou: {
		origin: "https://cp.kuaishou.com",
		path: "/article/manage/video"
	},
	shipinhao: {
		origin: "https://channels.weixin.qq.com",
		path: "/platform/post/list"
	}
};
function captionKey(text) {
	return text.replace(/\s+/g, " ").trim();
}
function visibleId(values) {
	return values.find((value) => typeof value === "string" && /^[A-Za-z0-9_@.+=/-]{1,256}$/.test(value));
}
async function nativeBody(response) {
	if (!response?.ok()) return;
	const raw = await response.text();
	if (raw.length > 2 * 1024 * 1024) return;
	const ids = new Set([
		"id",
		"uid",
		"userId",
		"user_id",
		"photoId",
		"photo_id",
		"videoId",
		"video_id",
		"workId",
		"work_id",
		"exportId",
		"objectId"
	]);
	return editorialObject(JSON.parse(raw, (key, value, context) => typeof value === "number" && ids.has(key) && /^\d+$/.test(context?.source ?? "") ? context?.source : value));
}
function onManager(page, platform) {
	const current = new URL(page.url());
	const expected = managers[platform];
	return current.origin === expected.origin && current.pathname.replace(/\/$/, "") === expected.path;
}
function onPlatform(response, page, platform) {
	const target = new URL(response.url());
	const origin = managers[platform].origin;
	const request = response.request();
	if (target.origin !== origin || request.serviceWorker() !== null) return;
	try {
		const frame = request.frame();
		if (frame.page() === page && new URL(frame.url()).origin === origin) return target;
	} catch (error) {
		if (!(error instanceof Error)) throw error;
	}
}
function channelsIdentity(fields) {
	return visibleId([
		fields?._log_finder_id,
		fields?.finderUserName,
		fields?.finderUsername
	]);
}
function requestFields(response) {
	try {
		return editorialObject(response.request().postDataJSON());
	} catch (error) {
		if (!(error instanceof Error)) throw error;
	}
}
function readWorks(platform, list) {
	if (!Array.isArray(list) || list.length > 100) return;
	const works = [];
	for (const value of list) {
		const item = editorialObject(value);
		if (!item) continue;
		const description = editorialObject(item.desc);
		const id = (platform === "shipinhao" ? [item.exportId, item.objectId] : [
			item.photoId,
			item.photo_id,
			item.videoId,
			item.video_id,
			item.workId,
			item.work_id,
			item.id
		]).find((candidate) => isAcceptedSubmissionId(platform, candidate));
		if (typeof id !== "string") continue;
		const caption = (platform === "shipinhao" ? [description?.description] : [
			item.caption,
			item.description,
			item.desc,
			item.title,
			item.name
		]).find((text) => typeof text === "string" && text.trim().length > 0) ?? "";
		const time = Number(item.createTime ?? item.create_time ?? item.created_at ?? item.publishTime ?? item.publish_time ?? 0);
		works.push({
			id,
			caption: captionKey(caption),
			createdAt: time < 1e11 ? time * 1e3 : time
		});
	}
	if (list.length && !works.length) return;
	return works;
}
async function snapshot$1(page, platform, timeout, signal) {
	if (signal.aborted) return;
	const waitFor = (matches) => page.waitForResponse((response) => {
		const target = onPlatform(response, page, platform);
		return target !== void 0 && matches(target.pathname);
	}, { timeout }).catch(() => void 0);
	const workReply = waitFor((path) => platform === "shipinhao" ? channelsCgi.test(path) && path.endsWith("/post_list") : /^\/rest\/cp\//.test(path) && path.endsWith("/photo/list"));
	const accountReply = platform === "kuaishou" ? waitFor((path) => /^\/rest\/cp\//.test(path) && (path.endsWith("/home/userInfo") || path.endsWith("/common/pc/current/user"))) : void 0;
	const manager = managers[platform];
	await page.goto(manager.origin + manager.path, {
		waitUntil: "domcontentloaded",
		timeout
	});
	if (platform === "shipinhao" && !onManager(page, platform) && !signal.aborted) {
		const here = new URL(page.url());
		if (here.origin === manager.origin && /^\/(?:platform\/?)?$/.test(here.pathname)) {
			const name = /^(?:内容管理|作品管理|视频管理)$/;
			const link = page.getByRole("link", { name }).or(page.getByRole("button", { name })).filter({ visible: true });
			await link.first().waitFor({
				state: "visible",
				timeout
			});
			if (!signal.aborted && await link.count() === 1) {
				await link.click({ timeout });
				await page.waitForURL((url) => url.origin === manager.origin && url.pathname.replace(/\/$/, "") === manager.path, { timeout });
			}
		}
	}
	if (!onManager(page, platform) || signal.aborted) return;
	const [workResponse, accountResponse] = await Promise.all([workReply, accountReply]);
	const workBody = await nativeBody(workResponse);
	if (!workResponse || (platform === "shipinhao" ? workBody?.errCode !== 0 : workBody?.result !== 1 && workBody?.result !== void 0)) return;
	const works = readWorks(platform, editorialObject(workBody?.data)?.list);
	if (!works || signal.aborted || !onManager(page, platform)) return;
	if (platform === "shipinhao") {
		const identity = channelsIdentity(requestFields(workResponse));
		if (identity) return {
			identity,
			works
		};
		return;
	}
	const account = await nativeBody(accountResponse);
	if (!account || account.result !== void 0 && account.result !== 1) return;
	const data = editorialObject(account.data);
	const user = editorialObject(data?.userInfo) ?? editorialObject(data?.user) ?? editorialObject(account.userInfo) ?? data ?? account;
	const identity = visibleId([
		user.userId,
		user.user_id,
		user.uid,
		user.id
	]);
	if (identity) return {
		identity,
		works
	};
}
function channelsPublishResponse(response, page, draft, account) {
	const target = onPlatform(response, page, "shipinhao");
	if (!target || !channelsCgi.test(target.pathname) || !target.pathname.endsWith("/post_create") || response.request().method() !== "POST") return false;
	const fields = requestFields(response);
	const description = editorialObject(fields?.objectDesc);
	const identity = channelsIdentity(fields);
	return (identity === void 0 || identity === account) && description?.mediaType === 4 && Array.isArray(description.media) && description.media.length === 1 && typeof description.description === "string" && captionKey(description.description) === captionKey(mediaCaption(draft));
}
async function readReceipt(page, platform, baseline, draft, at, timeout, signal) {
	const known = new Set(baseline.works.map((work) => work.id));
	const caption = captionKey(mediaCaption(draft));
	const deadline = Date.now() + timeout * 2;
	while (!signal.aborted && Date.now() < deadline) {
		const remaining = deadline - Date.now();
		const next = await snapshot$1(page, platform, Math.min(timeout, remaining), signal).catch((error) => {
			if (!(error instanceof Error)) throw error;
		});
		if (next && next.identity !== baseline.identity) return;
		const matching = next?.works.filter((work) => !known.has(work.id) && work.caption === caption && work.createdAt >= at - 5e3 && work.createdAt <= Date.now() + 5e3);
		if (matching?.length === 1) return {
			state: "accepted",
			id: matching[0].id
		};
		if (matching && matching.length > 1) return;
		if (Date.now() < deadline) await setTimeout(Math.min(2e3, deadline - Date.now()), void 0, { signal });
	}
}
/** Submit one saved video or Kuaishou graphic by clicking the official editor once.
* @param page - Creator editor in the dedicated platform browser.
* @param target - Expected first-party editor entry URL.
* @param path - Durable attempt file protected by the platform profile lease.
* @param request - Previously reviewed platform text and ordered file identity.
* @param files - Validated content-library video or Kuaishou image.
* @param timeout - Deadline for a platform navigation and readback.
* @param uploadTimeout - Deadline for the platform to make the uploaded file editable.
* @param signal - Cancellation before the approved native action.
* @returns A verified acknowledgement or a blocked or uncertain status.
*/
async function submitCreatorVideoFromBrowser(page, target, path, request, files, timeout, uploadTimeout, signal) {
	const { platform, draft } = request;
	const current = new URL(page.url());
	if (current.origin !== managers[platform].origin || /login|passport/i.test(current.pathname)) return signIn;
	const mimeType = files[0]?.mimeType;
	const graphic = platform === "kuaishou" && (mimeType === "image/jpeg" || mimeType === "image/png");
	if (files.length !== 1 || !graphic && !isStudioVideoType(mimeType)) return mediaUnavailable$1;
	let observer;
	try {
		let baseline;
		let preview;
		let step = "readback";
		try {
			observer = await page.context().newPage();
			baseline = await snapshot$1(observer, platform, timeout, signal);
			if (!onManager(observer, platform)) return signIn;
			if (!baseline || signal.aborted) return {
				...blocked,
				reason: signal.aborted ? "offline" : step
			};
			await page.bringToFront();
			const transfer = await prepareDomesticComposer(page, platform, target, draft, files, uploadTimeout, signal);
			if (!transfer.prepared) return {
				...blocked,
				reason: transfer.preparationReason
			};
			if (transfer.mediaSelected !== files.length) return mediaUnavailable$1;
			step = "releaseControl";
			if (!await reviewedCreatorControl(page, platform, target, draft, timeout)) return {
				...blocked,
				reason: step
			};
			if (graphic) {
				step = "mediaProcessing";
				preview = await reviewedKuaishouImage(page);
				if (!preview) return {
					...blocked,
					reason: step
				};
			}
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			return {
				...blocked,
				reason: signal.aborted ? "offline" : step
			};
		}
		const reader = observer;
		const before = baseline;
		return await commitBrowserPublication(path, request, signal, async () => {
			const button = await reviewedCreatorControl(page, platform, target, draft, timeout).catch((error) => {
				if (!(error instanceof Error)) throw error;
			});
			if (!button) return {
				state: "not-attempted",
				reason: "releaseControl"
			};
			if (graphic && await reviewedKuaishouImage(page).catch(() => void 0) !== preview) return {
				state: "not-attempted",
				reason: "mediaProcessing"
			};
			if (signal.aborted) return {
				state: "not-attempted",
				reason: "offline"
			};
			const acknowledgement = platform === "shipinhao" ? page.waitForResponse((response) => channelsPublishResponse(response, page, draft, before.identity), { timeout }).catch(() => void 0) : void 0;
			const clickedAt = Date.now();
			await button.click({ timeout });
			let code;
			if (acknowledgement) {
				const outcome = await nativeBody(await acknowledgement);
				const data = editorialObject(outcome?.data);
				const id = data?.exportId ?? data?.objectId;
				if (outcome?.errCode === 0 && isAcceptedSubmissionId(platform, id)) return {
					state: "accepted",
					id
				};
				if (isPublicationRejectionCode(outcome?.errCode)) code = outcome.errCode;
			}
			return await readReceipt(reader, platform, before, draft, clickedAt, timeout, signal) ?? (code === void 0 ? void 0 : {
				state: "rejected",
				code
			});
		});
	} finally {
		if (observer) await observer.close().catch(() => void 0);
	}
}
//#endregion
//#region lib/types/juejin-submission.js
const origin$1 = "https://juejin.cn";
const start = "https://juejin.cn/editor/drafts/new?v=2";
const unavailable$3 = {
	ok: false,
	state: "blocked",
	reason: "composer"
};
function editorId(page) {
	const url = new URL(page.url());
	if (url.origin !== origin$1) return;
	return url.pathname === "/editor/drafts/new" ? "" : /^\/editor\/drafts\/([1-9][0-9]{0,31})$/.exec(url.pathname)?.[1];
}
function exactText(locator, text) {
	const escaped = text.replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&");
	return locator.filter({ hasText: new RegExp("^\\s*" + escaped + "\\s*$") }).filter({ visible: true });
}
async function fillOptions(page, popup, request, timeout, safe) {
	const { category, tag, summary } = request.options;
	const item = exactText(popup.locator(".category-list .item"), category);
	if (!safe() || await item.count() !== 1) return false;
	await item.click({ timeout });
	const picker = popup.locator(".byte-select").filter({ visible: true });
	const placeholder = popup.locator(".byte-select__placeholder").filter({ visible: true });
	if (!safe() || await picker.count() !== 1 || await placeholder.count() !== 1) return false;
	await placeholder.click({ timeout });
	const search = picker.locator("input:not([type]), input[type=\"text\"], input[type=\"search\"]").filter({ visible: true });
	await search.first().waitFor({
		state: "visible",
		timeout
	});
	if (!safe() || await search.count() !== 1) return false;
	await search.fill(tag, { timeout });
	const option = page.getByRole("option", {
		name: tag,
		exact: true
	}).or(exactText(page.locator(".byte-select__option, .byte-select-option"), tag)).filter({ visible: true });
	await option.first().waitFor({
		state: "visible",
		timeout
	});
	if (!safe() || await option.count() !== 1) return false;
	await option.click({ timeout });
	const excerpt = popup.locator("textarea").filter({ visible: true });
	if (!safe() || await excerpt.count() !== 1) return false;
	await excerpt.fill(summary, { timeout });
	return safe() && await excerpt.inputValue({ timeout }) === summary && await picker.getByText(tag, { exact: true }).count() === 1;
}
async function stillReviewed(page, popup, request, timeout) {
	const title = page.locator("input[placeholder*=\"标题\"]:visible, .title-input input:visible");
	const markdown = page.locator(".CodeMirror:visible");
	if (await title.count() !== 1 || await markdown.count() !== 1 || await title.inputValue({ timeout }) !== request.draft.title) return false;
	if (await markdown.evaluate((node) => {
		if ("CodeMirror" in node && node.CodeMirror && typeof node.CodeMirror === "object" && "getValue" in node.CodeMirror && typeof node.CodeMirror.getValue === "function") return node.CodeMirror.getValue();
	}, void 0, { timeout }) !== request.draft.body) return false;
	const choices = popup.locator(".category-list .item:is(.active, .selected, .is-active, .is-selected, [aria-selected=\"true\"], [aria-checked=\"true\"])");
	if (await choices.count() > 0 && await exactText(choices, request.options.category).count() !== 1) return false;
	return await popup.locator("textarea:visible").inputValue({ timeout }) === request.options.summary && await popup.locator(".byte-select:visible").getByText(request.options.tag, { exact: true }).count() === 1;
}
function isPublishResponse(response, page, draft) {
	const request = response.request();
	const url = new URL(request.url());
	if (url.origin !== "https://api.juejin.cn" || url.pathname !== "/content_api/v1/article/publish" || request.method() !== "POST" || request.serviceWorker() !== null) return false;
	try {
		if (request.frame() !== page.mainFrame()) return false;
		const submitted = editorialObject(request.postDataJSON())?.draft_id;
		return isDecimalArticleId(submitted) && (!draft || submitted === draft);
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return false;
	}
}
/** Fill and submit a Juejin article with its explicitly approved settings.
* @param page - New official editor in the owner's account browser.
* @param path - Local durable submission claim under the account lease.
* @param request - Reviewed article and exact category, tag, and summary.
* @param timeout - Wait per editor action or receipt.
* @param signal - Prevents new actions after the request is cancelled.
* @returns The article link after official confirmation, or a safe failure.
*/
async function submitJuejinFromBrowser(page, path, request, timeout, signal) {
	const account = await creatorJson(page, "https://api.juejin.cn/user_api/v1/user/get", timeout);
	if (account && (account.err_no !== 0 || !isDecimalArticleId(editorialObject(account.data)?.user_id))) return {
		ok: false,
		state: "blocked",
		reason: "signInRequired"
	};
	const safe = () => !signal.aborted && editorId(page) !== void 0;
	if (!account || !safe()) return unavailable$3;
	const open = page.getByRole("button", {
		name: "发布",
		exact: true
	}).or(exactText(page.locator(".publish-btn"), "发布")).filter({ visible: true });
	const popup = page.locator(".publish-popup").filter({ visible: true });
	const confirm = popup.getByRole("button", {
		name: "确定并发布",
		exact: true
	}).or(exactText(popup.locator(".ui-btn.primary"), "确定并发布")).filter({ visible: true });
	let step = "editorContent";
	try {
		if (!await prepareComposerDraft(page, "juejin", start, request.draft, [], timeout, signal)) return {
			...unavailable$3,
			reason: signal.aborted ? "offline" : step
		};
		step = "releaseControl";
		await open.first().waitFor({
			state: "visible",
			timeout
		});
		if (!safe() || await open.count() !== 1) return {
			...unavailable$3,
			reason: step
		};
		await open.click({ timeout });
		step = "editorSettings";
		await popup.first().waitFor({
			state: "visible",
			timeout
		});
		if (await popup.count() !== 1 || !await fillOptions(page, popup, request, timeout, safe)) return {
			...unavailable$3,
			reason: step
		};
		step = "releaseControl";
		if (!safe() || await confirm.count() !== 1 || !await confirm.isEnabled({ timeout })) return {
			...unavailable$3,
			reason: step
		};
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return {
			...unavailable$3,
			reason: signal.aborted ? "offline" : step
		};
	}
	return commitBrowserPublication(path, request, signal, async () => {
		if (!await stillReviewed(page, popup, request, timeout).catch(() => false) || !safe()) return {
			state: "not-attempted",
			reason: signal.aborted ? "offline" : "editorSettings"
		};
		const draft = editorId(page);
		if (draft === void 0 || signal.aborted) return {
			state: "not-attempted",
			reason: "offline"
		};
		const [receipt] = await Promise.allSettled([page.waitForResponse((response) => isPublishResponse(response, page, draft), { timeout }), confirm.click({ timeout })]);
		if (receipt.status !== "fulfilled" || !receipt.value.ok()) return;
		const payload = editorialObject(await receipt.value.json());
		if (isPublicationRejectionCode(payload?.err_no)) return {
			state: "rejected",
			code: payload.err_no
		};
		if (payload?.err_no !== 0) return;
		const article = editorialObject(payload.data)?.article_id;
		if (isDecimalArticleId(article)) return "https://juejin.cn/post/" + article;
	});
}
//#endregion
//#region lib/types/wechat-draft.js
const origin = "https://mp.weixin.qq.com";
const unavailable$2 = {
	state: "blocked",
	reason: "unavailable"
};
const badMedia = {
	state: "blocked",
	reason: "media"
};
const uncertain = { state: "uncertain" };
function mpUrl(path, query) {
	const url = new URL(path, origin);
	url.search = new URLSearchParams(query).toString();
	return url;
}
function hostedImage(value) {
	if (typeof value !== "string") return;
	try {
		const url = new URL(value);
		if (url.protocol !== "http:" && url.protocol !== "https:" || url.port || url.username || url.password || url.hostname !== "mmbiz.qpic.cn" && url.hostname !== "mmbiz.qlogo.cn") return;
		url.protocol = "https:";
		return url.href;
	} catch (error) {
		if (!(error instanceof TypeError)) throw error;
	}
}
async function responseRecord(response) {
	try {
		if (!response.ok()) return;
		const text = await response.text();
		if (text.length > 64 * 1024) return;
		return editorialObject(JSON.parse(text, (key, value, context) => (key === "appMsgId" || key === "appmsgid" || key === "app_id") && typeof value === "number" && isDecimalArticleId(context?.source) ? context.source : value));
	} finally {
		await response.dispose();
	}
}
function editorField(html, key) {
	return new RegExp("(?:^|[^\\w])" + key + "[\"']?\\s*[:=]\\s*[\"']?([\\w%.-]+)", "u").exec(html)?.[1];
}
/** Use the existing official browser session to upload the cover and save a draft.
* @param page - Official site page in the owner's account browser.
* @param draft - Approved Markdown article and attachment selection.
* @param images - Cover first, followed by library body images.
* @param timeout - Deadline per creator-server request.
* @param signal - Prevents further writes after cancellation.
* @param reserve - Reserve the approved revision before creating the draft.
* @returns Platform draft receipt or the outcome of a failed write.
*/
async function saveWechatBrowserDraft(page, draft, images, timeout, signal, reserve) {
	const home = new URL(page.url());
	const token = home.searchParams.get("token");
	if (home.origin !== origin || home.pathname !== "/cgi-bin/home" || !token || !/^\d{1,24}$/.test(token)) return {
		state: "blocked",
		reason: "signInRequired"
	};
	const samePage = () => !signal.aborted && page.url() === home.href;
	const common = {
		token,
		lang: "zh_CN",
		f: "json"
	};
	const editor = mpUrl("/cgi-bin/appmsg", {
		t: "media/appmsg_edit_v2",
		action: "edit",
		isNew: "1",
		type: "77",
		createType: "0",
		token,
		lang: "zh_CN"
	});
	const loaded = await page.request.get(editor.href, {
		timeout,
		maxRedirects: 0,
		headers: { Referer: home.href }
	});
	let html;
	try {
		if (!loaded.ok()) return unavailable$2;
		html = await loaded.text();
	} finally {
		await loaded.dispose();
	}
	const ticket = editorField(html, "ticket");
	const account = editorField(html, "user_name");
	if (!ticket || !account || !samePage()) return unavailable$2;
	if (!images.length) return badMedia;
	const prepared = await page.evaluate(({ markup, names, ids, prefix }) => {
		const template = document.createElement("template");
		template.innerHTML = markup;
		const used = /* @__PURE__ */ new Set();
		for (const image of template.content.querySelectorAll("img")) {
			const path = image.getAttribute("src")?.replace(/^\.\//, "");
			const indexes = names.flatMap((name, index) => {
				return (path?.startsWith(prefix) ? prefix + ids[index] === path : name === path || encodeURI(name) === path) ? [index] : [];
			});
			if (indexes.length !== 1) return;
			const index = indexes[0];
			used.add(index);
			image.removeAttribute("src");
			image.setAttribute("data-draft-asset", String(index));
		}
		for (let index = 1; index < names.length; index += 1) {
			if (used.has(index)) continue;
			const paragraph = document.createElement("p");
			const image = document.createElement("img");
			image.setAttribute("alt", "");
			image.setAttribute("data-draft-asset", String(index));
			paragraph.append(image);
			template.content.append(paragraph);
		}
		return template.innerHTML;
	}, {
		markup: renderWechatMarkdown(draft.body, draft.wechatTheme),
		names: images.map((image) => image.name),
		ids: draft.mediaAssets ?? [],
		prefix: STUDIO_IMAGE_PREFIX
	});
	if (prepared === void 0) return badMedia;
	if (!samePage()) return unavailable$2;
	const sources = [];
	let coverId;
	for (const [index, file] of images.entries()) {
		if (!samePage()) return unavailable$2;
		if (!("buffer" in file)) return badMedia;
		const upload = mpUrl("/cgi-bin/filetransfer", {
			...common,
			action: "upload_material",
			scene: "8",
			writetype: "doublewrite",
			groupid: "1",
			ticket_id: account,
			ticket,
			svr_time: String(Date.now())
		});
		const response = await page.request.post(upload.href, {
			timeout,
			maxRedirects: 0,
			headers: { Referer: editor.href },
			multipart: { file }
		}).then(responseRecord).catch(() => void 0);
		if (!response) return badMedia;
		const status = editorialObject(response.base_resp)?.ret;
		if (status !== void 0 && status !== 0 && status !== "0") return badMedia;
		const content = editorialObject(response.content);
		const cdn = hostedImage(response.cdn_url ?? content?.cdn_url);
		if (!cdn) return badMedia;
		sources.push(cdn);
		if (index === 0) {
			const candidate = typeof response.content === "string" ? response.content : content?.media_id ?? response.media_id;
			if (typeof candidate !== "string" || !/^[\w-]{1,256}$/.test(candidate)) return badMedia;
			coverId = candidate;
		}
	}
	const cover = sources[0];
	if (!cover || !coverId || !samePage()) return unavailable$2;
	const body = await page.evaluate(({ markup, src, theme }) => {
		const template = document.createElement("template");
		template.innerHTML = markup;
		for (const image of template.content.querySelectorAll("img[data-draft-asset]")) {
			const source = src[Number(image.getAttribute("data-draft-asset"))];
			if (!source) return;
			image.setAttribute("src", source);
			image.removeAttribute("data-draft-asset");
		}
		const article = document.createElement("section");
		article.style.cssText = `color:${theme.ink};font-size:16px;line-height:1.85;word-break:break-word;`;
		article.append(template.content);
		const styles = {
			"h1,h2,h3,h4": `color:${theme.accent};font-weight:600;line-height:1.45;margin:24px 0 12px;`,
			p: "margin:0 0 15px;line-height:1.85;",
			blockquote: `margin:18px 0;padding:10px 15px;border-left:3px solid ${theme.accent};background:${theme.tint};color:${theme.muted};`,
			hr: `border:0;border-top:1px solid ${theme.accent};opacity:.35;margin:24px 0;`,
			"pre,code": `background:${theme.tint};white-space:pre-wrap;word-break:break-word;`,
			"ol,ul": "margin:5px 0 16px;padding-left:24px;",
			img: "max-width:100%;height:auto;border-radius:4px;",
			"th,td": `padding:6px;border:1px solid ${theme.muted};`
		};
		for (const [selector, style] of Object.entries(styles)) for (const node of article.querySelectorAll(selector)) node.setAttribute("style", style);
		return article.outerHTML;
	}, {
		markup: prepared,
		src: sources,
		theme: wechatStyle[draft.wechatTheme ?? "refined-blue"]
	});
	if (!body || !samePage()) return unavailable$2;
	const submit = mpUrl("/cgi-bin/operate_appmsg", {
		...common,
		t: "ajax-response",
		sub: "create",
		type: "10",
		ajax: "1"
	});
	const form = {
		...common,
		ajax: "1",
		random: String(Date.now() % 1e6),
		AppMsgId: "",
		count: "1",
		data_seq: "0",
		operate_from: "Chrome",
		isnew: "1",
		articlenum: "1",
		title0: draft.title,
		author0: draft.wechatAuthor ?? "",
		digest0: Array.from(draft.body).slice(0, 100).join(""),
		content0: body,
		sourceurl0: draft.wechatSourceUrl ?? "",
		show_cover_pic0: "0",
		thumb_media_id0: coverId,
		shortvideofileid0: "",
		copyright_type0: "0",
		fileid0: "",
		need_open_comment0: "0",
		only_fans_can_comment0: "0",
		can_reward0: "0",
		cdn_url0: cover,
		cdn_235_1_url0: cover,
		cdn_1_1_url0: cover,
		cdn_16_9_url0: cover
	};
	if (!reserve()) return {
		state: "blocked",
		reason: "conflict"
	};
	const result = await page.request.post(submit.href, {
		timeout,
		maxRedirects: 0,
		headers: {
			Referer: editor.href,
			"X-Requested-With": "XMLHttpRequest"
		},
		form
	}).then(responseRecord).catch(() => void 0);
	const ret = result?.ret ?? editorialObject(result?.base_resp)?.ret;
	if (ret !== 0 && ret !== "0") return typeof ret === "number" || typeof ret === "string" ? unavailable$2 : uncertain;
	const id = result?.appMsgId ?? result?.appmsgid ?? result?.app_id;
	return isDecimalArticleId(id) ? {
		state: "saved",
		id
	} : uncertain;
}
//#endregion
//#region lib/types/x-submission.js
const unavailable$1 = {
	ok: false,
	state: "blocked",
	reason: "composer"
};
const signedOut$1 = {
	ok: false,
	state: "blocked",
	reason: "signInRequired"
};
const mediaUnavailable = {
	ok: false,
	state: "blocked",
	reason: "media"
};
function readyAttachments(expected) {
	if (location.origin !== "https://x.com" || location.pathname !== "/compose/post") return false;
	const attachments = Array.from(document.querySelectorAll("[data-testid=\"attachments\"]")).filter((item) => item.getClientRects().length > 0);
	if (expected.count === 0) return attachments.length === 0 ? [] : false;
	if (attachments.length !== 1) return false;
	const panel = attachments[0];
	if (panel.querySelector("[aria-busy=\"true\"], [role=\"progressbar\"]")) return false;
	const button = document.querySelector("[data-testid=\"tweetButton\"]");
	if (!button || !button.getClientRects().length || button.hasAttribute("disabled") || button.getAttribute("aria-disabled") === "true") return false;
	if (expected.video) {
		const videos = Array.from(panel.querySelectorAll("video")).filter((video) => video.getClientRects().length > 0);
		if (videos.length !== 1) return false;
		const video = videos[0];
		const source = video.currentSrc || video.src;
		return video.readyState >= HTMLMediaElement.HAVE_METADATA && video.videoWidth > 0 && /^(?:blob:https:\/\/x\.com\/|https:\/\/video\.twimg\.com\/)/.test(source) ? [source] : false;
	}
	const previews = Array.from(panel.querySelectorAll("img")).filter((image) => image.getClientRects().length > 0 && /^(?:blob:https:\/\/x\.com\/|https:\/\/pbs\.twimg\.com\/media\/)/.test(image.currentSrc || image.src));
	if (previews.length !== expected.count || previews.some((image) => !image.complete || image.naturalWidth === 0)) return false;
	return previews.map((image) => image.currentSrc || image.src);
}
async function waitForReadyAttachments(page, expected, timeout) {
	if (expected.count === 0) return page.evaluate(readyAttachments, expected);
	const ready = await page.waitForFunction(readyAttachments, expected, { timeout });
	try {
		return await ready.jsonValue();
	} finally {
		await ready.dispose();
	}
}
/** Submit once through X's own composer after checking the signed-in browser and visible controls.
* @param page - Dedicated isolated tab opened to the official X compose page.
* @param path - Durable attempt file protected by the current profile's X lease.
* @param request - The text and attempt expressly confirmed by the owner.
* @param files - Current bytes of the ordered images or single video in the saved draft.
* @param timeout - Maximum wait for each browser operation and the receipt.
* @param uploadTimeout - Maximum wait for the native video preview and release control.
* @param signal - A cancelled request cannot begin a new submission.
* @returns A concrete post URL or an outcome that prevents a duplicate click for this attempt.
*/
async function submitXFromBrowser(page, path, request, files, timeout, uploadTimeout, signal) {
	const editor = page.locator("[data-testid=\"tweetTextarea_0\"][contenteditable=\"true\"]:visible");
	const button = page.locator("[data-testid=\"tweetButton\"]:visible");
	const receipt = page.locator("[data-testid=\"toast\"] a[href*=\"/status/\"]:visible");
	const switcher = page.locator("[data-testid=\"SideNav_AccountSwitcher_Button\"]:visible");
	if (files.length !== request.mediaAssets.length) return mediaUnavailable;
	const expected = {
		count: files.length,
		video: isStudioVideoType(files[0]?.mimeType)
	};
	const preparationTimeout = expected.video ? uploadTimeout : timeout;
	let previewSources;
	let step = "composer";
	try {
		const at = new URL(page.url());
		if (at.origin !== "https://x.com" || /(?:^|\/)login(?:\/|$)/i.test(at.pathname)) return signedOut$1;
		if (at.pathname !== "/compose/post") return unavailable$1;
		await switcher.first().waitFor({
			state: "visible",
			timeout
		}).catch(() => void 0);
		if (await switcher.count() !== 1) return signedOut$1;
		if (await button.count() !== 1 || await receipt.count() !== 0) return {
			...unavailable$1,
			reason: "releaseControl"
		};
		const prepared = await fillXComposer(page, request.text, files, preparationTimeout, signal);
		if (!prepared.prepared) return {
			...unavailable$1,
			reason: prepared.reason
		};
		step = files.length ? "mediaProcessing" : "composer";
		previewSources = await waitForReadyAttachments(page, expected, preparationTimeout);
		if (previewSources === false) return {
			...unavailable$1,
			reason: step
		};
		step = "releaseControl";
		if (!await button.isEnabled({ timeout })) return {
			...unavailable$1,
			reason: step
		};
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		return {
			...unavailable$1,
			reason: signal.aborted ? "offline" : step
		};
	}
	return commitBrowserPublication(path, request, signal, async () => {
		const at = new URL(page.url());
		if (at.origin !== "https://x.com" || at.pathname !== "/compose/post") return {
			state: "not-attempted",
			reason: "composer"
		};
		const currentSources = await page.evaluate(readyAttachments, expected).catch(() => false);
		if (currentSources === false || currentSources.some((source, index) => source !== previewSources[index])) return {
			state: "not-attempted",
			reason: files.length ? "mediaProcessing" : "composer"
		};
		if ((await editor.innerText({ timeout }).catch(() => "")).trim() !== request.text) return {
			state: "not-attempted",
			reason: "editorContent"
		};
		if (await receipt.count() !== 0 || !await button.isEnabled({ timeout }).catch(() => false)) return {
			state: "not-attempted",
			reason: "releaseControl"
		};
		if (signal.aborted) return {
			state: "not-attempted",
			reason: "offline"
		};
		const [observed, clicked] = await Promise.allSettled([receipt.first().waitFor({
			state: "visible",
			timeout
		}), button.click({ timeout })]);
		if (observed.status !== "fulfilled" || clicked.status !== "fulfilled" || await receipt.count() !== 1) return;
		const href = await receipt.getAttribute("href", { timeout });
		const target = href === null ? void 0 : new URL(href, "https://x.com");
		const url = target?.origin === "https://x.com" ? target.origin + target.pathname : void 0;
		if (isPlatformPostUrl("x", url)) return url;
	});
}
//#endregion
//#region lib/types/zhihu-submission.js
const composerUrl = "https://zhuanlan.zhihu.com/write";
const unavailable = {
	ok: false,
	state: "blocked",
	reason: "composer"
};
const signedOut = {
	ok: false,
	state: "blocked",
	reason: "signInRequired"
};
function articleEditor(url) {
	return url.origin === "https://zhuanlan.zhihu.com" && (url.pathname === "/write" || /^\/p\/[1-9][0-9]*\/edit$/.test(url.pathname));
}
function articleUrl(url) {
	const address = url.origin + url.pathname;
	if (isPlatformPostUrl("zhihu", address)) return address;
}
/** Submit a reviewed article and read back a matching public title and link.
* @param page - New tab in the owner's dedicated Zhihu profile.
* @param path - Attempt file protected by the current Zhihu browser lease.
* @param request - Saved article content confirmed by the owner.
* @param timeout - Maximum wait for each editor operation and the official article.
* @param signal - Cancellation before clicking prevents a new submission.
* @returns A verified article receipt, pre-click failure, or uncertain post-click outcome.
*/
async function submitZhihuFromBrowser(page, path, request, timeout, signal) {
	const submit = page.getByRole("button", {
		name: "发布",
		exact: true
	}).filter({ visible: true });
	const current = new URL(page.url());
	if (current.origin === "https://www.zhihu.com" && current.pathname === "/signin") return signedOut;
	if (!articleEditor(current)) return unavailable;
	const account = page.locator(".AppHeader-profile:visible, .AppHeader-userInfo:visible");
	let step = "composer";
	try {
		await account.first().waitFor({
			state: "visible",
			timeout
		});
		step = "editorContent";
		if (!await prepareComposerDraft(page, "zhihu", composerUrl, request.draft, [], timeout, signal)) return {
			...unavailable,
			reason: signal.aborted ? "offline" : step
		};
		step = "releaseControl";
		if (!articleEditor(new URL(page.url())) || await submit.count() !== 1 || !await submit.isEnabled({ timeout })) return {
			...unavailable,
			reason: step
		};
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		const at = new URL(page.url());
		return at.origin === "https://www.zhihu.com" && at.pathname === "/signin" ? signedOut : {
			...unavailable,
			reason: signal.aborted ? "offline" : step
		};
	}
	return commitBrowserPublication(path, request, signal, async () => {
		const pending = new URL(page.url());
		if (!articleEditor(pending)) return {
			state: "not-attempted",
			reason: "composer"
		};
		if (!await submit.isEnabled({ timeout }).catch(() => false)) return {
			state: "not-attempted",
			reason: "releaseControl"
		};
		if (signal.aborted) return {
			state: "not-attempted",
			reason: "offline"
		};
		const articleId = /^\/p\/([1-9][0-9]*)\/edit$/.exec(pending.pathname)?.[1];
		const matches = (url) => {
			return articleUrl(url) !== void 0 && (articleId === void 0 || url.pathname === `/p/${articleId}`);
		};
		const [navigation, clicked] = await Promise.allSettled([page.waitForURL(matches, {
			waitUntil: "domcontentloaded",
			timeout
		}), submit.click({ timeout })]);
		if (navigation.status !== "fulfilled" || clicked.status !== "fulfilled") return;
		await page.getByRole("heading", {
			level: 1,
			name: request.draft.title,
			exact: true
		}).filter({ visible: true }).waitFor({
			state: "visible",
			timeout
		});
		const published = new URL(page.url());
		if (matches(published)) return articleUrl(published);
	});
}
//#endregion
//#region lib/types/platform-accounts.js
/** Owner-only first-party creator sign-in through per-platform browser profiles. */
const platforms = {
	xiaohongshu: {
		home: "https://creator.xiaohongshu.com/new/home",
		composer: "/publish/publish?source=official",
		dashboardPath: /^\/(?:new\/)?(?:home|publish|manage|statistics)(?:\/|$)/,
		markers: [
			"发布笔记",
			"笔记管理",
			"数据看板"
		]
	},
	douyin: {
		home: "https://creator.douyin.com/",
		composer: "/creator-micro/content/upload",
		dashboardPath: /^\/creator-micro\//,
		markers: [
			"发布作品",
			"作品管理",
			"数据中心"
		]
	},
	gongzhonghao: { home: "https://mp.weixin.qq.com/" },
	shipinhao: {
		home: "https://channels.weixin.qq.com/",
		composer: "/platform/post/list",
		dashboardPath: /^\/platform\//,
		markers: [
			"发表视频",
			"内容管理",
			"数据中心"
		]
	},
	kuaishou: {
		home: "https://cp.kuaishou.com/",
		composer: "/article/publish/video",
		dashboardPath: /^\/(?:article|profile|data)\//,
		markers: [
			"发布视频",
			"作品管理",
			"数据中心"
		]
	},
	bilibili: {
		home: "https://member.bilibili.com/",
		composer: "/platform/upload/video/frame"
	},
	jinritoutiao: {
		home: "https://mp.toutiao.com/",
		composer: "/profile_v4/graphic/publish",
		dashboardPath: /^\/profile_v4\//,
		markers: [
			"发布作品",
			"作品管理",
			"数据中心"
		]
	},
	weibo: {
		home: "https://weibo.com/",
		dashboardPath: /^\/(?:mygroups|u)\//,
		markers: [
			"我的主页",
			"我的粉丝",
			"创作中心"
		]
	},
	zhihu: {
		home: "https://www.zhihu.com/creator",
		composer: "https://zhuanlan.zhihu.com/write",
		dashboardPath: /^\/creator(?:\/|$)/,
		markers: [
			"创作管理",
			"数据分析",
			"收益中心"
		]
	},
	x: {
		home: "https://x.com/home",
		composer: "/compose/post"
	},
	juejin: {
		home: "https://juejin.cn/creator/home",
		composer: "/editor/drafts/new?v=2"
	}
};
var AccountBrowserError = class extends Error {
	reason;
	creatorIssue;
	constructor(reason, creatorIssue) {
		super(reason);
		this.reason = reason;
		this.creatorIssue = creatorIssue;
	}
};
function object(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
function parseAction(input) {
	const value = object(input);
	if (value?.action === "douyin-sms") {
		if (!isEditorialId(value.id)) return;
		if (value.operation === "send") return {
			action: "douyin-sms",
			id: value.id,
			operation: "send"
		};
		if (value.operation === "confirm" && typeof value.code === "string" && /^\d{4,6}$/u.test(value.code)) return {
			action: "douyin-sms",
			id: value.id,
			operation: "confirm",
			code: value.code
		};
		return;
	}
	if (!value || !isPlatformAccountId(value.platform)) return;
	const { action, platform } = value;
	if (action !== "publish") {
		if (action === "open" || action === "verify" || action === "clear") return {
			action,
			platform
		};
		return;
	}
	if (value.draft === void 0) return {
		action,
		platform
	};
	const draft = object(value.draft);
	const domestic = domesticMediaComposers.some((item) => item === platform);
	if (!domestic && !composerDraftPlatforms.some((supported) => supported === platform) || typeof draft?.title !== "string" || typeof draft.body !== "string" || draft.title.length > editorialLimits.title || draft.body.length > editorialLimits.body) return;
	const title = draft.title.trim();
	const body = draft.body.trim();
	const topics = draft.topics === void 0 ? [] : readPublicationTopics(draft.topics);
	if (!topics || platform === "jinritoutiao" && topics.length > 5) return;
	const mediaAssets = draft.mediaAssets === void 0 ? [] : readPostMediaAssets(draft.mediaAssets);
	if (!mediaAssets || mediaAssets.length > composerMediaLimit(platform) || domestic && mediaAssets.length === 0) return;
	if (!title || (platform === "x" ? Array.from([title, body].filter(Boolean).join("\n\n")).length > 280 : !domestic && platform !== "weibo" && !body && !(platform === "jinritoutiao" && mediaAssets.length))) return;
	const reviewed = {
		title,
		body,
		...topics.length && { topics },
		...mediaAssets.length > 0 && { mediaAssets }
	};
	if (blocksSensitivePublication(reviewed)) return;
	return {
		action,
		platform,
		draft: reviewed
	};
}
function absent(error) {
	return error instanceof Error && "code" in error && error.code === "ENOENT";
}
function accountDetails(name, followers) {
	const label = typeof name === "string" ? name.trim().slice(0, 150) : "";
	const total = creatorCount(followers);
	return {
		...label && { name: label },
		...total !== void 0 && { followers: total }
	};
}
function observation(value) {
	const row = object(value);
	return row !== void 0 && creatorCount(row.capturedAt) !== void 0 && creatorCount(row.count) !== void 0;
}
function validIdentity(value, platform) {
	if (typeof value !== "string") return false;
	if (platform === "x") return /^x:[a-z0-9_]{1,15}$/.test(value);
	if (platform === "zhihu") return /^zhihu:[A-Za-z0-9_-]{1,96}$/.test(value);
	const prefix = platform + ":";
	if (value.startsWith(prefix)) return /^[A-Za-z0-9_.-]{1,64}$/.test(value.slice(prefix.length));
	return /^[1-9][0-9]{0,30}$/.test(value);
}
const utcDayMs = 1440 * 60 * 1e3;
function updatedVerification(checked, previous, verifiedAt) {
	const { identity, followers, name } = checked;
	const details = accountDetails(name, followers);
	const fresh = measuredCreator(checked.creator);
	if (identity === void 0) return {
		verifiedAt,
		...details,
		...fresh && { creator: fresh }
	};
	const day = Math.floor(verifiedAt / utcDayMs);
	const same = previous?.identity === identity ? previous : void 0;
	const history = same?.followerHistory ?? [];
	const followerHistory = history.filter((row) => {
		const priorDay = Math.floor(row.capturedAt / utcDayMs);
		return priorDay >= day - 7 && (followers === void 0 ? priorDay <= day : priorDay < day);
	});
	if (followers !== void 0) followerHistory.push({
		capturedAt: verifiedAt,
		count: followers
	});
	const creator = fresh ?? same?.creator;
	const previousSamples = same?.creatorHistory ?? history.map((row) => ({
		capturedAt: row.capturedAt,
		metrics: { followers: row.count }
	}));
	const creatorHistory = fresh && Object.keys(fresh.metrics).length > 0 ? retainCreatorHistory(previousSamples, fresh) : previousSamples;
	return {
		verifiedAt,
		identity,
		...details,
		...followerHistory.length > 0 && { followerHistory },
		...creator && {
			creator,
			creatorHistory
		}
	};
}
function measuredCreator(sample) {
	if (sample && (sample.recent !== void 0 || sample.submissions !== void 0 || sample.weekly !== void 0 || sample.daily !== void 0 || Object.keys(sample.metrics).length > 0 || sample.approximateMetrics && Object.keys(sample.approximateMetrics).length > 0)) return sample;
}
function savedSample(record) {
	return record?.creator ?? (record?.followers === void 0 ? void 0 : {
		capturedAt: record.verifiedAt,
		metrics: { followers: record.followers }
	});
}
async function directory(path) {
	const info = await lstat(path).catch((error) => {
		if (!absent(error)) throw error;
	});
	if (!info) return false;
	if (!info.isDirectory()) throw new AccountBrowserError("storage");
	return true;
}
async function ensureDirectory(path) {
	await mkdir(path, { mode: 448 }).catch((error) => {
		if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
	});
	await directory(path);
}
async function readVerification(profile, platform, includeData = true) {
	const path = join(profile, "last-verified.json");
	const info = await lstat(path).catch((error) => {
		if (!absent(error)) throw error;
	});
	if (!info) return;
	if (!info.isFile() || info.size > 96 * 1024) throw new AccountBrowserError("storage");
	const bytes = await readFile(path, "utf8").catch((error) => {
		if (!absent(error)) throw error;
	});
	if (bytes === void 0) return;
	const value = object(JSON.parse(bytes));
	if (!value || typeof value.verifiedAt !== "number" || creatorCount(value.verifiedAt) === void 0 || value.name !== void 0 && (typeof value.name !== "string" || value.name.length > 150) || value.identity !== void 0 && !validIdentity(value.identity, platform)) throw new AccountBrowserError("storage");
	const login = {
		verifiedAt: value.verifiedAt,
		...accountDetails(value.name, void 0),
		...typeof value.identity === "string" && { identity: value.identity }
	};
	if (!includeData) return login;
	if (value.followers !== void 0 && creatorCount(value.followers) === void 0 || value.followerHistory !== void 0 && (!Array.isArray(value.followerHistory) || value.followerHistory.length > 8 || !value.followerHistory.every(observation))) throw new AccountBrowserError("storage");
	const creator = value.creator === void 0 ? void 0 : readCreatorSnapshot(platform, value.creator);
	const creatorHistory = value.creatorHistory === void 0 ? void 0 : readCreatorHistory(value.creatorHistory);
	if (value.creator !== void 0 && creator === void 0 || value.creatorHistory !== void 0 && creatorHistory === void 0) throw new AccountBrowserError("storage");
	return {
		...login,
		...accountDetails(void 0, value.followers),
		...Array.isArray(value.followerHistory) && { followerHistory: value.followerHistory },
		...creator && { creator },
		...creatorHistory && { creatorHistory }
	};
}
async function saveVerification(profile, verification) {
	const path = join(profile, "last-verified.json");
	const temporary = `${path}.tmp`;
	await rm(temporary, { force: true });
	await writeFile(temporary, JSON.stringify(verification), {
		mode: 384,
		flag: "wx"
	});
	await rename(temporary, path);
}
async function readCreatorSyncRecord(path) {
	const info = await lstat(path).catch((error) => {
		if (!absent(error)) throw error;
	});
	if (!info) return;
	if (!info.isFile() || info.size > 4096) throw new AccountBrowserError("storage");
	const bytes = await readFile(path, "utf8").catch((error) => {
		if (!absent(error)) throw error;
	});
	if (bytes === void 0) return;
	const status = readCreatorSyncStatus(JSON.parse(bytes));
	if (!status || status.state === "syncing") throw new AccountBrowserError("storage");
	return status;
}
async function saveCreatorSyncRecord(path, status) {
	const temporary = `${path}.${randomUUID()}.tmp`;
	const file = await open(temporary, "wx", 384);
	try {
		try {
			await file.writeFile(JSON.stringify(status));
		} finally {
			await file.close();
		}
		await rename(temporary, path);
	} catch (error) {
		await rm(temporary, { force: true }).catch((cleanupError) => {
			if (!absent(cleanupError)) throw cleanupError;
		});
		throw error;
	}
}
function failedSync(issue) {
	return {
		state: "failed",
		checkedAt: Date.now(),
		issues: [issue]
	};
}
function withSyncStorageIssue(status, dataReadable) {
	const issue = {
		stage: "storage",
		reason: "storage"
	};
	const issues = status.issues.some((item) => item.stage === "storage") ? status.issues : [...status.issues, issue];
	return {
		...status,
		state: !dataReadable || status.state === "failed" ? "failed" : "partial",
		issues
	};
}
function acquireLease(path) {
	const entry = lstatSync(path, { throwIfNoEntry: false });
	if (entry && !entry.isFile()) throw new AccountBrowserError("storage");
	closeSync(openSync(path, constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY | (process.platform === "win32" ? 0 : constants.O_NOFOLLOW), 384));
	const db = new DatabaseSync(path);
	try {
		db.exec("PRAGMA busy_timeout = 0; BEGIN IMMEDIATE;");
		return db;
	} catch (error) {
		db.close();
		if (error instanceof Error && "errcode" in error && error.errcode === 5) throw new AccountBrowserError("busy");
		throw error;
	}
}
async function openBrowser(profile, timeout) {
	const deadline = performance.now() + timeout;
	const env = Object.fromEntries(Object.entries(process.env).flatMap(([name, value]) => value !== void 0 && !/KEY|SECRET|TOKEN|PASSWORD|COOKIE/iu.test(name) ? [[name, value]] : []));
	for (const channel of [
		"chrome",
		"msedge",
		void 0
	]) {
		const remaining = Math.ceil(deadline - performance.now());
		if (remaining <= 0) break;
		try {
			return await chromium.launchPersistentContext(profile, {
				...channel !== void 0 && { channel },
				headless: false,
				timeout: remaining,
				viewport: null,
				acceptDownloads: false,
				env,
				chromiumSandbox: true,
				ignoreDefaultArgs: ["--password-store=basic", "--use-mock-keychain"]
			});
		} catch (error) {
			if (channel === void 0 || !(error instanceof Error)) throw new AccountBrowserError("browser");
		}
	}
	throw new AccountBrowserError("browser");
}
function officialPage(page, platform) {
	const web = new URL(page.url());
	return web.origin === new URL(platform.home).origin || platform.composer !== void 0 && web.origin === new URL(platform.composer, platform.home).origin;
}
async function fillOfficialPassword(page, platform, password, timeout, signal) {
	const origin = new URL(platform.home).origin;
	if (signal.aborted || new URL(page.url()).origin !== origin) return false;
	const fields = page.locator("input[type=\"password\"]:not([autocomplete=\"new-password\"])").filter({ visible: true });
	if (await fields.count() !== 1) return false;
	const field = await fields.elementHandle({ timeout });
	if (!field) return false;
	try {
		if (!await field.evaluate((input, expected) => {
			if (!(input instanceof HTMLInputElement) || input.value || input.disabled || input.readOnly || location.origin !== expected) return false;
			const form = input.form;
			if (form && new URL(form.action, location.href).origin !== expected) return false;
			const buttons = (form ?? input.closest("[role=\"dialog\"]"))?.querySelectorAll("button, input[type=\"submit\"], [role=\"button\"]") ?? [];
			return /(?:^|\/)(?:login|signin|sign-in)(?:\/|$)/i.test(location.pathname) || Array.from(buttons).some((button) => {
				const label = (button instanceof HTMLInputElement ? button.value : button.textContent)?.trim();
				return label !== void 0 && /^(?:登录|登入|登錄|继续登录|log in|sign in)$/i.test(label);
			});
		}, origin) || signal.aborted || new URL(page.url()).origin !== origin) return false;
		await field.fill(password, { timeout });
		await page.bringToFront().catch(() => void 0);
		return true;
	} finally {
		await field.dispose();
	}
}
const signInRequired = {
	state: "signInRequired",
	issues: [{
		stage: "session",
		reason: "signInRequired"
	}]
};
const unverified = {
	state: "unverified",
	issues: [{
		stage: "identity",
		reason: "unverified"
	}]
};
function identityFailure(reason) {
	return reason === "signInRequired" ? signInRequired : {
		state: "unverified",
		issues: [{
			stage: "identity",
			reason
		}]
	};
}
function verifiedSnapshot(identity, name, snapshot, fallbackIssues) {
	if (!snapshot) return {
		state: "verified",
		identity,
		...accountDetails(name, void 0),
		...fallbackIssues && { issues: fallbackIssues }
	};
	const { issues, ...creator } = snapshot;
	const diagnostics = issues ?? fallbackIssues;
	return {
		state: "verified",
		identity,
		...accountDetails(name, creator.metrics.followers),
		creator,
		...diagnostics && { issues: diagnostics }
	};
}
function numericCreatorId(value) {
	if (typeof value === "string" && /^[1-9][0-9]{0,30}$/u.test(value)) return value;
	const number = creatorCount(value);
	if (number) return String(number);
}
async function verify(page, id, timeout, signal, collect) {
	if (signal.aborted || page.isClosed()) return unverified;
	const platform = platforms[id];
	let identityIssue;
	if (id === "bilibili") {
		const ownUrl = "https://api.bilibili.com/x/web-interface/nav";
		const reply = await readCreatorPayload(page, ownUrl, timeout);
		if (!reply.ok) identityIssue = identityFailure(reply.reason);
		const payload = reply.ok ? reply.payload : void 0;
		const account = object(payload?.data);
		if (payload?.code === 0 && account?.isLogin === true) {
			const identity = numericCreatorId(account.mid);
			const mid = identity === void 0 ? void 0 : creatorCount(Number(identity));
			if (!identity || !mid) return {
				state: "verified",
				...accountDetails(account.uname, void 0),
				issues: [{
					stage: "identity",
					reason: "unverified"
				}]
			};
			if (!collect) return verifiedSnapshot(identity, account.uname);
			const creator = await bilibiliCreatorSnapshot(page, mid, timeout);
			if (signal.aborted) return unverified;
			const refreshed = await readCreatorPayload(page, ownUrl, timeout);
			if (!refreshed.ok) return identityFailure(refreshed.reason);
			const current = refreshed.payload.code === 0 ? object(refreshed.payload.data) : void 0;
			if (current?.isLogin === false) return signInRequired;
			if (current?.isLogin !== true || numericCreatorId(current.mid) !== identity) return {
				state: "unverified",
				issues: [{
					stage: "identity",
					reason: current ? "mismatch" : "unverified"
				}]
			};
			return verifiedSnapshot(identity, account.uname, creator);
		}
		if (account?.isLogin === false || payload?.code === -101) return signInRequired;
	}
	if (id === "juejin") {
		const ownUrl = "https://api.juejin.cn/user_api/v1/user/get?aid=2608&uuid=0&spider=0";
		const request = { referer: "https://juejin.cn/" };
		const reply = await readCreatorPayload(page, ownUrl, timeout, request);
		if (!reply.ok) identityIssue = identityFailure(reply.reason);
		const payload = reply.ok ? reply.payload : void 0;
		const account = object(payload?.data);
		const identity = numericCreatorId(account?.user_id);
		if (payload?.err_no === 0 && account && identity) {
			if (!collect) return verifiedSnapshot(identity, account.user_name);
			const creator = await juejinCreatorSnapshot(page, identity, account, timeout);
			if (signal.aborted) return unverified;
			const refreshed = await readCreatorPayload(page, ownUrl, timeout, request);
			if (!refreshed.ok) return identityFailure(refreshed.reason);
			const current = refreshed.payload.err_no === 0 ? object(refreshed.payload.data) : void 0;
			if (numericCreatorId(current?.user_id) !== identity) return {
				state: "unverified",
				issues: [{
					stage: "identity",
					reason: current ? "mismatch" : "unverified"
				}]
			};
			return verifiedSnapshot(identity, account.user_name, creator);
		}
	}
	if (id === "zhihu") {
		const ownAccountUrl = "https://www.zhihu.com/api/v4/me";
		const reply = await readCreatorPayload(page, ownAccountUrl, timeout);
		if (!reply.ok) identityIssue = identityFailure(reply.reason);
		const account = reply.ok ? reply.payload : void 0;
		if (account && !account.error && typeof account.id === "string") {
			const identity = "zhihu:" + account.id;
			if (validIdentity(identity, id)) {
				if (!collect) return verifiedSnapshot(identity, account.name);
				const creator = await readZhihuCreator(page, account, timeout, signal);
				if (signal.aborted) return unverified;
				if (creator) {
					const refreshed = await readCreatorPayload(page, ownAccountUrl, timeout);
					if (!refreshed.ok) return identityFailure(refreshed.reason);
					const current = refreshed.payload;
					if (current.id !== account.id || current.error) return identityFailure(typeof current.id === "string" ? "mismatch" : "unverified");
				}
				return verifiedSnapshot(identity, account.name, creator);
			}
		}
	}
	if (identityIssue?.state === "signInRequired") return identityIssue;
	const url = new URL(page.url());
	if (id === "x" && officialPage(page, platform)) {
		let reported;
		const snapshot = await readXCreator(page, timeout, signal, collect, (issue) => {
			reported = issue;
		});
		if (reported?.reason === "signInRequired" || snapshot?.issues?.some((issue) => issue.stage === "session" && issue.reason === "signInRequired")) return signInRequired;
		if (reported?.reason === "mismatch") return {
			state: "unverified",
			issues: [reported]
		};
		if (snapshot?.issues?.some((issue) => issue.stage === "identity")) return {
			state: "unverified",
			issues: snapshot.issues
		};
		if (snapshot) return verifiedSnapshot(snapshot.identity, snapshot.name, snapshot.creator, snapshot.issues);
		if (reported) identityIssue = {
			state: "unverified",
			issues: [reported]
		};
		if (await page.getByTestId("SideNav_AccountSwitcher_Button").isVisible()) return {
			state: "verified",
			issues: [reported ?? {
				stage: "identity",
				reason: "unverified"
			}]
		};
	}
	const domestic = await readDomesticCreator(page, id, timeout, signal, collect);
	if (domestic?.state === "verified") return {
		...domestic,
		...accountDetails(domestic.name, domestic.creator?.metrics.followers)
	};
	if (domestic?.state === "signInRequired") return domestic;
	if (!officialPage(page, platform)) return domestic ?? identityIssue ?? {
		state: "unverified",
		issues: [{
			stage: "dashboard",
			reason: "navigation"
		}]
	};
	if (/(?:^|\/)(?:login|signin)(?:\/|$)/i.test(url.pathname)) return signInRequired;
	if (id === "douyin" && await hasDouyinVerification(page)) return signInRequired;
	const text = await page.locator("body").innerText({ timeout });
	if (/扫码登录|请先登录|账号密码登录|手机号登录|使用微信登录|登录后查看|登录超时|登录已过期/.test(text)) return signInRequired;
	if (id === "gongzhonghao" && url.pathname === "/cgi-bin/home" && /^[0-9]+$/.test(url.searchParams.get("token") ?? "") && /内容管理|发表记录|新的创作|草稿箱/.test(text)) return {
		state: "verified",
		...domestic?.issues && { issues: domestic.issues }
	};
	if (platform.dashboardPath?.test(url.pathname) && platform.markers && platform.markers.filter((marker) => text.includes(marker)).length >= 2) return {
		state: "verified",
		...domestic?.issues && { issues: domestic.issues }
	};
	return domestic ?? identityIssue ?? unverified;
}
/** Open, inspect, and remove browser profiles owned by the current DSH profile.
* Creator data is collected on explicit request. Failed reads leave saved observations available.
* @param profileDir - Current DSH profile directory.
* @param options - Browser deadlines and diagnostic owner.
* @returns The account route, creator data operations, publication operations, and browser disposer.
*/
function createPlatformAccounts(profileDir, options) {
	const pluginRoot = join(profileDir, "redfox-social");
	const root = join(pluginRoot, "platform-accounts");
	const bilibiliAttempts = join(root, "bilibili-submissions");
	const sessions = /* @__PURE__ */ new Map();
	const loginChecks = /* @__PURE__ */ new Map();
	const creatorSyncs = /* @__PURE__ */ new Map();
	const pending = /* @__PURE__ */ new Map();
	const lifetime = new AbortController();
	let disposed = false;
	function composerFiles(platform, ids, wechatDraft = false) {
		if (!ids.length) return wechatDraft ? void 0 : [];
		if (ids.length > (wechatDraft ? 12 : composerMediaLimit(platform))) return;
		const files = [];
		for (const id of ids) {
			const asset = options.readAsset(id);
			if (!asset || asset.kind !== "asset") return;
			files.push(asset);
		}
		if (!(wechatDraft ? supportsWechatDraftMedia(files) : supportsComposerMedia(platform, files))) return;
		const selected = [];
		for (const file of files) if (file.storage === "file" && isStudioVideoType(file.mediaType)) selected.push({
			name: basename(file.path),
			mimeType: file.mediaType,
			path: file.path
		});
		else {
			const data = readStudioAsset(file, STUDIO_ASSET_BYTES);
			if (!data) return;
			selected.push({
				name: file.title,
				mimeType: file.mediaType,
				buffer: Buffer.from(data.buffer, data.byteOffset, data.byteLength)
			});
		}
		return selected;
	}
	function release(platform, session) {
		sessions.delete(platform);
		session.lease.close();
	}
	async function readProfile(platform, browserOpen, includeData) {
		const profile = join(root, platform);
		const state = loginChecks.get(platform)?.state ?? (browserOpen ? "open" : "saved");
		try {
			if (!await directory(profile)) return { state: "empty" };
			const previous = await readVerification(profile, platform, includeData);
			return {
				state,
				...previous && { previous }
			};
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			return {
				state,
				storageError: true
			};
		}
	}
	async function status(platform) {
		const session = sessions.get(platform);
		const browserOpen = session !== void 0 && !session.closed;
		const { state, previous } = await readProfile(platform, browserOpen, false);
		if (state === "empty") return {
			platform,
			state,
			browserOpen: false
		};
		const verification = browserOpen && !session.verification?.signal.aborted ? session.verification : void 0;
		const verificationPrompt = verification && await readDouyinSmsPrompt(verification.page, verification.id).catch((error) => {
			if (!(error instanceof Error)) throw error;
		});
		const verifiedAt = loginChecks.get(platform)?.verifiedAt ?? previous?.verifiedAt;
		return {
			platform,
			browserOpen,
			state,
			...verifiedAt !== void 0 && { verifiedAt },
			...verification && {
				verificationPending: true,
				...verificationPrompt && { verificationPrompt }
			},
			...previous?.name && { name: previous.name }
		};
	}
	async function creatorStatus(platform) {
		let creatorSync = creatorSyncs.get(platform);
		const session = sessions.get(platform);
		const { state: accountState, previous, storageError } = await readProfile(platform, session !== void 0 && !session.closed, true);
		if (!creatorSync) try {
			creatorSync = await readCreatorSyncRecord(creatorSyncPath(platform));
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			creatorSync = failedSync({
				stage: "storage",
				reason: "storage"
			});
		}
		if (storageError && creatorSync?.state !== "syncing") creatorSync = creatorSync ? withSyncStorageIssue(creatorSync, false) : failedSync({
			stage: "storage",
			reason: "storage"
		});
		const sample = savedSample(previous);
		const history = previous?.creatorHistory ?? previous?.followerHistory?.map((row) => ({
			capturedAt: row.capturedAt,
			metrics: { followers: row.count }
		})) ?? [];
		return {
			platform,
			accountState,
			...creatorSync && { creatorSync },
			...sample && { creator: creatorProjection(sample, history) },
			...previous?.name && { name: previous.name }
		};
	}
	function creatorSyncPath(platform) {
		return join(root, `${platform}.creator-sync.json`);
	}
	async function clearCreatorSync(platform) {
		await rm(creatorSyncPath(platform), { force: true });
		creatorSyncs.delete(platform);
	}
	function accountStatuses() {
		return Promise.all(PLATFORM_ACCOUNT_IDS.map(status));
	}
	async function inspectPlatform(platform, session, page, signal, collect) {
		const checked = await verify(page, platform, options.timeoutMs, signal, collect).catch((error) => {
			if (!(error instanceof Error)) throw error;
			return {
				state: "unverified",
				issues: [{
					stage: "dashboard",
					reason: error.name === "TimeoutError" ? "timeout" : "unavailable"
				}]
			};
		});
		if (signal.aborted || session.closed) return;
		const profile = join(root, platform);
		const verifiedAt = checked.state === "verified" ? Date.now() : loginChecks.get(platform)?.verifiedAt;
		const creatorSignInRequired = checked.issues?.some((issue) => issue.stage === "session" && issue.reason === "signInRequired");
		loginChecks.set(platform, {
			state: creatorSignInRequired ? "signInRequired" : checked.state,
			...verifiedAt !== void 0 && { verifiedAt }
		});
		if (checked.state !== "verified" || verifiedAt === void 0) return {
			checked,
			accountChanged: false
		};
		const previous = await readVerification(profile, platform);
		if (signal.aborted || session.closed) return;
		const accountChanged = previous?.identity !== void 0 && checked.identity !== void 0 && previous.identity !== checked.identity;
		if (!previous || measuredCreator(checked.creator) || accountChanged) await saveVerification(profile, updatedVerification(checked, previous, verifiedAt));
		else if (checked.identity !== void 0 && previous.identity === checked.identity) {
			const creator = savedSample(previous);
			await saveVerification(profile, {
				...previous,
				verifiedAt,
				...checked.name && { name: checked.name },
				...creator && { creator }
			});
		}
		return {
			checked,
			accountChanged
		};
	}
	async function verifyLogin(platform, session, page, signal) {
		if ((await inspectPlatform(platform, session, page, signal, false))?.accountChanged) await clearCreatorSync(platform);
	}
	async function collectCreator(platform, session, page, signal) {
		const result = await inspectPlatform(platform, session, page, signal, true);
		if (!result) return failedSync({
			stage: "session",
			reason: "unavailable"
		});
		const { checked } = result;
		const sample = checked.state === "verified" ? measuredCreator(checked.creator) : void 0;
		const byStage = new Map((checked.issues ?? []).map((issue) => [issue.stage, issue]));
		const blocked = byStage.has("session") || byStage.has("dashboard") || byStage.has("identity");
		if (checked.state === "verified" && (sample || !blocked)) {
			if ((sample?.metrics.followers ?? sample?.approximateMetrics?.followers) === void 0 && !byStage.has("followers")) byStage.set("followers", {
				stage: "followers",
				reason: "missing"
			});
			if (sample?.recent === void 0 && !byStage.has("works")) byStage.set("works", {
				stage: "works",
				reason: "missing"
			});
		}
		if (!sample && !byStage.size) byStage.set("identity", {
			stage: "identity",
			reason: "unverified"
		});
		const issues = Array.from(byStage.values());
		return {
			state: sample ? issues.length ? "partial" : "synced" : "failed",
			checkedAt: Date.now(),
			issues
		};
	}
	async function perform(command, signal) {
		const { action, platform: id } = command;
		const profile = join(root, id);
		const platform = platforms[id];
		const reading = action === "sync-creator" || action === "verify";
		await ensureDirectory(pluginRoot);
		await ensureDirectory(root);
		let session = sessions.get(id);
		const lease = session?.lease ?? acquireLease(join(root, `${id}.sqlite`));
		try {
			const exists = await directory(profile);
			const submissionDir = join(root, `${id}-submissions`);
			const submissionPath = action === "submit" ? join(submissionDir, `${command.attemptId}.json`) : void 0;
			if (submissionPath !== void 0 && action === "submit") {
				await ensureDirectory(submissionDir);
				const previous = await readPublicationReceipt(submissionPath, command);
				if (previous) return previous;
				if (!exists) return {
					ok: false,
					state: "blocked",
					reason: "signInRequired"
				};
			}
			if (action === "platform-draft" && !exists) return { draftResult: {
				state: "blocked",
				reason: "signInRequired"
			} };
			if (action === "publication-handoff" && (id === "zhihu" || id === "juejin" || id === "xiaohongshu" || id === "bilibili")) {
				const path = join(submissionDir, `${command.postId}.json`);
				if (id === "bilibili" && command.retryId !== void 0 ? await readPublicationReceipt(path, {
					platform: id,
					draft: command.draft,
					retryId: command.retryId
				}) : await lstat(path).catch((error) => {
					if (!absent(error)) throw error;
				})) return {
					prepared: false,
					preparationReason: command.retryId !== void 0 ? "retryUnavailable" : "composer"
				};
			}
			if (action === "clear") {
				if (session && !session.closed) await session.context.close().catch(() => {
					throw new AccountBrowserError("browser");
				});
				if (exists) await rm(profile, {
					recursive: true,
					force: true
				});
				loginChecks.delete(id);
				await clearCreatorSync(id);
				return;
			}
			if (reading && !exists) {
				if (action === "sync-creator") return { creatorSync: failedSync({
					stage: "session",
					reason: "signInRequired"
				}) };
				return;
			}
			const submissionImages = action === "submit" ? composerFiles(id, command.platform === "x" ? command.mediaAssets : command.draft.mediaAssets ?? []) : [];
			if (submissionImages === void 0) return {
				ok: false,
				state: "blocked",
				reason: "media"
			};
			const draftImages = action === "platform-draft" ? composerFiles(id, command.draft.mediaAssets ?? [], id === "gongzhonghao") : [];
			if (draftImages === void 0) return { draftResult: {
				state: "blocked",
				reason: "media"
			} };
			if (!exists) await ensureDirectory(profile);
			if (!session || session.closed) {
				const context = await openBrowser(profile, options.timeoutMs);
				const opened = {
					context,
					lease,
					closed: false
				};
				sessions.set(id, opened);
				context.once("close", () => {
					opened.closed = true;
					if (sessions.get(id) === opened && !pending.has(id)) release(id, opened);
				});
				session = opened;
			}
			const pages = session.context.pages();
			const existing = reading ? pages.findLast((page) => !page.isClosed() && officialPage(page, platform)) : pages.find((page) => !page.isClosed() && officialPage(page, platform));
			const compose = action === "publish" || action === "submit" || action === "publication-handoff" || action === "platform-draft";
			const target = compose ? new URL(platform.composer ?? platform.home, platform.home).href : platform.home;
			const page = (compose ? void 0 : existing) ?? pages.find((value) => value.url() === "about:blank") ?? await session.context.newPage().catch((error) => {
				if (!(error instanceof Error)) throw error;
				throw new AccountBrowserError("browser");
			});
			if (page !== existing && !(action === "sync-creator" && id !== "x" && id !== "zhihu")) {
				const navigate = (url) => page.goto(url, {
					waitUntil: "domcontentloaded",
					timeout: options.timeoutMs
				});
				await (async () => {
					const response = await navigate(target);
					if (response && response.status() >= 400) {
						if (target === platform.home) throw new AccountBrowserError("navigation");
						const fallback = await navigate(platform.home);
						if (fallback && fallback.status() >= 400) throw new AccountBrowserError("navigation");
					}
				})().catch((error) => {
					if (!(error instanceof Error)) throw error;
					throw new AccountBrowserError("navigation", {
						stage: "dashboard",
						reason: error.name === "TimeoutError" ? "timeout" : "navigation"
					});
				});
			}
			if (action === "publication-handoff") {
				let prepared;
				let preparationReason = "editorContent";
				if (id === "bilibili" || id === "xiaohongshu") {
					const files = composerFiles(id, command.draft.mediaAssets ?? []);
					if (!files?.length) return {
						prepared: false,
						preparationReason: "media"
					};
					const transfer = await prepareDomesticComposer(page, id, target, command.draft, files, files.some((file) => isStudioVideoType(file.mimeType)) ? options.uploadTimeoutMs : options.timeoutMs, signal);
					prepared = transfer.prepared && transfer.mediaSelected === files.length;
					preparationReason = transfer.prepared ? "media" : transfer.preparationReason;
				} else prepared = await prepareComposerDraft(page, id, target, command.draft, [], options.timeoutMs, signal);
				if (prepared && !signal.aborted) command.onPrepared(page);
				await page.bringToFront().catch(() => {
					throw new AccountBrowserError("browser");
				});
				if (signal.aborted) return {
					prepared: false,
					preparationReason: "offline"
				};
				return prepared ? { prepared: true } : {
					prepared: false,
					preparationReason
				};
			}
			if (!reading) await page.bringToFront().catch(() => {
				throw new AccountBrowserError("browser");
			});
			if (action === "platform-draft") return { draftResult: await (command.platform === "gongzhonghao" ? saveWechatBrowserDraft : saveToutiaoBrowserDraft)(page, command.draft, draftImages, options.timeoutMs, signal, command.reserve) };
			if (submissionPath !== void 0 && action === "submit") switch (command.platform) {
				case "x": return await submitXFromBrowser(page, submissionPath, command, submissionImages, options.timeoutMs, options.uploadTimeoutMs, signal);
				case "zhihu": return await submitZhihuFromBrowser(page, submissionPath, command, options.timeoutMs, signal);
				case "jinritoutiao": return await submitToutiaoFromBrowser(page, submissionPath, command, submissionImages, options.timeoutMs, signal);
				case "juejin": return await submitJuejinFromBrowser(page, submissionPath, command, options.timeoutMs, signal);
				case "xiaohongshu":
				case "douyin": return await submitDomesticMediaFromBrowser(page, target, submissionPath, command, submissionImages, options.timeoutMs, options.uploadTimeoutMs, signal, (visible) => {
					if (!session || command.platform !== "douyin") return;
					if (visible) session.verification = {
						id: randomUUID(),
						page,
						signal
					};
					else if (session.verification?.page === page) delete session.verification;
				});
				case "kuaishou":
				case "shipinhao": return await submitCreatorVideoFromBrowser(page, target, submissionPath, command, submissionImages, options.timeoutMs, options.uploadTimeoutMs, signal);
			}
			if (action === "publish" && command.draft !== void 0) try {
				const files = composerFiles(id, command.draft.mediaAssets ?? []);
				if (!files) return {
					prepared: false,
					preparationReason: "media"
				};
				const domestic = domesticMediaComposers.find((item) => item === id);
				if (domestic) return await prepareDomesticComposer(page, domestic, target, command.draft, files, files.some((file) => isStudioVideoType(file.mimeType)) ? options.uploadTimeoutMs : options.timeoutMs, signal);
				const prepared = await prepareComposerDraft(page, id, target, command.draft, files, files.some((file) => isStudioVideoType(file.mimeType)) ? options.uploadTimeoutMs : options.timeoutMs, signal);
				return {
					prepared,
					...prepared && files.length > 0 && { mediaSelected: files.length },
					...!prepared && { preparationReason: signal.aborted ? "offline" : "editorContent" }
				};
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				return {
					prepared: false,
					preparationReason: signal.aborted ? "offline" : "composer"
				};
			}
			if (action === "verify") await verifyLogin(id, session, page, signal);
			if (action === "sync-creator") return { creatorSync: await collectCreator(id, session, page, signal) };
		} finally {
			if (session?.closed) release(id, session);
			else if (!session) lease.close();
		}
	}
	function json(result, statusCode = 200) {
		return Response.json(result, {
			status: statusCode,
			headers: { "cache-control": "no-store" }
		});
	}
	return {
		listCreatorData() {
			return Promise.all(PLATFORM_ACCOUNT_IDS.map(creatorStatus));
		},
		async syncCreatorData(platform, signal) {
			const control = AbortSignal.any([signal, lifetime.signal]);
			if (control.aborted || pending.has(platform)) {
				const reason = control.aborted ? "unavailable" : "busy";
				return {
					...await creatorStatus(platform),
					creatorSync: failedSync({
						stage: "session",
						reason
					})
				};
			}
			creatorSyncs.set(platform, { state: "syncing" });
			const operation = (async () => {
				let result;
				try {
					const outcome = await perform({
						action: "sync-creator",
						platform
					}, control);
					result = outcome && "creatorSync" in outcome ? outcome.creatorSync : failedSync({
						stage: "session",
						reason: "unavailable"
					});
				} catch (error) {
					if (!(error instanceof Error)) throw error;
					const reason = error instanceof AccountBrowserError ? error.reason : "storage";
					if (reason === "busy") return {
						...await creatorStatus(platform),
						creatorSync: failedSync({
							stage: "session",
							reason
						})
					};
					options.report(reason, platform);
					result = failedSync((error instanceof AccountBrowserError ? error.creatorIssue : void 0) ?? (reason === "storage" ? {
						stage: "storage",
						reason
					} : {
						stage: "session",
						reason: reason === "browser" ? reason : "unavailable"
					}));
				}
				try {
					await saveCreatorSyncRecord(creatorSyncPath(platform), result);
				} catch (error) {
					if (!(error instanceof Error)) throw error;
					options.report("storage", platform);
					result = withSyncStorageIssue(result, true);
				}
				creatorSyncs.set(platform, result);
				return creatorStatus(platform);
			})();
			pending.set(platform, operation);
			try {
				return await operation;
			} finally {
				pending.delete(platform);
				if (creatorSyncs.get(platform)?.state === "syncing") creatorSyncs.delete(platform);
				const session = sessions.get(platform);
				if (session?.closed) release(platform, session);
			}
		},
		readBilibiliAttempt(id, draft, retryId) {
			return readPublicationReceipt(join(bilibiliAttempts, `${id}.json`), {
				platform: "bilibili",
				draft,
				...retryId && { retryId }
			});
		},
		async submitBilibiliHandoff(page, id, draft, approved, signal, batch, retryId) {
			const live = sessions.get("bilibili");
			if (disposed || signal.aborted || !live || live.closed || page.isClosed() || page.context() !== live.context) return {
				ok: false,
				state: "blocked",
				reason: "offline"
			};
			if (pending.has("bilibili")) return {
				ok: false,
				state: "blocked",
				reason: "busy"
			};
			const control = AbortSignal.any([signal, lifetime.signal]);
			const operation = (async () => {
				const path = join(bilibiliAttempts, `${id}.json`);
				await ensureDirectory(bilibiliAttempts);
				return await readPublicationReceipt(path, {
					platform: "bilibili",
					draft,
					...retryId && { retryId }
				}) ?? await submitBilibiliReview(page, path, draft, approved, options.timeoutMs, control, batch, retryId);
			})();
			pending.set("bilibili", operation);
			try {
				return await operation;
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				options.report("storage", "bilibili");
				return {
					ok: false,
					state: "uncertain",
					reason: "receipt"
				};
			} finally {
				pending.delete("bilibili");
				if (live.closed) release("bilibili", live);
			}
		},
		async fillPassword(platform, password, signal) {
			if (disposed || signal.aborted) return "loginRequired";
			if (pending.has(platform)) return "busy";
			const session = sessions.get(platform);
			if (!session || session.closed) return "loginRequired";
			const control = AbortSignal.any([signal, lifetime.signal]);
			const operation = (async () => {
				const tabs = session.context.pages().filter((page) => !page.isClosed() && officialPage(page, platforms[platform]));
				for (const page of tabs.reverse()) {
					if (control.aborted) break;
					if (await fillOfficialPassword(page, platforms[platform], password, options.timeoutMs, control)) return true;
				}
				return false;
			})();
			pending.set(platform, operation);
			try {
				return await operation ? "filled" : "loginRequired";
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				return "loginRequired";
			} finally {
				pending.delete(platform);
				if (session.closed) release(platform, session);
			}
		},
		async fetch(request) {
			let platform;
			let preparation;
			try {
				if (disposed) return json({
					ok: false,
					reason: "offline"
				}, 503);
				if (request.method === "POST") {
					const action = parseAction(await request.json().catch(() => void 0));
					if (!action) return json({
						ok: false,
						reason: "invalid"
					}, 400);
					if (action.action === "douyin-sms") {
						const session = sessions.get("douyin");
						const verification = session?.verification;
						if (options.allowPublishing === false || !session || !verification || verification.id !== action.id) return json({
							ok: false,
							reason: "invalid"
						}, 409);
						if (verification.busy) return json({
							ok: false,
							reason: "busy"
						}, 409);
						const active = () => !disposed && !session.closed && !request.signal.aborted && !verification.signal.aborted && session.verification === verification && sessions.get("douyin") === session;
						verification.busy = true;
						try {
							if (await actOnDouyinSms(verification.page, action, options.timeoutMs, active)) return json({
								ok: true,
								accounts: []
							});
							return json({
								ok: false,
								reason: "invalid"
							}, 409);
						} catch (error) {
							if (!(error instanceof Error)) throw error;
							return json({
								ok: false,
								reason: "browser"
							}, 409);
						} finally {
							delete verification.busy;
						}
					}
					if (action.action === "publish" && options.allowPublishing === false) return json({
						ok: false,
						reason: "invalid"
					}, 400);
					if (disposed) return json({
						ok: false,
						reason: "offline"
					}, 503);
					platform = action.platform;
					if (pending.has(platform)) return json({
						ok: false,
						reason: "busy"
					}, 409);
					const operation = perform(action, AbortSignal.any([request.signal, lifetime.signal]));
					pending.set(platform, operation);
					try {
						const outcome = await operation;
						if (outcome && "prepared" in outcome) preparation = outcome;
					} finally {
						pending.delete(platform);
					}
				}
				return json({
					ok: true,
					accounts: await accountStatuses(),
					...preparation
				});
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				const reason = error instanceof AccountBrowserError ? error.reason : "storage";
				if (reason !== "busy") options.report(reason, platform);
				return json({
					ok: false,
					reason
				}, reason === "busy" ? 409 : 503);
			}
		},
		async submit(command, signal) {
			if (disposed || signal.aborted) return {
				ok: false,
				state: "blocked",
				reason: "offline"
			};
			const { platform } = command;
			if (pending.has(platform)) return {
				ok: false,
				state: "blocked",
				reason: "busy"
			};
			const operation = perform(command, AbortSignal.any([signal, lifetime.signal]));
			pending.set(platform, operation);
			try {
				const submitted = await operation;
				return submitted && "state" in submitted ? submitted : {
					ok: false,
					state: "blocked",
					reason: "storage"
				};
			} catch (error) {
				const reason = error instanceof AccountBrowserError ? error.reason : "storage";
				if (reason !== "busy") options.report(reason, platform);
				return {
					ok: false,
					state: "blocked",
					reason
				};
			} finally {
				pending.delete(platform);
			}
		},
		async prepareHandoff(platform, postId, draft, signal, onPrepared, retryId) {
			if (disposed || signal.aborted) return {
				prepared: false,
				reason: "offline"
			};
			if (pending.has(platform)) return {
				prepared: false,
				reason: "busy"
			};
			const operation = perform({
				action: "publication-handoff",
				platform,
				postId,
				draft,
				onPrepared,
				...retryId && { retryId }
			}, AbortSignal.any([signal, lifetime.signal]));
			pending.set(platform, operation);
			try {
				const result = await operation;
				if (result && "prepared" in result) return result.prepared ? { prepared: true } : {
					prepared: false,
					reason: result.preparationReason ?? "composer"
				};
				return {
					prepared: false,
					reason: "composer"
				};
			} catch (error) {
				const reason = error instanceof AccountBrowserError ? error.reason : "navigation";
				if (reason !== "busy") options.report(reason, platform);
				return {
					prepared: false,
					reason
				};
			} finally {
				pending.delete(platform);
			}
		},
		async savePlatformDraft(platform, draft, signal, reserve) {
			if (disposed || signal.aborted || pending.has(platform)) return {
				state: "blocked",
				reason: "unavailable"
			};
			let claimed = false;
			const operation = perform({
				action: "platform-draft",
				platform,
				draft,
				reserve: () => {
					claimed = reserve();
					return claimed;
				}
			}, AbortSignal.any([signal, lifetime.signal]));
			pending.set(platform, operation);
			try {
				const result = await operation;
				return result && "draftResult" in result ? result.draftResult : { state: "uncertain" };
			} catch (error) {
				options.report(error instanceof AccountBrowserError ? error.reason : "navigation", platform);
				return claimed ? { state: "uncertain" } : {
					state: "blocked",
					reason: "unavailable"
				};
			} finally {
				pending.delete(platform);
			}
		},
		async dispose() {
			disposed = true;
			lifetime.abort();
			await Promise.allSettled(pending.values());
			await Promise.all([...sessions].map(async ([platform, session]) => {
				try {
					await session.context.close();
				} catch (error) {
					options.report("browser", platform);
				}
			}));
		}
	};
}
//#endregion
//#region lib/types/platform-passwords.js
/** Store author-provided login passwords in DSH credentials and pass them to the designated first-party browser. */
function key(platform) {
	return credentialKey("redfox-social", `${platform}-login`);
}
function isPassword(value) {
	return typeof value === "string" && value.length > 0 && value.length <= 1024 && !/[\0\r\n]/.test(value);
}
function reply(result, status = 200) {
	return Response.json(result, {
		status,
		headers: { "cache-control": "no-store" }
	});
}
/** Create the password route without exposing secrets in any response.
* @param credentials - DSH's persistent profile credential provider.
* @param fill - Fill a unique sign-in field in the already open creator browser.
* @returns The owner-only GET and POST handler.
*/
function platformPasswordRoute(credentials, fill) {
	return async (request) => {
		try {
			if (request.method === "POST") {
				const input = editorialObject(await request.json().catch(() => void 0));
				if (!input || !isPlatformAccountId(input.platform)) return reply({
					ok: false,
					reason: "invalid"
				}, 400);
				const platform = input.platform;
				const id = key(platform);
				if (input.action === "save" && isPassword(input.password)) {
					const password = input.password;
					await credentials.modifyRecord(id, async () => ({
						kind: "grant",
						payload: { password }
					}));
				} else if (input.action === "remove") await credentials.deleteRecord(id);
				else if (input.action === "fill") {
					const record = await credentials.readRecord(id);
					const password = record?.kind === "grant" ? editorialObject(record.payload)?.password : void 0;
					if (!isPassword(password)) return reply({
						ok: false,
						reason: "invalid"
					}, 400);
					const outcome = await fill(platform, password, request.signal);
					if (outcome !== "filled") return reply({
						ok: false,
						reason: outcome
					}, 409);
				} else return reply({
					ok: false,
					reason: "invalid"
				}, 400);
			}
			const stored = new Set((await credentials.listRecords()).filter((entry) => entry.kind === "grant").map((entry) => entry.key));
			return reply({
				ok: true,
				saved: PLATFORM_ACCOUNT_IDS.filter((platform) => stored.has(key(platform)))
			});
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			return reply({
				ok: false,
				reason: "storage"
			}, 503);
		}
	};
}
//#endregion
//#region lib/types/provider.js
function failure$1(code) {
	if ([
		401,
		3103,
		3105,
		3106
	].includes(code)) return "auth";
	if (code === 403) return "forbidden";
	if ([
		3201,
		3202,
		3210
	].includes(code)) return "balance";
	if (code === 429 || code === 4004) return "rateLimit";
	if ([
		400,
		1001,
		1002,
		1003
	].includes(code)) return "providerParameters";
	return "provider";
}
/** Decode a provider response within a byte limit.
* @param response - Response whose body belongs to the caller.
* @param limit - Maximum bytes to accept.
* @returns UTF-8 text or undefined if the body exceeds the limit.
*/
async function readResponseBody(response, limit) {
	const reader = response.body?.getReader();
	if (!reader) return "";
	const chunks = [];
	let bytes = 0;
	try {
		for (;;) {
			const read = await reader.read();
			if (read.done) return Buffer.concat(chunks, bytes).toString("utf8");
			bytes += read.value.byteLength;
			if (bytes > limit) {
				await reader.cancel();
				return;
			}
			chunks.push(read.value);
		}
	} finally {
		reader.releaseLock();
	}
}
/** Forward one request with no automatic retry and preserve exact JSON numbers.
* @param query - Resolved catalog entry and its serialized request.
* @param key - Host-owned credential for RedFox.
* @param send - Fetch transport.
* @param signal - Caller, timeout, and plugin lifetime cancellation.
* @param maxBytes - Maximum UTF-8 bytes accepted from RedFox.
* @returns Original JSON text on success or a safe structured failure.
*/
async function requestRedfox(query, key, send, signal, maxBytes = 4 * 1024 * 1024) {
	try {
		signal.throwIfAborted();
		const headers = {
			REDFOX_API_KEY: key,
			accept: "application/json"
		};
		const response = await send(query.url, {
			method: query.method,
			signal,
			redirect: "error",
			...query.body === void 0 ? { headers } : {
				headers: {
					...headers,
					"content-type": "application/json"
				},
				body: query.body
			}
		});
		const body = await readResponseBody(response, maxBytes);
		if (body === void 0) return {
			ok: false,
			reason: "tooLarge"
		};
		let payload;
		try {
			payload = JSON.parse(body);
		} catch (error) {
			if (!(error instanceof SyntaxError)) throw error;
			return response.ok ? {
				ok: false,
				reason: "invalidResponse"
			} : {
				ok: false,
				reason: failure$1(response.status),
				code: response.status
			};
		}
		const rawCode = payload && typeof payload === "object" && "code" in payload ? payload.code : void 0;
		const code = typeof rawCode === "number" && Number.isSafeInteger(rawCode) ? rawCode : void 0;
		if (code !== void 0 && code !== 2e3 && code !== 200) return {
			ok: false,
			reason: failure$1(code),
			code
		};
		if (!response.ok) return {
			ok: false,
			reason: failure$1(response.status),
			code: response.status
		};
		if (payload === null || typeof payload !== "object") return {
			ok: false,
			reason: "invalidResponse"
		};
		return {
			ok: true,
			body: body.replaceAll(key, "[redacted]")
		};
	} catch (error) {
		if (signal.aborted) {
			const reason = signal.reason;
			return {
				ok: false,
				reason: reason instanceof DOMException && reason.name === "TimeoutError" ? "timeout" : "cancelled"
			};
		}
		if (error instanceof Error) return {
			ok: false,
			reason: "network"
		};
		throw error;
	}
}
//#endregion
//#region lib/types/public-trends.js
/** Public ranking sources and the result shared by home and the radar. */
/** Owner-only public ranking route. */
const PUBLIC_TRENDS_PATH = "/api/redfox-social.public-trends";
/** Platform identifiers supported by the built-in public ranking provider. */
const publicTrendPlatforms = [
	"weibo",
	"douyin",
	"zhihu",
	"aihot",
	"bilibili",
	"baidu",
	"jinritoutiao"
];
/** Rankings selected by default on the workbench home. */
const homeTrendPlatforms = [
	"weibo",
	"douyin",
	"zhihu",
	"aihot"
];
/** Parse an item from a Host response before showing it in the Client.
* @param value - The item fields returned by the ranking route.
* @returns A title with a validated HTTPS link when present.
*/
function readPublicTrendItem(value) {
	const row = editorialObject(value);
	if (typeof row?.title !== "string" || !row.title.trim() || row.title.length > 160 || typeof row.url !== "string" || row.url.length > 2048) return;
	if (row.url) try {
		const link = new URL(row.url);
		if (link.protocol !== "https:" || link.username || link.password) return;
	} catch (error) {
		if (error instanceof TypeError) return;
		throw error;
	}
	const heat = typeof row.heat === "string" && row.heat.length <= 50 ? row.heat : void 0;
	const rank = typeof row.rank === "number" && Number.isInteger(row.rank) && row.rank >= 1 && row.rank <= 10 ? row.rank : void 0;
	return {
		title: row.title,
		url: row.url,
		...heat && { heat },
		...rank && { rank }
	};
}
//#endregion
//#region lib/types/public-trend-feed.js
/** Fetch public rankings through fixed endpoints with independent fallback and cache per platform. */
const feeds = {
	weibo: ["https://v2.xxapi.cn/api/weibohot", "https://60s.viki.moe/v2/weibo"],
	douyin: ["https://v2.xxapi.cn/api/douyinhot", "https://60s.viki.moe/v2/douyin"],
	zhihu: [`https://api.zhihu.com/topstory/hot-list?limit=10`, "https://60s.viki.moe/v2/zhihu"],
	aihot: ["https://aihot.news/api/v1/hot-topics"],
	bilibili: ["https://v2.xxapi.cn/api/bilibilihot", "https://60s.viki.moe/v2/bili"],
	baidu: ["https://v2.xxapi.cn/api/baiduhot", "https://60s.viki.moe/v2/baidu/hot"],
	jinritoutiao: ["https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc", "https://60s.viki.moe/v2/toutiao"]
};
function sourceLink(value) {
	if (!value) return "";
	try {
		const url = new URL(value);
		if (url.protocol !== "https:" || url.username || url.password || url.href.length > 2048) return "";
		if (url.hostname === "api.zhihu.com" && /^\/questions\/\d+$/u.test(url.pathname)) return "https://www.zhihu.com/question/" + url.pathname.split("/").at(-1);
		return url.href;
	} catch (error) {
		if (error instanceof TypeError) return "";
		throw error;
	}
}
function readItems(value) {
	const payload = providerRecord(value);
	if (!payload || payload.code !== void 0 && payload.code !== 200 && payload.code !== "200") return [];
	const data = providerRecord(payload.data);
	const rows = Array.isArray(payload.data) ? payload.data : data?.list ?? data?.data;
	if (!Array.isArray(rows)) return [];
	const seen = /* @__PURE__ */ new Set();
	const items = [];
	for (const value of rows) {
		const row = providerRecord(value);
		const target = providerRecord(row?.target);
		const metrics = providerRecord(target?.metrics_area);
		const name = typeof value === "string" ? value : row && firstProviderText(row, [
			"title",
			"Title",
			"word",
			"name",
			"keyword"
		]) || target && firstProviderText(target, ["title"]);
		if (!name?.trim()) continue;
		const title = name.trim().slice(0, 160);
		if (seen.has(title)) continue;
		const item = readPublicTrendItem({
			title,
			url: sourceLink(row && firstProviderText(row, [
				"url",
				"Url",
				"link",
				"mobil_url"
			]) || target && firstProviderText(target, ["url"])),
			heat: (row && firstProviderText(row, [
				"hot",
				"hot_value",
				"HotValue",
				"hotValue",
				"num",
				"detail_text"
			]) || metrics && firstProviderText(metrics, ["text"]))?.slice(0, 50)
		});
		if (!item) continue;
		seen.add(title);
		items.push(item);
		if (items.length === 10) break;
	}
	return items;
}
function aihotLink(value) {
	const link = sourceLink(typeof value === "string" ? value : void 0);
	return link && new URL(link).origin === "https://aihot.news" ? link : "";
}
function readAiHotItems(value) {
	const payload = providerRecord(value);
	if (payload?.schemaVersion !== 1 || !Array.isArray(payload.items) || payload.items.length > 10) return;
	const ranked = /* @__PURE__ */ new Map();
	for (const value of payload.items) {
		const row = providerRecord(value);
		const links = providerRecord(row?.links);
		const item = readPublicTrendItem({
			title: typeof row?.title === "string" ? row.title.trim().slice(0, 160) : row?.title,
			url: aihotLink(links?.story) || aihotLink(links?.aihot) || "https://aihot.news/hot",
			rank: row?.rank
		});
		if (!item?.rank || item.rank > 10 || ranked.has(item.rank)) return;
		ranked.set(item.rank, item);
	}
	return [...ranked].sort(([left], [right]) => left - right).map(([, item]) => item);
}
function retryTime(value, now) {
	if (!value) return 0;
	if (/^\d{1,10}$/u.test(value)) return now + Number(value) * 1e3;
	return Date.parse(value) || 0;
}
/** Create one profile's public ranking reader.
* @param lifetime - Cancels work when the plugin unloads.
* @param options - Provider deadline, response size, and cache retention policy.
* @returns A reader that shares a single in-flight fetch per source.
*/
function createPublicTrendReader(lifetime, options) {
	const entries = /* @__PURE__ */ new Map();
	function render(platform, entry) {
		const observed = entry.observation;
		if (!observed || Date.now() - observed.capturedAt >= options.staleMs) return {
			platform,
			status: "unavailable"
		};
		return {
			...observed,
			platform,
			status: entry.failed ? "stale" : "fresh"
		};
	}
	async function poll(platform, entry) {
		for (const url of feeds[platform]) {
			if (lifetime.aborted) break;
			try {
				const signal = AbortSignal.any([lifetime, AbortSignal.timeout(options.timeoutMs)]);
				const headers = {
					accept: "application/json",
					...entry.etag && { "if-none-match": entry.etag }
				};
				const response = await fetch(url, {
					redirect: "error",
					headers,
					signal
				});
				if (response.status === 304 && entry.observation) {
					entry.observation = {
						...entry.observation,
						capturedAt: Date.now()
					};
					entry.attempt = entry.observation.capturedAt;
					entry.failed = false;
					entry.retryAt = 0;
					return render(platform, entry);
				}
				if (!response.ok) {
					if (platform === "aihot" && (response.status === 429 || response.status === 503)) entry.retryAt = retryTime(response.headers.get("retry-after"), Date.now());
					await response.body?.cancel();
					continue;
				}
				const body = await readResponseBody(response, options.maxResponseBytes);
				if (!body) continue;
				const payload = JSON.parse(body);
				const items = platform === "aihot" ? readAiHotItems(payload) : readItems(payload);
				if (items && (items.length || platform === "aihot")) {
					entry.observation = {
						items,
						capturedAt: Date.now()
					};
					entry.failed = false;
					entry.attempt = entry.observation.capturedAt;
					entry.retryAt = 0;
					if (platform === "aihot") entry.etag = response.headers.get("etag") ?? void 0;
					return render(platform, entry);
				}
			} catch (error) {
				if (!(error instanceof Error)) throw error;
			}
		}
		entry.attempt = Date.now();
		entry.failed = true;
		return render(platform, entry);
	}
	return async function read(platform, refresh) {
		const entry = entries.get(platform) ?? {
			attempt: 0,
			failed: false
		};
		entries.set(platform, entry);
		if (entry.pending) return entry.pending;
		const now = Date.now();
		const minimumInterval = platform === "aihot" ? 6e4 : 3e4;
		const interval = entry.failed || refresh ? minimumInterval : Math.max(options.cacheMs, minimumInterval);
		if (now < (entry.retryAt ?? 0) || now - entry.attempt < interval) return render(platform, entry);
		entry.pending = poll(platform, entry).finally(() => {
			entry.pending = void 0;
		});
		return entry.pending;
	};
}
//#endregion
//#region lib/types/radar-feed-parser.js
/** Normalize public RSS, Atom, RDF, and JSON subscriptions without rendering their content. */
const atom = "http://www.w3.org/2005/Atom";
const rdf = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
const rssOne = "http://purl.org/rss/1.0/";
const xml = "http://www.w3.org/XML/1998/namespace";
function linkOf(value, base) {
	if (!value?.trim() || value.length > 2048) return "";
	try {
		const url = new URL(value.trim(), base);
		return url.protocol === "https:" && !url.username && !url.password && url.href.length <= 2048 ? url.href : "";
	} catch (error) {
		if (error instanceof TypeError) return "";
		throw error;
	}
}
function attribute(tag, name, uri = "") {
	return Object.values(tag.attributes).find((item) => item.local === name && item.uri === uri)?.value;
}
function addItem(items, seen, text, url) {
	const title = text.trim().replace(/\s+/gu, " ").slice(0, 160);
	if (!title || seen.has(title) || items.length >= 10) return;
	const item = readPublicTrendItem({
		title,
		url
	});
	if (!item) return;
	seen.add(title);
	items.push(item);
}
function readJson(text, base) {
	const payload = JSON.parse(text);
	const rows = Array.isArray(payload) ? payload : editorialObject(payload)?.items;
	if (!Array.isArray(rows)) throw new Error("Subscription has no item list");
	const items = [];
	const seen = /* @__PURE__ */ new Set();
	for (const row of rows) {
		const item = editorialObject(row);
		if (typeof item?.title !== "string") continue;
		const link = typeof item.url === "string" ? item.url : typeof item.external_url === "string" ? item.external_url : void 0;
		addItem(items, seen, item.title, linkOf(link, base));
		if (items.length === 10) break;
	}
	return items;
}
function readXml(text, url) {
	const items = [];
	const seen = /* @__PURE__ */ new Set();
	const stack = [];
	let format;
	let entry;
	let field;
	let nodes = 0;
	const parser = new SaxesParser({ xmlns: true });
	parser.on("doctype", () => {
		throw new Error("DTD declarations are unsupported");
	});
	parser.on("opentag", (tag) => {
		if (++nodes > 12e3 || stack.length >= 32) throw new Error("Subscription XML is too complex");
		const base = stack.at(-1)?.base ?? url;
		stack.push({
			name: tag.local,
			base: linkOf(attribute(tag, "base", xml), base) || base
		});
		const depth = stack.length;
		if (depth === 1) if (tag.local === "feed" && tag.uri === atom) format = "atom";
		else if (tag.local === "rss" && !tag.uri) format = "rss";
		else if (tag.local === "RDF" && tag.uri === rdf) format = "rdf";
		else throw new Error("Unrecognized subscription format");
		if (items.length >= 10) return;
		if (format === "atom" ? depth === 2 && tag.local === "entry" && tag.uri === atom : format === "rdf" ? depth === 2 && tag.local === "item" && tag.uri === rssOne : depth === 3 && stack[1]?.name === "channel" && tag.local === "item" && !tag.uri) {
			entry = {
				depth,
				title: "",
				link: ""
			};
			return;
		}
		if (!entry || depth !== entry.depth + 1) return;
		const entryBase = stack.at(-1)?.base ?? base;
		if (tag.local === "title" && !entry.title) field = {
			key: "title",
			depth,
			text: "",
			base: entryBase
		};
		if (tag.local !== "link" || entry.link) return;
		if (format === "atom") {
			const rel = attribute(tag, "rel");
			if (!rel || rel === "alternate") entry.link = linkOf(attribute(tag, "href"), entryBase);
		} else field = {
			key: "link",
			depth,
			text: "",
			base: entryBase
		};
	});
	function append(value) {
		if (field && field.text.length < 2048) field.text += value.slice(0, 2048 - field.text.length);
	}
	parser.on("text", append);
	parser.on("cdata", append);
	parser.on("closetag", () => {
		const depth = stack.length;
		if (entry && field?.depth === depth) {
			if (field.key === "title") entry.title = field.text;
			else entry.link = linkOf(field.text, field.base);
			field = void 0;
		}
		if (entry?.depth === depth) {
			addItem(items, seen, entry.title, entry.link);
			entry = void 0;
		}
		stack.pop();
	});
	parser.write(text).close();
	if (!format) throw new Error("Subscription has no root element");
	return items;
}
/** Decode one subscription's ordered topics for the radar.
* @param kind - The owner-selected feed format.
* @param body - Bounded decoded response text.
* @param url - Final response address used to resolve relative links.
* @returns Up to ten safe topic titles and links in source order.
*/
function parseRadarFeed(kind, body, url) {
	return kind === "json" ? readJson(body, url) : readXml(body, url);
}
//#endregion
//#region lib/types/radar-sources.js
/** Owner-only route for managing trend sources. */
const RADAR_SOURCES_PATH = "/api/redfox-social.radar-sources";
/** Owner-only route for the current results of configured subscriptions. */
const RADAR_FEEDS_PATH = "/api/redfox-social.radar-feeds";
/** Bounds for source names and pasted topics. */
const radarLimits = {
	sources: 8,
	name: 60,
	text: 16e3,
	topic: 160,
	topics: 80
};
/** Bounds for configured subscriptions and their HTTPS addresses. */
const radarFeedLimits = {
	sources: 8,
	url: 2048
};
/** Formats accepted for subscribed topic lists. */
const radarFeedKinds = ["rss", "json"];
function sourceId(value) {
	return typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
}
/** Normalize the subscription URL without accepting credentials or a fragment.
* @param value - User-supplied subscription address.
* @returns The HTTPS URL to read or undefined for an invalid entry.
*/
function radarFeedUrl(value) {
	if (typeof value !== "string" || value.length > radarFeedLimits.url || /[\r\n\0]/u.test(value)) return;
	try {
		const url = new URL(value.trim());
		if (url.protocol !== "https:" || url.username || url.password || url.hash || url.href.length > radarFeedLimits.url) return;
		return url.href;
	} catch (error) {
		if (!(error instanceof TypeError)) throw error;
	}
}
function sourceName(value) {
	if (typeof value !== "string") return;
	const name = value.trim();
	return name && name.length <= radarLimits.name && !/[\r\n\0]/u.test(name) ? name : void 0;
}
/** Parse a bounded source mutation at the owner route.
* @param input - JSON request body.
* @returns Validated source identity, name, and deduplicated topics.
*/
function parseRadarMutation(input) {
	const row = editorialObject(input);
	if (row?.action === "remove" && sourceId(row.id)) return {
		action: "remove",
		id: row.id
	};
	if (row?.action === "remove-feed" && sourceId(row.id)) return {
		action: "remove-feed",
		id: row.id
	};
	if (row?.action === "set-feed" && sourceId(row.id) && typeof row.enabled === "boolean") return {
		action: "set-feed",
		id: row.id,
		enabled: row.enabled
	};
	if (row?.action === "set-public") {
		const platform = publicTrendPlatforms.find((item) => item === row.platform);
		if (platform && typeof row.enabled === "boolean") return {
			action: "set-public",
			platform,
			enabled: row.enabled
		};
		return;
	}
	if (!row || row.id !== void 0 && !sourceId(row.id)) return;
	const name = sourceName(row.name);
	if (!name) return;
	if (row.action === "save-feed") {
		const kind = radarFeedKinds.find((item) => item === row.kind);
		const url = radarFeedUrl(row.url);
		if (kind && url) return {
			action: "save-feed",
			name,
			kind,
			url,
			...row.id && { id: row.id }
		};
		return;
	}
	if (row.action !== "save" || typeof row.topics !== "string" || row.topics.length > radarLimits.text) return;
	const topics = [...new Set(row.topics.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean))];
	if (!topics.length || topics.length > radarLimits.topics || topics.some((topic) => topic.length > radarLimits.topic || /[\r\0]/.test(topic))) return;
	return {
		action: "save",
		...row.id && { id: row.id },
		name,
		topics
	};
}
/** Validate a subscription read from storage or returned to the browser.
* @param value - Subscription fields.
* @returns The configured source when its fields are usable.
*/
function readRadarFeed(value) {
	const row = editorialObject(value);
	const name = sourceName(row?.name);
	const url = radarFeedUrl(row?.url);
	const kind = radarFeedKinds.find((item) => item === row?.kind);
	if (row && sourceId(row.id) && typeof row.enabled === "boolean" && name && url && kind) return {
		id: row.id,
		name,
		kind,
		url,
		enabled: row.enabled
	};
}
/** Validate a source read from the profile or returned to the Client.
* @param value - Source fields read from storage or received over the wire.
* @returns A validated manual source.
*/
function readRadarSource(value) {
	const row = editorialObject(value);
	if (!row || !sourceId(row.id) || typeof row.name !== "string" || !row.name || row.name.length > radarLimits.name || typeof row.updatedAt !== "number" || !Number.isSafeInteger(row.updatedAt) || row.updatedAt <= 0 || !Array.isArray(row.topics) || !row.topics.length || row.topics.length > radarLimits.topics) return;
	const items = row.topics.filter((topic) => typeof topic === "string" && topic.length > 0 && topic.length <= radarLimits.topic);
	if (items.length !== row.topics.length) return;
	return {
		id: row.id,
		name: row.name,
		topics: items,
		updatedAt: row.updatedAt
	};
}
//#endregion
//#region lib/types/radar-feed-reader.js
/** Fetch explicit owner subscriptions and keep the most recent usable result per source. */
const publicAddress = (value) => ipaddr.isValid(value) && ipaddr.process(value).range() === "unicast";
const publicLookup = (host, options, done) => {
	lookup(host, {
		all: true,
		...options.family && { family: options.family }
	}, (error, answers) => {
		if (error) return done(error, "");
		const first = answers[0];
		if (!first || answers.some((answer) => !publicAddress(answer.address))) return done(/* @__PURE__ */ new Error("Subscription must use a public address"), "");
		if (options.all) return done(null, answers);
		done(null, first.address, first.family);
	});
};
function get(url, signal) {
	const host = url.hostname.replace(/^\[|\]$/gu, "");
	if (isIP(host) && !publicAddress(host) || !isIP(host) && !host.includes(".")) throw new Error("Subscription must use a public address");
	return new Promise((resolve, reject) => {
		const call = request(url, {
			agent: false,
			lookup: publicLookup,
			signal,
			headers: {
				accept: "application/rss+xml, application/atom+xml, application/xml, application/feed+json, application/json, text/xml",
				"accept-encoding": "identity",
				"user-agent": "DeepSeek-Harness/RedFox-Radar"
			}
		}, resolve);
		call.on("error", reject);
		call.end();
	});
}
async function download(input, maxBytes, signal) {
	let url = new URL(input);
	for (let redirect = 0; redirect <= 3; redirect += 1) {
		const response = await get(url, signal);
		const status = response.statusCode ?? 0;
		if ([
			301,
			302,
			303,
			307,
			308
		].includes(status) && response.headers.location) {
			response.destroy();
			const next = radarFeedUrl(new URL(response.headers.location, url).href);
			if (!next) throw new Error("Unsupported subscription redirect");
			url = new URL(next);
			continue;
		}
		if (status < 200 || status >= 300 || Number(response.headers["content-length"]) > maxBytes) {
			response.destroy();
			throw new Error("Subscription response was rejected");
		}
		const chunks = [];
		let size = 0;
		for await (const chunk of response) {
			if (!Buffer.isBuffer(chunk)) throw new Error("Unexpected subscription response");
			size += chunk.byteLength;
			if (size > maxBytes) throw new Error("Subscription response is too large");
			chunks.push(chunk);
		}
		const body = Buffer.concat(chunks, size);
		const mimeCharset = /charset\s*=\s*["']?([\w-]+)/iu.exec(response.headers["content-type"] ?? "")?.[1];
		const xmlCharset = /^\s*<\?xml [^>]*?encoding\s*=\s*["']([\w-]+)["']/iu.exec(body.subarray(0, 256).toString("ascii"))?.[1];
		const charset = mimeCharset ?? xmlCharset ?? (body[0] === 255 && body[1] === 254 ? "utf-16le" : body[0] === 254 && body[1] === 255 ? "utf-16be" : "utf-8");
		return {
			url: url.href,
			text: new TextDecoder(charset, { fatal: true }).decode(body)
		};
	}
	throw new Error("Subscription redirected too many times");
}
/** Create one reader for profile-local subscriptions.
* @param lifetime - Stop all fetching when the plugin unloads.
* @param options - Time and size limits shared with the public radar.
* @returns Fetch enabled sources with per-source caches and isolated errors.
*/
function createRadarFeedReader(lifetime, options) {
	const entries = /* @__PURE__ */ new Map();
	function display(id, entry) {
		if (!entry.result || Date.now() - entry.result.capturedAt >= options.staleMs) return {
			id,
			status: "unavailable"
		};
		return {
			...entry.result,
			status: entry.failed ? "stale" : "fresh"
		};
	}
	async function load(feed, entry) {
		try {
			const signal = AbortSignal.any([lifetime, AbortSignal.timeout(options.timeoutMs)]);
			const { text, url } = await download(feed.url, options.maxResponseBytes, signal);
			entry.result = {
				id: feed.id,
				status: "fresh",
				capturedAt: Date.now(),
				items: parseRadarFeed(feed.kind, text, url)
			};
			entry.failed = false;
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			entry.failed = true;
		} finally {
			entry.attempt = Date.now();
		}
		return display(feed.id, entry);
	}
	function read(feed, refresh) {
		const key = feed.kind + "\0" + feed.url;
		const cached = entries.get(feed.id);
		const entry = cached?.key === key ? cached : {
			key,
			attempt: 0
		};
		entries.set(feed.id, entry);
		if (entry.pending) return entry.pending;
		if (Date.now() - entry.attempt < (refresh || entry.failed ? 3e4 : options.cacheMs)) return Promise.resolve(display(feed.id, entry));
		entry.pending = load(feed, entry).finally(() => {
			entry.pending = void 0;
		});
		return entry.pending;
	}
	return async function readFeeds(feeds, refresh) {
		const active = feeds.filter((feed) => feed.enabled);
		for (const id of entries.keys()) if (!active.some((feed) => feed.id === id)) entries.delete(id);
		return Promise.all(active.map((feed) => read(feed, refresh)));
	};
}
//#endregion
//#region lib/types/skill-provider.js
/** Self-contained social media skill definitions registered for this plugin's lifetime. */
const providerName = "redfox-social";
const knownLayers = new Set([
	"discover",
	"plan",
	"produce",
	"publish",
	"attribute",
	"general"
]);
function packedSkillNames() {
	const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
	if (!manifest || typeof manifest !== "object" || !("files" in manifest) || !Array.isArray(manifest.files)) throw new Error("redfox-social: package files are required for skill registration");
	const names = /* @__PURE__ */ new Set();
	for (const value of manifest.files) {
		if (typeof value !== "string") throw new Error("redfox-social: invalid package file entry");
		if (value === "skills" || value === "skills/builtin" || value === "skills/shared") throw new Error("redfox-social: list bundled skill resources individually");
		if (!value.startsWith("skills/builtin/")) continue;
		const name = /^skills\/builtin\/([a-z0-9-]+)$/u.exec(value)?.[1];
		if (!name || names.has(name)) throw new Error(`redfox-social: invalid bundled skill entry ${value}`);
		names.add(name);
	}
	return [...names];
}
function unquote(value) {
	const trimmed = value.trim();
	if (trimmed.startsWith("\"") && trimmed.endsWith("\"")) try {
		const decoded = JSON.parse(trimmed);
		if (typeof decoded === "string") return decoded;
	} catch (_error) {}
	if (trimmed.startsWith("'") && trimmed.endsWith("'")) return trimmed.slice(1, -1).replaceAll("''", "'");
	return trimmed;
}
function field(frontmatter, name) {
	const lines = frontmatter.split(/\r?\n/u);
	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		if (!line?.startsWith(`${name}:`)) continue;
		const value = line.slice(name.length + 1).trim();
		if (value !== ">" && value !== ">-" && value !== "|" && value !== "|-") return unquote(value);
		const block = [];
		for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
			const next = lines[cursor] ?? "";
			if (next && !/^\s/u.test(next)) break;
			block.push(next.trim());
		}
		return block.filter(Boolean).join(value.startsWith("|") ? "\n" : " ");
	}
}
function parseSkill(raw, path) {
	const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw);
	if (!header?.[1]) throw new Error(`redfox-social: ${path} has no skill frontmatter`);
	const description = field(header[1], "description");
	if (!description) throw new Error(`redfox-social: ${path} has no skill description`);
	const declaredLayer = field(header[1], "layer");
	return {
		description,
		layer: declaredLayer && knownLayers.has(declaredLayer) ? declaredLayer : "general",
		bodyOffset: header[0].length
	};
}
function runtimeGuidance(root, directory, name) {
	const image = name === "ai-image-gen" ? "Use the DSH image_generate, image_edit, and image_task tools. Do not run an Easel image script or request another image API key." : "Use the current DSH model and its registered tools. Use input supplied by the user, local resources, and first-party pages. Do not use separate service APIs, public aggregation APIs, existing external-tool account data, or separately configured credentials.";
	return [
		"## Installed DSH runtime",
		"",
		`This skill is installed by the self-media data center. Its resource root is ${JSON.stringify(root)}.`,
		`Resolve paths beginning with \`skills/shared/\` from ${JSON.stringify(join(root, "shared"))}, and resolve skill-relative resources from ${JSON.stringify(directory)}.`,
		"Read and write work products in the current DSH workspace. Use the resource paths above to locate scripts. Do not look for another application’s workspace, accounts, profiles, or configuration.",
		image
	].join("\n");
}
/** Build the filtered skill catalog and lazy provider from packaged resources.
* @returns The catalog shown in the plugin and the provider mounted on `ctx.skills`.
*/
function createSocialSkillBundle() {
	const root = fileURLToPath(new URL("../skills/", import.meta.url));
	const builtin = join(root, "builtin");
	const candidates = [];
	const catalog = [];
	const skillFiles = /* @__PURE__ */ new Map();
	for (const name of packedSkillNames()) {
		const directory = join(builtin, name);
		const path = join(directory, "SKILL.md");
		const parsed = parseSkill(readFileSync(path, "utf8"), path);
		skillFiles.set(name, path);
		candidates.push({
			name,
			description: parsed.description,
			invocation: {
				modelInvocable: true,
				userInvocable: true
			},
			provider: providerName,
			source: "bundled",
			rank: BUNDLED_SKILL_RANK,
			resourceBase: {
				kind: "directory",
				path: directory.split(sep).join("/")
			},
			locator: {
				path,
				directory
			},
			metadata: { layer: parsed.layer }
		});
		catalog.push({
			name,
			description: parsed.description,
			layer: parsed.layer,
			image: name === "ai-image-gen"
		});
	}
	if (!catalog.some((entry) => entry.image)) throw new Error("redfox-social: the DSH image skill is missing");
	return {
		catalog,
		provider: {
			name: providerName,
			list: () => Promise.resolve(candidates),
			async get(candidate, options) {
				const locator = candidate.locator;
				if (!(typeof locator === "object" && locator !== null && "path" in locator && typeof locator.path === "string" && "directory" in locator && typeof locator.directory === "string")) throw new Error(`redfox-social: invalid locator for ${candidate.name}`);
				const raw = await readFile(locator.path, {
					encoding: "utf8",
					signal: options.signal
				});
				const parsed = parseSkill(raw, locator.path);
				const { rank: _rank, locator: _locator, ...summary } = candidate;
				return {
					...summary,
					content: `${runtimeGuidance(root, locator.directory, candidate.name)}\n\n${raw.slice(parsed.bodyOffset).trim()}`
				};
			}
		},
		async detail(name) {
			const path = skillFiles.get(name);
			if (!path) return void 0;
			const raw = await readFile(path, "utf8");
			return raw.slice(parseSkill(raw, path).bodyOffset).trim();
		}
	};
}
//#endregion
//#region lib/types/studio-routes.js
/** Validated owner-route requests and passive previews for the local content library. */
function boundedString(value, max) {
	return typeof value === "string" && value.length <= max && value.isWellFormed() && !value.includes("\0");
}
function titleOf(value) {
	if (!boundedString(value, 180) || /[\r\n]/.test(value)) return void 0;
	return value.trim() || void 0;
}
function studioAction(value) {
	const input = providerRecord(value);
	if (!input || input.id !== void 0 && input.id !== null && !isStudioId(input.id)) return void 0;
	const id = isStudioId(input.id) ? input.id : void 0;
	const title = titleOf(input.title);
	switch (input.action) {
		case "save-project":
			if (!title || !boundedString(input.description, 2e3)) return void 0;
			return {
				action: input.action,
				title,
				description: input.description.trim(),
				...id && { id }
			};
		case "save-draft":
			if (!title || !isStudioId(input.projectId) || !boundedString(input.text, 65536)) return void 0;
			return {
				action: input.action,
				title,
				projectId: input.projectId,
				text: input.text,
				...id && { id }
			};
		case "delete-project": return id ? {
			action: input.action,
			id
		} : void 0;
		case "delete-artifact": return id ? {
			action: input.action,
			id
		} : void 0;
		default: return;
	}
}
function json$1(result, status = result.ok ? 200 : {
	invalid: 400,
	unsupported: 415,
	tooLarge: 413,
	notFound: 404,
	sourceChanged: 409,
	storage: 503,
	offline: 503,
	session: 403,
	cancelled: 408
}[result.reason]) {
	return Response.json(result, {
		status,
		headers: { "cache-control": "no-store" }
	});
}
function failure(reason, status) {
	return json$1({
		ok: false,
		reason
	}, status);
}
function validMedia(type, data, length) {
	const ascii = (start, end) => data.toString("latin1", start, end);
	const hex = (end) => data.toString("hex", 0, end);
	switch (type) {
		case "image/png": return hex(8) === "89504e470d0a1a0a";
		case "image/jpeg": return hex(3) === "ffd8ff";
		case "image/webp": return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
		case "image/gif": return ["GIF87a", "GIF89a"].includes(ascii(0, 6));
		case "image/bmp": return data.length >= 26 && ascii(0, 2) === "BM" && data.readUInt32LE(2) === length;
		case "image/avif": return ascii(4, 8) === "ftyp" && (ascii(8, 12) === "avif" || ascii(8, 12) === "avis" || /(?:avif|avis)/u.test(ascii(16, Math.min(data.readUInt32BE(0), data.length))));
		case "video/mp4": return ascii(4, 8) === "ftyp";
		case "video/quicktime": {
			if (data.length < 8) return false;
			const size = data.readUInt32BE(0);
			const type = ascii(4, 8);
			if (type === "ftyp") return size >= 16 && size <= length && ascii(8, 12) === "qt  ";
			return size >= 8 && size <= length && (type === "moov" || type === "mdat" || type === "wide");
		}
		case "video/webm": return hex(4) === "1a45dfa3" && ascii(4, 128).includes("webm");
		case "video/x-matroska": return hex(4) === "1a45dfa3" && ascii(4, 128).includes("matroska");
		case "video/x-msvideo": return ascii(0, 4) === "RIFF" && ascii(8, 12) === "AVI ";
		case "video/x-flv": return ascii(0, 3) === "FLV" && data[3] === 1;
		case "video/mp2t": return data[0] === 71 && data[188] === 71 && data[376] === 71;
		case "audio/mpeg": return ascii(0, 3) === "ID3" || data[0] === 255 && ((data[1] ?? 0) & 224) === 224;
		case "audio/wav": return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE";
		case "application/pdf": return ascii(0, 5) === "%PDF-";
		case "text/plain": return true;
	}
}
var UploadFailure = class extends Error {
	reason;
	constructor(reason) {
		super(reason);
		this.reason = reason;
	}
};
function validateText(decoder, bytes) {
	try {
		if (decoder.decode(bytes, { stream: bytes !== void 0 }).includes("\0")) throw new UploadFailure("unsupported");
	} catch (error) {
		if (error instanceof TypeError) throw new UploadFailure("unsupported");
		throw error;
	}
}
async function stageAsset(source, path, type, limit, signal) {
	const decoder = type === "text/plain" ? new TextDecoder("utf-8", { fatal: true }) : void 0;
	const magic = Buffer.alloc(512);
	let size = 0;
	async function* chunks() {
		for await (const chunk of source) {
			signal.throwIfAborted();
			const at = size;
			size += chunk.byteLength;
			if (size > limit) throw new UploadFailure("tooLarge");
			if (at < magic.length) magic.set(chunk.subarray(0, magic.length - at), at);
			if (decoder) validateText(decoder, chunk);
			yield chunk;
		}
		if (decoder) validateText(decoder);
		if (!size || !validMedia(type, magic.subarray(0, Math.min(size, magic.length)), size)) throw new UploadFailure("unsupported");
	}
	await pipeline(Readable.from(chunks(), { objectMode: false }), createWriteStream(path, {
		flags: "wx",
		mode: 384,
		flush: true
	}), { signal });
	return size;
}
/** Validate and atomically commit an authorized asset stream to a saved project.
* @param store - Profile-local Studio store owning the staged file.
* @param projectId - Previously validated destination project.
* @param name - Source basename, which determines the allowed media type.
* @param source - Authorized stream with backpressure and completion validation.
* @param signal - Cancels staging before a database record exists.
* @param length - Known byte size, when available.
* @returns The committed project snapshot or a validation failure.
*/
async function saveStudioStream(store, projectId, name, source, signal, length) {
	const title = titleOf(name);
	if (!title || /[/\\]/.test(title)) return {
		ok: false,
		reason: "invalid"
	};
	const extension = extname(title).toLowerCase();
	if (!Object.hasOwn(studioAssetTypes, extension)) return {
		ok: false,
		reason: "unsupported"
	};
	const type = studioAssetTypes[extension];
	if (!store.hasProject(projectId)) return {
		ok: false,
		reason: "notFound"
	};
	const limit = isStudioVideoType(type) ? STUDIO_VIDEO_BYTES : STUDIO_ASSET_BYTES;
	if (length !== void 0 && length > limit) return {
		ok: false,
		reason: "tooLarge"
	};
	const staged = store.stagePath();
	try {
		const size = await stageAsset(source, staged, type, limit, signal);
		if (signal.aborted) return {
			ok: false,
			reason: "cancelled"
		};
		return store.uploadFile(projectId, title, type, staged, size);
	} catch (error) {
		if (signal.aborted) return {
			ok: false,
			reason: "cancelled"
		};
		if (error instanceof UploadFailure) return {
			ok: false,
			reason: error.reason
		};
		throw error;
	} finally {
		await rm(staged, { force: true });
	}
}
async function* requestChunks(body) {
	const reader = body.getReader();
	try {
		while (true) {
			const chunk = await reader.read();
			if (chunk.done) return;
			yield chunk.value;
		}
	} finally {
		reader.releaseLock();
	}
}
async function upload(store, request, query) {
	const projectId = query.get("project");
	const name = query.get("name");
	if (!isStudioId(projectId) || !name) return failure("invalid", 400);
	if (!request.body) return failure("unsupported", 415);
	return json$1(await saveStudioStream(store, projectId, name, requestChunks(request.body), request.signal, Number(request.headers.get("content-length"))));
}
function workspaceArchiveOf(value) {
	const input = providerRecord(value);
	if (input?.action !== "archive-workspace-file" || !isStudioId(input.projectId) || !boundedString(input.sessionId, 180) || !input.sessionId.trim() || !boundedString(input.path, 4096) || !input.path.trim()) return;
	return {
		action: input.action,
		projectId: input.projectId,
		sessionId: input.sessionId,
		path: input.path
	};
}
function requestedRange(range, bytes) {
	const match = /^bytes=(\d*)-(\d*)$/.exec(range);
	if (!match || bytes === 0) return void 0;
	const [, start, end] = match;
	if (!start && !end) return void 0;
	const first = Number(start);
	const last = Number(end);
	if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) return void 0;
	const from = start ? first : Math.max(0, bytes - last);
	const to = start && end ? Math.min(bytes - 1, last) : bytes - 1;
	if (from > to) return void 0;
	return {
		from,
		to
	};
}
function fileResponse(store, request, id, download) {
	if (!isStudioId(id)) return failure("invalid", 400);
	const artifact = store.artifact(id);
	if (!artifact) return failure("notFound", 404);
	const attachment = download || artifact.mediaType === "application/pdf";
	const title = artifact.title.replaceAll(/[\/\\]/g, "-");
	const name = artifact.kind === "draft" && !title.toLowerCase().endsWith(".md") ? `${title}.md` : title;
	const filename = encodeURIComponent(name).replaceAll(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
	const headers = new Headers({
		"cache-control": "private, no-store",
		"content-security-policy": "sandbox; default-src 'none'",
		"cross-origin-resource-policy": "same-origin",
		"x-content-type-options": "nosniff",
		"content-type": attachment ? "application/octet-stream" : artifact.mediaType === "text/plain" ? "text/plain; charset=utf-8" : artifact.mediaType,
		"content-disposition": `${attachment ? "attachment" : "inline"}; filename*=UTF-8''${filename}`,
		"accept-ranges": "bytes"
	});
	const bytes = artifact.bytes;
	const range = request.headers.get("range");
	const segment = range === null ? void 0 : requestedRange(range, bytes);
	if (range !== null && !segment) {
		headers.set("content-range", `bytes */${bytes}`);
		return new Response(null, {
			status: 416,
			headers
		});
	}
	if (segment) headers.set("content-range", `bytes ${segment.from}-${segment.to}/${bytes}`);
	const length = segment ? segment.to - segment.from + 1 : bytes;
	headers.set("content-length", String(length));
	const body = length > 0 ? studioResponseBody(streamStudioAsset(artifact, request.signal, segment)) : null;
	return new Response(body, {
		status: segment ? 206 : 200,
		headers
	});
}
/** Process an admitted owner's studio request. Unexpected storage failures reach the caller.
* @param store - The profile's open studio store.
* @param request - Request admitted by the owner-only Connection carrier.
* @param archiveWorkspace - Authorized Session-file reader, available in Web profile compositions.
* @returns Library index, committed mutation, preview bytes, or a safe validation failure.
*/
async function studioResponse(store, request, archiveWorkspace) {
	const { pathname, searchParams: query } = new URL(request.url);
	const type = request.headers.get("content-type")?.split(";")[0];
	if (pathname === "/api/redfox-social.studio-upload") return type === "application/octet-stream" ? upload(store, request, query) : failure("unsupported", 415);
	if (request.method === "GET") {
		const id = query.get("artifact");
		if (id !== null) return fileResponse(store, request, id, query.get("download") === "1");
		return json$1({
			ok: true,
			snapshot: store.snapshot()
		});
	}
	if (type !== "application/json") return failure("unsupported", 415);
	const value = await request.json().catch(() => void 0);
	const archive = workspaceArchiveOf(value);
	if (archive) return archiveWorkspace ? json$1(await archiveWorkspace(archive, request.signal)) : failure("offline", 503);
	const action = studioAction(value);
	return action ? json$1(store.apply(action)) : failure("invalid", 400);
}
//#endregion
//#region lib/types/studio-store.js
/** SQLite storage for projects, draft text, and uploads owned by this plugin. */
const SCHEMA_VERSION$1 = 2;
const mediaTypes = new Set(Object.values(studioAssetTypes));
function assertNever(_value) {
	throw new Error("Unknown content library action");
}
function openStudio(directory) {
	mkdirSync(directory, {
		recursive: true,
		mode: 448
	});
	const path = join(directory, "studio.sqlite");
	closeSync(openSync(path, "a", 384));
	const db = new DatabaseSync(path);
	try {
		db.exec("PRAGMA busy_timeout = 1800; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; BEGIN IMMEDIATE;");
		const version = db.prepare("PRAGMA user_version").get()?.user_version;
		if (version === 0) db.exec(`
      CREATE TABLE projects (
        id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, updated_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX projects_recent ON projects(updated_at DESC, id DESC);
      CREATE TABLE artifacts (
        id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('draft','asset')),
        media_type TEXT NOT NULL, data BLOB NOT NULL, updated_at INTEGER NOT NULL,
        file_bytes INTEGER CHECK (file_bytes IS NULL OR (kind = 'asset' AND length(data) = 0 AND file_bytes > 0))
      ) STRICT;
      CREATE INDEX artifacts_project ON artifacts(project_id, updated_at DESC, id DESC);
      CREATE TABLE personas (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, dimensions TEXT NOT NULL, created_at INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE preferences (
        slot INTEGER PRIMARY KEY CHECK (slot = 1),
        active_persona TEXT REFERENCES personas(id) ON DELETE SET NULL
      ) STRICT;
      INSERT INTO preferences (slot, active_persona) VALUES (1, NULL);
      PRAGMA user_version = ${SCHEMA_VERSION$1};
    `);
		else if (version === 1) db.exec(`
      ALTER TABLE artifacts ADD COLUMN file_bytes INTEGER
        CHECK (file_bytes IS NULL OR (kind = 'asset' AND length(data) = 0 AND file_bytes > 0));
      PRAGMA user_version = ${SCHEMA_VERSION$1};
    `);
		else if (version !== SCHEMA_VERSION$1) throw new Error("Unsupported content library database version");
		db.exec("COMMIT");
		return db;
	} catch (error) {
		db.close();
		throw error;
	}
}
function text$1(row, key) {
	const value = row[key];
	if (typeof value !== "string") throw new Error("Invalid stored content library text");
	return value;
}
function integer(row, key) {
	const value = row[key];
	if (typeof value !== "number") throw new Error("Invalid stored content library number");
	return value;
}
function mediaType(row) {
	const value = text$1(row, "media_type");
	if (!mediaTypes.has(value)) throw new Error("Unsupported stored content library media type");
	return value;
}
function projectOf(row) {
	return {
		id: text$1(row, "id"),
		title: text$1(row, "title"),
		description: text$1(row, "description"),
		updatedAt: integer(row, "updated_at")
	};
}
function artifactKind(row) {
	const kind = text$1(row, "kind");
	if (kind !== "asset" && kind !== "draft") throw new Error("Invalid stored content library artifact kind");
	return kind;
}
function artifactOf(row) {
	return {
		id: text$1(row, "id"),
		projectId: text$1(row, "project_id"),
		title: text$1(row, "title"),
		kind: artifactKind(row),
		mediaType: mediaType(row),
		bytes: integer(row, "bytes"),
		updatedAt: integer(row, "updated_at")
	};
}
const artifactColumns = "id, project_id, title, kind, media_type, COALESCE(file_bytes, length(data)) AS bytes, updated_at";
function abandonedStage(name) {
	const owner = /^\.(\d+)\.([0-9a-f-]+)\.upload$/u.exec(name);
	if (!owner || !isStudioId(owner[2])) return false;
	const pid = Number(owner[1]);
	if (!Number.isSafeInteger(pid) || pid <= 0 || pid > 2147483647 || pid === process.pid) return false;
	try {
		process.kill(pid, 0);
		return false;
	} catch (error) {
		return error instanceof Error && "code" in error && error.code === "ESRCH";
	}
}
/** Open the profile's studio vault. The caller owns closing it.
* @param profile - Resolved DSH profile directory.
* @returns A synchronous store whose mutations return the committed index or a missing item.
*/
function createStudioStore(profile) {
	const directory = join(profile, "redfox-social");
	const assetDirectory = join(directory, "studio-assets");
	mkdirSync(assetDirectory, {
		recursive: true,
		mode: 448
	});
	const db = openStudio(directory);
	const projectExists = db.prepare("SELECT 1 FROM projects WHERE id = ?");
	const touchProject = db.prepare("UPDATE projects SET updated_at = ? WHERE id = ?");
	const insertArtifact = db.prepare("INSERT INTO artifacts (id, project_id, title, kind, media_type, data, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
	const diskArtifact = db.prepare("SELECT id, title FROM artifacts WHERE id = ? AND file_bytes IS NOT NULL");
	const readArtifact = db.prepare(`SELECT ${artifactColumns}, file_bytes FROM artifacts WHERE id = ?`);
	function filePath(id, title) {
		const extension = extname(title).toLowerCase();
		if (!isStudioId(id) || !Object.hasOwn(studioAssetTypes, extension)) throw new Error("Invalid stored content library file name");
		return join(assetDirectory, id + extension);
	}
	function removeFile(row) {
		rmSync(filePath(text$1(row, "id"), text$1(row, "title")), { force: true });
	}
	function locateArtifact(id) {
		const row = readArtifact.get(id);
		if (!row) return void 0;
		const item = artifactOf(row);
		if (row.file_bytes === null) return { item };
		const path = filePath(id, item.title);
		const stat = lstatSync(path, { throwIfNoEntry: false });
		if (!stat?.isFile() || stat.size !== item.bytes) return void 0;
		return {
			item,
			path
		};
	}
	function index() {
		return {
			projects: db.prepare("SELECT * FROM projects ORDER BY updated_at DESC, id DESC").all().map(projectOf),
			artifacts: db.prepare(`SELECT ${artifactColumns}
        FROM artifacts ORDER BY updated_at DESC, id DESC`).all().map(artifactOf)
		};
	}
	function transaction(work, mode) {
		db.exec(mode === "deferred" ? "BEGIN" : "BEGIN IMMEDIATE");
		try {
			const result = work();
			db.exec("COMMIT");
			return result;
		} catch (error) {
			if (db.isTransaction) db.exec("ROLLBACK");
			throw error;
		}
	}
	function mutate(work) {
		return transaction(() => {
			const ids = work();
			return ids ? {
				ok: true,
				snapshot: index(),
				...ids
			} : {
				ok: false,
				reason: "notFound"
			};
		}, "immediate");
	}
	try {
		transaction(() => {
			for (const entry of readdirSync(assetDirectory, { withFileTypes: true })) {
				if (!entry.isFile()) continue;
				const extension = extname(entry.name);
				const id = entry.name.slice(0, -extension.length);
				if (isStudioId(id) && Object.hasOwn(studioAssetTypes, extension) && !diskArtifact.get(id) || abandonedStage(entry.name)) rmSync(join(assetDirectory, entry.name), { force: true });
			}
		}, "immediate");
	} catch (error) {
		db.close();
		throw error;
	}
	return {
		snapshot() {
			return transaction(index, "deferred");
		},
		hasProject(id) {
			return projectExists.get(id) !== void 0;
		},
		apply(input) {
			const files = [];
			const result = mutate(() => {
				const now = Date.now();
				switch (input.action) {
					case "save-project": {
						if (input.id !== void 0) return db.prepare("UPDATE projects SET title = ?, description = ?, updated_at = ? WHERE id = ?").run(input.title, input.description, now, input.id).changes ? { projectId: input.id } : void 0;
						const projectId = randomUUID();
						db.prepare("INSERT INTO projects (id, title, description, updated_at) VALUES (?, ?, ?, ?)").run(projectId, input.title, input.description, now);
						return { projectId };
					}
					case "save-draft": {
						if (!projectExists.get(input.projectId)) return void 0;
						const artifactId = input.id ?? randomUUID();
						const data = Buffer.from(input.text);
						if (input.id !== void 0) {
							if (!db.prepare("UPDATE artifacts SET title = ?, data = ?, updated_at = ? WHERE id = ? AND project_id = ? AND kind = 'draft'").run(input.title, data, now, artifactId, input.projectId).changes) return void 0;
						} else insertArtifact.run(artifactId, input.projectId, input.title, "draft", "text/plain", data, now);
						touchProject.run(now, input.projectId);
						return {
							artifactId,
							projectId: input.projectId
						};
					}
					case "delete-project":
						files.push(...db.prepare("SELECT id, title FROM artifacts WHERE project_id = ? AND file_bytes IS NOT NULL").all(input.id));
						return db.prepare("DELETE FROM projects WHERE id = ?").run(input.id).changes ? {} : void 0;
					case "delete-artifact": {
						const file = diskArtifact.get(input.id);
						if (file) files.push(file);
						const deleted = db.prepare("DELETE FROM artifacts WHERE id = ? RETURNING project_id").get(input.id);
						if (!deleted) return void 0;
						touchProject.run(now, text$1(deleted, "project_id"));
						return {};
					}
					default: return assertNever(input);
				}
			});
			if (result.ok) for (const file of files) removeFile(file);
			return result;
		},
		upload(projectId, title, type, data) {
			return mutate(() => {
				if (!projectExists.get(projectId)) return void 0;
				const artifactId = randomUUID();
				const now = Date.now();
				insertArtifact.run(artifactId, projectId, title, "asset", type, data, now);
				touchProject.run(now, projectId);
				return {
					artifactId,
					projectId
				};
			});
		},
		stagePath() {
			return join(assetDirectory, `.${process.pid}.${randomUUID()}.upload`);
		},
		uploadFile(projectId, title, type, staged, bytes) {
			let destination;
			try {
				return mutate(() => {
					if (!projectExists.get(projectId)) return void 0;
					const artifactId = randomUUID();
					const now = Date.now();
					const path = filePath(artifactId, title);
					renameSync(staged, path);
					destination = path;
					db.prepare(`INSERT INTO artifacts (id, project_id, title, kind, media_type, data, updated_at, file_bytes)
            VALUES (?, ?, ?, 'asset', ?, x'', ?, ?)`).run(artifactId, projectId, title, type, now, bytes);
					touchProject.run(now, projectId);
					return {
						artifactId,
						projectId
					};
				});
			} catch (error) {
				if (destination) rmSync(destination, { force: true });
				throw error;
			}
		},
		artifactInfo(id) {
			return locateArtifact(id)?.item;
		},
		artifact(id) {
			const located = locateArtifact(id);
			if (!located) return void 0;
			const { item, path } = located;
			if (path) return {
				...item,
				storage: "file",
				path
			};
			const row = db.prepare("SELECT data FROM artifacts WHERE id = ?").get(id);
			if (!row) return void 0;
			if (!(row.data instanceof Uint8Array)) throw new Error("Invalid stored content library bytes");
			return {
				...item,
				storage: "blob",
				data: row.data
			};
		},
		close() {
			db.close();
		}
	};
}
//#endregion
//#region lib/types/studio-workspace-archive.js
const ARCHIVE_WINDOW_BYTES = 2 * 1024 * 1024;
var SourceError = class extends Error {
	reason;
	constructor(reason) {
		super(reason);
		this.reason = reason;
	}
};
function readLimit(error) {
	if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "workspace-file/too-large" || !("details" in error) || typeof error.details !== "object" || error.details === null || !("limit" in error.details)) return;
	const limit = error.details.limit;
	return typeof limit === "number" && Number.isSafeInteger(limit) && limit > 0 ? limit : void 0;
}
/** Archive the selected generation without moving source bytes through the browser.
* @param ctx - Owner-route context resolving Session headers and WorkspaceFiles.
* @param store - Destination Studio profile storage.
* @param action - Validated destination and file address.
* @param signal - Cancellation from the owner request or plugin lifetime.
* @returns A committed file only after every read matches the initial Session file version.
*/
async function archiveStudioWorkspaceFile(ctx, store, action, signal) {
	const sessionId = action.sessionId;
	const live = ctx.sessions.get(sessionId)?.header;
	const stored = live ? void 0 : await ctx.get("sessionPersistence")?.stat(sessionId);
	const header = live ?? stored?.header;
	if (!header) return {
		ok: false,
		reason: "notFound"
	};
	const scope = {
		sessionId,
		workspaceRoot: header.cwd ?? ctx.sandboxPolicy.workspaceRoot
	};
	const reader = ctx.workspaceFiles;
	const initial = await reader.stat(scope, action.path, signal).catch(() => void 0);
	if (!initial) return {
		ok: false,
		reason: signal.aborted ? "cancelled" : "notFound"
	};
	const name = initial.absolutePath.split(/[\\/]/u).at(-1) ?? "";
	async function* source(expected) {
		let offset = 0;
		let window = ARCHIVE_WINDOW_BYTES;
		while (true) {
			signal.throwIfAborted();
			let page;
			try {
				const length = Math.min(window, Math.max(1, (expected.bytes ?? offset + window) - offset));
				page = await reader.readBytes(scope, action.path, { range: {
					offset,
					length
				} }, signal);
			} catch (error) {
				const limit = readLimit(error);
				if (limit && limit < window) {
					window = limit;
					continue;
				}
				throw new SourceError("notFound");
			}
			if (page.offset !== offset || page.version !== expected.version || page.absolutePath !== expected.absolutePath || page.bytes !== expected.bytes || page.data.byteLength > window || !page.data.byteLength && !page.eof) throw new SourceError("sourceChanged");
			offset += page.data.byteLength;
			yield page.data;
			if (page.eof) break;
		}
		const final = await reader.stat(scope, action.path, signal).catch(() => void 0);
		if (!final || final.version !== expected.version || final.absolutePath !== expected.absolutePath || final.bytes !== expected.bytes || expected.bytes !== void 0 && offset !== expected.bytes) throw new SourceError("sourceChanged");
	}
	try {
		return await saveStudioStream(store, action.projectId, name, source(initial), signal, initial.bytes);
	} catch (error) {
		if (error instanceof SourceError) return {
			ok: false,
			reason: error.reason
		};
		throw error;
	}
}
//#endregion
//#region lib/types/workspace-actions.js
const accountPlatforms = new Set([
	"douyin",
	"xiaohongshu",
	"gongzhonghao",
	"shipinhao",
	"kuaishou",
	"bilibili",
	"jinritoutiao",
	"weibo",
	"zhihu",
	"x",
	"juejin"
]);
const contentPlatforms = new Set(["all", ...accountPlatforms]);
const stages = new Set([
	"idea",
	"draft",
	"scheduled",
	"published"
]);
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const invalid = {
	ok: false,
	reason: "invalid"
};
function record(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : void 0;
}
function text(value, max, required = true) {
	if (typeof value !== "string") return required ? void 0 : "";
	const trimmed = value.trim();
	if (required && !trimmed || trimmed.length > max) return void 0;
	return trimmed;
}
function optionalUrl(value) {
	const raw = text(value, 2048, false);
	if (raw === void 0 || !raw) return raw;
	try {
		const url = new URL(raw);
		if (url.protocol !== "https:" || url.username || url.password) return false;
		return url.href;
	} catch {
		return false;
	}
}
function snapshot(store) {
	return {
		ok: true,
		view: "snapshot",
		snapshot: store.snapshot()
	};
}
/** Read the workbench snapshot or the filtered package skill catalog.
* @param view - Requested read view.
* @param catalog - Package-owned skill summaries.
* @param store - Profile-local workspace store.
* @returns One safe browser response.
*/
function readWorkspace(view, catalog, store) {
	return view === "skills" ? {
		ok: true,
		view: "skills",
		skills: catalog
	} : snapshot(store);
}
/** Validate and apply one browser-requested workbench mutation.
* @param value - Parsed request body.
* @param catalog - Skills this plugin permits the browser to launch.
* @param store - Profile-local workspace store.
* @returns Updated workspace state or a structured validation failure.
*/
function writeWorkspace(value, catalog, store) {
	const input = record(value);
	if (!input || typeof input.action !== "string") return invalid;
	switch (input.action) {
		case "save-account": {
			const id = input.id === void 0 ? void 0 : typeof input.id === "string" && idPattern.test(input.id) ? input.id : false;
			const platform = text(input.platform, 40);
			const displayName = text(input.displayName, 80);
			const handle = text(input.handle, 80, false);
			const profileUrl = optionalUrl(input.profileUrl);
			const state = input.state === "planned" || input.state === "connected" ? input.state : void 0;
			if (id === false || !platform || !accountPlatforms.has(platform) || !displayName || handle === void 0 || profileUrl === false || !state) return invalid;
			store.saveAccount({
				...id && { id },
				platform,
				displayName,
				...handle && { handle },
				...profileUrl && { profileUrl },
				state
			});
			return snapshot(store);
		}
		case "delete-account":
			if (typeof input.id !== "string" || !idPattern.test(input.id)) return invalid;
			store.deleteAccount(input.id);
			return snapshot(store);
		case "save-content": {
			const id = input.id === void 0 ? void 0 : typeof input.id === "string" && idPattern.test(input.id) ? input.id : false;
			const title = text(input.title, 160);
			const platform = text(input.platform, 40);
			const stage = typeof input.stage === "string" && stages.has(input.stage) ? input.stage : void 0;
			const scheduledFor = text(input.scheduledFor, 40, false);
			if (id === false || !title || !platform || !contentPlatforms.has(platform) || !stage || scheduledFor === void 0 || scheduledFor && !Number.isFinite(Date.parse(scheduledFor))) return invalid;
			store.saveContent({
				...id && { id },
				title,
				platform,
				stage,
				...scheduledFor && { scheduledFor }
			});
			return snapshot(store);
		}
		case "delete-content":
			if (typeof input.id !== "string" || !idPattern.test(input.id)) return invalid;
			store.deleteContent(input.id);
			return snapshot(store);
		case "launch-skill": {
			const skillName = text(input.skillName, 100);
			const skillInput = text(input.input, 4e3);
			if (!skillName || !skillInput || !catalog.some((entry) => entry.name === skillName)) return invalid;
			store.recordSkillLaunch(skillName, skillInput);
			return snapshot(store);
		}
		default: return invalid;
	}
}
//#endregion
//#region lib/types/workspace-store.js
/** Profile-local account, content, skill-launch, and image history storage. */
const SCHEMA_VERSION = 4;
const HISTORY_LIMIT = 12;
const RUN_EXPIRY_MS = 600 * 1e3;
function openStore(profile) {
	const directory = join(profile, "redfox-social");
	mkdirSync(directory, {
		recursive: true,
		mode: 448
	});
	const path = join(directory, "workspace.sqlite");
	closeSync(openSync(path, "a", 384));
	const db = new DatabaseSync(path);
	try {
		db.exec("PRAGMA busy_timeout = 1800; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;");
		const version = db.prepare("PRAGMA user_version").get()?.user_version;
		if (typeof version !== "number" || !Number.isInteger(version) || version < 0 || version > SCHEMA_VERSION) throw new Error("Unsupported social workspace database version");
		if (version === 0) db.exec(`
      CREATE TABLE accounts (
        id TEXT PRIMARY KEY, platform TEXT NOT NULL, display_name TEXT NOT NULL,
        handle TEXT, profile_url TEXT,
        state TEXT NOT NULL CHECK (state IN ('planned','connected')),
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX accounts_updated ON accounts(updated_at DESC, id DESC);
      CREATE TABLE content_items (
        id TEXT PRIMARY KEY, title TEXT NOT NULL, platform TEXT NOT NULL,
        stage TEXT NOT NULL CHECK (stage IN ('idea','draft','scheduled','published')),
        scheduled_for TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX content_updated ON content_items(updated_at DESC, id DESC);
      CREATE TABLE skill_launches (
        id TEXT PRIMARY KEY, skill_name TEXT NOT NULL, input TEXT NOT NULL, created_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX skill_launches_recent ON skill_launches(created_at DESC, id DESC);
      CREATE TABLE image_generations (
        id TEXT PRIMARY KEY, request_key TEXT NOT NULL UNIQUE, fingerprint TEXT NOT NULL,
        prompt TEXT NOT NULL, aspect_ratio TEXT NOT NULL, model TEXT NOT NULL,
        reference_type TEXT NOT NULL, reference_bytes BLOB NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('running','succeeded','failed','interrupted')),
        created_at INTEGER NOT NULL, finished_at INTEGER,
        result_type TEXT, result_bytes BLOB, error_message TEXT,
        CHECK ((result_type IS NULL) = (result_bytes IS NULL)),
        CHECK ((state = 'succeeded') = (result_bytes IS NOT NULL))
      ) STRICT;
      CREATE INDEX image_generations_recent ON image_generations(created_at DESC, id DESC);
    `);
		if (version === 0 || version === 1) db.exec(`
      CREATE TABLE radar_sources (
        id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE, topics TEXT NOT NULL, updated_at INTEGER NOT NULL
      ) STRICT;
    `);
		if (version < 3) db.exec(`
      CREATE TABLE disabled_public_trends (platform TEXT PRIMARY KEY) STRICT;
    `);
		if (version < 4) db.exec(`
      CREATE TABLE radar_feeds (
        id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE,
        kind TEXT NOT NULL CHECK(kind IN ('rss','json')), url TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1))
      ) STRICT;
      PRAGMA user_version = ${SCHEMA_VERSION};
    `);
		db.exec("COMMIT");
		return db;
	} catch (error) {
		db.close();
		throw error;
	}
}
function optionalString(value) {
	return typeof value === "string" && value ? value : void 0;
}
function accountOf(row) {
	return {
		id: row.id,
		platform: String(row.platform),
		displayName: String(row.display_name),
		handle: optionalString(row.handle),
		profileUrl: optionalString(row.profile_url),
		state: row.state,
		createdAt: Number(row.created_at),
		updatedAt: Number(row.updated_at)
	};
}
function contentOf(row) {
	return {
		id: row.id,
		title: String(row.title),
		platform: String(row.platform),
		stage: row.stage,
		scheduledFor: optionalString(row.scheduled_for),
		createdAt: Number(row.created_at),
		updatedAt: Number(row.updated_at)
	};
}
function launchOf(row) {
	return {
		id: row.id,
		skillName: String(row.skill_name),
		input: String(row.input),
		createdAt: Number(row.created_at)
	};
}
function imageOf(row) {
	return {
		id: row.id,
		prompt: String(row.prompt),
		aspectRatio: String(row.aspect_ratio),
		model: String(row.model),
		state: row.state,
		hasReference: Boolean(String(row.reference_type)),
		createdAt: Number(row.created_at),
		finishedAt: typeof row.finished_at === "number" ? row.finished_at : void 0,
		error: optionalString(row.error_message),
		hasImage: row.result_bytes !== null && row.result_bytes !== void 0
	};
}
/** Open the current profile's social workspace store.
* @param profile - Active Harness profile directory.
* @returns Durable mutations and reads closed with the owning plugin.
*/
function createWorkspaceStore(profile) {
	const db = openStore(profile);
	const imageColumns = "id,prompt,aspect_ratio,model,reference_type,state,created_at,finished_at,error_message,result_bytes";
	const expireImages = (now = Date.now()) => {
		db.prepare("UPDATE image_generations SET state='interrupted',finished_at=?,error_message=? WHERE state='running' AND created_at < ?").run(now, "上次生成已中断，请重新生成。", now - RUN_EXPIRY_MS);
	};
	expireImages();
	function snapshot() {
		expireImages();
		return {
			accounts: db.prepare("SELECT * FROM accounts ORDER BY updated_at DESC, id DESC").all().map(accountOf),
			content: db.prepare("SELECT * FROM content_items ORDER BY updated_at DESC, id DESC").all().map(contentOf),
			skillLaunches: db.prepare("SELECT * FROM skill_launches ORDER BY created_at DESC, id DESC LIMIT ?").all(HISTORY_LIMIT).map(launchOf),
			images: db.prepare(`SELECT ${imageColumns} FROM image_generations ORDER BY created_at DESC, id DESC LIMIT ?`).all(HISTORY_LIMIT).map(imageOf)
		};
	}
	function generation(id) {
		const row = db.prepare(`SELECT ${imageColumns} FROM image_generations WHERE id = ?`).get(id);
		return row && imageOf(row);
	}
	return {
		snapshot,
		radarSources() {
			return db.prepare("SELECT id,name,topics,updated_at AS updatedAt FROM radar_sources ORDER BY updated_at DESC, id").all().map((row) => {
				const source = readRadarSource({
					...row,
					topics: JSON.parse(String(row.topics))
				});
				if (!source) throw new Error("Invalid saved radar source");
				return source;
			});
		},
		saveRadarSource(source) {
			const serialized = JSON.stringify(source.topics);
			if (source.id !== void 0) return db.prepare(`UPDATE OR IGNORE radar_sources SET name=?,topics=?,updated_at=? WHERE id=?`).run(source.name, serialized, Date.now(), source.id).changes > 0;
			return db.prepare(`INSERT OR IGNORE INTO radar_sources(id,name,topics,updated_at)
        SELECT ?,?,?,? WHERE (SELECT count(*) FROM radar_sources) < ?`).run(randomUUID(), source.name, serialized, Date.now(), radarLimits.sources).changes > 0;
		},
		deleteRadarSource(id) {
			return db.prepare("DELETE FROM radar_sources WHERE id=?").run(id).changes > 0;
		},
		disabledPublicTrends() {
			const disabled = new Set(db.prepare("SELECT platform FROM disabled_public_trends").all().map((row) => row.platform));
			return publicTrendPlatforms.filter((platform) => disabled.has(platform));
		},
		setPublicTrend(platform, enabled) {
			if (enabled) db.prepare("DELETE FROM disabled_public_trends WHERE platform=?").run(platform);
			else db.prepare("INSERT OR IGNORE INTO disabled_public_trends(platform) VALUES (?)").run(platform);
		},
		radarFeeds() {
			return db.prepare("SELECT * FROM radar_feeds ORDER BY name,id").all().flatMap((row) => readRadarFeed({
				...row,
				enabled: row.enabled === 1
			}) ?? []);
		},
		saveRadarFeed(feed) {
			if (feed.id) return db.prepare("UPDATE OR IGNORE radar_feeds SET name=?,kind=?,url=? WHERE id=?").run(feed.name, feed.kind, feed.url, feed.id).changes > 0;
			return db.prepare(`INSERT OR IGNORE INTO radar_feeds(id,name,kind,url)
        SELECT ?,?,?,? WHERE (SELECT count(*) FROM radar_feeds) < ?`).run(randomUUID(), feed.name, feed.kind, feed.url, radarFeedLimits.sources).changes > 0;
		},
		setRadarFeed(id, enabled) {
			return db.prepare("UPDATE radar_feeds SET enabled=? WHERE id=?").run(enabled ? 1 : 0, id).changes > 0;
		},
		deleteRadarFeed(id) {
			return db.prepare("DELETE FROM radar_feeds WHERE id=?").run(id).changes > 0;
		},
		saveAccount(input, now = Date.now()) {
			const id = input.id ?? randomUUID();
			db.prepare(`INSERT INTO accounts(id,platform,display_name,handle,profile_url,state,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET platform=excluded.platform,display_name=excluded.display_name,
        handle=excluded.handle,profile_url=excluded.profile_url,state=excluded.state,updated_at=excluded.updated_at`).run(id, input.platform, input.displayName, input.handle ?? null, input.profileUrl ?? null, input.state, now, now);
			const row = db.prepare("SELECT * FROM accounts WHERE id = ?").get(id);
			if (!row) throw new Error("Saved social account is unavailable");
			return accountOf(row);
		},
		deleteAccount(id) {
			return db.prepare("DELETE FROM accounts WHERE id = ?").run(id).changes > 0;
		},
		saveContent(input, now = Date.now()) {
			const id = input.id ?? randomUUID();
			db.prepare(`INSERT INTO content_items(id,title,platform,stage,scheduled_for,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,platform=excluded.platform,
        stage=excluded.stage,scheduled_for=excluded.scheduled_for,updated_at=excluded.updated_at`).run(id, input.title, input.platform, input.stage, input.scheduledFor ?? null, now, now);
			const row = db.prepare("SELECT * FROM content_items WHERE id = ?").get(id);
			if (!row) throw new Error("Saved content item is unavailable");
			return contentOf(row);
		},
		deleteContent(id) {
			return db.prepare("DELETE FROM content_items WHERE id = ?").run(id).changes > 0;
		},
		recordSkillLaunch(skillName, input, now = Date.now()) {
			const id = randomUUID();
			db.prepare("INSERT INTO skill_launches(id,skill_name,input,created_at) VALUES (?,?,?,?)").run(id, skillName, input, now);
			return {
				id,
				skillName,
				input,
				createdAt: now
			};
		},
		beginImage(input, now = Date.now()) {
			expireImages(now);
			const referenceType = input.referenceType ?? "";
			const referenceBytes = input.referenceBytes ?? Buffer.alloc(0);
			const fingerprint = createHash("sha256").update(JSON.stringify([
				input.prompt,
				input.aspectRatio,
				input.model,
				referenceType
			])).update(referenceBytes).digest("hex");
			const id = randomUUID();
			if (db.prepare(`INSERT INTO image_generations(
        id,request_key,fingerprint,prompt,aspect_ratio,model,reference_type,reference_bytes,state,created_at
      ) VALUES (?,?,?,?,?,?,?,?,'running',?) ON CONFLICT(request_key) DO NOTHING RETURNING id`).get(id, input.requestKey, fingerprint, input.prompt, input.aspectRatio, input.model, referenceType, referenceBytes, now)) return {
				kind: "created",
				id
			};
			const existing = db.prepare(`SELECT fingerprint,${imageColumns} FROM image_generations WHERE request_key = ?`).get(input.requestKey);
			if (!existing || existing.fingerprint !== fingerprint) return { kind: "conflict" };
			return {
				kind: "existing",
				generation: imageOf(existing)
			};
		},
		succeedImage(id, type, bytes, now = Date.now()) {
			db.prepare("UPDATE image_generations SET state='succeeded',result_type=?,result_bytes=?,finished_at=?,error_message=NULL WHERE id=? AND state='running'").run(type, bytes, now, id);
			return generation(id);
		},
		failImage(id, error, interrupted = false, now = Date.now()) {
			db.prepare("UPDATE image_generations SET state=?,finished_at=?,error_message=? WHERE id=? AND state='running'").run(interrupted ? "interrupted" : "failed", now, error, id);
			return generation(id);
		},
		image(id) {
			const row = db.prepare("SELECT result_type,result_bytes FROM image_generations WHERE id = ? AND result_bytes IS NOT NULL").get(id);
			if (!row || typeof row.result_type !== "string" || !(row.result_bytes instanceof Uint8Array)) return void 0;
			return {
				type: row.result_type,
				bytes: Buffer.from(row.result_bytes)
			};
		},
		generation,
		close() {
			db.close();
		}
	};
}
//#endregion
//#region lib/types/index.js
/** The authenticated workbench Host owns RedFox credentials and provider calls. */
/** Cordis plugin ID. */
const name = "redfox-social";
/** Host services used for owner access and secret storage. */
const inject = [
	"connection",
	"credentials",
	"profileContext",
	"skills"
];
/** Deployment controls validated by the Loader. */
const Config = z.object({
	automaticPublishing: z.boolean().default(true),
	timeoutMs: z.number().min(1e3).max(12e4).step(1).default(25e3),
	writingBatchTimeoutMs: z.number().min(1e3).max(6e5).step(1).default(12e4),
	publicTrendsEnabled: z.boolean().default(true),
	publicTrendTimeoutMs: z.number().min(1e3).max(2e4).step(1).default(5e3),
	publicTrendCacheMs: z.number().min(6e4).max(36e5).step(1).default(3e5),
	publicTrendStaleMs: z.number().min(36e5).max(864e5).step(1).default(216e5),
	creatorUploadTimeoutMs: z.number().min(1e3).max(6e5).step(1).default(18e4),
	maxResponseBytes: z.number().min(65536).max(16 * 1024 * 1024).step(1).default(4 * 1024 * 1024),
	taskPollIntervalMs: z.number().min(1e3).max(3e5).step(1).default(15e3),
	taskPollMaxDelayMs: z.number().min(1e3).max(36e5).step(1).default(3e5),
	taskPollMaxChecks: z.number().min(1).max(1e3).step(1).default(48)
});
const keyId = credentialKey("redfox-social", "redfox");
const validKey = /^[A-Za-z][A-Za-z0-9_-]{15,511}$/;
const storageError = {
	ok: false,
	reason: "storage"
};
function json(value, status = 200) {
	return Response.json(value, {
		status,
		headers: { "cache-control": "no-store" }
	});
}
/** Mount owner-only routes for querying, history, task checks, and credential management.
* @param ctx - Cordis Host realm that owns route registration and saved credentials.
* @param config - Validated upstream bounds.
*/
function apply(ctx, config) {
	const credentials = ctx.credentials;
	const history = createHistory(ctx.profileContext.dir);
	const workspace = createWorkspaceStore(ctx.profileContext.dir);
	const editorial = createEditorialStore(ctx.profileContext.dir);
	const publicationDiagnostics = createPublicationDiagnostics(ctx.profileContext.dir, () => ctx.logger.warn("RedFox publication history could not be saved"));
	const draftStorageScope = createHash("sha256").update("redfox-social:editorial-draft\0").update(ctx.profileContext.dir).digest("hex");
	const studio = createStudioStore(ctx.profileContext.dir);
	const automaticPublishing = config.automaticPublishing !== false;
	const platformAccounts = createPlatformAccounts(ctx.profileContext.dir, {
		timeoutMs: config.timeoutMs,
		uploadTimeoutMs: config.creatorUploadTimeoutMs,
		allowPublishing: automaticPublishing,
		readAsset: (id) => studio.artifact(id),
		report: (reason, platform) => ctx.logger.warn("Creator browser operation failed (%s, %s)", reason, platform)
	});
	const skills = createSocialSkillBundle();
	ctx.skills.registerProvider(() => skills.provider);
	const lifetime = new AbortController();
	const radarFetchOptions = {
		timeoutMs: config.publicTrendTimeoutMs,
		maxResponseBytes: config.maxResponseBytes,
		cacheMs: config.publicTrendCacheMs,
		staleMs: config.publicTrendStaleMs
	};
	const readPublicTrend = createPublicTrendReader(lifetime.signal, radarFetchOptions);
	const readRadarFeeds = createRadarFeedReader(lifetime.signal, radarFetchOptions);
	const publicationHandoff = createPublicationHandoff(editorial, platformAccounts, config.timeoutMs, lifetime.signal, config.creatorUploadTimeoutMs, publicationDiagnostics.observe);
	const environmentKey = () => {
		const key = process.env.REDFOX_API_KEY?.trim();
		return key && validKey.test(key) ? key : void 0;
	};
	const status = async () => {
		const key = await credentials.readRecord(keyId);
		if (key?.kind === "api-key" && key.key) return { source: "saved" };
		return { source: environmentKey() ? "environment" : "none" };
	};
	async function activeKey() {
		const record = await credentials.readRecord(keyId).then((value) => ({
			ok: true,
			value
		}), () => storageError);
		if (!record.ok) return storageError;
		return (record.value?.kind === "api-key" ? record.value.key : void 0) ?? environmentKey() ?? {
			ok: false,
			reason: "missingKey"
		};
	}
	function send(query, key, cancel) {
		const signals = [lifetime.signal, AbortSignal.timeout(config.timeoutMs)];
		if (cancel) signals.push(cancel);
		return requestRedfox(query, key, fetch, AbortSignal.any(signals), config.maxResponseBytes);
	}
	async function check(task, key) {
		if (lifetime.signal.aborted) return { result: {
			ok: false,
			reason: "cancelled"
		} };
		if (task.outputRunId) {
			const saved = history.run(task.outputRunId);
			if (saved) return {
				task,
				result: {
					ok: true,
					body: saved.body,
					runId: saved.run.id
				}
			};
		}
		if (task.state === "completed") return { result: {
			ok: false,
			reason: "notFound"
		} };
		if (!task.providerId) return { result: {
			ok: false,
			reason: "taskUncertain"
		} };
		const at = Date.now();
		if (task.visibleAt !== void 0 && task.visibleAt > at) return { result: {
			ok: false,
			reason: "taskBusy"
		} };
		const query = resolveQuery({
			operationId: task.resultOperationId,
			parameters: { taskId: task.providerId },
			...task.parent && { parent: task.parent }
		});
		if (!query.ok) return { result: {
			ok: false,
			reason: "invalid"
		} };
		const claim = history.claim(task.id, at, at + config.timeoutMs * 2);
		if (!claim) return { result: {
			ok: false,
			reason: "taskBusy"
		} };
		const result = typeof key === "string" ? await send(query, key) : key;
		if (lifetime.signal.aborted) return { result: {
			ok: false,
			reason: "cancelled"
		} };
		const updated = history.finishCheck(task.id, claim, query, result, Date.now(), config.taskPollIntervalMs, Math.max(config.taskPollIntervalMs, config.taskPollMaxDelayMs), config.taskPollMaxChecks);
		const response = result.ok && updated?.outputRunId ? {
			...result,
			runId: updated.outputRunId
		} : result.ok && updated?.reason === "invalidResponse" ? {
			ok: false,
			reason: "invalidResponse"
		} : result;
		return {
			...updated && { task: updated },
			result: response
		};
	}
	let polling = false;
	async function poll() {
		if (polling || lifetime.signal.aborted) return;
		polling = true;
		try {
			const now = Date.now();
			history.expire(now);
			const task = history.due(now);
			if (task) await check(task, await activeKey());
		} catch (error) {
			ctx.logger.warn("RedFox task polling failed: %s", error instanceof Error ? error.message : String(error));
		} finally {
			polling = false;
		}
	}
	ctx.effect(() => {
		const interval = setInterval(() => {
			poll();
		}, config.taskPollIntervalMs);
		poll();
		return () => {
			clearInterval(interval);
			lifetime.abort();
			workspace.close();
			editorial.close();
			publicationDiagnostics.close();
			studio.close();
			history.close();
		};
	}, "redfox-social: history and task polling");
	ctx.effect(() => () => platformAccounts.dispose(), "redfox-social: creator browser lifecycle");
	const publicTrendSettings = () => ({
		enabled: config.publicTrendsEnabled,
		disabled: workspace.disabledPublicTrends()
	});
	ctx.connection.fetch.register({
		path: PLATFORM_ACCOUNTS_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		fetch: (request) => platformAccounts.fetch(request)
	});
	ctx.connection.fetch.register({
		path: CREATOR_DATA_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		fetch: creatorDataRoute(platformAccounts, lifetime.signal)
	});
	ctx.connection.fetch.register({
		path: PLATFORM_PASSWORDS_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		fetch: platformPasswordRoute(credentials, platformAccounts.fillPassword)
	});
	ctx.connection.fetch.register({
		path: PUBLIC_TRENDS_PATH,
		methods: ["GET"],
		requestBody: "buffered",
		async fetch(request) {
			const search = new URL(request.url).searchParams;
			const source = search.get("source");
			const platform = publicTrendPlatforms.find((item) => item === source);
			const selected = source === null ? homeTrendPlatforms : source === "all" ? publicTrendPlatforms : platform && [platform];
			if (!selected) return json({
				ok: false,
				reason: "invalid"
			}, 400);
			try {
				const settings = publicTrendSettings();
				const refresh = search.get("refresh") === "1";
				const active = settings.enabled ? selected.filter((item) => !settings.disabled.includes(item)) : [];
				const groups = await Promise.all(active.map((item) => readPublicTrend(item, refresh)));
				return Response.json({
					ok: true,
					settings,
					groups
				}, { headers: { "cache-control": "no-store" } });
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				ctx.logger.warn("Could not read public trend sources: %s", error.name);
				return json(storageError, 503);
			}
		}
	});
	ctx.connection.fetch.register({
		path: RADAR_FEEDS_PATH,
		methods: ["GET"],
		requestBody: "buffered",
		async fetch(request) {
			try {
				const refresh = new URL(request.url).searchParams.get("refresh") === "1";
				const feeds = await readRadarFeeds(workspace.radarFeeds(), refresh);
				return Response.json({
					ok: true,
					feeds
				}, { headers: { "cache-control": "no-store" } });
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				ctx.logger.warn("Could not read radar subscriptions: %s", error.name);
				return json(storageError, 503);
			}
		}
	});
	ctx.connection.fetch.register({
		path: RADAR_SOURCES_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		async fetch(request) {
			try {
				if (request.method === "POST") {
					const action = parseRadarMutation(await request.json().catch(() => void 0));
					if (!action) return json({
						ok: false,
						reason: "invalid"
					}, 400);
					switch (action.action) {
						case "set-public":
							workspace.setPublicTrend(action.platform, action.enabled);
							break;
						case "save":
							if (!workspace.saveRadarSource(action)) return json({
								ok: false,
								reason: "invalid"
							}, 409);
							break;
						case "save-feed":
							if (!workspace.saveRadarFeed(action)) return json({
								ok: false,
								reason: "invalid"
							}, 409);
							break;
						case "remove":
							if (!workspace.deleteRadarSource(action.id)) return json({
								ok: false,
								reason: "notFound"
							}, 404);
							break;
						case "remove-feed":
							if (!workspace.deleteRadarFeed(action.id)) return json({
								ok: false,
								reason: "notFound"
							}, 404);
							break;
						case "set-feed":
							if (!workspace.setRadarFeed(action.id, action.enabled)) return json({
								ok: false,
								reason: "notFound"
							}, 404);
							break;
					}
				}
				return Response.json({
					ok: true,
					sources: workspace.radarSources(),
					feeds: workspace.radarFeeds(),
					publicTrends: publicTrendSettings()
				}, { headers: { "cache-control": "no-store" } });
			} catch (error) {
				if (!(error instanceof Error)) throw error;
				return json(storageError, 503);
			}
		}
	});
	const manualOnly = () => Response.json({
		state: "blocked",
		reason: "disabled"
	}, {
		status: 403,
		headers: { "cache-control": "no-store" }
	});
	ctx.connection.fetch.register({
		path: EDITORIAL_HANDOFF_PATH,
		methods: ["POST"],
		requestBody: "buffered",
		fetch: (request) => publicationDiagnostics.track(request, "handoff", async () => {
			if (!automaticPublishing) return manualOnly();
			try {
				return await publicationHandoff.fetch(request);
			} catch (error) {
				ctx.logger.warn("Publication handoff did not return a result: %s", error instanceof Error ? error.name : "Error");
				return Response.json({
					state: "uncertain",
					reason: "transport"
				}, {
					status: 503,
					headers: { "cache-control": "no-store" }
				});
			}
		})
	});
	for (const platform of directPublishPlatforms) ctx.connection.fetch.register({
		path: EDITORIAL_SUBMIT_PATHS[platform],
		methods: ["POST"],
		requestBody: "buffered",
		fetch: (request) => publicationDiagnostics.track(request, "submit", async () => {
			if (!automaticPublishing) return manualOnly();
			try {
				return await publishEditorial(request, platform, editorial, platformAccounts.submit, lifetime.signal, publicationHandoff.blocksDirect);
			} catch (error) {
				ctx.logger.warn("Platform submission did not return a result (%s, %s)", platform, error instanceof Error ? error.name : "Error");
				return Response.json({
					state: "uncertain",
					reason: "transport"
				}, {
					status: 503,
					headers: { "cache-control": "no-store" }
				});
			}
		}, platform)
	});
	for (const platform of ["jinritoutiao", "gongzhonghao"]) ctx.connection.fetch.register({
		path: EDITORIAL_PLATFORM_DRAFT_PATHS[platform],
		methods: ["POST"],
		requestBody: "buffered",
		fetch: (request) => publicationDiagnostics.track(request, "draft", async () => {
			if (!automaticPublishing) return manualOnly();
			try {
				return await savePlatformEditorialDraft(request, editorial, platform, platformAccounts.savePlatformDraft, lifetime.signal);
			} catch (error) {
				ctx.logger.warn("Platform draft did not return a result (%s, %s)", platform, error instanceof Error ? error.name : "Error");
				return Response.json({
					state: "uncertain",
					reason: "transport"
				}, {
					status: 503,
					headers: { "cache-control": "no-store" }
				});
			}
		}, platform)
	});
	ctx.connection.fetch.register({
		path: MANUAL_PUBLICATION_PATH,
		methods: ["GET"],
		requestBody: "buffered",
		async fetch(request) {
			try {
				return manualPublicationResponse(request, editorial, studio);
			} catch (error) {
				ctx.logger.warn("Manual publication package could not be opened: %s", error instanceof Error ? error.name : "Error");
				return Response.json({
					ok: false,
					reason: "unavailable"
				}, {
					status: 503,
					headers: { "cache-control": "no-store" }
				});
			}
		}
	});
	ctx.connection.fetch.register({
		path: EDITORIAL_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		async fetch(request) {
			let reply;
			try {
				const historyId = request.method === "GET" ? new URL(request.url).searchParams.get("publicationHistory") : null;
				if (historyId !== null) {
					if (!isEditorialId(historyId)) return Response.json({
						ok: false,
						reason: "invalid"
					}, {
						status: 400,
						headers: { "cache-control": "no-store" }
					});
					const post = editorial.snapshot().posts.find((post) => post.id === historyId);
					return Response.json({
						ok: true,
						history: post ? publicationDiagnostics.read(post.id) : []
					}, { headers: { "cache-control": "no-store" } });
				}
				reply = request.method === "GET" ? {
					ok: true,
					snapshot: editorial.snapshot()
				} : editorial.write(await request.json().catch(() => void 0));
			} catch (error) {
				ctx.logger.warn("Could not open the editorial workspace: %s", error instanceof Error ? error.name : "Error");
				reply = {
					ok: false,
					reason: "storage"
				};
			}
			const status = reply.ok ? 200 : reply.reason === "conflict" ? 409 : reply.reason === "storage" ? 503 : 400;
			const result = reply.ok ? {
				...reply,
				snapshot: {
					...reply.snapshot,
					draftStorageScope,
					automaticPublishing
				}
			} : reply;
			return Response.json(result, {
				status,
				headers: { "cache-control": "no-store" }
			});
		}
	});
	let archiveWorkspace;
	ctx.inject([
		"workspaceFiles",
		"sessions",
		"sandboxPolicy"
	], (scope) => {
		scope.effect(() => {
			archiveWorkspace = (action, signal) => archiveStudioWorkspaceFile(scope, studio, action, AbortSignal.any([signal, lifetime.signal]));
			return () => {
				archiveWorkspace = void 0;
			};
		}, "redfox-social: Studio WorkspaceFiles archival");
	});
	async function serveStudio(request) {
		try {
			return await studioResponse(studio, request, archiveWorkspace);
		} catch (error) {
			ctx.logger.warn("Could not open the content studio: %s", error instanceof Error ? error.name : "Error");
			return Response.json({
				ok: false,
				reason: "storage"
			}, {
				status: 503,
				headers: { "cache-control": "no-store" }
			});
		}
	}
	ctx.connection.fetch.register({
		path: STUDIO_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		fetch: serveStudio
	});
	ctx.connection.fetch.register({
		path: STUDIO_UPLOAD_PATH,
		methods: ["POST"],
		requestBody: "streaming",
		fetch: serveStudio
	});
	ctx.connection.fetch.register({
		path: WORKSPACE_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		async fetch(request) {
			try {
				const query = new URL(request.url).searchParams;
				if (request.method === "GET" && query.get("view") === "skill") {
					const instructions = await skills.detail(query.get("name") ?? "");
					return instructions === void 0 ? json({
						ok: false,
						reason: "notFound"
					}, 404) : json({
						ok: true,
						view: "skill",
						instructions
					});
				}
				const result = request.method === "GET" ? readWorkspace(query.get("view"), skills.catalog, workspace) : writeWorkspace(await request.json().catch(() => void 0), skills.catalog, workspace);
				return json(result, result.ok ? 200 : 400);
			} catch (error) {
				ctx.logger.warn("Social workspace operation failed: %s", error instanceof Error ? error.message : String(error));
				return json(storageError, 503);
			}
		}
	});
	ctx.connection.fetch.register({
		path: BREAKDOWN_PATH,
		methods: ["POST"],
		requestBody: "buffered",
		fetch: (request) => analyzePost(ctx, request, ctx.profileContext.dir, lifetime.signal, config.timeoutMs)
	});
	ctx.connection.fetch.register({
		path: ADAPT_POST_PATH,
		methods: ["POST"],
		requestBody: "buffered",
		fetch: (request) => analyzePost(ctx, request, ctx.profileContext.dir, lifetime.signal, config.timeoutMs, "adapt")
	});
	ctx.connection.fetch.register({
		path: ADAPT_POSTS_PATH,
		methods: ["POST"],
		requestBody: "buffered",
		fetch: (request) => adaptPosts(ctx, request, ctx.profileContext.dir, lifetime.signal, config.writingBatchTimeoutMs)
	});
	ctx.connection.fetch.register({
		path: REVIEW_POST_PATH,
		methods: ["POST"],
		requestBody: "buffered",
		fetch: (request) => reviewPost(ctx, request, ctx.profileContext.dir, lifetime.signal, config.timeoutMs, config.writingBatchTimeoutMs)
	});
	ctx.connection.fetch.register({
		path: IMAGE_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		async fetch(request) {
			if (request.method === "GET") try {
				const image = readWorkspaceImage(workspace, new URL(request.url).searchParams.get("id"));
				return image ? new Response(Uint8Array.from(image.bytes), { headers: {
					"content-type": image.type,
					"cache-control": "private, max-age=3600",
					"x-content-type-options": "nosniff"
				} }) : json({
					ok: false,
					reason: "notFound"
				}, 404);
			} catch (error) {
				ctx.logger.warn("Social workspace image read failed: %s", error instanceof Error ? error.message : String(error));
				return json(storageError, 503);
			}
			try {
				const input = await request.json().catch(() => void 0);
				const signal = AbortSignal.any([lifetime.signal, request.signal]);
				const result = await generateWorkspaceImage(input, ctx.apiiImage, workspace, signal);
				return json(result, result.ok ? 200 : result.reason === "invalid" ? 400 : 503);
			} catch (error) {
				ctx.logger.warn("Social workspace image generation failed: %s", error instanceof Error ? error.message : String(error));
				return json(storageError, 503);
			}
		}
	});
	ctx.connection.fetch.register({
		path: ARCHIVE_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		async fetch(request) {
			try {
				return json(request.method === "GET" ? readArchive(history, new URL(request.url).searchParams) : await writeArchive(history, await request.json().catch(() => void 0), async (task) => {
					const refreshed = await check(task, await activeKey());
					if (refreshed.task) return {
						ok: true,
						view: "task",
						task: refreshed.task
					};
					if (!refreshed.result.ok) return refreshed.result;
					return {
						ok: true,
						view: "task",
						task
					};
				}));
			} catch (error) {
				ctx.logger.warn("RedFox archive operation failed: %s", error instanceof Error ? error.message : String(error));
				return json(storageError, 503);
			}
		}
	});
	ctx.connection.fetch.register({
		path: SETTINGS_PATH,
		methods: ["GET", "POST"],
		requestBody: "buffered",
		async fetch(request) {
			if (request.method === "GET") try {
				return json({
					ok: true,
					...await status()
				});
			} catch (error) {
				if (error instanceof Error) return json(storageError, 503);
				throw error;
			}
			const body = await request.json().catch(() => void 0);
			if (!(typeof body === "object" && body !== null && "key" in body)) return json({
				ok: false,
				reason: "invalid"
			}, 400);
			const key = typeof body.key === "string" ? body.key.trim() : body.key;
			if (key !== null && (typeof key !== "string" || !validKey.test(key))) return json({
				ok: false,
				reason: "invalid"
			}, 400);
			try {
				if (key === null) {
					await credentials.deleteRecord(keyId);
					return json({
						ok: true,
						source: environmentKey() ? "environment" : "none"
					});
				}
				await credentials.modifyRecord(keyId, () => Promise.resolve({
					kind: "api-key",
					key
				}));
				return json({
					ok: true,
					source: "saved"
				});
			} catch (error) {
				if (error instanceof Error) return json(storageError, 503);
				throw error;
			}
		}
	});
	ctx.connection.fetch.register({
		path: QUERY_PATH,
		methods: ["POST"],
		requestBody: "buffered",
		async fetch(request) {
			const query = resolveQuery(await request.json().catch(() => void 0));
			if (!query.ok) return json({
				ok: false,
				reason: "invalid",
				fields: query.fields
			}, 400);
			const key = await activeKey();
			if (typeof key !== "string") return json(key, key.reason === "storage" ? 503 : 409);
			try {
				if (query.parent && !history.hasResult(query.parent)) return json({
					ok: false,
					reason: "notFound"
				}, 404);
				const providerId = query.parameters.taskId;
				const existing = providerId && checkedTasks.has(query.operation.id) && history.taskByProvider(query.operation.id, providerId);
				if (existing) return json((await check(existing, key)).result);
				const at = Date.now();
				const parameters = Object.fromEntries(Object.entries(query.parameters).map(([field, value]) => [field, value.replaceAll(key, "[redacted]")]));
				const savedQuery = {
					...query,
					parameters
				};
				const submitted = submittedTasks.has(query.operation.id);
				const id = history.begin(savedQuery, at, at + config.timeoutMs * 2);
				const result = await send(query, key, submitted ? void 0 : request.signal);
				if (lifetime.signal.aborted) return json({
					ok: false,
					reason: "cancelled"
				});
				const task = history.finish(id, savedQuery, result, Date.now(), config.taskPollIntervalMs);
				return json(result.ok ? {
					...result,
					runId: id,
					...task && { task }
				} : result);
			} catch (error) {
				ctx.logger.warn("RedFox query persistence failed: %s", error instanceof Error ? error.message : String(error));
				return json(storageError, 503);
			}
		}
	});
}
//#endregion
export { Config, apply, inject, name };
