import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { AVATAR_SIDE, cropRectOf } from './avatar-crop';

/** 允许的头像格式，注：后端还会按文件头再判一次，前端这道只为给出更快的提示 */
const ACCEPT_RE = /^image\/(?:png|jpeg|webp)$/i;

/**
 * 头像上传服务
 *
 * 注 1：裁剪与上传只有这一份实现 —— 个人资料页（传自己）与管理端用户编辑（传别人）
 *      共用，否则两处的格式校验、压缩参数与接口路径会逐渐分叉
 * 注 2：上传前统一裁成 256×256 的正方形并压成 WebP，避免用户传 4MB 手机原图拖慢页头
 * 注 3：接口成功后返回的是后端下发的访问地址（本地驱动为 `/static/...`，
 *      对象存储驱动为带时效的签名地址），调用方直接放进 `<img>` 或写回资料即可
 */
@Injectable({ providedIn: 'root' })
export class AvatarUploadService {
  private readonly http = inject(HttpClient);

  /**
   * 上传头像
   *
   * @param file 用户选中的原图
   * @param userId 目标用户ID，注：缺省表示「当前登录用户」；传了就走管理员接口
   * @returns 新的头像访问地址
   * @throws Error 格式不支持、图片损坏或接口失败
   */
  async upload(file: File, userId?: number): Promise<string> {
    if (!ACCEPT_RE.test(file.type)) {
      throw new Error('仅支持 PNG、JPEG、WebP 格式的图片！');
    }
    /** 裁剪压缩后的图片 */
    const blob = await this.toSquareBlob(file);
    /** 上传表单，注：字段名固定 `file`，与后端 `FileInterceptor('file')` 对齐 */
    const body = new FormData();
    // 手动设 Content-Type 会把 multipart boundary 写没，交给浏览器补
    body.append('file', blob, 'avatar.webp');
    /** 接口路径，注：管理员改他人头像走独立路由，不在本人接口上开 `userId` 分支 */
    const path = userId === undefined ? 'user/avatar' : `user/avatar/${userId}`;
    /** 上传结果 */
    const result = await firstValueFrom(this.http.post<{ avatar: string }>(path, body));
    return result.avatar;
  }

  /**
   * 居中裁剪并压缩为 WebP
   *
   * 注：`createImageBitmap` 的 `imageOrientation: 'from-image'` 用于修手机竖拍横躺；
   * 个别浏览器不认这个选项，降级后仍能裁剪，只是方向可能依赖 EXIF
   *
   * @param file 原图
   * @returns 256×256 的图片数据
   */
  private async toSquareBlob(file: File): Promise<Blob> {
    /** 解码后的位图 */
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      bitmap = await createImageBitmap(file);
    }
    try {
      /** 裁剪区域 */
      const { sx, sy, size } = cropRectOf(bitmap.width, bitmap.height);
      if (!size) {
        throw new Error('图片尺寸不合法');
      }
      /** 画布 */
      const canvas = document.createElement('canvas');
      canvas.width = AVATAR_SIDE;
      canvas.height = AVATAR_SIDE;
      /** 2D 上下文 */
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('当前浏览器不支持图片处理');
      }
      ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, AVATAR_SIDE, AVATAR_SIDE);
      /** 压缩后的图片，注：浏览器不支持 WebP 时会回退 PNG，后端两种都收 */
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', 0.85),
      );
      if (!blob) {
        throw new Error('图片压缩失败');
      }
      return blob;
    } finally {
      bitmap.close();
    }
  }
}
