import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { StatsService } from './stats.service';

describe('StatsService', () => {
  let service: StatsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(StatsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('总览走 GET stats/overview，只带有值的条件', () => {
    service.overview({ studentId: 2, days: 30 }).subscribe();
    service.overview().subscribe();

    const [withQuery, withoutQuery] = http.match((item) => item.url === 'stats/overview');
    expect(withQuery.request.method).toBe('GET');
    expect(withQuery.request.params.get('studentId')).toBe('2');
    expect(withQuery.request.params.get('days')).toBe('30');
    expect(withoutQuery.request.params.keys().length).toBe(0);
    withQuery.flush({ total: 0 });
    withoutQuery.flush({ total: 0 });
  });

  it('知识点分布走 GET stats/knowledge', () => {
    service.knowledge({ studentId: 2 }).subscribe();

    const req = http.expectOne((item) => item.url === 'stats/knowledge');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('studentId')).toBe('2');
    req.flush({ total: 0, data: [] });
  });
});
