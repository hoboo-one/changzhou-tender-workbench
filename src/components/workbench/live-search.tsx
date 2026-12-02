'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Globe2, Loader2 } from 'lucide-react';

interface LiveResult {
  query: string;
  found: number;
  created: number;
}

type Phase = 'idle' | 'loading' | 'done' | 'error';

/**
 * 库内结果不足时按事实补搜：
 * 直接联网检索常州招投标公告，命中的新条目当场归档入库。
 */
export function LiveSearchPanel({ query, localCount }: { query: string; localCount: number }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<LiveResult | null>(null);
  const [error, setError] = useState('');
  const started = useRef<string>('');

  const keyword = query.trim();

  useEffect(() => {
    if (keyword.length < 2) {
      return;
    }
    if (started.current === keyword) {
      return;
    }
    started.current = keyword;

    let cancelled = false;
    setPhase('loading');
    setError('');

    fetch('/api/search/live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: keyword }),
    })
      .then(async (response) => {
        const data = (await response.json()) as LiveResult & { error?: string };
        if (cancelled) {
          return;
        }
        if (!response.ok) {
          setPhase('error');
          setError(data.error ?? '联网检索失败');
          return;
        }
        setResult(data);
        setPhase('done');
        if (data.created > 0) {
          router.refresh();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPhase('error');
          setError('网络异常，未能完成联网检索');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [keyword, router]);

  if (keyword.length < 2) {
    return null;
  }

  return (
    <div className="mt-3 flex items-start gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2.5 text-xs leading-relaxed">
      <Globe2 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />

      {phase === 'loading' ? (
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Loader2 className="size-3 animate-spin" />
          正在按事实联网检索「{keyword}」的常州招投标公告…
        </span>
      ) : null}

      {phase === 'done' && result ? (
        <span className="text-muted-foreground">
          联网检索命中 <span className="font-mono tabular-nums text-foreground">{result.found}</span> 条，
          新增归档 <span className="font-mono tabular-nums text-archive">{result.created}</span> 条
          {result.created > 0 ? '，台账已刷新' : ''}。库内当前 {localCount} 条。
        </span>
      ) : null}

      {phase === 'error' ? (
        <span className="text-stamp">联网检索未完成：{error}，以下为库内结果。</span>
      ) : null}

      {phase === 'idle' ? <span className="text-muted-foreground">检索中…</span> : null}
    </div>
  );
}
