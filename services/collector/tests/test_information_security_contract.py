from collector.information_security import extract_candidates, snapshot_from_text


def candidates_for(source_id: str, text: str, exam_year: int = 2026):
    snapshot = snapshot_from_text(source_id, text, synthetic=True)
    candidates, issues = extract_candidates(snapshot, exam_year=exam_year)
    assert issues == ()
    return {candidate.fact_key: candidate for candidate in candidates}


def test_exam_page_extracts_time_count_format_and_method():
    text = """
    <html><body>
    <h2>4．試験時間・出題形式・出題数（解答数）</h2>
    <p>科目A・科目B</p>
    <p>試験時間 120分</p>
    <p>出題形式 科目A：多肢選択式（四肢択一）、科目B：多肢選択式</p>
    <p>出題数：60問・解答数：60問</p>
    <p>CBT方式により随時実施</p>
    </body></html>
    """
    facts = candidates_for("source:information-security-management:exam", text)
    assert facts["exam_time"].normalized_value == 120
    assert facts["question_count"].normalized_value == 60
    assert facts["question_format"].normalized_value == (
        "科目A：多肢選択式（四肢択一）、科目B：多肢選択式"
    )
    assert facts["exam_method"].normalized_value == "CBT方式（Computer Based Testing）"
    assert {fact.exam_session for fact in facts.values()} == {"2026年度"}


def test_criteria_page_builds_irt_passing_standard_and_subjects():
    text = """
    <p>基準点 総合評価点：600点（1,000点満点）</p>
    <p>採点方式については、IRT（Item Response Theory：項目応答理論）に基づいて
    解答結果から評価点を算出します。</p>
    <p>合格基準は、総合評価点が基準点以上の場合に合格です。</p>
    <h3>科目Aの出題内容</h3><h3>科目Bの出題内容</h3>
    """
    facts = candidates_for("source:information-security-management:criteria", text)
    assert facts["passing_standard"].normalized_value == (
        "総合評価点600点／1,000点満点（IRT方式、基準点以上で合格）"
    )
    assert facts["scoring_method"].normalized_value == (
        "IRT（項目応答理論）に基づいて評価点を算出"
    )
    assert facts["exam_subjects"].normalized_value == (
        "科目A（情報セキュリティの知識）・科目B（ケーススタディによる実践力）"
    )


def test_schedule_page_records_cbt_pause_and_restart_without_a_single_exam_date():
    text = """
    <p>令和5年度から年間を通じてCBT方式で随時試験を実施しています。</p>
    <p>受験申込み時に、ご自身で、試験日時、試験会場を選択していただきます。</p>
    <p>システムリプレースのため、2026年12月28日から試験実施を一時休止する
    こととしています。一時休止後の試験再開は、2027年1月下旬を予定しています。</p>
    """
    facts = candidates_for("source:information-security-management:schedule", text)
    assert facts["exam_schedule"].normalized_value == (
        "CBT方式により年間を通じて随時実施（受験申込時に試験日時・会場を選択）。"
        "2026年12月28日から一時休止し、2027年1月下旬に再開予定。"
    )
    assert facts["application_method"].normalized_value == (
        "CBT試験申込（受験者登録後、試験日時・会場を選択）"
    )
    assert "exam_date" not in facts
    assert "result_date" not in facts


def test_fee_page_keeps_the_tax_inclusive_amount():
    facts = candidates_for(
        "source:information-security-management:fee",
        "<p>受験手数料 7,500円（消費税込み）</p>",
    )
    assert facts["fee"].normalized_value == 7500
    assert facts["fee"].display_value == "7,500円（消費税込み）"


def test_cbt_page_records_eligibility_and_venue_rule():
    text = """
    <p>受験資格 どなたでも受験可能</p>
    <p>試験会場 専用会場にて実施</p>
    <p>試験当日は、試験開始時刻の30分前から開場及び受付を開始します。</p>
    <p>集合時刻（試験開始時刻の15分前）までに試験会場にお越しください。</p>
    """
    facts = candidates_for("source:information-security-management:cbt", text)
    assert facts["eligibility"].normalized_value == "どなたでも受験可能"
    assert facts["venue_rule"].normalized_value == (
        "専用会場（試験開始30分前開場、開始15分前までに集合）"
    )


def test_statistics_pdf_keeps_the_fiscal_2025_totals_separate():
    text = """
    令和8年11月20日現在
    3,243 7.0 2,956 15.0 50,226 10.4
    令和７年度 2,926 90.2 2,684 90.8 45,924 91.4
    2,034 69.5 2,019 75.2 32,141 70.0
    4,384 35.2 3,263 10.4 28,624
    令和８年度 3,705 84.5 3,043 93.3 26,075 91.1
    """
    facts = candidates_for(
        "source:information-security-management:statistics", text
    )
    assert facts["applicants"].normalized_value == 50226
    assert facts["examinees"].normalized_value == 45924
    assert facts["passed"].normalized_value == 32141
    assert facts["pass_rate"].normalized_value == 70.0
    assert facts["applicants"].exam_year == 2025
    assert facts["applicants"].exam_session == "2025年度"
    assert "統計資料" in facts["statistics_methodology"].display_value


def test_current_cycle_does_not_fabricate_statistics():
    facts = candidates_for(
        "source:information-security-management:exam",
        "<p>試験時間 120分</p><p>出題数：60問・解答数：60問</p>",
    )
    assert "pass_rate" not in facts
    assert "passed" not in facts
    assert "examinees" not in facts
