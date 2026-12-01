import type { QuestionOption } from '../core/models';

/** 错题列表项（只列学生端用到的字段） */
export interface WrongQuestionItem {
  /** 题目ID */
  id: number;
  /** 题干 */
  stem: string;
  /** 选项 */
  options: QuestionOption[] | null;
  /** 正确答案 */
  answer: string;
  /** 学生作答 */
  studentAnswer: string;
  /** 作答是否被划掉 */
  answerStruck: boolean;
  /** 知识点 */
  nodeIds: string[];
  /** 错因标签 */
  causeTags: string[];
  /** 难度 1–5 */
  difficulty: number;
  /** 状态 */
  status: string;
  /** 掌握度 0–100 */
  mastery: number;
  /** 复习次数 */
  reviewCount: number;
  /** 下次复习时间（毫秒），0 表示待复习 */
  nextReviewAt: number;
  /** 当前间隔（天） */
  intervalDays: number;
}

/** 列表接口返回 */
export interface WrongQuestionPage {
  /** 总条数 */
  total: number;
  /** 当前页 */
  data: WrongQuestionItem[];
}

/** 知识点候选 */
export interface KnowledgeOption {
  /** 编码 */
  id: string;
  /** 名称 */
  name: string;
}
