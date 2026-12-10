from collector.fp_statistics import extract_candidates, snapshot_from_html


HTML = """
<html><body>
<h3>1級FP技能検定（資産設計提案業務）：紙試験</h3>
<table>
  <tr><th>実施年月</th><th>科目</th><th>受検申請者数</th><th>受検者数</th><th>合格者数</th><th>合格率</th><th>技能検定合格者数</th></tr>
  <tr><td>2026年9月</td><td>実技</td><td>1,160</td><td>1,121</td><td>960</td><td>85.63%</td><td>960</td></tr>
</table>
<h3>2級FP技能検定（資産設計提案業務）：CBT試験</h3>
<table>
  <tr><th>実施期間</th><th>科目</th><th>受検申請者数</th><th>受検者数</th><th>合格者数</th><th>合格率</th><th>技能検定合格者数</th></tr>
  <tr><td rowspan="2">2026年4月~2026年8月</td><td>学科</td><td>27,140</td><td>24,773</td><td>12,476</td><td>50.36%</td><td rowspan="2">11,674</td></tr>
  <tr><td>実技</td><td>23,907</td><td>21,286</td><td>12,076</td><td>56.73%</td></tr>
</table>
</body></html>
"""


def test_splits_levels_components_and_periods():
    candidates, issues = extract_candidates(snapshot_from_html(HTML))

    assert issues == ()
    assert len(candidates) == 12
    dimensions = {
        (c.exam_level_id, c.exam_component, c.delivery_mode, c.exam_session)
        for c in candidates
    }
    assert dimensions == {
        ("fp:1", "practical:asset-design", "pbt", "2026年9月"),
        ("fp:2", "academic", "cbt", "2026年4月~2026年8月"),
        ("fp:2", "practical:asset-design", "cbt", "2026年4月~2026年8月"),
    }
    academic = [
        c
        for c in candidates
        if c.exam_level_id == "fp:2" and c.exam_component == "academic"
    ]
    assert {c.fact_key: c.normalized_value for c in academic} == {
        "applicants": 27140,
        "examinees": 24773,
        "passed": 12476,
        "pass_rate": 50.36,
    }
