import pytest

from collector.takken_statistics import (
    TakkenStatisticsSnapshot,
    extract_candidates,
    snapshot_from_pdf,
)


def _snapshot(table):
    return TakkenStatisticsSnapshot(
        "source:takken:retio-results", "hash", "", (tuple(table),), synthetic=True
    )


def test_extracts_multi_year_rows_and_splits_sessions():
    table = [
        ("実施年度", "申込者数", "受験者数", "合格者数", "合格率", "合格基準点", ""),
        ("", "a", "b", "c", "c/b", "一般受験者", "登録講習修了者"),
        ("令和8年度", "307,254", "246,440", "45,847", "18.6%", "50問中33点", "45問中28点"),
        ("令和3年度\n(12月試験)", "39,814", "24,965", "3,892", "15.6%", "50問中34点", "-"),
    ]

    candidates, issues = extract_candidates(_snapshot(table))

    assert issues == ()
    latest = {
        c.fact_key: c for c in candidates if c.exam_year == 2026 and c.exam_session is None
    }
    assert latest["applicants"].normalized_value == 307254
    assert latest["examinees"].normalized_value == 246440
    assert latest["passed"].normalized_value == 45847
    assert latest["pass_rate"].display_value == "18.6%"
    assert latest["passing_standard"].display_value == (
        "一般受験者 50問中33点／登録講習修了者 45問中28点"
    )
    december = [c for c in candidates if c.exam_session == "12月試験"]
    assert {c.fact_key for c in december} == {
        "applicants",
        "examinees",
        "passed",
        "pass_rate",
        "passing_standard",
    }
    methodology = [c for c in candidates if c.fact_key == "statistics_methodology"]
    assert len(methodology) == 1
    assert methodology[0].exam_year == 2026


def test_rejects_non_pdf_snapshot():
    with pytest.raises(ValueError, match="PDF"):
        snapshot_from_pdf(b"<html></html>")
