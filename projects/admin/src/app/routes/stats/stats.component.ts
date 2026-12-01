import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { apiErrorMessage } from '@core';
import { STColumn, STPage } from '@delon/abc/st';
import { SHARED_IMPORTS } from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { forkJoin } from 'rxjs';

import { knowledgeSummary, overviewCards, percentText } from './stats.format';
import { StatsService, type KnowledgeStats, type StatsOverview } from './stats.service';
import { StudentService, type StudentRow } from '../student/student.service';

/** 统计窗口（天） */
const STATS_DAYS = 7;

/**
 * 学习统计
 *
 * 注 1：口径全部来自后端 `/stats/*`，前端不算比例 —— 否则页面与导出报表迟早对不上。
 * 注 2：学生选择为「全部」时不传 `studentId`，后端按 `scopeOf()` 汇总：
 * 管理员看到全库，家长看到名下全部孩子。
 */
@Component({
  selector: 'stats-overview',
  templateUrl: './stats.component.html',
  styleUrl: './stats.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class StatsComponent implements OnInit {
  private readonly statsSrv = inject(StatsService);
  private readonly studentSrv = inject(StudentService);
  private readonly msgSrv = inject(NzMessageService);
  private readonly route = inject(ActivatedRoute);

  /** 学生候选 */
  protected readonly students = signal<StudentRow[]>([]);
  /** 当前选中的学生，null 表示全部 */
  protected readonly studentId = signal<number | null>(null);
  /** 总览 */
  protected readonly overview = signal<StatsOverview | null>(null);
  /** 知识点分布 */
  protected readonly knowledge = signal<KnowledgeStats | null>(null);
  /** 加载中 */
  protected readonly loading = signal(true);
  /** 卡片 */
  protected readonly cards = computed(() => {
    const overview = this.overview();
    return overview ? overviewCards(overview) : [];
  });
  /** 分布说明 */
  protected readonly summary = computed(() => {
    const knowledge = this.knowledge();
    return knowledge ? knowledgeSummary(knowledge) : '';
  });

  /** 分页配置，注：分布数据一次全取，前端分页 */
  protected readonly page: STPage = {
    front: true,
    showSize: false,
    toTopOffset: 0,
  };

  /** 知识点分布列 */
  protected readonly columns: STColumn[] = [
    { title: '知识点', index: 'name', width: 220 },
    { title: '编码', index: 'id', width: 200 },
    { title: '题目数', index: 'total', width: 100, sort: true },
    { title: '已掌握', index: 'mastered', width: 100, sort: true },
    {
      title: '掌握率',
      index: 'masteryRate',
      width: 120,
      sort: true,
      format: (row) => percentText(row['masteryRate'] as number),
    },
    {
      title: '累计复习',
      index: 'reviews',
      width: 120,
      sort: true,
      format: (row) => `${row['reviews']} 次`,
    },
  ];

  /** 页面初始化 */
  ngOnInit(): void {
    // 注：从「我的孩子」点进来会带 ?studentId=，直接选中该孩子
    const raw = this.route.snapshot.queryParamMap.get('studentId');
    const id = raw ? Number(raw) : NaN;
    if (Number.isInteger(id) && id > 0) {
      this.studentId.set(id);
    }
    this.loadStudents();
    this.loadStats();
  }

  /**
   * 切换学生
   *
   * @param value 学生ID，null 表示全部
   */
  protected onStudentChange(value: number | null): void {
    this.studentId.set(value ?? null);
    this.loadStats();
  }

  /** 刷新 */
  protected fresh(): void {
    this.loadStudents();
    this.loadStats();
  }

  /** 加载学生候选 */
  private loadStudents(): void {
    this.studentSrv.listStudents().subscribe({
      next: (rows) => this.students.set(rows ?? []),
      // 注：候选加载失败不阻断统计本身，全部范围的数字仍然有用
      error: (error: unknown) => this.msgSrv.error(apiErrorMessage(error, '加载学生列表失败！')),
    });
  }

  /** 加载统计 */
  private loadStats(): void {
    this.loading.set(true);
    /** 查询条件，注：null 不传，避免把 "null" 拼进 query */
    const id = this.studentId();
    const query = id === null ? {} : { studentId: id };
    forkJoin({
      overview: this.statsSrv.overview({ ...query, days: STATS_DAYS }),
      knowledge: this.statsSrv.knowledge(query),
    }).subscribe({
      next: ({ overview, knowledge }) => {
        this.overview.set(overview);
        this.knowledge.set(knowledge);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.msgSrv.error(apiErrorMessage(error, '加载统计失败，请稍后重试！'));
      },
    });
  }
}
