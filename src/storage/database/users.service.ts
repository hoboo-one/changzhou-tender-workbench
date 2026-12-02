import { hashPassword, verifyPassword } from '@/lib/password';
import { MIN_PASSWORD_LENGTH } from '@/lib/password-policy';
import { deleteSessionsByUser } from '@/storage/database/sessions.service';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export interface WorkUser {
  id: string;
  username: string;
  displayName: string;
  createdAt: string;
}

interface WorkUserRow {
  id: string;
  username: string;
  display_name: string | null;
  created_at: string;
}

function toUser(row: WorkUserRow): WorkUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name ?? row.username,
    createdAt: row.created_at,
  };
}

const ADMIN_USERNAME = 'admin';

/**
 * 曾经出现在公开页面上的口令。仅用于「识别并退役」这类口令，
 * 任何鉴权逻辑都不会把这里的值当成有效凭据。
 */
const RETIRED_PASSWORDS = ['admin'];

export { MIN_PASSWORD_LENGTH };

/** 从服务端秘密配置读取管理员口令；未配置、过短或仍是退役口令时返回 null */
export function adminPasswordFromEnv(): string | null {
  const raw = process.env.WORKBENCH_ADMIN_PASSWORD;
  if (typeof raw !== 'string') {
    return null;
  }
  const value = raw.trim();
  if (value.length < MIN_PASSWORD_LENGTH || RETIRED_PASSWORDS.includes(value)) {
    return null;
  }
  return value;
}

/** 口令是否仍是曾公开过的旧口令（需要强制轮换） */
export async function isRetiredPassword(storedHash: string): Promise<boolean> {
  for (const candidate of RETIRED_PASSWORDS) {
    if (await verifyPassword(candidate, storedHash)) {
      return true;
    }
  }
  return false;
}

/**
 * 该账号是否必须先改口令才能继续使用：
 * 1. 库里仍是曾公开过的口令；或
 * 2. 服务端已配置新口令，而库里的哈希与配置不一致（配置即事实来源）。
 */
export async function mustRotatePassword(user: WorkUser & { passwordHash: string }): Promise<boolean> {
  const fromEnv = adminPasswordFromEnv();
  if (fromEnv) {
    return !(await verifyPassword(fromEnv, user.passwordHash));
  }
  return isRetiredPassword(user.passwordHash);
}

/**
 * 内置账号初始化 / 口令轮换。
 * - 账号不存在时只使用服务端秘密配置初始化。
 * - 账号存在且已配置新口令时，把哈希对齐到配置，并让该账号的所有旧会话失效。
 */
export async function ensureAdminUser(): Promise<void> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('work_users')
    .select('id, password_hash')
    .eq('username', ADMIN_USERNAME)
    .maybeSingle();

  if (error) {
    throw new Error(`查询内置账号失败: ${error.message}`);
  }

  const fromEnv = adminPasswordFromEnv();

  if (!data) {
    if (!fromEnv) return;
    const passwordHash = await hashPassword(fromEnv);
    const { error: insertError } = await client.from('work_users').insert({
      username: ADMIN_USERNAME,
      password_hash: passwordHash,
      display_name: '工作台管理员',
    });
    if (insertError) {
      throw new Error(`创建内置账号失败: ${insertError.message}`);
    }
    return;
  }

  const row = data as { id: string; password_hash: string };
  if (!fromEnv) {
    return;
  }
  if (await verifyPassword(fromEnv, row.password_hash)) {
    return;
  }

  const { error: updateError } = await client
    .from('work_users')
    .update({ password_hash: await hashPassword(fromEnv) })
    .eq('id', row.id);
  if (updateError) {
    throw new Error(`轮换内置账号口令失败: ${updateError.message}`);
  }
  // 口令变了，旧会话必须一起失效
  await deleteSessionsByUser(row.id);
}

/** 改写指定账号的口令，并让其名下的其他会话失效 */
export async function updateUserPassword(userId: string, plain: string): Promise<void> {
  if (plain.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`口令至少 ${MIN_PASSWORD_LENGTH} 位`);
  }
  const client = getSupabaseClient();
  const { error } = await client
    .from('work_users')
    .update({ password_hash: await hashPassword(plain) })
    .eq('id', userId);
  if (error) {
    throw new Error(`更新口令失败: ${error.message}`);
  }
  await deleteSessionsByUser(userId);
}

export async function findUserByUsername(
  username: string,
): Promise<(WorkUser & { passwordHash: string }) | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('work_users')
    .select('id, username, display_name, created_at, password_hash')
    .eq('username', username)
    .maybeSingle();

  if (error) {
    throw new Error(`查询账号失败: ${error.message}`);
  }
  if (!data) {
    return null;
  }
  const row = data as WorkUserRow & { password_hash: string };
  return { ...toUser(row), passwordHash: row.password_hash };
}

export async function findUserById(id: string): Promise<WorkUser | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('work_users')
    .select('id, username, display_name, created_at')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(`查询账号失败: ${error.message}`);
  }
  return data ? toUser(data as WorkUserRow) : null;
}

/** 会话校验时顺带取出口令哈希，用于判断是否需要强制改密 */
export async function findCredentialById(
  id: string,
): Promise<(WorkUser & { passwordHash: string }) | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('work_users')
    .select('id, username, display_name, created_at, password_hash')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(`查询账号失败: ${error.message}`);
  }
  if (!data) {
    return null;
  }
  const row = data as WorkUserRow & { password_hash: string };
  return { ...toUser(row), passwordHash: row.password_hash };
}
