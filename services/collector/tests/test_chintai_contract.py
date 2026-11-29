from collector.chintai import extract_candidates, snapshot_from_text


def candidates_for(source_id: str, text: str):
    snapshot = snapshot_from_text(source_id, text, synthetic=True)
    candidates, issues = extract_candidates(snapshot, exam_year=2026)
    assert issues == ()
    return {candidate.fact_key: candidate for candidate in candidates}


def test_summary_extracts_current_cycle_and_keeps_unpublished_result():
    html = """
    <dl id="exam_program">
      <dt>試験日時</dt><dd>令和8年度試験は終了いたしました。 令和8年11月15日（日）13:00～15:00（120分間） 試験の実施は年１回です。</dd>
      <dt>試験会場</dt><dd>北海道、青森、岩手（全国41地域）</dd>
      <dt>受験要件</dt><dd>日本国内に居住する方であれば、年齢、性別、学歴等に制約はありません。どなたでも受験できます。</dd>
      <dt>試験出題範囲</dt><dd><ul>
        <li>イ 管理受託契約に関する事項</li>
        <li>ロ 維持保全に関する事項</li>
        <li>ハ 金銭の管理に関する事項</li>
        <li>ニ 賃貸借に関する事項</li>
        <li>ホ 法に関する事項</li>
        <li>へ 実務に関する事項</li>
        <li>問題中の法令等に関する部分は、令和8年4月1日現在で施行されている規定に基づいて出題します。</li>
      </ul></dd>
      <dt>出題形式</dt><dd>四肢択一、50問 ただし、講習修了者は45問です。</dd>
      <dt>受験申込方法</dt><dd>WEBまたは郵送でお申し込みいただけます。</dd>
      <dt>受験申込期間</dt><dd>WEB申込：令和8年8月3日（月）12:00&nbsp;～&nbsp;令和8年9月30日（水）23:59 郵送申込：令和8年8月3日（月）～令和8年9月24日（木）</dd>
      <dt>受験手数料</dt><dd>12,000円（消費税非課税）</dd>
      <dt>合格発表</dt><dd>令和8年12月24日（木）（予定）</dd>
    </dl>
    """
    facts = candidates_for("source:chintai-kanrishi:summary", html)
    assert facts["exam_date"].normalized_value == "2026-11-15"
    assert facts["exam_date"].exam_session == "令和8年度"
    assert facts["exam_time"].normalized_value == 120
    assert facts["venue_rule"].normalized_value == "全国41地域"
    assert "制約はありません" in facts["eligibility"].normalized_value
    assert "イ" in facts["exam_subjects"].normalized_value
    assert "へ" in facts["exam_subjects"].normalized_value
    assert "問題中" not in facts["exam_subjects"].normalized_value
    assert facts["question_format"].normalized_value == "四肢択一"
    assert "exam_method" not in facts
    assert facts["question_count"].normalized_value == 50
    assert (
        facts["application_open"].normalized_value
        == "2026-08-03T12:00:00+09:00"
    )
    assert (
        facts["application_deadline"].normalized_value
        == "2026-09-30T23:59:00+09:00"
    )
    assert facts["fee"].normalized_value == 12000
    assert facts["result_date"].normalized_value == "2026-12-24"
    assert "passing_standard" not in facts


def test_exam_info_pdf_supplies_the_written_exam_method():
    text = """
    令和8年11月15日（日） 13：00～15：00（120分間）
    50問 四肢択一式による筆記試験
    ●解答用紙は、マークシート方式を採用します。
    """
    facts = candidates_for("source:chintai-kanrishi:exam-info", text)
    assert facts["exam_method"].normalized_value == (
        "筆記試験（四肢択一式・マークシート方式）"
    )
    assert "四肢択一" in facts["exam_method"].display_value


def test_statistics_extracts_only_the_published_previous_cycle():
    text = """
    令和7年度 賃貸不動産経営管理士試験の概要
    （1）試験日 令和7年11月16日（日）
    （3）申込者数 前年度 対前年度比 全体 36,360名 33,949名
    （4）受験者数 前年度 対前年度比 全体 31,792名 30,194名
    2．合否判定基準 50問中38問以上正解した者 （管理士講習修了者は、45問中33問以上正解した者）
    3．合格者の概要
    （1）合格者数 全体 9,370名 7,282名
    （2）合格率 前年度 全体 29.5% 24.1%
    """
    facts = candidates_for("source:chintai-kanrishi:summary-pdf", text)
    assert facts["exam_date"].normalized_value == "2025-11-16"
    assert facts["exam_date"].exam_year == 2025
    assert facts["exam_date"].exam_session == "令和7年度"
    assert facts["applicants"].normalized_value == 36360
    assert facts["examinees"].normalized_value == 31792
    assert facts["passed"].normalized_value == 9370
    assert facts["pass_rate"].normalized_value == 29.5
    assert "38問" in facts["passing_standard"].normalized_value
    assert "45問中33問" in facts["passing_standard"].normalized_value
