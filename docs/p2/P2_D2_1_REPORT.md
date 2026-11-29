# P2 D2-1 实施报告（模型与路由前置）

- 状态：**D2-1 已完成；未进入 D2-2，未创建任何 D2 事实**
- 日期：2026-11-29（Asia/Shanghai）
- 依据：[P2_D2_PREP.md](./P2_D2_PREP.md)、[P2_D2_SOURCE_CONTRACTS.md](./P2_D2_SOURCE_CONTRACTS.md)
- 边界：未修改现有 6 个资格事实、未修改 known gap baseline、未部署、未写生产数据库

## 1. 已完成

| 项目             | 结果                                            |
| ---------------- | ----------------------------------------------- |
| D2 slug          | `qualificationSlugs` 新增 7 个                  |
| field 枚举       | 新增 `realestate`、`care`                       |
| 主数据           | `launchQualifications` 新增 7 个资格            |
| seed             | 本地写入 14 条资格主数据；0 条 D2 事实          |
| Web 路由         | 删除重复硬编码数组，统一使用 `launchSlugs`      |
| Admin 路由       | `/review/<slug>` 由 `launchQualifications` 生成 |
| public-view      | 未登记 contract 的资格不再返回 `verified`       |
| release baseline | 补入 `kashikin-shuninsha`，`expectedFacts=84`   |

## 2. 有意延后到 D2-2

coverage contract **仍为 7 条**，7 个 D2 资格尚未登记 requirements。原因：

- 若现在给 7 个无事实的资格登记 `required` requirements，会立即产生约 7 组、数十条虚假缺口；
- 这些缺口会污染 `audit:mvp`，并可能被误认为新的 known gap；
- D2-1 改为在每个资格完成事实与人工审核时，**同时**登记 contract 条目并加入 `launchSlugs`；
- 新增测试已锁定：任何进入 `launchSlugs` 的资格必须已有 contract 条目，因此不会出现“已上线但无契约”的资格。

这不改变 D2 最终 14 条 contract 的目标，只改变登记时点。

## 3. 验证结果

| 命令                       | 结果                                                             |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run build`            | 通过                                                             |
| `npm run db:seed`          | 14 条资格主数据，0 条 D2 事实                                    |
| `npm test`                 | 601 passed                                                       |
| `npm run test:python`      | 253 passed                                                       |
| `npm run test:verify-gate` | 133 passed                                                       |
| `npm run verify:all`       | 7 个资格，6 通过；kashikin 通过；bookkeeping 仍为既有 869 < 1646 |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；D2 缺口 0；kashikin 缺口 0       |
| `npm run format:check`     | D2 文件通过；仅既有未跟踪 `docs/第二轮...` 6 个文件失败          |

## 4. 修改文件

- `packages/schema/src/index.ts`
- `packages/schema/src/qualifications.ts`
- `services/api/src/public-view.ts`
- `apps/web/src/server.ts`
- `apps/admin/src/server.ts`
- `config/release-gate-baseline.json`
- `tests/stage0.test.ts`
- `tests/data-coverage-contract.test.ts`
- `tests/public-api.test.ts`
- `tests/web-routes.test.ts`
- `scripts/verify-lib.test.mjs`

新增文档：

- `docs/p2/P2_D2_PREP.md`
- `docs/p2/P2_D2_SOURCE_CONTRACTS.md`
- `docs/p2/P2_D2_1_REPORT.md`

## 5. 未闭合项

1. 7 个 D2 资格尚未登记 coverage contract（按资格在 D2-2 登记）。
2. 7 个 D2 资格尚未加入 `launchSlugs`，公开页面尚不存在。
3. 尚未采集官方快照、candidate fact、人工审核或 approved fact。
4. `format:check` 的 6 个未跟踪既有文档仍失败，与本轮无关。
5. `audit:mvp` / `verify:all` 的 bookkeeping 环境例外仍在，与本轮无关。

## 6. 下一步建议

推荐进入 **D2-A 第一个资格：`chintai-kanrishi`（賃貸不動産経営管理士）**：

1. 登记 contract 条目（7 → 8）；
2. 加入 `launchSlugs`；
3. additive source migration；
4. collector + parser；
5. candidate → 人工审核 → approved fact；
6. 页面/历史/日历/比较接入；
7. 单资格验收后，再进入 `kanri-gyomu-shuninsha`。

D2-A 完成后立即停止并提交单资格验收，不自动进入下一个资格，直到确认。
