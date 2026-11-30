from collector.electrician_second import (
    extract_candidates,
    snapshot_from_text,
)


EXAM = """
<div>
令和8年度 電工二種 下期
申込受付期間
2026年8月17日(月曜日)10時〜2026年9月3日(木曜日)17時
学科試験 CBT方式
2026年9月24日(木曜日)〜2026年11月8日(日曜日)
学科試験 筆記方式
2026年10月25日(日曜日)
技能試験
2026年12月12日(土曜日)または2026年12月13日(日曜日)
受験手数料
インターネット申込み 原則インターネット申込みとなります。11,100円(非課税)
郵送で書面の申込み 12,500円(非課税)
</div>
"""

DEPARTMENT = """
<div>
試験時間と出題数
試験時間
120分
出題数
50問
一般問題 30問程度
配線図問題 20問程度
科目と範囲
以下の科目と範囲から出題される一般問題、配線図問題に四肢択一方式で解答します。
学科試験科目は次の7科目です。
電気に関する基礎理論
配電理論及び配線設計
電気機器、配線器具並びに電気工事用の材料及び工具
電気工事の施工方法
一般用電気工作物等の検査方法
配線図
一般用電気工作物等の保安に関する法令
</div>
"""

GUIDE = """
受験に対して制限や条件はございません。どなたでも受験ができます。
学科試験は、CBT方式か筆記方式の選択制となります。
学科試験における合格基準点は、60点とする。
技能試験における合格基準は、作品に欠陥がないこととする。
持参した作業用工具により、配線図で与えられた問題を一定時間内に完成させる
学科試験結果発表日 11 月 24 日 (火) 12:00 試験センターホームページ
CBT方式のみ 受験日から2週間経過後の12:00より(予定)
技能試験結果発表日
令和9年 1 月 15 日 (金) 12:00 試験センターホームページ
学科試験(CBT方式)は、各都道府県での開催となります。
技能試験日は、試験地によって設定日が異なります。
"""


def facts_for(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def keyed(candidates):
    return {
        (c.fact_key, c.exam_component, c.delivery_mode): c for c in candidates
    }


def test_exam_page_records_schedule_fee_and_application_method():
    facts = keyed(
        facts_for("source:electrician-second:exam", EXAM)
    )
    assert facts[("application_open", None, None)].normalized_value == "2026-08-17"
    assert facts[("application_deadline", None, None)].normalized_value == "2026-09-03"
    assert "2026-09-24" in facts[("exam_schedule", None, None)].normalized_value
    assert "2026-12-12" in facts[("exam_schedule", None, None)].normalized_value
    assert facts[("fee", None, None)].normalized_value == 11100
    assert "12,500" in facts[("fee", None, None)].display_value
    assert (
        "インターネット" in facts[("application_method", None, None)].normalized_value
    )


def test_department_page_records_written_time_count_format_and_subjects():
    facts = keyed(
        facts_for("source:electrician-second:department", DEPARTMENT)
    )
    assert facts[("exam_time", "written", None)].normalized_value == 120
    assert facts[("question_count", "written", None)].normalized_value == 50
    assert (
        "四肢択一" in facts[("question_format", "written", None)].normalized_value
    )
    subjects = facts[("exam_subjects", None, None)].normalized_value
    assert subjects.count("／") == 6
    assert "電気に関する基礎理論" in subjects
    assert "一般用電気工作物等の保安に関する法令" in subjects


def test_guide_records_eligibility_standards_dates_and_rules():
    facts = keyed(facts_for("source:electrician-second:guide-pdf", GUIDE))
    assert "制限・条件なし" in facts[("eligibility", None, None)].normalized_value
    assert (
        facts[("passing_standard", "written", None)].normalized_value
        == "学科試験 60点以上"
    )
    assert (
        facts[("passing_standard", "skill", None)].normalized_value
        == "作品に欠陥がないこと"
    )
    assert (
        "実技" in facts[("question_format", "skill", None)].normalized_value
    )
    assert facts[("result_date", "written", "paper")].normalized_value == "2026-11-24"
    assert (
        "2週間" in facts[("result_date", "written", "cbt")].normalized_value
    )
    assert facts[("result_date", "skill", None)].normalized_value == "2027-01-15"
    assert "CBT方式" in facts[("exam_method", None, None)].normalized_value
    assert "各都道府県" in facts[("venue_rule", None, None)].normalized_value


def test_all_facts_carry_the_single_level_and_session():
    candidates, _ = extract_candidates(
        snapshot_from_text("source:electrician-second:exam", EXAM)
    )
    assert len(candidates) == 5
    assert all(
        candidate.exam_level_id == "electrician-second:single"
        for candidate in candidates
    )
    assert all(
        candidate.exam_session == "令和8年度下期" for candidate in candidates
    )
