import { requireUser } from '@/lib/auth';
import { listSyncRuns } from '@/storage/database/projects.service';
import { WorkbenchHeader } from '@/components/workbench/header';
import { SyncButton } from '@/components/workbench/actions';
import { COLLECT_QUERIES } from '@/lib/collect';
import { formatBeijingDateTime, formatBeijingDateTimeWithTz } from '@/lib/format';

export const dynamic = 'force-dynamic';

const STATUS_LABEL: Record<string, string> = {
  running: '进行中',
  success: '成功',
  partial: '部分成功',
  failed: '失败',
};

/** 触发方式写在 sync_runs.source 里；历史记录存的是站点名，统一按「自动」展示 */
function triggerLabel(source: string | null): string {
  if (!source) {
    return '未知';
  }
  if (source === 'manual') {
    return '手动';
  }
  if (source === 'schedule') {
    return '定时';
  }
  if (source === 'startup') {
    return '启动补采';
  }
  return '自动';
}

function durationLabel(startedAt: string | null, finishedAt: string | null): string {
  if (!startedAt || !finishedAt) {
    return '—';
  }
  const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
  if (!Number.isFinite(ms) || ms < 0) {
    return '—';
  }
  if (ms < 1000) {
    return `${ms} 毫秒`;
  }
  if (ms < 60_000) {
    return `${(ms / 1000).toFixed(1)} 秒`;
  }
  return `${Math.round(ms / 60_000)} 分钟`;
}

export default async function SyncPage() {
  const { user } = await requireUser('/sync');

  const runs = await listSyncRuns(12);
  const categoryCount = new Set(COLLECT_QUERIES.map((item) => item.category)).size;

  return (
    <div className="min-h-dvh">
      <WorkbenchHeader active="sync" displayName={user?.displayName || user?.username || ''} />

      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8">
        <section className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <h1 className="font-serif text-2xl tracking-tight">采集状态</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              每轮采集按 {COLLECT_QUERIES.length} 个检索式覆盖 {categoryCount} 个品类，命中常州且与房地产业务相关的公告才入库，其余在过滤阶段丢弃。
              一轮通常 3~10 秒，时间以北京时间记录。
            </p>
          </div>
          <SyncButton />
        </section>

        <section className="mt-6 rounded-md border border-border bg-card p-4 shadow-ledger sm:p-5">
          <h2 className="font-serif text-base">
            本轮采集覆盖的检索式
            <span className="ml-2 font-mono text-xs text-muted-foreground">
              {COLLECT_QUERIES.length} 个 · {categoryCount} 个品类
            </span>
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {COLLECT_QUERIES.map((item) => (
              <li
                key={`${item.category}-${item.keywords}`}
                className="flex items-start gap-2 rounded-md border border-border/70 bg-background px-3 py-2"
              >
                <span className="shrink-0 rounded-full border border-archive/30 bg-archive-soft px-1.5 py-0.5 font-mono text-[10px] text-archive">
                  {item.category}
                </span>
                <span className="text-xs leading-relaxed text-muted-foreground">{item.keywords}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-5 overflow-hidden rounded-md border border-border bg-card shadow-ledger">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="font-serif text-base">采集记录</h2>
            <span className="font-mono text-xs text-muted-foreground">最近 {runs.length} 轮</span>
          </div>

          {runs.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-muted-foreground">
              还没有采集记录。点击右上角「立即同步」发起第一轮。
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/60 text-left text-xs text-muted-foreground">
                    <th className="px-3 py-2.5 font-medium">任务</th>
                    <th className="px-3 py-2.5 font-medium">触发</th>
                    <th className="px-3 py-2.5 font-medium">开始 → 完成</th>
                    <th className="px-3 py-2.5 font-medium">状态</th>
                    <th className="px-3 py-2.5 text-right font-medium">原始命中</th>
                    <th className="px-3 py-2.5 text-right font-medium">过滤</th>
                    <th className="px-3 py-2.5 text-right font-medium">已存在无变化</th>
                    <th className="px-3 py-2.5 text-right font-medium">新增标段</th>
                    <th className="px-3 py-2.5 text-right font-medium">仅追加来源</th>
                    <th className="px-3 py-2.5 text-right font-medium">失败</th>
                    <th className="px-3 py-2.5 font-medium">说明</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run) => {
                    const noChange = Math.max(
                      0,
                      (run.found ?? 0) - (run.filtered ?? 0) - (run.created ?? 0) - (run.updated ?? 0) - (run.failed ?? 0),
                    );
                    return (
                      <tr key={run.id} className="border-b border-border/70 last:border-0">
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-muted-foreground">
                          {run.id.slice(0, 8)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs">{triggerLabel(run.source)}</td>
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] tabular-nums">
                          <span className="block">{formatBeijingDateTime(run.started_at)}</span>
                          <span className="block text-muted-foreground">
                            {formatBeijingDateTime(run.finished_at) || '进行中'} ·{' '}
                            {durationLabel(run.started_at, run.finished_at)}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[11px] ${
                              run.status === 'success'
                                ? 'border-archive/30 bg-archive-soft text-archive'
                                : run.status === 'running'
                                  ? 'border-border bg-muted text-muted-foreground'
                                  : run.status === 'partial'
                                    ? 'border-amber/40 bg-amber-soft text-amber'
                                    : 'border-stamp/40 bg-stamp-soft text-stamp'
                            }`}
                          >
                            {STATUS_LABEL[run.status] ?? run.status}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{run.found}</td>
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                          {run.filtered}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                          {noChange}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-archive">
                          {run.created}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{run.updated}</td>
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">
                          {run.failed > 0 ? <span className="text-stamp">{run.failed}</span> : 0}
                        </td>
                        <td className="max-w-[320px] px-3 py-3 text-xs leading-relaxed text-muted-foreground">
                          {run.message}
                          {run.finished_at ? (
                            <span className="mt-1 block font-mono text-[10px] text-muted-foreground/80">
                              完成于 {formatBeijingDateTimeWithTz(run.finished_at)}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-dashed border-border px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">原始命中</span>
              ：检索接口返回的全部条目，含各检索式之间的重复。
            </p>
            <p>
              <span className="font-medium text-foreground">过滤</span>
              ：非常州、超出 24 个月、非房地产范围、非公告载体或标题无意义，直接丢弃。
            </p>
            <p>
              <span className="font-medium text-foreground">已存在无变化</span>
              ：公告网址或标题已在库内，且没有带来新信息，由「原始命中 − 过滤 − 新增 − 仅追加来源 − 失败」得出。
            </p>
            <p>
              <span className="font-medium text-foreground">仅追加来源</span>
              ：同一标段的更正、重发、中标或终止公告，只往该标段追加一条变更记录，不新建台账条目。
            </p>
          </div>
        </section>

        <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
          采集仅读取公开可访问的公告页面，不代下载招标文件，也不绕过原站登录与访问限制。需要原站账号的资料，详情页会标注「需在原站登录后获取」。
        </p>
      </main>
    </div>
  );
}
