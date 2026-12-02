/**
 * 全站时间口径：一律按北京时间（Asia/Shanghai）解释与展示。
 *
 * 背景：数据库里存的是带时区的时间点（timestamptz），本身是正确的；
 * 但服务器进程时区是 UTC、浏览器是 +08，直接调用 getHours() 一类本地方法
 * 会让同一条记录在列表（客户端渲染）与详情（服务端渲染）差 8 小时。
 * 因此所有格式化/解析都必须显式指定 timeZone，不得依赖运行环境默认时区。
 */

export const BEIJING_TIME_ZONE = 'Asia/Shanghai';
export const BEIJING_TZ_LABEL = '北京时间';
export const BEIJING_UTC_OFFSET = '+08:00';

interface BeijingParts {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
}

const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BEIJING_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function pad(value: string): string {
  return value.padStart(2, '0');
}

/** 把任意时间点拆成北京时间各字段；非法输入返回 null */
export function beijingParts(input: string | number | Date | null | undefined): BeijingParts | null {
  if (input === null || input === undefined || input === '') {
    return null;
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const raw: Record<string, string> = {};
  for (const part of partsFormatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      raw[part.type] = part.value;
    }
  }
  // 部分 ICU 版本用 24 表示午夜，这里统一成 00
  const hour = raw.hour === '24' ? '00' : pad(raw.hour ?? '00');
  return {
    year: raw.year ?? '0000',
    month: pad(raw.month ?? '01'),
    day: pad(raw.day ?? '01'),
    hour,
    minute: pad(raw.minute ?? '00'),
    second: pad(raw.second ?? '00'),
  };
}

/** 2026-12-02 14:00（北京时间）；无法解析时返回 fallback */
export function formatBeijingDateTime(
  input: string | number | Date | null | undefined,
  options: { withSeconds?: boolean; fallback?: string } = {},
): string {
  const parts = beijingParts(input);
  if (!parts) {
    return options.fallback ?? '未披露';
  }
  const base = `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
  return options.withSeconds ? `${base}:${parts.second}` : base;
}

/** 2026-12-02（北京时间） */
export function formatBeijingDate(
  input: string | number | Date | null | undefined,
  fallback = '未披露',
): string {
  const parts = beijingParts(input);
  if (!parts) {
    return fallback;
  }
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** 2026-12-02 14:00（北京时间）这种写法附带时区标注，用于强调口径的位置 */
export function formatBeijingDateTimeWithTz(
  input: string | number | Date | null | undefined,
): string {
  const parts = beijingParts(input);
  if (!parts) {
    return '未披露';
  }
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}（${BEIJING_TZ_LABEL}）`;
}

/** 今天（北京时间）的 YYYY-MM-DD */
export function beijingToday(input: Date = new Date()): string {
  return formatBeijingDate(input, '');
}

/**
 * 用北京时间的年月日时分构造时间点，输出带 +08:00 的 ISO 字符串。
 * 公告原文里的「2026年12月2日14时」都是北京时间，不能按服务器时区解释。
 */
export function beijingDateTimeIso(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${year}-${two(month)}-${two(day)}T${two(hour)}:${two(minute)}:${two(second)}${BEIJING_UTC_OFFSET}`;
}

/**
 * 原文只给到日期时，把截止时间落在当天结束（23:59:59 北京时间）。
 * 这么做的目的是不把「当天仍可投标」的标段提前判成已截止。
 */
export function beijingDateOnlyDeadline(year: number, month: number, day: number): string {
  return beijingDateTimeIso(year, month, day, 23, 59, 59);
}

/** 是否为「原文只给日期」的截止时间（按上面的约定识别） */
export function isDateOnlyDeadline(input: string | null | undefined): boolean {
  if (!input) {
    return false;
  }
  const parts = beijingParts(input);
  return parts !== null && parts.hour === '23' && parts.minute === '59' && parts.second === '59';
}

/** 距截止还有多久，全部按时间点比较，不涉及时区换算 */
export function remainingMs(deadline: string | null | undefined, now = Date.now()): number | null {
  if (!deadline) {
    return null;
  }
  const time = new Date(deadline).getTime();
  if (!Number.isFinite(time)) {
    return null;
  }
  return time - now;
}
