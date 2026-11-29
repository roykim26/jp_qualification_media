from collector.kanri import extract_candidates, snapshot_from_text


def candidates_for(source_id: str, text: str, exam_year: int = 2026):
    snapshot = snapshot_from_text(source_id, text, synthetic=True)
    candidates, issues = extract_candidates(snapshot, exam_year=exam_year)
    assert issues == ()
    return {candidate.fact_key: candidate for candidate in candidates}


def test_outline_extracts_date_venue_fee_and_result_date():
    text = """
    令和８年度 管理業務主任者試験 実施要領
    ○ 試験期日 ； 令和 ８年 １２月 ６日 （日） １３：００～１５：００
    ○ 試 験 地 ；
    北海道、宮城県、東京都、愛知県、大阪府、広島県、福岡県及び沖縄県並びにこれらの
    周辺地域
    ○ 試験実施機関 ； 一般社団法人 マンション管理業協会
    ○ 受験手数料 ； ８，９００円 （非課税）
    事務手数料 ； ２９７円 （税込価格） Ｗｅｂ申込者は実費相当の費用として必要
    ○ 合格発表
    ・ 期 日 ； 令和 ９年 １月 １５日（金）
    """
    facts = candidates_for("source:kanri-gyomu-shuninsha:r08-outline", text)
    assert facts["exam_date"].normalized_value == "2026-12-06"
    assert facts["exam_date"].exam_session == "令和8年度"
    assert "13:00" in facts["exam_date"].display_value
    assert facts["venue_rule"].normalized_value == "8地域"
    assert "沖縄県" in facts["venue_rule"].display_value
    assert facts["fee"].normalized_value == 8900
    assert facts["fee"].display_value == "8,900円（非課税）"
    assert facts["result_date"].normalized_value == "2027-01-15"
    assert facts["result_date"].exam_year == 2026
    assert "（金）" in facts["result_date"].display_value


def test_application_guide_extracts_eligibility_and_written_exam_method():
    text = """
    受験資格
    本試験は、年齢、性別、学歴等に関係なく、どなたでも受験することができます。
    3−2 試験の出題方法等
    択一式試験 50問 四肢択一
    ・解答方式は、マークシート方式によります。
    ② 試験時間 13時00分 〜 15時00分（１２０分）
    """
    facts = candidates_for(
        "source:kanri-gyomu-shuninsha:r08-application-guide", text
    )
    assert "年齢、性別、学歴等に関係なく" in facts["eligibility"].normalized_value
    assert facts["exam_method"].normalized_value == (
        "択一式試験（50問・四肢択一・マークシート方式）"
    )
    assert facts["question_count"].normalized_value == 50
    assert facts["question_format"].normalized_value == "四肢択一"
    assert facts["exam_time"].normalized_value == 120


def test_detail_extracts_application_window_method_and_subjects():
    text = """
    3. Web申込≪受付終了≫
    Web申込の受付期間
    令和８年８月３日（月） 10:00頃　～　令和８年９月30日（水）16:59まで
    4. 郵送申込≪受付終了≫
    想定される管理業務主任者試験の内容
    1.管理事務及び管理者事務の委託契約に関すること
    2.管理組合の会計の収入及び支出の調定並びに出納に関すること
    3.建物及び附属施設の維持又は修繕に関する企画又は実施の調整に関すること
    4.マンションの管理の適正化の推進に関する法律に関すること
    5.上記1.から4.に掲げるもののほか管理事務の実施に関すること
    """
    facts = candidates_for("source:kanri-gyomu-shuninsha:detail", text)
    assert (
        facts["application_open"].normalized_value
        == "2026-08-03T10:00:00+09:00"
    )
    assert "10:00頃" in facts["application_open"].display_value
    assert (
        facts["application_deadline"].normalized_value
        == "2026-09-30T16:59:00+09:00"
    )
    assert facts["application_method"].normalized_value == "WEB申込または郵送申込"
    subjects = facts["exam_subjects"].normalized_value
    assert subjects.count("・") == 4
    assert subjects.startswith("管理事務及び管理者事務の委託契約に関すること")


def test_application_report_extracts_the_current_year_applicant_count():
    text = """
    令和８年度管理業務主任者試験申込報告
    申込人数は、全国で１７，５７３人でした(令和３年度以来５年ぶりの前年度よりの増加)。
    """
    facts = candidates_for("source:kanri-gyomu-shuninsha:r08-applications", text)
    assert facts["applicants"].normalized_value == 17573
    assert facts["applicants"].exam_year == 2026
    assert facts["applicants"].exam_session == "令和8年度"


def test_results_extract_only_the_published_previous_cycle():
    text = """
    令和７年度 管理業務主任者試験 結果報告
    ○ 試験期日 ； 令和７年 １２月 ７日（日） １３：００～１５：００
    ○ 申 込 者 ； １７，４１０ 人 （男性；１３，０５０ 人、女性；４，３６０ 人 ）
    ○ 受 験 者 ； １４，４３５ 人 （男性；１０，８６０ 人、女性；３，５７５ 人 ）
    ○ 合 格 者 ； ２，８３２ 人 （ 男性 ； ２，１４０人 、 女性 ； ６９２人 ）
    受験者は １４，４３５人、合格者は ２，８３２人、合格率は １９．６％ でした。
    合格基準点は ５０問中 ３６問正解 となりました。
    合格基準点 ； ５０問中 ３６問正解 （試験の一部免除者 ４５問中 ３１問正解）
    """
    facts = candidates_for("source:kanri-gyomu-shuninsha:r07-results", text)
    assert facts["exam_date"].normalized_value == "2025-12-07"
    assert facts["applicants"].normalized_value == 17410
    assert facts["examinees"].normalized_value == 14435
    assert facts["passed"].normalized_value == 2832
    assert facts["pass_rate"].normalized_value == 19.6
    assert facts["passing_standard"].normalized_value == (
        "50問中36問正解（試験の一部免除者45問中31問正解）"
    )
    assert facts["statistics_methodology"].exam_session == "令和7年度"
    assert {item.exam_year for item in facts.values()} == {2025}


def test_current_cycle_does_not_fabricate_unpublished_statistics():
    text = """
    ○ 試験期日 ； 令和 ８年 １２月 ６日 （日） １３：００～１５：００
    ○ 受験手数料 ； ８，９００円 （非課税）
    """
    facts = candidates_for("source:kanri-gyomu-shuninsha:r08-outline", text)
    assert "pass_rate" not in facts
    assert "passed" not in facts
    assert "passing_standard" not in facts
