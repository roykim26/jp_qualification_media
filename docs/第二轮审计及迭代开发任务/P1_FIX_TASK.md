# P1_FIX_TASK.md --- ShikakuCheck 可信度、数据治理与工程维护任务

> 网站：https://shikakucheck.com/\
> 仓库：https://github.com/roykim26/jp_qualification_media\
> 优先级：P1，在 P0 完成后执行\
> 目标：提升更新记录、比较器
> scope、数据质量审计、项目文档和安全配置的可靠性。

## 0. 前置条件

1.  `P0_FIX_TASK.md` 已完成并通过验收。
2.  先阅读当前仓库 Agent 规则、README、RUNBOOK 和测试。
3.  不撤销 P0 的数据语义修复。
4.  不为通过 audit 降低校验门槛或扩大 known gaps。
5.  没有生产证据时，不得声称已部署。
6.  按 P1-01 至 P1-07 顺序执行，每项完成后运行相关测试。

---

## P1-01：过滤公开更新日志中的 no-op revision

### 问题

线上更新日志出现过旧值与新值相同的记录，例如"試験日の3日前まで変更可能"→"試験日の3日前まで変更可能"。审计发现
`services/api/src/public-updates.ts` 未充分过滤前后 `display_value`
相同的 revision。

### 修复要求

1.  检查 revision/change event 生成和公开查询全流程。
2.  在最合适的服务层统一过滤，不只在前端隐藏。
3.  比较最终用户可见的 `display_value_before` 与 `display_value_after`。
4.  处理 null、空字符串、格式化数字、日期格式、空白和本地化显示。
5.  原始 JSON 不同但最终显示值相同，仍视为 no-op。
6.  有效更新保留来源、时间和审核信息。
7.  不删除历史 revision，只控制公开展示。

### 测试与验收

- A → A：不公开。
- A → B：公开。
- 原始 JSON 不同但 display value 相同：不公开。
- null → A：按明确规则处理。
- 日期/金额格式归一后相同：不公开。

公开 API 和页面均不再出现 A → A，有效更新正常显示。

---

## P1-02：统一时间标签与定义

### 问题

用户可能无法区分官方发布日期、官方页面更新时间、抓取时间、审核确认时间和站内发布时间。

### 修复要求

1.  复用 P0 已明确的时间定义。
2.  建立全站统一时间标签和格式化方法。
3.  不再把所有时间称为"更新日"或"确认时间"。
4.  官方未提供的时间显示未公开/不显示，不以抓取时间代替。
5.  统一 JST/UTC 处理和日期格式。
6.  检查首页、详情、更新日志、来源页和日程页。

### 验收

同一字段在不同页面含义一致；时间标签都能追溯到明确数据字段。

---

## P1-03：比较器明确 scope，避免混合比较

### 问题

比较器主要以 Qualification
为单位，但部分资格有多个级别、实施机构、科目和考试方式。直接比较资格级别上的单一费用/日期可能混合不同
scope。

### 修复要求

1.  检查比较 API 和页面聚合逻辑。
2.  费用、考试日期、报名期限、方式、合格率等保留
    level/provider/component/deliveryMode 等 scope。
3.  scope 不一致时标记"适用范围不同"或拆分显示，不生成误导性差异结论。
4.  对 FP 等多级别资格提供明确级别/实施机构选择，或分组展示。
5.  官方没有数据时显示"公式公開情報なし"或项目统一缺失状态。
6.  不把不同 provider 的合格率简单平均，不把不同级别费用合并。
7.  复用现有组件和 API，避免无关 UI 重构。

### 验收

- 比较项能看出级别/provider/方式。
- 不同 scope 的费用和日期不混成一个值。
- 缺失数据不显示为 0。
- 现有 6 个资格无回归问题。

---

## P1-04：建立内部数据质量评分

### 问题

仓库夹具基线约 1,811 facts / 46 snapshots，其中簿记约 1,646 条，占约
90.9%。facts 总量掩盖了资格覆盖不均、scope 不完整和新鲜度问题。

`config/mvp-audit-baseline.json` 中 47 个 known gap keys
是字段/维度缺口键，不是 47 条错误事实。

### 目标与建议维度

建立内部、可解释的数据质量报告，维度包括： - Source
completeness：来源完整性 - Scope completeness：适用范围完整性 -
Freshness：数据新鲜度 - Consistency：跨页面/API 一致性 -
Coverage：资格和关键字段覆盖度 - Review status：审核状态 - Calendar
semantic correctness：日历语义正确性

### 修复要求

1.  先检查现有 audit 工具，优先扩展而非另建重复系统。
2.  每个维度输出分母、分子、缺失项和扣分原因。
3.  不得用 facts 数量直接加分。
4.  区分"不适用、官方未公开、尚未采集、审核中"，不要全部算成错误。
5.  第一阶段仅供内部使用，不必公开到网站。
6.  门禁区分 blocking error、warning 和已知债务。
7.  新增未知缺口必须能被 audit 检出，不能自动加入 baseline。

### 验收

生成可重复执行的报告，能够按资格查看质量并解释缺口。

---

## P1-05：复核 47 个 known gap keys 与 gap matrix

### 问题

`config/mvp-audit-baseline.json` 有 47 个 known gap keys，部分 gap
matrix 状态可能未同步当前
schema/migration。已知例子：`change_events.operator_id` 和
`change_events.reason` 已存在于当前 schema 与
migration，旧矩阵可能仍标为未实现。

### 修复要求

1.  导出完整 gap key 列表。
2.  逐项检查数据库 schema、migration、应用 schema/types、API
    使用、实际数据填充和测试覆盖。
3.  分类为已修复、部分实现、仍未实现、不适用、需要人工确认。
4.  只有有代码、migration、测试或数据证据时才标记已修复。
5.  更新 `config/mvp-audit-baseline.json`、`docs/audit/V2_GAP_MATRIX.md`
    和相关说明。
6.  保留真实缺口，不为 audit 通过而删除。
7.  明确说明 47 是 gap keys，不是错误事实数量。

### 验收

baseline 与 gap matrix 一致；每个 gap 有状态和证据；新增 unknown gap
仍触发门禁。

---

## P1-06：同步项目文档与部署状态

### 问题

文档存在状态漂移： - README/RUNBOOK 仍有 1,007 facts / 37 snapshots
旧基线。 - `docs/stage-log.md` 进度记录过期。 -
`docs/next-round-ticket.md` 和 `docs/transition-handoff.md` 状态过期。 -
`docs/audit/V2_GAP_MATRIX.md` 与代码可能不同步。 - README 与 RUNBOOK 对
admin/collector 是否部署生产的描述不一致。

### 修复要求

1.  检查当前目录和文档，不盲目覆盖。
2.  更新可验证基线；若是 Git
    夹具数据，明确标为"仓库导出夹具基线"，不能写成实时生产 DB。
3.  更新最新 commit、日期、资格数量、facts、snapshots、known
    gaps、已完成事项和待办。
4.  统一 README、RUNBOOK、stage log、next-round ticket、transition
    handoff 和 gap matrix。
5.  检查 `deploy/docker-compose.prod.yml`、Caddy
    路由、部署脚本和实际部署说明。
6.  compose 中存在服务不等于生产已运行；无法确认时写"待生产环境确认"。
7.  将 P0/P1 完成情况和未完成事项写入 stage log。
8.  保留历史决策背景。

### 验收

文档间无明显冲突；生产状态声明有证据；旧基线被更新或标注为历史数据。

---

## P1-07：评估并配置 CSP

### 问题

Caddy 配置已有
HSTS、X-Content-Type-Options、X-Frame-Options、Referrer-Policy、Permissions-Policy；审计时未发现
CSP。

### 修复要求

1.  盘点脚本、样式、图片、字体、API、Analytics 和第三方资源。
2.  先考虑 report-only 验证阶段。
3.  制定最小权限 CSP，不得使用 `default-src *`。
4.  明确
    script-src、style-src、img-src、font-src、connect-src、frame-ancestors、base-uri、form-action
    等策略。
5.  如需 nonce/hash，采用与项目框架兼容且可维护的方案。
6.  检查 Caddy header 配置对各类响应是否生效。
7.  记录第三方资源变更时的 CSP 维护方法。

### 验收

首页、搜索、详情、比较、日程、指南和可验证的管理页面正常；图片、字体、API、Analytics
正常；控制台没有未处理 CSP
violation；策略没有不必要的任意来源；提供验证记录和回滚方法。

---

## 8. 回归与工程验证

回归页面：首页、资格目录、资格详情、日程、比较器、更新日志、合格率、来源说明、运营者信息、API，以及当前环境可验证的管理后台。

先识别真实 package scripts，再运行： - 相关单元测试 - API/schema 测试 -
typecheck - lint - production build - `audit:mvp` 或等价审计 - CSP
响应头与浏览器控制台验证

不得把未执行的命令报告为通过。

## 9. 最终交付报告

每项任务报告：

```text
任务编号：
问题：
根因：
修改文件：
修改内容：
API/schema/DB 是否变化：
Migration：
新增或更新测试：
测试命令与结果：
audit 结果：
生产部署影响：
回滚方案：
未解决事项：
```

最终汇总：P1 状态、修改文件、测试结果、known gaps
前后差异、文档更新清单、CSP 策略和验证结果、生产部署要求、未解决风险。

## 10. 不包含的工作

本轮不做： - 批量扩充资格到 30 个 - 大规模 UI 重做 - 登录/会员体系 -
广告或订阅系统 - 个性化推荐系统的大规模重构 - 大规模 SEO 内容扩张

P1 的目标是让现有数据和工程状态更可信、更可维护，而不是增加功能数量。
