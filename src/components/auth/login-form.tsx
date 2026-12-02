'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

export function LoginForm({ next, initialError }: { next: string; initialError: string }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError);
  const [pending, setPending] = useState(false);
  const [embedded, setEmbedded] = useState(false);

  useEffect(() => {
    try {
      setEmbedded(window.self !== window.top);
    } catch {
      setEmbedded(true);
    }
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? '登录失败，请重试');
        setPending(false);
        return;
      }

      // 校验会话 cookie 是否被浏览器保留（内嵌 iframe 中可能被第三方 cookie 策略拦截）
      const check = await fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' });
      const me = (await check.json()) as { user?: unknown };
      if (!me.user) {
        setError('浏览器未保留登录状态，请在新标签页直接打开本站后再登录');
        setPending(false);
        return;
      }

      // 硬导航：确保新会话 cookie 已写入后再整页加载工作台，
      // 避免客户端软导航与 RSC 缓存竞态导致停留在登录页。
      window.location.replace(next);
    } catch {
      setError('网络异常，请稍后重试');
      setPending(false);
    }
  }

  return (
    <form action="/api/auth/login" method="post" onSubmit={handleSubmit} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <div className="space-y-2">
        <label htmlFor="username" className="text-xs font-medium tracking-wide text-muted-foreground">
          账号
        </label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setUsername(event.target.value)}
          className="w-full rounded-md border border-input bg-card px-3 py-2.5 font-mono text-base tracking-wide outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
          placeholder="请输入账号"
          required
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="text-xs font-medium tracking-wide text-muted-foreground">
          密码
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setPassword(event.target.value)}
          className="w-full rounded-md border border-input bg-card px-3 py-2.5 font-mono text-base tracking-wide outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
          placeholder="请输入密码"
          required
        />
      </div>

      {error ? (
        <p className="rounded-md border border-destructive/30 bg-stamp-soft px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : null}
        {pending ? '正在验证' : '进入工作台'}
      </button>

      {embedded ? (
        <div className="space-y-2 rounded-md border border-border bg-muted/50 px-3 py-2.5">
          <p className="text-xs leading-relaxed text-muted-foreground">
            当前页面运行在内嵌预览框中，部分浏览器会拦截登录状态。若登录后仍停留在本页，请在新窗口打开。
          </p>
          <button
            type="button"
            onClick={() => {
              window.open(window.location.href, '_blank', 'noopener');
            }}
            className="text-xs font-medium text-primary underline underline-offset-4"
          >
            在新窗口打开工作台
          </button>
        </div>
      ) : null}
    </form>
  );
}
