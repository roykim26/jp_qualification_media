from collector.doboku_2 import extract_candidates, snapshot_from_text


OVERVIEW = """
<div>
第一次検定（後期） インターネット 7月8日（水）～7月22日（水）（注2）
＜第一次検定＞＜第二次検定＞共 10月25日（日）
合格発表日 「第一次検定（後期）」 令和8年12月2日(水)
「第二次検定」 令和9年2月3日（水）
第一次検定・第二次検定 12,000円（非課税）
第一次検定（後期）（種別：土木） 20地区
第二次検定（種別：土木） 19地区
鋼構造物塗装、薬液注入 4地区
新規受検申込 インターネット 旧受検資格 書面（申込書）
</div>
"""

FIRST_GUIDE = """
(1) 試験日 令和8年6月7日(日)
(2) 試験時間 入室時間10時15分まで 試験時間10時30分～12時40分
(4) 試験の内容 問題は択一式で解答はマークシート方式で行います。
土木工学等 施工管理法 法規
(1) 受検資格 令和8年度中における年齢が17歳以上の者(平成22年4月1日に生まれた者も含む)
"""

SECOND_GUIDE = """
(2) 試験時間 入室時間13時45分まで 試験時間14時00分～16時00分
(4) 試験の内容 次の検定科目の範囲とし、記述式による筆記試験を行います。
第二次検定 施工管理法
(5) 合格基準 ・第二次検定 得点が60%以上
【受検資格区分1】 2級 第一次検定合格後の実務経験3年以上
【受検資格区分2】 1級 第一次検定合格後の実務経験1年以上
【受検資格区分3】 技術士第二次試験合格後の実務経験1年以上
"""

QUESTIONS = """
2．問題番号 No. 1〜No. 5 は全問解答してください。
・問題番号 No. 6〜No. 16 のうち9問を解答してください。（10 問以上解答すると減点）
・問題番号 No. 17〜No. 36 のうち6問を解答してください。（7問以上解答すると減点)
・問題番号 No. 37〜No. 47 のうち6問を解答してください。（7問以上解答すると減点)
問題番号 No. 48〜No. 66 は全問解答してください。
"""

STANDARD = """
（２）土木施工管理
一級
・第一次検定（全体） 70 問中 42 問以上正解
二級
・第一次検定（前期） 45問中27問以上正解
・第一次検定（後期）［種別：土木］
・第二次検定
（３）建築施工管理
二級
・第一次検定（前期） 40 問中 24 問以上正解
"""


def facts(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def keyed(candidates):
    return {(c.fact_key, c.exam_component): c for c in candidates}


def test_overview_records_dates_fee_application_and_venues():
    items = keyed(facts("source:doboku-2:overview", OVERVIEW))
    assert items[("application_open", None)].normalized_value == "2026-07-08"
    assert items[("application_deadline", None)].normalized_value == "2026-07-22"
    assert items[("exam_date", None)].normalized_value == "2026-10-25"
    assert items[("result_date", "first")].normalized_value == "2026-12-02"
    assert items[("result_date", "second")].normalized_value == "2027-02-03"
    assert items[("fee", None)].normalized_value == 12000
    assert "インターネット" in items[("application_method", None)].normalized_value
    venue = items[("venue_rule", None)].normalized_value
    assert "20地区" in venue and "19地区" in venue and "4地区" in venue


def test_first_guide_records_time_method_subjects_and_age():
    items = keyed(facts("source:doboku-2:first-guide", FIRST_GUIDE))
    assert items[("exam_time", "first")].normalized_value == 130
    assert items[("exam_method", "first")].normalized_value.startswith("筆記試験")
    assert items[("exam_subjects", "first")].normalized_value == (
        "土木工学等／施工管理法／法規"
    )
    assert "17歳以上" in items[("eligibility", "first")].normalized_value


def test_second_guide_records_time_method_standard_and_experience():
    items = keyed(facts("source:doboku-2:second-guide", SECOND_GUIDE))
    assert items[("exam_time", "second")].normalized_value == 120
    assert items[("exam_method", "second")].normalized_value == "筆記試験（記述式）"
    assert items[("exam_subjects", "second")].normalized_value == "施工管理法（土木）"
    assert items[("passing_standard", "second")].normalized_value == "得点が60%以上"
    assert "実務経験3年以上" in items[("eligibility", "second")].normalized_value


def test_question_pdf_counts_45_with_24_mandatory_and_21_selected():
    items = keyed(facts("source:doboku-2:questions", QUESTIONS))
    candidate = items[("question_count", "first")]
    assert candidate.normalized_value == 45
    assert "必須24問" in candidate.display_value
    assert "選択21問" in candidate.display_value


def test_standard_pdf_reads_only_the_civil_section():
    items = keyed(facts("source:doboku-2:standard", STANDARD))
    candidate = items[("passing_standard", "first")]
    assert "45問中27問以上正解" in candidate.normalized_value
    assert "40問" not in candidate.normalized_value
