import type { QuestionOption, ReviewCard } from '../core/models';

/** 复习评分（与后端 `review.constant.ts` 的三档一致） */
export type ReviewGrade = 'again' | 'hard' | 'good';

/** 键盘按键到评分的映射，注：1/2/3 与底部三个按钮同序 */
const GRADE_BY_KEY: Record<string, ReviewGrade> = {
  '1': 'again',
  '2': 'hard',
  '3': 'good',
};

/** 评分文案 */
const GRADE_LABELS: Record<ReviewGrade, string> = {
  again: '忘记了',
  hard: '有点模糊',
  good: '记住了',
};

/** 错因文案 */
const CAUSE_LABELS: Record<string, string> = {
  concept: '概念不清',
  calc: '计算失误',
  reading: '审题错误',
  careless: '粗心',
  unknown: '不会做',
};

/** 一天毫秒数 */
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 按键对应的评分
 *
 * @param key 键盘按键（`event.key`）
 * @returns 评分，非评分键返回 null
 */
export function gradeOfKey(key: string): ReviewGrade | null {
  return GRADE_BY_KEY[key] ?? null;
}

/**
 * 评分的中文文案
 *
 * @param grade 评分
 * @returns 文案
 */
export function gradeLabel(grade: ReviewGrade): string {
  return GRADE_LABELS[grade];
}

/**
 * 错因标签的中文文案
 *
 * @param tag 标签（后端枚举）
 * @returns 文案，未知标签原样返回
 */
export function causeLabel(tag: string): string {
  return CAUSE_LABELS[tag] ?? tag;
}

/**
 * 选项转多行文本
 *
 * @param options 选项数组
 * @returns 每行一个选项，没有选项时返回空数组
 */
export function optionLines(options: QuestionOption[] | null): string[] {
  return (options ?? []).map((item) => `${item.key}. ${item.text}`);
}

/**
 * 进度文案
 *
 * @param index 当前下标（从 0 开始）
 * @param total 总数
 * @returns 形如 `3 / 12`，空队列为 `0 / 0`
 */
export function progressText(index: number, total: number): string {
  if (total <= 0) {
    return '0 / 0';
  }
  const current = Math.min(Math.max(index, 0) + 1, total);
  return `${current} / ${total}`;
}

/** 取当地 0 点，注：与后端一致按 +08:00 计算，避免跨时区显示差一天 */
function startOfDay(at: number): number {
  const offset = 480 * 60 * 1000;
  return Math.floor((at + offset) / DAY_MS) * DAY_MS - offset;
}

/**
 * 到期时间的中文描述
 *
 * @param nextReviewAt 到期时间（毫秒），0 表示待复习
 * @param now 当前时刻（毫秒）
 * @returns `待复习` / `今天` / `明天` / `N 天后`
 */
export function dueText(nextReviewAt: number, now: number): string {
  if (nextReviewAt === 0) {
    return '待复习';
  }
  const days = Math.round((startOfDay(nextReviewAt) - startOfDay(now)) / DAY_MS);
  if (days <= 0) {
    return '今天';
  }
  if (days === 1) {
    return '明天';
  }
  return `${days} 天后`;
}

/**
 * 正确答案的展示文本
 *
 * @param card 含答案的对象（复习卡片或错题列表项）
 * @returns 答案，空答案给出明确提示（不要显示成空白，会让人以为页面坏了）
 */
export function answerText(card: Pick<ReviewCard, 'answer'>): string {
  return card.answer.trim() || '（未识别到答案，请口头核对）';
}

/**
 * 学生原作答的展示文本
 *
 * @param card 含作答与划掉标记的对象
 * @returns 作答；被划掉时明确标注，注：划掉的答案不能当成有效作答
 */
export function studentAnswerText(
  card: Pick<ReviewCard, 'studentAnswer' | 'answerStruck'>,
): string {
  const text = card.studentAnswer.trim();
  if (!text) {
    return '（未记录）';
  }
  return card.answerStruck ? `${text}（已划掉）` : text;
}

/**
 * 难度展示
 *
 * @param difficulty 1–5
 * @returns 形如 `难度 3/5`
 */
export function difficultyText(difficulty: number): string {
  return `难度 ${Math.min(Math.max(Math.round(difficulty), 1), 5)}/5`;
}
