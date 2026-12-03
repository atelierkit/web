import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import {
  buildQuery,
  canLoadMore,
  knowledgeMapOf,
  knowledgeText,
  PAGE_SIZE,
  reviewText,
  statusLabel,
  statusTone,
  type StatusFilter,
} from './wrong-question.format';
import type { KnowledgeOption, WrongQuestionItem, WrongQuestionPage } from './wrong-question.model';
import { ApiError, api } from '../core/api';
import {
  answerText,
  causeLabel,
  dueText,
  optionLines,
  studentAnswerText,
} from '../review/review.format';

/**
 * 我的错题（列表 + 筛选）
 *
 * 注 1：恒定传 `draft=false` —— 草稿是 agent 识别后还没人核对的内容，不该给学生看。
 * 注 2：筛选变化后回到第 1 页并清空旧数据；“加载更多”只追加，不重置滚动位置。
 * 注 3：列表内只展开答案速览；解析正文（错误情况 / 正确思路 / 思维链）走详情页 ——
 * 一次 20 条把正文全带出来会让响应膨胀十倍，也不适合在小屏上读。
 */
@Component({
  selector: 'stu-wrong-question',
  templateUrl: './wrong-question.component.html',
  styleUrl: './wrong-question.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
})
export class WrongQuestionComponent implements OnInit {
  private readonly router = inject(Router);

  /** 已加载的题 */
  protected readonly items = signal<WrongQuestionItem[]>([]);
  /** 总条数 */
  protected readonly total = signal(0);
  /** 当前页 */
  protected readonly pi = signal(1);
  /** 首屏加载中 */
  protected readonly loading = signal(true);
  /** 加载更多中 */
  protected readonly loadingMore = signal(false);
  /** 错误提示 */
  protected readonly error = signal('');
  /** 关键字 */
  protected readonly keyword = signal('');
  /** 状态筛选 */
  protected readonly status = signal<StatusFilter>('all');
  /** 知识点筛选 */
  protected readonly nodeId = signal('');
  /** 展开的题目ID */
  protected readonly expandedId = signal<number | null>(null);
  /** 知识点候选 */
  protected readonly knowledgeOptions = signal<KnowledgeOption[]>([]);
  /** 知识点编码 → 名称 */
  protected readonly knowledgeNames = signal<Map<string, string>>(new Map());
  /** 页面打开时刻，注：到期文案按它计算 */
  protected readonly now = Date.now();

  /** 是否还能加载更多 */
  protected readonly hasMore = (): boolean => canLoadMore(this.items().length, this.total());

  /** 请求序号，注：快速切换筛选时只认最后一次响应 */
  private seq = 0;

  /** 页面初始化 */
  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadKnowledge(), this.reset()]);
  }

  /** 筛选变化后重新查询 */
  protected async reset(): Promise<void> {
    this.items.set([]);
    this.total.set(0);
    await this.load(false);
  }

  /** 加载更多 */
  protected async more(): Promise<void> {
    if (this.loadingMore() || !this.hasMore()) {
      return;
    }
    await this.load(true);
  }

  /**
   * 输入关键字
   *
   * @param event 输入事件
   */
  protected onKeyword(event: Event): void {
    this.keyword.set((event.target as HTMLInputElement).value);
  }

  /**
   * 切换状态筛选
   *
   * @param event 选择事件
   */
  protected onStatus(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as StatusFilter);
    void this.reset();
  }

  /**
   * 切换知识点筛选
   *
   * @param event 选择事件
   */
  protected onNode(event: Event): void {
    this.nodeId.set((event.target as HTMLSelectElement).value);
    void this.reset();
  }

  /**
   * 展开 / 收起答案
   *
   * @param id 题目ID
   */
  protected toggle(id: number): void {
    this.expandedId.update((value) => (value === id ? null : id));
  }

  /** 返回首页 */
  protected back(): void {
    void this.router.navigateByUrl('/');
  }

  // ---- 模板用纯函数转发 ----

  /** 状态文案 */
  protected readonly labelOf = statusLabel;
  /** 状态样式档位 */
  protected readonly toneOf = statusTone;
  /** 知识点文案 */
  protected readonly nodesOf = knowledgeText;
  /** 复习次数文案 */
  protected readonly reviewOf = reviewText;
  /** 到期文案 */
  protected readonly dueOf = dueText;
  /** 正确答案 */
  protected readonly answerOf = answerText;
  /** 学生作答 */
  protected readonly studentAnswerOf = studentAnswerText;
  /** 错因文案 */
  protected readonly causeOf = causeLabel;
  /** 选项行 */
  protected readonly optionsOf = optionLines;

  /** 加载知识点候选 */
  private async loadKnowledge(): Promise<void> {
    try {
      const page = await api<{ total: number; data: KnowledgeOption[] }>(
        'knowledge?status=true&ps=100',
      );
      const options = page.data ?? [];
      this.knowledgeOptions.set(options);
      this.knowledgeNames.set(knowledgeMapOf(options));
    } catch (error) {
      // 注：候选失败不阻断列表；筛选项为空时仍可按关键字与状态查
      if (error instanceof ApiError && error.status === 401) {
        await this.router.navigateByUrl('/login');
      }
    }
  }

  /**
   * 查询列表
   *
   * @param append 是否追加到现有数据
   */
  private async load(append: boolean): Promise<void> {
    const seq = ++this.seq;
    if (append) {
      this.loadingMore.set(true);
      this.pi.update((value) => value + 1);
    } else {
      this.loading.set(true);
      this.pi.set(1);
    }
    this.error.set('');
    try {
      const query = buildQuery(
        {
          keyword: this.keyword(),
          status: this.status(),
          nodeId: this.nodeId(),
        },
        this.pi(),
        PAGE_SIZE,
      );
      const search = new URLSearchParams(
        Object.entries(query).map(([key, value]) => [key, String(value)]),
      );
      const page = await api<WrongQuestionPage>(`wrong-question?${search.toString()}`);
      if (seq !== this.seq) {
        return;
      }
      this.total.set(page.total);
      this.items.update((prev) => (append ? [...prev, ...page.data] : page.data));
    } catch (error) {
      if (seq !== this.seq) {
        return;
      }
      if (error instanceof ApiError && error.status === 401) {
        await this.router.navigateByUrl('/login');
        return;
      }
      // 加载更多失败要退回页码，否则重试会跳过一页
      if (append) {
        this.pi.update((value) => Math.max(1, value - 1));
      }
      this.error.set(error instanceof Error ? error.message : '加载失败，请稍后重试');
    } finally {
      if (seq === this.seq) {
        this.loading.set(false);
        this.loadingMore.set(false);
      }
    }
  }
}
