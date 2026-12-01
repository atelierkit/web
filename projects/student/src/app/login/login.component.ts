import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { login } from '../core/auth';

/**
 * 学生端登录页
 *
 * 注：刻意不用 admin 的 passport 皮肤 —— 学生端不引 `@delon/theme` 与 nz 表单，
 * 一个输入框加一个按钮就够，样式全部自建。
 */
@Component({
  selector: 'stu-login',
  templateUrl: './login.component.html',
  styleUrl: './login.component.less',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
})
export class LoginComponent {
  private readonly router = inject(Router);

  /** 登录表单 */
  protected readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });
  /** 错误提示 */
  protected readonly error = signal('');
  /** 提交中 */
  protected readonly loading = signal(false);

  /** 提交登录 */
  protected async submit(): Promise<void> {
    this.error.set('');
    if (this.form.invalid || this.loading()) {
      return;
    }
    this.loading.set(true);
    try {
      const { username, password } = this.form.getRawValue();
      await login(username, password);
      await this.router.navigateByUrl('/');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : '登录失败，请稍后重试');
    } finally {
      this.loading.set(false);
    }
  }
}
