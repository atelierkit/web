import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrongQuestionService } from './wrong-question.service';

describe('WrongQuestionService', () => {
  let service: WrongQuestionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WrongQuestionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('列表走 GET wrong-question，只把有值的条件放进 params', () => {
    service.list({ status: 'draft', pi: 2, ps: 20, keyword: undefined }).subscribe();

    const req = http.expectOne((item) => item.url === 'wrong-question');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('status')).toBe('draft');
    expect(req.request.params.get('pi')).toBe('2');
    expect(req.request.params.get('ps')).toBe('20');
    // 注：undefined 不能进 params —— Angular 会直接抛错
    expect(req.request.params.has('keyword')).toBe(false);
    req.flush({ total: 1, data: [] });
  });

  it('详情走 GET wrong-question/:id', () => {
    service.show(21).subscribe();

    const req = http.expectOne('wrong-question/21');
    expect(req.request.method).toBe('GET');
    req.flush({ id: 21 });
  });

  it('学生清单走 GET student（用于把 studentId 映射成姓名）', () => {
    service.students().subscribe();

    const req = http.expectOne('student');
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 1, name: '戚泽然', grade: '八年级' }]);
  });
});
