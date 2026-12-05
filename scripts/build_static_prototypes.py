#!/usr/bin/env python3
"""Build guide / updates / about static content prototypes from the shared shell."""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_p3_prototypes as p3  # noqa: E402

OUT = p3.OUT
TEMPLATE = p3.TEMPLATE
DATA = json.loads((p3.DATA / "static.json").read_text(encoding="utf-8"))
CATALOG = json.loads((p3.DATA / "catalog.json").read_text(encoding="utf-8"))
CATALOG_HREF = {q["name"]: q["href"] for q in CATALOG}
QUALS = p3.QUALS
esc = p3.esc


def build_page(name: str, title: str, desc: str, main: str, css: str, js: str = "", current: str = "") -> None:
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
    page = re.sub(r'\s+aria-current="page"', "", page)
    if current == "guide":
        page = page.replace('<a href="/guide/">資格試験ガイド</a>', '<a href="/guide/" aria-current="page">資格試験ガイド</a>')
    elif current == "updates":
        page = page.replace('<a href="/updates/">更新情報</a>', '<a href="/updates/" aria-current="page">更新情報</a>', 1)
        page = page.replace('<a href="/updates/"><svg class="icon" aria-hidden="true"><use href="#i-update"/></svg>更新</a>',
                            '<a href="/updates/" aria-current="page"><svg class="icon" aria-hidden="true"><use href="#i-update"/></svg>更新</a>', 1)
    elif current == "about":
        page = page.replace('<a href="/about/sources/">情報源について</a>', '<a href="/about/sources/" aria-current="page">情報源について</a>', 1)
    left, rest = page.split('<main id="main">', 1)
    _, right = rest.split('</main>', 1)
    page = left + main + right
    page = page.replace('</style>', p3.INTRO_CSS + css + '\n</style>', 1)
    last = page.rfind('</script>') + len('</script>')
    page = page[:last] + js + page[last:]
    (OUT / f"{name}.html").write_text(page, encoding="utf-8")
    print("wrote", OUT / f"{name}.html", len(page))


GUIDE_CSS = """
  .static-band{background:var(--indigo-soft);border-top:1px solid var(--rule);border-bottom:1px solid var(--rule)}
  .static-band-inner{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;padding:14px 0}
  .principle{display:flex;gap:10px;align-items:flex-start}
  .principle b{display:block;font-size:13px;color:var(--ink)}
  .principle span{display:block;color:var(--muted);font-size:12px;line-height:1.6;margin-top:2px}
  .principle .num{font:600 12px/1.6 var(--sans);color:var(--indigo);min-width:20px}
  .content-section{padding:48px 0 0}
  .content-section.first{padding-top:32px}
  .content-section.last{padding-bottom:64px}
  .section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;border-bottom:1px solid var(--rule);padding-bottom:10px;margin-bottom:20px}
  .section-head h2{margin:0;font:600 22px/1.4 var(--serif)}
  .section-head .note{color:var(--muted);font-size:12px}
  .guide-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  .guide-card{background:var(--surface);border:1px solid var(--rule);border-radius:5px;padding:20px;display:flex;flex-direction:column;min-height:228px}
  .guide-card .cat{font:600 12px/1.4 var(--sans);color:var(--indigo);letter-spacing:.04em}
  .guide-card h3{margin:7px 0 8px;font:600 18px/1.5 var(--serif)}
  .guide-card h3 a{color:var(--ink);text-decoration:none}
  .guide-card h3 a:hover{text-decoration:underline;text-underline-offset:3px}
  .guide-card p{margin:0;color:var(--text);font-size:13px;line-height:1.8;flex:1}
  .guide-meta{list-style:none;margin:12px 0 0;padding:0;display: flex;flex-direction:column;gap:3px;color:var(--muted);font-size:12px}
  .guide-meta span{color:var(--ink);font-weight:600}
  .guide-card .card-link{margin-top:14px;font:600 13px/1.4 var(--sans);color:var(--indigo);text-decoration:none;display:inline-flex;gap:6px;align-items:center}
  .guide-card .card-link:hover{text-decoration:underline;text-underline-offset:3px}
  .related-links{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
  .related-links a{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;background:var(--surface);border:1px solid var(--rule);border-radius:4px;color:var(--ink);text-decoration:none;font-size:13px}
  .related-links a:hover{border-color:var(--indigo)}
  .qual-chips{display:flex;flex-wrap:wrap;gap:8px}
  .qual-chips a{display:inline-flex;align-items:center;gap:6px;padding:9px 12px;background:var(--surface);border:1px solid var(--rule);border-radius:3px;color:var(--ink);text-decoration:none;font-size:12.5px}
  .qual-chips a:hover{border-color:var(--indigo);color:var(--indigo)}
  @media (max-width:767px){
    .static-band-inner{grid-template-columns:1fr;gap:10px;padding:12px 0}
    .content-section{padding:32px 0 0}.content-section.last{padding-bottom:40px}
    .guide-grid{grid-template-columns:1fr}.guide-card{min-height:0;padding:16px}
    .related-links{grid-template-columns:1fr 1fr}.qual-chips a{font-size:12px;padding:8px 10px}
    .section-head h2{font-size:19px}
  }
"""

GUIDE_JS = ""


def render_guide() -> str:
    cards = []
    for g in DATA["guide"]:
        metas = []
        for m in g["meta"]:
            if "：" in m:
                k, v = m.split("：", 1)
                metas.append(f"<li>{esc(k)}：<span>{esc(v)}</span></li>")
            else:
                k, _, v = m.partition(" ")
                metas.append(f"<li>{esc(k)} <span>{esc(v)}</span></li>")
        cards.append(f"""
        <article class="guide-card">
          <p class="cat">{esc(g['cat'])}</p>
          <h3><a href="{esc(g['href'])}">{esc(g['title'])}</a></h3>
          <p>{esc(g['desc'])}</p>
          <ul class="guide-meta">{''.join(metas)}</ul>
          <a class="card-link" href="{esc(g['href'])}">ガイドを読む <span aria-hidden="true">→</span></a>
        </article>""")
    related = []
    for q in QUALS[:6]:
        related.append(f'<a href="{esc(CATALOG_HREF.get(q["name"], "/shikaku/"))}">{esc(q["name"])} <span aria-hidden="true">→</span></a>')
    return f"""
    <div class="page-intro">
      <div class="container">
        <nav class="breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span aria-hidden="true">›</span><span>ガイド</span></nav>
        <p class="eyebrow">受験準備とデータの見方</p>
        <h1>資格試験ガイド</h1>
        <p class="lead">資格試験の情報を確認し、申込みや学習の計画を立てるための基本的な考え方を整理します。日付・費用・制度は、各資格の公式情報ページで確認してください。</p>
        <div class="intro-meta"><span><b>4</b>本のガイド</span><span>読了目安 <b>1分</b></span><span>最終更新 <b>2026年12月4日</b></span></div>
      </div>
    </div>
    <div class="static-band"><div class="container"><div class="static-band-inner">
      <div class="principle"><span class="num">01</span><div><b>年度をそろえる</b><span>前年度の値を今年度に流用しない。</span></div></div>
      <div class="principle"><span class="num">02</span><div><b>出典をたどる</b><span>公式ページのURLと確認日を残す。</span></div></div>
      <div class="principle"><span class="num">03</span><div><b>更新日を見る</b><span>いつ時点の情報かを先に確認する。</span></div></div>
    </div></div></div>
    <section class="content-section first"><div class="container">
      <div class="section-head"><h2>確認のための基礎知識</h2><span class="note">4本</span></div>
      <div class="guide-grid">{''.join(cards)}</div>
    </div></section>
    <section class="content-section"><div class="container">
      <div class="section-head"><h2>関連する資格</h2><a class="note" href="/shikaku/">資格一覧（22資格）→</a></div>
      <div class="qual-chips">{''.join(related)}</div>
    </div></section>
    <section class="content-section last"><div class="container">
      <div class="section-head"><h2>関連ページ</h2></div>
      <div class="related-links">
        <a href="/compare/">資格比較 <span aria-hidden="true">→</span></a>
        <a href="/pass-rate/">合格率データ <span aria-hidden="true">→</span></a>
        <a href="/schedule/">試験日程 <span aria-hidden="true">→</span></a>
        <a href="/updates/">更新情報 <span aria-hidden="true">→</span></a>
      </div>
    </div></section>
    """


UPDATES_CSS = """
  .updates-toolbar{background:var(--surface);border:1px solid var(--rule);border-radius:5px;padding:18px 20px;margin-top:24px}
  .updates-toolbar .row{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap}
  .updates-search{display:flex;align-items:center;gap:10px;height:44px;flex:1;min-width:220px;padding:0 12px;background:var(--surface);border:1px solid var(--sand);border-radius:4px}
  .updates-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:400 14px/1.5 var(--sans);color:var(--ink)}
  .updates-search .icon{width:16px;height:16px;color:var(--muted);flex:none}
  .update-tabs{display:flex;gap:2px;flex-wrap:wrap;border-bottom:1px solid var(--rule);margin-top:16px}
  .update-tab{appearance:none;background:transparent;border:0;border-bottom:2px solid transparent;padding:11px 12px;color:var(--muted);font:600 13px/1.2 var(--sans);cursor:pointer}
  .update-tab[aria-selected="true"]{color:var(--indigo);border-bottom-color:var(--indigo)}
  .update-tab .n{color:var(--muted);font-weight:400;font-size:12px;margin-left:3px}
  .update-count{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:20px 0 10px;color:var(--muted);font-size:12px}
  .update-count b{color:var(--ink);font-size:14px}
  .updates-list{border-top:1px solid var(--rule)}
  .update-item{display:grid;grid-template-columns:150px minmax(0,1fr) 110px;gap:16px;padding:16px 0;border-bottom:1px solid var(--rule)}
  .update-cat{font:600 12px/1.5 var(--sans);color:var(--indigo)}
  .update-main h2{margin:0 0 5px;font:600 16px/1.5 var(--serif)}
  .update-main h2 a{color:var(--ink);text-decoration:none}
  .update-main h2 a:hover{text-decoration:underline;text-underline-offset:3px}
  .update-summary{margin:0;color:var(--text);font-size:12.5px;line-height:1.7}
  .update-summary .label{color:var(--muted);margin-right:6px}
  .update-summary .arrow{color:var(--muted);margin:0 4px}
  .update-side{text-align:right;color:var(--muted);font-size:12px}
  .update-side b{display:block;color:var(--ink);font-size:12px;margin-bottom:2px}
  .update-detail{margin-top:8px}
  .update-detail summary{cursor:pointer;color:var(--indigo);font:600 12px/1.4 var(--sans);padding:4px 0;list-style:none}
  .update-detail summary::-webkit-details-marker{display:none}
  .update-detail summary::before{content:"＋";margin-right:5px}
  .update-detail[open] summary::before{content:"−"}
  .update-detail table{width:100%;border-collapse:collapse;margin-top:8px;background:var(--surface);border:1px solid var(--rule)}
  .update-detail th,.update-detail td{border-bottom:1px solid var(--rule);padding:8px 10px;font-size:12px;line-height:1.65;vertical-align:top;text-align:left}
  .update-detail thead th{background:var(--thead);color:var(--muted);font-weight:600;font-size:12px}
  .update-detail tbody th{width:100px;color:var(--muted);font-weight:600}
  .update-detail .empty{color:var(--muted)}
  .updates-empty{display:none;padding:44px 20px;text-align:center;color:var(--muted);background:var(--surface);border:1px solid var(--rule);border-radius:4px;margin-top:12px}
  .updates-empty.show{display:block}
  @media (max-width:767px){
    .updates-toolbar{padding:14px;margin-top:16px}
    .updates-search{min-width:0;width:100%}
    .update-tab{padding:10px 8px;font-size:12px}
    .update-item{grid-template-columns:1fr;gap:5px;padding:14px 0}
    .update-side{text-align:left;display:flex;gap:10px;align-items:baseline}
    .update-side b{display:inline}
    .update-main h2{font-size:15px}
  }
"""

UPDATES_JS = """
<script>
(() => {
  const list = document.getElementById('updatesList');
  const tabs = Array.from(document.querySelectorAll('.update-tab'));
  const search = document.getElementById('updatesSearch');
  const count = document.getElementById('updatesCount');
  const empty = document.getElementById('updatesEmpty');
  const items = Array.from(list.querySelectorAll('.update-item'));
  let cat = 'all';
  function apply() {
    const q = (search.value || '').trim().toLowerCase();
    let shown = 0, changes = 0;
    items.forEach(item => {
      const okCat = cat === 'all' || item.dataset.cat === cat;
      const okQ = !q || item.dataset.search.includes(q);
      item.hidden = !(okCat && okQ);
      if (okCat && okQ) { shown++; changes += Number(item.dataset.changes || 0); }
    });
    count.textContent = changes + '項目・' + shown + '件を表示';
    empty.classList.toggle('show', shown === 0);
  }
  tabs.forEach(tab => tab.addEventListener('click', () => {
    cat = tab.dataset.cat;
    tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
    apply();
  }));
  search.addEventListener('input', apply);
})();
</script>
"""


def render_updates() -> str:
    cat_groups = [("制度・方式の変更", "seido"), ("合格発表日の変更", "gokaku"), ("日程の変更", "schedule")]
    counts = {"all": 0, "seido": 0, "gokaku": 0, "schedule": 0, "other": 0}
    items = []
    for u in DATA["updates"]:
        cat = u["cat"]
        group = dict(cat_groups).get(cat, "other")
        n = len(u["changes"])
        counts[group] += n
        counts["all"] += n
        qual = u["title"].split("の")[0]
        first = u["changes"][0] if u["changes"] else None
        if first:
            before = first["before"] if first["before"] != "未登録" else "未登録"
            after = first["after"]
            summary = f'<p class="update-summary"><span class="label">{esc(first["label"])}</span>{esc(before)}<span class="arrow">→</span>{esc(after)}</p>'
        else:
            summary = ""
        rows = []
        for ch in u["changes"]:
            b = f'<span class="empty">{esc(ch["before"])}</span>' if ch["before"] == "未登録" else esc(ch["before"])
            rows.append(f'<tr><th scope="row">{esc(ch["label"])}</th><td>{b}</td><td>{esc(ch["after"])}</td></tr>')
        detail = f"""
          <details class="update-detail"><summary>変更内容 {n}項目を表示</summary>
            <table><thead><tr><th scope="col">項目</th><th scope="col">変更前</th><th scope="col">変更後</th></tr></thead>
            <tbody>{''.join(rows)}</tbody></table>
          </details>""" if rows else ""
        items.append(f"""
        <article class="update-item" data-cat="{group}" data-changes="{n}" data-search="{esc((qual + ' ' + u['title'] + ' ' + cat).lower())}">
          <div class="update-cat">{esc(cat)}</div>
          <div class="update-main">
            <h2><a href="{esc(u['href'])}">{esc(u['title'])}</a></h2>
            {summary}
            {detail}
          </div>
          <div class="update-side"><b>{n}項目</b><time datetime="2026-11-30">2026.11.30</time></div>
        </article>""")
    tabs = [
        ("all", "すべて", counts["all"]), ("seido", "制度・方式", counts["seido"]),
        ("gokaku", "合格発表", counts["gokaku"]), ("schedule", "日程", counts["schedule"]),
        ("other", "その他", counts["other"]),
    ]
    tab_html = ''.join(
        f'<button class="update-tab" role="tab" aria-selected="{str(k == "all").lower()}" data-cat="{k}">{esc(label)}<span class="n">{n}</span></button>'
        for k, label, n in tabs
    )
    return f"""
    <div class="page-intro">
      <div class="container">
        <nav class="breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span aria-hidden="true">›</span><span>更新情報</span></nav>
        <p class="eyebrow">公式事実の変更・訂正</p>
        <h1>更新情報</h1>
        <p class="lead">承認済みの公式事実に変更や訂正があった場合に、変更前後の値、対象資格、影響ページ、公式ソースを記録します。単なるページ確認やデザイン変更は掲載しません。</p>
        <div class="intro-meta"><span><b>20</b>項目の変更</span><span><b>11</b>件の更新</span><span>掲載日 <b>2026年11月30日</b></span></div>
      </div>
    </div>
    <div class="container">
      <div class="updates-toolbar">
        <div class="row">
          <label class="updates-search">
            <svg class="icon" aria-hidden="true"><use href="#i-search"/></svg>
            <input id="updatesSearch" type="search" placeholder="資格名で検索（例：保育士、2級建築）" aria-label="更新情報を資格名で検索">
          </label>
        </div>
        <div class="update-tabs" role="tablist" aria-label="変更の種類">{tab_html}</div>
      </div>
      <div class="update-count"><span><b id="updatesCount">20項目・11件を表示</b></span><span>同日の変更はまとめて記録しています。</span></div>
      <div class="updates-list" id="updatesList">{''.join(items)}</div>
      <div class="updates-empty" id="updatesEmpty">該当する更新情報はありません。検索語や種類を変えてください。</div>
    </div>
    """


ABOUT_CSS = """
  .about-wrap{padding:32px 0 64px}
  .about-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:40px;align-items:start}
  .about-lead{background:var(--surface);border:1px solid var(--rule);border-radius:5px;padding:18px 20px;margin:0 0 28px}
  .about-lead p{margin:0;font-size:13px;line-height:1.8;color:var(--text)}
  .about-lead b{color:var(--ink)}
  .prose h2{font:600 22px/1.45 var(--serif);margin:40px 0 12px;padding-top:2px;scroll-margin-top:90px}
  .prose h2:first-child{margin-top:0}
  .prose h3{font:600 16px/1.6 var(--serif);margin:24px 0 8px}
  .prose p{margin:0 0 12px;font-size:15px;line-height:1.95;color:var(--text)}
  .prose ul,.prose ol{margin:0 0 14px;padding-left:1.4em;color:var(--text);font-size:14.5px;line-height:1.9}
  .prose li{margin:3px 0}
  .prose .callout{background:var(--indigo-soft);border-left:3px solid var(--indigo);padding:14px 16px;margin:0 0 24px;font-size:13px;line-height:1.85}
  .prose .callout b{display:block;margin-bottom:4px;color:var(--indigo)}
  .prose .table{width:100%;border-collapse:collapse;margin:10px 0 18px;border:1px solid var(--rule)}
  .prose .table th,.prose .table td{border-bottom:1px solid var(--rule);padding:9px 11px;text-align:left;font-size:13px;line-height:1.7;vertical-align:top}
  .prose .table th{background:var(--thead);color:var(--muted);font-weight:600;width:150px}
  .about-aside{position:sticky;top:80px}
  .toc{background:var(--surface);border:1px solid var(--rule);border-radius:5px;padding:16px}
  .toc h2{font:600 12px/1.4 var(--sans);letter-spacing:.08em;color:var(--muted);margin:0 0 10px}
  .toc ol{list-style:none;margin:0;padding:0;counter-reset:toc}
  .toc li{counter-increment:toc;border-top:1px solid var(--rule)}
  .toc li:first-child{border-top:0}
  .toc a{display:flex;gap:9px;padding:8px 0;color:var(--text);text-decoration:none;font-size:12px;line-height:1.5}
  .toc a::before{content:counter(toc,decimal-leading-zero);color:var(--muted);font-size:11px;min-width:18px}
  .toc a:hover{color:var(--indigo)}
  .aside-card{background:var(--surface);border:1px solid var(--rule);border-radius:5px;padding:14px 16px;margin-top:12px;font-size:12px;color:var(--muted);line-height:1.7}
  .aside-card b{display:block;color:var(--ink);font-size:12.5px;margin-bottom:3px}
  .aside-card a{display:block;color:var(--indigo);text-decoration:none;padding:4px 0}
  @media (max-width:1023px){.about-layout{grid-template-columns:1fr;gap:24px}.about-aside{position:static;order:-1}}
  @media (max-width:767px){.about-wrap{padding:22px 0 40px}.prose h2{font-size:20px;margin-top:32px}.prose p{font-size:14px}.prose ul,.prose ol{font-size:13.5px}.toc{padding:12px}}
"""


def render_about() -> str:
    sections = [
        ("source", "情報源の範囲", """
          <p>本サイトは、試験実施機関や官公庁が公開する公式ページを情報源として登録しています。各資格ページの「公式ソースと更新について」に出典を掲載し、確認できるものは公式URLから直接たどれます。</p>
          <ul><li>試験日程、申込期間、合格発表</li><li>受験資格、受験料、支払期限</li><li>試験方式、試験科目、出題形式、合格基準</li><li>合格率、申込者数、受験者数、合格者数などの統計</li></ul>
          <p>公式ページで確認できない値は「未確認」と表示し、推測値や前年度の値で補いません。</p>
        """),
        ("snapshot", "保存記録と確認", """
          <p>公式ページの内容を保存記録（スナップショット）として残し、差分を確認したうえで、承認された事実だけを公開します。</p>
          <table class="table"><tbody>
            <tr><th>保存するもの</th><td>公式ページの本文、確認日時、URL、変更前後の差分</td></tr>
            <tr><th>公開するもの</th><td>承認済みの事実と、その出典・確認日</td></tr>
            <tr><th>公開しないもの</th><td>承認前の情報、出典を確認できない情報、推測値</td></tr>
          </tbody></table>
          <p>同じ年度・同じ確認時点の情報を並べられるよう、年度と確認日を各ページに表示しています。</p>
        """),
        ("flow", "公開までの流れ", """
          <ol>
            <li><b>収集</b>：試験実施機関の公式ページを確認し、保存記録を残す。</li>
            <li><b>差分確認</b>：前回の記録と比較し、変更点だけを抽出する。</li>
            <li><b>承認</b>：出典と変更内容を確認し、承認された事実だけを公開する。</li>
          </ol>
          <p>変更があった場合は「更新情報」に変更前後を記録します。単なるページ確認やデザイン変更は掲載しません。</p>
        """),
        ("not-published", "掲載しない情報", """
          <ul>
            <li>公式発表前の日付、料金、制度情報</li>
            <li>前年度の値を現在年度に流用した情報</li>
            <li>空欄を推測値で埋めた情報</li>
            <li>出典を確認できない統計値</li>
          </ul>
          <p>「未確認」「公式発表待ち」と表示されている項目は、公式情報が確認でき次第更新します。</p>
        """),
        ("corrections", "更新・訂正の扱い", """
          <p>掲載後に誤りが見つかった場合は、訂正内容と日時を「更新情報」に記録します。訂正前の値も確認できる形で残し、黙って書き換えることはしません。</p>
          <p>訂正の連絡は<a href="/about/corrections/">訂正のご連絡</a>から受け付けています。</p>
        """),
        ("disclaimer", "免責・お問い合わせ", """
          <p>本サイトは個人が運営する非公式の参考情報サイトであり、各試験実施機関の公式サイトではありません。掲載内容は公式発表を出典として整理したものですが、最新情報は必ず実施機関の公式発表をご確認ください。</p>
          <p>「公式確認済み」は公式発表との照合済みを示し、実施機関による公認・推薦を意味しません。</p>
        """),
    ]
    nav = ''.join(f'<li><a href="#{sid}">{title}</a></li>' for sid, title, _ in sections)
    body = ''.join(f'<h2 id="{sid}">{title}</h2>{html}' for sid, title, html in sections)
    return f"""
    <div class="page-intro">
      <div class="container">
        <nav class="breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span aria-hidden="true">›</span><span>情報源について</span></nav>
        <p class="eyebrow">運営・方針</p>
        <h1>情報源について</h1>
        <p class="lead">掲載する資格情報の出典、保存記録、公開までの確認手順について説明します。</p>
        <div class="intro-meta"><span>最終更新 <b>2026年12月4日</b></span><span>編集 <b>シカクチェック編集部</b></span><span>非公式サイト</span></div>
      </div>
    </div>
    <div class="about-wrap"><div class="container">
      <div class="about-layout">
        <article class="prose">
          <div class="about-lead"><p><b>このページの要点：</b>公式ページだけを出典にし、保存記録と差分を確認してから公開します。確認できない値は「未確認」と表示し、推測で埋めません。</p></div>
          {body}
        </article>
        <aside class="about-aside">
          <nav class="toc" aria-label="このページの目次"><h2>目次</h2><ol>{nav}</ol></nav>
          <div class="aside-card"><b>関連ページ</b><a href="/about/editorial-policy/">編集方針・AI方針</a><a href="/updates/">更新情報</a><a href="/about/operator/">運営者情報</a></div>
          <div class="aside-card"><b>公式ソースについて</b>各資格ページの「公式ソースと更新について」から、出典URLと確認日を確認できます。</div>
        </aside>
      </div>
    </div></div>
    """


if __name__ == "__main__":
    build_page(
        "guide", "資格試験ガイド｜公式情報の確認方法・年間計画｜シカクチェック",
        "資格試験の公式情報を確認し、申込みや学習の計画を立てるためのガイド一覧です。",
        render_guide(), GUIDE_CSS, "", current="guide",
    )
    build_page(
        "updates", "更新情報｜公式情報の変更・訂正ログ｜シカクチェック",
        "承認済みの公式事実に変更や訂正があった場合の変更前後、対象資格、出典を記録します。",
        render_updates(), UPDATES_CSS, UPDATES_JS, current="updates",
    )
    build_page(
        "about", "情報源について｜出典・保存記録・公開手順｜シカクチェック",
        "掲載する資格情報の出典、保存記録、公開までの確認手順について説明します。",
        render_about(), ABOUT_CSS, "", current="about",
    )
