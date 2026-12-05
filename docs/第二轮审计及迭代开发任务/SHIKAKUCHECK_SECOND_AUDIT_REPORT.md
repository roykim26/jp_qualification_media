# ShikakuCheck 第二轮网站全面审计报告

-   审计日期：2026-11-27
-   网站：https://shikakucheck.com/
-   仓库：https://github.com/roykim26/jp_qualification_media
-   审计到的最新提交：`bec9892d0b203b845d3e6e4d87ff5d52f13d2c9b`（2026-11-26）
-   范围：线上公开页面、GitHub
    代码与文档、仓库中的数据导出夹具和审计配置。
-   限制：未直接连接生产数据库、生产服务器、GSC/GA4；未取得最新部署
    SHA、最新 CI 完整结果、生产浏览器实测和响应头实测。

## 1. 执行摘要

**总体判断：技术架构和数据工程成熟度高于当前产品体验和数据展示成熟度。项目不需要推倒重来，应先修复数据语义、scope
一致性和公开展示问题，再扩充资格数量。**

系统已具备 source、snapshot、candidate
fact、校验/冲突、人工审核、事实版本、公开事实和 change event
等数据流程。它已不只是静态内容站，而是具备数据治理基础的考试信息聚合产品。

当前主要问题： 1. FP 的 CBT 实施期间等日期可能被错误拆成多个单日考试。
2. FP
费用在首页与目录/详情显示不同，但缺少级别、实施机构、科目或考试方式等适用范围说明。
3. 日程页存在期间拆分、聚合重复或跨年度语义不清。 4.
更新日志出现旧值和新值相同的 no-op 记录。 5.
项目文档与代码状态漂移，admin/collector 生产部署说明不一致。 6. 当前只有
6 个资格，距离约 30 个资格的阶段目标仍有差距。

**建议下一轮先处理 P0 数据链路，不先做 UI 大改，也不先批量导入新资格。**

## 2. 上一轮整改情况

当前线上和仓库可见的改善包括： -
首页、资格目录、比较、日程、合格率、指南、来源和运营者信息等主要页面已形成较完整结构。 -
比较页面支持选择 2--3
个资格，覆盖费用、考试方式、报名期限、受験资格和合格基准等维度。 -
已有非官方站声明、来源说明和运营者信息。 - 代码中已有
ETag/Cache-Control、304、上游 API 超时处理等措施。 - 代码中已有排序参数
noindex、比较内链、点击目标尺寸、404/临时故障区分等改进。 -
`change_events.operator_id` 和 `change_events.reason` 已存在于当前
schema/migration；若旧差距矩阵仍标记未实现，应更新。

代码存在不代表生产已部署。本轮不能确认所有代码改进已上线。

## 3. 线上网站审计

### 3.1 当前覆盖

资格目录仍只有 6 个资格：宅建、行政书士、IT
Passport、基本情報技術者、日商簿記、FP技能検定。用户的阶段目标约为 30
个，建议分批扩展，但质量优先。

### 3.2 P0：FP 费用缺少 scope

审计时首页 FP 卡片显示 20,000 円，目录和详情显示 8,900
円。不能仅凭差异判定金额错误，因为不同级别、实施机构、科目或考试方式可能有不同费用。

真正的问题是页面没有清楚说明金额适用范围，用户无法理解差异。费用事实应保留
qualification、level、provider、component、delivery mode、exam
year/有效期间等
scope。首页若展示摘要，应显示有证据支持的"○○円～"，或明确标注级别/机构/方式。不得把一个
scope 的金额冒充整个资格的统一费用。

### 3.3 P0：FP 日程日期语义错误

线上日程曾将多个 FP
日期作为普通"試験"展示，包括月份首日、末日等日期，并出现"2026-04-01
ほか23件"一类聚合内容。

代码审查发现 `packages/schema/src/calendar.ts` 的转换逻辑主要依赖
factKey 前缀，并从 `normalizedValue` 用正则提取日期，再转成
`exam_date`。这无法可靠区分： - 单日考试 - CBT 实施期间 - 预约窗口 -
报名期间 - 合格发表日 - 制度有效期

建议显式区分
`exam_date`、`exam_period`、`application_open`、`application_deadline`、`booking_open`、`booking_deadline`、`result_date`、`effective_from`、`effective_until`。具体命名可沿用项目规范，但语义必须分离。期间不能拆成两场考试。

### 3.4 P0：日程重复和跨年度混淆

聚合事件和拆分日期可能同时出现，造成重复表达。应建立 canonical event
规则： - 一个事实按真实语义生成一个公开日历事件。 -
期间作为期间展示，不将起止日分别当考试日。 -
只有来源明确列出多个独立考试日才生成多个 `exam_date`。 -
年份依据事实日期确定，不依赖当前年份或页面路由。 -
聚合摘要和明细不得重复占位。

### 3.5 P0：官方确认时间需核查

宅建合格发表日期显示为 2026-11-25，但页面官方确认时间曾显示 2026-01-01
09:00。该组合可疑，应追踪 source、snapshot、fact
revision、review、published fact 和 change
event；但不能仅凭页面认定一定是数据错误。

系统应分别表达： - 官方信息发布日期 - 官方页面最后更新时间 -
ShikakuCheck 抓取/检查时间 - ShikakuCheck 审核确认时间 - ShikakuCheck
对外发布时间

不能将这些时间统一称为"更新日"。

### 3.6 P1：更新日志 no-op

更新日志曾出现"試験日の3日前まで変更可能"→"試験日の3日前まで変更可能"。`services/api/src/public-updates.ts`
查询没有充分过滤前后 `display_value`
相同的记录。应在公开服务层比较最终展示值，过滤 no-op，而非只比较原始
JSON 或在前端隐藏。

### 3.7 可信度

网站已有非官方站声明、官方来源说明、来源快照/差分/审核流程说明、运营者介绍和联系邮箱。这是积极基础。仍应改善时间字段的解释和纠错渠道可见性。官方未公开的数据应标注"公式公開情報なし"，不得推测补齐。

## 4. GitHub 架构与代码审计

### 4.1 架构

主要目录包括： - `apps/web` - `apps/admin` - `services/api` -
`services/collector` - `services/parser` - `packages/schema` -
`packages/db` - `packages/content-rules` - `config` - `fixtures` -
`scripts` - `deploy`

数据流程大体为：

`source → snapshot → candidate_fact → validation/conflict → review → fact_revision → published fact → change_event`

公开 API 主要读取批准事实，来源 URL、域名、snapshot、hash 和 review
等校验存在。

**判断：整体架构方向合理，没有证据表明需要推倒重建。**

### 4.2 日历 schema

`packages/schema/src/calendar.ts`
是首要风险点。文本日期抽取无法判断业务语义，应集中管理 fact 到 calendar
event 的映射，并增加类型约束和回归测试。

### 4.3 更新日志

`services/api/src/public-updates.ts` 应过滤展示值相同的 revision，避免
API 公开无效更新。

### 4.4 比较器粒度

当前比较对象主要以 Qualification 为单位，但 FP
等资格可能包含多个级别、实施机构、科目和方式。长期粒度应逐步细化为：

`Qualification → Level → Provider → Component → DeliveryMode`

本轮至少要明确比较 scope，禁止把不同 scope 的费用和日期混为一个数字。

### 4.5 数据基线

仓库当前生产导出夹具基线： - 1,811 facts - 46 snapshots - 宅建 14 -
行政书士 15 - IT Passport 9 - 基本情報技術者 28 - 日商簿記 1,646 - FP 99

簿记占约 90.9%。因此 facts
总数不能代表资格覆盖均衡或数据质量。以上是仓库夹具基线，不是本轮实时查询生产
DB 的结果。

### 4.6 Known gaps

`config/mvp-audit-baseline.json` 有 47 个 known gap
keys。它们是已知字段/维度缺口，不是 47 条错误数据。应逐项核对当前
schema、migration、API
和测试。已修复的更新状态，未解决的保留为显式技术债。禁止为让 audit
变绿而降低门槛或随意新增 known gaps。

### 4.7 测试与 CI

历史审计记录曾在 2026-11-25 记录 Vitest 31 files / 531 tests、Gate 114
passes。但本轮未能独立确认 2026-11-26 最新 commit 的 CI
完整结果，不能把历史结果当作最新 CI 通过证明。

### 4.8 文档漂移

发现： - README/RUNBOOK 仍有 1,007 facts / 37 snapshots 旧基线。 -
`docs/stage-log.md` 进度停留在较早日期。 -
`docs/next-round-ticket.md`、`docs/transition-handoff.md` 状态过期。 -
`docs/audit/V2_GAP_MATRIX.md` 与当前代码可能不同步。 - README 与 RUNBOOK
对 admin/collector 是否部署生产的描述不一致。

应以实际部署证据为准；无法确认时写"待生产环境确认"。compose
中存在服务不等于生产已运行。

### 4.9 安全与性能

Caddy 配置已有
HSTS、X-Content-Type-Options、X-Frame-Options、Referrer-Policy、Permissions-Policy；审计时未发现
CSP。应盘点站内脚本、字体、图片、API、Analytics 和第三方资源后制定兼容
CSP，不要用 `default-src *`。

代码中已有 Brotli、zstd、gzip、ETag/Cache-Control、304 和 API
超时处理，但生产是否部署和生效仍需验证。

## 5. 产品模式与商业价值

当前产品是免费、免登录的日本资格考试信息聚合与比较工具。优势是官方来源优先、具备审核追溯流程、主要功能入口已形成。短板是资格覆盖少、用户查完即走、比较器偏信息并列而非决策工具、商业模式尚未验证。

建议保留约 30 个资格的目标，按 6 → 10 → 15 → 20 → 30
分批扩展。每批都要通过来源、scope、关键字段、审核和页面展示验收。中长期可考虑考试倒计时、报名截止提醒、收藏、变更提醒和决策型比较。本轮不优先做商业化或大量新增功能。

## 6. SEO 与可用性

继续治理： 1. 年度页面不能成为只有年份标题的空壳页。 2.
官方没有公开合格率时，判断页面是否有足够解释价值，再决定 index/noindex。
3. canonical 统一尾斜杠等 URL 规范。 4. sitemap 只输出应索引的 canonical
URL。 5. 聚合页与年度页避免高度重复。 6. 在真实设备验证移动端 cookie
banner、卡片、日历和比较表。

本轮未重新验证 robots.txt 和 sitemap.xml
的线上响应；历史检查不能当作本轮最新证据。

## 7. 综合评分

以下是基于有限证据的主观审计评分，不是自动化测评分数：

  维度                评分/10 判断
  ----------------- --------- --------------------------------------
  架构设计                8.5 数据流程和模块划分较完整
  工程代码                8.0 有校验、审核和测试基础，仍有语义缺口
  数据工程                8.5 来源、快照、审核、发布链路较成熟
  数据准确性/展示         6.0 FP 日期与费用 scope 问题影响信任
  产品模式                6.5 核心功能具备，但决策价值和留存弱
  可用性                  7.5 页面结构完整，复杂信息表达仍需改进
  可信度                  7.5 来源与非官方声明存在，时间表达需完善
  SEO                     8.0 页面基础较完整，索引治理仍需持续
  商业化                  5.0 变现路径尚未验证
  **总体**            **7.1** **值得继续投入，优先修数据链路**

## 8. 推荐路线

### Sprint A：P0 数据语义与一致性

1.  修复单日、期间、报名、预约、结果日期语义。
2.  修复 FP 费用 scope。
3.  修复重复日期和跨年度事件。
4.  核查官方确认、抓取、审核和发布时间。

### Sprint B：P1 更新与比较

1.  过滤 no-op revision。
2.  区分官方更新时间和站内更新时间。
3.  比较器明确 scope，避免跨级别/实施机构混比。

### Sprint C：P1 数据质量与项目治理

1.  建立内部数据质量评分。
2.  复核 47 个 known gap keys。
3.  同步 README、RUNBOOK、stage log、handoff 和 gap matrix。
4.  明确 admin/collector 生产部署状态。
5.  评估并配置兼容 CSP。

### Sprint D：P2 产品增长

1.  分批扩展资格至约 30 个。
2.  升级比较器为决策工具。
3.  治理年度页、薄页面、canonical 和 sitemap。
4.  增加免登录回访机制。
5.  有流量和行为证据后再测试商业化。

## 9. 证据边界与最终结论

本轮检查了线上公开页面和 GitHub 仓库，但没有直接验证生产 DB、生产部署
SHA、最新
CI、GSC/GA4、生产响应头和真实移动设备体验。因此报告区分线上观察、代码审查推断和待生产确认事项。

**结论：ShikakuCheck 不需要推倒重做。下一轮先修复
`calendar → fact scope → revision → public display` 这条链路。**
日期语义、费用适用范围、更新时间和更新日志可信后，再扩大资格覆盖面，避免把现有问题复制到更多资格上。
