# 第四轮优化任务清单（2026-12-11）

> 依据：`REVIEW_ROUND3_2026-12-11.md`（本轮评审）+ `docs/audit/GSC_ANALYSIS_2026-12-05.md`（28 天实数据：全站 4 点击 / 919 展示；首页 26 展示占 2.8%；`/shikaku/hoikushi/` 387 展示占 42.1%）。

## 0. 排序原则

1. **先修「说错话」的缺陷**（显示最远一次考试日、显示当天当成更新日）——这是产品信任问题，且能写成确定性测试。
2. **再修「把权重送进黑洞」的结构**（首页 13 个内链指向 noindex 参数页）。
3. **然后才改文案**（Title/H1/Description），且必须留 28 天观察窗，不与缺陷修复同批上线。
4. **详情页优先于首页**：详情页吃掉 42% 展示，首页只有 2.8%。任何「只在首页改、详情页不动」的方案都不算完成。

每项任务都给了**可执行验收**：能在 CI 里变成断言的写断言，不能在 CI 里断言的写成脚本输出留档。

---

## 批次 A · 正确性缺陷（建议 0.5–1 天，先合先上）

### R4-01 首页精选卡：考试日取「最近未来」而不是「最远日期」

- **落点**：`apps/web/src/render-v2.ts:1319-1338`（`buildHomeCard` 内 exam / deadline 两段排序）
- **改法**：抽 `pickUpcomingEvent(events, type, today)`：先 `filter(dateValue)` → 升序 → `find(d => d >= today) ?? 最后一条历史`，与目录页既有实现 `:813-828` 完全同源；`buildHomeCard` 第 4 个形参 `today`（`:1313`）真正传入并使用，删掉隐式 `jstToday()` 依赖（`:732-738` 的 `daysUntil` 保留原样，仅用于「あとN日」）。
- **验收（可执行）**：构造 takken 三场考试 2026-10-18 / 2027-10-17 / 2028-10-15，固定 `today=2026-12-11`，断言卡片「試験日」显示 **2027-10-17**（现状会显示 2028，测试必须先红）。
- **负控**：把实现改回 `sort desc + [0]`，该测试必须失败；否则断言没咬住。
- **测试**：`tests/design-v2.test.ts`（home 渲染断言）
- **成本/风险**：0.5 天，纯展示逻辑，无数据/URL 变更；回滚＝单函数回退。

### R4-02 「最終データ更新」改为服务端聚合值

- **落点**：`services/api/src/public-updates.ts:104`（排序）、`apps/web/src/server.ts:733-746`（`readUpdates` limit=20 切片）、`apps/web/src/render-v2.ts:1586`、`:1592`
- **改法**：服务端提供 `latestVerifiedAt`（`max(verified_at)`，仅 approved 事实；可加进更新接口响应或独立只读端点），首页两处共用同一值；**禁止**在 20 条 `created_at` 切片里自己挑 max（会漏「创建早、确认晚」的事实）。
- **验收（可执行）**：
  - 空中数据：断言两处都渲染 `—`，且页面 HTML **不含当天日期**（`new Date()` 兜底必须消失）。
  - 有数据：构造 verifiedAt = {2026-11-02, 2026-11-20, 2026-12-01}，断言两处都显示 `2026.12.01`。
- **测试**：`tests/web-server.test.ts`（无更新场景）+ `tests/public-updates-noop.test.ts`（聚合值语义）
- **成本/风险**：0.5 天；涉及 API 响应结构，向后兼容地**新增字段**而非改字段。

### R4-03 分野卡 `?field=` 链路 + 参数白名单（含 `utm_*` 误伤）

- **落点**：`apps/web/src/server.ts:1290-1316`（目录路由）、`apps/web/src/render-v2.ts:985 / :1017 / :1052 / :1064 / :1498`
- **改法**：
  1. 服务端读 `field`，用 `FIELD_LABELS`（`render-v2.ts:689-699`，9 键）**同源**校验，非法值忽略；透传给 `renderV2ShikakuDirectory`，select 初始选中态与首屏过滤都生效。
  2. 把 `url.searchParams.size > 0`（`server.ts:1316`）改为「仅当 `q` 或 `field` 存在时才 `parameterVariant=true`」——`?utm_source=…`、`?fbclid=…` 不再触发 noindex，canonical 照旧指向干净 URL。
- **验收（可执行）**：
  - `GET /shikaku/?field=law` → 200，HTML 中 `data-qual-row` 的 `data-field` 只含 `law`，且 `<select>` 有 `selected` 在「法律」上。
  - `GET /shikaku/?field=__nope__` → 200，结果等于无 filter（忽略非法值），不 500。
  - `GET /shikaku/?utm_source=twitter` → 200，`<meta name="robots">` **不含 noindex**，canonical 为 `https://shikakucheck.com/shikaku/`。
  - `GET /shikaku/?q=takken` → 仍 `noindex`（回归保护，参数搜索页保持原策略）。
- **测试**：`tests/web-routes.test.ts`（路由/参数）+ `tests/v2-seo-consent.test.ts`（robots/canonical）
- **成本/风险**：1 天；白名单与 `FIELD_LABELS` 必须同源导出，禁止 server 侧手抄常量。

### R4-04 更新日期两处兜底统一

- **落点**：`render-v2.ts:1586`（`new Date().toISOString()`）与 `:1592`（`'—'`）
- **改法**：随 R4-02 一起，统一为「未知显示 `—`」；`:1586` 删掉当天兜底。
- **验收**：同 R4-02 第一条断言（两处同时覆盖）。
- **成本**：0（与 R4-02 同批）。

### R4-05 首页出链去参数化（13 个 noindex 内链清零）

- **落点**：`render-v2.ts:1580`（「主な資格」4 个 `?q=takken` 等）、`:1498`（分野卡 `?field=`）
- **改法**：「主な資格」改直链 `/shikaku/{slug}/`（真实详情页，权重直达）；分野卡在 R4-03 修好后保留 `?field=`（此时它是**有效过滤页**，但仍 noindex → 需决策：要么把分野过滤页做成可索引的 `/shikaku/field/{key}/`，要么改成锚点/前端过滤不产生导航）。**默认取后者（前端过滤 + 锚点）**，成本最低、不新增可索引 URL。
- **验收（可执行）**：断言首页 HTML 中 `href="/shikaku/?` 出现次数为 **0**（搜索表单 `action="/shikaku/"` 不算）；`/shikaku/{slug}/` 直链数 ≥ 4。
- **测试**：`tests/design-v2.test.ts`
- **成本/风险**：0.5 天；若选「新增 /shikaku/field/ 可索引页」则需 sitemap + canonical 同步，成本升到 1.5 天，**本轮不做**。

---

## 批次 B · 文案与标题长度（建议 1–2 天，A 批合并上线并观察 2 天后再上）

### R4-06 首页 Title / H1 / Description 定稿

- **落点**：`render-v2.ts:1613`（title）、`:1615`（description）、`:1577`（h1）
- **定稿值**（已算字符数，**不用报告给的 36 字版本——会截断品牌**）：
  - Title：`資格試験の日程・申込締切・受験料・合格率｜シカクチェック`（**28 全角**）
  - H1：`資格試験の日程・受験料・申込締切を、合格率まで。`（最小改动：只补「申込締切」，不改成 Title 的复写）
  - Description：保留现文案结构，补一句「公式発表にもとづき、未確認は推測で埋めません」；目标 **80–90 全角**，不超过 120。
- **验收（可执行）**：单测断言 title 全角字符数 ≤ 32、含「試験日」以外的三词（日程/申込締切/受験料/合格率）、品牌 `シカクチェック` 完整；description 长度区间断言。
- **测试**：`tests/v2-seo-consent.test.ts`（新增内容级断言，目前只有 canonical/OG/JSON-LD）
- **成本/风险**：0.5 天；文案变更不可用测试证明「更好」，只能证明「不超长、不丢品牌、不缺词」——这点要在 PR 说明里写清。

### R4-07 详情页标题模板按资格名长度自适应（本清单最高 SEO 价值项）

- **落点**：`render-v2.ts:2989-3010`（`qualificationPageCopy`，overview/annual/application/exam-content 四个模板）
- **问题（实测）**：模板 `${name}の試験日・申込締切・受験料【${year}年度】｜シカクチェック` 长度随名长线性增长——保育士 32 字（卡线）、ビジネス実務法務検定 39 字、情報セキュリティマネジメント 43 字、2級土木施工管理技士 40 字；而这四页在 GSC 分别有 387 / 31 / 13 / 39 展示，**品牌名大概率被 Google 截断**。
- **改法**：加长度守卫——`name.length <= 6` 用现模板；`> 6` 去掉「【年度】」；`> 10` 再去掉「の試験日・申込締切・受験料」中的一项改成 `の試験日程・受験料`；保证 title ≤ 32 全角且**永远包含品牌名**。年度信息移入 H1/Description（详情页 H1 已含年度）。
- **验收（可执行）**：遍历 `data/` 全部 22 个资格，断言每个 overview title ≤ 32 全角且以 `｜シカクチェック` 结尾；四个长名页单独断言命中短模板。
- **测试**：新增 `tests/v2-title-length.test.ts`（或并入 `tests/design-v2.test.ts`），数据驱动跑全量 slug。
- **成本/风险**：1 天；影响 22 个页面标题，属高可见变更 → 需在 A 批上线 2 天后单独发，便于观察。

### R4-08 `prod-seo-check.mjs` 补 Title/Description 断言

- **落点**：`scripts/prod-seo-check.mjs`（当前 `grep -E 'title|description|h1'` 命中 **0** 次，只查 canonical/sitemap/状态/参数页）
- **改法**：增加：title 存在且全角 ≤ 32、description 存在且 60–120、h1 恰好 1 个、title 不等于 description、无 `TODO/undefined/未設定` 占位符；对首页与 4 个长名详情页逐页检查。
- **验收（可执行）**：脚本对生产跑一遍，输出 JSON 摘要；故意把 title 改超长时脚本返回非 0。
- **成本/风险**：0.5 天；只读脚本，无生产写入。

---

## 批次 C · 度量与内容（依赖人工/GSC 权限，按周推进）

### R4-09 GSC 补数并重算优先级（解除 provisional）

- **动作**：补导出 `gsc_index.csv`（收录状态）+ 前 28 天同口径文件 → 重跑 `scripts/gsc-analyze.py` → 把 `GSC_CONTENT_PRIORITY_2026-12-05.md` §9 从 provisional 升级为实测结论（现文件仍写「无 GSC 权限」，与 `docs/audit/gsc-data/2026-12-05` 已有 CSV 矛盾，需更正）。
- **验收**：`docs/audit/GSC_ANALYSIS_<date>.md` 中「缺失文件」为 0；优先级表每条结论后能指到具体数值。
- **成本**：0.5 天（人工导出 10 分钟 + 脚本 1 分钟）。**未完成前不为 10 个 0 匹配资格新增内容。**

### R4-10 基线留档 + 4 周观察判据

- **动作**：A/B 批上线前后各留一份：首页与 4 个长名页的原始 `<head>` 快照、`node scripts/prod-seo-check.mjs` 全量输出、时间戳，存 `docs/audit/baseline/<date>/`。
- **观察判据（写死，避免事后解释）**：上线后第 28 天取同口径 28 天数据，看①首页 CTR 是否 ≥ 现状（26/919 样本下只做区间判断，不做显著性结论）；②长名详情页平均排名是否不降；③`/shikaku/?field=` 相关报错/404 是否为 0。**CTR 提升不作为验收门槛**（184 展示 0 点击的 95% 上界约 1.6%，样本不足）。
- **成本**：0.5 天 + 4 周等待。

### R4-11（条件触发）保育士详情页首屏答案块评估

- **触发条件**：仅当 R4-09 拿到新数据后 `/shikaku/hoikushi/` 仍是展示第一且排名在 8–12 之间。
- **动作**：只做「测量 + 首屏信息顺序」评估（现状已用 `QualificationAnswerSummary` 生成 copy，见 `:2983-2993`），不承诺 CTR。
- **验收**：产出一页排布方案 + 改动前后首屏截图对比；无量化承诺。
- **本轮默认不做**，避免与 R4-07 抢同一批页面的归因。

---

## 4. 本轮不做（与评审一致）

| 不做项 | 理由 |
| --- | --- |
| 移除「（非公式）」 | 信任信号，且正是它给标题腾出字数 |
| Title 写死年度 | 年度变化需全年维护，年度已在详情页/正文 |
| H1/H2 结构重做 | 首页实为 1 个 `<h1>` + 多 `<h2>`（`:1577`、`:1582`、`:1583`、`:1588`、`:1592`），Gemini 的「严重问题」不成立 |
| 首页铺 22 个资格长链接 | R4-05 已用直链解决权重问题，长列表降低首屏质量 |
| SearchAction / FAQPage schema | 前者已无展示位，后者仅权威站点获益；风险高于收益 |
| 10 个 0 匹配资格新增内容 | 无需求证据，等内容策略（R4-09） |
| 5 个尺寸视觉回归 | A/B 批不动布局，等 R4-06 后再做一次即可 |

## 5. 交付与验证（每个 PR 都要给）

```bash
npx vitest run --dir tests --pool=threads --poolOptions.threads.singleThread
pnpm typecheck
pnpm test
pnpm release:check     # 部署/发布前置门禁，以仓库 package.json 实际脚本为准
node scripts/prod-seo-check.mjs
```

- 每个 PR 附：改动文件清单、命令原文与结果、负控证据（改回旧实现时测试必须红）。
- 批次 A 与 B **不同 PR**，中间隔 ≥ 2 天，便于分别归因。
- 收工证据：A 批合并后线上首页「試験日」不再是 2028 年、两处更新日一致、`?utm_source=` 不再 noindex。

## 6. 时间线

| 日 | 动作 |
| --- | --- |
| D0（今天） | 出评审 + 本清单；R4-10 基线留档（改前快照） |
| D1 | A 批 R4-01/02/03/04/05 开发 + 测试 + 负控 |
| D2 | A 批合并、部署、线上复验 |
| D4 | B 批 R4-06/07/08 合并 |
| D4–D6 | 观察是否出现排名/收录异常（GSC 有延迟，先看 sitemap 与状态码） |
| D32 | 取 28 天数据，按 R4-10 判据出结论；R4-09 补数后决定 R4-11 是否启动 |

## 7. 完成定义（DoD）

- [ ] A 批 5 项全部有测试且负控通过，线上复验截图/输出留档
- [ ] B 批 title 全量 22 页 ≤ 32 字断言通过，`prod-seo-check` 新增断言为绿
- [ ] 首页 `href="/shikaku/?` 计数为 0
- [ ] `docs/audit/baseline/` 有改前/改后两份快照
- [ ] GSC 缺失文件补齐，优先级文档脱离 provisional
- [ ] 本清单逐项勾选状态回填（完成/延后/放弃 + 理由）
