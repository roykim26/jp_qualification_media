from collector.kaigo import extract_candidates, snapshot_from_text


def candidates_for(source_id: str, text: str, exam_year: int = 2026):
    snapshot = snapshot_from_text(source_id, text, synthetic=True)
    candidates, issues = extract_candidates(snapshot, exam_year=exam_year)
    assert issues == ()
    return {candidate.fact_key: candidate for candidate in candidates}


EXAM = """
<html><body>
<p>試験日 令和９年１月31日（日曜日）</p>
<p>受験申し込み受付期間：令和８年７月22日（水曜日）から９月２日（水曜日）まで</p>
<p>受験申し込みは、インターネット受験申し込みにより行います。</p>
<p>受験手数料 20,510円</p>
<p>出題数は、125問です。</p>
<p>出題形式は五肢択一を基本とする多肢選択形式です。</p>
<p>試験地（35試験地）</p>
<p>北海道、青森県、岩手県、宮城県、東京都、愛知県、大阪府、広島県、福岡県、沖縄県</p>
<p>試験予定会場の所在地域名はこちら</p>
<p>合格発表 令和９年３月23日（火曜日）14時</p>
<p>受験資格（概要）</p>
<table>
<tr><th></th><th>試験時間</th><th>パート</th><th>試験科目</th><th>領域</th></tr>
<tr><td>午前の試験</td><td>10時00分～11時45分</td><td>A</td><td>人間の尊厳と自立</td><td>人間と社会</td></tr>
<tr><td>介護の基本</td><td>介護</td></tr>
<tr><td>社会の理解</td><td>人間と社会</td></tr>
<tr><td>人間関係とコミュニケーション</td><td>人間と社会</td></tr>
<tr><td>コミュニケーション技術</td><td>介護</td></tr>
<tr><td>生活支援技術</td><td>介護</td></tr>
<tr><td>午後の試験</td><td>13時40分～15時35分</td><td>B</td><td>こころとからだのしくみ</td><td>こころとからだのしくみ</td></tr>
<tr><td>発達と老化の理解</td><td>こころとからだのしくみ</td></tr>
<tr><td>認知症の理解</td><td>こころとからだのしくみ</td></tr>
<tr><td>障害の理解</td><td>こころとからだのしくみ</td></tr>
<tr><td>医療的ケア</td><td>医療的ケア</td></tr>
<tr><td>C</td><td>介護過程</td><td>介護</td></tr>
<tr><td>総合問題</td><td>全領域</td></tr>
</table>
</body></html>
"""


def test_exam_page_extracts_dates_fee_format_and_schedule():
    facts = candidates_for("source:kaigo-fukushishi:exam", EXAM)
    assert facts["exam_date"].normalized_value == "2027-01-31"
    assert facts["exam_date"].exam_session == "第39回"
    assert facts["application_open"].normalized_value == "2026-07-22"
    assert facts["application_deadline"].normalized_value == "2026-09-02"
    assert facts["application_method"].normalized_value == "インターネット受験申し込み"
    assert facts["fee"].normalized_value == 20510
    assert facts["fee"].display_value == "20,510円"
    assert facts["question_count"].normalized_value == 125
    assert facts["question_format"].normalized_value == (
        "五肢択一を基本とする多肢選択形式"
    )
    assert facts["exam_method"].normalized_value == (
        "筆記試験（五肢択一を基本とする多肢選択形式）"
    )
    assert facts["exam_schedule"].normalized_value == (
        "Aパート 10:00～11:45／B・Cパート 13:40～15:35（全パート受験）"
    )
    assert facts["venue_rule"].normalized_value == "35試験地"
    assert facts["result_date"].normalized_value == "2027-03-23"
    assert "8区分" in facts["eligibility"].normalized_value


def test_exam_page_extracts_all_thirteen_subjects_from_the_table():
    facts = candidates_for("source:kaigo-fukushishi:exam", EXAM)
    subjects = facts["exam_subjects"].normalized_value
    assert subjects.count("・") == 12
    assert subjects.startswith("人間の尊厳と自立")
    assert subjects.endswith("介護過程・総合問題")


def test_criteria_page_builds_composite_passing_standard_without_pass_rate():
    text = """
    <p>ア 問題の総得点の60％程度を基準として、問題の難易度で補正した点数以上の得点の者。</p>
    <p>イ アを満たした者のうち、以下の11試験科目群すべてにおいて得点があった者。</p>
    <p>なお、配点は、１問1点の125点満点である。</p>
    <p>（注意1） 配点は、1問1点でAパートは60点、Bパートは45点、Cパートは20点の125点満点である。</p>
    <p>（注意2） パート合格は、パート合格した試験の翌々年まで有効である。</p>
    """
    facts = candidates_for("source:kaigo-fukushishi:criteria", text)
    assert "60%程度" in facts["passing_standard"].normalized_value
    assert "11試験科目群" in facts["passing_standard"].normalized_value
    assert "A60点・B45点・C20点の125点満点" in facts["passing_standard"].normalized_value
    assert "翌々年まで有効" in facts["passing_standard"].normalized_value
    assert facts["scoring_method"].normalized_value == (
        "1問1点、125点満点（Aパート60点、Bパート45点、Cパート20点）"
    )
    assert "pass_rate" not in facts


def test_results_pdf_keeps_the_38th_cycle_separate():
    text = """
    第38回介護福祉士国家試験の合格発表について
    １ 試 験日 令和８年１月25日（日）
    ５ 受験者 数 78,469人
    ６ 合格者 数 54,987人
    ７ 合 格率 70.1 ％
    """
    facts = candidates_for("source:kaigo-fukushishi:r07-results", text)
    assert facts["exam_date"].normalized_value == "2026-01-25"
    assert facts["examinees"].normalized_value == 78469
    assert facts["passed"].normalized_value == 54987
    assert facts["pass_rate"].normalized_value == 70.1
    assert facts["statistics_methodology"].exam_session == "第38回"
    assert {item.exam_year for item in facts.values()} == {2025}


def test_past_criteria_keeps_the_38th_cycle_number():
    text = """
    第３８回介護福祉士国家試験の合格基準及び正答について
    （１） 総得点１２５点に対し、得点６４点以上の者。
    パートごとの合格基準点は、A パート３２．２３点、B パート２０．４３点、
    Cパート１１．３３点である。
    """
    facts = candidates_for("source:kaigo-fukushishi:r07-criteria", text)
    assert facts["passing_standard"].normalized_value == (
        "125点中64点以上（総得点の60%程度を難易度で補正）、11科目群すべてで得点"
        "（パート合格基準：A32.23点・B20.43点・C11.33点）"
    )
    assert facts["passing_standard"].exam_year == 2025
    assert facts["passing_standard"].exam_session == "第38回"


def test_current_cycle_does_not_fabricate_unpublished_statistics():
    facts = candidates_for("source:kaigo-fukushishi:exam", EXAM)
    assert "pass_rate" not in facts
    assert "passed" not in facts
    assert "examinees" not in facts
