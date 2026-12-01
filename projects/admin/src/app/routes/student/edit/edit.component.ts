import { ChangeDetectionStrategy, Component, ViewChild, inject } from '@angular/core';
import { SFComponent, SFSchema, SFUISchema } from '@delon/form';
import { SHARED_IMPORTS } from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';

import { checkStudentForm, studentFormOf, type StudentForm } from '../student.format';
import type { StudentRow } from '../student.service';

/** 建档 / 编辑弹窗入参 */
export interface StudentEditData {
  /** 学生档案，注：不传即为新建 */
  row?: StudentRow;
}

/**
 * 建档 / 编辑学生档案弹窗
 *
 * 注 1：字段只有姓名与年级 —— 年级是自由文本（如「八年级」），不参与权限判定，不做下拉。
 * 注 2：登录账号不在这个弹窗里绑定，避免“建档 + 建号 + 绑定”三个动作混在一起；
 * 账号绑定在列表页单独操作，且只能绑定已存在的 student 角色账号。
 */
@Component({
  selector: 'student-edit',
  templateUrl: './edit.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class StudentEditComponent {
  private readonly modalRef = inject(NzModalRef);
  private readonly msgSrv = inject(NzMessageService);

  /** 弹窗入参 */
  protected readonly data = inject<StudentEditData>(NZ_MODAL_DATA);

  /** 是否编辑模式 */
  protected readonly isEdit = !!this.data.row;

  /** 表单初值 */
  protected readonly initial: StudentForm = studentFormOf(this.data.row ?? null);

  /** 表单实例 */
  @ViewChild('sf') private readonly sf?: SFComponent;

  /** 表单结构 */
  protected readonly schema: SFSchema = {
    properties: {
      name: { type: 'string', title: '姓名', maxLength: 50 },
      grade: { type: 'string', title: '年级', maxLength: 50 },
    },
    required: ['name'],
  };

  /** 表单样式 */
  protected readonly ui: SFUISchema = {
    '*': { spanLabelFixed: 80, grid: { span: 24 } },
    $name: { placeholder: '如 戚泽然' },
    $grade: { placeholder: '自由文本，如 八年级' },
  };

  /**
   * 表单提交
   *
   * @param value 表单取值
   */
  protected onSubmit(value: Record<string, unknown>): void {
    this.finish(value as unknown as StudentForm);
  }

  /** 取消 */
  protected cancel(): void {
    this.modalRef.close(null);
  }

  /** 保存 */
  protected ok(): void {
    const sf = this.sf;
    if (!sf) {
      return;
    }
    if (!sf.valid) {
      sf.onSubmit(new Event('submit'));
      return;
    }
    this.finish(sf.value as StudentForm);
  }

  /**
   * 校验并回传表单
   *
   * @param form 表单取值
   */
  private finish(form: StudentForm): void {
    const error = checkStudentForm(form);
    if (error) {
      this.msgSrv.error(error);
      return;
    }
    // 注：回传的是表单原值，提交前由列表页统一 trim（与校验共用同一份 payload 构造）
    this.modalRef.close(form);
  }
}
