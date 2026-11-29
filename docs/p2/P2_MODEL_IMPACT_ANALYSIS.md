# P2 资格模型扩展方案与影响分析（只读研究）

- 状态：**方案与影响分析，不含任何代码、schema、数据库变更**
- 日期：2026-11-28
- 关联：`docs/p2/P2_CANDIDATE_QUALIFICATIONS.md`、`docs/p2/P2_BASELINE.md`
- 用途：供 GATE A 决策。未获批准前，不修改 `packages/schema`、`config/data-coverage-contract.json`、数据库或页面。

## 1. 现状事实（只读核对）

| 项目                      | 现状                                                                                                        | 证据                                                                           |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `qualifications.field`    | `text`，无 CHECK/ENUM                                                                                       | `packages/db/migrations/0000_stage_0.sql`                                      |
| `qualifications.category` | `text`，无 CHECK/ENUM                                                                                       | 同上                                                                           |
| TS `field` 枚举           | `law / accounting / finance / it / business`                                                                | `packages/schema/src/index.ts`                                                 |
| TS `category` 枚举        | `national / public / private`                                                                               | 同上                                                                           |
| 覆盖契约资格数            | TS 与 JSON 都按 6 个固定                                                                                    | `data-coverage-contract.ts` `.length(6)`；`config/data-coverage-contract.json` |
| fact 维度                 | `exam_level_id / provider_id / exam_component / delivery_mode / payment_method / exam_session` 均为自由文本 | 迁移 `0000`、`0007`、`0014`、`0017`                                            |
| 是否已有 region 维度      | 无                                                                                                          | 契约 `dimensions` 7 项中没有 region                                            |

结论：**新增资格在数据库层不需要迁移**；改动集中在 TS 枚举、覆盖契约、页面/测试的硬编码，以及门禁语义。

## 2. `field` 分类扩展方案

### 方案 A：扩展受控枚举（推荐）

在现有 5 类基础上新增：

| 新值                    | 覆盖资格（示例）                                       |
| ----------------------- | ------------------------------------------------------ |
| `realestate`            | 賃貸不動産経営管理士、マンション管理士、管理業務主任者 |
| `construction`          | 第二種電気工事士、2級建築施工管理、2級土木施工管理     |
| `safety`                | 危険物取扱者（乙種第4類）、第一種衛生管理者            |
| `care`                  | 介護福祉士、保育士                                     |
| `transport`             | 通関士                                                 |
| `intellectual-property` | 知的財産管理技能検定                                   |

保留 `law`（宅建、行政書士、土地家屋調査士）、`accounting`（簿記、税理士、ビジネス会計）、`finance`（FP、貸金）、`it`（IPA 各区分）、`business`（秘書、ビジネス実務法務、福祉住環境、色彩）。

影响：

- `packages/schema/src/index.ts`：`field` 枚举扩展；无 DB 迁移。
- 目录页/导航若按 `field` 分组，需要为 6 个新值补标签与排序（`apps/web/src/render.ts`）。
- 现有 6 个资格的 field 不变，无数据回填。
- 测试：schema 校验、渲染快照需补新值用例。

### 方案 B：不扩展，复用 5 类

把新资格强行映射到 `law/accounting/finance/it/business`（如危险物→business、介護→business）。

- 优点：改动最小。
- 缺点：目录分类失去意义，用户筛选与内部导航会产生误导；后续排序/推荐也无法按领域做。
- 结论：不推荐，除非明确接受目录只按「国家/民间」二分。

## 3. 等级、组件、地区维度设计

### 3.1 建议口径

| 概念              | 字段                                    | 示例                                                            |
| ----------------- | --------------------------------------- | --------------------------------------------------------------- |
| 资格本身          | `qualifications.slug`                   | `chintai-kanrishi`、`kikenbutsu`                                |
| 等级/类别         | `examLevelId`                           | `bookkeeping:2`、`kikenbutsu:otsu-4`、`chintai-kanrishi:single` |
| 考试阶段/内容分支 | `examComponent`                         | `academic`、`practical`、`architecture`、`framing`、`finishing` |
| 实施机构          | `providerId`                            | `ipa`、`jafp`、`kinzai`、`mankan`、`kanrikyo`                   |
| 考试方式          | `deliveryMode`                          | `cbt`、`pbt`、`interview`、`skills`                             |
| 地区/会场         | 暂不新增维度，用事实文本 + `venue_rule` | 「8 試験地」「支部ごとの日程」                                  |

理由：

- 现有 FP 已用 `providerId + examComponent + deliveryMode` 表达「同一资格、多机构、多科目、多方式」，可直接复用。
- 现有簿记已用 `examLevelId` 表达 1/2/3 级，可直接复用。
- 新增 `region` 维度会改变覆盖契约、门禁 key 结构和历史 gap 基线，成本与风险显著高于 P2 需要。

### 3.2 各候选的映射示例

| 资格             | examLevelId         | examComponent                                                   | deliveryMode     | 备注                      |
| ---------------- | ------------------- | --------------------------------------------------------------- | ---------------- | ------------------------- |
| 危険物取扱者     | `kikenbutsu:otsu-4` | `null`                                                          | `pbt`            | 不把乙1–6 拆成 6 个资格   |
| 2級建築施工管理  | `kenchiku-2`        | `first` / `second`；第二次再分 `architecture/framing/finishing` | `pbt`            | 种别放 component          |
| 第二種電気工事士 | `denki-2`           | `academic` / `skills`                                           | `cbt` / `skills` | 学科与技能分开            |
| 保育士           | `hoiku`             | `written` / `practical`                                         | `pbt`            | 前期/後期放 `examSession` |
| 秘書検定         | `hisho:2` 等        | `null`                                                          | `pbt`            | 级放 level                |
| ビジネス実務法務 | `biz-law:2` 等      | `null`                                                          | `cbt`            | 级放 level                |
| マンション管理士 | `mankan:single`     | `null`                                                          | `pbt`            | 与管理業務主任者分开      |
| 土地家屋調査士   | `tochi:single`      | `written` / `oral`（如官方保留口述）                            | `pbt`            | 以官方为准                |
| 通関士           | `tsukan:single`     | `null`                                                          | `pbt`            | —                         |

### 3.3 覆盖契约的改造点

本阶段只记录改造方向（`coverageQualificationSlugs` 从固定 6 改为「已发布资格集合」、精确 6 校验改为「每个已发布资格至少一条 requirement」），**具体影响范围、测试与回滚方案见 §5，且不实施**。

## 4. 影响文件清单（预计，D1/D2 实施时核对）

| 层      | 文件                                                                                                                        | 变更性质                                   |
| ------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| schema  | `packages/schema/src/index.ts`                                                                                              | 枚举扩展、slug 列表                        |
| schema  | `packages/schema/src/data-coverage-contract.ts`                                                                             | 固定 6 校验改造                            |
| config  | `config/data-coverage-contract.json`                                                                                        | 新增资格 requirements                      |
| seed    | `packages/db/src/seed.ts`                                                                                                   | 主数据插入（仅稳定信息）                   |
| API     | `services/api/src/server.ts`                                                                                                | 列表/搜索/日历/比较                        |
| Web     | `apps/web/src/render.ts`                                                                                                    | 分类、官方链接表、比较组合、首页快捷入口   |
| Admin   | `apps/admin/src/*`                                                                                                          | 审核队列资格过滤（如有硬编码）             |
| scripts | `scripts/mvp-coverage.mjs`、`scripts/export-ci-db-fixture.mjs`、`scripts/verify-ci-fixture.mjs`、`scripts/docker-smoke.mjs` | 计数链、scope                              |
| tests   | `tests/*`                                                                                                                   | 路由、渲染、sitemap、API、契约、比较、日历 |

数据库迁移：**预计 0 个**。本阶段**不新增 region 维度**；如未来确需 region，另行立项并单独设计迁移与门禁。

## 5. 待审批事项：coverage contract 改造（只提供方案，不实施）

### 5.1 改造内容

| 项             | 现状                                   | 拟议                                                |
| -------------- | -------------------------------------- | --------------------------------------------------- |
| 资格集合       | `coverageQualificationSlugs` 固定 6 个 | 改为「已发布资格集合」的派生值，或同步维护的枚举    |
| 长度校验       | `.length(6)` 精确校验                  | 每个已发布资格至少一条 requirement                  |
| 新资格登记     | 无强制                                 | 已发布但未登记 requirement 的资格应报错，不静默跳过 |
| known gap 基线 | 按 slug 记录                           | 只追加，不删除历史键                                |

### 5.2 影响范围（若批准实施）

| 范围                                                 | 影响                                         |
| ---------------------------------------------------- | -------------------------------------------- |
| `packages/schema/src/data-coverage-contract.ts`      | 资格集合校验、requirement 覆盖校验、错误信息 |
| `config/data-coverage-contract.json`                 | 新资格的 requirements；既有资格内容不变      |
| `scripts/mvp-coverage.mjs` / `scripts/audit-mvp.mjs` | 缺口计算与 known/new 判定                    |
| `config/mvp-audit-baseline.json`                     | 追加新 slug 的已知缺口键；不改旧键           |
| `scripts/verify-all.mjs` / CI 门禁                   | 判定面变化，需确认不会把既有缺口重新判为 new |
| `tests/*`（contract、coverage、release gate）        | 新增「已发布资格必须登记」「未登记报错」用例 |
| 页面                                                 | 无直接影响；分类/筛选仍按 field              |

### 5.3 测试方案

1. 既有 6 个资格：契约校验、`audit:mvp` 结果与当前基线一致（19 known / 0 new）。
2. 新增 1 个测试资格：已发布但未登记 requirement → 校验失败并给出明确错误。
3. 新增资格登记完整 requirement → 校验通过；缺字段时按 `requiredLevel` 判定。
4. known gap 基线：旧键不消失；新键只追加。
5. 全量 `verify:all` 与 CI 夹具计数不受影响（contract 改造不改数据）。
6. 回滚验证：恢复旧代码后，6 资格校验恢复原状。

### 5.4 回滚方案

- 代码回退：恢复 `coverageQualificationSlugs` 与 `.length(6)` 校验。
- 配置回退：移除新增 requirements，恢复 JSON 到变更前版本。
- 数据：无数据库变更，无需回滚数据。
- 门禁：回退后重跑 `audit:mvp`，确认回到 19 known / 0 new。

### 5.5 状态

**待审批，未实施。** 本文件与仓库均未修改 `packages/schema`、`config/data-coverage-contract.json`、脚本或测试。

## 6. 需要 GATE A 决定的事项

1. 采用方案 A（扩展 field 枚举）还是方案 B（复用 5 类）。
2. 是否接受「等级→examLevelId、阶段/种别→examComponent、地区→文本+venue_rule」的口径；确认本阶段不新增 region。
3. 覆盖契约改造是否作为独立待审批事项推进（先评审 §5 的影响范围、测试与回滚，再决定是否实施）。
4. 若未来需要 `region` 维度，是否单独立项（本阶段不做）。

本文件只提交方案与影响分析，未修改任何 schema、数据库或代码。
