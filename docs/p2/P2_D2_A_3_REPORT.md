# P2 D2-A-3 单资格验收报告：マンション管理士

- 状态：**D2-A-3 完成；尚未进入 D2-A-4**
- 日期：2026-11-30（Asia/Shanghai）
- 依据：[P2_D2_SOURCE_CONTRACTS.md](./P2_D2_SOURCE_CONTRACTS.md)、[P2_D2_A_2_REPORT.md](./P2_D2_A_2_REPORT.md)
- 边界：未修改既有 9 个资格事实、未修改 known gap baseline、未部署、未写生产数据库

## 1. 完成范围

| 项目                    | 结果                                    |
| ----------------------- | --------------------------------------- |
| 资格                    | `mansion-kanrishi`（マンション管理士）  |
| 官方来源                | 5 个已登记，5 个已采集；其中 3 个已入库 |
| 候选事实                | 21 条                                   |
| 人工审核                | 21 approve + 0 reject                   |
| 正式事实                | 21 条 approved                          |
| revision / change event | 21 / 21                                 |
| coverage contract       | 9 → 10                                  |
| launchSlugs             | 9 → 10                                  |
| release baseline        | 10 个资格，mansion `expectedFacts=21`   |

## 2. 官方来源与快照

| source                                     | URL                                               | 用途                                       | 入库 |
| ------------------------------------------ | ------------------------------------------------- | ------------------------------------------ | ---- |
| `source:mansion-kanrishi:exam`             | https://www.mankan.org/                           | 入口页，采集留存                           | —    |
| `source:mansion-kanrishi:r08-guide`        | https://www.mankan.org/pdf/2026_webannai.pdf      | 考试日、报名、费用、方式、科目、成绩公布日 | 是   |
| `source:mansion-kanrishi:r08-applications` | https://www.mankan.org/pdf/R8_moushikomijokyo.pdf | 令和8年度申込者数                          | 是   |
| `source:mansion-kanrishi:r07-results`      | https://www.mankan.org/pdf/R7_goukakusyagaiyo.pdf | 令和7年度统计与合格最低点                  | 是   |
| `source:mansion-kanrishi:kanpo`            | https://www.mankan.org/pdf/kanpo.pdf              | 官报公告，采集留存                         | —    |

科目使用 `pdfplumber` 表格单元格提取 ①～④；无表格时回退到正文行解析。

## 3. 已批准事实

### 令和8年度（2026）

| 字段                 | 值                                                                |
| -------------------- | ----------------------------------------------------------------- |
| exam_date            | 令和8年11月29日（日）13:00～15:00                                 |
| exam_time            | 120分                                                             |
| application_open     | 令和8年8月3日（月）10:00                                          |
| application_deadline | 令和8年9月30日（水）16:00                                         |
| application_method   | 郵送申込またはWEB申込（WEB申込は事務手数料317円）                 |
| fee                  | 9,400円（非課税）                                                 |
| exam_method          | 50問4肢択一による筆記試験（マークシート方式）                     |
| question_count       | 50問                                                              |
| question_format      | 4肢択一                                                           |
| exam_subjects        | 法令及び実務、管理組合の運営、建物・附属施設の構造設備、適正化法  |
| eligibility          | 年齢、学歴等に関係なく、どなたでも受験できます                    |
| venue_rule           | 8試験地（札幌、仙台、東京、名古屋、大阪、広島、福岡、那覇及周边） |
| result_date          | 令和9年1月8日（金）                                               |
| applicants           | 12,730人                                                          |

### 令和7年度（2025，历史）

| 字段                   | 值                                                         |
| ---------------------- | ---------------------------------------------------------- |
| exam_date              | 令和7年11月30日（日）                                      |
| applicants             | 13,098人                                                   |
| examinees              | 10,984人                                                   |
| passed                 | 1,210人                                                    |
| pass_rate              | 11.0%                                                      |
| passing_standard       | 50問中42問以上正解（試験の一部免除者45問中37問以上正解）   |
| statistics_methodology | 公式結果PDF「令和7年度マンション管理士試験の結果について」 |

未创建：令和8年度受験者数、合格者数、合格率、合格最低点；令和9年度日程与费用。

## 4. 审核链

- 采集器只写入 `pending_review`；
- 3 个来源入库，共 21 条候选；
- 通过 admin review API 逐条审核，reviewer=`owner`，理由为逐项核对官方受験案内、申込状況与結果報告原文；
- 21 条全部 approve，未直接写 production fact。

## 5. 测试与门禁

| 命令                       | 结果                                                                 |
| -------------------------- | -------------------------------------------------------------------- |
| `npm run build`            | 通过                                                                 |
| `npm test`                 | 601 passed                                                           |
| `npm run test:python`      | 268 passed                                                           |
| `npm run test:verify-gate` | 133 passed                                                           |
| `npm run verify:all`       | 10 个资格，9 通过；mansion 21 facts、5 个页面 200、coverageGaps `[]` |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；mansion 缺口 0                       |
| Prettier（D2 变更文件）    | 通过                                                                 |

## 6. 页面断言

| 页面                                   | 结果                                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------------- |
| `/shikaku/mansion-kanrishi/`           | 200；含マンション管理士、11月29日、9,400円、1月8日、`公式確認済み`、8試験地、42問、37問 |
| `/shikaku/mansion-kanrishi/pass-rate/` | 200；含 11.0%、13,098、10,984、1,210、42問、37問                                        |
| 负向断言                               | 不含 2027年度日程或令和9年度考试信息                                                    |

## 7. 未闭合项

1. 历史仅纳入令和7年度；令和6年度尚未纳入。
2. WEB 申込事務手数料 317円（税込）未作为独立事实：模型无第二个费用字段，已写入 `application_method` 展示值与采集证据。
3. 报名存在两个窗口（郵送 8/3～8/31、WEB 8/3～9/30）；单一 `application_open`/`application_deadline` 采用 WEB 窗口，郵送窗口保留在官方原文证据中。
4. `passing_standard` 为 `post_event`：官方不预先公布固定合格基准，2026 年值未创建。
5. 8 試験地只公布城市与周边区域，具体会场不预先公布。
6. `audit:mvp` / `verify:all` 的 bookkeeping 环境例外仍在，与本资格无关。

## 8. 下一步建议

D2-A-3 已完成，建议验收本报告并提交变更，再进入 **D2-A-4 `kaigo-fukushishi`（介護福祉士）**。

D2-A-4 预期重点：

- 第 39 回考试 2027-01-24，报名 2026-08-10～09-04；
- パート合格为复合基准，不能拆成单一 `pass_rate`；需按科目/部分合格口径建模；
- 关键事实分散在 HTML 与实施要領 PDF，需保留原件、哈希与人工复核。

按单资格验收节奏，D2-A-4 完成后再次停止并提交验收，不自动进入 D2-B。
