# P2 D2-A-2 单资格验收报告：管理業務主任者

- 状态：**D2-A-2 完成；尚未进入 D2-A-3**
- 日期：2026-11-29（Asia/Shanghai）
- 依据：[P2_D2_SOURCE_CONTRACTS.md](./P2_D2_SOURCE_CONTRACTS.md)、[P2_D2_A_REPORT.md](./P2_D2_A_REPORT.md)
- 边界：未修改既有 8 个资格事实、未修改 known gap baseline、未部署、未写生产数据库

## 1. 完成范围

| 项目                    | 结果                                      |
| ----------------------- | ----------------------------------------- |
| 资格                    | `kanri-gyomu-shuninsha`（管理業務主任者） |
| 官方来源                | 5 个已登记，5 个已采集并入库 snapshot     |
| 候选事实                | 21 条                                     |
| 人工审核                | 21 approve + 0 reject                     |
| 正式事实                | 21 条 approved                            |
| revision / change event | 21 / 21                                   |
| coverage contract       | 8 → 9                                     |
| launchSlugs             | 8 → 9                                     |
| release baseline        | 9 个资格，kanri `expectedFacts=21`        |

## 2. 官方来源与快照

| source                                               | URL                                                                     | 用途                               | snapshot |
| ---------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------- | -------- |
| `source:kanri-gyomu-shuninsha:detail`                | https://www.kanrikyo.or.jp/kanri/shiken_r08/shiken_detail_20260605.html | 报名窗口、报名方式、出题范围       | 已入库   |
| `source:kanri-gyomu-shuninsha:r08-outline`           | https://www.kanrikyo.or.jp/kanri/shiken_r08/pdf/gaiyou.pdf              | 考试日、考试地、费用、成绩公布日   | 已入库   |
| `source:kanri-gyomu-shuninsha:r08-application-guide` | https://www.kanrikyo.or.jp/kanri/shiken_r08/pdf/annai.pdf               | 报考资格、出题方式、题数、考试时间 | 已入库   |
| `source:kanri-gyomu-shuninsha:r08-applications`      | https://www.kanrikyo.or.jp/kanri/shiken_r08/pdf/moushikomikekka.pdf     | 令和8年度申込者数                  | 已入库   |
| `source:kanri-gyomu-shuninsha:r07-results`           | https://www.kanrikyo.or.jp/kanri/shiken_r07/pdf/goukakugaiyou.pdf       | 令和7年度统计与合格基准            | 已入库   |

## 3. 已批准事实

### 令和8年度（2026）

| 字段                 | 值                                                        |
| -------------------- | --------------------------------------------------------- |
| exam_date            | 令和8年12月6日（日）13:00～15:00                          |
| exam_time            | 120分                                                     |
| application_open     | 令和8年8月3日（月）10:00頃                                |
| application_deadline | 令和8年9月30日（水）16:59                                 |
| application_method   | WEB申込または郵送申込                                     |
| fee                  | 8,900円（非課税）                                         |
| exam_method          | 択一式試験（50問・四肢択一・マークシート方式）            |
| question_count       | 50問                                                      |
| question_format      | 四肢択一                                                  |
| exam_subjects        | 管理事務等5項目（施行規則第64条）                         |
| eligibility          | 年齢、性別、学歴等に関係なく、どなたでも受験できます      |
| venue_rule           | 8地域（北海道、宮城、東京、愛知、大阪、広島、福岡、沖縄） |
| result_date          | 令和9年1月15日（金）（予定）                              |
| applicants           | 17,573人                                                  |

### 令和7年度（2025，历史）

| 字段                   | 值                                                       |
| ---------------------- | -------------------------------------------------------- |
| exam_date              | 令和7年12月7日（日）                                     |
| applicants             | 17,410人                                                 |
| examinees              | 14,435人                                                 |
| passed                 | 2,832人                                                  |
| pass_rate              | 19.6%                                                    |
| passing_standard       | 50問中36問正解（試験の一部免除者45問中31問正解）         |
| statistics_methodology | 公式結果報告PDF「令和7年度 管理業務主任者試験 結果報告」 |

未创建：令和8年度受験者数、合格者数、合格率、合格基准；令和9年度日程与费用。

## 4. 审核链

- 采集器只写入 `pending_review`；
- 5 个来源分别入库，共 21 条候选；
- 通过 admin review API 逐条审核，reviewer=`owner`，理由为逐项核对官方原文与适用年度；
- 21 条全部 approve，未直接写 production fact。

验收中发现并修正 1 处归属错误：`result_date` 的日历日期为 2027-01-15，但属于令和8年度回次；初次入库误用日历年份作为 `exam_year`，已修正为 2026，并对本地已批准事实同步修正后复验。

## 5. 测试与门禁

| 命令                       | 结果                                                          |
| -------------------------- | ------------------------------------------------------------- |
| `npm run build`            | 通过                                                          |
| `npm test`                 | 601 passed                                                    |
| `npm run test:python`      | 262 passed                                                    |
| `npm run test:verify-gate` | 133 passed                                                    |
| `npm run verify:all`       | 9 个资格，8 通过；kanri 21 facts、页面 200、coverageGaps `[]` |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；kanri 缺口 0                  |
| Prettier（D2 变更文件）    | 通过                                                          |

## 6. 页面断言

| 页面                                          | 结果                                                                            |
| --------------------------------------------- | ------------------------------------------------------------------------------- |
| `/shikaku/kanri-gyomu-shuninsha/`             | 200；含管理業務主任者、12月6日、8,900円、1月15日、`公式確認済み`、12月7日、36問 |
| `/shikaku/kanri-gyomu-shuninsha/?history=all` | 200；同首页断言                                                                 |
| `/shikaku/kanri-gyomu-shuninsha/pass-rate/`   | 200；含 19.6%、17,410、14,435、2,832                                            |
| 负向断言                                      | 不含 2027年度日程或令和9年度考试信息                                            |

## 7. 未闭合项

1. 历史仅纳入令和7年度；令和3～6年度尚未纳入。
2. WEB 申込事務手数料 297円（税込）未作为独立事实：当前模型无第二个费用字段，仅在采集证据中保留；页面费用显示 8,900円（非課税）。
3. 官方报名开始为「10:00頃」，标准化值使用 10:00，展示值保留「頃」。
4. 令和8年度成绩与合格基準未公布，页面不显示 2026 年统计，符合预期。
5. `result_date` 的日历日期在 2027，但 `exam_year=2026`，按回次归属，不按日历年归属。
6. `audit:mvp` / `verify:all` 的 bookkeeping 环境例外仍在，与本资格无关。

## 8. 下一步建议

D2-A-2 已完成，建议验收本报告并提交变更，再进入 **D2-A-3 `mansion-kanrishi`（マンション管理士）**。

D2-A-3 预期重点：

- 考试日 2026-11-29（今日），成绩公布 2027-01-08；关键事实在 `2026_webannai.pdf`；
- 费用 9,400 円非課税 + WEB 317 円；
- 官方不预先公布固定合格基准，`passing_standard` 使用 `post_event`；
- 8 試験地，不写具体会場数。

按单资格验收节奏，D2-A-3 完成后再次停止并提交验收，不自动进入下一资格。
