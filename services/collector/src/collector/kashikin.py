"""Offline-first adapter for the registered 貸金業務取扱主任者 official pages.

Every extractor returns *candidates* only.  Approval is performed separately by
the local admin review service; this module never writes to PostgreSQL.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from hashlib import sha256
from urllib.parse import urlsplit

from bs4 import BeautifulSoup

from collector.http_policy import SafeFetcher


KASHIKIN_SOURCES = {
    "source:kashikin-shuninsha:home": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:enforcement": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/enforcement.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:schedule": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/exam/",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:guide": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/imp_guidance.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:application": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/app/",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:result": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/result.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:faq": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/faq/qualifying_exam.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:item-range": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/item_range/",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:topics-21": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/topics/20261116_2.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:result-20": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/20th/announce1.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:result-19": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/19th/announce1.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:result-3": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/3rd/announce1.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:result-2": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/2nd/announce1.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
    "source:kashikin-shuninsha:result-1": {
        "canonical_url": "https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/1st/announce1.php",
        "allowed_domain": "www.j-fsa.or.jp",
    },
}

# The current captured cycle.  The task requires an explicit exam session for
# every dynamic fact; history pages carry their own 第N回 + year.
CURRENT_EXAM_YEAR = 2026
CURRENT_EXAM_SESSION = "第21回"

_JAPANESE_ERA_OFFSET = {"令和": 2018, "平成": 1988}
_DATE_PATTERN = re.compile(r"(令和|平成)(元|\d+)年\s*(\d+)月\s*(\d+)日")


@dataclass(frozen=True)
class KashikinSnapshot:
    source_id: str
    content_hash: str
    html: str
    synthetic: bool = True


@dataclass(frozen=True)
class KashikinFactCandidate:
    fact_key: str
    normalized_value: object
    display_value: str
    source_id: str
    source_snapshot_id: str
    exam_year: int
    exam_session: str | None = CURRENT_EXAM_SESSION
    risk_level: str = "high"
    status: str = "pending_review"
    synthetic: bool = True
    value_type: str = "text"
    evidence_text: str | None = None


@dataclass(frozen=True)
class KashikinParseIssue:
    code: str
    message: str


def snapshot_from_html(
    source_id: str, html: str, *, synthetic: bool = True
) -> KashikinSnapshot:
    if source_id not in KASHIKIN_SOURCES:
        raise ValueError(f"unregistered 貸金業務取扱主任者 source: {source_id}")
    if not html.strip():
        raise ValueError("snapshot HTML must not be empty")
    return KashikinSnapshot(
        source_id, sha256(html.encode("utf-8")).hexdigest(), html, synthetic
    )


def _text(node) -> str:
    return node.get_text(" ", strip=True)


def _table_rows(soup) -> dict[str, str]:
    rows: dict[str, str] = {}
    for row in soup.select("table tr"):
        header = row.find("th")
        value = row.find("td")
        if header is not None and value is not None:
            key = _text(header)
            if key and key not in rows:
                rows[key] = _text(value)
    return rows


def _digits(value: str) -> str:
    return value.translate(str.maketrans("０１２３４５６７８９，", "0123456789,"))


def _parse_era_date(value: str) -> str | None:
    match = _DATE_PATTERN.search(value)
    if match is None:
        return None
    era, year, month, day = match.groups()
    year_number = 1 if year == "元" else int(_digits(year))
    return f"{_JAPANESE_ERA_OFFSET[era] + year_number:04d}-{int(month):02d}-{int(day):02d}"


def _format_ja_date(year: int, month: int, day: int) -> str:
    return f"{year}年{month}月{day}日"


def _month_day(text: str, exam_year: int, *, next_year_if_earlier: int | None = None) -> str | None:
    match = re.search(r"(\d{1,2})月\s*(\d{1,2})日", text)
    if match is None:
        return None
    month, day = int(match.group(1)), int(match.group(2))
    year = exam_year
    if next_year_if_earlier is not None and month < next_year_if_earlier:
        year += 1
    return f"{year:04d}-{month:02d}-{day:02d}"


def _candidate(
    snapshot: KashikinSnapshot,
    fact_key: str,
    normalized_value: object,
    display_value: str,
    *,
    value_type: str,
    evidence: str | None = None,
    exam_year: int = CURRENT_EXAM_YEAR,
    exam_session: str | None = CURRENT_EXAM_SESSION,
) -> KashikinFactCandidate:
    return KashikinFactCandidate(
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
    snapshot: KashikinSnapshot,
    *,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> tuple[list[KashikinFactCandidate], tuple[KashikinParseIssue, ...]]:
    soup = BeautifulSoup(snapshot.html, "html.parser")
    source_id = snapshot.source_id
    candidates: list[KashikinFactCandidate] = []

    if source_id == "source:kashikin-shuninsha:enforcement":
        candidates.extend(_extract_enforcement(snapshot, soup, exam_year))
    elif source_id == "source:kashikin-shuninsha:guide":
        candidates.extend(_extract_guide(snapshot, soup))
    elif source_id == "source:kashikin-shuninsha:application":
        candidates.extend(_extract_application(snapshot, soup, exam_year))
    elif source_id == "source:kashikin-shuninsha:faq":
        candidates.extend(_extract_faq(snapshot, soup))
    elif source_id == "source:kashikin-shuninsha:item-range":
        candidates.extend(_extract_item_range(snapshot, soup))
    elif source_id == "source:kashikin-shuninsha:topics-21":
        candidates.extend(_extract_topics21(snapshot, soup))
    elif source_id == "source:kashikin-shuninsha:result":
        candidates.extend(_extract_result_history(snapshot, soup))
    elif source_id.startswith("source:kashikin-shuninsha:result-"):
        candidates.extend(_extract_result_statistics(snapshot, soup))

    if not candidates:
        return [], (
            KashikinParseIssue(
                "structure_changed", "no supported official fields found"
            ),
        )
    return candidates, ()


def _extract_enforcement(snapshot, soup, exam_year: int) -> list[KashikinFactCandidate]:
    rows = _table_rows(soup)
    result: list[KashikinFactCandidate] = []
    method = rows.get("試験方法")
    answer_method = rows.get("解答方式")
    if method:
        display = f"{method}（{answer_method}）" if answer_method else method
        result.append(
            _candidate(snapshot, "exam_method", display, display, value_type="text", evidence=display)
        )
    count = rows.get("試験問題数")
    if count:
        number = re.search(r"(\d+)", _digits(count))
        if number:
            result.append(
                _candidate(
                    snapshot,
                    "question_count",
                    int(number.group(1)),
                    count,
                    value_type="integer",
                    evidence=count,
                )
            )
    question_format = rows.get("出題形式")
    if question_format:
        result.append(
            _candidate(
                snapshot,
                "question_format",
                question_format,
                question_format,
                value_type="text",
                evidence=question_format,
            )
        )
    exam_time = rows.get("試験時間")
    if exam_time:
        hours = re.search(r"(\d+)\s*時間", _digits(exam_time))
        if hours:
            result.append(
                _candidate(
                    snapshot,
                    "exam_time",
                    int(hours.group(1)) * 60,
                    exam_time,
                    value_type="integer",
                    evidence=exam_time,
                )
            )
    fee = rows.get("受験手数料")
    if fee:
        amount = re.search(r"([\d,]+)\s*円", _digits(fee))
        if amount:
            result.append(
                _candidate(
                    snapshot,
                    "fee",
                    int(amount.group(1).replace(",", "")),
                    amount.group(0),
                    value_type="money",
                    evidence=fee,
                )
            )
    return result


def _extract_guide(snapshot, soup) -> list[KashikinFactCandidate]:
    rows = _table_rows(soup)
    result: list[KashikinFactCandidate] = []
    exam_date = _parse_era_date(rows.get("試験日", ""))
    if exam_date:
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                exam_date,
                rows["試験日"],
                value_type="date",
                evidence=rows["試験日"],
                exam_year=int(exam_date[:4]),
            )
        )
    result_date = _parse_era_date(rows.get("合格発表日", ""))
    if result_date:
        result.append(
            _candidate(
                snapshot,
                "result_date",
                result_date,
                rows["合格発表日"],
                value_type="date",
                evidence=rows["合格発表日"],
                exam_year=int(exam_date[:4]) if exam_date else CURRENT_EXAM_YEAR,
            )
        )
    return result


def _extract_application(snapshot, soup, exam_year: int) -> list[KashikinFactCandidate]:
    rows = _table_rows(soup)
    result: list[KashikinFactCandidate] = []
    window = rows.get("申込受付期間")
    if window:
        match = re.search(
            r"(\d{1,2})月\s*(\d{1,2})日.*?(\d{1,2})月\s*(\d{1,2})日.*?(\d{1,2})時\s*(\d{1,2})分",
            _digits(window),
        )
        if match:
            start_month, start_day, end_month, end_day, hour, minute = map(
                int, match.groups()
            )
            start = f"{exam_year:04d}-{start_month:02d}-{start_day:02d}T00:00:00+09:00"
            end = f"{exam_year:04d}-{end_month:02d}-{end_day:02d}T{hour:02d}:{minute:02d}:00+09:00"
            result.append(
                _candidate(
                    snapshot,
                    "application_open",
                    start,
                    f"{_format_ja_date(exam_year, start_month, start_day)}（受付開始）",
                    value_type="datetime",
                    evidence=window,
                    exam_year=exam_year,
                )
            )
            result.append(
                _candidate(
                    snapshot,
                    "application_deadline",
                    end,
                    f"{_format_ja_date(exam_year, end_month, end_day)} {hour:02d}:{minute:02d}（締切）",
                    value_type="datetime",
                    evidence=window,
                    exam_year=exam_year,
                )
            )
    payment = next(
        (value for key, value in rows.items() if "振込期限" in key), None
    )
    if payment:
        payment_date = _month_day(payment, exam_year)
        if payment_date:
            result.append(
                _candidate(
                    snapshot,
                    "payment_deadline",
                    f"{payment_date}T00:00:00+09:00",
                    f"{_format_ja_date(int(payment_date[:4]), int(payment_date[5:7]), int(payment_date[8:10]))}（振込期限）",
                    value_type="datetime",
                    evidence=payment,
                    exam_year=exam_year,
                )
            )
    method_text = soup.get_text(" ", strip=True)
    if "インターネットによる申込" in method_text and "郵送による申込" in method_text:
        display = "インターネット申込（個人・団体）・郵送申込（個人・団体）"
        result.append(
            _candidate(
                snapshot,
                "application_method",
                display,
                display,
                value_type="text",
                evidence="試験の申込方法には、インターネットによる申込（個人・団体）と郵送による申込（個人・団体）があります。",
                exam_year=exam_year,
            )
        )
    return result


def _extract_faq(snapshot, soup) -> list[KashikinFactCandidate]:
    for paragraph in soup.find_all("p"):
        text = _text(paragraph)
        if "学歴・年齢・性別・国籍等" in text and "制限はありません" in text:
            return [
                _candidate(
                    snapshot,
                    "eligibility",
                    "学歴・年齢・性別・国籍等の制限なし",
                    text,
                    value_type="text",
                    evidence=text,
                )
            ]
    return []


def _extract_item_range(snapshot, soup) -> list[KashikinFactCandidate]:
    subjects = [
        re.sub(r"^\d+\.\s*", "", _text(heading))
        for heading in soup.find_all("h2")
        if re.match(r"^\d+\.\s*\S", _text(heading))
    ]
    subjects = [subject for subject in subjects if subject]
    if not subjects:
        return []
    display = "・".join(subjects)
    return [
        _candidate(
            snapshot,
            "exam_subjects",
            display,
            display,
            value_type="text",
            evidence=" / ".join(subjects),
        )
    ]


def _extract_topics21(snapshot, soup) -> list[KashikinFactCandidate]:
    text = soup.get_text(" ", strip=True)
    result: list[KashikinFactCandidate] = []
    result_match = re.search(
        r"合格の公表は(令和\d+年\d+月\d+日)[^午]*午前(\d+)時", text
    )
    if result_match:
        date = _parse_era_date(result_match.group(1))
        if date:
            hour = int(result_match.group(2))
            result.append(
                _candidate(
                    snapshot,
                    "result_date",
                    f"{date}T{hour:02d}:00:00+09:00",
                    f"{result_match.group(1)} 午前{hour}時（予定）",
                    value_type="datetime",
                    evidence=result_match.group(0),
                )
            )
    venue_match = re.search(r"全国(\d+)試験地の(\d+)会場", text)
    if venue_match:
        display = f"全国{venue_match.group(1)}試験地・{venue_match.group(2)}会場"
        result.append(
            _candidate(
                snapshot,
                "venue_rule",
                display,
                display,
                value_type="text",
                evidence=venue_match.group(0),
            )
        )
    return result


def _extract_result_history(snapshot, soup) -> list[KashikinFactCandidate]:
    result: list[KashikinFactCandidate] = []
    for item in soup.select("li"):
        title = item.find("dt")
        detail = item.find("dd")
        if title is None or detail is None:
            continue
        session_match = re.search(r"第(\d+)回試験", _text(title))
        if session_match is None:
            continue
        session = f"第{session_match.group(1)}回"
        detail_text = _text(detail)
        exam_date = _parse_era_date(detail_text.split("合格日")[0])
        result_date = _parse_era_date(detail_text.split("合格日")[-1])
        if exam_date is None:
            continue
        exam_year = int(exam_date[:4])
        result.append(
            _candidate(
                snapshot,
                "exam_date",
                exam_date,
                detail_text.split("合格日")[0].replace("試験日：", "").strip(),
                value_type="date",
                evidence=detail_text,
                exam_year=exam_year,
                exam_session=session,
            )
        )
        if result_date:
            result.append(
                _candidate(
                    snapshot,
                    "result_date",
                    result_date,
                    f"合格日：{detail_text.split('合格日')[-1].strip().lstrip('：:').strip()}",
                    value_type="date",
                    evidence=detail_text,
                    exam_year=exam_year,
                    exam_session=session,
                )
            )
    return result


def _extract_result_statistics(snapshot, soup) -> list[KashikinFactCandidate]:
    text = soup.get_text(" ", strip=True)
    heading = re.search(r"(令和|平成)(元|\d+)年度[^ ]*第(\d+)回", text)
    if heading is None:
        return []
    era, year_number, session_number = heading.groups()
    year = _JAPANESE_ERA_OFFSET[era] + (
        1 if year_number == "元" else int(year_number)
    )
    session = f"第{int(session_number)}回"
    rows = _table_rows(soup)
    result: list[KashikinFactCandidate] = []

    numeric = {
        "受験申込者数": ("applicants", "integer"),
        "受験者数": ("examinees", "integer"),
        "合格者数": ("passed", "integer"),
        "合格率": ("pass_rate", "decimal"),
    }
    for label, (fact_key, value_type) in numeric.items():
        value = rows.get(label)
        if value is None:
            continue
        if value_type == "decimal":
            match = re.search(r"([\d.]+)\s*%", _digits(value))
            if match is None:
                continue
            normalized: object = float(match.group(1))
        else:
            match = re.search(r"([\d,]+)\s*人", _digits(value))
            if match is None:
                continue
            normalized = int(match.group(1).replace(",", ""))
        result.append(
            _candidate(
                snapshot,
                fact_key,
                normalized,
                value,
                value_type=value_type,
                evidence=value,
                exam_year=year,
                exam_session=session,
            )
        )

    standard_match = re.search(r"50問中(\d+)問正解", text)
    if standard_match:
        display = standard_match.group(0)
        result.append(
            _candidate(
                snapshot,
                "passing_standard",
                display,
                display,
                value_type="text",
                evidence=display,
                exam_year=year,
                exam_session=session,
            )
        )
    methodology = f"{era}{year_number}年度（{session}）試験結果（公式発表）"
    result.append(
        _candidate(
            snapshot,
            "statistics_methodology",
            "公式発表の試験結果（申込者数・受験者数・合格者数・合格率）",
            methodology,
            value_type="text",
            evidence=methodology,
            exam_year=year,
            exam_session=session,
        )
    )
    return result


def fetch_kashikin_snapshot(
    fetcher: SafeFetcher, source_id: str
) -> KashikinSnapshot | None:
    source = KASHIKIN_SOURCES.get(source_id)
    if source is None:
        raise ValueError(f"unregistered 貸金業務取扱主任者 source: {source_id}")
    response = fetcher.fetch(source["canonical_url"])
    if response.status not in {"ok", "not_modified"} or response.body is None:
        return None
    return snapshot_from_html(
        source_id, response.body.decode("utf-8", errors="strict"), synthetic=False
    )


def is_registered_source_url(url: str) -> bool:
    parsed = urlsplit(url)
    return parsed.scheme == "https" and any(
        parsed.hostname == source["allowed_domain"]
        for source in KASHIKIN_SOURCES.values()
    )


def source_plan() -> tuple[dict[str, str], ...]:
    return tuple(
        {"id": source_id, **details}
        for source_id, details in KASHIKIN_SOURCES.items()
    )
