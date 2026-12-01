import { describe, expect, it } from 'vitest';

import {
  detectHostType,
  serviceFormValue,
  servicePayload,
  serviceUrlOf,
} from './service-edit.format';

describe('service-edit.format', () => {
  describe('detectHostType', () => {
    it('host 命中上游名时判为上游形态', () => {
      expect(detectHostType('up-api', ['up-web', 'up-api'])).toBe('upstream');
    });

    it('普通地址与空 host 都按地址处理（不误判成上游）', () => {
      expect(detectHostType('10.0.0.1', ['up-api'])).toBe('url');
      expect(detectHostType('', [''])).toBe('url');
    });
  });

  describe('serviceUrlOf', () => {
    it('按 协议://主机:端口/路径 拼回完整地址', () => {
      expect(serviceUrlOf({ protocol: 'http', host: '10.0.0.1', port: 8080, path: '/api' })).toBe(
        'http://10.0.0.1:8080/api',
      );
    });

    it('无路径时只到端口（null 不能拼成字面量 null）', () => {
      expect(serviceUrlOf({ protocol: 'https', host: 'api.test', port: 443, path: null })).toBe(
        'https://api.test:443',
      );
    });

    it('端口缺失时不拼冒号', () => {
      expect(serviceUrlOf({ protocol: 'http', host: 'api.test' })).toBe('http://api.test');
    });
  });

  describe('serviceFormValue', () => {
    /** 详情样例 */
    const row = {
      id: 's1',
      name: '服务一',
      protocol: 'http',
      host: '10.0.0.1',
      port: 8080,
      path: '/api',
      connect_timeout: 60000,
      read_timeout: 60000,
      write_timeout: 60000,
      retries: 5,
      enabled: true,
    };

    it('地址形态给出拼好的 url，且不塞上游字段', () => {
      const value = serviceFormValue(row, 'url');
      expect(value['host_type']).toBe('url');
      expect(value['url']).toBe('http://10.0.0.1:8080/api');
      expect(value).not.toHaveProperty('upstream');
    });

    it('上游形态把 host 交给上游下拉，且不塞 url', () => {
      const value = serviceFormValue({ ...row, host: 'up-api' }, 'upstream');
      expect(value['host_type']).toBe('upstream');
      expect(value['upstream']).toBe('up-api');
      expect(value).not.toHaveProperty('url');
      // 协议与端口仍要回填，用户可在上游形态下调整
      expect(value['protocol']).toBe('http');
      expect(value['port']).toBe(8080);
    });

    it('缺协议与端口时回落到默认值（新建不走这里，但响应可能缺字段）', () => {
      const value = serviceFormValue({ id: 's2', name: '空服务' }, 'upstream');
      expect(value['protocol']).toBe('http');
      expect(value['port']).toBe(80);
      expect(value['upstream']).toBe('');
    });
  });

  describe('servicePayload', () => {
    it('地址形态只提交 url，不带 host/protocol/port（同时提交会被 Kong 判为非法）', () => {
      const payload = servicePayload({
        name: '服务一',
        host_type: 'url',
        url: 'http://10.0.0.1:8080/api',
        upstream: 'up-api',
        protocol: 'https',
        port: 443,
        retries: 5,
      });
      expect(payload).toEqual({ name: '服务一', url: 'http://10.0.0.1:8080/api', retries: 5 });
    });

    it('上游形态只提交 host/protocol/port，不带 url', () => {
      const payload = servicePayload({
        name: '服务二',
        host_type: 'upstream',
        url: 'http://10.0.0.1:8080',
        upstream: 'up-api',
        protocol: 'https',
        port: 8443,
      });
      expect(payload).toEqual({
        name: '服务二',
        host: 'up-api',
        protocol: 'https',
        port: 8443,
      });
    });

    it('上游形态的协议为空或端口非数字时用默认值（Kong 需要合法的 protocol/port）', () => {
      const payload = servicePayload({
        name: '服务三',
        host_type: 'upstream',
        upstream: 'up-api',
        protocol: '',
        port: '',
      });
      expect(payload['protocol']).toBe('http');
      expect(payload['port']).toBe(80);
    });

    it('值为 undefined 的字段不进提交体，false 与 0 保留', () => {
      const payload = servicePayload({
        name: '服务四',
        host_type: 'url',
        url: 'http://a:80',
        retries: 0,
        enabled: false,
      });
      expect(payload).toEqual({
        name: '服务四',
        url: 'http://a:80',
        retries: 0,
        enabled: false,
      });
    });
  });
});
