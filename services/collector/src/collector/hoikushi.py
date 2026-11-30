"""Candidate-only parser for 保育士試験 official sources.

The 令和8年度 後期 exam has a written component across two days and a practical
component on a later day.  Facts are scoped by ``exam_component``.  The written
test has nine subjects and the practical test asks candidates to choose two of
three fields; both are recorded as text inside ``exam_subjects`` rather than
inventing per-subject dimensions.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

from bs4 import BeautifulSoup
import pdfplumber


HOIKUSHI_SOURCES = {
    "source:hoikushi:overview": {
        "canonical_url": "https://hoyokyo.or.jp/exam/?code=052154",
        "allowed_domain": "hoyokyo.or.jp",
        "format": "html",
    },
    "source:hoikushi:schedule": {
        "canonical_url": "https://hoyokyo.or.jp/exam/schedule02.html",
        "allowed_domain": "hoyokyo.or.jp",
        "format": "html",
    },
    "source:hoikushi:fee": {
        "canonical_url": "https://hoyokyo.or.jp/exam/Howto-payment.html",
        "allowed_domain": "hoyokyo.or.jp",
        "format": "html",
    },
    "source:hoikushi:result": {
        "canonical_url": "https://hoyokyo.or.jp/exam/result02.html",
        "allowed_domain": "hoyokyo.or.jp",
        "format": "html",
    },
    "source:hoikushi:eligible": {
        "canonical_url": "https://hoyokyo.or.jp/exam/qualify/detail.html",
        "allowed_domain": "hoyokyo.or.jp",
        "format": "html",
    },
    "source:hoikushi:venue": {
        "canonical_url": "https://hoyokyo.or.jp/exam/guidance/venue.html",
        "allowed_domain": "hoyokyo.or.jp",
        "format": "html",
    },
    "source:hoikushi:written-guide": {
        "canonical_url": "https://hoyokyo.or.jp/exam/guidance/writtenexam2.html",
        "allowed_domain": "hoyokyo.or.jp",
        "format": "html",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "令和8年度後期"
EXAM_LEVEL_ID = "hoikushi:single"

WRITTEN_SUBJECTS = [
    "保育の心理学",
    "保育原理",
    "子ども家庭福祉",
    "社会福祉",
    "教育原理",
    "社会的養護",
    "子どもの保健",
    "子どもの食と栄養",
    "保育実習理論",
]

PRACTICAL_FIELDS = [
    "音楽に関する技術",
    "造形に関する技術",
    "言語に関する技術",
]


@dataclass(frozen=True)
class HoikushiSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class HoikushiFactCandidate:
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
class HoikushiParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> HoikushiSnapshot:
    if source_id not in HOIKUSHI_SOURCES:
        raise ValueError(f"unregistered 保育士 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return HoikushiSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> HoikushiSnapshot:
    if source_id not in HOIKUSHI_SOURCES:
        raise ValueError(f"unregistered 保育士 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if HOIKUSHI_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = _decode_html(content)
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return HoikushiSnapshot(
        source_id, sha256(content).hexdigest(), text, synthetic
    )


def _decode_html(content: bytes) -> str:
    try:
        return content.decode("utf-8")
    except UnicodeDecodeError:
        return content.decode("shift_jis")


def _squash(value: str) -> str:
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", value))


def _page_text(snapshot: HoikushiSnapshot) -> str:
    if HOIKUSHI_SOURCES[snapshot.source_id]["format"] == "pdf":
        return _squash(snapshot.text)
    soup = BeautifulSoup(snapshot.text, "html.parser")
    for element in soup(["script", "style", "noscript"]):
        element.decompose()
    return _squash(soup.get_text(" ", strip=True))


def _candidate(
    snapshot: HoikushiSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_component: str | None = None,
    evidence: str | None = None,
) -> HoikushiFactCandidate:
    return HoikushiFactCandidate(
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
    snapshot: HoikushiSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[
    list[HoikushiFactCandidate],
    tuple[HoikushiParseIssue, ...],
]:
    if snapshot.source_id == "source:hoikushi:overview":
        candidates = _extract_overview(snapshot, exam_year)
    elif snapshot.source_id == "source:hoikushi:schedule":
        candidates = _extract_schedule(snapshot, exam_year)
    elif snapshot.source_id == "source:hoikushi:fee":
        candidates = _extract_fee(snapshot, exam_year)
    elif snapshot.source_id == "source:hoikushi:result":
        candidates = _extract_result(snapshot, exam_year)
    elif snapshot.source_id == "source:hoikushi:eligible":
        candidates = _extract_eligible(snapshot, exam_year)
    elif snapshot.source_id == "source:hoikushi:venue":
        candidates = _extract_venue(snapshot, exam_year)
    elif snapshot.source_id == "source:hoikushi:written-guide":
        candidates = _extract_written_guide(snapshot, exam_year)
    else:
        candidates = []
    if not candidates:
        return [], (
            HoikushiParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_overview(
    snapshot: HoikushiSnapshot, exam_year: int
) -> list[HoikushiFactCandidate]:
    text = _page_text(snapshot)
    result: list[HoikushiFactCandidate] = []

    window = re.search(
        r"令和8年7月(\d{1,2})日\([^)]*\)午前10時から令和8年7月(\d{1,2})日\([^)]*\)午後5時まで",
        text,
    )
    if window:
        result.append(
            _candidate(
                snapshot,
                "application_open",
                f"2026-07-{int(window.group(1)):02d}",
                f"2026年7月{int(window.group(1))}日 10:00",
                value_type="date",
                exam_year=exam_year,
                evidence=window.group(0),
            )
        )
        result.append(
            _candidate(
                snapshot,
                "application_deadline",
                f"2026-07-{int(window.group(2)):02d}",
                f"2026年7月{int(window.group(2))}日 17:00",
                value_type="date",
                exam_year=exam_year,
                evidence=window.group(0),
            )
        )

    written = re.search(
        r"令和8年10月24日\([^)]*\)・25日\([^)]*\)", text
    )
    if written:
        value = "2026-10-24（土）・2026-10-25（日）の2日間"
        result.append(
            _candidate(
                snapshot,
                "exam_schedule",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="written",
                evidence=written.group(0),
            )
        )

    practical = re.search(r"令和8年12月13日\([^)]*\)", text)
    if practical:
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                "2026-12-13",
                "2026年12月13日",
                value_type="date",
                exam_year=exam_year,
                exam_component="practical",
                evidence=practical.group(0),
            )
        )

    if "オンライン申請" in text and "郵送申請" in text:
        value = (
            "オンライン申請（クレジットカード／コンビニ決済）又は"
            "郵送申請（払込取扱票）"
        )
        result.append(
            _candidate(
                snapshot,
                "application_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="オンライン申請と郵送申請の2方式",
            )
        )
    return result


def _extract_schedule(
    snapshot: HoikushiSnapshot, exam_year: int
) -> list[HoikushiFactCandidate]:
    text = _page_text(snapshot)
    if not all(subject in text for subject in WRITTEN_SUBJECTS):
        return []
    result = [
        _candidate(
            snapshot,
            "exam_subjects",
            "／".join(WRITTEN_SUBJECTS),
            "／".join(WRITTEN_SUBJECTS),
            value_type="text",
            exam_year=exam_year,
            exam_component="written",
            evidence="筆記試験9科目の日程表",
        )
    ]

    if (
        "各科目において、満点の6割以上得点した者を合格とします" in text
        and "『教育原理』および『社会的養護』は、当該試験にて両科目とも満点の6割以上" in text
    ):
        value = "各科目満点の60%以上（教育原理・社会的養護は両科目とも60%以上）"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="written",
                evidence="各科目満点の6割以上。教育原理・社会的養護は両科目とも必要。",
            )
        )

    if all(field in text for field in PRACTICAL_FIELDS) and "必ず2分野を選択" in text:
        subjects = "／".join(PRACTICAL_FIELDS)
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                subjects,
                subjects,
                value_type="text",
                exam_year=exam_year,
                exam_component="practical",
                evidence="実技試験3分野から2分野を選択",
            )
        )
        value = "実技試験（音楽・造形・言語から2分野選択）"
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="practical",
                evidence="必ず2分野を選択。全て50点満点。",
            )
        )

    if "選択した2分野ともに、満点の6割以上得点した者が合格" in text:
        value = "選択した2分野とも満点の60%以上"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="practical",
                evidence="選択した2分野ともに満点の6割以上",
            )
        )
    return result


def _extract_fee(
    snapshot: HoikushiSnapshot, exam_year: int
) -> list[HoikushiFactCandidate]:
    text = _page_text(snapshot)
    match = re.search(r"受験手数料(12,700)円", text)
    if match is None:
        return []
    amount = int(match.group(1).replace(",", ""))
    return [
        _candidate(
            snapshot,
            "fee",
            amount,
            "12,700円（受験手数料。オンライン決済は事務手数料354円／275円が別途）",
            value_type="money",
            exam_year=exam_year,
            evidence="受験手数料12,700円＋事務手数料",
        )
    ]


def _extract_result(
    snapshot: HoikushiSnapshot, exam_year: int
) -> list[HoikushiFactCandidate]:
    text = _page_text(snapshot)
    result: list[HoikushiFactCandidate] = []

    written = re.search(r"令和8年11月30日\([^)]*\)", text)
    if written:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                "2026-11-30",
                "2026年11月30日 10:00（マイページ公開）",
                value_type="date",
                exam_year=exam_year,
                exam_component="written",
                evidence=written.group(0),
            )
        )

    practical = re.search(r"令和9年1月12日\([^)]*\)", text)
    if practical:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                "2027-01-12",
                "2027年1月12日 10:00（マイページ公開）",
                value_type="date",
                exam_year=exam_year,
                exam_component="practical",
                evidence=practical.group(0),
            )
        )
    return result


def _extract_eligible(
    snapshot: HoikushiSnapshot, exam_year: int
) -> list[HoikushiFactCandidate]:
    text = _page_text(snapshot)
    if (
        "(1)次のいずれかに該当する方は、受験資格があります" not in text
        or "2,880時間" not in text
        or "7,200時間" not in text
    ):
        return []
    value = (
        "大学2年以上で62単位以上／高専卒／短大・高専最終学年見込／"
        "専修学校専門課程卒／外国14年課程修了／"
        "高校卒＋児童福祉施設2年以上（2,880時間）／"
        "児童福祉施設5年以上（7,200時間）等。一部は都道府県知事認定が必要。"
    )
    return [
        _candidate(
            snapshot,
            "eligibility",
            value,
            value,
            value_type="text",
            exam_year=exam_year,
            evidence="受験資格詳細(1)〜(3)",
        )
    ]


def _extract_venue(
    snapshot: HoikushiSnapshot, exam_year: int
) -> list[HoikushiFactCandidate]:
    text = _page_text(snapshot)
    if "筆記試験、実技試験とも同一都道府県での受験となります" not in text:
        return []
    value = (
        "筆記試験・実技試験とも同一都道府県で受験。"
        "会場は受験票で確認。申請後の受験地（試験会場）変更不可。"
    )
    return [
        _candidate(
            snapshot,
            "venue_rule",
            value,
            value,
            value_type="text",
            exam_year=exam_year,
            evidence="筆記試験、実技試験とも同一都道府県での受験となります。",
        )
    ]


def _extract_written_guide(
    snapshot: HoikushiSnapshot, exam_year: int
) -> list[HoikushiFactCandidate]:
    text = _page_text(snapshot)
    if "マークシート方式" not in text:
        return []
    value = "筆記試験（マークシート方式）"
    return [
        _candidate(
            snapshot,
            "exam_method",
            value,
            value,
            value_type="text",
            exam_year=exam_year,
            exam_component="written",
            evidence="筆記試験は、マークシート方式にて行います。",
        )
    ]
