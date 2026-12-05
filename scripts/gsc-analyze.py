#!/usr/bin/env python3
"""Generate a Google Search Console analysis report from manually exported CSVs.

Input files under --data-dir (all optional, missing ones degrade gracefully):

    gsc_queries.csv   query, clicks, impressions, ctr, position
    gsc_pages.csv     page, clicks, impressions, ctr, position
    gsc_country.csv   country, clicks, impressions, ctr, position
    gsc_device.csv    device, clicks, impressions, ctr, position
    gsc_index.csv     page / URL, indexing_state, reason

Optional previous-28-day copies (for a simple window comparison):

    gsc_queries_prev28.csv, gsc_pages_prev28.csv,
    gsc_country_prev28.csv, gsc_device_prev28.csv

The script never accesses the network, a browser, or Google credentials, and it
never invents numbers. Every metric in the report is aggregated from the CSV
files. Missing files or columns are reported explicitly.

Usage:
    python scripts/gsc-analyze.py
    python scripts/gsc-analyze.py --data-dir <dir> --out <report.md>
"""

from __future__ import annotations

import argparse
import csv
import io
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA_DIR = ROOT / "docs" / "audit" / "gsc-data" / "2026-12-05"
DEFAULT_OUT = ROOT / "docs" / "audit" / "GSC_ANALYSIS_2026-12-05.md"
REPORT_DATE = "2026-12-05"

FILES = {
    "queries": "gsc_queries.csv",
    "pages": "gsc_pages.csv",
    "country": "gsc_country.csv",
    "device": "gsc_device.csv",
    "index": "gsc_index.csv",
}
PREV_FILES = {
    "queries": "gsc_queries_prev28.csv",
    "pages": "gsc_pages_prev28.csv",
    "country": "gsc_country_prev28.csv",
    "device": "gsc_device_prev28.csv",
}

# The 22 launched qualifications, mirrored from
# packages/schema/src/qualification-manifest.ts.
QUALIFICATIONS: list[tuple[str, str, list[str]]] = [
    ("takken", "宅地建物取引士", ["宅建"]),
    ("gyoseishoshi", "行政書士", []),
    ("it-passport", "ITパスポート", ["ITパス"]),
    ("fundamental-it-engineer", "基本情報技術者", ["FE"]),
    ("bookkeeping", "日商簿記", ["簿記"]),
    ("fp", "FP技能検定", ["FP", "ファイナンシャル・プランニング技能検定"]),
    (
        "kashikin-shuninsha",
        "貸金業務取扱主任者",
        ["貸金主任者", "貸金業務取扱主任者資格試験"],
    ),
    (
        "chintai-kanrishi",
        "賃貸不動産経営管理士",
        ["賃貸不動産経営管理士試験", "賃貸経営管理士"],
    ),
    ("kanri-gyomu-shuninsha", "管理業務主任者", ["管理業務主任者試験"]),
    ("mansion-kanrishi", "マンション管理士", ["マンション管理士試験"]),
    ("kaigo-fukushishi", "介護福祉士", ["介護福祉士国家試験"]),
    (
        "information-security-management",
        "情報セキュリティマネジメント",
        [
            "情報セキュリティマネジメント試験",
            "情報セキュリティマネジメント試験（SG）",
            "SG",
        ],
    ),
    ("hisho-kentei", "秘書検定", ["秘書技能検定"]),
    (
        "business-law-kentei",
        "ビジネス実務法務検定",
        ["ビジネス実務法務検定試験", "ビジ法"],
    ),
    ("tsukanshi", "通関士", ["通関士試験"]),
    (
        "information-security-specialist",
        "情報処理安全確保支援士",
        ["情報処理安全確保支援士試験", "登録セキスペ", "セキスぺ", "SC"],
    ),
    (
        "electrician-second",
        "第二種電気工事士",
        ["第二種電気工事士試験", "電工二種", "電工2種"],
    ),
    (
        "health-supervisor-first",
        "第一種衛生管理者",
        ["第一種衛生管理者試験", "一種衛生管理者", "衛生管理者"],
    ),
    (
        "kikenbutsu-otsu-4",
        "危険物取扱者（乙種第4類）",
        ["危険物取扱者試験 乙種第4類", "危険物乙4", "乙種第4類"],
    ),
    ("doboku-2", "2級土木施工管理技士", ["2級土木施工管理技術検定", "土木2級", "2級土木"]),
    (
        "kenchiku-2",
        "2級建築施工管理技士",
        ["2級建築施工管理技術検定", "建築2級", "2級建築"],
    ),
    ("hoikushi", "保育士", ["保育士試験", "保育士資格"]),
]
SLUGS = {slug for slug, _official, _aliases in QUALIFICATIONS}

COLUMN_ALIASES: dict[str, tuple[str, ...]] = {
    "query": (
        "query",
        "queries",
        "top queries",
        "top query",
        "クエリ",
        "上位のクエリ",
        "検索キーワード",
        "查询",
        "查詢",
        "热门查询",
        "热门查询字词",
        "热门查询内容",
        "搜尋查詢",
    ),
    "page": (
        "page",
        "pages",
        "top pages",
        "top page",
        "ページ",
        "上位のページ",
        "网页",
        "網頁",
        "页面",
        "頁面",
        "网址",
        "網址",
        "网页url",
        "页面url",
        "url",
        "urls",
    ),
    "country": (
        "country",
        "countries",
        "top countries",
        "国",
        "国/地域",
        "上位の国",
        "国家",
        "国家/地区",
        "國家/地區",
        "国家地区",
    ),
    "device": (
        "device",
        "devices",
        "デバイス",
        "设备",
        "设备类型",
        "設備",
        "裝置",
        "裝置類型",
    ),
    "clicks": (
        "clicks",
        "click",
        "クリック数",
        "クリック",
        "点击次数",
        "點擊次數",
        "点击",
        "點擊",
    ),
    "impressions": (
        "impressions",
        "impression",
        "表示回数",
        "展示次数",
        "曝光次数",
        "顯示次數",
        "曝光",
    ),
    "ctr": (
        "ctr",
        "click through rate",
        "click-through rate",
        "クリック率",
        "点击率",
        "點擊率",
    ),
    "position": (
        "position",
        "average position",
        "avg position",
        "平均掲載順位",
        "掲載順位",
        "平均排名",
        "排名",
        "平均位置",
    ),
    "indexing_state": (
        "indexing_state",
        "indexing state",
        "indexing status",
        "status",
        "state",
        "インデックス登録",
        "インデックス登録状況",
        "登録状況",
        "登録ステータス",
        "ステータス",
        "状态",
        "狀態",
        "索引状态",
        "索引狀態",
    ),
    "reason": ("reason", "reasons", "理由", "原因", "未收录原因", "未收錄原因"),
}

REQUIRED_COLUMNS = {
    "queries": ["query", "clicks", "impressions", "ctr", "position"],
    "pages": ["page", "clicks", "impressions", "ctr", "position"],
    "country": ["country", "clicks", "impressions", "ctr", "position"],
    "device": ["device", "clicks", "impressions", "ctr", "position"],
    "index": ["page", "indexing_state", "reason"],
}


# ---------------------------------------------------------------- text parsing


def header_key(value: str) -> str:
    """Normalize a CSV header for alias lookup (case/space/underscore/BOM)."""
    text = unicodedata.normalize("NFKC", value or "")
    text = text.replace("\ufeff", "").strip().strip('"')
    text = text.lower()
    text = re.sub(r"[\s\u3000_]+", "", text)
    return text.rstrip(":")


_ALIAS_INDEX: dict[str, str] = {}
for _canonical, _aliases in COLUMN_ALIASES.items():
    for _alias in _aliases:
        _ALIAS_INDEX[header_key(_alias)] = _canonical


def map_columns(fieldnames: list[str] | None) -> dict[str, str]:
    """Map raw CSV headers to canonical column names."""
    mapping: dict[str, str] = {}
    for raw in fieldnames or []:
        canonical = _ALIAS_INDEX.get(header_key(raw))
        if canonical:
            mapping[raw] = canonical
    return mapping


def read_csv(path: Path) -> tuple[list[dict[str, str]], set[str]]:
    """Read a GSC CSV, tolerating BOM, CP932, and a leading title row."""
    raw = path.read_bytes()
    text = None
    for encoding in ("utf-8-sig", "utf-8", "cp932"):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        raise ValueError("无法按 UTF-8 / CP932 解码")

    lines = text.splitlines()
    for start in range(min(4, len(lines))):
        header = next(csv.reader([lines[start]]), [])
        mapping = map_columns(header)
        if len(set(mapping.values())) < 2:
            continue
        reader = csv.DictReader(io.StringIO("\n".join(lines[start:])))
        rows: list[dict[str, str]] = []
        for raw_row in reader:
            row: dict[str, str] = {}
            for name, value in raw_row.items():
                if name is None:
                    continue
                canonical = mapping.get(name)
                if canonical and value is not None:
                    cleaned = value.strip()
                    if cleaned:
                        row[canonical] = cleaned
            if any(row.values()):
                rows.append(row)
        return rows, set(mapping.values())

    # Unrecognized headers: return raw rows so the status table can still count them.
    reader = csv.DictReader(io.StringIO(text))
    rows = [
        {
            str(key): (value or "").strip()
            for key, value in raw_row.items()
            if key is not None
        }
        for raw_row in reader
    ]
    return rows, set()


def num(value: str | None) -> float | None:
    """Parse GSC numbers: thousands separators, percent signs, dashes."""
    if value is None:
        return None
    text = unicodedata.normalize("NFKC", str(value)).strip()
    text = text.replace("\u00a0", "").replace(" ", "").replace(",", "")
    if not text or text in {"-", "—", "–", "n/a", "N/A"}:
        return None
    is_percent = text.endswith("%")
    if is_percent:
        text = text[:-1]
    try:
        parsed = float(text)
    except ValueError:
        return None
    return parsed / 100 if is_percent else parsed


def normalize_query(value: str) -> str:
    """NFKC + lowercase + remove all spaces, per the mapping rules."""
    text = unicodedata.normalize("NFKC", value or "")
    text = text.lower()
    return re.sub(r"[\s\u3000]+", "", text)


def fmt_int(value: float | None) -> str:
    if value is None:
        return "—"
    return f"{int(round(value)):,}"


def fmt_pct(value: float | None) -> str:
    if value is None:
        return "—"
    return f"{value * 100:.2f}%"


def fmt_pos(value: float | None) -> str:
    if value is None:
        return "—"
    return f"{value:.1f}"


def cell(value: Any) -> str:
    text = str(value if value is not None else "—")
    text = text.replace("|", "\\|").replace("\n", " ").strip()
    return text or "—"


def md_table(headers: list[str], rows: list[list[Any]]) -> str:
    out = [
        "| " + " | ".join(headers) + " |",
        "| " + " | ".join("---" for _ in headers) + " |",
    ]
    for row in rows:
        out.append("| " + " | ".join(cell(value) for value in row) + " |")
    return "\n".join(out)


# ---------------------------------------------------------------- aggregation


@dataclass
class Totals:
    clicks: float = 0.0
    impressions: float = 0.0
    pos_weighted: float = 0.0
    pos_weight: float = 0.0
    rows: int = 0

    def add(self, row: dict[str, str]) -> None:
        clicks = num(row.get("clicks")) or 0.0
        impressions = num(row.get("impressions")) or 0.0
        position = num(row.get("position"))
        self.clicks += clicks
        self.impressions += impressions
        self.rows += 1
        if position is not None:
            weight = impressions if impressions > 0 else 1.0
            self.pos_weighted += position * weight
            self.pos_weight += weight

    @property
    def ctr(self) -> float | None:
        if self.impressions <= 0:
            return None
        return self.clicks / self.impressions

    @property
    def position(self) -> float | None:
        if self.pos_weight <= 0:
            return None
        return self.pos_weighted / self.pos_weight


def aggregate(rows: list[dict[str, str]], key_column: str) -> dict[str, Totals]:
    buckets: dict[str, Totals] = {}
    for row in rows:
        key = (row.get(key_column) or "").strip()
        if not key:
            continue
        buckets.setdefault(key, Totals()).add(row)
    return buckets


def sorted_buckets(
    buckets: dict[str, Totals], limit: int | None = None
) -> list[tuple[str, Totals]]:
    items = sorted(
        buckets.items(),
        key=lambda item: (-item[1].impressions, -item[1].clicks, item[0]),
    )
    return items[:limit] if limit else items


# ---------------------------------------------------------------- URL / mapping


EXACT_MATCHES: dict[str, tuple[str, str]] = {}
PARTIAL_MATCHES: list[tuple[str, str]] = []
for _slug, _official, _aliases in QUALIFICATIONS:
    for _name in [_official, *_aliases]:
        _key = normalize_query(_name)
        if not _key:
            continue
        _type = "official_name" if _name == _official else "alias"
        EXACT_MATCHES.setdefault(_key, (_slug, _type))
        PARTIAL_MATCHES.append((_key, _slug))
PARTIAL_MATCHES.sort(key=lambda item: len(item[0]), reverse=True)


def slug_from_url(value: str) -> str | None:
    if not value:
        return None
    path = urlparse(value).path if "://" in value else value
    match = re.match(r"^/shikaku/([a-z0-9-]+)(?:/|$)", path)
    if match and match.group(1) in SLUGS:
        return match.group(1)
    return None


def match_query(query: str, page: str = "") -> tuple[str | None, str]:
    """Apply the documented rules: url_exact > official_name > alias > partial."""
    slug = slug_from_url(page)
    if slug:
        return slug, "url_exact"
    key = normalize_query(query)
    if not key:
        return None, "unmatched"
    exact = EXACT_MATCHES.get(key)
    if exact:
        return exact
    for part, part_slug in PARTIAL_MATCHES:
        if part and part in key:
            return part_slug, "partial"
    return None, "unmatched"


# ---------------------------------------------------------------- data loading


def load_dir(data_dir: Path, files: dict[str, str]) -> dict[str, dict[str, Any]]:
    loaded: dict[str, dict[str, Any]] = {}
    for key, name in files.items():
        path = data_dir / name
        entry: dict[str, Any] = {
            "name": name,
            "path": path,
            "exists": path.exists(),
            "rows": [],
            "columns": set(),
            "error": None,
        }
        if path.exists():
            try:
                rows, columns = read_csv(path)
                entry["rows"] = rows
                entry["columns"] = columns
            except Exception as exc:  # noqa: BLE001 - report, never crash the run
                entry["error"] = str(exc)
        loaded[key] = entry
    return loaded


def has_dimension(entry: dict[str, Any], column: str) -> bool:
    return bool(entry["rows"]) and column in entry["columns"]


# ---------------------------------------------------------------- report pieces


def status_section(loaded: dict[str, dict[str, Any]]) -> tuple[str, list[str]]:
    rows: list[list[Any]] = []
    warnings: list[str] = []
    for key, name in FILES.items():
        entry = loaded[key]
        if not entry["exists"]:
            rows.append([name, "缺失", "0", "—", "未找到文件"])
            warnings.append(f"{name} 缺失")
            continue
        if entry["error"]:
            rows.append([name, "读取失败", "0", "—", entry["error"]])
            warnings.append(f"{name} 读取失败：{entry['error']}")
            continue
        columns = entry["columns"]
        missing = [column for column in REQUIRED_COLUMNS[key] if column not in columns]
        note = "缺少列：" + "、".join(missing) if missing else "OK"
        if missing:
            warnings.append(f"{name} 缺少列：{', '.join(missing)}")
        rows.append(
            [
                name,
                "已读取",
                f"{len(entry['rows']):,}",
                ", ".join(sorted(columns)) or "未识别",
                note,
            ]
        )
    return md_table(["文件", "状态", "行数", "识别到的列", "备注"], rows), warnings


def top_queries_section(
    entry: dict[str, Any], top_n: int
) -> tuple[str, dict[str, Totals]]:
    if not entry["exists"]:
        return "`gsc_queries.csv` 缺失，跳过 Top 查询。", {}
    if entry["error"]:
        return f"`gsc_queries.csv` 读取失败：{entry['error']}", {}
    if "query" not in entry["columns"]:
        return "`gsc_queries.csv` 未识别到 query 列，跳过 Top 查询。", {}
    buckets = aggregate(entry["rows"], "query")
    items = sorted_buckets(buckets, top_n)
    rows = [
        [
            index,
            query,
            fmt_int(totals.clicks),
            fmt_int(totals.impressions),
            fmt_pct(totals.ctr),
            fmt_pos(totals.position),
        ]
        for index, (query, totals) in enumerate(items, 1)
    ]
    if not rows:
        return "`gsc_queries.csv` 没有可用数据行。", buckets
    return md_table(
        ["#", "查询", "点击", "展示", "CTR", "平均排名"], rows
    ), buckets


def pages_source(loaded: dict[str, dict[str, Any]]) -> tuple[list[dict[str, str]], str]:
    if has_dimension(loaded["pages"], "page"):
        return loaded["pages"]["rows"], "gsc_pages.csv"
    queries = loaded["queries"]
    if "page" in queries["columns"]:
        return queries["rows"], "gsc_queries.csv（含 page 列，降级推导）"
    return [], ""


def top_pages_section(
    loaded: dict[str, dict[str, Any]], top_n: int
) -> str:
    if not loaded["pages"]["exists"] and not has_dimension(loaded["queries"], "page"):
        return "`gsc_pages.csv` 缺失，且 `gsc_queries.csv` 没有 page 列，跳过 Top 页面。"
    rows_in, source = pages_source(loaded)
    if not rows_in:
        return "没有可用的页面维度数据。"
    buckets = aggregate(rows_in, "page")
    items = sorted_buckets(buckets, top_n)
    rows = [
        [
            index,
            page,
            fmt_int(totals.clicks),
            fmt_int(totals.impressions),
            fmt_pct(totals.ctr),
            fmt_pos(totals.position),
        ]
        for index, (page, totals) in enumerate(items, 1)
    ]
    if not rows:
        return f"数据源 `{source}` 没有可用数据行。"
    return f"数据源：`{source}`\n\n" + md_table(
        ["#", "页面", "点击", "展示", "CTR", "平均排名"], rows
    )


def opportunities_section(
    buckets: dict[str, Totals], query_rows: list[dict[str, str]], limit: int = 20
) -> tuple[str, list[tuple[str, Totals, str | None, str]]]:
    samples: dict[str, str] = {}
    for row in query_rows:
        query = (row.get("query") or "").strip()
        if query and query not in samples:
            samples[query] = row.get("page", "")
    opportunities: list[tuple[str, Totals, str | None, str]] = []
    for query, totals in buckets.items():
        if totals.impressions > 0 and totals.clicks == 0:
            slug, match_type = match_query(query, samples.get(query, ""))
            opportunities.append((query, totals, slug, match_type))
    opportunities.sort(key=lambda item: (-item[1].impressions, item[0]))
    if not opportunities:
        return (
            "没有“展示 > 0 且点击 = 0”的查询（或查询数据缺失）。",
            opportunities,
        )
    rows = [
        [
            index,
            query,
            fmt_int(totals.impressions),
            fmt_pos(totals.position),
            slug or "unmatched",
            match_type,
        ]
        for index, (query, totals, slug, match_type) in enumerate(
            opportunities[:limit], 1
        )
    ]
    table = md_table(
        ["#", "查询", "展示", "平均排名", "映射资格", "匹配方式"], rows
    )
    return (
        f"筛选条件：展示 > 0 且点击 = 0，共 {len(opportunities)} 个；下表最多显示 {limit} 个。\n\n"
        + table,
        opportunities,
    )


def mapping_section(
    query_rows: list[dict[str, str]], columns: set[str]
) -> tuple[str, dict[str, dict[str, Any]], list[tuple[str, Totals]]]:
    stats: dict[str, dict[str, Any]] = {
        slug: {"totals": Totals(), "rows": 0, "top": None}
        for slug in SLUGS
    }
    unmatched: dict[str, Totals] = defaultdict(Totals)
    if not query_rows or "query" not in columns:
        table_rows = [
            [index, slug, official, 0, "—", "—", "—", "—", "—"]
            for index, (slug, official, _aliases) in enumerate(QUALIFICATIONS, 1)
        ]
        return (
            "缺少可用的 query 数据，22 个资格全部显示为空；没有补数。\n\n"
            + md_table(
                [
                    "#",
                    "slug",
                    "官方名",
                    "匹配行数",
                    "展示",
                    "点击",
                    "CTR",
                    "平均排名",
                    "Top 查询",
                ],
                table_rows,
            ),
            stats,
            [],
        )

    for row in query_rows:
        query = (row.get("query") or "").strip()
        page = row.get("page", "")
        slug, _match_type = match_query(query, page)
        if slug:
            stat = stats[slug]
            stat["totals"].add(row)
            stat["rows"] += 1
            label = query or page
            impressions = num(row.get("impressions")) or 0.0
            if stat["top"] is None or impressions > stat["top"][1]:
                stat["top"] = (label, impressions)
        else:
            unmatched[label_key(query, page)].add(row)

    table_rows = []
    for index, (slug, official, _aliases) in enumerate(QUALIFICATIONS, 1):
        stat = stats[slug]
        totals = stat["totals"]
        table_rows.append(
            [
                index,
                slug,
                official,
                stat["rows"],
                fmt_int(totals.impressions),
                fmt_int(totals.clicks),
                fmt_pct(totals.ctr),
                fmt_pos(totals.position),
                stat["top"][0] if stat["top"] else "—",
            ]
        )
    unmatched_items = sorted(
        unmatched.items(), key=lambda item: -item[1].impressions
    )
    unmatched_rows = [
        [
            label,
            fmt_int(totals.impressions),
            fmt_int(totals.clicks),
            fmt_pos(totals.position),
        ]
        for label, totals in unmatched_items[:10]
    ]
    unmatched_text = "无未匹配查询。"
    if unmatched_rows:
        unmatched_text = (
            f"未匹配查询共 {len(unmatched_items)} 个（下表最多显示 10 个）；"
            "不强行归类，保留为 other。\n\n"
            + md_table(["查询", "展示", "点击", "平均排名"], unmatched_rows)
        )
    return (
        "匹配规则：`page` 命中 `/shikaku/{slug}/` 记为 `url_exact`；查询词归一化后等于官方名 / 别名记为 `official_name` / `alias`；包含官方名或别名记为 `partial`；其余为 `unmatched`。\n\n"
        + md_table(
            [
                "#",
                "slug",
                "官方名",
                "匹配行数",
                "展示",
                "点击",
                "CTR",
                "平均排名",
                "Top 查询",
            ],
            table_rows,
        )
        + "\n\n### 未匹配查询（other）\n\n"
        + unmatched_text,
        stats,
        unmatched_items,
    )


def label_key(query: str, page: str) -> str:
    return query or page or "（空）"


def country_section(loaded: dict[str, dict[str, Any]]) -> str:
    entry = loaded["country"]
    if not entry["exists"]:
        return "`gsc_country.csv` 缺失，跳过国家/地区分析。"
    if entry["error"]:
        return f"`gsc_country.csv` 读取失败：{entry['error']}"
    if "country" not in entry["columns"]:
        return "`gsc_country.csv` 未识别到 country 列，跳过国家/地区分析。"
    buckets = aggregate(entry["rows"], "country")
    items = sorted_buckets(buckets, 10)
    if not items:
        return "`gsc_country.csv` 没有可用数据行。"
    rows = [
        [
            index,
            country,
            fmt_int(totals.clicks),
            fmt_int(totals.impressions),
            fmt_pct(totals.ctr),
            fmt_pos(totals.position),
        ]
        for index, (country, totals) in enumerate(items, 1)
    ]
    return md_table(
        ["#", "国家/地区", "点击", "展示", "CTR", "平均排名"], rows
    )


def device_section(loaded: dict[str, dict[str, Any]]) -> str:
    entry = loaded["device"]
    if not entry["exists"]:
        return "`gsc_device.csv` 缺失，跳过设备分析。"
    if entry["error"]:
        return f"`gsc_device.csv` 读取失败：{entry['error']}"
    if "device" not in entry["columns"]:
        return "`gsc_device.csv` 未识别到 device 列，跳过设备分析。"
    buckets = aggregate(entry["rows"], "device")
    items = sorted_buckets(buckets)
    if not items:
        return "`gsc_device.csv` 没有可用数据行。"
    rows = [
        [
            device,
            fmt_int(totals.clicks),
            fmt_int(totals.impressions),
            fmt_pct(totals.ctr),
            fmt_pos(totals.position),
        ]
        for device, totals in items
    ]
    return md_table(["设备", "点击", "展示", "CTR", "平均排名"], rows)


def index_section(
    entry: dict[str, dict[str, Any]]
) -> tuple[str, list[tuple[str, int]], bool]:
    if not entry["exists"]:
        return "`gsc_index.csv` 缺失，跳过收录分析。", [], True
    if entry["error"]:
        return f"`gsc_index.csv` 读取失败：{entry['error']}", [], True
    if not entry["rows"]:
        return "`gsc_index.csv` 没有数据行。", [], False
    columns = entry["columns"]
    rows = entry["rows"]
    if "reason" in columns:
        values = [
            (row.get("reason") or row.get("indexing_state") or "（空）")
            for row in rows
        ]
        label = "原因"
    elif "indexing_state" in columns:
        values = [(row.get("indexing_state") or "（空）") for row in rows]
        label = "状态"
    else:
        return (
            f"`gsc_index.csv` 已读取 {len(rows):,} 行，但未识别到“状态/原因”列，无法分类。",
            [],
            True,
        )
    counts = Counter(values)
    summary = [
        [index, reason, f"{count:,}"]
        for index, (reason, count) in enumerate(
            sorted(counts.items(), key=lambda item: -item[1]), 1
        )
    ]
    text = md_table([label, "数量"], [[reason, count] for _, reason, count in summary])
    if "page" in columns:
        prefix_counts: Counter[str] = Counter()
        for row in rows:
            page = row.get("page", "")
            path = urlparse(page).path if "://" in page else page
            for prefix in ("/shikaku/", "/guide/", "/compare/"):
                if path.startswith(prefix):
                    prefix_counts[prefix] += 1
        if prefix_counts:
            prefix_rows = [
                [prefix, f"{count:,}"]
                for prefix, count in sorted(
                    prefix_counts.items(), key=lambda item: -item[1]
                )
            ]
            text += "\n\n重点路径分布：\n\n" + md_table(["路径前缀", "数量"], prefix_rows)
    return text, list(counts.items()), False


def window_section(loaded: dict[str, dict[str, Any]], prev: dict[str, dict[str, Any]]) -> str:
    current = loaded["queries"]
    previous = prev["queries"]
    if not previous["exists"]:
        return "未提供 `gsc_queries_prev28.csv`，本次不做前后 28 天对比。"
    if previous["error"]:
        return f"`gsc_queries_prev28.csv` 读取失败：{previous['error']}"
    if "query" not in current["columns"] or "query" not in previous["columns"]:
        return "当前或前 28 天查询文件缺少 query 列，无法对比。"
    current_buckets = aggregate(current["rows"], "query")
    previous_buckets = aggregate(previous["rows"], "query")
    current_total = Totals()
    for row in current["rows"]:
        current_total.add(row)
    previous_total = Totals()
    for row in previous["rows"]:
        previous_total.add(row)
    header = (
        f"- 当前 28 天：点击 {fmt_int(current_total.clicks)}，展示 {fmt_int(current_total.impressions)}，CTR {fmt_pct(current_total.ctr)}\n"
        f"- 前 28 天：点击 {fmt_int(previous_total.clicks)}，展示 {fmt_int(previous_total.impressions)}，CTR {fmt_pct(previous_total.ctr)}"
    )
    changes = []
    for query in set(current_buckets) | set(previous_buckets):
        current_item = current_buckets.get(query, Totals())
        previous_item = previous_buckets.get(query, Totals())
        changes.append(
            (
                query,
                current_item,
                previous_item,
                current_item.impressions - previous_item.impressions,
            )
        )
    changes.sort(key=lambda item: -abs(item[3]))
    rows = [
        [
            query,
            fmt_int(current_item.impressions),
            fmt_int(previous_item.impressions),
            f"{delta:+,.0f}" if delta else "0",
            fmt_int(current_item.clicks),
            fmt_int(previous_item.clicks),
            f"{current_item.clicks - previous_item.clicks:+,.0f}"
            if current_item.clicks != previous_item.clicks
            else "0",
        ]
        for query, current_item, previous_item, delta in changes[:10]
        if current_item.impressions or previous_item.impressions
    ]
    table = md_table(
        [
            "查询",
            "当前展示",
            "前 28 天展示",
            "展示变化",
            "当前点击",
            "前 28 天点击",
            "点击变化",
        ],
        rows,
    )
    return header + "\n\n按展示变化绝对值排序（最多 10 行）：\n\n" + table


def build_suggestions(ctx: dict[str, Any]) -> list[str]:
    suggestions: list[str] = []

    if ctx["index_missing"]:
        suggestions.append(
            "缺少 `gsc_index.csv`（或缺少状态/原因列）：本次无法判断收录问题。先按 README 导出 Indexing → Pages（未编入索引），再决定是否扩张内容。"
        )
    elif not ctx["index_rows"]:
        suggestions.append(
            "`gsc_index.csv` 没有数据行：本次无法判断收录风险，请重新导出“未编入索引”表。"
        )
    elif ctx["index_reasons"]:
        top_reasons = "、".join(
            f"{reason}（{count}）" for reason, count in ctx["index_reasons"][:3]
        )
        suggestions.append(
            f"先修收录：`gsc_index.csv` 共 {ctx['index_rows']:,} 行，原因 Top3 为 {top_reasons}；优先处理 `/shikaku/`、`/guide/`、`/compare/` 下的 URL，再谈新增页面。"
        )
    else:
        suggestions.append(
            "`gsc_index.csv` 已读取，但无法按状态/原因分类；按 README 的列名重新导出后再给收录建议。"
        )

    if ctx["opportunities"]:
        picks = ctx["opportunities"][:3]
        text = "、".join(
            f"`{query}`（展示 {fmt_int(totals.impressions)}，排名 {fmt_pos(totals.position)}）"
            for query, totals, _slug, _match_type in picks
        )
        mapped = any(slug for _query, _totals, slug, _match_type in picks)
        tail = "；能映射到资格页的优先改标题/描述" if mapped else ""
        suggestions.append(
            f"有展示无点击：共 {len(ctx['opportunities'])} 个查询，展示最高的是 {text}。优先检查对应落地页的标题/描述与首屏答案块，并补一段直接回答该查询的问答{tail}。"
        )
    elif ctx["queries_present"]:
        suggestions.append(
            "本次没有“展示 > 0 且点击 = 0”的查询；不要为了 CTR 编造标题党或改无关页面。"
        )
    else:
        suggestions.append(
            "缺少 `gsc_queries.csv` 或缺少 query 列：无法生成机会词与资格映射，先补齐查询导出。"
        )

    if ctx["low_ctr"]:
        picks = ctx["low_ctr"][:3]
        text = "、".join(
            f"`{query}`（展示 {fmt_int(totals.impressions)}，CTR {fmt_pct(totals.ctr)}，排名 {fmt_pos(totals.position)}）"
            for query, totals in picks
        )
        suggestions.append(
            f"高展示低 CTR（展示≥30、排名≤20、CTR<1.5%）：{text}。优先改写 title/meta description，保留已验证的答案块，不做大改版。"
        )
    else:
        suggestions.append(
            "未发现展示≥30、排名≤20 且 CTR<1.5% 的查询；本次不做纯标题改写，避免没有数据支撑的改动。"
        )

    if ctx["gaps"]:
        picks = ctx["gaps"][:3]
        text = "、".join(
            f"`{slug}`（展示 {fmt_int(totals.impressions)}，平均排名 {fmt_pos(totals.position)}）"
            for slug, totals in picks
        )
        suggestions.append(
            f"资格内容缺口（展示≥100 且平均排名>20）：{text}。先补该资格的核心问答与年度页，再评估是否加比较页。"
        )
    else:
        suggestions.append(
            "22 个资格中没有“展示≥100 且平均排名>20”的明显缺口；维持现有结构，不新增薄页。"
        )

    if ctx["prev_present"]:
        suggestions.append(
            "已对比前后 28 天：只对“展示增长但点击不变”的查询做标题/首屏调整，其余维持不动；每两周复跑本脚本验证。"
        )
    else:
        suggestions.append(
            "缺少前 28 天文件（`*_prev28.csv`）：本次只做单窗口判断，不给趋势结论；补导出后再比较。"
        )

    return suggestions[:5]


# ---------------------------------------------------------------- report


def build_report(
    data_dir: Path,
    loaded: dict[str, dict[str, Any]],
    prev: dict[str, dict[str, Any]],
    top_n: int,
) -> str:
    generated_at = datetime.now(ZoneInfo("Asia/Shanghai")).strftime(
        "%Y-%m-%d %H:%M:%S %Z"
    )
    status_table, warnings = status_section(loaded)
    top_queries, query_buckets = top_queries_section(loaded["queries"], top_n)
    opportunities_text, opportunities = opportunities_section(
        query_buckets, loaded["queries"]["rows"]
    )
    mapping_text, stats, _unmatched = mapping_section(
        loaded["queries"]["rows"], loaded["queries"]["columns"]
    )
    index_text, index_reasons, index_missing = index_section(loaded["index"])

    gaps = []
    for slug, stat in stats.items():
        totals = stat["totals"]
        if (
            totals.impressions >= 100
            and totals.position is not None
            and totals.position > 20
        ):
            gaps.append((slug, totals))
    gaps.sort(key=lambda item: -item[1].impressions)

    low_ctr = []
    for query, totals in query_buckets.items():
        if (
            totals.impressions >= 30
            and totals.clicks > 0
            and totals.ctr is not None
            and totals.ctr < 0.015
            and totals.position is not None
            and totals.position <= 20
        ):
            low_ctr.append((query, totals))
    low_ctr.sort(key=lambda item: -item[1].impressions)

    suggestions = build_suggestions(
        {
            "index_missing": index_missing,
            "index_rows": len(loaded["index"]["rows"]),
            "index_reasons": index_reasons,
            "opportunities": opportunities,
            "queries_present": has_dimension(loaded["queries"], "query"),
            "low_ctr": low_ctr,
            "gaps": gaps,
            "prev_present": bool(prev["queries"]["exists"] and prev["queries"]["rows"]),
        }
    )

    warning_text = "无。" if not warnings else "\n".join(
        f"- {warning}" for warning in warnings
    )

    return f"""# GSC 数据分析（{REPORT_DATE}）

> 由 `scripts/gsc-analyze.py` 于 {generated_at} 自动生成。数据源：`{data_dir}`。
> 所有数值均由 CSV 聚合得出；缺失文件不补数。本报告不修改 `GSC_CONTENT_PRIORITY_2026-12-05.md` 的 provisional 结论。

## 0. 数据文件状态

{status_table}

缺失或异常项：

{warning_text}

## 1. Top 查询（按展示次数）

{top_queries}

## 2. Top 页面（按展示次数）

{top_pages_section(loaded, top_n)}

## 3. 有展示无点击的机会词

{opportunities_text}

## 4. 按 22 个资格映射

{mapping_text}

## 5. 国家/地区

{country_section(loaded)}

## 6. 设备

{device_section(loaded)}

## 7. 收录（gsc_index.csv）

{index_text}

## 8. 前后 28 天对比（可选）

{window_section(loaded, prev)}

## 9. 内容优先级建议（3–5 条）

{chr(10).join(f"{index}. {text}" for index, text in enumerate(suggestions, 1))}

## 10. 数据质量与限制

- 本报告只覆盖 `{data_dir}` 中实际存在的文件；缺失项已在第 0 节标注。
- CTR 用“点击 ÷ 展示”重算；平均排名按展示次数加权。
- `unmatched` 查询不会被强行归入某个资格。
- 单窗口数据不构成趋势结论；需要前后 28 天文件才能比较。
- 报告每次运行覆盖生成；provisional 结论仍需人工审核后再替换。
"""


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Aggregate manually exported GSC CSVs into a Markdown report."
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=DEFAULT_DATA_DIR,
        help="directory containing gsc_*.csv",
    )
    parser.add_argument(
        "--out", type=Path, default=DEFAULT_OUT, help="markdown report to write"
    )
    parser.add_argument("--top", type=int, default=25, help="rows in Top tables")
    args = parser.parse_args(argv)

    loaded = load_dir(args.data_dir, FILES)
    prev = load_dir(args.data_dir, PREV_FILES)
    report = build_report(args.data_dir, loaded, prev, max(1, args.top))

    try:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(report, encoding="utf-8")
    except OSError as exc:
        print(f"无法写入报告 {args.out}: {exc}", file=sys.stderr)
        return 1

    found = [
        f"{entry['name']}({len(entry['rows']):,} rows)"
        for entry in loaded.values()
        if entry["exists"] and not entry["error"]
    ]
    missing = [
        entry["name"]
        for entry in loaded.values()
        if not entry["exists"] or entry["error"]
    ]
    print(f"报告已生成：{args.out}")
    print("已读取：" + ("、".join(found) if found else "无"))
    print("缺失/异常：" + ("、".join(missing) if missing else "无"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
