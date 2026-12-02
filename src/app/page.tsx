import Link from 'next/link';
import { Search } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { CATEGORIES, DISTRICTS, STAGES } from '@/data/types';
import type { Stage } from '@/data/types';
import { STAGE_LABEL, formatBeijingDateTime } from '@/lib/format';
import { countProjects, listPlatforms, listSyncRuns, queryProjects } from '@/storage/database/projects.service';
import type { ProjectStats } from '@/storage/database/projects.service';
import { WorkbenchHeader } from '@/components/workbench/header';
import { ProjectList } from '@/components/workbench/project-list';
import { LiveSearchPanel } from '@/components/workbench/live-search';
import { CollectBootstrap } from '@/components/workbench/collect-bootstrap';
import { getCollectJobState, ensureFreshCollect } from '@/lib/collect';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

const SORTS = [
  { value: 'deadline_asc', label: '截止时间最早优先' },
  { value: 'publish_desc', label: '最新发布优先' },
  { value: 'budget_desc', label: '估算价高者优先' },
];

function readParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

function buildHref(params: Record<string, string>, page: number): string {
  const next = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      next.set(key, value);
    }
  });
  if (page > 1) {
    next.set('page', String(page));
  }
  const query = next.toString();
  return query ? `/?${query}` : '/';
}

export default async function WorkbenchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user } = await requireUser('/');

  const raw = await searchParams;
  const q = readParam(raw.q);
  const category = readParam(raw.category);
  const district = readParam(raw.district);
  const stage = readParam(raw.stage);
  const platform = readParam(raw.platform);
  const sort = readParam(raw.sort) || 'deadline_asc';
  const page = Math.max(1, Number(readParam(raw.page)) || 1);

  // 每次打开台账先兜底检查一次：超过 30 分钟没采集就在后台补跑，避免只靠进程定时器
  await ensureFreshCollect();

  let loadError = '';
  let result: Awaited<ReturnType<typeof queryProjects>> = {
    items: [],
    total: 0,
    page,
    pageSize: PAGE_SIZE,
  };
  let stats: ProjectStats = {
    total: 0,
    counts: { tender: 0, extended: 0, closed: 0, awarded: 0, terminated: 0, plan: 0, pending: 0 },
  };
  let recentRuns: Awaited<ReturnType<typeof listSyncRuns>> = [];
  let platforms: Awaited<ReturnType<typeof listPlatforms>> = [];

  try {
    [result, stats, recentRuns, platforms] = await Promise.all([
      queryProjects({ q, category, district, stage, platform, sort, page, pageSize: PAGE_SIZE }),
      countProjects(),
      listSyncRuns(1),
      listPlatforms(),
    ]);
  } catch (error) {
    // 检索失败与「没有匹配结果」是两件事，页面必须分开说
    loadError = error instanceof Error ? error.message : '台账读取失败，请稍后重试';
  }

  const lastRun = recentRuns[0] ?? null;
  const job = getCollectJobState();
  const collecting = job.running || lastRun?.status === 'running';
  const bootstrapping = collecting || stats.total < 100;

  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const baseParams = { q, category, district, stage, platform, sort };
  const activeFilters = [q, category, district, platform, stage].filter(Boolean).length;

  return (
    <div className="min-h-dvh">
      <WorkbenchHeader active="projects" displayName={user?.displayName || user?.username || ''} />

      <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
        <section className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <h1 className="font-serif text-2xl tracking-tight sm:text-[26px]">标段台账</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              常州全市房地产相关招投标标段，按官方标段编号归档，关键字段可回查公告原文。
              {lastRun?.finished_at ? (
                <span className="ml-1 font-mono text-xs text-muted-foreground/80">
                  最近一轮采集 {formatBeijingDateTime(lastRun.finished_at)}（北京时间）
                </span>
              ) : null}
            </p>
          </div>
          <dl className="flex gap-6 font-mono text-xs">
            <div>
              <dt className="text-muted-foreground">在库标段</dt>
              <dd className="mt-1 text-lg tabular-nums text-foreground">{stats.total}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">招标中</dt>
              <dd className="mt-1 text-lg tabular-nums text-archive">
                {stats.counts.tender + stats.counts.extended}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">当前筛选</dt>
              <dd className="mt-1 text-lg tabular-nums text-foreground">{result.total}</dd>
            </div>
          </dl>
        </section>

        {bootstrapping ? <CollectBootstrap running={collecting} total={stats.total} /> : null}

        <nav className="mt-4 flex flex-wrap items-center gap-2" aria-label="按状态筛选">
          <Link
            href={buildHref({ ...baseParams, stage: '' }, 1)}
            className={`rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
              stage
                ? 'border-border bg-card text-muted-foreground hover:bg-muted'
                : 'border-primary/40 bg-primary/10 text-primary'
            }`}
          >
            全部 {stats.total}
          </Link>
          <Link
            href={buildHref({ ...baseParams, stage: 'open' }, 1)}
            className={`rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
              stage === 'open'
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border bg-card text-muted-foreground hover:bg-muted'
            }`}
          >
            未截止 {stats.counts.tender + stats.counts.extended}
          </Link>
          {STAGES.map((item: Stage) => {
            const active = stage === item;
            return (
              <Link
                key={item}
                href={buildHref({ ...baseParams, stage: item }, 1)}
                className={`rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
                  active
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:bg-muted'
                }`}
              >
                {STAGE_LABEL[item]} {stats.counts[item] ?? 0}
              </Link>
            );
          })}
          {activeFilters > 0 ? (
            <Link
              href="/"
              className="rounded-full border border-dashed border-border px-3 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-muted"
            >
              清除 {activeFilters} 个筛选
            </Link>
          ) : null}
        </nav>

        <form
          method="get"
          action="/"
          className="mt-5 rounded-md border border-border bg-card p-3 shadow-ledger sm:p-4"
        >
          <div className="space-y-2.5">
            {/* 关键词独占一行：1440px 与 390px 下都保证输入框有足够宽度 */}
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  aria-label="关键词"
                  placeholder="标段名称、平台名称、网址、官方标段编号，如「老旧小区改造」「B3204111839000108001001」"
                  className="w-full rounded-md border border-input bg-background py-2.5 pl-9 pr-3 text-base outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
                />
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 sm:flex-none"
                >
                  检索
                </button>
                <Link
                  href="/"
                  className="rounded-md border border-border px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted"
                >
                  重置
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              <select
                name="category"
                defaultValue={category}
                aria-label="品类"
                className="rounded-md border border-input bg-background px-2.5 py-2.5 text-sm outline-none focus:border-primary"
              >
                <option value="">全部品类</option>
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <select
                name="district"
                defaultValue={district}
                aria-label="区域"
                className="rounded-md border border-input bg-background px-2.5 py-2.5 text-sm outline-none focus:border-primary"
              >
                <option value="">全部区域</option>
                {DISTRICTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <select
                name="platform"
                defaultValue={platform}
                aria-label="公告来源"
                className="rounded-md border border-input bg-background px-2.5 py-2.5 text-sm outline-none focus:border-primary"
              >
                <option value="">全部平台</option>
                {platforms.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}（{item.count}）
                  </option>
                ))}
              </select>

              <select
                name="stage"
                defaultValue={stage}
                aria-label="状态"
                className="rounded-md border border-input bg-background px-2.5 py-2.5 text-sm outline-none focus:border-primary"
              >
                <option value="">全部状态</option>
                {STAGES.map((item: Stage) => (
                  <option key={item} value={item}>
                    {STAGE_LABEL[item]}
                  </option>
                ))}
              </select>

              <select
                name="sort"
                defaultValue={sort}
                aria-label="排序"
                className="rounded-md border border-input bg-background px-2.5 py-2.5 text-sm outline-none focus:border-primary"
              >
                {SORTS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="mt-3 border-t border-dashed border-border pt-2.5 text-[11px] leading-relaxed text-muted-foreground">
            先出库内结果，随后对结果自动发起联网核验：核验通过标注「与原文一致」，与原公告不一致标注「与原文有出入」，检索不到原文则保留「未核验」并写明没完成的原因，不会凭空判定为一致。
          </p>
        </form>

        {loadError ? (
          <div className="mt-5 rounded-md border border-stamp/40 bg-stamp-soft px-4 py-5">
            <p className="text-sm font-medium text-stamp">检索失败，不是「没有结果」</p>
            <p className="mt-1.5 text-xs leading-relaxed text-stamp/90">{loadError}</p>
            <Link
              href={buildHref(baseParams, 1)}
              className="mt-3 inline-block rounded-md border border-stamp/40 px-3 py-1.5 text-xs font-medium text-stamp transition-colors hover:bg-stamp/10"
            >
              重试
            </Link>
          </div>
        ) : (
          <>
            <LiveSearchPanel query={q} localCount={result.total} />

            <div className="mt-5">
              <ProjectList items={result.items} />
            </div>

            {totalPages > 1 ? (
              <nav className="mt-6 flex items-center justify-between border-t border-border pt-4 font-mono text-xs">
                <span className="text-muted-foreground">
                  第 {result.page} / {totalPages} 页 · 共 {result.total} 条
                </span>
                <div className="flex gap-2">
                  {result.page > 1 ? (
                    <Link
                      href={buildHref(baseParams, result.page - 1)}
                      className="rounded-md border border-border px-3 py-1.5 transition-colors hover:bg-muted"
                    >
                      上一页
                    </Link>
                  ) : null}
                  {result.page < totalPages ? (
                    <Link
                      href={buildHref(baseParams, result.page + 1)}
                      className="rounded-md border border-border px-3 py-1.5 transition-colors hover:bg-muted"
                    >
                      下一页
                    </Link>
                  ) : null}
                </div>
              </nav>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
