"""Candidate-only parser for 第二種電気工事士（ECEE）official sources.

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


ELECTRICIAN_SECOND_SOURCES = {
    "source:electrician-second:exam": {
        "canonical_url": "https://www.shiken.or.jp/construction/second/",
        "allowed_domain": "www.shiken.or.jp",
        "format": "html",
    },
    "source:electrician-second:department": {
        "canonical_url": "https://www.shiken.or.jp/construction/second/department/",
        "allowed_domain": "www.shiken.or.jp",
        "format": "html",
    },
    "source:electrician-second:guide-pdf": {
        "canonical_url": "https://www.shiken.or.jp/construction/upload/r8kmousikomiannai2.pdf",
        "allowed_domain": "www.shiken.or.jp",
        "format": "pdf",
        "max_bytes": 25 * 1024 * 1024,
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "令和8年度下期"
EXAM_LEVEL_ID = "electrician-second:single"

_DATE = r"(\d{4})年(\d{1,2})月(\d{1,2})日"
_TILDE = r"[〜～~]"


@dataclass(frozen=True)
class ElectricianSecondSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class ElectricianSecondFactCandidate:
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
class ElectricianSecondParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> ElectricianSecondSnapshot:
    if source_id not in ELECTRICIAN_SECOND_SOURCES:
        raise ValueError(f"unregistered 第二種電気工事士 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return ElectricianSecondSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> ElectricianSecondSnapshot:
    if source_id not in ELECTRICIAN_SECOND_SOURCES:
        raise ValueError(f"unregistered 第二種電気工事士 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if ELECTRICIAN_SECOND_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = _decode_html(content)
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return ElectricianSecondSnapshot(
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


def _page_text(snapshot: ElectricianSecondSnapshot) -> str:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    for element in soup(["script", "style", "noscript"]):
        element.decompose()
    return _squash(soup.get_text(" ", strip=True))


def _page_lines(snapshot: ElectricianSecondSnapshot) -> list[str]:
    if ELECTRICIAN_SECOND_SOURCES[snapshot.source_id]["format"] == "pdf":
        raw = snapshot.text
    else:
        soup = BeautifulSoup(snapshot.text, "html.parser")
        for element in soup(["script", "style", "noscript"]):
            element.decompose()
        raw = soup.get_text("\n", strip=True)
    return [line.strip() for line in _normalized(raw).splitlines() if line.strip()]


def _date(year: str, month: str, day: str) -> str:
    return f"{int(year):04d}-{int(month):02d}-{int(day):02d}"


def _candidate(
    snapshot: ElectricianSecondSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str = CURRENT_EXAM_SESSION,
    exam_component: str | None = None,
    delivery_mode: str | None = None,
    evidence: str | None = None,
) -> ElectricianSecondFactCandidate:
    return ElectricianSecondFactCandidate(
        fact_key=fact_key,
        normalized_value=normalized_value,
        display_value=display_value,
        source_id=snapshot.source_id,
        source_snapshot_id=snapshot.content_hash,
        exam_year=exam_year,
        exam_session=exam_session,
        exam_level_id=EXAM_LEVEL_ID,
        exam_component=exam_component,
        delivery_mode=delivery_mode,
        synthetic=snapshot.synthetic,
        value_type=value_type,
        evidence_text=evidence,
    )


def extract_candidates(
    snapshot: ElectricianSecondSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[
    list[ElectricianSecondFactCandidate],
    tuple[ElectricianSecondParseIssue, ...],
]:
    if snapshot.source_id == "source:electrician-second:exam":
        candidates = _extract_exam(snapshot, exam_year)
    elif snapshot.source_id == "source:electrician-second:department":
        candidates = _extract_department(snapshot, exam_year)
    elif snapshot.source_id == "source:electrician-second:guide-pdf":
        candidates = _extract_guide(snapshot, exam_year)
    else:
        candidates = []
    if not candidates:
        return [], (
            ElectricianSecondParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_exam(
    snapshot: ElectricianSecondSnapshot, exam_year: int
) -> list[ElectricianSecondFactCandidate]:
    text = _page_text(snapshot)
    result: list[ElectricianSecondFactCandidate] = []

    window = re.search(
        r"申込受付期間" + _DATE + r".*?" + _TILDE + r"\s*" + _DATE,
        text,
    )
    if window:
        open_date = _date(*window.group(1, 2, 3))
        deadline = _date(*window.group(4, 5, 6))
        result.append(
            _candidate(
                snapshot,
                "application_open",
                open_date,
                f"{int(window.group(1))}年{int(window.group(2))}月{int(window.group(3))}日",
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
                f"{int(window.group(4))}年{int(window.group(5))}月{int(window.group(6))}日",
                value_type="date",
                exam_year=exam_year,
                evidence=window.group(0),
            )
        )

    cbt = re.search(
        r"学科試験CBT方式" + _DATE + r".*?" + _TILDE + r"\s*" + _DATE,
        text,
    )
    paper = re.search(r"学科試験筆記方式" + _DATE, text)
    skill = re.search(
        r"技能試験" + _DATE + r"[^0-9]*?または" + _DATE, text
    )
    if window and cbt and paper and skill:
        schedule = (
            f"申込 {open_date}～{deadline}"
            f"／学科CBT {_date(*cbt.group(1, 2, 3))}～{_date(*cbt.group(4, 5, 6))}"
            f"／学科筆記 {_date(*paper.group(1, 2, 3))}"
            f"／技能 {_date(*skill.group(1, 2, 3))}・{_date(*skill.group(4, 5, 6))}"
        )
        result.append(
            _candidate(
                snapshot,
                "exam_schedule",
                schedule,
                schedule,
                value_type="text",
                exam_year=exam_year,
                evidence=f"{cbt.group(0)}／{paper.group(0)}／{skill.group(0)}",
            )
        )

    internet_fee = re.search(
        r"インターネット申込み.{0,40}?([\d,]+)円\(非課税\)", text
    )
    mail_fee = re.search(r"郵送で書面の申込み.{0,20}?([\d,]+)円\(非課税\)", text)
    if internet_fee:
        amount = int(internet_fee.group(1).replace(",", ""))
        display = f"{amount:,}円（インターネット申込み・非課税）"
        if mail_fee:
            display += f"／{int(mail_fee.group(1).replace(',', '')):,}円（郵送・非課税）"
        result.append(
            _candidate(
                snapshot,
                "fee",
                amount,
                display,
                value_type="money",
                exam_year=exam_year,
                evidence=f"{internet_fee.group(0)}／{mail_fee.group(0) if mail_fee else ''}",
            )
        )

    if "原則インターネット申込み" in text:
        value = "原則インターネット申込み（マイページから手続き）"
        result.append(
            _candidate(
                snapshot,
                "application_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="原則インターネット申込みとなります。",
            )
        )

    return result


def _extract_department(
    snapshot: ElectricianSecondSnapshot, exam_year: int
) -> list[ElectricianSecondFactCandidate]:
    text = _page_text(snapshot)
    result: list[ElectricianSecondFactCandidate] = []

    time_and_count = re.search(r"試験時間(\d+)分出題数(\d+)問", text)
    if time_and_count:
        minutes = int(time_and_count.group(1))
        questions = int(time_and_count.group(2))
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                minutes,
                f"{minutes}分",
                value_type="integer",
                exam_year=exam_year,
                exam_component="written",
                evidence=time_and_count.group(0),
            )
        )
        result.append(
            _candidate(
                snapshot,
                "question_count",
                questions,
                f"{questions}問",
                value_type="integer",
                exam_year=exam_year,
                exam_component="written",
                evidence=time_and_count.group(0),
            )
        )

    if "四肢択一方式" in text:
        value = "四肢択一（一般問題30問程度・配線図問題20問程度）"
        result.append(
            _candidate(
                snapshot,
                "question_format",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="written",
                evidence="出題形式は四肢択一方式",
            )
        )

    lines = _page_lines(snapshot)
    for index, line in enumerate(lines):
        if "学科試験科目は次の7科目です" in line:
            subjects = lines[index + 1 : index + 8]
            if len(subjects) == 7:
                value = "／".join(subjects)
                result.append(
                    _candidate(
                        snapshot,
                        "exam_subjects",
                        value,
                        value,
                        value_type="text",
                        exam_year=exam_year,
                        evidence="学科試験科目は次の7科目です。" + value,
                    )
                )
            break
    return result


def _extract_guide(
    snapshot: ElectricianSecondSnapshot, exam_year: int
) -> list[ElectricianSecondFactCandidate]:
    lines = _page_lines(snapshot)
    text = "\n".join(lines)
    result: list[ElectricianSecondFactCandidate] = []

    if "受験に対して制限や条件はございません" in text:
        value = "受験に対する制限・条件なし（どなたでも受験可能）"
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="受験に対して制限や条件はございません。どなたでも受験ができます。",
            )
        )

    if "学科試験における合格基準点は、60点とする" in text:
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                "学科試験 60点以上",
                "学科試験 60点以上",
                value_type="text",
                exam_year=exam_year,
                exam_component="written",
                evidence="学科試験における合格基準点は、60点とする。",
            )
        )

    if "技能試験における合格基準は、作品に欠陥がないこととする" in text:
        value = "作品に欠陥がないこと"
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="skill",
                evidence="技能試験における合格基準は、作品に欠陥がないこととする。",
            )
        )
        skill_format = "実技（配線図で与えられた問題を一定時間内に完成）"
        result.append(
            _candidate(
                snapshot,
                "question_format",
                skill_format,
                skill_format,
                value_type="text",
                exam_year=exam_year,
                exam_component="skill",
                evidence="持参した作業用工具により、配線図で与えられた問題を一定時間内に完成させる",
            )
        )

    paper_result = re.search(
        r"学科試験結果発表日\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日", text
    )
    if paper_result:
        value = _date(str(exam_year), paper_result.group(1), paper_result.group(2))
        result.append(
            _candidate(
                snapshot,
                "result_date",
                value,
                f"{exam_year}年{int(paper_result.group(1))}月{int(paper_result.group(2))}日",
                value_type="date",
                exam_year=exam_year,
                exam_component="written",
                delivery_mode="paper",
                evidence="学科試験結果発表日 " + paper_result.group(0),
            )
        )

    if "受験日から2週間経過後の12:00" in text:
        value = "受験日から2週間経過後の12:00（予定）"
        result.append(
            _candidate(
                snapshot,
                "result_date",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                exam_component="written",
                delivery_mode="cbt",
                evidence="CBT方式のみ 受験日から2週間経過後の12:00より(予定)",
            )
        )

    skill_result = re.search(
        r"技能試験結果発表日\s*令和(\d+)年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日",
        text,
    )
    if skill_result:
        year = 2018 + int(skill_result.group(1))
        value = _date(str(year), skill_result.group(2), skill_result.group(3))
        result.append(
            _candidate(
                snapshot,
                "result_date",
                value,
                f"{year}年{int(skill_result.group(2))}月{int(skill_result.group(3))}日",
                value_type="date",
                exam_year=exam_year,
                exam_component="skill",
                evidence="技能試験結果発表日 令和"
                + skill_result.group(1)
                + "年 "
                + skill_result.group(2)
                + " 月 "
                + skill_result.group(3)
                + " 日",
            )
        )

    if "CBT方式か筆記方式の選択制" in text:
        value = "学科：CBT方式または筆記方式（選択制）／技能：実技（配線図課題）"
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence="学科試験は、CBT方式か筆記方式の選択制となります。",
            )
        )

    if (
        "学科試験(CBT方式)は、各都道府県での開催" in text
        and "技能試験日は、試験地によって設定日が異なります" in text
    ):
        value = "学科CBTは各都道府県、筆記・技能は試験地選択（離島なし）。技能は試験地ごとに実施日が異なる"
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                value,
                value,
                value_type="text",
                exam_year=exam_year,
                evidence=(
                    "学科試験(CBT方式)は、各都道府県での開催となります。"
                    "技能試験日は、試験地によって設定日が異なります。"
                ),
            )
        )
    return result
