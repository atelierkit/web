/** 选择题选项 */
export interface QuestionOption {
  /** 选项键 */
  key: string;
  /** 选项文本 */
  text: string;
}

/** 复习卡片（与后端 `ReviewCardView` 对齐，只列学生端用到的字段） */
export interface ReviewCard {
  /** 题目ID */
  id: number;
  /** 题干 */
  stem: string;
  /** 选择题选项 */
  options: QuestionOption[] | null;
  /** 正确答案 */
  answer: string;
  /** 学生原作答 */
  studentAnswer: string;
  /** 作答是否被划掉 */
  answerStruck: boolean;
  /** 知识点ID */
  nodeIds: string[];
  /** 错因标签 */
  causeTags: string[];
  /** 难度 1–5 */
  difficulty: number;
  /** 掌握度 0–100 */
  mastery: number;
  /** 复习次数 */
  reviewCount: number;
  /** 当前间隔（天） */
  intervalDays: number;
  /** 下次到期时间（毫秒），0 表示待复习 */
  nextReviewAt: number;
  /** 是否提示可以标记掌握 */
  masteryHint: boolean;
  /** 状态 */
  status: string;
}

/** 复习概览 */
export interface ReviewSummary {
  /** 今日到期 */
  due: number;
  /** 已确认未复习 */
  confirmed: number;
  /** 复习中 */
  reviewing: number;
  /** 已掌握 */
  mastered: number;
}
