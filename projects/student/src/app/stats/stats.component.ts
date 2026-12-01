import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';

import { dueHint, percentText, percentValue, ringGradient, weakPoints } from './stats.format';
import type { KnowledgeStats, StatsOverview } from './stats.model';
import { ApiError, api } from '../core/api';

/**
 * 我的统计
 *
 * 注 1：数据全部来自 `/stats/*`，学生范围由后端 `scopeOf()` 圈定，前端不传 `studentId`。
 * 注 2：“薄弱知识点”是掌握率最低的几项，不是分数最低的题 —— 学生端只给方向，不给排名焦虑。
 */
@Component({
  selector: 'stu-stats',
  templateUrl: './stats.component.html',
  styleUrl: './stats.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatsComponent implements OnInit {
  private readonly router = inject(Router);

  /** 总览 */
  protected readonly overview = signal<StatsOverview | null>(null);
  /** 知识点分布 */
  protected readonly knowledge = signal<KnowledgeStats | null>(null);
  /** 加载中 */
  protected readonly loading = signal(true);
  /** 错误提示 */
  protected readonly error = signal('');

  /** 掌握率文案 */
  protected readonly masteryText = computed(() => percentText(this.overview()?.masteryRate ?? 0));
  /** 圆环背景 */
  protected readonly ring = computed(() => ringGradient(this.overview()?.masteryRate ?? 0));
  /** 今日提示 */
  protected readonly hint = computed(() => dueHint(this.overview()?.due ?? 0));
  /** 薄弱知识点 */
  protected readonly weak = computed(() => weakPoints(this.knowledge()?.data ?? [], 5));

  /** 页面初始化 */
  ngOnInit(): void {
    void this.load();
  }

  /** 去复习 */
  protected openReview(): void {
    void this.router.navigateByUrl('/review');
  }

  /** 返回首页 */
  protected back(): void {
    void this.router.navigateByUrl('/');
  }

  /** 重新加载 */
  protected async reload(): Promise<void> {
    this.error.set('');
    await this.load();
  }

  /**
   * 掌握率对应的进度条宽度
   *
   * @param rate 0–1
   * @returns CSS 宽度
   */
  protected barWidth(rate: number): string {
    return `${percentValue(rate)}%`;
  }

  /**
   * 比例转百分比文案
   *
   * @param rate 0–1
   * @returns 百分比文案
   */
  protected percent(rate: number): string {
    return percentText(rate);
  }

  /** 加载统计 */
  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [overview, knowledge] = await Promise.all([
        api<StatsOverview>('stats/overview?days=7'),
        api<KnowledgeStats>('stats/knowledge'),
      ]);
      this.overview.set(overview);
      this.knowledge.set(knowledge);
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
}
