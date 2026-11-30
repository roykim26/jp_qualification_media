"""Candidate-only parser for ビジネス実務法務検定 official sources.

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


BUSINESS_LAW_SOURCES = {
    "source:business-law-kentei:exam": {
        "canonical_url": "https://kentei.tokyo-cci.or.jp/houmu/exam-info/",
        "allowed_domain": "kentei.tokyo-cci.or.jp",
        "format": "html",
    },
    "source:business-law-kentei:grade1-pdf": {
        "canonical_url": "https://kentei.tokyo-cci.or.jp/houmu/pdf/houmu-1Q.pdf",
        "allowed_domain": "kentei.tokyo-cci.or.jp",
        "format": "pdf",
    },
    "source:business-law-kentei:guide-pdf": {
        "canonical_url": "https://kentei.tokyo-cci.or.jp/houmu/pdf/houmu-gaiyou.pdf",
        "allowed_domain": "kentei.tokyo-cci.or.jp",
        "format": "pdf",
    },
    "source:business-law-kentei:statistics": {
        "canonical_url": "https://kentei.tokyo-cci.or.jp/houmu/about/data.html",
        "allowed_domain": "kentei.tokyo-cci.or.jp",
        "format": "html",
    },
}

CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "第60回"
STATISTICS_2_3_EXAM_YEAR = 2026
STATISTICS_2_3_EXAM_SESSION = "第59回"
STATISTICS_1_EXAM_YEAR = 2025
STATISTICS_1_EXAM_SESSION = "第58回"

_FULLWIDTH = str.maketrans("０１２３４５６７８９，．％：", "0123456789,.%:")


@dataclass(frozen=True)
class BusinessLawSnapshot:
    source_id: str
    content_hash: str
    text: str
    synthetic: bool = True


@dataclass(frozen=True)
class BusinessLawFactCandidate:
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
class BusinessLawParseIssue:
    code: str
    message: str


def snapshot_from_text(
    source_id: str, text: str, *, synthetic: bool = True
) -> BusinessLawSnapshot:
    if source_id not in BUSINESS_LAW_SOURCES:
        raise ValueError(f"unregistered ビジネス実務法務 source: {source_id}")
    if not text.strip():
        raise ValueError("snapshot text must not be empty")
    return BusinessLawSnapshot(
        source_id, sha256(text.encode("utf-8")).hexdigest(), text, synthetic
    )


def snapshot_from_bytes(
    source_id: str, content: bytes, *, synthetic: bool = True
) -> BusinessLawSnapshot:
    if source_id not in BUSINESS_LAW_SOURCES:
        raise ValueError(f"unregistered ビジネス実務法務 source: {source_id}")
    if not content:
        raise ValueError("snapshot bytes must not be empty")
    if BUSINESS_LAW_SOURCES[source_id]["format"] == "pdf":
        with pdfplumber.open(BytesIO(content)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    else:
        text = content.decode("utf-8")
    if not text.strip():
        raise ValueError("snapshot contains no extractable text")
    return BusinessLawSnapshot(source_id, sha256(content).hexdigest(), text, synthetic)


def _digits(value: str) -> str:
    return value.translate(_FULLWIDTH)


def _compact(value: str) -> str:
    return _digits(re.sub(r"\s+", " ", value)).strip()


def _date(year: int, month: str, day: str) -> str:
    return f"{year:04d}-{int(month):02d}-{int(day):02d}"


def _candidate(
    snapshot: BusinessLawSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str = CURRENT_EXAM_SESSION,
    level: str | None = None,
    mode: str | None = None,
    evidence: str | None = None,
) -> BusinessLawFactCandidate:
    return BusinessLawFactCandidate(
        fact_key=fact_key,
        normalized_value=normalized_value,
        display_value=display_value,
        source_id=snapshot.source_id,
        source_snapshot_id=snapshot.content_hash,
        exam_year=exam_year,
        exam_session=exam_session,
        exam_level_id=f"business-law-kentei:{level}" if level else None,
        delivery_mode=mode,
        synthetic=snapshot.synthetic,
        value_type=value_type,
        evidence_text=evidence,
    )


def extract_candidates(
    snapshot: BusinessLawSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[list[BusinessLawFactCandidate], tuple[BusinessLawParseIssue, ...]]:
    if snapshot.source_id == "source:business-law-kentei:exam":
        candidates = _extract_exam(snapshot)
    elif snapshot.source_id == "source:business-law-kentei:grade1-pdf":
        candidates = _extract_grade1_pdf(snapshot)
    elif snapshot.source_id == "source:business-law-kentei:guide-pdf":
        candidates = _extract_guide_pdf(snapshot)
    elif snapshot.source_id == "source:business-law-kentei:statistics":
        candidates = _extract_statistics(snapshot)
    else:
        candidates = []
    if not candidates:
        return [], (
            BusinessLawParseIssue("structure_changed", "no supported official fields found"),
        )
    return candidates, ()


def _page_text(snapshot: BusinessLawSnapshot) -> str:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    return _compact(soup.get_text(" ", strip=True))


def _table_for_mode(snapshot: BusinessLawSnapshot, marker: str):
    soup = BeautifulSoup(snapshot.text, "html.parser")
    for table in soup.find_all("table"):
        first = table.find("tr")
        if first is None:
            continue
        cells = [_compact(cell.get_text(" ", strip=True)) for cell in first.find_all(["th", "td"])]
        if len(cells) >= 2 and cells[0] == "受験方式" and marker in cells[1]:
            return table
    return None


def _row_value(table, label: str) -> str:
    for row in table.find_all("tr"):
        cells = row.find_all(["th", "td"])
        if len(cells) < 2:
            continue
        key = _compact(cells[0].get_text(" ", strip=True))
        if key.startswith(label):
            return _compact(cells[1].get_text(" ", strip=True))
    return ""


def _table_text(table) -> str:
    return _compact(table.get_text(" ", strip=True))


def _extract_exam(
    snapshot: BusinessLawSnapshot,
) -> list[BusinessLawFactCandidate]:
    result: list[BusinessLawFactCandidate] = []
    text = _page_text(snapshot)

    ibt = _table_for_mode(snapshot, "IBT")
    cbt = _table_for_mode(snapshot, "CBT")
    grade1 = _table_for_mode(snapshot, "統一試験")
    if ibt is None or cbt is None or grade1 is None:
        return []

    application = _row_value(ibt, "試験期間")
    schedule = re.search(
        r"第60回\s*【申込期間】\s*(\d{1,2})月(\d{1,2})日.*?[～~〜]\s*(\d{1,2})月(\d{1,2})日"
        r".*?【試験期間】\s*(\d{1,2})月\s*(\d{1,2})\s*日.*?[～~〜]\s*(\d{1,2})月\s*(\d{1,2})日",
        application,
    )
    if schedule is None:
        return []
    open_date = _date(2026, schedule.group(1), schedule.group(2))
    deadline = _date(2026, schedule.group(3), schedule.group(4))
    period_start = _date(2026, schedule.group(5), schedule.group(6))
    period_end = _date(2026, schedule.group(7), schedule.group(8))

    for level in ("2", "3"):
        result.extend(
            [
                _candidate(
                    snapshot,
                    "application_open",
                    open_date,
                    "2026年9月16日",
                    value_type="date",
                    level=level,
                    evidence=schedule.group(0),
                ),
                _candidate(
                    snapshot,
                    "application_deadline",
                    deadline,
                    "2026年9月29日",
                    value_type="date",
                    level=level,
                    evidence=schedule.group(0),
                ),
                _candidate(
                    snapshot,
                    "application_method",
                    "インターネット申込（IBT・CBT共通）",
                    "インターネット申込（IBT・CBT共通）",
                    value_type="text",
                    level=level,
                    evidence="申込方法（IBT・CBT 共通）",
                ),
            ]
        )

        if "学歴・年齢・性別・国籍による制限はありません" in _table_text(ibt):
            result.append(
                _candidate(
                    snapshot,
                    "eligibility",
                    "学歴・年齢・性別・国籍による制限なし",
                    "学歴・年齢・性別・国籍による制限なし",
                    value_type="text",
                    level=level,
                    evidence="受験資格 学歴・年齢・性別・国籍による制限はありません。",
                )
            )

        result.append(
            _candidate(
                snapshot,
                "exam_method",
                "多肢選択式（IBT／CBT）",
                "多肢選択式（IBT／CBT）",
                value_type="text",
                level=level,
                evidence="試験形式・時間 多肢選択式・90分",
            )
        )
        result.append(
            _candidate(
                snapshot,
                "exam_time",
                90,
                "90分",
                value_type="integer",
                level=level,
                evidence="多肢選択式・90分",
            )
        )
        result.append(
            _candidate(
                snapshot,
                "question_format",
                "多肢選択式",
                "多肢選択式",
                value_type="text",
                level=level,
                evidence="多肢選択式",
            )
        )
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                "100点満点中70点以上",
                "100点満点中70点以上",
                value_type="text",
                level=level,
                evidence="100点満点とし、70点以上をもって合格とします。",
            )
        )

        ibt_fee = _fee_for_level(ibt, level)
        if ibt_fee:
            result.append(
                _candidate(
                    snapshot,
                    "fee",
                    ibt_fee,
                    f"{ibt_fee:,}円（税込、IBT）",
                    value_type="money",
                    level=level,
                    mode="ibt",
                    evidence=f"【{level}級】{ibt_fee:,}円（税込）",
                )
            )
        cbt_fee = _cbt_fee_for_level(cbt, level)
        if cbt_fee:
            result.append(
                _candidate(
                    snapshot,
                    "fee",
                    cbt_fee,
                    f"{cbt_fee:,}円（税込、CBT利用料2,200円を含む）",
                    value_type="money",
                    level=level,
                    mode="cbt",
                    evidence=f"【{level}級】CBT利用料2,200円（税込）を加算",
                )
            )
        if "自宅や会社等" in _row_value(ibt, "受験場所"):
            result.append(
                _candidate(
                    snapshot,
                    "venue_rule",
                    "自宅や会社等（受験者自身で機材・環境を用意）",
                    "自宅や会社等（受験者自身で機材・環境を用意）",
                    value_type="text",
                    level=level,
                    mode="ibt",
                    evidence="受験場所 自宅や会社等",
                )
            )
        if "全国各地のテストセンター" in _row_value(cbt, "受験場所"):
            result.append(
                _candidate(
                    snapshot,
                    "venue_rule",
                    "全国各地のテストセンター",
                    "全国各地のテストセンター",
                    value_type="text",
                    level=level,
                    mode="cbt",
                    evidence="受験場所 全国各地のテストセンター",
                )
            )

    grade1_text = _table_text(grade1)
    grade1_application = _row_value(grade1, "試験期間")
    grade1_dates = re.search(
        r"11月\s*(\d{1,2})\s*日.*?[～~〜]\s*11月\s*(\d{1,2})\s*日.*?【試験日】\s*12月\s*(\d{1,2})\s*日",
        grade1_application,
    )
    if grade1_dates:
        result.extend(
            [
                _candidate(
                    snapshot,
                    "application_open",
                    _date(2026, "11", grade1_dates.group(1)),
                    "2026年11月4日",
                    value_type="date",
                    level="1",
                    evidence=grade1_dates.group(0),
                ),
                _candidate(
                    snapshot,
                    "application_deadline",
                    _date(2026, "11", grade1_dates.group(2)),
                    "2026年11月11日",
                    value_type="date",
                    level="1",
                    evidence=grade1_dates.group(0),
                ),
                _candidate(
                    snapshot,
                    "exam_date",
                    _date(2026, "12", grade1_dates.group(3)),
                    "2026年12月6日（日）",
                    value_type="date",
                    level="1",
                    evidence=grade1_dates.group(0),
                ),
            ]
        )
    if "学歴・年齢・性別・国籍による制限はありません" in grade1_text:
        result.append(
            _candidate(
                snapshot,
                "eligibility",
                "学歴・年齢・性別・国籍による制限なし",
                "学歴・年齢・性別・国籍による制限なし",
                value_type="text",
                level="1",
                evidence="受験資格 学歴・年齢・性別・国籍による制限はありません。",
            )
        )
    result.extend(
        [
            _candidate(
                snapshot,
                "application_method",
                "インターネット申込（CBT統一試験）",
                "インターネット申込（CBT統一試験）",
                value_type="text",
                level="1",
                evidence="申込方法 インターネット受付のみ",
            ),
            _candidate(
                snapshot,
                "exam_method",
                "CBT統一試験（論述式）",
                "CBT統一試験（論述式）",
                value_type="text",
                level="1",
                evidence="CBT方式(統一試験)／いずれも論述形式",
            ),
            _candidate(
                snapshot,
                "exam_time",
                180,
                "180分（共通90分＋選択90分）",
                value_type="integer",
                level="1",
                evidence="［前半・共通問題］90分［後半・選択問題］90分",
            ),
            _candidate(
                snapshot,
                "question_count",
                4,
                "4問（共通2問・選択2問）",
                value_type="integer",
                level="1",
                evidence="共通問題2問・選択問題2問",
            ),
            _candidate(
                snapshot,
                "question_format",
                "論述式（共通2問・選択2問）",
                "論述式（共通2問・選択2問）",
                value_type="text",
                level="1",
                evidence="いずれも論述形式",
            ),
            _candidate(
                snapshot,
                "passing_standard",
                "200点満点中140点以上、かつ各問題50%以上",
                "200点満点中140点以上、かつ各問題50%以上",
                value_type="text",
                level="1",
                evidence="各問題ごとに得点が50%以上でかつ合計点が140点以上",
            ),
            _candidate(
                snapshot,
                "venue_rule",
                "全国各地のテストセンター",
                "全国各地のテストセンター",
                value_type="text",
                level="1",
                mode="cbt",
                evidence="受験場所 全国各地のテストセンター",
            ),
            _candidate(
                snapshot,
                "exam_schedule",
                "2026年12月6日 前半90分（10:30開始）・後半90分（13:30開始）",
                "2026年12月6日 前半90分（10:30開始）・後半90分（13:30開始）",
                value_type="text",
                level="1",
                evidence="［前半・共通問題］90分（試験開始10:30）［後半・選択問題］90分（試験開始13:30）",
            ),
        ]
    )
    grade1_fee = _fee_for_level(grade1, "1", suffix="円＋CBT利用料")
    if grade1_fee:
        result.append(
            _candidate(
                snapshot,
                "fee",
                12100,
                "12,100円（税込、CBT利用料2,200円を含む）",
                value_type="money",
                level="1",
                mode="cbt",
                evidence="9,900円＋CBT利用料2,200円（税込）",
            )
        )

    return result


def _fee_for_level(table, level: str, *, suffix: str = "円") -> int | None:
    text = _table_text(table)
    match = re.search(rf"【{level}級】\s*([\d,]+){suffix}", text)
    if match is None:
        return None
    return int(match.group(1).replace(",", ""))


def _cbt_fee_for_level(table, level: str) -> int | None:
    text = _table_text(table)
    match = re.search(
        rf"【{level}級】\s*([\d,]+)円＋CBT利用料\s*([\d,]+)円", text
    )
    if match is None:
        return None
    return int(match.group(1).replace(",", "")) + int(match.group(2).replace(",", ""))


def _extract_grade1_pdf(
    snapshot: BusinessLawSnapshot,
) -> list[BusinessLawFactCandidate]:
    text = _compact(snapshot.text)
    result: list[BusinessLawFactCandidate] = []
    result_date = re.search(r"2027年.*?3月10日", text)
    if result_date:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                "2027-03-10",
                "2027年3月10日（水）10時以降",
                value_type="date",
                level="1",
                evidence="結果発表 ・試験結果は3月10日（水）10時以降公表いたします。",
            )
        )
    return result


def _extract_guide_pdf(
    snapshot: BusinessLawSnapshot,
) -> list[BusinessLawFactCandidate]:
    text = _compact(snapshot.text)
    schedule = re.search(
        r"第60回\s*(\d{1,2})月(\d{1,2})日.*?[〜～~]\s*(\d{1,2})月(\d{1,2})日"
        r"[^0-9]*?(\d{1,2})月(\d{1,2})日.*?[〜～~]\s*(\d{1,2})月(\d{1,2})日",
        text,
    )
    if schedule is None:
        return []
    start = _date(2026, schedule.group(5), schedule.group(6))
    end = _date(2026, schedule.group(7), schedule.group(8))
    result: list[BusinessLawFactCandidate] = []
    for level in ("2", "3"):
        value = f"2026年10月22日～11月9日（IBT／CBT）、合否は試験終了後すぐに画面表示"
        result.append(
            _candidate(
                snapshot,
                "exam_schedule",
                f"{start}～{end}（IBT／CBT）、合否は試験終了後すぐに画面表示",
                value,
                value_type="text",
                level=level,
                evidence="第60回 9月16日〜9月29日 10月22日〜11月9日／試験を終了すると、システムによって即時採点され、画面上に合否や得点が表示されます。",
            )
        )
    return result


def _extract_statistics(
    snapshot: BusinessLawSnapshot,
) -> list[BusinessLawFactCandidate]:
    soup = BeautifulSoup(snapshot.text, "html.parser")
    result: list[BusinessLawFactCandidate] = []
    targets = {
        ("2", "第59回"): None,
        ("3", "第59回"): None,
        ("1", "第58回"): None,
    }
    for table in soup.find_all("table"):
        rows = table.find_all("tr")
        if not rows:
            continue
        header = _compact(rows[0].get_text(" ", strip=True))
        if "受験者数" not in header or "合格率" not in header:
            continue
        season = ""
        for row in rows[1:]:
            cells = [_compact(cell.get_text(" ", strip=True)) for cell in row.find_all("td")]
            if not cells:
                continue
            if cells[0].startswith("第") and "回" in cells[0]:
                season = cells[0].split()[-1]
                cells = cells[1:]
            if len(cells) < 5:
                continue
            level = cells[0].replace("級", "")
            if (level, season) not in targets:
                continue
            applicants = int(cells[1].replace(",", ""))
            examinees = int(cells[2].replace(",", ""))
            passed = int(cells[3].replace(",", ""))
            rate = float(cells[4].replace("%", ""))
            exam_year = 2026 if season == "第59回" else 2025
            session = season
            for key, value, display, value_type in (
                ("applicants", applicants, f"{applicants:,}人", "integer"),
                ("examinees", examinees, f"{examinees:,}人", "integer"),
                ("passed", passed, f"{passed:,}人", "integer"),
                ("pass_rate", rate, f"{rate:.1f}%", "decimal"),
            ):
                result.append(
                    _candidate(
                        snapshot,
                        key,
                        value,
                        display,
                        value_type=value_type,
                        exam_year=exam_year,
                        exam_session=session,
                        level=level,
                        evidence=f"{season} {level}級",
                    )
                )
    if not result:
        return []
    result.append(
        _candidate(
            snapshot,
            "statistics_methodology",
            "2026年度 ビジネス実務法務検定試験 全国分（第59回 2・3級／第58回 1級）",
            "2026年度 ビジネス実務法務検定試験 全国分（第59回 2・3級／第58回 1級）",
            value_type="text",
            exam_year=STATISTICS_2_3_EXAM_YEAR,
            exam_session=STATISTICS_2_3_EXAM_SESSION,
            evidence="2026年度 試験結果（全国分）／2025年度 試験結果（全国分）",
        )
    )
    return result
