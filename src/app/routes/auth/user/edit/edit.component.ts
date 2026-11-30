import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { apiErrorMessage } from '@core';
import { SFSchema, SFUISchema } from '@delon/form';
import {
  AvatarUploadService,
  SHARED_IMPORTS,
  PASSWORD_MAX,
  PASSWORD_MIN,
  PASSWORD_PATTERN,
  UserAvatar,
} from '@shared';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { NzUploadFile, NzUploadModule } from 'ng-zorro-antd/upload';
import { catchError, map, of } from 'rxjs';

import { AuthRole, AuthService, UserCreatePayload, UserUpdatePayload } from '../../auth.service';

/** 用户名规则，注：与后端 USERNAME_RE 保持一致（后端入库前统一转小写） */
const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/;

/** 用户弹窗入参 */
interface UserEditData {
  /** 用户ID，注：缺省表示新建 */
  id?: number;
}

/** 角色下拉项，注：SF 的 select 枚举要求 { label, value } 结构 */
interface RoleOption {
  /** 展示文案 */
  label: string;
  /** 角色标识 */
  value: string;
}

/**
 * 用户编辑组件
 *
 * 负责建号与编辑资料；建号必须带登录用户名与密码，编辑态不含改密；
 * 表单用 `@delon/form` 的 SF 动态表单（schema 驱动，替代手写 ReactiveForms）
 */
@Component({
  selector: 'auth-user-edit',
  templateUrl: './edit.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED_IMPORTS, UserAvatar, NzUploadModule],
})
export class AuthUserEditComponent implements OnInit {
  private readonly authSrv = inject(AuthService);
  private readonly avatarSrv = inject(AvatarUploadService);
  private readonly modalRef = inject(NzModalRef);
  private readonly msgSrv = inject(NzMessageService);
  /** 弹窗入参 */
  private readonly data = inject<UserEditData>(NZ_MODAL_DATA);

  /** 待编辑的用户ID，注：为空表示新建 */
  readonly recordId = this.data?.id;
  /** 是否编辑态 */
  readonly editable = !!this.recordId;
  /** 表单数据，注：为 null 表示详情尚未就绪，SF 模板据此显示加载态 */
  readonly formData = signal<Record<string, unknown> | null>(
    this.editable ? null : { status: true, roles: [] },
  );
  /** 当前头像地址，注：空串表示未设置，模板回退名字首字符 */
  readonly avatar = signal('');
  /** 头像回退文本用的昵称 */
  readonly displayName = computed(() => String(this.formData()?.['name'] ?? ''));
  /** 头像回退文本用的用户名 */
  readonly displayUsername = computed(() => String(this.formData()?.['username'] ?? ''));
  /** 头像上传在途 */
  readonly uploading = signal(false);

  /** 表单 schema */
  readonly schema: SFSchema = {
    properties: {
      username: {
        type: 'string',
        title: '用户名',
        maxLength: 20,
        pattern: USERNAME_RE.source,
        // 注：编辑态用户名是登录凭据、不可改，只读化由下方 ui 控制
        readOnly: this.editable,
      },
      password: {
        type: 'string',
        title: '密码',
        minLength: PASSWORD_MIN,
        maxLength: PASSWORD_MAX,
        pattern: PASSWORD_PATTERN.source,
        // 注：编辑态不含改密，隐藏字段（隐藏项不参与校验）
        // 注：@delon/form 22 无独立 password widget，用 string widget 的 type 属性渲染密码框
        ui: { type: 'password', hidden: this.editable },
      },
      name: { type: 'string', title: '昵称', maxLength: 30 },
      // 注：头像不在表单里 —— 它是二进制上传，不是可编辑的文本字段；
      // 由弹窗顶部的头像区单独上传（走 `POST user/avatar/:id`），保存时也不提交 avatar
      email: { type: 'string', title: '邮箱', format: 'email' },
      roles: {
        // 注：多选字符串数组。不能写 type:'array'——SF 会套用 ArrayProperty（数组对象模型），
        // 它遍历每个元素用 schema.items 建子属性，基础类型数组没有 items 会抛
        // `Cannot read properties of undefined (reading '$ref')`；带 items 又会触发
        // resolveIfSchema 的 `Object.keys(undefined)`。故用 type:'string' + select multiple，
        // SelectWidget 多选时直接把字符串数组写入值，选项由 ui.$roles.asyncData 提供。
        type: 'string',
        title: '角色',
        default: [],
      },
      status: { type: 'boolean', title: '状态' },
      // 注：审计字段放在表单末尾做只读展示，仅在编辑态出现
      ...(this.editable
        ? {
            createAt: { type: 'number', title: '创建时间' },
            updateAt: { type: 'number', title: '更新时间' },
          }
        : {}),
    },
    // 注：必填项与后端 DTO 对齐 —— 新建只有用户名+密码必填，其余可选；
    // 编辑态只提交改动字段，全部可选（用户名只读展示，后端 update 不接收用户名）
    required: this.editable ? [] : ['username', 'password'],
  };

  /** 表单样式 */
  readonly ui: SFUISchema = {
    $username: {
      placeholder: '登录用户名（3-20 位字母、数字、下划线或短横线）',
      // 编辑态把「只读」落在 ui 层，避免登录凭据被误改
      readOnly: this.editable,
    },
    $password: { placeholder: '初始密码（8-64 位，含字母和数字）' },
    $name: { placeholder: '缺省取用户名' },
    $email: { placeholder: '可选资料，用于找回密码' },
    $roles: {
      widget: 'select',
      mode: 'multiple',
      placeholder: '未授权任何角色',
      // 注：角色清单动态拉取，失败时退化为管理员一项，避免下拉为空导致无法授权
      asyncData: () =>
        this.authSrv.roles().pipe(
          map((rows) => this.toOptions(rows)),
          catchError(() => of([{ label: '管理员', value: 'admin' }])),
        ),
    },
    $status: { checkedChildren: '启用', unCheckedChildren: '禁用' },
    // 注：时间戳只读展示，格式化交给 `at` 小部件（shared/json-schema/at）
    $createAt: { widget: 'at' },
    $updateAt: { widget: 'at' },
  };

  /** 页面初始化 */
  ngOnInit(): void {
    if (!this.recordId) {
      return;
    }
    this.authSrv.user(this.recordId).subscribe({
      next: (user) => {
        this.avatar.set(user.avatar ?? '');
        this.formData.set({
          username: user.username,
          name: user.name,
          email: user.email ?? '',
          roles: user.roles ?? [],
          status: user.status,
          // 注：只读项给原始时间戳，格式化由 `at` 小部件负责
          createAt: user.create?.at ?? null,
          updateAt: user.update?.at ?? null,
        });
      },
      error: (err: unknown) => {
        // 详情取不到时弹窗无法继续编辑，提示后关闭
        this.msgSrv.error(apiErrorMessage(err, '加载用户详情失败，请稍后重试！'));
        this.close();
      },
    });
  }

  /**
   * 选中头像文件后的处理
   *
   * 注：返回 false 阻止 `nz-upload` 自己发请求 —— 请求要带统一拦截器里的令牌与错误处理
   *
   * @param file 用户选中的文件
   * @returns 恒为 false
   */
  protected readonly beforeUpload = (file: NzUploadFile): boolean => {
    // nz-upload 不做包装，运行时拿到的就是 File（只是多挂了一个 uid），这里做一次类型收窄
    void this.upload(file as unknown as File);
    return false;
  };

  /**
   * 为当前编辑的用户上传头像
   *
   * 注 1：走管理员接口 `POST user/avatar/:id`，落库的是目标用户而不是当前登录的管理员
   * 注 2：新建态没有用户ID，不显示上传入口（创建后再进编辑上传）
   *
   * @param file 用户选中的原图
   */
  private async upload(file: File): Promise<void> {
    if (!this.recordId || this.uploading()) {
      return;
    }
    this.uploading.set(true);
    try {
      /** 新的头像地址 */
      const avatar = await this.avatarSrv.upload(file, this.recordId);
      this.avatar.set(avatar);
      this.msgSrv.success('头像已更新');
    } catch (err) {
      this.msgSrv.error(apiErrorMessage(err, '头像上传失败，请稍后重试！'));
    } finally {
      this.uploading.set(false);
    }
  }

  /**
   * 保存用户信息（新建或更新）
   *
   * @param value SF 表单提交值
   */
  save(value: Record<string, unknown>): void {
    /** 电子邮箱，注：空串表示清空（后端转 NULL，避免撞唯一索引） */
    const email = String(value['email'] ?? '').trim();
    if (this.recordId) {
      /** 更新信息，注：不含用户名、密码与头像 —— 改密走用户自己的设置页或邮箱重置，头像走上传接口 */
      const payload: UserUpdatePayload = {
        name: String(value['name'] ?? '').trim(),
        email,
        status: value['status'] as boolean,
        roles: (value['roles'] as string[] | undefined) ?? [],
      };
      this.authSrv.updateUser(this.recordId, payload).subscribe({
        next: () => this.done('保存成功'),
        error: (err: unknown) =>
          this.msgSrv.error(apiErrorMessage(err, '保存用户信息失败，请稍后重试！')),
      });
      return;
    }
    /** 创建信息，注：用户名提交前转小写，密码明文交由服务端校验与哈希；头像创建后单独上传 */
    const payload: UserCreatePayload = {
      username: String(value['username'] ?? '')
        .trim()
        .toLowerCase(),
      password: String(value['password'] ?? ''),
      name: String(value['name'] ?? '').trim(),
      email,
      status: value['status'] as boolean,
      roles: (value['roles'] as string[] | undefined) ?? [],
    };
    this.authSrv.createUser(payload).subscribe({
      next: () => this.done('创建成功'),
      error: (err: unknown) =>
        this.msgSrv.error(apiErrorMessage(err, '创建用户失败，请稍后重试！')),
    });
  }

  /** 关闭弹窗 */
  close(): void {
    this.modalRef.close(false);
  }

  /**
   * 角色清单转下拉项
   *
   * @param rows 角色清单，注：类型与角色提交信息不同，只用到 id / name
   * @returns 下拉项
   */
  private toOptions(rows: AuthRole[]): RoleOption[] {
    return rows.map((item) => ({ label: item.name, value: item.id }));
  }

  /**
   * 保存成功后的收尾
   *
   * @param text 提示文案
   */
  private done(text: string): void {
    this.msgSrv.success(text);
    this.modalRef.close(true);
  }
}
