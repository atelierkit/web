import { describe, expect, it } from 'vitest';

import {
  buildQuery,
  canLoadMore,
  knowledgeMapOf,
  knowledgeText,
  reviewText,
  statusLabel,
  statusTone,
} from './wrong-question.format';
import type { WrongQuestionItem } from './wrong-question.model';

/**
 * 造一道错题
 *
 * @param partial 覆盖字段
 * @returns 列表项
 */
function itemOf(partial: Partial<WrongQuestionItem> = {}): WrongQuestionItem {
  return {
    id: 1,
    stem: '下列分数中最大的是',
    options: null,
    answer: 'B',
    studentAnswer: 'A',
    answerStruck: false,
    nodeIds: [],
    causeTags: [],
    difficulty: 3,
    status: 'reviewing',
    mastery: 3,
    reviewCount: 2,
    nextReviewAt: 0,
    intervalDays: 1,
    hasAnalysis: true,
    ...partial,
  };
}

describe('statusLabel / statusTone', () => {
  it('三种可见状态有中文文案', () => {
    expect(statusLabel('confirmed')).toBe('已确认');
    expect(statusLabel('reviewing')).toBe('复习中');
    expect(statusLabel('mastered')).toBe('已掌握');
  });

  it('未知状态原样返回', () => {
    expect(statusLabel('archived')).toBe('archived');
  });

  it('复习中高亮、已掌握完成态、其余弱化', () => {
    expect(statusTone('reviewing')).toBe('active');
    expect(statusTone('mastered')).toBe('done');
    expect(statusTone('confirmed')).toBe('muted');
  });
});

describe('buildQuery', () => {
  it('默认带 draft=false，关键字去空白', () => {
    expect(buildQuery({ keyword: '  分数 ', status: 'all', nodeId: '' }, 1, 20)).toEqual({
      pi: 1,
      ps: 20,
      draft: 'false',
      keyword: '分数',
    });
  });

  it('status=all 不传状态，选了状态才传', () => {
    expect(buildQuery({ keyword: '', status: 'mastered', nodeId: '' }, 2, 20)).toEqual({
      pi: 2,
      ps: 20,
      draft: 'false',
      status: 'mastered',
    });
  });

  it('知识点为空不传', () => {
    expect(
      buildQuery({ keyword: '', status: 'all', nodeId: 'math-g8-linear' }, 1, 20),
    ).toMatchObject({ nodeId: 'math-g8-linear' });
    expect(buildQuery({ keyword: '', status: 'all', nodeId: '' }, 1, 20)).not.toHaveProperty(
      'nodeId',
    );
  });
});

describe('knowledgeText', () => {
  const names = new Map([
    ['A', '一元一次方程'],
    ['B', '分式'],
    ['C', '几何'],
  ]);

  it('没有知识点显示未归类', () => {
    expect(knowledgeText([], names)).toBe('未归类');
  });

  it('一个或两个直接列出', () => {
    expect(knowledgeText(['A'], names)).toBe('一元一次方程');
    expect(knowledgeText(['A', 'B'], names)).toBe('一元一次方程 / 分式');
  });

  it('超过两个只列前两个并给出数量', () => {
    expect(knowledgeText(['A', 'B', 'C'], names)).toBe('一元一次方程 / 分式 等 3 个');
  });

  it('词表里找不到的编码回落显示编码', () => {
    expect(knowledgeText(['missing'], names)).toBe('missing');
  });
});

describe('canLoadMore', () => {
  it('已加载数小于总数才能继续', () => {
    expect(canLoadMore(20, 35)).toBe(true);
    expect(canLoadMore(35, 35)).toBe(false);
    expect(canLoadMore(0, 0)).toBe(false);
  });
});

describe('knowledgeMapOf', () => {
  it('转成编码到名称的映射', () => {
    expect(knowledgeMapOf([{ id: 'A', name: '方程' }]).get('A')).toBe('方程');
  });
});

describe('reviewText', () => {
  it('复习过显示次数，没复习过给提示', () => {
    expect(reviewText(itemOf({ reviewCount: 3 }))).toBe('复习 3 次');
    expect(reviewText(itemOf({ reviewCount: 0 }))).toBe('还没复习');
  });
});
