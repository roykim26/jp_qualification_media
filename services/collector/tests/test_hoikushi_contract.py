from collector.hoikushi import extract_candidates, snapshot_from_text


OVERVIEW = """
<div>
【筆記試験】 令和8年10月24日（土）・25日（日）
【実技試験】 令和8年12月13日（日）
受験申請期間 令和8年7月3日（金）午前10時から令和8年7月23日（木）午後5時まで
オンライン申請：令和9年1月7日（木）午前10時 ～ 1月27日（水）午後5時
郵送申請は 1月27日（水）消印まで有効
</div>
"""

SCHEDULE = """
<table>
<tr><td>1科目目</td><td>保育の心理学</td><td>100</td></tr>
<tr><td>2科目目</td><td>保育原理</td><td>100</td></tr>
<tr><td>3科目目</td><td>子ども家庭福祉</td><td>100</td></tr>
<tr><td>4科目目</td><td>社会福祉</td><td>100</td></tr>
<tr><td>5科目目</td><td>教育原理</td><td>50</td></tr>
<tr><td>6科目目</td><td>社会的養護</td><td>50</td></tr>
<tr><td>7科目目</td><td>子どもの保健</td><td>100</td></tr>
<tr><td>8科目目</td><td>子どもの食と栄養</td><td>100</td></tr>
<tr><td>9科目目</td><td>保育実習理論</td><td>100</td></tr>
</table>
各科目において、満点の6割以上得点した者を合格とします。
『教育原理』および『社会的養護』は、当該試験にて両科目とも満点の6割以上得点した者を合格とします。
12月13日（日） 1 音楽に関する技術 2 造形に関する技術 3 言語に関する技術 (必ず2分野を選択)
全て50点満点 ※選択した2分野ともに、満点の6割以上得点した者が合格
"""

FEE = "クレジットカード決済 13,054円（受験手数料12,700円 + 事務手数料354円） コンビニ 12,975円（受験手数料12,700円 + 事務手数料275円）"

RESULT = "筆記試験結果 令和8年11月30日（月）10時予定 実技試験結果 令和9年1月12日（火）10時予定"

ELIGIBLE = """
(1) 次のいずれかに該当する方は、受験資格があります。
大学に2年以上在学して62単位以上修得した者
児童福祉施設において、2年以上の勤務で、総勤務時間数が2,880時間以上
児童福祉施設において、5年以上の勤務で、総勤務時間数が7,200時間以上
"""

VENUE = "注意3 筆記試験、実技試験とも同一都道府県での受験となります。"

WRITTEN = "（5）筆記試験は、マークシート方式にて行います。"


def facts(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def keyed(candidates):
    return {(c.fact_key, c.exam_component): c for c in candidates}


def test_overview_records_application_and_exam_days():
    items = keyed(facts("source:hoikushi:overview", OVERVIEW))
    assert items[("application_open", None)].normalized_value == "2026-07-03"
    assert items[("application_deadline", None)].normalized_value == "2026-07-23"
    assert "10-24" in items[("exam_schedule", "written")].normalized_value
    assert "10-25" in items[("exam_schedule", "written")].normalized_value
    assert items[("exam_date", "practical")].normalized_value == "2026-12-13"
    assert "オンライン申請" in items[("application_method", None)].normalized_value


def test_schedule_records_subjects_and_two_component_standards():
    items = keyed(facts("source:hoikushi:schedule", SCHEDULE))
    written_subjects = items[("exam_subjects", "written")].normalized_value
    assert written_subjects.count("／") == 8
    assert "保育実習理論" in written_subjects
    assert "教育原理・社会的養護" in items[
        ("passing_standard", "written")
    ].normalized_value
    assert "2分野選択" in items[("exam_method", "practical")].normalized_value
    assert "音楽に関する技術" in items[("exam_subjects", "practical")].normalized_value
    assert "60%" in items[("passing_standard", "practical")].normalized_value


def test_fee_result_eligibility_venue_and_written_method():
    fee = keyed(facts("source:hoikushi:fee", FEE))
    assert fee[("fee", None)].normalized_value == 12700
    assert "事務手数料" in fee[("fee", None)].display_value

    result = keyed(facts("source:hoikushi:result", RESULT))
    assert result[("result_date", "written")].normalized_value == "2026-11-30"
    assert result[("result_date", "practical")].normalized_value == "2027-01-12"

    eligible = keyed(facts("source:hoikushi:eligible", ELIGIBLE))
    assert "2,880時間" in eligible[("eligibility", None)].normalized_value
    assert "7,200時間" in eligible[("eligibility", None)].normalized_value

    venue = keyed(facts("source:hoikushi:venue", VENUE))
    assert "同一都道府県" in venue[("venue_rule", None)].normalized_value

    written = keyed(facts("source:hoikushi:written-guide", WRITTEN))
    assert "マークシート" in written[("exam_method", "written")].normalized_value
