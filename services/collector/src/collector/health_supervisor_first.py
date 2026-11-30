"""Candidate-only parser for 第一種衛生管理者（JASH）official sources.

Every extractor returns *candidates* only. Approval is performed separately by
the local admin review service; this module never writes to PostgreSQL.

第一種衛生管理者 has no nationwide single exam date: each 安全衛生技術センター
schedules its own days.  This adapter therefore records ``exam_schedule`` (a
text rule/period) and never invents a single ``exam_date``.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO

from bs4 import BeautifulSoup
import pdfplumber


HEALTH_SUPERVISOR_FIRST_SOURCES = {
    "source:health-supervisor-first:intro": {
        "canonical_url": "https://www.exam.or.jp/introduction/h_shokai502/",
        "allowed_domain": "www.exam.or.jp",
        "format": "html",
    },
    "source:health-supervisor-first:fee": {
        "canonical_url": "https://www.exam.or.jp/h_tesuryo/",
        "allowed_domain": "www.exam.or.jp",
        "format": "html",
    },
    "source:health-supervisor-first:schedule": {
        "canonical_url": "https://www.exam.or.jp/schedule/h_nittei502/",
        "allowed_domain": "www.exam.or.jp",
        "format": "html",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "令和8年度"
EXAM_LEVEL_ID = "health-supervisor-first:single"

_SUBJECT_LABELS = (
    "労働衛生（有害業務）",
    "労働衛生（有害業務以外）",
    "関係法令（有害業務）",
    "関係法令（有害業務以外）",
    "労働生理",
)


@dataclass(frozen=True)
class HealthSupervisorFirstSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class HealthSupervisorFirstFactCandidate:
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
class HealthSupervisorFirstParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> HealthSupervisorFirstSnapshot:
    if source_id not in HEALTH_SUPERVISOR_FIRST_SOURCES:
        raise ValueError(f"unregistered 第一種衛生管理者 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return HealthSupervisorFirstSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> HealthSupervisorFirstSnapshot:
    if source_id not in HEALTH_SUPERVISOR_FIRST_SOURCES:
        raise ValueError(f"unregistered 第一種衛生管理者 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if HEALTH_SUPERVISOR_FIRST_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = _decode_html(content)
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return HealthSupervisorFirstSnapshot(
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


def _page_text(snapshot: HealthSupervisorFirstSnapshot) -> str:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    for element in soup(["script", "style", "noscript"]):
        element.decompose()
    return _squash(soup.get_text(" ", strip=True))


def _candidate(
    snapshot: HealthSupervisorFirstSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str = CURRENT_EXAM_SESSION,
    exam_component: str | None = None,
    evidence: str | None = None,
) -> HealthSupervisorFirstFactCandidate:
    return HealthSupervisorFirstFactCandidate(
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
    snapshot: HealthSupervisorFirstSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[
    list[HealthSupervisorFirstFactCandidate],
    tuple[HealthSupervisorFirstParseIssue, ...],
]:
    if snapshot.source_id == "source:health-supervisor-first:intro":
        candidates = _extract_intro(snapshot, exam_year)
    elif snapshot.source_id == "source:health-supervisor-first:fee":
        candidates = _extract_fee(snapshot, exam_year)
    elif snapshot.source_id == "source:health-supervisor-first:schedule":
        candidates = _extract_schedule(snapshot, exam_year)
    else:
        candidates = []
    if not candidates:
        return [], (
            HealthSupervisorFirstParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_intro(
    snapshot: HealthSupervisorFirstSnapshot, exam_year: int
) -> list[HealthSupervisorFirstFactCandidate]:
    text = _page_text(snapshot)
    result: list[HealthSupervisorFirstFactCandidate] = []

    duration = re.search(r"13:30[~～]16:30\s*(\d+)時間", text)
    if duration:
        minutes = int(duration.group(1)) * 60
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                minutes,
                f"{minutes}分（13:30～16:30）",
                value_type="integer",
                exam_year=exam_year,
                exam_component="written",
                evidence="13:30~16:30 3時間",
            )
        )

    pairs = re.findall(r"(\d+)問\((\d+)点\)", text)[:5]
    if len(pairs) == 5:
        questions = sum(int(count) for count, _points in pairs)
        result.append(
            _candidate(
                snapshot,
                "question_count",
                questions,
                f"{questions}問（400点）",
                value_type="integer",
                exam_year=exam_year,
                exam_component="written",
                evidence="10問(80点)+7問(70点)+10問(80点)+7問(70点)+10問(100点)",
            )
        )
        subjects = "／".join(
            f"{label}{int(count)}問{int(points)}点"
            for label, (count, points) in zip(_SUBJECT_LABELS, pairs)
        )
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                subjects,
                subjects,
                value_type="text",
                exam_year=exam_year,
                evidence="1.試験科目・試験時間（第一種衛生管理者）",
            )
        )

    # The official introduction page does not publish the answer format
    # (五肢択一), so no question_format/exam_method fact is fabricated here.

    if "40%以上で、かつ、その合計が60%以上" in text:
        value = "科目（範囲）ごと40%以上かつ合計60%以上"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="written",
                evidence="科目ごと(…範囲ごと)の得点が40%以上で、かつ、その合計が60%以上であること。",
            )
        )

    if "試験日の2か月前" in text:
        value = "試験日の2か月前 0:00（オンライン申請開始）"
        result.append(
            _candidate(
                snapshot,
                "application_open",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="オンライン申請の場合は、試験日の2か月前(深夜0時00分00秒)から受付を開始します。",
            )
        )
    if "試験日の14日前" in text:
        value = "試験日の14日前 23:59:59（定員到達で受付終了）"
        result.append(
            _candidate(
                snapshot,
                "application_deadline",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="受付期間終了は試験日の14日前(23時59分59秒)までです。",
            )
        )
    if "オンライン申請" in text and "書面" in text:
        value = "オンライン申請／書面申請／センター窓口持参（定員制）"
        result.append(
            _candidate(
                snapshot,
                "application_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="オンライン申請・書面での申請・センター窓口へ持参しての申請",
            )
        )

    if (
        "労働衛生の実務" in text
        and "1年以上" in text
        and "3年以上" in text
        and "10年以上" in text
    ):
        value = "大学等卒業後1年以上、高校卒業後3年以上、10年以上など労働衛生の実務経験（詳細は公式受験資格を参照）"
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="学校教育法による大学等を卒業した者で、その後1年以上労働衛生の実務に従事した経験を有するもの",
            )
        )

    if "センターのホームページに掲載" in text and "合格通知書" in text:
        value = "各センターのホームページに掲載＋本人通知（全国統一の発表日なし）"
        result.append(
            _candidate(
                snapshot,
                "result_date",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="試験結果は、センターのホームページに掲載します。合格の場合は「免許試験合格通知書」でお知らせします。",
            )
        )

    if "各安全衛生技術センター" in text and "東京試験場" in text:
        value = "北海道・東北・関東・東京・中部・近畿・大阪・中国四国・九州の各安全衛生技術センター／試験場で実施"
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="各安全衛生技術センター及び関東安全衛生技術センター東京試験場",
            )
        )
    return result


def _extract_fee(
    snapshot: HealthSupervisorFirstSnapshot, exam_year: int
) -> list[HealthSupervisorFirstFactCandidate]:
    text = _page_text(snapshot)
    match = re.search(r"各免許試験とも(\d{1,3}(?:,\d{3})*)円", text)
    if match is None:
        return []
    amount = int(match.group(1).replace(",", ""))
    tax = "非課税" if "非課税" in text else ""
    display = f"{amount:,}円" + (f"（{tax}）" if tax else "")
    return [
        _candidate(
            snapshot,
            "fee",
            amount,
            display,
            value_type="money",
            exam_year=exam_year,
            evidence="各免許試験とも 8,800円。試験手数料は消費税法により全て非課税。",
        )
    ]


def _extract_schedule(
    snapshot: HealthSupervisorFirstSnapshot, exam_year: int
) -> list[HealthSupervisorFirstFactCandidate]:
    text = _page_text(snapshot)
    if (
        "第一種・第二種衛生管理者免許試験日" not in text
        or "令和9年3月" not in text
    ):
        return []
    value = "各安全衛生技術センターで分散実施（全国統一の試験日なし）。対象期間：令和7年10月～令和9年3月。"
    return [
        _candidate(
            snapshot,
            "exam_schedule",
            value,
            value,
            value_type="text",
            exam_year=exam_year,
            evidence="第一種・第二種衛生管理者免許試験日(令和7年10月~令和9年3月)",
        )
    ]
