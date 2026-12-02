'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { MIN_PASSWORD_LENGTH } from '@/lib/password-policy';

interface Props {
  forced: boolean;
  next: string;
}

export function PasswordForm({ forced, next }: Props) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== repeat) {
      setError('两次输入的新口令不一致');
      return;
    }
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? '修改失败，请重试');
        setPending(false);
        return;
      }
      window.location.replace(next);
    } catch {
      setError('网络异常，请稍后重试');
      setPending(false);
    }
  }

  const inputClass =
    'w-full rounded-md border border-input bg-card px-3 py-2.5 font-mono text-base tracking-wide outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {forced ? (
        <p className="rounded-md border border-stamp/40 bg-stamp-soft px-3 py-2.5 text-xs leading-relaxed text-stamp">
          当前口令是此前公开过的初始口令，必须换成只有你本人知道的新口令后才能继续使用工作台。
        </p>
      ) : null}

      <div className="space-y-2">
        <label htmlFor="current-password" className="text-xs font-medium tracking-wide text-muted-foreground">
          当前口令
        </label>
        <input
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setCurrentPassword(event.target.value)}
          className={inputClass}
          placeholder="请输入当前口令"
          required
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="new-password" className="text-xs font-medium tracking-wide text-muted-foreground">
          新口令（至少 {MIN_PASSWORD_LENGTH} 位）
        </label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setNewPassword(event.target.value)}
          className={inputClass}
          placeholder={`至少 ${MIN_PASSWORD_LENGTH} 位`}
          required
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="repeat-password" className="text-xs font-medium tracking-wide text-muted-foreground">
          再输入一次
        </label>
        <input
          id="repeat-password"
          type="password"
          autoComplete="new-password"
          value={repeat}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setRepeat(event.target.value)}
          className={inputClass}
          placeholder="确认新口令"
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
        {pending ? '正在保存' : '保存新口令'}
      </button>

      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        保存后，该账号在其他设备上的登录状态会全部失效。
      </p>
    </form>
  );
}
