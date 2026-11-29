# P2_D1_START_TASK.md

# ShikakuCheck P2 D1 正式开工任务

- 状态：**批准后执行**
- 任务：`D1 貸金業務取扱主任者` 完整资格接入试点
- 前置文件：`P2_D1_PRECHECK.md`
- 目标：验证一个新资格从「官方来源 → 采集 → 候选事实 → 人工审核 → 批准事实 → coverage contract → 公开视图 → 页面 → 回归验收」的完整闭环。
- 本任务不是通用架构重构，也不是批量扩展 D2。

---

## 0. 开工授权与严格边界

### 0.1 本任务已批准

批准 D1 正式开发，并批准：

1. 貸金業務取扱主任者作为 D1 试点资格。
2. 仅新增该资格所需的**最小 coverage contract 变更**。
3. 完成该资格的主数据、官方来源登记、采集/解析、候选事实、人工审核、公开视图和页面接入。
4. 为 D1 编写必要的测试和验收证据。
5. 在本机/测试环境完成完整回归。

### 0.2 明确禁止

除非另行获得书面批准，不得：

- 重构通用 coverage contract 机制；
- 修改 `requiredLevel` 枚举或整体语义；
- 增加 `region` 维度；
- 修改已批准的 18 个核心资格名单；
- 自动加入 6 个条件替补；
- 自动加入税理士 / 中小企业诊断士；
- 修改 known gap 基线；
- 修改现有 6 个生产资格的事实数据；
- 修改生产数据库；
- 部署生产环境；
- 将官方核验事实直接写入正式 published fact，绕过人工审核；
- 为了“凑字段”把未公布数据写成 0、未定、去年日期或推测值；
- 将第 21 回结果提前写入事实；
- 将第 22 回未公布日程写成事实；
- 把第 21 回日期/费用跨年度复制为第 22 回数据；
- 顺手进行全站 freshness / stale-source 架构重构。

### 0.3 唯一允许的 coverage contract 变更

只允许增加 D1 资格所需的最小登记项：

- `qualificationSlugs` 增加 `kashikin-shuninsha`
- `qualifications` 增加该资格对应的 requirements
- 如果当前实现存在资格数量长度校验，仅将 6 调整为 7
- 不改变既有资格的 requirements 语义
- 不改变通用发布机制

如果实现过程中发现必须修改通用 contract 机制才能完成 D1，**立即停止该部分并报告，不得自行扩展范围。**

---

# 1. D1 实施目标

完成：

> `kashikin-shuninsha` 从资格主数据到公开页面的完整试点闭环。

必须覆盖：

1. 资格主数据
2. 官方来源登记
3. 来源契约
4. 受控采集
5. 解析
6. candidate fact
7. validation / conflict
8. 人工 review
9. approved fact
10. coverage contract
11. public view
12. Web 页面
13. 历史回次
14. 日程 / 比较 / 更新日志涉及该资格的必要接入
15. 测试与回归

---

# 2. D1-0 开工前必须完成的事实核验

在正式写入 seed / candidate fact 前，先完成以下官方来源核验。

## 2.1 必须核验

### A. 报考资格 eligibility

必须读取并记录官方 WEB-BOOK / 实施要领中的报考资格规则。

前置检查文件已明确：

- `eligibility` 字段存在；
- 本轮尚未完成官方核验；
- 不得沿用二手资料。

因此：

**eligibility 是 D1-1 的必做前置项。**

### B. 第 21 回考试生命周期

确认并按来源记录：

- 考试日：2026-11-15
- 报名窗口：2026-07-01～2026-09-10 17:00
- 缴费期限：2026-09-14
- 准考证发送：2026-10-23
- 成绩公布：2027-01-12 09:00 予定
- 费用：8,500 円
- 考试方式：笔记 / mark sheet / 50题 / 4肢択一 / 120分钟
- 第20回合格基准：50题中31题
- 第20回统计：申込 11,371 / 受験 9,878 / 合格 3,208 / 合格率 32.5%
- 第1～20回历史结果

以上数据必须以官方来源重新核验后再进入 D1 数据流程，不得仅以本任务文档作为事实来源。

### C. 第 22 回

截至 D1 开工前：

- 不得假设已经公布；
- 不得创建第 22 回考试日期；
- 如果官方尚未公布，应明确表示“未公布 / 未发布”，而不是写成空值事实或推测日期。

---

# 3. 官方来源与数据处理规则

必须遵循现有数据流程：

```text
official source
    ↓
snapshot
    ↓
candidate_fact
    ↓
validation / conflict
    ↓
manual review
    ↓
fact_revision
    ↓
published fact
    ↓
change_event
```

要求：

- 官方 URL 必须记录；
- snapshot 必须可追溯；
- candidate fact 与 approved fact 不混淆；
- 未人工批准的数据不得进入公开正式事实；
- 冲突事实不得静默覆盖；
- 每个动态事实必须有适用年度 / 回次；
- 历史事实不得被下一年度覆盖。

---

# 4. D1 数据模型实施要求

## 4.1 资格主数据

新增：

```text
slug: kashikin-shuninsha
```

名称、别名、field、category 按现有 schema 规范填写。

不得新增未经批准的 `region` 维度。

## 4.2 字段

优先复用现有字段：

- `exam_date`
- `application_open`
- `application_deadline`
- `payment_deadline`
- `result_date`
- `fee`
- `exam_method`
- `question_format`
- `question_count`
- `exam_time`
- `passing_standard`
- `exam_subjects`
- `venue_rule`
- `eligibility`
- `exam_year`
- `exam_session`
- `source_url`
- `official_verified_at`

如果发现现有字段无法表达某项 D1 事实：

**先报告字段缺口，不得直接新增通用 schema。**

---

# 5. 历史回次处理

D1 必须考虑同一年多个回次。

已知：

- 第 1～3 回均属于 2009 年。

因此：

- 数据库继续使用 `exam_year + exam_session` 区分回次；
- 不得假设 `exam_year` 单独可以唯一标识考试；
- 公开历史展示必须避免同年度多个回次互相覆盖；
- 比较器、日历等涉及考试日期的视图不得混淆回次。

除非测试证明现有实现已经正确，否则在 Web 展示层按：

```text
年度 + 回次
```

隔离。

**不要因为该问题重构数据库模型。**

---

# 6. coverage contract 实施要求

只做最小新增。

必须确保：

- D1 资格已登记；
- 每个必要字段有对应 requirement；
- `required / conditional / post_event / not_applicable / optional`
  的语义沿用现有机制；
- 不修改其他资格 contract；
- 未公布字段继续使用现有 `post_event` / `only_when_officially_published` 语义；
- 不通过新增枚举解决问题。

特别注意：

### 成绩未公布

第21回成绩目前不能作为事实。

应允许：

- `result_date` 存在；
- pass rate / pass count 等成绩统计尚不存在；
- 页面显示“公布待定 / 官方尚未公布”等正确状态；
- 不创建占位事实。

### 不适用

不得人为创建事实。

### 官方未提供

继续保持 required 缺口，不得静默降级为 optional。

---

# 7. stale-source / 动态过期规则

D1 需要处理该资格的来源状态，但**不要进行全站 freshness 架构重构**。

## D1 必须实现

如果 D1 来源失效：

- 不删除最后已知值；
- 保留历史 revision；
- 页面不得继续把失效来源对应数据无条件显示为当前有效；
- 至少显示：
  - 适用年度；
  - 最后核验时间；
  - 来源状态；
  - 官方 URL。

如果现有 `stale_source` 路径实现成本很小，可接入现有类型。

## 动态字段

对当前年度的：

- 考试日
- 报名窗口
- 费用
- 成绩公布

不得跨年度沿用。

已有 staleness 规则继续复用，不重新设计全站规则。

---

# 8. 允许修改的文件范围

以下文件可根据实际实现需要修改：

### Schema

```text
packages/schema/src/index.ts
packages/schema/src/qualifications.ts
```

### Coverage contract

```text
packages/schema/src/data-coverage-contract.ts
config/data-coverage-contract.json
```

仅用于最小 D1 contract 新增。

### Seed

```text
packages/db/src/seed.ts
```

### DB migration

新增 additive migration，例如：

```text
packages/db/migrations/0035_kashikin_sources.sql
```

实际编号以仓库当前 migration 顺序为准。

禁止破坏性生产迁移。

### Collector

例如：

```text
services/collector/src/collector/capture_kashikin.py
```

以及必要解析器 / pytest。

必须使用官方来源。

### API

```text
services/api/src/public-facts.ts
services/api/src/public-view.ts
```

仅为 D1 所需状态、来源状态和公开视图接入。

### Web

```text
apps/web/src/render.ts
```

用于：

- launch slug
- 官方链接
- D1 页面
- 回次展示
- 历史表
- 必要状态徽标

### Tests

```text
tests/public-api.test.ts
tests/web-render.test.ts
tests/data-coverage-contract.test.ts
```

以及采集器 pytest。

### Docs

新增：

```text
docs/p2/P2_D1_SOURCE_CONTRACT.md
```

用于记录：

- 官方来源
- 字段口径
- 回次
- 历史数据规则
- 更新与失效规则

---

# 9. 明确禁止修改的内容

除非发现阻塞 D1 的真实原因并先报告，否则不得修改：

```text
known gap baseline
```

不得：

- 批量修改现有资格；
- 修改 18 个资格名单；
- 增加条件替补；
- 增加税理士；
- 增加中小企业诊断士；
- 增加 region；
- 重构 coverage contract；
- 重构 `requiredLevel`；
- 重构全站 staleness；
- 改生产数据库；
- 部署生产。

---

# 10. 测试要求

D1 完成后必须至少通过以下测试。

## 10.1 语义回归

保持已有：

```text
npx vitest run tests/public-api.test.ts --pool=threads --poolOptions.threads.singleThread
node --test scripts/verify-lib.test.mjs
```

此前基线：

```text
30 passed
18 passed
```

D1 不得破坏。

## 10.2 Contract

验证：

- `kashikin-shuninsha` 已登记；
- requirements 完整；
- 资格数量从 6 → 7 的变化仅来自本次新增；
- 未登记资格不会错误返回 verified。

## 10.3 生命周期

必须测试：

### 场景 1

第21回考试已经结束。

### 场景 2

第21回成绩尚未公布。

### 场景 3

第21回报名已经截止。

### 场景 4

第22回日程尚未公布。

### 场景 5

第21回成绩尚未公布时：

```text
pass_rate
pass_count
```

等字段不得被制造。

### 场景 6

来源失效后：

```text
last known value
+
适用年度
+
最后核验时间
+
来源状态
```

必须可追溯。

### 场景 7

同一年多回次不会互相覆盖。

### 场景 8

恢复新官方来源并人工批准后，旧值仍可追溯，新值成为当前值。

---

# 11. 回归测试

必须执行：

```text
verify:all
audit:mvp
test:verify-gate
vitest
pytest
format:check
```

要求：

- 现有 6 个资格不出现回归；
- D1 新资格不出现虚假 verified；
- 不新增未授权 known gap；
- 不修改 baseline；
- 不产生生产部署。

---

# 12. 人工审核要求

任何正式事实进入公开数据前，必须经过：

```text
candidate
    ↓
pending_review
    ↓
manual approve
    ↓
published
```

禁止：

```text
official page
    ↓
直接写 production fact
```

如果 D1 使用自动采集器：

- 采集器只能产生候选事实；
- parser 不等于 approval；
- 自动化不能替代人工审核。

---

# 13. Git / 交付要求

完成 D1 后不要直接部署。

提交：

1. Git diff / commit 范围；
2. 修改文件清单；
3. 官方来源清单；
4. snapshot / candidate fact / approved fact 统计；
5. 测试命令和实际输出；
6. 页面 HTML / 截图断言；
7. coverage contract 变更 diff；
8. 是否修改 known gap baseline；
9. 是否修改 production DB；
10. 是否部署；
11. 未闭合问题；
12. D1 PASS / FAIL 建议。

如果有任何“为了实现 D1 而修改通用机制”的情况，必须单独列出：

```text
原因
修改内容
影响范围
为什么不能采用最小方案
回滚方法
```

并停止继续扩大修改。

---

# 14. 完成标准

D1 只有同时满足以下条件才可以提交 PASS：

- [ ] eligibility 已通过官方来源核验；
- [ ] 第21回核心事实通过官方来源核验；
- [ ] 第21回成绩未被提前写入；
- [ ] 第22回未公布日程没有被伪造；
- [ ] candidate fact 与 approved fact 分离；
- [ ] 人工审核链真实执行；
- [ ] 最小 coverage contract 已正确登记；
- [ ] public view 不会因缺少 contract 而错误返回 verified；
- [ ] 第21回生命周期状态正确；
- [ ] 同年度多回次不会覆盖；
- [ ] 来源失效场景符合 D1 要求；
- [ ] 现有 6 个资格全部回归通过；
- [ ] `verify:all` 通过；
- [ ] `audit:mvp` 通过；
- [ ] `vitest` 通过；
- [ ] `pytest` 通过；
- [ ] `format:check` 通过；
- [ ] known gap baseline 未被修改；
- [ ] production DB 未修改；
- [ ] production 未部署。

---

# 15. D1 完成后的停止条件

D1 完成后：

**立即停止。**

不要自动进入 D2。

必须提交：

```text
P2_D1_ACCEPTANCE_REPORT.md
```

等待项目所有者人工验收。

只有 D1 明确 PASS 后，才允许讨论 D2 的 7 个资格。

---

# 16. 最终执行原则

本任务的核心不是“把一个资格加进网站”。

而是验证：

> **ShikakuCheck 是否具备可重复、可审计、可回滚地新增资格的能力。**

因此：

**宁可少做，也不要绕过数据审核、coverage contract、生命周期语义和回归门禁。**

任何不确定项：

> **先报告、再决策，不自行扩大范围。**
