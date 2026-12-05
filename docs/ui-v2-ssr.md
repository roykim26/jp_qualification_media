# UI V2 SSR 迁移（全站）

> 状态：**代码已覆盖全站公开页面，可用 `UI_V2_PAGE=all` 开启；生产实际运行模式与构建 SHA 以 `/version` 和 docs/runbook.md「发布记录」为准**
> 范围：home / schedule / compare / compare pair / pass-rate / shikaku（目录+详情+年度+section）/ guide（含文章）/ updates / about
> 最后更新：2026-12-05

> 本文区分「代码能力」与「生产事实」。仓库代码已接入全部公开页面；截至 2026-12-05，生产容器是否已部署 `UI_V2_PAGE=all`、运行哪个 Git SHA，必须用 `curl -s https://shikakucheck.com/version` 和发布记录取证，不能仅凭本文推断为已上线。

## 为什么不是直接替换

现有 `apps/web/src/render.ts` 是 153KB 的单体模板，直接重写会一次性改动全站。
本阶段只把已经审过的页面迁成真正的 SSR，并用环境变量按页打开；
没有打开的页面继续走旧 renderer，线上默认行为不变。

## 新增/修改文件

| 文件                                 | 作用                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `apps/web/src/design-v2.ts`          | V2 共享 tokens、header/footer/cookie/menu、`renderV2Document`、`v2PageEnabled`                         |
| `apps/web/src/render-v2.ts`          | 全站 V2 renderer（home / schedule / compare / pass-rate / shikaku / detail / guide / updates / about） |
| `apps/web/src/server.ts`             | 在对应 route 中按 `UI_V2_PAGE` 选择 V2 或旧 renderer                                                   |
| `tests/design-v2.test.ts`            | 开关解析、document、guide、about、updates、shikaku 表格                                                |
| `scripts/v2_mock_api.py`             | 本地验证 updates 用的最小 API（不参与生产）                                                            |
| `scripts/render_shikaku_fixture.mts` | 用 3 条本地 fixture 渲染 shikaku，只用于视觉检查                                                       |

## 开关

```bash
# 按页灰度（示例：只开 guide/about/updates）
UI_V2_PAGE=guide,about,updates

# 全站 V2（代码已支持；生产是否已用此值以 /version 为准）
UI_V2_PAGE=all
```

未设置、空字符串、或未命中页面时，走旧 renderer。回滚只需要移除该环境变量并重启。
开关是进程级的，修改后必须重启 web 进程。

## 路由

| 路径                         | V2 renderer                              | 旧 renderer                      |
| ---------------------------- | ---------------------------------------- | -------------------------------- |
| `/guide/`                    | `renderV2GuideIndex`                     | `renderGuideIndex`               |
| `/guide/:slug/`              | `renderV2EditorialPage(page, 'guide')`   | `renderEditorialPage`            |
| `/about/:slug/`              | `renderV2AboutPage`                      | `renderEditorialPage`            |
| `/updates/`                  | `renderV2UpdatesPage`                    | `renderUpdatesPage`              |
| `/`                          | `renderV2HomePage`                       | `renderHomePage`                 |
| `/schedule/`                 | `renderV2SchedulePage`                   | `renderSchedulePage`             |
| `/compare/`                  | `renderV2ComparePage`                    | `renderComparePage`              |
| `/compare/:pair/`            | `renderV2EditorialPage(..., comparison)` | `renderEditorialPage`            |
| `/pass-rate/`                | `renderV2PassRatePage`                   | `renderPassRateIndex`            |
| `/shikaku/`                  | `renderV2ShikakuDirectory`               | `renderQualificationDirectory`   |
| `/shikaku/:slug/` 及 section | `renderV2QualificationPage`              | `renderQualificationSectionPage` |

`shikaku` 的 canonical 固定为 `${siteOrigin()}/shikaku/`；有 `q` 参数时 `noindex,nofollow`。
详情页的 canonical 使用不带查询串的 URL；`parameterVariant` 的 section 详情输出 `noindex,nofollow`。

## 代码版本事实（2026-12-05 只读核查，未合并/未改分支）

本轮只做只读 Git 查询，没有 merge、checkout、push 或改分支。事实如下：

- 本地 `main` 当前为 `4212059`（`docs(scope): record the published qualification inventory (SC-01)`）。
- `origin/main` 当前为 `5d07088`（`fix(web): accept null summary flag from qualification summary API (#134)`）。
- `5d07088` **不是**本地 `main` 的祖先；`git merge-base main origin/main` 为 `02533c1`，即两条历史在 `02533c1` 分叉。
- `git rev-list --left-right --count main...origin/main` 输出 `1 8`：本地 `main` 领先 1 个提交、落后 `origin/main` 8 个提交。
- `5d07088` 及其前面的 V2 提交（`9a35e77`、`cb6fd3a`、`a28a666`、`51b9d98`、`4f2be82`）都在 `origin/main` 上，不在本地 `main` 上。
- 本地工作树还包含未提交的 V2 改动（`apps/web/src/design-v2.ts`、`render-v2.ts` 等为未跟踪/修改状态），因此「本地工作树」「本地 main」「origin/main 5d07088」是三个不同代码点。

因此「审计报告引用的 5d07088」与「本地 main」「当前工作树」都不是同一个代码点；生产实际运行哪个 SHA 仍需用 `/version` 取证。

## shikaku 目录页的数据边界

- 资格列表来自 `launchQualifications`（22 条）；每条通过 `readQualification(slug)` 读取
  `status` 和 `facts`。
- 試験日：复用 `buildPublicCalendarEvents`，取 `exam_date` / `exam_period`，未来优先，
  否则取最后一条；过去日期显示为「前回」语义的「2026年度・終了」。
- 申込締切：取 `application_deadline`，未来优先，否则最后一条。
- 受験料：复用 `summarizeQualificationFee`；多级/多方式时显示范围，并标注「級・方式で異なる」。
- 合格率：取最新年度的 `pass_rate`；没有值时显示「未確認」，不推算。
- 状態：`closed`（status 完结/考试日已过）、`anytime`（随時/通年）、`unknown`（无考试日）、
  `upcoming`（有未来考试日）；`open`（申込締切未过）在 tab 上归入「これから」，badge 显示「受付中」。
- 排序：upcoming 日期升序 → anytime → unknown → closed 日期降序；客户端支持资格名顺/受験料安い顺。
- 未做：CSV、收藏、按都道府县筛选。

## 本地验证

```bash
# 1) 起点：API 需要能返回 updates；没有本地 DB 时用 mock
python scripts/v2_mock_api.py            # :4101

# 2) 启动 web（只开四页，模拟灰度）
UI_V2_PAGE=guide,updates,about,shikaku \
WEB_PORT=3101 \
API_BASE_URL=http://127.0.0.1:4101 \
npx tsx apps/web/src/server.ts

# 3) 打开
# http://127.0.0.1:3101/guide/
# http://127.0.0.1:3101/guide/official-information-check/
# http://127.0.0.1:3101/about/sources/
# http://127.0.0.1:3101/updates/
# http://127.0.0.1:3101/shikaku/
```

代码侧已全站接入 V2；数据页仍依赖 API/DB。本地未启动 DB 时，用 fixture 只验证渲染与交互，不代表生产数据已经接通：

```bash
npx tsx scripts/render_home_fixture.mts
# 输出 var/{home,schedule,compare,pass-rate,detail,detail-annual,compare-pair,guide-detail}-fixture.html
```

## 历史验证记录（代码侧/早期灰度，非当前生产证据）

- `npx tsc --noEmit` 通过。
- `npm test`：本节早期记录为 662 / 662 通过（41 files）；2026-12-05 复核为 715 / 715 通过（46 files）。`npm run build`、`npm run lint` 通过。
- fixture 覆盖 home/schedule/compare/pass-rate/detail（overview+annual）/compare-pair/guide-detail；1440/390/320 均无横向溢出。
- 既有 V2 页：guide 1440 / 390 / 320 = 2238 / 3106 / 3440；guide 文章 1826 / 1869 / 2151；
  updates 1870 / 1810 / 1933（mock 3 条）；about 1779 / 2351 / 2523。
- 早期灰度记录（2026-12-05，文档记录）：guide/about/updates 曾连续三次 18/18 冒烟通过；该记录不代表当前生产容器仍运行同一 SHA 或同一 `UI_V2_PAGE`，需用 `/version` 与 `scripts/prod_v2_smoke.py` 重新取证。
- 截图：`output/ui-prototype-2026-12/eval/ssr-final-*.png`、
  `ssr-shikaku-1440-full.png` / `ssr-shikaku-390-full.png` / `ssr-shikaku-320-full.png`。

## 已知限制

1. **数据边界**：shikaku 与 updates 都依赖 API/DB；本地无 DB 时只能用 fixture 验证渲染。
2. **about 内容**：V2 复用现有 `EditorialPage.sections`，`sources` 页实际只有 3 节，不是静态原型里的 6 节；这是数据边界，不是渲染缺失。
3. **guide 索引**：4 张卡片来自 `editorialGuideEntries()`；新增 guide 会自动出现，不需要改模板。
4. **SEO/分析现状**：V2 已输出 canonical、OGP/Twitter Card、Google site verification，并按页面类型输出 JSON-LD（WebSite / WebPage / Article / BreadcrumbList；`noindex` 页面不输出结构化数据）。未接入 Google Analytics 的 consent mode，当前做法仍是用户同意后才加载 GA 脚本；`updates` 的“次へ”分页只在 API 返回 `hasMore` 时显示。
5. **全站开关**：`UI_V2_PAGE=all` 会同时打开 home/schedule/compare/pass-rate/detail/guide-detail/comparison-guide。
6. **详情数据边界**：详情页 `section` 与 `annualYear` 依赖旧 routeMatch；API 不可达时仍返回 503，不能靠 fixture 代替端到端。
7. **测试抖动**：全量测试在后台有服务 + Playwright 时，`notify-feishu` / ops 若干 spawn 测试会 5s 超时；停掉后台服务后通过。不是代码回归。

## 旧 renderer 退出条件（T10）

新旧 renderer 并存是迁移手段，不是长期形态。满足下面全部条件后，才允许把旧 renderer 标记为可删除：

1. **观察期**：生产 `UI_V2_PAGE=all` 连续运行至少 14 天；每日 `scripts/prod_v2_smoke.py` 与 `scripts/prod-seo-check.mjs` 记录无 V2 专属 P1；`/version` 的 `buildSha` 与发布记录一致。
2. **回滚演练**：在生产做一次「`UI_V2_PAGE=all` → 移除变量 → 重启 web → 确认旧页面可访问 → 恢复 `all`」的演练，并把时间、SHA、结果写入 `docs/runbook.md` 发布记录。
3. **无旧版专属路由**：`/sitemap.xml`、`/robots.txt` 暴露的每个公开路由都能由 V2 renderer 输出（`/version` 的 `v2Pages` 全为 `true`），且 `prod_v2_smoke.py` 覆盖这些路由的 200/规范化 URL/canonical。
4. **依赖清理**：`apps/web/src/render.ts` 仍被 `render-v2.ts` 和 `server.ts` 复用（`buildPassRateRows`、`factLabel` 等），因此不能因为「V2 全量」直接删除 `render.ts`；只有在这些共享函数迁出并补齐测试后才能删。

## 下一步（待生产取证/授权）

1. 生产部署 `UI_V2_PAGE=all`，并以 `BUILD_SHA=$(git rev-parse HEAD)` 注入构建 SHA；把结果写入 `docs/runbook.md` 发布记录。
2. 打开 `/version` 记录 `buildSha` 与 `v2Pages`，再跑 `scripts/prod_v2_smoke.py` 与 `scripts/prod-seo-check.mjs` 留证。
3. 观察 TTFB、404/503、320/390 溢出；异常时把 `UI_V2_PAGE` 从 `all` 改为按页列表或置空回滚。
4. 补详情页真实 API 端到端与 GA consent mode。

> 未取得生产 VPS、域名解析或部署凭据前，以上均为待取证项；不得在文档或发布记录中填造线上结果。
