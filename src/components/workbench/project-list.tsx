'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, CircleDashed, ExternalLink } from 'lucide-react';
import type { ProjectSummary } from '@/storage/database/projects.service';
import type { Stage, VerifyState } from '@/data/types';
import {
  STAGE_LABEL,
  changeBadge,
  deadlineHint,
  formatBudget,
  formatDate,
  formatDateTime,
} from '@/lib/format';
import { VERIFY_REASON_LABEL, deadlineGapHint, decodeVerifyNote } from '@/lib/verify-note';

interface VerifyApiResult {
  state: VerifyState;
  evidence: {
    reason: keyof typeof VERIFY_REASON_LABEL;
    summary: string;
    checkedAt: string | null;
    evidenceUrl: string | null;
  };
}

interface VerifyInfo {
  state: VerifyState;
  note: string;
  checkedAt: string | null;
}

const MAX_AUTO_VERIFY = 5;
const CONCURRENCY = 3;
const FRESH_MS = 12 * 60 * 60 * 1000;

/** 网址只展示域名 + 截断路径，完整地址放在 title 与跳转里 */
function shortUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    const tail = path.length > 10 ? `${path.slice(0, 10)}…` : path;
    return `${host}${tail}`;
  } catch {
    return url.slice(0, 20);
  }
}

function stageClass(stage: Stage): string {
  if (stage === 'extended') {
    return 'border-amber/40 bg-amber-soft text-amber';
  }
  if (stage === 'terminated') {
    return 'border-stamp/40 bg-stamp-soft text-stamp';
  }
  if (stage === 'pending' || stage === 'closed' || stage === 'plan') {
    return 'border-border bg-muted text-muted-foreground';
  }
  return 'border-archive/30 bg-archive-soft text-archive';
}

function VerifyMark({
  state,
  note,
  checkedAt,
  onCheck,
}: {
  state: VerifyState;
  note: string;
  checkedAt: string | null;
  onCheck?: () => void;
}) {
  const evidence = decodeVerifyNote(note, state, checkedAt);
  const label =
    state === 'consistent' ? '与原文一致' : state === 'changed' ? '与原文有出入' : '未核验';
  const reason = VERIFY_REASON_LABEL[evidence.reason];
  const tone =
    state === 'consistent'
      ? 'text-archive'
      : state === 'changed'
        ? 'text-stamp'
        : 'text-muted-foreground';
  const Icon = state === 'consistent' ? CheckCircle2 : state === 'changed' ? AlertTriangle : CircleDashed;

  return (
    <div className="space-y-1">
      <span className={`inline-flex items-center gap-1 font-mono text-xs ${tone}`} title={evidence.summary}>
        <Icon className="size-3.5" />
        {label}
      </span>
      {state !== 'consistent' && state !== 'changed' ? (
        <p className="font-mono text-[10px] leading-tight text-muted-foreground">{reason}</p>
      ) : null}
      {onCheck ? (
        <button
          type="button"
          onClick={onCheck}
          className="font-mono text-[11px] text-primary underline-offset-2 hover:underline"
        >
          {checkedAt ? '重新核验' : '联网核验'}
        </button>
      ) : null}
    </div>
  );
}

/** 公告来源列：平台名称可点开原文，下方是完整域名的截断形式 */
function SourceCell({ name, url }: { name: string; url: string }) {
  if (!url) {
    return <span className="text-[11px] text-muted-foreground">未披露</span>;
  }
  return (
    <div className="space-y-1">
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        title={`${name || '公告原文'}\n${url}`}
        className="inline-flex max-w-[180px] items-center gap-1 text-xs leading-snug text-foreground underline-offset-2 hover:text-primary hover:underline"
      >
        <span className="line-clamp-2">{name || '未披露'}</span>
        <ExternalLink className="size-3 shrink-0" />
      </a>
      <p className="max-w-[180px] truncate font-mono text-[10px] text-muted-foreground">{shortUrl(url)}</p>
    </div>
  );
}

/** 变更标识：只有在真的存在变更时才出现，不占位、不做装饰 */
function ChangeCell({ item }: { item: ProjectSummary }) {
  if (!item.latestChange) {
    return <span className="font-mono text-[11px] text-muted-foreground">—</span>;
  }
  const badge = changeBadge(item.latestChange.kind) ?? item.latestChange.kind;
  const tone =
    item.latestChange.kind.includes('延期')
      ? 'border-amber/40 bg-amber-soft text-amber'
      : item.latestChange.kind.includes('终止')
        ? 'border-stamp/40 bg-stamp-soft text-stamp'
        : 'border-border bg-muted text-muted-foreground';
  return (
    <div className="space-y-1">
      <span className={`inline-flex items-center rounded-full border px-1.5 py-0.5 font-mono text-[10px] ${tone}`}>
        {badge}
        {item.changeCount > 1 ? ` ${item.changeCount}` : ''}
      </span>
      <p className="line-clamp-2 text-[11px] leading-tight text-muted-foreground">{item.latestChange.title}</p>
      <span className="font-mono text-[10px] text-muted-foreground">
        {formatDate(item.latestChange.announcedAt)}
      </span>
    </div>
  );
}

export function ProjectList({ items }: { items: ProjectSummary[] }) {
  const [verifyMap, setVerifyMap] = useState<Record<string, VerifyInfo>>({});
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const started = useRef(false);

  async function verifyOne(id: string) {
    setRunning((prev) => ({ ...prev, [id]: true }));
    try {
      const response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (response.ok) {
        const data = (await response.json()) as VerifyApiResult;
        setVerifyMap((prev) => ({
          ...prev,
          [id]: {
            state: data.state,
            note: JSON.stringify({
              v: 1,
              reason: data.evidence.reason,
              summary: data.evidence.summary,
              checkedAt: data.evidence.checkedAt,
              evidenceUrl: data.evidence.evidenceUrl,
              fields: [],
            }),
            checkedAt: data.evidence.checkedAt,
          },
        }));
      }
    } catch {
      // 核验失败保持原状态，不伪造结果
    } finally {
      setRunning((prev) => ({ ...prev, [id]: false }));
    }
  }

  useEffect(() => {
    if (started.current || items.length === 0) {
      return;
    }
    started.current = true;

    const targets = items
      .filter((item) => {
        if (!item.lastVerifiedAt) {
          return true;
        }
        return Date.now() - new Date(item.lastVerifiedAt).getTime() > FRESH_MS;
      })
      .slice(0, MAX_AUTO_VERIFY)
      .map((item) => item.id);

    if (targets.length === 0) {
      return;
    }

    let cursor = 0;
    const workers = Array.from({ length: Math.min(CONCURRENCY, targets.length) }, async () => {
      while (cursor < targets.length) {
        const current = targets[cursor];
        cursor += 1;
        await verifyOne(current);
      }
    });
    void Promise.all(workers);
  }, [items]);

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border bg-card px-6 py-16 text-center">
        <p className="font-serif text-lg">当前条件下没有匹配的标段</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          检索本身是正常的，只是库里没有命中。换个关键词，或放宽品类、区域、状态条件；
          也可以直接触发一次联网补搜。
        </p>
      </div>
    );
  }

  return (
    <>
      {/* 桌面：台账表格 */}
      <div className="hidden overflow-hidden rounded-md border border-border bg-card shadow-ledger lg:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/60 text-left text-xs text-muted-foreground">
              <th className="px-3 py-2.5 font-medium">标段 / 官方编号</th>
              <th className="px-3 py-2.5 font-medium">品类·区域</th>
              <th className="px-3 py-2.5 font-medium">公告来源</th>
              <th className="px-3 py-2.5 font-medium">发布日期</th>
              <th className="px-3 py-2.5 text-right font-medium">估算价</th>
              <th className="px-3 py-2.5 font-medium">投标截止</th>
              <th className="px-3 py-2.5 font-medium">核验</th>
              <th className="px-3 py-2.5 font-medium">变更</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const live = verifyMap[item.id];
              const hint = deadlineHint(item.bidDeadline);
              return (
                <tr key={item.id} className="border-b border-border/70 last:border-0 hover:bg-muted/40">
                  <td className="max-w-[300px] px-3 py-3 align-top">
                    <Link href={`/projects/${item.id}`} className="group block">
                      <span className="line-clamp-2 font-medium leading-snug group-hover:text-primary">
                        {item.title}
                      </span>
                      <span className="mt-1 block font-mono text-[11px] text-muted-foreground">
                        {item.officialPackageNo ?? item.archiveNo}
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <span className="inline-flex flex-col gap-1">
                      <span className="text-xs">{item.category}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">{item.district}</span>
                    </span>
                  </td>
                  <td className="max-w-[190px] px-3 py-3 align-top">
                    <SourceCell name={item.sourceName} url={item.sourceUrl} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 align-top font-mono text-xs tabular-nums text-muted-foreground">
                    {formatDate(item.publishDate)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right align-top font-mono text-xs tabular-nums">
                    {formatBudget(item.budget)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 align-top">
                    <div className="space-y-1">
                      <span className="block font-mono text-xs tabular-nums">
                        {formatDateTime(item.bidDeadline)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-1.5 py-0.5 font-mono text-[10px] ${stageClass(
                          item.stage,
                        )}`}
                      >
                        {STAGE_LABEL[item.stage]}
                        {hint.closed ? '' : ` · ${hint.text}`}
                      </span>
                      {hint.dateOnly ? (
                        <span className="block font-mono text-[10px] text-muted-foreground">
                          原文仅给日期
                        </span>
                      ) : null}
                      {(() => {
                        if (item.bidDeadline) {
                          return null;
                        }
                        const gap = deadlineGapHint(
                          live?.note ?? item.verifyNote,
                          live?.state ?? item.verifyState,
                          live?.checkedAt ?? item.lastVerifiedAt,
                        );
                        if (!gap) {
                          return null;
                        }
                        return (
                          <span
                            className="block text-[10px] leading-snug text-muted-foreground"
                            title={`台账暂无投标截止时间：${gap}`}
                          >
                            {gap}
                          </span>
                        );
                      })()}
                    </div>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <VerifyMark
                      state={live?.state ?? item.verifyState}
                      note={live?.note ?? item.verifyNote}
                      checkedAt={live?.checkedAt ?? item.lastVerifiedAt}
                      onCheck={running[item.id] ? undefined : () => void verifyOne(item.id)}
                    />
                  </td>
                  <td className="max-w-[170px] px-3 py-3 align-top">
                    <ChangeCell item={item} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 移动：卡片 */}
      <div className="space-y-3 lg:hidden">
        {items.map((item) => {
          const live = verifyMap[item.id];
          const hint = deadlineHint(item.bidDeadline);
          return (
            <article key={item.id} className="rounded-md border border-border bg-card p-4 shadow-ledger">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/projects/${item.id}`} className="flex-1">
                  <h3 className="text-sm font-medium leading-snug">{item.title}</h3>
                </Link>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] ${stageClass(item.stage)}`}
                >
                  {STAGE_LABEL[item.stage]}
                </span>
              </div>

              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                {item.officialPackageNo ?? item.archiveNo} · {item.category} · {item.district}
              </p>

              <div className="mt-2 border-t border-dashed border-border pt-2">
                <SourceCell name={item.sourceName} url={item.sourceUrl} />
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  发布于 {formatDate(item.publishDate)}
                </p>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-dashed border-border pt-3 text-xs">
                <div>
                  <dt className="text-[11px] text-muted-foreground">投标截止</dt>
                  <dd className="mt-0.5 font-mono tabular-nums">{formatDateTime(item.bidDeadline)}</dd>
                  <dd
                    className={`mt-0.5 font-mono text-[10px] ${hint.urgent ? 'text-stamp' : 'text-muted-foreground'}`}
                  >
                    {hint.text}
                    {hint.dateOnly ? '（原文仅给日期）' : ''}
                  </dd>
                  {item.bidDeadline
                    ? null
                    : (() => {
                        const gap = deadlineGapHint(
                          live?.note ?? item.verifyNote,
                          live?.state ?? item.verifyState,
                          live?.checkedAt ?? item.lastVerifiedAt,
                        );
                        return gap ? (
                          <dd className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{gap}</dd>
                        ) : null;
                      })()}
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">估算价</dt>
                  <dd className="mt-0.5 font-mono tabular-nums">{formatBudget(item.budget)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">核验状态</dt>
                  <dd className="mt-0.5">
                    <VerifyMark
                      state={live?.state ?? item.verifyState}
                      note={live?.note ?? item.verifyNote}
                      checkedAt={live?.checkedAt ?? item.lastVerifiedAt}
                      onCheck={running[item.id] ? undefined : () => void verifyOne(item.id)}
                    />
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">变更</dt>
                  <dd className="mt-0.5 text-[11px] leading-tight">
                    <ChangeCell item={item} />
                  </dd>
                </div>
              </dl>

              <div className="mt-3 flex items-center gap-3 border-t border-border pt-3">
                <Link
                  href={`/projects/${item.id}`}
                  className="text-xs font-medium text-primary underline-offset-2 hover:underline"
                >
                  查看标段详情
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
