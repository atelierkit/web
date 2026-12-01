import type { STColumnTag } from '@delon/abc/st';
import { formatDateTime } from '@shared';

import type { WrongQuestionRow, WrongQuestionQuery } from './wrong-question.service';

/**
 * 错题页面用到的纯逻辑
 *
 * 注 1：抽成独立模块而不是写在组件里，是为了能在单元测试里直接覆盖 —— 组件文件 import 了
 * `SHARED_IMPORTS`，测试一旦加载它就会把整片页面模块带进覆盖率分母（实测全局语句覆盖率会掉十几个点）。
 * 注 2：对 `wrong-question.service` 只做 `import type`（编译期擦除），不产生运行时依赖。
 */

/** 详情页的一行 */
export interface FieldItem {
  /** 字段名 */
  label: string;
  /** 字段值 */
  value: string;
  /** 占几列，注：题干与选项这类长文本占满整行，否则两列布局里会被挤成一条窄缝 */
  span?: number;
}

/** 题目状态的中文名，注：取值与后端 `wrong-question.constant.ts` 一一对应 */
export const STATUS_LABELS: Record<string, string> = {
  draft: '待确认',
  confirmed: '已确认',
  reviewing: '复习中',
  mastered: '已掌握',
  discarded: '已丢弃',
};

/** 状态标签配色 */
export const STATUS_TAGS: STColumnTag = {
  draft: { text: '待确认', color: 'orange' },
  confirmed: { text: '已确认', color: 'blue' },
  reviewing: { text: '复习中', color: 'geekblue' },
  mastered: { text: '已掌握', color: 'green' },
  discarded: { text: '已丢弃', color: 'default' },
};

/** 判定标签配色 */
export const VERDICT_TAGS: STColumnTag = {
  right: { text: '做对', color: 'green' },
  wrong: { text: '做错', color: 'red' },
  unknown: { text: '未判定', color: 'default' },
};

/** 题型的展示名 */
export const TYPE_LABELS: Record<string, string> = {
  fill: '填空',
  choice: '选择',
  solve: '解答',
  judge: '判断',
};

/** 错因的展示名，注：与后端 `CAUSE_TAGS` 一一对应 */
export const CAUSE_LABELS: Record<string, string> = {
  concept: '概念不清',
  calc: '计算失误',
  reading: '审题错误',
  careless: '粗心',
  unknown: '不会做',
};

/** 状态筛选下拉 */
export const STATUS_ENUM = Object.entries(STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

/** 判定筛选下拉 */
export const VERDICT_ENUM = [
  { value: 'right', label: '做对' },
  { value: 'wrong', label: '做错' },
  { value: 'unknown', label: '未判定' },
];

/** 查询表单取值 */
export interface WrongQuestionForm {
  /** 学生ID */
  studentId?: number;
  /** 状态 */
  status?: string;
  /** 判定 */
  verdict?: string;
  /** 题干关键字 */
  keyword?: string;
}

/**
 * 组装列表接口的查询条件
 *
 * 注：空值必须剔除 —— Angular 的 `params` 遇到 `undefined` 会直接抛错，
 * 而空串会被后端当成"等于空串"的条件（结果恒为空）
 *
 * @param form 查询表单取值
 * @param pi 页码
 * @param ps 每页条数
 * @returns 接口查询条件
 */
export function buildWrongQuestionQuery(
  form: WrongQuestionForm,
  pi: number,
  ps: number,
): WrongQuestionQuery {
  return {
    studentId: form.studentId || undefined,
    status: form.status || undefined,
    verdict: form.verdict || undefined,
    keyword: form.keyword?.trim() || undefined,
    pi,
    ps,
  };
}

/**
 * 格式化毫秒时间戳
 *
 * @param at 毫秒时间戳
 * @returns 格式化后的时间文案，空值为 `-`
 */
export function timeText(at?: number | null): string {
  return formatDateTime(at) || '-';
}

/**
 * 学生展示文案
 *
 * @param studentId 学生ID
 * @param names 学生ID → 姓名
 * @param emptyText 取不到姓名时的文案
 * @returns 展示文案
 */
export function studentText(
  studentId: number,
  names: Record<number, string>,
  emptyText = '未知学生',
): string {
  return names[studentId] || emptyText;
}

/**
 * 题干摘要
 *
 * 注：列表里只给一眼能认出的片段，完整题干在详情页；换行会把表格行撑高，统一压成空格
 *
 * @param stem 题干
 * @param limit 最多显示的字数
 * @returns 摘要文案
 */
export function stemBrief(stem?: string | null, limit = 40): string {
  /** 压平后的题干 */
  const flat = (stem ?? '').replace(/\s+/g, ' ').trim();
  if (!flat) {
    return '（无题干）';
  }
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat;
}

/**
 * 错因文案
 *
 * @param tags 错因标签
 * @returns 中文文案，空数组为 `-`
 */
export function causeText(tags?: string[] | null): string {
  if (!tags?.length) {
    return '-';
  }
  return tags.map((tag) => CAUSE_LABELS[tag] ?? tag).join('、');
}

/**
 * 知识点文案
 *
 * @param nodeIds 知识点编码
 * @returns 编码列表，空数组为 `-`
 */
export function nodeText(nodeIds?: string[] | null): string {
  return nodeIds?.length ? nodeIds.join('、') : '-';
}

/**
 * 选项文案
 *
 * @param options 选项数组
 * @returns 每行一个选项的文本，无选项（如填空/解答）返回 `-`
 */
export function optionsText(options?: Array<{ key: string; text: string }> | null): string {
  if (!options?.length) {
    return '-';
  }
  return options.map((item) => `${item.key}. ${item.text}`).join('\n');
}

/**
 * 掌握度文案
 *
 * @param mastery 掌握度 0–100
 * @param source 掌握度来源
 * @returns 展示文案，如 `60（家长评定）`；掌握度为 0 且无来源时返回 `未评估`
 */
export function masteryText(mastery?: number | null, source?: string | null): string {
  /** 来源中文名 */
  const sourceLabels: Record<string, string> = {
    student: '学生自评',
    parent: '家长评定',
    auto: '自动推算',
  };
  if (!mastery && !source) {
    return '未评估';
  }
  /** 来源文案 */
  const label = source ? (sourceLabels[source] ?? source) : '';
  return label ? `${mastery ?? 0}（${label}）` : `${mastery ?? 0}`;
}

/**
 * 置信度文案
 *
 * @param confidence 置信度 0–1
 * @returns 百分比文案，如 `88%`
 */
export function confidenceText(confidence?: number | null): string {
  if (confidence === undefined || confidence === null) {
    return '-';
  }
  return `${Math.round(confidence * 100)}%`;
}

/**
 * 组装详情页字段
 *
 * @param row 错题记录
 * @param studentLabel 学生展示名
 * @returns 详情字段清单
 */
export function detailFields(row: WrongQuestionRow, studentLabel: string): FieldItem[] {
  return [
    { label: '学生', value: studentLabel },
    { label: '题型', value: TYPE_LABELS[row.type] ?? row.type },
    { label: '状态', value: STATUS_LABELS[row.status] ?? row.status },
    { label: '判定', value: VERDICT_TAGS[row.verdict]?.text ?? row.verdict },
    { label: '题干', value: row.stem || '（无题干）', span: 2 },
    { label: '题干 LaTeX', value: row.stemLatex || '-' },
    { label: '选项', value: optionsText(row.options), span: 2 },
    { label: '正确答案', value: row.answer || '-' },
    {
      label: '学生作答',
      value: row.studentAnswer
        ? `${row.studentAnswer}${row.answerStruck ? '（已被划掉）' : ''}`
        : '-',
    },
    { label: '错因', value: causeText(row.causeTags) },
    { label: '知识点', value: nodeText(row.nodeIds), span: 2 },
    { label: '难度', value: `${row.difficulty} / 5` },
    { label: '掌握度', value: masteryText(row.mastery, row.masterySource) },
    { label: '复习次数', value: String(row.reviewCount ?? 0) },
    { label: '识别置信度', value: confidenceText(row.confidence) },
    {
      label: '来源图片',
      value: row.imageId === null ? '手动录入' : `图片 #${row.imageId}（第 ${row.seq} 题）`,
    },
    { label: '录入时间', value: timeText(row.createdAt) },
    { label: '更新时间', value: timeText(row.updatedAt) },
  ];
}

/** 错因多选项，注：顺序与后端 `CAUSE_TAGS` 一致，方便对照 */
export const CAUSE_ENUM = Object.entries(CAUSE_LABELS).map(([value, label]) => ({ value, label }));

/**
 * 题型下拉
 */
export const TYPE_ENUM = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));

/**
 * 能否修正内容
 *
 * 注：与后端一致 —— 只有 `draft` 可改。确认之后的题目是"家长看过并认可"的事实，
 * 改它会让内容与当时的判断脱节；确需修正就丢弃后重新录入。
 *
 * @param status 状态
 * @returns 可改时为 true
 */
export function canEdit(status: string): boolean {
  return status === 'draft';
}

/**
 * 能否确认
 *
 * 注：也只有 `draft`。已确认的题再确认是幂等成功，但按钮没必要给。
 *
 * @param status 状态
 * @returns 可确认时为 true
 */
export function canConfirm(status: string): boolean {
  return status === 'draft';
}

/**
 * 能否丢弃
 *
 * 注：`draft` 与 `confirmed` 可以；`reviewing` / `mastered` 不行（设计 §4 没有从复习节奏
 * 指出去的丢弃箭头），`discarded` 已是终态。
 *
 * @param status 状态
 * @returns 可丢弃时为 true
 */
export function canDiscard(status: string): boolean {
  return status === 'draft' || status === 'confirmed';
}

/**
 * 选项转文本
 *
 * 注：用「每行一个选项」的文本域编辑选项，而不是嵌套表单 —— 选项是 2–4 个短对象，
 * 嵌套表单要点开、加行、删行，录入成本远高于直接粘贴一段文本。
 *
 * @param options 选项数组
 * @returns 每行 `键. 文本`
 */
export function optionsToText(options?: Array<{ key: string; text: string }> | null): string {
  if (!options?.length) {
    return '';
  }
  return options.map((item) => `${item.key}. ${item.text}`).join('\n');
}

/** 解析选项文本的结果 */
export interface ParsedOptions {
  /** 解析出的选项 */
  options: Array<{ key: string; text: string }>;
  /** 无法解析的行，注：非空时不得提交，避免"静默丢掉用户写的一行" */
  invalid: string[];
}

/** 选项行的允许写法：键 + 分隔符 + 文本（`A. 1/2`、`A、1/2`、`A) 1/2` 都认） */
const OPTION_LINE = /^\s*([A-Za-z0-9]{1,8})\s*[.、．:：)]\s*(.+?)\s*$/;

/**
 * 解析选项文本
 *
 * @param text 每行一个选项的文本
 * @returns 选项与无法解析的行
 */
export function parseOptions(text?: string | null): ParsedOptions {
  /** 解析出的选项 */
  const options: Array<{ key: string; text: string }> = [];
  /** 无法解析的行 */
  const invalid: string[] = [];
  for (const line of (text ?? '').split(/\r?\n/)) {
    if (!line.trim()) {
      continue;
    }
    /** 当前行的匹配结果 */
    const matched = OPTION_LINE.exec(line);
    if (!matched) {
      invalid.push(line.trim());
      continue;
    }
    options.push({ key: matched[1], text: matched[2] });
  }
  return { options, invalid };
}

/**
 * 字符串数组转文本（知识点编码等）
 *
 * @param list 字符串数组
 * @returns 顿号分隔的文本
 */
export function listToText(list?: string[] | null): string {
  return list?.length ? list.join('、') : '';
}

/**
 * 文本转字符串数组
 *
 * 注：顿号、逗号（中英文）、空白都能当分隔符 —— 家长手输时不会记得"要用顿号"
 *
 * @param text 文本
 * @returns 去重后的非空项
 */
export function parseList(text?: string | null): string[] {
  if (!text?.trim()) {
    return [];
  }
  /** 拆分后的原始项 */
  const items = text
    .split(/[、,，\s]+/)
    .map((item) => item.trim())
    .filter((item) => item !== '');
  return Array.from(new Set(items));
}

/** 修正弹窗的表单取值，注：选项与知识点在这里是多行 / 分隔文本，提交前才转成数组 */
export interface EditForm {
  /** 题型 */
  type?: string;
  /** 题干 */
  stem?: string;
  /** 题干 LaTeX */
  stemLatex?: string;
  /** 选项文本 */
  options?: string;
  /** 正确答案 */
  answer?: string;
  /** 学生作答 */
  studentAnswer?: string;
  /** 作答被划掉 */
  answerStruck?: boolean;
  /** 判定 */
  verdict?: string;
  /** 错因标签 */
  causeTags?: string[];
  /** 知识点文本 */
  nodeIds?: string;
  /** 难度 */
  difficulty?: number;
  /** 置信度 */
  confidence?: number;
}

/** 修正提交内容，注：与后端 `WrongQuestionUpdateDto` 对齐 */
export interface WrongQuestionUpdatePayload {
  /** 题型 */
  type?: string;
  /** 题干 */
  stem?: string;
  /** 题干 LaTeX */
  stemLatex?: string;
  /** 选项 */
  options?: Array<{ key: string; text: string }>;
  /** 正确答案 */
  answer?: string;
  /** 学生作答 */
  studentAnswer?: string;
  /** 作答被划掉 */
  answerStruck?: boolean;
  /** 判定 */
  verdict?: string;
  /** 错因标签 */
  causeTags?: string[];
  /** 知识点编码 */
  nodeIds?: string[];
  /** 难度 */
  difficulty?: number;
  /** 置信度 */
  confidence?: number;
}

/**
 * 错题 → 修正表单初值
 *
 * @param row 错题记录
 * @returns 表单初值
 */
export function editFormOf(row: WrongQuestionRow): EditForm {
  return {
    type: row.type,
    stem: row.stem,
    stemLatex: row.stemLatex,
    options: optionsToText(row.options),
    answer: row.answer,
    studentAnswer: row.studentAnswer,
    answerStruck: row.answerStruck,
    verdict: row.verdict,
    causeTags: [...row.causeTags],
    nodeIds: listToText(row.nodeIds),
    difficulty: row.difficulty,
    confidence: row.confidence,
  };
}

/**
 * 修正表单 → 提交内容
 *
 * 注：选项与知识点**总是**转成数组提交（哪怕是空数组）—— 清空文本域就是"清空这两项"，
 * 若空值不提交，用户会以为删掉了、实际还挂在原值上。
 *
 * @param form 表单取值
 * @returns 提交内容
 */
export function buildUpdatePayload(form: EditForm): WrongQuestionUpdatePayload {
  /** 选项解析结果 */
  const parsed = parseOptions(form.options);
  return {
    type: form.type,
    stem: form.stem?.trim(),
    stemLatex: form.stemLatex?.trim() ?? '',
    options: parsed.options,
    answer: form.answer?.trim() ?? '',
    studentAnswer: form.studentAnswer?.trim() ?? '',
    answerStruck: form.answerStruck ?? false,
    verdict: form.verdict,
    causeTags: form.causeTags ?? [],
    nodeIds: parseList(form.nodeIds),
    difficulty: form.difficulty,
    confidence: form.confidence,
  };
}
