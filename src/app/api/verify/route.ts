import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/request-origin';
import { getCurrentUser } from '@/lib/auth';
import { verifyAndPersist } from '@/lib/collect';

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: '请求来源不受信任' }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const body = payload as { id?: unknown } | null;
  const id = typeof body?.id === 'string' ? body.id.trim() : '';
  if (!id) {
    return NextResponse.json({ error: '缺少标段编号' }, { status: 400 });
  }

  const result = await verifyAndPersist(id);
  if (!result) {
    return NextResponse.json({ error: '标段不存在' }, { status: 404 });
  }

  return NextResponse.json(result);
}
