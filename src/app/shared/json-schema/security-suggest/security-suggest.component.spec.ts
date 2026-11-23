import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DataSecuritySuggestComponent } from './security-suggest.component';
import { SecuritySuggestStore } from './security-suggest.store';

/**
 * 联想输入框测试
 *
 * 注 1：直调用例验证三条行为 —— 输入进 store、选中回填**规范代码**、回车不被重复消费
 * 注 2：另有一条真实渲染的用例，只为覆盖模板 —— 本组件被 `security-suggest.widget.spec` 之外的
 * 代码（K 线页）直接使用，模板零覆盖会白白拉低全局覆盖率
 */

/** store 替身 */
interface StoreStub {
  /** 候选 */
  options: WritableSignal<unknown[]>;
  /** 取数中 */
  loading: WritableSignal<boolean>;
  /** 输入变化 */
  search: (raw: string) => void;
  /** 收掉候选 */
  reset: () => void;
}

/**
 * 组装被测组件
 *
 * @param store store 替身
 * @returns 被测组件
 */
function componentOf(store: StoreStub): DataSecuritySuggestComponent {
  TestBed.configureTestingModule({
    providers: [{ provide: SecuritySuggestStore, useValue: store }],
  });
  return TestBed.runInInjectionContext(() => {
    /** 被测组件 */
    const component = new DataSecuritySuggestComponent();
    // 注：`model()` / `input()` / `output()` 在没有框架输入绑定时不会自己初始化，这里给最小可用值
    return component;
  });
}

/**
 * 构造输入事件
 *
 * @param value 输入框内容
 * @returns 事件替身
 */
function inputEventOf(value: string): Event {
  return { target: { value } } as unknown as Event;
}

describe('DataSecuritySuggestComponent', () => {
  /** store 替身 */
  let store: StoreStub;

  beforeEach(() => {
    store = {
      options: signal([]),
      loading: signal(false),
      search: vi.fn(),
      reset: vi.fn(),
    };
  });

  it('输入时同步自身值并把关键字交给 store（去空白由 store 做）', () => {
    /** 被测组件 */
    const component = componentOf(store);
    component.onInput(inputEventOf(' sh.600000'));
    expect(component.value()).toBe(' sh.600000');
    expect(store.search).toHaveBeenCalledWith(' sh.600000');
  });

  it('选中候选时回填规范代码，并收掉候选面板', () => {
    /** 被测组件 */
    const component = componentOf(store);
    /** 被选中的候选项 */
    const picked = vi.fn();
    component.picked.subscribe(picked);
    component.onPick({ nzValue: 'sh.600000' } as never);
    expect(component.value()).toBe('sh.600000');
    expect(store.reset).toHaveBeenCalled();
    expect(picked).toHaveBeenCalledWith('sh.600000');
  });

  it('候选值为空时忽略（nz-autocomplete 清空选择会触发一次）', () => {
    /** 被测组件 */
    const component = componentOf(store);
    /** 被选中的候选项 */
    const picked = vi.fn();
    component.picked.subscribe(picked);
    component.value.set('600000');
    component.onPick({ nzValue: '' } as never);
    expect(component.value()).toBe('600000');
    expect(picked).not.toHaveBeenCalled();
  });

  it('回车时若已被候选面板消费则不再抛给父组件（否则一次回车打两次请求）', () => {
    /** 被测组件 */
    const component = componentOf(store);
    /** 父组件收到的提交次数 */
    const submitted = vi.fn();
    component.submitted.subscribe(submitted);
    component.onEnter({ defaultPrevented: true } as unknown as Event);
    expect(submitted).not.toHaveBeenCalled();
    component.onEnter({ defaultPrevented: false } as unknown as Event);
    expect(submitted).toHaveBeenCalledTimes(1);
    expect(store.reset).toHaveBeenCalled();
  });

  it('渲染：候选有内容时回填值，输入事件透传给 store', () => {
    // 注：组件自己 `providers: [SecuritySuggestStore]`，要换成替身必须在创建前覆盖
    TestBed.overrideComponent(DataSecuritySuggestComponent, {
      set: { providers: [{ provide: SecuritySuggestStore, useValue: store }] },
    });
    store.options.set([{ code: 'sh.600000', name: '浦发银行', type: 'Stock' }]);
    /** 渲染后的组件 */
    const fixture = TestBed.createComponent(DataSecuritySuggestComponent);
    fixture.componentRef.setInput('value', 'sh.600000');
    fixture.componentRef.setInput('placeholder', '证券代码');
    fixture.detectChanges();
    /** 输入框 */
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('sh.600000');
    expect(input.placeholder).toBe('证券代码');
    input.value = 'sh.600';
    input.dispatchEvent(new Event('input'));
    expect(store.search).toHaveBeenCalledWith('sh.600');
    expect(fixture.componentInstance.value()).toBe('sh.600');
  });
});
