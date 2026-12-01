import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { apiErrorMessage } from '@core';
import { STColumn, STPage } from '@delon/abc/st';
import { SHARED_IMPORTS } from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalService } from 'ng-zorro-antd/modal';
import { forkJoin } from 'rxjs';

import { StudentEditComponent } from '../edit/edit.component';
import {
  accountLabel,
  accountText,
  bindableAccounts,
  buildStudentPayload,
  buildStudentRows,
  type StudentAccountRow,
  type StudentForm,
} from '../student.format';
import { StudentService, type AccountRow, type StudentRow } from '../student.service';

/**
 * 学生档案与登录账号绑定
 *
 * 注 1：一个登录账号只能绑定一份档案（后端有部分唯一索引兜底），候选里已排除
 * 家长/管理员账号与已绑定其它学生的账号。
 * 注 2：本页当前只对 admin 开放 —— 候选账号来自 `/auth/user/index`，家长读不到；
 * M5 学生档案页会在此基础上扩展建档、编辑与统计。
 */
@Component({
  selector: 'student-list',
  templateUrl: './list.component.html',
  styleUrl: './list.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class StudentListComponent implements OnInit {
  private readonly studentSrv = inject(StudentService);
  private readonly msgSrv = inject(NzMessageService);
  private readonly modalSrv = inject(NzModalService);

  /** 学生档案 */
  protected readonly students = signal<StudentRow[]>([]);
  /** 登录账号 */
  protected readonly accounts = signal<AccountRow[]>([]);
  /** 表格行（档案 + 账号名） */
  protected readonly rows = computed(() => buildStudentRows(this.students(), this.accounts()));
  /** 加载中 */
  protected readonly loading = signal(true);
  /** 姓名关键字 */
  protected readonly keyword = signal('');
  /** 正在绑定的学生，null 表示弹窗关闭 */
  protected readonly bindTarget = signal<StudentRow | null>(null);
  /** 选中的账号ID */
  protected readonly selectedAccountId = signal<number | null>(null);
  /** 绑定提交中 */
  protected readonly binding = signal(false);

  /** 可绑定候选 */
  protected readonly candidates = computed(() => {
    const target = this.bindTarget();
    return target ? bindableAccounts(this.accounts(), this.students(), target.id) : [];
  });

  /** 分页配置，注：接口返回全量数组，前端分页即可 */
  protected readonly page: STPage = {
    front: true,
    toTopOffset: 0,
    showSize: true,
    pageSizes: [10, 20, 50, 100],
  };

  /** 列定义 */
  protected readonly columns: STColumn[] = [
    { title: 'ID', index: 'id', width: 80 },
    { title: '姓名', index: 'name', width: 160 },
    { title: '年级', index: 'grade', width: 120 },
    {
      title: '登录账号',
      index: 'accountUserId',
      width: 220,
      format: (row) => accountText(row as StudentAccountRow),
    },
    {
      title: '操作',
      fixed: 'right',
      width: 220,
      buttons: [
        {
          text: '编辑',
          click: (row) => this.openEdit(row as StudentRow),
        },
        {
          text: '绑定账号',
          iif: (row) => !row['accountUserId'],
          click: (row) => this.openBind(row as StudentRow),
        },
        {
          text: '更换账号',
          iif: (row) => !!row['accountUserId'],
          click: (row) => this.openBind(row as StudentRow),
        },
        {
          text: '解绑',
          iif: (row) => !!row['accountUserId'],
          pop: '解绑后该学生将无法登录学生端，错题与复习记录不受影响。确定吗？',
          click: (row) => this.unbind(row as StudentRow),
        },
      ],
    },
  ];

  /** 页面初始化 */
  ngOnInit(): void {
    this.fresh();
  }

  /** 加载学生与账号 */
  protected fresh(): void {
    this.loading.set(true);
    forkJoin({
      students: this.studentSrv.listStudents(this.keyword()),
      accounts: this.studentSrv.listAccounts(),
    }).subscribe({
      next: ({ students, accounts }) => {
        this.students.set(students ?? []);
        this.accounts.set(accounts ?? []);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.msgSrv.error(apiErrorMessage(error, '加载学生档案失败，请稍后重试！'));
      },
    });
  }

  /** 按姓名查询 */
  protected search(): void {
    this.fresh();
  }

  /** 打开新建弹窗 */
  protected openCreate(): void {
    this.openModal(null);
  }

  /**
   * 打开编辑弹窗
   *
   * @param row 学生档案
   */
  protected openEdit(row: StudentRow): void {
    this.openModal(row);
  }

  /**
   * 打开建档 / 编辑弹窗
   *
   * @param row 学生档案，null 表示新建
   */
  private openModal(row: StudentRow | null): void {
    this.modalSrv
      .create({
        nzTitle: row ? `编辑学生 · ${row.name}` : '新建学生档案',
        nzContent: StudentEditComponent,
        nzData: row ? { row } : {},
        nzFooter: null,
        nzWidth: 520,
      })
      .afterClose.subscribe((form: StudentForm | null | undefined) => {
        // 注：取消时 afterClose 也会触发，此时 form 为 null
        if (!form) {
          return;
        }
        /** 提交内容 */
        const payload = buildStudentPayload(form);
        /** 保存请求 */
        const request = row
          ? this.studentSrv.update(row.id, payload)
          : this.studentSrv.create(payload);
        request.subscribe({
          next: () => {
            this.msgSrv.success(row ? '已保存' : '已创建');
            this.fresh();
          },
          error: (error: unknown) =>
            this.msgSrv.error(
              apiErrorMessage(error, row ? '保存失败，请稍后重试！' : '创建失败，请稍后重试！'),
            ),
        });
      });
  }

  /**
   * 打开绑定弹窗
   *
   * @param row 学生
   */
  protected openBind(row: StudentRow): void {
    this.bindTarget.set(row);
    // 已绑定时默认选中当前账号，方便确认；否则留空强制选择
    this.selectedAccountId.set(row.accountUserId);
  }

  /** 关闭绑定弹窗 */
  protected closeBind(): void {
    if (this.binding()) {
      return;
    }
    this.bindTarget.set(null);
    this.selectedAccountId.set(null);
  }

  /** 提交绑定 */
  protected confirmBind(): void {
    const target = this.bindTarget();
    const accountId = this.selectedAccountId();
    if (!target || accountId === null || this.binding()) {
      return;
    }
    this.binding.set(true);
    this.studentSrv.bindAccount(target.id, accountId).subscribe({
      next: () => {
        this.binding.set(false);
        this.bindTarget.set(null);
        this.selectedAccountId.set(null);
        this.msgSrv.success('已绑定');
        this.fresh();
      },
      error: (error: unknown) => {
        this.binding.set(false);
        this.msgSrv.error(apiErrorMessage(error, '绑定失败，请稍后重试！'));
      },
    });
  }

  /**
   * 解绑账号
   *
   * @param row 学生
   */
  protected unbind(row: StudentRow): void {
    this.studentSrv.unbindAccount(row.id).subscribe({
      next: () => {
        this.msgSrv.success('已解绑');
        this.fresh();
      },
      error: (error: unknown) =>
        this.msgSrv.error(apiErrorMessage(error, '解绑失败，请稍后重试！')),
    });
  }

  /**
   * 账号下拉的显示文本
   *
   * @param account 账号
   * @returns 显示文本
   */
  protected labelOf(account: AccountRow): string {
    return accountLabel(account, this.students(), this.bindTarget()?.id ?? 0);
  }
}
