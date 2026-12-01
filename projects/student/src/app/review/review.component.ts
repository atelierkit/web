import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';

import {
  answerText,
  causeLabel,
  difficultyText,
  dueText,
  gradeLabel,
  gradeOfKey,
  optionLines,
  progressText,
  studentAnswerText,
  type ReviewGrade,
} from './review.format';
import { ApiError, api } from '../core/api';
import type { ReviewCard } from '../core/models';

/** 队列接口返回形状 */
interface ReviewQueue {
  /** 到期总数 */
  total: number;
  /** 本次取到的题 */
  data: ReviewCard[];
}

/**
 * 复习页（全屏卡片）
 *
 * 交互顺序是刻意设计的：**先看题回忆，再看答案，最后自评** ——
 * 答案在“看答案”之后才展开，避免一眼扫到答案让复习变成“再读一遍”。
 * 键盘：空格看答案、1/2/3 评分、← 返回上一题（方案 §7.3(a)）。
 */
@Component({
  selector: 'stu-review',
  templateUrl: './review.component.html',
  styleUrl: './review.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewComponent implements OnInit {
  private readonly router = inject(Router);

  /** 队列 */
  protected readonly cards = signal<ReviewCard[]>([]);
  /** 当前下标 */
  protected readonly index = signal(0);
  /** 到期总数（含未取回的） */
  protected readonly total = signal(0);
  /** 是否已展开答案 */
  protected readonly revealed = signal(false);
  /** 加载中 */
  protected readonly loading = signal(true);
  /** 提交中，注：防止连点把同一道题提交两次 */
  protected readonly saving = signal(false);
  /** 错误提示 */
  protected readonly error = signal('');
  /** 是否已复习完当前队列 */
  protected readonly done = signal(false);
  /** 页面打开时刻，注：到期文案按它计算，避免模板里反复取 Date.now() 导致变更检测抖动 */
  protected readonly now = Date.now();

  /** 当前卡片 */
  protected readonly current = computed(() => this.cards()[this.index()] ?? null);
  /** 进度文案 */
  protected readonly progress = computed(() => progressText(this.index(), this.total()));

  /** 加载队列 */
  async ngOnInit(): Promise<void> {
    await this.load();
  }

  /** 键盘操作 */
  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if (this.saving() || this.loading() || this.done()) {
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      this.reveal();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.back();
      return;
    }
    const grade = gradeOfKey(event.key);
    if (grade && this.revealed()) {
      event.preventDefault();
      void this.grade(grade);
    }
  }

  /** 展开答案 */
  protected reveal(): void {
    if (this.current()) {
      this.revealed.set(true);
    }
  }

  /** 回到上一题 */
  protected back(): void {
    if (this.index() <= 0) {
      return;
    }
    this.index.update((value) => value - 1);
    this.revealed.set(false);
  }

  /**
   * 提交评分
   *
   * @param grade 评分
   */
  protected async grade(grade: ReviewGrade): Promise<void> {
    const card = this.current();
    if (!card || this.saving() || !this.revealed()) {
      return;
    }
    this.saving.set(true);
    this.error.set('');
    try {
      await api<ReviewCard>(`review/${card.id}/result`, {
        method: 'POST',
        body: { grade, reviewCount: card.reviewCount },
      });
      this.advance();
    } catch (error) {
      await this.handle(error);
    } finally {
      this.saving.set(false);
    }
  }

  /** 标记已掌握（二次确认） */
  protected async master(): Promise<void> {
    const card = this.current();
    if (!card || this.saving()) {
      return;
    }
    if (!window.confirm('确定已经掌握这道题吗？确认后会退出复习队列。')) {
      return;
    }
    this.saving.set(true);
    this.error.set('');
    try {
      await api<ReviewCard>(`review/${card.id}/master`, { method: 'POST' });
      this.cards.update((list) => list.filter((item) => item.id !== card.id));
      this.total.update((value) => Math.max(0, value - 1));
      if (this.index() >= this.cards().length) {
        if (this.cards().length === 0) {
          this.done.set(true);
        } else {
          this.index.set(this.cards().length - 1);
        }
      }
      this.revealed.set(false);
    } catch (error) {
      await this.handle(error);
    } finally {
      this.saving.set(false);
    }
  }

  /** 重新加载队列 */
  protected async reload(): Promise<void> {
    this.error.set('');
    await this.load();
  }

  /** 返回首页 */
  protected async exit(): Promise<void> {
    await this.router.navigateByUrl('/');
  }

  /** 处理接口错误 */
  private async handle(error: unknown): Promise<void> {
    if (error instanceof ApiError && error.status === 401) {
      await this.router.navigateByUrl('/login');
      return;
    }
    if (error instanceof ApiError && error.status === 409) {
      // 注：卡片已过期（另一台设备先提交过），重新拉队列比让用户猜更可靠
      this.error.set('这道题的状态已变化，已为你刷新队列');
      await this.load();
      return;
    }
    this.error.set(error instanceof Error ? error.message : '操作失败，请稍后重试');
  }

  /** 加载队列 */
  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const queue = await api<ReviewQueue>('review/queue?limit=50');
      this.cards.set(queue.data);
      this.total.set(queue.total);
      this.index.set(0);
      this.revealed.set(false);
      this.done.set(queue.data.length === 0);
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

  /** 前进到下一题 */
  private advance(): void {
    if (this.index() + 1 >= this.cards().length) {
      // 注：一次只取 50 道，队列还有剩余时继续拉下一批，不要误报“今天复习完了”
      if (this.total() > this.cards().length) {
        void this.load();
        return;
      }
      this.done.set(true);
      return;
    }
    this.index.update((value) => value + 1);
    this.revealed.set(false);
  }

  /** 模板用的纯函数转发 */
  protected readonly textOf = {
    answer: answerText,
    studentAnswer: studentAnswerText,
    cause: causeLabel,
    difficulty: difficultyText,
    due: dueText,
    grade: gradeLabel,
    options: optionLines,
  };
}
