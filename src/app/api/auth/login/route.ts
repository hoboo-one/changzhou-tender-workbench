import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { isSameOriginRequest, safeReturnPath } from '@/lib/request-origin';
import { verifyPassword } from '@/lib/password';
import { createSession, SESSION_COOKIE, sessionCookieOptions } from '@/storage/database/sessions.service';
import { ensureAdminUser, findUserByUsername, isRetiredPassword } from '@/storage/database/users.service';

export async function POST(request: Request) {
  const fromForm = request.headers.get('content-type')?.split(';')[0] === 'application/x-www-form-urlencoded';
  let next = '/';

  function loginError(error: string, status: number, code: string) {
    if (!fromForm) return NextResponse.json({ error }, { status });
    const query = new URLSearchParams({ error: code });
    if (next !== '/') query.set('next', next);
    return new NextResponse(null, { status: 303, headers: { Location: `/login?${query}` } });
  }

  if (!isSameOriginRequest(request)) {
    return loginError('请求来源不受信任', 403, 'origin');
  }

  let payload: unknown;
  try {
    payload = fromForm ? Object.fromEntries(await request.formData()) : await request.json();
  } catch {
    return loginError('请求格式不正确', 400, 'input');
  }

  const body = payload as { username?: unknown; password?: unknown; next?: unknown } | null;
  if (fromForm) next = safeReturnPath(body?.next);
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!username || !password || username.length > 128 || password.length > 512) {
    return loginError('请输入账号和密码', 400, 'input');
  }

  try {
    await ensureAdminUser();
    const user = await findUserByUsername(username);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return loginError('账号或密码不正确', 401, 'credentials');
    }
    if (await isRetiredPassword(user.passwordHash)) {
      return loginError('旧口令已退役，请由管理员在服务端配置新口令', 401, 'retired');
    }

    const session = await createSession(user.id);
    const store = await cookies();
    store.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));

    if (fromForm) {
      return new NextResponse(null, { status: 303, headers: { Location: next } });
    }
    return NextResponse.json({
      user: { id: user.id, username: user.username, displayName: user.displayName },
    });
  } catch (error) {
    console.error('Workbench sign-in failed', error);
    return loginError('登录服务暂时不可用，请稍后重试', 503, 'unavailable');
  }
}
