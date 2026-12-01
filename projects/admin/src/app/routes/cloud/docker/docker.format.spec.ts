import { describe, expect, it } from 'vitest';

import {
  bytesText,
  isoTextOf,
  networkAllocationsOf,
  networkIpsText,
  networkNamesText,
  protocolText,
  stateColor,
  stateText,
  subnetsText,
  timeTextOf,
  verifyText,
} from './docker.format';

describe('docker.format', () => {
  describe('bytesText', () => {
    it('按 1024 进制换算，字节不带小数', () => {
      expect(bytesText(0)).toBe('0 B');
      expect(bytesText(512)).toBe('512 B');
      expect(bytesText(1024)).toBe('1.0 KB');
      expect(bytesText(1536)).toBe('1.5 KB');
      expect(bytesText(1024 * 1024 * 1024 * 2.25)).toBe('2.3 GB');
    });

    it('非法值与负数按 0 处理（老 daemon 可能不返回 Size）', () => {
      expect(bytesText(Number.NaN)).toBe('0 B');
      expect(bytesText(-1)).toBe('0 B');
    });
  });

  describe('timeTextOf', () => {
    it('秒级时间戳转本地时间，零值给横线', () => {
      /** 本地时区的 2026-11-03 08:00:00 */
      const seconds = new Date(2026, 10, 3, 8, 0, 0).getTime() / 1000;
      expect(timeTextOf(seconds)).toBe('2026-11-03 08:00:00');
      expect(timeTextOf(0)).toBe('-');
      expect(timeTextOf(Number.NaN)).toBe('-');
    });
  });

  describe('isoTextOf', () => {
    it('ISO 字符串转本地时间', () => {
      /** 本地时区的 2026-11-03 08:00:00 */
      const value = new Date(2026, 10, 3, 8, 0, 0).toISOString();
      expect(isoTextOf(value)).toBe('2026-11-03 08:00:00');
    });

    it('Docker 的零值时间与空串都显示横线', () => {
      expect(isoTextOf('0001-01-01T00:00:00Z')).toBe('-');
      expect(isoTextOf('')).toBe('-');
    });

    it('解析不了的字符串原样返回（不要把 daemon 的怪值变成 NaN）', () => {
      expect(isoTextOf('not-a-date')).toBe('not-a-date');
    });
  });

  describe('stateText / stateColor', () => {
    it('常见状态给中文与颜色', () => {
      expect(stateText('running')).toBe('运行中');
      expect(stateColor('running')).toBe('green');
      expect(stateText('exited')).toBe('已停止');
      expect(stateColor('paused')).toBe('gold');
      expect(stateColor('dead')).toBe('red');
    });

    it('未收录的状态原样显示、颜色走默认', () => {
      expect(stateText('weird')).toBe('weird');
      expect(stateColor('weird')).toBe('default');
      expect(stateText('')).toBe('-');
    });
  });

  describe('protocolText / verifyText', () => {
    it('明文与加密分开描述（明文是要被看见的风险）', () => {
      expect(protocolText('https')).toBe('https（加密）');
      expect(protocolText('http')).toBe('http（明文）');
      expect(protocolText('ws')).toBe('ws');
      expect(protocolText('')).toBe('-');
    });

    it('证书校验开关给中文', () => {
      expect(verifyText(true)).toBe('校验');
      expect(verifyText(false)).toBe('不校验');
    });
  });

  describe('networkNamesText / networkIpsText', () => {
    it('多个网络按后端顺序逐项对应', () => {
      /** 容器行的 networks 字段 */
      const value = [
        { name: 'bridge', ipv4: '172.17.0.3', ipv6: '' },
        { name: 'main-net', ipv4: '172.18.0.2', ipv6: 'fd00::2' },
      ];
      expect(networkNamesText(value)).toBe('bridge, main-net');
      expect(networkIpsText(value)).toBe('172.17.0.3, 172.18.0.2 / fd00::2');
    });

    it('只有 IPv6 或只有 IPv4 时不留分隔符', () => {
      expect(networkIpsText([{ name: 'net', ipv4: '', ipv6: 'fd00::2' }])).toBe('fd00::2');
    });

    it('没有网络 / 脏数据给横线（host 网络与已停止容器都会走到这里）', () => {
      expect(networkNamesText([])).toBe('-');
      expect(networkIpsText([])).toBe('-');
      expect(networkNamesText(undefined)).toBe('-');
      expect(networkNamesText(['oops'])).toBe('-');
      expect(networkIpsText([{ name: '', ipv4: '', ipv6: '' }])).toBe('-');
    });
  });

  describe('subnetsText', () => {
    it('子网与网关成对展示，多子网用逗号分隔', () => {
      expect(subnetsText([{ subnet: '172.18.0.0/16', gateway: '172.18.0.1' }])).toBe(
        '172.18.0.0/16 / 172.18.0.1',
      );
      expect(
        subnetsText([
          { subnet: '172.18.0.0/16', gateway: '172.18.0.1' },
          { subnet: 'fd00::/64', gateway: '' },
        ]),
      ).toBe('172.18.0.0/16 / 172.18.0.1, fd00::/64');
    });

    it('host / null 驱动没有子网，脏数据同样给横线', () => {
      expect(subnetsText([])).toBe('-');
      expect(subnetsText(undefined)).toBe('-');
      expect(subnetsText([{ subnet: '', gateway: '' }])).toBe('-');
    });
  });

  describe('networkAllocationsOf', () => {
    /** 网络详情骨架，注：只声明被测字段，其余用不到 */
    const detail = {
      id: 'bbbbccccdddd',
      name: 'main-net',
      driver: 'bridge',
      scope: 'local',
      internal: false,
      attachable: true,
      containers: 2,
      created: '',
      ipamDriver: 'default',
      subnets: [{ subnet: '172.18.0.0/16', gateway: '172.18.0.1', ipRange: '' }],
      endpoints: [
        {
          id: 'c10full',
          name: 'api',
          ipv4: '172.18.0.10',
          ipv6: '',
          mac: '02:42:ac:12:00:0a',
        },
        { id: 'c02full', name: 'web', ipv4: '172.18.0.2', ipv6: '', mac: '' },
        { id: 'c90full', name: 'old', ipv4: '', ipv6: '', mac: '' },
      ],
      options: [],
      labels: [],
    };

    it('网关与容器端点合成一张表，按 IPv4 数值升序（.10 在 .2 之后）', () => {
      expect(networkAllocationsOf(detail)).toEqual([
        { ip: '172.18.0.1', holder: '默认网关', kind: '网关', mac: '' },
        { ip: '172.18.0.2', holder: 'web', kind: '容器', mac: '' },
        {
          ip: '172.18.0.10',
          holder: 'api',
          kind: '容器',
          mac: '02:42:ac:12:00:0a',
        },
      ]);
    });

    it('IPv6 排在 IPv4 之后；地址被回收的端点不占行', () => {
      /** 带 IPv6 的详情 */
      const withV6 = {
        ...detail,
        endpoints: [
          { id: 'x', name: 'v6', ipv4: '', ipv6: 'fd00::2', mac: '' },
          { id: 'y', name: 'v4', ipv4: '172.18.0.9', ipv6: '', mac: '' },
        ],
      };
      expect(networkAllocationsOf(withV6).map((row) => row.ip)).toEqual([
        '172.18.0.1',
        '172.18.0.9',
        'fd00::2',
      ]);
    });

    it('没有子网也没有端点时给空表，未加载时同样为空', () => {
      expect(
        networkAllocationsOf({
          ...detail,
          subnets: [],
          endpoints: [],
        }),
      ).toEqual([]);
      expect(networkAllocationsOf(null)).toEqual([]);
    });

    it('容器名为空时退回短 ID（防止整行只剩一个 IP）', () => {
      /** 没有名字的端点 */
      const rows = networkAllocationsOf({
        ...detail,
        subnets: [],
        endpoints: [
          {
            id: 'abcdef0123456789',
            name: '',
            ipv4: '172.18.0.7',
            ipv6: '',
            mac: '',
          },
        ],
      });
      expect(rows).toEqual([{ ip: '172.18.0.7', holder: 'abcdef012345', kind: '容器', mac: '' }]);
    });
  });
});
