import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AvatarUploadService } from './avatar-upload.service';

/** 可用的图片类型 */
const IMAGE = new File(['fake'], 'me.png', { type: 'image/png' });

/**
 * 替换画布与位图解码
 *
 * 注：jsdom 没有 `createImageBitmap` 与真实的 2D 上下文，这里给最小替身，
 * 让服务里的裁剪流程可以完整跑通（尺寸取 `cropRectOf` 的输入，与真实实现一致）
 *
 * @returns 元素创建函数的 spy，注：调用方负责恢复，避免影响 TestBed 的清理
 */
function stubBrowserImage(): { restore: () => void } {
  /** 原始的元素创建函数，注：必须在打桩前取，否则会递归调用自己 */
  const create = document.createElement.bind(document);
  /** 假的位图 */
  const bitmap = { width: 400, height: 200, close: vi.fn() };
  /** 假的 2D 上下文 */
  const ctx = { drawImage: vi.fn() };
  /** 假的画布 */
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ctx,
    toBlob: (callback: (blob: Blob | null) => void) =>
      callback(new Blob(['webp'], { type: 'image/webp' })),
  };
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => bitmap),
  );
  const spy = vi
    .spyOn(document, 'createElement')
    .mockImplementation(((tag: string) =>
      tag === 'canvas' ? canvas : create(tag)) as typeof document.createElement);
  return { restore: () => spy.mockRestore() };
}

describe('AvatarUploadService', () => {
  let service: AvatarUploadService;
  let http: HttpTestingController;
  /** 浏览器 API 替身的恢复函数 */
  let restoreBrowser: () => void;

  beforeEach(() => {
    // 注：本文件每个用例都要换一套 HTTP 替身，显式重置可避免依赖框架的自动清理时机
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AvatarUploadService);
    http = TestBed.inject(HttpTestingController);
    restoreBrowser = stubBrowserImage().restore;
  });

  afterEach(() => {
    http.verify();
    // 注：只恢复本用例打的两个桩，不用 `vi.restoreAllMocks()` ——
    // 它会连带恢复框架内部对全局对象的替换，导致 TestBed 无法在下一个用例重置
    restoreBrowser();
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('不支持的格式直接拒绝，不发请求', async () => {
    const svg = new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' });
    await expect(service.upload(svg)).rejects.toThrow('仅支持 PNG、JPEG、WebP 格式的图片！');
    http.expectNone('user/avatar');
  });

  it('本人上传走 POST user/avatar，字段名固定 file 且不手写 Content-Type', async () => {
    const result = service.upload(IMAGE);
    // 注：上传前要先解码并裁剪，请求在几个微任务之后才发出，这里等它出现
    const req = await vi.waitFor(() => http.expectOne('user/avatar'));
    expect(req.request.method).toBe('POST');
    /** 提交体 */
    const body = req.request.body as FormData;
    expect(body instanceof FormData).toBe(true);
    // 注：后端是 FileInterceptor('file')，字段名不一致会直接 400
    expect(body.has('file')).toBe(true);
    // 注：Content-Type 必须由浏览器补 multipart boundary，手写会把 boundary 写没
    expect(req.request.headers.has('Content-Type')).toBe(false);
    req.flush({ avatar: '/static/avatar/a.webp' });
    await expect(result).resolves.toBe('/static/avatar/a.webp');
  });

  it('管理员为他人上传走 POST user/avatar/:id', async () => {
    const result = service.upload(IMAGE, 7);
    const req = await vi.waitFor(() => http.expectOne('user/avatar/7'));
    expect(req.request.method).toBe('POST');
    req.flush({ avatar: '/static/avatar/b.webp' });
    await expect(result).resolves.toBe('/static/avatar/b.webp');
  });

  it('图片解码失败时把错误抛给调用方（提示由调用方决定）', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        throw new Error('decode failed');
      }),
    );
    await expect(service.upload(IMAGE)).rejects.toThrow('decode failed');
    http.expectNone('user/avatar/7');
  });
});
