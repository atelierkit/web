import { InjectionToken } from '@angular/core';

/**
 * 令牌自动续期的配置
 *
 * 注：这两项原本直接读 `environment.api`，但 `libs/core` 不能依赖任何应用的环境文件
 * （`@env/*` 只存在于 app 侧），故改为注入 —— 由各应用在自己的 `app.config.ts` 里按
 * 自身的 `environment` 提供实际值，库只保留一份「开启 + auth-refresh」的默认值。
 */
export interface RefreshTokenOptions {
  /** 是否在 401 时自动续期 */
  enabled: boolean;
  /**
   * 续期方式
   *
   * - `auth-refresh`：`@delon/auth` 的 `provideBindAuthRefresh` 已在拦截器链上接管续期，
   *   默认拦截器不再插手中（默认值）
   * - `re-request`：由默认拦截器自己续期并重放原请求
   */
  type: 'auth-refresh' | 're-request';
}

/** `RefreshTokenOptions` 的默认值 */
export const REFRESH_TOKEN_OPTIONS_DEFAULT: RefreshTokenOptions = {
  enabled: true,
  type: 'auth-refresh',
};

/** 令牌续期配置的注入令牌 */
export const REFRESH_TOKEN_OPTIONS = new InjectionToken<RefreshTokenOptions>(
  'REFRESH_TOKEN_OPTIONS',
  {
    providedIn: 'root',
    factory: () => REFRESH_TOKEN_OPTIONS_DEFAULT,
  },
);
