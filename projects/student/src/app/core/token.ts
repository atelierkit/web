/**
 * 学生端令牌的本地存取
 *
 * 注 1：令牌格式是 `<用户ID>:<随机码>`，后端按 `token` 请求头读取（不是 Bearer）。
 * 注 2：键名带 `student` 前缀，与 admin 应用分开 —— 两个应用同域部署（`/` 与 `/s/`）时
 * 共用 localStorage，键名相同会互相覆盖登录态。
 */
const TOKEN_KEY = 'teach-student-token';

/**
 * 读取令牌
 *
 * @returns 令牌字符串，未登录时为 null
 */
export function tokenOf(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

/**
 * 保存令牌
 *
 * @param id 用户ID
 * @param code 令牌随机码
 */
export function saveToken(id: number, code: string): void {
  localStorage.setItem(TOKEN_KEY, `${id}:${code}`);
}

/** 清除令牌 */
export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}
