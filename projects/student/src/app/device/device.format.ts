/** 密钥状态 */
export type KeyState = 'active' | 'revoked' | 'expired';

/** 页面上一把密钥的展示信息 */
export interface KeyRow {
  /** 原始视图 */
  id: number;
  /** 名称 */
  name: string;
  /** 可见前缀 */
  keyPrefix: string;
  /** 状态 */
  state: KeyState;
  /** 状态文案 */
  stateLabel: string;
  /** 签发日期 */
  createdText: string;
  /** 最近使用文案 */
  lastUsedText: string;
  /** 有效期文案 */
  expiryText: string;
}

/**
 * 格式化日期
 *
 * 注：手工拼 `yyyy-MM-dd` 而不用 `toLocaleDateString()` —— 后者受浏览器语言影响，
 * 同一份数据在不同设备上会显示成 `12/2/2026` 或 `2026/12/2`，与页面其它日期不一致
 *
 * @param ms 毫秒时间戳，0 表示没有
 * @returns 日期文本，入参为 0 时返回空串
 */
export function dateTextOf(ms: number): string {
  if (!ms) {
    return '';
  }
  const date = new Date(ms);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * 判定密钥状态
 *
 * 优先级：已撤销 > 已过期 > 有效。撤销是人为决定，即使同时也到期了也该显示"已撤销"。
 *
 * @param key 密钥视图
 * @param now 当前时间
 * @returns 状态
 */
export function keyStateOf(key: { expiresAt: number; revokedAt: number }, now: number): KeyState {
  if (key.revokedAt > 0) {
    return 'revoked';
  }
  if (key.expiresAt > 0 && key.expiresAt <= now) {
    return 'expired';
  }
  return 'active';
}

/**
 * 状态文案
 *
 * @param state 状态
 * @returns 中文文案
 */
export function keyStateLabelOf(state: KeyState): string {
  if (state === 'revoked') {
    return '已撤销';
  }
  if (state === 'expired') {
    return '已过期';
  }
  return '有效';
}

/**
 * 有效期文案
 *
 * 注：`expiresAt = 0` 是"长期有效"而不是"1970 年过期" —— 这两个值在库里只差一个分支，
 * 显示错了会让学生以为密钥早就失效。
 *
 * @param key 密钥视图
 * @param now 当前时间
 * @returns 有效期文案
 */
export function expiryTextOf(key: { expiresAt: number; revokedAt: number }, now: number): string {
  if (key.revokedAt > 0) {
    return '已撤销';
  }
  if (key.expiresAt === 0) {
    return '长期有效';
  }
  if (key.expiresAt <= now) {
    return '已过期';
  }
  return `${dateTextOf(key.expiresAt)} 到期`;
}

/**
 * 最近使用文案
 *
 * @param lastUsedAt 最近使用时间，0 表示从未用过
 * @returns 文案
 */
export function lastUsedTextOf(lastUsedAt: number): string {
  return lastUsedAt ? `${dateTextOf(lastUsedAt)} 使用过` : '从未使用';
}

/**
 * 下载文件名
 *
 * 注：带前缀而不是固定名 —— 学生可能签多把，固定名在下载目录里会变成
 * `capture.env (1)`、`capture.env (2)`，分不清哪把是哪台机器。
 *
 * @param keyPrefix 可见前缀（`wqk_` + 8 位）
 * @returns 文件名
 */
export function fileNameOf(keyPrefix: string): string {
  const suffix = keyPrefix.replace(/^wqk_/, '') || 'key';
  return `teach-capture-${suffix}.env`;
}

/**
 * 把密钥列表转成展示行
 *
 * @param keys 密钥视图列表
 * @param now 当前时间
 * @returns 展示行
 */
export function rowsOf(
  keys: ReadonlyArray<{
    id: number;
    name: string;
    keyPrefix: string;
    expiresAt: number;
    revokedAt: number;
    lastUsedAt: number;
    createdAt: number;
  }>,
  now: number,
): KeyRow[] {
  return keys.map((key) => {
    const state = keyStateOf(key, now);
    return {
      id: key.id,
      name: key.name || '未命名设备',
      keyPrefix: key.keyPrefix,
      state,
      stateLabel: keyStateLabelOf(state),
      createdText: dateTextOf(key.createdAt),
      lastUsedText: lastUsedTextOf(key.lastUsedAt),
      expiryText: expiryTextOf(key, now),
    };
  });
}

/**
 * 数还有几把可用
 *
 * @param rows 展示行
 * @returns 有效数量
 */
export function activeCountOf(rows: readonly KeyRow[]): number {
  return rows.filter((row) => row.state === 'active').length;
}
