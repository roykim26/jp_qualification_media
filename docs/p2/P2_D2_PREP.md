# P2 D2 启动前准备方案（只出方案，不写代码）

- 状态：**方案与可行性评估，不是开发授权**
- 日期：2026-11-29（Asia/Shanghai）
- 基线：D1 已 PASS 并提交 `f91004c`；当前 7 个资格、contract 7 条、`npm test` 599 / `pytest` 253 / gate 133
- 范围：第一批剩余 7 个资格（D1 试点不计入）
- 边界：本文件**未修改**任何代码、schema、contract、数据库、baseline 或页面；**未部署**

## 0. 结论摘要

D2 建议按 **4 + 1 + 2** 三波推进：

| 波次 | 资格                                                               | 共同特征                         | 主要风险                      |
| ---- | ------------------------------------------------------------------ | -------------------------------- | ----------------------------- |
| D2-A | 賃貸不動産経営管理士、管理業務主任者、マンション管理士、介護福祉士 | 单级别、年度固定、单机构         | PDF 解析、パート合格口径      |
| D2-B | 情報セキュリティマネジメント                                       | CBT、科目 A/B、2027 制度改定跟踪 | 期间型日程、2027 不得提前建页 |
| D2-C | 秘書検定、ビジネス実務法務検定                                     | 多级别、按级费用/日程            | 级别范围与 component 口径     |

D2 开始编码前必须先完成 **D2-0 来源核验与契约草案**，并解决 4 个前置决定：

1. `field` 枚举新增 `realestate`、`care`。
2. coverage contract 采用**逐资格追加**（7 → 14），不做通用契约重构。
3. Web/Admin 硬编码路由改为复用统一资格清单（推荐），否则需手写 7 组入口。
4. 将 D1 的 `kashikin-shuninsha` 补入 `config/release-gate-baseline.json`，并为 D2 每个资格设定 `expectedFacts` 下限。

## 1. D1 基线复核

| 项目         | 当前值                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------ |
| 已发布资格   | 7（`takken`、`gyoseishoshi`、`it-passport`、`fundamental-it-engineer`、`bookkeeping`、`fp`、`kashikin-shuninsha`） |
| contract     | 7 条，`coverageQualificationSlugs` 与 JSON 一一对应；长度校验已由数组长度派生                                      |
| D1 事实      | 84 approved / 84 revision / 84 change event                                                                        |
| 测试基线     | vitest 599、pytest 253、verify-gate 133                                                                            |
| 已知环境例外 | 本地 bookkeeping 夹具不足导致 `audit:mvp` / `verify:all` 未全绿                                                    |

## 2. D2 范围

### 2.1 纳入

| #   | 资格                         | 建议 slug                         | 机构                       | 建议 field   | 建议 category | 结构与来源                |
| --- | ---------------------------- | --------------------------------- | -------------------------- | ------------ | ------------- | ------------------------- |
| 1   | 賃貸不動産経営管理士         | `chintai-kanrishi`                | 賃貸不動産経営管理士協議会 | `realestate` | `national`    | 年度一次，HTML + 実施要領 |
| 2   | 管理業務主任者               | `kanri-gyomu-shuninsha`           | マンション管理業協会       | `realestate` | `national`    | 年度一次，HTML + PDF      |
| 3   | マンション管理士             | `mansion-kanrishi`                | マンション管理センター     | `realestate` | `national`    | 年度一次，PDF 主入口      |
| 4   | 情報セキュリティマネジメント | `information-security-management` | IPA                        | `it`         | `national`    | CBT、科目 A/B、2027 改定  |
| 5   | 介護福祉士                   | `kaigo-fukushishi`                | 社会福祉振興・試験センター | `care`       | `national`    | 年度一次，パート合格      |
| 6   | 秘書検定                     | `hisho-kentei`                    | 実務技能検定協会           | `business`   | `private`     | 多级别，筆記 + 面接       |
| 7   | ビジネス実務法務検定         | `business-law-kentei`             | 東京商工会議所             | `business`   | `private`     | 多级别，CBT               |

slug 为建议值，D2-0 批准后冻结；不得在实施中反复改名。

### 2.2 不纳入

- 6 个条件替补；
- 税理士、中小企業診断士；
- IPA 2027 新制度下的 AP/ST/NW/DB 新页面；
- `region` 维度；
- 生产部署。

## 3. 来源与复杂度评估

来源 URL 为 2026-11-28 初核结果，D2-0 必须重新核验并记录访问日期、HTTP 状态与快照哈希。

| 资格                         | 官方入口                                    | 主要字段风险                                 | 历史数据       | 就绪度 |
| ---------------------------- | ------------------------------------------- | -------------------------------------------- | -------------- | ------ |
| 賃貸不動産経営管理士         | https://www.chintaikanrishi.jp/             | 费用与实施要领可能在 PDF；报名窗口表述需确认 | 官方结果页     | R1     |
| 管理業務主任者               | https://www.kanrikyo.or.jp/kanri/siken.html | 申込結果为 PDF；合格基准口径                 | 官方结果页     | R1     |
| マンション管理士             | https://www.mankan.org/                     | HTML 主入口弱，PDF 为主；8 試験地            | 官方结果页     | R2     |
| 情報セキュリティマネジメント | https://www.ipa.go.jp/shiken/kubun/sg.html  | CBT 期间而非单日；科目 A/B；2027 改定        | IPA 统计页     | R2     |
| 介護福祉士                   | https://www.sssc.or.jp/kaigo/               | パート合格为复合基准，不能拆成单一 pass_rate | 第 39 回及历史 | R2     |
| 秘書検定                     | https://jitsumu-ginou-kentei.jp/HS/         | 多级别；筆記/面接；各级费用与日程            | 官方统计       | R3     |
| ビジネス実務法務検定         | https://kentei.tokyo-cci.or.jp/houmu/       | 多级别；CBT 期间；1 級结构需确认             | 官方数据页     | R3     |

就绪度定义：

- **R1**：单级别、年度固定、HTML 主入口清晰，可直接进入 source contract。
- **R2**：存在 PDF/期间型/复合基准，需要额外解析或语义确认。
- **R3**：多级别或结构差异，需要先确定级别范围与 component 口径。

## 4. 实施波次

### D2-A：单级别年度考试（4 个）

顺序建议：`chintai-kanrishi` → `kanri-gyomu-shuninsha` → `kaigo-fukushishi` → `mansion-kanrishi`。

理由：前三个 HTML/结构相对稳定；マンション管理士 PDF 依赖最高，放在本波最后，便于复用前三者形成的解析与审核流程。

### D2-B：CBT 与制度迁移（1 个）

`information-security-management`。

必须先确认：

- 官方当前年度是「期间型」还是「固定日」；
- 科目 A/B 是否共享同一费用与日程；
- 2027 改定只做跟踪项，不提前创建 2027 事实或页面。

### D2-C：多级别（2 个）

`hisho-kentei`、`business-law-kentei`。

必须先确定：

- 纳入哪些级别（建议至少 2 級/3 級；準 1 級/1 級是否纳入由 source contract 决定）；
- 级别放 `examLevelId`，筆記/面接/論文放 `examComponent`；
- 不同级别的费用、日程、合格基准分别成事实，不合并成一条。

## 5. D2-0：来源核验与契约草案（无代码）

### 5.1 每个资格必须核验

1. 官方入口、年度日程页、报名页、费用页、考试内容页、结果/统计页、历史页。
2. 当前年度与下一回次状态：已公布 / 未公布 / 不适用。
3. 报考资格、考试方式、题数、时间、合格基准、考试地规则。
4. 历史回次结构：年度 + 回次，是否存在同年多回次。
5. 官方是否提供 PDF；PDF 是否为唯一来源。
6. 记录 URL、访问日期、HTTP 状态、内容哈希、页面标题。

### 5.2 每个资格必须产出

- `source contract` 草案：字段口径、回次、级别/component、更新频率、失效规则。
- 当前年度事实清单：字段 → 官方值 → 来源 URL → 快照。
- 缺口清单：官方未提供 / 未公布 / 不适用，逐项标注。
- 历史范围：至少当前回次；历史缺失不得用推测补齐。

建议合并为 `docs/p2/P2_D2_SOURCE_CONTRACTS.md`，按资格分节。

### 5.3 D2-0 退出条件

- 7 个资格的 source contract 草案完成；
- 级别范围、CBT 期间语义、パート合格口径均有明确结论；
- 所有者批准 D2-0，才进入 D2-1 编码。

## 6. D2-1：模型与契约前置变更（需批准）

### 6.1 `field` 枚举

新增：

- `realestate`：賃貸不動産経営管理士、管理業務主任者、マンション管理士；
- `care`：介護福祉士。

`it`、`business` 已存在。无数据库迁移（列为自由 text）。

### 6.2 coverage contract

采用**逐资格追加**：

- `coverageQualificationSlugs` 增加 7 个 slug；
- `config/data-coverage-contract.json` 增加 7 组 requirements；
- 长度校验已由数组长度派生，不需要改通用机制；
- 不修改既有 7 个资格的 requirements。

结论：D2 **不需要**先实施 `P2_MODEL_IMPACT_ANALYSIS.md` §5 的通用契约改造。若未来资格数继续增长，再单独评审。

### 6.3 release gate baseline

当前 `config/release-gate-baseline.json` 只有 6 个资格，D1 未补入。D2 前建议：

1. 补入 `kashikin-shuninsha`（`expectedFacts` 取已批准事实数下限，`pageContains` 为官方名称）。
2. 为 7 个 D2 资格预留条目，但 `expectedFacts` 只在事实批准后填写，不预先猜测。
3. 只追加，不删除旧键。

该文件属于发布门禁配置，修改需单独批准。

### 6.4 Web / Admin 路由

现状：

- `apps/web/src/render.ts` 的 `launchSlugs` 是资格清单；
- `apps/web/src/server.ts` 另有一份硬编码 slug 数组；
- `apps/admin/src/server.ts` 每个资格一条 `/review/<slug>` 路由。

D2 方案：

- **推荐**：Web server 直接复用 `launchSlugs`；Admin 审核路由由统一资格清单生成。一次性消除 7 次重复编辑。
- **备选**：继续手写 7 组 slug 与 7 条 review 路由，改动更局部但遗漏风险高。

这是通用路由整理，需所有者批准；不涉及数据模型。

### 6.5 级别与 component 口径

| 资格                         | examLevelId                              | examComponent           | 说明                                                               |
| ---------------------------- | ---------------------------------------- | ----------------------- | ------------------------------------------------------------------ |
| 賃貸不動産経営管理士         | `chintai-kanrishi:single`                | `null`                  | 单级别                                                             |
| 管理業務主任者               | `kanri-gyomu-shuninsha:single`           | `null`                  | 单级别                                                             |
| マンション管理士             | `mansion-kanrishi:single`                | `null`                  | 单级别                                                             |
| 情報セキュリティマネジメント | `information-security-management:single` | 默认 `null`             | A/B 放 `exam_subjects`；仅当费用/日程/合格基准分开时才拆 component |
| 介護福祉士                   | `kaigo-fukushishi:single`                | `null`                  | パート合格写入 `passing_standard` 文本                             |
| 秘書検定                     | `hisho-kentei:<level>`                   | `written` / `interview` | 级别范围待 D2-0 确定                                               |
| ビジネス実務法務検定         | `business-law-kentei:<level>`            | `null` / `essay`        | 1 級结构待 D2-0 确定                                               |

不新增 `region`；考试地写入 `venue_rule` 文本。

## 7. D2-2：单资格实施清单

每个资格按同一顺序执行，完成一个再进入下一个：

1. 主数据：`launchQualifications`、slug 枚举、seed。
2. 来源登记：additive migration，绑定机构与官方来源。
3. 采集器：官方 URL 白名单、快照、失败重试。
4. 解析器：字段归一化，保留原始文本。
5. candidate fact：只生成 `pending_review`，不直接写 approved。
6. 校验/冲突：同键冲突不得静默覆盖。
7. 人工审核：逐条 approve/reject，保留 reviewer 与理由。
8. approved fact + revision + change event。
9. coverage requirements：required/conditional/post_event/not_applicable 按官方事实设置。
10. public view / Web 页面 / 历史表 / 日历 / 比较 / 更新日志。
11. 测试：contract、生命周期、页面、采集器、回归。
12. 单资格验收记录。

建议每个资格一个独立 commit，便于回滚与逐资格验收。

## 8. 数据质量与生命周期

沿用 D1 已建立的 8 个场景，并补充 D2 特有场景：

| 场景          | 要求                                                      |
| ------------- | --------------------------------------------------------- |
| 未公布        | 不造 0、未定、去年日期；页面显示未発表                    |
| 不适用        | 契约 `not_applicable`，不造事实                           |
| 官方未提供    | 保持 required 缺口，不静默降级                            |
| 来源失效      | 保留最后已知值 + 适用年度 + 最后核验时间 + 来源状态 + URL |
| 同年多回次    | 按 `exam_year + exam_session` 隔离                        |
| 多级别        | 按 `examLevelId` 隔离，费用/日程/基准不串级               |
| CBT 期间      | 用 `exam_schedule` 文本或官方期间字段，不伪造单日         |
| パート合格    | 合格基准为文本，不制造单一 pass_rate                      |
| 2027 制度改定 | 只做跟踪，不提前建页/建事实                               |

## 9. 测试与门禁

### 9.1 单资格

- contract：slug 已登记、requirements 完整、未登记资格不返回 verified。
- 生命周期：未公布、未公布成绩、报名截止、下一回未公布、来源失效、恢复。
- 结构：多级别、多回次、CBT 期间、パート合格。
- 页面：200、关键文本、无占位、日历/比较不串级。
- 采集器：pytest，官方 URL 白名单，解析快照。

### 9.2 全量

```text
npm run build
npm test
npm run test:python
npm run test:verify-gate
npm run audit:mvp
node scripts/verify-all.mjs
npm run format:check
```

D2 最终验收前，建议先解决本地 bookkeeping 夹具不足，或改用完整 CI 夹具，避免再次以环境例外签收。

## 10. D2 验收标准

- [ ] 7 个资格全部完成 source contract、candidate、人工审核、approved fact。
- [ ] 每个资格当前年度事实可追溯至官方 URL + snapshot 哈希。
- [ ] 未公布/不适用/官方未提供均有测试，无占位事实。
- [ ] 多级别、多回次、CBT 期间、パート合格均有测试。
- [ ] 现有 7 个资格无回归。
- [ ] contract 14 条，未登记资格不会错误返回 verified。
- [ ] release gate baseline 已更新且 `verify:all` 通过（或环境例外有书面批准）。
- [ ] `npm test` / `pytest` / gate 全部通过。
- [ ] 未修改 known gap baseline（除逐项批准的追加）。
- [ ] 未修改生产数据库，未部署。
- [ ] 提交 `P2_D2_ACCEPTANCE_REPORT.md` 后停止，不进入 D3。

## 11. 回滚方案

- 单资格回滚：revert 该资格 commit；删除其 contract 条目与 release baseline 条目。
- 数据回滚：事实与 revision 保留，来源置 `active=false`；不物理删除历史。
- 迁移回滚：additive migration 只插入来源，回滚时删除对应来源记录。
- 路由回滚：恢复 `launchSlugs` 与 Admin review 路由。
- 门禁回滚：恢复 baseline JSON；重跑 `audit:mvp` 确认缺口回到变更前。
- 无生产部署，因此不涉及生产回滚。

## 12. 主要风险与缓解

| 风险                                         | 影响                   | 缓解                                                      |
| -------------------------------------------- | ---------------------- | --------------------------------------------------------- |
| PDF 为主（マンション管理士、管理業務主任者） | 解析不稳定             | D2-0 先确认是否有 HTML 替代；解析器保留原文与人工复核     |
| 多级别范围膨胀（秘書、ビジネス法務）         | 事实数量与页面结构失控 | D2-0 明确级别范围；未批准级别不建事实                     |
| CBT 期间被写成单日                           | 事实失真               | 沿用 `exam_schedule` 文本；`exam_date` 按官方是否公布决定 |
| パート合格被简化为单一合格率                 | 误导                   | 合格基准用文本；不制造单一 pass_rate                      |
| SG 2027 改定                                 | 提前建页/错误事实      | 只做跟踪项；2027 事实等官方公布                           |
| D1 未进 release baseline                     | 新资格不受发布门禁保护 | D2-0 补入并单独审批                                       |
| Web/Admin 路由遗漏                           | 页面 404 或无法审核    | 推荐统一资格清单生成路由                                  |
| 审核工作量                                   | 批次延期或质量下降     | 单资格串行验收；不批量跳过人工审核                        |
| 本地门禁环境不完整                           | 重复环境例外           | D2 前修复 bookkeeping 夹具或使用完整 CI 夹具              |

## 13. 需要所有者批准的决定

1. 批准 D2 范围：第一批剩余 7 个，按 4 + 1 + 2 波次推进。
2. 批准 `field` 新增 `realestate`、`care`。
3. 批准 coverage contract 逐资格追加（7 → 14），不做通用重构。
4. 批准将 `kashikin-shuninsha` 补入 release gate baseline，并为 D2 资格预留条目。
5. 批准 Web/Admin 路由统一清单改造（推荐）或选择手写 7 组入口。
6. 批准秘書検定、ビジネス実務法務検定的级别范围原则（至少 2 級/3 級，其余待 D2-0）。
7. 批准 D2-0 只做来源核验与契约草案；D2-1 编码需在 D2-0 通过后另行开工。

## 14. 停止条件

D2-0 完成后提交来源核验与契约草案，等待批准；未获批准不得进入 D2-1 编码。D2 全部完成后立即停止，不进入 D3。
