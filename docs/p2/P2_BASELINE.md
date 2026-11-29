# P2 / Sprint D 开工基线（D0）

- 记录时间：2026-11-28 20:11（Asia/Shanghai）
- 执行范围：D0 只读盘点。未修改代码、seed、数据库、页面、路由或 sitemap，未采集/导入/发布任何候选资格数据。
- 本文件只记录现状与门禁读数；候选资格研究见 `docs/p2/P2_CANDIDATE_QUALIFICATIONS.md`。

## 1. 结论摘要

1. 本阶段开发基线应是 `origin/main`＝`3317c96`（2026-11-28 20:04 提交）。D0 执行期间 main 从 `dcacc2c` 前进到 `3317c96`（另一窗口/上一轮完成了 IT Passport、FP 缺口闭合与门禁调整），本文件按最新 `3317c96` 记录。
2. 生产部署 SHA 仍为 **`5e709df`**（P0），P1 与之后的数据缺口提交**均未部署**；生产库 6 资格、1811 approved facts、123 snapshots、53 sources。
3. 本机开发库（Docker `jpqm-pg18`）为 1041 approved facts、124 snapshots、54 sources、35 个迁移；**落后于仓库 CI 夹具（1815 facts / 47 snapshots）**，`verify:all` 因簿记回归下限（1646）在本机失败。这是库侧未执行已提交的簿记 776 条入库批次导致，不是代码失败（推断，见 §5.3）。
4. 代码层扩展新资格的主要卡点不是数据库（`qualifications.field/category` 是自由 text、无 CHECK），而是**多处硬编码的 6 个 slug 与固定长度校验**，需要一次性代码改造（§6）。
5. D0 没有需要立即回滚或修复的阻塞项；但进入 D1 前需就「field 枚举、coverage contract 固定 6 个、多级/种别建模」作出决定（§8），这些属于计划要求先报告的数据模型问题。

## 2. 仓库状态

| 项目         | 值                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| 仓库根       | `E:\自建程序\jp_qualification_media`                                                                                                  |
| 当前分支     | `main`                                                                                                                                |
| HEAD         | `3317c96` fix(gate): honor only-when-published coverage and close IT Passport FAQ gaps                                                |
| origin/main  | `3317c96`（`git ls-remote` 现取）                                                                                                     |
| 工作区       | 干净（tracked 无改动）；仅 1 个未跟踪目录 `docs/第二轮审计及迭代开发任务/`（本次计划与交接文档）                                      |
| stash        | `stash@{0}: pre-phase1-wip`（历史遗留，未动）                                                                                         |
| worktree     | 仅主工作树                                                                                                                            |
| 本地其他分支 | `chore/dev-env-file`（`4c471a0`，origin behind 111）、`chore/phase1-baseline`、`fix/footer-column-align`（upstream gone）、`backup/*` |

D0 过程中观察到的基线移动（只记录，不回滚）：

- 开始时 HEAD＝`4c9d205`（ahead 1），工作区显示 12 个 tracked 文件 `M`；
- 随后索引刷新显示这些 `M` 与 HEAD 内容一致（stat-only 差异），同一时刻 HEAD 已变为 `3317c96` 且与 origin/main 齐平；
- 结论：仓库存在并行窗口在推进同一主线。D1 开工前必须重新现取 main。

## 3. 生产环境（只读核对）

| 项目            | 值                                                                                           | 证据                                                                     |
| --------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 部署 SHA        | `5e709df`                                                                                    | 服务器 `/opt/jpqm` `git rev-parse HEAD`；提交时间 2026-11-28 11:36 +0800 |
| 容器            | `deploy-web-1`、`deploy-api-1`、`deploy-db-1`、`deploy-admin-1` healthy；`deploy-caddy-1` Up | `docker compose ps`                                                      |
| qualifications  | 6                                                                                            | 生产库只读 SQL                                                           |
| sources         | 53                                                                                           | 同上                                                                     |
| snapshots       | 123                                                                                          | 同上                                                                     |
| facts approved  | 1811                                                                                         | 同上（另 superseded 3）                                                  |
| candidate_facts | approved 1862 / pending_review 0                                                             | 同上                                                                     |
| 审计状态        | 19 known gap keys / 0 new / `warning`                                                        | 文档 `docs/audit/MVP_GAP_BASELINE_STATUS.md`（2026-11-28 生产读数）      |

说明：

- 本次**未重跑**生产 `audit:mvp`，上表审计状态引用仓库已记录的 2026-11-28 生产读数；D5 前应重新现取。
- 生产未部署 P1 与 `3317c96`。P2 不得把「已提交/CI 通过」表述为「已部署」。

## 4. 本机开发库（Docker `jpqm-pg18`）

容器 `Up 10 hours`，`127.0.0.1:55432->5432`。

| 项目                                 | 值                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| 迁移                                 | 35（`0000`–`0034`）                                                                                    |
| qualifications / sources / snapshots | 6 / 54 / 124                                                                                           |
| facts approved                       | 1041（takken 16、gyoseishoshi 15、it-passport 14、fundamental-it-engineer 28、bookkeeping 869、fp 99） |
| candidate_facts                      | 1098，pending_review 0                                                                                 |
| reviews / change_events              | 1108 / 1093                                                                                            |

本机 `audit:mvp`（`DATABASE_URL=postgresql://postgres@127.0.0.1:55432/qualification_media`）：

- `status=blocked`，`approvedFacts=1041`，`coverageGaps=6`，`knownGaps=1`，`newGaps=5`，`dimensionMismatchGaps=0`，`qualityScore=73.4`。
- 6 个缺口全部是簿记：
  - known：`bookkeeping|question_count|examLevelId=bookkeeping:1|deliveryMode=unified`
  - new（5）：`bookkeeping:3 + unified` 的 `exam_subjects`／`exam_time`／`passing_standard`／`question_count`／`result_date`
- 这 5 个 new 与 `config/mvp-audit-baseline.json` 备注里「local dev 5 键属夹具裁剪漂移、故意不入基线」一致，不是本轮新增的业务缺陷。

## 5. 三套数据口径（不能混读）

### 5.1 仓库 CI 夹具

- `fixtures/ci/approved-facts.sql`：1815 facts / 1815 candidate_facts / 1815 fact_revisions / 47 snapshots（`scripts/verify-ci-fixture.mjs`、`scripts/docker-smoke.mjs` 断言）。
- `config/release-gate-baseline.json` 每个资格的 `expectedFacts` 下限：takken 14、gyoseishoshi 15、it-passport 13、fundamental-it-engineer 28、**bookkeeping 1646**、fp 99。

### 5.2 生产库

见 §3；生产 1811 facts，审计 19/0。

### 5.3 本机开发库

见 §4；1041 facts，比夹具少 774 facts，主要由簿记差异构成（869 vs 1646）。提交 `bec9892`（「簿记回次 776 批准」）已把该批写进夹具与基线，但本机库未执行同批入库；**该原因由计数差与提交说明推断，未在本机执行进一步验证**。

## 6. 代码与数据模型扩展盘点

新增资格时至少要改动/评估以下位置（均为只读检索结果）：

1. `packages/schema/src/index.ts`：`qualificationSlugs` 固定 6 个；`field` 枚举只有 `law|accounting|finance|it|business`；`category` 为 `national|public|private`。
2. `packages/schema/src/data-coverage-contract.ts`：`coverageQualificationSlugs` 固定 6 个，且 `qualifications` 数组使用 `.length(6)` 精确校验。
3. `config/data-coverage-contract.json`：每个资格一组 `requirements`，只覆盖现有 6 个。
4. `packages/db/src/seed.ts`：仅插入 `launchQualifications` 与现有来源绑定。
5. `apps/web/src/render.ts`：硬编码资格 slug 列表、逐资格官方链接表、固定比较组合（`takken-vs-gyoseishoshi` 等）、首页「主な資格」快捷链接。
6. `services/api/src/server.ts`：基于 `launchQualifications` 的列表/搜索/日历/比较，另有 `takken` 专用路由。
7. `config/release-gate-baseline.json`：按 slug 的 `expectedFacts` 下限。
8. `scripts/mvp-coverage.mjs` 的 `limitedLaunchScopes`、`scripts/export-ci-db-fixture.mjs`、`scripts/verify-ci-fixture.mjs`、`scripts/docker-smoke.mjs` 的计数链。
9. `tests/*`：schema、coverage、web 路由/渲染/sitemap、public API、compare、calendar 等大量用例以 6 作为约束。
10. `apps/admin` 审核队列与 `services/collector` 来源注册表（`source_registry.py`）中的资格相关映射。

数据库侧：

- `qualifications.field`、`qualifications.category` 为 `text`，**无 CHECK/ENUM 约束**，新增分类值不需要迁移（需 TS 层同步）。
- fact 维度 `exam_level_id`、`provider_id`、`exam_component`、`delivery_mode` 均为自由文本，现有「资格 → 等级 → 提供者 → 科目/组件 → 方式」模型可表达多级/多机构资格。
- 结论：**不需要新增表**；主要风险是 TS 枚举、coverage contract 固定长度与页面/测试硬编码，属于代码改造而非 schema 重构。若要把 `field` 扩展为受控枚举，需要另行提案。

## 7. 门禁与命令实测（2026-11-28 本机）

| 命令                                                    | 结果                                                                                |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `tsc -p tsconfig.json --noEmit`                         | 通过（exit 0）                                                                      |
| `vitest run --dir tests`                                | **36 文件 / 583 用例全部通过**                                                      |
| `pytest services/collector/tests services/parser/tests` | **246 passed**                                                                      |
| `tsc -p tsconfig.json`（build）                         | 通过（exit 0）                                                                      |
| `node --test scripts/*.test.mjs`（gate 测试）           | **130 passed / 0 failed**                                                           |
| `audit:mvp`（本机库）                                   | blocked：1 known + 5 new（§4）                                                      |
| `verify:all`（本机库）                                  | **5/6 通过**；bookkeeping 失败：`approved official 869 below regression floor 1646` |

未执行（原因）：

- `format:check`、`lint`、`hygiene:check`、`release:check`：D0 不修改文件，未跑全量格式/卫生门禁。
- `smoke:docker`、`ci:fixture:verify`：会重建/恢复数据库，属写操作，D0 未授权。
- 生产 `audit:mvp`：见 §3 说明。

## 8. GATE A 前需要项目所有者决定的事项

1. **field 分类**：是否允许扩展 `law|accounting|finance|it|business`（例如 realestate／security／construction／care／service／transport），还是把新资格统一归入现有 5 类。后者会降低目录导航与筛选质量。
2. **coverage contract 固定 6 个**：新增资格必须进 `config/data-coverage-contract.json` 且 TS 校验需从「精确 6」改为「至少覆盖已发布资格」。这是门禁语义变化，需要批准。
3. **多级/种别建模口径**：如「危険物取扱者（乙種第4類）」是独立资格，还是「危険物取扱者」下的一种 `examLevelId`；「2級建築施工管理（建築/躯体/仕上げ）」的种别放在 `examComponent` 还是 `examLevelId`。
4. **都道府县实施资格**（登録販売者、調理師）：是否接受「只发布全国共通信息 + 都道府县差异标为 not_applicable/optional」，还是暂不纳入。
5. **P1 未部署**：P2 在最新 main 开发，但生产仍是 `5e709df`；是否允许 P2 期间先部署 P1，或继续累积到 P2 一起上线，需要单独授权。

## 9. 下一步建议

- 推荐：先完成 GATE A（审核 `P2_CANDIDATE_QUALIFICATIONS.md`），确认最终 24 个与第一批 8 个，并就 §8 的 5 个事项给出决定；未获确认不进入 D1。
- 替代：若希望先解决门禁/模型问题，可把 §8 第 1–3 项做成独立的「资格模型扩展提案」再进 D1，但这会推迟首个试点。
