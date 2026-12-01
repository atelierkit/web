import { clearToken, tokenOf } from './token';

/** 请求方法 */
export type ApiMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** 一次请求的可选项 */
export interface ApiOptions {
  /** 请求方法，默认 GET */
  method?: ApiMethod;
  /** JSON 请求体 */
  body?: unknown;
  /** 是否匿名请求，注：登录接口不能带旧令牌 */
  anonymous?: boolean;
}

/** 接口错误，注：`status` 供调用方区分 401 / 409 等分支 */
export class ApiError extends Error {
  /**
   * 构造函数
   *
   * @param status HTTP 状态码
   * @param message 后端返回的可读原因
   */
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** 后端地址，由 `main.ts` 读 `assets/config.json` 后注入 */
let baseUrl = '';

/**
 * 设置后端地址
 *
 * @param value 形如 `//localhost:8080/` 的地址
 */
export function setApiBase(value: string): void {
  baseUrl = value.replace(/\/+$/, '');
}

/** 当前后端地址 */
export function apiBase(): string {
  return baseUrl;
}

/**
 * 从错误响应体里取可读原因
 *
 * @param data 已解析的响应体
 * @returns 原因文本，取不到时为 null
 */
function messageOf(data: unknown): string | null {
  if (!data || typeof data !== 'object' || !('message' in data)) {
    return null;
  }
  const message = (data as { message: unknown }).message;
  if (typeof message === 'string') {
    return message;
  }
  // Nest 的 ValidationPipe 可能返回字符串数组
  if (Array.isArray(message)) {
    return message.filter((item) => typeof item === 'string').join('；');
  }
  return null;
}

/**
 * 发起一次 JSON 请求
 *
 * 注：学生端刻意用 `fetch` 而不是 `HttpClient` —— 只有 6 个接口，
 * 引入拦截器链与 RxJS 反而增加体积；401 一律清令牌，由各页面提示重新登录。
 *
 * @param path 接口路径（不带前导斜杠也可以）
 * @param options 请求选项
 * @returns 解析后的响应体
 * @throws ApiError 非 2xx 响应时抛出
 */
export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  /** 请求头 */
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
  }
  /** 令牌 */
  const token = tokenOf();
  if (!options.anonymous && token) {
    headers['token'] = token;
  }

  /** 响应 */
  const response = await fetch(`${baseUrl}/${path.replace(/^\/+/, '')}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  /** 响应文本，注：204 没有响应体 */
  const text = response.status === 204 ? '' : await response.text();
  /** 解析后的响应体 */
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !options.anonymous) {
      // 注：令牌过期/被撤销时立刻清掉，避免页面反复用死令牌请求
      clearToken();
    }
    throw new ApiError(response.status, messageOf(data) ?? `请求失败（${response.status}）`);
  }
  return data as T;
}
