# P2 D1 前置检查、实施范围与回滚方案（提交审批）

- 状态：**前置检查已完成并写入运行时测试；D1 正式开发未开始**
- 日期：2026-11-28（Asia/Shanghai）
- 关联：`docs/p2/P2_CANDIDATE_QUALIFICATIONS.md`、`docs/p2/P2_MODEL_IMPACT_ANALYSIS.md`、`docs/data-gate-semantics.md`
- 边界：本文件提交前，**未修改** coverage contract、known gap 基线、生产数据库；**未部署**；**未创建任何候选事实或正式事实**。

## 0. GATE A 决定记录

| 决定项            | 已批准内容                                                             |
| ----------------- | ---------------------------------------------------------------------- |
| 核心资格名单      | 18 个，按 `P2_CANDIDATE_QUALIFICATIONS.md` §4 执行                     |
| 第一批            | 8 个，按 §6 执行；貸金業務取扱主任者为 D1 试点，计入第一批，不重复计数 |
| 条件替补          | 6 个不纳入本轮正式批准范围，后续逐个申请                               |
| 税理士/诊断士     | 维持独立立项，不得自动替补                                             |
| field 分类        | 原则上扩展（方案 A）                                                   |
| 等级/阶段         | `examLevelId` 表达等级；`examComponent` 表达阶段与考试分支             |
| region            | 本阶段不增加                                                           |
| coverage contract | **改造不授权实施；必须单独提交并获得批准**                             |
| D1 开工           | 允许前置代码检查、测试设计与实施准备；正式开发在前置检查提交后进行     |

## 1. 前置检查 1：现有 `requiredLevel` 代码逻辑

### 1.1 判定链现状

| 消费方         | 文件                                                  | 行为                                                                                                                                                             |
| -------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 契约定义       | `packages/schema/src/data-coverage-contract.ts:22-28` | 五档：`required` / `conditional` / `not_applicable` / `post_event` / `optional`                                                                                  |
| 发布门禁       | `scripts/verify-lib.mjs:99-160`                       | `post_event` / `optional` / `not_applicable` 直接跳过；`conditional` 无当年度事实时整条跳过；`only_when_officially_published` 按字段跳过                         |
| MVP 软审计     | `scripts/mvp-coverage.mjs:102-162`                    | 只统计 `required` / `conditional`；带 `only_when_officially_published` 的整条 requirement 不计入 expected                                                        |
| 公开视图镜像   | `services/api/src/public-view.ts:155-221`             | 跳过 `post_event` / `optional` / `not_applicable`；`conditional` 无当年度事实时整条跳过；`only_when_officially_published` 记为 `not_announced` 且不计入 blocking |
| 缺失原因文案   | `apps/web/src/render.ts:95-102`                       | `not_announced=公式発表待ち`、`not_applicable=対象外`、`stale_source=情報の再確認中`、默认 `not_collected=公式情報を収集中`                                      |
| 页面事实卡     | `apps/web/src/render.ts:745-780`                      | 每条事实显示 `${examYear}年度・<確認日/確認待ち>`；来源详情见 `:682-717`                                                                                         |
| 来源与快照字段 | `packages/db/migrations/0000_stage_0.sql:7-8`         | `sources.active`（boolean）、`snapshots.retrieved_at`（快照取得时间）                                                                                            |

### 1.2 三种语义的现有表达

| 语义       | 契约表达                                                                         | 门禁表达                                            | 公开视图表达                                                       | 用户文案                    | 禁止                                           |
| ---------- | -------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------ | --------------------------- | ---------------------------------------------- |
| 未公布     | `post_event`；或 `conditional` + `conditions:["only_when_officially_published"]` | `post_event` 跳过；`only_when` 字段无事实时不报缺口 | `post_event` 不出现；`only_when` 记为 `not_announced` 且不阻塞状态 | 公式発表待ち                | 用 `0`、`未定`、去年日期造事实                 |
| 不适用     | `requiredLevel: not_applicable`                                                  | 整条跳过，不产生缺口                                | 整条跳过，不产生 `missingReasons`                                  | `対象外` 为预留文案         | 给不适用字段造事实；擅自降级为 optional        |
| 官方未提供 | 保持 `required` 缺口；长期豁免才改为 `optional`（契约变更，待审批）              | 报 `missing approved fact` 缺口                     | 记 `not_collected`（`公式情報を収集中`）并计入阻塞                 | 公式情報を収集中            | 写成事实值；静默降级为 optional/not_applicable |
| 来源失效   | 事实仍 `approved`；`sources.active=false`                                        | 不影响事实计数                                      | **当前无赋值路径**                                                 | `情報の再確認中` 为预留文案 | 删除历史；把过期值当当前值                     |

### 1.3 发现的代码缺口（D1 前必须知道）

1. **`not_applicable` 文案未接线**：`public-view.ts` 不会给 `not_applicable` 字段写 `missingReasons`，`render.ts` 的 `対象外` 标签当前不可达。缺口本身不阻塞门禁，但无法在页面上区分「不适用」与「未采集」。
2. **`stale_source` 文案未接线**：`public-view.ts` 从不写 `stale_source`，`sources.active` 也未被 API 查询（`services/api/src/public-facts.ts:72-109`）。来源失效后的展示规则目前只有文档，没有代码。
3. **「官方未提供」与「未采集」在代码中同为 `not_collected`**：两者只在来源契约/缺口说明层面区分；若要在公开面区分，需要新增归因或文案，属于产品决策。
4. **`only_when_officially_published` 在审计与发布门禁的口径不同**：`mvp-coverage.mjs` 整条不计入 expected；`verify-lib.mjs` 只跳过没有事实的字段。两者都不会误报当前数据，但 D1 新增资格时需明确以哪个为准。
5. **未登记契约的资格会被判为 `verified`**：`public-view.ts:153-155` 找不到 contract 时 `requirements=[]`，只要有事实就返回 `verified`。因此 D1 若只加 slug、不加契约，公开状态会失真（见 §5.2）。

## 2. 前置检查 2：三种情况的测试（已写入运行时测试）

测试不依赖文档描述，直接调用门禁与公开视图代码。

| 语义       | 测试                                                           | 位置                              | 关键断言                                                                                   |
| ---------- | -------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------ |
| 未公布     | `unpublished post-event fields never become placeholder gaps`  | `scripts/verify-lib.test.mjs:442` | `applicants/pass_rate/scoring_method/...` 在结果公布前不产生缺口；同资格其他字段仍被检查   |
| 未公布     | `labels an unpublished official field as not_announced ...`    | `tests/public-api.test.ts:633`    | `missingReasons.application_deadline = not_announced`，且页面状态仍为 `verified`（不阻塞） |
| 不适用     | `not_applicable requirements need no fact and never gap`       | `scripts/verify-lib.test.mjs:465` | FP 的 `scoring_method` 均为 `not_applicable`；空事实下门禁无缺口                           |
| 不适用     | `keeps not_applicable requirements invisible ...`              | `tests/public-api.test.ts:660`    | 空事实下 `missingReasons = {}`、`facts = []`，不造占位事实                                 |
| 官方未提供 | `officially withheld required fields remain gaps ...`          | `scripts/verify-lib.test.mjs:482` | 保持 `required`，缺口原因为 `missing approved fact`，未降级为 `optional`/`not_applicable`  |
| 官方未提供 | `keeps an officially withheld required field as a visible gap` | `tests/public-api.test.ts:673`    | `fee` 缺失记为 `not_collected`，状态 `partially_announced`，事实数仍为 1                   |

执行结果（2026-11-28 本机）：

| 命令                                                                                        | 结果      |
| ------------------------------------------------------------------------------------------- | --------- |
| `npx vitest run tests/public-api.test.ts --pool=threads --poolOptions.threads.singleThread` | 30 passed |
| `node --test scripts/verify-lib.test.mjs`                                                   | 18 passed |
| `npx prettier --check tests/public-api.test.ts scripts/verify-lib.test.mjs`                 | 通过      |

结论：三种语义均可由现有 `requiredLevel` 表达，**不需要新增枚举**。但「不适用」与「官方未提供」在公开面的区分能力不足，D1 是否补齐需在实施范围内决定（见 §5）。

## 3. 前置检查 3：来源失效后的展示规则

### 3.1 拟作为 D1 验收口径的规则

当某条来源 `sources.active=false`（改版、404、长期不可达）：

1. **事实不删除、不撤回**：保持 `approved`，保留最后已知值；历史 revision 完整保留。
2. **必须同时显示四项信息**：适用年度（`exam_year`）、最后核验时间（人工审核时间 `officialVerifiedAt`；无审核时间时显示快照取得时间 `capturedAt`，并明确标注是哪一种）、来源状态（来源停止/再確認）、官方 URL 与快照 ID。
3. **不得继续标为 `verified`**：该资格或该字段应进入「再確認中」，页面展示 `stale_source` 或等价徽标；不得因事实仍为 `approved` 就当作当前有效。
4. **动态数据过期保护**：当前年度动态字段（考试日、报名窗口、费用、成绩公布）超过既有窗口后必须显示「再確認」提示，不得无提示继续当作当前信息。沿用 `scripts/staleness-lib.mjs:1-31` 的窗口：费用 90 天、报考资格 180 天、年度信息 365 天、来源链接 7 天；历史年度（`exam_year < 当前年度`）不触发当前年度过期提示。
5. **不得跨年度沿用**：来源失效或下一年度未公布时，不得把上一年度日期/费用写成下一年度值；页面显示「次回日程は未発表」。
6. **恢复条件**：来源恢复且新快照经人工批准后，清除「再確認」提示，恢复正常展示；旧值仍可追溯。

### 3.2 现状与差距

| 项目             | 现状                                     | D1 需要                                    |
| ---------------- | ---------------------------------------- | ------------------------------------------ |
| `sources.active` | 未进入公开 API 查询（`public-facts.ts`） | 暴露来源状态，或在视图层注入               |
| `stale_source`   | 类型与文案存在，从未赋值                 | 增加赋值路径与页面徽标                     |
| 最后核验时间     | `officialVerifiedAt`/`capturedAt` 已展示 | 来源失效时明确二者语义，避免混为「更新日」 |
| 动态过期保护     | 仅离线 `data:staleness` 脚本，未接公开页 | 复用窗口，在公开视图标记当前年度动态字段   |
| 历史年度         | `computeStaleness()` 已跳过历史年度      | 展示层保持「历史年度不当作当前」           |

**结论：规则已明确，但代码未实现。** 若 D1 要求「来源失效仍展示最后已知值」，该部分必须纳入 D1 实施范围；本次前置检查不改代码。

## 4. 前置检查 4：貸金業務取扱主任者的模型充足性

### 4.1 官方核验事实（2026-11-28，官方站）

| 项目               | 官方事实                                                   | 来源                                                                         |
| ------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 第 21 回考试日     | 2026-11-15（日）                                           | https://www.j-fsa.or.jp/chief/qualifying_exam/enforcement.php                |
| 实施规模           | 全国 17 試験地、22 会場                                    | https://www.j-fsa.or.jp/chief/topics/20261116_2.php                          |
| 报名窗口           | 2026-07-01～2026-09-10 17:00                               | https://www.j-fsa.or.jp/chief/qualifying_exam/exam/                          |
| 缴费期限           | 2026-09-14（信用卡/便利店/指定账户）                       | 同上                                                                         |
| 准考证发送         | 2026-10-23                                                 | 同上                                                                         |
| 成绩公布           | 2027-01-12 09:00 予定                                      | 同上；https://www.j-fsa.or.jp/chief/topics/20261116_2.php                    |
| 报考费用           | 8,500 円（政令规定，无消费税）                             | https://www.j-fsa.or.jp/chief/qualifying_exam/enforcement.php                |
| 考试方式           | 筆記、マークシート、50 問、4 肢択一、120 分（13:00–15:00） | 同上                                                                         |
| 合格基准（第20回） | 50 問中 31 問正解                                          | https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/20th/announce1.php |
| 第20回统计         | 申込 11,371 / 受験 9,878 / 合格 3,208 / 合格率 32.5%       | 同上                                                                         |
| 科目构成（第20回） | 4 科目，出题数 27 / 15 / 5 / 3，合计 50                    | 同上                                                                         |
| 历史结果           | 第 1–20 回逐回页面与考试日/合格日                          | https://www.j-fsa.or.jp/chief/qualifying_exam/result.php                     |
| 报考资格           | **本轮未核验**（WEB-BOOK P3 尚未读取）                     | https://www.j-fsa.or.jp/chief/webbook/qualifying_exam/index_h5.html          |

> 截至 2026-11-28，第 21 回考试已实施，成绩尚未公布；官方页面未见令和 9 年度（第 22 回）日程公告。D1 不得提前写入第 21 回成绩或第 22 回日期。

### 4.2 字段映射与结论

| 业务信息      | 现有字段                                                                                                    | 表达结论                                 |
| ------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 考试日程      | `exam_date`、`application_open`、`application_deadline`、`payment_deadline`、`result_date`、`exam_schedule` | 完整可表达                               |
| 费用          | `fee`（money）                                                                                              | 完整可表达；金额为政令固定值             |
| 考试方式/题量 | `exam_method`、`question_format`、`question_count`、`exam_time`                                             | 完整可表达                               |
| 合格基准      | `passing_standard`                                                                                          | 完整可表达（按回次记录）                 |
| 科目构成      | `exam_subjects`（text）；科目别题数可写入文本                                                               | 可表达；无科目别结构化字段，暂不需要新增 |
| 考试地/会场   | `venue_rule` + `exam_schedule`（text）                                                                      | 可表达；不新增 region 维度               |
| 成绩公布      | `result_date`；成绩统计为 `post_event`                                                                      | 完整可表达；公布前不得造事实             |
| 历史数据      | `exam_year` + `exam_session`（回次）+ 统计字段                                                              | 数据库可表达；见下方缺口                 |
| 报考资格      | `eligibility`                                                                                               | 字段存在，内容待 D1 官方核验             |
| 来源与溯源    | `source_url`、`official_verified_at`、`snapshots.retrieved_at`                                              | 完整可表达                               |

### 4.3 模型缺口/需 D1 决策的点

1. **同一年度多回次**：历史早期存在同一年多个回次（第 1–3 回均在 2009 年，第 4 回在 2010 年）。`facts` 唯一键已含 `exam_session`（`0017_exam_session_dimension.sql:16`），数据库可存；但公开历史表按 `exam_year` 分组（`render.ts` 的 pass-rate 历年表），同年多回次会冲突。D1 需决定：历史表键改为「年度+回次」，或只发布每年单回次的历史区间。
2. **`examSession` 不在覆盖契约维度中**：契约 `dimensions` 没有 `examSession`（`config/data-coverage-contract.json:4-12`）。这不影响数据存储，但覆盖判定不会区分回次；D1 不应为此改契约，展示层自行按回次区分。
3. **来源失效状态无法表达**：见 §3，需要 D1 补公开视图字段。
4. **报考资格未核验**：D1 必须从官方 WEB-BOOK/实施要领取证后再登记，不能沿用二手描述。
5. **未登记契约的资格状态失真**：见 §1.3 第 5 条与 §5.2。

## 5. D1 实施范围、预计修改文件、测试方案与回滚

### 5.1 实施阶段

| 阶段 | 内容                                                      | 前置条件                                       |
| ---- | --------------------------------------------------------- | ---------------------------------------------- |
| D1-0 | 前置检查、三种语义测试、实施范围与回滚方案（本文件）      | 已完成                                         |
| D1-1 | 资格主数据、来源登记、seed、采集/解析适配器与来源契约文档 | 本文件获批                                     |
| D1-2 | 受控采集 → 候选入库 → 人工审核 → 批准                     | 单独抓取授权 + 人工审核                        |
| D1-3 | 公开视图、页面、日历、比较、更新日志接入                  | **最小 coverage contract 变更获批**（见 §5.2） |
| D1-4 | 验收场景 1–8、全量回归、验收报告                          | D1-3 完成                                      |

### 5.2 前置阻断：coverage contract 最小变更需单独审批

已批准边界明确「coverage contract 改造暂不授权实施」。这带来一个实际阻断：

- 若只把 `kashikin-shuninsha` 加入 `qualificationSlugs` / seed / 页面，而不加入契约：
  - `buildPublicQualificationView` 找不到 requirements，只要有事实就返回 `verified`，状态失真；
  - 若把该资格加入 `config/release-gate-baseline.json`，`evaluateCoverage` 会因 `unknown qualification` 报缺口，发布门禁失败。
- 因此 D1-3（公开面）**不能在没有契约登记的情况下完成可信验收**。

可选路径（需项目所有者决定，本次均未实施）：

| 方案      | 内容                                                                                                                                                                              | 影响                         |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| A（推荐） | 单独提交「仅新增 D1 资格」的最小契约变更：`coverageQualificationSlugs` 增加 1 个 slug、`qualifications` 增加 1 条 requirements、长度校验由 6 改 7；不改通用「已发布资格集合」机制 | 改动小、可回滚；仍需单独批准 |
| B         | D1 只做内部采集/审核，不建公开页、不入 release gate；等契约批准后再做公开面                                                                                                       | 不碰契约，但试点闭环不完整   |

### 5.3 预计修改文件

| 层        | 文件                                                                                                             | 变更性质                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| schema    | `packages/schema/src/index.ts`                                                                                   | 增加 slug（`kashikin-shuninsha`）；`field: finance` 已存在      |
| schema    | `packages/schema/src/qualifications.ts`                                                                          | 增加稳定主数据（名称、别名、field、category）                   |
| schema    | `packages/schema/src/data-coverage-contract.ts`、`config/data-coverage-contract.json`                            | **仅方案 A 获批后**新增 1 条资格 requirements；否则不改         |
| seed      | `packages/db/src/seed.ts`                                                                                        | 随主数据自动写入；如新增来源绑定则补 bind                       |
| db        | `packages/db/migrations/0035_kashikin_sources.sql`（编号待定）                                                   | 新增机构/来源登记（additive）                                   |
| collector | `services/collector/src/collector/capture_kashikin.py`、解析器、pytest                                           | 官方来源采集与解析；需单独抓取授权                              |
| API       | `services/api/src/public-facts.ts`、`public-view.ts`                                                             | 如需来源状态/`stale_source`，补字段与赋值                       |
| Web       | `apps/web/src/render.ts`                                                                                         | `launchSlugs`、官方链接表、回次维度标签、历史表键、来源失效徽标 |
| scripts   | `scripts/mvp-coverage.mjs`（如纳入审计）、`config/release-gate-baseline.json`（方案 A 后）、CI 夹具/冒烟计数脚本 | 视契约与数据批准范围而定；本次不改基线/夹具                     |
| tests     | `tests/public-api.test.ts`、`tests/web-render.test.ts`、`tests/data-coverage-contract.test.ts`、新采集器 pytest  | 状态、缺失原因、历史表、契约、解析                              |
| docs      | `docs/p2/P2_D1_SOURCE_CONTRACT.md`（新建）                                                                       | 官方来源、字段口径、回次与历史规则                              |

### 5.4 测试方案

1. **三种语义**：已完成（§2）；D1 实施后保持通过。
2. **契约/主数据**：新增 slug 后，若方案 A 获批，校验「已登记资格必须各有至少 1 条 requirement」；未登记时明确报错，不静默通过。
3. **采集/解析**：用受控快照做离线解析测试；断言第 21 回日程、费用、方式、成绩公布日；不把未公布的 2027-01-12 成绩写成事实。
4. **审核链**：候选 → `pending_review` → 人工 `approve` → 公开可见；拒绝/延期不产生事实。
5. **公开面**：
   - 成绩未公布：`result_date` 存在、`pass_rate` 等无事实，页面不显示占位值；
   - 第 22 回日程未公布：不沿用第 21 回日期；
   - 报名已截止、考试未到：不显示「受付中」；
   - 来源失效：最后已知值 + 适用年度 + 最后核验时间 + 来源停止（实现后）。
6. **历史回次**：同一年多回次（2009）在数据库可共存；展示层按「年度+回次」隔离，比较器/日历不混年度。
7. **回归门禁**：`verify:all` 现有 6 个资格保持 6/6；`audit:mvp` 不新增缺口；`vitest`、`test:verify-gate`、`pytest`、`format:check` 全过。
8. **回滚验证**：恢复旧代码后现有 6 个资格校验恢复原状；D1 页面不可达；已知缺口基线不变。

### 5.5 回滚方案

| 层   | 回滚动作                                                                                                |
| ---- | ------------------------------------------------------------------------------------------------------- |
| 代码 | 回退 D1 提交；`launchSlugs`、`qualificationSlugs`、页面链接、官方来源表恢复原状                         |
| 契约 | 若方案 A 已实施，恢复契约与长度校验到变更前版本；重跑 `audit:mvp` 确认回到变更前读数                    |
| 数据 | 未批准候选：`reject`；已批准事实：置 `superseded`/`withdrawn`，不物理删除；不触碰生产库                 |
| 页面 | 移除 slug 的 sitemap/导航/首页入口；需要时页面返回 404 或 `noindex`                                     |
| 迁移 | 新增来源登记为 additive；本机可回退代码后保留未使用来源行，或在一次性本地库重建；不在生产执行破坏性回滚 |
| 门禁 | 回滚后重跑 `verify:all`、`audit:mvp`、`test:verify-gate`，确认现有 6 个资格不变                         |

### 5.6 D1 验收报告应包含

- 官方来源清单与快照时间；
- 候选/批准事实计数（按三态词表区分「采集」「候选入库」「批准」）；
- 三种语义与来源失效场景的实际页面截图/HTML 断言；
- `verify:all`、`audit:mvp`、`vitest`、`pytest`、`test:verify-gate` 读数；
- 未闭合项与 D2 准入建议。

## 6. 执行边界核对

| 边界                      | 状态                                                                                         |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| 修改 coverage contract    | **否**                                                                                       |
| 修改 known gap 基线       | **否**                                                                                       |
| 修改生产数据库            | **否**                                                                                       |
| 部署生产环境              | **否**                                                                                       |
| 创建候选/正式事实         | **否**；官方事实仅用于前置核验，未入库                                                       |
| 事实须官方来源 + 人工审核 | 已核验的官方事实均标注来源；入库/批准留待 D1-2 并走现有人工审核流程                          |
| 本次实际改动              | 仅新增/修改测试与本文件（`tests/public-api.test.ts`、`scripts/verify-lib.test.mjs`、本文件） |

## 7. 下一步建议

1. **推荐**：批准 §5.2 方案 A 的「仅新增 D1 资格」最小契约变更（单独提交、单独审批），使 D1-3 公开面可做可信验收。
2. 若暂不批准契约变更：按方案 B 先做 D1-1/D1-2（内部采集、候选入库、人工批准），公开面延后。
3. 无论选哪条，D1 正式开发启动时需同时确认：受控抓取授权、人工审核人、以及是否同步实现 §3 的来源失效展示规则。

在上述任一项获批前，不进入 D1 正式开发，也不进入 D2。
