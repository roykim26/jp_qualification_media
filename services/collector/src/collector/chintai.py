"""Candidate-only parser for 賃貸不動産経営管理士 official sources.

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


CHINTAI_SOURCES = {
    "source:chintai-kanrishi:summary": {
        "canonical_url": "https://www.chintaikanrishi.jp/exam/summary/",
        "allowed_domain": "www.chintaikanrishi.jp",
        "format": "html",
    },
    "source:chintai-kanrishi:entry": {
        "canonical_url": "https://www.chintaikanrishi.jp/exam/entry/",
        "allowed_domain": "www.chintaikanrishi.jp",
        "format": "html",
    },
    "source:chintai-kanrishi:statistics": {
        "canonical_url": "https://www.chintaikanrishi.jp/exam/statistics/",
        "allowed_domain": "www.chintaikanrishi.jp",
        "format": "html",
    },
    "source:chintai-kanrishi:summary-pdf": {
        "canonical_url": "https://www.chintaikanrishi.jp/assets/common/else/examination---summary_2025_1.pdf",
        "allowed_domain": "www.chintaikanrishi.jp",
        "format": "pdf",
    },
    "source:chintai-kanrishi:exam-info": {
        "canonical_url": "https://www.chintaikanrishi.jp/assets/common/else/exam_info.pdf",
        "allowed_domain": "www.chintaikanrishi.jp",
        "format": "pdf",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "令和8年度"
STATISTICS_EXAM_YEAR = 2025
STATISTICS_EXAM_SESSION = "令和7年度"

_JAPANESE_ERA_OFFSET = {"令和": 2018, "平成": 1988}
_DATE_PATTERN = re.compile(r"(令和|平成)(元|\d+)年\s*(\d+)月\s*(\d+)日")


@dataclass(frozen=True)
class ChintaiSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class ChintaiFactCandidate:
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
class ChintaiParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> ChintaiSnapshot:
    if source_id not in CHINTAI_SOURCES:
        raise ValueError(f"unregistered 賃貸不動産経営管理士 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return ChintaiSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> ChintaiSnapshot:
    if source_id not in CHINTAI_SOURCES:
        raise ValueError(f"unregistered 賃貸不動産経営管理士 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if CHINTAI_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = content.decode("utf-8")
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return ChintaiSnapshot(
        source_id, sha256(content).hexdigest(), text, synthetic
    )


def _text(node) -> str:
    return node.get_text(" ", strip=True)


def _digits(value: str) -> str:
    return value.translate(str.maketrans("０１２３４５６７８９，", "0123456789,"))


def _parse_era_date(value: str) -> str | None:
    match = _DATE_PATTERN.search(value)
    if match is None:
        return None
    era, year, month, day = match.groups()
    year_number = 1 if year == "元" else int(_digits(year))
    return f"{_JAPANESE_ERA_OFFSET[era] + year_number:04d}-{int(month):02d}-{int(day):02d}"


def _candidate(
    snapshot: ChintaiSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str | None = CURRENT_EXAM_SESSION,
    evidence: str | None = None,
) -> ChintaiFactCandidate:
    return ChintaiFactCandidate(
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
    snapshot: ChintaiSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[list[ChintaiFactCandidate], tuple[ChintaiParseIssue, ...]]:
    if snapshot.source_id == "source:chintai-kanrishi:summary":
        candidates = _extract_summary(snapshot, exam_year)
    elif snapshot.source_id == "source:chintai-kanrishi:summary-pdf":
        candidates = _extract_statistics(snapshot)
    elif snapshot.source_id == "source:chintai-kanrishi:exam-info":
        candidates = _extract_exam_info(snapshot)
    else:
        candidates = []
    if not candidates:
        return [], (
            ChintaiParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _dl_pairs(soup, dl_id: str) -> dict[str, object]:
    container = soup.find("dl", id=dl_id)
    if container is None:
        container = soup.find("dl")
    pairs: dict[str, object] = {}
    if container is None:
        return pairs
    for dt in container.find_all("dt"):
        key = _text(dt)
        dd = dt.find_next_sibling("dd")
        if key and dd is not None and key not in pairs:
            pairs[key] = dd
    return pairs


def _extract_summary(
    snapshot: ChintaiSnapshot, exam_year: int
) -> list[ChintaiFactCandidate]:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    pairs = _dl_pairs(soup, "exam_program")
    result: list[ChintaiFactCandidate] = []

    exam_text = _text(pairs.get("試験日時")) if pairs.get("試験日時") else ""
    exam_display = re.search(
        r"令和\d+年\d+月\d+日（[^）]+）\s*\d{1,2}:\d{2}\s*[～~]\s*\d{1,2}:\d{2}（\d+分間）",
        exam_text,
    )
    exam_label = exam_display.group(0) if exam_display else exam_text
    exam_date = _parse_era_date(exam_text)
    if exam_date:
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                exam_date,
                exam_label,
                value_type="date",
                exam_year=int(exam_date[:4]),
                evidence=exam_label,
            )
        )
    duration = re.search(r"(\d+)\s*分", _digits(exam_text))
    if duration:
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                int(duration.group(1)),
                duration.group(0),
                value_type="integer",
                evidence=exam_text,
            )
        )

    venue = _text(pairs.get("試験会場")) if pairs.get("試験会場") else ""
    if venue:
        regions = re.search(r"(\d+)\s*地域", _digits(venue))
        normalized = f"全国{regions.group(1)}地域" if regions else venue
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                normalized,
                venue,
                value_type="text",
                evidence=venue,
            )
        )

    eligibility = _text(pairs.get("受験要件")) if pairs.get("受験要件") else ""
    if eligibility:
        result.append(
            _candidate(
                snapshot, "eligibility", eligibility, eligibility, value_type="text"
            )
        )

    subjects_node = pairs.get("試験出題範囲")
    if subjects_node is not None:
        items = [_text(item) for item in subjects_node.find_all("li")]
        subjects = "・".join(
            item for item in items if re.match(r"^[イロハニホヘへ]", item)
        )
        if not subjects:
            subjects = _text(subjects_node)
        if subjects:
            result.append(
                _candidate(
                    snapshot,
                    "exam_subjects",
                    subjects,
                    subjects,
                    value_type="text",
                )
            )

    format_text = _text(pairs.get("出題形式")) if pairs.get("出題形式") else ""
    if format_text:
        question_format = re.split(r"[、,]", format_text, maxsplit=1)[0].strip()
        format_display_match = re.search(r"四肢択一[、,]\s*\d+問", format_text)
        format_display = (
            format_display_match.group(0) if format_display_match else format_text
        )
        result.append(
            _candidate(
                snapshot,
                "question_format",
                question_format,
                format_display,
                value_type="text",
                evidence=format_display,
            )
        )
        count = re.search(r"(\d+)\s*問", _digits(format_text))
        if count:
            result.append(
                _candidate(
                    snapshot,
                    "question_count",
                    int(count.group(1)),
                    count.group(0),
                    value_type="integer",
                    evidence=format_display,
                )
            )

    application_method = (
        _text(pairs.get("受験申込方法")) if pairs.get("受験申込方法") else ""
    )
    if application_method:
        result.append(
            _candidate(
                snapshot,
                "application_method",
                application_method,
                application_method,
                value_type="text",
            )
        )

    window = _text(pairs.get("受験申込期間")) if pairs.get("受験申込期間") else ""
    if window:
        web = re.search(
            r"WEB(?:申込)?[：:]\s*(令和\d+年\d+月\d+日)[^0-9]*(\d{1,2}):(\d{2})"
            r"\s*[～~]\s*(?:令和\d+年)?(\d{1,2})月(\d{1,2})日[^0-9]*(\d{1,2}):(\d{2})",
            window,
        )
        if web:
            start_date = _parse_era_date(web.group(1))
            end_year = int(start_date[:4]) if start_date else exam_year
            end_month = int(web.group(4))
            if start_date and end_month < int(start_date[5:7]):
                end_year += 1
            if start_date:
                result.append(
                    _candidate(
                        snapshot,
                        "application_open",
                        f"{start_date}T{int(web.group(2)):02d}:{int(web.group(3)):02d}:00+09:00",
                        f"{web.group(1)} {web.group(2)}:{web.group(3)}",
                        value_type="datetime",
                        exam_year=exam_year,
                        evidence=window,
                    )
                )
                result.append(
                    _candidate(
                        snapshot,
                        "application_deadline",
                        f"{end_year:04d}-{end_month:02d}-{int(web.group(5)):02d}T{int(web.group(6)):02d}:{int(web.group(7)):02d}:00+09:00",
                        f"令和{end_year - 2018}年{end_month:02d}月{int(web.group(5)):02d}日 {web.group(6)}:{web.group(7)}",
                        value_type="datetime",
                        exam_year=exam_year,
                        evidence=window,
                    )
                )

    fee_text = _text(pairs.get("受験手数料")) if pairs.get("受験手数料") else ""
    if fee_text:
        amount = re.search(r"([\d,]+)\s*円", _digits(fee_text))
        if amount:
            result.append(
                _candidate(
                    snapshot,
                    "fee",
                    int(amount.group(1).replace(",", "")),
                    amount.group(0),
                    value_type="money",
                    evidence=fee_text,
                )
            )

    result_text = _text(pairs.get("合格発表")) if pairs.get("合格発表") else ""
    result_date = _parse_era_date(result_text)
    if result_date:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                result_date,
                result_text,
                value_type="date",
                exam_year=int(result_date[:4]),
                evidence=result_text,
            )
        )

    return result


def _extract_exam_info(
    snapshot: ChintaiSnapshot,
) -> list[ChintaiFactCandidate]:
    text = _digits(re.sub(r"\s+", " ", snapshot.text))
    match = re.search(r"(\d+)\s*問\s*四肢択一式による筆記試験", text)
    if match is None:
        return []
    value = "筆記試験（四肢択一式・マークシート方式）"
    display = f"{match.group(1)}問 四肢択一式による筆記試験（マークシート方式）"
    return [
        _candidate(
            snapshot,
            "exam_method",
            value,
            display,
            value_type="text",
            evidence=display,
        )
    ]


def _extract_statistics(snapshot: ChintaiSnapshot) -> list[ChintaiFactCandidate]:
    text = _digits(re.sub(r"\s+", " ", snapshot.text))
    result: list[ChintaiFactCandidate] = []

    exam_text = re.search(r"試験日\s*(令和[^\s]+)", text)
    exam_date = _parse_era_date(exam_text.group(1)) if exam_text else None
    if exam_date:
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                exam_date,
                exam_text.group(1),
                value_type="date",
                exam_year=int(exam_date[:4]),
                exam_session=STATISTICS_EXAM_SESSION,
                evidence=exam_text.group(0),
            )
        )

    for fact_key, label in (
        ("applicants", "申込者数"),
        ("examinees", "受験者数"),
        ("passed", "合格者数"),
    ):
        match = re.search(label + r".{0,300}?全体\s*([\d,]+)\s*名", text)
        if match:
            result.append(
                _candidate(
                    snapshot,
                    fact_key,
                    int(match.group(1).replace(",", "")),
                    match.group(1) + "名",
                    value_type="integer",
                    exam_year=STATISTICS_EXAM_YEAR,
                    exam_session=STATISTICS_EXAM_SESSION,
                    evidence=match.group(0),
                )
            )

    rate = re.search(r"合格率.{0,300}?全体\s*([\d.]+)\s*%", text)
    if rate:
        result.append(
            _candidate(
                snapshot,
                "pass_rate",
                float(rate.group(1)),
                rate.group(1) + "%",
                value_type="decimal",
                exam_year=STATISTICS_EXAM_YEAR,
                exam_session=STATISTICS_EXAM_SESSION,
                evidence=rate.group(0),
            )
        )

    standard = re.search(
        r"合否判定基準\s*(50問中\d+問以上正解した者)\s*(（[^）]+）)?", text
    )
    if standard:
        value = standard.group(1) + (standard.group(2) or "")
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
            "令和7年度 賃貸不動産経営管理士試験の概要（公式統計PDF）",
            "公式統計PDF「令和7年度 賃貸不動産経営管理士試験の概要」",
            value_type="text",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence="令和7年度 賃貸不動産経営管理士試験の概要",
        )
    )
    return result
