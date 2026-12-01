import type { STColumnTag } from '@delon/abc/st';

import type {
  KnowledgeCreatePayload,
  KnowledgeQuery,
  KnowledgeUpdatePayload,
  KnowledgeRow,
} from './knowledge.service';

/**
 * 知识点页面用到的纯逻辑
 *
 * 注 1：抽成独立模块而不是写在组件里 —— 组件被 spec 加载会把整片页面模块带进覆盖率分母。
 * 注 2：对 `knowledge.service` 只做 `import type`（编译期擦除），不产生运行时依赖。
 */

/**
 * 知识点编码的允许形态
 *
 * 注：与后端 `KNOWLEDGE_ID_PATTERN` 一致（小写字母 / 数字 / 单连字符）。
 * 前端先拦一道是为了即时反馈 —— 提交到大后端再报 400 要多等一个来回。
 */
export const KNOWLEDGE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** 编码最大长度，注：与后端一致 */
export const KNOWLEDGE_ID_MAX = 64;

/** 别名最大条数，注：与后端一致 */
export const ALIAS_MAX = 20;

/** 新建 / 修改共用的表单取值 */
export interface KnowledgeForm {
  /** 编码，注：仅新建时有 */
  id?: string;
  /** 显示名 */
  name?: string;
  /** 学科 */
  subject?: string;
  /** 年级 */
  grade?: string;
  /** 别名，注：表单里是一行一个的文本 */
  aliases?: string;
  /** 排序 */
  sort?: number;
  /** 启用状态 */
  status?: boolean;
}

/**
 * 别名数组转文本
 *
 * 注：用**换行**而不是顿号分隔 —— 别名常是「第 3 章 一元一次方程」这种带空格的短语，
 * 用顿号看不出边界，一行一个最好读也最好改。
 *
 * @param aliases 别名数组
 * @returns 每行一个别名
 */
export function aliasesToText(aliases?: string[] | null): string {
  return aliases?.length ? aliases.join('\n') : '';
}

/**
 * 别名文本转数组
 *
 * ⚠️ 只按顿号 / 逗号 / 分号 / 换行切，**不按空白切** —— 别名内部的空格是内容的一部分
 * （「第 3 章 一元一次方程」切成「第」「3」「章」就废了）。
 *
 * @param text 文本
 * @returns 去重后的非空别名
 */
export function parseAliases(text?: string | null): string[] {
  if (!text?.trim()) {
    return [];
  }
  /** 拆分后的原始项 */
  const items = text
    .split(/[、,，;；\n]+/)
    .map((item) => item.trim())
    .filter((item) => item !== '');
  return Array.from(new Set(items));
}

/**
 * 编码归一化
 *
 * 注：用户手输大写不该被拒，也不该留下两套大小写不同的编码
 *
 * @param text 输入
 * @returns 去空白并转小写
 */
export function normalizeId(text?: string | null): string {
  return (text ?? '').trim().toLowerCase();
}

/**
 * 校验编码
 *
 * @param text 输入
 * @returns 合法时返回空串，否则返回错误文案
 */
export function checkId(text?: string | null): string {
  /** 归一化后的编码 */
  const id = normalizeId(text);
  if (!id) {
    return '请填写知识点编码';
  }
  if (id.length > KNOWLEDGE_ID_MAX) {
    return `知识点编码不能超过 ${KNOWLEDGE_ID_MAX} 个字符`;
  }
  if (!KNOWLEDGE_ID_PATTERN.test(id)) {
    return '只能用小写字母、数字与连字符（如 math-g8-linear）';
  }
  return '';
}

/**
 * 启用 / 停用的标签配色
 *
 * 注：st 的 `tag` 映射按字符串取键，布尔值会被转成 `'true'` / `'false'`，
 * 所以这里的键写成字符串；写成布尔字面量在 TS 里也不合法。
 */
export const KNOWLEDGE_STATUS_TAGS: STColumnTag = {
  true: { text: '启用', color: 'green' },
  false: { text: '停用', color: 'red' },
};

/**
 * 启用状态文案
 *
 * @param status 启用状态
 * @returns 启用 / 停用
 */
export function statusText(status: boolean): string {
  return status ? '启用' : '停用';
}

/**
 * 组装列表接口的查询条件
 *
 * @param form 查询表单取值
 * @param pi 页码
 * @param ps 每页条数
 * @returns 接口查询条件
 */
export function buildKnowledgeQuery(
  form: { subject?: string; keyword?: string; status?: string },
  pi: number,
  ps: number,
): KnowledgeQuery {
  return {
    subject: form.subject?.trim() || undefined,
    keyword: form.keyword?.trim() || undefined,
    // 注：下拉给的是 'true' / 'false' 字符串，空串表示不限
    status: form.status === 'true' ? true : form.status === 'false' ? false : undefined,
    pi,
    ps,
  };
}

/**
 * 记录 → 表单初值
 *
 * @param row 知识点
 * @returns 表单初值
 */
export function formOf(row: KnowledgeRow): KnowledgeForm {
  return {
    id: row.id,
    name: row.name,
    subject: row.subject,
    grade: row.grade,
    aliases: aliasesToText(row.aliases),
    sort: row.sort,
    status: row.status,
  };
}

/**
 * 表单 → 新建提交内容
 *
 * 注：`status` 不出现在新建里 —— 后端新建即为启用，想停用再改。
 *
 * @param form 表单取值
 * @returns 提交内容
 */
export function buildCreatePayload(form: KnowledgeForm): KnowledgeCreatePayload {
  return {
    id: normalizeId(form.id),
    name: form.name?.trim() ?? '',
    subject: form.subject?.trim() ?? '',
    grade: form.grade?.trim() ?? '',
    aliases: parseAliases(form.aliases),
    sort: form.sort ?? 0,
  };
}

/**
 * 表单 → 修改提交内容
 *
 * @param form 表单取值
 * @returns 提交内容
 */
export function buildUpdatePayload(form: KnowledgeForm): KnowledgeUpdatePayload {
  return {
    name: form.name?.trim() ?? '',
    subject: form.subject?.trim() ?? '',
    grade: form.grade?.trim() ?? '',
    aliases: parseAliases(form.aliases),
    sort: form.sort ?? 0,
    status: form.status ?? true,
  };
}

/**
 * 启用 / 停用时的提交内容
 *
 * 注：PATCH 是整体覆盖这些字段，所以切换状态必须把其它字段原样带上 ——
 * 只发 `{ status }` 会让后端把没传的字段按默认值清空（本项目后端是"只改传了的"，
 * 但依赖这一点太脆：这里显式带上全部可写字段，切状态就永远不会顺手改坏内容）。
 *
 * @param row 知识点
 * @returns 只翻转了 status 的提交内容
 */
export function buildTogglePayload(row: KnowledgeRow): KnowledgeUpdatePayload {
  return {
    name: row.name,
    subject: row.subject,
    grade: row.grade,
    aliases: row.aliases,
    sort: row.sort,
    status: !row.status,
  };
}
