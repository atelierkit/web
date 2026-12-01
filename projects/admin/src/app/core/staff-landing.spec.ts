import { describe, expect, it } from 'vitest';

import {
  canEnterAdminArea,
  landingUrlOf,
  STAFF_CHILDREN,
  STAFF_HOME,
  STAFF_STATS,
} from './staff-landing';

describe('landingUrlOf', () => {
  it('管理员进仪表板', () => {
    expect(landingUrlOf(['admin'])).toBe(STAFF_HOME);
  });

  it('家长进「我的孩子」', () => {
    expect(landingUrlOf(['parent'])).toBe(STAFF_CHILDREN);
  });

  it('同时具备 admin 与 parent 时按管理员处理', () => {
    expect(landingUrlOf(['parent', 'admin'])).toBe(STAFF_HOME);
  });

  it('没有角色（或学生误入员工端）落到只读统计，不进管理员区域', () => {
    expect(landingUrlOf([])).toBe(STAFF_STATS);
    expect(landingUrlOf(['student'])).toBe(STAFF_STATS);
  });
});

describe('canEnterAdminArea', () => {
  it('只认 admin 角色', () => {
    expect(canEnterAdminArea(['admin'])).toBe(true);
    expect(canEnterAdminArea(['admin', 'teacher'])).toBe(true);
    expect(canEnterAdminArea(['parent'])).toBe(false);
    expect(canEnterAdminArea(['teacher'])).toBe(false);
    expect(canEnterAdminArea([])).toBe(false);
  });
});
