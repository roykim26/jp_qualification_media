from collector.kikenbutsu_otsu4 import (
    extract_candidates,
    snapshot_from_text,
)


OVERVIEW = """
<div>
試験日程、受付期間は受験する各支部（東京は中央試験センター）ごとに異なります。
「試験日程一覧」からご確認ください。
試験は、当センターの中央試験センター(東京)及び道府県支部で実施しています。
現住所・勤務地にかかわらず希望する都道府県において受験できます。
乙種及び丙種
受験資格は必要ありません。どなたでも受験できます。
すべての試験で電子申請が可能です。
なお、現在は書面（受験願書）による申請も可能ですが、令和10年度から受験申込みは原則として電子申請のみとなる予定です。
</div>
"""

METHOD = """
<div>
試験の方法
マーク・カードを使う筆記試験
甲種・乙種／五肢択一式
丙種／四肢択一式
実技試験なし
試験時間
甲種／2時間30分
乙種／2時間
丙種／1時間15分
試験手数料
甲種 7,200円
乙種 5,300円
丙種 4,200円
※試験手数料は非課税です。
合格基準
甲種、乙種及び丙種危険物取扱者試験ともに、試験科目ごとの成績が、それぞれ60％以上の方を合格とします。
(試験科目の免除を受けた受験者についてはその科目を除く。)
合格発表
支部別に合格者の受験番号を公示するとともに、受験者には郵便ハガキで合否の結果を直接通知します。
また合格者については、当センターのホームページ上に掲示します。
</div>
"""

SUBJECT = """
<table>
<tr><td>乙種</td><td>危険物に関する法令</td><td>15</td></tr>
<tr><td></td><td>基礎的な物理学及び基礎的な化学</td><td>10</td></tr>
<tr><td></td><td>危険物の性質並びにその火災予防及び消火の方法</td><td>10</td></tr>
<tr><td>丙種</td><td>危険物に関する法令</td><td>10</td></tr>
</table>
"""


def facts_for(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def keyed(candidates):
    return {(c.fact_key, c.exam_component): c for c in candidates}


def test_overview_records_branch_schedule_rules_and_venue():
    facts = keyed(facts_for("source:kikenbutsu-otsu-4:overview", OVERVIEW))
    schedule = facts[("exam_schedule", None)].normalized_value
    assert "全国統一の試験日なし" in schedule
    assert "支部" in schedule
    assert "統一の受付開始日なし" in facts[("application_open", None)].normalized_value
    assert "統一の締切なし" in facts[("application_deadline", None)].normalized_value
    assert "電子申請" in facts[("application_method", None)].normalized_value
    assert "受験資格不要" in facts[("eligibility", None)].normalized_value
    venue = facts[("venue_rule", None)].normalized_value
    assert "中央試験センター" in venue
    assert "希望する都道府県" in venue


def test_method_records_format_time_fee_standard_and_publication():
    facts = keyed(facts_for("source:kikenbutsu-otsu-4:method", METHOD))
    assert facts[("exam_method", "written")].normalized_value.startswith("筆記試験")
    assert facts[("question_format", "written")].normalized_value == "五肢択一"
    assert facts[("exam_time", "written")].normalized_value == 120
    assert facts[("fee", None)].normalized_value == 5300
    assert "非課税" in facts[("fee", None)].display_value
    assert "60%" in facts[("passing_standard", "written")].normalized_value
    assert "郵便ハガキ" in facts[("result_date", None)].normalized_value


def test_subject_records_three_subjects_and_total_question_count():
    facts = keyed(facts_for("source:kikenbutsu-otsu-4:subject", SUBJECT))
    assert facts[("question_count", "written")].normalized_value == 35
    subjects = facts[("exam_subjects", "written")].normalized_value
    assert subjects.count("／") == 2
    assert "危険物に関する法令（15問）" in subjects
    assert "基礎的な物理学及び基礎的な化学（10問）" in subjects


def test_all_facts_carry_the_single_level_and_session():
    candidates, _ = extract_candidates(
        snapshot_from_text("source:kikenbutsu-otsu-4:overview", OVERVIEW)
    )
    assert len(candidates) == 6
    assert all(
        candidate.exam_level_id == "kikenbutsu-otsu-4:single"
        for candidate in candidates
    )
    assert all(
        candidate.exam_session == "令和8年度" for candidate in candidates
    )
