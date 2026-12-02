/**
 * 公告层面的事实抽取：这条公告属于哪一类、它引用的是哪个官方编号。
 * 只做纯文本判断，不臆测：抽不到就返回 null，由页面显示「未披露」。
 */

/** 公告类型：描述「这一条公告是什么」 */
export type AnnouncementType =
  | 'plan'
  | 'tender'
  | 'correction'
  | 'reissue'
  | 'award'
  | 'terminate'
  | 'contract'
  | 'other';

export const ANNOUNCEMENT_LABEL: Record<AnnouncementType, string> = {
  plan: '招标计划',
  tender: '招标公告',
  correction: '更正公告',
  reissue: '重发公告',
  award: '中标成交',
  terminate: '终止公告',
  contract: '合同公示',
  other: '其他公告',
};

const PATTERNS: { type: AnnouncementType; pattern: RegExp }[] = [
  { type: 'terminate', pattern: /终止公告|终止招标|废标|流标|取消招标|中止公告|已作废|作废公告/ },
  { type: 'award', pattern: /中标(?:结果|公告|公示|候选人)|成交(?:结果|公告|公示)|评标结果|定标/ },
  { type: 'contract', pattern: /合同(?:公告|公示|备案)|履约验收/ },
  { type: 'correction', pattern: /更正公告|更正|澄清|答疑|补遗|变更公告|修改通知/ },
  { type: 'reissue', pattern: /重发公告|重新招标|二次招标|重新采购/ },
  { type: 'plan', pattern: /招标计划|采购意向|意向公开|计划公示/ },
  { type: 'tender', pattern: /招标公告|采购公告|交易公告|出让公告|挂牌公告|比选公告|磋商公告|谈判公告|询价公告/ },
];

export function classifyAnnouncement(title: string, summary = ''): AnnouncementType {
  for (const text of [title, summary]) {
    for (const item of PATTERNS) {
      if (item.pattern.test(text)) {
        return item.type;
      }
    }
  }
  return 'other';
}

export function announcementLabel(title: string, summary = ''): string {
  return ANNOUNCEMENT_LABEL[classifyAnnouncement(title, summary)];
}

/** 该类型是否属于「会把标段推进到终态」的公告 */
export function isTerminalAnnouncement(type: AnnouncementType): boolean {
  return type === 'award' || type === 'terminate' || type === 'contract';
}

export interface OfficialNumbers {
  /** 官方项目编号（整个项目一个号） */
  projectNo: string | null;
  /** 官方标段编号（同一项目下的某个标段，一个标段一个号） */
  packageNo: string | null;
}

const PROJECT_NO_PATTERN =
  /(?:项目编号|招标项目编号|采购项目编号|采购编号|招标编号|交易编号|项目代码|项目编码|公告编号)[：:\s]*([A-Za-z0-9][A-Za-z0-9\-_.]{5,40})/;

const PACKAGE_NO_PATTERN =
  /(?:标段编号|标段编码|标段号|分包编号|包号|标段代码)[：:\s]*([A-Za-z0-9][A-Za-z0-9\-_.]{3,40})/;

/** 交易中心常见的裸编号，如 B3204111839000108001001、E3204010350000123001002 */
const BARE_TRADE_NO_PATTERN = /\b([A-Z]\d{15,24})\b/;

function tidy(value: string | undefined | null): string | null {
  if (!value) {
    return null;
  }
  const cleaned = value
    .trim()
    .replace(/^[：:\s]+/, '')
    .replace(/[，,。；;、)）\]】"'”’]+$/, '')
    .trim();
  if (cleaned.length < 4 || cleaned.length > 40) {
    return null;
  }
  // 纯数字的「包号 1」这类太短太泛，不作为编号
  if (/^\d{1,3}$/.test(cleaned)) {
    return null;
  }
  return cleaned.toUpperCase();
}

/** 从标题 / 摘要 / 正文中抽取官方项目编号与官方标段编号 */
export function extractOfficialNumbers(text: string): OfficialNumbers {
  const plain = (text ?? '').replace(/\s+/g, ' ');
  const packageMatch = plain.match(PACKAGE_NO_PATTERN);
  const projectMatch = plain.match(PROJECT_NO_PATTERN);
  const bareMatch = plain.match(BARE_TRADE_NO_PATTERN);

  const packageNo = tidy(packageMatch?.[1] ?? bareMatch?.[1] ?? null);
  let projectNo = tidy(projectMatch?.[1] ?? null);
  if (projectNo && packageNo && projectNo === packageNo) {
    projectNo = null;
  }
  return { projectNo, packageNo };
}

/** 用于归并的编号键：同一编号的多条公告属于同一个标段 */
export function officialNumberKey(numbers: OfficialNumbers): string | null {
  return numbers.packageNo ?? numbers.projectNo ?? null;
}
