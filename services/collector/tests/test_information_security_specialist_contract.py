from collector.information_security_specialist import (
    extract_candidates,
    snapshot_from_text,
)


EXAM = """
<div>
4.試験時間・出題形式・出題数(解答数)
科目A-1
試験時間
50分
出題形式
多肢選択式(四肢択一)
出題数・解答数
出題数:30問
解答数:30問
科目A-2
試験時間
40分
出題形式
多肢選択式(四肢択一)
出題数・解答数
出題数:25問
解答数:25問
科目B
試験時間
150分
出題形式
記述式
出題数・解答数
出題数:4問
解答数:2問
2026年度はCBT方式により前期・後期に実施
</div>
"""

SCHEDULE = """
<div>
前期試験
情報処理安全確保支援士試験(SC)
申込受付期間
2026年10月6日(火曜日)10時~2026年10月24日(土曜日)17時
科目A-1試験・科目A-2試験 実施期間
2026年10月17日(土曜日)~2026年10月27日(火曜日)
科目B試験 実施期間
2026年11月11日(水曜日)~2026年11月23日(月曜日)
(注釈)
後期試験
情報処理安全確保支援士試験(SC)
申込受付期間
2027年1月27日(水曜日)~2027年2月27日(土曜日)
科目A-1試験・科目A-2試験 実施期間
2027年2月20日(土曜日)~2027年3月2日(火曜日)
科目B試験 実施期間
2027年3月16日(火曜日)~2027年3月28日(日曜日)
(注釈)
後期試験の合格発表は2027年6月頃を予定しています。
会場ごとに試験実施日や試験実施時間帯が異なります。受験者は会場ごとに設定された予約枠から自由に選択できます。
</div>
"""

APPLICATION = """
<div>
CBT方式は、試験会場に設置されたコンピュータを使用して実施する試験です。
受験申込み時に、ご自身で、試験日時、試験会場を選択していただきます。
</div>
"""

FEE = """
<div>
受験手数料
7,500円(情報処理技術者試験は消費税込み。情報処理安全確保支援士試験は非課税。)です。
</div>
"""

OUTLINE = """
〔各試験区分の配点及び基準点〕
データベーススペシャリスト試験 科目A-1 100点満点 60点
科目A-2 100点満点 60点
科目B-1 100点満点 60点
科目B-2 100点満点 60点
科目A-1 100点満点 60点
情報処理安全確保支援士試験 科目A-2 100点満点 60点
科目B 100点満点 60点
"""

ELIGIBILITY = """
<div>
受験資格(条件)はありますか?
年齢や国籍等を含め受験する上での制限はありません。また、どの試験区分でも受験いただけます。
</div>
"""

STATISTICS = """
<div>
情報処理安全確保支援士試験の受験者数、合格者数について
試験区分 応募者数 受験者数 合格者数 合格率 合格者 平均年齢
情報処理安全確保支援士試験 26,385 18,816 4,199 22.3% 34.4歳
</div>
"""


def facts_for(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def by_component(candidates, fact_key):
    return {
        candidate.exam_component: candidate
        for candidate in candidates
        if candidate.fact_key == fact_key
    }


def test_exam_page_records_component_time_count_and_format():
    facts = facts_for("source:information-security-specialist:exam", EXAM)
    times = by_component(facts, "exam_time")
    counts = by_component(facts, "question_count")
    formats = by_component(facts, "question_format")
    assert times["a1"].normalized_value == 50
    assert times["a2"].normalized_value == 40
    assert times["b"].normalized_value == 150
    assert counts["a1"].normalized_value == 30
    assert counts["a2"].normalized_value == 25
    assert counts["b"].normalized_value == 4
    assert "解答数2問" in counts["b"].display_value
    assert formats["a1"].normalized_value == "多肢選択式(四肢択一)"
    assert formats["a2"].normalized_value == "多肢選択式(四肢択一)"
    assert formats["b"].normalized_value == "記述式"
    keyed = {candidate.fact_key: candidate for candidate in facts}
    assert keyed["exam_method"].normalized_value == "CBT方式（Computer Based Testing）"
    assert keyed["exam_subjects"].normalized_value == "科目A-1／科目A-2／科目B"
    assert all(
        candidate.exam_level_id == "information-security-specialist:single"
        for candidate in facts
    )


def test_schedule_uses_the_later_session_block():
    facts = {c.fact_key: c for c in facts_for(
        "source:information-security-specialist:schedule", SCHEDULE
    )}
    assert facts["application_open"].normalized_value == "2027-01-27"
    assert facts["application_deadline"].normalized_value == "2027-02-27"
    assert "2027-02-20" in facts["exam_schedule"].normalized_value
    assert "2027-03-16" in facts["exam_schedule"].normalized_value
    assert facts["result_date"].normalized_value == "2027年6月頃（予定）"
    assert "予約枠" in facts["venue_rule"].normalized_value


def test_application_fee_and_eligibility_are_read_from_official_pages():
    application = {
        c.fact_key: c
        for c in facts_for(
            "source:information-security-specialist:application", APPLICATION
        )
    }
    assert "CBT申込" in application["application_method"].normalized_value

    fee = {
        c.fact_key: c
        for c in facts_for("source:information-security-specialist:fee", FEE)
    }
    assert fee["fee"].normalized_value == 7500
    assert "非課税" in fee["fee"].display_value

    eligibility = {
        c.fact_key: c
        for c in facts_for(
            "source:information-security-specialist:eligibility", ELIGIBILITY
        )
    }
    assert "制限なし" in eligibility["eligibility"].normalized_value


def test_outline_records_the_per_component_passing_standard():
    facts = facts_for("source:information-security-specialist:outline-pdf", OUTLINE)
    standards = by_component(facts, "passing_standard")
    assert standards["a1"].normalized_value.startswith("100点満点中60点以上")
    assert standards["a2"].normalized_value.startswith("100点満点中60点以上")
    assert standards["b"].normalized_value == "100点満点中60点以上"
    assert "科目Bは採点せず" in standards["a1"].normalized_value


def test_statistics_keep_the_official_autumn_session_numbers():
    facts = {c.fact_key: c for c in facts_for(
        "source:information-security-specialist:statistics", STATISTICS
    )}
    assert facts["applicants"].normalized_value == 26385
    assert facts["examinees"].normalized_value == 18816
    assert facts["passed"].normalized_value == 4199
    assert facts["pass_rate"].normalized_value == 22.3
    assert all(c.exam_year == 2025 for c in facts.values())
    assert facts["statistics_methodology"].exam_session == "令和7年度秋期"
