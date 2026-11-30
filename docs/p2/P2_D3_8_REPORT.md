# P2 D3-8 保育士 実施報告

- 状態：**D3-8 完成**
- 日付：2026-11-30（Asia/Shanghai）
- 根拠：[P2_D3_SOURCE_CONTRACTS.md](./P2_D3_SOURCE_CONTRACTS.md)
- 境界：本番DBなし（localhost 開発DBのみ）；令和8年度後期のみ；既存資格の事実は未変更；未デプロイ

## 1. 完成範囲

| 項目              | 結果                                                                   |
| ----------------- | ---------------------------------------------------------------------- |
| 資格              | `hoikushi`（保育士）                                                   |
| 公式ソース        | 7 件登録・7 件取得・7 件投入                                           |
| 候補ファクト      | 16 件                                                                  |
| 人手レビュー      | 16 approve + 0 reject                                                  |
| 正式ファクト      | 16 件 approved                                                         |
| coverage contract | 21 → 22                                                                |
| launchSlugs       | 21 → 22                                                                |
| release baseline  | 22 資格、`expectedFacts=16`、`pageContains="保育士"`                   |
| モデル            | 単一資格 `hoikushi:single`、`written`／`practical` の 2 コンポーネント |

## 2. 公式ソースとスナップショット

| source                          | URL                                                   | 用途                                     | 投入 |
| ------------------------------- | ----------------------------------------------------- | ---------------------------------------- | ---- |
| `source:hoikushi:overview`      | https://hoyokyo.or.jp/exam/?code=052154               | 申込期間・申込方法・試験日程・実技試験日 | 是   |
| `source:hoikushi:schedule`      | https://hoyokyo.or.jp/exam/schedule02.html            | 筆記9科目・実技3分野・合格基準           | 是   |
| `source:hoikushi:fee`           | https://hoyokyo.or.jp/exam/Howto-payment.html         | 受験手数料 12,700 円・事務手数料         | 是   |
| `source:hoikushi:result`        | https://hoyokyo.or.jp/exam/result02.html              | 筆記・実技の結果発表日                   | 是   |
| `source:hoikushi:eligible`      | https://hoyokyo.or.jp/exam/qualify/detail.html        | 受験資格（学歴・実務経験）               | 是   |
| `source:hoikushi:venue`         | https://hoyokyo.or.jp/exam/guidance/venue.html        | 同一都道府県・受験票確認・変更不可       | 是   |
| `source:hoikushi:written-guide` | https://hoyokyo.or.jp/exam/guidance/writtenexam2.html | 筆記試験の方式（マークシート）           | 是   |

登録は [0051_hoikushi_sources.sql](../../packages/db/migrations/0051_hoikushi_sources.sql)、取得は `collector.capture_hoikushi`、投入は `collector.ingest_hoikushi`。

## 3. 当前回次事实（令和8年度後期，2026）

| 组件 | 字段     | 值                                                                                                                            |
| ---- | -------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 共通 | 申込開始 | 2026年7月3日 10:00                                                                                                            |
| 共通 | 申込締切 | 2026年7月23日 17:00                                                                                                           |
| 共通 | 申込方法 | オンライン申請（クレジットカード／コンビニ決済）又は郵送申請（払込取扱票）                                                    |
| 共通 | 受験料   | 12,700円（オンライン決済は事務手数料354円／275円が別途）                                                                      |
| 共通 | 受験資格 | 大学2年以上62単位以上／高専卒／短大見込／専門課程卒／高校卒＋児童福祉施設2年以上（2,880時間）・5年以上（7,200時間）等         |
| 共通 | 会場規則 | 筆記・実技とも同一都道府県。会場は受験票で確認、申請後の受験地変更不可                                                        |
| 筆記 | 試験日程 | 2026-10-24（土）・2026-10-25（日）の2日間                                                                                     |
| 筆記 | 試験方式 | 筆記試験（マークシート方式）                                                                                                  |
| 筆記 | 試験科目 | 保育の心理学／保育原理／子ども家庭福祉／社会福祉／教育原理／社会的養護／子どもの保健／子どもの食と栄養／保育実習理論（9科目） |
| 筆記 | 合格基準 | 各科目満点の60%以上（教育原理・社会的養護は両科目とも60%以上）                                                                |
| 筆記 | 結果発表 | 2026年11月30日 10:00（マイページ公開）                                                                                        |
| 実技 | 試験日   | 2026年12月13日                                                                                                                |
| 実技 | 試験方式 | 実技試験（音楽・造形・言語から2分野選択）                                                                                     |
| 実技 | 試験科目 | 音楽に関する技術／造形に関する技術／言語に関する技術                                                                          |
| 実技 | 合格基準 | 選択した2分野とも満点の60%以上                                                                                                |
| 実技 | 結果発表 | 2027年1月12日 10:00（マイページ公開）                                                                                         |

### 3.1 コンポーネントモデル

- `exam_component` は `written`／`practical`。方式・科目・基準・結果を分けて保持；
- 筆記は 2 日間（10/24・10/25）で単一の `exam_date` にできないため、`exam_schedule` のテキストで保持；
- 実技は 1 日（12/13）のため `exam_date` を使用；
- 9 科目／3 分野は新しい科目軸を作らず `exam_subjects` の文言に含めた（科目別の合格率・問題数は公式未掲載のため先取りしない）；
- 受験料はオンライン決済の事務手数料を `fee` の display に併記し、独立した fee ファクトには分割していない。

## 4. レビュー連鎖

- 7 ソース、16 候補；
- 候補 ID は `exam_session`・`exam_level_id`・`exam_component`・`delivery_mode` を含む（`令和8年度後期`／`hoikushi:single`／`written`・`practical`）；
- admin review API で逐次審査、reviewer=`owner`。根拠は全国保育士養成協議会の公式ページ（日程・支払方法・結果・受験資格・会場案内・筆記試験案内）；
- 16 件すべて approve。本番ファクトへの直接書き込みはなし。

## 5. テストとゲート

| コマンド                   | 結果                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| `npm run build`            | 通過                                                                                     |
| `npm test`                 | 608 passed                                                                               |
| `npm run test:python`      | 322 passed                                                                               |
| `npm run test:verify-gate` | 133 passed / 0 failed                                                                    |
| `npm run verify:all`       | hoikushi `passed: true`、16 facts、5 ページ 200、coverageGaps `[]`                       |
| `npm run audit:mvp`        | coverageGaps 6 件は既存 bookkeeping のみ；hoikushi 缺口なし、provenance 1492/1492 passed |
| `npm run hygiene:check`    | 既存 1 件（`docs/p2/P2_BASELINE.md` の機械パス）、本資格と無関係                         |

- `verify:all` は 22 資格中 21 資格 passed。唯一の失敗は既存 bookkeeping のローカル DB 回帰下限（869 < 1646）で、本資格とは無関係。
- ホームページは 22 枚目のカード追加で実測 46,721 bytes になったため、[ui-foundation.test.ts](../../tests/ui-foundation.test.ts) のインライン CSS 予算上限を `46,000` → `48,000` に更新（外部スタイルシートの制約は不変）。

## 6. ページ検証

| ページ                            | 結果                                                 |
| --------------------------------- | ---------------------------------------------------- |
| `/shikaku/hoikushi/`              | 200；「保育士」「12,700」を含む                      |
| `/shikaku/hoikushi/2026/`         | 200；「2026年10月24日」「2026年12月13日」を含む      |
| `/shikaku/hoikushi/application/`  | 200；「2026年7月3日」「2026年7月23日」を含む         |
| `/shikaku/hoikushi/exam-content/` | 200；「保育の心理学」「マークシート」「2分野」を含む |
| `/shikaku/hoikushi/pass-rate/`    | 200；「保育士」を含む（統計なし、空状態）            |
| `/sitemap.xml`                    | 200                                                  |

## 7. 未完了項目

1. **統計口径**：回次別の受験者数・合格者数は未投入（`post_event`、ゲートに影響なし）。
2. **筆記の単一日程**：2 日間のため `exam_date` ではなく `exam_schedule` で保持。日別の科目割当が必要になれば別フィールドを検討。
3. **科目別詳細**：9 科目／3 分野の問題数・単科時間は公式未掲載のため未投入。
4. **前期日程**：令和8年度前期は別日程のため未投入。必要なら別 session として追加し、後期と混在させない。
5. **2027 年度**：令和9年度日程は未公表のため先取りしない。
6. `audit:mvp` / `verify:all` の bookkeeping 環境例外は継続、本資格と無関係。
