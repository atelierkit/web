import { Routes } from '@angular/router';

import { WrongQuestionDetailComponent } from './detail/detail.component';
import { WrongQuestionListComponent } from './list/list.component';

/**
 * 错题路由
 *
 * 注 1：URL 用复数 `wrong-questions`（方案 §7.1 的 `/wrong-questions`），后端接口是单数
 * `wrong-question` —— 前端按"一个集合"命名，后端按"一个域"命名，两边各自一致。
 * 注 2：`list` 必须排在 `:id` 之前，否则 `/wrong-questions/list` 会被当成 id=list。
 */
export const routes: Routes = [
  { path: '', redirectTo: 'list', pathMatch: 'full' },
  { path: 'list', component: WrongQuestionListComponent, data: { title: '错题列表' } },
  { path: ':id', component: WrongQuestionDetailComponent, data: { title: '错题详情' } },
];
