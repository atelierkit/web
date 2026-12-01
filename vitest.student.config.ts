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
      // 口径同 admin / libs：`@angular/build:unit-test` 按「被测试加载过的文件」算分母，
      // 这里只设门槛、不圈范围（写 include 会与它冲突，实测覆盖率直接算成 0%）。
      //
      // 为什么必须单独一份而不是复用 admin 的：学生端只有 3 个 spec、21 个 ts，
      // 分母极小 —— 共用门槛时任何一个 `*.format.ts` 掉几行都会让整条门禁变红，
      // 而 admin 那边新加几十个页面文件又会把学生端的分母摊薄成「恒假绿」。
      // 两边的合理水位不在一个量级，混算没有意义。
      //
      // 阶段 C 实测（被加载的只有 3 个 `*.format.ts`，共 65 行 / 50 分支 / 27 函数）：
      // statements 100%、branches 98%、functions 100%、lines 100%；门槛取下方 2–3 个百分点。
      // 注：学生端的页面组件（`*.component.ts`）没有 spec，因此**不进分母** ——
      // 一旦哪天给组件补 spec，文件数会变、门槛要按新实测值重标。
      thresholds: {
        statements: 97,
        branches: 95,
        functions: 97,
        lines: 97,
      },
    },
  },
});
