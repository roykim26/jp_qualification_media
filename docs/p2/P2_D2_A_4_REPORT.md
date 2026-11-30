# P2 D2-A-4 单资格验收报告：介護福祉士

- 状态：**D2-A-4 完成**
- 日期：2026-11-30（Asia/Shanghai）
- 依据：[P2_D2_SOURCE_CONTRACTS.md](./P2_D2_SOURCE_CONTRACTS.md)、[P2_D2_A_3_REPORT.md](./P2_D2_A_3_REPORT.md)
- 边界：未修改既有 10 个资格事实、未修改 known gap baseline、未部署、未写生产数据库

## 1. 完成范围

| 项目                    | 结果                                    |
| ----------------------- | --------------------------------------- |
| 资格                    | `kaigo-fukushishi`（介護福祉士）        |
| 官方来源                | 5 个已登记，5 个已采集；其中 4 个已入库 |
| 候选事实                | 21 条                                   |
| 人工审核                | 21 approve + 0 reject                   |
| 正式事实                | 21 条 approved                          |
| revision / change event | 21 / 21                                 |
| coverage contract       | 10 → 11                                 |
| launchSlugs             | 10 → 11                                 |
| release baseline        | 11 个资格，kaigo `expectedFacts=21`     |

## 2. 官方来源与快照

| source                                 | URL                                                                | 用途                                 | 入库 |
| -------------------------------------- | ------------------------------------------------------------------ | ------------------------------------ | ---- |
| `source:kaigo-fukushishi:exam`         | https://www.sssc.or.jp/kaigo/tetsuzuki.html                        | 日程、报名、费用、题数、科目、考试地 | 是   |
| `source:kaigo-fukushishi:criteria`     | https://www.sssc.or.jp/kaigo/kijun/kijun_02.html                   | 合格基准、パート合格、配点           | 是   |
| `source:kaigo-fukushishi:part`         | https://www.sssc.or.jp/kaigo/info/info_part.html                   | パート合格说明，采集留存             | —    |
| `source:kaigo-fukushishi:r07-results`  | https://www.sssc.or.jp/kaigo/past_exam/pdf/no38/k_happyou.pdf      | 第38回受験者、合格者、合格率         | 是   |
| `source:kaigo-fukushishi:r07-criteria` | https://www.sssc.or.jp/kaigo/past_exam/pdf/no38/k_kijun_seitou.pdf | 第38回合格基准点与パート别基准       | 是   |

科目从考试页表格按 A/B/C パート解析 13 科目；`exam_time` 因两段考试无法用单一整数表达，标记为 `not_applicable`，改用 `exam_schedule` 文本。

## 3. 已批准事实

### 第39回（令和8年度，2026）

| 字段                 | 值                                                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| exam_date            | 令和9年1月31日（日曜日）                                                                                                    |
| application_open     | 令和8年7月22日（水曜日）                                                                                                    |
| application_deadline | 令和8年9月2日（水曜日）                                                                                                     |
| application_method   | インターネット受験申し込み                                                                                                  |
| fee                  | 20,510円                                                                                                                    |
| question_count       | 125問                                                                                                                       |
| question_format      | 五肢択一を基本とする多肢選択形式                                                                                            |
| exam_method          | 筆記試験（五肢択一を基本とする多肢選択形式）                                                                                |
| exam_schedule        | Aパート 10:00～11:45／B・Cパート 13:40～15:35（全パート受験）                                                               |
| exam_subjects        | 13科目（人間の尊厳と自立から総合問題まで）                                                                                  |
| eligibility          | 8区分（養成施設、実務経験＋実務者研修、福祉系高校、EPA等）                                                                  |
| venue_rule           | 35試験地                                                                                                                    |
| result_date          | 令和9年3月23日（火曜日）                                                                                                    |
| passing_standard     | 総得点60%程度を補正した基準以上、かつ11試験科目群すべてで得点（パート合格：A60点・B45点・C20点の125点満点、翌々年まで有効） |
| scoring_method       | 1問1点、125点満点（A60点、B45点、C20点）                                                                                    |

### 第38回（令和7年度，2025，历史）

| 字段                   | 值                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| exam_date              | 令和8年1月25日（日）                                                                                             |
| examinees              | 78,469人                                                                                                         |
| passed                 | 54,987人                                                                                                         |
| pass_rate              | 70.1%                                                                                                            |
| passing_standard       | 125点中64点以上（総得点60%程度を難易度で補正）、11科目群すべてで得点（パート基準：A32.23点・B20.43点・C11.33点） |
| statistics_methodology | 公式PDF「第38回介護福祉士国家試験の合格発表について」                                                            |

`exam_year` 按回次/年度归属：第39回为 2026，第38回为 2025；因此第38回的考试日虽在 2026-01-25，仍记在 2025。

未创建：第39回受験者数、合格者数、合格率、合格基准点（尚未公布）。

## 4. 审核链

- 采集器只写入 `pending_review`；
- 4 个来源入库，共 21 条候选；
- 通过 admin review API 逐条审核，reviewer=`owner`，理由为逐项核对官方受験案内、合格基準与第38回結果報告原文；
- 21 条全部 approve，未直接写 production fact。

## 5. 测试与门禁

| 命令                       | 结果                                                                |
| -------------------------- | ------------------------------------------------------------------- |
| `npm run build`            | 通过                                                                |
| `npm test`                 | 601 passed                                                          |
| `npm run test:python`      | 274 passed                                                          |
| `npm run test:verify-gate` | 133 passed                                                          |
| `npm run verify:all`       | 11 个资格，10 通过；kaigo 21 facts、5 个页面 200、coverageGaps `[]` |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；kaigo 缺口 0                        |
| Prettier（D2 变更文件）    | 通过                                                                |

## 6. 页面断言

| 页面                                   | 结果                                                                                        |
| -------------------------------------- | ------------------------------------------------------------------------------------------- |
| `/shikaku/kaigo-fukushishi/`           | 200；含介護福祉士、1月31日、20,510円、3月23日、`公式確認済み`、125問、35試験地、64点、32.23 |
| `/shikaku/kaigo-fukushishi/pass-rate/` | 200；含 70.1%、78,469、54,987、64点、32.23                                                  |
| 负向断言                               | 不含 2028年度或令和10年度考试信息                                                           |

## 7. 未闭合项

1. 历史仅纳入第38回；第37回及更早尚未纳入。
2. 第39回报名已结束但申込者数未公布；`applicants` 保持 `post_event`，未造数。
3. パート合格人数未拆成独立事实；`pass_rate` 只表示整体合格率，复合基准写入 `passing_standard`。
4. `eligibility` 使用 8 区分摘要，完整 8 条原文保留在采集快照与证据中。
5. `exam_time` 为 `not_applicable`，以 `exam_schedule` 表达两段考试时间。
6. `audit:mvp` / `verify:all` 的 bookkeeping 环境例外仍在，与本资格无关。

## 8. 下一步

按用户授权自动接续 **D2-B `information-security-management`（情報セキュリティマネジメント）**，完成后验收、提交，再自动进入 D2-C。
