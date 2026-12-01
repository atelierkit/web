import { Routes } from '@angular/router';

import { StudentListComponent } from './list/list.component';

/**
 * 学生档案路由
 *
 * 注：只有列表页 —— 绑定 / 解绑都在弹窗里完成；建档、编辑与统计在 M5 补齐。
 */
export const routes: Routes = [
  { path: '', component: StudentListComponent, data: { title: '学生档案' } },
];
