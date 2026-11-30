from dataclasses import replace

from collector.mansion import extract_candidates, snapshot_from_text


def candidates_for(source_id: str, text: str, exam_year: int = 2026):
    snapshot = snapshot_from_text(source_id, text, synthetic=True)
    candidates, issues = extract_candidates(snapshot, exam_year=exam_year)
    assert issues == ()
    return {candidate.fact_key: candidate for candidate in candidates}


GUIDE = """
試 験 日 令和８年11月29日（日）
受験申込受付期間
【郵送申込】 令和８年８月３日（月）〜令和８年８月31日（月）
【Web申込】 令和８年８月３日（月）10時00分〜
令和８年９月30日（水）16時00分まで
⑴ 受験資格
年齢、学歴等に関係なく、どなたでも受験できます。
ただし、試験に合格しても登録できない場合があります。
⑵ マンション管理士試験の内容
①マンションの管理に関する法令及び実務に関すること
②管理組合の運営の円滑化に関すること
③マンションの建物及び附属施設の構造及び設備に関すること
④マンションの管理の適正化の推進に関する法律に関すること
⑶ 受験手数料 9,400円 （非課税）
⑷ 試験の実施方法
１．50問4肢択一による筆記試験です（試験の一部免除者は45問となります。）。
２．この試験は、全国の8試験地において、同一の問題で同時に行います。
３．試験地は、札幌市、仙台市、東京都、名古屋市、大阪市、広島市、福岡市、那覇市並びにこれらの
周辺地域ですが、受験票に記載してお知らせします。
４．解答方式は、マークシート方式です。
試験 13時00分〜15時00分（120分）
●合格発表
令和９年1月8日（金）
"""


def test_guide_extracts_dates_windows_fee_and_method():
    facts = candidates_for("source:mansion-kanrishi:r08-guide", GUIDE)
    assert facts["exam_date"].normalized_value == "2026-11-29"
    assert facts["exam_date"].exam_session == "令和8年度"
    assert "13:00" in facts["exam_date"].display_value
    assert (
        facts["application_open"].normalized_value
        == "2026-08-03T10:00:00+09:00"
    )
    assert (
        facts["application_deadline"].normalized_value
        == "2026-09-30T16:00:00+09:00"
    )
    assert facts["application_method"].normalized_value == "郵送申込またはWEB申込"
    assert "317円" in facts["application_method"].display_value
    assert facts["fee"].normalized_value == 9400
    assert facts["fee"].display_value == "9,400円（非課税）"
    assert facts["eligibility"].normalized_value == (
        "年齢、学歴等に関係なく、どなたでも受験できます"
    )
    assert facts["exam_method"].normalized_value == (
        "50問4肢択一による筆記試験（マークシート方式）"
    )
    assert facts["question_count"].normalized_value == 50
    assert facts["question_format"].normalized_value == "4肢択一"
    assert facts["exam_time"].normalized_value == 120
    assert facts["venue_rule"].normalized_value == "8試験地"
    assert "那覇市" in facts["venue_rule"].display_value
    assert facts["result_date"].normalized_value == "2027-01-08"
    assert facts["result_date"].exam_year == 2026
    assert facts["exam_subjects"].normalized_value.count("・") == 3


def test_guide_subjects_fall_back_to_text_when_tables_are_absent():
    facts = candidates_for("source:mansion-kanrishi:r08-guide", GUIDE)
    subjects = facts["exam_subjects"].normalized_value
    assert subjects.startswith("マンションの管理に関する法令及び実務")
    assert subjects.endswith("マンションの管理の適正化の推進に関する法律")


def test_guide_subjects_prefer_the_official_table_cells():
    snapshot = replace(
        snapshot_from_text("source:mansion-kanrishi:r08-guide", GUIDE),
        tables=(
            (
                (
                    "①マンションの管理に\n関する法令及び実務\nに関すること",
                    "建物の区分所有等に関する法律 等",
                ),
                (
                    "②管理組合の運営の円\n滑化に関すること",
                    "管理組合の組織と運営 等",
                ),
                (
                    "③マンションの建物及び\n附属施設の構造及び\n設備に関すること",
                    "マンションの構造・設備 等",
                ),
                (
                    "④マンションの管理の\n適正化の推進に関する\n法律に関すること",
                    "適正化法 等",
                ),
            ),
        ),
    )
    candidates, issues = extract_candidates(snapshot, exam_year=2026)
    assert issues == ()
    facts = {candidate.fact_key: candidate for candidate in candidates}
    assert facts["exam_subjects"].normalized_value == (
        "マンションの管理に関する法令及び実務"
        "・管理組合の運営の円滑化"
        "・マンションの建物及び附属施設の構造及び設備"
        "・マンションの管理の適正化の推進に関する法律"
    )


def test_application_report_extracts_the_current_year_total():
    text = """
    令和８年度マンション管理士試験の受験申込状況について
    1. 試験地別受験申込者数
    試験地 令和８年度 令和７年度 前年度比
    札 幌 348 2.7% 387 3.0% 89.9%
    合 計 12,730 100.0% 13,098 100.0% 97.2%
    """
    facts = candidates_for("source:mansion-kanrishi:r08-applications", text)
    assert facts["applicants"].normalized_value == 12730
    assert facts["applicants"].exam_year == 2026
    assert facts["applicants"].exam_session == "令和8年度"


def test_results_extract_the_published_previous_cycle_only():
    text = """
    令和７年度マンション管理士試験の結果について
    １ 試験日
    令和７年１１月３０日（日）
    ３ 受験申込者数、受験者数及び合格者数等
    受験申込者数 13,098 名 （13,124 名）
    受験者数 10,984 名 （10,955 名）
    受験率 83.9 ％ （83.5 ％）
    合格者数 1,210 名 （1,389 名）
    合格率 11.0 ％ （12.7 ％）
    ４ 合格最低点
    ５０問中４２問以上正解
    （試験の一部免除者は４５問中３７問以上正解）
    """
    facts = candidates_for("source:mansion-kanrishi:r07-results", text)
    assert facts["exam_date"].normalized_value == "2025-11-30"
    assert facts["applicants"].normalized_value == 13098
    assert facts["examinees"].normalized_value == 10984
    assert facts["passed"].normalized_value == 1210
    assert facts["pass_rate"].normalized_value == 11.0
    assert facts["passing_standard"].normalized_value == (
        "50問中42問以上正解（試験の一部免除者45問中37問以上正解）"
    )
    assert facts["statistics_methodology"].exam_session == "令和7年度"
    assert {item.exam_year for item in facts.values()} == {2025}


def test_current_cycle_does_not_fabricate_unpublished_statistics():
    facts = candidates_for("source:mansion-kanrishi:r08-guide", GUIDE)
    assert "pass_rate" not in facts
    assert "passed" not in facts
    assert "passing_standard" not in facts
