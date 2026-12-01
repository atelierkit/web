import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    isolate: true,
    testTimeout: 2000,
    hookTimeout: 2000,
    browser: {
      screenshotFailures: false,
    },
    coverage: {
      // 口径同 admin：按「被测试加载过的文件」算分母，这里只设门槛（阶段 A 步骤 7 实测）：
      // statements 88.34%、branches 84.5%、functions 88.03%；门槛取其下方 3-4 个百分点
      // （比应用那边的余量大一档：库的 build 复用应用的 buildTarget，文件集合偶有 1-2 个浮动）。
      // 门槛单列的意义：库的覆盖率不再被应用那一堆页面组件平均掉，库自己掉覆盖会独立变红。
      thresholds: {
        statements: 84,
        branches: 80,
        functions: 84,
        lines: 84,
      },
    },
  },
});
