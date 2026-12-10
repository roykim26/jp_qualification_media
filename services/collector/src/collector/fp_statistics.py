"""Candidate-only parser for the 日本FP協会 statistics page.

The page carries four official result tables (1級 実技 paper, 2級 CBT/paper,
3級 CBT).  Candidates are split by level, component, delivery mode, year and
implementation period; this module never writes to PostgreSQL.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from hashlib import sha256

from bs4 import BeautifulSoup


SOURCE_ID = "source:fp:jafp-syutoku"
_YEAR = re.compile(r"(\d{4})\s*年")


@dataclass(frozen=True)
class FPStatisticsSnapshot:
    source_id: str
    content_hash: str
    html: str
    synthetic: bool = True


@dataclass(frozen=True)
class FPStatisticsCandidate:
    fact_key: str
    normalized_value: object
    display_value: str
    source_id: str
    source_snapshot_id: str
    provider_id: str
    exam_level_id: str
    exam_component: str
    delivery_mode: str
    exam_year: int
    exam_session: str
    risk_level: str = "high"
    status: str = "pending_review"
    synthetic: bool = True
    value_type: str = "text"
    evidence_text: str | None = None


@dataclass(frozen=True)
class FPStatisticsIssue:
    code: str
    message: str


def snapshot_from_html(
    html: str, *, source_id: str = SOURCE_ID, synthetic: bool = True
) -> FPStatisticsSnapshot:
    if source_id != SOURCE_ID:
        raise ValueError(f"unregistered FP statistics source: {source_id}")
    if not html.strip():
        raise ValueError("FP statistics snapshot HTML must not be empty")
    return FPStatisticsSnapshot(
        source_id, sha256(html.encode("utf-8")).hexdigest(), html, synthetic
    )


def _block_spec(heading: str) -> tuple[str, str] | None:
    if "1級" in heading and "紙試験" in heading:
        return "fp:1", "pbt"
    if "2級" in heading and "CBT" in heading:
        return "fp:2", "cbt"
    if "2級" in heading and "紙試験" in heading:
        return "fp:2", "pbt"
    if "3級" in heading and "CBT" in heading:
        return "fp:3", "cbt"
    return None


def _subject(component: str) -> str | None:
    if component == "学科":
        return "academic"
    if component == "実技":
        return "practical:asset-design"
    return None


def _number(value: str) -> int:
    return int(value.replace(",", "").strip())


def _candidate(
    snapshot: FPStatisticsSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    level: str,
    component: str,
    delivery: str,
    exam_year: int,
    exam_session: str,
    value_type: str,
    evidence: str,
) -> FPStatisticsCandidate:
    return FPStatisticsCandidate(
        fact_key=fact_key,
        normalized_value=normalized_value,
        display_value=display_value,
        source_id=snapshot.source_id,
        source_snapshot_id=snapshot.content_hash,
        provider_id="jafp",
        exam_level_id=level,
        exam_component=component,
        delivery_mode=delivery,
        exam_year=exam_year,
        exam_session=exam_session,
        synthetic=snapshot.synthetic,
        value_type=value_type,
        evidence_text=evidence,
    )


def extract_candidates(
    snapshot: FPStatisticsSnapshot,
) -> tuple[list[FPStatisticsCandidate], tuple[FPStatisticsIssue, ...]]:
    soup = BeautifulSoup(snapshot.html, "html.parser")
    result: list[FPStatisticsCandidate] = []
    issues: list[FPStatisticsIssue] = []

    for table in soup.find_all("table"):
        heading_node = table.find_previous(["h2", "h3", "h4"])
        heading = heading_node.get_text(" ", strip=True) if heading_node else ""
        spec = _block_spec(heading)
        if spec is None:
            continue
        level, delivery = spec
        rows = table.find_all("tr")
        if not rows:
            continue
        header = [cell.get_text(" ", strip=True) for cell in rows[0].find_all(["th", "td"])]
        if not {"受検申請者数", "受検者数", "合格者数", "合格率"} <= set(header):
            continue

        period: str | None = None
        for row in rows[1:]:
            cells = [cell.get_text(" ", strip=True) for cell in row.find_all(["th", "td"])]
            if len(cells) == 7:
                period = re.sub(r"\s+", "", cells[0])
                subject = cells[1]
                values = cells[2:6]
            elif len(cells) in {5, 6} and period is not None:
                # The second row of a CBT/paper pair omits both the period and
                # the merged 技能検定合格者数 cell, leaving 5-6 cells.
                subject = cells[0]
                values = cells[1:5]
            else:
                issues.append(
                    FPStatisticsIssue("structure_changed", f"unexpected row: {cells!r}")
                )
                continue
            component = _subject(subject)
            if component is None or period is None:
                continue
            year_match = _YEAR.search(period)
            if year_match is None:
                issues.append(
                    FPStatisticsIssue("structure_changed", f"no year in period: {period}")
                )
                continue
            exam_year = int(year_match.group(1))
            try:
                applicants = _number(values[0])
                examinees = _number(values[1])
                passed = _number(values[2])
                pass_rate = float(values[3].replace("%", "").strip())
            except ValueError:
                issues.append(
                    FPStatisticsIssue("structure_changed", f"cannot read row: {cells!r}")
                )
                continue
            expected = passed / examinees * 100 if examinees else 0.0
            if abs(expected - pass_rate) > 0.1:
                issues.append(
                    FPStatisticsIssue(
                        "pass_rate_mismatch",
                        f"{period} {subject} printed {pass_rate} but c/b is {expected:.2f}",
                    )
                )
            evidence = " ".join(cell for cell in cells if cell)
            result.extend(
                [
                    _candidate(
                        snapshot,
                        "applicants",
                        applicants,
                        f"{values[0]}人",
                        level=level,
                        component=component,
                        delivery=delivery,
                        exam_year=exam_year,
                        exam_session=period,
                        value_type="integer",
                        evidence=evidence,
                    ),
                    _candidate(
                        snapshot,
                        "examinees",
                        examinees,
                        f"{values[1]}人",
                        level=level,
                        component=component,
                        delivery=delivery,
                        exam_year=exam_year,
                        exam_session=period,
                        value_type="integer",
                        evidence=evidence,
                    ),
                    _candidate(
                        snapshot,
                        "passed",
                        passed,
                        f"{values[2]}人",
                        level=level,
                        component=component,
                        delivery=delivery,
                        exam_year=exam_year,
                        exam_session=period,
                        value_type="integer",
                        evidence=evidence,
                    ),
                    _candidate(
                        snapshot,
                        "pass_rate",
                        pass_rate,
                        values[3],
                        level=level,
                        component=component,
                        delivery=delivery,
                        exam_year=exam_year,
                        exam_session=period,
                        value_type="decimal",
                        evidence=evidence,
                    ),
                ]
            )

    if not result:
        return [], (
            FPStatisticsIssue("structure_changed", "no FP result tables parsed"),
        )
    return result, tuple(issues)
