import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';

import { routes } from './routes';

/**
 * 学生端应用配置
 *
 * 注 1：与 `projects/admin` 共用同一套 Angular 版本与 zoneless 模式，但**不共用提供者** ——
 * 学生端没有 ACL、没有 ng-alain 的启动服务，也没有后台拦截器链。
 * 注 2：`HttpClient` 与鉴权拦截器待接入后端时再加（见方案 M5），现在加了也无消费方。
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
      withViewTransitions(),
    ),
  ],
};
