import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiError, api } from '../core/api';
import { logout } from '../core/auth';
import type { ReviewSummary } from '../core/models';

/**
 * 学生端首页
 *
 * 注：只做三件事 —— 显示今日待复习数、进入复习、退出登录。
 * “我的错题 / 我的统计”仍留占位（M5），但不给假按钮：`ready=false` 的卡片明确标注。
 *
 * ⚠️ 预留约定（见方案 §7.3(0)）：
 * 1. 容器用 `max-width`，不要写死像素宽度；
 * 2. 入口做成显式按钮/卡片，不依赖 hover 才可见；
 * 3. 可点区域 ≥ 40px，为手机端预留。
 */
@Component({
  selector: 'stu-home',
  templateUrl: './home.component.html',
  styleUrl: './home.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
})
export class HomeComponent implements OnInit {
  private readonly router = inject(Router);

  /** 复习概览 */
  protected readonly summary = signal<ReviewSummary | null>(null);
  /** 加载中 */
  protected readonly loading = signal(true);
  /** 错误提示 */
  protected readonly error = signal('');
  /** 占位入口 */
  protected readonly entries = [
    {
      text: '我的错题',
      desc: '按状态与知识点筛选',
      ready: true,
      link: '/wrong-questions',
    },
    {
      text: '我的统计',
      desc: '掌握率与薄弱知识点',
      ready: true,
      link: '/stats',
    },
    {
      text: '我的设备',
      desc: '给电脑授权，用它录错题',
      ready: true,
      link: '/device',
    },
  ];

  /** 加载概览 */
  async ngOnInit(): Promise<void> {
    try {
      this.summary.set(await api<ReviewSummary>('review/summary'));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await this.router.navigateByUrl('/login');
        return;
      }
      this.error.set(error instanceof Error ? error.message : '加载失败，请稍后重试');
    } finally {
      this.loading.set(false);
    }
  }

  /** 进入复习 */
  protected openReview(): void {
    void this.router.navigateByUrl('/review');
  }

  /** 退出登录 */
  protected async signOut(): Promise<void> {
    await logout();
    await this.router.navigateByUrl('/login');
  }
}
