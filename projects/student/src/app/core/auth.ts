import { api } from './api';
import { clearToken, saveToken } from './token';

/** 登录返回的令牌信息 */
export interface LoginResult {
  /** 用户ID */
  id: number;
  /** 令牌随机码 */
  code: string;
}

/**
 * 账号密码登录并保存令牌
 *
 * @param username 用户名
 * @param password 密码
 * @throws ApiError 账号密码错误、被锁定等
 */
export async function login(username: string, password: string): Promise<void> {
  const result = await api<LoginResult>('passport/login', {
    method: 'POST',
    anonymous: true,
    body: { username: username.trim(), password },
  });
  saveToken(result.id, result.code);
}

/**
 * 退出登录
 *
 * 注：先尽力通知后端作废令牌，失败也要清本地 —— 否则用户会卡在“点了退出但仍是登录态”。
 */
export async function logout(): Promise<void> {
  try {
    await api('user/logout', { method: 'DELETE' });
  } catch {
    // 忽略：令牌可能已过期，本地清理才是必须的
  } finally {
    clearToken();
  }
}
