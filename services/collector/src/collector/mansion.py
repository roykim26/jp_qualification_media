"""Candidate-only parser for マンション管理士 official sources.

Every extractor returns *candidates* only. Approval is performed separately by
the local admin review service; this module never writes to PostgreSQL.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

import pdfplumber


MANSION_SOURCES = {
    "source:mansion-kanrishi:exam": {
        "canonical_url": "https://www.mankan.org/",
        "allowed_domain": "www.mankan.org",
        "format": "html",
    },
    "source:mansion-kanrishi:r08-guide": {
        "canonical_url": "https://www.mankan.org/pdf/2026_webannai.pdf",
        "allowed_domain": "www.mankan.org",
        "format": "pdf",
    },
    "source:mansion-kanrishi:r08-applications": {
        "canonical_url": "https://www.mankan.org/pdf/R8_moushikomijokyo.pdf",
        "allowed_domain": "www.mankan.org",
        "format": "pdf",
    },
    "source:mansion-kanrishi:r07-results": {
        "canonical_url": "https://www.mankan.org/pdf/R7_goukakusyagaiyo.pdf",
        "allowed_domain": "www.mankan.org",
        "format": "pdf",
    },
    "source:mansion-kanrishi:kanpo": {
        "canonical_url": "https://www.mankan.org/pdf/kanpo.pdf",
        "allowed_domain": "www.mankan.org",
        "format": "pdf",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "令和8年度"
STATISTICS_EXAM_YEAR = 2025
STATISTICS_EXAM_SESSION = "令和7年度"

_JAPANESE_ERA_OFFSET = {"令和": 2018, "平成": 1988}
_FULLWIDTH = str.maketrans("０１２３４５６７８９，．％：", "0123456789,.%:")
_ERA_DATE = r"(令和|平成)\s*(元|\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日"
_DATE_PATTERN = re.compile(_ERA_DATE)
_ERA_DATE_LABEL = (
    r"(?:令和|平成)\s*(?:元|\d+)\s*年\s*\d+\s*月\s*\d+\s*日\s*（[^）]+）"
)


@dataclass(frozen=True)
class MansionSnapshot:
    source_id: str
    content_hash: str
    text: str
    tables: tuple[tuple[tuple[str, ...], ...], ...] = ()
    synthetic: bool = True


@dataclass(frozen=True)
class MansionFactCandidate:
    fact_key: str
    normalized_value: object
    display_value: str
    source_id: str
    source_snapshot_id: str
    exam_year: int
    exam_session: str | None
    risk_level: str = "high"
    status: str = "pending_review"
    synthetic: bool = True
    value_type: str = "text"
    evidence_text: str | None = None


@dataclass(frozen=True)
class MansionParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> MansionSnapshot:
    if source_id not in MANSION_SOURCES:
        raise ValueError(f"unregistered マンション管理士 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return MansionSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, (), synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> MansionSnapshot:
    if source_id not in MANSION_SOURCES:
        raise ValueError(f"unregistered マンション管理士 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    tables: tuple[tuple[tuple[str, ...], ...], ...] = ()
    if MANSION_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
            extracted = []
            for page in pdf.pages:
                for table in page.extract_tables():
                    extracted.append(
                        tuple(
                            tuple("" if cell is None else str(cell) for cell in row)
                            for row in table
                        )
                    )
            tables = tuple(extracted)
    else:
        text = content.decode("utf-8")
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return MansionSnapshot(
        source_id, sha256(content).hexdigest(), text, tables, synthetic
    )


def _digits(value: str) -> str:
    return value.translate(_FULLWIDTH)


def _compact(value: str) -> str:
    return _digits(re.sub(r"\s+", " ", value)).strip()


def _parse_era_date(value: str) -> str | None:
    match = _DATE_PATTERN.search(value)
    if match is None:
        return None
    era, year, month, day = match.groups()
    year_number = 1 if year == "元" else int(year)
    return f"{_JAPANESE_ERA_OFFSET[era] + year_number:04d}-{int(month):02d}-{int(day):02d}"


def _candidate(
    snapshot: MansionSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str | None = CURRENT_EXAM_SESSION,
    evidence: str | None = None,
) -> MansionFactCandidate:
    return MansionFactCandidate(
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


def extract_candidates(
    snapshot: MansionSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[list[MansionFactCandidate], tuple[MansionParseIssue, ...]]:
    if snapshot.source_id == "source:mansion-kanrishi:r08-guide":
        candidates = _extract_guide(snapshot)
    elif snapshot.source_id == "source:mansion-kanrishi:r08-applications":
        candidates = _extract_applications(snapshot, exam_year)
    elif snapshot.source_id == "source:mansion-kanrishi:r07-results":
        candidates = _extract_results(snapshot)
    else:
        candidates = []
    if not candidates:
        return [], (
            MansionParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_subjects(snapshot: MansionSnapshot, text: str) -> list[str]:
    markers = {"①": 1, "②": 2, "③": 3, "④": 4}
    found: dict[int, str] = {}
    for table in snapshot.tables:
        for row in table:
            if not row:
                continue
            cell = re.sub(r"\s+", "", _digits(row[0]))
            if not cell or cell[0] not in markers:
                continue
            value = cell[1:]
            if value.endswith("に関すること"):
                value = value[: -len("に関すること")]
            if value:
                found[markers[cell[0]]] = value
    if len(found) != 4:
        found = {}
        for marker, number in markers.items():
            match = re.search(
                re.escape(marker) + r"\s*([^\n①②③④]+?)\s*に関すること", text
            )
            if match:
                found[number] = re.sub(r"\s+", "", _digits(match.group(1)))
    return [found[number] for number in sorted(found)] if len(found) == 4 else []


def _extract_guide(snapshot: MansionSnapshot) -> list[MansionFactCandidate]:
    text = _compact(snapshot.text)
    result: list[MansionFactCandidate] = []

    exam = re.search(
        r"試\s*験\s*日\s*(" + _ERA_DATE + r"\s*（[^）]+）)", text
    )
    exam_date = _parse_era_date(exam.group(1)) if exam else None
    if exam_date:
        label = re.sub(r"\s+", "", exam.group(1))
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                exam_date,
                f"{label} 13:00～15:00",
                value_type="date",
                evidence=exam.group(0),
            )
        )

    window = re.search(r"【Web申込】\s*(.{0,120}?)まで", text)
    if window:
        body = window.group(1)
        dates = re.findall(_ERA_DATE_LABEL, body)
        times = re.findall(r"(\d{1,2})時(\d{2})分", body)
        if len(dates) == 2 and len(times) >= 2:
            start_date = _parse_era_date(dates[0])
            end_date = _parse_era_date(dates[1])
            if start_date:
                result.append(
                    _candidate(
                        snapshot,
                        "application_open",
                        f"{start_date}T{int(times[0][0]):02d}:{int(times[0][1]):02d}:00+09:00",
                        f"{re.sub(r'\s+', '', dates[0])}{times[0][0]}:{times[0][1]}",
                        value_type="datetime",
                        evidence=window.group(0),
                    )
                )
            if end_date:
                result.append(
                    _candidate(
                        snapshot,
                        "application_deadline",
                        f"{end_date}T{int(times[1][0]):02d}:{int(times[1][1]):02d}:00+09:00",
                        f"{re.sub(r'\s+', '', dates[1])}{times[1][0]}:{times[1][1]}",
                        value_type="datetime",
                        evidence=window.group(0),
                    )
                )

    if "郵送申込" in text and "Web申込" in text:
        result.append(
            _candidate(
                snapshot,
                "application_method",
                "郵送申込またはWEB申込",
                "郵送申込またはWeb申込（Web申込は事務手数料317円）",
                value_type="text",
            )
        )

    fee = re.search(
        r"受験手数料\s*([\d,]+)\s*円\s*[（(]\s*非課税\s*[）)]", text
    )
    if fee:
        result.append(
            _candidate(
                snapshot,
                "fee",
                int(fee.group(1).replace(",", "")),
                f"{fee.group(1)}円（非課税）",
                value_type="money",
                evidence=fee.group(0),
            )
        )

    eligibility = re.search(
        r"受験資格\s*(年齢、学歴等に関係なく、どなたでも受験できます)。", text
    )
    if eligibility:
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                eligibility.group(1),
                eligibility.group(1),
                value_type="text",
                evidence=eligibility.group(0),
            )
        )

    method = re.search(r"(\d+)問(\d)肢択一による筆記試験", text)
    if method:
        count = int(method.group(1))
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                f"{count}問{method.group(2)}肢択一による筆記試験（マークシート方式）",
                f"{count}問{method.group(2)}肢択一による筆記試験（マークシート方式）",
                value_type="text",
                evidence=method.group(0),
            )
        )
        result.append(
            _candidate(
                snapshot,
                "question_count",
                count,
                f"{count}問",
                value_type="integer",
                evidence=method.group(0),
            )
        )
        result.append(
            _candidate(
                snapshot,
                "question_format",
                f"{method.group(2)}肢択一",
                f"{method.group(2)}肢択一",
                value_type="text",
                evidence=method.group(0),
            )
        )

    duration = re.search(
        r"13時00分\s*[〜~～]\s*15時00分\s*[（(]\s*(\d+)\s*分", text
    )
    minutes = int(duration.group(1)) if duration else None
    if minutes is None:
        fallback = re.search(
            r"試験\s*(\d{1,2}):(\d{2})\s*[〜~～]\s*(\d{1,2}):(\d{2})"
            r"\s*[（(]\s*(\d+)\s*分",
            text,
        )
        if fallback:
            minutes = int(fallback.group(5))
            duration = fallback
    if minutes is not None:
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                minutes,
                f"{minutes}分",
                value_type="integer",
                evidence=duration.group(0),
            )
        )

    venue = re.search(
        r"全国の(\d+)試験地において", text
    )
    venue_list = re.search(r"試験地は、(.+?)ですが", text)
    if venue:
        raw = re.sub(r"\s+", "", venue_list.group(1)) if venue_list else ""
        display = f"{venue.group(1)}試験地"
        if raw:
            display = f"{display}（{raw}）"
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                f"{venue.group(1)}試験地",
                display,
                value_type="text",
                evidence=venue.group(0),
            )
        )

    result_date_match = re.search(
        r"合格発表[\s\S]{0,220}?(" + _ERA_DATE + r"\s*（[^）]+）)", text
    )
    result_date = (
        _parse_era_date(result_date_match.group(1)) if result_date_match else None
    )
    if result_date:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                result_date,
                re.sub(r"\s+", "", result_date_match.group(1)),
                value_type="date",
                evidence=result_date_match.group(0),
            )
        )

    subjects = _extract_subjects(snapshot, text)
    if subjects:
        joined = "・".join(subjects)
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                joined,
                joined,
                value_type="text",
                evidence="・".join(subjects),
            )
        )

    return result


def _extract_applications(
    snapshot: MansionSnapshot, exam_year: int
) -> list[MansionFactCandidate]:
    text = _compact(snapshot.text)
    total = re.search(r"合\s*計\s*([\d,]+)\s*100\.0%", text)
    if total is None:
        return []
    return [
        _candidate(
            snapshot,
            "applicants",
            int(total.group(1).replace(",", "")),
            f"{total.group(1)}人",
            value_type="integer",
            exam_year=exam_year,
            exam_session=CURRENT_EXAM_SESSION,
            evidence=total.group(0),
        )
    ]


def _extract_results(snapshot: MansionSnapshot) -> list[MansionFactCandidate]:
    text = _compact(snapshot.text)
    result: list[MansionFactCandidate] = []

    exam = re.search(r"試験日\s*(" + _ERA_DATE + r"\s*（[^）]+）)", text)
    exam_date = _parse_era_date(exam.group(1)) if exam else None
    if exam_date:
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                exam_date,
                re.sub(r"\s+", "", exam.group(1)),
                value_type="date",
                exam_year=STATISTICS_EXAM_YEAR,
                exam_session=STATISTICS_EXAM_SESSION,
                evidence=exam.group(0),
            )
        )

    for fact_key, label in (
        ("applicants", r"受験申込者数"),
        ("examinees", r"受験者数"),
        ("passed", r"合格者数"),
    ):
        match = re.search(label + r"\s*([\d,]+)\s*名", text)
        if match:
            result.append(
                _candidate(
                    snapshot,
                    fact_key,
                    int(match.group(1).replace(",", "")),
                    f"{match.group(1)}人",
                    value_type="integer",
                    exam_year=STATISTICS_EXAM_YEAR,
                    exam_session=STATISTICS_EXAM_SESSION,
                    evidence=match.group(0),
                )
            )

    rate = re.search(r"合格率\s*([\d.]+)\s*[%％]", text)
    if rate:
        result.append(
            _candidate(
                snapshot,
                "pass_rate",
                float(rate.group(1)),
                f"{rate.group(1)}%",
                value_type="decimal",
                exam_year=STATISTICS_EXAM_YEAR,
                exam_session=STATISTICS_EXAM_SESSION,
                evidence=rate.group(0),
            )
        )

    standard = re.search(
        r"合格最低点\s*(\d+問中\d+問以上正解)\s*[（(]([^）)]+)[）)]", text
    )
    if standard:
        exemption = re.sub(r"\s+", "", _digits(standard.group(2))).replace(
            "試験の一部免除者は", "試験の一部免除者"
        )
        value = f"{standard.group(1)}（{exemption}）"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=STATISTICS_EXAM_YEAR,
                exam_session=STATISTICS_EXAM_SESSION,
                evidence=standard.group(0),
            )
        )

    result.append(
        _candidate(
            snapshot,
            "statistics_methodology",
            "令和7年度 マンション管理士試験 結果（公式結果PDF）",
            "公式結果PDF「令和7年度マンション管理士試験の結果について」",
            value_type="text",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence="令和7年度マンション管理士試験の結果について",
        )
    )
    return result
