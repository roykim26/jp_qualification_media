"""Candidate-only parser for 2級建築施工管理技士 official sources.

The 令和8年度 後期 exam has two components on one day: ``first`` (マークシート)
and ``second`` (四肢択一＋記述).  Facts are scoped by ``exam_component``.  The
第二次検定 has three 検定種別 (建築・躯体・仕上げ); they share time, format and
passing standard, so the track is recorded inside ``exam_subjects`` rather than
inventing a new dimension.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

from bs4 import BeautifulSoup
import pdfplumber


KENCHIKU_2_SOURCES = {
    "source:kenchiku-2:overview": {
        "canonical_url": "https://www.fcip-shiken.jp/ken2/",
        "allowed_domain": "www.fcip-shiken.jp",
        "format": "html",
    },
    "source:kenchiku-2:first-guide": {
        "canonical_url": "https://www.fcip-shiken.jp/pdf/r08_2K_1jik_tebiki.pdf",
        "allowed_domain": "www.fcip-shiken.jp",
        "format": "pdf",
    },
    "source:kenchiku-2:second-guide": {
        "canonical_url": "https://www.fcip-shiken.jp/pdf/r08_2K_2ji_tebiki.pdf",
        "allowed_domain": "www.fcip-shiken.jp",
        "format": "pdf",
    },
    "source:kenchiku-2:questions": {
        "canonical_url": "https://www.fcip-shiken.jp/pdf/r08_2kg_mondai.pdf",
        "allowed_domain": "www.fcip-shiken.jp",
        "format": "pdf",
    },
    "source:kenchiku-2:second-questions": {
        "canonical_url": "https://www.fcip-shiken.jp/pdf/r08_2kj_mondai.pdf",
        "allowed_domain": "www.fcip-shiken.jp",
        "format": "pdf",
    },
    "source:kenchiku-2:new-guide": {
        "canonical_url": "https://www.fcip-shiken.jp/pdf/new-qualification-apply-2nd.pdf",
        "allowed_domain": "www.fcip-shiken.jp",
        "format": "pdf",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "令和8年度後期"
EXAM_LEVEL_ID = "kenchiku-2:single"

_TILDE = r"[〜～~]"
_TIME = r"試験時間[^0-9]{0,10}(\d{1,2})時(\d{2})分[^0-9]{1,6}(\d{1,2})時(\d{2})分"


@dataclass(frozen=True)
class Kenchiku2Snapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class Kenchiku2FactCandidate:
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
class Kenchiku2ParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> Kenchiku2Snapshot:
    if source_id not in KENCHIKU_2_SOURCES:
        raise ValueError(f"unregistered 2級建築 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return Kenchiku2Snapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> Kenchiku2Snapshot:
    if source_id not in KENCHIKU_2_SOURCES:
        raise ValueError(f"unregistered 2級建築 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if KENCHIKU_2_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = _decode_html(content)
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return Kenchiku2Snapshot(
        source_id, sha256(content).hexdigest(), text, synthetic
    )


def _decode_html(content: bytes) -> str:
    try:
        return content.decode("utf-8")
    except UnicodeDecodeError:
        return content.decode("shift_jis")


def _squash(value: str) -> str:
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", value))


def _page_text(snapshot: Kenchiku2Snapshot) -> str:
    if KENCHIKU_2_SOURCES[snapshot.source_id]["format"] == "pdf":
        return _squash(snapshot.text)
    soup = BeautifulSoup(snapshot.text, "html.parser")
    for element in soup(["script", "style", "noscript"]):
        element.decompose()
    return _squash(soup.get_text(" ", strip=True))


def _date(year: str, month: str, day: str) -> str:
    return f"{int(year):04d}-{int(month):02d}-{int(day):02d}"


def _minutes(text: str) -> int | None:
    match = re.search(_TIME, text)
    if match is None:
        return None
    start = int(match.group(1)) * 60 + int(match.group(2))
    end = int(match.group(3)) * 60 + int(match.group(4))
    return end - start if end > start else None


def _candidate(
    snapshot: Kenchiku2Snapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_component: str | None = None,
    evidence: str | None = None,
) -> Kenchiku2FactCandidate:
    return Kenchiku2FactCandidate(
        fact_key=fact_key,
        normalized_value=normalized_value,
        display_value=display_value,
        source_id=snapshot.source_id,
        source_snapshot_id=snapshot.content_hash,
        exam_year=exam_year,
        exam_session=CURRENT_EXAM_SESSION,
        exam_level_id=EXAM_LEVEL_ID,
        exam_component=exam_component,
        synthetic=snapshot.synthetic,
        value_type=value_type,
        evidence_text=evidence,
    )


def extract_candidates(
    snapshot: Kenchiku2Snapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[
    list[Kenchiku2FactCandidate],
    tuple[Kenchiku2ParseIssue, ...],
]:
    if snapshot.source_id == "source:kenchiku-2:overview":
        candidates = _extract_overview(snapshot, exam_year)
    elif snapshot.source_id == "source:kenchiku-2:first-guide":
        candidates = _extract_first_guide(snapshot, exam_year)
    elif snapshot.source_id == "source:kenchiku-2:second-guide":
        candidates = _extract_second_guide(snapshot, exam_year)
    elif snapshot.source_id == "source:kenchiku-2:questions":
        candidates = _extract_questions(snapshot, exam_year)
    elif snapshot.source_id == "source:kenchiku-2:second-questions":
        candidates = _extract_second_questions(snapshot, exam_year)
    elif snapshot.source_id == "source:kenchiku-2:new-guide":
        candidates = _extract_new_guide(snapshot, exam_year)
    else:
        candidates = []
    if not candidates:
        return [], (
            Kenchiku2ParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_overview(
    snapshot: Kenchiku2Snapshot, exam_year: int
) -> list[Kenchiku2FactCandidate]:
    text = _page_text(snapshot)
    result: list[Kenchiku2FactCandidate] = []

    window = re.search(
        r"6月29日\([^)]*\)" + _TILDE + r"7月27日\([^)]*\)", text
    )
    if window:
        result.append(
            _candidate(
                snapshot,
                "application_open",
                "2026-06-29",
                "2026年6月29日",
                value_type="date",
                exam_year=exam_year,
                evidence=window.group(0),
            )
        )
        result.append(
            _candidate(
                snapshot,
                "application_deadline",
                "2026-07-27",
                "2026年7月27日",
                value_type="date",
                exam_year=exam_year,
                evidence=window.group(0),
            )
        )

    exam_date = re.search(r"11月8日\([^)]*\)", text)
    if exam_date:
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                "2026-11-08",
                "2026年11月8日（第一次検定・第二次検定 同日）",
                value_type="date",
                exam_year=exam_year,
                evidence=exam_date.group(0),
            )
        )

    first_result = re.search(r"12月21日\([^)]*\)", text)
    if first_result:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                "2026-12-21",
                "2026年12月21日",
                value_type="date",
                exam_year=exam_year,
                exam_component="first",
                evidence=first_result.group(0),
            )
        )

    second_result = re.search(r"令和9年2月5日\([^)]*\)", text)
    if second_result:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                "2027-02-05",
                "2027年2月5日",
                value_type="date",
                exam_year=exam_year,
                exam_component="second",
                evidence=second_result.group(0),
            )
        )

    fee = re.search(r"第一次・第二次検定:?(12,300)円\(非課税\)", text)
    if fee:
        amount = int(fee.group(1).replace(",", ""))
        result.append(
            _candidate(
                snapshot,
                "fee",
                amount,
                "12,300円（第一次・第二次同時。第一次のみ6,150円／第二次のみ6,150円／非課税）",
                value_type="money",
                exam_year=exam_year,
                evidence=fee.group(0),
            )
        )

    if "インターネット" in text and "書面" in text:
        value = (
            "インターネット（第一次検定のみ・新受検資格）／"
            "書面（第一次・第二次同時、第二次検定のみ／同時申請は旧受検資格のみ）"
        )
        result.append(
            _candidate(
                snapshot,
                "application_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="新受検資格はインターネット申請、同時申請は書面申請",
            )
        )

    if "後期:札幌" in text and "13地区" not in text:
        venue = re.search(
            r"後期:([^。]*?)(?:\(学校申請者向けに、上記以外に8試験地を設置\))?",
            text,
        )
        value = (
            "後期：札幌・青森・仙台・東京・新潟・金沢・名古屋・大阪・広島・高松・福岡・鹿児島・沖縄の13地区。"
            "学校申請者向けに上記以外の8試験地を設置。"
        )
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="後期:札幌・青森・仙台・東京・新潟・金沢・名古屋・大阪・広島・高松・福岡・鹿児島・沖縄(学校申請者向けに、上記以外に8試験地を設置)",
            )
        )

    if "満17歳以上" in text:
        value = "令和8年度に満17歳以上（生年月日が平成22年4月1日以前）"
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="first",
                evidence="試験実施年度に満17歳以上となる者",
            )
        )
    return result


def _extract_first_guide(
    snapshot: Kenchiku2Snapshot, exam_year: int
) -> list[Kenchiku2FactCandidate]:
    text = _page_text(snapshot)
    result: list[Kenchiku2FactCandidate] = []

    if "マークシート方式" in text and "四肢択一" in text:
        value = "筆記試験（マークシート方式：四肢択一・五肢択一）"
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="first",
                evidence="解答はマークシート方式。四肢択一・五肢択一。",
            )
        )

    if "建築学等" in text and "施工管理法" in text and "法規" in text:
        value = "建築学等（四肢択一）／施工管理法（四肢択一・五肢択一）／法規（四肢択一）"
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="first",
                evidence="検定科目：建築学等、施工管理法、法規",
            )
        )

    if "第一次検定60%以上" in text:
        value = "得点60%以上"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="first",
                evidence="第一次検定 60%以上",
            )
        )
    return result


def _extract_second_guide(
    snapshot: Kenchiku2Snapshot, exam_year: int
) -> list[Kenchiku2FactCandidate]:
    text = _page_text(snapshot)
    result: list[Kenchiku2FactCandidate] = []

    if "四肢択一" in text and "記述" in text:
        value = "筆記試験（四肢択一・マークシート＋記述）"
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="second",
                evidence="施工管理法：知識は四肢択一（マークシート）、能力は記述。",
            )
        )

    if "建築" in text and "躯体" in text and "仕上げ" in text and "記述" in text:
        value = "施工管理法（種別：建築・躯体・仕上げ／知識は四肢択一、能力は記述）"
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="second",
                evidence="第二次検定は建築・躯体・仕上げの3種別",
            )
        )

    if "第二次検定60%以上" in text:
        value = "得点60%以上"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="second",
                evidence="第二次検定 60%以上",
            )
        )
    return result


def _extract_questions(
    snapshot: Kenchiku2Snapshot, exam_year: int
) -> list[Kenchiku2FactCandidate]:
    text = _page_text(snapshot)
    mandatory_patterns = [
        r"No\.1〕から〔No\.4〕までの4問題",
        r"No\.15〕から〔No\.17〕までの3問題",
        r"No\.28〕から〔No\.37〕までの10問題",
        r"No\.38〕から〔No\.42〕までの5問題",
    ]
    selected_patterns = [
        r"No\.5〕から〔No\.14〕までの10問題のうちから,?5問題",
        r"No\.18〕から〔No\.27〕までの10問題のうちから,?7問題",
        r"No\.43〕から〔No\.50〕までの8問題のうちから,?6問題",
    ]
    if not all(re.search(pattern, text) for pattern in mandatory_patterns + selected_patterns):
        return []
    mandatory = 4 + 3 + 10 + 5
    selected = 5 + 7 + 6
    total = mandatory + selected
    display = f"{total}問（必須{mandatory}問・選択{selected}問）"
    facts = [
        _candidate(
            snapshot,
            "question_count",
            total,
            display,
            value_type="integer",
            exam_year=exam_year,
            exam_component="first",
            evidence="No.1〜4全問、No.5〜14から5問、No.15〜17全問、No.18〜27から7問、No.28〜37全問、No.38〜42全問、No.43〜50から6問",
        )
    ]
    minutes = _minutes(text)
    if minutes:
        facts.append(
            _candidate(
                snapshot,
                "exam_time",
                minutes,
                f"{minutes}分（10:15～12:45）",
                value_type="integer",
                exam_year=exam_year,
                exam_component="first",
                evidence="試験時間は，10時15分から12時45分です。",
            )
        )
    return facts


def _extract_second_questions(
    snapshot: Kenchiku2Snapshot, exam_year: int
) -> list[Kenchiku2FactCandidate]:
    text = _page_text(snapshot)
    minutes = _minutes(text)
    if not minutes:
        return []
    return [
        _candidate(
            snapshot,
            "exam_time",
            minutes,
            f"{minutes}分（14:15～16:15）",
            value_type="integer",
            exam_year=exam_year,
            exam_component="second",
            evidence="試験時間は，14時15分から16時15分です。",
        )
    ]


def _extract_new_guide(
    snapshot: Kenchiku2Snapshot, exam_year: int
) -> list[Kenchiku2FactCandidate]:
    text = _page_text(snapshot)
    if not ("2級建築施工管理技術検定第一次検定合格後、実務経験3年以上" in text):
        return []
    value = (
        "2級建築1次合格後3年以上／1級建築1次合格後1年以上／"
        "一級建築士試験合格後1年以上"
    )
    return [
        _candidate(
            snapshot,
            "eligibility",
            value,
            value,
            value_type="text",
            exam_year=exam_year,
            exam_component="second",
            evidence="新受検資格 第二次検定受検資格 区分1〜3",
        )
    ]
