import { ChangeDetectionStrategy, Component, ViewChild, inject } from '@angular/core';
import { SFComponent, SFSchema, SFUISchema } from '@delon/form';
import { SHARED_IMPORTS } from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';

import {
  CAUSE_ENUM,
  TYPE_ENUM,
  VERDICT_ENUM,
  editFormOf,
  parseOptions,
  type EditForm,
} from '../wrong-question.format';
import type { WrongQuestionRow } from '../wrong-question.service';

/** 修正弹窗入参 */
export interface EditModalData {
  /** 错题记录，注：用于填表单初值 */
  row: WrongQuestionRow;
}

/**
 * 修正错题弹窗（仅草稿可用）
 *
 * 选项与知识点用「文本域 / 分隔文本」编辑，而不是嵌套表单：它们是 2–4 个短对象，
 * 嵌套表单要点开、加行、删行，录入成本远高于直接粘贴一段文本。
 * 选项文本解析不出来时会拦住提交 —— 静默丢掉用户写的一行，比拒绝提交糟得多。
 */
@Component({
  selector: 'wrong-question-edit',
  templateUrl: './edit.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class WrongQuestionEditComponent {
  private readonly modalRef = inject(NzModalRef);
  private readonly msgSrv = inject(NzMessageService);

  /** 弹窗入参 */
  readonly data = inject<EditModalData>(NZ_MODAL_DATA);

  /** 表单初值 */
  readonly initial = editFormOf(this.data.row);

  /** 修正表单 */
  @ViewChild('sf') private readonly sf?: SFComponent;

  /** 表单结构 */
  readonly schema: SFSchema = {
    properties: {
      type: { type: 'string', title: '题型', enum: TYPE_ENUM },
      stem: { type: 'string', title: '题干', maxLength: 4000 },
      stemLatex: { type: 'string', title: '题干 LaTeX', maxLength: 8000 },
      options: { type: 'string', title: '选项' },
      answer: { type: 'string', title: '正确答案', maxLength: 4000 },
      studentAnswer: { type: 'string', title: '学生作答', maxLength: 4000 },
      answerStruck: { type: 'boolean', title: '作答被划掉' },
      verdict: { type: 'string', title: '判定', enum: VERDICT_ENUM },
      causeTags: { type: 'string', title: '错因', enum: CAUSE_ENUM },
      difficulty: { type: 'number', title: '难度', minimum: 1, maximum: 5 },
      confidence: { type: 'number', title: '置信度', minimum: 0, maximum: 1 },
      nodeIds: { type: 'string', title: '知识点编码' },
    },
    required: ['stem', 'type'],
  };

  /** 表单样式 */
  readonly ui: SFUISchema = {
    '*': { spanLabelFixed: 100, grid: { span: 12 } },
    $type: { widget: 'select' },
    $stem: { widget: 'textarea', autosize: { minRows: 3, maxRows: 8 } },
    $stemLatex: {
      widget: 'textarea',
      autosize: { minRows: 2, maxRows: 6 },
      placeholder: '渲染用，可留空',
    },
    $options: {
      widget: 'textarea',
      autosize: { minRows: 3, maxRows: 8 },
      placeholder: '每行一个选项，如：A. 1/2',
    },
    // 注：用 checkbox 而不是 switch —— 这个版本里 switch 渲染成了一个显示 false 的文本框
    $answerStruck: { widget: 'checkbox' },
    $verdict: { widget: 'select' },
    $causeTags: { widget: 'checkbox', span: 24 },
    $difficulty: { placeholder: '1–5' },
    $confidence: { placeholder: '0–1' },
    $nodeIds: { placeholder: '多个用顿号或逗号分隔，留空表示清空' },
  };

  /**
   * 表单提交（回车也会走到这里）
   *
   * @param value 表单取值
   */
  onSubmit(value: Record<string, unknown>): void {
    this.finish(value as EditForm);
  }

  /** 取消 */
  cancel(): void {
    this.modalRef.close(null);
  }

  /** 确定，注：表单不合法时触发一次校验把红字显示出来 */
  ok(): void {
    /** 修正表单 */
    const sf = this.sf;
    if (!sf) {
      return;
    }
    if (!sf.valid) {
      sf.onSubmit(new Event('submit'));
      return;
    }
    this.finish(sf.value as EditForm);
  }

  /**
   * 校验选项文本并返回表单取值
   *
   * @param form 表单取值
   */
  private finish(form: EditForm): void {
    /** 选项解析结果 */
    const parsed = parseOptions(form.options);
    if (parsed.invalid.length) {
      this.msgSrv.error(`选项格式不对：${parsed.invalid.join(' / ')}（每行应为「A. 内容」）`);
      return;
    }
    this.modalRef.close(form);
  }
}
