import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  SECURITY_SUGGEST_DEBOUNCE,
  SECURITY_SUGGEST_FETCH,
  SecuritySuggestStore,
} from './security-suggest.store';
import type { SecurityOption } from './security-suggest.types';

/** 让 `debounceTime(0)` 的宏任务跑完（测试里把时延置 0，不睡真实计时器） */
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** 一条候选 */
const PUFA: SecurityOption = {
  code: 'sh.600000',
  name: '浦发银行',
  type: 'Stock',
  market: 'Shanghai',
};

describe('SecuritySuggestStore', () => {
  let store: SecuritySuggestStore;
  /** 取数替身，注：显式标注签名，`vi.fn()` 的默认类型 `Procedure | Constructable` 不可直接调用 */
  let fetch: ReturnType<typeof vi.fn<(keyword: string) => Observable<SecurityOption[]>>>;

  beforeEach(() => {
    fetch = vi.fn<(keyword: string) => Observable<SecurityOption[]>>(() => of([PUFA]));
    TestBed.configureTestingModule({
      providers: [
        SecuritySuggestStore,
        { provide: SECURITY_SUGGEST_DEBOUNCE, useValue: 0 },
        { provide: SECURITY_SUGGEST_FETCH, useValue: (keyword: string) => fetch(keyword) },
      ],
    });
    store = TestBed.inject(SecuritySuggestStore);
  });

  it('输入后按去空白的关键字取数，结果写入候选', async () => {
    /** 由用例控制何时返回的响应流 */
    const response = new Subject<SecurityOption[]>();
    fetch.mockReturnValue(response.asObservable());

    store.search(' 浦发 ');
    await tick();

    // 防抖结束后才进入「取数中」（时延内置 250ms，测试置 0）
    expect(fetch).toHaveBeenCalledWith('浦发');
    expect(store.loading()).toBe(true);

    response.next([PUFA]);
    response.complete();

    expect(store.options()).toEqual([PUFA]);
    expect(store.keyword()).toBe('浦发');
    expect(store.loading()).toBe(false);
    expect(store.empty()).toBe(false);
  });

  it('清空输入不发请求，并收掉已有候选', async () => {
    store.options.set([PUFA]);
    store.search('   ');
    await tick();

    expect(fetch).not.toHaveBeenCalled();
    expect(store.options()).toEqual([]);
    expect(store.loading()).toBe(false);
    // 没有关键字时不该显示「无匹配」
    expect(store.empty()).toBe(false);
  });

  it('连打时只发最后一次（前一次的候选不会后到覆盖）', async () => {
    store.search('6');
    store.search('600');
    await tick();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('600');
    expect(store.options()).toEqual([PUFA]);
  });

  it('取数失败静默为空候选（不抛错、不清掉输入）', async () => {
    fetch.mockReturnValue(throwError(() => new Error('boom')));

    store.search('pfyh');
    await tick();

    expect(store.options()).toEqual([]);
    expect(store.loading()).toBe(false);
    expect(store.keyword()).toBe('pfyh');
    // 有输入、查完了、但没候选 → 空态成立
    expect(store.empty()).toBe(true);
  });

  it('reset 收掉候选与关键字（选中一项后调用）', async () => {
    store.options.set([PUFA]);
    store.keyword.set('浦发');

    store.reset();
    await tick();

    expect(store.options()).toEqual([]);
    expect(store.keyword()).toBe('');
    expect(store.loading()).toBe(false);
  });
});
