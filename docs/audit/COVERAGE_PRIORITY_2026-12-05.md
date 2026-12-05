# 高价值字段补采优先级（T16）2026-12-05

- 依据：T13 覆盖矩阵 `pnpm coverage:matrix` + 2026-12-05 生产 `audit:mvp` 实时输出
- 约束：不沿用第三轮审计报告中的 1811 facts / 19 gaps 等历史数字；不推导任何官方数值；没有官方原文的字段保持缺失。
- 证据边界：
  - 生产 `audit:mvp`：2026-12-05 通过 `docker compose exec -T api node scripts/audit-mvp.mjs` 只读取得。
  - 覆盖矩阵：本机对 `var/data-sync/production`（2026-11-30 导出，`manifest.generatedAt=2026-11-30T13:00:37Z`）回放取得，**不是生产库实时矩阵**；两者差异在下方单独标注。

## 1. 当前实时输出（不是报告旧数字）

### 1.1 生产 `audit:mvp`（2026-12-05）

| 指标                    | 实测      |
| ----------------------- | --------- |
| `status`                | `warning` |
| `approvedFacts`         | 2266      |
| `coverageGaps`          | 3         |
| `knownGaps` / `newGaps` | 3 / 0     |
| `dimensionMismatchGaps` | 0         |
| `unverifiedFacts`       | 0         |
| `qualityScore`          | 79.3      |

3 个已知缺口全部是“没有 approved fact”，不是维度标注问题：

| 资格        | 字段               | 维度                                                | requiredLevel |
| ----------- | ------------------ | --------------------------------------------------- | ------------- |
| takken      | `payment_deadline` | `paymentMethod=convenience_store`                   | conditional   |
| takken      | `payment_deadline` | `paymentMethod=pay_easy`                            | conditional   |
| bookkeeping | `question_count`   | `examLevelId=bookkeeping:1`, `deliveryMode=unified` | required      |

### 1.2 T13 矩阵回放（2026-11-30 导出，2026 年度）

| 状态                | 行数 |
| ------------------- | ---- |
| satisfied           | 600  |
| missing_required    | 1    |
| missing_conditional | 0    |
| not_applicable      | 236  |
| post_event_skipped  | 748  |
| pending_review      | 0    |

矩阵中唯一 `missing_required` 与生产 audit 的第 3 条一致：`bookkeeping / question_count / examLevelId=bookkeeping:1 / deliveryMode=unified`。矩阵没有出现 takken 的两条 conditional，是因为 11-30 导出里存在可匹配的 `payment_deadline_rule` 事实；**以 12-05 生产 audit 为准，takken 两条仍未闭合。**

## 2. 五个高价值字段的覆盖现状

矩阵口径：`total` 是契约展开后的单元格数；`satisfied` 是有 approved 事实且 provenance 完整；`n/a` 是契约判定不适用（含 `only_when_officially_published` 与未命中 launch scope）。

| 优先级 | 字段                               | 矩阵 total | satisfied | missing_required | missing_conditional | n/a | 生产 audit 缺口            |
| ------ | ---------------------------------- | ---------- | --------- | ---------------- | ------------------- | --- | -------------------------- |
| 1      | `application_deadline`（申込締切） | 47         | 31        | 0                | 0                   | 16  | 0                          |
| 2      | `fee`（受験料）                    | 50         | 34        | 0                | 0                   | 16  | 0                          |
| 3      | `exam_schedule`（日程）            | 36         | 22        | 0                | 0                   | 14  | 0                          |
| 4      | `pass_rate`（合格率）              | 160        | 12        | 0                | 0                   | 0   | 0（post_event 不参与门禁） |
| 5      | `eligibility`（受験資格）          | 50         | 36        | 0                | 0                   | 14  | 0                          |

注意：

- `pass_rate` 的 `post_event_skipped=148`，表示绝大多数单元格没有当前年度统计事实。它不阻塞 MVP 门禁，但对“合格率比较站”的产品价值影响最大。
- `application_deadline` / `fee` / `exam_schedule` / `eligibility` 的 `n/a` 主要来自未发布资格或契约明确不适用，不是采集失败。
- 以上都不包含任何推算值；`satisfied` 只统计有 `source_url` 且 `official_verified_at` 的事实。

## 3. 补采顺序与验收条件

### P1 申込締切（application_deadline）

- **官方来源契约**：`allowedSourceTypes = official_annual_schedule, official_application`。
- **现有来源文档**：`docs/bookkeeping-source-contract.md`、`docs/fp-source-contract.md`、`docs/it-passport-source-contract.md`、`docs/fundamental-it-engineer-source-contract.md`、`docs/gyoseishoshi-source-contract.md`；其余资格以 `sources` 表登记的官方年度日程/申込页面为准。
- **负责人**：数据运营（本机采集）；审核人（项目所有者）。
- **验收条件**：对应资格/年度/级别/实施方式的 `application_deadline` 事实为 approved；`source_url` 为已登记官方域名；`official_verified_at` 有值；`display_value` 与官方原文一致；矩阵同一单元格为 `satisfied`；`audit:mvp` 不新增 `newGaps`。
- **禁止**：从考试日反推、从往年日期平移、按“通常提前 X 周”估算。

### P2 受験料（fee）

- **官方来源契约**：`allowedSourceTypes = official_exam_information, official_application, official_level_exam_information`。
- **现有来源文档**：同上；多级别/多方式费用按 `examLevelId` / `deliveryMode` 分别登记。
- **负责人**：数据运营（本机采集）；审核人（项目所有者）。
- **验收条件**：每个费用单元格独立 approved；金额、税别、单位与官方原文一致；多级别/多方式不压成一个未解释的单值；矩阵为 `satisfied`。
- **禁止**：取最小值/最大值代替完整费用表；把“预计”写成确定值。

### P3 日程（exam_schedule / exam_date）

- **官方来源契约**：`exam_schedule` 为 `official_annual_schedule, official_exam_information`；`exam_date` 为 `official_annual_schedule, official_exam_information`。
- **负责人**：数据运营（本机采集）；审核人（项目所有者）。
- **验收条件**：按考试阶段/区分（如笔记/实技、学科/技能）分别登记；`exam_schedule` 与 `exam_date` 语义不冲突；矩阵为 `satisfied`；不把不同阶段合并成一条无区分的“試験日”。
- **禁止**：用摘要日期覆盖详情日程；用“前后半日”推断具体日期。

### P4 合格率（pass_rate）

- **官方来源契约**：`allowedSourceTypes = official_statistics, official_result_information`。
- **现有来源文档**：`docs/work-package-f-statistics-sources.md`、`docs/work-package-f2-bookkeeping-history-capture-authorization.md`、`docs/work-package-j-fe-pass-rate-proposal.md`。
- **负责人**：数据运营（本机采集）；审核人（项目所有者）。
- **验收条件**：`applicants/examinees/passed/pass_rate/statistics_methodology` 同一来源、同一年度/回合/级别/方式；`pass_rate` 存官方印刷值，不做百分比换算；矩阵为 `satisfied` 或明确 `post_event_skipped`。
- **禁止**：用合格者数 ÷ 报名数自行计算；把不同回合合并；为“表格好看”补推测值。

### P5 受験資格（eligibility）

- **官方来源契约**：`allowedSourceTypes = official_eligibility, official_exam_information`。
- **负责人**：数据运营（本机采集）；审核人（项目所有者）。
- **验收条件**：按资格/级别登记；与官方原文逐句对应；`source_url` + `official_verified_at` 完整；矩阵为 `satisfied`。
- **禁止**：把“谁都能考”写成主观判断；从其他资格条件类推。

## 4. 历史缺口复核（2026-12-05 实时）

### 4.1 takken `payment_deadline`：仍开

- 生产 audit 仍输出 2 条：`convenience_store`、`pay_easy`，均为 `missing approved fact`。
- 本地 11-30 导出中不出现缺口，是因为存在 `payment_deadline_rule` 事实被 `matchesField` 的前缀规则匹配；**不能据此认为生产已闭合**。
- 官方来源契约：`official_annual_schedule` / `official_application`。
- 负责人：数据运营（本机采集）；审核人（项目所有者）。
- 验收条件：两条独立的 `payment_deadline` approved 事实，分别带 `paymentMethod=convenience_store` 与 `paymentMethod=pay_easy`；原文、来源 URL、确认时间齐全；不推导支付期限。
- 结论：**继续保留在补采清单，优先级高于新增页面。**

### 4.2 bookkeeping `question_count`（1 级统一）：仍开

- 生产 audit 仍输出 1 条：`examLevelId=bookkeeping:1`, `deliveryMode=unified`, required。
- 已有 2 级/3 级的 `question_count`，不能替代 1 级。
- 官方来源契约：`docs/bookkeeping-source-contract.md` 的 `source:bookkeeping:class1-exam`（1 级科目、时间与合格标准页面）。
- 负责人：数据运营（本机采集）；审核人（项目所有者）。
- 验收条件：`bookkeeping:1 / unified` 的 `question_count` approved；数值与官方 1 级页面原文一致；不通过 2/3 级数值或配点变更公告推导。
- 结论：**仍开，且是唯一 required 缺口，应最先闭合。**

## 5. 执行顺序结论

1. 先闭合 `bookkeeping:1 / unified / question_count`（唯一 required 缺口）。
2. 再闭合 `takken / payment_deadline` 两条 conditional。
3. 按 P1→P5 对已发布 22 资格做“有官方来源才补”的巡回；每补一条都重跑 `pnpm coverage:matrix` 与 `pnpm audit:mvp`，以矩阵行状态和 `newGaps=0` 作为验收。
4. `pass_rate` 不参与门禁，但按用户决策价值单独排期；优先处理已有统计来源文档的 6 个资格，不新造统计口径。
