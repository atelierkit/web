/**
 * 服务编辑弹窗的取值规则
 *
 * 注：抽成独立模块而不是写在组件里，是为了能在单元测试里直接覆盖 ——
 * 组件文件 import 了 `SHARED_IMPORTS`，测试一旦加载它就会把整片页面模块带进覆盖率分母
 * （见 `vitest.config.ts` 的注释）。这里两条规则恰好最需要被钉住：
 * ① 回填时要把拆开的 `protocol/host/port/path` 还原成表单要的形态；
 * ② 提交时 `url` 与 `host` 只能二选一（Kong 同时收到会报 schema 校验失败）
 */
import type { KongObject } from '../../object/object.types';

/** 服务后端的寻址方式：`url` 简写 / 上游名 */
export type ServiceHostType = 'url' | 'upstream';

/** 上游模式的默认协议 */
const DEFAULT_PROTOCOL = 'http';

/**
 * 上游模式的默认端口
 *
 * 注：真实端口由该上游下的 target 决定，service 上的端口只是占位
 */
const DEFAULT_PORT = 80;

/**
 * 判定服务当前是「地址」还是「上游」形态
 *
 * 注：Kong 的 service 没有 `upstream` 字段，指向上游的方式是把 `host` 写成上游的**名字**，
 * 故只能拿上游清单比对。比对不中（含空串）一律按地址处理，避免把普通主机名误判成上游
 *
 * @param host 服务的主机字段
 * @param upstreamNames 当前站点已有的上游名称
 * @returns 寻址方式
 */
export function detectHostType(host: string, upstreamNames: readonly string[]): ServiceHostType {
  return host !== '' && upstreamNames.includes(host) ? 'upstream' : 'url';
}

/**
 * 由拆分字段拼回完整地址
 *
 * @param row 服务详情
 * @returns `协议://主机:端口/路径` 形态的地址，注：端口缺失时不拼冒号
 */
export function serviceUrlOf(row: KongObject): string {
  /** 协议 */
  const protocol = typeof row['protocol'] === 'string' ? row['protocol'] : DEFAULT_PROTOCOL;
  /** 主机 */
  const host = typeof row['host'] === 'string' ? row['host'] : '';
  /** 端口 */
  const port = row['port'] === undefined || row['port'] === null ? '' : String(row['port']);
  /** 路径，注：Kong 无路径时给 `null`，不能拼成字面量 `null` */
  const path = typeof row['path'] === 'string' ? row['path'] : '';
  return `${protocol}://${host}${port === '' ? '' : `:${port}`}${path}`;
}

/**
 * 服务详情 → 表单初值
 *
 * @param row 服务详情
 * @param hostType 寻址方式，注：由 `detectHostType` 依据上游清单判定
 * @returns 表单初值
 */
export function serviceFormValue(
  row: KongObject,
  hostType: ServiceHostType,
): Record<string, unknown> {
  /** 两种形态共有的字段 */
  const common: Record<string, unknown> = {
    name: row['name'],
    host_type: hostType,
    protocol: typeof row['protocol'] === 'string' ? row['protocol'] : DEFAULT_PROTOCOL,
    port: typeof row['port'] === 'number' ? row['port'] : DEFAULT_PORT,
    connect_timeout: row['connect_timeout'],
    read_timeout: row['read_timeout'],
    write_timeout: row['write_timeout'],
    retries: row['retries'],
    enabled: row['enabled'],
  };
  if (hostType === 'upstream') {
    return { ...common, upstream: typeof row['host'] === 'string' ? row['host'] : '' };
  }
  return { ...common, url: serviceUrlOf(row) };
}

/**
 * 表单值 → 提交给 Kong 的服务数据
 *
 * 注 1：`url` 与 `host` 必须二选一 —— 同时提交会被 Kong 判为非法，故按 `host_type` 只留一边；
 * 被丢弃的另一边的表单残留值也不会带出去
 * 注 2：`path` 不在这里提交。切到上游形态时保留原 path 是 Kong 的行为（等价于给上游挂路径前缀），
 * 需要改路径的用户回到地址形态里改
 *
 * @param value 表单值
 * @returns 提交给 Kong 的服务数据
 */
export function servicePayload(value: Record<string, unknown>): Record<string, unknown> {
  /** 两种形态共有的字段 */
  const common: Record<string, unknown> = {
    name: value['name'],
    connect_timeout: value['connect_timeout'],
    read_timeout: value['read_timeout'],
    write_timeout: value['write_timeout'],
    retries: value['retries'],
    enabled: value['enabled'],
  };
  /** 寻址字段，注：`protocol` 与 `port` 只在表单里为空时才用默认值 */
  const target: Record<string, unknown> =
    value['host_type'] === 'upstream'
      ? {
          host: value['upstream'],
          protocol:
            typeof value['protocol'] === 'string' && value['protocol'] !== ''
              ? value['protocol']
              : DEFAULT_PROTOCOL,
          port: typeof value['port'] === 'number' ? value['port'] : DEFAULT_PORT,
        }
      : { url: value['url'] };
  // 注：值为 `undefined` 的字段会被 JSON 丢掉，这里显式过滤让提交体的形状一眼可见
  return Object.fromEntries(
    Object.entries({ ...common, ...target }).filter(([, item]) => item !== undefined),
  );
}
