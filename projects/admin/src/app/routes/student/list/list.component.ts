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
  buildRelationRows,
  buildStudentPayload,
  buildStudentRows,
  relationCandidates,
  relationText,
  type StudentAccountRow,
  type StudentForm,
  type StudentRelationRow,
} from '../student.format';
import {
  StudentService,
  type AccountRow,
  type RelationRow,
  type StudentRow,
} from '../student.service';

/**
 * 学生档案与登录账号绑定
 *
 * 注 1：一个登录账号只能绑定一份档案（后端有部分唯一索引兜底），候选里已排除
 * 家长/管理员账号与已绑定其它学生的账号。
 * 注 2：本页当前只对 admin 开放 —— 候选账号来自 `/auth/user/index`，家长读不到。
 * 注 3：「家长」弹窗维护 `teach_student_relations`：家长的角色只决定他**能进哪个区域**，
 * 能不能看到这个孩子由这条关系决定 —— 关系不建，家长登录后「我的孩子」是空的。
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
  /** 正在维护家长的学生，null 表示弹窗关闭 */
  protected readonly relationTarget = signal<StudentRow | null>(null);
  /** 该学生的全部关联（含已解除的历史行） */
  protected readonly relations = signal<RelationRow[]>([]);
  /** 关联加载中 */
  protected readonly relationsLoading = signal(false);
  /** 选中的家长账号ID */
  protected readonly selectedParentId = signal<number | null>(null);
  /** 关联提交中 */
  protected readonly relationSaving = signal(false);

  /** 可绑定候选 */
  protected readonly candidates = computed(() => {
    const target = this.bindTarget();
    return target ? bindableAccounts(this.accounts(), this.students(), target.id) : [];
  });

  /** 生效中的关联（带家长账号名） */
  protected readonly relationRows = computed(() =>
    buildRelationRows(this.relations(), this.accounts()),
  );

  /** 可关联的家长候选 */
  protected readonly parentChoices = computed(() =>
    relationCandidates(this.accounts(), this.relations()),
  );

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
      width: 280,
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
        {
          text: '家长',
          click: (row) => this.openRelations(row as StudentRow),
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

  /**
   * 打开「家长」弹窗
   *
   * @param row 学生
   */
  protected openRelations(row: StudentRow): void {
    this.relationTarget.set(row);
    this.selectedParentId.set(null);
    this.relations.set([]);
    this.loadRelations(row.id);
  }

  /**
   * 加载某学生的家长关联
   *
   * @param studentId 学生ID
   */
  private loadRelations(studentId: number): void {
    this.relationsLoading.set(true);
    this.studentSrv.listRelations(studentId).subscribe({
      next: (rows) => {
        this.relations.set(rows ?? []);
        this.relationsLoading.set(false);
      },
      error: (error: unknown) => {
        this.relationsLoading.set(false);
        this.msgSrv.error(apiErrorMessage(error, '加载家长关联失败，请稍后重试！'));
      },
    });
  }

  /** 关闭「家长」弹窗 */
  protected closeRelations(): void {
    if (this.relationSaving()) {
      return;
    }
    this.relationTarget.set(null);
    this.relations.set([]);
    this.selectedParentId.set(null);
  }

  /** 关联选中的家长 */
  protected confirmRelation(): void {
    const target = this.relationTarget();
    const parentId = this.selectedParentId();
    if (!target || parentId === null || this.relationSaving()) {
      return;
    }
    this.relationSaving.set(true);
    this.studentSrv.bindRelation(target.id, parentId).subscribe({
      next: () => {
        this.relationSaving.set(false);
        this.selectedParentId.set(null);
        this.msgSrv.success('已关联');
        // 注：重新拉一次而不是本地追加 —— 后端对「解除过再关联」是复用同一行，本地追加会重复
        this.loadRelations(target.id);
      },
      error: (error: unknown) => {
        this.relationSaving.set(false);
        this.msgSrv.error(apiErrorMessage(error, '关联失败，请稍后重试！'));
      },
    });
  }

  /**
   * 解除家长关联
   *
   * @param relationId 关联ID
   */
  protected removeRelation(relationId: number): void {
    const target = this.relationTarget();
    if (!target) {
      return;
    }
    this.modalSrv.confirm({
      nzTitle: '解除家长关联',
      nzContent: `解除后该家长将看不到「${target.name}」的错题与统计；学生档案与错题数据不受影响。确定吗？`,
      nzOkText: '解除',
      nzOkDanger: true,
      nzOnOk: () =>
        new Promise<void>((resolve, reject) => {
          this.studentSrv.unbindRelation(target.id, relationId).subscribe({
            next: () => {
              this.msgSrv.success('已解除');
              this.loadRelations(target.id);
              resolve();
            },
            error: (error: unknown) => {
              this.msgSrv.error(apiErrorMessage(error, '解除失败，请稍后重试！'));
              reject(error);
            },
          });
        }),
    });
  }

  /**
   * 家长下拉的显示文本
   *
   * @param account 账号
   * @returns 形如 `wife（妈妈）`
   */
  protected parentLabelOf(account: AccountRow): string {
    return account.name && account.name !== account.username
      ? `${account.username}（${account.name}）`
      : account.username;
  }

  /**
   * 关联行的显示文本
   *
   * @param row 关联行
   * @returns 形如 `wife（妈妈）`
   */
  protected relationNameOf(row: StudentRelationRow): string {
    return relationText(row);
  }
}
