import type { KnowledgeOption, WrongQuestionItem } from './wrong-question.model';

/** 状态筛选值，`all` 表示不限 */
export type StatusFilter = 'all' | 'confirmed' | 'reviewing' | 'mastered';

/** 列表每页条数 */
export const PAGE_SIZE = 20;

/** 状态文案 */
const STATUS_LABELS: Record<string, string> = {
  confirmed: '已确认',
  reviewing: '复习中',
  mastered: '已掌握',
  draft: '草稿',
  discarded: '已丢弃',
};

/**
 * 状态文案
 *
 * @param status 状态
 * @returns 文案，未知状态原样返回
 */
export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

/**
 * 状态对应的样式档位
 *
 * @param status 状态
 * @returns `active` / `done` / `muted`
 */
export function statusTone(status: string): 'active' | 'done' | 'muted' {
  if (status === 'reviewing') {
    return 'active';
  }
  return status === 'mastered' ? 'done' : 'muted';
}

/**
 * 组装列表查询参数
 *
 * 注：`draft=false` 恒定带上 —— 学生端只该看到确认过的题；草稿是还没人核对的识别结果。
 *
 * @param filters 筛选条件
 * @param pi 页码
 * @param ps 每页条数
 * @returns 查询参数
 */
export function buildQuery(
  filters: { keyword: string; status: StatusFilter; nodeId: string },
  pi: number,
  ps: number,
): Record<string, string | number> {
  /** 基础参数 */
  const query: Record<string, string | number> = {
    pi,
    ps,
    draft: 'false',
  };
  const keyword = filters.keyword.trim();
  if (keyword) {
    query['keyword'] = keyword;
  }
  if (filters.status !== 'all') {
    query['status'] = filters.status;
  }
  if (filters.nodeId) {
    query['nodeId'] = filters.nodeId;
  }
  return query;
}

/**
 * 知识点显示文本
 *
 * @param nodeIds 题目知识点
 * @param names 编码 → 名称
 * @returns 名称列表，最多两个，其余显示数量；没有知识点显示「未归类」
 */
export function knowledgeText(nodeIds: string[], names: Map<string, string>): string {
  if (nodeIds.length === 0) {
    return '未归类';
  }
  const labels = nodeIds.map((id) => names.get(id) ?? id);
  if (labels.length <= 2) {
    return labels.join(' / ');
  }
  return `${labels.slice(0, 2).join(' / ')} 等 ${labels.length} 个`;
}

/**
 * 是否还有下一页
 *
 * @param loaded 已加载条数
 * @param total 总条数
 * @returns 是否还能加载
 */
export function canLoadMore(loaded: number, total: number): boolean {
  return loaded < total;
}

/**
 * 知识点候选转映射
 *
 * @param options 候选
 * @returns 编码 → 名称
 */
export function knowledgeMapOf(options: KnowledgeOption[]): Map<string, string> {
  return new Map(options.map((item) => [item.id, item.name]));
}

/**
 * 题目在列表里的摘要
 *
 * @param item 题目
 * @returns 摘要，注：复习过显示次数，没复习过显示「还没复习」
 */
export function reviewText(item: WrongQuestionItem): string {
  return item.reviewCount > 0 ? `复习 ${item.reviewCount} 次` : '还没复习';
}
