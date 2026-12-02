/**
 * 登录用户名的规则与归一化
 *
 * 注 1：与后端 `USERNAME_RE` / `UserService.checkUsername` 一致 —— 3-20 位字母、数字、
 * 下划线或短横线；后端入库前统一 `trim` + 转小写，所以前端允许输入大写，提交时归一化。
 * 注 2：登录名可以改（管理员在用户管理改、用户自己在个人资料改），改名的唯一硬约束是
 * 「不与其他账号重复」—— 那条只能由后端判定，前端只做格式预校验。
 */

/** 用户名最小长度 */
export const USERNAME_MIN = 3;

/** 用户名最大长度 */
export const USERNAME_MAX = 20;

/** 用户名规则，注：允许大写输入，归一化在后端与 `normalizeUsername` 里做 */
export const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/;

/**
 * 归一化用户名
 *
 * @param value 原始输入
 * @returns 去首尾空格并转小写后的用户名
 */
export function normalizeUsername(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/**
 * 用户名格式校验
 *
 * @param value 原始输入
 * @returns 错误文案，通过时返回 null
 */
export function checkUsername(value: string | null | undefined): string | null {
  /** 归一化后的用户名 */
  const name = normalizeUsername(value);
  if (!name) {
    return '请填写登录用户名';
  }
  if (!USERNAME_RE.test(name)) {
    return `登录用户名需为 ${USERNAME_MIN}-${USERNAME_MAX} 位字母、数字、下划线或短横线`;
  }
  return null;
}
