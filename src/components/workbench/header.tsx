import Link from 'next/link';
import { LogoutButton } from '@/components/workbench/actions';

const NAV = [
  { href: '/', label: '标段台账' },
  { href: '/sync', label: '采集状态' },
];

export function WorkbenchHeader({
  active,
  displayName,
}: {
  active: 'projects' | 'sync' | 'account';
  displayName: string;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-[2px]">
      <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-sm border border-primary/40 font-mono text-xs text-primary">
            常
          </span>
          <span className="hidden font-serif text-[15px] tracking-tight sm:inline">
            常州房地产招投标工作台
          </span>
          <span className="font-serif text-[15px] tracking-tight sm:hidden">招投标台账</span>
        </Link>

        <nav className="flex items-center gap-1 text-sm">
          {NAV.map((item) => {
            const isActive = (active === 'projects' && item.href === '/') || (active === 'sync' && item.href === '/sync');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-2.5 py-1.5 transition-colors ${
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <Link
            href="/account/password"
            className={`hidden rounded-md px-2 py-1 font-mono text-xs transition-colors sm:inline ${
              active === 'account'
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
            title="修改登录口令"
          >
            {displayName}
          </Link>
          <span className="font-mono text-xs text-muted-foreground sm:hidden">{displayName}</span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
