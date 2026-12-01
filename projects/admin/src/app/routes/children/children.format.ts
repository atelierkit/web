import { percentText, percentValue } from '../stats/stats.format';
import type { StatsOverview } from '../stats/stats.service';
import type { StudentRow } from '../student/student.service';

/** 「我的孩子」卡片 */
export interface ChildCard {
  /** 学生ID */
  id: number;
  /** 姓名 */
  name: string;
  /** 年级 */
  grade: string;
  /** 掌握率文案 */
  masteryText: string;
  /** 掌握率数值 0–100（进度条宽度） */
  masteryValue: number;
  /** 参与统计题数 */
  total: number;
  /** 已掌握题数 */
  mastered: number;
  /** 今日待复习 */
  due: number;
  /** 最近 N 天复习题数 */
  recentReviewed: number;
  /** 统计窗口（天） */
  days: number;
}

/**
 * 组装一张卡片
 *
 * @param student 学生档案
 * @param overview 该学生的总览
 * @returns 卡片
 */
export function childCardOf(student: StudentRow, overview: StatsOverview): ChildCard {
  return {
    id: student.id,
    name: student.name,
    grade: student.grade,
    masteryText: percentText(overview.masteryRate),
    masteryValue: percentValue(overview.masteryRate),
    total: overview.total,
    mastered: overview.mastered,
    due: overview.due,
    recentReviewed: overview.recentReviewed,
    days: overview.days,
  };
}

/**
 * 批量组装卡片
 *
 * 注：拿不到总览的学生直接跳过（例如请求部分失败），不显示一张全是 0 的假卡片。
 *
 * @param students 学生档案
 * @param overviews 学生ID → 总览
 * @returns 卡片列表，保持学生顺序
 */
export function buildChildCards(
  students: StudentRow[],
  overviews: ReadonlyMap<number, StatsOverview>,
): ChildCard[] {
  const cards: ChildCard[] = [];
  for (const student of students) {
    const overview = overviews.get(student.id);
    if (overview) {
      cards.push(childCardOf(student, overview));
    }
  }
  return cards;
}
