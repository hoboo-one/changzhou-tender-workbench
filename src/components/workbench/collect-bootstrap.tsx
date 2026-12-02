'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * 首轮采集进行中的提示条：
 * 定时刷新页面，让新入库的标段自动出现在台账里，不必手动刷新。
 */
export function CollectBootstrap({
  running,
  total,
  seconds = 15,
  maxRounds = 6,
}: {
  running: boolean;
  total: number;
  seconds?: number;
  maxRounds?: number;
}) {
  const router = useRouter();
  const [left, setLeft] = useState(seconds);
  const [rounds, setRounds] = useState(1);

  useEffect(() => {
    if (rounds > maxRounds) {
      return;
    }
    setLeft(seconds);
    const tick = window.setInterval(() => {
      setLeft((value) => (value <= 1 ? 1 : value - 1));
    }, 1000);
    // 倒计时到点后刷新一次页面，让新入库的标段出现在台账里
    const refresh = window.setTimeout(() => {
      setRounds((count) => count + 1);
      router.refresh();
    }, seconds * 1000);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(refresh);
    };
  }, [router, seconds, rounds, maxRounds]);

  if (rounds > maxRounds) {
    return (
      <div className="mt-3 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
        已入库 <span className="font-mono tabular-nums text-foreground">{total}</span> 条。本轮采集仍在后台进行，
        可稍后手动刷新，或到「采集状态」查看进度。
      </div>
    );
  }

  return (
    <div className="mt-3 flex items-start gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
      <Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin text-primary" />
      <p>
        {running ? '正在联网采集常州最新公告' : '正在补齐历史公告'}，已入库{' '}
        <span className="font-mono tabular-nums text-foreground">{total}</span> 条，本轮约 10 秒，跑完自动刷新（
        <span className="font-mono tabular-nums">{left}</span> 秒）。
      </p>
    </div>
  );
}
