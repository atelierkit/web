import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

/** 知识点，注：字段与后端 `KnowledgePointView` 一一对应 */
export interface KnowledgeRow {
  /** 编码（主键，建后不可改） */
  id: string;
  /** 显示名 */
  name: string;
  /** 学科 */
  subject: string;
  /** 年级 */
  grade: string;
  /** 别名，注：用于把页眉印刷标题映射到本知识点 */
  aliases: string[];
  /** 排序 */
  sort: number;
  /** 启用状态 */
  status: boolean;
  /** 创建者账号ID */
  createdByUserId: number;
  /** 创建时间（毫秒） */
  createdAt: number;
  /** 更新时间（毫秒） */
  updatedAt: number;
}

/** 列表查询条件 */
export interface KnowledgeQuery {
  /** 学科（精确匹配） */
  subject?: string;
  /** 名称关键字 */
  keyword?: string;
  /** 启用状态，注：不传表示不限 */
  status?: boolean;
  /** 页码 */
  pi?: number;
  /** 每页条数 */
  ps?: number;
}

/** 新建知识点提交内容 */
export interface KnowledgeCreatePayload {
  /** 编码 */
  id: string;
  /** 显示名 */
  name: string;
  /** 学科 */
  subject: string;
  /** 年级 */
  grade: string;
  /** 别名 */
  aliases: string[];
  /** 排序 */
  sort: number;
}

/** 修改知识点提交内容，注：不含编码（改编码会让历史题目的 node_ids 悬空） */
export interface KnowledgeUpdatePayload {
  /** 显示名 */
  name: string;
  /** 学科 */
  subject: string;
  /** 年级 */
  grade: string;
  /** 别名 */
  aliases: string[];
  /** 排序 */
  sort: number;
  /** 启用状态 */
  status: boolean;
}

/** 服务端分页结果 */
export interface KnowledgePage {
  /** 当前页数据 */
  data: KnowledgeRow[];
  /** 满足条件的总条数 */
  total: number;
}

/**
 * 知识点服务（扁平共享词表）
 *
 * 注：没有删除接口 —— 题目里存的是编码，删行会让历史题目悬空；下线走 `status = false`。
 */
@Injectable({ providedIn: 'root' })
export class KnowledgeService {
  private readonly http = inject(HttpClient);

  /**
   * 知识点列表
   *
   * @param query 查询条件
   * @returns 分页结果
   */
  list(query: KnowledgeQuery): Observable<KnowledgePage> {
    return this.http.get<KnowledgePage>('knowledge', {
      // 注：只放有值的键 —— Angular 的 params 遇到 undefined 会抛错
      params: Object.fromEntries(
        Object.entries(query).filter(([, value]) => value !== undefined && value !== ''),
      ),
    });
  }

  /**
   * 新建知识点
   *
   * @param payload 提交内容
   * @returns 新建的知识点
   */
  create(payload: KnowledgeCreatePayload): Observable<KnowledgeRow> {
    return this.http.post<KnowledgeRow>('knowledge', payload);
  }

  /**
   * 修改知识点
   *
   * @param id 编码
   * @param payload 提交内容
   * @returns 修改后的知识点
   */
  update(id: string, payload: KnowledgeUpdatePayload): Observable<KnowledgeRow> {
    return this.http.patch<KnowledgeRow>(`knowledge/${encodeURIComponent(id)}`, payload);
  }
}
