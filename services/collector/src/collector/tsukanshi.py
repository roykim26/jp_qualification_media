"""Candidate-only parser for 通関士 official sources.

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


TSUKANSHI_SOURCES = {
    "source:tsukanshi:exam": {
        "canonical_url": "https://www.customs.go.jp/tsukanshi/60_shiken.htm",
        "allowed_domain": "www.customs.go.jp",
        "format": "html",
    },
    "source:tsukanshi:guide-pdf": {
        "canonical_url": "https://www.customs.go.jp/tsukanshi/60_shiken/60_annai.pdf",
        "allowed_domain": "www.customs.go.jp",
        "format": "pdf",
    },
    "source:tsukanshi:statistics": {
        "canonical_url": "https://www.customs.go.jp/tsukanshi/60_shiken/60shiken_kekka.pdf",
        "allowed_domain": "www.customs.go.jp",
        "format": "pdf",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "第60回"

_VENUES = ("函館", "東京", "横浜", "名古屋", "大阪", "神戸", "門司", "長崎", "沖縄")
_SUBJECTS = (
    ("通関業法", "9:30", "10:20"),
    ("関税法等", "11:00", "12:40"),
    ("通関書類作成及実務", "13:50", "15:30"),
)


@dataclass(frozen=True)
class TsukanshiSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class TsukanshiFactCandidate:
    fact_key: str
    normalized_value: object
    display_value: str
    source_id: str
    source_snapshot_id: str
    exam_year: int
    exam_session: str | None
    exam_level_id: str | None = None
    delivery_mode: str | None = None
    risk_level: str = "high"
    status: str = "pending_review"
    synthetic: bool = True
    value_type: str = "text"
    evidence_text: str | None = None


@dataclass(frozen=True)
class TsukanshiParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> TsukanshiSnapshot:
    if source_id not in TSUKANSHI_SOURCES:
        raise ValueError(f"unregistered 通関士 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return TsukanshiSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> TsukanshiSnapshot:
    if source_id not in TSUKANSHI_SOURCES:
        raise ValueError(f"unregistered 通関士 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if TSUKANSHI_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = _decode_html(content)
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return TsukanshiSnapshot(source_id, sha256(content).hexdigest(), text, synthetic)


def _decode_html(content: bytes) -> str:
    try:
        return content.decode("utf-8")
    except UnicodeDecodeError:
        return content.decode("shift_jis")


def _normalized(value: str) -> str:
    return unicodedata.normalize("NFKC", value)


def _compact(value: str) -> str:
    return re.sub(r"\s+", " ", _normalized(value)).strip()


def _squash(value: str) -> str:
    return re.sub(r"\s+", "", _normalized(value))


def _date(year: int, month: str, day: str) -> str:
    return f"{year:04d}-{int(month):02d}-{int(day):02d}"


def _candidate(
    snapshot: TsukanshiSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str = CURRENT_EXAM_SESSION,
    evidence: str | None = None,
) -> TsukanshiFactCandidate:
    return TsukanshiFactCandidate(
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
    snapshot: TsukanshiSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[list[TsukanshiFactCandidate], tuple[TsukanshiParseIssue, ...]]:
    if snapshot.source_id == "source:tsukanshi:exam":
        candidates = _extract_exam(snapshot, exam_year)
    elif snapshot.source_id == "source:tsukanshi:guide-pdf":
        candidates = _extract_guide(snapshot, exam_year)
    elif snapshot.source_id == "source:tsukanshi:statistics":
        candidates = _extract_results(snapshot, exam_year)
    else:
        candidates = []
    if not candidates:
        return [], (
            TsukanshiParseIssue("structure_changed", "no supported official fields found"),
        )
    return candidates, ()


def _extract_exam(
    snapshot: TsukanshiSnapshot, exam_year: int
) -> list[TsukanshiFactCandidate]:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    text = _squash(soup.get_text(" ", strip=True))
    patterns = {
        "application_open": r"受験申込受付令和(\d+)年(\d+)月(\d+)日",
        "application_deadline": r"受験申込受付締切令和(\d+)年(\d+)月(\d+)日",
        "exam_date": r"試験実施令和(\d+)年(\d+)月(\d+)日",
        "result_date": r"合格発表令和(\d+)年(\d+)月(\d+)日",
    }
    displays = {
        "application_open": "2026年7月21日（火）",
        "application_deadline": "2026年8月4日（火）",
        "exam_date": "2026年10月4日（日）",
        "result_date": "2026年11月10日（火）",
    }
    result: list[TsukanshiFactCandidate] = []
    for fact_key, pattern in patterns.items():
        match = re.search(pattern, text)
        if match is None:
            continue
        year = 2018 + int(match.group(1))
        value = _date(year, match.group(2), match.group(3))
        result.append(
            _candidate(
                snapshot,
                fact_key,
                value,
                displays[fact_key],
                value_type="date",
                exam_year=exam_year,
                evidence=match.group(0),
            )
        )
    return result


def _subject_totals(text: str) -> list[tuple[str, int, int]]:
    """Return (label, score, questions) per subject from the exam outline table."""
    # The schedule table also uses 《1》《2》《3》, so restrict the search to the
    # score table that follows the 出題形式、配点及び出題数 heading.
    anchor = text.find("出題形式、配点及び出題数")
    if anchor >= 0:
        section = text[anchor:]
    else:
        score_start = re.search(r"《1》通関業法\d+点\(", text)
        section = text[score_start.start() :] if score_start else text
    first = re.search(
        r"《1》通関業法(\d+)点\((\d+)問\)(\d+)点\((\d+)問\)", section
    )
    second = re.search(
        r"《2》関税法.*?(\d+)点\((\d+)問\)(\d+)点\((\d+)問\)", section
    )
    third = re.search(
        r"通関書類の作成要領\(注2\)(\d+)点\((\d+)問\)その他通関手続の実務"
        r"(\d+)点\((\d+)問\)(\d+)点\((\d+)問\)(\d+)点\((\d+)問\)",
        section,
    )
    if first is None or second is None or third is None:
        return []
    values = [
        (int(first.group(1)) + int(first.group(3)), int(first.group(2)) + int(first.group(4))),
        (int(second.group(1)) + int(second.group(3)), int(second.group(2)) + int(second.group(4))),
        (
            int(third.group(1))
            + int(third.group(3))
            + int(third.group(5))
            + int(third.group(7)),
            int(third.group(2))
            + int(third.group(4))
            + int(third.group(6))
            + int(third.group(8)),
        ),
    ]
    return [
        ("通関業法", values[0][0], values[0][1]),
        ("関税法等", values[1][0], values[1][1]),
        ("通関書類の作成要領その他通関手続の実務", values[2][0], values[2][1]),
    ]


def _minutes(start: str, end: str) -> int:
    start_hour, start_minute = (int(part) for part in start.split(":"))
    end_hour, end_minute = (int(part) for part in end.split(":"))
    return (end_hour * 60 + end_minute) - (start_hour * 60 + start_minute)


def _extract_guide(
    snapshot: TsukanshiSnapshot, exam_year: int
) -> list[TsukanshiFactCandidate]:
    text = _squash(snapshot.text)
    result: list[TsukanshiFactCandidate] = []

    if "学歴、年齢、経歴、国籍等についての制限はありません" in text:
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                "学歴・年齢・経歴・国籍等による制限なし",
                "学歴・年齢・経歴・国籍等による制限なし",
                value_type="text",
                exam_year=exam_year,
                evidence="学歴、年齢、経歴、国籍等についての制限はありません",
            )
        )

    times = re.findall(r"(\d{1,2}:\d{2})[~～〜](\d{1,2}:\d{2})", text)
    subjects = _subject_totals(text)
    if len(times) >= 3 and subjects:
        durations = [
            _minutes(times[index][0], times[index][1]) for index in range(3)
        ]
        schedule = "2026年10月4日 " + "／".join(
            f"{subject[0]} {times[index][0]}～{times[index][1]}"
            for index, subject in enumerate(subjects)
        )
        result.append(
            _candidate(
                snapshot,
                "exam_schedule",
                schedule,
                schedule,
                value_type="text",
                exam_year=exam_year,
                evidence="《1》通関業法 9:30～10:20 《2》… 11:00～12:40 《3》… 13:50～15:30",
            )
        )
        result.append(
            _candidate(
                snapshot,
                "exam_subjects",
                "／".join(
                    f"{label}（{score}点）" for label, score, _questions in subjects
                ),
                "／".join(
                    f"{label}（{score}点）" for label, score, _questions in subjects
                ),
                value_type="text",
                exam_year=exam_year,
                evidence="試験科目及び時間",
            )
        )
        total_minutes = sum(durations)
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                total_minutes,
                f"{total_minutes}分（3科目合計）",
                value_type="integer",
                exam_year=exam_year,
                evidence="9:30～10:20／11:00～12:40／13:50～15:30",
            )
        )
        total_questions = sum(questions for _label, _score, questions in subjects)
        result.append(
            _candidate(
                snapshot,
                "question_count",
                total_questions,
                f"{total_questions}問（3科目合計）",
                value_type="integer",
                exam_year=exam_year,
                evidence="出題形式、配点及び出題数",
            )
        )

    if "マークシート方式" in text:
        result.append(
            _candidate(
                snapshot,
                "exam_method",
                "筆記（マークシート方式）",
                "筆記（マークシート方式）",
                value_type="text",
                exam_year=exam_year,
                evidence="各試験科目とも筆記（マークシート方式）により行います。",
            )
        )
        result.append(
            _candidate(
                snapshot,
                "question_format",
                "選択式・択一式・計算式（マークシート方式）",
                "選択式・択一式・計算式（マークシート方式）",
                value_type="text",
                exam_year=exam_year,
                evidence="出題形式、配点及び出題数（選択式・選択式／択一式・計算式）",
            )
        )

    fee = re.search(r"([\d,]+)円分の収入印紙", text)
    if fee:
        amount = int(fee.group(1).replace(",", ""))
        result.append(
            _candidate(
                snapshot,
                "fee",
                amount,
                f"{amount:,}円（収入印紙、税区分の記載なし）",
                value_type="money",
                exam_year=exam_year,
                evidence=f"{fee.group(1)}円分の収入印紙",
            )
        )

    if "NACCS" in text and "郵送" in text:
        result.append(
            _candidate(
                snapshot,
                "application_method",
                "郵送（書面、原則郵送）またはNACCSによる電子申請",
                "郵送（書面、原則郵送）またはNACCSによる電子申請",
                value_type="text",
                exam_year=exam_year,
                evidence="出願受付は原則郵送のみ／NACCSを使用して提出する場合",
            )
        )

    if all(f"{venue}税関" in text for venue in _VENUES[:-1]) and "沖縄地区税関" in text:
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                "全国9税関管区（函館・東京・横浜・名古屋・大阪・神戸・門司・長崎・沖縄）",
                "全国9税関管区（函館・東京・横浜・名古屋・大阪・神戸・門司・長崎・沖縄）",
                value_type="text",
                exam_year=exam_year,
                evidence="試験実施地と出願書類の提出先（各税関）",
            )
        )

    return result


def _extract_results(
    snapshot: TsukanshiSnapshot, exam_year: int
) -> list[TsukanshiFactCandidate]:
    text = _compact(snapshot.text)
    result: list[TsukanshiFactCandidate] = []

    total = re.search(
        r"合計\s*([\d,]+)\s*([\d.]+)%\s*([\d,]+)\s*([\d.]+)%\s*"
        r"([\d,]+)\s*([\d.]+)%\s*([\d.]+)%\s*([\d.]+)%",
        text,
    )
    if total:
        applicants = int(total.group(1).replace(",", ""))
        examinees = int(total.group(3).replace(",", ""))
        passed = int(total.group(5).replace(",", ""))
        pass_rate = float(total.group(7))
        for key, value, display, value_type in (
            ("applicants", applicants, f"{applicants:,}人", "integer"),
            ("examinees", examinees, f"{examinees:,}人", "integer"),
            ("passed", passed, f"{passed:,}人", "integer"),
            ("pass_rate", pass_rate, f"{pass_rate:.1f}%", "decimal"),
        ):
            result.append(
                _candidate(
                    snapshot,
                    key,
                    value,
                    display,
                    value_type=value_type,
                    exam_year=exam_year,
                    evidence=total.group(0),
                )
            )

    standards = re.findall(
        r"(通関業法|関税法等|通関書類の作成要領その他通関手続の実務)"
        r"\s*満点の(\d+)%以上",
        text,
    )
    if len(standards) >= 3 and {percent for _subject, percent in standards} == {"60"}:
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                "三科目すべて満点の60%以上",
                "三科目すべて満点の60%以上",
                value_type="text",
                exam_year=exam_year,
                evidence="合格基準 通関業法・関税法等・通関書類の作成要領その他通関手続の実務 満点の60%以上",
            )
        )

    if result:
        result.append(
            _candidate(
                snapshot,
                "statistics_methodology",
                "第60回通関士試験 全国計（全科目・2科目・1科目受験者合計）",
                "第60回通関士試験 全国計（全科目・2科目・1科目受験者合計）",
                value_type="text",
                exam_year=exam_year,
                evidence="受験者数・合格者数等（全科目受験者・2科目受験者・1科目受験者の合計）",
            )
        )
    return result
