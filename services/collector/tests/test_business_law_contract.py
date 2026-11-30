from collector.business_law import extract_candidates, snapshot_from_text


EXAM = """
<html><body>
<table>
<tr><th>受験方式</th><td>IBT</td></tr>
<tr><th>試験期間</th><td>〈2026年度〉 ■第60回 【申込期間】 ９月16日（水）10:00 ～ ９月29日（火）18:00 【試験期間】 10月22 日（木）～ 11月９日（月）</td></tr>
<tr><th>試験形式・時間</th><td>多肢選択式・９０分</td></tr>
<tr><th>受験場所</th><td>自宅や会社等</td></tr>
<tr><th>受験料</th><td>【２級】 ７，７００円（税込）</td></tr>
<tr><td>【３級】</td><td>５，５００円（税込）</td></tr>
<tr><th>受験資格</th><td>学歴・年齢・性別・国籍による制限はありません。</td></tr>
</table>
<table>
<tr><th>受験方式</th><td>CBT</td></tr>
<tr><th>試験期間</th><td>〈2026年度〉 ■第60回 【申込期間】 ９月16日（水）10:00 ～ ９月29日（火）18:00 【試験期間】 10月22 日（木）～ 11月９日（月）</td></tr>
<tr><th>試験形式・時間</th><td>多肢選択式・９０分</td></tr>
<tr><th>受験場所</th><td>全国各地のテストセンター</td></tr>
<tr><th>受験料</th><td>【２級】 ７，７００円＋CBT利用料２，２００円（税込）</td></tr>
<tr><td>【３級】</td><td>５，５００円＋CBT利用料２，２００円（税込）</td></tr>
<tr><th>受験資格</th><td>学歴・年齢・性別・国籍による制限はありません。</td></tr>
</table>
<table>
<tr><th>受験方式</th><td>CBT方式(統一試験)</td></tr>
<tr><th>試験期間（2026年）</th><td>■第60回 【申込期間】 11月４日（水）10:00 ～ 11月11日（水）18:00 【試験日】 12月６日（日）</td></tr>
<tr><th>試験形式・時間</th><td>［前半・共通問題］９０分（試験開始１０：３０）［後半・選択問題］９０分（試験開始１３：３０）※いずれも論述形式</td></tr>
<tr><th>受験場所</th><td>全国各地のテストセンター</td></tr>
<tr><th>受験料</th><td>【１級】 ９，９００円＋CBT利用料２，２００円（税込）</td></tr>
<tr><th>受験資格</th><td>学歴・年齢・性別・国籍による制限はありません。</td></tr>
</table>
<p>100点満点とし、70点以上をもって合格とします。</p>
<p>共通問題2問・選択問題2問の200点満点とし、各問題ごとに得点が50%以上でかつ合計点が140点以上</p>
</body></html>
"""


def facts_for(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def test_two_and_three_grade_keep_mode_specific_fees():
    facts = {
        (c.exam_level_id, c.delivery_mode, c.fact_key): c
        for c in facts_for("source:business-law-kentei:exam", EXAM)
    }
    assert facts[("business-law-kentei:2", "ibt", "fee")].normalized_value == 7700
    assert facts[("business-law-kentei:2", "cbt", "fee")].normalized_value == 9900
    assert facts[("business-law-kentei:3", "ibt", "fee")].normalized_value == 5500
    assert facts[("business-law-kentei:3", "cbt", "fee")].normalized_value == 7700
    assert facts[("business-law-kentei:2", "ibt", "venue_rule")].normalized_value == (
        "自宅や会社等（受験者自身で機材・環境を用意）"
    )


def test_grade_one_uses_a_single_exam_day_and_four_essay_questions():
    facts = {
        (c.exam_level_id, c.fact_key): c
        for c in facts_for("source:business-law-kentei:exam", EXAM)
    }
    assert facts[("business-law-kentei:1", "exam_date")].normalized_value == "2026-12-06"
    assert facts[("business-law-kentei:1", "exam_time")].normalized_value == 180
    assert facts[("business-law-kentei:1", "question_count")].normalized_value == 4
    assert facts[("business-law-kentei:1", "fee")].normalized_value == 12100
    assert "exam_date" not in {key for level, key in facts if level == "business-law-kentei:2"}


def test_grade_one_pdf_records_the_published_result_date():
    candidates = facts_for(
        "source:business-law-kentei:grade1-pdf",
        "合格発表日 2027年 3月10日（水） 結果発表 試験結果は３月１０日（水）１０時以降公表",
    )
    assert candidates[0].fact_key == "result_date"
    assert candidates[0].normalized_value == "2027-03-10"


def test_guide_pdf_records_the_exam_period_and_immediate_result():
    candidates = facts_for(
        "source:business-law-kentei:guide-pdf",
        "申込期間 試験期間 第60回 9月16日（水）〜9月29日（火） 10月22日（木）〜11月9日（月） "
        "試験を終了すると、システムによって即時採点され、画面上に合否や得点が表示されます。",
    )
    assert [c.exam_level_id for c in candidates] == [
        "business-law-kentei:2",
        "business-law-kentei:3",
    ]
    assert candidates[0].normalized_value.startswith("2026-10-22～2026-11-09")
    assert "すぐに画面表示" in candidates[0].display_value


def test_statistics_are_kept_per_level_and_session():
    text = """
    <table>
    <tr><th>シーズン・試験回</th><th>級</th><th>受験者数（人）</th><th>実受験者数(人）</th><th>合格者数（人）</th><th>合格率</th></tr>
    <tr><td>第1シーズン 第59回</td><td>2級</td><td>7,325</td><td>6,183</td><td>2,201</td><td>35.6%</td></tr>
    <tr><td>3級</td><td>10,956</td><td>9,840</td><td>5,602</td><td>56.9%</td></tr>
    </table>
    <table>
    <tr><th>シーズン・試験回</th><th>級</th><th>受験者数（人）</th><th>実受験者数(人）</th><th>合格者数（人）</th><th>合格率</th></tr>
    <tr><td>第2シーズン 第58回</td><td>1級</td><td>662</td><td>521</td><td>48</td><td>9.2%</td></tr>
    </table>
    """
    facts = {
        (c.exam_level_id, c.fact_key): c
        for c in facts_for("source:business-law-kentei:statistics", text)
    }
    assert facts[("business-law-kentei:2", "applicants")].normalized_value == 7325
    assert facts[("business-law-kentei:3", "pass_rate")].normalized_value == 56.9
    assert facts[("business-law-kentei:1", "passed")].normalized_value == 48
    assert facts[("business-law-kentei:1", "passed")].exam_session == "第58回"
