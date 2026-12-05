# V2 预览路由（生产服务内，可回滚）

- 路由：`/v2/`、`/v2/shikaku/`、`/v2/schedule/`、`/v2/compare/`、`/v2/pass-rate/`、`/v2/guide/`、`/v2/updates/`、`/v2/about/`、`/v2/detail-takken/`
- 入口文件：`apps/web/src/v2-preview.ts`
- 页面副本：`apps/web/public/v2/*.html`
- 同步脚本：`scripts/sync_v2_preview.py`（`pnpm sync:v2`）
- 关闭：`UI_V2_PREVIEW=0`
- 响应头：`x-robots-tag: noindex, nofollow`；页面 `<head>` 也有 `noindex,nofollow`；`cache-control: no-store`

## 它是什么

这是**生产服务里的静态预览挂载**，不是 SSR 渲染器：

1. 让审过的 9 个原型页在真实 web 进程、真实端口下可打开；
2. 把预览与默认生产路由隔离，默认 `/`、`/shikaku/` 等仍走现有 SSR；
3. 让下一步的逐页 SSR 替换有可对照的基线；
4. 任何一步都可以通过 `UI_V2_PREVIEW=0` 关闭，不需要回滚页面代码。

## 为什么不是直接替换 SSR

现有 `apps/web/src/render.ts` 有 15 万行级字符、`tests/web-render.test.ts` 有 2927 行内容断言；一次性替换 6 个数据页会同时影响：

- 标题/结构化数据/canonical/breadcrumb/JSON-LD；
- 404/503/空态/数据状态；
- ICS、搜索、筛选、分页；
- 既有 SEO 测试与快照。

因此按「共享层 → 静态页 → 目录/日程 → 首页/详情 → 比较/合格率」逐页迁移，每页都保留旧渲染器回滚。

## 已验证

- `pnpm typecheck` 通过。
- `tests/v2-preview.test.ts` 3/3：路由映射、`UI_V2_PREVIEW=0` 关闭、9 个副本都含 noindex。
- 实际启动 `WEB_PORT=3100` 后：
  - `GET /v2/` → 200，`x-robots-tag: noindex, nofollow`；
  - `GET /v2/shikaku/` → 200；
  - `GET /v2/about/` → 200；
  - 1440 视口无横向溢出、无 JS error。

## 下一步（SSR 迁移顺序）

1. `apps/web/src/design-v2.ts`：把原型 tokens（纸白/藏青/朱/苔/罫线、字阶、间距）做成共享模块；
2. `renderV2GuideIndex` / `renderV2Updates` / `renderV2About`：先用现有 `editorial.ts` 与 updates 数据，替换 `/guide/`、`/updates/`、`/about/sources/`；
3. `renderV2Directory` / `renderV2Schedule`：接现有 `PublicQualificationView` 与 `PublicCalendarEvent`；
4. `renderV2Home` / `renderV2Qualification`：接现有 facts/calendar/updates；
5. `renderV2Compare` / `renderV2PassRate`；
6. 每页附带 `x-v2-page` 响应头，便于灰度与日志区分；
7. 全部通过后，把默认路由指向 V2，删除 `/v2/` 静态副本。

## 注意

- `/v2/` 页面里的深层资格链接（如 `/shikaku/takken/`）仍指向生产旧页；只有 9 个落地页被重写到 `/v2/`。
- 预览页是 2026-12-04 的静态快照，不接 API/DB。
- 不要给 `/v2/` 做外链或提交 sitemap。
