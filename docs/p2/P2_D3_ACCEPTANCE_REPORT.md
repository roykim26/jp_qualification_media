# P2 D3 验收报告（8 个资格）

- 状态：**D3 验收通过**
- 日期：2026-11-30（Asia/Shanghai）
- 依据：[P2_D3_SOURCE_CONTRACTS.md](./P2_D3_SOURCE_CONTRACTS.md)、D3-1～D3-8 实施报告
- 边界：全部数据仅写入 localhost 开发库；未触碰生产库；未部署；仅采集官方页面/PDF；未臆造官方未登载字段

## 1. 总览

| 项目              | 结果                                        |
| ----------------- | ------------------------------------------- |
| 完成资格          | 8 / 8                                       |
| 新增官方来源      | 37 个                                       |
| 新增正式事实      | 145 条（全部 approved）                     |
| coverage contract | 14 → 22                                     |
| launchSlugs       | 14 → 22                                     |
| release baseline  | 22 个资格，全部 `expectedFacts` 已登记      |
| 新增 schema 枚举  | `field`: `construction`、`security`、`care` |
| 新增维度          | 无（未启用 `examTrack`，见 §4）             |

## 2. 逐资格结果

| #    | 资格                      | slug                              | 来源 | 事实 | 组件模型               | 统计                |
| ---- | ------------------------- | --------------------------------- | ---- | ---- | ---------------------- | ------------------- |
| D3-1 | 通関士                    | `tsukanshi`                       | 3    | 20   | `written` 单一         | 第60回 19.0%        |
| D3-2 | 情報処理安全確保支援士    | `information-security-specialist` | 7    | 27   | `a1`／`a2`／`b`        | 令和7年度秋期 22.3% |
| D3-3 | 第二種電気工事士          | `electrician-second`              | 3    | 18   | 学科（CBT/筆記）／技能 | 未建（空态）        |
| D3-4 | 第一種衛生管理者          | `health-supervisor-first`         | 3    | 12   | `written` 单一         | 未建（空态）        |
| D3-5 | 危険物取扱者（乙種第4類） | `kikenbutsu-otsu-4`               | 3    | 14   | `written` 单一         | 未建（空态）        |
| D3-6 | 2級土木施工管理技士       | `doboku-2`                        | 5    | 19   | `first`／`second`      | 未建（空态）        |
| D3-7 | 2級建築施工管理技士       | `kenchiku-2`                      | 6    | 19   | `first`／`second`      | 未建（空态）        |
| D3-8 | 保育士                    | `hoikushi`                        | 7    | 16   | `written`／`practical` | 未建（空态）        |

各资格均完成：官方来源注册 → 受控 live capture → 本地 ingest 候选 → admin review 逐条 approve → 5 页面内容断言。

## 3. 统一验收结果（D3-8 完成时点复跑）

| 命令                       | 结果                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `npm run build`            | 通过                                                                                 |
| `npm test`                 | 608 passed（36 files）                                                               |
| `npm run test:python`      | 322 passed                                                                           |
| `npm run test:verify-gate` | 133 passed / 0 failed                                                                |
| `npm run verify:all`       | 22 资格中 21 通过；8 个 D3 资格全部 `passed: true`、`coverageGaps []`                |
| `npm run audit:mvp`        | 6 条缺口全部为既有 bookkeeping；D3 资格缺口 0；provenance 1492/1492 passed           |
| `npm run hygiene:check`    | 仅既有 1 件（`docs/p2/P2_BASELINE.md` 机器路径）                                     |
| `npm run format:check`     | 受控文件全部通过；仅未跟踪、按约定不提交的 `docs/第二轮审计及迭代开发任务/` 未格式化 |

`verify:all` 唯一失败为既有 bookkeeping 本机库回归下限（869 < 1646），与 D3 的 8 个资格无关。

## 4. 跨资格模型决策

1. **不新增 `examTrack` 维度**：建筑・躯体・仕上げ、鋼構造物塗装・薬液注入等种别暂存于 `exam_subjects`／`venue_rule` 文本。现有 `examComponent` 只表达阶段/分支，未为种别单独建轴，避免在没有跨资格消费方前扩张 schema。
2. **多日期不压成单日**：保育士筆記（10/24・10/25）用 `exam_schedule`；第一種衛生管理者、危険物取扱者无全国统一考试日，用 `exam_schedule` + 规则文本；只有实技等单日考试使用 `exam_date`。
3. **多阶段资格拆分组件**：施工管理 `first`／`second`，SC `a1`／`a2`／`b`，电工 `academic`（CBT/筆記由 `delivery_mode` 区分）／`skill`，保育士 `written`／`practical`。
4. **统计一律 `post_event`**：未公布的合格者数不建事实，不参与覆盖门禁；已公布的 tsukanshi、SC 统计按官方合计口径记录 `statistics_methodology`。
5. **未来年度不先取**：令和9年度各资格日程均未公布，全部未建事实；SC 2027 年度新制度未写入 2026 回次。
6. **费用聚合**：施工管理、保育士等同时申请/多方式支付的费用以主值建档，副价格写入 display，避免同页重复事实。

## 5. 页面验收

8 个资格各 5 个页面（概览、年度、报名、考试内容、通过率）+ `sitemap.xml` 均在 `verify:all` 中返回 200；各资格另做关键字段内容断言（详见各 D3-N 报告 §6/§7），例如：

- tsukanshi：3,000、19.0%、61問、250分
- SC：7,500、150分、30問、22.3%
- electrician-second：11,100、120分、50問
- health-supervisor-first：8,800、180分、44問
- kikenbutsu-otsu-4：5,300、120分、35問、全国統一の試験日なし
- doboku-2：12,000、130分、120分、45問
- kenchiku-2：12,300、150分、120分、40問
- hoikushi：12,700、2026年10月24日、2026年12月13日、マークシート、2分野

## 6. 全局变更

1. `packages/schema/src/index.ts`：`qualificationSlugs` 14 → 22；`field` 追加 `construction`、`security`、`care`。
2. `packages/schema/src/qualifications.ts`：新增 8 个资格定义（名称、别名、field、category）。
3. `packages/schema/src/data-coverage-contract.ts` 与 `config/data-coverage-contract.json`：新增 8 个资格的字段/维度契约。
4. `apps/web/src/render.ts`：`launchSlugs` 与 `officialSourcesBySlug` 覆盖 8 个资格。
5. `config/release-gate-baseline.json`：22 个资格的 `expectedFacts` 与 `pageContains`。
6. `services/collector`：8 组解析器、capture、ingest 模块与 registry 注册；对应 Python 契约测试。
7. 首页卡片增至 22 张后，`tests/ui-foundation.test.ts` 的内联预算上限由 46,000 调整为 48,000（外部样式表约束不变）。

## 7. 遗留与后续

1. **统计口径**：D3-3～D3-8 的统计未建（`post_event`，不影响门禁）；后续可分别实现学科/技能长表、月度支部统计、施工管理回次统计。
2. **科目级时间/题数**：保育士 9 科目、施工管理种别等未逐科目建事实；如产品需要科目页，需新增科目子表或 `examTrack`。
3. **前期/上期回次**：施工管理、电工上期等只做当前回次；如需历史回次，按独立 `exam_session` 增补，不混用。
4. **支部/会场维度**：第一種衛生管理者、危険物取扱者的分散考试未建 `examOccurrence`；按支部展示需新增维度。
5. **2027 年度**：令和9年度日程与 SC 新制度均未公布/未生效，不提前建事实。
6. **既有环境例外**：bookkeeping 回归下限、`P2_BASELINE.md` 机器路径、未跟踪审计目录的格式告警均为既有问题，与 D3 无关。
