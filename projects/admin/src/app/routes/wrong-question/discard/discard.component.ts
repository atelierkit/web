import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { SHARED_IMPORTS } from '@shared';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';

/** 丢弃弹窗入参 */
export interface DiscardModalData {
  /** 题目ID */
  id: number;
  /** 题干摘要，注：让用户确认自己丢的是哪道题 */
  stem: string;
}

/** 丢弃原因最大长度，注：与后端 `WrongQuestionDiscardDto` 一致 */
const REASON_MAX = 200;

/**
 * 丢弃错题弹窗
 *
 * 注：原因是**必填**的 —— 丢弃是"以后不再复习这道题"的决定，没有理由的记录三个月后
 * 没人能解释它为什么不见了；原因会写进后端 `teach_operates.remark`。
 */
@Component({
  selector: 'wrong-question-discard',
  templateUrl: './discard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class WrongQuestionDiscardComponent {
  private readonly modalRef = inject(NzModalRef);

  /** 弹窗入参 */
  readonly data = inject<DiscardModalData>(NZ_MODAL_DATA);

  /** 原因最大长度 */
  readonly reasonMax = REASON_MAX;

  /** 丢弃原因 */
  readonly reason = signal('');

  /**
   * 回写原因
   *
   * @param value 输入内容
   */
  onReason(value: string): void {
    this.reason.set(value);
  }

  /** 取消 */
  cancel(): void {
    this.modalRef.close(null);
  }

  /** 确定，注：原因为空时按钮是禁用的，这里只做兜底 */
  ok(): void {
    /** 去空白后的原因 */
    const reason = this.reason().trim();
    if (!reason) {
      return;
    }
    this.modalRef.close(reason);
  }
}
