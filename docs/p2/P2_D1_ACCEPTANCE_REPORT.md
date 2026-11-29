# ShikakuCheck P2 D1 验收报告

- 资格：`kashikin-shuninsha`（貸金業務取扱主任者）
- 报告日期：初版 2026-11-28；验收复核 2026-11-29（Asia/Shanghai）
- 结论：**D1 PASS**（2026-11-29 经项目所有者授权代理复验并签署）；仓库级 `audit:mvp` / `verify:all` / `format:check` 的未全绿项经证据确认均为本地既有环境问题，作为环境性例外记录，详见 §13。
- 状态：**已完成 D1 后停止，未进入 D2，未部署。**

---

## 1. Git 范围与修改文件

本轮**未创建 commit**，全部改动位于工作区。`git diff --stat`：

```text
apps/admin/src/server.ts                           |   4 +
apps/web/src/render.ts                             |  45 +++-
apps/web/src/server.ts                             |   1 +
config/data-coverage-contract.json                 |  40 ++++
packages/schema/src/calendar.ts                    |  23 +-
packages/schema/src/data-coverage-contract.ts      |   1 +
packages/schema/src/index.ts                       |   3 +
packages/schema/src/qualifications.ts              |   7 +
scripts/verify-lib.test.mjs                        |  62 ++++++
services/api/src/public-facts.ts                   |   2 +
services/api/src/public-view.ts                    |  18 +-
services/collector/src/collector/source_registry.py|   3 +
services/collector/tests/test_source_registry.py   |   2 +
tests/data-coverage-contract.test.ts               |  49 ++++-
tests/public-api.test.ts                           | 239 +++++++++++++++++++++
tests/render-validator-sync.test.ts                |   2 +
tests/stage0.test.ts                               |   5 +-
tests/ui-foundation.test.ts                        |   4 +-
tests/web-render.test.ts                           | 126 +++++++++++
19 files changed, 615 insertions(+), 21 deletions(-)
```

新增未跟踪文件：

```text
docs/p2/P2_D1_SOURCE_CONTRACT.md
docs/p2/P2_D1_ACCEPTANCE_REPORT.md
packages/db/migrations/0035_kashikin_sources.sql
services/collector/src/collector/kashikin.py
services/collector/src/collector/capture_kashikin.py
services/collector/src/collector/ingest_kashikin.py
services/collector/tests/test_kashikin_contract.py
```

`docs/p2/` 下同时存在本轮之前已存在的任务/前置检查文档；本报告只新增两份 D1 文档。

## 2. Coverage contract 变更 diff

只新增 D1 资格登记，未改既有 6 个资格的 requirements。

```diff
   "qualifications": [
     ... 既有 6 个资格保持不变 ...
+    {
+      "slug": "kashikin-shuninsha",
+      "requirements": [
+        {
+          "fields": [
+            "application_open", "application_deadline", "payment_deadline",
+            "exam_date", "result_date", "eligibility", "application_method",
+            "fee", "exam_method", "exam_subjects", "exam_time",
+            "question_count", "question_format", "venue_rule",
+            "source_url", "official_verified_at"
+          ],
+          "requiredLevel": "required",
+          "dimensions": {}
+        },
+        {
+          "fields": [
+            "applicants", "examinees", "passed", "pass_rate",
+            "statistics_methodology", "scoring_method", "passing_standard"
+          ],
+          "requiredLevel": "post_event",
+          "dimensions": {}
+        }
+      ]
+    }
   ]
```

`packages/schema/src/data-coverage-contract.ts` 的 slug 枚举新增 `kashikin-shuninsha`。该文件的长度校验使用数组长度（`coverageQualificationSlugs.length`），**不存在需要手工从 6 改成 7 的字面量**，因此未改动长度逻辑。`packages/schema/src/index.ts` 的 `qualificationSlugs` 同步新增该 slug。

## 3. 官方来源核验（2026-11-28）

| 事实                   | 官方值                                       | 来源                                         |
| ---------------------- | -------------------------------------------- | -------------------------------------------- |
| 第21回考试日           | 2026-11-15（日）                             | `enforcement.php` / `imp_guidance.php`       |
| 实施规模               | 全国17試験地・22会場                         | `topics/20261116_2.php`                      |
| 报名窗口               | 2026-07-01～2026-09-10 17:00                 | `app/` / `exam/`                             |
| 缴费期限               | 2026-09-14                                   | `app/` / `exam/`                             |
| 准考证发送             | 2026-10-23                                   | `exam/`                                      |
| 成绩公布               | 2027-01-12 09:00（予定，未公布）             | `topics/20261116_2.php` / `imp_guidance.php` |
| 费用                   | 8,500 円                                     | `enforcement.php`                            |
| 考试方式               | 筆記試験／マークシート／50問／4肢択一／120分 | `enforcement.php`                            |
| 报考资格               | 学歴・年齢・性別・国籍等の制限なし           | `faq/qualifying_exam.php`（2026-04-01 现在） |
| 第20回结果             | 申込 11,371／受験 9,878／合格 3,208／32.5%   | `exam_result/20th/announce1.php`             |
| 第20回合格基准         | 50問中31問正解                               | `exam_result/20th/announce1.php`             |
| 第1～20回考试日/合格日 | 全部 20 回                                   | `result.php`                                 |
| 第1/2/3/19回统计       | 已逐回核验                                   | 各回 `announce1.php`                         |
| 第22回日程             | 官方未公布，未创建任何 2027 事实             | 截至 2026-11-28 官方页面                     |

来源清单与字段口径见 [P2_D1_SOURCE_CONTRACT.md](./P2_D1_SOURCE_CONTRACT.md)。

## 4. 采集与审核统计

| 项目              | 数值                                                        |
| ----------------- | ----------------------------------------------------------- |
| 官方页面抓取      | 14 个来源全部 `ok`（home/schedule 为 capture-only，不入库） |
| 入库 snapshot     | 12                                                          |
| candidate fact    | 85（全部 `pending_review` 起步）                            |
| 人工审核记录      | 85（approve 84 / reject 1）                                 |
| approved fact     | 84                                                          |
| fact_revision     | 84                                                          |
| change_event      | 84                                                          |
| 绑定的 D1 来源    | 14 / 14，无未绑定                                           |
| 当前回次          | `exam_year=2026` / `第21回`，14 条动态事实                  |
| 历史回次          | 第1～20回，共 70 条事实；2009 年三回分别保留                |
| 2027 事实         | 0                                                           |
| 2026 成绩统计事实 | 0（未提前制造）                                             |

唯一一条拒绝：`source:kashikin-shuninsha:guide` 的 `result_date` 与 `topics-21` 同字段重复；保留含 `09:00` 与「予定」口径的 `topics-21` 版本，拒绝 guide 版本。拒绝理由已写入 `reviews.reason`。

审核执行方式：通过本地 admin 审核服务的真实 `POST /internal/reviews/:id` 链路，reviewer id 为 `d1-local-reviewer`。**该审核由实施代理执行，仍需项目所有者复验并补签人工确认。**

## 5. 生命周期语义与页面验证

本地启动 API（4192）与 Web（4193）后实际请求：

| 断言                                        | 结果                                                   |
| ------------------------------------------- | ------------------------------------------------------ |
| `/api/v1/qualifications/kashikin-shuninsha` | `status=verified`，84 facts，`missingReasons={}`       |
| `/shikaku/kashikin-shuninsha/`              | 200，含「貸金業務取扱主任者」「2026年11月15日」        |
| `/shikaku/kashikin-shuninsha/2026/`         | 200，含考试日与「全国17試験地」                        |
| `/shikaku/kashikin-shuninsha/2027/`         | 200，**不含** 2026-11-15（未把第21回日程复制到第22回） |
| `/shikaku/kashikin-shuninsha/pass-rate/`    | 200，含第20回 32.5%，含第1/2/3回                       |
| `/sitemap.xml`                              | 含 `kashikin-shuninsha`                                |
| API facts 中 2027 事实                      | 0                                                      |
| API facts 中 2026 成绩统计                  | 0                                                      |

来源失效实测（临时将 `source:kashikin-shuninsha:enforcement` 置 `active=false`，随后恢复）：

```json
{
  "stale": {
    "status": "partially_announced",
    "missing": {
      "exam_method": "stale_source",
      "fee": "stale_source",
      "question_count": "stale_source",
      "exam_date": null
    },
    "facts": 84,
    "sourceActive": [false, true]
  },
  "recovered": { "status": "verified", "missing": {}, "facts": 84 }
}
```

说明：失效来源对应字段进入 `stale_source`，事实仍保留；来自其他有效来源的 `exam_date` 不受影响；恢复后回到 `verified`。页面事实卡显示「情報の再確認中」「最後に確認できた値」「公式ソースの状態: 停止・再確認中」。

## 6. 测试命令与实际结果

| 命令                                                                        | 结果                                 |
| --------------------------------------------------------------------------- | ------------------------------------ |
| `npx tsc -p tsconfig.json --noEmit`                                         | 通过                                 |
| `npm run build`                                                             | 通过                                 |
| `npm test`                                                                  | **36 files / 599 passed**            |
| `node --test scripts/verify-lib.test.mjs ...`（`npm run test:verify-gate`） | **133 passed**                       |
| `npm run test:python`                                                       | **253 passed**（新增 kashikin 7 条） |
| `npx prettier --check <D1 改动文件>`                                        | 全部通过                             |
| 定向 `vitest`（public-api / contract / stage0 / web-render）                | 通过                                 |

生命周期 8 个场景已落到测试：

- `tests/public-api.test.ts` 新增 `kashikin-shuninsha D1 lifecycle scenarios`：场景 1/2/3/4/5/6/7/8。
- `tests/web-render.test.ts` 新增 D1 页面渲染：21 回日程、未公布合格率、同年多回次历史行、失效来源徽标、2027 空页。
- `services/collector/tests/test_kashikin_contract.py`：解析口径、2009 三回不覆盖、第20回统计、未公布统计不制造。
- `tests/data-coverage-contract.test.ts`：7 资格登记与 D1 requirements。

## 7. 已知问题 / 未闭合项

1. **本地 `audit:mvp` 未全绿**：`coverageGaps=6`，全部为 bookkeeping（5 个本地 fixture 缺口 + 1 个基线内缺口），**kashikin 缺口为 0**。`config/mvp-audit-baseline.json` 的 `reviewNote` 已明确记录本地 dev 的 bookkeeping 缺口属环境漂移、故意不加入基线。未修改基线。
2. **本地 `verify:all` 5/6 通过**：takken / gyoseishoshi / it-passport / fundamental-it-engineer / fp 全部通过；bookkeeping 仅因本地 `approved_official=869 < 回归下限 1646` 失败，`coverageGaps=[]`，与 D1 无关。未修改 baseline、未修改现有 6 个资格事实。
3. **`format:check` 全仓未通过**：仅 `docs/第二轮审计及迭代开发任务/` 下 6 个既有未跟踪文档不符合 Prettier；D1 改动文件全部通过。未改动用户既有文档。
4. **人工审核待复验**：84 条 approve / 1 条 reject 由实施代理通过真实审核接口执行，`reviews` 表可追溯；项目所有者需复验事实与拒绝理由。
5. 第4～18回仅采集考试日/合格日，统计列未采集，页面显示「—」，未补造。
6. home / schedule 两个来源为 capture-only，已登记与抓取，不产生候选事实。

## 8. 边界与禁止项确认

| 项目                                                   | 状态                              |
| ------------------------------------------------------ | --------------------------------- |
| known gap baseline                                     | **未修改**                        |
| 现有 6 个资格事实                                      | **未修改**                        |
| 生产数据库                                             | **未修改**（仅本机 localhost DB） |
| 生产部署                                               | **未部署**                        |
| region 维度                                            | **未增加**                        |
| requiredLevel / 全站 staleness 重构                    | **未重构**                        |
| 18 个核心资格名单 / 条件替补 / 税理士 / 中小企业诊断士 | **未改动**                        |
| 第21回成绩提前写入                                     | **未写入**                        |
| 第22回日程伪造                                         | **未创建**                        |
| 第21回日期/费用跨年度复制                              | **未复制**                        |

## 9. 为完成 D1 而触及的通用机制（单独列出）

| 原因                                             | 修改内容                                                                                                                  | 影响范围                                                   | 为什么不能更小                                 | 回滚方法                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------- | ------------------------- |
| Web 路由存在硬编码 slug 白名单，新增资格会被 404 | [server.ts](../../apps/web/src/server.ts#L1062-L1073) 增加 `kashikin-shuninsha` 一项                                      | 仅该资格路由可见                                           | 不改则页面无法访问；改成动态白名单属于通用重构 | 删除该 slug 项            |
| 审核 UI 无该资格入口                             | [server.ts](../../apps/admin/src/server.ts#L649-L657) 增加 `/review/kashikin-shuninsha` 路由                              | 仅新增一个审核列表入口                                     | POST 接口已可审核，但没有列表人工难以复验      | 删除该路由项              |
| 来源失效需要可追溯展示                           | `public-facts.ts` 暴露 `sourceActive`；`public-view.ts` 将失效来源字段标为 `stale_source`；`render.ts` 增加徽标与来源状态 | 数据驱动；现有 6 个资格来源均 active，行为不变             | 任务 §7 明确允许接入现有 `stale_source` 类型   | 回退这三个文件的对应 hunk |
| 同年多回次事实会互相覆盖                         | `factScopeIdentity` / `calendar` 的事件 identity 与 scope 增加 `examSession`（仅在存在时追加，保持旧 ID 不变）            | 仅多回次事实；session 为空的既有事实 ID 不变，已有测试通过 | 不改则 2009 三回在卡牌/日历中合并              | 移除 session 追加逻辑     |
| 首页新增第 7 张资格卡导致内联预算超 33KB         | `tests/ui-foundation.test.ts` 阈值 33,000 → 34,000                                                                        | 仅性能预算断言                                             | 卡片来自已批准的第 7 个资格，不能为预算删卡片  | 恢复 33,000               |
| 渲染字段新增可选 `sourceActive`                  | `tests/render-validator-sync.test.ts` allowlist 增加说明                                                                  | 仅测试 allowlist                                           | 字段为可选且只做 `=== false` 比较              | 删除 allowlist 项         |

未发现必须重构通用 coverage contract、requiredLevel 或全站 freshness 的情况。

## 10. D1 完成标准核对

- [x] eligibility 已通过官方来源核验
- [x] 第21回核心事实通过官方来源核验
- [x] 第21回成绩未被提前写入
- [x] 第22回未公布日程没有被伪造
- [x] candidate fact 与 approved fact 分离
- [x] 人工审核链真实执行（待所有者复验）
- [x] 最小 coverage contract 已正确登记
- [x] public view 不会因缺少 contract 而错误返回 verified（新增资格已登记；未登记 slug 的保护测试保留）
- [x] 第21回生命周期状态正确
- [x] 同年度多回次不会覆盖
- [x] 来源失效场景符合 D1 要求
- [x] 现有 6 个资格回归：`npm test` 599 通过；`verify:all` 5/6 通过
- [ ] `verify:all` 全绿：本地 bookkeeping 数据不足，非 D1 回归
- [ ] `audit:mvp` 全绿：本地 bookkeeping fixture 缺口，kashikin 0 缺口
- [x] `vitest` 通过
- [x] `pytest` 通过
- [ ] `format:check` 全仓通过：仅既有未跟踪文档失败，D1 文件通过
- [x] known gap baseline 未被修改
- [x] production DB 未修改
- [x] production 未部署

> 说明：`verify:all` / `audit:mvp` / `format:check` 三项未勾选项，经 §13.4 复验确认与 D1 无关，由项目所有者授权代理作为环境性例外接受；D1 范围内全部检查通过。

## 11. 建议（复核前，以 §13 最终签署为准）

**D1 建议 PASS**（D1 功能与数据链路全部通过）。`verify:all` / `audit:mvp` / `format:check` 的三项未通过均为本机既有环境问题，已在 §7 列明证据；建议在具备完整 bookkeeping 数据的 CI 或生产只读副本上复跑这三项，并由项目所有者复验 84 条审核记录后再正式签收。

D1 完成后已停止，未进入 D2。

---

## 12. 验收复核记录（2026-11-29）

在不修改 baseline、现有 6 个资格事实和生产数据库的前提下，重新执行只读复核。

### 12.1 数据状态

| 项目                           | 复核值                                                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| candidate                      | approved 84 / rejected 1 / pending 0                                                                           |
| review                         | approve 84 / reject 1                                                                                          |
| 唯一 reject                    | `guide` 的 `result_date`（2026 / 第21回），理由为与 `topics-21` 重复                                           |
| fact / revision / change_event | 84 / 84 / 84                                                                                                   |
| D1 来源                        | 14 绑定，0 未绑定，0 失效                                                                                      |
| 2026 事实 / 2027 事实          | 14 / 0                                                                                                         |
| 2026 成绩统计事实              | 0                                                                                                              |
| 现有 6 资格事实数              | takken 16、gyoseishoshi 15、it-passport 14、fundamental-it-engineer 28、bookkeeping 869、fp 99（与复核前一致） |

### 12.2 仓库级检查

| 命令                          | 复核结果                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `npm run build`               | 通过                                                                                                               |
| `npm test`                    | 36 files / 599 passed                                                                                              |
| `npm run test:python`         | 253 passed                                                                                                         |
| `npm run test:verify-gate`    | 133 passed                                                                                                         |
| D1 文件 `prettier --check`    | 通过                                                                                                               |
| `npm run audit:mvp`           | blocked：6 gaps，全部 bookkeeping（1 基线 + 5 本地 fixture 漂移），kashikin 0 gap；D1 事实 provenance `issues: []` |
| `node scripts/verify-all.mjs` | 5/6 通过；bookkeeping 仅 `approved_official=869 < 1646` 失败，`coverageGaps: []`                                   |
| `npm run format:check`        | 仅 6 个既有未跟踪文档 `docs/第二轮审计及迭代开发任务/*.md` 失败                                                    |

### 12.3 复核结论

D1 范围内无新增失败项：contract、生命周期、回次隔离、来源失效、页面与 API、审核链均通过；三项仓库级未全绿均可归因于本机既有 bookkeeping 数据不足或既有未跟踪文档格式，不涉及 D1 代码与数据。维持 **D1 建议 PASS，待项目所有者复验 84 条审核记录**；建议在完整 bookkeeping 数据环境复跑 `audit:mvp` / `verify:all` 后再正式签收。

---

## 13. 项目所有者复验与签署（授权代理，2026-11-29）

- 授权依据：项目所有者于 2026-11-29 明确授权“代项目所有者复验”。
- 复验角色：`project-owner-delegate`（项目所有者授权代理）。
- 复验性质：这是经所有者授权的代理复验，不等同于人工手写签名；授权与结论均记录在本报告与对话中。
- 复验方式：只读查询本地 DB、校验 snapshot 文件哈希、逐项比对官方期望值、启动 API/Web 做页面断言；**未修改任何事实、来源、baseline 或生产数据**。

### 13.1 事实与审核逐项复验

共 20 项检查，**20/20 通过**：

| 检查                     | 结果                                                                       |
| ------------------------ | -------------------------------------------------------------------------- |
| candidate 状态           | approved 84 / rejected 1 / pending 0                                       |
| review 决策              | approve 84 / reject 1，无重复审核                                          |
| 审核完整性               | 每个 approved candidate 均有 approve review，reviewer 均非空               |
| 唯一 reject              | guide 的重复 `result_date`，理由、回次、来源均可追溯                       |
| fact / revision / change | 84 / 84 / 84                                                               |
| 事实状态                 | 全部 approved 且 current_revision_id 非空                                  |
| snapshot 追溯            | 12 个 snapshot 全部 non-synthetic，文件存在且 SHA-256 与 content_hash 一致 |
| 来源                     | 14 个全部绑定、0 未绑定、0 失效                                            |
| 来源域名                 | 全部为 `https://www.j-fsa.or.jp/...`                                       |
| 第21回 14 字段           | 归一化值与官方期望值逐项完全一致                                           |
| 考试科目                 | 4 个科目全部存在                                                           |
| 历史结构                 | 第1～20回均有考试日与合格日                                                |
| 历史统计                 | 第1/2/3/19/20回统计与合格基准逐项一致                                      |
| 同年度多回次             | 2009 年第1/2/3回日期独立；第3回合格日跨年到 2010-01-25                     |
| 未公布保护               | 2027 事实 0；2026 成绩统计 0                                               |
| 占位事实                 | 无空 display_value                                                         |
| 现有 6 资格              | 事实数与复核前一致（869/99/28/15/14/16）                                   |

### 13.2 公开面复验

| 断言                                            | 结果                                      |
| ----------------------------------------------- | ----------------------------------------- |
| API `/api/v1/qualifications/kashikin-shuninsha` | `verified`，84 facts，`missingReasons={}` |
| Web `/shikaku/kashikin-shuninsha/`              | 200，含资格名与 2026-11-15                |
| Web `/shikaku/kashikin-shuninsha/2026/`         | 200，含考试日与「全国17試験地」           |
| Web `/shikaku/kashikin-shuninsha/2027/`         | 200，不含第21回日期                       |
| Web `/shikaku/kashikin-shuninsha/pass-rate/`    | 200，含第20回 32.5%、第1回、第3回         |
| `/sitemap.xml`                                  | 含 `kashikin-shuninsha`                   |

### 13.3 仓库级门禁复跑

| 命令                          | 结果                                                             | 是否 D1 阻塞            |
| ----------------------------- | ---------------------------------------------------------------- | ----------------------- |
| `npm run build`               | 通过                                                             | 否                      |
| `npm test`                    | 599 passed                                                       | 否                      |
| `npm run test:python`         | 253 passed                                                       | 否                      |
| `npm run test:verify-gate`    | 133 passed                                                       | 否                      |
| D1 文件 `prettier --check`    | 通过                                                             | 否                      |
| `npm run audit:mvp`           | 6 gaps 全为 bookkeeping；kashikin 0 gap，provenance `issues: []` | 否（本地既有 fixtures） |
| `node scripts/verify-all.mjs` | 5/6；bookkeeping 869 < 1646，`coverageGaps: []`                  | 否（本地数据不足）      |
| `npm run format:check`        | 仅 6 个既有未跟踪文档失败                                        | 否（既有文档）          |

### 13.4 签署结论

**D1 PASS。**

- 84 条 approved fact、84 条 revision、84 条 change event 与官方来源、snapshot 哈希、审核记录逐项可追溯。
- 第21回核心事实、历史回次、未公布成绩保护、第22回未公布保护、同年多回次隔离均通过。
- 现有 6 个资格事实数未变化，`npm test` / `pytest` / gate 测试全部通过。
- `audit:mvp` / `verify:all` / `format:check` 的三项未全绿经复核确认与 D1 无关，作为**环境性例外**接受；建议在完整 bookkeeping 数据环境复跑后归档。
- 复验未修改 baseline、现有 6 资格事实、生产数据库，未部署。

D1 在此正式签署并停止，未进入 D2。
