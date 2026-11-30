"""Candidate-only parser for 情報処理安全確保支援士（IPA SC）official sources.

Every extractor returns *candidates* only. Approval is performed separately by
the local admin review service; this module never writes to PostgreSQL.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

from bs4 import BeautifulSoup
import pdfplumber


INFORMATION_SECURITY_SPECIALIST_SOURCES = {
    "source:information-security-specialist:exam": {
        "canonical_url": "https://www.ipa.go.jp/shiken/kubun/sc.html",
        "allowed_domain": "www.ipa.go.jp",
        "format": "html",
    },
    "source:information-security-specialist:schedule": {
        "canonical_url": "https://www.ipa.go.jp/shiken/2026/ap_koudo_sc_kikan.html",
        "allowed_domain": "www.ipa.go.jp",
        "format": "html",
    },
    "source:information-security-specialist:application": {
        "canonical_url": "https://www.ipa.go.jp/shiken/mousikomi/moushikomi.html",
        "allowed_domain": "www.ipa.go.jp",
        "format": "html",
    },
    "source:information-security-specialist:fee": {
        "canonical_url": "https://www.ipa.go.jp/shiken/mousikomi/schedule.html",
        "allowed_domain": "www.ipa.go.jp",
        "format": "html",
    },
    "source:information-security-specialist:outline-pdf": {
        "canonical_url": "https://www.ipa.go.jp/shiken/syllabus/rcu1hd00000141gq-att/youkou_ver5_6.pdf",
        "allowed_domain": "www.ipa.go.jp",
        "format": "pdf",
    },
    "source:information-security-specialist:eligibility": {
        "canonical_url": "https://cbt-s.com/examinee/ap_koudo_sc_r8cbt-faq/detail/9114.html",
        "allowed_domain": "cbt-s.com",
        "format": "html",
    },
    "source:information-security-specialist:statistics": {
        "canonical_url": "https://www.ipa.go.jp/news/2025/shiken_20251225.html",
        "allowed_domain": "www.ipa.go.jp",
        "format": "html",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "令和8年度後期"
STATISTICS_EXAM_YEAR = 2025
STATISTICS_EXAM_SESSION = "令和7年度秋期"
EXAM_LEVEL_ID = "information-security-specialist:single"

_COMPONENTS = (
    ("a1", "科目A-1"),
    ("a2", "科目A-2"),
    ("b", "科目B"),
)


@dataclass(frozen=True)
class InformationSecuritySpecialistSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class InformationSecuritySpecialistFactCandidate:
    fact_key: str
    normalized_value: object
    display_value: str
    source_id: str
    source_snapshot_id: str
    exam_year: int
    exam_session: str | None
    exam_level_id: str | None = EXAM_LEVEL_ID
    exam_component: str | None = None
    delivery_mode: str | None = None
    risk_level: str = "high"
    status: str = "pending_review"
    synthetic: bool = True
    value_type: str = "text"
    evidence_text: str | None = None


@dataclass(frozen=True)
class InformationSecuritySpecialistParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> InformationSecuritySpecialistSnapshot:
    if source_id not in INFORMATION_SECURITY_SPECIALIST_SOURCES:
        raise ValueError(f"unregistered 情報処理安全確保支援士 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return InformationSecuritySpecialistSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> InformationSecuritySpecialistSnapshot:
    if source_id not in INFORMATION_SECURITY_SPECIALIST_SOURCES:
        raise ValueError(f"unregistered 情報処理安全確保支援士 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if INFORMATION_SECURITY_SPECIALIST_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = _decode_html(content)
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return InformationSecuritySpecialistSnapshot(
        source_id, sha256(content).hexdigest(), text, synthetic
    )


def _decode_html(content: bytes) -> str:
    try:
        return content.decode("utf-8")
    except UnicodeDecodeError:
        return content.decode("shift_jis")


def _normalized(value: str) -> str:
    return unicodedata.normalize("NFKC", value)


def _squash(value: str) -> str:
    return re.sub(r"\s+", "", _normalized(value))


def _page_text(snapshot: InformationSecuritySpecialistSnapshot) -> str:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    for element in soup(["script", "style", "noscript"]):
        element.decompose()
    return _squash(soup.get_text(" ", strip=True))


def _date(year: str, month: str, day: str) -> str:
    return f"{int(year):04d}-{int(month):02d}-{int(day):02d}"


def _candidate(
    snapshot: InformationSecuritySpecialistSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str = CURRENT_EXAM_SESSION,
    exam_component: str | None = None,
    evidence: str | None = None,
) -> InformationSecuritySpecialistFactCandidate:
    return InformationSecuritySpecialistFactCandidate(
        fact_key=fact_key,
        normalized_value=normalized_value,
        display_value=display_value,
        source_id=snapshot.source_id,
        source_snapshot_id=snapshot.content_hash,
        exam_year=exam_year,
        exam_session=exam_session,
        exam_level_id=EXAM_LEVEL_ID,
        exam_component=exam_component,
        synthetic=snapshot.synthetic,
        value_type=value_type,
        evidence_text=evidence,
    )


def extract_candidates(
    snapshot: InformationSecuritySpecialistSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[
    list[InformationSecuritySpecialistFactCandidate],
    tuple[InformationSecuritySpecialistParseIssue, ...],
]:
    if snapshot.source_id == "source:information-security-specialist:exam":
        candidates = _extract_exam(snapshot, exam_year)
    elif snapshot.source_id == "source:information-security-specialist:schedule":
        candidates = _extract_schedule(snapshot, exam_year)
    elif snapshot.source_id == "source:information-security-specialist:application":
        candidates = _extract_application(snapshot, exam_year)
    elif snapshot.source_id == "source:information-security-specialist:fee":
        candidates = _extract_fee(snapshot, exam_year)
    elif snapshot.source_id == "source:information-security-specialist:outline-pdf":
        candidates = _extract_outline(snapshot, exam_year)
    elif snapshot.source_id == "source:information-security-specialist:eligibility":
        candidates = _extract_eligibility(snapshot, exam_year)
    elif snapshot.source_id == "source:information-security-specialist:statistics":
        candidates = _extract_statistics(snapshot, exam_year)
    else:
        candidates = []
    if not candidates:
        return [], (
            InformationSecuritySpecialistParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_exam(
    snapshot: InformationSecuritySpecialistSnapshot, exam_year: int
) -> list[InformationSecuritySpecialistFactCandidate]:
    text = _page_text(snapshot)
    result: list[InformationSecuritySpecialistFactCandidate] = []

    if "CBT方式" in text and "前期・後期" in text:
        value = "CBT方式（Computer Based Testing）"
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="実施方式・実施時期 2026年度はCBT方式により前期・後期に実施",
            )
        )

    if all(label in text for _component, label in _COMPONENTS):
        value = "／".join(label for _component, label in _COMPONENTS)
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="4.試験時間・出題形式・出題数(解答数) 科目A-1／科目A-2／科目B",
            )
        )

    for component, label in _COMPONENTS:
        match = re.search(
            re.escape(label)
            + r"試験時間(\d+)分出題形式(.+?)出題数・解答数出題数:(\d+)問解答数:(\d+)問",
            text,
        )
        if match is None:
            continue
        minutes = int(match.group(1))
        question_format = match.group(2)
        issued = int(match.group(3))
        answered = int(match.group(4))
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                minutes,
                f"{minutes}分",
                value_type="integer",
                exam_year=exam_year,
                exam_component=component,
                evidence=match.group(0),
            )
        )
        count_display = (
            f"出題数{issued}問（解答数{answered}問）"
            if issued != answered
            else f"{issued}問"
        )
        result.append(
            _candidate(
                snapshot,
                "question_count",
                issued,
                count_display,
                value_type="integer",
                exam_year=exam_year,
                exam_component=component,
                evidence=match.group(0),
            )
        )
        result.append(
            _candidate(
                snapshot,
                "question_format",
                question_format,
                question_format,
                value_type="text",
                exam_year=exam_year,
                exam_component=component,
                evidence=match.group(0),
            )
        )
    return result


def _extract_schedule(
    snapshot: InformationSecuritySpecialistSnapshot, exam_year: int
) -> list[InformationSecuritySpecialistFactCandidate]:
    text = _page_text(snapshot)
    result: list[InformationSecuritySpecialistFactCandidate] = []

    # The page lists 前期 first, then 後期, each with a SC block.  The navigation
    # also repeats 後期試験, so pick the last block: it is the published 後期
    # session for the current cycle.
    blocks = re.findall(
        r"情報処理安全確保支援士試験\(SC\)申込受付期間(.*?)\(注釈\)", text
    )
    block_text = blocks[-1] if blocks else None
    dates = (
        re.findall(r"(\d{4})年(\d{1,2})月(\d{1,2})日", block_text)
        if block_text
        else []
    )
    if len(dates) >= 6:
        open_date = _date(*dates[0])
        deadline = _date(*dates[1])
        a_start, a_end = _date(*dates[2]), _date(*dates[3])
        b_start, b_end = _date(*dates[4]), _date(*dates[5])
        result.append(
            _candidate(
                snapshot,
                "application_open",
                open_date,
                f"{int(dates[0][0])}年{int(dates[0][1])}月{int(dates[0][2])}日",
                value_type="date",
                exam_year=exam_year,
                evidence=block_text,
            )
        )
        result.append(
            _candidate(
                snapshot,
                "application_deadline",
                deadline,
                f"{int(dates[1][0])}年{int(dates[1][1])}月{int(dates[1][2])}日",
                value_type="date",
                exam_year=exam_year,
                evidence=block_text,
            )
        )
        schedule = f"科目A-1・A-2 {a_start}～{a_end}、科目B {b_start}～{b_end}"
        result.append(
            _candidate(
                snapshot,
                "exam_schedule",
                schedule,
                schedule,
                value_type="text",
                exam_year=exam_year,
                evidence=block_text,
            )
        )

    result_match = re.search(
        r"後期試験の合格発表は(\d{4})年(\d{1,2})月頃を予定", text
    )
    if result_match:
        value = f"{int(result_match.group(1))}年{int(result_match.group(2))}月頃（予定）"
        result.append(
            _candidate(
                snapshot,
                "result_date",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence=result_match.group(0),
            )
        )

    if "会場ごとに試験実施日や試験実施時間帯が異なります" in text and "予約枠" in text:
        value = "CBT会場ごとに実施日・時間帯が異なり、会場ごとの予約枠から選択（会場一覧は申込開始前に告知）"
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence=(
                    "会場ごとに試験実施日や試験実施時間帯が異なります。"
                    "受験者は会場ごとに設定された予約枠から自由に選択できます。"
                ),
            )
        )
    return result


def _extract_application(
    snapshot: InformationSecuritySpecialistSnapshot, exam_year: int
) -> list[InformationSecuritySpecialistFactCandidate]:
    text = _page_text(snapshot)
    if (
        "受験申込み時に、ご自身で、試験日時、試験会場を選択" not in text
        or "CBT" not in text
    ):
        return []
    value = "CBT申込（受験者登録後、試験日時・試験会場を選択）"
    return [
        _candidate(
            snapshot,
            "application_method",
            value,
            value,
            value_type="text",
            exam_year=exam_year,
            evidence="受験申込み時に、ご自身で、試験日時、試験会場を選択していただきます。",
        )
    ]


def _extract_fee(
    snapshot: InformationSecuritySpecialistSnapshot, exam_year: int
) -> list[InformationSecuritySpecialistFactCandidate]:
    text = _page_text(snapshot)
    match = re.search(
        r"受験手数料([\d,]+)円\(情報処理技術者試験は消費税込み。"
        r"情報処理安全確保支援士試験は非課税。\)",
        text,
    )
    if match is None:
        return []
    amount = int(match.group(1).replace(",", ""))
    return [
        _candidate(
            snapshot,
            "fee",
            amount,
            f"{amount:,}円（非課税）",
            value_type="money",
            exam_year=exam_year,
            evidence=match.group(0),
        )
    ]


def _extract_outline(
    snapshot: InformationSecuritySpecialistSnapshot, exam_year: int
) -> list[InformationSecuritySpecialistFactCandidate]:
    text = _squash(snapshot.text)
    # The exam-name cell spans three table rows, so pdfplumber prints 科目A-1
    # before the name and 科目A-2／科目B after it.  Pick the occurrence whose
    # surrounding window actually carries the three 100点満点／60点 rows.
    best_window = ""
    start = text.find("情報処理安全確保支援士試験")
    while start >= 0:
        window = text[max(0, start - 60) : start + 120]
        if window.count("100点満点60点") > best_window.count("100点満点60点"):
            best_window = window
        start = text.find("情報処理安全確保支援士試験", start + 1)
    if best_window.count("100点満点60点") < 3:
        return []
    result: list[InformationSecuritySpecialistFactCandidate] = []
    for component, label in _COMPONENTS:
        evidence = f"{label} 100点満点 60点"
        if component in {"a1", "a2"}:
            value = "100点満点中60点以上（科目A-1・A-2の基準点未達なら科目Bは採点せず不合格）"
        else:
            value = "100点満点中60点以上"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component=component,
                evidence=evidence,
            )
        )
    return result


def _extract_eligibility(
    snapshot: InformationSecuritySpecialistSnapshot, exam_year: int
) -> list[InformationSecuritySpecialistFactCandidate]:
    text = _page_text(snapshot)
    if "年齢や国籍等を含め受験する上での制限はありません" not in text:
        return []
    value = "年齢・国籍等を含め受験上の制限なし（どの試験区分でも受験可能）"
    return [
        _candidate(
            snapshot,
            "eligibility",
            value,
            value,
            value_type="text",
            exam_year=exam_year,
            evidence=(
                "年齢や国籍等を含め受験する上での制限はありません。"
                "また、どの試験区分でも受験いただけます。"
            ),
        )
    ]


def _extract_statistics(
    snapshot: InformationSecuritySpecialistSnapshot, exam_year: int
) -> list[InformationSecuritySpecialistFactCandidate]:
    text = _page_text(snapshot)
    match = re.search(
        r"情報処理安全確保支援士試験"
        r"(\d{1,3}(?:,\d{3})*)(\d{1,3}(?:,\d{3})*)(\d{1,3}(?:,\d{3})*)"
        r"([\d.]+)%([\d.]+)歳",
        text,
    )
    if match is None:
        return []
    applicants = int(match.group(1).replace(",", ""))
    examinees = int(match.group(2).replace(",", ""))
    passed = int(match.group(3).replace(",", ""))
    pass_rate = float(match.group(4))
    evidence = match.group(0)
    result = [
        _candidate(
            snapshot,
            "applicants",
            applicants,
            f"{applicants:,}人",
            value_type="integer",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence=evidence,
        ),
        _candidate(
            snapshot,
            "examinees",
            examinees,
            f"{examinees:,}人",
            value_type="integer",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence=evidence,
        ),
        _candidate(
            snapshot,
            "passed",
            passed,
            f"{passed:,}人",
            value_type="integer",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence=evidence,
        ),
        _candidate(
            snapshot,
            "pass_rate",
            pass_rate,
            f"{pass_rate:.1f}%",
            value_type="decimal",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence=evidence,
        ),
        _candidate(
            snapshot,
            "statistics_methodology",
            "令和7年度秋期 情報処理安全確保支援士試験の応募者数・受験者数・合格者数・合格率",
            "令和7年度秋期 情報処理安全確保支援士試験の応募者数・受験者数・合格者数・合格率",
            value_type="text",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence=evidence,
        ),
    ]
    return result
