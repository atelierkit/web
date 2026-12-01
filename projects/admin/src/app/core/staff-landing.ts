/**
 * 员工端的角色落地策略
 *
 * 注 1：admin 应用同时承载「运维/教辅管理」与「家长」两类账号，老师端等班级模型成熟后再独立成应用。
 * 两个角色共用一套路由与组件，靠 ACL 过滤菜单；落地页按角色区分 —— 管理员进仪表板，
 * 家长直接进「我的孩子」（家长的日常诉求就是看孩子的进度，不是看服务器）。
 *
 * 注 2：这里只管**本应用内**的地址，所以留在应用侧而不是 `libs/core`：
 * `/home`、`/children`、`/stats` 是应用的路由知识，下沉到库会让库反向依赖应用。
 */

/** 管理员仪表板 */
export const STAFF_HOME = '/home';
/** 家长落地页 */
export const STAFF_CHILDREN = '/children';
/** 其他非管理员（如学生误入员工端）的只读落地页 */
export const STAFF_STATS = '/stats';

/**
 * 登录后应落地的地址
 *
 * @param roles 当前账号角色
 * @returns 路由地址
 */
export function landingUrlOf(roles: string[]): string {
  if (roles.includes('admin')) {
    return STAFF_HOME;
  }
  return roles.includes('parent') ? STAFF_CHILDREN : STAFF_STATS;
}

/**
 * 是否可进入管理员区域（仪表板、访问控制、云服务、管理员、行情数据、学生档案）
 *
 * @param roles 当前账号角色
 * @returns 是否放行
 */
export function canEnterAdminArea(roles: string[]): boolean {
  return roles.includes('admin');
}
