import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/request-origin';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, deleteSession } from '@/storage/database/sessions.service';

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: '请求来源不受信任' }, { status: 403 });
  }

  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await deleteSession(token);
    store.delete(SESSION_COOKIE);
  }
  return NextResponse.json({ success: true });
}
