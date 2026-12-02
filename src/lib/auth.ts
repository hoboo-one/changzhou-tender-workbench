import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { findUserIdByToken, SESSION_COOKIE } from '@/storage/database/sessions.service';
import {
  findUserById,
  findCredentialById,
  isRetiredPassword,
  mustRotatePassword,
  type WorkUser,
} from '@/storage/database/users.service';

/** 读取当前登录用户；未登录或会话过期返回 null */
export async function getCurrentUser(): Promise<WorkUser | null> {
  const state = await getAuthState();
  return state.mustChangePassword ? null : state.user;
}

export interface AuthState {
  user: WorkUser | null;
  /** 口令仍是已退役的旧口令，或与服务端配置不一致时必须先改密 */
  mustChangePassword: boolean;
}

/**
 * 会话 + 口令状态的统一入口。
 * 口令轮换后旧会话会从库里删除，因此这里再判一次改密状态，
 * 避免「已公开口令」在轮换前继续被当作正常可用凭据。
 */
export async function getAuthState(): Promise<AuthState> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return { user: null, mustChangePassword: false };
  }
  const userId = await findUserIdByToken(token);
  if (!userId) {
    return { user: null, mustChangePassword: false };
  }
  const credential = await findCredentialById(userId);
  if (!credential || await isRetiredPassword(credential.passwordHash)) {
    return { user: null, mustChangePassword: false };
  }
  const rotate = await mustRotatePassword(credential);
  if (rotate) {
    const user = await findUserById(userId);
    return { user, mustChangePassword: true };
  }
  return {
    user: {
      id: credential.id,
      username: credential.username,
      displayName: credential.displayName,
      createdAt: credential.createdAt,
    },
    mustChangePassword: false,
  };
}

/**
 * 页面级守卫：未登录跳登录页；口令待轮换时先跳改密页，
 * 保证「已公开口令」无法继续使用台账、采集与核验功能。
 */
export async function requireUser(nextPath = '/'): Promise<AuthState> {
  const state = await getAuthState();
  if (!state.user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (state.mustChangePassword) {
    redirect(`/account/password?next=${encodeURIComponent(nextPath)}`);
  }
  return state;
}
