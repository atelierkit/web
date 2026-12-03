import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';

import { ApiError, api } from '../../core/api';
import { statusLabel, statusTone } from '../wrong-question.format';
import type { WrongQuestionDetail } from '../wrong-question.model';
import { renderRichText } from './rich-text';

/**
 * 错题详情
 *
 * 三段式：题目 → 我错在哪 → 正确思路（含分步思维链）。
 *
 * 注 1：`innerHTML` 的内容全部由 `renderRichText` 生成 —— 先转义、再替换标记，
 * 模型输出不会被当成 HTML 执行。这是不引入完整 Markdown 库的主要理由。
 * 注 2：AI 生成的解析要明确标注，让学生知道可以质疑，而不是当成标准答案背下来。
 */
@Component({
  selector: 'stu-wrong-detail',
  templateUrl: './detail.component.html',
  styleUrl: './detail.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WrongQuestionDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);

  /** 题目 */
  protected readonly question = signal<WrongQuestionDetail | null>(null);
  /** 加载中 */
  protected readonly loading = signal(true);
  /** 错误提示 */
  protected readonly error = signal('');

  /** 状态文案 */
  protected readonly statusText = computed(() => statusLabel(this.question()?.status ?? ''));
  /** 状态色调 */
  protected readonly tone = computed(() => statusTone(this.question()?.status ?? ''));
  /** 错误情况 HTML */
  protected readonly errorHtml = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(renderRichText(this.question()?.errorAnalysis ?? '')),
  );
  /** 正确解法 HTML */
  protected readonly solutionHtml = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(renderRichText(this.question()?.solution ?? '')),
  );
  /** 题干公式 HTML，注：`stemLatex` 为空时不出块 */
  protected readonly stemHtml = computed<SafeHtml>(() => {
    const latex = this.question()?.stemLatex ?? '';
    return this.sanitizer.bypassSecurityTrustHtml(latex ? renderRichText(`$$${latex}$$`) : '');
  });
  /** 思维链（已渲染） */
  protected readonly steps = computed(() =>
    (this.question()?.thinkingChain ?? []).map((step) => ({
      title: step.title,
      html: this.sanitizer.bypassSecurityTrustHtml(renderRichText(step.detail)),
    })),
  );
  /** 选项文本 */
  protected readonly optionLines = computed(() =>
    (this.question()?.options ?? []).map((option) => `${option.key}. ${option.text}`),
  );

  /** 页面初始化 */
  ngOnInit(): void {
    void this.load();
  }

  /** 返回列表 */
  protected back(): void {
    void this.router.navigateByUrl('/wrong-questions');
  }

  /** 读取详情 */
  private async load(): Promise<void> {
    /** 路由参数 */
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      this.error.set('题目编号不正确');
      this.loading.set(false);
      return;
    }
    try {
      const detail = await api<WrongQuestionDetail>(`wrong-question/${id}`);
      this.question.set(detail);
    } catch (error) {
      this.error.set(error instanceof ApiError ? error.message : '网络异常，请稍后重试');
    } finally {
      this.loading.set(false);
    }
  }
}
