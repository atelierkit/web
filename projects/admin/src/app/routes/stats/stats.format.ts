import type { KnowledgeStats, StatsOverview } from './stats.service';

/** 总览卡片 */
export interface StatCard {
  /** 标题 */
  label: string;
  /** 主数值 */
  value: string;
  /** 补充说明 */
  hint: string;
  /** 视觉强调色 */
  tone: 'primary' | 'success' | 'warning' | 'default';
}

/**
 * 比例转百分比文案
 *
 * 注：0.5 → `50%`、1/3 → `33.3%`；保留一位小数并去掉 `.0`，
 * 免得“掌握率 100.0%”看起来像精度很高的统计。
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
 * 比例转 0–100 的数值（进度条宽度、卡片进度用）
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
 * 总览卡片
 *
 * @param overview 总览数据
 * @returns 卡片列表
 */
export function overviewCards(overview: StatsOverview): StatCard[] {
  return [
    {
      label: '掌握率',
      value: percentText(overview.masteryRate),
      hint: `已掌握 ${overview.mastered} / ${overview.total} 题`,
      tone: 'primary',
    },
    {
      label: '参与统计',
      value: `${overview.total} 题`,
      hint: `复习中 ${overview.reviewing} · 已确认 ${overview.confirmed}`,
      tone: 'default',
    },
    {
      label: '今日到期',
      value: `${overview.due} 题`,
      hint: '含历史待复习（未排期）的题',
      tone: 'warning',
    },
    {
      label: '累计复习',
      value: `${overview.totalReviews} 次`,
      hint: `平均 ${overview.avgReviews} 次/题`,
      tone: 'default',
    },
    {
      label: `近 ${overview.days} 天复习`,
      value: `${overview.recentReviewed} 题`,
      hint: '按题目去重，不是复习次数',
      tone: 'success',
    },
    {
      label: '待确认 / 已丢弃',
      value: `${overview.draft} / ${overview.discarded}`,
      hint: '不参与掌握率',
      tone: 'default',
    },
  ];
}

/**
 * 知识点分布的说明文案
 *
 * @param stats 分布
 * @returns 说明
 */
export function knowledgeSummary(stats: KnowledgeStats): string {
  if (stats.total === 0) {
    return '还没有参与统计的题目。';
  }
  return `共 ${stats.total} 题：${stats.classified} 题已归类，${stats.unclassified} 题未归类；一题多知识点会在多行各计一次。`;
}

/**
 * 掌握率的语义档位，注：用于表格里的标签色
 *
 * @param rate 0–1
 * @returns `good`（≥80%）/ `mid`（≥40%）/ `low`
 */
export function masteryLevelOf(rate: number): 'good' | 'mid' | 'low' {
  if (!Number.isFinite(rate) || rate < 0.4) {
    return 'low';
  }
  return rate >= 0.8 ? 'good' : 'mid';
}
