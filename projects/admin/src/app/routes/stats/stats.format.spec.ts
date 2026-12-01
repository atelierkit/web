import { describe, expect, it } from 'vitest';

import {
  knowledgeSummary,
  masteryLevelOf,
  overviewCards,
  percentText,
  percentValue,
} from './stats.format';
import type { KnowledgeStats, StatsOverview } from './stats.service';

/**
 * 造一份总览
 *
 * @param partial 覆盖字段
 * @returns 总览
 */
function overviewOf(partial: Partial<StatsOverview> = {}): StatsOverview {
  return {
    total: 10,
    confirmed: 3,
    reviewing: 4,
    mastered: 3,
    draft: 1,
    discarded: 2,
    due: 5,
    masteryRate: 0.3,
    totalReviews: 21,
    reviewedQuestions: 7,
    avgReviews: 3,
    recentReviewed: 4,
    days: 7,
    ...partial,
  };
}

describe('percentText', () => {
  it('保留一位小数并去掉 .0', () => {
    expect(percentText(0.5)).toBe('50%');
    expect(percentText(1 / 3)).toBe('33.3%');
    expect(percentText(1)).toBe('100%');
  });

  it('0、NaN 与越界值都有确定输出', () => {
    expect(percentText(0)).toBe('0%');
    expect(percentText(Number.NaN)).toBe('0%');
    expect(percentText(1.5)).toBe('100%');
    expect(percentText(-1)).toBe('0%');
  });
});

describe('percentValue', () => {
  it('转成 0–100 的整数', () => {
    expect(percentValue(0.5)).toBe(50);
    expect(percentValue(1 / 3)).toBe(33);
    expect(percentValue(2)).toBe(100);
    expect(percentValue(Number.NaN)).toBe(0);
  });
});

describe('overviewCards', () => {
  it('六张卡片按口径展示', () => {
    const cards = overviewCards(overviewOf());

    expect(cards.map((item) => item.label)).toEqual([
      '掌握率',
      '参与统计',
      '今日到期',
      '累计复习',
      '近 7 天复习',
      '待确认 / 已丢弃',
    ]);
    expect(cards[0]).toMatchObject({ value: '30%', hint: '已掌握 3 / 10 题' });
    expect(cards[2].value).toBe('5 题');
    expect(cards[4]).toMatchObject({ value: '4 题' });
    expect(cards[5]).toMatchObject({ value: '1 / 2' });
  });

  it('窗口天数跟随接口返回', () => {
    const cards = overviewCards(overviewOf({ days: 30 }));

    expect(cards[4].label).toBe('近 30 天复习');
  });
});

describe('knowledgeSummary', () => {
  it('没有数据时给出明确提示', () => {
    expect(knowledgeSummary({ total: 0, classified: 0, unclassified: 0, data: [] })).toBe(
      '还没有参与统计的题目。',
    );
  });

  it('有数据时说明归类情况与重复计数规则', () => {
    const stats: KnowledgeStats = {
      total: 10,
      classified: 8,
      unclassified: 2,
      data: [],
    };

    expect(knowledgeSummary(stats)).toContain('8 题已归类');
    expect(knowledgeSummary(stats)).toContain('2 题未归类');
    expect(knowledgeSummary(stats)).toContain('各计一次');
  });
});

describe('masteryLevelOf', () => {
  it('40% 以下 low、40–79% mid、80% 以上 good', () => {
    expect(masteryLevelOf(0.39)).toBe('low');
    expect(masteryLevelOf(0.4)).toBe('mid');
    expect(masteryLevelOf(0.79)).toBe('mid');
    expect(masteryLevelOf(0.8)).toBe('good');
    expect(masteryLevelOf(Number.NaN)).toBe('low');
  });
});
