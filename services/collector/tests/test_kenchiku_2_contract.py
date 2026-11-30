from collector.kenchiku_2 import extract_candidates, snapshot_from_text


OVERVIEW = """
<div>
後期 ネット申請 6月29日（月）～7月27日（月） 書面申請 7月13日（月）～7月27日（月）
試験日 11月8日（日）
第一次検定 12月21日（月） 第二次検定 令和9年2月5日（金）
第一次検定：6,150円（非課税）
第二次検定：6,150円（非課税）
第一次・第二次検定：12,300円（非課税）
4.試験地 後期：札幌・青森・仙台・東京・新潟・金沢・名古屋・大阪・広島・高松・福岡・鹿児島・沖縄（学校申請者向けに、上記以外に8試験地を設置）
（1）「第一次検定のみ」の場合は、第一次検定のみネット申請に限ります
（2）「第一次・第二次同時」の場合は、書面申請のみ可能です
第一次検定 試験実施年度に満17歳以上となる者
</div>
"""

FIRST_GUIDE = """
(4) 試験の内容 解答はマークシート方式で行います。
建築学等 四肢択一
施工管理法 四肢択一 五肢択一
法規 四肢択一
合格基準について ・第一次検定 60％以上
"""

SECOND_GUIDE = """
(4) 試験の内容 検定種別は建築・躯体・仕上げの3種類です。
施工管理法 知識 四肢択一（マークシート） 能力 記述
合格基準について ・第二次検定 60%以上
"""

QUESTIONS = """
3．問題の解答の仕方は，次によってください。
イ．〔No． 1〕から〔No． 4〕までの 4問題は，全問題を解答してください。
ロ．〔No． 5〕から〔No．14〕までの10問題のうちから，5問題を選択し，解答してください。
ハ．〔No．15〕から〔No．17〕までの 3問題は，全問題を解答してください。
ニ．〔No．18〕から〔No．27〕までの10問題のうちから，7問題を選択し，解答してください。
ホ．〔No．28〕から〔No．37〕までの10問題は，全問題を解答してください。
ヘ．〔No．38〕から〔No．42〕までの 5問題は，全問題を解答してください。
ト．〔No．43〕から〔No．50〕までの 8問題のうちから，6問題を選択し，解答してください。
2．試験時間は，10 時 15 分から 12 時 45 分です。
"""

SECOND_QUESTIONS = """
2．試験時間は，14 時 15 分から 16 時 15 分です。
"""

NEW_GUIDE = """
１.２級建築施工管理第二次検定受検資格
１ 2級建築施工管理技術検定 第一次検定合格後、実務経験3年以上
２ 1級建築施工管理技術検定 第一次検定合格後、実務経験1年以上
３ 一級建築士試験合格後、実務経験1年以上
"""


def facts(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def keyed(candidates):
    return {(c.fact_key, c.exam_component): c for c in candidates}


def test_overview_records_dates_fee_venue_and_age():
    items = keyed(facts("source:kenchiku-2:overview", OVERVIEW))
    assert items[("application_open", None)].normalized_value == "2026-06-29"
    assert items[("application_deadline", None)].normalized_value == "2026-07-27"
    assert items[("exam_date", None)].normalized_value == "2026-11-08"
    assert items[("result_date", "first")].normalized_value == "2026-12-21"
    assert items[("result_date", "second")].normalized_value == "2027-02-05"
    assert items[("fee", None)].normalized_value == 12300
    venue = items[("venue_rule", None)].normalized_value
    assert "13地区" in venue and "8試験地" in venue
    assert "満17歳以上" in items[("eligibility", "first")].normalized_value


def test_first_guide_records_method_subjects_and_standard():
    items = keyed(facts("source:kenchiku-2:first-guide", FIRST_GUIDE))
    assert "マークシート" in items[("exam_method", "first")].normalized_value
    subjects = items[("exam_subjects", "first")].normalized_value
    assert subjects.count("／") == 2
    assert "建築学等" in subjects and "法規" in subjects
    assert items[("passing_standard", "first")].normalized_value == "得点60%以上"


def test_second_guide_records_method_subjects_and_standard():
    items = keyed(facts("source:kenchiku-2:second-guide", SECOND_GUIDE))
    assert "記述" in items[("exam_method", "second")].normalized_value
    assert "躯体" in items[("exam_subjects", "second")].normalized_value
    assert items[("passing_standard", "second")].normalized_value == "得点60%以上"


def test_question_pdf_counts_40_with_22_mandatory_and_18_selected():
    items = keyed(facts("source:kenchiku-2:questions", QUESTIONS))
    candidate = items[("question_count", "first")]
    assert candidate.normalized_value == 40
    assert "必須22問" in candidate.display_value
    assert "選択18問" in candidate.display_value
    assert items[("exam_time", "first")].normalized_value == 150


def test_second_question_pdf_and_new_guide_record_time_and_eligibility():
    second = keyed(
        facts("source:kenchiku-2:second-questions", SECOND_QUESTIONS)
    )
    assert second[("exam_time", "second")].normalized_value == 120
    items = keyed(facts("source:kenchiku-2:new-guide", NEW_GUIDE))
    eligibility = items[("eligibility", "second")].normalized_value
    assert "3年以上" in eligibility
    assert "一級建築士試験合格後1年以上" in eligibility
