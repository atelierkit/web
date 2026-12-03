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
  /** 是否已有解析，注：列表不返回解析正文，只给这个标记 */
  hasAnalysis: boolean;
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

/** 思维链的一步 */
export interface ThinkingStep {
  /** 这一步做什么 */
  title: string;
  /** 这一步怎么做、为什么 */
  detail: string;
}

/**
 * 错题详情
 *
 * 注：列表接口刻意**不返回** `solution` / `thinkingChain`（20 条 × 每条 8000 字会撑大响应），
 * 只给 `hasAnalysis`；正文走详情接口。
 */
export interface WrongQuestionDetail extends WrongQuestionItem {
  /** 题干 LaTeX */
  stemLatex: string;
  /** 错误情况 */
  errorAnalysis: string;
  /** 正确解法 */
  solution: string;
  /** 解题思维链 */
  thinkingChain: ThinkingStep[] | null;
  /** 解析来源 */
  solutionSource: string;
  /** 是否有解析 */
  hasAnalysis: boolean;
  /** 创建时间 */
  createdAt: number;
}
