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

/** 家长关联，注：字段与后端 `StudentRelationView` 一一对应 */
export interface RelationRow {
  /** 关联ID */
  id: number;
  /** 账号ID（家长） */
  userId: number;
  /** 关系类型（parent / teacher） */
  relation: string;
  /** 状态（pending / active / revoked），注：解除不删行，历史仍会查出来 */
  status: string;
  /** 发起方（student / admin） */
  source: string;
  /** 生效时间（毫秒） */
  confirmedAt: number;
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

  /**
   * 某学生的家长关联
   *
   * 注：后端返回**全部**关联（含已解除的历史行），前端只展示 `status === 'active'` 的；
   * 不在这里过滤，是为了让「解除过又重绑」的场景能保留可追溯的视图。
   *
   * @param studentId 学生ID
   * @returns 关联列表
   */
  listRelations(studentId: number): Observable<RelationRow[]> {
    return this.http.get<RelationRow[]>(`student/${studentId}/relations`);
  }

  /**
   * 关联家长账号
   *
   * 注：后端只接受具备 `parent` 角色的账号，且重复关联幂等（返回既有行）。
   *
   * @param studentId 学生ID
   * @param userId 家长账号ID
   * @returns 关联
   */
  bindRelation(studentId: number, userId: number): Observable<RelationRow> {
    return this.http.post<RelationRow>(`student/${studentId}/relations`, { userId });
  }

  /**
   * 解除家长关联
   *
   * 注：解除是「置为 revoked」而不是删行，学生与错题数据不受影响。
   *
   * @param studentId 学生ID
   * @param relationId 关联ID
   * @returns 是否成功
   */
  unbindRelation(studentId: number, relationId: number): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`student/${studentId}/relations/${relationId}`);
  }
}
