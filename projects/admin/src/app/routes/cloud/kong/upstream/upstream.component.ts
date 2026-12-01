import { ChangeDetectionStrategy, Component, type Type } from '@angular/core';
import type { STColumn, STColumnButton } from '@delon/abc/st';
import { SHARED_IMPORTS } from '@shared';

import { KongObjectComponent } from '../object/object.component';
import type { KongObject } from '../object/object.types';
import { KongUpstreamEditComponent } from './edit/upstream-edit.component';
import { KongTargetComponent, type KongTargetData } from './target/target.component';

/** KONG 上游管理组件 */
@Component({
  selector: 'kong-upstream',
  templateUrl: '../object/object.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class KongUpstreamComponent extends KongObjectComponent {
  override readonly type = 'upstreams' as const;
  override readonly name = '上游';

  /** 业务列 */
  protected override businessColumns(): STColumn[] {
    return [
      { title: '名称', index: 'name' },
      { title: '负载均衡算法', index: 'algorithm' },
      { title: '主机头', index: 'host_header' },
    ];
  }

  /**
   * 额外操作按钮
   *
   * 注：目标（target）是上游的嵌套资源，没有自己的标签页，只能从这里进
   *
   * @returns 操作列按钮
   */
  protected override extraButtons(): STColumnButton[] {
    return [
      {
        text: '目标',
        type: 'link',
        click: (record) => this.openTargets(record as KongObject),
      },
    ];
  }

  /** 编辑弹窗组件 */
  protected override editComponent(): Type<unknown> {
    return KongUpstreamEditComponent;
  }

  /**
   * 打开目标管理弹窗
   *
   * 注：请求要带上游ID，故没有 id 的记录（理论不会有）直接忽略，不发一个注定 400 的请求
   *
   * @param record 上游记录
   */
  private openTargets(record: KongObject): void {
    /** 上游ID */
    const id = typeof record['id'] === 'string' ? record['id'] : '';
    if (id === '') {
      return;
    }
    /** 上游名称，注：只用在标题与提示里 */
    const upstreamName = typeof record['name'] === 'string' ? record['name'] : id;
    /** 弹窗入参 */
    const data: KongTargetData = {
      kongId: this.kongId,
      upstreamId: id,
      upstreamName,
    };
    this.dialog(KongTargetComponent, data, `目标 · ${upstreamName}`, 720);
  }
}
