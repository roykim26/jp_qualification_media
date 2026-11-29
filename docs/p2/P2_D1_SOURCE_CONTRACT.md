# P2 D1 貸金業務取扱主任者 来源契约

- 状态：D1 试点实施中
- 资格：`kashikin-shuninsha`（貸金業務取扱主任者）
- 实施机构：日本貸金業協会（`https://www.j-fsa.or.jp/`）
- 官方核验日期：2026-11-28（Asia/Shanghai）
- 边界：本契约只覆盖 D1 一个资格；不扩展通用 contract 机制，不增加 region。

## 1. 官方来源清单

| source_id                                | URL                                                                                   | 用途                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `source:kashikin-shuninsha:home`         | https://www.j-fsa.or.jp/chief/qualifying_exam/                                        | 年度日程入口                                     |
| `source:kashikin-shuninsha:enforcement`  | https://www.j-fsa.or.jp/chief/qualifying_exam/enforcement.php                         | 考试方式、题数、出题形式、时间、考试地、费用     |
| `source:kashikin-shuninsha:schedule`     | https://www.j-fsa.or.jp/chief/qualifying_exam/exam/                                   | 事务日程（报名、缴费、准考证、考试日、合格发表） |
| `source:kashikin-shuninsha:guide`        | https://www.j-fsa.or.jp/chief/qualifying_exam/imp_guidance.php                        | 实施要领入口与年度日程（含跨年合格发表）         |
| `source:kashikin-shuninsha:application`  | https://www.j-fsa.or.jp/chief/qualifying_exam/app/                                    | 报名期间、17:00 截止、缴费期限、报名方式         |
| `source:kashikin-shuninsha:result`       | https://www.j-fsa.or.jp/chief/qualifying_exam/result.php                              | 第1～20回考试日/合格日                           |
| `source:kashikin-shuninsha:faq`          | https://www.j-fsa.or.jp/chief/faq/qualifying_exam.php                                 | 报考资格、费用依据                               |
| `source:kashikin-shuninsha:item-range`   | https://www.j-fsa.or.jp/chief/qualifying_exam/item_range/                             | 4 科目出题范围                                   |
| `source:kashikin-shuninsha:topics-21`    | https://www.j-fsa.or.jp/chief/topics/20261116_2.php                                   | 第21回实施事实、17試験地22会場、合格发表预定     |
| `source:kashikin-shuninsha:result-20`    | https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/20th/announce1.php          | 第20回统计与合格基准                             |
| `source:kashikin-shuninsha:result-19`    | https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/19th/announce1.php          | 第19回统计与合格基准                             |
| `source:kashikin-shuninsha:result-3/2/1` | https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/{3rd,2nd,1st}/announce1.php | 2009 年三回统计与合格基准                        |

所有来源均为 `https://www.j-fsa.or.jp`，由 collector 的 `SourcePolicy` 限定域名。

## 2. 字段口径

| 字段                   | 口径                                                  | 当前回                                                    |
| ---------------------- | ----------------------------------------------------- | --------------------------------------------------------- |
| `exam_date`            | 官方考试日，ISO `YYYY-MM-DD`                          | 2026-11-15                                                |
| `application_open`     | 报名开始日；官方只公布日期，时间按 `00:00+09:00` 记录 | 2026-07-01                                                |
| `application_deadline` | 报名截止，保留官方 `17:00`                            | 2026-09-10T17:00+09:00                                    |
| `payment_deadline`     | 缴费期限（信用卡/便利店/指定账户）                    | 2026-09-14                                                |
| `result_date`          | 合格发表日；第21回为官方“予定”，不是已公布结果        | 2027-01-12T09:00+09:00（予定）                            |
| `fee`                  | 受験手数料，政令定额                                  | 8,500 円                                                  |
| `exam_method`          | 試験方法 + 解答方式                                   | 筆記試験（マークシート方式）                              |
| `question_count`       | 問題数                                                | 50                                                        |
| `question_format`      | 出題形式                                              | 4肢択一方式                                               |
| `exam_time`            | 試験時間（分钟）                                      | 120                                                       |
| `exam_subjects`        | 官方 4 科目                                           | 法及び関係法令／貸付け…／資金需要者等の保護／財務及び会計 |
| `venue_rule`           | 第21回实施规模                                        | 全国17試験地・22会場                                      |
| `eligibility`          | 官方 FAQ                                              | 学歴・年齢・性別・国籍等の制限なし                        |
| `application_method`   | 官方报名方式                                          | インターネット申込（個人・団体）・郵送申込（個人・団体）  |

未公布字段一律不造事实：第21回 `pass_rate` / `applicants` / `examinees` / `passed` / `passing_standard` / `scoring_method` 在官方发表前保持空。

## 3. 回次与年度

- 每个动态事实必须同时带 `exam_year` 与 `exam_session`。
- 第21回：`exam_year=2026`，`exam_session=第21回`。
- 第20回：`exam_year=2025`；第19回：`exam_year=2024`。
- 第1～3回均属 2009 年，分别记为 `第1回` / `第2回` / `第3回`，不得用 `exam_year` 单独识别。
- 第22回官方尚未公布，不创建任何 2027 年度日程事实，也不得把第21回日期/费用复制为第22回。

## 4. 历史数据规则

- 历史统计（第1/2/3/19/20回）来自各回官方结果页，逐回入库，不覆盖。
- 第4～18回目前只保留官方考试日/合格日（来自结果一览页）；统计列未采集的显示「—」，不做补全。
- 历史年度不触发当前年度 freshness 提示。

## 5. 采集、候选与审核

```text
official source
  → capture_kashikin.py（受控抓取，需 KASHIKIN_LIVE_AUTHORIZED=1）
  → snapshot（capture-report.json 记录 URL/hash/时间）
  → ingest_kashikin.py（需 KASHIKIN_LOCAL_WRITE=1，仅 localhost）
  → candidate_facts(status=pending_review)
  → admin review（approve/reject/defer）
  → fact_revisions / facts / change_events
```

- collector 只产生候选，不写 `facts`，不自动批准。
- parser 结果不等于人工审核。
- 第21回成绩未公布前，不产生成绩统计候选。

## 6. 来源失效与恢复

当 `sources.active=false`：

1. 事实不删除、不撤回，保留历史 revision。
2. 公开 API 返回 `sourceActive=false`；公开视图把该字段标为 `stale_source`，整体状态降为 `partially_announced`。
3. 页面显示「情報の再確認中」，并保留：适用年度、最后核验时间（`officialVerifiedAt`，无则 `capturedAt`）、来源状态、官方 URL、快照 ID。
4. 动态字段不跨年度沿用；当前年度未公布时显示「公式発表待ち」。
5. 来源恢复且新快照经人工批准后，旧值仍可追溯，新值成为当前值。

## 7. 本轮未做

- 未修改 known gap baseline。
- 未修改现有 6 个资格事实。
- 未修改生产数据库，未部署。
- 未增加 region 维度，未重构 requiredLevel 或全站 staleness。
