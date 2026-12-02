import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, FileText, Lock } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import {
  STAGE_LABEL,
  formatBudget,
  formatDate,
  formatDateTime,
  deadlineHint,
} from '@/lib/format';
import { ANNOUNCEMENT_LABEL } from '@/lib/announcement';
import { getProjectDetail } from '@/storage/database/projects.service';
import { WorkbenchHeader } from '@/components/workbench/header';
import { VerifyPanel } from '@/components/workbench/verify-panel';

export const dynamic = 'force-dynamic';

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user } = await requireUser(`/projects/${id}`);
  const project = await getProjectDetail(id);
  if (!project) {
    notFound();
  }

  const hint = deadlineHint(project.bidDeadline);

  return (
    <div className="min-h-dvh">
      <WorkbenchHeader active="projects" displayName={user?.displayName || user?.username || ''} />

      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回标段台账
        </Link>

        <header className="mt-4 border-b border-border pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-archive/30 bg-archive-soft px-2 py-0.5 font-mono text-[11px] text-archive">
              {project.category}
            </span>
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              {project.district}
            </span>
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              {STAGE_LABEL[project.stage]}
            </span>
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              主公告：{ANNOUNCEMENT_LABEL[project.announcementType]}
            </span>
            {hint.text !== '截止时间待确认' && hint.closed === false ? (
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[11px] ${
                  hint.urgent
                    ? 'border-stamp/40 bg-stamp-soft text-stamp'
                    : 'border-border bg-muted text-muted-foreground'
                }`}
              >
                {hint.text}
              </span>
            ) : null}
          </div>

          <h1 className="mt-3 font-serif text-xl leading-snug tracking-tight sm:text-2xl">
            {project.title}
          </h1>

          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
            <span>官方项目编号 {project.officialProjectNo ?? '未披露'}</span>
            <span>官方标段编号 {project.officialPackageNo ?? '未披露'}</span>
            <span>系统档案号 {project.archiveNo}</span>
          </p>
        </header>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.65fr_1fr]">
          <div className="space-y-5">
            <section className="rounded-md border border-border bg-card p-4 shadow-ledger sm:p-5">
              <h2 className="font-serif text-base">标段信息</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">平台名称</dt>
                  <dd className="mt-1 leading-snug">{project.sourceName || '未披露'}</dd>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs text-muted-foreground">招标人</dt>
                  <dd className="mt-1 leading-snug">{project.purchaser || '未披露'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">代理机构</dt>
                  <dd className="mt-1 leading-snug">{project.agency || '未披露'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">估算价</dt>
                  <dd className="mt-1 font-mono tabular-nums">{formatBudget(project.budget)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">发布日期</dt>
                  <dd className="mt-1 font-mono tabular-nums">{formatDate(project.publishDate)}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground">投标（响应）截止</dt>
                  <dd className="mt-1 font-mono tabular-nums">
                    {formatDateTime(project.bidDeadline)}
                    <span className="ml-1 text-[11px] text-muted-foreground">北京时间</span>
                  </dd>
                  <dd className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    {hint.dateOnly
                      ? '原公告只写到日期，未给具体时刻，时刻待确认。'
                      : project.bidDeadline
                        ? hint.closed
                          ? '该时刻已过。'
                          : hint.text
                        : '原公告未给出可确认的截止时间，需回原文确认。'}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground">公告网址</dt>
                  <dd className="mt-1 break-all font-mono text-xs">
                    {project.sourceUrl ? (
                      <a
                        href={project.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary underline-offset-2 hover:underline"
                      >
                        {project.sourceUrl}
                      </a>
                    ) : (
                      '未披露'
                    )}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 border-t border-dashed border-border pt-3">
                <p className="text-xs text-muted-foreground">公告要点</p>
                <p className="mt-1.5 text-sm leading-relaxed">{project.summary || '原公告未提供摘要。'}</p>
              </div>
            </section>

            {project.mergeCandidates.length > 0 ? (
              <section className="rounded-md border border-dashed border-amber/50 bg-amber-soft/40 p-4 sm:p-5">
                <h2 className="font-serif text-base text-amber">同标段待核对</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  这条台账没有抽取到官方标段编号，下面 {project.mergeCandidates.length} 条公告的名称与本条高度重合。
                  请对照原文确认是否为同一标段：是则应在原站核实后归为一条，避免重复统计。
                </p>
                <ul className="mt-3 space-y-2">
                  {project.mergeCandidates.map((candidate) => (
                    <li key={candidate.id} className="flex items-start justify-between gap-3">
                      <Link
                        href={`/projects/${candidate.id}`}
                        className="min-w-0 flex-1 text-xs leading-snug text-foreground underline-offset-2 hover:text-primary hover:underline"
                      >
                        {candidate.title}
                      </Link>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {formatDate(candidate.publishDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="rounded-md border border-border bg-card p-4 shadow-ledger sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-base">变更记录</h2>
                <span className="font-mono text-xs text-muted-foreground">
                  共 {project.changes.length} 次
                </span>
              </div>

              {project.changes.length === 0 ? (
                <p className="mt-3 rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                  暂未归档到该标段的更正、延期或终止公告。
                </p>
              ) : (
                <ol className="mt-4 space-y-4 border-l border-border pl-4">
                  {project.changes.map((change) => (
                    <li key={change.id} className="relative">
                      <span className="absolute -left-[21px] top-1.5 size-2 rounded-full border border-card bg-amber" />
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-amber/40 bg-amber-soft px-2 py-0.5 font-mono text-[11px] text-amber">
                          {change.kind}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {formatDate(change.announcedAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium leading-snug">{change.title}</p>
                      {change.detail ? (
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {change.detail}
                        </p>
                      ) : null}
                      {change.sourceUrl ? (
                        <a
                          href={change.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary underline-offset-2 hover:underline"
                        >
                          查看该次公告原文
                          <ExternalLink className="size-3" />
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <div className="space-y-5">
            <VerifyPanel
              projectId={project.id}
              initialState={project.verifyState}
              initialNote={project.verifyNote ?? ''}
              initialCheckedAt={project.lastVerifiedAt}
            />

            <section className="rounded-md border border-border bg-card p-4 shadow-ledger">
              <h2 className="font-serif text-base">资料归档</h2>
              <ul className="mt-3 space-y-2.5">
                {project.docs.map((doc) => {
                  const locked = doc.access === 'login-required';
                  return (
                    <li key={doc.id} className="flex items-start gap-2.5">
                      {locked ? (
                        <Lock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                      ) : (
                        <FileText className="mt-0.5 size-3.5 shrink-0 text-archive" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs leading-snug">{doc.name}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {doc.kind} ·{' '}
                          {locked ? '需在原站登录后获取' : '公开可访问'}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 space-y-2 border-t border-dashed border-border pt-3">
                <a
                  href={project.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  打开公告原文
                  <ExternalLink className="size-3.5" />
                </a>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  招标文件、图纸等需在原站用单位账号下载，工作台不代下载，也不绕过原站访问限制。
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
