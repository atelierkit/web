import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { apiErrorMessage } from '@core';
import { STChange, STColumn, STData, STPage } from '@delon/abc/st';
import { SFComponent, SFSchema, SFUISchema } from '@delon/form';
import { SHARED_IMPORTS } from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalService } from 'ng-zorro-antd/modal';

import { KnowledgeEditComponent } from '../edit/edit.component';
import {
  buildCreatePayload,
  buildKnowledgeQuery,
  buildTogglePayload,
  buildUpdatePayload,
  KNOWLEDGE_STATUS_TAGS,
  type KnowledgeForm,
} from '../knowledge.format';
import { KnowledgeService, type KnowledgeRow } from '../knowledge.service';

/**
 * 知识点维护（扁平共享词表）
 *
 * 注 1：**没有删除**。题目里存的是知识点编码，删行会让历史题目的 `node_ids` 悬空；
 * 下线走「停用」（不再出现在录题候选里，历史题目仍能显示名字）。
 * 注 2：编码建后不可改，所以编辑弹窗里不显示它；要换编码只能新建再停用旧的。
 */
@Component({
  selector: 'knowledge-list',
  templateUrl: './list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class KnowledgeListComponent implements OnInit {
  private readonly knowledgeSrv = inject(KnowledgeService);
  private readonly msgSrv = inject(NzMessageService);
  private readonly modalSrv = inject(NzModalService);

  /** 查询表单 */
  @ViewChild('sf') private readonly sf?: SFComponent;

  /** 知识点清单 */
  readonly data = signal<KnowledgeRow[]>([]);
  /** 加载标记 */
  readonly loading = signal(true);
  /** 当前页码 */
  readonly pi = signal(1);
  /** 每页条数 */
  readonly ps = signal(20);
  /** 满足条件的总条数 */
  readonly total = signal(0);
  /** 查询表单取值，注：sf 的 formData 是单向输入，用户输入由 (formChange) 回写此处 */
  readonly form = signal<{ subject?: string; keyword?: string; status?: string }>({});

  /**
   * 分页配置
   *
   * 注：`front` 必须为 false 才走服务端分页 —— 否则 ST 只在本页数据里翻页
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
      subject: { type: 'string', title: '学科' },
      keyword: { type: 'string', title: '名称关键字' },
      status: {
        type: 'string',
        title: '状态',
        enum: [
          { value: 'true', label: '启用' },
          { value: 'false', label: '停用' },
        ],
      },
    },
  };

  /** 查询表单样式 */
  readonly ui: SFUISchema = {
    '*': { spanLabelFixed: 90, grid: { span: 6 } },
    $subject: { placeholder: '精确匹配，如 数学' },
    $keyword: { placeholder: '按名称模糊匹配' },
    $status: { widget: 'select', allowClear: true, placeholder: '全部状态' },
  };

  /** 列定义 */
  readonly columns: STColumn[] = [
    { title: '编码', index: 'id', width: 220 },
    { title: '名称', index: 'name', width: 200 },
    { title: '学科', index: 'subject', width: 100 },
    { title: '年级', index: 'grade', width: 100 },
    {
      title: '别名',
      index: 'aliases',
      width: 280,
      format: (record: STData) => {
        /** 别名 */
        const aliases = (record['aliases'] as string[]) ?? [];
        if (!aliases.length) {
          return '-';
        }
        // 注：别名可能很长，最多列两条，剩下的给个数
        return aliases.length > 2
          ? `${aliases.slice(0, 2).join(' / ')} 等 ${aliases.length} 个`
          : aliases.join(' / ');
      },
    },
    { title: '排序', index: 'sort', width: 80 },
    // 注：用 tag 而不是自己拼 HTML —— st 的 format 返回字符串会被转义成文本
    { title: '状态', index: 'status', width: 100, type: 'tag', tag: KNOWLEDGE_STATUS_TAGS },
    {
      title: '操作',
      fixed: 'right',
      width: 160,
      buttons: [
        {
          text: '编辑',
          icon: 'edit',
          click: (record: STData) => this.openEdit(record as KnowledgeRow),
        },
        {
          text: '停用',
          // 注：用 iif 而不是置灰 —— 置灰会被当成权限问题
          iif: (item: STData) => !!item['status'],
          pop: '停用后录题时不再推荐这个知识点，历史题目仍会显示它的名字。确定吗？',
          click: (record: STData) => this.toggle(record as KnowledgeRow),
        },
        {
          text: '启用',
          iif: (item: STData) => !item['status'],
          click: (record: STData) => this.toggle(record as KnowledgeRow),
        },
      ],
    },
  ];

  /** 页面初始化 */
  ngOnInit(): void {
    this.fresh();
  }

  /** 加载知识点清单 */
  fresh(): void {
    this.loading.set(true);
    this.knowledgeSrv.list(buildKnowledgeQuery(this.form(), this.pi(), this.ps())).subscribe({
      next: (res) => {
        this.data.set(res?.data ?? []);
        this.total.set(res?.total ?? 0);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        // 失败时须复位加载态，否则表格会一直转圈
        this.loading.set(false);
        this.msgSrv.error(apiErrorMessage(err, '加载知识点失败，请稍后重试！'));
      },
    });
  }

  /**
   * 回写查询条件
   *
   * @param value 查询表单当前取值
   */
  onFormChange(value: Record<string, unknown>): void {
    this.form.set(value as { subject?: string; keyword?: string; status?: string });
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

  /** 打开新建弹窗 */
  openCreate(): void {
    this.openModal(null);
  }

  /**
   * 打开编辑弹窗
   *
   * @param row 知识点
   */
  openEdit(row: KnowledgeRow): void {
    this.openModal(row);
  }

  /**
   * 启停切换
   *
   * @param row 知识点
   */
  toggle(row: KnowledgeRow): void {
    this.knowledgeSrv.update(row.id, buildTogglePayload(row)).subscribe({
      next: () => {
        this.msgSrv.success(row.status ? '已停用' : '已启用');
        this.fresh();
      },
      error: (err: unknown) =>
        this.msgSrv.error(apiErrorMessage(err, '修改状态失败，请稍后重试！')),
    });
  }

  /**
   * 打开新建 / 编辑弹窗
   *
   * @param row 知识点，null 表示新建
   */
  private openModal(row: KnowledgeRow | null): void {
    this.modalSrv
      .create({
        nzTitle: row ? `修改知识点 · ${row.id}` : '新建知识点',
        nzContent: KnowledgeEditComponent,
        nzData: row ? { row } : {},
        nzFooter: null,
        nzWidth: 720,
      })
      .afterClose.subscribe((form: KnowledgeForm | null | undefined) => {
        // 注：取消时 afterClose 也会触发，此时 form 为 null
        if (!form) {
          return;
        }
        /** 保存请求 */
        const request = row
          ? this.knowledgeSrv.update(row.id, buildUpdatePayload(form))
          : this.knowledgeSrv.create(buildCreatePayload(form));
        request.subscribe({
          next: () => {
            this.msgSrv.success(row ? '已保存' : '已新建');
            this.fresh();
          },
          error: (err: unknown) =>
            this.msgSrv.error(
              apiErrorMessage(err, row ? '保存失败，请稍后重试！' : '新建失败，请稍后重试！'),
            ),
        });
      });
  }
}
