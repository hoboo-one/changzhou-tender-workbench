import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/request-origin';
import { getCurrentUser } from '@/lib/auth';
import { getCollectJobState, startCollectInBackground } from '@/lib/collect';
import { listSyncRuns } from '@/storage/database/projects.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }

  const [runs, job] = await Promise.all([listSyncRuns(10), Promise.resolve(getCollectJobState())]);
  return NextResponse.json({ job, runs });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: '请求来源不受信任' }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }

  const outcome = startCollectInBackground('manual');
  if (!outcome.started) {
    return NextResponse.json({ started: false, message: outcome.reason }, { status: 202 });
  }

  return NextResponse.json({
    started: true,
    message: '采集已在后台启动，完成后状态自动刷新',
  });
}
