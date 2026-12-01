/**
 * 学生端环境配置（开发）
 *
 * 注：与 `projects/admin` 的 environments 是**两套**，互不影响。
 * `apiBaseUrl` 待接入后端时使用（M5），现在仅占位。
 */
export const environment = {
  production: false,
  /** 后端接口前缀；部署到 `/s/` 时走同域反向代理，故用相对路径 */
  apiBaseUrl: '/api',
};
