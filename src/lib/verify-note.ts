import type { VerifyState } from '@/data/types';

/**
 * 核验结论的结构化存法。
 * 数据库没有单独的列，就把 JSON 落在 projects.verify_note 里：
 * 页面读出来能说清「差在哪个字段、台账是多少、原文是多少、证据在哪、什么时候核的」，
 * 而不是一句无法复查的「有出入」。
 */

export type VerifyReason =
  | 'consistent' // 与原文一致
  | 'changed' // 与原文有出入
  | 'never' // 从未尝试核验
  | 'search_failed' // 检索服务不可用 / 原站访问失败
  | 'not_found' // 找不到该标段的原文
  | 'unparsed' // 找到了原文，但正文解析不出截止时间
  | 'insufficient' // 找到了原文，但关键字段缺失，证据不足
  | 'filled'; // 台账原来没有截止时间，已按原公告正文补录

export const VERIFY_REASON_LABEL: Record<VerifyReason, string> = {
  consistent: '与原文一致',
  changed: '与原文有出入',
  never: '从未核验过',
  search_failed: '原站访问失败',
  not_found: '找不到原文',
  unparsed: '正文无法解析',
  insufficient: '证据不足',
  filled: '按原公告补录',
};

/** 未完成核验时，明确区分是哪种没完成 */
export const INCOMPLETE_REASONS: VerifyReason[] = [
  'never',
  'search_failed',
  'not_found',
  'unparsed',
  'insufficient',
];

export interface VerifyFieldDiff {
  field: string;
  ledger: string;
  live: string;
}

export interface VerifyEvidence {
  reason: VerifyReason;
  summary: string;
  checkedAt: string | null;
  evidenceUrl: string | null;
  fields: VerifyFieldDiff[];
  /** 原文片段：字段值是从哪句话里抽出来的 */
  excerpt?: string | null;
  /** 抽到的截止时间属于哪一类：投标截止 / 报名截止 / 开标 / 保证金 / 挂牌 */
  deadlineLabel?: string | null;
  /** 正文来源：整页抓取 or 搜索结果摘要 */
  source?: 'page' | 'search' | null;
}

export function encodeVerifyNote(evidence: VerifyEvidence): string {
  return JSON.stringify({
    v: 1,
    reason: evidence.reason,
    summary: evidence.summary,
    checkedAt: evidence.checkedAt,
    evidenceUrl: evidence.evidenceUrl,
    fields: evidence.fields,
    excerpt: evidence.excerpt ?? null,
    deadlineLabel: evidence.deadlineLabel ?? null,
    source: evidence.source ?? null,
  });
}

function isReason(value: unknown): value is VerifyReason {
  return typeof value === 'string' && value in VERIFY_REASON_LABEL;
}

/**
 * 读出核验结论。兼容历史数据：早期只写了一段纯文本，
 * 这种情况下按 verify_state 推断原因，不丢掉原来那句话。
 */
export function decodeVerifyNote(
  raw: string | null | undefined,
  state: VerifyState,
  checkedAt: string | null,
): VerifyEvidence {
  const text = (raw ?? '').trim();
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as Partial<VerifyEvidence> & { reason?: unknown };
      if (isReason(parsed.reason)) {
        return {
          reason: parsed.reason,
          summary: typeof parsed.summary === 'string' ? parsed.summary : '',
          checkedAt: typeof parsed.checkedAt === 'string' ? parsed.checkedAt : checkedAt,
          evidenceUrl: typeof parsed.evidenceUrl === 'string' ? parsed.evidenceUrl : null,
          fields: Array.isArray(parsed.fields) ? (parsed.fields as VerifyFieldDiff[]) : [],
          excerpt: typeof parsed.excerpt === 'string' ? parsed.excerpt : null,
          deadlineLabel: typeof parsed.deadlineLabel === 'string' ? parsed.deadlineLabel : null,
          source:
            parsed.source === 'page' || parsed.source === 'search' ? parsed.source : null,
        };
      }
    } catch {
      // 落到下面按纯文本处理
    }
  }

  const fallbackReason: VerifyReason =
    state === 'consistent' ? 'consistent' : state === 'changed' ? 'changed' : checkedAt ? 'not_found' : 'never';

  return {
    reason: fallbackReason,
    summary: text,
    checkedAt,
    evidenceUrl: null,
    fields: [],
  };
}

/**
 * 台账没有投标截止时间时，用一句话说明「为什么还是待确认」。
 * 列表里只放得下四五个字，完整原因在详情页的核验依据里。
 */
export function deadlineGapHint(
  raw: string | null | undefined,
  state: VerifyState,
  checkedAt: string | null,
): string | null {
  const evidence = decodeVerifyNote(raw, state, checkedAt);
  switch (evidence.reason) {
    case 'search_failed':
      return '正文未取到';
    case 'not_found':
      return '未找到原文';
    case 'unparsed':
      return '原文未给截止时间';
    case 'insufficient':
      return '原文证据不足';
    case 'never':
      return '尚未核验';
    default:
      return null;
  }
}
