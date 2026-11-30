"""Candidate-only parser for 介護福祉士 official sources.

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


KAIGO_SOURCES = {
    "source:kaigo-fukushishi:exam": {
        "canonical_url": "https://www.sssc.or.jp/kaigo/tetsuzuki.html",
        "allowed_domain": "www.sssc.or.jp",
        "format": "html",
    },
    "source:kaigo-fukushishi:criteria": {
        "canonical_url": "https://www.sssc.or.jp/kaigo/kijun/kijun_02.html",
        "allowed_domain": "www.sssc.or.jp",
        "format": "html",
    },
    "source:kaigo-fukushishi:part": {
        "canonical_url": "https://www.sssc.or.jp/kaigo/info/info_part.html",
        "allowed_domain": "www.sssc.or.jp",
        "format": "html",
    },
    "source:kaigo-fukushishi:r07-results": {
        "canonical_url": "https://www.sssc.or.jp/kaigo/past_exam/pdf/no38/k_happyou.pdf",
        "allowed_domain": "www.sssc.or.jp",
        "format": "pdf",
    },
    "source:kaigo-fukushishi:r07-criteria": {
        "canonical_url": "https://www.sssc.or.jp/kaigo/past_exam/pdf/no38/k_kijun_seitou.pdf",
        "allowed_domain": "www.sssc.or.jp",
        "format": "pdf",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "第39回"
STATISTICS_EXAM_YEAR = 2025
STATISTICS_EXAM_SESSION = "第38回"

_JAPANESE_ERA_OFFSET = {"令和": 2018, "平成": 1988}
_FULLWIDTH = str.maketrans("０１２３４５６７８９，．％：", "0123456789,.%:")
_ERA_DATE = r"(令和|平成)\s*(元|\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日"
_DATE_PATTERN = re.compile(_ERA_DATE)
_AREAS = {"人間と社会", "介護", "こころとからだのしくみ", "医療的ケア", "全領域"}


@dataclass(frozen=True)
class KaigoSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class KaigoFactCandidate:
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
class KaigoParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> KaigoSnapshot:
    if source_id not in KAIGO_SOURCES:
        raise ValueError(f"unregistered 介護福祉士 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return KaigoSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> KaigoSnapshot:
    if source_id not in KAIGO_SOURCES:
        raise ValueError(f"unregistered 介護福祉士 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if KAIGO_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = content.decode("utf-8")
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return KaigoSnapshot(source_id, sha256(content).hexdigest(), text, synthetic)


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
    snapshot: KaigoSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str = CURRENT_EXAM_SESSION,
    evidence: str | None = None,
) -> KaigoFactCandidate:
    return KaigoFactCandidate(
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
    snapshot: KaigoSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[list[KaigoFactCandidate], tuple[KaigoParseIssue, ...]]:
    if snapshot.source_id == "source:kaigo-fukushishi:exam":
        candidates = _extract_exam(snapshot)
    elif snapshot.source_id == "source:kaigo-fukushishi:criteria":
        candidates = _extract_criteria(snapshot)
    elif snapshot.source_id == "source:kaigo-fukushishi:r07-results":
        candidates = _extract_results(snapshot)
    elif snapshot.source_id == "source:kaigo-fukushishi:r07-criteria":
        candidates = _extract_past_criteria(snapshot)
    else:
        candidates = []
    if not candidates:
        return [], (
            KaigoParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_subjects(snapshot: KaigoSnapshot) -> list[str]:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    for table in soup.find_all("table"):
        rows = [
            [_compact(cell.get_text(" ", strip=True)) for cell in row.find_all(["th", "td"])]
            for row in table.find_all("tr")
        ]
        if not rows or not any("試験科目" in cell for cell in rows[0]):
            continue
        subjects: list[str] = []
        for cells in rows[1:]:
            if len(cells) >= 4 and cells[2] in {"A", "B", "C"}:
                subject = cells[3]
            elif len(cells) == 3 and cells[0] in {"A", "B", "C"}:
                subject = cells[1]
            elif len(cells) == 2 and cells[1] in _AREAS:
                subject = cells[0]
            else:
                continue
            if subject and subject not in subjects:
                subjects.append(subject)
        if len(subjects) >= 13:
            return subjects
    return []


def _extract_exam(snapshot: KaigoSnapshot) -> list[KaigoFactCandidate]:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    text = _compact(soup.get_text(" ", strip=True))
    result: list[KaigoFactCandidate] = []

    exam = re.search(
        r"試験日\s*(" + _ERA_DATE + r"\s*（[^）]+）)", text
    )
    exam_date = _parse_era_date(exam.group(1)) if exam else None
    if exam_date:
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                exam_date,
                re.sub(r"\s+", "", exam.group(1)),
                value_type="date",
                evidence=exam.group(0),
            )
        )

    window = re.search(
        r"受験申し込み受付期間\s*[：:]?\s*("
        + _ERA_DATE
        + r"\s*（[^）]+）)\s*から\s*(\d+)月(\d+)日（([^）]+)）",
        text,
    )
    if window:
        start_date = _parse_era_date(window.group(1))
        if start_date:
            end_year = start_date[:4]
            end_date = f"{end_year}-{int(window.group(6)):02d}-{int(window.group(7)):02d}"
            start_label = re.sub(r"\s+", "", window.group(1))
            era_year = re.match(r"(?:令和|平成)\d+年", start_label).group(0)
            result.append(
                _candidate(
                    snapshot,
                    "application_open",
                    start_date,
                    f"{start_label}～{int(window.group(6))}月{int(window.group(7))}日（{window.group(8)}）",
                    value_type="date",
                    evidence=window.group(0),
                )
            )
            result.append(
                _candidate(
                    snapshot,
                    "application_deadline",
                    end_date,
                    f"{era_year}{int(window.group(6))}月{int(window.group(7))}日（{window.group(8)}）",
                    value_type="date",
                    evidence=window.group(0),
                )
            )

    if "インターネット受験申し込み" in text:
        result.append(
            _candidate(
                snapshot,
                "application_method",
                "インターネット受験申し込み",
                "インターネット受験申し込み",
                value_type="text",
            )
        )

    fee = re.search(r"受験手数料\s*([\d,]+)\s*円", text)
    if fee:
        result.append(
            _candidate(
                snapshot,
                "fee",
                int(fee.group(1).replace(",", "")),
                f"{fee.group(1)}円",
                value_type="money",
                evidence=fee.group(0),
            )
        )

    count = re.search(r"出題数は、?\s*(\d+)問", text)
    if count:
        result.append(
            _candidate(
                snapshot,
                "question_count",
                int(count.group(1)),
                f"{count.group(1)}問",
                value_type="integer",
                evidence=count.group(0),
            )
        )

    form = re.search(r"出題形式は\s*(.+?)です。", text)
    if form:
        value = form.group(1).strip()
        result.append(
            _candidate(
                snapshot,
                "question_format",
                value,
                value,
                value_type="text",
                evidence=form.group(0),
            )
        )

    display_form = form.group(1).strip() if form else "五肢択一を基本とする多肢選択形式"
    result.append(
        _candidate(
            snapshot,
            "exam_method",
            f"筆記試験（{display_form}）",
            f"筆記試験（{display_form}）",
            value_type="text",
            evidence=form.group(0) if form else None,
        )
    )

    morning = re.search(
        r"午前の試験\s*(\d{1,2})時(\d{2})分\s*[～~]\s*(\d{1,2})時(\d{2})分", text
    )
    afternoon = re.search(
        r"午後の試験\s*(\d{1,2})時(\d{2})分\s*[～~]\s*(\d{1,2})時(\d{2})分", text
    )
    if morning and afternoon:
        schedule = (
            f"Aパート {int(morning.group(1)):02d}:{morning.group(2)}～"
            f"{int(morning.group(3)):02d}:{morning.group(4)}／"
            f"B・Cパート {int(afternoon.group(1)):02d}:{afternoon.group(2)}～"
            f"{int(afternoon.group(3)):02d}:{afternoon.group(4)}（全パート受験）"
        )
        result.append(
            _candidate(
                snapshot,
                "exam_schedule",
                schedule,
                schedule,
                value_type="text",
                evidence=morning.group(0) + " " + afternoon.group(0),
            )
        )

    subjects = _extract_subjects(snapshot)
    if subjects:
        joined = "・".join(subjects)
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                joined,
                joined,
                value_type="text",
                evidence=f"{len(subjects)}科目",
            )
        )

    eligibility = (
        "8区分（養成施設卒業、実務経験3年以上＋実務者研修修了、"
        "福祉系高校卒業、EPA候補者等）"
    )
    if "受験資格（概要）" in text:
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                eligibility,
                eligibility,
                value_type="text",
                evidence="受験資格（概要）8区分",
            )
        )

    venue = re.search(r"試験地（(\d+)試験地）\s*(.+?)\s*試験予定会場", text)
    if venue:
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                f"{venue.group(1)}試験地",
                f"{venue.group(1)}試験地",
                value_type="text",
                evidence=venue.group(0)[:300],
            )
        )

    result_date_match = re.search(
        r"合格発表\s*(" + _ERA_DATE + r"\s*（[^）]+）)", text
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

    return result


def _extract_criteria(snapshot: KaigoSnapshot) -> list[KaigoFactCandidate]:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    text = _compact(soup.get_text(" ", strip=True))
    result: list[KaigoFactCandidate] = []

    ratio = re.search(r"総得点の(\d+)[%％]程度", text)
    full = re.search(r"1問1点の(\d+)点満点", text)
    parts = re.search(
        r"Aパートは(\d+)点、Bパートは(\d+)点、Cパートは(\d+)点", text
    )
    if ratio and full and parts:
        a, b, c = (int(value) for value in parts.groups())
        value = (
            f"総得点{ratio.group(1)}%程度を難易度で補正した合格基準点以上、"
            f"かつ11試験科目群すべてで得点"
            f"（パート合格：A{a}点・B{b}点・C{c}点の{full.group(1)}点満点、"
            f"合格パートは翌々年まで有効）"
        )
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                evidence="合格基準（1）ア・イ、パート別内訳表、注意1・2",
            )
        )
        scoring = (
            f"1問1点、{full.group(1)}点満点"
            f"（Aパート{a}点、Bパート{b}点、Cパート{c}点）"
        )
        result.append(
            _candidate(
                snapshot,
                "scoring_method",
                scoring,
                scoring,
                value_type="text",
                evidence="パート別内訳表、注意1",
            )
        )

    return result


def _extract_results(snapshot: KaigoSnapshot) -> list[KaigoFactCandidate]:
    text = _compact(snapshot.text)
    result: list[KaigoFactCandidate] = []

    exam = re.search(r"試\s*験\s*日\s*(" + _ERA_DATE + r"\s*（[^）]+）)", text)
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
        ("examinees", r"受験者\s*数"),
        ("passed", r"合格者\s*数"),
    ):
        match = re.search(label + r"\s*([\d,]+)\s*人", text)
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

    rate = re.search(r"合\s*格率\s*([\d.]+)\s*[%％]", text)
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

    result.append(
        _candidate(
            snapshot,
            "statistics_methodology",
            "第38回介護福祉士国家試験の合格発表について（公式PDF）",
            "公式PDF「第38回介護福祉士国家試験の合格発表について」",
            value_type="text",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence="第38回介護福祉士国家試験の合格発表について",
        )
    )
    return result


def _extract_past_criteria(snapshot: KaigoSnapshot) -> list[KaigoFactCandidate]:
    text = _compact(snapshot.text)
    standard = re.search(
        r"総得点(\d+)点に対し、得点(\d+)点以上", text
    )
    parts = re.search(
        r"A\s*パート\s*([\d.]+)点、B\s*パート\s*([\d.]+)点、\s*C\s*パート\s*([\d.]+)点",
        text,
    )
    if standard is None:
        return []
    value = (
        f"{standard.group(1)}点中{standard.group(2)}点以上"
        "（総得点の60%程度を難易度で補正）、11科目群すべてで得点"
    )
    if parts:
        value += (
            f"（パート合格基準：A{parts.group(1)}点・"
            f"B{parts.group(2)}点・C{parts.group(3)}点）"
        )
    return [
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
    ]
