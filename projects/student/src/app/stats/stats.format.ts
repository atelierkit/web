import type { KnowledgeStatItem } from './stats.model';

/**
 * 比例转百分比文案
 *
 * 注：保留一位小数并去掉 `.0`，避免“100.0%”这种看起来精度很高的写法。
 *
 * @param rate 0–1 的比例
 * @returns 百分比文案
 */
export function percentText(rate: number): string {
  if (!Number.isFinite(rate)) {
    return '0%';
  }
  const value = Math.min(1, Math.max(0, rate)) * 100;
  return `${value.toFixed(1).replace(/\.0$/, '')}%`;
}

/**
 * 比例转 0–100 的数值（用于进度条宽度、圆环角度）
 *
 * @param rate 0–1 的比例
 * @returns 0–100 的整数
 */
export function percentValue(rate: number): number {
  if (!Number.isFinite(rate)) {
    return 0;
  }
  return Math.round(Math.min(1, Math.max(0, rate)) * 100);
}

/**
 * 掌握率圆环的背景
 *
 * @param rate 0–1 的比例
 * @returns CSS `conic-gradient` 值
 */
export function ringGradient(rate: number): string {
  return `conic-gradient(#3370ff ${percentValue(rate)}%, #eef0f3 0)`;
}

/**
 * 薄弱知识点
 *
 * 规则：只看至少有一道题的；掌握率升序，同掌握率按题目数降序；只取未完全掌握的。
 * 注：已经 100% 的知识点放进“薄弱”会让人误解，宁可不显示。
 *
 * @param items 知识点分布
 * @param limit 最多取几个
 * @returns 薄弱知识点
 */
export function weakPoints(items: KnowledgeStatItem[], limit: number): KnowledgeStatItem[] {
  return items
    .filter((item) => item.total > 0 && item.masteryRate < 1)
    .sort((a, b) => a.masteryRate - b.masteryRate || b.total - a.total)
    .slice(0, Math.max(0, limit));
}

/**
 * 今日任务的说明文案
 *
 * @param due 今日待复习题数
 * @returns 文案
 */
export function dueHint(due: number): string {
  if (due <= 0) {
    return '今天没有要复习的题，休息一下吧';
  }
  return `今天有 ${due} 道题等你复习`;
}
