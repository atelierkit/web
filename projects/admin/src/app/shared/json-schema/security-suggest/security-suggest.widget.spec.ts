import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  DelonFormModule,
  SFComponent,
  provideSFConfig,
  type SFSchema,
  type SFUISchema,
} from '@delon/form';
import { of, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DataSecuritySuggestComponent } from './security-suggest.component';
import { SECURITY_SUGGEST_DEBOUNCE, SECURITY_SUGGEST_FETCH } from './security-suggest.store';
import type { SecurityOption } from './security-suggest.types';
import { SecuritySuggestWidget } from './security-suggest.widget';

/**
 * 表单宿主：一个只有「证券代码」字段的查询表单
 *
 * 注：只有真渲染才能验证小部件与 `sf` 的接线（登记进注册表、字段值回填、选中后提交），
 * 直调用例做不到这一点
 */
@Component({
  template: `<sf
    [schema]="schema"
    [ui]="ui"
    [formData]="formData"
    button="none"
    (formSubmit)="submitted.set($event)"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DelonFormModule],
})
class HostComponent {
  /** 表单结构 */
  readonly schema: SFSchema = { properties: { keyword: { type: 'string' } } };
  /** 表单样式，注：`width` 是框架自带的表单项宽度（px） */
  readonly ui: SFUISchema = {
    $keyword: { widget: SecuritySuggestWidget.KEY, placeholder: '证券代码', width: 260 },
  };
  /** 初值 */
  readonly formData = { keyword: 'sh.600000' };
  /** 最近一次表单提交的值 */
  readonly submitted = signal<Record<string, unknown> | null>(null);
}

/**
 * 建立宿主组件
 *
 * @returns 渲染后的 fixture
 */
function hostOf(): ComponentFixture<HostComponent> {
  /** 宿主 fixture */
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  return fixture;
}

/**
 * 取表单实例
 *
 * @param fixture 宿主 fixture
 * @returns 渲染出的 `sf`
 */
function sfOf(fixture: ComponentFixture<HostComponent>): SFComponent {
  return fixture.debugElement.query(By.directive(SFComponent)).componentInstance as SFComponent;
}

describe('SecuritySuggestWidget（渲染接线）', () => {
  /** 取数替身 */
  const fetch = vi.fn<(keyword: string) => Observable<SecurityOption[]>>(() => of([]));

  beforeEach(() => {
    fetch.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideSFConfig({
          widgets: [{ KEY: SecuritySuggestWidget.KEY, type: SecuritySuggestWidget }],
        }),
        // 注：联想默认防抖 250ms，测试置 0 后只需等一个宏任务
        { provide: SECURITY_SUGGEST_DEBOUNCE, useValue: 0 },
        { provide: SECURITY_SUGGEST_FETCH, useValue: (keyword: string) => fetch(keyword) },
      ],
    });
  });

  it('按 KEY 注册后渲染出联想输入框，并回填字段初值', () => {
    /** 宿主 fixture */
    const fixture = hostOf();
    /** 渲染出的输入框 */
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement | null;
    expect(input).not.toBeNull();
    expect(input!.value).toBe('sh.600000');
    expect(input!.placeholder).toBe('证券代码');
  });

  it('手敲时把文本写回表单值，并按去空白后的关键字取数', async () => {
    /** 宿主 fixture */
    const fixture = hostOf();
    /** 输入框 */
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'sh.600';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(sfOf(fixture).value['keyword']).toBe('sh.600');
    // 注：取数在防抖之后（测试把时延置 0），等一个宏任务再断言
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetch).toHaveBeenCalledWith('sh.600');
  });

  it('选中候选后回填规范代码，并立即提交表单（选中即查询）', () => {
    /** 宿主 fixture */
    const fixture = hostOf();
    /** 渲染出的联想输入框 */
    const suggest = fixture.debugElement.query(By.directive(DataSecuritySuggestComponent))
      .componentInstance as DataSecuritySuggestComponent;
    suggest.onPick({ nzValue: 'sh.600000' } as never);
    fixture.detectChanges();
    expect(sfOf(fixture).value['keyword']).toBe('sh.600000');
    expect(fixture.componentInstance.submitted()).toEqual({ keyword: 'sh.600000' });
  });
});
