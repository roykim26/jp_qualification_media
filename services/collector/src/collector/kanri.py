"""Candidate-only parser for 管理業務主任者 official sources.

Every extractor returns *candidates* only. Approval is performed separately by
the local admin review service; this module never writes to PostgreSQL.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

from bs4 import BeautifulSoup
import pdfplumber


KANRI_SOURCES = {
    "source:kanri-gyomu-shuninsha:detail": {
        "canonical_url": "https://www.kanrikyo.or.jp/kanri/shiken_r08/shiken_detail_20260605.html",
        "allowed_domain": "www.kanrikyo.or.jp",
        "format": "html",
    },
    "source:kanri-gyomu-shuninsha:r08-outline": {
        "canonical_url": "https://www.kanrikyo.or.jp/kanri/shiken_r08/pdf/gaiyou.pdf",
        "allowed_domain": "www.kanrikyo.or.jp",
        "format": "pdf",
    },
    "source:kanri-gyomu-shuninsha:r08-application-guide": {
        "canonical_url": "https://www.kanrikyo.or.jp/kanri/shiken_r08/pdf/annai.pdf",
        "allowed_domain": "www.kanrikyo.or.jp",
        "format": "pdf",
    },
    "source:kanri-gyomu-shuninsha:r08-applications": {
        "canonical_url": "https://www.kanrikyo.or.jp/kanri/shiken_r08/pdf/moushikomikekka.pdf",
        "allowed_domain": "www.kanrikyo.or.jp",
        "format": "pdf",
    },
    "source:kanri-gyomu-shuninsha:r07-results": {
        "canonical_url": "https://www.kanrikyo.or.jp/kanri/shiken_r07/pdf/goukakugaiyou.pdf",
        "allowed_domain": "www.kanrikyo.or.jp",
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


@dataclass(frozen=True)
class KanriSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class KanriFactCandidate:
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
class KanriParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> KanriSnapshot:
    if source_id not in KANRI_SOURCES:
        raise ValueError(f"unregistered 管理業務主任者 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return KanriSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> KanriSnapshot:
    if source_id not in KANRI_SOURCES:
        raise ValueError(f"unregistered 管理業務主任者 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if KANRI_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = content.decode("utf-8")
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return KanriSnapshot(source_id, sha256(content).hexdigest(), text, synthetic)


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
    snapshot: KanriSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str | None = CURRENT_EXAM_SESSION,
    evidence: str | None = None,
) -> KanriFactCandidate:
    return KanriFactCandidate(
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
    snapshot: KanriSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[list[KanriFactCandidate], tuple[KanriParseIssue, ...]]:
    if snapshot.source_id == "source:kanri-gyomu-shuninsha:detail":
        candidates = _extract_detail(snapshot)
    elif snapshot.source_id == "source:kanri-gyomu-shuninsha:r08-outline":
        candidates = _extract_outline(snapshot)
    elif snapshot.source_id == "source:kanri-gyomu-shuninsha:r08-application-guide":
        candidates = _extract_guide(snapshot)
    elif snapshot.source_id == "source:kanri-gyomu-shuninsha:r08-applications":
        candidates = _extract_applications(snapshot, exam_year)
    elif snapshot.source_id == "source:kanri-gyomu-shuninsha:r07-results":
        candidates = _extract_results(snapshot)
    else:
        candidates = []
    if not candidates:
        return [], (
            KanriParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_detail(snapshot: KanriSnapshot) -> list[KanriFactCandidate]:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    text = _compact(soup.get_text(" ", strip=True))
    result: list[KanriFactCandidate] = []

    window = re.search(
        r"(?:Web|Ｗｅｂ)申込の受付期間\s*(令和\d+年\d+月\d+日（[^）]+）)\s*"
        r"(\d{1,2}):(\d{2})頃?\s*[～~]\s*"
        r"(令和\d+年\d+月\d+日（[^）]+）)\s*(\d{1,2}):(\d{2})",
        text,
    )
    if window:
        start_date = _parse_era_date(window.group(1))
        end_date = _parse_era_date(window.group(4))
        if start_date:
            result.append(
                _candidate(
                    snapshot,
                    "application_open",
                    f"{start_date}T{int(window.group(2)):02d}:{int(window.group(3)):02d}:00+09:00",
                    f"{window.group(1)}{window.group(2)}:{window.group(3)}頃",
                    value_type="datetime",
                    evidence=window.group(0),
                )
            )
        if end_date:
            result.append(
                _candidate(
                    snapshot,
                    "application_deadline",
                    f"{end_date}T{int(window.group(5)):02d}:{int(window.group(6)):02d}:00+09:00",
                    f"{window.group(4)}{window.group(5)}:{window.group(6)}",
                    value_type="datetime",
                    evidence=window.group(0),
                )
            )

    if re.search(r"(?:Web|Ｗｅｂ)申込", text) and "郵送申込" in text:
        result.append(
            _candidate(
                snapshot,
                "application_method",
                "WEB申込または郵送申込",
                "WEB申込または郵送申込",
                value_type="text",
            )
        )

    marker = text.find("想定される管理業務主任者試験の内容")
    if marker >= 0:
        segment = text[marker:]
        items = [
            item.strip()
            for item in re.findall(r"[1-5]\.\s*(.{4,90}?に関すること)", segment)
        ]
        if len(items) == 5:
            subjects = "・".join(items)
            result.append(
                _candidate(
                    snapshot,
                    "exam_subjects",
                    subjects,
                    subjects,
                    value_type="text",
                    evidence=segment[:400],
                )
            )

    return result


def _extract_outline(snapshot: KanriSnapshot) -> list[KanriFactCandidate]:
    text = _compact(snapshot.text)
    result: list[KanriFactCandidate] = []

    exam = re.search(
        _ERA_DATE + r"\s*（[^）]+）\s*\d{1,2}:\d{2}\s*[～~]\s*\d{1,2}:\d{2}",
        text,
    )
    exam_date = _parse_era_date(exam.group(0)) if exam else None
    if exam_date:
        label = re.sub(r"\s+", "", exam.group(0))
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                exam_date,
                label,
                value_type="date",
                exam_year=int(exam_date[:4]),
                evidence=label,
            )
        )

    venue = re.search(
        r"試\s*験\s*地\s*[；;]?\s*(.+?)\s*(?:○|●)\s*試験実施機関", text
    )
    if venue:
        raw = re.sub(r"\s+", "", venue.group(1))
        cleaned = re.sub(r"並びに[^、。]*周辺[^、。]*地域", "", raw)
        areas = [item for item in re.split(r"[、,]", cleaned.replace("及び", "、")) if item]
        if len(areas) >= 2:
            normalized = f"{len(areas)}地域"
            result.append(
                _candidate(
                    snapshot,
                    "venue_rule",
                    normalized,
                    f"{normalized}（{raw}）",
                    value_type="text",
                    evidence=venue.group(0),
                )
            )

    fee = re.search(
        r"受験手数料\s*[；;]?\s*([\d,]+)\s*円\s*[（(]\s*非課税\s*[）)]", text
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

    result_date_match = re.search(
        r"合格発表[\s\S]{0,160}?期\s*日\s*[；;]?\s*("
        + _ERA_DATE
        + r"\s*（[^）]+）)",
        text,
    )
    result_date = (
        _parse_era_date(result_date_match.group(1)) if result_date_match else None
    )
    if result_date:
        label = re.sub(r"\s+", "", result_date_match.group(1))
        result.append(
            _candidate(
                snapshot,
                "result_date",
                result_date,
                label,
                value_type="date",
                exam_year=CURRENT_EXAM_YEAR,
                evidence=result_date_match.group(0),
            )
        )

    return result


def _extract_guide(snapshot: KanriSnapshot) -> list[KanriFactCandidate]:
    text = _compact(snapshot.text)
    result: list[KanriFactCandidate] = []

    eligibility = re.search(r"受験資格\s*本試験は、\s*([^。]+)。", text)
    if eligibility:
        value = eligibility.group(1).strip()
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                value,
                value,
                value_type="text",
                evidence=eligibility.group(0),
            )
        )

    method = re.search(r"択一式試験\s*(\d+)\s*問\s*四肢択一", text)
    if method:
        count = int(method.group(1))
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                f"択一式試験（{count}問・四肢択一・マークシート方式）",
                f"択一式試験 {count}問 四肢択一（マークシート方式）",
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
                "四肢択一",
                "四肢択一",
                value_type="text",
                evidence=method.group(0),
            )
        )

    duration = re.search(
        r"試験時間\s*(\d{1,2})時(\d{2})分\s*[～~〜]\s*(\d{1,2})時(\d{2})分"
        r"\s*[（(]\s*(\d+)\s*分\s*[）)]",
        text,
    )
    if duration:
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                int(duration.group(5)),
                f"{duration.group(5)}分",
                value_type="integer",
                evidence=duration.group(0),
            )
        )
    else:
        span = re.search(
            r"(\d{1,2})時(\d{2})分\s*[～~〜]\s*(\d{1,2})時(\d{2})分", text
        )
        if span:
            minutes = (
                int(span.group(3)) * 60
                + int(span.group(4))
                - int(span.group(1)) * 60
                - int(span.group(2))
            )
            if minutes > 0:
                result.append(
                    _candidate(
                        snapshot,
                        "exam_time",
                        minutes,
                        f"{minutes}分",
                        value_type="integer",
                        evidence=span.group(0),
                    )
                )

    return result


def _extract_applications(
    snapshot: KanriSnapshot, exam_year: int
) -> list[KanriFactCandidate]:
    text = _compact(snapshot.text)
    applicants = re.search(r"申込人数は、全国で\s*([\d,]+)\s*人", text)
    if applicants is None:
        return []
    return [
        _candidate(
            snapshot,
            "applicants",
            int(applicants.group(1).replace(",", "")),
            f"{applicants.group(1)}人",
            value_type="integer",
            exam_year=exam_year,
            exam_session=CURRENT_EXAM_SESSION,
            evidence=applicants.group(0),
        )
    ]


def _extract_results(snapshot: KanriSnapshot) -> list[KanriFactCandidate]:
    text = _compact(snapshot.text)
    result: list[KanriFactCandidate] = []

    exam = re.search(r"試験期日\s*[；;]?\s*(" + _ERA_DATE + r")", text)
    exam_date = _parse_era_date(exam.group(0)) if exam else None
    if exam_date:
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                exam_date,
                re.sub(r"\s+", "", _DATE_PATTERN.search(exam.group(0)).group(0)),
                value_type="date",
                exam_year=STATISTICS_EXAM_YEAR,
                exam_session=STATISTICS_EXAM_SESSION,
                evidence=exam.group(0),
            )
        )

    for fact_key, label in (
        ("applicants", r"申\s*込\s*者"),
        ("examinees", r"受\s*験\s*者"),
        ("passed", r"合\s*格\s*者"),
    ):
        match = re.search(label + r"\s*[；;]\s*([\d,]+)\s*人", text)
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

    rate = re.search(r"合格率は\s*([\d.]+)\s*[%％]", text)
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
        r"合格基準点\s*(?:は|[；;])?\s*(\d+問中\s*\d+問正解)\s*[（(]([^）)]+)[）)]",
        text,
    )
    if standard:
        value = (
            f"{re.sub(r'\s+', '', standard.group(1))}"
            f"（{re.sub(r'\s+', '', standard.group(2))}）"
        )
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
            "令和7年度 管理業務主任者試験 結果報告（公式結果報告PDF）",
            "公式結果報告PDF「令和7年度 管理業務主任者試験 結果報告」",
            value_type="text",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence="令和7年度 管理業務主任者試験 結果報告",
        )
    )
    return result
