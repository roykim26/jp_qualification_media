#!/bin/sh
# 部署后公网入口 smoke（在宿主机 /opt/jpqm 下执行）：
#
#   sh scripts/public-entry-smoke.sh
#
# 覆盖 deploy-caddy-1 上全部公开 vhost。为什么逐个域名查而不是只看首页：
# 某个 site block 从 Caddyfile 里消失时，Caddy 对该 SNI 没有配置，TLS 握手
# 直接回 internal error alert，curl 退出码 35，用户侧是 ERR_SSL_PROTOCOL_ERROR。
# 进程、容器、证书都还在，只有该域名打不开——2026-12-08 的故障就是这样发生的
# （waystoneai.online 与 game.waystoneai.online 同时中招）。
#
# 退出码：0 全部通过；1 有任一入口失败。

set -u

fail=0

check_status() {
  host=$1
  path=$2
  want=$3
  url="https://${host}${path}"
  code=$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "$url" 2>&1)
  rc=$?
  if [ "$rc" -ne 0 ]; then
    echo "FAIL  $url  curl exit=$rc  $code"
    fail=1
  elif [ "$code" != "$want" ]; then
    echo "FAIL  $url  http=$code  (want $want)"
    fail=1
  else
    echo "ok    $url  http=$code"
  fi
}

check_redirect() {
  url=$1
  target=$2
  out=$(curl -sS --max-time 10 -o /dev/null -w '%{http_code} %{redirect_url}' "$url" 2>&1)
  rc=$?
  if [ "$rc" -ne 0 ]; then
    echo "FAIL  $url  curl exit=$rc  $out"
    fail=1
  else
    code=${out%% *}
    location=${out#* }
    if { [ "$code" = "301" ] || [ "$code" = "308" ]; } && [ "$location" = "$target" ]; then
      echo "ok    $url  $out"
    else
      echo "FAIL  $url  $out  (want 301/308 to $target)"
      fail=1
    fi
  fi
}

echo 'public entry smoke:'
check_status shikakucheck.com / 200
check_status blog.waystoneai.online / 200
check_status waystoneai.online / 200
check_status waystoneai.online /api/health 200
check_status game.waystoneai.online / 200
# 查 https 而不是 http：www 的 http→https 是 Cloudflare 边缘做的，Location 仍指向
# www 自己；真正的 apex 跳转发生在 Caddy 这一层。
check_redirect https://www.waystoneai.online/ https://waystoneai.online/

if [ "$fail" -ne 0 ]; then
  echo 'public entry smoke FAILED'
  exit 1
fi
echo 'public entry smoke passed'
