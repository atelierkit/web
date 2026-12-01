import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { apiErrorMessage } from '@core';
import { SHARED_IMPORTS } from '@shared';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalService } from 'ng-zorro-antd/modal';

import { WrongQuestionDiscardComponent } from '../discard/discard.component';
import { WrongQuestionEditComponent } from '../edit/edit.component';
import {
  buildUpdatePayload,
  canConfirm,
  canDiscard,
  canEdit,
  detailFields,
  stemBrief,
  studentText,
  timeText,
  type EditForm,
  type FieldItem,
} from '../wrong-question.format';
import { WrongQuestionService, type WrongQuestionRow } from '../wrong-question.service';

/**
 * 错题详情
 *
 * 独立路由页而不是弹窗：题干、选项、LaTeX 加起来很长，弹窗里读不完整；
 * 而且详情需要可分享的 URL（`/wrong-questions/:id`）。
 *
 * 注：只读展示。确认 / 丢弃 / 修正属于"改状态"，放在列表页的批量操作里做（下一步）。
 */
@Component({
  selector: 'wrong-question-detail',
  templateUrl: './detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS, NzDescriptionsModule],
})
export class WrongQuestionDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly questionSrv = inject(WrongQuestionService);
  private readonly msgSrv = inject(NzMessageService);
  private readonly modalSrv = inject(NzModalService);

  /** 错题记录 */
  readonly row = signal<WrongQuestionRow | null>(null);
  /** 详情字段 */
  readonly fields = signal<FieldItem[]>([]);
  /** 加载标记 */
  readonly loading = signal(true);
  /** 录入时间文案，注：用 TS 里的 `timeText` 而不是模板管道，口径与列表页一致 */
  readonly createdAtText = signal('-');
  /** 学生ID → 姓名，注：详情接口只回 studentId，姓名由 `student` 清单补齐 */
  private names: Record<number, string> = {};

  /** 能否修正（仅草稿） */
  readonly editable = computed(() => {
    const row = this.row();
    return row ? canEdit(row.status) : false;
  });

  /** 能否确认（仅草稿） */
  readonly confirmable = computed(() => {
    const row = this.row();
    return row ? canConfirm(row.status) : false;
  });

  /** 能否丢弃（草稿 / 已确认） */
  readonly discardable = computed(() => {
    const row = this.row();
    return row ? canDiscard(row.status) : false;
  });

  /**
   * 页面初始化
   *
   * 注：用 `paramMap` 而不是快照 —— 从列表点另一道题时路由复用同一组件，
   * 快照只在首次创建时取值，会一直显示第一道题
   */
  ngOnInit(): void {
    this.loadStudents();
    this.route.paramMap.subscribe((params) => {
      /** 路由里的题目ID */
      const id = Number(params.get('id'));
      if (!Number.isInteger(id) || id <= 0) {
        this.fail('题目不存在');
        return;
      }
      this.load(id);
    });
  }

  /**
   * 加载详情
   *
   * @param id 题目ID
   */
  load(id: number): void {
    this.loading.set(true);
    this.questionSrv.show(id).subscribe({
      next: (row) => {
        this.row.set(row);
        this.fields.set(this.fieldsOf(row));
        this.createdAtText.set(timeText(row.createdAt));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.fail(apiErrorMessage(err, '加载错题详情失败，请稍后重试！'));
      },
    });
  }

  /**
   * 加载学生清单（只用于把 studentId 显示成姓名）
   *
   * 注：清单可能晚于详情返回，到货后若详情已在，就地重算字段
   */
  loadStudents(): void {
    this.questionSrv.students().subscribe({
      next: (rows) => {
        /** 学生ID → 姓名 */
        const names: Record<number, string> = {};
        for (const row of rows) {
          names[row.id] = row.grade ? `${row.name}（${row.grade}）` : row.name;
        }
        this.names = names;
        /** 已加载的详情 */
        const current = this.row();
        if (current) {
          this.fields.set(this.fieldsOf(current));
        }
      },
      // 注：取不到姓名不影响读题，静默降级成 `学生 #ID`
      error: () => undefined,
    });
  }

  /**
   * 组装详情字段
   *
   * @param row 错题记录
   * @returns 详情字段
   */
  private fieldsOf(row: WrongQuestionRow): FieldItem[] {
    return detailFields(row, studentText(row.studentId, this.names, `学生 #${row.studentId}`));
  }

  /** 打开修正弹窗（仅草稿可用，按钮已按状态隐藏） */
  edit(): void {
    /** 当前记录 */
    const row = this.row();
    if (!row) {
      return;
    }
    this.modalSrv
      .create({
        nzTitle: '修正题目内容',
        nzContent: WrongQuestionEditComponent,
        nzData: { row },
        nzFooter: null,
        nzWidth: 860,
      })
      .afterClose.subscribe((form: EditForm | null | undefined) => {
        if (!form) {
          return;
        }
        this.questionSrv.update(row.id, buildUpdatePayload(form)).subscribe({
          next: () => {
            this.msgSrv.success('已保存');
            this.load(row.id);
          },
          error: (err: unknown) =>
            this.msgSrv.error(apiErrorMessage(err, '保存失败，请稍后重试！')),
        });
      });
  }

  /** 确认入库 */
  confirm(): void {
    /** 当前记录 */
    const row = this.row();
    if (!row) {
      return;
    }
    this.modalSrv.confirm({
      nzTitle: '确认这道题？',
      nzContent: '确认后计入掌握度统计，内容将不能再修改。',
      nzOnOk: () => {
        this.questionSrv.confirm(row.id).subscribe({
          next: () => {
            this.msgSrv.success('已确认');
            this.load(row.id);
          },
          error: (err: unknown) =>
            this.msgSrv.error(apiErrorMessage(err, '确认失败，请稍后重试！')),
        });
      },
    });
  }

  /** 丢弃（原因必填） */
  discard(): void {
    /** 当前记录 */
    const row = this.row();
    if (!row) {
      return;
    }
    this.modalSrv
      .create({
        nzTitle: '丢弃这道题',
        nzContent: WrongQuestionDiscardComponent,
        nzData: { id: row.id, stem: stemBrief(row.stem, 40) },
        nzFooter: null,
        nzWidth: 560,
      })
      .afterClose.subscribe((reason: string | null | undefined) => {
        if (!reason) {
          return;
        }
        this.questionSrv.discard(row.id, reason).subscribe({
          next: () => {
            this.msgSrv.success('已丢弃');
            this.load(row.id);
          },
          error: (err: unknown) =>
            this.msgSrv.error(apiErrorMessage(err, '丢弃失败，请稍后重试！')),
        });
      });
  }

  /** 返回列表 */
  back(): void {
    this.router.navigate(['/wrong-questions', 'list']).catch(() => {
      this.msgSrv.error('返回列表失败');
    });
  }

  /**
   * 失败处理：提示并退回列表
   *
   * @param message 提示文案
   */
  private fail(message: string): void {
    this.msgSrv.error(message);
    this.back();
  }
}
