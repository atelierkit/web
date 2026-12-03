import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';

import { activeCountOf, fileNameOf, rowsOf } from './device.format';
import type { StudentKeyIssued, StudentKeyView } from './device.model';
import { ApiError, api } from '../core/api';

/**
 * 我的设备（电脑端授权）
 *
 * 学生在这里给自己的电脑签发一把 Key，再把它下载成 `capture.env` 放进
 * `~/.workbuddy/teach/`。**不要让学生把 Key 贴进对话** —— 聊天内容会进云端，
 * 等于把凭据发给第三方；这个页面存在的一半理由就是让"配置"不必经过对话。
 *
 * 注：明文只在签发那一次出现，列表接口只返回前缀。
 */
@Component({
  selector: 'stu-device',
  templateUrl: './device.component.html',
  styleUrl: './device.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeviceComponent implements OnInit {
  private readonly router = inject(Router);

  /** 密钥列表 */
  protected readonly keys = signal<StudentKeyView[]>([]);
  /** 加载中 */
  protected readonly loading = signal(true);
  /** 操作中 */
  protected readonly busy = signal(false);
  /** 错误提示 */
  protected readonly error = signal('');
  /** 本次新签发的密钥，注：关掉提示后即清空，明文不再可见 */
  protected readonly issued = signal<StudentKeyIssued | null>(null);
  /** 是否已复制 */
  protected readonly copied = signal(false);

  /** 展示行 */
  protected readonly rows = computed(() => rowsOf(this.keys(), Date.now()));
  /** 有效数量 */
  protected readonly activeCount = computed(() => activeCountOf(this.rows()));
  /** 是否已达上限 */
  protected readonly limitReached = computed(() => this.activeCount() >= 3);

  /** 页面初始化 */
  ngOnInit(): void {
    void this.load();
  }

  /** 生成一把新密钥 */
  protected async create(): Promise<void> {
    if (this.busy() || this.limitReached()) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.copied.set(false);
    try {
      const result = await api<StudentKeyIssued>('me/keys', {
        method: 'POST',
        body: {},
      });
      this.issued.set(result);
      await this.load();
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }

  /** 撤销一把密钥 */
  protected async revoke(id: number, name: string): Promise<void> {
    // 注：撤销不可逆（只能重新生成），必须二次确认
    if (!window.confirm(`撤销「${name}」后，那台电脑将无法再录错题。确定撤销？`)) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await api(`me/keys/${id}`, { method: 'DELETE' });
      await this.load();
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }

  /** 复制凭据文件内容 */
  protected async copyConfig(): Promise<void> {
    const config = this.issued()?.config;
    if (!config) {
      return;
    }
    try {
      await navigator.clipboard.writeText(config);
      this.copied.set(true);
    } catch {
      // 注：非 HTTPS 或浏览器拒绝剪贴板权限时会走到这里，提示手动选中即可
      this.error.set('浏览器不允许自动复制，请手动选中上面的内容');
    }
  }

  /** 下载凭据文件 */
  protected downloadConfig(): void {
    const issued = this.issued();
    if (!issued) {
      return;
    }
    const blob = new Blob([issued.config], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileNameOf(issued.keyPrefix);
    link.click();
    URL.revokeObjectURL(url);
  }

  /** 关闭"新密钥"提示 */
  protected dismiss(): void {
    this.issued.set(null);
    this.copied.set(false);
  }

  /** 返回首页 */
  protected back(): void {
    void this.router.navigateByUrl('/');
  }

  /** 读取列表 */
  private async load(): Promise<void> {
    try {
      const rows = await api<StudentKeyView[]>('me/keys');
      this.keys.set(rows);
      this.error.set('');
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.loading.set(false);
    }
  }
}

/**
 * 取可读的错误原因
 *
 * @param error 捕获的异常
 * @returns 文案
 */
function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : '网络异常，请稍后重试';
}
