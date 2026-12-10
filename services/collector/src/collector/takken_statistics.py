"""Candidate-only parser for the RETIO multi-year 宅建 results PDF.

The PDF is the official "試験実施概況（令和8年度以前10年間）" table.  Every
extractor returns candidates only; approval is performed separately by the
local admin review service and this module never writes to PostgreSQL.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

import pdfplumber


SOURCE_ID = "source:takken:retio-results"
_ERA = re.compile(r"(令和|平成)\s*(元|\d+)\s*年度")
_SESSION = re.compile(r"[（(]\s*([^）)]+?)\s*[）)]")
_ERA_OFFSET = {"令和": 2018, "平成": 1988}


@dataclass(frozen=True)
class TakkenStatisticsSnapshot:
    source_id: str
    content_hash: str
    text: str
    tables: tuple[tuple[tuple[str, ...], ...], ...]
    synthetic: bool = True


@dataclass(frozen=True)
class TakkenStatisticsCandidate:
    fact_key: str
    normalized_value: object
    display_value: str
    source_id: str
    source_snapshot_id: str
    exam_year: int
    exam_session: str | None = None
    risk_level: str = "high"
    status: str = "pending_review"
    synthetic: bool = True
    value_type: str = "text"
    evidence_text: str | None = None


@dataclass(frozen=True)
class TakkenStatisticsIssue:
    code: str
    message: str


def snapshot_from_pdf(
    content: bytes, *, source_id: str = SOURCE_ID, synthetic: bool = True
) -> TakkenStatisticsSnapshot:
    if source_id != SOURCE_ID:
        raise ValueError(f"unregistered 宅建 statistics source: {source_id}")
    if not content.startswith(b"%PDF"):
        raise ValueError("宅建 statistics snapshot must be a PDF file")
    with pdfplumber.open(BytesIO(content)) as pdf:
        text = "\n".join((page.extract_text() or "") for page in pdf.pages)
        tables = tuple(
            tuple(
                tuple("" if cell is None else str(cell) for cell in row)
                for row in table
            )
            for page in pdf.pages
            for table in page.extract_tables()
        )
    if not text.strip():
        raise ValueError("宅建 statistics PDF contains no extractable text")
    return TakkenStatisticsSnapshot(
        source_id, sha256(content).hexdigest(), text, tables, synthetic
    )


def _number(value: str) -> int:
    return int(value.replace(",", "").strip())


def _candidate(
    snapshot: TakkenStatisticsSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    exam_year: int,
    exam_session: str | None = None,
    value_type: str,
    evidence: str,
) -> TakkenStatisticsCandidate:
    return TakkenStatisticsCandidate(
        fact_key=fact_key,
        normalized_value=normalized_value,
        display_value=display_value,
        source_id=snapshot.source_id,
        source_snapshot_id=snapshot.content_hash,
        exam_year=exam_year,
        exam_session=exam_session,
        synthetic=snapshot.synthetic,
        value_type=value_type,
        evidence_text=evidence,
    )


def _year_and_session(cell: str) -> tuple[int, str | None] | None:
    match = _ERA.search(cell)
    if match is None:
        return None
    era, number = match.groups()
    year = _ERA_OFFSET[era] + (1 if number == "元" else int(number))
    session_match = _SESSION.search(cell)
    session = (
        re.sub(r"\s+", "", session_match.group(1)) if session_match else None
    )
    return year, session


def extract_candidates(
    snapshot: TakkenStatisticsSnapshot,
) -> tuple[list[TakkenStatisticsCandidate], tuple[TakkenStatisticsIssue, ...]]:
    result: list[TakkenStatisticsCandidate] = []
    issues: list[TakkenStatisticsIssue] = []
    table = next(
        (
            table
            for table in snapshot.tables
            if table
            and any("申込者数" in "".join(row) for row in table[:2])
            and any("合格率" in "".join(row) for row in table[:2])
        ),
        None,
    )
    if table is None:
        return [], (
            TakkenStatisticsIssue(
                "structure_changed", "multi-year results table not found"
            ),
        )

    years: list[int] = []
    for row in table:
        if len(row) < 7:
            continue
        parsed = _year_and_session(row[0])
        if parsed is None:
            continue
        year, session = parsed
        try:
            applicants = _number(row[1])
            examinees = _number(row[2])
            passed = _number(row[3])
            pass_rate = float(row[4].replace("%", "").strip())
        except ValueError:
            issues.append(
                TakkenStatisticsIssue("structure_changed", f"cannot read row: {row!r}")
            )
            continue
        expected = passed / examinees * 100 if examinees else 0.0
        if abs(expected - pass_rate) > 0.1:
            issues.append(
                TakkenStatisticsIssue(
                    "pass_rate_mismatch",
                    f"{row[0]} printed {pass_rate} but c/b is {expected:.2f}",
                )
            )
        evidence = " ".join(cell for cell in row if cell)
        result.extend(
            [
                _candidate(
                    snapshot,
                    "applicants",
                    applicants,
                    f"{row[1].strip()}人",
                    exam_year=year,
                    exam_session=session,
                    value_type="integer",
                    evidence=evidence,
                ),
                _candidate(
                    snapshot,
                    "examinees",
                    examinees,
                    f"{row[2].strip()}人",
                    exam_year=year,
                    exam_session=session,
                    value_type="integer",
                    evidence=evidence,
                ),
                _candidate(
                    snapshot,
                    "passed",
                    passed,
                    f"{row[3].strip()}人",
                    exam_year=year,
                    exam_session=session,
                    value_type="integer",
                    evidence=evidence,
                ),
                _candidate(
                    snapshot,
                    "pass_rate",
                    pass_rate,
                    f"{row[4].strip()}",
                    exam_year=year,
                    exam_session=session,
                    value_type="decimal",
                    evidence=evidence,
                ),
            ]
        )
        general = row[5].strip()
        registered = row[6].strip()
        standard = general
        if registered and registered not in {"-", "－"}:
            standard = f"一般受験者 {general}／登録講習修了者 {registered}"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                standard,
                standard,
                exam_year=year,
                exam_session=session,
                value_type="text",
                evidence=evidence,
            )
        )
        years.append(year)

    if not years:
        return [], (
            TakkenStatisticsIssue("structure_changed", "no result rows parsed"),
        )

    if any("c/b" in "".join(row) for row in table[:3]):
        result.append(
            _candidate(
                snapshot,
                "statistics_methodology",
                "合格率＝合格者数(c)÷受験者数(b)",
                "合格率＝合格者数(c)÷受験者数(b)（公式表の見出し「c/b」）",
                exam_year=max(years),
                value_type="text",
                evidence="合格率 c/b",
            )
        )
    return result, tuple(issues)
