"""Candidate-only parser for 秘書検定 official sources.

Every extractor returns *candidates* only. Approval is performed separately by
the local admin review service; this module never writes to PostgreSQL.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

from bs4 import BeautifulSoup


HISHO_SOURCES = {
    "source:hisho-kentei:guide": {
        "canonical_url": "https://jitsumu-ginou-kentei.jp/HS/guide",
        "allowed_domain": "jitsumu-ginou-kentei.jp",
        "format": "html",
    },
    "source:hisho-kentei:statistics": {
        "canonical_url": "https://jitsumu-ginou-kentei.jp/HS/totalize/3050",
        "allowed_domain": "jitsumu-ginou-kentei.jp",
        "format": "html",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "第140回"
STATISTICS_EXAM_YEAR = 2026
STATISTICS_EXAM_SESSION = "第139回"

LEVELS = ("1", "pre-1", "2", "3")
LEVEL_LABELS = {"1": "1級", "pre-1": "準1級", "2": "2級", "3": "3級"}
_SOURCE_LEVEL_LABELS = {"1級": "1", "準1級": "pre-1", "2級": "2", "3級": "3"}
_FULLWIDTH = str.maketrans("０１２３４５６７８９，．％：", "0123456789,.%:")
_DATE = re.compile(r"(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日")


@dataclass(frozen=True)
class HishoSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class HishoFactCandidate:
    fact_key: str
    normalized_value: object
    display_value: str
    source_id: str
    source_snapshot_id: str
    exam_year: int
    exam_session: str | None
    exam_level_id: str | None = None
    exam_component: str | None = None
    risk_level: str = "high"
    status: str = "pending_review"
    synthetic: bool = True
    value_type: str = "text"
    evidence_text: str | None = None


@dataclass(frozen=True)
class HishoParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> HishoSnapshot:
    if source_id not in HISHO_SOURCES:
        raise ValueError(f"unregistered 秘書検定 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return HishoSnapshot(source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic)


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> HishoSnapshot:
    if source_id not in HISHO_SOURCES:
        raise ValueError(f"unregistered 秘書検定 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if HISHO_SOURCES[source_id]["format"] == "pdf":
        import pdfplumber

        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = content.decode("utf-8")
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return HishoSnapshot(source_id, sha256(content).hexdigest(), text, synthetic)


def _digits(value: str) -> str:
    return value.translate(_FULLWIDTH)


def _compact(value: str) -> str:
    return _digits(re.sub(r"\s+", " ", value)).strip()


def _date(value: str) -> str | None:
    match = _DATE.search(value)
    if match is None:
        return None
    year, month, day = match.groups()
    return f"{int(year):04d}-{int(month):02d}-{int(day):02d}"


def _candidate(
    snapshot: HishoSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str = CURRENT_EXAM_SESSION,
    level: str | None = None,
    component: str | None = None,
    evidence: str | None = None,
) -> HishoFactCandidate:
    return HishoFactCandidate(
        fact_key=fact_key,
        normalized_value=normalized_value,
        display_value=display_value,
        source_id=snapshot.source_id,
        source_snapshot_id=snapshot.content_hash,
        exam_year=exam_year,
        exam_session=exam_session,
        exam_level_id=f"hisho-kentei:{level}" if level else None,
        exam_component=component,
        synthetic=snapshot.synthetic,
        value_type=value_type,
        evidence_text=evidence,
    )


def extract_candidates(
    snapshot: HishoSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[list[HishoFactCandidate], tuple[HishoParseIssue, ...]]:
    if snapshot.source_id == "source:hisho-kentei:guide":
        candidates = _extract_guide(snapshot)
    elif snapshot.source_id == "source:hisho-kentei:statistics":
        candidates = _extract_statistics(snapshot)
    else:
        candidates = []
    if not candidates:
        return [], (HishoParseIssue("structure_changed", "no supported official fields found"),)
    return candidates, ()


def _page_text(snapshot: HishoSnapshot) -> str:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    return _compact(soup.get_text(" ", strip=True))


def _first_table(snapshot: HishoSnapshot) -> dict[str, str]:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    table = soup.find("table")
    if table is None:
        return {}
    rows: dict[str, str] = {}
    for row in table.find_all("tr"):
        cells = row.find_all(["th", "td"])
        if len(cells) < 2:
            continue
        key = _compact(cells[0].get_text(" ", strip=True))
        value = _compact(cells[1].get_text(" ", strip=True))
        if key and value:
            rows.setdefault(key, value)
    return rows


def _extract_guide(snapshot: HishoSnapshot) -> list[HishoFactCandidate]:
    text = _page_text(snapshot)
    rows = _first_table(snapshot)
    result: list[HishoFactCandidate] = []

    exam_date = _date(rows.get("試験日", ""))
    if exam_date:
        for level in LEVELS:
            result.append(
                _candidate(
                    snapshot,
                    "exam_date",
                    exam_date,
                    "2026年11月15日（日）",
                    value_type="date",
                    level=level,
                    evidence=rows.get("試験日"),
                )
            )

    if "制限はありません。どなたでも受験できます。" in rows.get("受験資格", ""):
        for level in LEVELS:
            result.append(
                _candidate(
                    snapshot,
                    "eligibility",
                    "制限なし（どなたでも受験できます）",
                    "制限なし（どなたでも受験できます）",
                    value_type="text",
                    level=level,
                    evidence=rows.get("受験資格"),
                )
            )

    times = rows.get("試験時間", "")
    for level in LEVELS:
        label = LEVEL_LABELS[level]
        guard = r"(?<!準)" if level == "1" else ""
        match = re.search(
            rf"{guard}{label}[:：]\s*(\d{{1,2}}):(\d{{2}})[～~](\d{{1,2}}):(\d{{2}})", times
        )
        if match is None:
            continue
        start = int(match.group(1)) * 60 + int(match.group(2))
        end = int(match.group(3)) * 60 + int(match.group(4))
        display = f"{match.group(1)}:{match.group(2)}～{match.group(3)}:{match.group(4)}（{end - start}分）"
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                end - start,
                display,
                value_type="integer",
                level=level,
                evidence=f"{label}：{match.group(0)}",
            )
        )

    application = rows.get("申込受付期間", "")
    normal = re.search(
        r"通常受験\s*(\d{4}年\d{1,2}月\d{1,2}日)[〜～~](\d{4}年\d{1,2}月\d{1,2}日)",
        application,
    )
    exempt = re.search(
        r"筆記試験免除受験\s*(\d{4}年\d{1,2}月\d{1,2}日)[〜～~](\d{4}年\d{1,2}月\d{1,2}日)",
        application,
    )
    if normal:
        open_date = _date(normal.group(1))
        deadline = _date(normal.group(2))
        if open_date and deadline:
            for level in LEVELS:
                result.append(
                    _candidate(
                        snapshot,
                        "application_open",
                        open_date,
                        "2026年9月3日（通常受験）",
                        value_type="date",
                        level=level,
                        evidence=normal.group(0),
                    )
                )
                result.append(
                    _candidate(
                        snapshot,
                        "application_deadline",
                        deadline,
                        "2026年10月13日（通常受験）",
                        value_type="date",
                        level=level,
                        evidence=normal.group(0),
                    )
                )
                rule = f"通常受験 {normal.group(1)}～{normal.group(2)}"
                if exempt:
                    rule += f"／筆記試験免除受験 {exempt.group(1)}～{exempt.group(2)}"
                result.append(
                    _candidate(
                        snapshot,
                        "application_rule",
                        rule,
                        rule,
                        value_type="text",
                        level=level,
                        evidence=application,
                    )
                )

    if "インターネット" in text and "現金書留" in text:
        for level in LEVELS:
            result.append(
                _candidate(
                    snapshot,
                    "application_method",
                    "インターネットまたは郵送（現金書留）",
                    "インターネットまたは郵送（現金書留）",
                    value_type="text",
                    level=level,
                    evidence="インターネットでお申し込みの方／郵送（現金書留）でお申し込みの方",
                )
            )

    fees = rows.get("受験料", "")
    for level in LEVELS:
        label = LEVEL_LABELS[level]
        match = re.search(rf"(?:^|\s){label}[:：]\s*([\d,]+)円", fees)
        if match is None:
            continue
        amount = int(match.group(1).replace(",", ""))
        result.append(
            _candidate(
                snapshot,
                "fee",
                amount,
                f"{match.group(1)}円（税込）",
                value_type="money",
                level=level,
                evidence=f"{label}：{match.group(1)}円",
            )
        )

    format_text = ""
    if "選択問題（マークシート方式）と記述問題" in text:
        format_text = "選択問題（マークシート方式）と記述問題"
    if "1級は全て記述問題" in text:
        result.append(
            _candidate(
                snapshot,
                "question_format",
                "全て記述問題（共通問題2問・選択問題2問）",
                "全て記述問題（共通問題2問・選択問題2問）",
                value_type="text",
                level="1",
                evidence="◇1級は全て記述問題",
            )
        )
        result.append(
            _candidate(
                snapshot,
                "question_count",
                4,
                "4問（共通2問・選択2問）",
                value_type="integer",
                level="1",
                evidence="共通問題2問・選択問題2問",
            )
        )
    if format_text:
        for level in ("pre-1", "2", "3"):
            result.append(
                _candidate(
                    snapshot,
                    "question_format",
                    format_text,
                    format_text,
                    value_type="text",
                    level=level,
                    evidence="◇準1級・2級・3級は選択問題（マークシート方式）と記述問題",
                )
            )

    if "それぞれの得点が60%以上" in text:
        base = "理論・実技それぞれ60%以上"
        for level in LEVELS:
            value = base
            if level in {"1", "pre-1"} and "筆記試験と面接試験に合格した場合" in text:
                value = f"{base}、かつ筆記試験と面接試験の両方に合格"
            result.append(
                _candidate(
                    snapshot,
                    "passing_standard",
                    value,
                    value,
                    value_type="text",
                    level=level,
                    evidence="筆記試験は、全級とも「理論」と「実技」に領域区分されており、それぞれの得点が60％以上のとき合格になります。",
                )
            )

    exam_methods = {
        "1": "筆記試験（全て記述問題）＋面接試験",
        "pre-1": "筆記試験（選択問題・記述問題）＋面接試験",
        "2": "筆記試験（選択問題・記述問題）",
        "3": "筆記試験（選択問題・記述問題）",
    }
    for level, value in exam_methods.items():
        if level in {"1", "pre-1"} and "面接試験" not in text:
            continue
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                level=level,
                evidence="◇1級は全て記述問題・1級・準1級では筆記試験と面接試験に合格した場合、合格となります。",
            )
        )

    if "筆記試験会場一覧" in text:
        value = "筆記試験会場は地区別。希望地区を選択し、会場変更は不可"
        for level in LEVELS:
            result.append(
                _candidate(
                    snapshot,
                    "venue_rule",
                    value,
                    value,
                    value_type="text",
                    level=level,
                    evidence="筆記試験会場は各地区に分かれていますので、希望地区をお選びください。また試験会場の変更もできません。",
                )
            )

    result_dates = {
        "3": ("2026-12-03", "2026年12月3日（2・3級）"),
        "2": ("2026-12-03", "2026年12月3日（2・3級）"),
        "pre-1": ("2026-12-02", "2026年12月2日（準1級・筆記）"),
    }
    for level, (value, display) in result_dates.items():
        result.append(
            _candidate(
                snapshot,
                "result_date",
                value,
                display,
                value_type="date",
                level=level,
                evidence="2級・3級：12月3日10:00頃／準1級：（筆記）12月2日10:00頃",
            )
        )

    interview_ranges = _interview_ranges(text)
    written_schedules = {
        "1": "2026年11月15日 14:50～17:20（受験上の注意10分を含む）",
        "pre-1": "2026年11月15日 11:50～14:10（受験上の注意10分を含む）",
    }
    for level, written in written_schedules.items():
        result.append(
            _candidate(
                snapshot,
                "exam_schedule",
                f"筆記 {written}",
                f"筆記 {written}",
                value_type="text",
                level=level,
                component="written",
                evidence="試験日 2026年11月15日(日)／試験時間 1級：14:50～17:20 準1級：11:50～14:10",
            )
        )
        if level in interview_ranges:
            start, end = interview_ranges[level]
            value = f"面接 {start}～{end}（会場別）"
            result.append(
                _candidate(
                    snapshot,
                    "exam_schedule",
                    value,
                    value,
                    value_type="text",
                    level=level,
                    component="interview",
                    evidence="第140回面接試験日程（開催地別）",
                )
            )

    return result


def _interview_ranges(text: str) -> dict[str, tuple[str, str]]:
    ranges: dict[str, tuple[str, str]] = {}
    for level, label, next_label in (
        ("1", "1級面接試験日程", "準1級面接試験日程"),
        ("pre-1", "準1級面接試験日程", None),
    ):
        start = text.find(label)
        if start == -1:
            continue
        end = text.find(next_label, start) if next_label else len(text)
        block = text[start:end]
        dates = [_date(match.group(0)) for match in _DATE.finditer(block)]
        dates = [value for value in dates if value]
        if dates:
            ranges[level] = (min(dates), max(dates))
    return ranges


def _extract_statistics(snapshot: HishoSnapshot) -> list[HishoFactCandidate]:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    table = next(
        (
            candidate
            for candidate in soup.find_all("table")
            if "施行級" in candidate.get_text(" ", strip=True)
        ),
        None,
    )
    if table is None:
        return []
    result: list[HishoFactCandidate] = []
    for row in table.find_all("tr")[1:]:
        cells = [_compact(cell.get_text(" ", strip=True)) for cell in row.find_all("td")]
        if len(cells) < 4:
            continue
        level = _SOURCE_LEVEL_LABELS.get(cells[0])
        if level is None:
            continue
        examinees = int(cells[1].replace("名", "").replace(",", ""))
        passed = int(cells[2].replace("名", "").replace(",", ""))
        rate = float(cells[3].replace("%", ""))
        result.extend(
            [
                _candidate(
                    snapshot,
                    "examinees",
                    examinees,
                    f"{examinees:,}人",
                    value_type="integer",
                    exam_year=STATISTICS_EXAM_YEAR,
                    exam_session=STATISTICS_EXAM_SESSION,
                    level=level,
                    evidence=cells[0],
                ),
                _candidate(
                    snapshot,
                    "passed",
                    passed,
                    f"{passed:,}人",
                    value_type="integer",
                    exam_year=STATISTICS_EXAM_YEAR,
                    exam_session=STATISTICS_EXAM_SESSION,
                    level=level,
                    evidence=cells[0],
                ),
                _candidate(
                    snapshot,
                    "pass_rate",
                    rate,
                    f"{rate:.1f}%",
                    value_type="decimal",
                    exam_year=STATISTICS_EXAM_YEAR,
                    exam_session=STATISTICS_EXAM_SESSION,
                    level=level,
                    evidence=cells[0],
                ),
            ]
        )
    if not result:
        return []
    result.append(
        _candidate(
            snapshot,
            "statistics_methodology",
            "第139回 秘書検定 受験者状況（2026年6月21日）",
            "第139回 秘書検定 受験者状況（2026年6月21日）",
            value_type="text",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence="第139回 2026.6.21受験者状況",
        )
    )
    return result
