# P2 发布前复核（release:check）交接说明

- 状态：**待执行**
- 日期：2026-11-30（Asia/Shanghai）
- 适用：新开窗口接续执行发布前复核
- 边界：只读复核与报告；不部署、不写生产库、不提交未授权改动

## 1. 目标

在仓库根目录（`jp_qualification_media` 检出）运行完整 `npm run release:check`，对 D3 完成后的 22 个资格做发布前复核，逐项记录结果并给出发布建议。

## 2. 当前状态

- 分支 `main`，HEAD `3d5b965 docs(d3): add P2 D3 acceptance report for eight qualifications`
- 前一条提交 `688c3a5 feat(d3): add nursery teacher official facts and component coverage`
- D3 已验收：8 个资格、37 个官方来源、145 条正式事实，详见 `docs/p2/P2_D3_ACCEPTANCE_REPORT.md`
- 工作区唯一未跟踪项：`docs/第二轮审计及迭代开发任务/`（**不提交、不格式化、不改动**）
- 本地库：容器 `jpqm-pg18`，`postgresql://postgres@127.0.0.1:55432/qualification_media`
- 数据库已迁移至 `0051_hoikushi_sources.sql`，已 seed 22 个资格；hoikushi 16 条 approved、pending 0
- 当前无运行中的 dev 服务；`verify:all` 会自行用 `dist` 启动 API(4191) 与 Web(3091)

## 3. release:check 的组成

依次为：

```text
format:check → lint → typecheck → test → test:python → build
→ test:verify-gate → hygiene:check → verify:all
→ db:verify-staleness → audit:mvp
```

脚本用 `&&` 串联，**第一个失败即中断**，无法一次拿到全量结果。建议逐条执行并记录每步退出码与输出，再汇总。

## 4. 已知预期失败（均为既有问题，与 D3 无关）

| 步骤            | 预期 | 原因与处理建议                                                                                                                                                                                             |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `format:check`  | 红   | 仅因未跟踪的 `docs/第二轮审计及迭代开发任务/`（6 个 md）未格式化。**不要格式化该目录**。复核期间可临时移到仓库外，跑完原样移回；或逐条执行时显式排除并记录。                                               |
| `hygiene:check` | 红   | 唯一问题：`docs/p2/P2_BASELINE.md` 含机器路径。可二选一：在该文档中脱敏，或在 `scripts/repo-hygiene-allowlist.json` 增加 `windowsPath` 白名单（有同类条目可参照）。**两者都需先获用户授权**。              |
| `verify:all`    | 红   | 22 个资格 21 通过；唯一失败是既有 bookkeeping 本机库回归下限 `869 < 1646`（baseline `expectedFacts=1646`）。D3 的 8 个资格全部 passed、5 页面 200、`coverageGaps []`。不要为过门禁清库或盲目恢复 fixture。 |
| `audit:mvp`     | 红   | 6 条 coverageGaps 全部是既有 bookkeeping；`newGaps=5`、`knownGaps=1`；provenance 1492/1492 passed、`unverifiedFacts=0`。D3 资格缺口 0。                                                                    |

## 5. D3-8 时点已确认的绿线（对照基线）

- `npm run build` 通过
- `npm test` 608 passed（36 files）
- `npm run test:python` 322 passed
- `npm run test:verify-gate` 133 passed / 0 failed
- `npm run typecheck` 通过
- `verify:all`：hoikushi `passed: true`、16 facts、5 页面 200

`lint` 与 `db:verify-staleness` 在 D3 轮次未单独复跑，本次必须实测记录；后者无 `DATABASE_URL` 时会输出 `not_run` 并退出 0，务必带库执行。

## 6. 执行步骤

```powershell
cd <repo root>
docker start jpqm-pg18
$env:DATABASE_URL="postgresql://postgres@127.0.0.1:55432/qualification_media"

# 可选：临时移出未跟踪审计目录，保证 format:check 反映受控状态
Move-Item "docs\第二轮审计及迭代开发任务" "$env:TEMP\d3-audit-docs-backup"

npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:python
npm run build
npm run test:verify-gate
npm run hygiene:check
npm run verify:all
npm run db:verify-staleness
npm run audit:mvp

# 无论结果如何都还原
Move-Item "$env:TEMP\d3-audit-docs-backup" "docs\第二轮审计及迭代开发任务"
```

失败步骤的完整 stdout/stderr 先落盘保存，再筛选关键信息；不要只留摘要。

## 7. 约束

- 不写生产库、不部署、不 push
- 不提交、不格式化、不修改 `docs/第二轮审计及迭代开发任务/`
- 修改 `P2_BASELINE.md`、allowlist、baseline 或重置数据库，都必须先获用户逐项授权
- 结论必须区分「本次引入」与「既有环境例外」，不得把例外算作通过

## 8. 交付物

建议产出 `docs/p2/P2_RELEASE_PRECHECK_REPORT.md`（**新建前先征得用户同意**），内容包括：

1. 11 步逐项结果与退出码；
2. 4 个已知项的分类结论；
3. 与 §5 基线的差异；
4. 发布建议（可发布 / 条件可发布 / 阻塞）与遗留项。

报告提交前再次请求授权。
