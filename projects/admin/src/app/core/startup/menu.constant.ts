import { Menu } from '@delon/theme';

/**
 * 侧边菜单配置
 *
 * 注：菜单尚未接入后端，先沿用静态配置（https://ng-alain.com/theme/menu）。
 * 每个 `icon.value` 都是 ng-zorro 的图标名，**必须**在 `src/style-icons.ts`（菜单/Ts 里的字符串）
 * 或 `style-icons-auto.ts`（模板里出现、由脚本自动生成）中注册过，否则侧边栏该处渲染成空白；
 * 这条对应关系由 `menu.constant.spec.ts` 自动校验，新增菜单项时不用靠肉眼记。
 *
 * ⚠️ **顶层一项只能是「组」，不能是「直链」**：`MenuService` 的 `fixItem()` 里
 * `item.group = item.group !== false`（不写 `group` 就等于 `true`），而 `layout-default` 的侧边栏模板是
 * `@if (group.group) { 渲染不可点的组标题 }` + 遍历 `group.children`。所以顶层直接写 `{ text, link }`
 * 只会渲染成一格**点不动的灰色标题**（现象：侧边栏「首页」点不了）。
 * 顶层想放一个「直接可点的入口」，必须写成 `group: false` 容器 + 一个 `children`（容器自身不要 `link`）。
 */
export const MENUS: Menu[] = [
  {
    // 注：顶层必须是容器 —— `group: false` 只是让模板不渲染组标题，链接由 children 出（见上方说明）
    text: '首页',
    group: false,
    children: [
      {
        text: '首页',
        link: '/home',
        icon: { type: 'icon', value: 'home' },
        // 注：仪表板是管理员视图；家长登录后直接落在「我的孩子」，不需要这个入口
        acl: 'admin',
      },
    ],
  },
  {
    text: '账号',
    group: true,
    children: [
      {
        text: '个人资料',
        link: '/user/basic',
        icon: { type: 'icon', value: 'idcard' },
        // 注：账号管理只改自己的资料，不需要任何角色（后端 `user/*` 也只认令牌里的用户ID）
      },
    ],
  },
  {
    text: '访问控制',
    group: true,
    children: [
      {
        text: '用户管理',
        link: '/auth/user',
        icon: { type: 'icon', value: 'user' },
        // 注：后端按 @Allow('admin') 校验，前端只隐藏入口，越权请求仍会被拦
        acl: 'admin',
      },
      {
        text: '角色管理',
        link: '/auth/role',
        icon: { type: 'icon', value: 'team' },
        acl: 'admin',
      },
      {
        text: '令牌管理',
        link: '/auth/token',
        icon: { type: 'icon', value: 'key' },
        acl: 'admin',
      },
    ],
  },
  {
    text: '云服务',
    group: true,
    children: [
      {
        text: '密钥管理',
        link: '/cloud/key',
        icon: { type: 'icon', value: 'safety-certificate' },
        acl: 'admin',
      },
      {
        text: 'KONG 网关',
        link: '/cloud/kong',
        icon: { type: 'icon', value: 'api' },
        acl: 'admin',
      },
      {
        text: 'Docker 宿主机',
        link: '/cloud/docker',
        icon: { type: 'icon', value: 'container' },
        acl: 'admin',
      },
      {
        text: 'Kubernetes 集群',
        link: '/cloud/kubernetes',
        icon: { type: 'icon', value: 'cluster' },
        acl: 'admin',
      },
      {
        text: '远程连接',
        link: '/cloud/remote',
        icon: { type: 'icon', value: 'laptop' },
        acl: 'admin',
      },
    ],
  },
  {
    text: '管理员',
    group: true,
    children: [
      {
        text: '配置列表',
        link: '/admin/list',
        icon: { type: 'icon', value: 'setting' },
        acl: 'admin',
      },
      {
        // 注：应用 / 备案 / 邮件是配置里有专属表单的三个编码，单独给入口，
        // 免得每次都要先进列表再点「编辑」（页面本身仍是 `/admin/app`、`/admin/icp`、`/admin/email`）
        text: '应用配置',
        link: '/admin/app',
        icon: { type: 'icon', value: 'appstore' },
        acl: 'admin',
      },
      {
        text: '备案配置',
        link: '/admin/icp',
        icon: { type: 'icon', value: 'file-protect' },
        acl: 'admin',
      },
      {
        text: '邮件配置',
        link: '/admin/email',
        icon: { type: 'icon', value: 'mail' },
        acl: 'admin',
      },
      {
        text: '操作日志',
        link: '/admin/operate',
        icon: { type: 'icon', value: 'audit' },
        acl: 'admin',
      },
      {
        text: '请求日志',
        link: '/admin/req',
        icon: { type: 'icon', value: 'file-text' },
        acl: 'admin',
      },
    ],
  },
  {
    text: '行情数据',
    group: true,
    children: [
      {
        text: '仪表板',
        link: '/data/dashboard',
        icon: { type: 'icon', value: 'dashboard' },
        // 注：仪表板与浏览页登录即可看，不加 acl —— 写操作由后端 @Allow('admin') 拦
      },
      {
        text: '数据同步',
        link: '/data/sync',
        icon: { type: 'icon', value: 'sync' },
      },
      {
        text: '数据浏览',
        link: '/data/browser',
        icon: { type: 'icon', value: 'database' },
      },
    ],
  },
  {
    // 注：本组是「一个孩子一个家」的核心视图 —— 配偶只在这里与错题里活动，
    // 仪表板 / 访问控制 / 云服务 / 行情 / 学生档案均由 `adminAreaGuard` 挡在门外（见 routes.ts）
    text: '学生',
    group: true,
    children: [
      {
        // 注：家长落地页，管理员不需要（管理员看全部学生用「学生档案」）
        text: '我的孩子',
        link: '/children',
        icon: { type: 'icon', value: 'team' },
        acl: 'parent',
      },
      {
        text: '学生档案',
        link: '/students',
        icon: { type: 'icon', value: 'team' },
        acl: 'admin',
      },
      {
        // 注：家长也能看，但只看得到名下孩子（后端按 scopeOf 过滤）
        text: '学习统计',
        link: '/stats',
        icon: { type: 'icon', value: 'dashboard' },
        acl: ['admin', 'parent'],
      },
    ],
  },
  {
    // 注：错题是教辅的主功能，家长与学生都要看（后端按 scopeOf 过滤）
    text: '错题',
    group: true,
    children: [
      {
        text: '错题列表',
        link: '/wrong-questions/list',
        icon: { type: 'icon', value: 'file-text' },
      },
      {
        text: '知识点维护',
        link: '/knowledge',
        icon: { type: 'icon', value: 'profile' },
        // 注：学生只读（录题/复习时要显示名字），维护入口只给 admin 与 parent
        acl: ['admin', 'parent'],
      },
    ],
  },
];
