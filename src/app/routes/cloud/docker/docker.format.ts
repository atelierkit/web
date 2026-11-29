/**
 * Docker 页面的文案与格式转换
 *
 * 注：抽成独立模块而不是写在组件里，是为了能在单元测试里直接覆盖 ——
 * 组件文件 import 了 `SHARED_IMPORTS`，测试一旦加载它就会把整片页面模块带进覆盖率分母
 * （实测全局语句覆盖率会从 92% 掉到 72%），而这里的取值规则恰好最需要被钉住
 */

import type { DockerNetworkDetail } from './object/object.types';

/** 容器行里的网络端点，注：后端 `DockerContainerNetwork` 的子集，只读展示用得到的三项 */
interface ContainerNetworkOfRow {
  /** 网络名 */
  name: string;
  /** IPv4 地址 */
  ipv4: string;
  /** IPv6 地址 */
  ipv6: string;
}

/** 已分配的 IP 行，注：网关与容器端点合成一张地址表 */
export interface DockerNetworkAllocation {
  /** IP 地址 */
  ip: string;
  /** 使用者，注：网关行固定为「默认网关」，容器行给容器名 */
  holder: string;
  /** 类型文案 */
  kind: string;
  /** MAC 地址，网关行与无端点的容器行为空串 */
  mac: string;
}

/**
 * 容器状态 → 文案与标签色
 *
 * 注：文案与颜色同源于此表，表格的 tag 列与其它展示都从这里取，避免两处口径漂移
 */
export const STATE_TAG: Record<string, { text: string; color: string }> = {
  running: { text: '运行中', color: 'green' },
  exited: { text: '已停止', color: 'default' },
  paused: { text: '已暂停', color: 'gold' },
  restarting: { text: '重启中', color: 'gold' },
  created: { text: '已创建', color: 'blue' },
  removing: { text: '删除中', color: 'gold' },
  dead: { text: '异常', color: 'red' },
};

/**
 * 字节数 → 可读体积
 *
 * @param size 字节数
 * @returns 如 `1.5 GB`，0 或非法值给 `0 B`
 */
export function bytesText(size: number): string {
  if (!Number.isFinite(size) || size <= 0) {
    return '0 B';
  }
  /** 单位表 */
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  /** 当前数值 */
  let value = size;
  /** 当前单位下标 */
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  // 注：字节数不带小数（`1.0 B` 很怪），其余保留一位
  return index === 0 ? `${Math.round(value)} B` : `${value.toFixed(1)} ${units[index]}`;
}

/**
 * 秒级时间戳 → 本地时间文本
 *
 * @param seconds 秒级时间戳
 * @returns `YYYY-MM-DD HH:mm:ss`，0 或非法值给 `-`
 */
export function timeTextOf(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '-';
  }
  return dateTextOf(new Date(seconds * 1000));
}

/**
 * ISO 时间字符串 → 本地时间文本
 *
 * @param value ISO 字符串，注：Docker 的空时间是 `0001-01-01T00:00:00Z`
 * @returns `YYYY-MM-DD HH:mm:ss`，空值 / 零值给 `-`，解析不了的原样返回
 */
export function isoTextOf(value: string): string {
  if (!value || value.startsWith('0001-')) {
    return '-';
  }
  /** 毫秒时间戳 */
  const time = Date.parse(value);
  if (Number.isNaN(time)) {
    return value;
  }
  return dateTextOf(new Date(time));
}

/**
 * 容器状态 → 中文文案
 *
 * @param state daemon 返回的 State
 * @returns 展示文案
 */
export function stateText(state: string): string {
  return STATE_TAG[state]?.text ?? (state || '-');
}

/**
 * 容器状态 → 标签颜色
 *
 * @param state daemon 返回的 State
 * @returns ng-zorro 的标签色名
 */
export function stateColor(state: string): string {
  return STATE_TAG[state]?.color ?? 'default';
}

/**
 * 协议 → 展示文案
 *
 * @param protocol `http` / `https`
 * @returns 展示文案
 */
export function protocolText(protocol: string): string {
  if (protocol === 'https') {
    return 'https（加密）';
  }
  if (protocol === 'http') {
    return 'http（明文）';
  }
  return protocol || '-';
}

/**
 * 证书校验开关 → 展示文案
 *
 * @param verify 是否校验证书链
 * @returns 展示文案
 */
export function verifyText(verify: boolean): string {
  return verify ? '校验' : '不校验';
}

/**
 * 字段 → 字符串
 *
 * @param value 原始值
 * @returns 字符串，非字符串 / 空值给空串
 */
function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * 取出容器行里的网络端点
 *
 * 注 1：列表行是 `Record<string, unknown>`（后端按资源类型下发不同字段），
 * 这里做一次收敛，脏数据不抛异常
 * 注 2：**保持后端给的顺序**（已按网络名升序），名称列与 IP 列才能逐项对齐
 *
 * @param value 行里的 `networks` 字段
 * @returns 端点清单
 */
function networksOf(value: unknown): ContainerNetworkOfRow[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object')
    .map((item) => ({
      name: textOf(item['name']),
      ipv4: textOf(item['ipv4']),
      ipv6: textOf(item['ipv6']),
    }));
}

/**
 * 容器的网络名 → 展示文本
 *
 * @param value 行里的 `networks` 字段
 * @returns 如 `bridge, main-net`，没有网络时给 `-`
 */
export function networkNamesText(value: unknown): string {
  /** 网络名清单 */
  const names = networksOf(value)
    .map((item) => item.name)
    .filter((name) => name !== '');
  return names.length === 0 ? '-' : names.join(', ');
}

/**
 * 容器的 IP 地址 → 展示文本
 *
 * 注：一个容器可以接多个网络，容器自身既有 IPv4 也可能有 IPv6；同一网络的两类地址
 * 用 ` / ` 连、网络之间用 `, ` 连，顺序与网络名列一致
 *
 * @param value 行里的 `networks` 字段
 * @returns 如 `172.17.0.3, 172.18.0.2 / fd00::2`，没有地址时给 `-`
 */
export function networkIpsText(value: unknown): string {
  /** 各网络的地址文本 */
  const parts = networksOf(value)
    .map((item) => [item.ipv4, item.ipv6].filter((ip) => ip !== '').join(' / '))
    .filter((text) => text !== '');
  return parts.length === 0 ? '-' : parts.join(', ');
}

/**
 * 网络的子网 → 展示文本
 *
 * 注：列表接口就带 `IPAM`（实测 1.56），故子网与网关不必等详情即可进列表列；
 * 一个网络可以有多个子网（`--subnet` 可重复），逐项用 `, ` 连
 *
 * @param value 行里的 `subnets` 字段
 * @returns 如 `172.18.0.0/16 / 172.18.0.1`，没有子网时给 `-`
 */
export function subnetsText(value: unknown): string {
  if (!Array.isArray(value)) {
    return '-';
  }
  /** 各子网的文本 */
  const parts = value
    .filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object')
    .map((item) => {
      /** 子网 */
      const subnet = textOf(item['subnet']);
      /** 网关 */
      const gateway = textOf(item['gateway']);
      if (subnet === '') {
        return '';
      }
      return gateway === '' ? subnet : `${subnet} / ${gateway}`;
    })
    .filter((text) => text !== '');
  return parts.length === 0 ? '-' : parts.join(', ');
}

/**
 * IPv4 → 可比较的数值
 *
 * 注：只用于排序，非 IPv4（IPv6、空串、脏值）一律给 `Infinity`，排在 IPv4 之后
 *
 * @param ip 地址
 * @returns 数值
 */
function ipOrderOf(ip: string): number {
  /** 四段 */
  const parts = ip.split('.');
  if (parts.length !== 4) {
    return Number.POSITIVE_INFINITY;
  }
  /** 累积值 */
  let value = 0;
  for (const part of parts) {
    /** 当前段 */
    const num = Number(part);
    if (!Number.isInteger(num) || num < 0 || num > 255) {
      return Number.POSITIVE_INFINITY;
    }
    value = value * 256 + num;
  }
  return value;
}

/**
 * 网络的「已分配 IP」地址表
 *
 * 注 1：网关不是容器端点，但确实占着一个地址，故与容器端点合成一张表，否则用户
 * 在「已分配的 IP」里看不到 `.1` 是谁在用
 * 注 2：按 IPv4 数值升序（`.10` 排在 `.2` 之后），IPv6 排在最后 —— 直接按字符串排
 * 会出现 `.10` 在 `.2` 前面的错序
 * 注 3：地址为空串的端点（停止后地址被回收）不占行，避免表里出现空 IP
 *
 * @param detail 网络详情，`null` 表示尚未加载
 * @returns 地址行
 */
export function networkAllocationsOf(
  detail: DockerNetworkDetail | null,
): DockerNetworkAllocation[] {
  if (detail === null) {
    return [];
  }
  /** 收集到的地址行 */
  const rows: DockerNetworkAllocation[] = [];
  for (const subnet of detail.subnets) {
    if (subnet.gateway !== '') {
      rows.push({
        ip: subnet.gateway,
        holder: '默认网关',
        kind: '网关',
        mac: '',
      });
    }
  }
  for (const endpoint of detail.endpoints) {
    for (const ip of [endpoint.ipv4, endpoint.ipv6]) {
      if (ip !== '') {
        rows.push({
          ip,
          holder: endpoint.name !== '' ? endpoint.name : endpoint.id.slice(0, 12),
          kind: '容器',
          mac: endpoint.mac,
        });
      }
    }
  }
  return rows.sort((left, right) => {
    /** 左侧排序值 */
    const leftOrder = ipOrderOf(left.ip);
    /** 右侧排序值 */
    const rightOrder = ipOrderOf(right.ip);
    if (leftOrder === rightOrder) {
      return left.ip.localeCompare(right.ip);
    }
    return leftOrder - rightOrder;
  });
}

/**
 * 时间 → 本地时间文本
 *
 * @param date 时间对象
 * @returns `YYYY-MM-DD HH:mm:ss`
 */
function dateTextOf(date: Date): string {
  /**
   * 补零
   *
   * @param value 数字
   * @returns 两位文本
   */
  const pad = (value: number): string => String(value).padStart(2, '0');
  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
  ].join(' ');
}
