import { ChangeDetectionStrategy, Component, ViewChild, inject } from '@angular/core';
import { SFComponent, SFSchema, SFUISchema } from '@delon/form';
import { SHARED_IMPORTS } from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';

import {
  ALIAS_MAX,
  KNOWLEDGE_ID_PATTERN,
  checkId,
  formOf,
  type KnowledgeForm,
} from '../knowledge.format';
import type { KnowledgeRow } from '../knowledge.service';

/** 新建 / 修改弹窗入参 */
export interface KnowledgeEditData {
  /** 知识点，注：不传即为新建 */
  row?: KnowledgeRow;
}

/**
 * 新建 / 修改知识点弹窗
 *
 * 注：编辑模式下不显示编码字段 —— 编码是题目 `node_ids` 的引用目标，建后不可改；
 * 要换编码只能新建一个再把旧的停用。
 */
@Component({
  selector: 'knowledge-edit',
  templateUrl: './edit.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class KnowledgeEditComponent {
  private readonly modalRef = inject(NzModalRef);
  private readonly msgSrv = inject(NzMessageService);

  /** 弹窗入参 */
  readonly data = inject<KnowledgeEditData>(NZ_MODAL_DATA);

  /** 是否编辑模式 */
  readonly isEdit = !!this.data.row;

  /** 表单初值 */
  readonly initial: KnowledgeForm = this.data.row
    ? formOf(this.data.row)
    : { status: true, sort: 0, aliases: '' };

  /** 新建知识点表单 */
  @ViewChild('sf') private readonly sf?: SFComponent;

  /** 表单结构，注：编码只在新建时出现 */
  readonly schema: SFSchema = {
    properties: {
      ...(this.isEdit
        ? {}
        : {
            id: {
              type: 'string',
              title: '编码',
              maxLength: 64,
              pattern: KNOWLEDGE_ID_PATTERN.source,
            },
          }),
      name: { type: 'string', title: '名称', maxLength: 50 },
      subject: { type: 'string', title: '学科', maxLength: 50 },
      grade: { type: 'string', title: '年级', maxLength: 50 },
      aliases: { type: 'string', title: '别名' },
      sort: { type: 'number', title: '排序', minimum: 0 },
      status: { type: 'boolean', title: '启用' },
    },
    required: ['name'],
  };

  /** 表单样式 */
  readonly ui: SFUISchema = {
    '*': { spanLabelFixed: 80, grid: { span: 12 } },
    $id: {
      placeholder: '小写字母 / 数字 / 连字符，如 math-g8-linear',
      span: 12,
    },
    $name: { placeholder: '如 一元一次方程' },
    $subject: { placeholder: '如 数学' },
    $grade: { placeholder: '如 八年级' },
    $aliases: {
      widget: 'textarea',
      autosize: { minRows: 3, maxRows: 8 },
      span: 24,
      placeholder: `一行一个别名（页眉印刷标题、常见简称），最多 ${ALIAS_MAX} 条；别名内部的空格会保留`,
    },
    $sort: { placeholder: '越小越靠前' },
  };

  /**
   * 表单提交（回车也会走到这里）
   *
   * @param value 表单取值
   */
  onSubmit(value: Record<string, unknown>): void {
    this.finish(value as KnowledgeForm);
  }

  /** 取消 */
  cancel(): void {
    this.modalRef.close(null);
  }

  /** 确定 */
  ok(): void {
    /** 表单 */
    const sf = this.sf;
    if (!sf) {
      return;
    }
    if (!sf.valid) {
      sf.onSubmit(new Event('submit'));
      return;
    }
    this.finish(sf.value as KnowledgeForm);
  }

  /**
   * 新建时校验编码后返回表单
   *
   * @param form 表单取值
   */
  private finish(form: KnowledgeForm): void {
    if (!this.isEdit) {
      /** 编码校验结果 */
      const error = checkId(form.id);
      if (error) {
        this.msgSrv.error(error);
        return;
      }
    }
    this.modalRef.close(form);
  }
}
