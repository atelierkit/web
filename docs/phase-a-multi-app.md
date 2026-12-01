# 阶段 A：多应用化 + 库抽取（执行清单）

> **权威设计**：`C:\Users\marbl\WorkBuddy\个人工具平台\home-family-unified-design-2026-12-01.md`
> 的 §2（前端设计）与 §5（阶段 A）。本文只写「怎么改」，取舍理由见设计文档。
> 目标不是新增功能，而是**行为零变化的目录重构**：`ng build` 产物功能一致、用例数一个不少。

## 0. 基线（改动前先确认）

| 项 | 值 |
| --- | --- |
| HEAD | `f004fd2`（工作区干净，与 `origin/main` 一致） |
| 代码 | 265 个 ts（`src/app/routes` 182 个） |
| 测试 | 56 个 spec / **514 个用例** |
| 覆盖率门槛 | 90 / 78 / 88 / 92（statements / branches / functions / lines） |
| 构建产物 | `dist/web/browser`（`Dockerfile` 硬编码此路径） |

Node 用系统自带 24：`export PATH="/c/Program Files/nodejs:$PATH"`。

## 1. 目标结构

```
projects/
  admin/
    src/                 # 原 src 整体迁入，内容不动
    tsconfig.app.json
    tsconfig.spec.json
libs/
  core/                  # 平台层，只依赖 libs/shared
    src/public-api.ts
  shared/                # UI 与工具，零 app 依赖
    src/public-api.ts
```

## 2. 库的边界（已按实际 import 关系推导，不要临场扩大）

| 库 | 放什么 | 不放什么 |
| --- | --- | --- |
| `libs/shared` | `avatar/*`、`cell-widget`、`json-schema/*`、`st-widget/*`、`utils/*`、`shared-imports.ts`、`shared-zorro.module.ts`、`shared-delon.module.ts` | — |
| `libs/core` | `api-origin`、`asset-url`、`net/*`、`passport/*`、`site/*`、`start-page.guard` | `startup/*`、`menu.constant` |
| `projects/admin/src/app/core/` | `startup/startup.service.ts`、`startup/menu.constant.ts`（及两者 spec） | — |

**为什么 `startup/*` 不进库**：`startup.service.ts` 依赖 `./menu.constant`，而菜单是应用级数据（admin 与将来的 student 完全不同）。
把它塞进 `libs/core` 会让库反向依赖应用，与 `teach-web` 现在「`@shared` 指向 `projects/admin/src`」是同一种病。

**依赖方向**：`libs/shared` ← `libs/core` ← `projects/admin`（`passport.service` 用了 `@shared` 的 `OperationResult`，所以 core 必须依赖 shared）。

## 3. 步骤

### 步骤 1：把 `src` 迁成 `projects/admin`

```bash
git mv src projects/admin
```

- 新建 `projects/admin/tsconfig.app.json`：`extends: "../../tsconfig.json"`，`include: ["src/**/*.ts"]`，`exclude: ["src/**/*.spec.ts"]`
- 新建 `projects/admin/tsconfig.spec.json`：同上但 `types: ["vitest/globals"]`、`include: ["src/**/*.d.ts", "src/**/*.spec.ts"]`
- 删除根目录的 `tsconfig.app.json`、`tsconfig.spec.json`（它们的职责被上面两份取代）
- `angular.json`：`projects.web` 改名为 `projects.admin`，`root` → `projects/admin`，`sourceRoot` → `projects/admin/src`，
  `browser` → `projects/admin/src/main.ts`，`tsConfig` → `projects/admin/tsconfig.app.json`，
  `outputPath` → `dist/admin`，`styles` → `projects/admin/src/styles.less`，`assets`/`fileReplacements` 路径同步，
  `lintFilePatterns` → `projects/admin/src/**/*.{ts,html}`

**验收**：`ng build admin` 成功、`ng test admin` **514 个用例全绿**。此时还没有库，先确认「迁进 projects/ 后一切照旧」。

### 步骤 2：抽 `libs/shared`

- `git mv projects/admin/src/app/shared libs/shared/src`，写 `libs/shared/src/public-api.ts` 汇总原 `shared/index.ts` 的导出
- 库内相对 import 不变；`shared/*` 对 app 内其他部分零依赖，不需要改代码

**验收**：`ng test admin` 用例数不变（库的 spec 稍后再接测试 target）。

### 步骤 3：抽 `libs/core`

- `git mv` 下列文件到 `libs/core/src/`：`api-origin.ts`、`asset-url.ts`、`net/`、`passport/`、`site/`、`start-page.guard.ts`
- 写 `libs/core/src/public-api.ts`
- `startup/` 留在 `projects/admin/src/app/core/`，并保留一个 app 侧的 `core/index.ts` 只导出 startup

**验收**：`ng build admin` 通过；`ng test admin` 用例数仍为 514。

### 步骤 4：`environment` 依赖改成注入

`libs/core/src/net/default.interceptor.ts` 目前 `import { environment } from '@env/environment'`，只用了两个字段
（`api.refreshTokenEnabled`、`api.refreshTokenType`）。

- 库里定义 `InjectionToken`（如 `REFRESH_TOKEN_OPTIONS`，默认「开启 + `auth-refresh`」）
- `projects/admin/src/app/app.config.ts` 里按 `environment` 提供实际值
- 这是本阶段**唯一需要改写逻辑**的地方，单独一次提交

**验收**：`ng test admin` 全绿；手动打开一次登录/刷新流程确认拦截器行为不变。

### 步骤 5：eslint 边界规则

- `projects/*` 不得 import 其他 `projects/*`，只能 import `libs/*`（`no-restricted-imports`，patterns 匹配 `projects/`）
- 库之间只允许 `shared ← core`

**验收**：`yarn lint:ts` 全绿；故意在 admin 里写一句 `import '../../../../libs/core/src/...'` 应报错。

### 步骤 6：脚本与门禁按 project 展开

| 位置 | 改法 |
| --- | --- |
| `package.json` | 所有脚本带 project：`start`→`ng s admin -o`、`build`→`ng b admin`、`test`→`ng test admin`；新增 `test:libs` |
| `.husky/pre-commit` | `tsc -p projects/admin/tsconfig.app.json --noEmit` → `check-icons` → `lint-staged` → `ng test admin` → `ng test libs` |
| `.github/workflows/docker.yml` | type-check / lint / test / build 全部带 project 名 |
| `stylelint` glob | `src/**/*.less` → `projects/**/*.less` |
| `tsconfig.json` 的 `paths` | `@shared` → `libs/shared/src/public-api.ts`；`@core` → `libs/core/src/public-api.ts`；`@env/*` → `projects/admin/src/environments/*` |

⚠️ **不要留任何不带 project 名的 `ng test` / `ng build`**——`teach-web` 的 pre-commit 就是漏了 admin 的 281 个用例，
形成「门禁绿但一半用例没跑」的假绿。

### 步骤 7：覆盖率拆配置

- 拆成 `vitest.admin.config.ts` 与 `vitest.libs.config.ts`，各自 `thresholds`
- `angular.json` 的两处 `runnerConfig` 分别指向
- 库的 spec 走自己的 target（`projects/admin/tsconfig.spec.json` 只 include 自己的 `src`，不会自动收集库的 spec）

### 步骤 8：`Dockerfile` 支持 `ARG APP`

```dockerfile
ARG APP=admin
COPY dist/${APP}/browser /usr/share/nginx/html
```

同时 `dist/web/browser` 的引用（`deploy/start-web.sh` 注释、CI 里的 `yarn build`）一并更新。

## 4. 总验收

| 检查 | 期望 |
| --- | --- |
| `ng test admin` | 514 个用例，一个不少 |
| `ng test libs` | 从 `src` 迁出的 spec 数，一个不少 |
| `ng build admin` | 0 error，产物 `dist/admin/browser` |
| 覆盖率 | 各 target 过门槛（门槛值按拆分后实测微调，调整要在 PR 说明里写原因） |
| `yarn lint:ts` / `stylelint` / `check-icons` | 全绿 |
| pre-commit | 在干净工作区执行一次，确认它真的跑了 admin 与 libs 两组用例 |
| 部署 | 工控机重建 `admin-web`，`image.revision` 等于本次提交，页面可登录、头像与菜单正常 |

## 5. 已知坑

1. **覆盖率口径**：`@angular/build:unit-test` 按「被测试加载过的文件」算分母，`coverage.include` 会与它冲突（写进去直接算 0%）。
   现有门槛 92% 是靠「不从组件文件导入纯函数」维持的，拆分后分母变化，门槛要按实测值重新标定。
2. **迁移时必须 `git mv`**，不要 `cp` + `rm`，否则文件历史断裂（后续查 blame 会失效）。
3. **`@env/*` 只能指向 app**：任何 `libs/*` 里出现 `@env` 都说明边界破了，用 eslint 挡住。
4. **`_mock`、`public/`、`proxy.conf.js` 保持在 app 侧**，不要搬进库。

## 6. 本阶段不做

- 不改任何业务逻辑、不升级依赖、不调整样式
- 不新增 `projects/student`（阶段 C 才有）
- 不抽 `libs/auth`、`libs/layout`（只有 admin 一个使用者，抽了只是换目录位置）

## 7. 执行记录（2026-12-01 完成，与上面的差异都在这里）

按步骤顺序落了 8 次提交，每步独立可构建、门禁全绿：

| 步骤 | 提交 | 说明 |
| --- | --- | --- |
| 1 | `refactor(web): src 迁入 projects/admin…` | 含 tsconfig 下沉、angular.json 改名、路径引用同步 |
| 2 | `refactor(web): 抽出 libs/shared 库…` | |
| 3 | `refactor(web): 抽出 libs/core 库…` | |
| 4 | `refactor(core): 拦截器的续期策略改为注入…` | 唯一改逻辑的一步 |
| 5 | `chore(lint): 增加应用与库的分层边界规则…` | |
| 6 | `chore(build): 脚本与门禁按 project 展开…` | |
| 7 | `test: 覆盖率拆成 admin / libs 两套配置…` | 库有了自己的测试 target |
| 8 | `build: 镜像按 APP 参数打包…` | Dockerfile `ARG APP` |

### 与清单不一致的地方（都是执行中撞出来的，取舍写在提交信息里）

1. **`asset-url.ts` 进的是 `libs/shared/src/utils/`，不是 `libs/core`**。它唯一的消费者是
   `shared/avatar/user-avatar.ts`，留在 core 就成了 shared → core，与「shared ← core」方向相反。
2. **库的 tsconfig 只有 `libs/tsconfig.json` 一份**（`include: ["*/src/**/*.ts"]`）。
   先按 `libs/<name>/tsconfig.lib.json` 拆分，实测 typescript-eslint 的 projectService 只认
   `tsconfig.json`，库 spec 直接报 23 个「was not found by the project service」。
3. **admin 测试计划的 `include` 与 `projects/admin/tsconfig.spec.json` 都要在步骤 2-6 期间
   临时包含库 spec**：`@angular/build:unit-test` 的 `include` 是按 sourceRoot 相对解析的，
   只改 tsconfig 收不到库的 spec（实测 514 → 443）。步骤 7 一并移除。
4. **libs 的 test target 必须给 `buildTarget`**（现指向 `admin:build:development`）：
   `@angular/build:unit-test` 没有默认库 target，不给会报
   「Could not load build target options for libs:build:development」。
5. **admin 的覆盖率必须 `coverageExclude: ["libs/**"]`**，否则库代码会被应用的测试计划加载、
   却只被库自己的 spec 覆盖，应用的语句覆盖率被拖到 78%；排除后应用自身为 95.3%。
6. **pre-commit 的 `lint-staged` 要限长**（`--max-arg-length 3000`）：Windows 命令行上限约 8k，
   整目录 `git mv`（一次暂存 390 个文件）会被拼成超长命令而失败。
7. **`test:libs` / 钩子里的 `ng test libs` 顺延到步骤 7**：libs 的测试 target 还没建，
   提前加会让每一次中间提交的 pre-commit 直接失败。

### 实测值（用于后续标定门槛）

| target | spec 文件 | 用例 | 语句/行 | 分支 | 函数 |
| --- | --- | --- | --- | --- | --- |
| `admin`（排除 libs） | 33 | 385 | 95.32% | 92.24% | 89.59% |
| `libs` | 23 | 130 | 88.34% | 84.50% | 88.03% |

合计 515 个用例（基线 514 + 步骤 4 新增 1 个 re-request 续期用例）。

### 尚未验证

`Dockerfile` 的 `ARG APP` 只能由 CI 验证——本机没有 docker CLI；`dist/admin/browser` 产物已确认存在。
工控机重建 `admin-web` 的部署验收同样待做。
