// 平台层：跨应用复用的基础设施（网络拦截器、鉴权、站点信息、守卫）。
// 依赖方向：libs/shared ← libs/core ← projects/*；本库不得引用 `@env`，也不得引用任何应用。

// 站点与地址
export * from './api-origin';
export * from './site/site.format';
export * from './site/site.service';

// 网络层
export * from './net/default.interceptor';
export * from './net/device';
export * from './net/helper';
export { provideBindAuthRefresh } from './net/refresh-token';
export * from './net/refresh-token-options';

// 鉴权
export * from './passport/passport.service';
export * from './passport/setup.guard';

// 路由守卫
export * from './start-page.guard';
