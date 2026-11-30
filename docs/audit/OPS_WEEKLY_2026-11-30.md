# 运营周检 2026-11-30（承接 2026-11-25 巡检改造）

## 0. 结论摘要

| 项                        | 结果                                                                             | 判定   |
| ------------------------- | -------------------------------------------------------------------------------- | ------ |
| 本机巡检抓取              | run `patrol-20261130T013328Z`，121 条，exit 0                                    | 正常   |
| 巡检结果                  | changed 70 / unchanged 49 / 2 条历史残留失败（见 §1.1）                          | 正常   |
| `patrol:sync`             | 119 条、failed 0，三文件已同步生产                                               | 正常   |
| 生产日检                  | `overallStatus: ok`、`hasCritical: false`                                        | 正常   |
| `dueFacts`                | **0**（11-25 为 29，已全部复核落账）                                             | 正常   |
| `dueSources`              | **0**（口径修正后不再误报）                                                      | 正常   |
| `sourcesBehindOnSnapshot` | 0                                                                                | 正常   |
| `coverageGap`             | status ok，`captureOnly 9`，`missingFromDatabase` 57 条（全是未发布资格，见 §4） | 需关注 |
| 当前日志                  | `access.log` 4,496,523 B（阈值 10,485,760），归档 1 个                           | 正常   |
| `roll_keep 5`             | 仍只有 1 个归档，**策略尚未被验证**                                              | 待验证 |

## 1. 巡检抓取（本机）

命令：`python -m collector.patrol_sources`（`PATROL_LIVE_AUTHORIZED=1`、`PYTHONIOENCODING=utf-8`、`PYTHONPATH` 含 collector/parser），09:33 起跑、约 10 分钟结束，exit 0。

- `run_id`：`patrol-20261130T013328Z`
- 来源数：121（11-25 为 61；4 天内新增 chintai-kanrishi、kanri-gyomu-shuninsha、mansion-kanrishi、kaigo-fukushishi、kashikin-shuninsha、business-law-kentei、hisho-kentei、tsukanshi、information-security-management、information-security-specialist 等资格的官方源）
- 状态：`changed 70`、`unchanged 49`、`failed 2`
- `candidate_ingest: not_run`、`database_write: not_run`（按设计只抓不写）

### 1.1 两条 failed 是历史残留，不是本次新增

| source_id                       | 错误                                             |
| ------------------------------- | ------------------------------------------------ |
| `capture-only:fp:kinzai-fp-faq` | `host is not allowlisted: products.kinzai.or.jp` |
| `source:fp:kinzai-schedule`     | `host is not allowlisted: products.kinzai.or.jp` |

两条都来自 2026-11-11 的旧报告，因 `merge_patrol_results` 保留失效条目而出现在本次结果里；合并后的 registry 已不含它们，所以 `patrol:sync` 报 119 条、failed 0。`source:fp:kinzai-schedule` 是旧 URL（`www.kinzai.or.jp/ginou/fp/nittei-fp`）301 到 `products.kinzai.or.jp` 后不在 allowlist，已被 `source:fp:kinzai-schedule-2026` 取代——建议在注册表里删掉旧的这条，避免每次巡检都留下 1 条噪音。

## 2. 产物同步

`node scripts/patrol-sync.mjs` → `root@47.79.87.163:/opt/jpqm/var/patrol/`：`patrol-report.json`、`registry.json`、`cache.json` 三文件 09:43 落盘（07-30 KB 级）。生产日检读到的就是这份 registry（119 条）。

## 3. 生产日检

命令：`docker compose -f deploy/docker-compose.prod.yml run --rm -T -v /opt/jpqm/var:/app/var api node scripts/ops-daily-report.mjs`，报告写 `var/ops-reports/2026-11-30.{json,md}`（09:43）。

- `overallStatus: ok`、`hasCritical: false`、`todayActions: []`
- 来源 54：critical 0、warning 1（`source:it-passport:youkou-pdf`，`source_behind` 且 `lastCheckedAt: null`）
- `dueFacts 0`、`dueSources 0`、`pendingReview 0`、`factsBelowBaseline 0`
- `staleness.summary`：`approvedFacts 1815`、`historicalSkipped 1541`、`checked 274`、`dueFacts 0`、`sourcesBehindOnSnapshot 0`
- `factsVsBaseline`：六资格全 `delta 0`（bookkeeping 1646、fp 99、fundamental-it 28、takken 14、gyoseishoshi 15、it-passport 13）
- 通知渠道：`status ok`，最后一次投递 `2026-11-26T07:30:05Z`（`ageDays 3`，阈值 14 天）

**11-25 的 29 条到期事实已全部清零**（26 条机验 + 3 条人工确认，证据见 `docs/audit/REVERIFICATION_2026-11-25.md`），`dueSources` 也因口径改为 `source_checks.checked_at` 后归零。

## 4. 覆盖缺口：57 条 `missingFromDatabase` 是「未发布」而非采集失败

`coverageGap.status` 仍是 `ok`，但 `missingFromDatabase` 列了 57 条：kashikin-shuninsha 14、chintai-kanrishi 5、kanri-gyomu-shuninsha 5、mansion-kanrishi 5、kaigo-fukushishi 5、information-security-management 6、hisho-kentei 2、business-law-kentei 4、tsukanshi 3、information-security-specialist 7。

原因：这些资格已进入代码与 registry（`3317c96 fix(gate): honor only-when-published coverage`），但尚未 `publish`，门禁按「只在发布后才要求入库」放行，所以 status 是 ok。**一旦发布这些资格，必须先 seed `sources` 表，否则 `missingFromDatabase` 会让覆盖门禁转红**。这是发布清单里缺的一步，建议写成检查项。

## 5. 日志与轮转

| 文件                                         | 大小        | 备注                                                            |
| -------------------------------------------- | ----------- | --------------------------------------------------------------- |
| `access.log`                                 | 4,496,523 B | 22:01 轮转后重新写入，约 43 KB/h，预计 12-05/06 再次触发 10 MiB |
| `access-2026-11-25T14-01-06.338-size.log.gz` | 707,632 B   | 11-25 22:01 轮转产物（8,369 行，gzip 校验通过）                 |
| `blog-access.log`                            | 600,740 B   | **自 11-23 13:42 起零增长（7 天）**                             |
| `game-access.log`                            | 1,569,060 B | 新增（`game.waystoneai.online`，其它项目）                      |
| `waystone-access.log`                        | 6,285,129 B | 新增（`waystoneai.online`，其它项目）                           |

- `roll_keep 5` 仍无法验证：目前只有 1 个归档，要等第 6 次轮转才会淘汰最旧。按当前写入速度下一次约 12-05/06，第二次再往后 5–6 天——真正验证保留策略要等 12 月中。
- `blog-access.log` 停滞是独立 nginx（`blog` 容器）的问题，与本项目 Caddy 无关，至今未排查。

## 6. 生产状态与偏差

- `git log`：`3317c96 fix(gate): honor only-when-published coverage and close IT Passport FAQ gaps`（工作区**不干净**）
- 容器：`deploy-{caddy,web,admin,api}` Up 38h（web/admin/api healthy）、`deploy-db` Up 2 周（healthy）、`blog` Up 8 天，另有 `waystone`（3 天）、`bq-or-bust`（36h，healthy）两个独立项目容器
- 端点：`/` 200、`/pass-rate/` 200、`/updates/` 200、`/admin/` 401（未带 Basic，符合预期）、`/sitemap.xml` 200
- 磁盘：40G 用 20G（53%，11-25 为 35%，增长来自其它项目）
- **偏差一**：`deploy/caddy/Caddyfile` 有未提交改动（+62 行），内容为追加 `waystoneai.online`、`www.waystoneai.online`（301）、`game.waystoneai.online` 三个 vhost，注释明确写「追加到 `/opt/jpqm/deploy/caddy/Caddyfile` 末尾」。这些属于**另一个项目**，却落在本仓库的部署文件里且直接改在生产机上。
- **偏差二**：`deploy/caddy/Caddyfile.bak-20261127`（3,348 B，11-27 21:30）是 11-25 清理过的那类冗余备份文件，又出现了一个。
- **偏差三**：本地仓库 `main` 领先 `origin/main` 11 个提交（10 个 d1/d2/d3 资格开发提交 + 本轮周检报告），尚未推送。这 10 个提交不是本轮产生的，按「不擅自改变远端历史」原则没有推，需要对应负责人确认后自行 push。

## 7. 待办与建议

| 优先级 | 事项                                                                                                                           | 为什么                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| P1     | 决定 waystone/game 三个 vhost 归谁：写进本项目仓库并提交，还是拆到独立 Caddy 配置/`import` 文件                                | 现在生产 Caddyfile 与仓库不一致，下一次 `git pull` 只要仓库改了 Caddyfile 就会冲突，回滚也无法还原线上真实配置 |
| P1     | 把 `deploy/caddy/Caddyfile.bak-20261127` 备份到 `/root/` 后删掉                                                                | 与 11-25 清理同类；放在部署目录会再次造成 `git status` 脏                                                      |
| P2     | 发布 10 个新资格前，先 seed `sources` 表（57 条），并把「seed sources」写进发布检查单                                          | 否则发布即触发覆盖门禁红                                                                                       |
| P2     | 处理 `source:it-passport:youkou-pdf`：与 `source:fundamental-it:youkou-pdf` 同 URL 重复，且从未被巡检（`lastCheckedAt: null`） | 周检固定 1 条 warning 噪音；要么删源，要么让它进巡检                                                           |
| P2     | 删除旧源 `source:fp:kinzai-schedule`（已被 2026 版取代）                                                                       | 每次巡检留 1 条 allowlist 失败噪音                                                                             |
| P3     | 排查 `blog-access.log` 七天不增长                                                                                              | 独立 nginx 的日志配置/挂载问题，不修就永远看不到 blog 流量                                                     |

## 8. 本轮边界

本轮只做只读检查 + 本机巡检抓取 + 同步 3 个 JSON 到 `var/patrol/`，**没有**改数据库、没有改生产配置、没有动 Caddyfile、没有删除任何文件、没有重启容器。`dueFacts`/`coverageGap` 等数字均来自生产日检的真实输出。
