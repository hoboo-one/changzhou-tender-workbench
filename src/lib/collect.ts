import {
  createSearchClient,
  extractBudgetYuan,
  extractDeadlineFacts,
  hasMaskedDateTime,
  verifyDeadline,
} from '@/lib/tender-search';
import { classifyAnnouncement, extractOfficialNumbers, officialNumberKey } from '@/lib/announcement';
import { decodeVerifyNote, encodeVerifyNote, type VerifyEvidence } from '@/lib/verify-note';
import { formatBeijingDate, formatBeijingDateTime, isDateOnlyDeadline } from '@/lib/time';
import { fetchPageText } from '@/lib/page-fetch';
import {
  applyDeadlineFill,
  beginSyncRun,
  deadlineChangeSources,
  deleteProjectsByIds,
  finishSyncRun,
  findProjectIdsBySourceUrls,
  hasRunningSyncRun,
  insertProjectChangesBatch,
  insertProjectIfAbsent,
  insertProjectsBatch,
  lastSyncStartedAt,
  listProjectChangeSourceUrls,
  listDeadlineChangeSources,
  listProjectDeadlinesByIds,
  listProjectIdentityRows,
  listProjectPlatformRows,
  listProjectScopeRows,
  listProjectSourceUrls,
  listProjectTenderKeys,
  listProjectTitleRows,
  listProjectTitles,
  listProjectsForDeadlineRecheck,
  listProjectsMissingDeadline,
  tenderKeyOf,
  updateProjectPlatformsByName,
  updateProjectTenderNo,
  updateProjectTitle,
  updateProjectVerify,
} from '@/storage/database/projects.service';
import type { CollectProjectInput, PendingChange } from '@/storage/database/projects.service';
import type { Category, VerifyState } from '@/data/types';
import { CATEGORIES } from '@/data/types';
import { detectPlatform, isBlockedSource } from '@/data/platforms';

interface WebItem {
  title?: string;
  url?: string;
  content?: string;
  snippet?: string;
  publish_time?: string;
  site_name?: string;
}

interface CollectQuery {
  category: Category;
  keywords: string;
}

export const COLLECT_QUERIES: CollectQuery[] = [
  { category: '房建', keywords: '常州 房屋建筑 施工总承包 招标公告 投标截止时间' },
  { category: '房建', keywords: '常州 武进区 房建 施工 招标公告 投标截止时间' },
  { category: '房建', keywords: '常州 新北区 天宁区 钟楼区 建筑工程 招标公告' },
  { category: '房建', keywords: '溧阳 金坛 房屋建筑 施工总承包 招标公告' },
  { category: '装修', keywords: '常州 装修改造 提升改造 工程 招标公告 投标截止时间' },
  { category: '装修', keywords: '常州 学校 医院 装修工程 招标公告 投标截止时间' },
  { category: '装修', keywords: '常州 办公楼 装饰装修 改造 招标 投标截止时间' },
  { category: '配套工程', keywords: '常州 市政配套 老旧小区改造 工程 招标公告 投标截止时间' },
  { category: '配套工程', keywords: '常州 道路 雨污分流 管网 工程 招标公告' },
  { category: '配套工程', keywords: '常州 景观绿化 电力 给排水 配套工程 招标公告' },
  { category: '物业', keywords: '常州 物业管理服务项目 招标公告 投标截止时间' },
  { category: '物业', keywords: '常州 安置小区 物业服务 招标公告' },
  { category: '物业', keywords: '常州 学校 医院 物业管理服务 采购公告' },
  { category: '土地出让', keywords: '常州 国有建设用地使用权 挂牌出让公告' },
  { category: '土地出让', keywords: '常州 土地 挂牌出让 竞买 公告' },
  { category: '土地出让', keywords: '金坛 溧阳 工业用地 挂牌出让 公告' },
  { category: '房建', keywords: '常州 钟楼区 安置房 保障房 建设工程 招标公告' },
  { category: '房建', keywords: '常州 经开区 房屋 施工 监理 招标公告' },
  { category: '房建', keywords: '常州 学校 医院 新建扩建 工程 招标公告' },
  { category: '装修', keywords: '溧阳 金坛 装修 改造 工程 招标公告' },
  { category: '装修', keywords: '常州 精装修 幕墙 门窗 工程 招标公告' },
  { category: '配套工程', keywords: '常州 河道 整治 水利 防洪 工程 招标公告' },
  { category: '配套工程', keywords: '常州 供水 燃气 供热 管线 工程 招标公告' },
  { category: '配套工程', keywords: '常州 消防 弱电 智能化 工程 招标公告' },
  { category: '配套工程', keywords: '武进 新北 天宁 钟楼 老旧小区 改造 招标公告' },
  { category: '物业', keywords: '常州 医院 保洁 保安 后勤服务 采购公告' },
  { category: '物业', keywords: '常州 产业园区 写字楼 物业服务 采购公告' },
  { category: '土地出让', keywords: '常州 武进区 新北区 国有建设用地 出让 公告' },
  { category: '土地出让', keywords: '常州 天宁区 钟楼区 经开区 土地 出让 公告' },
  { category: '房建', keywords: '常州 安置房 保障性住房 施工 招标公告 投标截止时间' },
  { category: '配套工程', keywords: '常州 电梯 加装 改造 工程 招标公告' },
];

/** 每个检索式最多取回的条数 */
const QUERY_PAGE_SIZE = 50;
/** 检索阶段并发数 */
const SEARCH_CONCURRENCY = 4;
/** 入库批量大小 */
const INSERT_BATCH_SIZE = 50;

const DISTRICTS: { key: string; label: string }[] = [
  { key: '武进区', label: '武进区' },
  { key: '钟楼区', label: '钟楼区' },
  { key: '天宁区', label: '天宁区' },
  { key: '新北区', label: '新北区' },
  { key: '金坛区', label: '金坛区' },
  { key: '金坛', label: '金坛区' },
  { key: '溧阳市', label: '溧阳市' },
  { key: '溧阳', label: '溧阳市' },
  { key: '经济开发区', label: '常州经开区' },
  { key: '经开区', label: '常州经开区' },
];

export function detectDistrict(text: string): string {
  for (const district of DISTRICTS) {
    if (text.includes(district.key)) {
      return district.label;
    }
  }
  return '常州市';
}

export function detectPurchaser(text: string): string | null {
  const matched = text.match(/(?:招标人|采购人|出让方|出让人|转让方)[：:为\s]*([^\s，,。；;（(]{4,28})/);
  return matched ? matched[1].trim() : null;
}

/** 检索接口偶发失败时，把底层错误整理成一句人能看懂的话 */
function describeSearchError(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  if (!raw || raw.includes('[object Object]')) {
    return '检索接口返回异常（多为限流），下一轮采集会自动重试';
  }
  return raw.length > 120 ? `${raw.slice(0, 120)}…` : raw;
}

export function cleanTitle(raw: string): string {
  let text = raw.trim();
  // 「XXX招标公告(原标题: 真实标题)」这类转载格式，直接取原标题
  const original = text.match(/[（(]\s*原标题\s*[:：]\s*([\s\S]+?)\s*[)）]\s*$/);
  if (original && original[1].trim().length >= 8) {
    text = original[1].trim();
  }
  return text
    // 「常州_年度物业服务集中采购项目招标公告」这类站点地域前缀
    .replace(/^(?:常州|江苏|中国|武进|金坛|溧阳|新北|天宁|钟楼|经开)[区市]?[_—|｜]\s*/, '')
    .replace(/^[\[［【][^\]］】]{1,10}[\]］】]\s*/, '')
    .replace(
      /[\[［【](?:报名结束|正在报名|已结束|已作废|已撤回|结果公示|中标结果|成交公告|进行中|流标|终止)[\]］】]/g,
      '',
    )
    .replace(/[(（]\s*\d{8}\s*\/[0-9a-fA-F-]{8,}\s*[)）]/g, '')
    .replace(/[（(](?:常州|江苏|中国)[^）)]{0,12}(?:交易中心|交易服务平台|公共资源交易网)?[）)]/g, '')
    .replace(
      /[-—_|｜][^-—_|｜]{0,24}(?:乙方宝|甲方宝|销邦招标平台|必联网|水滴标讯|剑鱼标讯|比地招标网|中国采招网|千里马|鲁班建业|招标雷达|中招联合|招标采购导航网|采招网|耀采网|建筑市场网|中国招标投标公共服务平台|标找找|启信宝|企查查|天眼查|爱企查|58安居客|安居客|房天下|商铺网|赶集网|百姓网|招标网|采购网|招标有限公司|交易中心|交易网|交易平台|信息网)(?:官网)?\s*$/,
      '',
    )
    .replace(
      /[-—_|｜]\s*(?:常州市公共资源交易中心|常州市政府采购网|全国公共资源交易平台|常州市人民政府).*$/,
      '',
    )
    .replace(
      /(?:[-—_|｜][^-—_|｜]*)+[-—_|｜][^-—_|｜]*(?:招标网|采购网|信息网|标讯|官网|电子交易平台)$/,
      '',
    )
    // 「…施工总承包-招标公告/资审公告」这类栏目组合后缀
    .replace(/[-—_|｜]\s*(?:招标公告|采购公告|交易公告|通知公告)[/／][^\s]{2,10}\s*$/, '')
    // 「...招标公告_独家项目_项目」这类栏目后缀
    .replace(/(?:_[^_\s]{1,10})+$/, '')
    // 「...招租公告招租公告」这类重复尾词
    .replace(/(.{4,24})\1$/, '$1')
    // 「XXX项目XXX项目施工总承包招标公告」这类标题被复制了一遍
    .replace(/^(.{8,40}?)\1/, '$1')
    // 结尾的「(3204811804230101-BD-004;)」之类的纯编号括号
    .replace(/[(（]\s*[\dA-Za-z][\dA-Za-z-]{6,}[;；]?\s*[)）]\s*$/, '')
    // 搜索结果标题被截断时带出的省略号标记（保留已截断的正文，去掉标记本身）
    .replace(/[.．·…]{1,}\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const SITE_ONLY_PATTERN =
  /(?:招标网|采购网|采购与招标网|公共资源交易网|公共资源交易中心|交易平台|政务服务中心|人民政府|分中心|招标中标信息|中标信息|招标公告信息|招标信息|中标公示)$/;
/** 「江苏弱电招标网-江苏弱电工程招标采购公告」这类站点栏目页 */
const SITE_INLINE_PATTERN = /(?:招标网|采购网|标讯网|信息网|交易网)[-—_|｜]/;
/** 「…招标采购-招标公告-中标结果-建筑市场网」这类站点索引页 */
const SITE_INDEX_PATTERN = /[-—_|｜][^-—_|｜]{0,16}(?:招标公告|采购公告|中标结果|结果公示)[-—_|｜]/;
/** 分类信息平台的个人房源/找店帖与企业工商信息页，不是招投标公告 */
const ADS_PATTERN =
  /58安居客|安居客|房天下|商铺网|赶集网|百姓网|启信宝|企查查|天眼查|爱企查|找店|转让费|中介|房东直租|旺铺|个人商铺/;
/** 宣传稿、工作动态、政策解读一类非公告内容 */
const NEWS_PATTERN = /助力|赋能|提质增效|经验做法|工作动态|新闻|简报|政策解读|问答|访谈/;
/** 商机解读、行业资讯一类营销/资讯稿 */
const JUNK_PATTERN = /深度解读|行业资讯|最新进展|商机|调研报告|项目汇总|招标预告汇总|趋势分析/;
/** 「招标公告/资审公告」这类只有栏目名、没有项目名的标题 */
const GENERIC_ONLY_PATTERN =
  /^(?:招标|采购|交易|中标|成交)?(?:公告|公示|信息|结果)[/／]?(?:资审)?(?:公告|公示)?$/;
/** 中标/成交/评标结果类公告已经结束，不是可投标段 */
const RESULT_PATTERN = /中标结果|中标公告|中标公示|中标候选人|成交结果|成交公告|评标结果|流标公告|废标公告/;
/** 房产出租/招租类不属于本台账关注的工程招标，一律不入库 */
const RENT_PATTERN = /招租|竞租|承租|出租|房产租赁|房屋租赁|商铺|门面房|摊位|租金/;
/** 被原站截断的标题（结尾带省略号），看不出标段名 */
const TRUNCATED_PATTERN = /(?:\.{2,}|…)\s*$/;
const TENDER_WORD_PATTERN = /招标|采购|出让|挂牌|招租|出租|竞租|竞价|工程|公告|更正|答疑|中标/;
const POLICY_PATTERN = /暂行办法|管理办法|实施细则|政策解读|工作要点|年度计划|收费标准|指导意见/;

/** 过滤掉栏目页、站点聚合页、政策文件与信息量不足的标题 */
export function isMeaningfulTitle(title: string): boolean {
  const text = title.trim();
  if (text.length < 8) {
    return false;
  }
  if (
    SITE_ONLY_PATTERN.test(text) ||
    SITE_INLINE_PATTERN.test(text) ||
    SITE_INDEX_PATTERN.test(text) ||
    POLICY_PATTERN.test(text) ||
    NEWS_PATTERN.test(text) ||
    JUNK_PATTERN.test(text) ||
    GENERIC_ONLY_PATTERN.test(text) ||
    RESULT_PATTERN.test(text) ||
    RENT_PATTERN.test(text) ||
    TRUNCATED_PATTERN.test(text) ||
    ADS_PATTERN.test(text)
  ) {
    return false;
  }
  // 「关键词 + 招标采购」是比地招标网/江苏招标网这类站点按关键词生成的落地页
  if (/招标采购$/.test(text)) {
    return false;
  }
  return TENDER_WORD_PATTERN.test(text);
}

/** 24 个月之前的公告不再入库，避免过期多年的旧公告占满台账 */
const MAX_AGE_MS = 24 * 30 * 24 * 60 * 60 * 1000;

/** 公告发布时间是否已经过旧（解析不出时间时按不过旧处理，保留公告） */
export function isStaleAnnouncement(publishTime?: string | null): boolean {
  if (!publishTime) {
    return false;
  }
  const raw = publishTime.trim().replace(/\s+UTC$/, 'Z').replace(' ', 'T');
  const time = Date.parse(raw);
  if (Number.isNaN(time)) {
    return false;
  }
  return Date.now() - time > MAX_AGE_MS;
}

/** 归一化标题：仅保留汉字、字母与数字，用于同一公告被多站收录时的去重 */
export function normalizeTitle(title: string): string {
  return title
    .replace(/[\s\u3000]+/g, '')
    .replace(/[^\p{Script=Han}\p{L}\p{N}]/gu, '')
    .toLowerCase();
}

/** 两个标题是否有至少 12 字的实质重合片段，用于确认是同一标段的不同轮次公告 */
export function shareLongFragment(a: string, b: string): boolean {
  const left = normalizeTitle(a);
  const right = normalizeTitle(b);
  const maxLen = Math.min(left.length, right.length);
  for (let len = Math.min(24, maxLen); len >= 12; len -= 1) {
    for (let start = 0; start + len <= left.length; start += 1) {
      if (right.includes(left.slice(start, start + len))) {
        return true;
      }
    }
  }
  return false;
}

export interface CollectResult {
  ok: boolean;
  found: number;
  created: number;
  updated: number;
  failed: number;
  message: string;
  filtered: number;
}

/**
 * 业务范围之外的标题：属于其他行业采购，不进入房地产台账。
 * 先判标题，再判是否为工程/物业类表述，避免误伤「医疗器械产业园」这类正常工程。
 */
const OFF_TOPIC_PATTERN =
  /义齿|口腔修复|医疗器械(?:采购|配送|耗材)|药品(?:采购|配送)|疫苗|试剂(?:采购|配送)|校服|印刷服务|食堂人员|食材配送|车辆维修|加油服务/;
const ESTATE_WORD_PATTERN =
  /工程|施工|建设|改造|装修|设计|监理|勘察|物业|房屋|场地|土地|出让|招标代理|造价|咨询/;

export function isOffTopicTitle(title: string): boolean {
  if (!OFF_TOPIC_PATTERN.test(title)) {
    return false;
  }
  return !ESTATE_WORD_PATTERN.test(title);
}

function looksLikeChangzhouTender(title: string, content: string, category: Category): boolean {
  const text = `${title} ${content}`;
  if (!text.includes('常州')) {
    return false;
  }
  if (category === '物业') {
    return true;
  }
  return /招标|出让|挂牌|招租|竞价/.test(text);
}

const CHANGE_KIND: Record<string, string> = {
  terminate: '终止',
  award: '中标',
  contract: '合同',
  correction: '更正',
  reissue: '重发',
  plan: '计划',
};

function changeKindOf(announcementType: string, title: string): string {
  const mapped = CHANGE_KIND[announcementType];
  if (mapped) {
    return mapped;
  }
  if (/更正|变更|澄清|答疑/.test(title)) {
    return '更正';
  }
  if (/重发|重新招标/.test(title)) {
    return '重发';
  }
  return '变更';
}

/** 变更记录写清「这次公告改了什么」，而不是只留一句标题 */
function changeDetailOf(
  announcementType: string,
  title: string,
  matchedTitle: string,
  bidDeadline: string | null,
): string {
  const deadlineNote = bidDeadline
    ? `本次公告给出的投标截止时间为 ${formatBeijingDateTime(bidDeadline)}（北京时间）`
    : '本次公告未给出可解析的投标截止时间';
  switch (announcementType) {
    case 'correction':
      return `针对「${matchedTitle}」发布更正公告，只覆盖本次公告明确变更的字段；${deadlineNote}`;
    case 'reissue':
      return `同一标段重新发布招标公告，覆盖新一轮报名与投标安排；${deadlineNote}`;
    case 'award':
      return '同一标段已发布中标（成交）结果公告，台账状态转为已中标';
    case 'terminate':
      return '同一标段已发布终止公告，台账状态转为已终止';
    case 'contract':
      return '同一标段已发布合同公示，作为该标段的后续归档';
    default:
      return `同一标段又发布一轮公告：${title}`;
  }
}

/** 截止时间抽取结果：值 + 原文依据 + 正文来源 */
export interface DeadlineResolution {
  deadline: string | null;
  dateOnly: boolean;
  label: string | null;
  excerpt: string | null;
  source: 'search' | 'page';
  /** 抓整页正文失败时的原因 */
  pageError: string | null;
  /** 原文把时间打码（****年**月**日），再多抓一次也拿不到 */
  masked: boolean;
}

/**
 * 从「搜索结果正文」开始抽截止时间，抽不到再抓整页正文抽一次。
 * 官方公告的投标截止时间通常写在 5～7 节，搜索结果给的 content 常常只有开头几百字，
 * 因此必须补抓整页，否则永远抽不到。
 */
export async function resolveDeadlineFromSource(input: {
  text: string;
  url: string | null;
  allowPageFetch?: boolean;
}): Promise<DeadlineResolution> {
  const facts = extractDeadlineFacts(input.text);
  const maskedInSearch = hasMaskedDateTime(input.text);
  const fromSearch: DeadlineResolution = {
      deadline: facts.bidDeadline,
      dateOnly: facts.bidDateOnly,
      label: facts.bidLabel,
      excerpt: facts.bidExcerpt,
      source: 'search',
      pageError: null,
      masked: !facts.bidDeadline && maskedInSearch,
  };
  if ((facts.bidDeadline && !facts.bidDateOnly) || input.allowPageFetch === false || !input.url) {
    return fromSearch;
  }

  const page = await fetchPageText(input.url);
  if (!page.text) {
    if (facts.bidDeadline) return fromSearch;
    return {
      deadline: null,
      dateOnly: false,
      label: null,
      excerpt: null,
      source: 'page',
      pageError: page.error,
      masked: maskedInSearch,
    };
  }

  const pageFacts = extractDeadlineFacts(page.text);
  if (!pageFacts.bidDeadline && facts.bidDeadline) return fromSearch;
  return {
    deadline: pageFacts.bidDeadline,
    dateOnly: pageFacts.bidDateOnly,
    label: pageFacts.bidLabel,
    excerpt: pageFacts.bidExcerpt,
    source: 'page',
    pageError: null,
    masked: !pageFacts.bidDeadline && (maskedInSearch || hasMaskedDateTime(page.text)),
  };
}

export interface DeadlineBackfillResult {
  /** 本轮检查的条数 */
  checked: number;
  /** 原本空着、成功补录的条数 */
  filled: number;
  /** 库内值被原文修正的条数（多为早期按截断正文解析错的值） */
  corrected: number;
  /** 仍然待确认的条数 */
  remaining: number;
  /** 待确认 / 未覆盖的原因分布 */
  reasons: { reason: string; count: number }[];
  /** 实际抓到整页正文的条数 */
  pageFetched: number;
  unchanged: number;
}

function shouldSaveDeadline(previous: string | null, deadline: string, fromArchivedCorrection?: boolean): boolean {
  if (!previous) return true;
  if (isDateOnlyDeadline(deadline)) return false;
  if (isDateOnlyDeadline(previous) && formatBeijingDate(previous) === formatBeijingDate(deadline)) return true;
  const incoming = Date.parse(deadline);
  const stored = Date.parse(previous);
  return incoming > stored || (Boolean(fromArchivedCorrection) && incoming < stored);
}

/**
 * 存量回填 / 复核：
 * - mode='missing'：只处理缺截止时间的台账，抽到就补录；
 * - mode='recheck'：连库内已有的值一起按原文复核，原文更晚则按原文修正
 *   （原文更早时不覆盖，保留「可能已延期」的判断，避免把延期后的新时间改回旧值）。
 * 抓不到正文或正文没给时间时，把原因写进核验证据，页面上能直接看到「为什么还是待确认」。
 */
export async function backfillDeadlines(options?: {
  limit?: number;
  concurrency?: number;
  mode?: 'missing' | 'recheck';
  days?: number;
  /** 指定台账 id，跳过筛选直接复核（验收 / 线上定点修复用） */
  ids?: string[];
  dryRun?: boolean;
}): Promise<DeadlineBackfillResult> {
  const limit = options?.limit ?? 40;
  const concurrency = Math.max(1, options?.concurrency ?? 3);
  const mode = options?.mode ?? 'missing';
  const ids = options?.ids ?? [];
  const rows =
    ids.length > 0
      ? await listProjectDeadlinesByIds(ids)
      : mode === 'missing'
        ? await listProjectsMissingDeadline(limit)
        : await listProjectsForDeadlineRecheck({ limit, days: options?.days });
  const reasons = new Map<string, number>();
  let filled = 0;
  let corrected = 0;
  let pageFetched = 0;
  let unchanged = 0;

  for (let index = 0; index < rows.length; index += concurrency) {
    const chunk = rows.slice(index, index + concurrency);
    const related = await listDeadlineChangeSources(chunk);
    const settled = await Promise.allSettled(
      chunk.map(async (row) => {
        const outcome = await verifyDeadline({
          ...row,
          sourceUrl: row.sourceUrl ?? '',
          relatedSourceUrls: related.get(row.id),
        });
        const checkedAt = outcome.evidence.checkedAt ?? new Date().toISOString();
        const note = encodeVerifyNote(outcome.evidence);
        const pageOk = outcome.evidence.source === 'page';
        const live = outcome.liveDeadline;
        if (!live || isDateOnlyDeadline(live)) {
          // 库内已有值的记录，复核失败时不覆盖原结论，只记原因
          if (!row.bidDeadline && !options?.dryRun) {
            await updateProjectVerify(row.id, outcome.state, checkedAt, note, row.bidDeadline);
          }
          return {
            kind: 'miss' as const,
            page: pageOk,
            reason: live ? '原文只给日期，具体时刻待确认' : outcome.evidence.summary,
          };
        }

        if (outcome.state === 'consistent') {
          return { kind: 'same' as const, page: pageOk, reason: null };
        }

        if (!shouldSaveDeadline(row.bidDeadline, live, outcome.fromArchivedCorrection)) {
          // 原文比台账早：多半检索到的是较早一轮公告，不覆盖库内值
          return {
            kind: 'miss' as const,
            page: pageOk,
            reason: '原文时间早于台账（可能为较早一轮公告），保留原值',
          };
        }

        const saved = options?.dryRun || await applyDeadlineFill({
          id: row.id,
          previousDeadline: row.bidDeadline,
          bidDeadline: live,
          verifyState: outcome.state,
          verifyNote: note,
          checkedAt,
        });
        if (!saved) return { kind: 'miss' as const, page: pageOk, reason: '记录已被其他任务更新，下轮复核' };
        return { kind: row.bidDeadline === null ? ('filled' as const) : ('corrected' as const), page: pageOk, reason: null };
      }),
    );

    for (const item of settled) {
      if (item.status === 'rejected') {
        const reason = '本条核验或写回失败，可单独重试';
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
        continue;
      }
      const entry = item.value;
      if (entry.kind === 'filled') {
        filled += 1;
      } else if (entry.kind === 'corrected') {
        corrected += 1;
      } else if (entry.kind === 'same') {
        unchanged += 1;
      } else if (entry.kind === 'miss' && entry.reason) {
        reasons.set(entry.reason, (reasons.get(entry.reason) ?? 0) + 1);
      }
      if (entry.page) {
        pageFetched += 1;
      }
    }
  }

  return {
    checked: rows.length,
    filled,
    corrected,
    remaining: rows.length - filled - corrected - unchanged,
    reasons: Array.from(reasons.entries()).map(([reason, count]) => ({ reason, count })),
    pageFetched,
    unchanged,
  };
}

/** 采集轮末的小批量补录 */
export async function backfillMissingDeadlines(options?: {
  limit?: number;
  concurrency?: number;
}): Promise<DeadlineBackfillResult> {
  return backfillDeadlines({ ...options, mode: 'missing' });
}

export async function runCollect(
  trigger: 'manual' | 'schedule' | 'startup' = 'schedule',
): Promise<CollectResult> {
  const startedAt = new Date().toISOString();
  const runId = await beginSyncRun(trigger);
  let found = 0;
  let created = 0;
  let failed = 0;
  let filtered = 0;
  const messages: string[] = [];

  const existing = await listProjectSourceUrls();
  const knownTitles = await listProjectTitles();
  const seenTitles = new Set(Array.from(knownTitles, (title) => normalizeTitle(title)));
  const tenderKeys = await listProjectTenderKeys();
  const changeUrls = await listProjectChangeSourceUrls();
  const identityRows = await listProjectIdentityRows();
  // 官方标段编号 → 台账条目：同一标段的原公告、重发、更正、中标结果都归到这一条
  const officialIndex = new Map<string, { id: string; title: string; purchaser: string }>();
  for (const row of identityRows) {
    const key = officialNumberKey(
      extractOfficialNumbers(`${row.title} ${row.summary} ${row.tenderNo ?? ''}`),
    );
    if (key && !officialIndex.has(key)) {
      officialIndex.set(key, {
        id: row.id,
        title: row.title,
        purchaser: row.purchaser ?? '',
      });
    }
  }
  let duplicate = 0;
  let appended = 0;
  const inlinePageFetchLimit = Number(process.env.DEADLINE_PAGE_FETCH_LIMIT ?? 8);
  let inlinePageFetches = 0;
  const client = createSearchClient();

  // 检索阶段：并发跑检索式，把结果先攒起来
  const responses: { category: Category; webItems: WebItem[] }[] = [];
  for (let index = 0; index < COLLECT_QUERIES.length; index += SEARCH_CONCURRENCY) {
    const chunk = COLLECT_QUERIES.slice(index, index + SEARCH_CONCURRENCY);
    const settled = await Promise.all(
      chunk.map(async (item) => {
        try {
          const response = await client.advancedSearch(item.keywords, {
            count: QUERY_PAGE_SIZE,
            needContent: true,
            needSummary: false,
          });
          return { item, webItems: (response.web_items ?? []) as WebItem[], error: null as string | null };
        } catch (error) {
          return {
            item,
            webItems: [] as WebItem[],
            error: describeSearchError(error),
          };
        }
      }),
    );

    for (const entry of settled) {
      if (entry.error) {
        // 检索接口偶发失败（多为限流），稍等片刻后单独补一次
        await new Promise((resolve) => setTimeout(resolve, 600));
        try {
          const retry = await client.advancedSearch(entry.item.keywords, {
            count: QUERY_PAGE_SIZE,
            needContent: true,
            needSummary: false,
          });
          entry.webItems = (retry.web_items ?? []) as WebItem[];
          entry.error = null;
        } catch {
          // 仍然失败，保留首次的错误信息
        }
      }
      if (entry.error) {
        failed += 1;
        messages.push(`${entry.item.category}来源采集失败：${entry.error}`);
      }
      responses.push({ category: entry.item.category, webItems: entry.webItems });
    }
  }

  // 过滤 + 去重阶段
  const pending: CollectProjectInput[] = [];
  const pendingChanges: PendingChange[] = [];
  for (const entry of responses) {
    found += entry.webItems.length;
    for (const web of entry.webItems) {
      const title = cleanTitle(web.title ?? '');
      const content = `${web.content ?? ''} ${web.snippet ?? ''}`;
      const pageUrl = web.url ?? '';
      if (!title || !pageUrl || !isMeaningfulTitle(title)) {
        filtered += 1;
        continue;
      }
      if (isBlockedSource(pageUrl)) {
        filtered += 1;
        continue;
      }
      if (isStaleAnnouncement(web.publish_time)) {
        filtered += 1;
        continue;
      }
      if (!looksLikeChangzhouTender(title, content, entry.category)) {
        filtered += 1;
        continue;
      }
      if (isOffTopicTitle(title)) {
        filtered += 1;
        continue;
      }
      if (existing.has(pageUrl)) {
        duplicate += 1;
        continue;
      }
      const titleKey = normalizeTitle(title);
      if (seenTitles.has(titleKey)) {
        duplicate += 1;
        continue;
      }

      const facts = extractDeadlineFacts(content);
      const purchaser = detectPurchaser(content) ?? '';
      const budgetYuan = extractBudgetYuan(content);
      const bidDeadline = facts.bidDeadline;
      const announcedAt = web.publish_time ? web.publish_time.slice(0, 10) : null;
      const announcementType = classifyAnnouncement(title, content);
      const numbers = extractOfficialNumbers(`${title} ${content}`);
      const officialKey = officialNumberKey(numbers);

      const pushChange = (projectId: string, matchedTitle: string) => {
        if (changeUrls.has(pageUrl)) {
          duplicate += 1;
          return;
        }
        changeUrls.add(pageUrl);
        existing.add(pageUrl);
        seenTitles.add(titleKey);
        pendingChanges.push({
          projectId,
          kind: changeKindOf(announcementType, title),
          title,
          detail: changeDetailOf(announcementType, title, matchedTitle, bidDeadline),
          announcedAt,
          sourceUrl: pageUrl,
        });
        appended += 1;
      };

      // 1) 官方标段编号一致：一定是同一标段的又一条公告
      if (officialKey && numbers.packageNo) {
        const matchedByNo = officialIndex.get(officialKey);
        if (matchedByNo) {
          pushChange(matchedByNo.id, matchedByNo.title);
          continue;
        }
      }
      // 2) 只有官方项目编号时，要求采购人或标题实质重合同意才归并，避免把同项目下不同标段并掉
      if (officialKey && !numbers.packageNo) {
        const matchedByProject = officialIndex.get(officialKey);
        if (
          matchedByProject &&
          ((purchaser && purchaser === matchedByProject.purchaser) ||
            shareLongFragment(title, matchedByProject.title))
        ) {
          pushChange(matchedByProject.id, matchedByProject.title);
          continue;
        }
      }

      // 3) 官方编号缺失时的兜底：招标人 + 估算价 + 截止时间三要素相同，且标题有实质重合
      const sameTender = tenderKeyOf(purchaser, budgetYuan ?? 0, bidDeadline);
      const matched = sameTender ? tenderKeys.get(sameTender) : undefined;
      if (matched && shareLongFragment(title, matched.title)) {
        pushChange(matched.id, matched.title);
        continue;
      }

      let finalDeadline = bidDeadline;
      if ((!finalDeadline || facts.bidDateOnly) && !isTerminalOrPlan(title) && inlinePageFetches < inlinePageFetchLimit) {
        inlinePageFetches += 1;
        const resolution = await resolveDeadlineFromSource({ text: content, url: pageUrl });
        if (resolution.deadline) {
          finalDeadline = resolution.deadline;
        }
      }

      existing.add(pageUrl);
      seenTitles.add(titleKey);
      pending.push({
        title,
        tenderNo: numbers.packageNo ?? null,
        category: entry.category,
        district: detectDistrict(`${title} ${content}`),
        purchaser: purchaser || null,
        budgetYuan,
        bidDeadline: finalDeadline,
        publishDate: announcedAt,
        sourceName: detectPlatform(pageUrl, web.site_name),
        sourceUrl: pageUrl,
        summary: (web.snippet ?? content).slice(0, 400).trim(),
      });
      if (officialKey) {
        // 本轮新条目也进索引，后续同一标段的其他公告才能认出来
        officialIndex.set(officialKey, { id: `pending:${pageUrl}`, title, purchaser });
      }
    }
  }

  // 入库阶段：分批写，一批一次请求
  for (let index = 0; index < pending.length; index += INSERT_BATCH_SIZE) {
    const batch = pending.slice(index, index + INSERT_BATCH_SIZE);
    const inserted = await insertProjectsBatch(batch);
    created += inserted;
    if (inserted < batch.length) {
      duplicate += batch.length - inserted;
    }
  }

  if (pendingChanges.length > 0) {
    const newUrls = Array.from(new Set(pendingChanges
      .filter((change) => change.projectId.startsWith('pending:'))
      .map((change) => change.projectId.slice('pending:'.length))));
    const ids = await findProjectIdsBySourceUrls(newUrls);
    const changes = pendingChanges.flatMap((change) => {
      if (!change.projectId.startsWith('pending:')) return [change];
      const id = ids.get(change.projectId.slice('pending:'.length));
      return id ? [{ ...change, projectId: id }] : [];
    });
    appended = await insertProjectChangesBatch(changes);
    if (appended !== pendingChanges.length) {
      messages.push(`${pendingChanges.length - appended} 条公告变更未能归档`);
    }
  }

  // 轮末小批量补录：对仍缺截止时间的台账抓一次原公告正文
  let backfillSummary = '';
  try {
    const backfill = await backfillMissingDeadlines({
      limit: Number(process.env.DEADLINE_BACKFILL_PER_RUN ?? 8),
    });
    if (backfill.checked > 0) {
      backfillSummary = `；存量待确认复查 ${backfill.checked} 条，补录 ${backfill.filled} 条，仍待确认 ${backfill.remaining} 条`;
    }
  } catch (error) {
    messages.push(`存量截止时间复查失败：${error instanceof Error ? error.message : '未知错误'}`);
  }

  const ok = failed === 0;
  const categoryCount = new Set(COLLECT_QUERIES.map((item) => item.category)).size;
  const message =
    messages.length > 0
      ? messages.join('；')
      : `按 ${categoryCount} 个品类 ${COLLECT_QUERIES.length} 个检索式采集：原始命中 ${found} 条，过滤 ${filtered} 条，已存在无变化 ${duplicate} 条，新增标段 ${created} 条，仅追加来源/变更 ${appended} 条${backfillSummary}`;

  await finishSyncRun(runId, {
    startedAt,
    finishedAt: new Date().toISOString(),
    status: ok ? 'success' : created + appended > 0 ? 'partial' : 'failed',
    found,
    created,
    // updated 列记录「仅追加来源/变更」的条数；「已存在无变化」可由原始命中减去其余项得出
    updated: appended,
    failed,
    filtered,
    message,
  });

  return { ok, found, created, updated: appended, failed, filtered, message };
}

export interface TitleCleanupResult {
  /** 标题被重写的条数 */
  updated: number;
  /** 被剔除（越界、旧公告、非公告载体、重复）的条数 */
  removed: number;
  /** 按官方标段编号合并掉的重复台账条数 */
  merged: number;
  /** 回填到官方标段编号的条数 */
  renumbered: number;
}

const cleanupStore = globalThis as typeof globalThis & {
  __tenderTitleCleaned?: boolean;
};

/**
 * 用当前规则回溯整理库内已有数据：
 * 1) 剔除超出范围的记录——已下线的品类、24 个月前的旧公告、房源/资讯站来源；
 * 2) 标题按最新清洗规则重写，删除栏目页/结果公告/房源帖并合并重复标题；
 * 3) 按公告域名回填平台名称。
 * 服务启动时调用一次，进程内不重复执行；多实例重复执行也是幂等的。
 */
export async function ensureLibraryNormalized(): Promise<TitleCleanupResult> {
  if (cleanupStore.__tenderTitleCleaned) {
    return { updated: 0, removed: 0, merged: 0, renumbered: 0 };
  }

  // 1. 超出范围的数据
  const scopeRows = await listProjectScopeRows();
  const cutoff = Date.now() - MAX_AGE_MS;
  const outOfScope: string[] = [];
  for (const row of scopeRows) {
    const categoryValid = (CATEGORIES as readonly string[]).includes(row.category);
    const stale = row.publishDate ? Date.parse(row.publishDate) < cutoff : false;
    if (!categoryValid || stale || isBlockedSource(row.sourceUrl ?? '')) {
      outOfScope.push(row.id);
    }
  }
  const purged = await deleteProjectsByIds(outOfScope);

  // 2. 标题清洗 + 去重
  const rows = await listProjectTitleRows();
  const keptKeys = new Set<string>();
  const updates: { id: string; title: string }[] = [];
  const removals: string[] = [];

  for (const row of rows) {
    const cleaned = cleanTitle(row.title);
    if (!isMeaningfulTitle(cleaned) || isOffTopicTitle(cleaned)) {
      removals.push(row.id);
      continue;
    }
    const key = normalizeTitle(cleaned);
    if (keptKeys.has(key)) {
      removals.push(row.id);
      continue;
    }
    keptKeys.add(key);
    if (cleaned !== row.title) {
      updates.push({ id: row.id, title: cleaned });
    }
  }

  for (const item of updates) {
    await updateProjectTitle(item.id, item.title);
  }
  const removed = await deleteProjectsByIds(removals);

  // 平台名称按公告域名回填，保证历史数据也能显示/筛选「平台名称」
  const platformRows = await listProjectPlatformRows();
  const platformGroups = new Map<string, string[]>();
  for (const row of platformRows) {
    const name = detectPlatform(row.sourceUrl ?? '', row.sourceName);
    if (name && name !== row.sourceName) {
      const list = platformGroups.get(name) ?? [];
      list.push(row.id);
      platformGroups.set(name, list);
    }
  }
  for (const [name, ids] of platformGroups) {
    await updateProjectPlatformsByName(name, ids);
  }

  // 4. 官方标段编号：能抽到的回填到 tender_no，同一编号的多条台账合并成一条
  const identityRows = await listProjectIdentityRows();
  const changeUrls = await listProjectChangeSourceUrls();
  const byNumber = new Map<string, typeof identityRows>();
  let renumbered = 0;
  for (const row of identityRows) {
    const numbers = extractOfficialNumbers(`${row.title} ${row.summary} ${row.tenderNo ?? ''}`);
    if (!numbers.packageNo) {
      continue;
    }
    if (!row.tenderNo) {
      await updateProjectTenderNo(row.id, numbers.packageNo);
      renumbered += 1;
    }
    const list = byNumber.get(numbers.packageNo) ?? [];
    list.push({ ...row, tenderNo: numbers.packageNo });
    byNumber.set(numbers.packageNo, list);
  }

  const mergeChanges: PendingChange[] = [];
  const mergeRemovals: string[] = [];
  for (const [packageNo, group] of byNumber) {
    if (group.length < 2) {
      continue;
    }
    const ordered = [...group].sort((a, b) => {
      const byDate = (a.publishDate ?? '').localeCompare(b.publishDate ?? '');
      return byDate !== 0 ? byDate : a.id.localeCompare(b.id);
    });
    const keep = ordered[0];
    for (const dup of ordered.slice(1)) {
      mergeRemovals.push(dup.id);
      if (!dup.sourceUrl || changeUrls.has(dup.sourceUrl)) {
        continue;
      }
      changeUrls.add(dup.sourceUrl);
      const announcementType = classifyAnnouncement(dup.title, dup.summary);
      mergeChanges.push({
        projectId: keep.id,
        kind: changeKindOf(announcementType, dup.title),
        title: dup.title,
        detail: changeDetailOf(announcementType, dup.title, keep.title, null),
        announcedAt: dup.publishDate,
        sourceUrl: dup.sourceUrl,
      });
    }
    void packageNo;
  }

  if (mergeChanges.length > 0) {
    await insertProjectChangesBatch(mergeChanges);
  }
  const merged = await deleteProjectsByIds(mergeRemovals);

  cleanupStore.__tenderTitleCleaned = true;

  return { updated: updates.length, removed: removed + purged, merged, renumbered };
}

interface CollectJobStore {
  running: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  lastResult: CollectResult | null;
  trigger: 'manual' | 'schedule' | 'startup' | null;
  checkedAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __tenderCollectJob?: CollectJobStore;
};

function store(): CollectJobStore {
  if (!globalStore.__tenderCollectJob) {
    globalStore.__tenderCollectJob = {
      running: false,
      startedAt: null,
      finishedAt: null,
      lastResult: null,
      trigger: null,
      checkedAt: 0,
    };
  }
  return globalStore.__tenderCollectJob;
}

export function getCollectJobState(): CollectJobStore {
  return { ...store() };
}

/** 立即在后台跑一轮采集，不阻塞请求；已有任务在跑时直接返回 */
export function startCollectInBackground(trigger: 'manual' | 'schedule' | 'startup'): {
  started: boolean;
  reason?: string;
} {
  const state = store();
  if (state.running) {
    return { started: false, reason: '已有一轮采集正在进行' };
  }

  state.running = true;
  state.startedAt = new Date().toISOString();
  state.finishedAt = null;
  state.trigger = trigger;

  void (async () => {
    try {
      state.lastResult = await runCollect(trigger);
    } catch (error) {
      state.lastResult = {
        ok: false,
        found: 0,
        created: 0,
        updated: 0,
        failed: 1,
        filtered: 0,
        message: `采集任务异常：${error instanceof Error ? error.message : '未知错误'}`,
      };
    } finally {
      state.running = false;
      state.finishedAt = new Date().toISOString();
    }
  })();

  return { started: true };
}

/**
 * 惰性定时兜底：页面被访问时检查最近一轮采集时间，超过 30 分钟就在后台补跑一轮。
 * 判断以数据库为准，不用进程内存——多实例部署时内存状态各自独立，会重复起任务。
 */
export async function ensureFreshCollect(): Promise<void> {
  const state = store();
  if (state.running) {
    return;
  }
  const now = Date.now();
  if (now - state.checkedAt < 60 * 1000) {
    return;
  }
  state.checkedAt = now;

  if (await hasRunningSyncRun()) {
    return;
  }
  const lastStarted = await lastSyncStartedAt();
  if (lastStarted > 0 && now - lastStarted < 30 * 60 * 1000) {
    return;
  }
  startCollectInBackground('schedule');
}

const CATEGORY_HINTS: Array<{ category: Category; pattern: RegExp }> = [
  { category: '土地出让', pattern: /出让|挂牌|竞买|宗地|地块/ },
  { category: '物业', pattern: /物业/ },
  { category: '装修', pattern: /装修|装饰|改造|提升/ },
  { category: '配套工程', pattern: /配套|市政|管网|道路|绿化|电力|给排水|老旧小区/ },
  { category: '房建', pattern: /房屋建筑|施工总承包|建筑工程|新建|建设/ },
];

/** 依据标题与正文推断业务品类，全部落空时归入房建 */
export function detectCategory(text: string): Category {
  for (const hint of CATEGORY_HINTS) {
    if (hint.pattern.test(text)) {
      return hint.category;
    }
  }
  return '房建';
}

export interface LiveSearchItem {
  title: string;
  url: string;
  sourceName: string;
  publishedAt: string | null;
  imported: boolean;
}

export interface LiveSearchResult {
  query: string;
  found: number;
  created: number;
  items: LiveSearchItem[];
}

/**
 * 按任意关键词联网检索常州招投标公告，命中的新条目直接归档入库。
 * 用于「库内结果不足时按事实补搜」。
 */
export async function collectByKeyword(keyword: string, limit = 20): Promise<LiveSearchResult> {
  const existing = await listProjectSourceUrls();
  const knownTitles = await listProjectTitles();
  const seenTitles = new Set(Array.from(knownTitles, (title) => normalizeTitle(title)));
  const client = createSearchClient();
  const response = await client.advancedSearch(keyword, {
    count: limit,
    needContent: true,
    needSummary: false,
  });

  const webItems = response.web_items ?? [];
  const items: LiveSearchItem[] = [];
  let created = 0;
  let pageFetches = 0;

  for (const web of webItems) {
    const title = cleanTitle(web.title ?? '');
    const content = `${web.content ?? ''} ${web.snippet ?? ''}`;
    const pageUrl = web.url ?? '';
    if (!title || !pageUrl || !isMeaningfulTitle(title)) {
      continue;
    }
    if (isBlockedSource(pageUrl)) {
      continue;
    }
    if (isStaleAnnouncement(web.publish_time)) {
      continue;
    }
    if (!`${title} ${content}`.includes('常州')) {
      continue;
    }
    if (!/招标|采购|出让|挂牌|招租|竞价|中标|更正|答疑/.test(`${title} ${content}`)) {
      continue;
    }

    const category = detectCategory(`${title} ${content}`);
    const titleKey = normalizeTitle(title);
    let imported = false;

    if (!existing.has(pageUrl) && !seenTitles.has(titleKey)) {
      const facts = extractDeadlineFacts(content);
      let bidDeadline = facts.bidDeadline;
      if ((!bidDeadline || facts.bidDateOnly) && !isTerminalOrPlan(title) && pageFetches < 3) {
        pageFetches += 1;
        const resolution = await resolveDeadlineFromSource({ text: content, url: pageUrl });
        bidDeadline = resolution.deadline;
      }
      const numbers = extractOfficialNumbers(`${title} ${content}`);
      const inserted = await insertProjectIfAbsent({
        title,
        tenderNo: numbers.packageNo ?? null,
        category,
        district: detectDistrict(`${title} ${content}`),
        purchaser: detectPurchaser(content),
        budgetYuan: extractBudgetYuan(content),
        bidDeadline,
        publishDate: web.publish_time ? web.publish_time.slice(0, 10) : null,
        sourceName: detectPlatform(pageUrl, web.site_name),
        sourceUrl: pageUrl,
        summary: (web.snippet ?? content).slice(0, 400).trim(),
      });
      if (inserted) {
        created += 1;
        existing.add(pageUrl);
        seenTitles.add(titleKey);
        imported = true;
      }
    }

    items.push({
      title,
      url: pageUrl,
      sourceName: detectPlatform(pageUrl, web.site_name),
      publishedAt: web.publish_time ? web.publish_time.slice(0, 10) : null,
      imported,
    });
  }

  return { query: keyword, found: webItems.length, created, items };
}

/** 单条标段联网核验，并把结果写回库内 */
export async function verifyAndPersist(projectId: string): Promise<{
  state: VerifyState;
  evidence: VerifyEvidence;
} | null> {
  const { getProjectById } = await import('@/storage/database/projects.service');
  const project = await getProjectById(projectId);
  if (!project) {
    return null;
  }

  const outcome = await verifyDeadline({
    title: project.title,
    sourceUrl: project.sourceUrl,
    bidDeadline: project.bidDeadline,
    tenderNo: project.tenderNo,
    relatedSourceUrls: deadlineChangeSources(project.changes, project.publishDate),
  });

  const checkedAt = outcome.evidence.checkedAt ?? new Date().toISOString();
  const note = encodeVerifyNote({ ...outcome.evidence, checkedAt });
  // 核验已经查实的时间必须落到字段上，不能只改一个标签：
  // 台账原本空着、原文给出了截止时间，就把值一起写回去。
  if (outcome.liveDeadline && !isDateOnlyDeadline(outcome.liveDeadline) &&
      shouldSaveDeadline(project.bidDeadline, outcome.liveDeadline, outcome.fromArchivedCorrection)) {
    const saved = await applyDeadlineFill({
      id: projectId,
      previousDeadline: project.bidDeadline,
      bidDeadline: outcome.liveDeadline,
      verifyState: outcome.state,
      verifyNote: note,
      checkedAt,
    });
    if (!saved) return verifyAndPersistLatest(projectId);
  } else {
    const saved = await updateProjectVerify(projectId, outcome.state, checkedAt, note, project.bidDeadline);
    if (!saved) return verifyAndPersistLatest(projectId);
  }
  return {
    state: outcome.state,
    evidence: { ...outcome.evidence, checkedAt },
  };
}

async function verifyAndPersistLatest(projectId: string) {
  const { getProjectById } = await import('@/storage/database/projects.service');
  const latest = await getProjectById(projectId);
  if (!latest) return null;
  return {
    state: latest.verifyState,
    evidence: decodeVerifyNote(latest.verifyNote, latest.verifyState, latest.lastVerifiedAt),
  };
}

function isTerminalOrPlan(title: string): boolean {
  return ['plan', 'award', 'terminate', 'contract'].includes(classifyAnnouncement(title));
}
