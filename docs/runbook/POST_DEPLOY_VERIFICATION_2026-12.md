# 部署后验证清单（2026-12 审计整改 · REQ-2026-001）

本清单对应已合并的三笔改动（BUG-001 缓存、DEV-001/SC-03 文案、SC-02 索引窗口）与 SC-09 信任页文案。
**它不需要仓库、不需要 node，只要在部署机上有一份 shell。** 全部命令只读（GET / HEAD），不会写库、不会改数据。

- 目标站：`https://shikakucheck.com`
- 部署方式（既有）：`cd /opt/jpqm && docker compose -f deploy/docker-compose.prod.yml up -d --build`
- 结果请贴回：脚本最后会把所有 `PASS/FAIL` 行汇总成一段，直接复制那段即可。

---

## 0. 先部署，再验证

```bash
cd /opt/jpqm
git log --oneline -1          # 记录部署到哪个 commit
docker compose -f deploy/docker-compose.prod.yml up -d --build
docker compose -f deploy/docker-compose.prod.yml ps
```

部署完成后等 10 秒再跑下面脚本（容器刚起来时健康检查可能还没过）。

---

## 1. 一键脚本（复制整段到服务器执行）

```bash
#!/usr/bin/env bash
# shikakucheck 部署后验证 · 只读
set -u
BASE="https://shikakucheck.com"
TMP="$(mktemp -d)"
PASS=0; FAIL=0
ok(){ PASS=$((PASS+1)); echo "PASS  $1"; }
ng(){ FAIL=$((FAIL+1)); echo "FAIL  $1"; }
head_cc(){ curl -sS -D - -o /dev/null "$1" | tr -d '\r' | awk 'tolower($1)=="cache-control:"{ $1=""; sub(/^ /,""); print }'; }
code(){ curl -sS -o /dev/null -w '%{http_code}' "$1"; }
body(){ curl -sS "$1"; }

echo "== A. BUG-001：HTML 缓存 =="
# A1 200 页面改带 s-maxage；浏览器侧 max-age 仍为 0
CC=$(head_cc "$BASE/shikaku/bookkeeping/pass-rate/")
echo "$CC" | grep -q 's-maxage=60'        && ok "A1 shared-cache window: $CC" || ng "A1 missing s-maxage=60: $CC"
echo "$CC" | grep -q 'max-age=0'          && ok "A2 browser revalidates: $CC"   || ng "A2 missing max-age=0: $CC"

# A3 条件请求：命中 304，且要在 300ms 内（修复前约 900–1100ms，因为要先渲染）
ET=$(curl -sS -D - -o /dev/null "$BASE/shikaku/bookkeeping/pass-rate/" | tr -d '\r' | awk 'tolower($1)=="etag:"{ $1=""; sub(/^ /,""); print }')
if [ -n "$ET" ]; then
  read -r ST TT <<<"$(curl -sS -o /dev/null -w '%{http_code} %{time_total}' -H "If-None-Match: $ET" "$BASE/shikaku/bookkeeping/pass-rate/")"
  [ "$ST" = "304" ] && ok "A3 304 with ETag in ${TT}s" || ng "A3 expected 304, got $ST (${TT}s)"
  awk -v t="$TT" 'BEGIN{exit !(t<0.3)}' && ok "A4 revalidation under 300ms ($TT)" || ng "A4 revalidation slow ($TT s, was ~0.9–1.1s before)"
else
  ng "A3 no ETag header on pass-rate"
fi

# A5 ?history=all：单次请求必须完整、noindex、含 5 张表
curl -sS --compressed "$BASE/shikaku/bookkeeping/pass-rate/?history=all" -o "$TMP/all.html"
[ "$(wc -c <"$TMP/all.html")" -gt 1200000 ] && ok "A5 history=all size $(wc -c <"$TMP/all.html") bytes" || ng "A5 history=all too small: $(wc -c <"$TMP/all.html")"
tail -c 32 "$TMP/all.html" | grep -qi '</html>' && ok "A6 history=all closes </html>" || ng "A6 history=all truncated"
grep -qi 'noindex' "$TMP/all.html" && ok "A7 history=all stays noindex" || ng "A7 history=all not noindex"
grep -q '受験者数・合格者数・合格率の年次推移' "$TMP/all.html" && ok "A8 history tables rendered" || ng "A8 history table heading missing"

# A9 8 并发同一 URL：8/8 完整、总耗时应远低于修复前的 11s
seq 1 8 | xargs -P 8 -I{} sh -c 'curl -sS -o /dev/null -w "%{http_code} %{time_total}\n" "https://shikakucheck.com/shikaku/bookkeeping/pass-rate/?history=all"' > "$TMP/conc.txt"
BAD=$(awk '$1!="200"' "$TMP/conc.txt" | wc -l)
[ "$BAD" -eq 0 ] && ok "A9 8/8 concurrent 200" || ng "A9 concurrent failures: $(tr '\n' ';' <"$TMP/conc.txt")"
MAXT=$(awk 'BEGIN{m=0}{if($2>m)m=$2}END{print m}' "$TMP/conc.txt")
awk -v t="$MAXT" 'BEGIN{exit !(t<5)}' && ok "A10 slowest concurrent request ${MAXT}s (<5s)" || ng "A10 slowest concurrent ${MAXT}s (>=5s, was ~10–11s)"

# A11 错误页不能被共享缓存（503 分支：用一个不存在的 slug 触发不到 503，改用 404 的 no-store 证明分支一致）
CC404=$(head_cc "$BASE/shikaku/no-such-qualification/")
echo "$CC404" | grep -qi 'no-store' && ok "A11 404 no-store: $CC404" || ng "A11 404 cacheable: $CC404"

# A12 并发打 ?history=all 期间，普通页面不许 502
( seq 1 8 | xargs -P 8 -I{} curl -sS -o /dev/null "$BASE/shikaku/bookkeeping/pass-rate/?history=all" ; ) &
BG=$!
sleep 1
C1=$(code "$BASE/shikaku/takken/")
C2=$(code "$BASE/shikaku/")
wait $BG
[ "$C1" = "200" ] && [ "$C2" = "200" ] && ok "A12 default pages 200 during load ($C1/$C2)" || ng "A12 default pages failed under load ($C1/$C2)"

echo "== B. DEV-001 / SC-03：无统计页不再承诺统计 =="
# 9 个可索引的无统计页：title 应为「合格基準」且描述不含四字段承诺
for slug in gyoseishoshi it-passport fp electrician-second health-supervisor-first kikenbutsu-otsu-4 doboku-2 kenchiku-2 hoikushi; do
  H=$(body "$BASE/shikaku/$slug/pass-rate/")
  T=$(printf '%s' "$H" | grep -o '<title>[^<]*</title>' | head -1)
  printf '%s' "$T" | grep -q '合格基準' && ok "B1 $slug title has 合格基準" || ng "B1 $slug title: $T"
  printf '%s' "$H" | grep -q '合格率、申込者数、受験者数、合格者数' && ng "B2 $slug still promises four statistics" || ok "B2 $slug no statistics promise"
  printf '%s' "$H" | grep -q '受験者数・合格者数などの統計は、公式発表が確認できた年度のみ掲載します' && ok "B3 $slug explains the absence" || ng "B3 $slug missing explanation"
  printf '%s' "$H" | grep -q 'noindex' && ng "B4 $slug should stay indexable" || ok "B4 $slug indexable"
done
# 有统计的页必须一字不变：簿記的 title 与表头
H=$(body "$BASE/shikaku/bookkeeping/pass-rate/")
printf '%s' "$H" | grep -q '<title>日商簿記の合格率・合格基準｜公式確認済み｜シカクチェック</title>' && ok "B5 bookkeeping title unchanged" || ng "B5 bookkeeping title changed"
printf '%s' "$H" | grep -q '受験者数・合格者数・合格率の年次推移' && ok "B6 bookkeeping tables unchanged" || ng "B6 bookkeeping tables missing"
# 空态页（宅建）：hero 与空态文案一致，不再自称合格率
H=$(body "$BASE/shikaku/takken/pass-rate/")
printf '%s' "$H" | grep -q '合格率・合格基準：' && ng "B7 takken empty state still says 合格率・合格基準" || ok "B7 takken empty state consistent"
printf '%s' "$H" | grep -q 'aria-current="page">合格率<' && ng "B8 takken subnav still labelled 合格率" || ok "B8 takken subnav relabelled"

echo "== C. SC-02：只索引近 5 年 =="
# C1 sitemap 不再包含 2022 年以前的年度页（bookkeeping 2011..2021 应全部消失）
SM=$(body "$BASE/sitemap.xml")
for y in 2009 2010 2011 2012 2013 2014 2015 2016 2017 2018 2019 2020 2021; do
  printf '%s' "$SM" | grep -q "/shikaku/[a-z0-9-]*/$y/" && ng "C1 sitemap still lists $y annual pages" || ok "C1 sitemap has no $y annual page"
done
for y in 2022 2023 2024 2025 2026; do
  printf '%s' "$SM" | grep -q "/shikaku/[a-z0-9-]*/$y/" && ok "C2 sitemap keeps $y" || ng "C2 sitemap lost $y"
done
# C3 老年度页仍可访问，但 noindex,follow；当年页可索引
H=$(body "$BASE/shikaku/kashikin-shuninsha/2011/")
printf '%s' "$H" | grep -q 'noindex,follow' && ok "C3 2011 page noindex,follow" || ng "C3 2011 page not noindex"
[ "$(code "$BASE/shikaku/kashikin-shuninsha/2011/")" = "200" ] && ok "C4 2011 page still 200" || ng "C4 2011 page not reachable"
H=$(body "$BASE/shikaku/kashikin-shuninsha/2026/")
printf '%s' "$H" | grep -q 'noindex' && ng "C5 2026 page became noindex" || ok "C5 2026 page indexable"

echo "== D. SC-09：编辑与订正政策 =="
H=$(body "$BASE/about/editorial-policy/")
for p in '確認と承認の役割' '出典登録' '承認と公開' \
  '運営者の承認のもとで必要に応じて再取得' \
  '掲載している事実ごとに公式確認日（未確認の場合はその状態）' \
  '同一の担当者が複数工程を兼ねる場合があります' \
  '運営者がこの編集方針に基づいて行います' \
  '運営者情報の開示方針に準じます'; do
  printf '%s' "$H" | grep -q "$p" && ok "D1 editorial-policy has $p" || ng "D1 editorial-policy missing $p"
done
# 旧口径必须消失：不能再承诺日次再取得，也不能虚构「編集責任者」这个角色。
for p in '日次で再取得' '編集責任者'; do
  printf '%s' "$H" | grep -q "$p" && ng "D1 editorial-policy still says $p" || ok "D1 editorial-policy dropped $p"
done
H=$(body "$BASE/about/corrections/")
for p in '受付：メールまたは GitHub Issue で受け取る' '照合：対象ページの事実と' '訂正の記録' '変更前の値をたどれます'; do
  printf '%s' "$H" | grep -q "$p" && ok "D2 corrections has $p" || ng "D2 corrections missing $p"
done
# 页脚本来就全站输出这两条链接，只在页面范围内 grep 会恒过；
# 必须切出 #official-sources 区块再查，才证明来源模块里的内联链接真的存在。
# 页面是单行 HTML，sed 的地址区间按行匹配会整页命中，所以先把 </section> 切开。
sources_block(){ printf '%s' "$1" | sed 's|</section>|</section>\n|g' | sed -n '/id="official-sources"/,/<\/section>/p'; }
H=$(body "$BASE/shikaku/takken/")
MODULE=$(sources_block "$H")
printf '%s' "$MODULE" | grep -q 'href="/about/editorial-policy/"' \
  && ok "D3 overview source module links editorial policy" \
  || ng "D3 overview source module missing editorial link"
printf '%s' "$MODULE" | grep -q 'href="/about/corrections/"' \
  && ok "D3 overview source module links corrections" \
  || ng "D3 overview source module missing corrections link"
# 年度页走 slim 来源模块：只有页脚提供两个链接，模块内不应重复。
H=$(body "$BASE/shikaku/takken/2026/")
MODULE=$(sources_block "$H")
printf '%s' "$MODULE" | grep -q 'href="/about/editorial-policy/"' \
  && ng "D3 annual source module duplicates the inline link" \
  || ok "D3 annual source module stays slim"
# D4 不披露身份：运营者页保持「按需开示」
body "$BASE/about/operator/" | grep -q '開示をご請求ください' && ok "D4 operator page keeps on-request disclosure" || ng "D4 operator page wording changed"

echo
echo "===== SUMMARY ====="
echo "PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL GREEN" || echo "HAS FAILURES"
rm -rf "$TMP"
```

把整段脚本存成 `/tmp/verify-deploy.sh`，`bash /tmp/verify-deploy.sh 2>&1 | tee /tmp/verify-deploy.log`，然后把日志末尾的 `===== SUMMARY =====` 到结尾贴回来即可。

---

## 2. 期望值速查

| 断言                      | 修复前                                       | 部署后期望                                                   |
| ------------------------- | -------------------------------------------- | ------------------------------------------------------------ |
| `Cache-Control`（200 页） | `public, max-age=0, must-revalidate`         | `public, max-age=0, s-maxage=60, stale-while-revalidate=300` |
| 条件请求（304）耗时       | ≈ 0.9–1.1s（先渲染再算 ETag）                | < 300ms（命中缓存直接 304）                                  |
| 8 并发同一 `?history=all` | 10–11s，首轮有截断与 502                     | 8/8 200，最慢 < 5s                                           |
| 错误页 `Cache-Control`    | 与 200 相同的 must-revalidate                | `no-store`                                                   |
| 无统计的合格率页 title    | `…の合格率・合格基準｜…`                     | `…の合格基準｜公式確認済み｜シカクチェック`                  |
| 宅建空态页                | hero「合格基準」+ 正文「合格率・合格基準：」 | 两处一致，子导航标签为「合格基準」                           |
| sitemap                   | 155 条，含 2009–2021 年度页                  | 约 139 条，年度页只剩 2022–2026（及 2027 若有）              |
| 2011 年年度页             | 200、可索引                                  | 200、`noindex,follow`                                        |

---

## 3. 如果失败

- **只有 A4 慢**：说明缓存没生效（可能镜像没重建 / 多副本未共享缓存）。多副本部署时每副本各自 LRU，304 首次仍会渲染一次，属预期；连续两次请求第二次应 < 300ms。
- **A10 超过 5s**：单进程渲染 1.4MB 页面是 CPU 密集的，8 并发仍会排队。记录 `docker stats` 与 `nproc`，这属于 SC-08 的下一步（缩窗口 / 分页），不是本次回归。
- **B5/B6 变了**：说明 SC-03 改了有统计页的分支，应回滚该 commit 而不是改文案。
- **C1 仍列出老年度页**：sitemap 有缓存（Caddy 或 CDN），确认 `Cache-Control` 与部署版本，必要时 `curl -H 'Cache-Control: no-cache'` 复测。
- **D4 失败**：说明有人动了运营者页的措辞，需回到「按需开示」口径。

---

## 4. 回滚

```bash
cd /opt/jpqm && git checkout <上一版 commit> && docker compose -f deploy/docker-compose.prod.yml up -d --build
```

三笔改动都是文案/SEO/缓存层，无 schema 变更、无数据迁移，回滚不需要动数据库。
