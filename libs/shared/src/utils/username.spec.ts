import { describe, expect, it } from 'vitest';

import { checkUsername, normalizeUsername, USERNAME_MAX, USERNAME_MIN } from './username';

describe('normalizeUsername', () => {
  it('去首尾空格并转小写', () => {
    expect(normalizeUsername('  MarbleQi_01 ')).toBe('marbleqi_01');
  });

  it('空值归一化成空串（不抛错，交给 checkUsername 判必填）', () => {
    expect(normalizeUsername(null)).toBe('');
    expect(normalizeUsername(undefined)).toBe('');
    expect(normalizeUsername('   ')).toBe('');
  });
});

describe('checkUsername', () => {
  it('空值提示必填', () => {
    expect(checkUsername('')).toBe('请填写登录用户名');
    expect(checkUsername('   ')).toBe('请填写登录用户名');
  });

  it('长度边界：下限与上限可用，越界报错', () => {
    expect(checkUsername('a'.repeat(USERNAME_MIN))).toBeNull();
    expect(checkUsername('a'.repeat(USERNAME_MAX))).toBeNull();
    expect(checkUsername('a'.repeat(USERNAME_MIN - 1))).toBe(
      `登录用户名需为 ${USERNAME_MIN}-${USERNAME_MAX} 位字母、数字、下划线或短横线`,
    );
    expect(checkUsername('a'.repeat(USERNAME_MAX + 1))).not.toBeNull();
  });

  it('允许字母、数字、下划线与短横线（含大写输入）', () => {
    expect(checkUsername('Marble-Qi_01')).toBeNull();
  });

  it('空格、中文、点号等都不合法', () => {
    expect(checkUsername('marble qi')).not.toBeNull();
    expect(checkUsername('小明')).not.toBeNull();
    expect(checkUsername('marble.qi')).not.toBeNull();
  });
});
