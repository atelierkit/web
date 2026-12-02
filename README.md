# atelierkit · web

家用局域网服务器上的个人工具集合 —— Web 前端。

基于 [ng-alain](https://ng-alain.com) 构建，是 `atelierkit` 各工具的统一管理界面。

## 项目简介

`atelierkit` 是一套部署在家庭局域网服务器上的自托管工具集合，所有数据仅在内网流转。
`web` 是其中的前端入口，提供各工具的可视化操作界面。

## 功能

仓库是**双应用**：`admin`（运维 + 教辅管理 + 家长，端口 4200）与 `student`（孩子端，独立镜像）。

| 分组 | 页面 | 入口 |
| --- | --- | --- |
| 行情数据 | 仪表板（管理员落地页）、数据同步、数据浏览 | 侧边「行情数据」，仅管理员 |
| 账号管理 | 基本资料、更换邮箱、修改密码、登录有效期 | 侧边「账号管理」，任何登录用户可用 |
| 访问控制 | 用户管理 `/auth/user`、角色管理 `/auth/role`、令牌管理 `/auth/token` | 侧边「访问控制」，仅管理员 |
| 云服务 | 密钥管理 `/cloud/key`；KONG 网关 `/cloud/kong`、Docker 宿主机 `/cloud/docker`、Kubernetes 集群 `/cloud/kubernetes`、远程连接 `/cloud/remote` | 侧边「云服务」，仅管理员 |
| 腾讯云 | 证书、域名与解析记录、CDN、轻量服务器与防火墙 `/tencent/:id` | 密钥列表里「服务商为腾讯云」那条的「管理」 |
| 管理员 | 系统配置 `/admin/list`、`/admin/app`、`/admin/icp`，邮件配置，操作日志 `/admin/operate`，请求日志 `/admin/req` | 侧边「管理员」，仅管理员 |
| 学生 | 我的孩子 `/children`（家长落地页）、学生档案 `/students`、学习统计 `/stats` | 侧边「学生」；档案仅管理员，其余按 `scopeOf` 过滤 |
| 错题 | 错题列表 `/wrong-questions/list`、错题详情 `/wrong-questions/:id`、知识点维护 `/knowledge` | 侧边「错题」，管理员与家长可见 |

- **角色落地**：`admin → /home`、`parent → /children`、其余 → `/stats`（`core/staff-landing.ts`）。
  `/home`、`/auth`、`/cloud`、`/admin`、`/data`、`/students` 六个前缀由 `adminAreaGuard` 兜底，
  配偶手输 URL 也进不去（菜单 ACL 只是隐藏入口，防不了手输）。
- 云服务四类站点（KONG / Docker / Kubernetes / 远程连接）同一套「站点列表 + 站点详情标签页」的组织方式，详情页含各自的概览、资源页与变更历史。
- 远程连接的详情页默认落在「终端」（浏览器内 SSH），不是概览页。
- `student` 应用只有四个页面（首页 / 我的错题 / 今日复习 / 我的统计），刻意不引 ng-alain 与 ng-zorro 主题，
  首屏预算 400 kB 告警线。

## 技术栈

- [Angular](https://angular.dev) 22 · [ng-alain](https://ng-alain.com) 22
- [ng-zorro-antd](https://ng.ant.design) · Less
- 界面语言：**仅简体中文**（不做国际化，未引入 i18n 词典、`I18nPipe` 与语言切换；
  `app.config.ts` 里的 `defaultLang` 只提供 zh_CN 的地区数据供日期/数字管道使用）

## 部署

### 部署形态速览

| # | 方式 | 适用场景 | 需要的工具 |
| --- | --- | --- | --- |
| [1](#1-直接部署nginx-托管静态文件) | 直接部署 | 已有 nginx / 宿主机环境（最轻） | Node 24 + yarn，运行期只要 nginx |
| [2](#2-单容器部署) | 单容器部署 | 只想要「一个容器托住前端」 | Docker |
| [3](#3-直接多容器部署docker-run) | 直接多容器部署 | 前端与后端全部容器化、不用编排 | Docker |
| [4](#4-docker-compose-部署) | Docker Compose | 单机自托管（**推荐**） | Docker Compose v2 |
| [5](#5-kubernetes-部署) | Kubernetes | 已有集群、要声明式发布 | kubectl + Ingress 控制器 |
| [6](#6-配置项说明) | 配置项说明 | 以上任意方式 | — |

**三条前置约定**（与本项目「构建期不含环境信息」的设计直接相关，先读再选）：

1. **前端没有运行时环境变量。** 后端地址只由构建产物里的 `assets/config.json` 决定，镜像与构建产物可以跨环境复用。
   想「同一份产物切到另一个后端」，改那个 JSON 即可；不要指望 `yarn build` 时传什么变量。
2. **前端是纯静态站点，运行期没有 Node。** `Dockerfile` 只做 `nginx + dist` 的打包，构建发生在它之前（CI 或本地 `yarn build`）。
3. **连后端只有两条路线**：直连（`baseUrl` 填绝对地址，后端已 `enableCors`）或同源反代（`baseUrl` 填 `/api/`，反代层必须同时提供 `/api/` 与 `/socket.io/`）。
   选错的表现分别是「页面能开、接口全挂」与「实时通道静默退化为 5 秒轮询」，两种都不报错（详见 §1.3）。

### 1. 直接部署（nginx 托管静态文件）

最轻的形态：构建好把目录拷到 Web 服务器，运行期只需要 nginx。

#### 1.1 构建

```bash
yarn install --frozen-lockfile
yarn build          # 只构建 admin：产物 dist/admin/browser（`ng b admin`）
yarn build:student  # 只构建 student：产物 dist/student/browser（`ng b student`）
yarn build:all      # 两个都构建（CI 走这条的等价拆分）
```

- Node **24**（仓库 `.nvmrc` 为 `24.20.0`；Angular CLI 要求 ≥ 22.22.3）、yarn **1.22**。
- 开发态用 `yarn start`（admin，http://localhost:4200）或 `yarn start:student`（student，http://localhost:4201），
  需先启动后端 `atelierkit/api`（默认 80 端口），否则初始化状态与登录接口都会连接失败。
- 两个应用**各自一份** `assets/config.json`（`projects/<app>/src/assets/config.json`），后端地址分别配，互不影响。

#### 1.2 nginx 站点

把 `dist/admin/browser`（或 `dist/student/browser`）整个目录拷到服务器（例如 `/var/www/atelierkit/web`），然后：

```nginx
# 放在 http {} 块里（与 server 同级）：只在真正升级时才发 Connection: upgrade
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

server {
  listen 80;
  server_name _;
  root /var/www/atelierkit/web;
  index index.html;

  # 上传文件上限（头像；nginx 默认只有 1m，偏小的值会让稍大的图片直接被拦成 413）
  client_max_body_size 500m;

  gzip on;
  gzip_min_length 1k;
  gzip_comp_level 5;
  gzip_types text/plain text/css application/javascript application/json image/svg+xml;

  # SPA 兜底：history 路由（`environment.useHash = false`），刷新任意地址都要回 index.html
  location / {
    try_files $uri $uri/ /index.html;
  }

  # 运行时配置不要缓存，改完立即生效
  location = /assets/config.json {
    add_header Cache-Control 'no-store';
  }

  # 入口页同样不缓存，避免发版后仍指向旧的哈希资源
  location = /index.html {
    add_header Cache-Control 'no-store';
  }

  # 带内容哈希的构建产物可以长缓存
  location ~* \.(?:js|css|woff2?|ttf|eot|svg|png|jpe?g|gif|ico)$ {
    expires 30d;
    add_header Cache-Control 'public, immutable';
  }

  # 仅「同源反代」路线需要下面两段；直连路线可以删掉
  # ⚠ 后端容器内默认监听 80，而本 nginx 已占用宿主机 80 ⇒ api 需映射到别的宿主机端口
  #   （如 `-p 8080:80`），下面两条 proxy_pass 的端口就是宿主机侧的端口
  location /api/ {
    proxy_pass http://127.0.0.1:8080/;      # 末尾带 /：用前缀换掉 URL 前缀
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }

  location /socket.io/ {
    proxy_pass http://127.0.0.1:8080;       # ⚠ 末尾不能带 /：带斜杠会剥掉 /socket.io/ 前缀，握手 404
    proxy_http_version 1.1;                 # WebSocket 升级要求 1.1（默认 1.0 只能走长轮询）
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_buffering off;                    # 长轮询的响应要及时送出，不能被缓冲攒着
    proxy_read_timeout 600s;                # 默认 60s 对空闲的 WebSocket 偏短
    proxy_send_timeout 600s;
  }
}
```

#### 1.3 后端地址（运行时配置，无需重新构建）

```jsonc
// dist/admin/browser/assets/config.json（源文件在 projects/admin/src/assets/config.json）
{
  "baseUrl": "//localhost:80/"
}
```

`baseUrl` 由 `StartupService` 启动时读入并写入 `SettingsService`，`defaultInterceptor` 给所有相对路径请求补前缀；
`assets/*`、`//host/`、`http(s)://` 开头的地址不加前缀。

| 场景 | `baseUrl` 写法 | 反代层要求 |
| --- | --- | --- |
| 同机反代 | `/api/` | nginx 必须同时提供 `/api/`（末尾带 `/`）与 `/socket.io/`（末尾不带 `/`），见 §1.2 |
| 跨机直连 | `//192.0.2.10:80/` | 无（后端已 `enableCors`，浏览器直连） |
| 独立域名 | `https://api.example.com/` | 无 |

> 文档里的 `192.0.2.10` 属 RFC 5737 文档专用地址段，仅作占位，请替换成你实际的后端地址
> （局域网写 `//<后端IP>:80/`，公网写 `https://<域名>/`）。

- **应用名称与说明不在这个文件里**：由管理员在后台「配置 → 应用配置」（`/admin/app`）维护，
  经 `GET passport/app` 读取后写入页头与浏览器标题；未配置时前端退回内置名称「管理平台」。
- ⚠️ **走反代时必须在后端配 `SETUP_TOKEN`**：反代下后端看到的来源恒为 nginx（`127.0.0.1`），
  「内网 IP」闸门等于放行所有人，初始化接口会敞开（见 `atelierkit/api` README 的环境变量参考）。
- ⚠️ **`/api/` 与 `/socket.io/` 必须成对出现**：实时通道（行情页的 `data:changed` 信号）不走 HTTP 拦截器，
  按 socket.io 默认路径 `/socket.io/` 打到**页面所在的同一台 nginx**；漏掉它不会报错，只会落到 SPA 兜底返回 `index.html`，
  同步页顶部常驻「实时通道未连接，页面已改为每 5 秒自动刷新。」。
- 开发态 `proxy.conf.js` 默认留空（就是跨域直连），需要走代理时再放开示例；走代理时同样要给 `/socket.io`
  加一条带 `ws: true` 的规则（socket 的地址由 `baseUrl` 推导，不认代理表）。

#### 1.4 自检

```bash
# 页面与运行时配置可访问
curl -sI http://127.0.0.1/ | head -3
curl -s  http://127.0.0.1/assets/config.json

# 反代路线：先 200（polling 握手），再 101（升级为 WebSocket）
curl -si 'http://127.0.0.1/socket.io/?EIO=4&transport=polling' | head -3
```

浏览器 Network 里应依次出现 `/socket.io/?EIO=4&transport=polling` 的 `200` 与 `transport=websocket` 的 `101`。

### 2. 单容器部署

镜像只负责托管静态文件（`nginx:alpine` + `dist/<APP>/browser`），**构建在镜像外完成**。
一个镜像装一个应用，用 `--build-arg APP=` 选：

```bash
yarn build                                         # 产物必须在 docker build 之前存在
docker build --build-arg APP=admin -t atelierkit/web .
# 或直接用 CI 产出的镜像 ghcr.io/atelierkit/web:latest / :student
docker build --build-arg APP=student -t atelierkit/web:student .

# 运行时配置：把 projects/admin/src/assets/config.json 复制到仓库根再按环境改
# （别直接挂 dist/ 里那份，yarn build 会覆盖它）
cp projects/admin/src/assets/config.json config.json

docker run -d --name atelierkit-web --restart always \
  -p 8080:80 \
  -v "$PWD/config.json:/usr/share/nginx/html/assets/config.json:ro" \
  atelierkit/web
```

镜像内置的 `nginx.conf` 含 SPA 兜底、gzip、`index.html` 与 `assets/config.json` 不缓存、带哈希静态资源长缓存
（与 §1.2 同源，但没有 `/api/` 与 `/socket.io/` 两段反代）。

三个必须知道的点：

1. **镜像不含 `/api/` 与 `/socket.io/` 反代。** 它只托管静态文件，后端通常在后端容器里。要么把 `baseUrl` 填成完整后端地址（直连），
   要么在**宿主** nginx 上做那两条反代、再指到本容器（§3 给了网关容器的写法）。
2. **漏写 `-v` 不会报错，但后端地址会变回镜像里那份。** 镜像内打包的是 `assets/config.json`（`baseUrl=//localhost:80/`），
   页面能打开、接口全打到访问者本机，极易被误判为后端故障。
3. **宿主机文件缺失时 Docker 会建一个同名目录**，`/assets/config.json` 变成 404，前端直接提示「未配置有效后端地址」。
   部署前先确认文件存在：`docker exec atelierkit-web cat /usr/share/nginx/html/assets/config.json`。

容器内 nginx 固定监听 **80**（见仓库根 `nginx.conf`），改端口只能改宿主机侧的 `-p`。镜像自带 `HEALTHCHECK`
（探测首页），`docker ps` 的 `STATUS` 会显示 `healthy`：

```bash
docker inspect -f '{{.State.Health.Status}}' atelierkit-web
```

### 3. 直接多容器部署（docker run）

前端与后端全部容器化但不引入编排时的最小组合：**一个自定义网络 + 前端容器 + 后端容器（含其 PG / Redis）**。
后端的容器化命令见 `atelierkit/api` README 的 §3，这里只补前端侧与「同源反代」的可选网关。

#### 3.1 直连方案（最简单，推荐先跑通）

```bash
docker network create atelierkit

# 前端：baseUrl 必须是「浏览器能访问」的后端地址（域名，或宿主机 IP:端口），不能写容器名
docker run -d --name atelierkit-web --network atelierkit --restart always \
  -p 8080:80 \
  -v "$PWD/config.json:/usr/share/nginx/html/assets/config.json:ro" \
  atelierkit/web
```

`config.json` 里的 `baseUrl` 填后端的可达地址，例如 `{"baseUrl":"//192.0.2.10:80/"}`（后端容器内默认监听 80，
需映射到宿主机 80；该端口已被占用时改映射到别的端口，`baseUrl` 跟着改）。
前端与后端不同源，靠后端的 `enableCors({ origin: true })` 放行；socket.io 的连接地址由 `baseUrl` 推导，同样跨域，
后端 `DataGateway` 已开 `cors`。

#### 3.2 同源反代方案（可选网关容器）

需要「一个域名同时提供页面与接口」时，用 nginx 做网关，把 `config.json` 的 `baseUrl` 填成 `/api/`：

```bash
docker run -d --name atelierkit-gateway --network atelierkit --restart always \
  -p 80:80 \
  -v "$PWD/gateway.conf:/etc/nginx/nginx.conf:ro" \
  nginx:alpine
```

`gateway.conf` 必须是**整份 `nginx.conf`**（`map` 只能放在 `http {}` 层；塞进 `conf.d/default.conf` 会让 nginx 启动失败）：

```nginx
worker_processes auto;
events { worker_connections 1024; }

http {
  # WebSocket 升级：只在真正升级时才发 Connection: upgrade
  map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
  }

  server {
    listen 80;
    server_name _;

    location / {
      proxy_pass http://atelierkit-web:80;
      proxy_set_header Host $host;
    }

    location /api/ {
      proxy_pass http://atelierkit-api:80/;     # 服务名按 api README 里的容器名改；末尾带 /
      # 指向容器名的写法走 docker 网络，端口用「容器内」端口（api 默认 80），不是宿主机映射端口
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    location /socket.io/ {
      proxy_pass http://atelierkit-api:80;      # 末尾不带 /：保留 /socket.io/ 前缀
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection $connection_upgrade;
      proxy_set_header Host $host;
      proxy_buffering off;
      proxy_read_timeout 600s;
    }
  }
}
```

### 4. Docker Compose 部署

把下面内容存为**仓库根目录**的 `docker-compose.yml`，与 `config.json` 同层。前端只依赖「后端地址」，所以它既能和
`atelierkit/api` 的 compose 合并成一套完整栈，也能单独起一份指向已有的后端。

```yaml
name: atelierkit-web

services:
  web:
    image: ghcr.io/atelierkit/web:latest
    # 本地构建时改用下面一行（需先 yarn build，产物在 dist/admin/browser）
    # build: { context: . }
    restart: unless-stopped
    ports:
      - '8080:80'
    environment:
      TZ: Asia/Shanghai
    volumes:
      # 后端地址走挂载：改完 docker compose up -d 即可生效，不必重建镜像
      - ./config.json:/usr/share/nginx/html/assets/config.json:ro
    healthcheck:
      test: ['CMD-SHELL', 'wget -qO- http://127.0.0.1/ >/dev/null || exit 1']
      interval: 30s
      timeout: 3s
      retries: 3
      start_period: 10s
```

常用的三条命令：

```bash
docker compose up -d
docker compose logs -f web
docker compose down            # 只有静态文件与一个只读挂载，加不加 -v 都不影响数据
```

两个容易出问题的点：

1. **`config.json` 的相对路径是相对 compose 文件**，不是相对当前目录。`./config.json` 即仓库根的 `config.json`
   （`projects/admin/src/assets/config.json` 的副本，部署时按环境改 `baseUrl`；**不要**直接挂 `dist/` 里的那份，`yarn build` 会覆盖它）。
2. **完整栈建议把 `web` 并入 `atelierkit/api` 的 compose**（同一 `name:` 下加一个 `web` 服务，`baseUrl` 填 `/api/`，
   并在网关或 `web` 容器前加 `/api/` 反代），否则前后端在两个 compose 项目里，网络与服务名不互通。

### 5. Kubernetes 部署

前提：镜像已推到集群可拉的仓库（CI 推 `ghcr.io/atelierkit/web`，私有仓库需配 `imagePullSecrets`）；
`config.json` 用 ConfigMap 提供，Ingress 负责把 `/api` 与 `/socket.io` 转发给后端（规则见 `atelierkit/api` README 的 §5.3）。

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: atelierkit-web-config
  namespace: atelierkit
data:
  config.json: |
    { "baseUrl": "/api/" }
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: atelierkit
spec:
  replicas: 2                     # 纯静态，可以多副本；与前端的单实例约束无关
  selector:
    matchLabels: { app: atelierkit-web }
  template:
    metadata:
      labels: { app: atelierkit-web }
    spec:
      containers:
        - name: web
          image: ghcr.io/atelierkit/web:latest
          ports:
            - { name: http, containerPort: 80 }
          volumeMounts:
            # subPath 挂载单个文件：覆盖镜像内打包的那份 config.json
            - name: web-config
              mountPath: /usr/share/nginx/html/assets/config.json
              subPath: config.json
              readOnly: true
          readinessProbe:
            httpGet: { path: /assets/config.json, port: http }
            initialDelaySeconds: 3
            periodSeconds: 10
          livenessProbe:
            httpGet: { path: /, port: http }
            initialDelaySeconds: 10
            periodSeconds: 20
          resources:
            requests: { cpu: 20m, memory: 32Mi }
            limits: { memory: 128Mi }
      volumes:
        - name: web-config
          configMap: { name: atelierkit-web-config }
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: atelierkit
spec:
  selector: { app: atelierkit-web }
  ports:
    - { name: http, port: 80, targetPort: http }
```

两个必须注意的点：

1. **`subPath` 挂载的 ConfigMap 不会热更新**：改完 ConfigMap 必须 `kubectl -n atelierkit rollout restart deploy/web`，
   否则容器里仍是旧文件（现象是「改完后端地址没生效」）。若要热更新，改成挂目录（`emptyDir` + initContainer 拷贝）
   或直接省掉这一步 —— 用域名切后端时根本不需要改它。
2. **`replicas` 可以大于 1**：前端无状态。但 §1.2 的 nginx 内建 SPA 兜底与缓存头在镜像里，多副本行为一致；
   `baseUrl` 用相对路径 `/api/` 时，反代（Ingress）必须与后端 routing 配套，否则接口 404。

### 6. 配置项说明

前端没有运行时环境变量 —— 下表就是全部可配置项。

| 配置 | 位置 | 生效时机 | 说明 |
| --- | --- | --- | --- |
| `baseUrl` | `assets/config.json` | 打入产物，运行期读取 | 后端地址。`/api/`（同源反代）、`//host:port/`（跨机直连）、`https://host/` 三种写法；**末尾 `/` 不能省**（拦截器直接拼接） |
| 应用名称 / 说明 | 后端「系统设置 → 应用配置」`/admin/app` | 运行时 `GET passport/app` | **不在 config.json 里**；未配置时退回内置名称「管理平台」 |
| ICP 备案信息 | 后端「系统设置 → 备案配置」`/admin/icp` | 运行时 `GET passport/icp` | 同上，与构建产物无关 |
| 监听端口 | 镜像内 `nginx.conf`（固定 `80`） | 构建镜像时 | 改端口只能改宿主机 `-p` / k8s `containerPort`，不要改容器内监听（`HEALTHCHECK` 与探针都按 80 写） |
| 上传上限 | 镜像内 `nginx.conf`（`client_max_body_size 500m`） | 构建镜像时 | 需要更大时改 `nginx.conf` 后重建镜像，或在反代层放大 |
| `TZ` | 容器环境变量 | 启动时 | 镜像已设 `Asia/Shanghai`；影响 nginx 访问日志时间戳 |
| 构建参数 | `angular.json` / `yarn build` | 构建时 | **没有任何后端地址相关的构建变量**：切换环境只改 `config.json`，不要重新构建 |

> 后端侧的全部环境变量（`POSTGRES_*`、`REDIS_*`、`SETUP_TOKEN`、`SETTING_KEY` 等）见 `atelierkit/api` README 的「环境变量参考」，
> 与本仓库无关 —— web 只需要知道「后端地址是什么」。

### 7. 发版：等镜像就绪后自动重建

CI 出镜像要 3–6 分钟（install + 三组浏览器测试 + 两/三次 docker build）。`deploy/wait-and-deploy.sh`
把「等人盯着 CI」换成「脚本自己等镜像」——推完代码执行一次即可，它轮询 `docker pull`，就绪后自动重建并回报版本：

```bash
# 服务器上（脚本装在 /data/scripts/atelierkit/）
bash /data/scripts/atelierkit/wait-and-deploy.sh web sha-1a2b3c4      # admin-web
bash /data/scripts/atelierkit/wait-and-deploy.sh api sha-1a2b3c4      # main-api
bash /data/scripts/atelierkit/wait-and-deploy.sh student             # student-web（默认标签 student）
bash /data/scripts/atelierkit/wait-and-deploy.sh web sha-1a2b3c4 --dry-run   # 只等镜像，不重建
```

- `INTERVAL`（默认 30s）与 `WAIT`（默认 900s）可覆盖；**超时不会静默**，会打印最后一次 pull 的错误行，
  用于区分「镜像还没推上来」与「鉴权/网络坏了」。
- 重建**一律带 `--force`**：`start-web.sh` 用「拉取前后本地镜像 ID 是否变化」判断要不要重建，
  而这个脚本已经先 pull 过了，那个判据必然失效（会误判成「镜像没变」）。代价是几秒钟重建，
  换「调用结束即新版本」的确定结论。
- 脚本只认 `deploy.env` 里的容器名（`CONTAINER`），目标目录按 `api` / `web` / `student` 映射，
  与 §1–§5 的部署方式无关（它只调本目录的 `start-*.sh`）。

## 首次使用：创建管理员

刚部署好、后端还没建号时，**打不开登录页，会直接停在「创建管理员账号」页**：

1. 前端启动先 `GET /passport/init`；未初始化时除该页之外的所有路由都被重定向回这里，登录入口也不显示。
2. 填用户名 / 密码 / 确认密码（邮箱可选），如后端配了 `SETUP_TOKEN`，还要在「初始化凭据」里填同一个值。
3. 提交 `POST /passport/setup`，**成功即返回令牌并自动登录进首页**，不需要再输一次密码。
4. 初始化完成后该页永久关闭，再访问会被送回登录页。

日常登录只有**用户名 + 密码**（没有邮箱验证码、手机验证码与自助注册入口；账号由管理员创建）。
令牌以 `token: <用户ID>:<随机码>` 请求头传递，失效时自动跳回登录页。

登录时还会随请求体上报**设备标识**（本地存储键 `atelierkit.device`，首次访问时生成），后端据此划分会话：
同一台设备重复登录只保留一个令牌，电脑与手机可以同时在线（详见后端 README「多设备登录与会话上限」）。
清空浏览器数据会换出一个新标识，旧会话按有效期自然回收。

## 访问控制（管理员）

侧边栏「访问控制」分组只在当前账号带 `admin` 角色时出现（菜单项带 `acl: 'admin'`）。
**隐藏入口不等于鉴权**：后端 `@Allow('admin')` 会独立校验，非管理员直接打接口仍然是 403。

| 页面 | 路由 | 后端接口 |
| --- | --- | --- |
| 用户管理 | `/auth/user` | `GET auth/user/index`、`GET auth/user/show/:id`、`POST auth/user/create`、`POST auth/user/update/:id` |
| 角色管理 | `/auth/role` | `GET auth/role/index`、`GET auth/role/show/:id`、`POST auth/role/create`、`POST auth/role/update/:id`、`POST auth/role/sort` |
| 令牌管理 | `/auth/token` | `GET auth/token/index`、`DELETE auth/token/:id:code` |

- **建号必须带用户名与初始密码**：用户名 3-20 位字母 / 数字 / 下划线 / 短横线（提交前转小写）；
  密码 8-64 位且同时含字母和数字（与后端同一套策略）。账号建好后由用户自行改密。
- **登录用户名可以改**：管理员在「用户管理 → 编辑」改，用户本人在「账号 → 个人资料」改，
  唯一约束是「不与其他账号重复」（冲突回 409，提示换一个）。令牌按用户ID识别（`<id>:<code>`），
  改名不会让该用户当前登录失效；改完下次登录用新用户名。
- **管理端不改密码**：改密走用户自己的 `/user/password`，忘记密码走邮箱重置 —— 所以编辑弹窗里没有密码框。
- 邮箱是可选资料，留空即清空（后端把空串转 `NULL`，否则第二个不填邮箱的账号会撞唯一索引）。
- 角色列表支持**行拖拽排序**，`保存排序` 按当前行顺序重排 `sort`（从 1 递增），不用手填数字。
- 令牌存在后端 Redis 里，字段值都是字符串；`作废` 会让对应会话立即掉线，`过期时间` 为 0 表示长期有效。
- 令牌列表的「设备」列即会话归属：每台设备只保留一个令牌，`未上报` 表示该客户端登录时没带设备标识
  （等价于所有未上报设备共用一个会话）。

## 腾讯云页面（`/tencent/:id`）

`id` 是**云服务密钥ID**（`cloud/key` 里的记录），页面数据全部由后端代取，浏览器不接触访问密钥。
几条实现约定：

1. **布局是 `page-header` + 标签页**（与 `/cloud/kong/:id` 一致），地域做成轻量服务器页头右侧的下拉
   （地址仍是 `lighthouse/:region`）—— 本仓库没有侧边二级导航那一套组件，不要为单个模块再引入。
2. **接口收在一个服务里**：`routes/tencent/tencent.service.ts`（`HttpClient` + 明确的响应类型），
   页面只关心入参与响应类型，不在组件里拼 URL。
3. **弹窗用 `NzModalService` + `NZ_MODAL_DATA`**：按钮放在表单底部（`text-right pt-md`），不用模板块拼 header/footer。
4. **分页总数按接口实际字段取**：证书 / 实例 / 防火墙用 `TotalCount`，域名用 `DomainCountInfo.DomainTotal`，
   解析记录用 `RecordCountInfo.TotalCount`（这两个接口没有顶层 `TotalCount`，读错分页器恒为 0）。
5. **证书有效期不在前端解 PEM**：KONG 证书对象的 `start` / `end` 由后端用 `crypto.X509Certificate`
   解析补上（秒级时间戳），前端用 `formatDateTime(at, 's')` 直接格式化。
6. **纯逻辑抽到 `tencent.format.ts`**（状态标签、续期判定 `canRenew`、规则转换 `rulePayload`、标签页下标 `tabIndexOf`）：
   覆盖率口径只统计「被 spec 加载过的文件」，从 `*.component.ts` 导入测试会把整片页面模块拖进分母（见 `vitest.config.ts` 注释）。

## 管理员页面（`/admin/*`）

侧边栏「管理员」分组同样带 `acl: 'admin'`，后端四个控制器（`admin/setting`、`admin/email`、`admin/operate`、`admin/req`）全部 `@Allow('admin')`。

| 页面 | 路由 | 后端接口 |
| --- | --- | --- |
| 配置列表 | `/admin/list` | `GET admin/setting/index` |
| 应用配置 | `/admin/app` | `GET admin/setting/show/app`、`POST admin/setting/create`、`POST admin/setting/update/app` |
| 备案配置 | `/admin/icp` | 同上，编码换成 `icp` |
| 邮件配置 | `/admin/email` | `GET admin/email`、`POST admin/email`、`POST admin/email/test` |
| 操作日志 | `/admin/operate` | `POST admin/operate/index`、`GET admin/operate/options` |
| 请求日志 | `/admin/req` | `POST admin/req/index`、`GET admin/req/{url,user,controller}`、`GET admin/req/action/:controller` |

实现约定：

1. **本模块只有配置与日志两类页面**：密钥与各站点管理在「云服务」分组（`/cloud/*`），不要在这里再放一份入口。
2. **布局是 `page-header` + `nz-card` + `sf` + `st`**，服务端分页由页面自己管（`pi` / `ps` / `total` 三个 signal +
   `[page]="{ front: false }"` —— `front` 忘了关就会变成「只在当前页数据里翻页」，第 2 页永远是空的）。
3. **接口收在 `admin.service.ts`**：`HttpClient` + 明确的响应类型，不在组件里拼 URL。
   两个日志接口在服务内先过 `cleanQuery`：剔除 `undefined` / `null` / 空串，但**保留 `0` 与 `false`** ——
   `userId=0` 是「系统操作」、`success=false` 是「只看异常请求」，按真值剔除就等于没筛选。
4. **纯逻辑抽到 `admin.format.ts`**（标签映射、`resultFilter`、`cleanQuery`、`isSlow`、`buildReqQuery`、两个详情字段组装），
   原因与 `tencent.format.ts` 相同：覆盖率只统计被 spec 加载过的文件，从 `*.component.ts` 导入测试会把整片页面模块拖进分母。
5. **重置查询条件要连回写变量一起清**：`sf` 的 `formData` 是单向输入，用户输入靠 `(formChange)` 回写进 signal；
   只调 `sf.reset()` 而不清 signal，重置后仍按上一次的条件查。
6. **配置未创建时按 404 判「新建」**：只有 404 才转新建态，其它错误（网络抖动 / 5xx）只提示，
   否则会拿一份空表单去覆盖已有配置。
7. **邮件配置的授权码只回 `***`**：页面提交时留空或提交掩码都表示「不修改」，与后端「留空即不改」对齐。

## 行情数据页面（`/data/*`）

侧边栏「行情数据」分组，仪表板排组第一、登录即可看（**不加 `acl`**，写操作由后端 `@Allow('admin')` 拦）。

| 页面 | 路由 | 后端接口 |
| --- | --- | --- |
| 仪表板（默认落地页） | `/data/dashboard` | `GET data/sync/snapshot` |
| 数据同步 | `/data/sync` | `GET data/sync/snapshot`、`POST data/sync/{start,pause}` |
| 数据浏览 | `/data/browser` | `GET data/{security,calendar,bar}` |

按「仪表板 / 数据同步 / 数据浏览」三页组织，**三页共用同一套卡片组件与状态源**是硬约束：

1. **四张同步卡只有一份实现**（`data/shared/sync-card/`），`showActions` 用 `input.required<boolean>()`（漏传编译报错）；
   仪表板传 `false`（连按钮都不渲染）、同步页传 `true`。**不许**仪表板另抄一份简化版卡片。
2. **两页共用同一个 `data.store.ts`**（`providedIn: 'root'` 的 signal store），页面里**不得**各自调 `data/sync/snapshot`
   —— 那会得到「第二份镜像」，两页迟早显示不同的数。
3. **实时进度走 socket.io 信号式**（`data.realtime.ts`）：WS 只收 `data:changed`（载荷只有 reason + at），
   数值一律走 HTTP 快照；前端频率闸门 1s、终态无条件刷新。依赖 `socket.io-client`。
   - ⚠ **建连地址必须显式传后端 origin**（`apiOriginOf(baseUrl, location.href)`）：socket 不走 HTTP 拦截器，
     `io()` 空参连的是**前端页面源**（dev 的 `:4200` / 生产 nginx 的 `:80`），握手必然 404 且静默失败。
     后端 `DataGateway` 相应开了 `cors`，否则跨域 polling 仍会被浏览器拦掉。
     ⇒ 生产用 `/api/` 同机反代时，nginx 必须补一条 `/socket.io/`（含 WebSocket 升级），写法见上文「部署 → 1.2 nginx 站点」。
   - ⚠ **必须有兜底轮询**：通道连不上（地址 / CORS / 代理任一处不对）时每 5s 拉一次快照，并在同步页给出提示；
     只靠实时信号的话，界面会永远停在首屏那一次快照上（「后端在跑、页面不动」）。
   - 节流是 **leading + trailing**（被挡下的那一次在窗口结束时补拉），且只接受最后发起的响应（旧响应后到即丢弃）。
4. **纯逻辑抽到 `data.format.ts` / `browser/browser.format.ts`**（量纲、预计完成时间四档格式、涨跌三色、
   日历网格三态、证券标签映射），原因与 `admin.format.ts` 相同：从组件导入测试会把整片页面模块拖进覆盖率分母。
5. **界面用 ng-zorro/ng-alain 组件**：四卡照 `kong/dashboard` 的 `nz-row + nz-col + nz-card` 写法（不引 `nz-statistic`）；
   列表用 `st`；日历 12 月卡 × 42 格**自绘**（`nz-date-picker` 分不清「休市」与「日历没同步」的三态）。
6. **涨跌色走 `theme.less` 的 `@market-up/@market-down/@market-flat` 变量**（涨红跌绿，A 股约定），
   组件通过 `market-up/market-down/market-flat` class 引用，不在组件里写死色值。
7. **日历接口只返回存在的行、不补空行**：三态（开市 / 有记录休市 / 无记录=未同步）靠这个保证。
   K 线的 `truncated`（超 5000 根只保留最近 5000）由服务端给出，不是前端硬编码。

## 常见状态码

| 状态码 | 含义 | 处理 |
| --- | --- | --- |
| `428` | 系统尚未初始化 | 正常会自动跳创建页；若没跳，检查 `config.json` 的 `baseUrl` 是否指向正确后端 |
| `403` | 初始化凭据无效或来源不被允许 | 核对后端 `SETUP_TOKEN` 与表单里的「初始化凭据」是否一致 |
| `409` | 已完成初始化 / 用户名已被占用 / 账号尚未设密 | 初始化：直接去登录；重名：换用户名；未设密：走「忘记密码」 |
| `401` | 用户名或密码不正确 | 页面内联提示，不会跳转 |
| 网络错误（`status 0`） | 后端未启动 / `baseUrl` 写错 / 跨域被拦 | 先在浏览器直接访问 `baseUrl + passport/init` 验证 |

> 顶栏的「清理本地缓存」会清掉本地令牌与本地设置，登录状态异常时可先用它再刷新。

## 测试与提交门禁

仓库是 Angular 多项目结构：两个应用在 `projects/admin`、`projects/student`，公共库在 `libs/`
（`libs/shared` ← `libs/core` ← 应用），所以测试与构建都**必须带 project 名** ——
不带的话只会跑其中一个（或不跑），形成「门禁绿但一半用例没跑」的假绿。

```bash
# 单元测试（浏览器模式，Chromium 由 Playwright 驱动）
yarn test               # = ng test admin，44 个 spec / 482 用例
yarn test:student       # = ng test student，3 个 spec / 38 用例
yarn test:libs          # = ng test libs，23 个 spec / 130 用例

# 覆盖率（三组都会跑并各自校验门槛）
yarn test-coverage
```

仓库用 [husky](https://typicode.github.io/husky/) 挂了 `pre-commit` 钩子，**测试不通过就提交不了**，顺序为：

1. `tsc -p projects/admin/tsconfig.app.json --noEmit`（类型检查，库源码作为依赖一并检查）
2. `tsc -p projects/student/tsconfig.app.json --noEmit`
3. `node scripts/check-icons.mjs`（图标注册检查）
4. `lint-staged --max-arg-length 3000`（对暂存文件跑 eslint / stylelint；限长是因为 Windows 命令行上限约 8k）
5. `ng test admin --watch=false`
6. `ng test student --watch=false`
7. `ng test libs --watch=false`

- 钩子由 `yarn install` 自动装好（`prepare: husky`，定义在 `.husky/pre-commit`），新克隆的仓库无需额外操作。
- 单元测试跑在真实 Chromium 里：新机器若报找不到浏览器，先执行一次 `npx playwright install chromium`。
- 应急绕过用 `git commit --no-verify`。

### 覆盖率

覆盖率按 target 分成三套（`vitest.admin.config.ts` / `vitest.student.config.ts` / `vitest.libs.config.ts`），
各自校验自己的 `coverage.thresholds`，不达标直接失败（CI 跑的就是这三条）：

| target | 门槛（语句、分支、函数、行） | 实测（阶段 C 之后） |
| --- | --- | --- |
| `admin`（排除 `libs/**`） | 93 / 89 / 87 / 93 | 95.69% / 91.99% / 90.85% / 95.69% |
| `student` | 97 / 95 / 97 / 97 | 100% / 98.00% / 100% / 100% |
| `libs` | 84 / 80 / 84 / 84 | 88.34% / 84.50% / 88.03% / 88.34% |

**为什么拆三套而不是一套**：`@angular/build:unit-test` 按「被测试加载过的文件」算分母。
admin 有 44 个 spec 覆盖页面与库调用，student 只有 3 个 `*.format.ts` 进分母（页面组件没有 spec），
两者合理水位差 7 个百分点以上 —— 共用门槛必然一边恒红或一边恒假绿。

**为什么 admin 要排除 `libs/**`**：`@angular/build:unit-test` 按「被测试加载过的文件」算分母，
应用会加载库代码但只有库自己的 spec 覆盖它们，混在一起算会让应用的门槛失去意义（实测被拖到 78%）。

页面组件尚未补 TestBed 用例，只统计被用例加载过的文件，所以它们在报告里不出现
（注：在配置里写 `coverage.include` 会与 builder 冲突、覆盖率被算成 0%，不要加；
要缩小口径请用 builder 的 `coverageExclude`）。

## 目录结构

```
projects/admin/src/app/
├── core/     # 应用级：startup（启动流程 + 菜单常量）、staff-landing（角色落地）、admin-area.guard
├── layout/   # 布局
└── routes/   # 各功能路由页（auth = 用户 / 角色 / 令牌；cloud = 密钥 / KONG；tencent = 腾讯云；
              #   admin = 配置 / 日志；data = 行情；children / student / stats / wrong-question / knowledge = 教辅）

projects/student/src/app/   # 孩子端：只有 home / login / review / stats / wrong-question 五个目录
└── core/     # 自写的 fetch 封装（api.ts）、令牌、登录守卫

libs/
├── shared/   # 零应用依赖的 UI 与工具（头像、ST/SF cell widget、utils/*）
└── core/     # 平台层：网络拦截器、鉴权、站点信息、路由守卫（只依赖 libs/shared）
```

依赖方向只有一条：`libs/shared` ← `libs/core` ← `projects/*`，由 `eslint.config.mjs` 的
`no-restricted-imports` 挡住反向引用（库不得引用 `@env` 与 `projects/*`，shared 不得引用 `@core`）。
别名：`@shared` → `libs/shared/src/public-api.ts`，`@core` → `libs/core/src/public-api.ts`。

## License

[MIT](./LICENSE)
