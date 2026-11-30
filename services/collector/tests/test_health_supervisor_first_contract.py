from collector.health_supervisor_first import (
    extract_candidates,
    snapshot_from_text,
)


INTRO = """
<div>
1.試験科目・試験時間
第一種
衛生管理者
労働衛生
有害業務に係るもの
10問(80点)
13:30~16:30 3時間
科目免除者は
13:30~15:45 2時間15分
有害業務に係るもの以外のもの
7問(70点)
関係法令
有害業務に係るもの
10問(80点)
有害業務に係るもの以外のもの
7問(70点)
労働生理
10問(100点)
特例
第一種
衛生管理者
労働衛生(有害業務に係るものに限る。)
10問(80点)
13:30~15:30 2時間
関係法令(有害業務に係るものに限る。)
10問(80点)
第二種
2.受験資格
大学を卒業した者で、その後1年以上労働衛生の実務に従事した経験を有するもの
高等学校を卒業した者で、その後3年以上労働衛生の実務に従事した経験を有するもの
10年以上労働衛生の実務に従事した経験を有するもの
オンライン申請の場合は、試験日の2か月前(深夜0時00分00秒)から受付を開始します。
受付期間終了は試験日の14日前(23時59分59秒)までです。
オンライン申請・書面での申請・センター窓口へ持参しての申請
合格基準
科目ごとの得点が40%以上で、かつ、その合計が60%以上であること。
試験結果は、センターのホームページに掲載します。
合格の場合は「免許試験合格通知書」でお知らせします。
各安全衛生技術センター及び関東安全衛生技術センター東京試験場
五肢択一
</div>
"""

FEE = """
<div>
各免許試験とも 8,800円
※試験手数料は消費税法により全て非課税となり、インボイスの発行はできません。
</div>
"""

SCHEDULE = """
<div>
第一種・第二種衛生管理者免許試験日(令和7年10月~令和9年3月)
各安全衛生技術センター
関東安全衛生技術センター東京試験場
</div>
"""


def facts_for(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def keyed(candidates):
    return {(c.fact_key, c.exam_component): c for c in candidates}


def test_intro_records_time_count_subjects_and_standards():
    facts = keyed(facts_for("source:health-supervisor-first:intro", INTRO))
    assert facts[("exam_time", "written")].normalized_value == 180
    assert facts[("question_count", "written")].normalized_value == 44
    subjects = facts[("exam_subjects", None)].normalized_value
    assert subjects.count("／") == 4
    assert "労働生理10問100点" in subjects
    assert (
        facts[("passing_standard", "written")].normalized_value
        == "科目（範囲）ごと40%以上かつ合計60%以上"
    )
    # The official page does not publish the answer format; it is not fabricated.
    assert ("question_format", "written") not in facts
    assert ("exam_method", None) not in facts


def test_intro_records_rules_eligibility_result_and_venue():
    facts = keyed(facts_for("source:health-supervisor-first:intro", INTRO))
    assert "2か月前" in facts[("application_open", None)].normalized_value
    assert "14日前" in facts[("application_deadline", None)].normalized_value
    assert "オンライン申請" in facts[("application_method", None)].normalized_value
    assert "実務経験" in facts[("eligibility", None)].normalized_value
    assert "全国統一の発表日なし" in facts[("result_date", None)].normalized_value
    assert "各安全衛生技術センター" in facts[("venue_rule", None)].normalized_value


def test_fee_and_schedule_sources():
    fee = keyed(facts_for("source:health-supervisor-first:fee", FEE))
    assert fee[("fee", None)].normalized_value == 8800
    assert "非課税" in fee[("fee", None)].display_value

    schedule = keyed(
        facts_for("source:health-supervisor-first:schedule", SCHEDULE)
    )
    value = schedule[("exam_schedule", None)].normalized_value
    assert "全国統一の試験日なし" in value
    assert "令和9年3月" in value


def test_all_facts_carry_the_single_level_and_session():
    candidates, _ = extract_candidates(
        snapshot_from_text("source:health-supervisor-first:intro", INTRO)
    )
    assert len(candidates) == 10
    assert all(
        candidate.exam_level_id == "health-supervisor-first:single"
        for candidate in candidates
    )
    assert all(
        candidate.exam_session == "令和8年度" for candidate in candidates
    )
