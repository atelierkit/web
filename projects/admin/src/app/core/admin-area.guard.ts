import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ACLService } from '@delon/acl';

import { canEnterAdminArea, landingUrlOf } from './staff-landing';

/**
 * 管理员区域守卫
 *
 * 注 1：菜单 ACL 只隐藏入口，防不了手输 URL；仪表板、访问控制、云服务、配置与日志、行情数据、
 * 学生档案这些页面会直接调 admin 专属接口，让家长进去只会看到一串 403。
 * 注 2：不放行时按角色送回**自己的**落地页，而不是踢回登录页 —— 账号是有效的。
 * 家长回「我的孩子」而不是「学习统计」，这样手输 `/` 或 `/home` 的家长也能落到日常视图；
 * 其余角色（空角色、学生误入）落到只读的学习统计。
 *
 * @returns 是否放行；不放行时返回重定向指令
 */
export const adminAreaGuard: CanActivateFn = () => {
  const acl = inject(ACLService);
  const router = inject(Router);
  /** 当前角色 */
  const roles = acl.data.roles ?? [];
  return canEnterAdminArea(roles) ? true : router.createUrlTree([landingUrlOf(roles)]);
};
