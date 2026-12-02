import { cache } from 'react';
import { SEED_PROJECTS } from '@/data/seed-projects';
import type { Category, District, Stage, VerifyState } from '@/data/types';
import {
  classifyAnnouncement,
  extractOfficialNumbers,
  type AnnouncementType,
} from '@/lib/announcement';
import { shareTitleFragment } from '@/lib/title-match';
import { isDateOnlyDeadline } from '@/lib/time';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export interface ProjectChangeRecord {
  id: string;
  kind: string;
  title: string;
  detail: string;
  announcedAt: string | null;
  sourceUrl: string | null;
}

export interface ProjectDocRecord {
  id: string;
  name: string;
  kind: string;
  access: 'public' | 'login-required';
  url: string | null;
}

export interface ProjectSummary {
  id: string;
  /** 系统档案号（工作台内部生成，稳定不变） */
  archiveNo: string;
  /** 官方标段编号：优先取库里已回填的值，其次从标题/摘要中抽取 */
  tenderNo: string | null;
  /** 官方项目编号（整个项目一个号） */
  officialProjectNo: string | null;
  /** 官方标段编号（一个标段一个号） */
  officialPackageNo: string | null;
  /** 本条台账主公告的公告类型 */
  announcementType: AnnouncementType;
  title: string;
  category: Category;
  district: District;
  purchaser: string;
  agency: string;
  budget: number | null;
  bidDeadline: string | null;
  publishDate: string | null;
  sourceName: string;
  sourceUrl: string;
  summary: string;
  stage: Stage;
  verifyState: VerifyState;
  verifyNote: string;
  lastVerifiedAt: string | null;
  changeCount: number;
  latestChange: ProjectChangeRecord | null;
  docCount: number;
}

export interface MergeCandidate {
  id: string;
  title: string;
  publishDate: string | null;
}

export interface ProjectDetail extends ProjectSummary {
  changes: ProjectChangeRecord[];
  docs: ProjectDocRecord[];
  /**
   * 同一标段的疑似重复条目。
   * 官方标段编号缺失时无法自动合并，这里给出「待核对」候选，由人来确认。
   */
  mergeCandidates: MergeCandidate[];
}

interface ProjectRow {
  id: string;
  archive_no: string;
  tender_no: string | null;
  title: string;
  category: string;
  district: string;
  purchaser: string | null;
  agency: string | null;
  budget: string | number | null;
  bid_deadline: string | null;
  publish_date: string | null;
  source_name: string | null;
  source_url: string | null;
  summary: string | null;
  stage: string;
  verify_state: string;
  verify_note: string | null;
  last_verified_at: string | null;
}

interface ChangeRow {
  id: string;
  project_id: string;
  kind: string;
  title: string;
  detail: string | null;
  announced_at: string | null;
  source_url: string | null;
}

interface DocRow {
  id: string;
  project_id: string;
  name: string;
  kind: string;
  access: string;
  url: string | null;
}

/**
 * 由「公告类型 + 生效截止时间 + 终态记录」推导标段当前状态。
 *
 * 规则（与验收口径一致）：
 * 1. 有终止/废标公告 → 已终止；
 * 2. 有中标（成交）结果公告 → 已中标；
 * 3. 截止时间晚于当前 → 招标中；期间发过延期公告 → 已延期；
 * 4. 截止时间已过 → 已截止；
 * 5. 只有招标计划 → 招标计划；
 * 6. 找不到可确认的截止时间 → 截止时间待确认（不计入「招标中」）。
 */
export function deriveStage(row: {
  bidDeadline: string | null;
  announcementType?: AnnouncementType;
  changes: Pick<ProjectChangeRecord, 'kind'>[];
}, now = Date.now()): Stage {
  const kinds = row.changes.map((change) => change.kind);
  if (kinds.some((kind) => kind.includes('终止')) || row.announcementType === 'terminate') {
    return 'terminated';
  }
  if (kinds.some((kind) => kind.includes('中标') || kind.includes('成交')) || row.announcementType === 'award') {
    return 'awarded';
  }

  if (row.announcementType === 'plan') return 'plan';
  if (row.announcementType === 'contract') return 'closed';
  const deadline = row.bidDeadline ? new Date(row.bidDeadline).getTime() : Number.NaN;
  if (Number.isFinite(deadline)) {
    if (deadline <= now) {
      return 'closed';
    }
    if (isDateOnlyDeadline(row.bidDeadline)) return 'pending';
    return kinds.some((kind) => kind.includes('延期')) ? 'extended' : 'tender';
  }

  return 'pending';
}

function toChange(row: ChangeRow): ProjectChangeRecord {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    detail: row.detail ?? '',
    announcedAt: row.announced_at,
    sourceUrl: row.source_url,
  };
}

function toDoc(row: DocRow): ProjectDocRecord {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    access: row.access === 'login-required' ? 'login-required' : 'public',
    url: row.url,
  };
}

function toBudget(value: string | number | null): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function toSummary(
  row: ProjectRow,
  changes: ProjectChangeRecord[],
  docCount: number,
): ProjectSummary {
  const sorted = [...changes].sort((a, b) =>
    (b.announcedAt ?? '').localeCompare(a.announcedAt ?? ''),
  );
  const announcementType = classifyAnnouncement(row.title, row.summary ?? '');
  const numbers = extractOfficialNumbers(
    `${row.title} ${row.summary ?? ''} ${row.tender_no ?? ''}`,
  );
  const officialPackageNo = row.tender_no || numbers.packageNo;
  return {
    id: row.id,
    archiveNo: row.archive_no,
    tenderNo: officialPackageNo,
    officialProjectNo: numbers.projectNo,
    officialPackageNo,
    announcementType,
    title: row.title,
    category: row.category as Category,
    district: row.district as District,
    purchaser: row.purchaser ?? '',
    agency: row.agency ?? '',
    budget: toBudget(row.budget),
    bidDeadline: row.bid_deadline,
    publishDate: row.publish_date,
    sourceName: row.source_name ?? '',
    sourceUrl: row.source_url ?? '',
    summary: row.summary ?? '',
    stage: deriveStage({ bidDeadline: row.bid_deadline, announcementType, changes }),
    verifyState: (row.verify_state as VerifyState) ?? 'unverified',
    verifyNote: row.verify_note ?? '',
    lastVerifiedAt: row.last_verified_at,
    changeCount: changes.length,
    latestChange: sorted[0] ?? null,
    docCount,
  };
}

/**
 * 首次启动时把种子标段（真实公告归档）写入数据库。
 * 仅在表为空时执行，不会覆盖已有数据。
 */
/** 进程内去重：并发请求只触发一次建库 */
let seedPromise: Promise<number> | null = null;

export function ensureSeedProjects(): Promise<number> {
  if (!seedPromise) {
    seedPromise = seedProjects().catch((error: unknown) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}

async function seedProjects(): Promise<number> {
  const client = getSupabaseClient();
  const { count, error } = await client
    .from('projects')
    .select('id', { count: 'exact', head: true });

  if (error) {
    throw new Error(`统计标段失败: ${error.message}`);
  }
  if ((count ?? 0) > 0) {
    return 0;
  }

  const startedAt = new Date().toISOString();
  let created = 0;

  for (const seed of SEED_PROJECTS) {
    const { data, error: insertError } = await client
      .from('projects')
      .insert({
        archive_no: seed.archiveNo,
        tender_no: seed.tenderNo,
        title: seed.title,
        category: seed.category,
        district: seed.district,
        purchaser: seed.purchaser,
        agency: seed.agency,
        budget: seed.budget,
        bid_deadline: seed.bidDeadline,
        publish_date: seed.publishDate,
        source_name: seed.sourceName,
        source_url: seed.sourceUrl,
        summary: seed.summary,
        stage: 'tender',
        verify_state: 'consistent',
        last_verified_at: startedAt,
      })
      .select('id')
      .single();

    if (insertError || !data) {
      continue;
    }
    const projectId = (data as { id: string }).id;

    if (seed.changes.length > 0) {
      await client.from('project_changes').insert(
        seed.changes.map((change) => ({
          project_id: projectId,
          kind: change.kind,
          title: change.title,
          detail: change.detail,
          announced_at: change.announcedAt,
          source_url: change.sourceUrl,
        })),
      );
    }

    if (seed.docs.length > 0) {
      await client.from('project_docs').insert(
        seed.docs.map((doc) => ({
          project_id: projectId,
          name: doc.name,
          kind: doc.kind,
          access: doc.access,
          url: doc.url,
        })),
      );
    }
    created += 1;
  }

  await client.from('sync_runs').insert({
    source: '常州市公共资源交易中心 / 常州市政府采购网 / 中国政府采购网',
    status: 'success',
    found: SEED_PROJECTS.length,
    created,
    updated: 0,
    failed: SEED_PROJECTS.length - created,
    message: '首次建库：导入已核实的公开招标公告归档',
    started_at: startedAt,
    finished_at: new Date().toISOString(),
  });

  return created;
}

export interface ProjectQuery {
  q?: string;
  category?: string;
  district?: string;
  stage?: string;
  platform?: string;
  deadlineWithinDays?: number;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface ProjectQueryResult {
  items: ProjectSummary[];
  total: number;
  page: number;
  pageSize: number;
}

function matchKeyword(item: ProjectSummary, keyword: string): boolean {
  if (!keyword) {
    return true;
  }
  const haystack = [
    item.title,
    item.purchaser,
    item.agency,
    item.archiveNo,
    item.tenderNo ?? '',
    item.summary,
    item.district,
    item.category,
    item.sourceName,
    item.sourceUrl,
  ]
    .join(' ')
    .toLowerCase();
  return keyword
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => haystack.includes(token));
}

/**
 * 全库台账（含变更与资料计数）。同一次请求内只读一遍库，
 * 列表、统计、筛选计数都基于这同一份数据，避免「数字和分页对不上」。
 */
const loadAllSummaries = cache(async (): Promise<ProjectSummary[]> => {
  await ensureSeedProjects();

  const client = getSupabaseClient();
  const { data: projectRows, error } = await client
    .from('projects')
    .select(
      'id, archive_no, tender_no, title, category, district, purchaser, agency, budget, bid_deadline, publish_date, source_name, source_url, summary, stage, verify_state, verify_note, last_verified_at',
    )
    .order('bid_deadline', { ascending: true, nullsFirst: false })
    .limit(5000);

  if (error) {
    throw new Error(`查询标段失败: ${error.message}`);
  }

  const rows = (projectRows ?? []) as ProjectRow[];
  const ids = rows.map((row) => row.id);

  const [changeRes, docRes] = await Promise.all([
    ids.length > 0
      ? client
          .from('project_changes')
          .select('id, project_id, kind, title, detail, announced_at, source_url')
          .in('project_id', ids)
      : Promise.resolve({ data: [], error: null }),
    ids.length > 0
      ? client.from('project_docs').select('id, project_id').in('project_id', ids)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const changeMap = new Map<string, ProjectChangeRecord[]>();
  for (const row of (changeRes.data ?? []) as ChangeRow[]) {
    const list = changeMap.get(row.project_id) ?? [];
    list.push(toChange(row));
    changeMap.set(row.project_id, list);
  }

  const docCountMap = new Map<string, number>();
  for (const row of (docRes.data ?? []) as { project_id: string }[]) {
    docCountMap.set(row.project_id, (docCountMap.get(row.project_id) ?? 0) + 1);
  }

  return rows.map((row) =>
    toSummary(row, changeMap.get(row.id) ?? [], docCountMap.get(row.id) ?? 0),
  );
});

export async function queryProjects(params: ProjectQuery): Promise<ProjectQueryResult> {
  const all = await loadAllSummaries();
  let items = [...all];

  const keyword = (params.q ?? '').trim();
  items = items.filter((item) => matchKeyword(item, keyword));
  if (params.category) {
    items = items.filter((item) => item.category === params.category);
  }
  if (params.district) {
    items = items.filter((item) => item.district === params.district);
  }
  if (params.platform) {
    items = items.filter((item) => item.sourceName === params.platform);
  }
  if (params.stage === 'open') {
    // 「未截止」是 招标中 + 已延期 的合集，数字与分页必须与单独筛选时一致
    items = items.filter((item) => item.stage === 'tender' || item.stage === 'extended');
  } else if (params.stage) {
    items = items.filter((item) => item.stage === params.stage);
  }
  if (params.deadlineWithinDays && params.deadlineWithinDays > 0) {
    const until = Date.now() + params.deadlineWithinDays * 24 * 60 * 60 * 1000;
    items = items.filter((item) => {
      if (!item.bidDeadline) {
        return false;
      }
      const time = new Date(item.bidDeadline).getTime();
      return (item.stage === 'tender' || item.stage === 'extended') && time <= until;
    });
  }

  const sort = params.sort ?? 'deadline_asc';
  items.sort((a, b) => {
    if (sort === 'publish_desc') {
      return (b.publishDate ?? '').localeCompare(a.publishDate ?? '');
    }
    if (sort === 'budget_desc') {
      return (b.budget ?? -1) - (a.budget ?? -1);
    }
    // 默认：仍在接受投标的标段排前，其后按时间倒序排列已截止标段
    const now = Date.now();
    const aTime = a.bidDeadline ? new Date(a.bidDeadline).getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b.bidDeadline ? new Date(b.bidDeadline).getTime() : Number.MAX_SAFE_INTEGER;
    const aOpen = aTime >= now ? 0 : 1;
    const bOpen = bTime >= now ? 0 : 1;
    if (aOpen !== bOpen) {
      return aOpen - bOpen;
    }
    return aOpen === 0 ? aTime - bTime : bTime - aTime;
  });

  const total = items.length;
  const pageSize = params.pageSize ?? 10;
  const page = Math.max(1, params.page ?? 1);
  const start = (page - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    total,
    page,
    pageSize,
  };
}

export async function getProjectDetail(id: string): Promise<ProjectDetail | null> {
  await ensureSeedProjects();

  const client = getSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .select(
      'id, archive_no, tender_no, title, category, district, purchaser, agency, budget, bid_deadline, publish_date, source_name, source_url, summary, stage, verify_state, verify_note, last_verified_at',
    )
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(`查询标段详情失败: ${error.message}`);
  }
  if (!data) {
    return null;
  }
  const row = data as ProjectRow;

  const [changeRes, docRes] = await Promise.all([
    client
      .from('project_changes')
      .select('id, project_id, kind, title, detail, announced_at, source_url')
      .eq('project_id', id),
    client
      .from('project_docs')
      .select('id, project_id, name, kind, access, url')
      .eq('project_id', id),
  ]);

  const changes = ((changeRes.data ?? []) as ChangeRow[])
    .map(toChange)
    .sort((a, b) => (b.announcedAt ?? '').localeCompare(a.announcedAt ?? ''));
  const docs = ((docRes.data ?? []) as DocRow[]).map(toDoc);

  const summary = toSummary(row, changes, docs.length);

  // 只有在没有官方标段编号时，才需要给出「待核对」候选；
  // 有编号的重复条目在采集阶段已经自动合并成变更记录了。
  let mergeCandidates: MergeCandidate[] = [];
  if (!summary.officialPackageNo) {
    const all = await loadAllSummaries();
    mergeCandidates = all
      .filter((item) => item.id !== summary.id && item.district === summary.district)
      .filter((item) => shareTitleFragment(item.title, summary.title))
      .slice(0, 5)
      .map((item) => ({ id: item.id, title: item.title, publishDate: item.publishDate }));
  }

  return {
    ...summary,
    changes,
    docs,
    mergeCandidates,
  };
}

/** 记录一次核验结果 */
export async function markVerified(id: string, state: VerifyState): Promise<void> {
  const client = getSupabaseClient();
  await client
    .from('projects')
    .update({ verify_state: state, last_verified_at: new Date().toISOString() })
    .eq('id', id);
}

export async function listSyncRuns(limit = 8) {
  await ensureSeedProjects();
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('sync_runs')
    .select('id, source, status, found, created, updated, failed, filtered, message, started_at, finished_at')
    .order('started_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`查询采集记录失败: ${error.message}`);
  }
  return (data ?? []) as {
    id: string;
    source: string;
    status: string;
    found: number;
    created: number;
    updated: number;
    failed: number;
    filtered: number;
    message: string;
    started_at: string;
    finished_at: string | null;
  }[];
}

/** 已入库的原始公告地址，用于采集去重 */
export async function listProjectSourceUrls(): Promise<Set<string>> {
  const client = getSupabaseClient();
  const { data, error } = await client.from('projects').select('source_url');
  if (error) {
    throw new Error(`读取公告地址失败: ${error.message}`);
  }
  const rows = (data ?? []) as { source_url: string | null }[];
  return new Set(rows.map((row) => row.source_url ?? '').filter(Boolean));
}

export async function findProjectIdsBySourceUrls(sourceUrls: string[]): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (let index = 0; index < sourceUrls.length; index += 40) {
    const { data, error } = await getSupabaseClient().from('projects')
      .select('id, source_url')
      .in('source_url', sourceUrls.slice(index, index + 40));
    if (error) throw new Error(`无法读取新标段编号：${error.message}`);
    for (const row of (data ?? []) as { id: string; source_url: string }[]) ids.set(row.source_url, row.id);
  }
  return ids;
}

/** 已入库标题，用于同一公告被多个镜像站收录时的二次去重 */
export async function listProjectTitles(): Promise<Set<string>> {
  const client = getSupabaseClient();
  const { data, error } = await client.from('projects').select('title');
  if (error) {
    throw new Error(`读取标段标题失败: ${error.message}`);
  }
  const rows = (data ?? []) as { title: string | null }[];
  return new Set(rows.map((row) => row.title ?? '').filter(Boolean));
}

/**
 * 库内已有「招标人 + 估算价 + 投标截止」三要素的标段。
 * 同一标段的原公告、重发公告、更正公告标题往往不同，靠这三要素才能认出是同一个。
 */
export async function listProjectTenderKeys(): Promise<Map<string, { id: string; title: string }>> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .select('id, title, purchaser, budget, bid_deadline')
    .not('budget', 'is', null)
    .not('bid_deadline', 'is', null);

  if (error) {
    throw new Error(`读取标段要素失败: ${error.message}`);
  }

  const rows = (data ?? []) as {
    id: string;
    title: string;
    purchaser: string | null;
    budget: number | string | null;
    bid_deadline: string | null;
  }[];

  const map = new Map<string, { id: string; title: string }>();
  for (const row of rows) {
    const key = tenderKeyOf(row.purchaser ?? '', Number(row.budget), row.bid_deadline);
    if (key && !map.has(key)) {
      map.set(key, { id: row.id, title: row.title });
    }
  }
  return map;
}

export function tenderKeyOf(purchaser: string, budget: number, bidDeadline: string | null): string {
  if (!purchaser || !budget || !bidDeadline) {
    return '';
  }
  return `${purchaser.trim()}|${budget}|${bidDeadline}`;
}

/** 已入库的变更记录原文地址，避免同一轮公告被反复写成多条变更 */
export async function listProjectChangeSourceUrls(): Promise<Set<string>> {
  const client = getSupabaseClient();
  const { data, error } = await client.from('project_changes').select('source_url');
  if (error) {
    throw new Error(`读取变更公告地址失败: ${error.message}`);
  }
  const rows = (data ?? []) as { source_url: string | null }[];
  return new Set(rows.map((row) => row.source_url ?? '').filter(Boolean));
}

export interface PendingChange {
  projectId: string;
  kind: string;
  title: string;
  detail: string;
  announcedAt: string | null;
  sourceUrl: string;
}

/** 批量写入变更记录：同一标段的多轮公告归到主标段下 */
export async function insertProjectChangesBatch(changes: PendingChange[]): Promise<number> {
  if (changes.length === 0) {
    return 0;
  }
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('project_changes')
    .insert(
      changes.map((change) => ({
        project_id: change.projectId,
        kind: change.kind,
        title: change.title,
        detail: change.detail,
        announced_at: change.announcedAt,
        source_url: change.sourceUrl,
      })),
    )
    .select('id');

  if (error) {
    return 0;
  }
  return (data ?? []).length;
}

function shortHash(input: string): string {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
}

export interface CollectProjectInput {
  title: string;
  /** 从公告原文抽取到的官方标段编号，抽不到为 null */
  tenderNo: string | null;
  category: string;
  district: string;
  purchaser: string | null;
  budgetYuan: number | null;
  bidDeadline: string | null;
  publishDate: string | null;
  sourceName: string;
  sourceUrl: string;
  summary: string;
}

/** 采集入库：按原始公告地址去重，已存在则不覆盖人工维护的字段 */
export async function insertProjectIfAbsent(input: CollectProjectInput): Promise<boolean> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .insert({
      archive_no: `CZ${shortHash(input.sourceUrl)}`,
      tender_no: input.tenderNo,
      title: input.title,
      category: input.category,
      district: input.district,
      purchaser: input.purchaser ?? '',
      agency: '',
      budget: input.budgetYuan,
      bid_deadline: input.bidDeadline,
      publish_date: input.publishDate,
      source_name: input.sourceName,
      source_url: input.sourceUrl,
      summary: input.summary,
      stage: 'tender',
      verify_state: 'unverified',
      last_verified_at: null,
    })
    .select('id')
    .single();

  if (error || !data) {
    return false;
  }

  const projectId = (data as { id: string }).id;
  await client.from('project_docs').insert({
    project_id: projectId,
    name: '公告原文页面',
    kind: 'announcement',
    access: 'public',
    url: input.sourceUrl,
  });
  return true;
}

/**
 * 批量入库：一次请求写多条，避免逐条往返把一轮采集拖到几分钟。
 * 调用方负责先做 URL / 标题去重，这里只处理写入。
 */
export async function insertProjectsBatch(inputs: CollectProjectInput[]): Promise<number> {
  if (inputs.length === 0) {
    return 0;
  }

  const client = getSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .insert(
      inputs.map((input) => ({
        archive_no: `CZ${shortHash(input.sourceUrl)}`,
        tender_no: input.tenderNo,
        title: input.title,
        category: input.category,
        district: input.district,
        purchaser: input.purchaser ?? '',
        agency: '',
        budget: input.budgetYuan,
        bid_deadline: input.bidDeadline,
        publish_date: input.publishDate,
        source_name: input.sourceName,
        source_url: input.sourceUrl,
        summary: input.summary,
        stage: 'tender',
        verify_state: 'unverified',
        last_verified_at: null,
      })),
    )
    .select('id, source_url');

  if (error) {
    // 整批失败时退回逐条写，避免一条脏数据拖垮整批
    let inserted = 0;
    for (const input of inputs) {
      if (await insertProjectIfAbsent(input)) {
        inserted += 1;
      }
    }
    return inserted;
  }

  const rows = (data ?? []) as { id: string; source_url: string | null }[];
  if (rows.length > 0) {
    await client.from('project_docs').insert(
      rows.map((row) => ({
        project_id: row.id,
        name: '公告原文页面',
        kind: 'announcement',
        access: 'public',
        url: row.source_url ?? '',
      })),
    );
  }
  return rows.length;
}

export async function updateProjectVerify(
  id: string,
  state: VerifyState,
  checkedAt: string,
  note: string,
  expectedDeadline: string | null,
): Promise<boolean> {
  const client = getSupabaseClient();
  const update = client
    .from('projects')
    .update({ verify_state: state, last_verified_at: checkedAt, verify_note: note })
    .eq('id', id);
  const compare = expectedDeadline === null
    ? update.is('bid_deadline', null)
    : update.eq('bid_deadline', expectedDeadline);
  const { data, error } = await compare
    .or(`last_verified_at.is.null,last_verified_at.lte.${checkedAt}`)
    .select('id');
  if (error) throw new Error(`保存核验结果失败：${error.message}`);
  return Boolean(data?.length);
}

export interface SyncRunInput {
  startedAt: string;
  finishedAt: string;
  status: string;
  found: number;
  created: number;
  updated: number;
  failed: number;
  filtered: number;
  message: string;
}

export async function recordSyncRun(input: SyncRunInput): Promise<void> {
  const client = getSupabaseClient();
  await client.from('sync_runs').insert({
    source: '常州市公共资源交易中心 / 常州市政府采购网 / 中国政府采购网',
    status: input.status,
    found: input.found,
    created: input.created,
    updated: input.updated,
    failed: input.failed,
    filtered: input.filtered,
    message: input.message,
    started_at: input.startedAt,
    finished_at: input.finishedAt,
  });
}

/**
 * 开跑前先落一条 running 记录当锁：
 * 多实例部署时，别的实例看到 running 记录就不会重复起一轮。
 */
export async function beginSyncRun(
  trigger: 'manual' | 'schedule' | 'startup' = 'schedule',
): Promise<string | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('sync_runs')
    .insert({
      source: trigger,
      status: 'running',
      found: 0,
      created: 0,
      updated: 0,
      failed: 0,
      filtered: 0,
      message: '采集进行中',
      started_at: new Date().toISOString(),
      finished_at: null,
    })
    .select('id')
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  return (data as { id: string }).id;
}

export async function finishSyncRun(id: string | null, input: SyncRunInput): Promise<void> {
  if (!id) {
    await recordSyncRun(input);
    return;
  }

  const client = getSupabaseClient();
  const { error } = await client
    .from('sync_runs')
    .update({
      status: input.status,
      found: input.found,
      created: input.created,
      updated: input.updated,
      failed: input.failed,
      filtered: input.filtered,
      message: input.message,
      finished_at: input.finishedAt,
    })
    .eq('id', id);

  if (error) {
    await recordSyncRun(input);
  }
}

/** 是否有别的实例正在采集（running 且 10 分钟内开始） */
export async function hasRunningSyncRun(): Promise<boolean> {
  const client = getSupabaseClient();
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data, error } = await client
    .from('sync_runs')
    .select('id')
    .eq('status', 'running')
    .gte('started_at', since)
    .limit(1);

  if (error) {
    return false;
  }
  return (data ?? []).length > 0;
}

/** 最近一次采集的开始时间（毫秒），用于节流判断 */
export async function lastSyncStartedAt(): Promise<number> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('sync_runs')
    .select('started_at')
    .order('started_at', { ascending: false })
    .limit(1);

  if (error || !data || data.length === 0) {
    return 0;
  }
  const row = data[0] as { started_at: string };
  const time = new Date(row.started_at).getTime();
  return Number.isFinite(time) ? time : 0;
}

export async function getProjectById(id: string): Promise<ProjectDetail | null> {
  const detail = await getProjectDetail(id);
  return detail;
}

export interface ProjectStats {
  total: number;
  /** 按状态分组的数量，键与筛选参数一致，点进去的条数与列表分页总数一致 */
  counts: Record<Stage, number>;
}

const EMPTY_COUNTS: Record<Stage, number> = {
  tender: 0,
  extended: 0,
  closed: 0,
  awarded: 0,
  terminated: 0,
  plan: 0,
  pending: 0,
};

/** 统计与列表共用同一份推导结果，保证数字与筛选结果一致 */
export async function countProjects(): Promise<ProjectStats> {
  const all = await loadAllSummaries();
  const counts: Record<Stage, number> = { ...EMPTY_COUNTS };
  for (const item of all) {
    counts[item.stage] = (counts[item.stage] ?? 0) + 1;
  }
  return { total: all.length, counts };
}

/** 全库标段的平台字段，供按域名回填平台名称使用 */
export async function listProjectPlatformRows(): Promise<
  { id: string; sourceUrl: string | null; sourceName: string | null }[]
> {
  const client = getSupabaseClient();
  const { data, error } = await client.from('projects').select('id, source_url, source_name').limit(20000);
  if (error) {
    throw new Error(`读取平台字段失败: ${error.message}`);
  }
  return ((data ?? []) as { id: string; source_url: string | null; source_name: string | null }[]).map(
    (row) => ({ id: row.id, sourceUrl: row.source_url, sourceName: row.source_name }),
  );
}

/** 按平台名称批量回填，单次最多 200 条以控制请求长度 */
export async function updateProjectPlatformsByName(name: string, ids: string[]): Promise<void> {
  const client = getSupabaseClient();
  for (let index = 0; index < ids.length; index += 200) {
    const chunk = ids.slice(index, index + 200);
    const { error } = await client.from('projects').update({ source_name: name }).in('id', chunk);
    if (error) {
      throw new Error(`回填平台名称失败: ${error.message}`);
    }
  }
}

/** 全库标段的范围判定字段，供清理超出范围的数据使用 */
export async function listProjectScopeRows(): Promise<
  { id: string; category: string; publishDate: string | null; sourceUrl: string | null }[]
> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .select('id, category, publish_date, source_url')
    .limit(20000);
  if (error) {
    throw new Error(`读取标段范围字段失败: ${error.message}`);
  }
  return (
    (data ?? []) as {
      id: string;
      category: string | null;
      publish_date: string | null;
      source_url: string | null;
    }[]
  ).map((row) => ({
    id: row.id,
    category: row.category ?? '',
    publishDate: row.publish_date,
    sourceUrl: row.source_url,
  }));
}

/** 库内出现过的平台名称及其标段数，供筛选下拉使用（按数量倒序） */
export async function listPlatforms(): Promise<{ name: string; count: number }[]> {
  const client = getSupabaseClient();
  const { data, error } = await client.from('projects').select('source_name').limit(20000);
  if (error) {
    throw new Error(`读取平台列表失败: ${error.message}`);
  }
  const counter = new Map<string, number>();
  for (const row of (data ?? []) as { source_name: string | null }[]) {
    const name = (row.source_name ?? '').trim();
    if (!name) {
      continue;
    }
    counter.set(name, (counter.get(name) ?? 0) + 1);
  }
  return [...counter.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** 全库标段的 id 与标题，供标题归一化清洗使用 */export async function listProjectTitleRows(): Promise<{ id: string; title: string }[]> {
  const client = getSupabaseClient();
  const { data, error } = await client.from('projects').select('id, title').limit(20000);
  if (error) {
    throw new Error(`读取标段标题失败: ${error.message}`);
  }
  return ((data ?? []) as { id: string; title: string }[]).map((row) => ({
    id: row.id,
    title: row.title ?? '',
  }));
}

/** 批量改写标段标题 */
export async function updateProjectTitle(id: string, title: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('projects').update({ title }).eq('id', id);
  if (error) {
    throw new Error(`更新标段标题失败: ${error.message}`);
  }
}

/** 批量删除标段及其资料清单 */
export async function deleteProjectsByIds(ids: string[]): Promise<number> {
  if (ids.length === 0) {
    return 0;
  }
  const client = getSupabaseClient();
  const { error: docError } = await client.from('project_docs').delete().in('project_id', ids);
  if (docError) {
    throw new Error(`删除标段资料失败: ${docError.message}`);
  }
  const { error } = await client.from('projects').delete().in('id', ids);
  if (error) {
    throw new Error(`删除标段失败: ${error.message}`);
  }
  return ids.length;
}

/** 回填官方标段编号（采集时从标题/摘要中抽取） */
export async function updateProjectTenderNo(id: string, tenderNo: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('projects').update({ tender_no: tenderNo }).eq('id', id);
  if (error) {
    throw new Error(`回填标段编号失败: ${error.message}`);
  }
}

/** 补齐截止时间时一次性写回「值 + 核验状态 + 证据」，避免只改标签不改字段 */
export async function applyDeadlineFill(input: {
  id: string;
  previousDeadline: string | null;
  bidDeadline: string;
  verifyState: VerifyState;
  verifyNote: string;
  checkedAt: string;
}): Promise<boolean> {
  const client = getSupabaseClient();
  const update = client
    .from('projects')
    .update({
      bid_deadline: input.bidDeadline,
      verify_state: input.verifyState,
      verify_note: input.verifyNote,
      last_verified_at: input.checkedAt,
    })
    .eq('id', input.id);
  const compare = input.previousDeadline === null
    ? update.is('bid_deadline', null)
    : update.eq('bid_deadline', input.previousDeadline);
  const { data, error } = await compare.select('id');
  if (error) {
    throw new Error(`补录截止时间失败: ${error.message}`);
  }
  return Boolean(data?.length);
}

/** 公告地址 → 台账现值，供采集时判断「这条已存在但缺截止时间」需要回填 */
export interface ProjectDeadlineRow {
  id: string;
  title: string;
  sourceUrl: string | null;
  bidDeadline: string | null;
  publishDate: string | null;
  tenderNo: string | null;
}

export function deadlineChangeSources(
  changes: Pick<ProjectChangeRecord, 'kind' | 'announcedAt' | 'sourceUrl'>[],
  publishedAt?: string | null,
): string[] {
  return changes
    .filter((change) => /更正|延期|重发|重新|变更/.test(change.kind))
    .filter((change) => !publishedAt || Boolean(change.announcedAt && change.announcedAt >= publishedAt))
    .sort((a, b) => (b.announcedAt ?? '').localeCompare(a.announcedAt ?? ''))
    .flatMap((change) => change.sourceUrl ? [change.sourceUrl] : []);
}

export async function listDeadlineChangeSources(
  projects: Pick<ProjectDeadlineRow, 'id' | 'publishDate'>[],
): Promise<Map<string, string[]>> {
  if (projects.length === 0) return new Map();
  const publishedAt = new Map(projects.map((project) => [project.id, project.publishDate]));
  const { data, error } = await getSupabaseClient().from('project_changes')
    .select('project_id, kind, announced_at, source_url')
    .in('project_id', Array.from(publishedAt.keys()))
    .order('announced_at', { ascending: false, nullsFirst: false });
  if (error) throw new Error(`无法读取标段的变更来源：${error.message}`);
  const byProject = new Map<string, Pick<ProjectChangeRecord, 'kind' | 'announcedAt' | 'sourceUrl'>[]>();
  for (const row of (data ?? []) as Pick<ChangeRow, 'project_id' | 'kind' | 'announced_at' | 'source_url'>[]) {
    const changes = byProject.get(row.project_id) ?? [];
    changes.push({ kind: row.kind, announcedAt: row.announced_at, sourceUrl: row.source_url });
    byProject.set(row.project_id, changes);
  }
  return new Map(Array.from(byProject, ([id, changes]) => [id, deadlineChangeSources(changes, publishedAt.get(id))]));
}

export async function listProjectsForDeadlineRecheck(input?: {
  limit?: number;
  days?: number;
}): Promise<ProjectDeadlineRow[]> {
  const limit = input?.limit ?? 80;
  const days = input?.days ?? 60;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .select('id, title, source_url, bid_deadline, publish_date, tender_no')
    .gte('publish_date', since.toISOString().slice(0, 10))
    .order('publish_date', { ascending: false })
    .limit(limit);
  if (error) {
    throw new Error(`读取复核范围失败: ${error.message}`);
  }
  const rows = (data ?? []) as {
    id: string;
    title: string;
    source_url: string | null;
    bid_deadline: string | null;
    publish_date: string | null;
    tender_no: string | null;
  }[];
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    sourceUrl: row.source_url,
    bidDeadline: row.bid_deadline,
    publishDate: row.publish_date,
    tenderNo: row.tender_no,
  }));
}

export async function listProjectsMissingDeadline(limit = 100): Promise<ProjectDeadlineRow[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .select('id, title, source_url, bid_deadline, publish_date, tender_no')
    .is('bid_deadline', null)
    .order('last_verified_at', { ascending: true, nullsFirst: true })
    .order('publish_date', { ascending: false })
    .order('id')
    .limit(limit);
  if (error) {
    throw new Error(`读取待补录台账失败: ${error.message}`);
  }
  const rows = (data ?? []) as {
    id: string;
    title: string;
    source_url: string | null;
    bid_deadline: string | null;
    publish_date: string | null;
    tender_no: string | null;
  }[];
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    sourceUrl: row.source_url,
    bidDeadline: row.bid_deadline,
    publishDate: row.publish_date,
    tenderNo: row.tender_no,
  }));
}

/** 按 id 定向取台账，供指定记录的截止时间复核（验收 / 线上定点修复） */
export async function listProjectDeadlinesByIds(ids: string[]): Promise<ProjectDeadlineRow[]> {
  const wanted = Array.from(new Set(ids.filter(Boolean)));
  if (wanted.length === 0) {
    return [];
  }
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .select('id, title, source_url, bid_deadline, publish_date, tender_no')
    .in('id', wanted);
  if (error) {
    throw new Error(`读取指定台账失败: ${error.message}`);
  }
  const rows = (data ?? []) as {
    id: string;
    title: string;
    source_url: string | null;
    bid_deadline: string | null;
    publish_date: string | null;
    tender_no: string | null;
  }[];
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    sourceUrl: row.source_url,
    bidDeadline: row.bid_deadline,
    publishDate: row.publish_date,
    tenderNo: row.tender_no,
  }));
}

export interface ProjectIdentityRow {
  id: string;
  title: string;
  summary: string;
  tenderNo: string | null;
  sourceUrl: string | null;
  publishDate: string | null;
  category: string;
  district: string;
  purchaser: string | null;
}

/** 全库的身份字段，供「按官方标段编号归并公告」使用 */
export async function listProjectIdentityRows(limit = 20000): Promise<ProjectIdentityRow[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('projects')
    .select('id, title, summary, tender_no, source_url, publish_date, category, district, purchaser')
    .limit(limit);
  if (error) {
    throw new Error(`读取标段身份字段失败: ${error.message}`);
  }
  return (
    (data ?? []) as {
      id: string;
      title: string | null;
      summary: string | null;
      tender_no: string | null;
      source_url: string | null;
      publish_date: string | null;
      category: string | null;
      district: string | null;
      purchaser: string | null;
    }[]
  ).map((row) => ({
    id: row.id,
    title: row.title ?? '',
    summary: row.summary ?? '',
    tenderNo: row.tender_no,
    sourceUrl: row.source_url,
    publishDate: row.publish_date,
    category: row.category ?? '',
    district: row.district ?? '',
    purchaser: row.purchaser,
  }));
}
