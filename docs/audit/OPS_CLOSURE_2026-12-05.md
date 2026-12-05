# 数据时效与运维闭环（T08 / T12 / T15）2026-12-05

- 对象：第三轮审计报告第 11、13 章的数据质量与运维闭环项
- 证据来源：生产 VPS `root@47.79.87.163` 只读检查；本机对 `var/data-sync/production`（2026-11-30 导出）的只读回放
- 边界：没有修改生产数据库、容器、Crontab 或部署文件；本轮只新增监控代码与文档。生产新字段的“首份日报”要等下一轮发布后才产生。

## 1. 生产安装现状（已确认）

### 1.1 Crontab 原文（2026-12-05 读取）

```text
15 4 * * * docker compose -f /opt/jpqm/deploy/docker-compose.prod.yml exec -T db pg_dump -U qualification_prod -Fc qualification_media > /var/backups/jpqm-$(date +\%F).dump && find /var/backups -name "jpqm-*.dump" -mtime +14 -delete
*/5 * * * * cd /opt/jpqm && PUBLIC_READY_URL=https://shikakucheck.com/ sh scripts/readiness-cron.sh
17 9 * * * cd /opt/jpqm && sh scripts/ops-daily-cron.sh
47 9 * * 0 cd /opt/jpqm && sh scripts/prune-var.sh --apply
```

结论：

- 日检已按 `17 9 * * *` 每天 09:17（服务器本地时区）执行。
- `/ready` 独立告警已按 `*/5 * * * *` 每 5 分钟执行，并带 `PUBLIC_READY_URL=https://shikakucheck.com/`。
- 备份与 `var/` 清理已安装，与本任务不冲突。

### 1.2 首份与最近日报

生产 `var/ops-reports/` 中最早的文件是 `2026-11-25.json` / `.md`，最近三份为 `2026-12-03`、`2026-12-04`、`2026-12-05`，说明 cron 日检持续在跑。

2026-12-05 09:17 的生产日报（`2026-12-05.json`）实测：

| 字段                           | 值                                                             |
| ------------------------------ | -------------------------------------------------------------- |
| `checkedAt`                    | `2026-12-05T01:17:04.125Z`                                     |
| `overallStatus`                | `ok`                                                           |
| `hasCritical`                  | `false`                                                        |
| `summary.sources`              | 137                                                            |
| `summary.critical` / `warning` | 0 / 137                                                        |
| `summary.dueFacts`             | 0                                                              |
| `summary.dueSources`           | 31                                                             |
| `summary.pendingReview`        | 0                                                              |
| `summary.factsBelowBaseline`   | 0                                                              |
| `summary.coverageGap`          | 27                                                             |
| `todayActions`                 | 1 条 `patrol_registry_stale`：巡检清单比数据库旧，缺 27 个来源 |

这条 `patrol_registry_stale` 与下节的 `sync_delay` 指向同一个事实：生产数据库在更新，但生产侧巡检产物不是每天同步。

### 1.3 采集链仍在生产之外（确认）

- 生产 `/opt/jpqm/var` 只有 `patrol`、`ops-reports`、`readiness`、`notifications`、`official-snapshots` 等目录，没有 `data-sync` 目录。
- 生产巡检产物时间为 `2026-11-30 09:43:32 +0800`（`registry.json`）与 `2026-11-30T01:43:12Z`（`patrol-report.json` 的 `finished_at`）。
- 因此本任务不把采集链搬进生产：继续“本机采集 + `patrol:sync` 推送 registry/report + 生产侧只读监控”。

## 2. 新增的时效监控（T08 / T15）

### 2.1 代码与阈值

`scripts/ops-daily-lib.mjs` 新增：

- `computeSyncDelay`：取 `patrol-report.json.finished_at` 与 `registry.json` 的 mtime 中较旧者，与当前时间比较。
- `buildFreshness`：把 `sync_delay` 与可选的 `var/data-sync/production/manifest.json.generatedAt` 合并成一个时效块。
- `computePendingAge`：按 `candidate_facts.created_at` 计算最旧待审候选的年龄。
- `computeApprovedToPublicLag`：`reviews.created_at`（批准）到 `change_events.created_at`（首次公开）的时延，输出样本数、中位和最大值。

阈值写在 `config/source-ops.json`：

| 指标                        | warning | critical |
| --------------------------- | ------- | -------- |
| `sync_delay`                | 48 小时 | 168 小时 |
| 数据同步包 manifest         | 72 小时 | 168 小时 |
| 待审最旧候选                | 3 天    | 7 天     |
| 批准 → 公开时延（按最大值） | 24 小时 | 72 小时  |

来源连续失败沿用原阈值：连续失败 ≥3、`blocked`、404/410 单次为 critical；1–2 次失败、来源 >7 天无成功检查为 warning。

### 2.2 输出与告警判据

`scripts/ops-daily-report.mjs` 现在在原有 JSON/MD 之外增加：

- `freshness.syncDelay`、`freshness.dataSyncManifest`
- `pendingAge`
- `approvedToPublicLag`
- `summary.syncDelayHours`、`summary.syncDelayLevel`、`summary.pendingOldestAgeDays`、`summary.approvedToPublicLagMaxHours` 等
- `todayActions` 新 kind：`sync_delay`、`data_sync_manifest_stale`、`pending_review_overdue`、`approved_to_public_lag`

告警判据：

- `sync_delay` ≥168h、manifest ≥168h、待审最旧 ≥7 天、批准→公开最大值 ≥72h：进入 `todayActions` 且 `hasCritical=true`，`ops-daily-cron.sh` 发 `daemon.err` + 飞书。
- 上述指标的 warning 档也进入 `todayActions`（`severity: warning`），但不翻转 `hasCritical`；每天仍会被记录在归档报告里。
- 缺失文件（如生产没有 data-sync manifest）记为 `not_run/info`，不会伪装成“新鲜”。

### 2.3 生产当前值（按 12-05 09:17 日报时点计算）

| 指标                        | 实测                                                               | 判定                                         |
| --------------------------- | ------------------------------------------------------------------ | -------------------------------------------- |
| `patrol-report.finished_at` | 2026-11-30T01:43:12Z                                               | —                                            |
| `sync_delay`                | 约 119.6 小时（4 天 23 小时 34 分）                                | **warning**（48h < 119.6h < 168h）           |
| 数据同步包 manifest         | 生产无 `var/data-sync`，`not_run/info`                             | 不适用                                       |
| `pendingReview`             | 0（`candidate_facts.status='pending_review' AND synthetic=false`） | info                                         |
| `approvedToPublicLag`       | 生产只读 SQL：1307 个样本，中位 0.0h，最大 9.0h                    | info（<24h）                                 |
| 来源连续失败                | 137 个来源全部 warning；`dueSources` 31                            | 需排查（多数为 source_checks 覆盖/时间问题） |

`sync_delay ≈ 119.6h` 说明：**巡检本机在 11-30 之后没有把新产物同步到生产，或同步了但没有更新 registry/report。** 这是本轮最明确的运维闭环缺口，应在本机重新巡检并执行 `patrol:sync` 后复查。

## 3. `/ready` 独立告警（T12）

### 3.1 生产已确认

```text
*/5 * * * * cd /opt/jpqm && PUBLIC_READY_URL=https://shikakucheck.com/ sh scripts/readiness-cron.sh
```

生产状态文件 `/opt/jpqm/var/readiness/last-status`：

```text
ready
0
```

生产 syslog 中的真实记录（节选）：

```text
Nov 26 15:25:08 ... jpqm-readiness: status=unreachable message=public entry https://shikakucheck.com/ no answer within 5000ms reason=timeout
Nov 26 15:30:05 ... jpqm-readiness: recovered: status=ready after 1 checks
Nov 30 21:10:08 ... jpqm-readiness: status=unreachable message=public entry https://shikakucheck.com/ no answer within 5000ms reason=timeout
Nov 30 21:20:02 ... jpqm-readiness: recovered: status=ready after 3 checks
```

这证明：公网入口超时时，脚本会按状态机发出首次告警，并在恢复时发出 notice；数据库/数据面故障走同一状态机。

### 3.2 本机模拟“数据库不可用 → 首次告警 → 心跳 → 恢复”

用假 `docker` 依次返回 3 次 `{"status":"error","database":"error"}`、第 4 次 `{"status":"ready","database":"ok"}`，执行真实的 `scripts/readiness-cron.sh`（`ALERT_AFTER=2`、`HEARTBEAT_EVERY=1`、`READINESS_NOTIFY=0`）：

```text
run 1 exit=0   # 第 1 次失败，未到 ALERT_AFTER，静默
run 2 exit=0   # 第 2 次失败，首次告警
run 3 exit=0   # 第 3 次失败，心跳
run 4 exit=0   # 恢复
```

syslog stub 实际收到的三行：

```text
-t jpqm-readiness -p daemon.err -- status=error message=connect ECONNREFUSED 127.0.0.1:5432
-t jpqm-readiness -p daemon.warning -- still status=error message=connect ECONNREFUSED 127.0.0.1:5432 for 3 checks
-t jpqm-readiness -p daemon.notice -- recovered: status=ready after 3 checks
```

状态文件最终为 `ready / 0`。模拟产物在 `var/t12-readiness-sim/`（临时证据，不入库）。

### 3.3 发布后清单（待并入 docs/runbook.md）

```text
## 发布后检查：/ready 独立告警
1. crontab -l | grep readiness-cron
   应存在：*/5 * * * * cd /opt/jpqm && PUBLIC_READY_URL=https://shikakucheck.com/ sh scripts/readiness-cron.sh
2. cat /opt/jpqm/var/readiness/last-status
   正常为两行：ready / 0
3. journalctl -t jpqm-readiness -n 20
   稳态为空是设计；有故障/恢复时应各有一条。
4. 发布后手动验证公网入口：
   cd /opt/jpqm && docker compose -f deploy/docker-compose.prod.yml exec -T api \
     node scripts/check-readiness.mjs --public-url=https://shikakucheck.com/ --json
   要求 status=ready，public.state=ok；失败时记录 status/reason/code。
5. 不把 /ready 接进 compose healthcheck，也不替换现有 /health；依赖链保持
   db -> api(/health) -> web -> caddy。
```

## 4. 需要并入 docs/runbook.md 的日检段落（原文）

```text
### 数据时效（2026-12-05 起）

ops:daily 现在还输出四项时效指标，阈值在 config/source-ops.json：

| 指标 | 来源 | warning | critical |
| --- | --- | --- | --- |
| sync_delay | var/patrol/patrol-report.json 的 finished_at 与 registry.json mtime 中较旧者 | 48h | 168h |
| 数据同步包 | var/data-sync/production/manifest.json 的 generatedAt | 72h | 168h |
| 待审最旧候选 | candidate_facts.created_at | 3d | 7d |
| 批准→公开 | reviews.created_at → change_events.created_at | 24h（按最大值） | 72h（按最大值） |

- sync_delay / 待审超期 / 批准→公开达到 critical 时，日报的 hasCritical=true，cron 发 daemon.err + 飞书。
- warning 档只进入「今日需处理」并在摘要中标注，不翻转 hasCritical。
- 生产没有 data-sync 包时，该项显示 not_run/info，不代表新鲜。
- 环境变量 PATROL_REPORT、DATA_SYNC_MANIFEST 可覆盖默认路径；默认值分别是
  var/patrol/patrol-report.json 与 var/data-sync/production/manifest.json。
```

## 5. 待补证据与阻塞

| 项                         | 状态              | 说明                                                                     |
| -------------------------- | ----------------- | ------------------------------------------------------------------------ |
| 新字段的生产首份日报       | 待发布            | 代码在仓库，生产 cron 下一轮才会带新字段；需先发布再取 `2026-12-0x.json` |
| 生产 `approvedToPublicLag` | 已用只读 SQL 确认 | 新代码发布后由日报自动输出，当前机制已覆盖同一口径                       |
| 生产 `dataSyncManifest`    | 不适用            | 生产不接收完整 data-sync 包，按设计为 `not_run/info`                     |
| 巡检/同步恢复              | 待执行            | `sync_delay≈119.6h`，需本机重跑巡检并 `patrol:sync`；本轮未改生产数据    |
| 生产 `dueSources=31`       | 待排查            | 137 个来源全部 warning，需确认 source_checks 覆盖与时间口径              |
