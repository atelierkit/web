import { describe, expect, it } from 'vitest';

import {
  activeCountOf,
  dateTextOf,
  expiryTextOf,
  fileNameOf,
  keyStateLabelOf,
  keyStateOf,
  lastUsedTextOf,
  rowsOf,
} from './device.format';

/** 固定"现在"：2026-12-02 12:00（本地时区） */
const NOW = new Date(2026, 11, 2, 12, 0, 0).getTime();

/** 测试用的密钥字段 */
interface KeyFixture {
  /** Key ID */
  id: number;
  /** 名称 */
  name: string;
  /** 可见前缀 */
  keyPrefix: string;
  /** 过期时间 */
  expiresAt: number;
  /** 撤销时间 */
  revokedAt: number;
  /** 最近使用时间 */
  lastUsedAt: number;
  /** 签发时间 */
  createdAt: number;
}

/**
 * 造一把密钥
 *
 * @param partial 覆盖字段
 * @returns 密钥视图
 */
function keyOf(partial: Partial<KeyFixture> = {}): KeyFixture {
  return {
    id: 1,
    name: '我的电脑',
    keyPrefix: 'wqk_abcd1234',
    expiresAt: 0,
    revokedAt: 0,
    lastUsedAt: 0,
    createdAt: NOW,
    ...partial,
  };
}

describe('日期格式化', () => {
  it('0 表示没有，返回空串而不是 1970-01-01', () => {
    expect(dateTextOf(0)).toBe('');
  });

  it('按 yyyy-MM-dd 输出，不受浏览器语言影响', () => {
    expect(dateTextOf(new Date(2026, 0, 5).getTime())).toBe('2026-01-05');
  });
});

describe('密钥状态', () => {
  it('长期有效（expiresAt = 0）是有效，不是过期', () => {
    expect(keyStateOf(keyOf(), NOW)).toBe('active');
  });

  it('已撤销优先于已过期 —— 撤销是人为决定', () => {
    expect(keyStateOf(keyOf({ revokedAt: NOW, expiresAt: NOW - 1 }), NOW)).toBe('revoked');
  });

  it('到期时间等于当前时刻即算过期', () => {
    expect(keyStateOf(keyOf({ expiresAt: NOW }), NOW)).toBe('expired');
  });

  it('未到期是有效', () => {
    expect(keyStateOf(keyOf({ expiresAt: NOW + 1000 }), NOW)).toBe('active');
  });

  it('状态文案齐全', () => {
    expect(keyStateLabelOf('active')).toBe('有效');
    expect(keyStateLabelOf('revoked')).toBe('已撤销');
    expect(keyStateLabelOf('expired')).toBe('已过期');
  });
});

describe('有效期文案', () => {
  it('长期有效', () => {
    expect(expiryTextOf(keyOf(), NOW)).toBe('长期有效');
  });

  it('给到期日', () => {
    expect(expiryTextOf(keyOf({ expiresAt: new Date(2027, 11, 2).getTime() }), NOW)).toBe(
      '2027-12-02 到期',
    );
  });

  it('已过期与已撤销各说各的', () => {
    expect(expiryTextOf(keyOf({ expiresAt: NOW - 1 }), NOW)).toBe('已过期');
    expect(expiryTextOf(keyOf({ revokedAt: NOW }), NOW)).toBe('已撤销');
  });
});

describe('最近使用', () => {
  it('从未使用', () => {
    expect(lastUsedTextOf(0)).toBe('从未使用');
  });

  it('用过则给日期', () => {
    expect(lastUsedTextOf(new Date(2026, 11, 1).getTime())).toBe('2026-12-01 使用过');
  });
});

describe('文件名', () => {
  it('带前缀，便于区分多台设备', () => {
    expect(fileNameOf('wqk_abcd1234')).toBe('teach-capture-abcd1234.env');
  });

  it('前缀异常时仍给出可用文件名', () => {
    expect(fileNameOf('')).toBe('teach-capture-key.env');
  });
});

describe('列表转展示行', () => {
  it('未命名的设备补默认名，并算好状态与文案', () => {
    const rows = rowsOf([keyOf({ name: '' })], NOW);

    expect(rows[0].name).toBe('未命名设备');
    expect(rows[0].stateLabel).toBe('有效');
    expect(rows[0].createdText).toBe('2026-12-02');
    expect(rows[0].lastUsedText).toBe('从未使用');
  });

  it('有效数量只数 active', () => {
    const rows = rowsOf(
      [
        keyOf({ id: 1 }),
        keyOf({ id: 2, revokedAt: NOW }),
        keyOf({ id: 3, expiresAt: NOW - 1 }),
        keyOf({ id: 4, expiresAt: NOW + 1000 }),
      ],
      NOW,
    );

    expect(activeCountOf(rows)).toBe(2);
  });
});
