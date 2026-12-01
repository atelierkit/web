import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { KnowledgeService } from './knowledge.service';

describe('KnowledgeService', () => {
  let service: KnowledgeService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(KnowledgeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('列表走 GET knowledge，只把有值的条件放进 params', () => {
    service.list({ status: false, pi: 1, ps: 20, keyword: undefined }).subscribe();

    const req = http.expectOne((item) => item.url === 'knowledge');
    expect(req.request.method).toBe('GET');
    // 注：status=false 是有意义取值，不能被当成"空"过滤掉
    expect(req.request.params.get('status')).toBe('false');
    expect(req.request.params.has('keyword')).toBe(false);
    req.flush({ total: 0, data: [] });
  });

  it('新建走 POST knowledge', () => {
    service
      .create({ id: 'kp-1', name: '名称', subject: '', grade: '', aliases: [], sort: 0 })
      .subscribe();

    const req = http.expectOne('knowledge');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({ id: 'kp-1', name: '名称' });
    req.flush({ id: 'kp-1' });
  });

  it('修改走 PATCH knowledge/:id，编码做 URL 编码', () => {
    service
      .update('math-g8-linear', {
        name: '名称',
        subject: '',
        grade: '',
        aliases: [],
        sort: 0,
        status: false,
      })
      .subscribe();

    const req = http.expectOne('knowledge/math-g8-linear');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toMatchObject({ status: false });
    req.flush({ id: 'math-g8-linear' });
  });
});
