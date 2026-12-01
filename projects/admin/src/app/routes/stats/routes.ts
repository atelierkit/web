import { Routes } from '@angular/router';

import { StatsComponent } from './stats.component';

/**
 * 学习统计路由
 *
 * 注：页面本身按 `scopeOf()` 取数；家长也能看，但只看得到名下孩子。
 */
export const routes: Routes = [
  { path: '', component: StatsComponent, data: { title: '学习统计' } },
];
