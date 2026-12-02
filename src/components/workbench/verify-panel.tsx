'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, CircleDashed, Loader2 } from 'lucide-react';
import type { VerifyState } from '@/data/types';
import { formatBeijingDateTimeWithTz, relativeFromNow } from '@/lib/format';
import { VERIFY_REASON_LABEL, decodeVerifyNote, type VerifyEvidence } from '@/lib/verify-note';

interface Props {
  projectId: string;
  initialState: VerifyState;
  initialNote: string;
  initialCheckedAt: string | null;
}

export function VerifyPanel({ projectId, initialState, initialNote, initialCheckedAt }: Props) {
  const router = useRouter();
  const [state, setState] = useState<VerifyState>(initialState);
  const [note, setNote] = useState(initialNote);
  const [checkedAt, setCheckedAt] = useState<string | null>(initialCheckedAt);
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);

  async function handleVerify() {
    setPending(true);
    try {
      const response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: projectId }),
      });
      if (response.ok) {
        const data = (await response.json()) as { state: VerifyState; evidence: VerifyEvidence };
        setState(data.state);
        setNote(JSON.stringify({ v: 1, ...data.evidence }));
        setCheckedAt(data.evidence.checkedAt ?? new Date().toISOString());
        setOpen(true);
        // 核验可能把查实的截止时间写回台账字段，刷新一次让上方字段与列表同步
        router.refresh();
      } else {
        setNote(
          JSON.stringify({
            v: 1,
            reason: 'search_failed',
            summary: '核验请求失败，请稍后重试',
            checkedAt: null,
            evidenceUrl: null,
            fields: [],
          }),
        );
      }
    } catch {
      setNote(
        JSON.stringify({
          v: 1,
          reason: 'search_failed',
          summary: '网络异常，本次未完成核验',
          checkedAt: null,
          evidenceUrl: null,
          fields: [],
        }),
      );
    } finally {
      setPending(false);
    }
  }

  const evidence = decodeVerifyNote(note, state, checkedAt);
  const Icon = state === 'consistent' ? CheckCircle2 : state === 'changed' ? AlertTriangle : CircleDashed;
  const tone =
    state === 'consistent' ? 'text-archive' : state === 'changed' ? 'text-stamp' : 'text-muted-foreground';
  const label =
    state === 'consistent'
      ? '与原始公告一致'
      : state === 'changed'
        ? '与原始公告有出入'
        : evidence.reason === 'filled'
          ? '已按原公告补录'
          : '尚未完成核验';
  const hasDetail = evidence.fields.length > 0 || Boolean(evidence.evidenceUrl) || Boolean(evidence.excerpt);

  return (
    <div className="rounded-md border border-border bg-card p-4 shadow-ledger">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <Icon className={`mt-0.5 size-4 shrink-0 ${tone}`} />
          <div className="min-w-0">
            <p className={`text-sm font-medium ${tone}`}>{label}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {evidence.summary || '该标段尚未与原始公告比对。点击右侧按钮联网核验。'}
            </p>
            <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
              {VERIFY_REASON_LABEL[evidence.reason]}
              {evidence.checkedAt ? ` · ${formatBeijingDateTimeWithTz(evidence.checkedAt)}` : ''}
              {relativeFromNow(checkedAt) ? ` · ${relativeFromNow(checkedAt)}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleVerify}
          disabled={pending}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-60"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
          {pending ? '核验中' : '联网核验'}
        </button>
      </div>

      {hasDetail ? (
        <div className="mt-3 border-t border-dashed border-border pt-2.5">
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="font-mono text-[11px] text-primary underline-offset-2 hover:underline"
            aria-expanded={open}
          >
            {open ? '收起核验依据' : '展开核验依据'}
          </button>

          {open ? (
            <div className="mt-2 space-y-2">
              {evidence.fields.length > 0 ? (
                <div className="overflow-hidden rounded-md border border-border">
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-border bg-muted/60 font-mono text-muted-foreground">
                        <th className="px-2 py-1.5 font-medium">字段</th>
                        <th className="px-2 py-1.5 font-medium">台账值</th>
                        <th className="px-2 py-1.5 font-medium">原文值</th>
                      </tr>
                    </thead>
                    <tbody>
                      {evidence.fields.map((field) => (
                        <tr key={field.field} className="border-b border-border/70 last:border-0">
                          <td className="px-2 py-1.5 text-muted-foreground">{field.field}</td>
                          <td className="px-2 py-1.5 font-mono tabular-nums">{field.ledger}</td>
                          <td className="px-2 py-1.5 font-mono tabular-nums">{field.live}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {evidence.excerpt ? (
                <div className="rounded-md border border-dashed border-border bg-muted/40 px-2.5 py-2">
                  <p className="font-mono text-[10px] text-muted-foreground">截止时间依据 · 原文片段</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-foreground/85">
                    「{evidence.excerpt}」
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                    {evidence.deadlineLabel ?? '原文表述未记录'}
                    {evidence.source === 'page' ? ' · 取自原公告整页正文' : ''}
                    {evidence.source === 'search' ? ' · 取自检索摘要' : ''}
                  </p>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-muted-foreground">
                {evidence.checkedAt ? (
                  <span>核验时间 {formatBeijingDateTimeWithTz(evidence.checkedAt)}</span>
                ) : null}
                {evidence.evidenceUrl ? (
                  <a
                    href={evidence.evidenceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline-offset-2 hover:underline"
                  >
                    比对所用公告原文
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
