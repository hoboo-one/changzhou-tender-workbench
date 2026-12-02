export type Category = '房建' | '装修' | '配套工程' | '物业' | '土地出让';

export const CATEGORIES: Category[] = ['房建', '装修', '配套工程', '物业', '土地出让'];

export type District =
  | '市级'
  | '武进区'
  | '钟楼区'
  | '天宁区'
  | '新北区'
  | '金坛区'
  | '溧阳市'
  | '经开区';

export const DISTRICTS: District[] = [
  '市级',
  '武进区',
  '钟楼区',
  '天宁区',
  '新北区',
  '金坛区',
  '溧阳市',
  '经开区',
];

/**
 * 标段当前状态：由「公告类型 + 生效的投标截止时间 + 变更/中标/终止记录」推导，
 * 与「公告类型」是两件事——公告类型说的是这一条公告是什么，状态说的是标段现在到哪一步。
 */
export type Stage =
  | 'tender' // 招标中：有招标公告且截止时间晚于当前
  | 'extended' // 已延期：截止时间因延期公告向后调整且仍未到期
  | 'closed' // 已截止：截止时间已过，且未被中标/终止公告覆盖
  | 'awarded' // 已中标：已有中标（成交）结果公告
  | 'terminated' // 已终止：已发布终止/废标公告
  | 'plan' // 招标计划：只到招标计划阶段，尚未发出招标公告
  | 'pending'; // 截止时间待确认：缺少可确认的截止时间

export const STAGES: Stage[] = [
  'tender',
  'extended',
  'pending',
  'closed',
  'awarded',
  'terminated',
  'plan',
];

/** 核验状态：该标段信息与原始公告最近一次比对的结果 */
export type VerifyState = 'consistent' | 'changed' | 'unreachable' | 'unverified';

export interface ProjectChange {
  kind: '更正' | '延期' | '答疑' | '终止';
  title: string;
  detail: string;
  announcedAt: string;
  sourceUrl: string | null;
}

export interface ProjectDoc {
  name: string;
  kind: '公告正文' | '招标文件' | '工程量清单' | '更正公告';
  /** public 表示可直接下载归档，login-required 表示需在原站登录/办理 CA 后获取 */
  access: 'public' | 'login-required';
  url: string | null;
}

export interface SeedProject {
  /** 内部档案号，全系统唯一 */
  archiveNo: string;
  /** 原站标段/项目编号；原文未标注时为 null */
  tenderNo: string | null;
  title: string;
  category: Category;
  district: District;
  purchaser: string;
  agency: string;
  /** 合同估算价 / 预算金额，单位：元 */
  budget: number | null;
  /** 投标截止时间，ISO 字符串；原文未给出时为 null */
  bidDeadline: string | null;
  publishDate: string;
  sourceName: string;
  sourceUrl: string;
  summary: string;
  changes: ProjectChange[];
  docs: ProjectDoc[];
}

export interface ProjectRecord extends SeedProject {
  id: string;
  stage: Stage;
  verifyState: VerifyState;
  lastVerifiedAt: string | null;
  createdAt: string;
}
