import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { apiErrorMessage } from '@core';
import { SHARED_IMPORTS } from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { catchError, forkJoin, map, of } from 'rxjs';

import { buildChildCards, type ChildCard } from './children.format';
import { StatsService, type StatsOverview } from '../stats/stats.service';
import { StudentService, type StudentRow } from '../student/student.service';

/** 统计窗口（天） */
const STATS_DAYS = 7;

/**
 * 我的孩子（家长端落地页）
 *
 * 注 1：只展示当前账号可见的学生（后端 `scopeOf()` 过滤），家长通常 1–3 个孩子。
 * 注 2：每个孩子的总览单独请求；某个孩子失败只丢那一张卡，不整页报错。
 * 注 3：卡片点进去是**该孩子**的统计（`/stats?studentId=`），不用再手动选人。
 */
@Component({
  selector: 'children-list',
  templateUrl: './children.component.html',
  styleUrl: './children.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS],
})
export class ChildrenComponent implements OnInit {
  private readonly studentSrv = inject(StudentService);
  private readonly statsSrv = inject(StatsService);
  private readonly msgSrv = inject(NzMessageService);
  private readonly router = inject(Router);

  /** 可见学生 */
  private readonly students = signal<StudentRow[]>([]);
  /** 学生ID → 总览 */
  private readonly overviews = signal<Map<number, StatsOverview>>(new Map());
  /** 加载中 */
  protected readonly loading = signal(true);
  /** 错误提示 */
  protected readonly error = signal('');
  /** 卡片 */
  protected readonly cards = computed<ChildCard[]>(() =>
    buildChildCards(this.students(), this.overviews()),
  );

  /** 页面初始化 */
  ngOnInit(): void {
    this.fresh();
  }

  /** 重新加载 */
  protected fresh(): void {
    this.loading.set(true);
    this.error.set('');
    this.studentSrv.listStudents().subscribe({
      next: (students) => {
        this.students.set(students ?? []);
        this.loadOverviews(students ?? []);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, '加载孩子信息失败，请稍后重试！'));
      },
    });
  }

  /**
   * 打开某个孩子的统计
   *
   * @param id 学生ID
   */
  protected openStats(id: number): void {
    void this.router.navigate(['/stats'], { queryParams: { studentId: id } });
  }

  /**
   * 拉取每个孩子的总览
   *
   * @param students 学生列表
   */
  private loadOverviews(students: StudentRow[]): void {
    if (students.length === 0) {
      this.overviews.set(new Map());
      this.loading.set(false);
      return;
    }
    forkJoin(
      students.map((student) =>
        this.statsSrv.overview({ studentId: student.id, days: STATS_DAYS }).pipe(
          map((overview) => [student.id, overview] as const),
          // 单个孩子失败不拖累整页
          catchError(() => of(null)),
        ),
      ),
    ).subscribe({
      next: (rows) => {
        /** 有结果的学生总览 */
        const map = new Map<number, StatsOverview>();
        for (const row of rows) {
          if (row) {
            map.set(row[0], row[1]);
          }
        }
        this.overviews.set(map);
        this.loading.set(false);
        if (map.size < students.length) {
          this.msgSrv.warning('部分孩子的数据加载失败，可稍后刷新重试。');
        }
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, '加载学习数据失败，请稍后重试！'));
      },
    });
  }
}
