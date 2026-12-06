# GSC 手动导出接收说明（2026-12-05）

本目录用于接收你从 Google Search Console（以下简称 GSC）手动导出的 CSV。仓库不会访问 GSC、不会操作浏览器、不会读取 Cookie；分析只基于你放进本目录的文件。

- 属性：`https://shikakucheck.com/`
- 导出时间窗：**最近 28 天** + **前 28 天**
- 分析脚本：[scripts/gsc-analyze.py](../../../../scripts/gsc-analyze.py)
- 报告输出：[docs/audit/GSC_ANALYSIS_2026-12-05.md](../../GSC_ANALYSIS_2026-12-05.md)

> 说明：导出文件可能包含站点运营数据，**不要提交到 git**。本 README 与脚本可以入库；CSV 只留在本机。

---

## 1. 进入 Performance（效果）报告

1. 打开 <https://search.google.com/search-console>，在左上角资源选择器中选择 `https://shikakucheck.com/`。
2. 左侧菜单点击 **“效果 / Performance”**（旧版叫“搜索效果 / Search results”）。
3. 顶部 **“搜索类型 / Search type”** 选择 **“网页 / Web”**。
4. **不要加任何国家、设备、页面过滤器**。维度导出要的是全站口径；过滤后导出会漏数。

## 2. 导出两个时间窗

GSC 的日期控件在页面右上角。

### 2.1 最近 28 天（主文件）

1. 点击日期控件，选择预设 **“过去 28 天 / Last 28 days”**。
2. 确认图表上方显示的日期范围，记下来（写进你本地的备注即可，不要求写进 CSV）。
3. 后续四个维度都使用这个时间窗导出，文件名用**主文件名**（见第 4 节）。

### 2.2 前 28 天（对比文件）

1. 再次点击日期控件，选择 **“自定义 / Custom”**。
2. 选择紧邻主时间窗之前的 28 天。例如主时间窗是 `11/08–12/05`，前 28 天就选 `10/11–11/07`；以 GSC 实际显示的日期为准。
3. 四个维度同样导出，文件名加 `_prev28` 后缀（见第 4 节）。
4. 如果时间不够，至少导出 `gsc_queries_prev28.csv` 与 `gsc_pages_prev28.csv`；其余维度可缺省。

> 两个时间窗要**分两次导出**，不要用 GSC 的“对比”视图代替；对比视图导出的列结构不稳定，脚本按两个独立文件处理。

## 3. 按维度导出四张表

在 Performance 页面中部，依次点击下列标签页，确认表格已经切换到该维度，再点右上角的 **“导出 / Export”** → **“CSV”**。

| 维度      | 标签页（中/日/英）         | 说明                                         |
| --------- | -------------------------- | -------------------------------------------- |
| 查询      | 查询 / クエリ / Queries    | 按查询词聚合。默认按点击排序即可，脚本会重算 |
| 页面      | 页面 / ページ / Pages      | 按落地页聚合                                 |
| 国家/地区 | 国家/地区 / 国 / Countries | 全站国家分布                                 |
| 设备      | 设备 / デバイス / Devices  | 桌面、移动、平板                             |

注意：

- 每个标签页只导出**当前标签页**的数据；不要导出“全部”或“图表”。
- GSC 导出的文件名通常是 `Queries.csv`、`Pages.csv` 之类，下载后**重命名**为第 4 节的规范名。
- 如果一次导出得到的是 zip，解压后取其中的 CSV。

## 4. 文件命名与放置路径

把重命名后的文件全部放到本目录：

```
docs/audit/gsc-data/2026-12-05/
```

| 内容    | 最近 28 天（主文件） | 前 28 天（可选但建议）   |
| ------- | -------------------- | ------------------------ |
| Query   | `gsc_queries.csv`    | `gsc_queries_prev28.csv` |
| Page    | `gsc_pages.csv`      | `gsc_pages_prev28.csv`   |
| Country | `gsc_country.csv`    | `gsc_country_prev28.csv` |
| Device  | `gsc_device.csv`     | `gsc_device_prev28.csv`  |
| 收录    | `gsc_index.csv`      | —                        |

可选溯源文件（不参与内容分析，只用于在报告里记录实际日期范围和各维度合计）：

| 内容   | 文件名            |
| ------ | ----------------- |
| 过滤器 | `gsc_filters.csv` |
| 图表   | `gsc_chart.csv`   |

最少可用集合：`gsc_queries.csv` + `gsc_pages.csv` + `gsc_index.csv`。缺少任意文件时脚本仍会运行，并在报告里写明缺哪个。

## 5. 收录（Indexing）报告

1. 左侧菜单 **“索引 / Indexing”** → **“页面 / Pages”**。
2. 顶部切到 **“未编入索引 / Not indexed”**。
3. 查看表格中的“原因 / Reason”列，例如：
   - `Crawled - currently not indexed`
   - `Discovered - currently not indexed`
   - `Duplicate, Google chose different canonical than user`
   - `Alternate page with proper canonical tag`
   - `Excluded by ‘noindex’ tag`
   - 日文：`クロール済み - インデックス未登録`、`検出 - インデックス未登録` 等
4. 点击表格右上角的导出按钮，导出 CSV；如果该视图没有导出按钮，就把表格里的“网址 / 状态 / 原因”三列复制到表格软件，另存为 `gsc_index.csv`。
5. 只导出“未编入索引”即可；已收录页面不需要放进这个文件。

## 6. 必须保留的列

脚本兼容中文、日文、英文列名，也兼容 UTF-8 BOM 和 CP932。**不要手动翻译或重命名列**，保持 GSC 原样即可。

### 6.1 四个 Performance 维度文件

必须保留（中/日/英任一即可）：

| 含义     | 中文示例                       | 日文示例                        | 英文示例                        |
| -------- | ------------------------------ | ------------------------------- | ------------------------------- |
| 维度     | 查询 / 页面 / 国家/地区 / 设备 | クエリ / ページ / 国 / デバイス | Query / Page / Country / Device |
| 点击     | 点击次数                       | クリック数                      | Clicks                          |
| 展示     | 展示 / 展示次数                | 表示回数                        | Impressions                     |
| CTR      | 点击率                         | CTR / クリック率                | CTR                             |
| 平均排名 | 排名 / 平均排名                | 平均掲載順位                    | Average position                |

脚本也识别 GSC 中文实际导出表头：`热门查询`、`排名靠前的网页`、`展示`、`排名`。

可以缺省的列：

- `日期 / 日期范围`、`搜索类型`、`国家`、`设备`：脚本不使用；保留也不影响。
- `CTR` 缺失时，脚本用“点击 ÷ 展示”重算；`平均排名` 缺失时显示 `—`。
- 但**点击和展示必须保留**，否则无法排序和计算机会词。

### 6.2 收录文件 `gsc_index.csv`

必须至少保留：

| 含义 | 中文示例    | 日文示例     | 英文示例   |
| ---- | ----------- | ------------ | ---------- |
| 网址 | 网页 / 网址 | ページ / URL | Page / URL |
| 状态 | 状态        | ステータス   | Status     |
| 原因 | 原因 / 理由 | 理由         | Reason     |

只缺“状态”或只缺“原因”时仍可运行，但报告只能做部分分类。

## 7. 运行分析

在仓库根目录执行：

```bash
python scripts/gsc-analyze.py
```

脚本会读取本目录的 CSV，生成：

```
docs/audit/GSC_ANALYSIS_2026-12-05.md
```

可选参数：

```bash
# 换数据目录 / 输出文件（用于自检或补跑）
python scripts/gsc-analyze.py --data-dir <目录> --out <文件.md>

# 调整 Top 表条数（默认 25）
python scripts/gsc-analyze.py --top 50
```

脚本行为：

- 全部在本地运行，不访问网络、不使用凭据。
- 缺少某个 CSV 时不会中断，会在报告“数据文件状态”一节标注“缺失”，并跳过对应分析。
- 每次运行覆盖 `GSC_ANALYSIS_2026-12-05.md`，不修改 `GSC_CONTENT_PRIORITY_2026-12-05.md` 的 provisional 结论。
- 报告中所有数字都来自 CSV；没有数据的部分显示 `—` 或明确写“缺失”，不会补数。

## 8. 导出后自查清单

- [ ] `gsc_queries.csv`、`gsc_pages.csv`、`gsc_country.csv`、`gsc_device.csv` 都在本目录。
- [ ] 四个主文件的时间窗一致（最近 28 天）。
- [ ] 可选：`*_prev28.csv` 四个对比文件时间窗一致（前 28 天）。
- [ ] `gsc_index.csv` 来自 Indexing → Pages → 未编入索引。
- [ ] 文件用 UTF-8 保存，保留了原始列名。
- [ ] 没有把 CSV 提交到 git。
- [ ] 运行 `python scripts/gsc-analyze.py` 后，报告里的行数与 Top 表非空。
