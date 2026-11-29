import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { apiErrorMessage } from '@core';
import type { STColumn, STColumnButton, STColumnTag } from '@delon/abc/st';
import { SHARED_IMPORTS } from '@shared';

import { isoTextOf, networkAllocationsOf, subnetsText } from '../docker.format';
import { DockerObjectComponent } from '../object/object.component';
import type { DockerNetworkDetail, DockerObject } from '../object/object.types';

/** 布尔 → 标签，注：网络的 internal / attachable 是两个独立开关，用同一套是 / 否标签 */
const BOOL_TAG: STColumnTag = {
  true: { text: '是', color: 'green' },
  false: { text: '否', color: 'default' },
};

/**
 * Docker 网络管理组件
 *
 * 注 1：本阶段网络只读 —— 创建与删除留到下一阶段（删掉正在被容器使用的网络会直接影响业务）
 * 注 2：列表里的「容器数」由后端从容器侧反推，但**列表接口不返回容器明细与 IPAM**，
 * 故「子网 / 网关 / 已分配 IP」只能在详情抽屉里看到，详情要多发一次 `/networks/{id}` 请求
 * 注 3：详情用抽屉而不是独立路由 —— 与容器日志同样的取舍：保留列表上下文，
 * 便于在几个网络之间来回对照
 */
@Component({
  selector: 'docker-network',
  templateUrl: './network.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class DockerNetworkComponent extends DockerObjectComponent {
  override readonly type = 'networks' as const;
  override readonly name = '网络';

  /** 详情抽屉是否打开，注：先开抽屉再取数据，否则点击到出数据之间像是没反应 */
  readonly detailOpen = signal(false);
  /** 详情数据，注：`null` 表示加载中或加载失败 */
  readonly detail = signal<DockerNetworkDetail | null>(null);
  /** 已分配的 IP 地址表 */
  readonly allocations = computed(() => networkAllocationsOf(this.detail()));
  /** 抽屉标题 */
  readonly detailTitle = computed(() => {
    /** 详情数据 */
    const data = this.detail();
    return data === null ? '网络详情' : `网络详情 · ${data.name}`;
  });

  /** 业务列 */
  protected override businessColumns(): STColumn[] {
    return [
      { title: '网络ID', index: 'id', width: 140 },
      { title: '名称', index: 'name' },
      { title: '驱动', index: 'driver', width: 100 },
      {
        title: '子网 / 网关',
        width: 220,
        // 注：列表接口自带 IPAM，子网与网关不必打开详情就能看到
        format: (item) => subnetsText(item['subnets']),
      },
      { title: '作用域', index: 'scope', width: 100 },
      {
        title: '内部网络',
        index: 'internal',
        width: 100,
        type: 'tag',
        tag: BOOL_TAG,
      },
      {
        title: '可手动接入',
        index: 'attachable',
        width: 110,
        type: 'tag',
        tag: BOOL_TAG,
      },
      { title: '容器数', index: 'containers', width: 90 },
      {
        title: '创建时间',
        index: 'created',
        width: 170,
        // 注：daemon 给的是纳秒精度的 RFC3339，`isoTextOf` 按毫秒解析（多余位数被截断）
        format: (item) => isoTextOf(String(item['created'] ?? '')),
      },
    ];
  }

  /** 单行操作 */
  protected override actions(): STColumnButton[] {
    return [
      {
        text: '详情',
        type: 'link',
        click: (item) => this.openDetail(item as DockerObject),
      },
    ];
  }

  /**
   * 打开详情抽屉
   *
   * @param item 网络行
   */
  openDetail(item: DockerObject): void {
    /** 网络ID，注：列表里是 12 位短 ID，Docker 的详情接口支持前缀匹配 */
    const id = String(item['id'] ?? '');
    if (id === '') {
      return;
    }
    this.detail.set(null);
    this.detailOpen.set(true);
    this.objectSrv.object<DockerNetworkDetail>(this.dockerId, this.type, id).subscribe({
      next: (data) => this.detail.set(data),
      error: (err: unknown) => {
        // 注：取不到就关掉抽屉 —— 留一个空壳抽屉，用户只会以为界面坏了
        this.detailOpen.set(false);
        this.msgSrv.error(apiErrorMessage(err, '加载网络详情失败，请稍后重试！'));
      },
    });
  }

  /** 关闭详情抽屉 */
  closeDetail(): void {
    this.detailOpen.set(false);
  }

  /**
   * 创建时间 → 展示文本
   *
   * @param value RFC3339 字符串
   * @returns 本地时间文本
   */
  createdText(value: string): string {
    return isoTextOf(value);
  }
}
