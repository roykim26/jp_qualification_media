#!/usr/bin/env python3
"""Build catalog + schedule prototypes from the shared home.html shell."""
from __future__ import annotations

import html
import json
import pathlib
from datetime import date, datetime

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "ui-prototype-2026-12"
TEMPLATE = OUT / "home.html"
DATA = OUT / "data"
BASE = date(2026, 12, 4)
WD = ["月", "火", "水", "木", "金", "土", "日"]


def esc(value: str) -> str:
    return html.escape(value, quote=True)


def d(value: str) -> date:
    return datetime.strptime(value, "%Y-%m-%d").date()


def weekday(value: str) -> str:
    return WD[d(value).weekday()]


QUALS = [
    dict(name="秘書検定", alias="秘書技能検定", cat="ビジネス", kind="民間資格", date="2026.12.05", date_sub="1級 面接", iso="2026-12-05", deadline="未確認", deadline_sub="面接開始", fee="3,800円〜", fee_sub="級による", fee_num=3800, pass_rate="42.3%", pass_sub="2025年度", status="upcoming", status_label="あと1日", status_class="is-warn"),
    dict(name="管理業務主任者", alias="管理業務主任者試験", cat="不動産", kind="国家資格", date="2026.12.06", date_sub="13:00〜15:00", iso="2026-12-06", deadline="未確認", deadline_sub="申込終了", fee="8,900円", fee_sub="2026年度", fee_num=8900, pass_rate="19.6%", pass_sub="2025年度", status="upcoming", status_label="あと2日", status_class="is-warn"),
    dict(name="ビジネス実務法務検定", alias="ビジ法", cat="ビジネス", kind="民間資格", date="2026.12.06", date_sub="1級", iso="2026-12-06", deadline="未確認", deadline_sub="申込終了", fee="5,500円〜", fee_sub="級による", fee_num=5500, pass_rate="35.6%", pass_sub="2025年度", status="upcoming", status_label="あと2日", status_class="is-warn"),
    dict(name="第二種電気工事士", alias="電工二種", cat="建設", kind="国家資格", date="2026.12.12", date_sub="技能試験", iso="2026-12-12", deadline="未確認", deadline_sub="申込終了", fee="11,100円", fee_sub="第二種", fee_num=11100, pass_rate="未確認", pass_sub="公式統計なし", status="upcoming", status_label="あと8日", status_class="is-upcoming"),
    dict(name="保育士", alias="保育士試験", cat="介護・福祉", kind="国家資格", date="2026.12.13", date_sub="実技", iso="2026-12-13", deadline="2026.09.02", deadline_sub="申込終了", fee="12,700円", fee_sub="共通", fee_num=12700, pass_rate="未確認", pass_sub="公式統計なし", status="upcoming", status_label="申込終了", status_class="is-muted"),
    dict(name="介護福祉士", alias="介護福祉士国家試験", cat="介護・福祉", kind="国家資格", date="2027.01.31", date_sub="第39回", iso="2027-01-31", deadline="2026.09.02", deadline_sub="申込終了", fee="20,510円", fee_sub="2026年度", fee_num=20510, pass_rate="70.1%", pass_sub="第38回（2025）", status="upcoming", status_label="申込終了", status_class="is-muted"),
    dict(name="情報処理安全確保支援士", alias="登録セキスペ / SC", cat="IT", kind="国家資格", date="2027.02.20", date_sub="共通", iso="2027-02-20", deadline="公式発表待ち", deadline_sub="", fee="7,500円", fee_sub="共通", fee_num=7500, pass_rate="22.3%", pass_sub="2025年度", status="upcoming", status_label="これから", status_class="is-upcoming"),
    dict(name="日商簿記", alias="簿記", cat="会計", kind="民間資格", date="2027.02.28", date_sub="2・3級 統一試験", iso="2027-02-28", deadline="公式発表待ち", deadline_sub="", fee="5,500円〜", fee_sub="2・3級", fee_num=5500, pass_rate="15.1%", pass_sub="2級・第173回", status="upcoming", status_label="これから", status_class="is-upcoming"),
    dict(name="FP技能検定", alias="FP / ファイナンシャル・プランニング技能検定", cat="金融", kind="国家資格", date="2027.04.01〜04.30", date_sub="CBT", iso="2027-04-01", deadline="詳細で確認", deadline_sub="", fee="4,000円〜", fee_sub="級・科目別", fee_num=4000, pass_rate="未確認", pass_sub="公式統計なし", status="upcoming", status_label="これから", status_class="is-upcoming"),
    dict(name="ITパスポート", alias="ITパス", cat="IT", kind="国家資格", date="随時（CBT）", date_sub="予約制", iso="9999-12-31", deadline="随時受付", deadline_sub="", fee="7,500円", fee_sub="2026年度", fee_num=7500, pass_rate="未確認", pass_sub="公式統計なし", status="anytime", status_label="随時受付", status_class="is-open"),
    dict(name="基本情報技術者", alias="FE", cat="IT", kind="国家資格", date="通年（CBT）", date_sub="12:28〜1月下旬", iso="9999-12-31", deadline="随時受付", deadline_sub="", fee="7,500円", fee_sub="2026年度", fee_num=7500, pass_rate="38.3%", pass_sub="2025年度", status="anytime", status_label="随時受付", status_class="is-open"),
    dict(name="情報セキュリティマネジメント", alias="SG / 情報セキュリティマネジメント試験", cat="IT", kind="国家資格", date="随時（CBT）", date_sub="予約制", iso="9999-12-31", deadline="随時受付", deadline_sub="", fee="7,500円", fee_sub="2026年度", fee_num=7500, pass_rate="70.0%", pass_sub="2025年度", status="anytime", status_label="随時受付", status_class="is-open"),
    dict(name="第一種衛生管理者", alias="一種衛生管理者 / 衛生管理者", cat="ビジネス", kind="国家資格", date="未発表", date_sub="", iso="9999-12-31", deadline="未発表", deadline_sub="", fee="8,800円", fee_sub="第一種", fee_num=8800, pass_rate="19.5%", pass_sub="2025年度", status="unknown", status_label="未発表", status_class="is-unknown"),
    dict(name="危険物取扱者（乙種第4類）", alias="危険物乙4", cat="危険物", kind="国家資格", date="未発表", date_sub="", iso="9999-12-31", deadline="未発表", deadline_sub="", fee="5,300円", fee_sub="乙種第4類", fee_num=5300, pass_rate="未確認", pass_sub="公式統計なし", status="unknown", status_label="未発表", status_class="is-unknown"),
    dict(name="宅地建物取引士", alias="宅建", cat="法律", kind="国家資格", date="2026.10.18", date_sub="2026年度・終了", iso="2026-10-18", deadline="2026.07.31", deadline_sub="ネット・終了", fee="8,200円", fee_sub="2026年度", fee_num=8200, pass_rate="未確認", pass_sub="公式統計なし", status="closed", status_label="終了", status_class="is-closed"),
    dict(name="行政書士", alias="行政書士試験", cat="法律", kind="国家資格", date="2026.11.08", date_sub="2026年度・終了", iso="2026-11-08", deadline="2026.08.24", deadline_sub="ネット・終了", fee="10,400円", fee_sub="2026年度", fee_num=10400, pass_rate="未確認", pass_sub="公式統計なし", status="closed", status_label="終了", status_class="is-closed"),
    dict(name="貸金業務取扱主任者", alias="貸金主任者", cat="金融", kind="国家資格", date="2026.11.15", date_sub="2026年度・終了", iso="2026-11-15", deadline="未確認", deadline_sub="", fee="8,500円", fee_sub="2026年度", fee_num=8500, pass_rate="32.5%", pass_sub="2025年度", status="closed", status_label="終了", status_class="is-closed"),
    dict(name="賃貸不動産経営管理士", alias="賃貸経営管理士", cat="不動産", kind="国家資格", date="2026.11.15", date_sub="13:00〜15:00・終了", iso="2026-11-15", deadline="未確認", deadline_sub="", fee="12,000円", fee_sub="2026年度", fee_num=12000, pass_rate="29.5%", pass_sub="2025年度", status="closed", status_label="終了", status_class="is-closed"),
    dict(name="マンション管理士", alias="マンション管理士試験", cat="不動産", kind="国家資格", date="2026.11.29", date_sub="13:00〜15:00・終了", iso="2026-11-29", deadline="未確認", deadline_sub="", fee="9,400円", fee_sub="2026年度", fee_num=9400, pass_rate="11.0%", pass_sub="2025年度", status="closed", status_label="終了", status_class="is-closed"),
    dict(name="2級建築施工管理技士", alias="建築2級 / 2級建築", cat="建設", kind="国家資格", date="2026.11.08", date_sub="一次・二次・終了", iso="2026-11-08", deadline="未確認", deadline_sub="", fee="12,300円", fee_sub="2級", fee_num=12300, pass_rate="未確認", pass_sub="公式統計なし", status="closed", status_label="終了", status_class="is-closed"),
    dict(name="2級土木施工管理技士", alias="土木2級 / 2級土木", cat="建設", kind="国家資格", date="2026.10.25", date_sub="一次・二次・終了", iso="2026-10-25", deadline="未確認", deadline_sub="", fee="12,000円", fee_sub="2級", fee_num=12000, pass_rate="未確認", pass_sub="公式統計なし", status="closed", status_label="終了", status_class="is-closed"),
    dict(name="通関士", alias="通関士試験", cat="ビジネス", kind="国家資格", date="2026.10.04", date_sub="2026年度・終了", iso="2026-10-04", deadline="未確認", deadline_sub="", fee="3,000円", fee_sub="2026年度", fee_num=3000, pass_rate="19.0%", pass_sub="2025年度", status="closed", status_label="終了", status_class="is-closed"),
]

ORDER = {"upcoming": 0, "anytime": 1, "unknown": 2, "closed": 3}


def catalog_rows() -> str:
    ordered = sorted(QUALS, key=lambda q: (ORDER[q["status"]], q["iso"]))
    closed = sorted([q for q in ordered if q["status"] == "closed"], key=lambda q: q["iso"], reverse=True)
    ordered = [q for q in ordered if q["status"] != "closed"] + closed
    out = []
    for i, q in enumerate(ordered):
        search = " ".join([q["name"], q["alias"], q["cat"], q["kind"]]).lower()
        out.append(f"""
        <tr class="catalog-row" data-status="{q['status']}" data-category="{esc(q['cat'])}" data-search="{esc(search)}" data-name="{esc(q['name'])}" data-fee="{q['fee_num']}" data-default="{i}">
          <td class="c-name"><a class="c-title" href="/shikaku/{esc(q['name'])}/">{esc(q['name'])}</a><span class="c-alias">{esc(q['alias'])}</span><span class="c-tags"><span class="c-tag">{esc(q['cat'])}</span><span class="c-tag">{esc(q['kind'])}</span></span><div class="c-mobile"><span><b>試験日</b>{esc(q['date'])}</span><span><b>申込</b>{esc(q['deadline'])}</span><span><b>受験料</b>{esc(q['fee'])}</span><span><b>合格率</b>{esc(q['pass_rate'])}</span></div></td>
          <td class="c-date"><b>{esc(q['date'])}</b><small>{esc(q['date_sub'])}</small></td>
          <td class="c-deadline"><b>{esc(q['deadline'])}</b><small>{esc(q['deadline_sub'])}</small></td>
          <td class="c-fee"><b>{esc(q['fee'])}</b><small>{esc(q['fee_sub'])}</small></td>
          <td class="c-pass"><b>{esc(q['pass_rate'])}</b><small>{esc(q['pass_sub'])}</small></td>
          <td class="c-status"><span class="status {q['status_class']}">{esc(q['status_label'])}</span></td>
        </tr>""")
    return "".join(out)


CATALOG_CSS = """
  .page-intro{padding:36px 0 26px;border-bottom:1px solid var(--rule)}
  .page-intro .breadcrumb{display:flex;align-items:center;gap:8px;margin-bottom:20px}
  .page-intro .eyebrow{margin:0 0 8px;font:600 12px/1.4 var(--sans);letter-spacing:.12em;color:var(--muted)}
  .page-intro h1{margin:0 0 12px;font:600 36px/1.3 var(--serif);letter-spacing:-.01em}
  .page-intro .lead{max-width:720px;margin:0;color:var(--text);font-size:15px;line-height:1.85}
  .page-intro .intro-note{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:14px;color:var(--muted);font-size:12px}
  .page-intro .intro-note b{color:var(--ink);font-weight:600}
  .catalog{padding:24px 0 72px}
  .catalog-toolbar{display:grid;grid-template-columns:minmax(240px,1fr) 180px 180px;gap:12px;align-items:end}
  .filter-search{display:flex;align-items:center;gap:10px;height:46px;border:1px solid var(--sand);border-radius:4px;background:var(--surface);padding:0 12px}
  .filter-search:focus-within{border-color:var(--indigo);box-shadow:0 0 0 3px rgba(31,58,95,.1)}
  .filter-search .icon{width:18px;height:18px;color:var(--muted);flex:none}
  .filter-search input{flex:1;min-width:0;border:0;outline:none;background:transparent;font:400 14px/1.4 var(--sans);color:var(--ink)}
  .filter-search input::placeholder{color:#8A93A0}
  .filter-select label{display:block;margin-bottom:5px;font:600 11px/1.4 var(--sans);color:var(--muted)}
  .filter-select select{width:100%;height:46px;border:1px solid var(--sand);border-radius:4px;background:var(--surface);color:var(--ink);font:400 14px/1.4 var(--sans);padding:0 10px}
  .status-tabs{display:flex;gap:2px;margin:20px 0 0;border-bottom:1px solid var(--sand);overflow-x:auto;scrollbar-width:none}
  .status-tabs::-webkit-scrollbar{display:none}
  .status-tab{appearance:none;background:transparent;border:0;border-bottom:2px solid transparent;padding:0 14px;height:44px;font:600 13px/1 var(--sans);color:var(--muted);cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:6px}
  .status-tab:hover{color:var(--ink)}
  .status-tab[aria-pressed="true"]{color:var(--indigo);border-bottom-color:var(--indigo)}
  .status-tab .count{font-size:11px;font-weight:400;color:var(--muted)}
  .catalog-meta{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0 10px;color:var(--muted);font-size:12px}
  .catalog-meta b{color:var(--ink);font-size:14px}
  .catalog-table{width:100%;border-collapse:collapse;font-size:14px;line-height:1.6}
  .catalog-table caption{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
  .catalog-table th{padding:10px;border-bottom:1px solid var(--sand);background:var(--thead);font:600 11px/1.4 var(--sans);color:var(--muted);text-align:left;white-space:nowrap}
  .catalog-table td{padding:14px 10px;border-bottom:1px solid var(--rule);vertical-align:top}
  .catalog-table tr:hover td{background:#F8F7F2}
  .c-name{width:38%}
  .c-title{font:600 16px/1.5 var(--sans);color:var(--ink);text-decoration:none}
  .c-title:hover{text-decoration:underline;text-underline-offset:3px}
  .c-alias{display:block;margin-top:2px;color:var(--muted);font-size:12px}
  .c-tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:7px}
  .c-tag{display:inline-flex;align-items:center;height:22px;padding:0 7px;border:1px solid var(--rule);border-radius:3px;background:var(--paper);color:var(--text);font:400 11px/1 var(--sans)}
  .c-date b,.c-deadline b,.c-fee b,.c-pass b{display:block;color:var(--ink);font:600 14px/1.5 var(--sans);white-space:nowrap}
  .c-date small,.c-deadline small,.c-fee small,.c-pass small{display:block;margin-top:2px;color:var(--muted);font-size:11px;line-height:1.5}
  .c-pass b{font-size:15px}
  .c-status{width:92px;text-align:right}
  .status{display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:3px;font:600 11px/1 var(--sans);white-space:nowrap}
  .status.is-warn{background:var(--vermilion-soft);color:var(--vermilion)}
  .status.is-upcoming{background:var(--indigo-soft);color:var(--indigo)}
  .status.is-open{background:var(--moss-soft);color:var(--moss)}
  .status.is-muted{background:#EFECE4;color:var(--muted)}
  .status.is-closed{background:#EFECE4;color:#6B7280}
  .status.is-unknown{background:#F4F1EA;color:var(--muted)}
  .c-mobile{display:none}
  .catalog-note{margin:16px 0 0;padding-top:14px;border-top:1px solid var(--rule);color:var(--muted);font-size:12px;line-height:1.7}
  .catalog-empty{padding:44px 0;text-align:center;color:var(--muted);font-size:14px}
  @media (max-width:1023px){
    .catalog-toolbar{grid-template-columns:1fr 1fr}.catalog-toolbar .filter-search{grid-column:1/-1}
    .catalog-table th,.catalog-table td{padding-left:7px;padding-right:7px}.c-name{width:34%}
    .c-date b,.c-deadline b,.c-fee b,.c-pass b{font-size:13px}.c-status{width:78px}
  }
  @media (max-width:767px){
    .page-intro{padding:24px 0 20px}.page-intro h1{font-size:28px}.page-intro .lead{font-size:14px}
    .catalog{padding:18px 0 48px}.catalog-toolbar{grid-template-columns:1fr 1fr;gap:8px}
    .filter-search{height:44px}.filter-select select{height:42px}.status-tabs{margin-top:14px}
    .status-tab{height:42px;padding:0 11px;font-size:12px}
    .catalog-table,.catalog-table tbody{display:block}.catalog-table thead{display:none}
    .catalog-table tr{display:block;position:relative;padding:14px 0;border-bottom:1px solid var(--rule)}
    .catalog-table td{display:block;padding:0;border:0}.catalog-table tr:hover td{background:transparent}
    .c-name{width:auto;padding-right:72px}.c-title{font-size:16px}
    .catalog-table td.c-date,.catalog-table td.c-deadline,.catalog-table td.c-fee,.catalog-table td.c-pass{display:none}
    .c-status{position:absolute;top:14px;right:0;width:auto;text-align:right}
    .c-mobile{display:grid;grid-template-columns:1fr 1fr;gap:3px 10px;margin-top:8px;color:var(--muted);font-size:12px;line-height:1.6}
    .c-mobile b{display:inline-block;min-width:3.2em;margin-right:4px;color:var(--ink);font-weight:600}
    .c-date b{display:inline;font-size:13px}.c-date small{display:inline;margin-left:6px;font-size:11px}
    .c-tags{margin-top:5px}.c-tag{height:21px;font-size:11px}.catalog-empty{padding:32px 0}
  }
  @media (max-width:340px){
    .c-name{padding-right:62px}.c-title{font-size:15px;line-height:1.45}
    .c-status{font-size:12px;padding:2px 6px}
  }
"""

CATALOG_MAIN = """
<main id="main">
  <section class="page-intro"><div class="container">
    <nav class="breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span aria-current="page">資格を探す</span></nav>
    <p class="eyebrow">公式情報を資格別に整理</p><h1>資格を探す</h1>
    <p class="lead">試験日・申込締切・受験料・合格率を、公式確認済みの情報だけで横断できます。未確認の項目は推測で埋めず、そのまま表示します。</p>
    <div class="intro-note"><span><b>22</b>資格</span><span><b>9</b>分野</span><span>最終確認 <b>2026年12月4日</b></span><span>公式ソースは各詳細ページに掲載</span></div>
  </div></section>
  <section class="catalog" aria-labelledby="catalog-title"><div class="container">
    <h2 id="catalog-title" class="sr-only">資格一覧</h2>
    <div class="catalog-toolbar">
      <div class="filter-search"><svg class="icon" aria-hidden="true"><use href="#i-search"/></svg><input id="catalogSearch" type="search" placeholder="資格名・略称で検索（例：宅建、ITパス、簿記）" aria-label="資格名・略称で検索"></div>
      <div class="filter-select"><label for="catalogCategory">分野</label><select id="catalogCategory"><option value="all">すべての分野</option><option value="法律">法律</option><option value="IT">IT</option><option value="会計">会計</option><option value="金融">金融</option><option value="不動産">不動産</option><option value="介護・福祉">介護・福祉</option><option value="ビジネス">ビジネス</option><option value="建設">建設</option><option value="危険物">危険物</option></select></div>
      <div class="filter-select"><label for="catalogSort">並び順</label><select id="catalogSort"><option value="default">おすすめ順（次回日程）</option><option value="name">資格名順</option><option value="fee">受験料が安い順</option></select></div>
    </div>
    <div class="status-tabs" role="group" aria-label="受付状況で絞り込む">
      <button class="status-tab" data-status="all" aria-pressed="true">すべて<span class="count">22</span></button>
      <button class="status-tab" data-status="upcoming" aria-pressed="false">これから<span class="count">9</span></button>
      <button class="status-tab" data-status="anytime" aria-pressed="false">随時<span class="count">3</span></button>
      <button class="status-tab" data-status="unknown" aria-pressed="false">未発表<span class="count">2</span></button>
      <button class="status-tab" data-status="closed" aria-pressed="false">終了<span class="count">8</span></button>
    </div>
    <div class="catalog-meta"><span><b id="catalogCount">22</b> 件を表示</span><span>「未確認」は公式情報が未取得の項目です</span></div>
    <table class="catalog-table">
      <caption>資格・試験日・申込締切・受験料・合格率・受付状況の一覧</caption>
      <thead><tr><th scope="col">資格</th><th scope="col">試験日</th><th scope="col">申込締切</th><th scope="col">受験料</th><th scope="col">合格率</th><th scope="col">状態</th></tr></thead>
      <tbody id="catalogBody">__ROWS__</tbody>
    </table>
    <p class="catalog-empty" id="catalogEmpty" hidden>条件に一致する資格がありません。検索語や絞り込みを変えてください。</p>
    <p class="catalog-note">「試験日」は次回または直近の公式日程です。資格・級・実施方式によって異なり、申込締切が過ぎている場合は「終了」と表示します。合格率は公式発表の年度・級が異なる場合があります。</p>
  </div></section>
</main>
"""

CATALOG_JS = """
<script>
(function(){
  var rows=[].slice.call(document.querySelectorAll('.catalog-row'));
  var search=document.getElementById('catalogSearch'), category=document.getElementById('catalogCategory'), sort=document.getElementById('catalogSort');
  var tabs=[].slice.call(document.querySelectorAll('.status-tab')), count=document.getElementById('catalogCount'), empty=document.getElementById('catalogEmpty'), status='all';
  function apply(){
    var term=search.value.trim().toLowerCase(), visible=0;
    rows.forEach(function(row){
      var ok=(!term||row.dataset.search.indexOf(term)!==-1)&&(status==='all'||row.dataset.status===status)&&(category.value==='all'||row.dataset.category===category.value);
      row.hidden=!ok; if(ok)visible++;
    });
    count.textContent=visible; empty.hidden=visible!==0;
    tabs.forEach(function(t){t.setAttribute('aria-pressed',String(t.dataset.status===status));});
  }
  tabs.forEach(function(t){t.addEventListener('click',function(){status=t.dataset.status;apply();});});
  search.addEventListener('input',apply); category.addEventListener('change',apply);
  sort.addEventListener('change',function(){
    var body=document.getElementById('catalogBody'), list=rows.slice();
    if(sort.value==='name'){list.sort(function(a,b){return a.dataset.name.localeCompare(b.dataset.name,'ja');});}
    else if(sort.value==='fee'){list.sort(function(a,b){return Number(a.dataset.fee)-Number(b.dataset.fee);});}
    else{list.sort(function(a,b){return Number(a.dataset.default)-Number(b.dataset.default);});}
    list.forEach(function(r){body.appendChild(r);});
  });
  apply();
}());
</script>
"""


def schedule_blocks() -> tuple[str, dict[str, int]]:
    events = json.loads((DATA / "schedule.json").read_text(encoding="utf-8"))
    groups: dict[str, list[str]] = {}
    counts = {"all": 0, "exam": 0, "deadline": 0, "announce": 0, "period": 0}
    classes = {"試験": "exam", "締切": "deadline", "発表": "announce", "試験期間": "period"}
    for e in events:
        iso = e["date"]
        dt = d(iso)
        diff = (dt - BASE).days
        days = "終了" if diff < 0 else ("今日" if diff == 0 else f"あと{diff}日")
        cls = classes[e["type"]]
        dims = " / ".join([x for x in e["dims"] if x])
        meta = " ／ ".join([x for x in [dims, e["value"] if e["value"] != e["dateText"] else ""] if x])
        search = " ".join([e["name"], dims]).lower()
        groups.setdefault(dt.strftime("%Y-%m"), []).append(f"""
        <li class="event is-{cls}" data-type="{cls}" data-name="{esc(e['name'])}" data-search="{esc(search)}" data-date="{iso}">
          <time datetime="{iso}" class="event-date"><b>{dt.strftime('%m.%d')}</b><small>{weekday(iso)}</small></time>
          <span class="event-type">{esc(e['type'])}</span>
          <div class="event-main"><a href="{esc(e['href'])}">{esc(e['name'])}</a>{f'<p>{esc(meta)}</p>' if meta else ''}</div>
          <span class="event-days">{days}</span>
          <a class="event-ics" href="/ics/{esc(e['name'])}-{iso}.ics" aria-label="{esc(e['name'])}の予定をICSで追加"><svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg></a>
        </li>""")
        counts["all"] += 1
        counts[cls] += 1
    blocks = []
    for month in sorted(groups):
        y, m = month.split("-")
        label = f"{y}年{int(m)}月"
        blocks.append(f"""
        <section class="month-group" data-month="{month}" aria-labelledby="month-{month}">
          <div class="month-head"><h2 id="month-{month}">{label}</h2><span class="month-count">{len(groups[month])}件</span><a class="month-ics" href="/ics/{month}.ics" aria-label="{label}のICSを追加"><svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg>ICS</a></div>
          <ol class="event-list">{''.join(groups[month])}</ol>
        </section>""")
    return "".join(blocks), counts


SCHEDULE_BLOCKS, SCHEDULE_COUNTS = schedule_blocks()

SCHEDULE_CSS = """
  .page-intro{padding:36px 0 26px;border-bottom:1px solid var(--rule)}
  .page-intro .breadcrumb{display:flex;align-items:center;gap:8px;margin-bottom:20px}
  .page-intro .eyebrow{margin:0 0 8px;font:600 12px/1.4 var(--sans);letter-spacing:.12em;color:var(--muted)}
  .page-intro h1{margin:0 0 12px;font:600 36px/1.3 var(--serif);letter-spacing:-.01em}
  .page-intro .lead{max-width:720px;margin:0;color:var(--text);font-size:15px;line-height:1.85}
  .page-intro .intro-note{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:14px;color:var(--muted);font-size:12px}
  .page-intro .intro-note b{color:var(--ink);font-weight:600}
  .filter-search{display:flex;align-items:center;gap:10px;height:46px;border:1px solid var(--sand);border-radius:4px;background:var(--surface);padding:0 12px}
  .filter-search:focus-within{border-color:var(--indigo);box-shadow:0 0 0 3px rgba(31,58,95,.1)}
  .filter-search .icon{width:18px;height:18px;color:var(--muted);flex:none}
  .filter-search input{flex:1;min-width:0;border:0;outline:none;background:transparent;font:400 14px/1.4 var(--sans);color:var(--ink)}
  .filter-search input::placeholder{color:#8A93A0}
  .filter-select label{display:block;margin-bottom:5px;font:600 11px/1.4 var(--sans);color:var(--muted)}
  .filter-select select{width:100%;height:46px;border:1px solid var(--sand);border-radius:4px;background:var(--surface);color:var(--ink);font:400 14px/1.4 var(--sans);padding:0 10px}
  .schedule-page{padding:20px 0 72px}
  .schedule-toolbar{display:grid;grid-template-columns:minmax(0,1fr) 200px;gap:12px;align-items:end;padding:20px 0 0}
  .schedule-toolbar .filter-search{height:46px;width:100%}
  .type-tabs{display:flex;gap:2px;margin:16px 0 0;border-bottom:1px solid var(--sand);overflow-x:auto;scrollbar-width:none}
  .type-tabs::-webkit-scrollbar{display:none}
  .type-tab{appearance:none;background:transparent;border:0;border-bottom:2px solid transparent;padding:0 14px;height:44px;font:600 13px/1 var(--sans);color:var(--muted);cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:6px}
  .type-tab:hover{color:var(--ink)}.type-tab[aria-pressed="true"]{color:var(--indigo);border-bottom-color:var(--indigo)}
  .type-tab .count{font-size:11px;font-weight:400;color:var(--muted)}
  .schedule-meta{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:14px 0 4px;color:var(--muted);font-size:12px}
  .schedule-meta b{color:var(--ink);font-size:14px}
  .today-line{display:flex;align-items:center;gap:10px;margin:14px 0 4px;color:var(--muted);font-size:12px}
  .today-line b{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:3px;background:var(--indigo);color:#fff;font:600 11px/1 var(--sans)}
  .today-line::after{content:"";flex:1;height:1px;background:var(--rule)}
  .month-group{margin-top:20px}
  .month-head{display:flex;align-items:center;gap:10px;padding:10px 0 8px;border-bottom:2px solid var(--ink);background:var(--paper);position:sticky;top:64px;z-index:3}
  .month-head h2{margin:0;font:600 19px/1.3 var(--serif)}
  .month-count{color:var(--muted);font-size:12px}
  .month-ics{margin-left:auto;display:inline-flex;align-items:center;gap:4px;color:var(--indigo);font-size:12px;text-decoration:none;min-height:32px}
  .month-ics .icon{width:16px;height:16px}
  .event-list{list-style:none;margin:0;padding:0}
  .event{display:grid;grid-template-columns:64px 62px minmax(0,1fr) auto 40px;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--rule)}
  .event.is-deadline{background:var(--vermilion-soft);margin:0 -10px;padding-left:10px;padding-right:10px}
  .event-date{display:flex;align-items:baseline;gap:4px;white-space:nowrap}
  .event-date b{font:600 18px/1.2 var(--sans);letter-spacing:.01em}.event-date small{color:var(--muted);font-size:12px}
  .event-type{display:inline-flex;align-items:center;justify-content:center;height:24px;border-radius:3px;font:600 11px/1 var(--sans);background:var(--indigo-soft);color:var(--indigo);white-space:nowrap}
  .event.is-deadline .event-type{background:var(--vermilion-soft);color:var(--vermilion);border:1px solid #E9C9C3}
  .event.is-announce .event-type{background:var(--moss-soft);color:var(--moss)}
  .event.is-period .event-type{background:#F3EFE5;color:#6B5327}
  .event-main{min-width:0}.event-main a{font:600 15px/1.5 var(--sans);color:var(--ink);text-decoration:none}
  .event-main a:hover{text-decoration:underline;text-underline-offset:3px}
  .event-main p{margin:2px 0 0;color:var(--muted);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
  .event-days{color:var(--muted);font-size:12px;white-space:nowrap}.event.is-deadline .event-days{color:var(--vermilion);font-weight:600}
  .event-ics{display:flex;align-items:center;justify-content:center;width:36px;height:36px;border:1px solid var(--sand);border-radius:4px;color:var(--indigo);background:var(--surface)}
  .event-ics:hover{border-color:var(--indigo)}.event-ics .icon{width:17px;height:17px}
  .schedule-empty{padding:44px 0;text-align:center;color:var(--muted);font-size:14px}
  .schedule-note{margin:16px 0 0;padding-top:14px;border-top:1px solid var(--rule);color:var(--muted);font-size:12px;line-height:1.7}
  @media (max-width:1023px){.schedule-toolbar{grid-template-columns:minmax(0,1fr) 180px}.event{grid-template-columns:58px 58px minmax(0,1fr) auto 36px;gap:9px}.event-date b{font-size:17px}}
  @media (max-width:767px){
    .page-intro{padding:24px 0 20px}.page-intro h1{font-size:28px}.page-intro .lead{font-size:14px}
    .schedule-page{padding:14px 0 48px}.schedule-toolbar{grid-template-columns:1fr;gap:8px}.schedule-toolbar .filter-search{grid-column:1;height:44px;width:100%}.filter-select select{height:42px}
    .type-tabs{margin-top:12px}.type-tab{height:42px;padding:0 11px;font-size:12px}.schedule-meta{padding:10px 0 2px}
    .today-line{margin:10px 0 2px}.month-group{margin-top:14px}.month-head{top:56px;padding:8px 0 6px}.month-head h2{font-size:17px}
    .event{grid-template-columns:52px minmax(0,1fr) auto;grid-template-areas:"date type days" "date main ics";gap:2px 10px;padding:11px 0}
    .event.is-deadline{margin:0 -8px;padding-left:8px;padding-right:8px}
    .event-date{grid-area:date;align-self:start;padding-top:2px}.event-date b{font-size:16px}
    .event-type{grid-area:type;justify-self:start}.event-main{grid-area:main;padding-right:2px}.event-main a{font-size:15px}
    .event-days{grid-area:days;align-self:start;padding-top:3px}.event-ics{grid-area:ics;align-self:end;justify-self:end;width:32px;height:32px;margin-top:0}.event-ics .icon{width:15px;height:15px}
  }
"""

SCHEDULE_MAIN = f"""
<main id="main">
  <section class="page-intro"><div class="container">
    <nav class="breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span aria-current="page">試験日程</span></nav>
    <p class="eyebrow">申込締切・試験日・合格発表</p><h1>試験日程</h1>
    <p class="lead">公式確認済みの申込期間・試験日・合格発表を、月ごとの行で確認できます。表示は2026年12月4日時点の公式情報です。</p>
    <div class="intro-note"><span><b>{SCHEDULE_COUNTS['all']}</b>件の日程</span><span>2026年12月〜2027年3月</span><span>公式ソースは各行から確認</span></div>
  </div></section>
  <section class="schedule-page" aria-labelledby="schedule-title"><div class="container">
    <h2 id="schedule-title" class="sr-only">日程一覧</h2>
    <div class="schedule-toolbar">
      <div class="filter-search"><svg class="icon" aria-hidden="true"><use href="#i-search"/></svg><input id="scheduleSearch" type="search" placeholder="資格名で検索（例：FP、秘書、保育）" aria-label="資格名で日程を検索"></div>
      <div class="filter-select"><label for="schedulePeriod">期間</label><select id="schedulePeriod"><option value="30">今後30日</option><option value="60">今後60日</option><option value="90" selected>今後90日</option><option value="all">すべて</option></select></div>
    </div>
    <div class="type-tabs" role="group" aria-label="日程の種類で絞り込む">
      <button class="type-tab" data-type="all" aria-pressed="true">すべて<span class="count">{SCHEDULE_COUNTS['all']}</span></button>
      <button class="type-tab" data-type="exam" aria-pressed="false">試験<span class="count">{SCHEDULE_COUNTS['exam']}</span></button>
      <button class="type-tab" data-type="deadline" aria-pressed="false">締切<span class="count">{SCHEDULE_COUNTS['deadline']}</span></button>
      <button class="type-tab" data-type="announce" aria-pressed="false">発表<span class="count">{SCHEDULE_COUNTS['announce']}</span></button>
      <button class="type-tab" data-type="period" aria-pressed="false">試験期間<span class="count">{SCHEDULE_COUNTS['period']}</span></button>
    </div>
    <div class="schedule-meta"><span><b id="scheduleCount">{SCHEDULE_COUNTS['all']}</b> 件を表示</span><span>日付は西暦・日本時間</span></div>
    <p class="today-line"><b>今日</b> 2026年12月4日（金）以降の公式日程</p>
    <div id="scheduleList">{SCHEDULE_BLOCKS}</div>
    <p class="schedule-empty" id="scheduleEmpty" hidden>条件に一致する日程がありません。検索語や期間を変えてください。</p>
    <p class="schedule-note">日程は公式発表時点のものです。資格・級・実施方式によって日にちが異なる場合があります。申込締切が過ぎている場合は、公式サイトで次回日程をご確認ください。</p>
  </div></section>
</main>
"""

SCHEDULE_JS = """
<script>
(function(){
  var items=[].slice.call(document.querySelectorAll('.event')), groups=[].slice.call(document.querySelectorAll('.month-group'));
  var search=document.getElementById('scheduleSearch'), period=document.getElementById('schedulePeriod');
  var tabs=[].slice.call(document.querySelectorAll('.type-tab')), count=document.getElementById('scheduleCount'), empty=document.getElementById('scheduleEmpty'), type='all';
  var base=new Date('2026-12-04T00:00:00+09:00');
  function apply(){
    var term=search.value.trim().toLowerCase(), days=period.value==='all'?Infinity:Number(period.value), visible=0;
    items.forEach(function(item){
      var diff=Math.floor((new Date(item.dataset.date+'T00:00:00+09:00')-base)/86400000);
      var ok=(!term||item.dataset.search.indexOf(term)!==-1)&&(type==='all'||item.dataset.type===type)&&(days===Infinity||(diff>=0&&diff<=days));
      item.hidden=!ok; if(ok)visible++;
    });
    groups.forEach(function(group){
      var shown=group.querySelectorAll('.event:not([hidden])').length;
      group.hidden=shown===0;
      var badge=group.querySelector('.month-count'); if(badge)badge.textContent=shown+'件';
    });
    count.textContent=visible; empty.hidden=visible!==0;
    tabs.forEach(function(t){t.setAttribute('aria-pressed',String(t.dataset.type===type));});
  }
  tabs.forEach(function(t){t.addEventListener('click',function(){type=t.dataset.type;apply();});});
  search.addEventListener('input',apply); period.addEventListener('change',apply); apply();
}());
</script>
"""


def build(name: str, title: str, desc: str, main: str, css: str, js: str, current: str) -> None:
    page = TEMPLATE.read_text(encoding="utf-8")
    start, end = page.index("<!--"), page.index("-->") + 3
    page = page[:start] + f"""<!--
  ============================================================================
  シカクチェック v2「藍と罫線」— {name}
  作成: 2026-12-04 / 対象: 1440×900・390×844・320×844
  共用: 令牌・header・footer・cookie・mobile menu 与 home.html 相同
  边界: 独立原型，不修改生产代码
  ============================================================================
-->""" + page[end:]
    page = page.replace("<title>シカクチェック｜資格試験の日程・受験料を、合格率まで。</title>", f"<title>{title}</title>", 1)
    home_desc = '<meta name="description" content="資格試験の日程・受験料・合格率を、公式情報をもとに整理した非公式の参考情報サイトです。">'
    if home_desc in page:
        page = page.replace(home_desc, '<meta name="description" content="' + esc(desc) + '">', 1)
    else:
        page = page.replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
                            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="description" content="' + esc(desc) + '">', 1)
    page = page.replace('<a href="/shikaku/" aria-current="page">資格を探す</a>', '<a href="/shikaku/">資格を探す</a>', 1)
    page = page.replace('<a href="/schedule/" aria-current="page">試験日程</a>', '<a href="/schedule/">試験日程</a>', 1)
    page = page.replace('<a href="/shikaku/" aria-current="page">', '<a href="/shikaku/">', 1)
    page = page.replace('<a href="/schedule/" aria-current="page">', '<a href="/schedule/">', 1)
    if current == "shikaku":
        page = page.replace('<a href="/shikaku/">資格を探す</a>', '<a href="/shikaku/" aria-current="page">資格を探す</a>', 1)
        page = page.replace('<a href="/shikaku/"><svg class="icon" aria-hidden="true"><use href="#i-search"/></svg>探す</a>',
                            '<a href="/shikaku/" aria-current="page"><svg class="icon" aria-hidden="true"><use href="#i-search"/></svg>探す</a>', 1)
    else:
        page = page.replace('<a href="/schedule/">試験日程</a>', '<a href="/schedule/" aria-current="page">試験日程</a>', 1)
        page = page.replace('<a href="/schedule/"><svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg>日程</a>',
                            '<a href="/schedule/" aria-current="page"><svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg>日程</a>', 1)
    left, rest = page.split('<main id="main">', 1)
    _, right = rest.split('</main>', 1)
    page = left + main + right
    page = page.replace('</style>', css + '\n</style>', 1)
    last = page.rfind('</script>') + len('</script>')
    page = page[:last] + js + page[last:]
    (OUT / f"{name}.html").write_text(page, encoding="utf-8")
    print("wrote", OUT / f"{name}.html", len(page))


if __name__ == "__main__":
    build("shikaku", "資格を探す｜試験日程・受験料・合格率｜シカクチェック",
          "資格試験の次回日程・申込締切・受験料・合格率を一覧で確認できます。公式確認済みの情報だけを掲載し、未確認は推測しません。",
          CATALOG_MAIN.replace("__ROWS__", catalog_rows()), CATALOG_CSS, CATALOG_JS, "shikaku")
    build("schedule", "試験日程｜申込締切・試験日・合格発表｜シカクチェック",
          "資格試験の申込締切・試験日・合格発表を月ごとに確認できます。2026年12月4日時点の公式確認済み日程です。",
          SCHEDULE_MAIN, SCHEDULE_CSS, SCHEDULE_JS, "schedule")
