import { bootstrapApplication } from '@angular/platform-browser';

import { App } from './app/app';
import { appConfig } from './app/app.config';
import { setApiBase } from './app/core/api';

/**
 * 读取运行时配置
 *
 * 注：与 admin 同一约定 —— 部署时只改 `assets/config.json`，不重新构建。
 * 读不到也继续启动：页面会以相对路径请求，至少能显示“登录失败”而不是白屏。
 */
async function loadConfig(): Promise<void> {
  try {
    const response = await fetch('assets/config.json', { cache: 'no-cache' });
    if (!response.ok) {
      return;
    }
    const config = (await response.json()) as { baseUrl?: unknown };
    if (typeof config.baseUrl === 'string' && config.baseUrl) {
      setApiBase(config.baseUrl);
    }
  } catch (error) {
    console.error('读取接口配置失败', error);
  }
}

/** 启动应用 */
async function start(): Promise<void> {
  await loadConfig();
  await bootstrapApplication(App, appConfig);
}

start().catch((error: unknown) => console.error(error));
