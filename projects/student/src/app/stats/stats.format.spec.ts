import { describe, expect, it } from 'vitest';

import { dueHint, percentText, percentValue, ringGradient, weakPoints } from './stats.format';
import type { KnowledgeStatItem } from './stats.model';

/**
 * 造一个知识点
 *
 * @param partial 覆盖字段
 * @returns 知识点分布项
 */
function itemOf(partial: Partial<KnowledgeStatItem> = {}): KnowledgeStatItem {
  return {
    id: 'kp-1',
    name: '一元一次方程',
    total: 2,
    mastered: 0,
    masteryRate: 0,
    reviews: 0,
    ...partial,
  };
}

describe('percentText', () => {
  it('保留一位小数并去掉 .0', () => {
    expect(percentText(0.5)).toBe('50%');
    expect(percentText(1 / 3)).toBe('33.3%');
    expect(percentText(1)).toBe('100%');
  });

  it('NaN 与越界值有确定输出', () => {
    expect(percentText(Number.NaN)).toBe('0%');
    expect(percentText(2)).toBe('100%');
    expect(percentText(-0.2)).toBe('0%');
  });
});

describe('percentValue', () => {
  it('转成 0–100 的整数', () => {
    expect(percentValue(0.5)).toBe(50);
    expect(percentValue(1 / 3)).toBe(33);
    expect(percentValue(1)).toBe(100);
    expect(percentValue(Number.NaN)).toBe(0);
  });
});

describe('ringGradient', () => {
  it('按掌握率生成 conic-gradient', () => {
    expect(ringGradient(0.25)).toBe('conic-gradient(#3370ff 25%, #eef0f3 0)');
  });
});

describe('weakPoints', () => {
  it('掌握率升序、同率按题目数降序，并限制条数', () => {
    const items = [
      itemOf({ id: 'a', masteryRate: 0.5, total: 4 }),
      itemOf({ id: 'b', masteryRate: 0.2, total: 3 }),
      itemOf({ id: 'c', masteryRate: 0.5, total: 6 }),
      itemOf({ id: 'd', masteryRate: 0 }),
    ];

    expect(weakPoints(items, 3).map((item) => item.id)).toEqual(['d', 'b', 'c']);
  });

  it('已完全掌握的不算薄弱项', () => {
    expect(weakPoints([itemOf({ masteryRate: 1 })], 5)).toEqual([]);
  });

  it('没有题的项也排除', () => {
    expect(weakPoints([itemOf({ total: 0, masteryRate: 0 })], 5)).toEqual([]);
  });

  it('limit 为 0 时返回空数组', () => {
    expect(weakPoints([itemOf()], 0)).toEqual([]);
  });
});

describe('dueHint', () => {
  it('有题与没题给出不同文案', () => {
    expect(dueHint(0)).toBe('今天没有要复习的题，休息一下吧');
    expect(dueHint(3)).toBe('今天有 3 道题等你复习');
  });
});
