import { Routes } from '@angular/router';
import { setupGuard, startPageGuard } from '@core';
import { authSimpleCanActivate, authSimpleCanActivateChild } from '@delon/auth';

import { adminAreaGuard } from '../core';
import { LayoutBasic } from '../layout';
import { HomeComponent } from './home/home.component';

export const routes: Routes = [
  {
    path: '',
    component: LayoutBasic,
    // 注：初始化守卫必须排在最前 —— 未初始化时任何入口都要先被送去创建管理员
    canActivate: [setupGuard, startPageGuard, authSimpleCanActivate],
    canActivateChild: [authSimpleCanActivateChild],
    data: {},
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      {
        path: 'home',
        component: HomeComponent,
        canActivate: [adminAreaGuard],
        data: { title: '首页' },
      },
      // 账号管理（基本资料 / 更换邮箱 / 登录有效期），注：不需要管理员角色，任何登录用户都能改自己的资料
      {
        path: 'user',
        data: { title: '账号管理' },
        loadChildren: () => import('./user/routes').then((m) => m.routes),
      },
      // 访问控制（用户 / 角色 / 令牌），注：页面挂在主布局下，导航走侧边菜单
      {
        path: 'auth',
        canActivate: [adminAreaGuard],
        data: { title: '访问控制' },
        loadChildren: () => import('./auth/routes').then((m) => m.routes),
      },
      // 云服务（密钥管理 / KONG 网关站点），注：页面挂在主布局下，导航走侧边菜单
      {
        path: 'cloud',
        canActivate: [adminAreaGuard],
        data: { title: '云服务' },
        loadChildren: () => import('./cloud/routes').then((m) => m.routes),
      },
      // 管理员（配置管理 / 操作日志 / 请求日志），注：接口一律按 @Allow('admin') 校验
      {
        path: 'admin',
        canActivate: [adminAreaGuard],
        data: { title: '管理员' },
        loadChildren: () => import('./admin/routes').then((m) => m.routes),
      },
      // 行情数据（仪表板 / 数据同步 / 数据浏览），注：仪表板是默认落地页，菜单排组第一
      {
        path: 'data',
        canActivate: [adminAreaGuard],
        data: { title: '行情数据' },
        loadChildren: () => import('./data/routes').then((m) => m.routes),
      },
      // 腾讯云（证书 / 域名 / 轻量服务器），注：入口是密钥列表里「服务商为腾讯云」那条的「管理」，
      // 不带密钥ID时无法渲染，故不放侧边菜单
      {
        path: 'tencent',
        data: { title: '腾讯云' },
        loadChildren: () => import('./tencent/routes').then((m) => m.routes),
      },
      // 阿里云（证书 / 订单 / 联系人），注：与腾讯云同一个入口范式，不放侧边菜单
      {
        path: 'aliyun',
        data: { title: '阿里云' },
        loadChildren: () => import('./aliyun/routes').then((m) => m.routes),
      },
      // 我的孩子（家长落地页），注：数据由后端 scopeOf 过滤，管理员也能打开
      {
        path: 'children',
        data: { title: '我的孩子' },
        loadChildren: () => import('./children/routes').then((m) => m.routes),
      },
      // 学生档案（列表 + 登录账号绑定），注：绑定接口仅 admin，候选账号也来自 admin 接口
      {
        path: 'students',
        canActivate: [adminAreaGuard],
        data: { title: '学生档案' },
        loadChildren: () => import('./student/routes').then((m) => m.routes),
      },
      // 学习统计（掌握率 / 复习量 / 知识点分布），注：后端按 scopeOf 过滤，家长只看得到孩子
      {
        path: 'stats',
        data: { title: '学习统计' },
        loadChildren: () => import('./stats/routes').then((m) => m.routes),
      },
      // 错题（列表 / 详情），注：权限由后端 scopeOf() 过滤，家长只看得到自己名下的孩子
      {
        path: 'wrong-questions',
        data: { title: '错题' },
        loadChildren: () => import('./wrong-question/routes').then((m) => m.routes),
      },
      // 知识点（扁平共享词表），注：只有列表页，新建 / 编辑都在弹窗里
      {
        path: 'knowledge',
        data: { title: '知识点' },
        loadChildren: () => import('./knowledge/routes').then((m) => m.routes),
      },
    ],
  },
  // passport
  {
    path: '',
    canActivate: [setupGuard],
    loadChildren: () => import('./passport/routes').then((m) => m.routes),
  },
  {
    path: 'exception',
    canActivate: [setupGuard],
    loadChildren: () => import('./exception/routes').then((m) => m.routes),
  },
  { path: '**', redirectTo: 'exception/404' },
];
