"""Candidate-only parser for 危険物取扱者（乙種第4類）official sources.

Every extractor returns *candidates* only. Approval is performed separately by
the local admin review service; this module never writes to PostgreSQL.

危険物取扱者試験 has no nationwide single exam date: each 都道府県支部 and the
中央試験センター schedule their own days.  This adapter therefore records
``exam_schedule`` (a text rule) and never invents a single ``exam_date``.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

from bs4 import BeautifulSoup
import pdfplumber


KIKENBUTSU_OTSU4_SOURCES = {
    "source:kikenbutsu-otsu-4:overview": {
        "canonical_url": "https://www.shoubo-shiken.or.jp/kikenbutsu/",
        "allowed_domain": "www.shoubo-shiken.or.jp",
        "format": "html",
    },
    "source:kikenbutsu-otsu-4:method": {
        "canonical_url": "https://www.shoubo-shiken.or.jp/kikenbutsu/annai/way.html",
        "allowed_domain": "www.shoubo-shiken.or.jp",
        "format": "html",
    },
    "source:kikenbutsu-otsu-4:subject": {
        "canonical_url": "https://www.shoubo-shiken.or.jp/kikenbutsu/annai/subject.html",
        "allowed_domain": "www.shoubo-shiken.or.jp",
        "format": "html",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "令和8年度"
EXAM_LEVEL_ID = "kikenbutsu-otsu-4:single"


@dataclass(frozen=True)
class KikenbutsuOtsu4Snapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class KikenbutsuOtsu4FactCandidate:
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
class KikenbutsuOtsu4ParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> KikenbutsuOtsu4Snapshot:
    if source_id not in KIKENBUTSU_OTSU4_SOURCES:
        raise ValueError(f"unregistered 危険物乙種第4類 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return KikenbutsuOtsu4Snapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> KikenbutsuOtsu4Snapshot:
    if source_id not in KIKENBUTSU_OTSU4_SOURCES:
        raise ValueError(f"unregistered 危険物乙種第4類 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if KIKENBUTSU_OTSU4_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = _decode_html(content)
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return KikenbutsuOtsu4Snapshot(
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


def _page_text(snapshot: KikenbutsuOtsu4Snapshot) -> str:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    for element in soup(["script", "style", "noscript"]):
        element.decompose()
    return _squash(soup.get_text(" ", strip=True))


def _candidate(
    snapshot: KikenbutsuOtsu4Snapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str = CURRENT_EXAM_SESSION,
    exam_component: str | None = None,
    evidence: str | None = None,
) -> KikenbutsuOtsu4FactCandidate:
    return KikenbutsuOtsu4FactCandidate(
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
    snapshot: KikenbutsuOtsu4Snapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[
    list[KikenbutsuOtsu4FactCandidate],
    tuple[KikenbutsuOtsu4ParseIssue, ...],
]:
    if snapshot.source_id == "source:kikenbutsu-otsu-4:overview":
        candidates = _extract_overview(snapshot, exam_year)
    elif snapshot.source_id == "source:kikenbutsu-otsu-4:method":
        candidates = _extract_method(snapshot, exam_year)
    elif snapshot.source_id == "source:kikenbutsu-otsu-4:subject":
        candidates = _extract_subject(snapshot, exam_year)
    else:
        candidates = []
    if not candidates:
        return [], (
            KikenbutsuOtsu4ParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_overview(
    snapshot: KikenbutsuOtsu4Snapshot, exam_year: int
) -> list[KikenbutsuOtsu4FactCandidate]:
    text = _page_text(snapshot)
    result: list[KikenbutsuOtsu4FactCandidate] = []

    # 各支部（東京は中央試験センター）ごとに日程・受付期間が異なる。
    if "各支部(東京は中央試験センター)ごとに異なります" in text:
        schedule = "各支部（東京は中央試験センター）ごとに実施（全国統一の試験日なし）。試験日程・受付期間は支部ごとに異なる。"
        result.append(
            _candidate(
                snapshot,
                "exam_schedule",
                schedule,
                schedule,
                value_type="text",
                exam_year=exam_year,
                evidence="試験日程、受付期間は受験する各支部（東京は中央試験センター）ごとに異なります。",
            )
        )
        open_rule = "各支部（東京は中央試験センター）の受付期間による（全国統一の受付開始日なし）"
        result.append(
            _candidate(
                snapshot,
                "application_open",
                open_rule,
                open_rule,
                value_type="text",
                exam_year=exam_year,
                evidence="試験日程、受付期間は受験する各支部ごとに異なります。",
            )
        )
        deadline_rule = "各支部（東京は中央試験センター）の受付期間による（全国統一の締切なし）"
        result.append(
            _candidate(
                snapshot,
                "application_deadline",
                deadline_rule,
                deadline_rule,
                value_type="text",
                exam_year=exam_year,
                evidence="試験日程、受付期間は受験する各支部ごとに異なります。",
            )
        )

    if "すべての試験で電子申請が可能です" in text and "書面(受験願書)による申請も可能" in text:
        value = "電子申請（すべての試験で可能・推奨）／書面申請（令和10年度から原則電子申請のみ）"
        result.append(
            _candidate(
                snapshot,
                "application_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="すべての試験で電子申請が可能です。現在は書面（受験願書）による申請も可能ですが、令和10年度から原則として電子申請のみとなる予定です。",
            )
        )

    if "乙種及び丙種受験資格は必要ありません" in text:
        value = "乙種・丙種は受験資格不要（どなたでも受験できます）"
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="乙種及び丙種 受験資格は必要ありません。どなたでも受験できます。",
            )
        )

    if (
        "中央試験センター(東京)及び道府県支部で実施しています" in text
        and "現住所・勤務地にかかわらず希望する都道府県において受験できます" in text
    ):
        value = "中央試験センター（東京）及び各都道府県支部で実施。現住所・勤務地にかかわらず希望する都道府県で受験可能。"
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="試験は、中央試験センター(東京)及び道府県支部で実施しています。現住所・勤務地にかかわらず希望する都道府県において受験できます。",
            )
        )
    return result


def _extract_method(
    snapshot: KikenbutsuOtsu4Snapshot, exam_year: int
) -> list[KikenbutsuOtsu4FactCandidate]:
    text = _page_text(snapshot)
    result: list[KikenbutsuOtsu4FactCandidate] = []

    if (
        "マーク・カードを使う筆記試験" in text
        and "甲種・乙種/五肢択一式" in text
        and "実技試験なし" in text
    ):
        value = "筆記試験（マーク・カード使用）／五肢択一、実技試験なし"
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="written",
                evidence="マーク・カードを使う筆記試験 甲種・乙種／五肢択一式 実技試験なし",
            )
        )
        question_format = "五肢択一"
        result.append(
            _candidate(
                snapshot,
                "question_format",
                question_format,
                question_format,
                value_type="text",
                exam_year=exam_year,
                exam_component="written",
                evidence="甲種・乙種／五肢択一式",
            )
        )

    duration = re.search(r"乙種/(\d+)時間(?!\d)", text)
    if duration:
        minutes = int(duration.group(1)) * 60
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                minutes,
                f"{minutes}分（乙種）",
                value_type="integer",
                exam_year=exam_year,
                exam_component="written",
                evidence="乙種／2時間",
            )
        )

    fee = re.search(r"乙種(5,\d{3})円", text)
    if fee:
        amount = int(fee.group(1).replace(",", ""))
        tax = "非課税" if "試験手数料は非課税" in text else ""
        display = f"{amount:,}円" + (f"（{tax}）" if tax else "")
        result.append(
            _candidate(
                snapshot,
                "fee",
                amount,
                display,
                value_type="money",
                exam_year=exam_year,
                evidence="乙種 5,300円。試験手数料は非課税です。",
            )
        )

    if (
        "試験科目ごとの成績が、それぞれ60%以上の方を合格とします" in text
        and "試験科目の免除を受けた受験者についてはその科目を除く" in text
    ):
        value = "試験科目ごとに60%以上（科目免除者は免除科目を除く）"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="written",
                evidence="試験科目ごとの成績が、それぞれ60%以上の方を合格とします。",
            )
        )

    if "支部別に合格者の受験番号を公示" in text and "郵便ハガキ" in text:
        value = "支部別に合格者受験番号を公示＋本人へ郵便ハガキで通知＋ホームページ掲載（全国統一の発表日なし）"
        result.append(
            _candidate(
                snapshot,
                "result_date",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="支部別に合格者の受験番号を公示するとともに、受験者には郵便ハガキで合否の結果を直接通知します。",
            )
        )
    return result


def _extract_subject(
    snapshot: KikenbutsuOtsu4Snapshot, exam_year: int
) -> list[KikenbutsuOtsu4FactCandidate]:
    text = _page_text(snapshot)
    match = re.search(
        r"乙種危険物に関する法令(\d+)"
        r"基礎的な物理学及び基礎的な化学(\d+)"
        r"危険物の性質並びにその火災予防及び消火の方法(\d+)丙種",
        text,
    )
    if match is None:
        return []
    counts = [int(count) for count in match.groups()]
    subjects = "／".join(
        [
            f"危険物に関する法令（{counts[0]}問）",
            f"基礎的な物理学及び基礎的な化学（{counts[1]}問）",
            f"危険物の性質並びにその火災予防及び消火の方法（{counts[2]}問）",
        ]
    )
    total = sum(counts)
    return [
        _candidate(
            snapshot,
            "exam_subjects",
            subjects,
            subjects,
            value_type="text",
            exam_year=exam_year,
            exam_component="written",
            evidence="乙種 危険物に関する法令15問、基礎的な物理学及び基礎的な化学10問、危険物の性質並びにその火災予防及び消火の方法10問",
        ),
        _candidate(
            snapshot,
            "question_count",
            total,
            f"{total}問（法令{counts[0]}問・物理化学{counts[1]}問・性質消火{counts[2]}問）",
            value_type="integer",
            exam_year=exam_year,
            exam_component="written",
            evidence="乙種 15問＋10問＋10問",
        ),
    ]
