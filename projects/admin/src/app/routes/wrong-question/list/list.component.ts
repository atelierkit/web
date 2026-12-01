import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { apiErrorMessage } from '@core';
import { STChange, STColumn, STData, STPage } from '@delon/abc/st';
import { SFComponent, SFSchema, SFSchemaEnumType, SFUISchema } from '@delon/form';
import { SHARED_IMPORTS } from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalService } from 'ng-zorro-antd/modal';
import { BehaviorSubject } from 'rxjs';

import { WrongQuestionDiscardComponent } from '../discard/discard.component';
import {
  STATUS_ENUM,
  STATUS_TAGS,
  TYPE_LABELS,
  VERDICT_ENUM,
  VERDICT_TAGS,
  buildWrongQuestionQuery,
  canConfirm,
  canDiscard,
  causeText,
  stemBrief,
  studentText,
  timeText,
  type WrongQuestionForm,
} from '../wrong-question.format';
import { WrongQuestionService, type WrongQuestionRow } from '../wrong-question.service';

/**
 * 错题列表
 *
 * 服务端分页（`front: false`），学生筛选下拉取 `student` 清单（后端已按可见范围过滤，
 * 家长只会看到自己名下的孩子）。题干在列表里只显示摘要，完整内容在详情页。
 */
@Component({
  selector: 'wrong-question-list',
  templateUrl: './list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class WrongQuestionListComponent implements OnInit {
  private readonly questionSrv = inject(WrongQuestionService);
  private readonly msgSrv = inject(NzMessageService);
  private readonly modalSrv = inject(NzModalService);
  private readonly router = inject(Router);

  /** 查询表单 */
  @ViewChild('sf') private readonly sf?: SFComponent;

  /** 错题清单 */
  readonly data = signal<WrongQuestionRow[]>([]);
  /** 加载标记 */
  readonly loading = signal(true);
  /** 当前页码 */
  readonly pi = signal(1);
  /** 每页条数 */
  readonly ps = signal(20);
  /** 满足条件的总记录数 */
  readonly total = signal(0);
  /** 查询表单取值，注：sf 的 formData 是单向输入，用户输入由 (formChange) 回写此处 */
  readonly form = signal<WrongQuestionForm>({});
  /** 学生ID → 姓名 */
  readonly studentNames = signal<Record<number, string>>({});
  /** 学生下拉选项 */
  private readonly studentSub = new BehaviorSubject<SFSchemaEnumType[]>([]);

  /**
   * 分页配置
   *
   * 注：`front` 必须为 false 才走服务端分页 —— 否则 ST 只在本页数据里翻页，
   * 表现为「第 2 页是空的」
   */
  readonly page: STPage = {
    front: false,
    toTopOffset: 0,
    showSize: true,
    pageSizes: [10, 20, 50, 100],
    showQuickJumper: true,
    total: '第{{range[0]}}条至第{{range[1]}}条，共{{total}}条',
  };

  /** 查询表单结构 */
  readonly schema: SFSchema = {
    properties: {
      studentId: { type: 'number', title: '学生' },
      // 注：不设默认值 —— 设了默认值但 form 初值为空，会出现「下拉显示待确认、实际查的是全部」
      // 这种前后不一致；留空即"全部状态（不含已丢弃）"，与后端默认口径一致
      status: { type: 'string', title: '状态', enum: STATUS_ENUM },
      verdict: { type: 'string', title: '判定', enum: VERDICT_ENUM },
      keyword: { type: 'string', title: '题干关键字' },
    },
  };

  /** 查询表单样式 */
  readonly ui: SFUISchema = {
    '*': { spanLabelFixed: 90, grid: { span: 6 } },
    $studentId: {
      widget: 'select',
      allowClear: true,
      showSearch: true,
      placeholder: '全部学生',
      asyncData: () => this.studentSub.asObservable(),
    },
    $status: { widget: 'select', allowClear: true, placeholder: '全部状态' },
    $verdict: { widget: 'select', allowClear: true, placeholder: '全部判定' },
    $keyword: { placeholder: '按题干模糊匹配' },
  };

  /** 列定义 */
  readonly columns: STColumn[] = [
    {
      title: '学生',
      index: 'studentId',
      width: 130,
      format: (record: STData) => studentText(record['studentId'] as number, this.studentNames()),
    },
    {
      title: '题干',
      index: 'stem',
      width: 360,
      format: (record: STData) => stemBrief(record['stem'] as string),
    },
    {
      title: '题型',
      index: 'type',
      width: 90,
      format: (record: STData) =>
        TYPE_LABELS[record['type'] as string] ?? (record['type'] as string),
    },
    { title: '判定', index: 'verdict', width: 110, type: 'tag', tag: VERDICT_TAGS },
    { title: '状态', index: 'status', width: 110, type: 'tag', tag: STATUS_TAGS },
    {
      title: '错因',
      index: 'causeTags',
      width: 150,
      format: (record: STData) => causeText(record['causeTags'] as string[]),
    },
    { title: '难度', index: 'difficulty', width: 80 },
    {
      title: '录入时间',
      index: 'createdAt',
      width: 180,
      format: (record: STData) => timeText(record['createdAt'] as number),
    },
    {
      title: '操作',
      fixed: 'right',
      width: 210,
      buttons: [
        {
          text: '详情',
          icon: 'profile',
          click: (record: STData) => this.detail(record as WrongQuestionRow),
        },
        {
          text: '确认',
          icon: 'check',
          // 注：只有草稿能确认，其余状态按钮不出现（不是置灰 —— 置灰会让人以为是权限问题）
          iif: (item: STData) => canConfirm(item['status'] as string),
          pop: '确认后计入掌握度统计，内容将不能再修改。确定吗？',
          click: (record: STData) => this.confirm(record as WrongQuestionRow),
        },
        {
          text: '丢弃',
          icon: 'close',
          iif: (item: STData) => canDiscard(item['status'] as string),
          click: (record: STData) => this.discard(record as WrongQuestionRow),
        },
      ],
    },
  ];

  /** 页面初始化 */
  ngOnInit(): void {
    this.loadStudents();
    this.fresh();
  }

  /** 加载学生清单（同时用于筛选下拉与姓名映射） */
  loadStudents(): void {
    this.questionSrv.students().subscribe({
      next: (rows) => {
        /** 学生ID → 姓名 */
        const names: Record<number, string> = {};
        for (const row of rows) {
          names[row.id] = row.grade ? `${row.name}（${row.grade}）` : row.name;
        }
        this.studentNames.set(names);
        this.studentSub.next(rows.map((row) => ({ label: names[row.id], value: row.id })));
      },
      error: (err: unknown) =>
        this.msgSrv.error(apiErrorMessage(err, '加载学生清单失败，请稍后重试！')),
    });
  }

  /** 加载错题清单 */
  fresh(): void {
    this.loading.set(true);
    this.questionSrv.list(buildWrongQuestionQuery(this.form(), this.pi(), this.ps())).subscribe({
      next: (res) => {
        this.data.set(res?.data ?? []);
        this.total.set(res?.total ?? 0);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        // 失败时须复位加载态，否则表格会一直转圈
        this.loading.set(false);
        this.msgSrv.error(apiErrorMessage(err, '加载错题失败，请稍后重试！'));
      },
    });
  }

  /**
   * 回写查询条件
   *
   * 注：sf 的 [formData] 是单向输入，用户输入不会回写绑定对象，
   * 必须通过 (formChange) 主动回写，否则查询条件恒为初始值
   *
   * @param value 查询表单当前取值
   */
  onFormChange(value: Record<string, unknown>): void {
    this.form.set(value as WrongQuestionForm);
  }

  /** 按查询条件查询，注：条件变化后回到第 1 页 */
  search(): void {
    this.pi.set(1);
    this.fresh();
  }

  /** 重置查询条件并重新查询 */
  reset(): void {
    this.sf?.reset();
    this.form.set({});
    this.search();
  }

  /**
   * 分页变化处理
   *
   * @param e 表格变化事件
   */
  change(e: STChange): void {
    if (e.type === 'pi') {
      this.pi.set(e.pi);
      this.fresh();
    } else if (e.type === 'ps') {
      // 每页条数变化后回到第 1 页，避免停留在超出范围的页码上
      this.pi.set(1);
      this.ps.set(e.ps);
      this.fresh();
    }
  }

  /**
   * 确认入库
   *
   * 注：后端幂等，重复确认不会报错；这里成功后刷新列表，让状态标签立刻变
   *
   * @param record 错题记录
   */
  confirm(record: WrongQuestionRow): void {
    this.questionSrv.confirm(record.id).subscribe({
      next: () => {
        this.msgSrv.success('已确认');
        this.fresh();
      },
      error: (err: unknown) => this.msgSrv.error(apiErrorMessage(err, '确认失败，请稍后重试！')),
    });
  }

  /**
   * 丢弃（原因必填，弹窗里填）
   *
   * @param record 错题记录
   */
  discard(record: WrongQuestionRow): void {
    this.modalSrv
      .create({
        nzTitle: '丢弃这道题',
        nzContent: WrongQuestionDiscardComponent,
        nzData: { id: record.id, stem: stemBrief(record.stem, 40) },
        nzFooter: null,
        nzWidth: 560,
      })
      .afterClose.subscribe((reason: string | null | undefined) => {
        // 注：取消时 afterClose 也会触发，此时 reason 为 null
        if (!reason) {
          return;
        }
        this.questionSrv.discard(record.id, reason).subscribe({
          next: () => {
            this.msgSrv.success('已丢弃');
            this.fresh();
          },
          error: (err: unknown) =>
            this.msgSrv.error(apiErrorMessage(err, '丢弃失败，请稍后重试！')),
        });
      });
  }

  /**
   * 打开详情
   *
   * @param record 错题记录
   */
  detail(record: WrongQuestionRow): void {
    this.router.navigate(['/wrong-questions', record.id]).catch(() => {
      this.msgSrv.error('打开详情失败');
    });
  }
}
