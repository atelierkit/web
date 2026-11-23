import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { apiErrorMessage } from '@core';
import { SHARED_IMPORTS, formatDateTime } from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NZ_MODAL_DATA } from 'ng-zorro-antd/modal';

import { KongObjectService } from '../../object/object.service';
import type { KongObject } from '../../object/object.types';

/** 目标管理弹窗的入参 */
export interface KongTargetData {
  /** 站点ID */
  kongId: number;
  /** 所属上游的ID */
  upstreamId: string;
  /** 所属上游的名称，注：只用于标题与提示文案 */
  upstreamName: string;
}

/**
 * 上游目标（target）管理弹窗
 *
 * 注 1：target 是 Kong 的嵌套资源（`/upstreams/{upstream}/targets`），不属于六个顶层集合，
 * 故没有独立的标签页，从上游列表的操作列进入
 * 注 2：Kong 的 target 是 append-only 的：改权重＝再提交一条，权重 `0` 表示把该目标摘除。
 * 这里只做「新增 + 删除」，不在界面上伪装成就地编辑
 */
@Component({
  selector: 'kong-target',
  templateUrl: './target.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class KongTargetComponent implements OnInit {
  private readonly data = inject<KongTargetData>(NZ_MODAL_DATA);
  private readonly objectSrv = inject(KongObjectService);
  private readonly msgSrv = inject(NzMessageService);

  /** 目标清单 */
  readonly rows = signal<KongObject[]>([]);
  /** 加载标记 */
  readonly loading = signal(true);
  /** 提交中标记 */
  readonly saving = signal(false);
  /** 待新增的地址，注：形如 `10.0.0.1:8080` */
  readonly target = signal('');
  /** 待新增的权重，注：`0` 表示不参与负载均衡 */
  readonly weight = signal(100);

  /** 所属上游名称 */
  get upstreamName(): string {
    return this.data.upstreamName;
  }

  /** 页面初始化 */
  ngOnInit(): void {
    this.fresh();
  }

  /** 拉取目标清单 */
  fresh(): void {
    this.loading.set(true);
    this.objectSrv.objects(this.kongId, 'targets', this.upstreamId).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        // 失败时须复位加载态，否则表格会一直转圈
        this.loading.set(false);
        this.msgSrv.error(apiErrorMessage(err, '加载目标列表失败，请稍后重试！'));
      },
    });
  }

  /** 新增目标 */
  add(): void {
    /** 地址，注：Kong 允许省略端口（默认 8000），这里只校验非空 */
    const target = this.target().trim();
    if (target === '') {
      return;
    }
    /** 权重，注：输入框被清空时 `nz-input-number` 会给出 `null`，回落默认值 */
    const weight = typeof this.weight() === 'number' ? this.weight() : 100;
    this.saving.set(true);
    this.objectSrv.create(this.kongId, 'targets', { target, weight }, this.upstreamId).subscribe({
      next: () => {
        this.saving.set(false);
        this.msgSrv.success('已添加目标！');
        this.target.set('');
        this.fresh();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.msgSrv.error(apiErrorMessage(err, '添加目标失败，请稍后重试！'));
      },
    });
  }

  /**
   * 删除目标
   *
   * @param row 目标记录
   */
  remove(row: KongObject): void {
    /** 目标ID */
    const id = typeof row['id'] === 'string' ? row['id'] : '';
    if (id === '') {
      return;
    }
    this.saving.set(true);
    this.objectSrv.destroy(this.kongId, 'targets', id, this.upstreamId).subscribe({
      next: () => {
        this.saving.set(false);
        this.msgSrv.success('已删除目标！');
        this.fresh();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.msgSrv.error(apiErrorMessage(err, '删除目标失败，请稍后重试！'));
      },
    });
  }

  /**
   * 目标的创建时间
   *
   * @param row 目标记录
   * @returns 展示文本
   */
  timeOf(row: KongObject): string {
    // 注：Kong 的 `created_at` 实测是秒（真机 3.9 返回 `1793099653`），
    // 与 `/schemas/targets` 里那句 "timestamp in milliseconds" 不符 —— 以真机为准
    /** 创建时间 */
    const at = typeof row['created_at'] === 'number' ? row['created_at'] : 0;
    return formatDateTime(at, 's');
  }

  /** 站点ID */
  private get kongId(): number {
    return this.data.kongId;
  }

  /** 所属上游ID */
  private get upstreamId(): string {
    return this.data.upstreamId;
  }
}
