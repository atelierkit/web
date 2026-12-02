#!/usr/bin/env bash
#
# atelierkit —— 「等镜像就绪 → 自动重建」的发版入口（api / admin / student 通用）
#
# 解决的问题：CI 出镜像要 3–6 分钟，人（或 agent）盯着等就是在空转。
# 这个脚本把等待放到服务器上：推完代码执行一次，它自己轮询镜像，就绪即重建并回报版本。
#
# 用法（在服务器上）：
#   bash /data/scripts/atelierkit/wait-and-deploy.sh web sha-1a2b3c4
#   bash /data/scripts/atelierkit/wait-and-deploy.sh api sha-1a2b3c4
#   bash /data/scripts/atelierkit/wait-and-deploy.sh student            # 默认 latest 的学生镜像标签 `student`
#   bash /data/scripts/atelierkit/wait-and-deploy.sh web sha-1a2b3c4 --dry-run
#
# 目标与目录的对应（脚本名不同是历史原因：api 与前端各一份 start 脚本）：
#   api              → /data/scripts/atelierkit/api     + start-api.sh + ghcr.io/atelierkit/api
#   web | admin      → /data/scripts/atelierkit/web     + start-web.sh + ghcr.io/atelierkit/web
#   student          → /data/scripts/atelierkit/student + start-web.sh + ghcr.io/atelierkit/web
#
# 可覆盖的环境变量：
#   INTERVAL=30        轮询间隔（秒）
#   WAIT=900           最长等待（秒），超时退出 1 并打印最后一次拉取错误
#   IMAGE_REPO=…       镜像仓库，默认按目标推断
#   ATELIERKIT_SCRIPTS=/data/scripts/atelierkit   部署根目录
#
# 三条设计取舍：
#   1. **用 `docker pull` 当就绪探针**，不去问 GitHub / ghcr 的 API：
#      部署本来就要 pull 一次，多一条链路只会多一种鉴权失败的方式。
#   2. **重建一律带 `--force`**：`start-*.sh` 用「拉取前后本地镜像 ID 是否变化」判断要不要重建，
#      而本脚本已经先 pull 过了，那个判据必然失效（会误判成「镜像没变，跳过重建」）。
#      代价是一次几秒钟的重建，换来「调用完就是新版本」这个确定结论。
#   3. 超时**不静默**：打印最后一次 pull 的错误行，区分「镜像还没出来」与「鉴权/网络坏了」。
#
# 依赖：docker（本机已能 pull ghcr 公开包）

set -euo pipefail

ROOT="${ATELIERKIT_SCRIPTS:-/data/scripts/atelierkit}"
INTERVAL="${INTERVAL:-30}"
WAIT="${WAIT:-900}"

log() { printf '\033[36m→\033[0m %s\n' "$*"; }
warn() { printf '\033[33m⚠\033[0m %s\n' "$*" >&2; }
die() {
  printf '\033[31m✗\033[0m %s\n' "$*" >&2
  exit 1
}

usage() {
  cat <<'TXT'
用法：wait-and-deploy.sh <api|web|admin|student> [tag] [--dry-run] [--force]

  tag       镜像标签，默认 latest（student 目标默认 student）
  --dry-run 只等镜像就绪并打印结果，不重建容器
  --force   原样传给 start-*.sh（本脚本本来就会带 --force，此参数仅作兼容）

环境变量：INTERVAL（轮询间隔，秒）WAIT（最长等待，秒）IMAGE_REPO（覆盖镜像仓库）
TXT
}

TARGET=''
TAG=''
DRY=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h | --help)
      usage
      exit 0
      ;;
    --dry-run) DRY=1 ;;
    --force) ;; # 本脚本始终带 --force，兼容旧习惯
    -*) usage && exit 1 ;;
    *)
      if [[ -z "$TARGET" ]]; then
        TARGET="$1"
      elif [[ -z "$TAG" ]]; then
        TAG="$1"
      else
        die "多余的参数：$1"
      fi
      ;;
  esac
  shift
done

[[ -n "$TARGET" ]] || {
  usage
  exit 1
}

case "$TARGET" in
  api)
    DIR="$ROOT/api"
    SCRIPT='start-api.sh'
    REPO="${IMAGE_REPO:-ghcr.io/atelierkit/api}"
    TAG="${TAG:-latest}"
    ;;
  web | admin)
    DIR="$ROOT/web"
    SCRIPT='start-web.sh'
    REPO="${IMAGE_REPO:-ghcr.io/atelierkit/web}"
    TAG="${TAG:-latest}"
    ;;
  student)
    DIR="$ROOT/student"
    SCRIPT='start-web.sh'
    REPO="${IMAGE_REPO:-ghcr.io/atelierkit/web}"
    TAG="${TAG:-student}"
    ;;
  *)
    die "未知目标：$TARGET（可用：api / web / admin / student）"
    ;;
esac

[[ -d "$DIR" ]] || die "部署目录不存在：$DIR"
[[ -f "$DIR/$SCRIPT" ]] || die "启动脚本不存在：$DIR/$SCRIPT"
command -v docker >/dev/null 2>&1 || die '未找到 docker'

IMAGE="$REPO:$TAG"
log "目标 $TARGET，镜像 $IMAGE，最长等待 ${WAIT}s（每 ${INTERVAL}s 探测一次）"

# ---------- 等镜像就绪 ----------
PULL_LOG="$(mktemp)"
trap 'rm -f "$PULL_LOG"' EXIT

START_TS=$(date +%s)
ATTEMPT=0
while :; do
  ATTEMPT=$((ATTEMPT + 1))
  if docker pull "$IMAGE" >"$PULL_LOG" 2>&1; then
    break
  fi
  LAST_ERR="$(tail -n 1 "$PULL_LOG" 2>/dev/null || true)"
  ELAPSED=$(( $(date +%s) - START_TS ))
  if [[ "$ELAPSED" -ge "$WAIT" ]]; then
    printf '\033[31m✗\033[0m 等待超时（%ss，探测 %s 次），镜像仍未就绪：%s\n' "$ELAPSED" "$ATTEMPT" "$IMAGE" >&2
    printf '  最后一次错误：%s\n' "$LAST_ERR" >&2
    printf '  排查：镜像是否已由 CI 推送（ghcr 上有没有 %s）；未推送说明 CI 还在跑或失败了。\n' "$TAG" >&2
    exit 1
  fi
  log "第 ${ATTEMPT} 次探测未就绪（已等 ${ELAPSED}s）：${LAST_ERR}"
  sleep "$INTERVAL"
done

ELAPSED=$(( $(date +%s) - START_TS ))
log "镜像已就绪（等待 ${ELAPSED}s，探测 ${ATTEMPT} 次）"

if [[ "$DRY" -eq 1 ]]; then
  log '--dry-run：到此为止，未重建容器'
  exit 0
fi

# ---------- 重建容器 ----------
cd "$DIR"
bash "$SCRIPT" "$TAG" --force

# ---------- 回报实际版本 ----------
CONTAINER="$(bash -c 'set -a; [[ -f ./deploy.env ]] && source ./deploy.env; set +a; echo "${CONTAINER:-}"')"
if [[ -n "$CONTAINER" ]]; then
  printf '\033[32m✓\033[0m %s 已切换到 %s：' "$CONTAINER" "$TAG"
  docker inspect -f 'rev={{index .Config.Labels "org.opencontainers.image.revision"}} state={{.State.Status}}' "$CONTAINER" 2>/dev/null \
    || warn "容器 $CONTAINER 不存在"
else
  warn '未能从 deploy.env 取到 CONTAINER，跳过版本回报'
fi
