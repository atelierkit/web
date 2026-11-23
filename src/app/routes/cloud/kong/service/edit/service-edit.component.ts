import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { ErrorData, FormProperty, PropertyGroup, SFSchema, SFUISchema } from '@delon/form';
import { SHARED_IMPORTS } from '@shared';
import { catchError, map, of, shareReplay } from 'rxjs';

import { detectHostType, serviceFormValue, servicePayload } from './service-edit.format';
import { KongObjectEditComponent } from '../../object/edit/object-edit.component';
import type { KongObject } from '../../object/object.types';

/** KONG 服务编辑弹窗 */
@Component({
  selector: 'kong-service-edit',
  templateUrl: '../../object/edit/object-edit.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class KongServiceEditComponent extends KongObjectEditComponent {
  override readonly name = '服务';

  /**
   * 上游名称清单
   *
   * 注：回填时要靠它判定 service 是「地址」还是「上游」形态 —— Kong 没有 upstream 字段，
   * 指向上游只是 host 恰好等于上游名
   */
  private readonly upstreamNames = signal<readonly string[]>([]);

  /**
   * 上游清单
   *
   * 注：`shareReplay` 让「回填判定」与「下拉数据源」共用同一次请求；
   * 取不到上游不该挡住编辑地址形态，故降级成空清单
   */
  private readonly upstreams$ = this.objectSrv
    .objects<Record<string, unknown>>(this.kongId, 'upstreams')
    .pipe(
      map((rows) =>
        rows
          .map((row) => (typeof row['name'] === 'string' ? row['name'] : ''))
          .filter((name) => name !== ''),
      ),
      catchError(() => of([] as string[])),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

  /** 表单 schema */
  override readonly schema: SFSchema = {
    properties: {
      name: { type: 'string', title: '名称', maxLength: 200 },
      host_type: {
        type: 'string',
        title: '后端类型',
        default: 'url',
        description: '选「上游」时由该上游下的目标提供真实后端',
        enum: [
          { label: '地址', value: 'url' },
          { label: '上游', value: 'upstream' },
        ],
      },
      url: {
        type: 'string',
        title: '地址',
        description: '协议://主机:端口/路径，如 http://127.0.0.1:8080/api',
      },
      upstream: {
        type: 'string',
        title: '上游',
        description: '选择本网关的上游，端口由目标决定',
      },
      protocol: {
        type: 'string',
        title: '协议',
        default: 'http',
        enum: [
          { label: 'HTTP', value: 'http' },
          { label: 'HTTPS', value: 'https' },
        ],
      },
      port: { type: 'number', title: '端口', default: 80, minimum: 1, maximum: 65535 },
      connect_timeout: { type: 'number', title: '连接超时', minimum: 1 },
      read_timeout: { type: 'number', title: '读超时', minimum: 1 },
      write_timeout: { type: 'number', title: '写超时', minimum: 1 },
      retries: { type: 'number', title: '重试次数', minimum: 0 },
      enabled: { type: 'boolean', title: '启用' },
    },
    required: ['name', 'host_type'],
  };

  /** 表单样式 */
  override readonly ui: SFUISchema = {
    '*': { spanLabelFixed: 100, spanLabel: 6, spanControl: 18, grid: { span: 12 } },
    $name: { grid: { span: 12 } },
    $host_type: { widget: 'radio', grid: { span: 24 } },
    $url: {
      grid: { span: 24 },
      visibleIf: { host_type: ['url'] },
      validator: this.requiredOf('url'),
    },
    $upstream: {
      widget: 'select',
      grid: { span: 24 },
      visibleIf: { host_type: ['upstream'] },
      asyncData: () =>
        this.upstreams$.pipe(map((names) => names.map((name) => ({ label: name, value: name })))),
      validator: this.requiredOf('upstream'),
    },
    $protocol: { widget: 'select', grid: { span: 8 }, visibleIf: { host_type: ['upstream'] } },
    $port: { grid: { span: 8 }, visibleIf: { host_type: ['upstream'] } },
    $connect_timeout: { grid: { span: 6 } },
    $read_timeout: { grid: { span: 6 } },
    $write_timeout: { grid: { span: 6 } },
    $retries: { grid: { span: 6 } },
  };

  /** 页面初始化，注：先取上游清单再读详情 —— 回填要靠清单判形态 */
  override ngOnInit(): void {
    this.upstreams$.subscribe((names) => {
      this.upstreamNames.set(names);
      super.ngOnInit();
    });
  }

  /**
   * 详情 → 表单值
   *
   * @param row 详情
   * @returns 表单初值
   */
  protected override normalize(row: KongObject): Record<string, unknown> {
    /** 服务的主机字段，注：Kong 用 host 指向上游名 */
    const host = typeof row['host'] === 'string' ? row['host'] : '';
    return serviceFormValue(row, detectHostType(host, this.upstreamNames()));
  }

  /**
   * 表单值 → 提交数据
   *
   * @param value 表单值
   * @returns 提交给 Kong 的服务数据
   */
  protected override payload(value: Record<string, unknown>): Record<string, unknown> {
    return servicePayload(value);
  }

  /**
   * 条件必填
   *
   * 注 1：`url` 与 `upstream` 同一时刻只有一个可见，用 schema 的 `required` 会把隐藏的那个也卡住，
   * 故改成按当前形态判断的字段级校验
   * 注 2：错误文案由 `message` 直接给出（`keyword` 留空），否则 SF 会去内置错误表里找对应词条
   *
   * @param field 字段名
   * @returns SF 字段校验器
   */
  private requiredOf(
    field: 'url' | 'upstream',
  ): (value: unknown, property: FormProperty, form: PropertyGroup) => ErrorData[] {
    return (value, _property, form) => {
      // 当前形态，注：未选时按「地址」处理（与 schema 的 default 一致）
      const hostType = form.value?.['host_type'] ?? 'url';
      if (hostType !== field) {
        return [];
      }
      /** 表单里的原始值 */
      const raw = typeof value === 'string' ? value.trim() : value;
      if (raw !== undefined && raw !== null && raw !== '') {
        return [];
      }
      return [{ message: field === 'url' ? '请填写后端地址！' : '请选择上游！' }];
    };
  }
}
