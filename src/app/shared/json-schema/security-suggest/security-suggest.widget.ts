import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import type { STColumnTag } from '@delon/abc/st';
import { ControlUIWidget, DelonFormModule, type SFUISchemaItem } from '@delon/form';

import { DataSecuritySuggestComponent } from './security-suggest.component';

/**
 * 证券代码联想小部件的 UI 配置
 *
 * 注：`ui: { $keyword: { widget: 'securitySuggest', placeholder: '...', width: 260 } }`
 *（`width` 是框架自带的表单项宽度，单位 px，这里不再另立同名属性）
 */
export interface SFSecuritySuggestWidgetSchema extends SFUISchemaItem {
  /** 占位文案，缺省 `证券代码或名称` */
  placeholder?: string;
  /** 类型枚举名 → 标签（`STColumnTag` 的形状），缺省原样显示枚举名 */
  typeTags?: STColumnTag;
}

/**
 * 证券代码联想小部件
 *
 * 注 1：本小部件**不自带取数逻辑**，直接复用同目录的 `data-security-suggest`
 * （防抖 / 只认最后一次 / 空输入不查库 / 失败静默 四条行为都在它的 store 里，此处不复制一份）
 * 注 2：取数入口是 `SECURITY_SUGGEST_FETCH` 令牌，由宿主注入 —— 本目录在 `shared`，
 * 不能反过来依赖 `routes` 的服务
 * 注 3：字段值永远是**规范代码**（`sh.600000`）。若按名称联想选中过，回填的是候选项的代码而不是展示文本，
 * 否则后端按代码精确查库会查不到、且不报错
 */
@Component({
  selector: 'sf-widget-security-suggest',
  template: `
    <sf-item-wrap
      [id]="id"
      [schema]="schema"
      [ui]="ui"
      [showError]="showError"
      [error]="error"
      [showTitle]="schema.title"
    >
      <data-security-suggest
        [typeTags]="typeTags()"
        [value]="text()"
        [placeholder]="placeholder()"
        [width]="inputWidth()"
        (valueChange)="onText($event)"
        (picked)="onPick($event)"
        (submitted)="submit()"
      />
    </sf-item-wrap>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DelonFormModule, DataSecuritySuggestComponent],
})
export class SecuritySuggestWidget extends ControlUIWidget<SFSecuritySuggestWidgetSchema> {
  /** 小部件 key，schema 里通过 `ui: { $字段: { widget: 'securitySuggest' } }` 指定 */
  static readonly KEY = 'securitySuggest';

  /** 输入框当前文本（可能与字段值不同：手敲过程中的中间态不写回表单） */
  readonly text = signal('');

  /** 占位文案 */
  readonly placeholder = computed(() => this.ui?.placeholder ?? '证券代码或名称');
  /** 类型标签表，缺省空表（候选里显示枚举名） */
  readonly typeTags = computed(() => this.ui?.typeTags ?? {});
  /**
   * 输入框宽度
   *
   * 注：表单已用 `ui.width`（px）定宽时，输入框撑满整格；否则沿用控件自身的 240px
   */
  readonly inputWidth = computed(() => (this.ui?.width ? '100%' : '240px'));

  /**
   * 字段值回填
   *
   * 注：框架在初始化与值变化时都会调；`null`/`undefined` 一律当作空串，否则输入框会显示 "null"
   *
   * @param value 字段值
   */
  override reset(value: string | null | undefined): void {
    this.text.set(value ?? '');
  }

  /**
   * 输入变化
   *
   * 注：手敲的每个字符都写回字段值（表单能拿到最新文本），但**不触发提交** ——
   * 与原来的页面行为一致，查询只在回车 / 点按钮 / 选中候选时发生
   *
   * @param value 输入框文本
   */
  onText(value: string): void {
    this.text.set(value);
    this.setValue(value);
  }

  /**
   * 选中候选项
   *
   * 注：回填后立刻提交表单，对齐原页面「选中即查询」的行为；
   * 小部件没有自己的输出，只能借父表单的提交通道（`onSubmit` 是 `SFComponent` 的公开方法）
   *
   * @param code 候选项的规范代码
   */
  onPick(code: string): void {
    this.text.set(code);
    this.setValue(code);
    this.submit();
  }

  /** 抛给父表单：回车（候选未选中时）与选中候选都走这里 */
  submit(): void {
    // 注：`onSubmit` 内部只做 preventDefault / stopPropagation / 校验 / emit，`Event` 不可取消也不会报错
    this.sfComp.onSubmit(new Event('submit'));
  }
}
