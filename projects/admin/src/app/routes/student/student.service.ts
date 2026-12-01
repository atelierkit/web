import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

/** 学生档案，注：字段与后端 `StudentView` 一一对应 */
export interface StudentRow {
  /** 学生ID */
  id: number;
  /** 姓名 */
  name: string;
  /** 年级（自由文本） */
  grade: string;
  /** 绑定的登录账号ID，null 表示由家长代管、不能登录学生端 */
  accountUserId: number | null;
  /** 创建时间（毫秒） */
  createdAt: number;
}

/** 新建 / 修改学生档案的提交内容 */
export interface StudentPayload {
  /** 姓名 */
  name: string;
  /** 年级 */
  grade: string;
}

/** 登录账号（绑定候选），注：只取绑定需要的字段 */
export interface AccountRow {
  /** 账号ID */
  id: number;
  /** 登录名 */
  username: string;
  /** 昵称 */
  name: string;
  /** 启用状态 */
  status: boolean;
  /** 角色ID列表 */
  roles: string[];
}

/**
 * 学生档案与账号绑定服务
 *
 * 注 1：学生列表由后端按 `scopeOf()` 过滤，家长只看得到名下学生；本页当前只给 admin。
 * 注 2：账号候选来自 `/auth/user/index`（仅 admin 可读），前端按 `student` 角色过滤 ——
 * 家长账号绑上去不会让学生端可登录（`scopeOf()` 按角色判定），必须在候选里就排掉。
 */
@Injectable({ providedIn: 'root' })
export class StudentService {
  private readonly http = inject(HttpClient);

  /**
   * 学生档案列表
   *
   * @param keyword 姓名关键字
   * @returns 学生列表（后端不分页）
   */
  listStudents(keyword?: string): Observable<StudentRow[]> {
    const value = (keyword ?? '').trim();
    return this.http.get<StudentRow[]>('student', {
      params: value ? { keyword: value } : {},
    });
  }

  /**
   * 新建学生档案
   *
   * @param payload 提交内容
   * @returns 新建的学生档案
   */
  create(payload: StudentPayload): Observable<StudentRow> {
    return this.http.post<StudentRow>('student', payload);
  }

  /**
   * 修改学生档案
   *
   * @param id 学生ID
   * @param payload 提交内容
   * @returns 修改后的学生档案
   */
  update(id: number, payload: StudentPayload): Observable<StudentRow> {
    return this.http.patch<StudentRow>(`student/${id}`, payload);
  }

  /**
   * 登录账号候选
   *
   * @returns 全部账号（含角色）
   */
  listAccounts(): Observable<AccountRow[]> {
    return this.http.get<AccountRow[]>('auth/user/index');
  }

  /**
   * 绑定登录账号
   *
   * @param studentId 学生ID
   * @param userId 账号ID
   * @returns 绑定后的学生档案
   */
  bindAccount(studentId: number, userId: number): Observable<StudentRow> {
    return this.http.post<StudentRow>(`student/${studentId}/account`, {
      userId,
    });
  }

  /**
   * 解除账号绑定
   *
   * @param studentId 学生ID
   * @returns 解除后的学生档案
   */
  unbindAccount(studentId: number): Observable<StudentRow> {
    return this.http.delete<StudentRow>(`student/${studentId}/account`);
  }
}
