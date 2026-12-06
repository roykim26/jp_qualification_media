# GSC 数据分析（2026-12-05）

> 由 `scripts/gsc-analyze.py` 于 2026-12-07 00:04:50 CST 自动生成。数据源：`docs/audit/gsc-data/2026-12-05`。
> 所有数值均由 CSV 聚合得出；缺失文件不补数。本报告不修改 `GSC_CONTENT_PRIORITY_2026-12-05.md` 的 provisional 结论。

## 0. 数据文件状态

| 文件            | 状态   | 行数 | 点击合计 | 展示合计 | 识别到的列                                  | 备注       |
| --------------- | ------ | ---- | -------- | -------- | ------------------------------------------- | ---------- |
| gsc_queries.csv | 已读取 | 174  | 1        | 594      | clicks, ctr, impressions, position, query   | OK         |
| gsc_pages.csv   | 已读取 | 36   | 4        | 923      | clicks, ctr, impressions, page, position    | OK         |
| gsc_country.csv | 已读取 | 13   | 4        | 919      | clicks, country, ctr, impressions, position | OK         |
| gsc_device.csv  | 已读取 | 3    | 4        | 919      | clicks, ctr, device, impressions, position  | OK         |
| gsc_index.csv   | 缺失   | 0    | —        | —        | —                                           | 未找到文件 |

缺失或异常项：

- gsc_index.csv 缺失

### 0.1 日期范围与口径

- 过滤器文件：`gsc_filters.csv`
  - 搜索类型：网页（基于文本）
  - 日期：过去 28 天
- 图表文件：`gsc_chart.csv`
  - 实际日期：2026-11-11 至 2026-12-04（24 天，其中有展示 21 天）
  - 图表合计：点击 4，展示 919，CTR 0.44%
- 各维度合计（直接由 CSV 行汇总）：
  - gsc_queries.csv：点击 1，展示 594，CTR 0.17%
  - gsc_pages.csv：点击 4，展示 923，CTR 0.43%
  - gsc_country.csv：点击 4，展示 919，CTR 0.44%
  - gsc_device.csv：点击 4，展示 919，CTR 0.44%
  - 查询合计小于页面合计属于 GSC 查询匿名化，不是漏导；各维度合计不要求完全相等。

## 1. Top 查询（按展示次数）

| #   | 查询                          | 点击 | 展示 | CTR   | 平均排名 |
| --- | ----------------------------- | ---- | ---- | ----- | -------- |
| 1   | 保育士試験                    | 0    | 184  | 0.00% | 9.0      |
| 2   | 保育士試験日程                | 0    | 29   | 0.00% | 9.1      |
| 3   | 保育士試験 申し込み           | 0    | 24   | 0.00% | 9.3      |
| 4   | 12月 資格試験 一覧            | 1    | 22   | 4.55% | 2.0      |
| 5   | 保育士試験 日程               | 0    | 18   | 0.00% | 8.9      |
| 6   | 2級土木施工管理技術検定       | 0    | 14   | 0.00% | 7.9      |
| 7   | 資格試験                      | 0    | 12   | 0.00% | 23.9     |
| 8   | 保育士試験申し込み            | 0    | 10   | 0.00% | 9.8      |
| 9   | 日商簿記 1級 試験             | 0    | 10   | 0.00% | 16.4     |
| 10  | fp 試験                       | 0    | 9    | 0.00% | 24.0     |
| 11  | fp試験                        | 0    | 9    | 0.00% | 26.7     |
| 12  | 保育士 試験 日程              | 0    | 8    | 0.00% | 8.5      |
| 13  | fp2 級 日程                   | 0    | 6    | 0.00% | 77.7     |
| 14  | 保育士試験 2026 申し込み      | 0    | 6    | 0.00% | 8.3      |
| 15  | fp 試験日                     | 0    | 5    | 0.00% | 37.4     |
| 16  | fp の試験                     | 0    | 4    | 0.00% | 21.2     |
| 17  | fp3 級 試験 日                | 0    | 4    | 0.00% | 71.8     |
| 18  | 保育士試験 いくら             | 0    | 4    | 0.00% | 9.5      |
| 19  | 簿記 1 級 試験 時間           | 0    | 4    | 0.00% | 15.0     |
| 20  | 行政 書士 試験 内容           | 0    | 4    | 0.00% | 79.0     |
| 21  | 資格試験 日程                 | 0    | 4    | 0.00% | 74.8     |
| 22  | ２級土木施工管理技術検定      | 0    | 4    | 0.00% | 8.2      |
| 23  | fp 技能 検定                  | 0    | 3    | 0.00% | 61.3     |
| 24  | fp 試験 日                    | 0    | 3    | 0.00% | 70.0     |
| 25  | ビジネス実務法務検定1級試験日 | 0    | 3    | 0.00% | 10.0     |

## 2. Top 页面（按展示次数）

数据源：`gsc_pages.csv`

| #   | 页面                                                                          | 点击 | 展示 | CTR    | 平均排名 |
| --- | ----------------------------------------------------------------------------- | ---- | ---- | ------ | -------- |
| 1   | https://shikakucheck.com/shikaku/hoikushi/                                    | 0    | 387  | 0.00%  | 9.7      |
| 2   | https://shikakucheck.com/schedule/                                            | 1    | 78   | 1.28%  | 32.7     |
| 3   | https://shikakucheck.com/shikaku/fp/                                          | 0    | 72   | 0.00%  | 31.7     |
| 4   | https://shikakucheck.com/shikaku/bookkeeping/                                 | 0    | 66   | 0.00%  | 16.8     |
| 5   | https://shikakucheck.com/shikaku/hisho-kentei/                                | 0    | 46   | 0.00%  | 22.0     |
| 6   | https://shikakucheck.com/shikaku/doboku-2/                                    | 0    | 39   | 0.00%  | 16.7     |
| 7   | https://shikakucheck.com/shikaku/business-law-kentei/                         | 0    | 31   | 0.00%  | 14.7     |
| 8   | https://shikakucheck.com/shikaku/fp/2026/                                     | 0    | 30   | 0.00%  | 23.4     |
| 9   | https://shikakucheck.com/                                                     | 1    | 26   | 3.85%  | 12.1     |
| 10  | https://shikakucheck.com/shikaku/it-passport/                                 | 0    | 24   | 0.00%  | 45.6     |
| 11  | https://shikakucheck.com/shikaku/gyoseishoshi/exam-content/                   | 0    | 18   | 0.00%  | 34.4     |
| 12  | https://shikakucheck.com/shikaku/kenchiku-2/                                  | 0    | 15   | 0.00%  | 14.1     |
| 13  | https://shikakucheck.com/shikaku/takken/2026/                                 | 0    | 14   | 0.00%  | 82.0     |
| 14  | https://shikakucheck.com/pass-rate/                                           | 1    | 13   | 7.69%  | 4.8      |
| 15  | https://shikakucheck.com/shikaku/information-security-management/             | 0    | 13   | 0.00%  | 16.1     |
| 16  | https://shikakucheck.com/shikaku/takken/                                      | 0    | 8    | 0.00%  | 65.5     |
| 17  | https://shikakucheck.com/shikaku/mansion-kanrishi/                            | 0    | 6    | 0.00%  | 28.5     |
| 18  | https://shikakucheck.com/shikaku/it-passport/exam-content/                    | 0    | 5    | 0.00%  | 85.4     |
| 19  | https://shikakucheck.com/about/privacy/                                       | 0    | 4    | 0.00%  | 162.0    |
| 20  | https://shikakucheck.com/shikaku/                                             | 0    | 4    | 0.00%  | 25.0     |
| 21  | https://shikakucheck.com/about/contact/                                       | 1    | 2    | 50.00% | 4.5      |
| 22  | https://shikakucheck.com/about/editorial-policy/                              | 0    | 2    | 0.00%  | 9.5      |
| 23  | https://shikakucheck.com/about/operator/                                      | 0    | 2    | 0.00%  | 4.5      |
| 24  | https://shikakucheck.com/compare/bookkeeping-vs-fp/                           | 0    | 2    | 0.00%  | 8.5      |
| 25  | https://shikakucheck.com/shikaku/information-security-management/application/ | 0    | 2    | 0.00%  | 8.0      |

## 3. 有展示无点击的机会词

筛选条件：展示 > 0 且点击 = 0，共 173 个；下表最多显示 20 个。

| #   | 查询                     | 展示 | 平均排名 | 映射资格     | 匹配方式  |
| --- | ------------------------ | ---- | -------- | ------------ | --------- |
| 1   | 保育士試験               | 184  | 9.0      | hoikushi     | alias     |
| 2   | 保育士試験日程           | 29   | 9.1      | hoikushi     | partial   |
| 3   | 保育士試験 申し込み      | 24   | 9.3      | hoikushi     | partial   |
| 4   | 保育士試験 日程          | 18   | 8.9      | hoikushi     | partial   |
| 5   | 2級土木施工管理技術検定  | 14   | 7.9      | doboku-2     | alias     |
| 6   | 資格試験                 | 12   | 23.9     | unmatched    | unmatched |
| 7   | 保育士試験申し込み       | 10   | 9.8      | hoikushi     | partial   |
| 8   | 日商簿記 1級 試験        | 10   | 16.4     | bookkeeping  | partial   |
| 9   | fp 試験                  | 9    | 24.0     | fp           | partial   |
| 10  | fp試験                   | 9    | 26.7     | fp           | partial   |
| 11  | 保育士 試験 日程         | 8    | 8.5      | hoikushi     | partial   |
| 12  | fp2 級 日程              | 6    | 77.7     | fp           | partial   |
| 13  | 保育士試験 2026 申し込み | 6    | 8.3      | hoikushi     | partial   |
| 14  | fp 試験日                | 5    | 37.4     | fp           | partial   |
| 15  | fp の試験                | 4    | 21.2     | fp           | partial   |
| 16  | fp3 級 試験 日           | 4    | 71.8     | fp           | partial   |
| 17  | 保育士試験 いくら        | 4    | 9.5      | hoikushi     | partial   |
| 18  | 簿記 1 級 試験 時間      | 4    | 15.0     | bookkeeping  | partial   |
| 19  | 行政 書士 試験 内容      | 4    | 79.0     | gyoseishoshi | partial   |
| 20  | 資格試験 日程            | 4    | 74.8     | unmatched    | unmatched |

## 4. 按 22 个资格映射

匹配规则：`page` 命中 `/shikaku/{slug}/` 记为 `url_exact`；查询词归一化后等于官方名 / 别名记为 `official_name` / `alias`；包含官方名或别名记为 `partial`；其余为 `unmatched`。

| #   | slug                            | 官方名                       | 匹配行数 | 展示 | 点击 | CTR   | 平均排名 | Top 查询                          |
| --- | ------------------------------- | ---------------------------- | -------- | ---- | ---- | ----- | -------- | --------------------------------- |
| 1   | takken                          | 宅地建物取引士               | 12       | 14   | 0    | 0.00% | 82.5     | 宅建 試験日 2026                  |
| 2   | gyoseishoshi                    | 行政書士                     | 11       | 18   | 0    | 0.00% | 34.4     | 行政 書士 試験 内容               |
| 3   | it-passport                     | ITパスポート                 | 13       | 15   | 0    | 0.00% | 70.3     | itパスポート 申し込み 日程        |
| 4   | fundamental-it-engineer         | 基本情報技術者               | 0        | 0    | 0    | —     | —        | —                                 |
| 5   | bookkeeping                     | 日商簿記                     | 13       | 28   | 0    | 0.00% | 23.5     | 日商簿記 1級 試験                 |
| 6   | fp                              | FP技能検定                   | 18       | 55   | 0    | 0.00% | 46.9     | fp 試験                           |
| 7   | kashikin-shuninsha              | 貸金業務取扱主任者           | 0        | 0    | 0    | —     | —        | —                                 |
| 8   | chintai-kanrishi                | 賃貸不動産経営管理士         | 0        | 0    | 0    | —     | —        | —                                 |
| 9   | kanri-gyomu-shuninsha           | 管理業務主任者               | 0        | 0    | 0    | —     | —        | —                                 |
| 10  | mansion-kanrishi                | マンション管理士             | 3        | 3    | 0    | 0.00% | 41.3     | マンション管理士願書              |
| 11  | kaigo-fukushishi                | 介護福祉士                   | 1        | 1    | 0    | 0.00% | 6.0      | 認定介護福祉士 申し込み           |
| 12  | information-security-management | 情報セキュリティマネジメント | 5        | 6    | 0    | 0.00% | 17.0     | 情報セキュリティマネジメント 受験 |
| 13  | hisho-kentei                    | 秘書検定                     | 8        | 8    | 0    | 0.00% | 55.0     | 秘書検定 3級 試験会場             |
| 14  | business-law-kentei             | ビジネス実務法務検定         | 8        | 12   | 0    | 0.00% | 16.3     | ビジネス実務法務検定1級試験日     |
| 15  | tsukanshi                       | 通関士                       | 0        | 0    | 0    | —     | —        | —                                 |
| 16  | information-security-specialist | 情報処理安全確保支援士       | 0        | 0    | 0    | —     | —        | —                                 |
| 17  | electrician-second              | 第二種電気工事士             | 0        | 0    | 0    | —     | —        | —                                 |
| 18  | health-supervisor-first         | 第一種衛生管理者             | 0        | 0    | 0    | —     | —        | —                                 |
| 19  | kikenbutsu-otsu-4               | 危険物取扱者（乙種第4類）    | 0        | 0    | 0    | —     | —        | —                                 |
| 20  | doboku-2                        | 2級土木施工管理技士          | 2        | 18   | 0    | 0.00% | 7.9      | 2級土木施工管理技術検定           |
| 21  | kenchiku-2                      | 2級建築施工管理技士          | 0        | 0    | 0    | —     | —        | —                                 |
| 22  | hoikushi                        | 保育士                       | 41       | 330  | 0    | 0.00% | 9.3      | 保育士試験                        |

### 未匹配查询（other）

未匹配查询共 39 个（下表最多显示 10 个）；不强行归类，保留为 other。

| 查询                                 | 展示 | 点击 | 平均排名 |
| ------------------------------------ | ---- | ---- | -------- |
| 12月 資格試験 一覧                   | 22   | 1    | 2.0      |
| 資格試験                             | 12   | 0    | 23.9     |
| 資格試験 日程                        | 4    | 0    | 74.8     |
| ファイナンシャルプランナー 試験会場  | 3    | 0    | 27.0     |
| ファイナンシャルプランナー 資格 日程 | 3    | 0    | 45.3     |
| 二級土木施工管理技術検定             | 2    | 0    | 7.5      |
| 二級施工管理技士 試験日              | 2    | 0    | 11.0     |
| 今日合格発表の資格                   | 2    | 0    | 11.0     |
| 保育試験                             | 2    | 0    | 19.0     |
| 資格 試験 今日                       | 2    | 0    | 39.5     |

## 5. 国家/地区

| #   | 国家/地区 | 点击 | 展示 | CTR   | 平均排名 |
| --- | --------- | ---- | ---- | ----- | -------- |
| 1   | 日本      | 4    | 893  | 0.45% | 20.0     |
| 2   | 美国      | 0    | 15   | 0.00% | 14.5     |
| 3   | 俄罗斯    | 0    | 1    | 0.00% | 25.0     |
| 4   | 南非      | 0    | 1    | 0.00% | 8.0      |
| 5   | 印度      | 0    | 1    | 0.00% | 91.0     |
| 6   | 摩尔多瓦  | 0    | 1    | 0.00% | 5.0      |
| 7   | 新加坡    | 0    | 1    | 0.00% | 2.0      |
| 8   | 未知地区  | 0    | 1    | 0.00% | 20.0     |
| 9   | 法国      | 0    | 1    | 0.00% | 4.0      |
| 10  | 英国      | 0    | 1    | 0.00% | 84.0     |

## 6. 设备

| 设备     | 点击 | 展示 | CTR   | 平均排名 |
| -------- | ---- | ---- | ----- | -------- |
| 移动设备 | 2    | 628  | 0.32% | 13.6     |
| 桌面     | 2    | 281  | 0.71% | 34.0     |
| 平板电脑 | 0    | 10   | 0.00% | 23.8     |

## 7. 收录（gsc_index.csv）

`gsc_index.csv` 缺失，跳过收录分析。

## 8. 前后 28 天对比（可选）

未提供 `gsc_queries_prev28.csv`，本次不做前后 28 天对比。

## 9. 内容优先级建议（3–5 条）

1. 页面优先级：`https://shikakucheck.com/shikaku/hoikushi/`（展示 387，排名 9.7）、`https://shikakucheck.com/shikaku/fp/`（展示 72，排名 31.7）、`https://shikakucheck.com/shikaku/bookkeeping/`（展示 66，排名 16.8）有展示但 0 点击。先改这些页面的标题/描述与首屏答案块，展示最高的页面优先；复跑同口径确认点击变化。
2. 有展示无点击：共 173 个查询，展示最高的是 `保育士試験`（展示 184，排名 9.0）、`保育士試験日程`（展示 29，排名 9.1）、`保育士試験 申し込み`（展示 24，排名 9.3）。优先检查对应落地页的标题/描述与首屏答案块，并补一段直接回答该查询的问答；能映射到资格页的优先改标题/描述。
3. 高展示但 CTR 低（页面维度，展示≥30、CTR<2%）：`https://shikakucheck.com/schedule/`（展示 78，CTR 1.28%，排名 32.7）。先补强页面内容与内链提升排名；排名进入前 20 后再改标题/描述。
4. 本次查询维度有 10 个资格 0 匹配（fundamental-it-engineer、kashikin-shuninsha、chintai-kanrishi、kanri-gyomu-shuninsha、tsukanshi、information-security-specialist、electrician-second、health-supervisor-first、kikenbutsu-otsu-4、kenchiku-2）。在没有查询需求证据前不为这些资格新增内容；先把内容预算放在有展示的 12 个资格。

## 10. 数据质量与限制

- 本报告只覆盖 `docs/audit/gsc-data/2026-12-05` 中实际存在的文件；缺失项已在第 0 节标注。
- CTR 用“点击 ÷ 展示”重算；平均排名按展示次数加权。
- `unmatched` 查询不会被强行归入某个资格。
- 单窗口数据不构成趋势结论；需要前后 28 天文件才能比较。
- 样本量限制：本次若总展示低、且多数查询展示 ≤30，Top 排序和“机会词”只能算初步判断。
- 缺少 `gsc_index.csv` 时无法判断未收录页面对展示的影响，也不能把“未收录”当作内容问题处理。
- 报告每次运行覆盖生成；provisional 结论仍需人工审核后再替换。
