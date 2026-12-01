import { describe, expect, it } from 'vitest';

import {
  answerText,
  causeLabel,
  difficultyText,
  dueText,
  gradeLabel,
  gradeOfKey,
  optionLines,
  progressText,
  studentAnswerText,
} from './review.format';
import type { ReviewCard } from '../core/models';

/** 一天毫秒数 */
const DAY = 24 * 60 * 60 * 1000;
/** 测试时刻：2026-11-28 10:00 +08:00 */
const NOW = Date.UTC(2026, 10, 28, 2, 0, 0);
/** 当地当天 0 点 */
const TODAY = Date.UTC(2026, 10, 27, 16, 0, 0);

/**
 * 造一张复习卡片
 *
 * @param partial 覆盖字段
 * @returns 卡片
 */
function cardOf(partial: Partial<ReviewCard> = {}): ReviewCard {
  return {
    id: 21,
    stem: '下列分数中最大的是',
    options: null,
    answer: 'B',
    studentAnswer: 'A',
    answerStruck: false,
    nodeIds: [],
    causeTags: [],
    difficulty: 3,
    mastery: 0,
    reviewCount: 0,
    intervalDays: 0,
    nextReviewAt: 0,
    masteryHint: false,
    status: 'confirmed',
    ...partial,
  };
}

describe('gradeOfKey', () => {
  it('1/2/3 对应三档评分', () => {
    expect(gradeOfKey('1')).toBe('again');
    expect(gradeOfKey('2')).toBe('hard');
    expect(gradeOfKey('3')).toBe('good');
  });

  it('其它按键不触发评分', () => {
    expect(gradeOfKey('4')).toBeNull();
    expect(gradeOfKey('Enter')).toBeNull();
    expect(gradeOfKey('')).toBeNull();
  });
});

describe('文案', () => {
  it('评分与错因有中文文案', () => {
    expect(gradeLabel('good')).toBe('记住了');
    expect(causeLabel('calc')).toBe('计算失误');
  });

  it('未知错因原样返回，不显示 undefined', () => {
    expect(causeLabel('custom-tag')).toBe('custom-tag');
  });

  it('难度夹在 1–5', () => {
    expect(difficultyText(0)).toBe('难度 1/5');
    expect(difficultyText(9)).toBe('难度 5/5');
    expect(difficultyText(3)).toBe('难度 3/5');
  });
});

describe('optionLines', () => {
  it('每行一个选项', () => {
    expect(
      optionLines([
        { key: 'A', text: '1/2' },
        { key: 'B', text: '2/3' },
      ]),
    ).toEqual(['A. 1/2', 'B. 2/3']);
  });

  it('没有选项时返回空数组', () => {
    expect(optionLines(null)).toEqual([]);
  });
});

describe('progressText', () => {
  it('空队列显示 0 / 0', () => {
    expect(progressText(0, 0)).toBe('0 / 0');
  });

  it('下标从 0 开始，显示从 1 开始', () => {
    expect(progressText(0, 12)).toBe('1 / 12');
    expect(progressText(2, 12)).toBe('3 / 12');
  });

  it('越界时夹到总数，不显示 13 / 12', () => {
    expect(progressText(99, 12)).toBe('12 / 12');
  });
});

describe('dueText', () => {
  it('0 表示待复习', () => {
    expect(dueText(0, NOW)).toBe('待复习');
  });

  it('当天到期显示今天', () => {
    expect(dueText(TODAY, NOW)).toBe('今天');
    expect(dueText(TODAY - 3 * DAY, NOW)).toBe('今天');
  });

  it('次日与多日后', () => {
    expect(dueText(TODAY + DAY, NOW)).toBe('明天');
    expect(dueText(TODAY + 5 * DAY, NOW)).toBe('5 天后');
  });
});

describe('答案展示', () => {
  it('空答案给出明确提示，而不是空白', () => {
    expect(answerText(cardOf({ answer: '  ' }))).toBe('（未识别到答案，请口头核对）');
  });

  it('划掉的作答要标注出来', () => {
    expect(studentAnswerText(cardOf({ answerStruck: true }))).toBe('A（已划掉）');
  });

  it('没有作答时提示未记录', () => {
    expect(studentAnswerText(cardOf({ studentAnswer: '' }))).toBe('（未记录）');
  });
});
