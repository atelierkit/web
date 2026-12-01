import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { tokenOf } from './token';

/**
 * 登录守卫
 *
 * 注：只看本地有没有令牌，不预请求校验 —— 令牌是否有效由第一个接口的 401 决定，
 * 守卫里多发一次请求会让首屏白屏时间翻倍。
 */
export const authGuard: CanActivateFn = () => {
  if (tokenOf()) {
    return true;
  }
  return inject(Router).createUrlTree(['/login']);
};
