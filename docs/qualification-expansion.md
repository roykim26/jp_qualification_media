# 资格扩张流程（单一清单制）

自 SC-01 / SC-05 整改起，资格集合只有一个出所：`packages/schema/src/qualification-manifest.ts`。
以前同一批 slug 被手抄在四处（`index.ts` 的 `qualificationSlugs`、`qualifications.ts` 的
`launchQualifications`、`data-coverage-contract.ts` 的 `coverageQualificationSlugs`、
`apps/web/src/render.ts` 的 `launchSlugs`），顺序还不一致，README 甚至停在「六资格」。

## 现在的派生关系

| 消费者                                                                       | 现在怎么拿到清单                                                                                   |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `packages/schema/src/index.ts` `qualificationSlugs`（zod enum、类型）        | `= launchQualificationSlugs`                                                                       |
| `packages/schema/src/qualifications.ts` `launchQualifications`               | 由 `launchQualificationSlugs.map(slug => ({ slug, ...launchQualificationIdentities[slug] }))` 生成 |
| `packages/schema/src/data-coverage-contract.ts` `coverageQualificationSlugs` | `= launchQualificationSlugs`                                                                       |
| `apps/web/src/render.ts` `launchSlugs`（首页卡片 / `/shikaku/` 目录顺序）    | `launchQualifications.map(q => q.slug)`                                                            |
| `packages/db/src/seed.ts` 种子                                               | 循环 `launchQualifications`（因此自动跟随）                                                        |

`config/release-gate-baseline.json` 与 `config/data-coverage-contract.json` 是数据文件、不能从 TS
运行时派生，由 `tests/qualification-manifest.test.ts` 断言其 slug 顺序与 manifest 完全一致——
手改 JSON 却忘了改 manifest 会直接红。

## 新增一个资格的步骤

1. 在 `qualification-manifest.ts` 末尾追加 slug（**追加，不要插到中间**：这个顺序就是首页和
   `/shikaku/` 的展示顺序），并在 `launchQualificationIdentities` 里补齐官方名、别名、`field`、`category`。
   `Record<LaunchQualificationSlug, …>` 会在漏填时报类型错误。
2. 补数据：`config/data-coverage-contract.json` 里加该 slug 的 required 字段与
   `config/release-gate-baseline.json` 里的 `expectedFacts` / `pageContains`（顺序与 manifest 一致）。
3. 采集与批准事实走既有门禁（见 `docs/data-gate-semantics.md`）。新资格在没有任何已批准事实前
   **不可索引**：概览与各分栏都渲染「公式発表待ち」空态并带 `noindex,follow`，`release-gate` 也会
   因为概览必须可索引而拦住这个 slug——所以「先上线空壳、再补数据」不是这里的做法，必须先有已批准事实。
4. `node node_modules/vitest/vitest.mjs run tests/qualification-manifest.test.ts` 先确认清单四处一致，
   再跑全量 `pnpm test`、`pnpm typecheck`、`pnpm lint`、`pnpm build`。
5. 更新 README 里「22 个已发布资格」这类数字（以及本文件的数字），保持对外口径与代码同步。

## 口径约定

- **对外只讲「已发布资格数」**（当前 22），它等于 manifest 的长度。
- 「30 个」是早期规划的远期目标，已不是验收硬指标；`docs/p2/P2_CANDIDATE_QUALIFICATIONS.md`
  里已降级为「本轮先加 18–20 个，不得为了凑数降低数据质量」。任何计划文档再写 30 时，应标成
  「远期目标」而不是交付标准。
