# UI V2 SSR 迁移（guide / updates / about）

> 状态：**已实现，默认关闭，按页灰度**
> 范围：`guide`（含文章页）、`updates`、`about`
> 最后更新：2026-12-04

## 为什么不是直接替换

现有 `apps/web/src/render.ts` 是 153KB 的单体模板，直接重写会一次性改动全站。
本阶段只把已经审过的三个静态页迁成真正的 SSR，并用环境变量按页打开；
没有打开的页面继续走旧 renderer，线上默认行为不变。

## 新增/修改文件

| 文件                        | 作用                                                                           |
| --------------------------- | ------------------------------------------------------------------------------ |
| `apps/web/src/design-v2.ts` | V2 共享 tokens、header/footer/cookie/menu、`renderV2Document`、`v2PageEnabled` |
| `apps/web/src/render-v2.ts` | guide / guide 文章 / about / updates 的 V2 renderer                            |
| `apps/web/src/server.ts`    | 在对应 route 中按 `UI_V2_PAGE` 选择 V2 或旧 renderer                           |
| `tests/design-v2.test.ts`   | 开关解析、document、guide、about、updates 聚合                                 |
| `scripts/v2_mock_api.py`    | 本地验证 updates 用的最小 API（不参与生产）                                    |

## 开关

```bash
# 只开 guide
UI_V2_PAGE=guide

# 三个都开
UI_V2_PAGE=guide,updates,about

# 全开（后续页面接入后使用）
UI_V2_PAGE=all
```

未设置、空字符串、或未命中页面时，走旧 renderer。回滚只需要移除该环境变量并重启。
开关是进程级的，修改后必须重启 web 进程。

## 路由

| 路径            | V2 renderer                            | 旧 renderer           |
| --------------- | -------------------------------------- | --------------------- |
| `/guide/`       | `renderV2GuideIndex`                   | `renderGuideIndex`    |
| `/guide/:slug/` | `renderV2EditorialPage(page, 'guide')` | `renderEditorialPage` |
| `/about/:slug/` | `renderV2AboutPage`                    | `renderEditorialPage` |
| `/updates/`     | `renderV2UpdatesPage`                  | `renderUpdatesPage`   |

`guide` 当前有 4 个 slug；`about` 当前有 `sources` 等 slug。canonical 使用 `${siteOrigin()}${pathname}`。

## 本地验证

```bash
# 1) 起点：API 需要能返回 updates；没有本地 DB 时用 mock
python scripts/v2_mock_api.py            # :4101

# 2) 启动 web（只开三页）
UI_V2_PAGE=guide,updates,about \
WEB_PORT=3101 \
API_BASE_URL=http://127.0.0.1:4101 \
npx tsx apps/web/src/server.ts

# 3) 打开
# http://127.0.0.1:3101/guide/
# http://127.0.0.1:3101/guide/official-information-check/
# http://127.0.0.1:3101/about/sources/
# http://127.0.0.1:3101/updates/
```

`/updates/` 依赖 Postgres/API。本地未启动 DB 时，旧 API 会返回 `database_not_configured`；
此时用 `v2_mock_api.py` 只验证渲染与交互，不代表生产数据已经接通。

## 已验证

- `npx tsc --noEmit` 通过。
- `npx vitest run tests`：**657 / 657 通过**（41 个测试文件）。
- `tests/design-v2.test.ts`：4/4；`tests/v2-preview.test.ts`：3/3；`tests/web-render.test.ts`：99/99。
- 真实服务：`/guide/` 200、`/guide/official-information-check/` 200、`/about/sources/` 200、`/updates/` 200（mock）。
- 宽度：320 / 390 / 768 / 820 / 900 / 1024 / 1440 均无横向溢出；320 页宽 320。
- 页面高度：
  - guide 1440 / 390 / 320 = 2238 / 3106 / 3440
  - guide 文章 1826 / 1869 / 2151
  - updates 1870 / 1810 / 1933（mock 3 条）
  - about 1779 / 2351 / 2523
- 截图：`output/ui-prototype-2026-12/eval/ssr-final-*.png`

## 已知限制

1. **数据边界**：updates 的 V2 renderer 已接真实 `PublicUpdateEvent` 结构；生产能否打开取决于 API/DB 是否健康。本地 mock 只用于渲染验证。
2. **about 内容**：V2 复用现有 `EditorialPage.sections`，`sources` 页实际只有 3 节，不是静态原型里的 6 节；这是数据边界，不是渲染缺失。
3. **guide 索引**：4 张卡片来自 `editorialGuideEntries()`；新增 guide 会自动出现，不需要改模板。
4. **未做**：JSON-LD、OGP、canonical 之外的 SEO 字段；`updates` 的“次へ”分页只在有 `hasMore` 时显示；真实 GA consent mode 未接。
5. **未迁移**：home / detail / shikaku / schedule / compare / pass-rate 仍走旧 renderer；不要打开 `UI_V2_PAGE=all` 指望它们也变 V2。
6. **测试抖动**：全量测试在后台有 3 个服务 + Playwright 时，`notify-feishu` / ops 若干 spawn 测试会 5s 超时；停掉后台服务后 657/657 通过。不是代码回归。

## 下一步

1. 在没有后台服务时跑一遍 `npx vitest run tests`，把 657/657 作为基线。
2. 生产预发：确认 API/DB 后，仅开 `UI_V2_PAGE=guide,updates,about`，观察 24h。
3. 再迁 `shikaku` / `schedule` / `home` / `detail`；每次只加一个 page key，配同页 QA。
4. 最后再做 compare / pass-rate 与全站视觉回归。
