import { Routes } from '@angular/router';

import { ChildrenComponent } from './children.component';

/**
 * 我的孩子路由
 *
 * 注：家长落地页；管理员菜单里不出现，但直接访问也能用（看到的是全部学生）。
 */
export const routes: Routes = [
  { path: '', component: ChildrenComponent, data: { title: '我的孩子' } },
];
