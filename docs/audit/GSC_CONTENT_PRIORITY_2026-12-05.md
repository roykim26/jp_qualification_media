# GSC 分析流程与内容优先级（T20）2026-12-05

- 目标：把 Search Console 的展示/点击/排名数据映射到 22 个资格与现有指南，形成一页可执行的内容优先级。
- 权限现状：**当前没有 GSC 只读权限，也没有可用的 GSC API 凭据。** 本文不编造 GSC 数值；结论标注为 provisional，取数后按同一模板替换。
- 凭据规则：服务账号 JSON、OAuth token、导出文件中的账号信息一律不入库；只在运行环境或 GSC 后台临时使用。

## 1. GSC 导出 / 检查清单

### 1.1 Performance（搜索效果）

| 步骤 | 操作                                                      | 输出                                                                       |
| ---- | --------------------------------------------------------- | -------------------------------------------------------------------------- |
| 1    | GSC → Search results → Date：最近 28 天，并与前 28 天对比 | 两个时间窗                                                                 |
| 2    | Search type：Web；打开“Total impressions”口径             | 统一口径                                                                   |
| 3    | 维度依次切到 Query、Page、Country、Device                 | 四张视图                                                                   |
| 4    | 每张视图右上角 Export → CSV                               | `gsc_queries.csv`、`gsc_pages.csv`、`gsc_countries.csv`、`gsc_devices.csv` |
| 5    | 记录导出日期与过滤器（国家/设备/搜索类型）                | 写入文件头或同目录 `README`                                                |

### 1.2 Pages（收录）

| 步骤 | 操作                                                                                                                           | 输出            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| 1    | GSC → Indexing → Pages                                                                                                         | 已收录/未收录   |
| 2    | 按“Not indexed”原因分组：Crawled - currently not indexed、Discovered、Duplicate、Alternative page with proper canonical tag 等 | `gsc_index.csv` |
| 3    | 导出未收录 URL 列表；重点看 `/shikaku/`、`/guide/`、`/compare/`                                                                | 待修 URL        |
| 4    | 抽样 10 个 URL 用 URL Inspection 看 last crawl、canonical、robots                                                              | 抽样记录        |

### 1.3 Queries（查询）

| 步骤 | 操作                                                                                                    | 输出                    |
| ---- | ------------------------------------------------------------------------------------------------------- | ----------------------- |
| 1    | Performance → Queries → 按 Impressions 降序，再按 Position 升序各导一次                                 | 高曝光 + 高排名两类     |
| 2    | 用 `query` 包含资格名/别名做过滤，记录命中 slug                                                         | `gsc_query_mapping.csv` |
| 3    | 标记品牌词（shikakucheck / 资格检查）、导航词（一覧、比較）、意图词（日程、締切、受験料、合格率、資格） | 意图标签                |
| 4    | 对 CTR 明显低于同位置均值的 query 做标题/描述待办                                                       | 内容待办                |

### 1.4 字段模板

`gsc_queries.csv`

```csv
query,page,country,device,clicks,impressions,ctr,position,date_start,date_end,search_type
```

`gsc_pages.csv`

```csv
page,clicks,impressions,ctr,position,date_start,date_end,search_type
```

`gsc_index.csv`

```csv
page,indexing_state,reason,last_crawled,canonical,verdict
```

`gsc_query_mapping.csv`

```csv
query,matched_slug,match_type,intent,clicks,impressions,ctr,position
```

`match_type` 取值：`url_exact`、`official_name`、`alias`、`partial`、`unmatched`。

## 2. 映射到 22 个资格与现有指南

### 2.1 URL 规则

- 资格概要/年度页：`https://shikakucheck.com/shikaku/{slug}/`
- 资格年度页：`https://shikakucheck.com/shikaku/{slug}/{year}/`
- 比较页：`https://shikakucheck.com/compare/{slug}/`
- 指南页：`https://shikakucheck.com/guide/{slug}/`

### 2.2 Query → slug 规则（按优先级）

1. `page` 路径命中 `/shikaku/{slug}/` → `url_exact`。
2. `query` 归一化（全角→半角、大小写、去除空格）后与 `officialNameJa` 完全相等 → `official_name`。
3. 与 `aliasesJa` 任一完全相等 → `alias`。
4. `query` 包含 `officialNameJa` 或别名 → `partial`。
5. 其余 → `unmatched`，进入“other”桶，不硬塞给某资格。

### 2.3 22 个资格映射表

| #   | slug                            | 官方名                       | 别名                                       |
| --- | ------------------------------- | ---------------------------- | ------------------------------------------ |
| 1   | takken                          | 宅地建物取引士               | 宅建                                       |
| 2   | gyoseishoshi                    | 行政書士                     | —                                          |
| 3   | it-passport                     | ITパスポート                 | ITパス                                     |
| 4   | fundamental-it-engineer         | 基本情報技術者               | FE                                         |
| 5   | bookkeeping                     | 日商簿記                     | 簿記                                       |
| 6   | fp                              | FP技能検定                   | FP、ファイナンシャル・プランニング技能検定 |
| 7   | kashikin-shuninsha              | 貸金業務取扱主任者           | 貸金主任者、貸金業務取扱主任者資格試験     |
| 8   | chintai-kanrishi                | 賃貸不動産経営管理士         | 賃貸不動産経営管理士試験、賃貸経営管理士   |
| 9   | kanri-gyomu-shuninsha           | 管理業務主任者               | 管理業務主任者試験                         |
| 10  | mansion-kanrishi                | マンション管理士             | マンション管理士試験                       |
| 11  | kaigo-fukushishi                | 介護福祉士                   | 介護福祉士国家試験                         |
| 12  | information-security-management | 情報セキュリティマネジメント | 情報セキュリティマネジメント試験、SG       |
| 13  | hisho-kentei                    | 秘書検定                     | 秘書技能検定                               |
| 14  | business-law-kentei             | ビジネス実務法務検定         | ビジネス実務法務検定試験、ビジ法           |
| 15  | tsukanshi                       | 通関士                       | 通関士試験                                 |
| 16  | information-security-specialist | 情報処理安全確保支援士       | 登録セキスペ、セキスぺ、SC                 |
| 17  | electrician-second              | 第二種電気工事士             | 電工二種、電工2種                          |
| 18  | health-supervisor-first         | 第一種衛生管理者             | 一種衛生管理者、衛生管理者                 |
| 19  | kikenbutsu-otsu-4               | 危険物取扱者（乙種第4類）    | 危険物乙4、乙種第4類                       |
| 20  | doboku-2                        | 2級土木施工管理技士          | 土木2級、2級土木                           |
| 21  | kenchiku-2                      | 2級建築施工管理技士          | 建築2級、2級建築                           |
| 22  | hoikushi                        | 保育士                       | 保育士試験、保育士資格                     |

### 2.4 现有指南（映射到同一张表）

| 类型    | slug                                   | 用途                |
| ------- | -------------------------------------- | ------------------- |
| guide   | official-information-check             | 官方信息核查方法    |
| guide   | annual-schedule-planning               | 年度日程规划        |
| guide   | application-checklist                  | 报名材料清单        |
| guide   | how-to-read-pass-rates                 | 合格率阅读方法      |
| compare | takken-vs-gyoseishoshi                 | 宅建 vs 行政書士    |
| compare | it-passport-vs-fundamental-it-engineer | IT 护照 vs 基本情報 |
| compare | bookkeeping-vs-fp                      | 簿記 vs FP          |

指南页不按资格 slug 归属，按 `page` 路径单独统计；比较页可同时贡献两个资格的主题权重。

## 3. 一页内容优先级结论（provisional，待 GSC 数据替换）

### 3.0 2026-12-05 取数结果（受阻，无法替换）

- 取数时间：2026-12-05 21:23（Asia/Shanghai）。
- 结果：本机 Chrome 的默认配置未登录 Google，访问属性 URL 被重定向到 `https://search.google.com/search-console/about`，登录链接指向 `accounts.google.com/ServiceLogin`；无 SID/HSID/`__Secure-1PSID` 等 Google 认证 cookie。
- 因此 Performance（近 28 天 / 前 28 天）、Pages、Indexing 均未取得任何数据；`samples` 全为 0。
- 验证方式：GSC 属性设置页不可达，**无法确认**。站点代码只实现了 HTML 标记（`<meta name="google-site-verification">`，见 `apps/web/src/layout.ts`、`apps/web/src/design-v2.ts`），未实现 HTML 文件验证；这只是站点侧迹象，不是 GSC 设置的确认。
- 原始记录：[access_status.json](gsc-data/2026-12-05/access_status.json)。
- 处置：未改任何 GSC 设置，未点验证/用户管理/移除，未尝试登录或 2FA；第 3 节其余 provisional 结论保持不变，等登录态恢复后按同一模板重跑。

没有 GSC 权限时，不用搜索量假装结论。以下只依据现有数据完整性与站点结构：

### 现在就能做（不依赖 GSC）

1. **3 个已有官方合格率数据的资格做深**：`bookkeeping`、`hisho-kentei`、`business-law-kentei`。矩阵显示当前只有这 3 个资格有 `pass_rate` satisfied 事实；把年度对比、统计口径、报考/合格人数来源讲清楚。
2. **6 个高需求资格先补官方统计再上合格率内容**：`takken`、`fp`、`it-passport`、`fundamental-it-engineer`、`electrician-second`、`kikenbutsu-otsu-4`。矩阵中这 6 个资格的 `pass_rate` 全部是 `post_event_skipped`；没有官方统计前不发布“合格率”承诺。
3. **22 个资格的年度日程/申込締切聚合页**：矩阵中 `application_deadline` 47 行有 31 行 satisfied、16 行不适用；优先把已有官方日程的资格做成可引用的一屏结论，再补空缺。
4. **指南页做内链枢纽**：`annual-schedule-planning` 指向全部资格年度页，`how-to-read-pass-rates` 只指向已具备官方统计的 3 个资格，避免“空统计”页面互链。

### GSC 接入后（按数据重排）

1. 用 `gsc_pages.csv` 找“有展示无点击”的资格页，优先改标题/描述/答案块。
2. 用 `gsc_queries.csv` 找“高展示、低 CTR、位置 5–20”的 query，映射到 slug 后做对应段落补强。
3. 用 `gsc_index.csv` 先修 Crawled/Discovered 未收录，再谈内容扩张。
4. 每两周复跑同一模板，比较点击与位置变化；没有变化的页面不继续加内容。

### 明确不做

- 不在没有官方统计时生成“合格率”数字或排名。
- 不按主观“热度”给资格排序；排序必须来自 GSC 或官方报考人数。
- 不为 GSC 单独造薄页；新页面必须能映射到已有资格/指南并进入 sitemap。

## 4. 无权限时的直接执行步骤

1. 向站点所有者申请 GSC 属性 `https://shikakucheck.com/` 的 **Restricted** 或 **Full** 只读权限（不要 Owner）。
2. 如果需要 API：创建只读服务账号，加为 GSC 用户；凭据放在运行环境（如 `GSC_SERVICE_ACCOUNT_JSON`）或本机密钥链，**不写入仓库**。
3. 用第 1 节的清单在 UI 导出 4 张 CSV；如果只能 API，按 `searchanalytics.query` 拉取 `query`、`page`、`country`、`device` 四个维度，日期窗用最近 28 天与前一 28 天。
4. 用第 2.2 节规则生成 `gsc_query_mapping.csv`；`unmatched` 保留原样，不强行归类。
5. 把结果填入第 3 节，替换 provisional 结论；导出文件与凭据都不提交到 git。

## 5. 当前阻塞

| 项                      | 状态                             | 需要的权限/动作                            |
| ----------------------- | -------------------------------- | ------------------------------------------ |
| GSC Performance 导出    | 未执行：登录态失效（2026-12-05） | 先在 Chrome 登录有该属性权限的 Google 账号 |
| GSC Pages/Indexing 导出 | 未执行：登录态失效（2026-12-05） | 同上                                       |
| GSC Queries 映射        | 未执行：登录态失效（2026-12-05） | 同上                                       |

手动导出方案：把 GSC 导出的 CSV 放到 `docs/audit/gsc-data/2026-12-05/`（命名与列要求见该目录的 `README.md`），然后在仓库根目录运行 `python scripts/gsc-analyze.py`，生成 `docs/audit/GSC_ANALYSIS_2026-12-05.md`。本节 provisional 结论在人工审核前不变。

## 6. T19 已执行页面（2026-12-05）

GSC 仍未接入，本节只能按第 3 节的 provisional 结论执行。新增页面的数值全部来自 `approved` 的 `pass_rate` 事实，来源 URL 取 `snapshots` 表的官方地址；没有官方统计的资格不新增“合格率”页。

| 新增页面                                        | 依据（第 3 节）             | 使用的已审核事实                                                                                              | 官方来源                                                                                   |
| ----------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `/guide/bookkeeping-pass-rate-reading/`         | 现在就能做 #1               | 第173回（2026.06.14）1級 21.2%、2級 15.1%、3級 33.8%（`bookkeeping:*:pass_rate`，approved）                   | 日商簿記 1/2/3級 過去のデータ（kentei.ne.jp/bookkeeping/candidate-data/data_class1・2・3） |
| `/guide/hisho-kentei-pass-rate-reading/`        | 现在就能做 #1               | 第139回（2026年）1級 31.4%、準1級 42.3%、2級 56.3%、3級 74.8%（`hisho-kentei:*:pass_rate`，approved）         | 秘書検定 受験者状況（jitsumu-ginou-kentei.jp/HS/totalize/3050）                            |
| `/guide/business-law-kentei-pass-rate-reading/` | 现在就能做 #1               | 第58回（2025年）1級 9.2%；第59回（2026年）2級 35.6%、3級 56.9%（`business-law-kentei:*:pass_rate`，approved） | ビジネス実務法務検定 公式統計（kentei.tokyo-cci.or.jp/houmu/about/data.html）              |
| `/compare/takken-vs-kanri-gyomu-shuninsha/`     | 现在就能做 #4（比较页内链） | 不写具体数值；只比较官方信息的确认项目，回避 takken 无已批准 pass_rate 的缺口                                 | 两资格现有官方事实与来源合同                                                               |

放弃的选题：

- 不为 `takken`、`fp`、`it-passport`、`fundamental-it-engineer`、`electrician-second`、`kikenbutsu-otsu-4` 新增“合格率”页：第 3 节明确这 6 个资格是 `post_event_skipped`，没有官方统计。
- 不做 22 资格日程/申込締切的静态汇总页：日期会随年度变化，静态页会变成过期薄页；现有 `/schedule/` 与资格年度页已由事实驱动。
- 不新增通用“报考流程”薄页：现有 `application-checklist`、`official-information-check` 已覆盖，继续加只会重复。
  | 按 GSC 重排内容优先级 | 待数据 | 先完成第 1–2 节 |
