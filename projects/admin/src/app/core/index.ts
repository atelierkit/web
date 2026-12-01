// 应用级 core：只保留与「本应用的菜单与启动流程」绑定的部分。
// 平台能力（网络、鉴权、站点、路由守卫）已下沉到 `libs/core`，用 `@core` 引用。
export * from './startup/startup.service';
