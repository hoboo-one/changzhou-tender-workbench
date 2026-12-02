import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/request-origin';
import { cookies } from 'next/headers';
import { verifyPassword } from '@/lib/password';
import { getAuthState } from '@/lib/auth';
import {
  createSession,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/storage/database/sessions.service';
import {
  findCredentialById,
  MIN_PASSWORD_LENGTH,
  updateUserPassword,
} from '@/storage/database/users.service';

/**
 * 修改登录口令。
 * 改完立即清空该账号名下全部旧会话，再为当前浏览器重新发一个，
 * 避免公开过的旧口令对应的会话继续可用。
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: '请求来源不受信任' }, { status: 403 });
  }

  const state = await getAuthState();
  if (!state.user) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const body = payload as { currentPassword?: unknown; newPassword?: unknown } | null;
  const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword || !newPassword || currentPassword.length > 512 || newPassword.length > 512) {
    return NextResponse.json({ error: '请填写当前口令与新口令' }, { status: 400 });
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { error: `新口令至少 ${MIN_PASSWORD_LENGTH} 位` },
      { status: 400 },
    );
  }
  if (newPassword === currentPassword) {
    return NextResponse.json({ error: '新口令不能与当前口令相同' }, { status: 400 });
  }

  const credential = await findCredentialById(state.user.id);
  if (!credential) {
    return NextResponse.json({ error: '账号不存在' }, { status: 404 });
  }
  if (!(await verifyPassword(currentPassword, credential.passwordHash))) {
    return NextResponse.json({ error: '当前口令不正确' }, { status: 401 });
  }

  await updateUserPassword(state.user.id, newPassword);

  const session = await createSession(state.user.id);
  const store = await cookies();
  store.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));

  return NextResponse.json({ success: true });
}
