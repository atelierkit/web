import { describe, expect, it } from 'vitest';

import {
  aliasesToText,
  buildCreatePayload,
  buildKnowledgeQuery,
  buildTogglePayload,
  buildUpdatePayload,
  checkId,
  formOf,
  normalizeId,
  parseAliases,
  statusText,
} from './knowledge.format';
import type { KnowledgeRow } from './knowledge.service';

/**
 * 造一个知识点
 *
 * @param partial 覆盖字段
 * @returns 知识点
 */
function rowOf(partial: Partial<KnowledgeRow> = {}): KnowledgeRow {
  return {
    id: 'math-g8-linear',
    name: '一元一次方程',
    subject: '数学',
    grade: '八年级',
    aliases: ['第3章 一元一次方程', '一元一次方程'],
    sort: 10,
    status: true,
    createdByUserId: 1,
    createdAt: 1_765_000_000_000,
    updatedAt: 1_765_000_100_000,
    ...partial,
  };
}

describe('别名文本互转', () => {
  it('一行一个别名', () => {
    expect(aliasesToText(['第3章 一元一次方程', '方程'])).toBe('第3章 一元一次方程\n方程');
    expect(aliasesToText([])).toBe('');
    expect(aliasesToText(null)).toBe('');
  });

  it('拆分不按空白切（别名内部的空格是内容）', () => {
    expect(parseAliases('第 3 章 一元一次方程')).toEqual(['第 3 章 一元一次方程']);
  });

  it('顿号 / 中英文逗号 / 分号 / 换行都认，且去重去空', () => {
    expect(parseAliases('甲、乙，丙,丁;戊；己\n庚\n\n甲')).toEqual([
      '甲',
      '乙',
      '丙',
      '丁',
      '戊',
      '己',
      '庚',
    ]);
    expect(parseAliases('   ')).toEqual([]);
  });
});

describe('编码校验', () => {
  it('归一化去空白并转小写', () => {
    expect(normalizeId('  Math-G8-Linear  ')).toBe('math-g8-linear');
    expect(normalizeId(undefined)).toBe('');
  });

  it('空编码报错', () => {
    expect(checkId('  ')).toBe('请填写知识点编码');
  });

  it('超过 64 字符报错', () => {
    expect(checkId('a'.repeat(65))).toContain('不能超过');
  });

  it.each(['一元一次方程', 'math g8', 'math_g8', 'math--g8', '-math', 'math-'])(
    '非法形态 %s 报错',
    (id) => {
      expect(checkId(id)).toContain('只能用小写字母');
    },
  );

  it('合法编码通过（含大小写混写）', () => {
    expect(checkId('Math-G8-Linear')).toBe('');
    expect(checkId('a1')).toBe('');
  });
});

describe('查询条件组装', () => {
  it('空表单只留分页', () => {
    expect(buildKnowledgeQuery({}, 1, 20)).toEqual({
      subject: undefined,
      keyword: undefined,
      status: undefined,
      pi: 1,
      ps: 20,
    });
  });

  it('状态下拉的字符串转成布尔，空串表示不限', () => {
    expect(buildKnowledgeQuery({ status: 'true' }, 1, 20).status).toBe(true);
    expect(buildKnowledgeQuery({ status: 'false' }, 1, 20).status).toBe(false);
    expect(buildKnowledgeQuery({ status: '' }, 1, 20).status).toBeUndefined();
  });

  it('学科与关键字去空白', () => {
    const query = buildKnowledgeQuery({ subject: ' 数学 ', keyword: ' 方程 ' }, 1, 20);

    expect(query.subject).toBe('数学');
    expect(query.keyword).toBe('方程');
  });
});

describe('表单与提交内容', () => {
  it('记录转表单：别名变成多行文本', () => {
    const form = formOf(rowOf());

    expect(form.id).toBe('math-g8-linear');
    expect(form.aliases).toBe('第3章 一元一次方程\n一元一次方程');
    expect(form.status).toBe(true);
  });

  it('新建提交内容：编码归一化、别名拆分、排序缺省 0', () => {
    const payload = buildCreatePayload({
      id: ' Math-G8-New ',
      name: '  新知识点  ',
      subject: ' 数学 ',
      grade: '',
      aliases: '别名一、别名二',
    });

    expect(payload).toEqual({
      id: 'math-g8-new',
      name: '新知识点',
      subject: '数学',
      grade: '',
      aliases: ['别名一', '别名二'],
      sort: 0,
    });
  });

  it('修改提交内容带上 status（缺省为启用）', () => {
    expect(buildUpdatePayload({ name: '名称' }).status).toBe(true);
    expect(buildUpdatePayload({ name: '名称', status: false }).status).toBe(false);
  });

  it('启停切换只翻转 status，其它字段原样带上', () => {
    const off = buildTogglePayload(rowOf());

    expect(off).toEqual({
      name: '一元一次方程',
      subject: '数学',
      grade: '八年级',
      aliases: ['第3章 一元一次方程', '一元一次方程'],
      sort: 10,
      status: false,
    });
    expect(buildTogglePayload(rowOf({ status: false })).status).toBe(true);
  });

  it('状态文案', () => {
    expect(statusText(true)).toBe('启用');
    expect(statusText(false)).toBe('停用');
  });
});
