import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import type { STChange, STColumn, STPage } from '@delon/abc/st';
import type { SFButton, SFSchema, SFUISchema } from '@delon/form';
import { SHARED_IMPORTS } from '@shared';

import { DataService, type SecurityQuery, type SecurityRow } from '../../data.service';
import {
  SECURITY_MARKET_TAGS,
  SECURITY_STATUS_TAGS,
  SECURITY_TYPE_TAGS,
  nextSort,
  securitiesPageTotal,
  sortHint,
} from '../browser.format';

/**
 * 证券清单页签（7 列 + 三态排序 + 服务端分页）
 *
 * 注 1：查询条件走动态表单（`sf mode="search"`）—— 关键字是自定义小部件 `securitySuggest`
 * （候选取 `data/security/suggest`，选中后回填**规范代码**并立即查询），类型 / 交易所是内置 select
 * 注 2：`query` 只保存**已提交**的条件快照，翻页与排序都复用这份快照；
 * 表单里改而未提交的内容不进 `query`，因此不会出现「翻页把没生效的输入带进请求」
 */
@Component({
  selector: 'data-security',
  templateUrl: './security.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class DataSecurityComponent implements OnInit {
  private readonly dataSrv = inject(DataService);

  /** 证券清单 */
  readonly rows = signal<SecurityRow[]>([]);
  /** 加载标记 */
  readonly loading = signal(true);
  /** 失败原因 */
  readonly failed = signal('');
  /** 当前页码 */
  readonly pi = signal(1);
  /** 每页条数 */
  readonly ps = signal(50);
  /** 满足条件的总记录数 */
  readonly total = signal(0);
  /** 全市场总数 */
  readonly marketTotal = signal(0);
  /** 已提交的查询条件 */
  readonly query = signal<SecurityQuery>({});
  /** 是否有过滤条件（不含排序） */
  readonly hasFilter = signal(false);

  /** 排序档位 */
  readonly sort = signal<string>('CodeAsc');
  /** 排序提示 */
  readonly sortHint = sortHint;

  /** 列定义 */
  readonly columns: STColumn[] = [
    { title: '代码', index: 'code', width: 120 },
    { title: '名称', index: 'name', width: 140 },
    { title: '类型', index: 'type', width: 110, type: 'tag', tag: SECURITY_TYPE_TAGS },
    { title: '交易所', index: 'market', width: 90, type: 'tag', tag: SECURITY_MARKET_TAGS },
    {
      title: '上市日期',
      index: 'listDate',
      width: 120,
      format: (item: SecurityRow) => item.listDate ?? '—',
    },
    { title: '状态', index: 'status', width: 90, type: 'tag', tag: SECURITY_STATUS_TAGS },
    {
      title: '退市日期',
      index: 'delistDate',
      width: 120,
      format: (item: SecurityRow) => item.delistDate ?? '—',
    },
  ];

  /** 分页配置（服务端分页） */
  readonly page: STPage = {
    front: false,
    toTopOffset: 0,
    showSize: true,
    pageSizes: [20, 50, 100, 200],
  };

  /** 类型筛选选项 */
  readonly typeOptions = [
    { label: '股票', value: 'Stock' },
    { label: '指数', value: 'Index' },
    { label: '可转债', value: 'Bond' },
    { label: 'ETF/基金', value: 'Fund' },
  ];

  /** 交易所筛选选项 */
  readonly marketOptions = [
    { label: '上海', value: 'Shanghai' },
    { label: '深圳', value: 'Shenzhen' },
    { label: '北京', value: 'Beijing' },
  ];

  /** 查询条件表单，注：三个字段都不设 `title`，靠控件自身的 placeholder 说明用途 */
  readonly schema: SFSchema = {
    properties: {
      keyword: { type: 'string' },
      type: { type: 'string', enum: this.typeOptions },
      market: { type: 'string', enum: this.marketOptions },
    },
  };

  /** 查询条件表单样式 */
  readonly ui: SFUISchema = {
    // 注：不固定标签宽度（本表单没有标签），`mode="search"` 下各控件按自然宽度排列
    '*': { spanLabelFixed: 0 },
    $keyword: {
      widget: 'securitySuggest',
      placeholder: '关键字（代码或名称）',
      width: 260,
      // 注：候选里的类型中文名由页面给出，小部件（在 shared）不 import 业务标签表
      typeTags: SECURITY_TYPE_TAGS,
    },
    $type: { widget: 'select', placeholder: '类型', allowClear: true, width: 140 },
    $market: { widget: 'select', placeholder: '交易所', allowClear: true, width: 140 },
  };

  /** 表单初值，注：条件为空即「全部」，与后端缺省一致 */
  readonly formData = signal<Record<string, unknown>>({
    keyword: '',
    type: null,
    market: null,
  });

  /** 表单按钮，注：`mode="search"` 取 `search` 作为提交按钮文案，不设「重置」避免清空条件却仍显示旧结果 */
  readonly button: SFButton = { search: '查询' };

  /** 页面初始化 */
  ngOnInit(): void {
    this.load();
  }

  /** 加载当前页 */
  load(): void {
    this.loading.set(true);
    this.failed.set('');
    const q = this.query();
    this.hasFilter.set(!!(q.keyword?.trim() || q.type || q.market));
    this.dataSrv
      .securities({
        ...q,
        sort: this.sort(),
        page: this.pi(),
        size: this.ps(),
      })
      .subscribe({
        next: (res) => {
          this.rows.set(res.rows);
          this.total.set(res.total);
          this.marketTotal.set(res.marketTotal);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.failed.set(err instanceof Error ? err.message : '加载证券清单失败');
        },
      });
  }

  /**
   * 提交查询（按钮 / 回车 / 选中联想候选都会走到这里）
   *
   * @param value 表单值
   */
  search(value: Record<string, unknown>): void {
    /** 关键字，注：去空白后为空即不参与过滤 */
    const keyword = String(value['keyword'] ?? '').trim();
    // 注：`select` 清空后给的是 null，归一成 undefined，否则请求参数里会带上字符串 "null"
    this.query.set({
      keyword: keyword === '' ? undefined : keyword,
      type: (value['type'] as string | null) ?? undefined,
      market: (value['market'] as string | null) ?? undefined,
    });
    this.pi.set(1);
    this.load();
  }

  /** 上市日期三态排序 */
  toggleSort(): void {
    this.sort.set(nextSort(this.sort()));
    this.pi.set(1);
    this.load();
  }

  /** 分页变化 */
  change(e: STChange): void {
    if (e.type === 'pi') {
      this.pi.set(e.pi);
      this.load();
    } else if (e.type === 'ps') {
      this.pi.set(1);
      this.ps.set(e.ps);
      this.load();
    }
  }

  /** 汇总文案 */
  get summaryText(): string {
    return securitiesPageTotal(this.total(), this.marketTotal(), this.hasFilter());
  }
}
