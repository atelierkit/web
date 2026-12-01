# 静态产物镜像：Angular 构建在 CI（或本地 `yarn build`）完成，镜像只负责托管
FROM nginx:alpine

# 要打包进镜像的应用：产物目录 dist/<APP>/browser（`admin` 或 `student`）。
# 多应用后一个镜像只装一个应用，两个应用各自一个 tag（见 .github/workflows/docker.yml）。
# 用法：docker build --build-arg APP=admin -t atelierkit/web:latest .
#       docker build --build-arg APP=student -t atelierkit/web:student .
ARG APP=admin

ENV TZ=Asia/Shanghai
RUN apk add --no-cache tzdata \
  && ln -sf /usr/share/zoneinfo/Asia/Shanghai /etc/localtime \
  # 清掉 nginx 自带的示例页面，避免残留文件被误访问
  && rm -rf /usr/share/nginx/html/*

# 注意：默认的 /etc/nginx/conf.d/default.conf 里已有一个监听 80 的 server，
# 这里用整份 nginx.conf 覆盖，default.conf 不再被 include，因此不会冲突
COPY nginx.conf /etc/nginx/nginx.conf
COPY dist/${APP}/browser /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ > /dev/null 2>&1 || exit 1
