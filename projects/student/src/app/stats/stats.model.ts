/** 总览，注：字段与后端 `StatsOverview` 一一对应 */
export interface StatsOverview {
  /** 参与统计的题目数 */
  total: number;
  /** 已确认、未开始复习 */
  confirmed: number;
  /** 复习中 */
  reviewing: number;
  /** 已掌握 */
  mastered: number;
  /** 草稿 */
  draft: number;
  /** 已丢弃 */
  discarded: number;
  /** 今日到期 */
  due: number;
  /** 掌握率 0–1 */
  masteryRate: number;
  /** 累计复习次数 */
  totalReviews: number;
  /** 复习过的题目数 */
  reviewedQuestions: number;
  /** 平均每道已复习题的复习次数 */
  avgReviews: number;
  /** 最近 N 天内复习过的题目数 */
  recentReviewed: number;
  /** 统计窗口（天） */
  days: number;
}

/** 单个知识点分布 */
export interface KnowledgeStatItem {
  /** 知识点编码 */
  id: string;
  /** 显示名 */
  name: string;
  /** 题目数 */
  total: number;
  /** 已掌握题数 */
  mastered: number;
  /** 掌握率 0–1 */
  masteryRate: number;
  /** 累计复习次数 */
  reviews: number;
}

/** 知识点分布 */
export interface KnowledgeStats {
  /** 参与统计的题目数 */
  total: number;
  /** 至少归到一个知识点的题目数 */
  classified: number;
  /** 没有知识点的题目数 */
  unclassified: number;
  /** 分布 */
  data: KnowledgeStatItem[];
}
