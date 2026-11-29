"""Offline contract tests for the 貸金業務取扱主任者 adapter."""

from collector.kashikin import extract_candidates, snapshot_from_html


def candidates_for(source_id: str, html: str, exam_year: int = 2026):
    snapshot = snapshot_from_html(source_id, html, synthetic=True)
    candidates, issues = extract_candidates(snapshot, exam_year=exam_year)
    assert issues == ()
    return {candidate.fact_key: candidate for candidate in candidates}


def test_enforcement_extracts_method_count_format_time_fee():
    html = """
    <table>
      <tr><th>試験方法</th><td>筆記試験</td></tr>
      <tr><th>試験問題数</th><td>50問</td></tr>
      <tr><th>出題形式</th><td>4肢択一方式</td></tr>
      <tr><th>試験時間</th><td>2時間(13時00分～15時00分)</td></tr>
      <tr><th>解答方式</th><td>マークシート方式</td></tr>
      <tr><th>試験日</th><td>休日（令和8年11月15日（日））</td></tr>
      <tr><th>受験手数料</th><td>8,500円(政令で定められています。)</td></tr>
    </table>
    """
    facts = candidates_for("source:kashikin-shuninsha:enforcement", html)
    assert facts["exam_method"].normalized_value == "筆記試験（マークシート方式）"
    assert facts["question_count"].normalized_value == 50
    assert facts["question_format"].normalized_value == "4肢択一方式"
    assert facts["exam_time"].normalized_value == 120
    assert facts["fee"].normalized_value == 8500
    assert facts["exam_method"].exam_session == "第21回"


def test_guide_and_topics_keep_the_unpublished_result_as_scheduled():
    guide = """
    <table>
      <tr><th>受験申込受付期間</th><td>令和8年7月1日(水)～ 9月10日(木)</td></tr>
      <tr><th>試験日</th><td>令和8年11月15日(日)</td></tr>
      <tr><th>合格発表日</th><td>令和9年1月12日(火)</td></tr>
    </table>
    """
    facts = candidates_for("source:kashikin-shuninsha:guide", guide)
    assert facts["exam_date"].normalized_value == "2026-11-15"
    assert facts["result_date"].normalized_value == "2027-01-12"

    topics = """
    <p>令和8年度貸金業務取扱主任者資格試験（第21回）は、11月15日（日）全国17試験地の22会場において実施しました。<br>
    試験の結果及び合格の公表は令和9年1月12日（火）午前9時を予定しています。</p>
    """
    facts = candidates_for("source:kashikin-shuninsha:topics-21", topics)
    assert facts["result_date"].normalized_value == "2027-01-12T09:00:00+09:00"
    assert "予定" in facts["result_date"].display_value
    assert facts["venue_rule"].normalized_value == "全国17試験地・22会場"


def test_application_extracts_window_with_deadline_hour_and_method():
    html = """
    <p>試験の申込方法には、インターネットによる申込（個人・団体）と郵送による申込（個人・団体）があります。</p>
    <table>
      <tr><th>申込受付期間</th><td>7月1日(水)～9月10日(木)<span>17時00分</span></td></tr>
      <tr><th>受験手数料振込期限</th><td>クレジットカード決済・コンビニ決済・指定口座振込<br>9月14日(月)</td></tr>
    </table>
    """
    facts = candidates_for("source:kashikin-shuninsha:application", html)
    assert facts["application_open"].normalized_value == "2026-07-01T00:00:00+09:00"
    assert (
        facts["application_deadline"].normalized_value
        == "2026-09-10T17:00:00+09:00"
    )
    assert facts["payment_deadline"].normalized_value == "2026-09-14T00:00:00+09:00"
    assert "インターネット" in facts["application_method"].normalized_value


def test_faq_and_item_range_extract_eligibility_and_subjects():
    faq = """
    <label>受験資格はありますか？</label>
    <div><p>受験申込を行うに際して、学歴・年齢・性別・国籍等などの制限はありません。</p></div>
    """
    facts = candidates_for("source:kashikin-shuninsha:faq", faq)
    assert facts["eligibility"].normalized_value == "学歴・年齢・性別・国籍等の制限なし"

    item_range = """
    <h2>1. 法及び関係法令に関すること</h2>
    <h2>2. 貸付け及び貸付けに付随する取引に関する法令及び実務に関すること</h2>
    <h2>3. 資金需要者等の保護に関すること</h2>
    <h2>4. 財務及び会計に関すること</h2>
    """
    facts = candidates_for("source:kashikin-shuninsha:item-range", item_range)
    assert facts["exam_subjects"].normalized_value.count("・") == 3


def test_result_history_keeps_three_sessions_in_2009_separate():
    html = """
    <ul>
      <li><dl><dt>第1回試験</dt><dd>試験日：平成21年8月30日<br>合格日：平成21年10月1日</dd></dl></li>
      <li><dl><dt>第2回試験</dt><dd>試験日：平成21年11月22日<br>合格日：平成21年12月17日</dd></dl></li>
      <li><dl><dt>第3回試験</dt><dd>試験日：平成21年12月20日<br>合格日：平成22年1月25日</dd></dl></li>
    </ul>
    """
    snapshot = snapshot_from_html("source:kashikin-shuninsha:result", html)
    candidates, issues = extract_candidates(snapshot)
    assert issues == ()
    exam_dates = [item for item in candidates if item.fact_key == "exam_date"]
    assert {item.exam_year for item in exam_dates} == {2009}
    assert {item.exam_session for item in exam_dates} == {"第1回", "第2回", "第3回"}
    assert len({item.normalized_value for item in exam_dates}) == 3


def test_result_statistics_extract_official_20th_values():
    html = """
    <h1>令和7年度（第20回）試験の結果</h1>
    <table>
      <tr><th>受験申込者数</th><td>11,371人</td></tr>
      <tr><th>受験者数</th><td>9,878人</td></tr>
      <tr><th>合格者数</th><td>3,208人</td></tr>
      <tr><th>合格率</th><td>32.5%</td></tr>
    </table>
    <h4>(2)合格基準点</h4>
    <p>50問中31問正解</p>
    """
    facts = candidates_for("source:kashikin-shuninsha:result-20", html)
    assert facts["applicants"].normalized_value == 11371
    assert facts["examinees"].normalized_value == 9878
    assert facts["passed"].normalized_value == 3208
    assert facts["pass_rate"].normalized_value == 32.5
    assert facts["passing_standard"].normalized_value == "50問中31問正解"
    assert facts["applicants"].exam_year == 2025
    assert facts["applicants"].exam_session == "第20回"


def test_current_cycle_does_not_fabricate_unpublished_statistics():
    guide = "<table><tr><th>試験日</th><td>令和8年11月15日(日)</td></tr></table>"
    facts = candidates_for("source:kashikin-shuninsha:guide", guide)
    assert "pass_rate" not in facts
    assert "passed" not in facts
