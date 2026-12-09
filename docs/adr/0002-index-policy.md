# ADR 0002：公开站的索引策略（哪些 URL 可被收录）

- 状态：已接受（2026-11-24）
- 背景：索引行为此前散落在 `apps/web/src/render.ts` 的若干 `noindex:` 赋值、`apps/web/src/sitemap.ts` 的路径拼装和 `scripts/verify-lib.mjs` 的断言里，没有任何一处成文说明「为什么这个 URL 收、那个 URL 不收」。2026-11-24 的只读审计（`docs/audit/V2_GAP_MATRIX.md` G-02／G-03／G-14／G-18）发现三处口径不一致：`/pass-rate/?sort=` 可被索引、年度空壳页 200 且 canonical 自指、部分薄页在 sitemap 里。本 ADR 把判据固定下来，后续改索引行为先改这里。

## 1. 三条判据

一个 URL 只有同时满足下面三条才可被收录（indexable）：

1. **有真实已批准内容**：页面渲染出的正式事实（approved facts）或历史统计不为空。空栏目页、只有导航和说明的壳页一律不可索引。
2. **不是参数变体**：查询参数只用于筛选/排序/翻页，同一个内容有多种参数组合的，参数版一律 `noindex,follow`，可索引版只保留无参数的那个 URL。
3. **与 sitemap 一致**：可索引的页面必须出现在 `/sitemap.xml` 里；不可索引的页面必须不在 sitemap 里。这条由 `scripts/verify-lib.mjs:147-168` 的 `evaluateSitemapRoutes` 双向断言强制（`indexable && !listed` → `Sitemap missing the indexable … page`；`!indexable && listed` → `Sitemap lists the noindex … page`）。

## 2. 现行判定表（2026-11-24 按 `01b86dd` 现取）

| URL 形态                                         | 索引    | 依据                                                                                                                  |
| ------------------------------------------------ | ------- | --------------------------------------------------------------------------------------------------------------------- |
| `/`                                              | 可索引  | 固定入口                                                                                                              |
| `/shikaku/`（无 `?q=`）                          | 可索引  | `render.ts` 目录页                                                                                                    |
| `/shikaku/?q=…`                                  | noindex | `render.ts:1674`：搜索参数变体                                                                                        |
| `/shikaku/{slug}/`（概要）                       | 可索引  | 有事实时                                                                                                              |
| `/shikaku/{slug}/{year}/`（年度）                | 可索引  | 该年度有事实时；**无事实的空壳页仍返回 200 但 `noindex`，canonical 指 `/shikaku/{slug}/`**（G-03，2026-11-25 已实施） |
| `/shikaku/{slug}/application/`、`/exam-content/` | 可索引  | 该栏目有内容时                                                                                                        |
| `/shikaku/{slug}/pass-rate/`                     | 可索引  | 有任一历史统计时（`qualificationSectionHasContent`，`render.ts:1321-1333`）                                           |
| `/shikaku/{slug}/pass-rate/?year=YYYY`           | noindex | `render.ts:1561` 第二项：参数筛选变体（product-design 18.2）                                                          |
| `/schedule/`（无筛选）                           | 可索引  | 主导航入口                                                                                                            |
| `/schedule/?…`（任一筛选）                       | noindex | `render.ts:1989` `noindex: filtered`                                                                                  |
| `/compare/`（未选资格）                          | 可索引  | `render.ts:2119` 仅在 `selectedCount>0` 时 noindex                                                                    |
| `/compare/?…`（已选 ≥1）                         | noindex | 同上                                                                                                                  |
| `/pass-rate/`                                    | 可索引  | 有历史统计时；**必须仍在 sitemap 内**（`evaluateSitemapRoutes` 要求 indexable ⇔ listed）                              |
| `/pass-rate/?sort=…&order=…`                     | noindex | **本 ADR 新定**：参数变体（G-02），canonical 指 `/pass-rate/`；**2026-11-24 已实现**（§3.1）                          |
| `/updates/`                                      | 可索引  | `render.ts:2519` 仅在 `filtered \|\| page>1` 时 noindex                                                               |
| `/updates/?page=N`（N>1）与任一筛选              | noindex | 同上                                                                                                                  |
| `/updates/{id}/`（逐事实变更记录）               | noindex | 2026-12-09 决策（§7）：URL 为 `change:…` 哈希式 ID，单条变更无独立搜索需求，且数量随事实变更无上限增长                |
| `/guide/`、`/guide/{slug}`                       | 可索引  | 编辑内容                                                                                                              |
| `/about/{slug}`（9 页）                          | 可索引  | 编辑内容                                                                                                              |
| `/sitemap.xml`、`/robots.txt`                    | 不适用  | 机器文件                                                                                                              |
| `/version`                                       | 不适用  | T04 机器端点（JSON，`no-store`），返回构建 SHA 与 V2 模式；无 canonical、不进 sitemap                                 |
| 错误页、404                                      | noindex | `render.ts:2528`、`:2674`                                                                                             |

**`?year=` 与 `?sort=`／`?order=` 一律不收**：`scripts/verify-lib.mjs` 的 `evaluateSitemapRoutes` 用 `/\?(?:year|sort|order)=/` 匹配 sitemap 里的参数变体并直接报 `Sitemap lists a parameter-filtered page`；`verifyQualification` 另有针对 bookkeeping `pass-rate/?year=` 必须含 noindex 的断言，以及 `/pass-rate/`（可索引）与 `/pass-rate/?sort=`（noindex）的成对探针。

## 3. 三条已定但尚未实施的决策（2026-11-24 号主拍板）

1. **`/pass-rate/?sort=`／`/pass-rate/` 空表 → `noindex,follow`，canonical 指 `/pass-rate/`**。现状 `apps/web/src/server.ts:280-299` 把 `sort`／`order` 从 `searchParams.get()` 原样传给 `renderPassRateIndex`，既不白名单也不加 noindex；`render.ts:2283` 内部虽有 `passRateSortKeys.includes(...)` 兜底，但兜底只影响排序结果、不影响索引。属修 bug，不是产品判断。
   - **已实施（2026-11-24 Sprint 1，G-02）**：`apps/web/src/render.ts` 新增 `parsePassRateIndexQuery(params)`（白名单 `passRateSortKeys`、`order` 只认 `desc`、`noindex: sort !== null || order !== null`）；`renderPassRateIndex` 的 `PassRateIndexOptions` 增 `noindex`，仅在带参时透传给 `renderPublicDocument`。`apps/web/src/server.ts` 的 `/pass-rate/` 路由改走该解析函数。
   - **未实施部分（故意留下）**：`/pass-rate/` **空表** 仍可索引。加 `noindex` 会让它从 sitemap 消失或触发 indexable↔listed 断言冲突，属于 G-06「薄页/空表 sitemap 准入」的范畴，需要单独拍板后再做。
2. **年度空壳页保留 200 + `noindex`，canonical 从自指改指 `/shikaku/{slug}/`**。现状 `render.ts:1519-1524` 的 `canonicalPath` 只按请求的 `year` 拼，不校验该年有没有事实，于是 `/2025/`、`/2027/`、`/2030/` 这类空壳页既 200 又 canonical 自指。选这个方案而不是 301／404：纯元数据改动、零 URL 行为风险；301 会让搜「2027 年日程」的用户落到概要页，404 太激进。
   - **已实施（2026-11-25，G-03）**：`render.ts` 的 `canonicalPath` 在 `annual` 且 `qualificationSectionHasContent(view, 'annual', year)` 为假时输出 `/shikaku/{slug}/`；有内容的年度仍自指。`tests/web-render.test.ts` 的年度 2025 用例断言同步翻转。
3. **9 组无尾斜杠 URL 不做 301**。先只查 canonical 是否已归一（`canonicalHref()` 生成的都是带尾斜杠版），canonical 已归一就说明重复风险已被缓解；加 301 改的是 URL 行为，风险远高于改 canonical。

## 4. 明确不做的

- **不做**无尾斜杠 → 带尾斜杠的 301 跳转（同上第 3 条）。
- **不改**无筛选 `/schedule/` 空态的索引状态：它是主导航入口，不是搜索落地目标；noindex 导航页会削弱站点结构。要补的是「为什么没有 + 数据来源」说明。
- **不删** 3 个薄 pass-rate 页（`/shikaku/{slug}/pass-rate/` 的单年版本）出 sitemap：它们有真实 approved facts 的单年合格率，不是空页；同模板相似度高的问题靠补「数据来源／统计口径／为何只有单年」解决。
- **不改** API 降级分层（**2026-11-24 Sprint 2B 修订**）：原决定是「API 不可达 → 502；可达但无数据 → 200 空态 + `noindex`」。2B 实测发现前半句的 502 对搜索是错的——502 会被当成「源站坏了」而保留旧索引，且 `/sitemap.xml` 在上游故障时也返回 502 且 `content-type: text/html`（XML 端点吐 HTML）。Sprint 2B 把**上游不可用**（连接失败／非 2xx）统一改为 **503 + `Retry-After: 60` + noindex**（`apps/web/src/server.ts` 的 `UpstreamUnavailableError`），「可达但无数据 → 200 空态」保持不变。`/` 例外，仍 200（见 §5）。

## 5. 实现约束

- `noindex` 只在 `apps/web/src/layout.ts:251-253` 一处输出 `<meta name="robots" content="noindex,follow">`；`layout.ts:258-260` 在 noindex 时把 `structuredData` 置空。**不要在页面模板里另写 robots meta**。
- 任何索引状态改动必须同批改 `scripts/verify-lib.mjs` 的断言与 `tests/web-sitemap.test.ts`／`tests/web-render.test.ts`，否则 CI 的 `verify:all` 会红在 indexable↔listed 不等价。
- **内链不得指向 noindex 变体**（G-18）。`/pass-rate/` 比较表的数据行链接指向 `/shikaku/{slug}/pass-rate/`（可索引），**不指向** `?year=` 变体；`verifyQualification` 的 `/pass-rate/` 探针会检查表格内不出现 `?year=`。资格详情页内部的年度导航（`yearLinkHref`，`render.ts:1348-1357`）仍指向 `?year=`，属站内导航而非索引出口，不在本约束内。
- sitemap 的路径来源只有两处：`apps/web/src/server.ts:197-208` 的 `stablePaths`（含 `editorialComparisonSlugs`／`editorialGuideSlugs`／`editorialAboutSlugs` 展开）与 `:215-221` 追加的 `sitemapQualificationPaths`。新增可索引页面必须同时改这两处之一。
- **上游故障的响应分层**（Sprint 2B，2026-11-24）：`apps/web/src/server.ts` 的 `fetchUpstream()` 在连接失败或非 2xx 时抛 `UpstreamUnavailableError`；顶层 catch 对它的响应是 `503` + `retry-after: 60` + `renderErrorPage()`（noindex、无 canonical、无 structured data）。非该类错误仍是 502。**`/` 绝不能改成 503**：`deploy/docker-compose.prod.yml` 的 web healthcheck 打 `/`，Caddy 依赖 `service_healthy`，`/` 一旦非 2xx 会让容器 unhealthy、Caddy 不启动、全站不可用；`/` 用 `Promise.allSettled` 降级为空模块并保持 200，是有意的例外。静态路由（`/images/`、`/assets/`、`/robots.txt`、`/guide/`、`/about/*`、`/compare/{slug}`、404）从不 fetch，因此不会落入该 catch，**不是全站 503**。`/sitemap.xml` 同样走 `fetchUpstream`，故障时 503 而非吐半截 XML。回归测试在 `tests/web-server.test.ts`（桩 API 驱动真实 `handleRequest`：正常 200／合法空 200／上游 5xx 503／连接失败 503／sitemap 503／静态页仍 200／首页仍 200／恢复后回 200）。
- `apps/web/src/sitemap.ts` 的 `sitemapQualificationPaths(slug, status, content)` 只对 `verified`／`partially_announced` 输出路径，并按 `qualificationSitemapContent`（`render.ts:1335-1346`）决定是否收 pass-rate 与年度路径。

## 6. 2026-12-05 复验与证据归档（T17）

本轮把「线上是否仍符合本 ADR」做成可重复执行的只读检查，而不是一次性人工 curl：

- **检查脚本**：`scripts/prod-seo-check.mjs`。它以 `--base https://shikakucheck.com` 运行，检查：
  - `/robots.txt` 返回 200 `text/plain`，含 `User-agent: *`、`Allow: /` 和 `Sitemap: <origin>/sitemap.xml`；
  - `/sitemap.xml` 返回 200 XML，只含生产 origin、无查询参数、目录/详情路径带尾斜杠；
  - 22 个资格详情页 `/shikaku/{slug}/` 全部在 sitemap；
  - `?year=`、`?sort=`、`?order=`、`?q=`、`?page=`、`?qualification(s)=`、`?history=` 参数页不在 sitemap；
  - 404 页 noindex；可用 `--probe-503-url` 额外验证 503 页 noindex + `Retry-After`（未提供时该检查标记 skipped，503 行为由 `tests/web-server.test.ts` 覆盖）；
  - 每个检查页面的 `<link rel="canonical">` 是绝对 URL、与 sitemap 同 origin、无查询串/锚点、路径带尾斜杠，且该路径在 sitemap 内。
- **证据产物**：脚本在 `output/prod-seo-check/` 写 `prod-seo-*.json` 与 `prod-seo-latest.md`。未取得生产访问条件时，产物只能记录失败/待取证，不能预填通过。
- **代码侧修正**：V2 的 home/schedule/compare/pass-rate renderer 目前输出根相对 canonical（`/compare/` 等），与 legacy 在 `SITE_ORIGIN` 存在时的绝对 URL 行为不一致。`apps/web/src/server.ts` 的 `sendHtml()` 在 `SITE_ORIGIN` 已配置时把根相对 canonical 补齐为绝对 origin，未配置时保持原样；这是索引一致性修正，不改变页面内容。
- **未完成项**：生产 `robots.txt`/`sitemap.xml`/22 详情页的真实响应仍需在具备 VPS、域名解析与凭据后运行上述脚本取证；本轮不归档任何未实际取得的线上结果。

## 7. 2026-12-09 决策：逐事实变更记录页退出索引

- **现象**：`/sitemap.xml` 实测 1150 条 URL，其中 1000 条是 `/updates/change%3A…/`（`readAllUpdateIds()` 的 10×100 上限），且只有 119 条带 `lastmod`。GSC 已把站点主要未收录原因集中到「已发现 — 尚未编入索引」，sitemap 噪音会继续稀释 22 个资格页的抓取预算。
- **决策**：`/updates/{id}/` 一律不可索引，并从 sitemap 移除；`/updates/` 列表页、RSS、单条变更路由本身都保留，站内仍可从列表点进详情。
- **依据**：单条变更记录由事实审核流水线自动生成，URL 是哈希式 ID，不含独立搜索意图；同模板、同字段、仅数值不同的页面属于 §1 第 1 条的「薄页」。
- **实现约束**：`apps/web/src/update-entry-page.ts` 的 V2 与 legacy 两条渲染路径都输出 `noindex`；`apps/web/src/server.ts` 的 sitemap 不再调用 `readAllUpdateIds()`。`scripts/verify-lib.mjs` 的 `evaluateSitemapRoutes` 新增「sitemap 不得出现 `/updates/{id}/`」断言，`tests/web-routes.test.ts` 断言详情页 noindex 且不在 sitemap。
- **不做**：不删路由、不改 `/updates/` 的索引状态、不对 `/ics/` 或 `.ics` 做 robots 屏蔽（另案处理，见 §9）。

## 8. 2026-12-09 修复：V2 渲染器恢复 §2 的 noindex 判据

- **背景**：V2 全站切换（2026-11-28 之后）只保留了 canonical，丢掉了 legacy 的 noindex 判据。GSC 2026-12-04 数据里「备用网页（有适当的规范标记）」18 条（`compare/?qualifications=` 9 条、`shikaku/?field=` 9 条）和「noindex」桶内已漂移的 `updates` 筛选页即由此产生。
- **恢复范围**：`/compare/?qualifications=`（选中 ≥1）、`/shikaku/?field=` 与 `?q=`、`/schedule/?` 任一参数、`/updates/` 筛选与 `page>1`、`/pass-rate/?sort=／?order=`、详情页空栏目、`/shikaku/{slug}/{year}/` 超出 5 年窗口、`/shikaku/{slug}/pass-rate/?year=` 与 `?history=all`。canonical 全部保持不变。
- **实现**：`apps/web/src/server.ts` 把参数变体标记传给渲染器；`apps/web/src/render-v2.ts` 内部按与 legacy 相同的判据（`qualificationSectionHasContent`、`isAnnualYearIndexable`）计算 noindex。
- **已知差异**：V2 的 `<meta name="robots">` 目前输出 `noindex,nofollow`（`renderV2Document`），legacy 为 `noindex,follow`。索引结果一致，follow 语义差异单独处理，本次不扩大改动面。
- **验证**：`tests/design-v2.test.ts` 的 parity 用例覆盖各判据；`tests/web-server.test.ts` 在 `UI_V2_PAGE=all` 下走真实路由断言参数页与旧年度页 noindex、干净 URL 不 noindex。

## 9. 2026-12-09 修复：下载类资产与薄页跟随处理

GSC 2026-12-09 导出共 62 条未收录，除 §7/§8 已处理的变更记录与参数页外，还剩三类：

- **日历下载（6 条 `/ics/*.ics`）**：`apps/web/src/server.ts` 的 `proxyIcs` 在成功响应上加 `X-Robots-Tag: noindex`，与 `Cache-Control` 并列；同一函数代理的 `/data/apply-deadline.csv` 同样带该头。**不**在 `robots.txt` 里 `Disallow: /ics/`：屏蔽后爬虫看不到 noindex，已抓取的副本反而可能长期留着。测试：`tests/web-routes.test.ts` 断言 ICS 与 CSV 响应头。
- **两个静态比较指南**：`/compare/takken-vs-gyoseishoshi/`、`/compare/it-passport-vs-fundamental-it-engineer/` 在 sitemap 中，但 V2 `/compare/` 此前只链动态 `?qualifications=` 预置，文章站内入链为 0。现由 `renderV2ComparePage` 输出「比較ガイド」区块链接全部静态比较指南，测试断言每个 `editorialComparisonSlugs` 都在页面中。
- **`/shikaku/hoikushi/pass-rate/` 薄页**：无已批准合格率事实时，页面只有一句「まだ公開されていません」。`renderV2QualificationPage` 现补充「合格率が「未確認」の理由」说明（发布口径、官方源链接、合格率读法指南、合格率总览与更新信息）。**不新增任何数值或事实**；`/shikaku/business-law-kentei/pass-rate/?year=2026` 由 §8 判据改为 noindex，不再作为收录目标；`/shikaku/doboku-2/application/` 已有 5 条已批准事实，不编造补充。
