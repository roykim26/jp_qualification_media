# P2 D2-A 单资格验收报告：賃貸不動産経営管理士

- 状态：**D2-A 完成；尚未进入 D2-A-2**
- 日期：2026-11-29（Asia/Shanghai）
- 依据：[P2_D2_SOURCE_CONTRACTS.md](./P2_D2_SOURCE_CONTRACTS.md)
- 边界：未修改现有 7 个资格事实、未修改 known gap baseline、未部署、未写生产数据库

## 1. 完成范围

| 项目                    | 结果                                       |
| ----------------------- | ------------------------------------------ |
| 资格                    | `chintai-kanrishi`（賃貸不動産経営管理士） |
| 官方来源                | 5 个已登记；3 个已采集并入库 snapshot      |
| 候选事实                | 21 条                                      |
| 人工审核                | 20 approve + 1 reject                      |
| 正式事实                | 20 条 approved                             |
| revision / change event | 20 / 20                                    |
| coverage contract       | 7 → 8                                      |
| launchSlugs             | 7 → 8                                      |
| release baseline        | 8 个资格，chintai `expectedFacts=20`       |

## 2. 官方来源与快照

| source                                | URL                                                                                | 用途                                 | snapshot       |
| ------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------ | -------------- |
| `source:chintai-kanrishi:summary`     | https://www.chintaikanrishi.jp/exam/summary/                                       | 当前回次日程、费用、方式、资格、会场 | 已入库         |
| `source:chintai-kanrishi:entry`       | https://www.chintaikanrishi.jp/exam/entry/                                         | 报名入口交叉核验                     | 已采集，未入库 |
| `source:chintai-kanrishi:statistics`  | https://www.chintaikanrishi.jp/exam/statistics/                                    | 统计 PDF 入口                        | 已采集，未入库 |
| `source:chintai-kanrishi:summary-pdf` | https://www.chintaikanrishi.jp/assets/common/else/examination---summary_2025_1.pdf | 令和7年度统计与合格基准              | 已入库         |
| `source:chintai-kanrishi:exam-info`   | https://www.chintaikanrishi.jp/assets/common/else/exam_info.pdf                    | 筆記試験・マークシート方式           | 已入库         |

## 3. 已批准事实

### 令和8年度（2026）

| 字段                 | 值                                                |
| -------------------- | ------------------------------------------------- |
| exam_date            | 令和8年11月15日（日）13:00～15:00（120分間）      |
| application_open     | 令和8年8月3日 12:00                               |
| application_deadline | 令和8年09月30日 23:59                             |
| fee                  | 12,000円                                          |
| exam_method          | 50問 四肢択一式による筆記試験（マークシート方式） |
| question_format      | 四肢択一、50問                                    |
| question_count       | 50問                                              |
| exam_time            | 120分                                             |
| exam_subjects        | イ～へ 6項目                                      |
| eligibility          | 日本国内に居住する方であれば制約なし              |
| venue_rule           | 全国41地域                                        |
| application_method   | WEBまたは郵送                                     |
| result_date          | 令和8年12月24日（木）（予定）                     |

### 令和7年度（2025，历史）

| 字段                   | 值                                                      |
| ---------------------- | ------------------------------------------------------- |
| exam_date              | 令和7年11月16日（日）                                   |
| applicants             | 36,360名                                                |
| examinees              | 31,792名                                                |
| passed                 | 9,370名                                                 |
| pass_rate              | 29.5%                                                   |
| passing_standard       | 50問中38問以上（45問中33問以上）                        |
| statistics_methodology | 公式統計PDF「令和7年度 賃貸不動産経営管理士試験の概要」 |

未创建：令和8年度合格者数、合格率、合格基准；令和9年度日程与费用。

## 4. 审核链

- 采集器只写入 `pending_review`；
- 通过 admin review API 逐条审核；
- 1 条 `exam_method` 候选（summary 页，值「四肢択一」）被 reject，原因：重复且不如实施要領 PDF 精确；
- 20 条候选 approve，`reviews` 表记录 reviewer=`owner`、理由与时间；
- 未直接写 production fact。

## 5. 测试与门禁

| 命令                       | 结果                                                            |
| -------------------------- | --------------------------------------------------------------- |
| `npm run build`            | 通过                                                            |
| `npm test`                 | 601 passed                                                      |
| `npm run test:python`      | 256 passed                                                      |
| `npm run test:verify-gate` | 133 passed                                                      |
| `npm run verify:all`       | 8 个资格，7 通过；chintai 20 facts、页面 200、coverageGaps `[]` |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；chintai 缺口 0                  |
| `npm run format:check`     | D2 文件通过；仅既有未跟踪 6 个文档失败                          |

## 6. 页面断言

| 页面                                     | 结果                                                                                     |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| `/shikaku/chintai-kanrishi/`             | 200；含资格名、令和8年11月15日、12,000円、令和8年12月24日、`verified`；不含 2027/令和9年 |
| `/shikaku/chintai-kanrishi/?history=all` | 200；含令和7年11月16日、38問                                                             |
| `/shikaku/chintai-kanrishi/pass-rate/`   | 200；含 36,360、31,792、9,370、29.5%                                                     |

## 7. 未闭合项

1. 历史仅纳入令和7年度；令和3～6年度尚未纳入。
2. `application_deadline` 显示为 `令和8年09月30日`，月份有前导零，属展示格式，不影响事实值。
3. 令和8年度成绩与合格基準未公布，页面不显示 2026 年统计，符合预期。
4. `entry` / `statistics` 两个 HTML 来源已采集但未入库；当前事实由 summary 与 PDF 覆盖。
5. `audit:mvp` / `verify:all` 的 bookkeeping 环境例外仍在，与本资格无关。

## 8. 下一步建议

D2-A 已完成，建议先验收本报告并提交 D2-A 变更，再进入 **D2-A-2 `kanri-gyomu-shuninsha`（管理業務主任者）**。

D2-A-2 预期重点：

- 考试日 2026-12-06，成绩公布 2027-01-15；
- 费用 8,900 円非課税 + WEB 297 円；
- 关键事实在实施要領 PDF，需要 PDF 解析与人工复核；
- 8 地域，不写具体会場数。

按单资格验收节奏，D2-A-2 完成后再次停止并提交验收，不自动进入下一资格。
