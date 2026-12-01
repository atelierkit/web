import { describe, expect, it } from 'vitest';

import {
  buildUpdatePayload,
  buildWrongQuestionQuery,
  canConfirm,
  canDiscard,
  canEdit,
  causeText,
  confidenceText,
  detailFields,
  editFormOf,
  listToText,
  masteryText,
  nodeText,
  optionsText,
  optionsToText,
  parseList,
  parseOptions,
  stemBrief,
  studentText,
  timeText,
} from './wrong-question.format';
import type { WrongQuestionRow } from './wrong-question.service';

/**
 * 造一条错题记录
 *
 * @param partial 覆盖字段
 * @returns 错题记录
 */
function rowOf(partial: Partial<WrongQuestionRow> = {}): WrongQuestionRow {
  return {
    id: 21,
    studentId: 1,
    imageId: 5,
    seq: 2,
    type: 'choice',
    stem: '下列分数中最大的是',
    stemLatex: '',
    options: [
      { key: 'A', text: '1/2' },
      { key: 'B', text: '2/3' },
    ],
    answer: 'B',
    studentAnswer: 'A',
    answerStruck: false,
    complete: true,
    verdict: 'wrong',
    nodeIds: ['math-g8-fraction'],
    causeTags: ['calc'],
    difficulty: 3,
    confidence: 0.875,
    status: 'draft',
    mastery: 0,
    masterySource: '',
    reviewCount: 0,
    lastReviewAt: 0,
    createdAt: 1_765_000_000_000,
    updatedAt: 1_765_000_100_000,
    ...partial,
  };
}

describe('查询条件组装', () => {
  it('空表单只留分页参数（空值不能进 params）', () => {
    expect(buildWrongQuestionQuery({}, 1, 20)).toEqual({
      studentId: undefined,
      status: undefined,
      verdict: undefined,
      keyword: undefined,
      pi: 1,
      ps: 20,
    });
  });

  it('关键字两端去空白；纯空白等于没传', () => {
    expect(buildWrongQuestionQuery({ keyword: '  分数  ' }, 1, 20).keyword).toBe('分数');
    expect(buildWrongQuestionQuery({ keyword: '   ' }, 1, 20).keyword).toBeUndefined();
  });

  it('学生ID 为 0 视为未选', () => {
    expect(buildWrongQuestionQuery({ studentId: 0 }, 1, 20).studentId).toBeUndefined();
    expect(buildWrongQuestionQuery({ studentId: 3 }, 1, 20).studentId).toBe(3);
  });

  it('状态与判定原样透传', () => {
    const query = buildWrongQuestionQuery({ status: 'draft', verdict: 'wrong' }, 2, 50);

    expect(query.status).toBe('draft');
    expect(query.verdict).toBe('wrong');
    expect(query.pi).toBe(2);
    expect(query.ps).toBe(50);
  });
});

describe('展示文案', () => {
  it('题干压平换行并按长度截断', () => {
    expect(stemBrief('第一行\n第二行')).toBe('第一行 第二行');
    expect(stemBrief('甲'.repeat(50))).toBe(`${'甲'.repeat(40)}…`);
    expect(stemBrief('')).toBe('（无题干）');
    expect(stemBrief(undefined)).toBe('（无题干）');
  });

  it('错因与知识点按中文展示，未知取值原样保留', () => {
    expect(causeText(['calc', 'careless'])).toBe('计算失误、粗心');
    expect(causeText(['mystery'])).toBe('mystery');
    expect(causeText([])).toBe('-');
    expect(nodeText(['a', 'b'])).toBe('a、b');
    expect(nodeText([])).toBe('-');
  });

  it('选项每行一个；无选项（填空/解答）为 -', () => {
    expect(
      optionsText([
        { key: 'A', text: '1/2' },
        { key: 'B', text: '2/3' },
      ]),
    ).toBe('A. 1/2\nB. 2/3');
    expect(optionsText(null)).toBe('-');
  });

  it('时间戳格式化，空值为 -', () => {
    expect(timeText(0)).toBe('-');
    expect(timeText(null)).toBe('-');
    expect(timeText(1_765_000_000_000)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('学生文案取不到姓名时回落到 fallback', () => {
    expect(studentText(1, { 1: '戚泽然' })).toBe('戚泽然');
    expect(studentText(2, { 1: '戚泽然' })).toBe('未知学生');
    expect(studentText(2, {}, '已删除的学生')).toBe('已删除的学生');
  });

  it('掌握度与置信度', () => {
    expect(masteryText(0, '')).toBe('未评估');
    expect(masteryText(60, 'parent')).toBe('60（家长评定）');
    expect(masteryText(60, '')).toBe('60');
    expect(confidenceText(0.875)).toBe('88%');
    expect(confidenceText(undefined)).toBe('-');
  });
});

describe('详情字段', () => {
  it('题干、选项、知识点占整行（两列布局里不被挤窄）', () => {
    const fields = detailFields(rowOf(), '戚泽然（八年级）');
    /** 按字段名取一项 */
    const fieldOf = (label: string): ReturnType<typeof fields.find> =>
      fields.find((item) => item.label === label);

    expect(fieldOf('题干')?.span).toBe(2);
    expect(fieldOf('选项')?.span).toBe(2);
    expect(fieldOf('知识点')?.span).toBe(2);
    expect(fieldOf('难度')?.span).toBeUndefined();
  });

  it('核心字段映射正确', () => {
    const fields = detailFields(rowOf(), '戚泽然（八年级）');
    /** 按字段名取值 */
    const valueOf = (label: string): string | undefined =>
      fields.find((item) => item.label === label)?.value;

    expect(valueOf('学生')).toBe('戚泽然（八年级）');
    expect(valueOf('题型')).toBe('选择');
    expect(valueOf('状态')).toBe('待确认');
    expect(valueOf('判定')).toBe('做错');
    expect(valueOf('正确答案')).toBe('B');
    expect(valueOf('错因')).toBe('计算失误');
    expect(valueOf('知识点')).toBe('math-g8-fraction');
    expect(valueOf('难度')).toBe('3 / 5');
    expect(valueOf('复习次数')).toBe('0');
    expect(valueOf('识别置信度')).toBe('88%');
  });

  it('作答被划掉时明确标注（不能当作有效答案）', () => {
    const struck = detailFields(rowOf({ answerStruck: true }), '学生');
    const plain = detailFields(rowOf(), '学生');
    /** 按字段名取值 */
    const valueOf = (fields: ReturnType<typeof detailFields>, label: string): string | undefined =>
      fields.find((item) => item.label === label)?.value;

    expect(valueOf(struck, '学生作答')).toBe('A（已被划掉）');
    expect(valueOf(plain, '学生作答')).toBe('A');
  });

  it('来源图片：有图给 ID 与题号，无图为手动录入', () => {
    const withImage = detailFields(rowOf(), '学生');
    const manual = detailFields(rowOf({ imageId: null }), '学生');
    /** 按字段名取值 */
    const valueOf = (fields: ReturnType<typeof detailFields>, label: string): string | undefined =>
      fields.find((item) => item.label === label)?.value;

    expect(valueOf(withImage, '来源图片')).toBe('图片 #5（第 2 题）');
    expect(valueOf(manual, '来源图片')).toBe('手动录入');
  });

  it('空作答与空答案显示为 -（不显示 undefined）', () => {
    const fields = detailFields(rowOf({ answer: '', studentAnswer: '' }), '学生');
    /** 按字段名取值 */
    const valueOf = (label: string): string | undefined =>
      fields.find((item) => item.label === label)?.value;

    expect(valueOf('正确答案')).toBe('-');
    expect(valueOf('学生作答')).toBe('-');
  });
});

describe('操作可用性（与后端状态机一致）', () => {
  it('只有草稿可修正', () => {
    expect(canEdit('draft')).toBe(true);
    for (const status of ['confirmed', 'reviewing', 'mastered', 'discarded']) {
      expect(canEdit(status)).toBe(false);
    }
  });

  it('只有草稿可确认', () => {
    expect(canConfirm('draft')).toBe(true);
    expect(canConfirm('confirmed')).toBe(false);
  });

  it('草稿与已确认可丢弃，复习中/已掌握/已丢弃不可', () => {
    expect(canDiscard('draft')).toBe(true);
    expect(canDiscard('confirmed')).toBe(true);
    expect(canDiscard('reviewing')).toBe(false);
    expect(canDiscard('mastered')).toBe(false);
    expect(canDiscard('discarded')).toBe(false);
  });
});

describe('选项文本互转', () => {
  it('数组转文本：每行「键. 文本」', () => {
    expect(
      optionsToText([
        { key: 'A', text: '1/2' },
        { key: 'B', text: '2/3' },
      ]),
    ).toBe('A. 1/2\nB. 2/3');
    expect(optionsToText(null)).toBe('');
  });

  it('文本转数组：容忍常见的几种分隔符与空行', () => {
    expect(parseOptions('A. 1/2\n\nB、2/3\nC) 3/4').options).toEqual([
      { key: 'A', text: '1/2' },
      { key: 'B', text: '2/3' },
      { key: 'C', text: '3/4' },
    ]);
    expect(parseOptions('').options).toEqual([]);
  });

  it('解析不了的行要报出来，不能静默丢掉', () => {
    const parsed = parseOptions('A. 1/2\n随便写的一行');

    expect(parsed.options).toEqual([{ key: 'A', text: '1/2' }]);
    expect(parsed.invalid).toEqual(['随便写的一行']);
  });
});

describe('知识点文本互转', () => {
  it('数组转文本用顿号连接', () => {
    expect(listToText(['math-g8-linear', 'math-g8-ratio'])).toBe('math-g8-linear、math-g8-ratio');
    expect(listToText([])).toBe('');
  });

  it('文本转数组：顿号/中英文逗号/空白都认，且去重去空', () => {
    expect(parseList('a、b，c, d  a')).toEqual(['a', 'b', 'c', 'd']);
    expect(parseList('   ')).toEqual([]);
  });
});

describe('修正表单与提交内容', () => {
  it('记录转表单：选项与知识点变成文本', () => {
    const form = editFormOf(rowOf());

    expect(form.options).toBe('A. 1/2\nB. 2/3');
    expect(form.nodeIds).toBe('math-g8-fraction');
    expect(form.stem).toBe('下列分数中最大的是');
    expect(form.answerStruck).toBe(false);
  });

  it('提交内容：选项与知识点总是转成数组（清空即清空）', () => {
    const payload = buildUpdatePayload({
      type: 'choice',
      stem: '  改过的题干  ',
      options: '',
      nodeIds: '',
      causeTags: [],
    });

    expect(payload.stem).toBe('改过的题干');
    expect(payload.options).toEqual([]);
    expect(payload.nodeIds).toEqual([]);
    expect(payload.causeTags).toEqual([]);
    expect(payload.answerStruck).toBe(false);
  });

  it('提交内容：文本域里的选项解析成对象数组', () => {
    const payload = buildUpdatePayload({ options: 'A. 1/2\nB. 2/3', nodeIds: 'a、b' });

    expect(payload.options).toEqual([
      { key: 'A', text: '1/2' },
      { key: 'B', text: '2/3' },
    ]);
    expect(payload.nodeIds).toEqual(['a', 'b']);
  });
});
