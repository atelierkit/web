# 阶段 C：教辅前端并入（执行清单与记录）

> **权威设计**：`C:\Users\marbl\WorkBuddy\个人工具平台\home-family-unified-design-2026-12-01.md`
> 的 §2（前端设计）与 §5 阶段 C。本文只写「怎么改 + 落地时撞到什么」，取舍理由见设计文档。
> 后端（阶段 B）已就绪：`atelierkit/api` HEAD `8b174a2`，镜像 `ghcr.io/atelierkit/api:sha-8b174a2`。

## 0. 基线（改动前实测）

| 项 | 值 |
| --- | --- |
| `atelierkit/web` HEAD | `5cd9708`（阶段 A 收尾，工作区干净） |
| 用例 | admin 385（33 spec）+ libs 130（23 spec），合计 515 |
| 待迁 | `teach-web` 侧：admin 281（40 spec）、student 38（3 spec） |
| 现成结构 | `projects/admin` + `libs/{core,shared}`；`projects/student` 不存在 |

Node 用系统自带 24：`export PATH="/c/Program Files/nodejs:$PATH"`。

## 1. 落地结构

```
projects/
  admin/    # 运维 + 教辅管理 + 家长（同一应用，靠 ACL 与守卫区分）
  student/  # 孩子端（独立应用，独立镜像）
libs/
  core/     # 平台层（未变）
  shared/   # UI 与工具（未变）
```

`libs/*` **一行未改** —— 教辅侧的同名文件与库内已实现逐字一致（`shared-imports`、`utils/*`、
`api-origin`、`net/*`、`passport/*`、`site/*`、`start-page.guard` 全部 `SAME`），只有两处原本就不同：
`avatar/user-avatar.ts` 的 `assetUrl` 改成相对导入（阶段 A 的库边界修正）与 `net/default.interceptor.ts`
的续期策略改注入（阶段 A 步骤 4）。所以阶段 C 是**纯应用侧合并**。

应用侧新增/改动：

| 位置 | 变化 |
| --- | --- |
| `projects/admin/src/app/routes/{children,knowledge,stats,student,wrong-question}` | 教辅页面整体迁入（46 个文件，含 9 个 spec） |
| `projects/admin/src/app/routes/routes.ts` | 追加 5 组懒加载路由；六个前缀挂 `adminAreaGuard` |
| `projects/admin/src/app/core/staff-landing.ts` | 角色落地策略（`landingUrlOf` / `canEnterAdminArea`） |
| `projects/admin/src/app/core/admin-area.guard.ts` | 管理员区域守卫 |
| `projects/admin/src/app/core/startup/menu.constant.ts` | 菜单合并（8 个顶层分组） |
| `projects/admin/src/app/routes/passport/login/login.component.ts` | 登录后按角色落地 |
| `projects/student/**` | 整体迁入（21 个 ts / 38 用例） |

菜单顺序按设计 §2.2：首页 → 账号 → 访问控制 → 云服务 → 管理员 → 行情数据 → 学生 → 错题。
`/admin/icp`（`atelierkit/web` 独有）**保留** —— 教辅侧没有这个配置项，合并后以开源侧为准。

## 2. 步骤与提交

| 步骤 | 提交 | 内容 | 门禁实测 |
| --- | --- | --- | --- |
| 1 | `feat(web): 迁入学生端应用 projects/student` | 学生端 + `vitest.student.config.ts` + 脚本 + pre-commit 补 student | student 38 用例；`ng build student` 291 kB |
| 2 | `feat(web): 并入教辅错题与学情页面` | 46 个文件 + 5 组路由 + 菜单合并 | admin 385 → 474 |
| 3 | `feat(web): 员工端按角色落地并守卫管理员区域` | `staff-landing` / `admin-area.guard` / 登录跳转 / 六个前缀挂守卫 | admin 474 → 482 |
| 4 | `chore(build): 门禁与 CI 按三个 target 展开` | CI 双应用 + 双镜像标签、README、本文 | 三组用例全绿 |

每步都独立跑过：`tsc` 两个 app → `check-icons` → `ng lint admin/student/libs` → `ng test admin/student/libs` → `ng build admin|student`。

## 3. 与设计/清单不一致的地方（都是现场核出来的）

1. **学生端没有第二套 `asset-url` 实现，因此 §2.3 那条改造不成立**。
   设计原文要求「把学生端 `core/api.ts` 的 baseUrl 解析与 `core/asset-url` 逻辑改为引用 `@core`」，
   但 `grep -r "asset" teach-web/projects/student/src` 无任何匹配：学生端**不显示任何图片**
   （错题列表/详情只有文本，刻意如此，见 `teach-project-plan` §7.3），也没有 socket。
   它 `api.ts` 里的 `setApiBase` 只是「去掉末尾斜杠 + 拼路径」，与 `apiOriginOf`（求 origin 给 socket 用）、
   `assetUrl`（把站内绝对路径拼到后端源上）**不是同一职责**，硬套只会让 `@core` 进学生的依赖图、
   把库代码拖进它那 100% 的覆盖率分母。
   ⇒ **本阶段不改学生端任何逻辑**；将来学生端要显示错题图片时，再引 `@shared` 的 `assetUrl`。

2. **`adminAreaGuard` 的回落目标从 `/stats` 改成「按角色回自己的落地页」**。
   教辅侧统一回 `/stats`；合并后家长的正常视图是 `/children`，若仍回 `/stats`，
   手输 `/` 或 `/home` 的家长会落在「学习统计」而不是「我的孩子」。
   现在：`parent → /children`、其余（空角色 / 学生误入）→ `/stats`，规格断言同步改。

3. **CI 的镜像要按 tag 区分，不能同名两个镜像**。
   `ghcr.io/atelierkit/web` 一个 tag 只能装一个应用：
   admin → `latest` / `main` / `sha-<7位>`；student → `student` / `main-student` / `sha-<7位>-student`。
   阶段 D 的 `student-web` 容器按 `:student` 或 `sha-<7位>-student` 钉版本即可，回退口径与设计 §8 一致。

4. **`libs/*` 无需改动**（见 §1），清单里「补 build:student / start:student / 三套 runner」之外的库工作为零。

## 4. 实测值

| target | spec 文件 | 用例 | 语句/行 | 分支 | 函数 |
| --- | --- | --- | --- | --- | --- |
| `admin`（排除 libs） | 44 | 482 | 95.69% | 91.99% | 90.85% |
| `student` | 3 | 38 | 100% | 98.00% | 100% |
| `libs` | 23 | 130 | 88.34% | 84.50% | 88.03% |

合计 **650** 个用例（阶段 A 基线 515 + 教辅页面与守卫/落地 97 + 学生端 38）。

包体：

| 应用 | initial | 预算 |
| --- | --- | --- |
| `admin` | 2.40 MB（466 kB 传输） | 2 MB 告警 / 3 MB 错误 —— **告警在阶段 A 之前就存在**，本阶段 +6 kB |
| `student` | 291 kB | 400 kB 告警 / 800 kB 错误 |

`admin` 的 2 MB 告警是既有债（`@delon/*` + `ng-zorro` 全量进首屏），**没有**在本阶段调高预算去掩盖它；
要治得靠路由级拆包或按需引入，属独立任务。

## 5. 未验证 / 留给阶段 D

- **真机联调未做**：本机没有可用的后端实例，`/children`、`/stats`、`/wrong-questions` 只验证了编译与
  纯逻辑单测，没有对着 `8b174a2` 真的取过数。
- **`student` 镜像与容器未建**：CI 已产 `:student` 标签，但 `student-web` 容器、`stu.marbleqi.top`
  路由、`config.json` 挂载都在阶段 D。
- **两个账号的角色可见性未人工走查**：`admin` / `parent` / 学生三套账号要等 `seed:family` 建号后，
  按设计 §5-D 的验收清单逐条过（配偶看不到云服务、学生只能看自己）。
- **`/capture` 错题录入页仍未做**（设计 §7 的功能缺口）：家长端能看错题，但没有「上传照片 → 填题干答案」
  的界面。这是上线的硬缺口，建议单独排一步（复用现有 `/capture` 接口，不动后端）。

## 6. 顺手记下的两个坑

1. **`ng build` 的预算告警不是错误**：`dist` 体积超 2 MB 只 `▲ WARNING`、退出码 0。
   别把「构建绿」当成「体积没问题」，也别用调高预算的方式让它闭嘴。
2. **校验「某一版是不是也这么慢/这么大」别猜**：用 `git worktree add <tmp> <commit>` + 指向同一份
   `node_modules` 的 junction 在旁路构建一次，比在主干上 stash/回滚安全得多（本阶段用它确认了
   2.40 MB 的告警是既有状态，不是本轮引入）。
