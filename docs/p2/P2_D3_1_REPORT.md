# P2 D3-1 通関士 实施报告

- 状态：**D3-1 完成**
- 日期：2026-11-30（Asia/Shanghai）
- 依据：[P2_D3_SOURCE_CONTRACTS.md](./P2_D3_SOURCE_CONTRACTS.md)
- 边界：未修改既有资格事实、未修改 known gap baseline、未部署、未写生产数据库

## 1. 完成范围

| 项目                    | 结果                               |
| ----------------------- | ---------------------------------- |
| 资格                    | `tsukanshi`（通関士）              |
| 官方来源                | 3 个已登记、3 个已采集、3 个已入库 |
| 候选事实                | 20 条                              |
| 人工审核                | 20 approve + 0 reject              |
| 正式事实                | 20 条 approved                     |
| revision / change event | 20 / 20                            |
| coverage contract       | 14 → 15                            |
| launchSlugs             | 14 → 15                            |
| release baseline        | 15 个资格，`expectedFacts=20`      |

## 2. 官方来源与快照

| source                        | URL                                                              | 用途                                   | 入库 |
| ----------------------------- | ---------------------------------------------------------------- | -------------------------------------- | ---- |
| `source:tsukanshi:exam`       | https://www.customs.go.jp/tsukanshi/60_shiken.htm                | 报名、考试、合格发表日程               | 是   |
| `source:tsukanshi:guide-pdf`  | https://www.customs.go.jp/tsukanshi/60_shiken/60_annai.pdf       | 受験資格、科目、时间、题型、费用、考场 | 是   |
| `source:tsukanshi:statistics` | https://www.customs.go.jp/tsukanshi/60_shiken/60shiken_kekka.pdf | 合格基准、受験者数、合格者数、合格率   | 是   |

HTML 页面为 Shift_JIS，解析器在 UTF-8 失败时回退到 Shift_JIS 解码。

## 3. 当前回次事实（第60回，2026）

| 字段     | 值                                                                                 |
| -------- | ---------------------------------------------------------------------------------- |
| 报名     | 2026-07-21～2026-08-04                                                             |
| 考试日   | 2026-10-04（日）                                                                   |
| 合格发表 | 2026-11-10（税关网站；官报 2026-11-20）                                            |
| 费用     | 3,000円（收入印纸；官方未标注税区分）                                              |
| 考试方法 | 筆記（マークシート方式）                                                           |
| 科目     | 通関業法（45点）／関税法等（60点）／通関書類の作成要領その他通関手続の実務（45点） |
| 科目时间 | 9:30～10:20／11:00～12:40／13:50～15:30（合计 250 分）                             |
| 题数     | 61問（17＋28＋16）                                                                 |
| 题型     | 選択式・択一式・計算式（マークシート方式）                                         |
| 受験資格 | 学歴・年齢・経歴・国籍等による制限なし                                             |
| 考场     | 全国9税関管区（函館・東京・横浜・名古屋・大阪・神戸・門司・長崎・沖縄）            |
| 合格基准 | 三科目すべて満点の60%以上（`post_event`，结果 PDF 公布）                           |

合格基准仅在第60回结果 PDF 中公布；受験案内 FAQ 明确事前不公布，因此不按 `required` 预设规则，而按 `post_event` 处理。

## 4. 历史统计（官方全国数据）

| 回次   | 願書提出 | 受験者 | 合格者 | 合格率 |
| ------ | -------- | ------ | ------ | ------ |
| 第60回 | 7,745    | 6,055  | 1,151  | 19.0%  |

**口径说明**：采用结果 PDF 的「合計」行（全科目・2科目・1科目受験者合计），不拆分各受験区分建事实；`statistics_methodology` 记录该口径。

## 5. 审核链

- 采集器只写入 `pending_review`；
- 3 个来源入库，共 20 条候选；
- 通过 admin review API 逐条审核，reviewer=`owner`，理由为核对海关 60_shiken 页面、受験案内 PDF 与结果 PDF；
- 20 条全部 approve，未直接写 production fact。

## 6. 测试与门禁

| 命令                       | 结果                                                                    |
| -------------------------- | ----------------------------------------------------------------------- |
| `npm run build`            | 通过                                                                    |
| `npm test`                 | 601 passed                                                              |
| `npm run test:python`      | 292 passed                                                              |
| `npm run test:verify-gate` | 通过（133 passed / 0 failed）                                           |
| `npm run verify:all`       | 15 个资格，14 通过；tsukanshi 20 facts、5 个页面 200、coverageGaps `[]` |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；tsukanshi 缺口 0                        |

`verify:all` 唯一失败为既有 bookkeeping 本机库回归下限（869 < 1646），与本资格无关。

## 7. 页面断言

| 页面                               | 结果                                                    |
| ---------------------------------- | ------------------------------------------------------- |
| `/shikaku/tsukanshi/`              | 200；含通関士、3,000、2026年10月4日、19.0%、61問、250分 |
| `/shikaku/tsukanshi/2026/`         | 200；含通関士、2026年10月4日                            |
| `/shikaku/tsukanshi/application/`  | 200；含通関士、3,000                                    |
| `/shikaku/tsukanshi/exam-content/` | 200；含通関士、61問、250分                              |
| `/shikaku/tsukanshi/pass-rate/`    | 200；含通関士、19.0%                                    |

负向断言：未把第61回写成当前回次，未用受験案内的事前口径把合格基准写成 `required`。

## 8. 未闭合项

1. 费用只记录书面申请的 3,000 円收入印纸；NACCS 电子纳付的 2,900 円未单独建事实，后续如需区分可加 `paymentMethod` 维度。
2. 合格发表有网站（11-10）与官报（11-20）两个日期，`result_date` 取网站公布日。
3. 第61回未公布，不建下一回次事实。
4. `audit:mvp` / `verify:all` 的 bookkeeping 环境例外仍在，与本资格无关。
