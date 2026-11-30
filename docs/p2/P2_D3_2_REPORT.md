# P2 D3-2 情報処理安全確保支援士 实施报告

- 状态：**D3-2 完成**
- 日期：2026-11-30（Asia/Shanghai）
- 依据：[P2_D3_SOURCE_CONTRACTS.md](./P2_D3_SOURCE_CONTRACTS.md)
- 边界：未采集/未修改生产库；未做 2027 年度新制度科目事实；未修改既有资格事实与 known gap baseline；未部署

## 1. 完成范围

| 项目              | 结果                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------ |
| 资格              | `information-security-specialist`（情報処理安全確保支援士）                          |
| 官方来源          | 7 个已登记、7 个已采集、7 个已入库                                                   |
| 候选事实          | 27 条                                                                                |
| 人工审核          | 27 approve + 0 reject                                                                |
| 正式事实          | 27 条 approved                                                                       |
| coverage contract | 15 → 16                                                                              |
| launchSlugs       | 15 → 16                                                                              |
| release baseline  | 16 个资格，`expectedFacts=27`                                                        |
| 模型              | 单一资格 `information-security-specialist:single`，科目 A-1/A-2/B 用 `examComponent` |

## 2. 官方来源与快照

| source                                               | URL                                                                          | 用途                                   | 入库 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------- | ---- |
| `source:information-security-specialist:exam`        | https://www.ipa.go.jp/shiken/kubun/sc.html                                   | 考试方式、科目、时间、题数、题型       | 是   |
| `source:information-security-specialist:schedule`    | https://www.ipa.go.jp/shiken/2026/ap_koudo_sc_kikan.html                     | 后期报名、科目实施期间、合格发表、考场 | 是   |
| `source:information-security-specialist:application` | https://www.ipa.go.jp/shiken/mousikomi/moushikomi.html                       | 报名方式（CBT 会場・日時选择）         | 是   |
| `source:information-security-specialist:fee`         | https://www.ipa.go.jp/shiken/mousikomi/schedule.html                         | 受験手数料 7,500 円（非课税）          | 是   |
| `source:information-security-specialist:outline-pdf` | https://www.ipa.go.jp/shiken/syllabus/rcu1hd00000141gq-att/youkou_ver5_6.pdf | 各科目配点、基准点与不採点规则         | 是   |
| `source:information-security-specialist:eligibility` | https://cbt-s.com/examinee/ap_koudo_sc_r8cbt-faq/detail/9114.html            | 受験资格（年龄・国籍等无限制）         | 是   |
| `source:information-security-specialist:statistics`  | https://www.ipa.go.jp/news/2025/shiken_20251225.html                         | 令和7年度秋期 応募/受験/合格/合格率    | 是   |

D3-0 中合格基准为 B 级（仅规则 PDF）；本次直接解析 IPA 試験要綱 PDF，升级为 A 级。受験资格 IPA 主站未登载，采用官方 CBT 运营方（CBT Solutions，与既有 SG 资格同源）FAQ 明细页。

## 3. 当前回次事实（令和8年度 後期，2026）

| 字段     | 值                                                                            |
| -------- | ----------------------------------------------------------------------------- |
| 报名     | 2027-01-27～2027-02-27                                                        |
| 科目实施 | 科目A-1・A-2：2027-02-20～2027-03-02；科目B：2027-03-16～2027-03-28           |
| 合格发表 | 2027年6月頃（予定，`text`）                                                   |
| 费用     | 7,500円（非课税）                                                             |
| 考试方法 | CBT方式（Computer Based Testing）                                             |
| 科目     | 科目A-1／科目A-2／科目B                                                       |
| 科目A-1  | 50分／出题30问・解答30问／多肢选择式（四肢择一）                              |
| 科目A-2  | 40分／出题25问・解答25问／多肢选择式（四肢择一）                              |
| 科目B    | 150分／出题4问・解答2问／记述式                                               |
| 受験资格 | 年龄・国籍等无限制（任何试验区分均可报考）                                    |
| 考场     | CBT 会场各自设定实施日与时间段，按会场预约枠选择；会场一览于报名开始前公告    |
| 合格基准 | 各科目 100 点满分、60 点基准；科目A-1・A-2 基准点未达则科目B 不採点并判不合格 |

## 4. 历史统计（令和7年度秋期，官方全国数据）

| 回次          | 応募   | 受験   | 合格  | 合格率 |
| ------------- | ------ | ------ | ----- | ------ |
| 令和7年度秋期 | 26,385 | 18,816 | 4,199 | 22.3%  |

**口径说明**：取自 IPA 合格発表页的全国合计，`statistics_methodology` 记录为「令和7年度秋期 情報処理安全確保支援士試験の応募者数・受験者数・合格者数・合格率」。统计为 `post_event`，不参与覆盖门禁。

## 5. 审核链

- 采集器只写入 `pending_review`，候选 ID 含 `exam_component`，避免同科目多组件冲突；
- 7 个来源入库，共 27 条候选；
- 通过 admin review API 逐条审核，reviewer=`owner`，理由为核对 IPA sc.html、申込受付期间页、受験手数料页、試験要綱 PDF、CBT 问答与合格发表统计页；
- 27 条全部 approve，未直接写 production fact。

## 6. 测试与门禁

| 命令                       | 结果                                                                           |
| -------------------------- | ------------------------------------------------------------------------------ |
| `npm run build`            | 通过                                                                           |
| `npm test`                 | 602 passed                                                                     |
| `npm run test:python`      | 297 passed                                                                     |
| `npm run test:verify-gate` | 通过（134 passed / 0 failed）                                                  |
| `npm run verify:all`       | 16 个资格，15 通过；SC 27 facts、5 个页面 200、coverageGaps `[]`、API verified |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；SC 缺口 0、issues `[]`                         |

`verify:all` 唯一失败为既有 bookkeeping 本机库回归下限（869 < 1646），与本资格无关。`audit:mvp` 的日期提示（calendar 维度 score 100、missing 空）为规则性说明，非本资格缺陷。

## 7. 页面断言

| 页面                                                     | 结果                                            |
| -------------------------------------------------------- | ----------------------------------------------- |
| `/shikaku/information-security-specialist/`              | 200；含情報処理安全確保支援士、7,500、2027年6月 |
| `/shikaku/information-security-specialist/2026/`         | 200；含情報処理安全確保支援士、2027年           |
| `/shikaku/information-security-specialist/application/`  | 200；含情報処理安全確保支援士、7,500            |
| `/shikaku/information-security-specialist/exam-content/` | 200；含情報処理安全確保支援士、150分、30問      |
| `/shikaku/information-security-specialist/pass-rate/`    | 200；含情報処理安全確保支援士、22.3%            |

负向断言：概况页只展示 2026 回次事实，不含 2025 统计的 22.3%（历史统计仅在通过率页）；未把 2027 年度新制度科目写入本回次。

## 8. 未闭合项

1. 科目B 合格判定含「A-1・A-2 未達则不採点」规则，已写入 `a1`/`a2` 的 `passing_standard` 展示值与证据；如需独立规则事实可后续新增 `scoring_method`。
2. 2027 年度起可能改制，仅按 `examYear` 版本化，不提前建新科目事实。
3. `result_date` 为「2027年6月頃（予定）」的月份粒度，官方未给具体日，按 `text` 记录。
4. `audit:mvp` / `verify:all` 的 bookkeeping 环境例外仍在，与本资格无关。
