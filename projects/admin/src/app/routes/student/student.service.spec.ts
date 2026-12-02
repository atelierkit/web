import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { StudentService } from './student.service';

describe('StudentService', () => {
  let service: StudentService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(StudentService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('学生列表走 GET student，关键字去空白后才带上', () => {
    service.listStudents(' 戚 ').subscribe();
    service.listStudents('   ').subscribe();

    const [withKeyword, withoutKeyword] = http.match((item) => item.url === 'student');
    expect(withKeyword.request.method).toBe('GET');
    expect(withKeyword.request.params.get('keyword')).toBe('戚');
    expect(withoutKeyword.request.params.has('keyword')).toBe(false);
    withKeyword.flush([]);
    withoutKeyword.flush([]);
  });

  it('账号候选走 GET auth/user/index', () => {
    service.listAccounts().subscribe();

    const req = http.expectOne('auth/user/index');
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('绑定走 POST student/:id/account，body 为 userId', () => {
    service.bindAccount(7, 5).subscribe();

    const req = http.expectOne('student/7/account');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ userId: 5 });
    req.flush({ id: 7, accountUserId: 5 });
  });

  it('解绑走 DELETE student/:id/account', () => {
    service.unbindAccount(7).subscribe();

    const req = http.expectOne('student/7/account');
    expect(req.request.method).toBe('DELETE');
    req.flush({ id: 7, accountUserId: null });
  });

  it('建档走 POST student', () => {
    service.create({ name: '小明', grade: '七年级' }).subscribe();

    const req = http.expectOne('student');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: '小明', grade: '七年级' });
    req.flush({ id: 9 });
  });

  it('编辑走 PATCH student/:id', () => {
    service.update(7, { name: '小明', grade: '八年级' }).subscribe();

    const req = http.expectOne('student/7');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ name: '小明', grade: '八年级' });
    req.flush({ id: 7 });
  });

  it('家长关联走 GET student/:id/relations（原样返回，含已解除的历史行）', () => {
    /** 后端返回 */
    const rows = [
      { id: 1, userId: 3, relation: 'parent', status: 'active', source: 'admin', confirmedAt: 1 },
      { id: 2, userId: 4, relation: 'parent', status: 'revoked', source: 'admin', confirmedAt: 0 },
    ];
    service.listRelations(7).subscribe((value) => expect(value).toEqual(rows));

    const req = http.expectOne('student/7/relations');
    expect(req.request.method).toBe('GET');
    req.flush(rows);
  });

  it('关联家长走 POST student/:id/relations，body 只有 userId', () => {
    service.bindRelation(7, 3).subscribe();

    const req = http.expectOne('student/7/relations');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ userId: 3 });
    req.flush({ id: 1, userId: 3, relation: 'parent', status: 'active' });
  });

  it('解除关联走 DELETE student/:id/relations/:relationId', () => {
    service.unbindRelation(7, 1).subscribe();

    const req = http.expectOne('student/7/relations/1');
    expect(req.request.method).toBe('DELETE');
    req.flush({ ok: true });
  });
});
