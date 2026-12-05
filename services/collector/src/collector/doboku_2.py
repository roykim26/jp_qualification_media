"""Candidate-only parser for 2級土木施工管理技士 official sources.

The 令和8年度 exam has two components that share one test day:
``first`` (択一式・マークシート) and ``second`` (記述式).  Facts are scoped by
``exam_component``; the main 種別 is 土木.  Additional 種別 (鋼構造物塗装,
薬液注入) only narrow the venue list and are recorded inside ``venue_rule``
instead of inventing a separate exam-track dimension.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

from bs4 import BeautifulSoup
import pdfplumber


DOBOKU_2_SOURCES = {
    "source:doboku-2:overview": {
        "canonical_url": "https://www.jctc.jp/exam/doboku-2/",
        "allowed_domain": "www.jctc.jp",
        "format": "html",
    },
    "source:doboku-2:first-guide": {
        "canonical_url": "https://www.jctc.jp/kentei/themes/tebiki_2d01_08.pdf",
        "allowed_domain": "www.jctc.jp",
        "format": "pdf",
    },
    "source:doboku-2:second-guide": {
        "canonical_url": "https://www.jctc.jp/kentei/themes/tebiki_2d04_08_new.pdf",
        "allowed_domain": "www.jctc.jp",
        "format": "pdf",
    },
    "source:doboku-2:questions": {
        "canonical_url": "https://www.jctc.jp/wjctcp/wp-content/uploads/2026/10/20261026d_mondaia1.pdf",
        "allowed_domain": "www.jctc.jp",
        "format": "pdf",
    },
    "source:doboku-2:standard": {
        "canonical_url": "https://www.mlit.go.jp/tochi_fudousan_kensetsugyo/const/content/002048590.pdf",
        "allowed_domain": "www.mlit.go.jp",
        "format": "pdf",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "令和8年度後期"
EXAM_LEVEL_ID = "doboku-2:single"

_TILDE = r"[〜～~]"
_TIME = r"試験時間(\d{1,2})時(\d{2})分" + _TILDE + r"(\d{1,2})時(\d{2})分"


@dataclass(frozen=True)
class Doboku2Snapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class Doboku2FactCandidate:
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
class Doboku2ParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> Doboku2Snapshot:
    if source_id not in DOBOKU_2_SOURCES:
        raise ValueError(f"unregistered 2級土木 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return Doboku2Snapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> Doboku2Snapshot:
    if source_id not in DOBOKU_2_SOURCES:
        raise ValueError(f"unregistered 2級土木 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if DOBOKU_2_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = _decode_html(content)
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return Doboku2Snapshot(
        source_id, sha256(content).hexdigest(), text, synthetic
    )


def _decode_html(content: bytes) -> str:
    try:
        return content.decode("utf-8")
    except UnicodeDecodeError:
        return content.decode("shift_jis")


def _squash(value: str) -> str:
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", value))


def _page_text(snapshot: Doboku2Snapshot) -> str:
    if DOBOKU_2_SOURCES[snapshot.source_id]["format"] == "pdf":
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
    snapshot: Doboku2Snapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_component: str | None = None,
    evidence: str | None = None,
) -> Doboku2FactCandidate:
    return Doboku2FactCandidate(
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
    snapshot: Doboku2Snapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[
    list[Doboku2FactCandidate],
    tuple[Doboku2ParseIssue, ...],
]:
    if snapshot.source_id == "source:doboku-2:overview":
        candidates = _extract_overview(snapshot, exam_year)
    elif snapshot.source_id == "source:doboku-2:first-guide":
        candidates = _extract_first_guide(snapshot, exam_year)
    elif snapshot.source_id == "source:doboku-2:second-guide":
        candidates = _extract_second_guide(snapshot, exam_year)
    elif snapshot.source_id == "source:doboku-2:questions":
        candidates = _extract_questions(snapshot, exam_year)
    elif snapshot.source_id == "source:doboku-2:standard":
        candidates = _extract_standard(snapshot, exam_year)
    else:
        candidates = []
    if not candidates:
        return [], (
            Doboku2ParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_overview(
    snapshot: Doboku2Snapshot, exam_year: int
) -> list[Doboku2FactCandidate]:
    text = _page_text(snapshot)
    result: list[Doboku2FactCandidate] = []

    window = re.search(
        r"7月(\d{1,2})日\([^)]*\)" + _TILDE + r"7月(\d{1,2})日\([^)]*\)", text
    )
    if window:
        open_date = _date("2026", "7", window.group(1))
        deadline = _date("2026", "7", window.group(2))
        result.append(
            _candidate(
                snapshot,
                "application_open",
                open_date,
                f"2026年7月{int(window.group(1))}日",
                value_type="date",
                exam_year=exam_year,
                evidence=window.group(0),
            )
        )
        result.append(
            _candidate(
                snapshot,
                "application_deadline",
                deadline,
                f"2026年7月{int(window.group(2))}日",
                value_type="date",
                exam_year=exam_year,
                evidence=window.group(0),
            )
        )

    exam_date = re.search(r"10月25日\([^)]*\)", text)
    if exam_date:
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                "2026-10-25",
                "2026年10月25日（第一次検定・第二次検定 同日）",
                value_type="date",
                exam_year=exam_year,
                evidence=exam_date.group(0),
            )
        )

    first_result = re.search(r"令和8年12月(\d{1,2})日\([^)]*\)", text)
    if first_result:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                _date("2026", "12", first_result.group(1)),
                f"2026年12月{int(first_result.group(1))}日",
                value_type="date",
                exam_year=exam_year,
                exam_component="first",
                evidence=first_result.group(0),
            )
        )

    second_result = re.search(r"令和9年2月(\d{1,2})日\([^)]*\)", text)
    if second_result:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                _date("2027", "2", second_result.group(1)),
                f"2027年2月{int(second_result.group(1))}日",
                value_type="date",
                exam_year=exam_year,
                exam_component="second",
                evidence=second_result.group(0),
            )
        )

    fee = re.search(r"第一次検定・第二次検定(12,000)円\(非課税\)", text)
    if fee:
        amount = int(fee.group(1).replace(",", ""))
        result.append(
            _candidate(
                snapshot,
                "fee",
                amount,
                "12,000円（第一次・第二次同時。第一次のみ6,000円／第二次のみ6,000円／非課税）",
                value_type="money",
                exam_year=exam_year,
                evidence=fee.group(0),
            )
        )

    if "インターネット" in text and "書面(申込書)" in text:
        value = "インターネット（新受検資格・第一次検定のみ）／書面（旧受検資格・申込書）"
        result.append(
            _candidate(
                snapshot,
                "application_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="新規受検申込はインターネット、旧受検資格は書面（申込書）",
            )
        )

    if "20地区" in text and "19地区" in text and "4地区" in text:
        value = (
            "第一次検定（後期・土木）20地区、第二次検定（土木）19地区。"
            "鋼構造物塗装・薬液注入は札幌・東京・大阪・福岡の4地区。"
        )
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="第一次検定（後期）20地区／第二次検定（土木）19地区／鋼構造物塗装・薬液注入4地区",
            )
        )
    return result


def _extract_first_guide(
    snapshot: Doboku2Snapshot, exam_year: int
) -> list[Doboku2FactCandidate]:
    text = _page_text(snapshot)
    result: list[Doboku2FactCandidate] = []

    minutes = _minutes(text)
    if minutes:
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                minutes,
                f"{minutes}分（10:30～12:40）",
                value_type="integer",
                exam_year=exam_year,
                exam_component="first",
                evidence="試験時間10時30分〜12時40分",
            )
        )

    if "択一式" in text and "マークシート方式" in text:
        value = "筆記試験（択一式・マークシート方式）"
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="first",
                evidence="問題は択一式で解答はマークシート方式で行います。",
            )
        )

    if "土木工学等" in text and "施工管理法" in text and "法規" in text:
        value = "土木工学等／施工管理法／法規"
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="first",
                evidence="検定科目：土木工学等、施工管理法、法規",
            )
        )

    if "17歳以上の者" in text:
        value = "令和8年度中に17歳以上の者（平成22年4月1日に生まれた者も含む）"
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="first",
                evidence="令和8年度中における年齢が17歳以上の者",
            )
        )
    return result


def _extract_second_guide(
    snapshot: Doboku2Snapshot, exam_year: int
) -> list[Doboku2FactCandidate]:
    text = _page_text(snapshot)
    result: list[Doboku2FactCandidate] = []

    minutes = _minutes(text)
    if minutes:
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                minutes,
                f"{minutes}分（14:00～16:00）",
                value_type="integer",
                exam_year=exam_year,
                exam_component="second",
                evidence="試験時間14時00分〜16時00分",
            )
        )

    if "記述式による筆記試験" in text:
        value = "筆記試験（記述式）"
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="second",
                evidence="次の検定科目の範囲とし、記述式による筆記試験を行います。",
            )
        )

    if "第二次検定施工管理法" in text or (
        "第二次検定" in text and "施工管理法" in text
    ):
        value = "施工管理法（土木）"
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="second",
                evidence="第二次検定 施工管理法（種別：土木）",
            )
        )

    if "得点が60%以上" in text:
        value = "得点が60%以上"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="second",
                evidence="第二次検定 得点が60%以上",
            )
        )

    if "2級第一次検定合格後" in text and "実務経験3年以上" in text:
        value = (
            "2級第一次検定合格後の実務経験3年以上、"
            "1級第一次検定合格後1年以上、技術士第二次試験合格後1年以上のいずれか"
        )
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="second",
                evidence="受検資格区分1〜3（実務経験年数）",
            )
        )
    return result


def _extract_questions(
    snapshot: Doboku2Snapshot, exam_year: int
) -> list[Doboku2FactCandidate]:
    text = _page_text(snapshot)
    mandatory = re.search(r"No\.1" + _TILDE + r"No\.5", text)
    block_a = re.search(r"No\.6" + _TILDE + r"No\.16のうち(\d+)問", text)
    block_b = re.search(r"No\.17" + _TILDE + r"No\.36のうち(\d+)問", text)
    block_c = re.search(r"No\.37" + _TILDE + r"No\.47のうち(\d+)問", text)
    block_d = re.search(r"No\.48" + _TILDE + r"No\.66", text)
    if not (mandatory and block_a and block_b and block_c and block_d):
        return []
    selected = sum(
        int(match.group(1)) for match in (block_a, block_b, block_c)
    )
    required_mandatory = 5 + 19
    total = required_mandatory + selected
    display = f"{total}問（必須{required_mandatory}問・選択{selected}問）"
    return [
        _candidate(
            snapshot,
            "question_count",
            total,
            display,
            value_type="integer",
            exam_year=exam_year,
            exam_component="first",
            evidence="No.1〜5全問、No.6〜16から9問、No.17〜36から6問、No.37〜47から6問、No.48〜66全問",
        )
    ]


def _extract_standard(
    snapshot: Doboku2Snapshot, exam_year: int
) -> list[Doboku2FactCandidate]:
    text = _page_text(snapshot)
    start = text.find("土木施工管理")
    end = text.find("建築施工管理", start + 1)
    section = text[start:end] if start >= 0 and end > start else ""
    match = re.search(r"第一次検定\(前期\)(\d+)問中(\d+)問以上正解", section)
    if match is None:
        return []
    total, required = int(match.group(1)), int(match.group(2))
    value = f"{total}問中{required}問以上正解（得点60%以上）"
    return [
        _candidate(
            snapshot,
            "passing_standard",
            value,
            value,
            value_type="text",
            exam_year=exam_year,
            exam_component="first",
            evidence=f"二級土木施工管理 第一次検定（前期）{total}問中{required}問以上正解",
        )
    ]
