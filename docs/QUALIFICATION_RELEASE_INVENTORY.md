# 资格发布台账（QUALIFICATION_RELEASE_INVENTORY）

- 更新时间：2026-12-02
- 维护依据：已发布清单以 `packages/schema/src/qualification-manifest.ts` 的 `launchQualificationSlugs` 为唯一事实源；本台账负责记录“已发布 / 计划中 / 延期”的完整状态，便于路线图、验收和文档口径统一。
- 范围口径：P2 已决定 **30 个不再是硬目标**，当前正式范围为 18–20 个候选；本台账不把“凑满 30”作为验收条件。
- 当前汇总：**已发布 22 / 计划中 2 / 延期 15**，共跟踪 39 个资格条目。

## 状态定义

| 状态   | 含义                                                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------- |
| 已发布 | 已写入 `launchQualificationSlugs`，有页面、source contract、覆盖契约和发布门禁基线；公开站可访问。                         |
| 计划中 | 已进入 P2 正式候选范围或下一批路线，但尚未写入 manifest；需要先完成来源核验、source contract、数据验收和页面验收。         |
| 延期   | 本轮不进入 manifest；分为条件替补、高复杂度单独立项、2027 制度改定后重评、本阶段不纳入四类，均需重新评审后才能转为计划中。 |

## 已发布（22）

| #   | slug                              | 正式名称                     | 分类                    | 发布批次              | 状态   |
| --- | --------------------------------- | ---------------------------- | ----------------------- | --------------------- | ------ |
| 1   | `takken`                          | 宅地建物取引士               | law / national          | 阶段 1／2 首发        | 已发布 |
| 2   | `gyoseishoshi`                    | 行政書士                     | law / national          | 阶段 1／2 首发        | 已发布 |
| 3   | `it-passport`                     | ITパスポート                 | it / national           | 阶段 1／2 首发        | 已发布 |
| 4   | `fundamental-it-engineer`         | 基本情報技術者               | it / national           | 阶段 1／2 首发        | 已发布 |
| 5   | `bookkeeping`                     | 日商簿記                     | accounting / private    | 阶段 1／2 首发        | 已发布 |
| 6   | `fp`                              | FP技能検定                   | finance / national      | 阶段 1／2 首发        | 已发布 |
| 7   | `kashikin-shuninsha`              | 貸金業務取扱主任者           | finance / national      | P2 D1 试点／D2 第一批 | 已发布 |
| 8   | `chintai-kanrishi`                | 賃貸不動産経営管理士         | realestate / national   | P2 D2 第一批          | 已发布 |
| 9   | `kanri-gyomu-shuninsha`           | 管理業務主任者               | realestate / national   | P2 D2 第一批          | 已发布 |
| 10  | `mansion-kanrishi`                | マンション管理士             | realestate / national   | P2 D2 第一批          | 已发布 |
| 11  | `kaigo-fukushishi`                | 介護福祉士                   | care / national         | P2 D2 第一批          | 已发布 |
| 12  | `information-security-management` | 情報セキュリティマネジメント | it / national           | P2 D2 第一批          | 已发布 |
| 13  | `hisho-kentei`                    | 秘書検定                     | business / private      | P2 D2 第一批          | 已发布 |
| 14  | `business-law-kentei`             | ビジネス実務法務検定         | business / private      | P2 D2 第一批          | 已发布 |
| 15  | `tsukanshi`                       | 通関士                       | business / national     | P2 D3 第二批          | 已发布 |
| 16  | `information-security-specialist` | 情報処理安全確保支援士       | it / national           | P2 D3 第二批          | 已发布 |
| 17  | `electrician-second`              | 第二種電気工事士             | construction / national | P2 D3 第二批          | 已发布 |
| 18  | `health-supervisor-first`         | 第一種衛生管理者             | business / national     | P2 D3 第二批          | 已发布 |
| 19  | `kikenbutsu-otsu-4`               | 危険物取扱者（乙種第4類）    | security / national     | P2 D3 第二批          | 已发布 |
| 20  | `doboku-2`                        | 2級土木施工管理技士          | construction / national | P2 D3 第二批          | 已发布 |
| 21  | `kenchiku-2`                      | 2級建築施工管理技士          | construction / national | P2 D3 第二批          | 已发布 |
| 22  | `hoikushi`                        | 保育士                       | care / national         | P2 D3 第二批          | 已发布 |

> 已发布清单必须与 `launchQualificationSlugs` 完全一致（数量、顺序、slug）。新增资格时先改 manifest，再同步本表、`config/release-gate-baseline.json`、`config/data-coverage-contract.json` 和 README/runbook。

## 计划中（2）

| #   | 资格                 | 官方机构                   | 目标批次              | 状态   | 进入下一状态的条件                                                         |
| --- | -------------------- | -------------------------- | --------------------- | ------ | -------------------------------------------------------------------------- |
| 1   | 社会保険労務士       | 全国社会保険労務士会連合会 | P2 D4（核心 18 剩余） | 计划中 | 完成官方来源核验、source contract、关键字段覆盖和页面验收后写入 manifest。 |
| 2   | 知的財産管理技能検定 | 知的財産教育協会           | P2 D4（核心 18 剩余） | 计划中 | 当前需求证据为 C 级；先补官方年度数据核验，再按 source contract 立项。     |

> 核心 18 个候选中，16 个已发布，剩余 2 个即上表。P2 D4 允许在条件替补中经单独批准后最多增加 2 个，但**不预先计入计划中数量**。

## 延期（15）

| #   | 资格                       | 官方机构                     | 状态                        | 原因／后续条件                                                                   |
| --- | -------------------------- | ---------------------------- | --------------------------- | -------------------------------------------------------------------------------- |
| 1   | 測量士補                   | 国土地理院                   | 延期（条件替补）            | 不计入正式批准数量；需单独来源核验和 source contract，D4 最多批准 2 个条件替补。 |
| 2   | 土地家屋調査士             | 法務省                       | 延期（条件替补）            | 需求证据 C；筆記／口述结构需先确认。                                             |
| 3   | ビジネス会計検定           | 大阪商工会議所               | 延期（条件替补）            | 需求证据 C；CBT・1–3 级结构待核验。                                              |
| 4   | 福祉住環境コーディネーター | 東京商工会議所               | 延期（条件替补）            | 需求证据 C；仅累计值，不能作为当前年度需求依据。                                 |
| 5   | 色彩検定                   | 色彩検定協会                 | 延期（条件替补）            | 需求证据 C；多级、夏期／冬期结构待核验。                                         |
| 6   | 二級ボイラー技士           | 安全衛生技術試験協会         | 延期（条件替补）            | 需求证据 C；日程按センター分散，维护成本待评估。                                 |
| 7   | 税理士                     | 国税庁                       | 延期（高复杂度，单独立项）  | 11 科目、科目合格制、免除制度；科目维度与“合格”语义未定，不得自动补位。          |
| 8   | 中小企業診断士             | 日本中小企業診断士協会連合会 | 延期（高复杂度，单独立项）  | 两阶段、多科目、2026 制度改正；需先确定 1 次／2 次组件模型。                     |
| 9   | 応用情報技術者             | IPA                          | 延期（2027 制度改定后重评） | AP 与高度区分将再编，名称／科目可能变化；2026 年内不建正式页面。                 |
| 10  | ITストラテジスト           | IPA                          | 延期（2027 制度改定后重评） | 高度区分再编，名称与科目不稳定。                                                 |
| 11  | ネットワークスペシャリスト | IPA                          | 延期（2027 制度改定后重评） | 高度区分再编，且 2026 才迁 CBT，页面口径与新制度不一致。                         |
| 12  | データベーススペシャリスト | IPA                          | 延期（2027 制度改定后重评） | 高度区分再编，名称与科目不稳定。                                                 |
| 13  | 公認会計士                 | 金融庁                       | 延期（本阶段不纳入）        | 短答＋論文、法改正频繁，与税理士同级复杂度。                                     |
| 14  | 登録販売者                 | 厚生労働省／都道府県         | 延期（本阶段不纳入）        | 47 都道府县各自实施日程／费用／申込，无全国统一来源。                            |
| 15  | 調理師                     | 厚生労働省／都道府県         | 延期（本阶段不纳入）        | 同上，无全国统一来源。                                                           |

## 与“30 个”口径的关系

- 审计建议中的“已发布 22 / 计划 30 / 延期 8”是当时的目标表达；P2 已将其修订为 **18–20 个正式候选、30 不再是硬指标**。
- 当前核心 18 个候选的完成情况：16 个已发布、2 个计划中。
- 因此“延期 8”不再作为固定差额；上表 15 个延期条目按原因分类管理，任何转为计划中都需重新评审，不得为了凑数降低数据质量标准。

## 维护与校验

1. 已发布清单只改 `packages/schema/src/qualification-manifest.ts`；本台账的“已发布（22）”表由测试与 manifest 对齐。
2. 新增或调整资格时，同步更新：
   - `packages/schema/src/qualification-manifest.ts`
   - `config/release-gate-baseline.json`
   - `config/data-coverage-contract.json`
   - `docs/QUALIFICATION_RELEASE_INVENTORY.md`
   - `README.md` 和 `docs/runbook.md` 中的范围与数据口径
3. 运行 `pnpm exec vitest run tests/qualification-manifest.test.ts`、`pnpm lint`、`pnpm typecheck`，确认清单、覆盖契约、发布基线和台账一致。
4. 数据基线不要写死在本台账：CI 夹具（`fixtures/ci/approved-facts.sql`）当前为 2269 facts／121 snapshots（2026-12-02 计数），会随资格批次增长；生产/本机条数以最近一次 `audit:mvp` 或数据同步 manifest 现取为准。
