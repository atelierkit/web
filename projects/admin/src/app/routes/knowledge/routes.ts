import { Routes } from '@angular/router';

import { KnowledgeListComponent } from './list/list.component';

/**
 * 知识点路由
 *
 * 注：只有列表页 —— 新建与编辑都在弹窗里完成（字段少，跳页反而多一步）。
 */
export const routes: Routes = [
  { path: '', component: KnowledgeListComponent, data: { title: '知识点维护' } },
];
