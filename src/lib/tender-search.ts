import { Config, SearchClient, type WebItem } from 'coze-coding-dev-sdk';
import type { VerifyState } from '@/data/types';
import { beijingDateOnlyDeadline, beijingDateTimeIso, formatBeijingDateTime } from '@/lib/time';
import { fetchPageText, isOfficialAnnouncementUrl } from '@/lib/page-fetch';
import { classifyAnnouncement, extractOfficialNumbers } from '@/lib/announcement';
import { normalizeTitleText } from '@/lib/title-match';
import type { VerifyEvidence, VerifyFieldDiff } from '@/lib/verify-note';

/** 公告原文里的截止时间类型，五类分别记录，不混用 */
export type DeadlineKind = 'bid' | 'signup' | 'open' | 'deposit' | 'listing' | 'sample';

export const DEADLINE_KIND_LABEL: Record<DeadlineKind, string> = {
  bid: '投标截止时间',
  signup: '报名截止时间',
  open: '开标时间',
  deposit: '保证金截止时间',
  listing: '挂牌截止时间',
  sample: '样品递交截止时间',
};

/** 原文命中的一次截止时间：值 + 原始表述 + 原文片段 */
export interface DeadlineHit {
  iso: string;
  /** 原文只给到日期，没给时分 */
  dateOnly: boolean;
  /** 命中的原始表述，如「投标文件递交的截止时间」 */
  label: string;
  kind: DeadlineKind;
  /** 原文片段（带前后文），用于「截止时间依据」展示 */
  excerpt: string;
}

/** 公告原文里出现的各类时间点，全部按北京时间解释 */
export interface DeadlineFacts {
  /** 投标 / 响应 / 竞价 / 报价截止 */
  bidDeadline: string | null;
  /** 报名截止（含获取招标文件截止） */
  signupDeadline: string | null;
  /** 样品递交截止 */
  sampleDeadline: string | null;
  /** 开标时间 */
  bidOpenTime: string | null;
  /** 投标保证金递交截止 */
  depositDeadline: string | null;
  /** 挂牌截止（土地 / 产权交易类项目的主口径） */
  listingDeadline: string | null;
  /** 主截止时间是否只给到日期、没给具体时刻 */
  bidDateOnly: boolean;
  /** 主口径命中的原始表述 */
  bidLabel: string | null;
  /** 主口径命中的原文片段 */
  bidExcerpt: string | null;
  /** 主口径属于哪一类（挂牌类项目为 listing） */
  bidKind: DeadlineKind | null;
}

const DATE_EXPR =
  '(?<y>\\d{4})\\s*[年\\-/.]\\s*(?<mo>\\d{1,2})\\s*[月\\-/.]\\s*(?<d>\\d{1,2})(?!\\d)\\s*日?(?:\\s*(?<h>\\d{1,2})\\s*(?:[时点](?:\\s*(?<mi>\\d{1,2})\\s*分)?|:\\s*(?<colonMi>\\d{2})))?';

const REVISED_DATE = new RegExp(
  `^\\s*(?:[（(]北京时间[)）]\\s*)?(?:[,，]\\s*)?(?:现\\s*)?(?:调整|更正|延期|延长|修改|变更|提前)(?:至|为|到)\\s*${DATE_EXPR}`,
);

/**
 * 「投标文件递交的截止时间」「投标文件递交截止时间」「投标截止时间」都是同一件事，
 * 官方公告在括号里补一句「（投标截止时间，下同）为」也常见，因此标签后面允许
 * 32 个非数字字符的间隔，但不跨句号／分号，避免串到下一句的日期。
 */
const LABEL_GROUPS: { kind: DeadlineKind; labels: string[] }[] = [
  {
    kind: 'bid',
    labels: [
      // 长标签在前：正则命中「第一次出现」，短标签先试会抢到错误的日期
      '提交投标文件截止时间、开标时间和地点',
      '提交响应文件截止时间、开标时间和地点',
      '提交投标文件截止时间、开标时间',
      '投标文件递交截止时间、开标时间',
      '投标截止时间、开标时间',
      '投标截止时间和开标时间',
      '提交响应文件截止时间、开标时间',
      '投标文件递交的截止时间',
      '递交投标文件的截止时间',
      '提交投标文件的截止时间',
      '响应文件递交的截止时间',
      '递交响应文件的截止时间',
      '提交响应文件的截止时间',
      '投标文件提交的截止时间',
      '电子投标文件递交的截止时间',
      '投标文件上传的截止时间',
      '投标文件递交截止时间',
      '递交投标文件截止时间',
      '提交投标文件截止时间',
      '响应文件递交截止时间',
      '提交响应文件截止时间',
      '投标文件提交截止时间',
      '投标文件上传截止时间',
      '电子投标文件提交截止时间',
      '投标截止时间',
      '投标截止日期',
      '响应截止时间',
      '响应文件提交截止时间',
      '投标时间截止',
      '投标截止',
    ],
  },
  {
    kind: 'listing',
    labels: [
      '挂牌截止时间',
      '挂牌截止日期',
      '挂牌截止',
      '竞价截止时间',
      '限时竞价截止时间',
      '报价截止时间',
      '挂牌出让截止时间',
    ],
  },
  {
    kind: 'deposit',
    labels: [
      '缴纳竞买保证金的截止时间',
      '交纳竞买保证金的截止时间',
      '竞买保证金缴纳截止时间',
      '竞买保证金到账截止时间',
      '投标保证金递交截止时间',
      '投标保证金缴纳截止时间',
      '投标保证金到账截止时间',
      '保证金递交截止时间',
      '保证金缴纳截止时间',
      '保证金到账截止时间',
    ],
  },
  {
    kind: 'signup',
    labels: [
      '报名截止时间',
      '报名时间截止',
      '投标报名截止',
      '获取招标文件截止时间',
      '领取招标文件截止时间',
      '获取采购文件截止时间',
      '招标文件获取截止时间',
    ],
  },
  {
    kind: 'sample',
    labels: ['样品递交截止时间', '样品提交截止时间', '样品送达截止时间', '样品递交时间'],
  },
  {
    kind: 'open',
    labels: ['开标时间', '开标日期', '开标'],
  },
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validCalendarDate(year: number, month: number, day: number): boolean {
  return year >= 1900 && month >= 1 && month <= 12 &&
    day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function matchLabeledDate(
  plain: string,
  labels: string[],
  kind: DeadlineKind,
): DeadlineHit | null {
  for (const label of labels) {
    const pattern = new RegExp(`(${escapeRegExp(label)})[^0-9。；;]{0,32}${DATE_EXPR}`);
    const matched = Array.from(plain.matchAll(new RegExp(pattern, 'g'))).find((hit) => {
      const prefix = plain.slice(Math.max(0, hit.index - 8), hit.index);
      const gap = hit[0].slice(label.length).split(/\d/, 1)[0];
      if (/开标时间|开启时间|报名截止|保证金|样品|为准|另行通知/.test(gap)) return false;
      return !/(?:原|此前|原定)(?:的|公告的)?\s*$/.test(prefix) ||
        REVISED_DATE.test(plain.slice(hit.index + hit[0].length));
    });
    if (!matched?.groups) {
      continue;
    }
    const after = plain.slice(matched.index + matched[0].length);
    const moved = after.match(REVISED_DATE);
    const { y, mo, d, h, mi, colonMi } = moved?.groups ?? matched.groups;
    const year = Number(y);
    const month = Number(mo);
    const day = Number(d);
    if (!validCalendarDate(year, month, day)) {
      continue;
    }
    const index = matched.index ?? 0;
    const excerpt = plain
      .slice(Math.max(0, index - 18), index + matched[0].length + (moved?.[0].length ?? 0) + 14)
      .replace(/\s+/g, ' ')
      .trim();
    if (h === undefined || h === '') {
      return {
        iso: beijingDateOnlyDeadline(year, month, day),
        dateOnly: true,
        label,
        kind,
        excerpt,
      };
    }
    const hour = Number(h);
    const minute = Number(mi ?? colonMi ?? '0');
    if (!Number.isFinite(hour) || hour > 23 || !Number.isFinite(minute) || minute > 59) {
      continue;
    }
    return {
      iso: beijingDateTimeIso(year, month, day, hour, minute),
      dateOnly: false,
      label,
      kind,
      excerpt,
    };
  }
  return null;
}

/**
 * 政府采购公告最常见的是「倒装句式」：日期在前、动词在后，没有「XX截止时间」这样的标签，
 * 例如「并于 2026-12-23 14:00（北京时间）前递交投标文件」。
 * 这类句子只能先定位日期，再回看它后面是否紧跟「前 + 递交/提交/送达/上传 + 投标（响应）文件」。
 */
const TRAILING_BID = new RegExp(
  `${DATE_EXPR}\\s*(?:[（(]\\s*北京时间\\s*[)）])?\\s*前\\s*(?:完成\\s*)?(?:递交|提交|送达|上传)\\s*(?:电子)?(?:投标文件|响应文件|报价文件|投标响应文件)`,
);

function matchTrailingDeadline(plain: string): DeadlineHit | null {
  const matched = TRAILING_BID.exec(plain);
  if (!matched?.groups) {
    return null;
  }
  const year = Number(matched.groups.y);
  const month = Number(matched.groups.mo);
  const day = Number(matched.groups.d);
  if (!validCalendarDate(year, month, day)) {
    return null;
  }
  const index = matched.index ?? 0;
  const excerpt = plain
    .slice(Math.max(0, index - 18), index + matched[0].length + 14)
    .replace(/\s+/g, ' ')
    .trim();
  const hasTime = matched.groups.h !== undefined && matched.groups.h !== '';
  if (!hasTime) {
    return {
      iso: beijingDateOnlyDeadline(year, month, day),
      dateOnly: true,
      label: '「…前递交投标文件」句式',
      kind: 'bid',
      excerpt,
    };
  }
  const hour = Number(matched.groups.h);
  const minute = Number(matched.groups.mi ?? matched.groups.colonMi ?? '0');
  if (!Number.isFinite(hour) || hour > 23 || !Number.isFinite(minute) || minute > 59) {
    return null;
  }
  return {
    iso: beijingDateTimeIso(year, month, day, hour, minute),
    dateOnly: false,
    label: '「…前递交投标文件」句式',
    kind: 'bid',
    excerpt,
  };
}

/**
 * 土地挂牌公告很少写「挂牌截止时间」，而是给一段区间：
 * 「挂牌时间：2026年11月27日9时 至 2026年12月09日9时30分」。
 * 只读同一挂牌时间区间的末端。不同地块的截止时间不同时保留待确认。
 */
const LISTING_WINDOW = new RegExp(
  `(?:挂牌时间|挂牌期限|挂牌起止时间)\\s*[:：]?\\s*(?:为|自|从)?\\s*(${DATE_EXPR.replace(/\(\?<\w+>/g, '(?:')})\\s*(?:至|到|~|～|—)\\s*(${DATE_EXPR})`,
  'g',
);

function matchListingWindow(plain: string): DeadlineHit | null {
  const hits = new Map<string, DeadlineHit>();
  for (const match of plain.matchAll(LISTING_WINDOW)) {
    const start = parseDateText(match[1]);
    const end = parseDateText(match[2]);
    if (!start || !end || Date.parse(start.iso) > Date.parse(end.iso)) continue;
    hits.set(end.iso, {
      ...end,
      label: '挂牌时间区间末端',
      kind: 'listing',
      excerpt: match[0],
    });
  }
  return hits.size === 1 ? (hits.values().next().value ?? null) : null;
}

/** 把一个「2026年12月9日9时30分」样式的字符串解析成北京时间 */
function parseDateText(text: string): { iso: string; dateOnly: boolean } | null {
  const matched = new RegExp(`^${DATE_EXPR}$`).exec(text.trim());
  if (!matched?.groups) {
    return null;
  }
  const year = Number(matched.groups.y);
  const month = Number(matched.groups.mo);
  const day = Number(matched.groups.d);
  if (!validCalendarDate(year, month, day)) {
    return null;
  }
  const h = matched.groups.h;
  if (h === undefined || h === '') {
    return { iso: beijingDateOnlyDeadline(year, month, day), dateOnly: true };
  }
  const hour = Number(h);
  const minute = Number(matched.groups.mi ?? matched.groups.colonMi ?? '0');
  if (!Number.isFinite(hour) || hour > 23 || !Number.isFinite(minute) || minute > 59) {
    return null;
  }
  return { iso: beijingDateTimeIso(year, month, day, hour, minute), dateOnly: false };
}

/** 原文把时间打了星号（政府采购网对未登录用户隐藏）：****年**月**日**:** */
export function hasMaskedDateTime(text: string): boolean {
  return /[*＊]{2,}\s*年\s*[*＊]{1,}\s*月/.test(text ?? '');
}

function firstHit(plain: string, kind: DeadlineKind): DeadlineHit | null {
  const group = LABEL_GROUPS.find((item) => item.kind === kind);
  return group ? matchLabeledDate(plain, group.labels, kind) : null;
}

/**
 * 分别识别投标/响应截止、报名截止、保证金截止、挂牌截止、样品递交与开标时间。
 * 原文只给日期时，把截止时间落在当天 23:59:59（北京时间）并标记精度，
 * 由页面提示「原文仅给日期，时刻待确认」，不替原文补时刻。
 * 主口径：投标/响应截止优先；没有时用挂牌截止（土地、产权交易类项目）。
 */
export function extractDeadlineFacts(text: string): DeadlineFacts {
  const plain = (text ?? '')
    .normalize('NFKC')
    .replace(/\u00a0/g, ' ')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ');
  const bid = firstHit(plain, 'bid') ?? matchTrailingDeadline(plain);
  const listing = firstHit(plain, 'listing') ?? matchListingWindow(plain);
  const primary = bid ?? listing;

  return {
    bidDeadline: primary?.iso ?? null,
    signupDeadline: firstHit(plain, 'signup')?.iso ?? null,
    sampleDeadline: firstHit(plain, 'sample')?.iso ?? null,
    bidOpenTime: firstHit(plain, 'open')?.iso ?? null,
    depositDeadline: firstHit(plain, 'deposit')?.iso ?? null,
    listingDeadline: listing?.iso ?? null,
    bidDateOnly: primary?.dateOnly ?? false,
    bidLabel: primary?.label ?? null,
    bidExcerpt: primary?.excerpt ?? null,
    bidKind: primary?.kind ?? null,
  };
}

/** 兼容旧调用：只取主截止时间 */
export function extractDeadline(text: string): string | null {
  return extractDeadlineFacts(text).bidDeadline;
}

/** 抽取估算价 / 预算金额（单位换算为元） */
export function extractBudgetYuan(text: string): number | null {
  const plain = text.replace(/\s+/g, ' ');
  const wan = plain.match(
    /(?:合同估算价|标段估算价|预算金额|起始价|转让底价)[：:约为\s]*([\d,]+(?:\.\d+)?)\s*万元/,
  );
  if (wan) {
    const value = Number(wan[1].replace(/,/g, ''));
    return Number.isFinite(value) ? Math.round(value * 10000) : null;
  }
  const yuan = plain.match(/转让底价[：:约为\s]*([\d,]+(?:\.\d+)?)\s*元/);
  if (yuan) {
    const value = Number(yuan[1].replace(/,/g, ''));
    return Number.isFinite(value) ? value : null;
  }
  return null;
}

export function createSearchClient(headers?: Record<string, string>): SearchClient {
  const config = new Config();
  return new SearchClient(config, headers);
}

function announcementName(title: string): string {
  return normalizeTitleText(title.replace(/(?:的)?(?:招标公告|采购公告|招标资审公告|招标公告\/资审公告)$/, ''));
}

/** 判断检索结果是否就是本条标段的原公告 */
function isSameAnnouncement(item: WebItem, project: DeadlineProject): boolean {
  if (item.url && item.url.split('#')[0] === project.sourceUrl.split('#')[0]) {
    return true;
  }
  const type = classifyAnnouncement(item.title ?? '');
  if (type === 'award' || type === 'terminate' || type === 'plan' || type === 'contract') {
    return false;
  }
  const published = extractOfficialNumbers(`${item.title ?? ''} ${item.content ?? ''}`).packageNo;
  if (project.tenderNo && published) {
    const known = project.tenderNo.toUpperCase();
    if (published === known) return true;
    if (!/^[A-Z]\d{15}$/.test(known) || !published.startsWith(known)) return false;
  }
  const currentName = announcementName(project.title);
  return currentName.length >= 8 && currentName === announcementName(item.title ?? '');
}

interface DeadlineProject {
  title: string;
  sourceUrl: string;
  bidDeadline: string | null;
  tenderNo?: string | null;
  relatedSourceUrls?: string[];
}

export interface VerifyOutcome {
  state: VerifyState;
  evidence: VerifyEvidence;
  /** 原文里查实的截止时间（ISO），台账缺失时据此补录 */
  liveDeadline: string | null;
  fromArchivedCorrection?: boolean;
}

function diffOf(
  ledger: string | null,
  live: string | null,
  field: string,
): VerifyFieldDiff[] {
  return [
    {
      field,
      ledger: ledger ? formatBeijingDateTime(ledger) : '未记录',
      live: live ? formatBeijingDateTime(live) : '未披露',
    },
  ];
}

/**
 * 联网核验：以原始公告为准，比对库内记录的投标截止时间。
 *
 * 关键点：搜索结果里的 content 往往只有几百字，官方公告的「投标截止时间」
 * 通常在第 5～7 节，所以抽不到时继续抓原页正文再抽一次，
 * 并把命中的原文片段与来源链接一并记进核验证据，方便点开复查。
 */
async function findDeadlineEvidence(project: DeadlineProject, headers?: Record<string, string>) {
  let readBody = false;
  let searchFailed = false;
  let masked = false;
  let weak: { facts: DeadlineFacts; url: string } | null = null;
  const visited = new Set<string>();
  async function read(url: string) {
    if (!url || visited.has(url)) return null;
    visited.add(url);
    const page = await fetchPageText(url);
    if (!page.text) return null;
    readBody = true;
    masked ||= hasMaskedDateTime(page.text);
    const facts = extractDeadlineFacts(page.text);
    if (!facts.bidDeadline) return null;
    const result = { facts, url: page.url };
    if (!facts.bidDateOnly) return result;
    weak ??= result;
    return null;
  }
  for (const url of (project.relatedSourceUrls ?? []).filter(isOfficialAnnouncementUrl).slice(0, 3)) {
    const correction = await read(url);
    if (correction) return { result: correction, readBody, searchFailed, masked };
  }
  if (isOfficialAnnouncementUrl(project.sourceUrl)) {
    const original = await read(project.sourceUrl);
    if (original) return { result: original, readBody, searchFailed, masked };
  }
  let items: WebItem[] = [];
  try {
    const client = createSearchClient(headers);
    const response = await client.advancedSearch(`${project.title} 投标截止时间`, {
      count: 8,
      needContent: true,
      needSummary: false,
    });
    items = response.web_items ?? [];
  } catch {
    searchFailed = true;
  }
  const matched = items
    .filter((item) => item.url && isOfficialAnnouncementUrl(item.url) && isSameAnnouncement(item, project))
    .sort((a, b) => (b.publish_time ?? '').localeCompare(a.publish_time ?? ''));
  for (const candidate of matched.slice(0, 3)) {
    const result = await read(candidate.url ?? '');
    if (result) return { result, readBody, searchFailed, masked };
  }
  const original = await read(project.sourceUrl);
  return { result: original ?? weak, readBody, searchFailed, masked };
}

export async function verifyDeadline(
  project: DeadlineProject,
  headers?: Record<string, string>,
): Promise<VerifyOutcome> {
  const checkedAt = new Date().toISOString();
  const { result, readBody, searchFailed, masked } = await findDeadlineEvidence(project, headers);
  const facts = result?.facts;
  const liveDeadline = facts?.bidDeadline ?? null;
  const evidenceUrl = result?.url ?? (project.sourceUrl || null);
  const source = 'page' as const;

  if (!facts || !liveDeadline) {
    const reason = masked ? 'insufficient' : readBody ? 'unparsed' :
      searchFailed || project.sourceUrl ? 'search_failed' : 'not_found';
    return {
      state: 'unreachable',
      evidence: {
        reason,
        summary: masked ? '公开版本的日期被遮蔽，待核对官方来源' :
          readBody ? '已读取公告，未找到可确认的截止时间' : '本次未能取得该标段的可用公告正文',
        checkedAt,
        evidenceUrl,
        fields: [],
        source: readBody ? source : null,
      },
      liveDeadline: null,
    };
  }

  const excerpt = facts.bidExcerpt;
  const fromArchivedCorrection = Boolean(result && project.relatedSourceUrls?.includes(result.url));
  const field = facts.bidKind ? DEADLINE_KIND_LABEL[facts.bidKind] : '投标截止时间';
  const deadlineLabel = facts.bidLabel ? `${field}（原文：${facts.bidLabel}）` : field;
  const supplementary: VerifyFieldDiff[] = [];
  for (const [kind, value] of [
    ['signup', facts.signupDeadline], ['open', facts.bidOpenTime], ['deposit', facts.depositDeadline],
    ['sample', facts.sampleDeadline],
  ] as const) {
    if (value) supplementary.push({ field: DEADLINE_KIND_LABEL[kind], ledger: '参考', live: formatBeijingDateTime(value) });
  }
  const fields = [...diffOf(project.bidDeadline, liveDeadline, field), ...supplementary];

  if (facts.bidDateOnly) {
    return {
      state: 'unreachable',
      evidence: {
        reason: 'insufficient',
        summary: '原公告仅给出日期，具体截止时刻待确认',
        checkedAt, evidenceUrl, fields: supplementary, excerpt, deadlineLabel, source,
      },
      liveDeadline: null,
    };
  }

  // 台账原来没有截止时间：按原文补录，结论记为「按原公告补录」，不冒充「一致」
  if (!project.bidDeadline) {
    return {
      state: 'unverified',
      evidence: {
        reason: 'filled',
        summary: `台账原本没有投标截止时间，已按原公告补录 ${formatBeijingDateTime(
          liveDeadline,
        )}（北京时间）`,
        checkedAt,
        evidenceUrl,
        fields,
        excerpt,
        deadlineLabel,
        source,
      },
      liveDeadline,
    };
  }

  const liveTime = new Date(liveDeadline).getTime();
  const storedTime = new Date(project.bidDeadline).getTime();
  if (Math.abs(liveTime - storedTime) < 60 * 1000) {
    return {
      state: 'consistent',
      evidence: {
        reason: 'consistent',
        summary: `与原始公告一致（${formatBeijingDateTime(liveDeadline)} 北京时间）`,
        checkedAt,
        evidenceUrl,
        fields,
        excerpt,
        deadlineLabel,
        source,
      },
      liveDeadline,
    };
  }

  if (liveTime < storedTime && !fromArchivedCorrection) {
    return {
      state: 'changed',
      evidence: {
        reason: 'changed',
        summary: `检索到的是较早一轮公告（截止 ${formatBeijingDateTime(
          liveDeadline,
        )} 北京时间），台账记录为 ${formatBeijingDateTime(
          project.bidDeadline,
        )}，该标段可能已延期或更正，请以原站最新公告为准`,
        checkedAt,
        evidenceUrl,
        fields,
        excerpt,
        deadlineLabel,
        source,
      },
      liveDeadline,
    };
  }

  return {
    state: 'changed',
    evidence: {
      reason: 'changed',
      summary: `原公告截止时间为 ${formatBeijingDateTime(
        liveDeadline,
      )}（北京时间），与台账记录 ${formatBeijingDateTime(project.bidDeadline)} 不一致`,
      checkedAt,
      evidenceUrl,
      fields,
      excerpt,
      deadlineLabel,
      source,
    },
    liveDeadline,
    fromArchivedCorrection,
  };
}

/** 兼容旧调用：只取格式化的北京时间 */
export function formatCn(iso: string | null): string {
  return formatBeijingDateTime(iso, { fallback: '—' });
}
