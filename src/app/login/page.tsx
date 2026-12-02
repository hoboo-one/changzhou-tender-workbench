import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { LoginForm } from '@/components/auth/login-form';
import { safeReturnPath } from '@/lib/request-origin';

export const dynamic = 'force-dynamic';

const loginErrors = new Map([
  ['origin', '请求来源不受信任'],
  ['input', '请输入账号和密码'],
  ['credentials', '账号或密码不正确'],
  ['retired', '旧口令已退役，请由管理员在服务端配置新口令'],
  ['unavailable', '登录服务暂时不可用，请稍后重试'],
]);

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;
  const next = safeReturnPath(params.next);

  if (user) {
    redirect(next);
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-primary p-12 text-primary-foreground lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-sm border border-primary-foreground/40 font-mono text-sm">
            常
          </span>
          <span className="font-serif text-lg tracking-wide">常州房地产招投标工作台</span>
        </div>

        <div className="max-w-md space-y-6">
          <p className="font-serif text-3xl leading-snug">
            一个标段一条台账，
            <br />
            公告、变更、资料都在同一处。
          </p>
          <p className="text-sm leading-relaxed text-primary-foreground/70">
            覆盖房建、装修、配套工程、物业、土地出让五类。
            每条记录均指向原始公告页面，关键字段可回查原文。
          </p>
        </div>

        <dl className="grid grid-cols-3 gap-6 border-t border-primary-foreground/20 pt-6 font-mono text-xs">
          <div>
            <dt className="text-primary-foreground/60">覆盖范围</dt>
            <dd className="mt-1 text-sm">常州全市</dd>
          </div>
          <div>
            <dt className="text-primary-foreground/60">业务品类</dt>
            <dd className="mt-1 text-sm">5 类</dd>
          </div>
          <div>
            <dt className="text-primary-foreground/60">数据来源</dt>
            <dd className="mt-1 text-sm">公共资源交易</dd>
          </div>
        </dl>
      </section>

      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-sm border border-primary/40 font-mono text-sm text-primary">
              常
            </span>
            <h1 className="font-serif text-xl">常州房地产招投标工作台</h1>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-serif text-2xl tracking-tight">登录</h2>
            <p className="text-sm text-muted-foreground">工作台仅对内部员工开放。</p>
          </div>

          <LoginForm next={next} initialError={loginErrors.get(params.error ?? '') ?? ''} />
        </div>
      </section>
    </main>
  );
}
