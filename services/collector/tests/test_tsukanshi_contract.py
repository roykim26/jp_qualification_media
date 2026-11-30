from collector.tsukanshi import extract_candidates, snapshot_from_text


EXAM = """
<html><body>
<table>
<tr><th>受験申込受付</th><td>令和８年７月21日(火)</td></tr>
<tr><th>受験申込受付締切</th><td>令和８年８月４日(火)</td></tr>
<tr><th>試験実施</th><td>令和８年10月４日(日)</td></tr>
<tr><th>合格発表</th><td>令和８年11月10日(火)</td></tr>
<tr><td>令和８年11月20日(金)</td></tr>
</table>
</body></html>
"""

GUIDE = """
学歴、年齢、経歴、国籍等についての制限はありませんので、どなたでもこの試験を受けることができます。
《1》通関業法 9:30～10:20
《2》関税法、関税定率法その他関税に関する法律及び外国為替及び外国貿易法（同法第６章に係る部分に限る。） 11:00～12:40
《3》通関書類の作成要領その他通関手続の実務 13:50～15:30
各試験科目とも筆記（マークシート方式）により行います。
出題形式、配点及び出題数
《1》通関業法 41 点（13 問） ４点（４問）
《2》関税法、関税定率法その他関税に関する法律 49 点（17 問） 11 点（11 問）
通関書類の作成要領（注２） 20 点(２問) その他通関手続の実務 10点（５問） ３点（３問） 12 点（６問）
受験手数料として 3,000 円分の収入印紙（現金、郵便切手等は不可）
出願受付は原則郵送のみとなります。
ＮＡＣＣＳを使用して受験願書の提出及び試験科目の一部免除申請を行うことも可能です。
函館税関 東京税関 横浜税関 名古屋税関 大阪税関 神戸税関 門司税関 長崎税関 沖縄地区税関
"""

RESULT = """
１．受験者数・合格者数等（単位：人、％）
願書提出者数 受験者数 合格者数 合格率
全科目受験者 6,939 94.3% 5,364 96.1% 975 125.5% 18.2% 13.9%
２科目受験者 625 94.1% 521 92.9% 71 122.4% 13.6% 10.3%
１科目受験者 181 97.3% 170 96.0% 105 88.2% 61.8% 67.2%
合計 7,745 94.4% 6,055 95.8% 1,151 120.6% 19.0% 15.1%
２．合格基準
通関業法 満点の６０％以上
関税法等 満点の６０％以上
通関書類の作成要領その他通関手続の実務 満点の６０％以上
"""


def facts_for(source_id: str, text: str):
    candidates, issues = extract_candidates(snapshot_from_text(source_id, text))
    assert issues == ()
    return candidates


def test_exam_page_records_the_published_dates():
    facts = {c.fact_key: c for c in facts_for("source:tsukanshi:exam", EXAM)}
    assert facts["application_open"].normalized_value == "2026-07-21"
    assert facts["application_deadline"].normalized_value == "2026-08-04"
    assert facts["exam_date"].normalized_value == "2026-10-04"
    assert facts["result_date"].normalized_value == "2026-11-10"
    assert all(c.exam_year == 2026 for c in facts.values())


def test_guide_pdf_sums_three_subjects_to_250_minutes_and_61_questions():
    facts = {c.fact_key: c for c in facts_for("source:tsukanshi:guide-pdf", GUIDE)}
    assert facts["exam_time"].normalized_value == 250
    assert facts["question_count"].normalized_value == 61
    assert facts["fee"].normalized_value == 3000
    assert "通関業法" in facts["exam_subjects"].normalized_value
    assert "9:30～10:20" in facts["exam_schedule"].normalized_value
    assert facts["exam_method"].normalized_value == "筆記（マークシート方式）"
    assert "制限なし" in facts["eligibility"].normalized_value
    assert "NACCS" in facts["application_method"].normalized_value
    assert "9税関管区" in facts["venue_rule"].normalized_value


def test_result_pdf_keeps_total_statistics_and_passing_standard():
    facts = {c.fact_key: c for c in facts_for("source:tsukanshi:statistics", RESULT)}
    assert facts["applicants"].normalized_value == 7745
    assert facts["examinees"].normalized_value == 6055
    assert facts["passed"].normalized_value == 1151
    assert facts["pass_rate"].normalized_value == 19.0
    assert facts["passing_standard"].normalized_value == "三科目すべて満点の60%以上"
    assert facts["statistics_methodology"].exam_session == "第60回"
