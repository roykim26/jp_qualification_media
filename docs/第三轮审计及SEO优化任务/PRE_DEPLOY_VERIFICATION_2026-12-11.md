# 部署前手工验证记录（R4-02 / R4-04）— 2026-12-11

**结论先说**：`GET /api/v1/updates` 的 `pagination.latestConfirmedAt` 在真 postgres 上跑通了 approve / 无 reviews / 只有待审候选 / 之后又有一条 approve 四个边界；**同时抓到一个真缺陷**：合成（synthetic）候选的审阅时间会把首页「最終データ更新」推到未确认过的日期（+5 天）。已修（`readLatestConfirmedAt` 加 `c.status='approved' AND c.synthetic=false`），并补了只在有数据库时执行的回归测试。

## 环境

- 生产未部署本次改动（`.github/workflows/` 只有 `release-gate.yml`，没有自动部署），因此验证对象是 **main 分支代码 + 一次性 postgres**，不是线上实例。
- `docker run postgres:16-alpine`，端口 55432，库 `qualification_media`；`pnpm db:migrate`（0047–0054 全部 Applied）、`pnpm db:seed`（22 个资格、139 条来源）。
- 夹具（SQL 直插，均带固定 id，验证后已随容器丢弃）：快照 1 条、候选 3 条（approved / pending_review / synthetic）、revision 3 条、facts 2 条、reviews 若干。
- 进程：API `apps` 侧 `services/api/src/server.ts`（:3101）、web `apps/web/src/server.ts`（:3102，`UI_V2_PAGE=all`、`API_BASE_URL=http://127.0.0.1:3101`）。

## 探针与结果

| #   | 动作                                                            | 期望                               | 实测                                                                                                                   |
| --- | --------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1   | approved 候选 + 审阅 2026-11-01，pending 候选 + 审阅 2026-12-10 | 只算 2026-11-01                    | `latestConfirmedAt=2026-11-01T00:00:00.000Z` ✓                                                                         |
| 2   | `DELETE FROM reviews`                                           | 空，不伪造                         | `null`；首页两处显示 `未確認` ✓                                                                                        |
| 3   | 只给 pending 候选插审阅                                         | 仍为空                             | `null` ✓                                                                                                               |
| 4   | 给 approved 候选再加一条 2026-12-05 审阅                        | 取最大                             | `2026-12-05T00:00:00.000Z` ✓                                                                                           |
| 5   | 把 approved revision 改回 pending                               | 无确认 → 空                        | `null` ✓                                                                                                               |
| 6   | 首页端到端（`/?cb=…` 绕开 htmlCache）                           | 显示真实确认日                     | `最終データ更新 <b>2026年12月5日</b>`（trust strip 与 banner 两处一致）✓                                               |
| 7   | 目录页 `?field=law` / `?field=nope` / `?utm_source=x`           | 过滤生效、无效值不降级、utm 不降级 | 48 行 → 28 行且 `<option value="law" selected>`；`?field=nope` 48 行且无 robots 标签；`?utm_source=x` 无 robots 标签 ✓ |

> 探针 6 第一次读到的仍是旧日期：web 有 `htmlCache`（path+query 维度的 HTML 缓存），不是渲染错误；换一个带随机 `?cb=` 的 URL 后取到新值。这条以后验「页面是否反映新数据」时必须绕开。

## 抓到的缺陷（探针 8）

插入一条 **synthetic 候选**（approved revision + 审阅 `2026-12-10`）后：

- 修复前：API 返回 `2026-12-10T00:00:00.000Z`，首页显示 `最終データ更新 <b>2026年12月10日</b>` —— 但那天没有任何真实数据被确认，正好违反 R4-04 要修的「假新鲜」。
- 根因：`readLatestConfirmedAt()` 只过滤 `fact_revisions.status='approved'`，没过滤 `candidate_facts.status` 与 `synthetic`；`public-sources.ts` 的「最終確認」是带 `c.status='approved' AND c.synthetic=false` 的，两处口径不一致。
- 修复：`services/api/src/public-updates.ts` 的 SQL 补这两个条件，并写注释指向 `public-sources.ts`。
- 修复后：同一夹具下 API 回到 `2026-12-05T00:00:00.000Z`，首页显示 `2026年12月5日`。

## 回归测试

`tests/api-latest-confirmed.test.ts`（沿用 `api-readiness.test.ts` 的可达性约定：`SPRINT3B_TEST_DATABASE_URL`，默认 `127.0.0.1:55432`；无库则跳过而不是伪造结果）：

- 有库（本次一次性 postgres）：3 passed。
- 负控（把修复 `git stash` 掉再跑）：**2 failed**，报 `expected '2036-01-01T00:00:00.000Z' to be '2035-01-01T00:00:00.000Z'` —— 证明这条测试真的能红，不是空绿。
- 全量 `npx vitest run tests`：793 例、785 通过，8 个失败中 7 个是既有的 spawn 类（`notify-feishu`/`ops-daily-cron`/`prune-var`/`readiness-cron`），第 8 个是本文件「无库时」用例，已改为「可以抛连接错误，但绝不返回伪造日期」。

## 仍未覆盖

- CI 仍然没有「打 `/api/v1/updates`」的用例：新增的测试是 **opt-in**（需要 `SPRINT3B_TEST_DATABASE_URL`），`release:check` 不会自动跑它。要在 CI 里覆盖，需要在 `release-gate.yml` 的「Run the same release gate used locally」之后加一步 `SPRINT3B_TEST_DATABASE_URL=$DATABASE_URL pnpm vitest run tests/api-latest-confirmed.test.ts`。
- 部署后仍需在真实实例上 `curl /api/v1/updates?limit=1` 复核一次（生产数据才有意义）。

## 生产部署与部署后复核（同日完成）

- 部署：`cd /opt/jpqm && sh scripts/deploy-prod.sh`，脚本自行 `git pull --ff-only` 到 `eb504fa`、重建镜像、等 db/api/web/admin 健康、`caddy reload`、公网入口 smoke 6/6、校验 `/version` 的 `buildSha`，最后打印 `发布完成：eb504fa8b9363eac5e97beb5a33f458c7ca5ff1b`。
- 部署前快照（回滚点）：VPS HEAD `2dc0ac3`，web=`sha256:aa0314a3…`、api=`sha256:23a8b440…`，五个容器均 healthy；根盘 21G 可用、build cache 3.3G（未触发 2026-12-09 的写满事故）。
- 部署后复核（全部只读）：
  - `/version` = `eb504fa…`、`uiV2Page=all`、`v2All=true`。
  - 容器内 `GET http://api:4100/api/v1/updates?limit=1` → `latestConfirmedAt=2026-12-10T11:24:45.482Z`；首页「最終データ更新 <b>2026年12月10日</b>」与之一致。
  - 生产 `candidate_facts` 中 `synthetic=true` 为 **0 条**，所以本次 synthetic 过滤在线上是「同值、无行为变化」，属预期：生产没有合成候选，修复防的是夹具/测试数据被误产出的情形。
  - `/shikaku/?field=law` → 2 行且 `<option value="law" selected>`；`?field=nope` → 22 行、无 robots 标签；`?utm_source=x` → 22 行、无 robots 标签。
  - `prod_v2_smoke.py --http-only` 27/27、`prod-seo-check.mjs` 9/9、公网入口 smoke 6/6。
- 注意：公开域名**没有**把 API 暴露到 `/api/v1/*`（`shikakucheck.com` 与 `waystoneai.online` 都 404，只有 `waystoneai.online/api/health` 是另一个服务的健康端点），所以 API 侧复核必须在 VPS 的容器网络内做（`docker compose exec -T web node -e ...`）。
