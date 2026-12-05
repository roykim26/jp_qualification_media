# UI V2 SSR 迁移（全站）

> 状态：**全站页面已实现，默认关闭，按页灰度**
> 范围：home / schedule / compare / compare pair / pass-rate / shikaku（目录+详情+年度+section）/ guide（含文章）/ updates / about
> 最后更新：2026-12-05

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
# 只开 guide
UI_V2_PAGE=guide

# 当前生产灰度
UI_V2_PAGE=guide,about,updates

# 加上 shikaku
UI_V2_PAGE=guide,about,updates,shikaku

# 全开（后续页面接入后使用）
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

# 2) 启动 web（只开三页）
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

全站已迁 V2；数据页仍依赖 API/DB。本地未启动 DB 时，用 fixture 只验证渲染与交互，不代表生产数据已经接通：

```bash
npx tsx scripts/render_home_fixture.mts
# 输出 var/{home,schedule,compare,pass-rate,detail,detail-annual,compare-pair,guide-detail}-fixture.html
```

## 已验证

- `npx tsc --noEmit` 通过。
- `npm test`：662 / 662 通过（41 files）；`npm run build`、`npm run lint` 通过。
- fixture 覆盖 home/schedule/compare/pass-rate/detail（overview+annual）/compare-pair/guide-detail；1440/390/320 均无横向溢出。
- 既有 V2 页：guide 1440 / 390 / 320 = 2238 / 3106 / 3440；guide 文章 1826 / 1869 / 2151；
  updates 1870 / 1810 / 1933（mock 3 条）；about 1779 / 2351 / 2523。
- 生产灰度观察（2026-12-05）：guide/about/updates 连续三次 18/18 冒烟通过；V2 页 TTFB
  238–654ms；旧 5 页未开 V2；320/390 无横向溢出。
- 截图：`output/ui-prototype-2026-12/eval/ssr-final-*.png`、
  `ssr-shikaku-1440-full.png` / `ssr-shikaku-390-full.png` / `ssr-shikaku-320-full.png`。

## 已知限制

1. **数据边界**：shikaku 与 updates 都依赖 API/DB；本地无 DB 时只能用 fixture 验证渲染。
2. **about 内容**：V2 复用现有 `EditorialPage.sections`，`sources` 页实际只有 3 节，不是静态原型里的 6 节；这是数据边界，不是渲染缺失。
3. **guide 索引**：4 张卡片来自 `editorialGuideEntries()`；新增 guide 会自动出现，不需要改模板。
4. **未做**：JSON-LD、OGP、canonical 之外的 SEO 字段；`updates` 的“次へ”分页只在有 `hasMore` 时显示；真实 GA consent mode 未接。
5. **全站开关**：`UI_V2_PAGE=all` 会同时打开 home/schedule/compare/pass-rate/detail/guide-detail/comparison-guide。
6. **详情数据边界**：详情页 `section` 与 `annualYear` 依赖旧 routeMatch；API 不可达时仍返回 503，不能靠 fixture 代替端到端。
7. **测试抖动**：全量测试在后台有服务 + Playwright 时，`notify-feishu` / ops 若干 spawn 测试会 5s 超时；停掉后台服务后通过。不是代码回归。

## 下一步

1. 生产部署 `UI_V2_PAGE=all`，逐页冒烟 home / schedule / compare / pass-rate / shikaku / detail / compare-pair / guide-detail。
2. 观察 TTFB、404/503、320/390 溢出；异常时从 `UI_V2_PAGE` 移除 `all` 回滚。
3. 再补详情页真实 API 端到端与 GA consent mode。
