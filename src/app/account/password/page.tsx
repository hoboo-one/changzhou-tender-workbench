import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getAuthState } from '@/lib/auth';
import { PasswordForm } from '@/components/auth/password-form';
import { WorkbenchHeader } from '@/components/workbench/header';
import { safeReturnPath } from '@/lib/request-origin';

export const dynamic = 'force-dynamic';

export default async function AccountPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const state = await getAuthState();
  if (!state.user) {
    redirect('/login?next=/account/password');
  }

  const params = await searchParams;
  const raw = params.next ?? '/';
  const next = safeReturnPath(raw);

  return (
    <div className="min-h-dvh">
      <WorkbenchHeader
        active="account"
        displayName={state.user.displayName || state.user.username}
      />

      <main className="mx-auto w-full max-w-[560px] px-4 py-10 sm:px-6">
        <div className="space-y-2">
          <h1 className="font-serif text-2xl tracking-tight">修改登录口令</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {state.mustChangePassword
              ? '在完成口令更换前，台账、采集与核验功能都不可用。'
              : '定期更换口令可降低账号被他人使用的风险。'}
          </p>
        </div>

        <div className="mt-6 rounded-md border border-border bg-card p-4 shadow-ledger sm:p-5">
          <PasswordForm forced={state.mustChangePassword} next={next} />
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          口令只以 scrypt 哈希形式存储，工作台任何页面都不再展示账号口令。
          若口令由单位统一配置，请联系维护人从服务端秘密配置中更新。
        </p>

        <Link
          href="/"
          className="mt-6 inline-block text-xs text-muted-foreground underline-offset-4 hover:underline"
        >
          返回标段台账
        </Link>
      </main>
    </div>
  );
}
