'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LogOut, RefreshCw } from 'lucide-react';

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
    >
      <LogOut className="size-3.5" />
      退出
    </button>
  );
}

export function SyncButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  async function handleSync() {
    setPending(true);
    setMessage('');
    try {
      const response = await fetch('/api/sync', { method: 'POST' });
      const data = (await response.json()) as {
        started?: boolean;
        message?: string;
        error?: string;
      };
      if (!response.ok) {
        setMessage(data.error ?? '同步未能启动');
      } else {
        setMessage(data.message ?? '采集已在后台启动');
        // 采集在后台跑，稍后刷新服务端数据
        window.setTimeout(() => router.refresh(), 4000);
      }
    } catch {
      setMessage('网络异常，同步未启动');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {message ? <span className="text-xs text-muted-foreground">{message}</span> : null}
      <button
        type="button"
        onClick={handleSync}
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-60"
      >
        <RefreshCw className={`size-3.5 ${pending ? 'animate-spin' : ''}`} />
        {pending ? '正在同步' : '立即同步'}
      </button>
    </div>
  );
}
