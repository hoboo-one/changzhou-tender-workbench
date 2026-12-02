import { createHash, randomBytes } from 'node:crypto';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const SESSION_COOKIE = 'cz_tender_session';
const SESSION_DAYS = 7;

function sessionDigest(token: string): string {
  return `sha256:${createHash('sha256').update(token).digest('hex')}`;
}

export interface SessionRecord {
  userId: string;
  token: string;
  expiresAt: string;
}

export async function createSession(userId: string): Promise<SessionRecord> {
  const client = getSupabaseClient();
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await client.from('work_sessions').insert({
    user_id: userId,
    token: sessionDigest(token),
    expires_at: expiresAt,
  });
  if (error) {
    throw new Error(`创建会话失败: ${error.message}`);
  }
  return { userId, token, expiresAt };
}

export async function findUserIdByToken(token: string): Promise<string | null> {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('work_sessions')
    .select('user_id, expires_at')
    .eq('token', sessionDigest(token))
    .maybeSingle();

  if (error) {
    throw new Error(`查询会话失败: ${error.message}`);
  }
  if (!data) {
    return null;
  }
  const row = data as { user_id: string; expires_at: string };
  const expiresAt = Date.parse(row.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    return null;
  }
  return row.user_id;
}

export async function deleteSession(token: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('work_sessions').delete().eq('token', sessionDigest(token));
  if (error) {
    throw new Error(`删除会话失败: ${error.message}`);
  }
}

/** 让某个账号名下的全部会话失效（口令轮换、强制改密后使用） */
export async function deleteSessionsByUser(userId: string): Promise<number> {
  const client = getSupabaseClient();
  const { error, count } = await client
    .from('work_sessions')
    .delete({ count: 'exact' })
    .eq('user_id', userId);
  if (error) {
    throw new Error(`清理会话失败: ${error.message}`);
  }
  return count ?? 0;
}

export function sessionCookieOptions(expiresAt: string) {
  return {
    httpOnly: true,
    // 预览页面常以内嵌 iframe 打开，需要 SameSite=None + Secure 才能带上会话 cookie
    sameSite: 'none' as const,
    secure: true,
    path: '/',
    expires: new Date(expiresAt),
  };
}
