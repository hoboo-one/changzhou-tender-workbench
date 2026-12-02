import type { Stage, VerifyState } from '@/data/types';

export {
  BEIJING_TZ_LABEL,
  formatBeijingDateTime,
  formatBeijingDate as formatDate,
  formatBeijingDateTime as formatDateTime,
  formatBeijingDateTimeWithTz,
  isDateOnlyDeadline,
  remainingMs,
} from '@/lib/time';

import { formatBeijingDate, formatBeijingDateTime, isDateOnlyDeadline, remainingMs } from '@/lib/time';

/** 标段当前状态文案：状态必须同时有文字标签，不能只靠颜色 */
export const STAGE_LABEL: Record<Stage, string> = {
  tender: '招标中',
  extended: '已延期',
  closed: '已截止',
  awarded: '已中标',
  terminated: '已终止',
  plan: '招标计划',
  pending: '截止时间待确认',
};

/** 状态的语义色，全站只用绿 / 黄 / 红三档 + 中性灰 */
export const STAGE_TONE: Record<Stage, 'archive' | 'amber' | 'stamp' | 'muted'> = {
  tender: 'archive',
  extended: 'amber',
  closed: 'muted',
  awarded: 'archive',
  terminated: 'stamp',
  plan: 'muted',
  pending: 'stamp',
};

/** 核验文案：与原文一致 / 与原文有出入 / 未核验 */
export const VERIFY_LABEL: Record<VerifyState, string> = {
  consistent: '与原文一致',
  changed: '与原文有出入',
  unreachable: '未核验',
  unverified: '未核验',
};

export interface DeadlineHint {
  text: string;
  urgent: boolean;
  closed: boolean;
  /** 原文只给到日期、未给具体时刻 */
  dateOnly: boolean;
}

/**
 * 截止时间提示。所有时间按北京时间展示，并显式写出时区，
 * 避免列表与详情出现「14:00 / 06:00」这种时区错位。
 */
export function deadlineHint(deadline: string | null | undefined): DeadlineHint {
  const dateOnly = isDateOnlyDeadline(deadline);
  if (!deadline) {
    return { text: '截止时间待确认', urgent: false, closed: false, dateOnly };
  }
  const diff = remainingMs(deadline);
  if (diff === null) {
    return { text: '截止时间待确认', urgent: false, closed: false, dateOnly };
  }

  const stamp = formatBeijingDateTime(deadline);
  if (diff < 0) {
    return { text: `${stamp} 已截止`, urgent: false, closed: true, dateOnly };
  }

  const hours = Math.floor(diff / (60 * 60 * 1000));
  if (hours < 48) {
    const text =
      hours < 1
        ? `剩 ${Math.max(1, Math.floor(diff / (60 * 1000)))} 分钟`
        : `剩 ${hours} 小时`;
    return { text, urgent: true, closed: false, dateOnly };
  }
  const days = Math.floor(hours / 24);
  return {
    text: days <= 14 ? `剩 ${days} 天` : stamp,
    urgent: days <= 7,
    closed: false,
    dateOnly,
  };
}

/** 最近一次核验距今多久 */
export function relativeFromNow(iso: string | null | undefined): string {
  if (!iso) {
    return '尚未核验';
  }
  const diff = remainingMs(iso);
  if (diff === null) {
    return '尚未核验';
  }
  const minutes = Math.floor(-diff / (60 * 1000));
  if (minutes < 1) {
    return '刚刚核验';
  }
  if (minutes < 60) {
    return `${minutes} 分钟前核验`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} 小时前核验`;
  }
  const days = Math.floor(hours / 24);
  if (days <= 30) {
    return `${days} 天前核验`;
  }
  return `${formatBeijingDate(iso)} 核验`;
}

/** 估算价：元 → 万元 / 亿元 */
export function formatBudget(yuan: number | null | undefined): string {
  if (yuan === null || yuan === undefined || !Number.isFinite(yuan) || yuan <= 0) {
    return '未披露';
  }
  if (yuan >= 100000000) {
    const value = yuan / 100000000;
    return `${value.toFixed(value >= 10 ? 1 : 2)} 亿元`;
  }
  if (yuan >= 10000) {
    return `${Math.round(yuan / 10000).toLocaleString('zh-CN')} 万元`;
  }
  return `${yuan.toLocaleString('zh-CN')} 元`;
}

/** 变更记录的类型 → 列表上的一枚标识 */
export function changeBadge(kind: string | null | undefined): string | null {
  if (!kind) {
    return null;
  }
  if (kind.includes('终止')) {
    return '已终止';
  }
  if (kind.includes('中标') || kind.includes('成交')) {
    return '已中标';
  }
  if (kind.includes('延期')) {
    return '已延期';
  }
  if (kind.includes('重发')) {
    return '重新招标';
  }
  if (kind.includes('更正') || kind.includes('变更')) {
    return '有更正';
  }
  return '有变更';
}
