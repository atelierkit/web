import { Routes } from '@angular/router';
import { SECURITY_SUGGEST_FETCH } from '@shared';

import { DataBrowserComponent } from './browser/browser.component';
import { DataDashboardComponent } from './dashboard/dashboard.component';
import { DataService } from './data.service';
import { DataSyncComponent } from './sync/sync.component';

/**
 * 行情数据路由
 *
 * 注 1：`/data` 重定向到仪表板（默认落地页），菜单上仪表板仍排「行情数据」组第一
 * 注 2：证券联想输入框在 `shared/json-schema` 下，取数入口由本文件注入（shared 不能反向依赖本目录的服务），
 * 只在需要它的 `browser` 路由上提供 —— 联想框若用在别处会因缺令牌注入失败，这比静默不联想更容易排查
 */
export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', component: DataDashboardComponent, data: { title: '仪表板' } },
  { path: 'sync', component: DataSyncComponent, data: { title: '数据同步' } },
  {
    path: 'browser',
    component: DataBrowserComponent,
    data: { title: '数据浏览' },
    providers: [
      {
        provide: SECURITY_SUGGEST_FETCH,
        // 注：不能直接把 `srv.suggest` 当函数用 —— 方法依赖 `this`，脱离实例会丢上下文
        useFactory: (srv: DataService) => (keyword: string) => srv.suggest(keyword),
        deps: [DataService],
      },
    ],
  },
];
