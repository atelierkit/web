import { describe, expect, it } from 'vitest';

import {
  accountLabel,
  accountText,
  bindableAccounts,
  boundStudentOf,
  buildStudentPayload,
  buildStudentRows,
  checkStudentForm,
  isStudentAccount,
  studentFormOf,
} from './student.format';
import type { AccountRow, StudentRow } from './student.service';

/**
 * 造一个学生
 *
 * @param partial 覆盖字段
 * @returns 学生档案
 */
function studentOf(partial: Partial<StudentRow> = {}): StudentRow {
  return { id: 1, name: '戚泽然', grade: '八年级', accountUserId: null, createdAt: 0, ...partial };
}

/**
 * 造一个账号
 *
 * @param partial 覆盖字段
 * @returns 登录账号
 */
function accountOf(partial: Partial<AccountRow> = {}): AccountRow {
  return { id: 5, username: 'stu1', name: '戚泽然', status: true, roles: ['student'], ...partial };
}

describe('isStudentAccount', () => {
  it('只认 student 角色', () => {
    expect(isStudentAccount(accountOf())).toBe(true);
    expect(isStudentAccount(accountOf({ roles: ['parent'] }))).toBe(false);
    expect(isStudentAccount(accountOf({ roles: [] }))).toBe(false);
  });
});

describe('buildStudentRows', () => {
  it('把账号名拼到行上', () => {
    const rows = buildStudentRows([studentOf({ accountUserId: 5 })], [accountOf()]);

    expect(rows[0].accountUsername).toBe('stu1');
    expect(rows[0].accountName).toBe('戚泽然');
  });

  it('未绑定或账号已不存在时留空，不显示 undefined', () => {
    const rows = buildStudentRows(
      [studentOf({ id: 1 }), studentOf({ id: 2, accountUserId: 99 })],
      [accountOf()],
    );

    expect(rows[0].accountUsername).toBe('');
    expect(rows[1].accountUsername).toBe('');
  });
});

describe('boundStudentOf', () => {
  it('找到绑定该账号的学生', () => {
    expect(boundStudentOf(5, [studentOf({ id: 2, accountUserId: 5 })])?.id).toBe(2);
  });

  it('未绑定返回 null', () => {
    expect(boundStudentOf(5, [studentOf()])).toBeNull();
  });
});

describe('bindableAccounts', () => {
  const students = [studentOf({ id: 1 }), studentOf({ id: 2, accountUserId: 6 })];
  const accounts = [
    accountOf({ id: 5 }),
    accountOf({ id: 6, username: 'stu2' }),
    accountOf({ id: 7, username: 'parent1', roles: ['parent'] }),
  ];

  it('排除家长账号与已绑定其它学生的账号', () => {
    const list = bindableAccounts(accounts, students, 1);

    expect(list.map((item) => item.id)).toEqual([5]);
  });

  it('当前学生已绑定的账号仍保留（幂等重绑）', () => {
    const list = bindableAccounts(accounts, students, 2);

    expect(list.map((item) => item.id)).toEqual([5, 6]);
  });
});

describe('accountLabel / accountText', () => {
  it('昵称与登录名不同时一并显示', () => {
    expect(accountLabel(accountOf(), [], 1)).toBe('stu1（戚泽然）');
  });

  it('昵称等于登录名时不重复', () => {
    expect(accountLabel(accountOf({ name: 'stu1' }), [], 1)).toBe('stu1');
  });

  it('已绑定当前学生时标注出来', () => {
    expect(accountLabel(accountOf(), [studentOf({ accountUserId: 5 })], 1)).toBe(
      'stu1（戚泽然） · 当前已绑定',
    );
  });

  it('列表列未绑定显示「未绑定」', () => {
    const [row] = buildStudentRows([studentOf()], []);
    expect(accountText(row)).toBe('未绑定');
  });
});

describe('建档 / 编辑表单', () => {
  it('新建时初值为空，编辑时回填姓名与年级', () => {
    expect(studentFormOf(null)).toEqual({ name: '', grade: '' });
    expect(studentFormOf(studentOf({ name: '小明', grade: '七年级' }))).toEqual({
      name: '小明',
      grade: '七年级',
    });
  });

  it('姓名必填，纯空格也不行', () => {
    expect(checkStudentForm({ name: '', grade: '' })).toBe('请填写学生姓名');
    expect(checkStudentForm({ name: '   ', grade: '' })).toBe('请填写学生姓名');
  });

  it('姓名与年级都有长度上限', () => {
    expect(checkStudentForm({ name: '名'.repeat(51), grade: '' })).toBe('姓名不能超过 50 字');
    expect(checkStudentForm({ name: '小明', grade: '级'.repeat(51) })).toBe('年级不能超过 50 字');
  });

  it('合法表单通过', () => {
    expect(checkStudentForm({ name: '小明', grade: '七年级' })).toBeNull();
    expect(checkStudentForm({ name: '小明', grade: '' })).toBeNull();
  });

  it('提交前去掉两端空白（姓名中间的空格保留）', () => {
    expect(buildStudentPayload({ name: '  小明  ', grade: '  七年级 ' })).toEqual({
      name: '小明',
      grade: '七年级',
    });
  });
});
