import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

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

/** 统计查询条件 */
export interface StatsQuery {
  /** 学生ID，不传表示可见范围内全部 */
  studentId?: number;
  /** 最近复习窗口（天） */
  days?: number;
}

/**
 * 学习统计服务
 *
 * 注：统计口径全部在后端，前端只负责展示 —— 两端各算一遍必然会出现
 * “页面掌握率 33%，导出报表 32%”这类无法解释的差异。
 */
@Injectable({ providedIn: 'root' })
export class StatsService {
  private readonly http = inject(HttpClient);

  /**
   * 总览
   *
   * @param query 查询条件
   * @returns 掌握率、复习量等
   */
  overview(query: StatsQuery = {}): Observable<StatsOverview> {
    return this.http.get<StatsOverview>('stats/overview', {
      // 注：只放有值的键 —— Angular 的 params 遇到 undefined 会抛错
      params: Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined)),
    });
  }

  /**
   * 知识点分布
   *
   * @param query 查询条件
   * @returns 分布
   */
  knowledge(query: StatsQuery = {}): Observable<KnowledgeStats> {
    return this.http.get<KnowledgeStats>('stats/knowledge', {
      params: Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined)),
    });
  }
}
