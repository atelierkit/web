import { Routes } from '@angular/router';

import { authGuard } from './core/guard';
import { HomeComponent } from './home/home.component';
import { LoginComponent } from './login/login.component';

/**
 * 学生端路由
 *
 * 注：学生端是独立应用、独立域名，页面挂在根路径 `/`（`baseHref` 见 `angular.json`），
 * 路由本身不要再写 `/s`，否则部署到别的前缀时要改两处。
 */
export const routes: Routes = [
  { path: 'login', component: LoginComponent, data: { title: '登录' } },
  {
    path: '',
    component: HomeComponent,
    canActivate: [authGuard],
    data: { title: '我的学习' },
  },
  {
    path: 'wrong-questions',
    loadComponent: () =>
      import('./wrong-question/wrong-question.component').then((m) => m.WrongQuestionComponent),
    canActivate: [authGuard],
    data: { title: '我的错题' },
  },
  {
    path: 'wrong-questions/:id',
    // 注：解析正文较重（含 KaTeX），单独切一个 chunk，列表页不背这份体积
    loadComponent: () =>
      import('./wrong-question/detail/detail.component').then(
        (m) => m.WrongQuestionDetailComponent,
      ),
    canActivate: [authGuard],
    data: { title: '错题详情' },
  },
  {
    path: 'stats',
    loadComponent: () => import('./stats/stats.component').then((m) => m.StatsComponent),
    canActivate: [authGuard],
    data: { title: '我的统计' },
  },
  {
    path: 'review',
    // 注：懒加载 —— 复习页含键盘与卡片逻辑，首屏（首页）不需要它
    loadComponent: () => import('./review/review.component').then((m) => m.ReviewComponent),
    canActivate: [authGuard],
    data: { title: '今日复习' },
  },
  {
    path: 'device',
    // 注：只有学生本人能进 —— 自助签发 Key 需要账号绑定了学生档案
    loadComponent: () => import('./device/device.component').then((m) => m.DeviceComponent),
    canActivate: [authGuard],
    data: { title: '我的设备' },
  },
  { path: '**', redirectTo: '' },
];
