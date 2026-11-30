# P2 D3-4 第一種衛生管理者 实施报告

- 状态：**D3-4 完成**
- 日期：2026-11-30（Asia/Shanghai）
- 依据：[P2_D3_SOURCE_CONTRACTS.md](./P2_D3_SOURCE_CONTRACTS.md)
- 边界：未采集/未修改生产库；只做令和8年度；未修改既有资格事实；未部署

## 1. 完成范围

| 项目              | 结果                                                        |
| ----------------- | ----------------------------------------------------------- |
| 资格              | `health-supervisor-first`（第一種衛生管理者）               |
| 官方来源          | 3 个已登记、3 个已采集、3 个已入库                          |
| 候选事实          | 12 条                                                       |
| 人工审核          | 12 approve + 0 reject                                       |
| 正式事实          | 12 条 approved                                              |
| coverage contract | 17 → 18                                                     |
| launchSlugs       | 17 → 18                                                     |
| release baseline  | 18 个资格，`expectedFacts=12`                               |
| 模型              | 单一资格 `health-supervisor-first:single`，written 单一组件 |

## 2. 官方来源与快照

| source                                    | URL                                              | 用途                                                   | 入库 |
| ----------------------------------------- | ------------------------------------------------ | ------------------------------------------------------ | ---- |
| `source:health-supervisor-first:intro`    | https://www.exam.or.jp/introduction/h_shokai502/ | 試験時間、問題数、科目、合格基準、申込、受験資格、発表 | 是   |
| `source:health-supervisor-first:fee`      | https://www.exam.or.jp/h_tesuryo/                | 受験手数料 8,800円                                     | 是   |
| `source:health-supervisor-first:schedule` | https://www.exam.or.jp/schedule/h_nittei502/     | 各センター分散実施の期間                               | 是   |

机构 `institution:jash`（安全衛生技術試験協会）随 migration 注册，域名 `www.exam.or.jp`。

## 3. 当前回次事实（令和8年度，2026）

| 字段     | 值                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 考試時間 | 180分（13:30～16:30）                                                                                                                            |
| 問題数   | 44問（400点）                                                                                                                                    |
| 科目     | 労働衛生（有害業務に係るもの）／労働衛生（有害業務に係るもの以外）／関係法令（有害業務に係るもの）／関係法令（有害業務に係るもの以外）／労働生理 |
| 合格基準 | 各科目の得点が合格基準点以上、かつ総得点が合格基準点以上                                                                                         |
| 申込開始 | 試験日の約2か月前                                                                                                                                |
| 申込締切 | 申込開始から約1か月後                                                                                                                            |
| 申込方法 | インターネット又は郵送                                                                                                                           |
| 受験料   | 8,800円（非課税）                                                                                                                                |
| 受験資格 | 年齢・学歴・実務経験を問わず受験可能                                                                                                             |
| 結果発表 | 試験日から約1か月後                                                                                                                              |
| 会場規則 | 各安全衛生技術センターで実施（全国統一の試験会場・試験日なし）                                                                                   |
| 試験日程 | 各安全衛生技術センターで分散実施（全国統一の試験日なし）。対象期間：令和7年10月～令和9年3月。                                                    |

### 3.1 无全国统一日模型

第一種衛生管理者由各安全衛生技術センター分散实施，官方未公布全国统一考试日。因此：

- 不建 `exam_date` 事实；
- 以 `exam_schedule` 文本记录「各センター分散実施＋対象期間」；
- `application_open`／`application_deadline`／`result_date` 以「約2か月前／約1か月後」等文本规则记录，不压成单一日期。

## 4. 审核链

- 候选 ID 同时包含 `exam_session`、`exam_level_id`、`exam_component`、`delivery_mode`，避免回次/组件冲突；
- 3 个来源入库，共 12 条候选；
- admin review API 逐条审核，reviewer=`owner`，理由为核对安全衛生技術試験協会介绍页、手数料页、日程页；
- 12 条全部 approve，未直接写 production fact。

## 5. 测试与门禁

| 命令                       | 结果                                                                            |
| -------------------------- | ------------------------------------------------------------------------------- |
| `npm run build`            | 通过                                                                            |
| `npm test`                 | 604 passed                                                                      |
| `npm run test:python`      | 305 passed                                                                      |
| `npm run test:verify-gate` | 133 passed / 0 failed                                                           |
| `npm run verify:all`       | health-supervisor-first `passed: true`、12 facts、5 页面 200、coverageGaps `[]` |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；health issues `[]`                              |

`verify:all` 唯一失败为既有 bookkeeping 本机库回归下限（869 < 1646），与本资格无关。

## 6. 页面断言

| 页面                                             | 结果                                           |
| ------------------------------------------------ | ---------------------------------------------- |
| `/shikaku/health-supervisor-first/`              | 200；含第一種衛生管理者、8,800、180分、44問    |
| `/shikaku/health-supervisor-first/2026/`         | 200；含第一種衛生管理者、令和8年度、各センター |
| `/shikaku/health-supervisor-first/application/`  | 200；含第一種衛生管理者、8,800、2か月前        |
| `/shikaku/health-supervisor-first/exam-content/` | 200；含第一種衛生管理者、180分、44問（400点）  |
| `/shikaku/health-supervisor-first/pass-rate/`    | 200；含第一種衛生管理者（暂无统计，空态）      |
| `/sitemap.xml`                                   | 200                                            |

## 7. 未闭合项

1. **题型/考试方式**：官方介绍页未登载「五肢択一」等答题形式，也未明确笔试/CBT 名称；按「不臆造」原则，本次不建 `question_format`／`exam_method`，契约 written 组件仅要求 `exam_time`／`question_count`／`passing_standard`。后续官方补充后可再评估。
2. **统计口径**：官方无全国汇总统计页，本次未建统计事实（`post_event`，不影响门禁）。
3. **具体日期**：申込、结果均以相对规则（約2か月前／約1か月後）记录，不虚构单日。
4. **2027 年度**：令和9年度日程未公布，不提前建事实。
5. `audit:mvp` / `verify:all` 的 bookkeeping 环境例外仍在，与本资格无关。
