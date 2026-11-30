from collector.hisho import extract_candidates, snapshot_from_text


GUIDE = """
<html><body>
<table>
<tr><th>試験日</th><td>2026年11月15日(日)</td></tr>
<tr><th>受験資格</th><td>制限はありません。どなたでも受験できます。</td></tr>
<tr><th>試験時間</th><td>3級：11:50～13:50 2級：14:50～17:00 準1級：11:50～14:10 1級：14:50～17:20</td></tr>
<tr><th>申込受付期間</th><td>通常受験 2026年9月3日〜2026年10月13日 筆記試験免除受験 2026年8月24日〜2026年9月11日</td></tr>
<tr><th>受験料</th><td>1級：7,800円 準1級：6,500円 2級：5,200円 3級：3,800円 2・3級：9,000円</td></tr>
</table>
<p>筆記試験は、全級とも「理論」と「実技」に領域区分されており、それぞれの得点が60％以上のとき合格になります。</p>
<p>◇準１級・２級・３級は選択問題（マークシート方式）と記述問題</p>
<p>◇１級は全て記述問題・１級・準１級では筆記試験と面接試験に合格した場合、合格となります。</p>
<p>筆記試験会場一覧 試験会場の変更もできません。</p>
<p>インターネットでお申し込みの方／郵送（現金書留）でお申し込みの方</p>
<p>2級・3級 ： 12月3日10:00頃</p>
<p>準1級 ： （筆記）12月2日10:00頃</p>
<h3>1級面接試験日程</h3>
<table><tr><td>東京</td><td>2027年1月9日（土）</td></tr><tr><td>高松</td><td>2026年12月5日（土）</td></tr></table>
<h3>準1級面接試験日程</h3>
<table><tr><td>東京</td><td>2027年1月16日（土）</td></tr><tr><td>宮崎</td><td>2026年12月12日（土）</td></tr></table>
</body></html>
"""


def facts_for(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def by_level(candidates):
    return {
        (candidate.exam_level_id, candidate.exam_component, candidate.fact_key): candidate
        for candidate in candidates
    }


def test_guide_keeps_each_level_separate():
    facts = by_level(facts_for("source:hisho-kentei:guide", GUIDE))
    assert facts[("hisho-kentei:3", None, "fee")].normalized_value == 3800
    assert facts[("hisho-kentei:2", None, "fee")].normalized_value == 5200
    assert facts[("hisho-kentei:pre-1", None, "fee")].normalized_value == 6500
    assert facts[("hisho-kentei:1", None, "fee")].normalized_value == 7800
    assert facts[("hisho-kentei:3", None, "exam_time")].normalized_value == 120
    assert facts[("hisho-kentei:2", None, "exam_time")].normalized_value == 130
    assert facts[("hisho-kentei:pre-1", None, "exam_time")].normalized_value == 140
    assert facts[("hisho-kentei:1", None, "exam_time")].normalized_value == 150
    assert facts[("hisho-kentei:3", None, "result_date")].normalized_value == "2026-12-03"
    assert facts[("hisho-kentei:pre-1", None, "result_date")].normalized_value == "2026-12-02"


def test_guide_records_component_schedules_for_interview_levels():
    facts = by_level(facts_for("source:hisho-kentei:guide", GUIDE))
    assert facts[("hisho-kentei:1", "written", "exam_schedule")].display_value.startswith("筆記")
    assert facts[("hisho-kentei:1", "interview", "exam_schedule")].display_value == (
        "面接 2026-12-05～2027-01-09（会場別）"
    )
    assert facts[("hisho-kentei:pre-1", "interview", "exam_schedule")].display_value == (
        "面接 2026-12-12～2027-01-16（会場別）"
    )


def test_statistics_are_kept_per_level():
    text = """
    <table>
    <tr><th>施行級</th><th>受験者数</th><th>合格者数</th><th>合格率</th></tr>
    <tr><td>１級</td><td>462名</td><td>145名</td><td>31.4%</td></tr>
    <tr><td>準１級</td><td>1,674名</td><td>708名</td><td>42.3%</td></tr>
    <tr><td>２級</td><td>6,563名</td><td>3,695名</td><td>56.3%</td></tr>
    <tr><td>３級</td><td>4,750名</td><td>3,553名</td><td>74.8%</td></tr>
    <tr><td>計</td><td>13,449名</td><td>8,101名</td><td>-</td></tr>
    </table>
    """
    facts = by_level(facts_for("source:hisho-kentei:statistics", text))
    assert facts[("hisho-kentei:3", None, "pass_rate")].normalized_value == 74.8
    assert facts[("hisho-kentei:3", None, "examinees")].normalized_value == 4750
    assert facts[("hisho-kentei:1", None, "passed")].normalized_value == 145
    assert facts[(None, None, "statistics_methodology")].exam_session == "第139回"
