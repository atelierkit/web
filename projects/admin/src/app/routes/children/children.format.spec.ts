import { describe, expect, it } from 'vitest';

import { buildChildCards, childCardOf } from './children.format';
import type { StatsOverview } from '../stats/stats.service';
import type { StudentRow } from '../student/student.service';

/**
 * 造一个学生
 *
 * @param partial 覆盖字段
 * @returns 学生档案
 */
function studentOf(partial: Partial<StudentRow> = {}): StudentRow {
  return {
    id: 1,
    name: '戚泽然',
    grade: '八年级',
    accountUserId: 5,
    createdAt: 0,
    ...partial,
  };
}

/**
 * 造一份总览
 *
 * @param partial 覆盖字段
 * @returns 总览
 */
function overviewOf(partial: Partial<StatsOverview> = {}): StatsOverview {
  return {
    total: 10,
    confirmed: 2,
    reviewing: 5,
    mastered: 3,
    draft: 0,
    discarded: 0,
    due: 4,
    masteryRate: 0.3,
    totalReviews: 20,
    reviewedQuestions: 8,
    avgReviews: 2.5,
    recentReviewed: 3,
    days: 7,
    ...partial,
  };
}

describe('childCardOf', () => {
  it('把掌握率与复习量转成卡片字段', () => {
    const card = childCardOf(studentOf(), overviewOf());

    expect(card).toMatchObject({
      id: 1,
      name: '戚泽然',
      grade: '八年级',
      masteryText: '30%',
      masteryValue: 30,
      total: 10,
      mastered: 3,
      due: 4,
      recentReviewed: 3,
      days: 7,
    });
  });

  it('0 题时掌握率为 0%，进度条不出现 NaN', () => {
    const card = childCardOf(studentOf(), overviewOf({ total: 0, mastered: 0, masteryRate: 0 }));

    expect(card.masteryText).toBe('0%');
    expect(card.masteryValue).toBe(0);
  });
});

describe('buildChildCards', () => {
  it('按学生顺序组装，跳过没有总览的学生', () => {
    const students = [
      studentOf({ id: 1, name: '甲' }),
      studentOf({ id: 2, name: '乙' }),
      studentOf({ id: 3, name: '丙' }),
    ];
    const overviews = new Map([
      [1, overviewOf({ masteryRate: 0.5 })],
      [3, overviewOf({ masteryRate: 1 })],
    ]);

    const cards = buildChildCards(students, overviews);

    expect(cards.map((card) => card.name)).toEqual(['甲', '丙']);
    expect(cards[0].masteryText).toBe('50%');
    expect(cards[1].masteryText).toBe('100%');
  });

  it('没有学生时返回空数组', () => {
    expect(buildChildCards([], new Map())).toEqual([]);
  });
});
