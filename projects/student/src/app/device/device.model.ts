/** 学生密钥视图（与后端 `ApiKeyView` 对齐） */
export interface StudentKeyView {
  /** Key ID */
  id: number;
  /** 所属学生ID */
  studentId: number;
  /** 可见前缀 */
  keyPrefix: string;
  /** 名称 */
  name: string;
  /** 授权范围 */
  scopes: string[];
  /** 过期时间（0 表示长期有效） */
  expiresAt: number;
  /** 撤销时间（0 表示未撤销） */
  revokedAt: number;
  /** 最近使用时间（0 表示从未使用） */
  lastUsedAt: number;
  /** 签发时间 */
  createdAt: number;
}

/**
 * 刚签发的密钥
 *
 * 注：`key` 与 `config` **只在该次响应里存在**，刷新页面就再也取不到 —— 服务端只存 sha256。
 */
export interface StudentKeyIssued extends StudentKeyView {
  /** 明文 Key */
  key: string;
  /** 可直接落盘的凭据文件内容 */
  config: string;
}
