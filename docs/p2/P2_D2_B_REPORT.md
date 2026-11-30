# P2 D2-B 单资格验收报告：情報セキュリティマネジメント

- 状态：**D2-B 完成**
- 日期：2026-11-30（Asia/Shanghai）
- 依据：[P2_D2_SOURCE_CONTRACTS.md](./P2_D2_SOURCE_CONTRACTS.md)、[P2_D2_A_4_REPORT.md](./P2_D2_A_4_REPORT.md)
- 边界：未修改既有 11 个资格事实、未修改 known gap baseline、未部署、未写生产数据库

## 1. 完成范围

| 项目                    | 结果                                                              |
| ----------------------- | ----------------------------------------------------------------- |
| 资格                    | `information-security-management`（情報セキュリティマネジメント） |
| 官方来源                | 6 个已登记、6 个已采集、6 个已入库                                |
| 候选事实                | 17 条                                                             |
| 人工审核                | 17 approve + 0 reject                                             |
| 正式事实                | 17 条 approved                                                    |
| revision / change event | 17 / 17                                                           |
| coverage contract       | 11 → 12                                                           |
| launchSlugs             | 11 → 12                                                           |
| release baseline        | 12 个资格，SG `expectedFacts=17`                                  |

## 2. 官方来源与快照

| source                                              | URL                                                                            | 用途                               | 入库 |
| --------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------- | ---- |
| `source:information-security-management:exam`       | https://www.ipa.go.jp/shiken/kubun/sg.html                                     | 考试时间、题数、出题形式、考试方式 | 是   |
| `source:information-security-management:criteria`   | https://www.ipa.go.jp/shiken/kubun/sg/outline.html                             | 合格基准、IRT 采点、科目构成       | 是   |
| `source:information-security-management:schedule`   | https://www.ipa.go.jp/shiken/mousikomi/cbt_sg_fe.html                          | 通年 CBT、暂停/再开、申込方法      | 是   |
| `source:information-security-management:fee`        | https://www.ipa.go.jp/shiken/kubun/sg/about.html                               | 受験手数料                         | 是   |
| `source:information-security-management:cbt`        | https://cbt-s.com/examinee/examination/sg                                      | 受験資格、会場规则                 | 是   |
| `source:information-security-management:statistics` | https://www.ipa.go.jp/shiken/reports/ps6vr7000001lzik-att/202610_sg_toukei.pdf | 令和7年度 応募/受験/合格/合格率    | 是   |

SG 是通年 CBT，没有单一 `exam_date`、报名开始/截止日或成绩公布日；这些字段在 contract 中为 `not_applicable`，不建事实。考试安排统一写入 `exam_schedule`，包含 2026-12-28 暂停与 2027-01 下旬再开。

## 3. 已批准事实

### 2026年度（当前）

| 字段               | 值                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| exam_schedule      | CBT方式により年間を通じて随時実施（受験申込時に試験日時・会場を選択）。2026年12月28日から一時休止し、2027年1月下旬に再開予定。 |
| application_method | CBT試験申込（受験者登録後、試験日時・会場を選択）                                                                              |
| exam_method        | CBT方式（Computer Based Testing）                                                                                              |
| exam_time          | 120分                                                                                                                          |
| question_count     | 60問                                                                                                                           |
| question_format    | 科目A：多肢選択式（四肢択一）、科目B：多肢選択式                                                                               |
| exam_subjects      | 科目A（情報セキュリティの知識）・科目B（ケーススタディによる実践力）                                                           |
| passing_standard   | 総合評価点600点／1,000点満点（IRT方式、基準点以上で合格）                                                                      |
| scoring_method     | IRT（項目応答理論）に基づいて評価点を算出                                                                                      |
| fee                | 7,500円（消費税込み）                                                                                                          |
| eligibility        | どなたでも受験可能                                                                                                             |
| venue_rule         | 専用会場（試験開始30分前開場、開始15分前までに集合）                                                                           |

### 2025年度（令和7年度，历史）

| 字段                   | 值                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| applicants             | 50,226人                                                                                 |
| examinees              | 45,924人                                                                                 |
| passed                 | 32,141人                                                                                 |
| pass_rate              | 70.0%                                                                                    |
| statistics_methodology | 令和7年度 情報処理技術者試験 統計資料（令和8年10月分・情報セキュリティマネジメント試験） |

令和8年度统计仅到 2026 年 10 月，属于年度中途值，未作为年度合计事实入库。

## 4. 审核链

- 采集器只写入 `pending_review`；
- 6 个来源入库，共 17 条候选；
- 通过 admin review API 逐条审核，reviewer=`owner`，理由为逐项核对 IPA 官方試験概要、出題内容、CBT 案内、手数料页与令和7年度统计资料原文；
- 17 条全部 approve，未直接写 production fact。

## 5. 测试与门禁

| 命令                       | 结果                                                             |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run build`            | 通过                                                             |
| `npm test`                 | 601 passed                                                       |
| `npm run test:python`      | 281 passed                                                       |
| `npm run test:verify-gate` | 通过（fail 0）                                                   |
| `npm run verify:all`       | 12 个资格，11 通过；SG 17 facts、5 个页面 200、coverageGaps `[]` |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；SG 缺口 0                        |
| Prettier（D2 变更文件）    | 通过                                                             |

## 6. 页面断言

| 页面                                                  | 结果                                                                                                               |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `/shikaku/information-security-management/`           | 200；含情報セキュリティマネジメント、7,500、600点、120分、60問、CBT、2026年12月28日、2027年1月下旬、`公式確認済み` |
| `/shikaku/information-security-management/pass-rate/` | 200；含 70.0%、50,226、45,924、32,141                                                                              |
| 负向断言                                              | 不含 2028年度或令和10年度考试信息                                                                                  |

## 7. 未闭合项

1. 历史统计仅纳入令和7年度；令和8年度为中途值，未建年度事实。
2. `exam_date`、`application_open`、`application_deadline`、`result_date` 对通年 CBT 标记为 `not_applicable`；成绩公布仅以「受験月翌月」规则存在于官方页面，未拆成单日事实。
3. 2027 年度制度改定（科目A 48 问 + 科目B 12 问等）目前仅为官方检讨/要纲信息，未写入现行事实；后续正式实施且公布日程后再建跟踪项。
4. `exam_subjects` 为官方出题内容页的摘要，完整科目范围保留在采集快照与证据中。
5. `audit:mvp` / `verify:all` 的 bookkeeping 环境例外仍在，与本资格无关。

## 8. 下一步

按用户授权自动接续 **D2-C `hisho-kentei`（秘書検定）**，完成后验收、提交，再自动进入 `business-law-kentei`。
