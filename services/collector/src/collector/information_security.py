"""Candidate-only parser for 情報セキュリティマネジメント official sources.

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


INFORMATION_SECURITY_SOURCES = {
    "source:information-security-management:exam": {
        "canonical_url": "https://www.ipa.go.jp/shiken/kubun/sg.html",
        "allowed_domain": "www.ipa.go.jp",
        "format": "html",
    },
    "source:information-security-management:criteria": {
        "canonical_url": "https://www.ipa.go.jp/shiken/kubun/sg/outline.html",
        "allowed_domain": "www.ipa.go.jp",
        "format": "html",
    },
    "source:information-security-management:schedule": {
        "canonical_url": "https://www.ipa.go.jp/shiken/mousikomi/cbt_sg_fe.html",
        "allowed_domain": "www.ipa.go.jp",
        "format": "html",
    },
    "source:information-security-management:fee": {
        "canonical_url": "https://www.ipa.go.jp/shiken/kubun/sg/about.html",
        "allowed_domain": "www.ipa.go.jp",
        "format": "html",
    },
    "source:information-security-management:cbt": {
        "canonical_url": "https://cbt-s.com/examinee/examination/sg",
        "allowed_domain": "cbt-s.com",
        "format": "html",
    },
    "source:information-security-management:statistics": {
        "canonical_url": "https://www.ipa.go.jp/shiken/reports/ps6vr7000001lzik-att/202610_sg_toukei.pdf",
        "allowed_domain": "www.ipa.go.jp",
        "format": "pdf",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "2026年度"
STATISTICS_EXAM_YEAR = 2025
STATISTICS_EXAM_SESSION = "2025年度"

_FULLWIDTH = str.maketrans("０１２３４５６７８９，．％：", "0123456789,.%:")


@dataclass(frozen=True)
class InformationSecuritySnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class InformationSecurityFactCandidate:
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
class InformationSecurityParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> InformationSecuritySnapshot:
    if source_id not in INFORMATION_SECURITY_SOURCES:
        raise ValueError(f"unregistered 情報セキュリティマネジメント source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return InformationSecuritySnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> InformationSecuritySnapshot:
    if source_id not in INFORMATION_SECURITY_SOURCES:
        raise ValueError(f"unregistered 情報セキュリティマネジメント source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if INFORMATION_SECURITY_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = content.decode("utf-8")
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return InformationSecuritySnapshot(
        source_id, sha256(content).hexdigest(), text, synthetic
    )


def _digits(value: str) -> str:
    return value.translate(_FULLWIDTH)


def _compact(value: str) -> str:
    return _digits(re.sub(r"\s+", " ", value)).strip()


def _candidate(
    snapshot: InformationSecuritySnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str = CURRENT_EXAM_SESSION,
    evidence: str | None = None,
) -> InformationSecurityFactCandidate:
    return InformationSecurityFactCandidate(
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
    snapshot: InformationSecuritySnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[list[InformationSecurityFactCandidate], tuple[InformationSecurityParseIssue, ...]]:
    if snapshot.source_id == "source:information-security-management:exam":
        candidates = _extract_exam(snapshot)
    elif snapshot.source_id == "source:information-security-management:criteria":
        candidates = _extract_criteria(snapshot)
    elif snapshot.source_id == "source:information-security-management:schedule":
        candidates = _extract_schedule(snapshot)
    elif snapshot.source_id == "source:information-security-management:fee":
        candidates = _extract_fee(snapshot)
    elif snapshot.source_id == "source:information-security-management:cbt":
        candidates = _extract_cbt(snapshot)
    elif snapshot.source_id == "source:information-security-management:statistics":
        candidates = _extract_statistics(snapshot)
    else:
        candidates = []
    if not candidates:
        return [], (
            InformationSecurityParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _page_text(snapshot: InformationSecuritySnapshot) -> str:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    return _compact(soup.get_text(" ", strip=True))


def _extract_exam(
    snapshot: InformationSecuritySnapshot,
) -> list[InformationSecurityFactCandidate]:
    text = _page_text(snapshot)
    result: list[InformationSecurityFactCandidate] = []

    time = re.search(r"試験時間\s*(\d+)\s*分", text)
    if time:
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                int(time.group(1)),
                f"{time.group(1)}分",
                value_type="integer",
                evidence=time.group(0),
            )
        )

    count = re.search(r"出題数\s*[：:]\s*(\d+)\s*問", text)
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

    form = re.search(
        r"出題形式\s*科目A[:：](多肢選択式（四肢択一）)、科目B[:：](多肢選択式)", text
    )
    if form:
        value = f"科目A：{form.group(1)}、科目B：{form.group(2)}"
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

    if "CBT方式" in text:
        value = "CBT方式（Computer Based Testing）"
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                evidence="実施方式・実施時期 CBT方式により随時実施",
            )
        )

    return result


def _extract_criteria(
    snapshot: InformationSecuritySnapshot,
) -> list[InformationSecurityFactCandidate]:
    text = _page_text(snapshot)
    result: list[InformationSecurityFactCandidate] = []

    point = re.search(r"総合評価点[：:]\s*(\d+)点（([\d,]+)点満点）", text)
    if point and "合格基準は、総合評価点が基準点以上の場合に合格です。" in text:
        value = f"総合評価点{point.group(1)}点／{point.group(2)}点満点（IRT方式、基準点以上で合格）"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                evidence=point.group(0),
            )
        )

    if "IRT（Item Response Theory:項目応答理論）" in text:
        value = "IRT（項目応答理論）に基づいて評価点を算出"
        result.append(
            _candidate(
                snapshot,
                "scoring_method",
                value,
                value,
                value_type="text",
                evidence="採点方式については、IRT（Item Response Theory:項目応答理論）に基づいて解答結果から評価点を算出します。",
            )
        )

    if "科目Aの出題内容" in text and "科目Bの出題内容" in text:
        value = "科目A（情報セキュリティの知識）・科目B（ケーススタディによる実践力）"
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                value,
                value,
                value_type="text",
                evidence="科目Aの出題内容／科目Bの出題内容",
            )
        )

    return result


def _extract_schedule(
    snapshot: InformationSecuritySnapshot,
) -> list[InformationSecurityFactCandidate]:
    text = _page_text(snapshot)
    result: list[InformationSecurityFactCandidate] = []
    annual = "令和5年度から年間を通じてCBT方式で随時試験を実施しています。"
    pause = "2026年12月28日から試験実施を一時休止"
    restart = "2027年1月下旬を予定"
    if annual in text and pause in text and restart in text:
        value = (
            "CBT方式により年間を通じて随時実施（受験申込時に試験日時・会場を選択）。"
            "2026年12月28日から一時休止し、2027年1月下旬に再開予定。"
        )
        result.append(
            _candidate(
                snapshot,
                "exam_schedule",
                value,
                value,
                value_type="text",
                evidence=f"{annual} {pause}。一時休止後の試験再開は、{restart}しています。",
            )
        )

    if "受験申込み時に、ご自身で、試験日時、試験会場を選択" in text:
        value = "CBT試験申込（受験者登録後、試験日時・会場を選択）"
        result.append(
            _candidate(
                snapshot,
                "application_method",
                value,
                value,
                value_type="text",
                evidence="受験申込み時に、ご自身で、試験日時、試験会場を選択していただきます。",
            )
        )

    return result


def _extract_fee(
    snapshot: InformationSecuritySnapshot,
) -> list[InformationSecurityFactCandidate]:
    text = _page_text(snapshot)
    fee = re.search(r"受験手数料\s*([\d,]+)\s*円（消費税込み）", text)
    if fee is None:
        return []
    return [
        _candidate(
            snapshot,
            "fee",
            int(fee.group(1).replace(",", "")),
            f"{fee.group(1)}円（消費税込み）",
            value_type="money",
            evidence=fee.group(0),
        )
    ]


def _extract_cbt(
    snapshot: InformationSecuritySnapshot,
) -> list[InformationSecurityFactCandidate]:
    text = _page_text(snapshot)
    result: list[InformationSecurityFactCandidate] = []

    if "受験資格 どなたでも受験可能" in text:
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                "どなたでも受験可能",
                "どなたでも受験可能",
                value_type="text",
                evidence="受験資格 どなたでも受験可能",
            )
        )

    if "専用会場" in text and "試験開始時刻の30分前から開場" in text:
        value = "専用会場（試験開始30分前開場、開始15分前までに集合）"
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                value,
                value,
                value_type="text",
                evidence=(
                    "試験会場 専用会場にて実施。試験当日は、試験開始時刻の30分前から開場及び受付を開始します。"
                    "集合時刻（試験開始時刻の15分前）までに試験会場にお越しください。"
                ),
            )
        )

    return result


def _line_totals(line: str) -> tuple[int, float] | None:
    tokens = _digits(line).split()
    if len(tokens) < 2:
        return None
    try:
        total = int(tokens[-2].replace(",", ""))
        rate = float(tokens[-1])
    except ValueError:
        return None
    return total, rate


def _extract_statistics(
    snapshot: InformationSecuritySnapshot,
) -> list[InformationSecurityFactCandidate]:
    lines = [_digits(line) for line in snapshot.text.splitlines()]
    index = next(
        (i for i, line in enumerate(lines) if "令和7年度" in line and _line_totals(line)),
        None,
    )
    if index is None or index == 0:
        return []
    applicants = _line_totals(lines[index - 1])
    examinees = _line_totals(lines[index])
    passed = _line_totals(lines[index + 1]) if index + 1 < len(lines) else None
    if applicants is None or examinees is None or passed is None:
        return []

    def candidate(fact_key: str, value: int | float, display: str, value_type: str):
        return _candidate(
            snapshot,
            fact_key,
            value,
            display,
            value_type=value_type,
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence=lines[index].strip(),
        )

    return [
        candidate("applicants", applicants[0], f"{applicants[0]:,}人", "integer"),
        candidate("examinees", examinees[0], f"{examinees[0]:,}人", "integer"),
        candidate("passed", passed[0], f"{passed[0]:,}人", "integer"),
        candidate("pass_rate", passed[1], f"{passed[1]:.1f}%", "decimal"),
        _candidate(
            snapshot,
            "statistics_methodology",
            "令和7年度 情報処理技術者試験 統計資料（令和8年10月分・情報セキュリティマネジメント試験）",
            "令和7年度 情報処理技術者試験 統計資料（令和8年10月分・情報セキュリティマネジメント試験）",
            value_type="text",
            exam_year=STATISTICS_EXAM_YEAR,
            exam_session=STATISTICS_EXAM_SESSION,
            evidence="情報処理技術者試験 統計資料 令和8年10月分 情報セキュリティマネジメント試験",
        ),
    ]
