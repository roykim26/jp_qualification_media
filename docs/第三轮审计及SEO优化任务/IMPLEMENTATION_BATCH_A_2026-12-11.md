# 批次 A 实施记录（R4-01 ~ R4-05）

- 实施日期：2026-12-11
- 依据：`REVIEW_ROUND3_2026-12-11.md`（评审结论）+ `NEXT_ROUND_TASKS_2026-12-11.md`（下一轮清单）
- 范围：批次 A 全 5 项（正确性缺陷），未动生产、未改数据

## 1. 改动清单

| 任务                                            | 落点                                                                                                                      | 改法                                                                                                                                                                                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R4-01 首页精选卡取「最近未来」                  | `apps/web/src/render-v2.ts`                                                                                               | 抽出 `pickUpcomingEvent(events, slug, type, today)`（升序 → 第一条 `>= today` → 全过期取最近一条），`buildHomeCard` 改用它，并使用已传入的 `today`；与目录页 `renderV2ShikakuDirectory` 同源                                                                             |
| R4-02 最终数据更新取全局聚合                    | `services/api/src/public-updates.ts`、`services/api/src/server.ts`、`apps/web/src/render-v2.ts`、`apps/web/src/server.ts` | API 新增 `readLatestConfirmedAt()`（`max(reviews.created_at)`，仅 approved revision），`/api/v1/updates` 的 `pagination.latestConfirmedAt` 输出；首页优先用它，缺失时退化为「本次取回 updates 的 max(verifiedAt)」，不再取 `updates[0]`                                  |
| R4-03 `?field=` 生效 + 参数白名单               | `render-v2.ts`、`apps/web/src/server.ts`                                                                                  | `renderV2ShikakuDirectory` 新增 `field` 参数（按 field 过滤行、`selected` 回填）；导出 `normalizeFieldKey()` 做 own-property 白名单（`__proto__`/`toString` 一律视为空）；`server.ts` 只把 `q`/`field` 计入 `parameterVariant`，`?utm_*`/`?fbclid=` 不再被降级为 noindex |
| R4-04 「最終データ更新」口径统一 + 去掉伪新鲜感 | `render-v2.ts`                                                                                                            | 首页 trust strip 与 banner 共用同一个 `lastVerifiedLabel`；无确认数据时统一显示 `未確認`（原 trust strip 用 `new Date()` 冒充今天、banner 用 `—`）；`/shikaku/` 页「最終確認」改为取所展示 facts 的 `max(verifiedAt)`                                                    |
| R4-05 首页出链去参数化                          | `render-v2.ts`                                                                                                            | 「主な資格」4 条改直链 `/shikaku/{slug}/`；9 个分野卡改 `/shikaku/#field-{key}`（目录页 JS 读 hash 应用过滤，不新增可索引 URL）                                                                                                                                          |

## 2. 验证证据

- 新增 `tests/v2-home-accuracy.test.ts`（8 例）：R4-01 两条（未来多条 / 全过期）、R4-02+04 三条（取 max / 服务端聚合优先 / 空数据 `未確認`）、R4-05 一条（无 `href="/shikaku/?`、保留 `action="/shikaku/"`）、R4-03 两条（过滤+selected / 白名单拒绝 `__proto__`、`toString`）。
- `npx vitest run tests/v2-home-accuracy.test.ts` → **8 passed**。
- 负控（把 4 个源文件 `git stash` 后重跑同一测试）→ **7 failed / 1 passed**。唯一仍绿的是「全过期取最近一条」：旧降序实现在「只有过去日期」时恰好等价，说明该断言对 R4-01 主缺陷（取最远年）不承重，主缺陷由另一条用例覆盖。
- `npm run typecheck` → 无错误；`npx eslint`（5 个改动/新增文件）→ 无告警；`prettier --check` → 通过。
- 全量 `npm test`（790 例）：**783 passed / 7 failed**，7 例全部落在 `notify-feishu`、`ops-daily-cron`、`prune-var`、`readiness-cron` 四个「spawn node 脚本」类测试；在 `git stash` 掉本次改动后重跑同 4 个文件，**同样 7 failed**，确认为改动前既存失败（Windows 环境相关），与批次 A 无关。web 侧 `web-server` / `web-routes` / `v2-seo-consent` / `design-v2` 全部通过。

## 3. 已知残余（未在本次处理）

1. `/schedule/` 仍用 `url.searchParams.size > 0` 判 noindex，`?utm_*` 照样会被降级——与 R4-03 同源，建议下一批一并改（但它有 5 个真实过滤参数，需先明确白名单）。
2. `readLatestConfirmedAt()` 边界（无 reviews、全是未审批）没有 DB 级测试：本机无可用 postgres，只有 `services/api` 的纯函数/SQL 路径，建议在 CI 的 fixture 库补一条。
3. 分野卡走 `#field-` 锚点，禁用 JS 时退化为完整列表（渐进增强，非错误）；若要求无 JS 也能过滤，需改成服务端 `/shikaku/field/{key}/` 可索引页（成本更高）。
4. 批次 B（R4-06~R4-09，含唯一 P0 的 R4-07/R4-08）尚未开始。
