import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/request-origin';
import { getCurrentUser } from '@/lib/auth';
import { collectByKeyword } from '@/lib/collect';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * 按事实补搜：库内结果不足时，直接联网检索常州招投标公告，
 * 命中的新条目当场归档入库，返回结果供页面即时展示。
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: '请求来源不受信任' }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { q?: unknown } | null;
  const keyword = typeof body?.q === 'string' ? body.q.trim() : '';
  if (keyword.length < 2) {
    return NextResponse.json({ error: '检索词至少 2 个字' }, { status: 400 });
  }
  if (keyword.length > 200) {
    return NextResponse.json({ error: '检索词不能超过 200 个字' }, { status: 400 });
  }

  try {
    const result = await collectByKeyword(`${keyword} 常州 招标 公告`, 20);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: `联网检索失败：${error instanceof Error ? error.message : '未知错误'}` },
      { status: 502 },
    );
  }
}
