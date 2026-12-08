#!/bin/sh
# 生产更新发布（在 VPS 的 /opt/jpqm 下执行）：
#
#   cd /opt/jpqm && sh scripts/deploy-prod.sh
#
# 顺序：拒绝脏工作区 → git pull --ff-only → caddy validate（配置无效时在动容器
# 之前中止）→ docker compose up -d --build → 等 db/api/web/admin 健康 →
# caddy reload → 公网入口 smoke（scripts/public-entry-smoke.sh）→ 校验线上
# buildSha 与 HEAD 一致。
#
# 任一步失败以非零退出，不自动回滚；失败信息里给出下一步该看什么。
# 迁移与新表授权不在本脚本内，见 runbook「更新发布」。

set -u

COMPOSE="docker compose -f deploy/docker-compose.prod.yml"
HEALTH_TIMEOUT=${HEALTH_TIMEOUT:-180}

say() { printf '%s\n' "$*"; }
die() {
  say "FAIL  $*"
  exit 1
}

cd "$(dirname "$0")/.." || exit 1

say '==> 检查工作区'
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  git status --short --untracked-files=no
  die '工作区有未提交的改动；线上配置和代码必须先回到仓库，否则 pull 会被拒。'
fi

say '==> 拉取代码'
git pull --ff-only --quiet || die 'git pull --ff-only 失败：本地与 origin/main 已分叉，先人工处理。'
head_sha=$(git rev-parse HEAD)
say "    HEAD=$head_sha"

# 先校验再动容器：Caddyfile 是挂载文件，pull 之后容器已经能看到它。
say '==> 校验 Caddy 配置'
$COMPOSE exec -T caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 ||
  die 'Caddyfile 校验失败，未触碰任何容器。先修 deploy/caddy/Caddyfile 再重跑。'

say '==> 构建并启动服务'
BUILD_SHA="$head_sha" $COMPOSE up -d --build || die 'compose up 失败，看上面的构建输出。'

say "==> 等待容器健康（最多 ${HEALTH_TIMEOUT}s）"
deadline=$(( $(date +%s) + HEALTH_TIMEOUT ))
while :; do
  pending=''
  for service in db api web admin; do
    id=$($COMPOSE ps -q "$service")
    if [ -z "$id" ]; then
      pending="$pending $service(absent)"
      continue
    fi
    status=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id" 2>/dev/null)
    [ "$status" = 'healthy' ] || pending="$pending $service($status)"
  done
  if [ -z "$pending" ]; then
    say '    全部健康'
    break
  fi
  if [ "$(date +%s)" -ge "$deadline" ]; then
    $COMPOSE ps
    die "等待健康超时：$pending"
  fi
  sleep 5
done

# compose 只重启有变更的容器；Caddyfile 是目录挂载，改了文件不会触发重启，
# 必须显式 reload，否则新配置永远不生效（2026-12-08 事故的直接原因之一）。
say '==> 重新加载 Caddy'
$COMPOSE exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile ||
  die 'caddy reload 失败，旧配置仍在生效。看 docker compose logs caddy --tail 50。'

say '==> 公网入口 smoke'
sh scripts/public-entry-smoke.sh ||
  die '公网入口 smoke 失败：上面列出的入口不可用。看 docker compose ps 与 caddy、web 的日志。'

say '==> 校验线上 buildSha'
served=$(curl -sS --max-time 10 https://shikakucheck.com/version 2>/dev/null |
  grep -o '"buildSha":"[^"]*"' | cut -d'"' -f4)
[ "$served" = "$head_sha" ] ||
  die "线上 buildSha=${served:-<空>} 与 HEAD=$head_sha 不一致：镜像没换成功或 /version 读不到。"
say "    buildSha=$served"

say "==> 发布完成：$head_sha"
