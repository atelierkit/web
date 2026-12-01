import { TestBed } from '@angular/core/testing';
import { GuardResult, provideRouter, UrlTree } from '@angular/router';
import { ACLService } from '@delon/acl';
import { describe, expect, it } from 'vitest';

import { adminAreaGuard } from './admin-area.guard';

/**
 * 以指定角色执行守卫
 *
 * @param roles 角色
 * @returns 守卫结果
 */
function runWith(roles: string[]): GuardResult {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: ACLService, useValue: { data: { roles } } }],
  });
  // 注：守卫本体是同步返回，`CanActivateFn` 的类型是 MaybeAsync，这里断言成同步结果
  return TestBed.runInInjectionContext(() =>
    adminAreaGuard({} as never, { url: '/home' } as never),
  ) as GuardResult;
}

describe('adminAreaGuard', () => {
  it('管理员放行', () => {
    expect(runWith(['admin'])).toBe(true);
  });

  it('家长被送回「我的孩子」（不踢回登录页，账号仍然有效）', () => {
    const result = runWith(['parent']);

    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/children');
  });

  it('角色为空时同样不放行，落到只读的学习统计', () => {
    const result = runWith([]);

    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/stats');
  });
});
