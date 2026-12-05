#!/usr/bin/env python3
"""Build the compare + pass-rate prototypes from the shared home shell.

The pages are prototypes: they reuse the P0/P1 tokens, header, footer, cookie
and mobile menu, and they never touch the production app.
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_p2_prototypes as p2  # noqa: E402

ROOT = HERE.parent
OUT = ROOT / "output" / "ui-prototype-2026-12"
DATA = OUT / "data"
TEMPLATE = OUT / "home.html"
QUALS = p2.QUALS
esc = p2.esc

RATE_ROWS = json.loads((DATA / "pass_rate.json").read_text(encoding="utf-8"))

INTRO_CSS = """
  .page-intro{padding:36px 0 26px;border-bottom:1px solid var(--rule)}
  .page-intro .breadcrumb{display:flex;align-items:center;gap:8px;margin-bottom:20px;color:var(--muted);font-size:12px}
  .page-intro .breadcrumb a{color:var(--indigo)}
  .page-intro .eyebrow{margin:0 0 8px;font:600 12px/1.4 var(--sans);letter-spacing:.12em;color:var(--muted)}
  .page-intro h1{margin:0 0 12px;font:600 36px/1.3 var(--serif);letter-spacing:-.01em}
  .page-intro .lead{max-width:720px;margin:0;color:var(--text);font-size:15px;line-height:1.85}
  .intro-meta{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 18px;margin-top:14px;color:var(--muted);font-size:12px;line-height:1.6}
  .intro-meta b{color:var(--ink);font-weight:600}
  @media (max-width:767px){
    .page-intro{padding:24px 0 20px}.page-intro h1{font-size:28px}.page-intro .lead{font-size:14px}
    .intro-meta{gap:4px 12px;margin-top:10px}
  }
"""


def build_page(name: str, title: str, desc: str, main: str, css: str, js: str, current: str) -> None:
    css = INTRO_CSS + css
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
    if current == "compare":
        page = page.replace('<a href="/compare/">比較する</a>', '<a href="/compare/" aria-current="page">比較する</a>', 1)
        page = page.replace('<a href="/compare/"><svg class="icon" aria-hidden="true"><use href="#i-compare"/></svg>比較</a>',
                            '<a href="/compare/" aria-current="page"><svg class="icon" aria-hidden="true"><use href="#i-compare"/></svg>比較</a>', 1)
    elif current == "pass-rate":
        page = page.replace('<a href="/pass-rate/">データ</a>', '<a href="/pass-rate/" aria-current="page">データ</a>', 1)
    left, rest = page.split('<main id="main">', 1)
    _, right = rest.split('</main>', 1)
    page = left + main + right
    page = page.replace('</style>', css + '\n</style>', 1)
    last = page.rfind('</script>') + len('</script>')
    page = page[:last] + js + page[last:]
    (OUT / f"{name}.html").write_text(page, encoding="utf-8")
    print("wrote", OUT / f"{name}.html", len(page))


COMPARE_CSS = """
  /* ===== P3 compare ===== */
  .compare-page{padding:32px 0 64px}
  .compare-toolbar{background:var(--surface);border:1px solid var(--rule);border-radius:6px;padding:20px}
  .picker-head{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
  .picker-head h2{margin:0;font:600 18px/1.4 var(--serif)}
  .picker-head .hint{color:var(--muted);font-size:12px}
  .popular-pairs{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:14px 0 0}
  .popular-label{color:var(--muted);font-size:12px;margin-right:2px}
  .pair-btn{appearance:none;background:var(--indigo-soft);border:1px solid transparent;border-radius:3px;color:var(--indigo);font:600 12px/1 var(--sans);padding:9px 11px;cursor:pointer}
  .pair-btn:hover{border-color:var(--indigo)}
  .compare-search{display:flex;align-items:center;gap:10px;height:46px;margin-top:14px;padding:0 12px;background:var(--surface);border:1px solid var(--sand);border-radius:4px}
  .compare-search:focus-within{border-color:var(--indigo);box-shadow:0 0 0 3px var(--indigo-soft)}
  .compare-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:400 14px/1.5 var(--sans);color:var(--ink)}
  .compare-search .icon{width:16px;height:16px;color:var(--muted);flex:none}
  .selected-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-height:30px;margin-top:12px}
  .selected-empty{color:var(--muted);font-size:12px}
  .selected-chip{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 4px 0 9px;background:var(--indigo-soft);border-radius:3px;color:var(--indigo);font:600 12px/1 var(--sans)}
  .selected-chip button{appearance:none;border:0;background:transparent;color:var(--indigo);width:22px;height:22px;line-height:1;cursor:pointer;font-size:14px}
  .picker-list{display:grid;grid-template-columns:1fr 1fr;gap:0 22px;max-height:330px;overflow:auto;margin-top:12px;border-top:1px solid var(--rule);scrollbar-width:thin}
  .pick{display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px solid var(--rule);cursor:pointer}
  .pick[hidden]{display:none}
  .pick input{width:18px;height:18px;margin:2px 0 0;accent-color:var(--indigo);flex:none}
  .pick-main{min-width:0;flex:1}
  .pick-name{display:block;color:var(--ink);font:600 13px/1.45 var(--sans)}
  .pick-sub{display:block;margin-top:1px;color:var(--muted);font-size:11.5px;line-height:1.5}
  .pick-tags{display:flex;gap:4px;margin-top:4px;flex-wrap:wrap}
  .pick-tag{display:inline-flex;align-items:center;height:18px;padding:0 5px;background:#F4F1EA;border-radius:2px;color:var(--muted);font-size:10.5px;line-height:1}
  .pick.is-disabled{opacity:.45;cursor:not-allowed}
  .pick.is-selected{background:#FBF8F0}
  .compare-tray{position:sticky;bottom:12px;z-index:6;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;padding:11px 14px;background:var(--indigo);border-radius:5px;color:#fff;box-shadow:0 5px 18px rgba(22,32,46,.12)}
  .tray-count{font:600 13px/1.4 var(--sans)}
  .tray-count span{color:#D9E3F0;font-weight:400;margin-left:6px}
  .tray-actions{display:flex;align-items:center;gap:8px}
  .tray-link{appearance:none;background:transparent;border:0;color:#D9E3F0;font:600 12px/1 var(--sans);text-decoration:underline;cursor:pointer}
  .tray-btn{appearance:none;border:1px solid rgba(255,255,255,.5);background:#fff;color:var(--indigo);border-radius:3px;padding:9px 12px;font:600 12px/1 var(--sans);cursor:pointer}
  .tray-btn:disabled{opacity:.4;cursor:not-allowed}
  .compare-message{min-height:20px;margin:8px 0 0;color:var(--vermilion);font-size:12px}
  .compare-result{margin-top:30px}
  .compare-result-head{display:flex;align-items:baseline;justify-content:space-between;gap:16px;margin-bottom:10px}
  .compare-result-head h2{margin:0;font:600 20px/1.4 var(--serif)}
  .compare-result-head .note{color:var(--muted);font-size:12px}
  .compare-table-wrap{border:1px solid var(--rule);border-radius:6px;overflow:hidden;background:var(--surface)}
  .compare-table{width:100%;border-collapse:collapse;table-layout:fixed}
  .compare-table th,.compare-table td{padding:11px 12px;border-bottom:1px solid var(--rule);vertical-align:top;text-align:left;font-size:13px;line-height:1.6}
  .compare-table thead th{background:var(--thead);font:600 12px/1.4 var(--sans);color:var(--muted);border-bottom:1px solid var(--sand)}
  .compare-table thead th:first-child{width:120px}
  .compare-table thead th .head-name{display:block;color:var(--ink);font:600 14px/1.4 var(--serif)}
  .compare-table thead th .head-remove{appearance:none;border:0;background:transparent;color:var(--muted);font-size:12px;text-decoration:underline;cursor:pointer;padding:0;margin-top:2px}
  .compare-table tbody th{width:120px;background:#FCFAF5;color:var(--muted);font:600 12px/1.4 var(--sans)}
  .compare-table tbody tr:last-child th,.compare-table tbody tr:last-child td{border-bottom:0}
  .compare-table b{display:block;color:var(--ink);font:600 13px/1.5 var(--sans)}
  .compare-table small{display:block;margin-top:1px;color:var(--muted);font-size:11.5px;line-height:1.5}
  .compare-table .missing{color:var(--muted)}
  .compare-empty{padding:42px 20px;border:1px dashed var(--sand);border-radius:6px;text-align:center;color:var(--muted);font-size:13px;line-height:1.8;background:var(--surface)}
  @media (max-width:767px){
    .compare-page{padding:18px 0 48px}.compare-toolbar{padding:14px}
    .picker-head{display:block}.picker-head h2{font-size:17px}.picker-head .hint{display:block;margin-top:3px}
    .popular-pairs{gap:6px;margin-top:10px}.pair-btn{padding:8px 9px;font-size:11.5px}
    .compare-search{height:44px;margin-top:10px}.compare-search input{font-size:13px}
    .picker-list{grid-template-columns:1fr;max-height:360px;gap:0}
    .pick{padding:9px 0}.pick-name{font-size:13px}.pick-sub{font-size:12px}
    .compare-tray{position:fixed;left:0;right:0;bottom:64px;z-index:28;margin:0;padding:9px 16px;background:var(--surface);border-top:1px solid var(--rule);color:var(--ink)}
    .compare-tray .tray-count span{color:var(--muted)}
    .compare-tray .tray-link{color:var(--text)}
    .compare-tray #showBtn{background:var(--indigo);border-color:var(--indigo);color:#fff}
    body{padding-bottom:230px}body.consent-done{padding-bottom:128px}
    .tray-count{font-size:12px}.tray-btn{padding:9px 10px}
    .compare-result-head{display:block}.compare-result-head .note{display:block;margin-top:3px}
    .compare-table thead th:first-child,.compare-table tbody th{width:86px}
    .compare-table th,.compare-table td{padding:9px 7px;font-size:12px}
    .compare-table b{font-size:12px}.compare-table small{font-size:11.5px}
    .compare-table thead th .head-name{font-size:12px}
  }
"""


def compare_rows() -> str:
    out = []
    for i, q in enumerate(QUALS):
        checked = q["name"] in ("宅地建物取引士", "行政書士")
        out.append(
            f'<label class="pick{" is-selected" if checked else ""}" data-index="{i}" data-name="{esc(q["name"])} {esc(q["alias"])}">'
            f'<input type="checkbox" value="{esc(q["name"])}"{" checked" if checked else ""}>'
            f'<span class="pick-main"><span class="pick-name">{esc(q["name"])}</span>'
            f'<span class="pick-sub">{esc(q["alias"])}</span>'
            f'<span class="pick-tags"><span class="pick-tag">{esc(q["cat"])}</span><span class="pick-tag">{esc(q["kind"])}</span></span></span></label>'
        )
    return "".join(out)


COMPARE_MAIN = f"""
<main id="main">
  <section class="page-intro"><div class="container">
    <nav class="breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span aria-current="page">資格比較</span></nav>
    <p class="eyebrow">公式情報で横断比較</p>
    <h1>資格を比較</h1>
    <p class="lead">2〜3件の資格を選ぶと、次回日程・申込締切・受験料・合格率を同じ条件で並べます。未確認の項目は推測せず、そのまま「未確認」と表示します。</p>
    <div class="intro-meta"><span><b>22</b> 資格</span><span><b>最大3件</b> まで比較</span><span>最終確認 <b>2026年12月4日</b></span><span>比較表は公式確認済みの事実のみ</span></div>
  </div></section>
  <div class="container compare-page">
    <section class="compare-toolbar" aria-labelledby="pick-h2">
      <div class="picker-head"><h2 id="pick-h2">比較する資格を選ぶ</h2><span class="hint">チェックした順に表示。3件まで。</span></div>
      <div class="popular-pairs"><span class="popular-label">よく比較される組み合わせ</span>
        <button class="pair-btn" data-pair="宅地建物取引士|行政書士">宅建 × 行政書士</button>
        <button class="pair-btn" data-pair="基本情報技術者|ITパスポート">基本情報 × ITパスポート</button>
        <button class="pair-btn" data-pair="介護福祉士|保育士">介護福祉士 × 保育士</button>
      </div>
      <div class="compare-search"><svg class="icon" aria-hidden="true"><use href="#i-search"/></svg><input id="compareSearch" type="search" placeholder="資格名・略称で検索（例：宅建、FP、簿記）" aria-label="比較する資格を検索"></div>
      <div class="selected-row" id="selectedRow"><span class="selected-empty">2件以上選ぶと比較表を表示します。</span></div>
      <div class="picker-list" id="pickerList">{compare_rows()}</div>
      <div class="compare-tray"><div class="tray-count" id="trayCount">2件を選択中<span>最大3件</span></div><div class="tray-actions"><button class="tray-link" id="clearBtn" type="button">クリア</button><button class="tray-btn" id="showBtn" type="button">比較表を見る</button></div></div>
      <p class="compare-message" id="compareMessage" role="status" aria-live="polite"></p>
    </section>
    <section class="compare-result" id="compareResult" aria-labelledby="result-h2">
      <div class="compare-result-head"><h2 id="result-h2">比較表</h2><span class="note">同じ確認日・同じ年度の公式情報で比較します。</span></div>
      <div id="compareTableWrap"></div>
      <div class="compare-empty" id="compareEmpty" hidden>2件以上選ぶと、ここに比較表を表示します。</div>
    </section>
  </div>
</main>
"""

COMPARE_JS = """
<script>
(function(){
  var QUALS = __QUALS__;
  var selected = ['宅地建物取引士','行政書士'];
  var list = document.getElementById('pickerList');
  var search = document.getElementById('compareSearch');
  var selectedRow = document.getElementById('selectedRow');
  var trayCount = document.getElementById('trayCount');
  var tableWrap = document.getElementById('compareTableWrap');
  var empty = document.getElementById('compareEmpty');
  var msg = document.getElementById('compareMessage');
  var clearBtn = document.getElementById('clearBtn');
  var showBtn = document.getElementById('showBtn');
  var result = document.getElementById('compareResult');

  function esc(v){return String(v==null?'':v).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function qByName(n){for(var i=0;i<QUALS.length;i++){if(QUALS[i].name===n)return QUALS[i];}return null;}
  function selectedQuals(){return selected.map(qByName).filter(Boolean);}
  function cell(v,sub,missing){
    if(!v||v==='—'||v==='未確認') return '<b class="missing">'+(missing||'未確認')+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'');
    return '<b>'+esc(v)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'');
  }
  function renderChips(){
    if(!selected.length){selectedRow.innerHTML='<span class="selected-empty">2件以上選ぶと比較表を表示します。</span>';return;}
    selectedRow.innerHTML = selected.map(function(n){
      return '<span class="selected-chip">'+esc(n)+'<button type="button" data-remove="'+esc(n)+'" aria-label="'+esc(n)+'を外す">×</button></span>';
    }).join('');
  }
  function renderList(){
    var term = (search.value||'').trim().toLowerCase();
    var items = list.querySelectorAll('.pick');
    for(var i=0;i<items.length;i++){
      var it=items[i], name=it.dataset.name.toLowerCase(), checked=selected.indexOf(it.querySelector('input').value)!==-1;
      var show=!term||name.indexOf(term)!==-1;
      it.hidden=!show;
      it.classList.toggle('is-selected',checked);
      it.classList.toggle('is-disabled',!checked&&selected.length>=3);
      it.querySelector('input').checked=checked;
      it.querySelector('input').disabled=!checked&&selected.length>=3;
    }
    var visible=0; for(var j=0;j<items.length;j++){if(!items[j].hidden)visible++;}
    msg.textContent = visible===0 ? '一致する資格がありません。' : (selected.length>=3 ? '3件まで選択できます。' : '');
  }
  function renderTray(){
    trayCount.innerHTML = selected.length+'件を選択中<span>'+(selected.length>=3?'上限です':'あと'+(3-selected.length)+'件')+'</span>';
    showBtn.disabled = selected.length<2;
  }
  function renderTable(){
    if(selected.length<2){tableWrap.innerHTML='';empty.hidden=false;empty.textContent='2件以上選ぶと、ここに比較表を表示します。';return;}
    empty.hidden=true;
    var qs=selectedQuals();
    var rows=[
      ['分野',function(q){return cell(q.cat,'')}],
      ['種類',function(q){return cell(q.kind,'')}],
      ['試験日',function(q){return cell(q.date,q.date_sub)}],
      ['申込締切',function(q){return cell(q.deadline,q.deadline_sub,'未確認')}],
      ['受験料',function(q){return cell(q.fee,q.fee_sub)}],
      ['合格率',function(q){return cell(q.pass_rate,q.pass_sub,'未確認')}],
      ['状態',function(q){return '<b>'+esc(q.status_label)+'</b>'}]
    ];
    var head='<tr><th scope="col">項目</th>';
    qs.forEach(function(q){head+='<th scope="col"><span class="head-name">'+esc(q.name)+'</span><button type="button" class="head-remove" data-remove="'+esc(q.name)+'">比較から外す</button></th>';});
    head+='</tr>';
    var body='';
    rows.forEach(function(r){body+='<tr><th scope="row">'+r[0]+'</th>';qs.forEach(function(q){body+='<td>'+r[1](q)+'</td>';});body+='</tr>';});
    tableWrap.innerHTML='<div class="compare-table-wrap"><table class="compare-table"><caption class="sr-only">選択した資格の比較表</caption><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div>';
  }
  function render(){renderChips();renderList();renderTray();renderTable();}
  list.addEventListener('change',function(e){
    var cb=e.target.closest('input[type=checkbox]'); if(!cb)return;
    var n=cb.value;
    if(cb.checked){if(selected.length>=3){cb.checked=false;msg.textContent='比較できるのは3件までです。';return;}if(selected.indexOf(n)===-1)selected.push(n);}
    else{selected=selected.filter(function(x){return x!==n;});}
    render();
  });
  selectedRow.addEventListener('click',function(e){var b=e.target.closest('[data-remove]');if(!b)return;selected=selected.filter(function(x){return x!==b.dataset.remove;});render();});
  tableWrap.addEventListener('click',function(e){var b=e.target.closest('[data-remove]');if(!b)return;selected=selected.filter(function(x){return x!==b.dataset.remove;});render();});
  search.addEventListener('input',renderList);
  clearBtn.addEventListener('click',function(){selected=[];render();});
  showBtn.addEventListener('click',function(){if(selected.length<2){msg.textContent='2件以上選んでください。';return;}result.scrollIntoView({behavior:'smooth',block:'start'});});
  document.querySelectorAll('.pair-btn').forEach(function(b){b.addEventListener('click',function(){var names=b.dataset.pair.split('|');selected=names.filter(function(n){return qByName(n);});render();result.scrollIntoView({behavior:'smooth',block:'start'});});});
  render();
}());
</script>
"""


PASS_CSS = """
  /* ===== P3 pass-rate ===== */
  .rate-page{padding:32px 0 64px}
  .rate-toolbar{display:grid;grid-template-columns:minmax(0,1fr) 220px;gap:14px;align-items:end;padding:18px;background:var(--surface);border:1px solid var(--rule);border-radius:6px}
  .rate-toolbar .field{display:block;min-width:0}
  .rate-toolbar .field>span{display:block;margin-bottom:5px;color:var(--muted);font-size:12px}
  .rate-search{display:flex;align-items:center;gap:10px;height:46px;padding:0 12px;border:1px solid var(--sand);border-radius:4px;background:var(--surface)}
  .rate-search:focus-within{border-color:var(--indigo);box-shadow:0 0 0 3px var(--indigo-soft)}
  .rate-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:400 14px/1.5 var(--sans);color:var(--ink)}
  .rate-search .icon{width:16px;height:16px;color:var(--muted);flex:none}
  .rate-select{width:100%;height:46px;border:1px solid var(--sand);border-radius:4px;background:var(--surface);color:var(--ink);font:400 14px/1.4 var(--sans);padding:0 10px}
  .rate-meta{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:18px 0 8px;color:var(--muted);font-size:12px}
  .rate-table-wrap{border:1px solid var(--rule);border-radius:6px;overflow:hidden;background:var(--surface)}
  .rate-table{width:100%;border-collapse:collapse;table-layout:fixed}
  .rate-table th,.rate-table td{padding:10px 12px;border-bottom:1px solid var(--rule);text-align:left;vertical-align:middle;font-size:13px;line-height:1.55}
  .rate-table thead th{background:var(--thead);color:var(--muted);font:600 12px/1.4 var(--sans)}
  .rate-table thead th:nth-child(1){width:22%}.rate-table thead th:nth-child(2){width:14%}.rate-table thead th:nth-child(3){width:21%}.rate-table thead th:nth-child(4){width:21%}.rate-table thead th:nth-child(5){width:22%}
  .rate-group{border-top:2px solid var(--indigo)}
  .rate-group:first-child{border-top:0}
  .rate-group-head th{background:#FCFAF5;border-bottom:1px solid var(--sand);padding:10px 12px;text-align:left;font:600 14px/1.4 var(--serif);color:var(--ink)}
  .rate-group-head .group-meta{float:right;color:var(--muted);font:400 12px/1.6 var(--sans)}
  .rate-group-head .latest{display:inline-flex;align-items:center;height:22px;padding:0 7px;margin-left:6px;background:var(--moss-soft);border-radius:2px;color:var(--moss);font:600 11px/1 var(--sans)}
  .rate-row td:nth-child(1){color:var(--ink);font-weight:600}
  .rate-row td:nth-child(5){font-weight:600;color:var(--ink)}
  .rate-row .level{color:var(--muted);font-weight:400}
  .rate-row .missing{color:var(--muted);font-weight:400}
  .rate-group.hidden,.rate-row.hidden{display:none}
  @media (max-width:767px){
    .rate-page{padding:18px 0 48px}.rate-toolbar{grid-template-columns:1fr;padding:14px}
    .rate-search{height:44px}.rate-select{height:42px}
    .rate-meta{margin-top:14px;display:block;line-height:1.8}
    .rate-table-wrap{border:0;background:transparent;overflow:visible}
    .rate-table,.rate-table tbody,.rate-table tr,.rate-table td,.rate-table th{display:block}
    .rate-table thead{display:none}
    .rate-group{border:1px solid var(--rule);border-radius:6px;background:var(--surface);margin-bottom:12px;overflow:hidden}
    .rate-group-head th{display:block;padding:11px 12px;background:#FCFAF5;border-bottom:1px solid var(--sand)}
    .rate-group-head .group-meta{float:none;display:block;margin-top:2px}
    .rate-group-head .latest{font-size:11px}
    .rate-table tr.rate-row{display:grid;grid-template-columns:1fr 1fr;gap:3px 12px;padding:10px 12px;border-bottom:1px solid var(--rule)}
    .rate-row:last-child{border-bottom:0}
    .rate-row td{display:block;padding:0;border:0}
    .rate-row td:nth-child(1){grid-column:1;font-size:13px;font-weight:600}
    .rate-row td:nth-child(2){grid-column:2;text-align:right;color:var(--muted);font-size:12px}
    .rate-row td:nth-child(3),.rate-row td:nth-child(4){font-size:12px;color:var(--muted)}
    .rate-row td:nth-child(5){grid-column:1/-1;font-size:18px;line-height:1.4;margin-top:2px}
    .rate-row td[data-label]::before{content:attr(data-label);display:block;color:var(--muted);font-size:11px;line-height:1.5;font-weight:400}
    .rate-empty{padding:36px 16px;border:1px dashed var(--sand);border-radius:6px;text-align:center;color:var(--muted);font-size:13px;background:var(--surface)}
  }
"""


def rate_groups() -> tuple[str, int]:
    order: list[str] = []
    groups: dict[str, list[dict]] = {}
    for row in RATE_ROWS:
        name = row["name"]
        if name not in groups:
            groups[name] = []
            order.append(name)
        groups[name].append(row)
    out = []
    for name in order:
        rows = groups[name]
        latest_year = max(r["year"] for r in rows)
        body = []
        for r in rows:
            level = r["level"] or "—"
            ex = r["examinees"] if r["examinees"] != "—" else '<span class="missing">未確認</span>'
            pa = r["passers"] if r["passers"] != "—" else '<span class="missing">未確認</span>'
            rate = r["rate"] if r["rate"] != "—" else '<span class="missing">未確認</span>'
            body.append(
                f'<tr class="rate-row" data-name="{esc(name)}" data-year="{esc(r["year"])}">'
                f'<td data-label="級・方式"><span class="level">{esc(level)}</span></td>'
                f'<td data-label="年度">{esc(r["year"])}</td>'
                f'<td data-label="受験者数">{ex}</td>'
                f'<td data-label="合格者数">{pa}</td>'
                f'<td data-label="合格率">{rate}</td>'
                f'</tr>'
            )
        out.append(
            f'<tbody class="rate-group" data-name="{esc(name)}">'
            f'<tr class="rate-group-head"><th colspan="5" scope="colgroup">{esc(name)}'
            f'<span class="group-meta">{len(rows)}件 <span class="latest">最新 {esc(latest_year)}</span></span></th></tr>'
            + "".join(body) + '</tbody>'
        )
    return "".join(out), len(order)


RATE_HTML, RATE_GROUP_COUNT = rate_groups()

PASS_MAIN = f"""
<main id="main">
  <section class="page-intro"><div class="container">
    <nav class="breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span aria-current="page">合格率データ</span></nav>
    <p class="eyebrow">公式発表の統計のみ</p>
    <h1>合格率データ</h1>
    <p class="lead">資格ごとに、公式発表された合格率・受験者数・合格者数を年度別に確認できます。未発表・未取得の値は「未確認」と表示し、推測値は掲載しません。</p>
    <div class="intro-meta"><span><b>{RATE_GROUP_COUNT}</b> 資格</span><span><b>{len(RATE_ROWS)}</b> 件の統計</span><span>対象年度 <b>2025–2026</b></span><span>最終確認 <b>2026年12月4日</b></span></div>
  </div></section>
  <div class="container rate-page">
    <section aria-labelledby="rate-h2">
      <h2 class="sr-only" id="rate-h2">資格別の合格率</h2>
      <div class="rate-toolbar">
        <label class="field"><span>資格名で検索</span><span class="rate-search"><svg class="icon" aria-hidden="true"><use href="#i-search"/></svg><input id="rateSearch" type="search" placeholder="例：宅建、秘書、日商簿記" aria-label="資格名で検索"></span></label>
        <label class="field"><span>年度</span><select class="rate-select" id="rateYear" aria-label="年度で絞り込む"><option value="all">すべての年度</option><option value="2026">2026</option><option value="2025">2025</option></select></label>
      </div>
      <div class="rate-meta"><span id="rateCount">{len(RATE_ROWS)} 件を表示</span><span>「未確認」は公式統計が未取得の項目です。</span></div>
      <div class="rate-table-wrap"><table class="rate-table"><caption class="sr-only">資格別・年度別の合格率</caption>
        <thead><tr><th scope="col">級・方式</th><th scope="col">年度</th><th scope="col">受験者数</th><th scope="col">合格者数</th><th scope="col">合格率</th></tr></thead>
        {RATE_HTML}
      </table></div>
      <div class="rate-empty" id="rateEmpty" hidden>条件に一致する統計がありません。検索語や年度を変えてください。</div>
      <p class="schedule-note">「合格率」は公式発表の受験者数・合格者数にもとづきます。実施回・級・方式により対象が異なるため、単純比較には注意してください。最新情報は各資格の公式発表をご確認ください。</p>
    </section>
  </div>
</main>
"""

PASS_JS = """
<script>
(function(){
  var search=document.getElementById('rateSearch');
  var year=document.getElementById('rateYear');
  var count=document.getElementById('rateCount');
  var empty=document.getElementById('rateEmpty');
  var groups=[].slice.call(document.querySelectorAll('.rate-group'));
  function apply(){
    var term=(search.value||'').trim().toLowerCase(); var y=year.value; var total=0;
    groups.forEach(function(g){
      var rows=[].slice.call(g.querySelectorAll('.rate-row')); var visible=0;
      rows.forEach(function(r){
        var ok=(!term||r.dataset.name.toLowerCase().indexOf(term)!==-1)&&(y==='all'||r.dataset.year===y);
        r.classList.toggle('hidden',!ok); if(ok)visible++;
      });
      g.classList.toggle('hidden',visible===0); total+=visible;
    });
    count.textContent=total+' 件を表示'; empty.hidden=total!==0;
  }
  search.addEventListener('input',apply); year.addEventListener('change',apply); apply();
}());
</script>
"""

if __name__ == "__main__":
    build_page("compare", "資格比較｜日程・受験料・合格率を横断比較｜シカクチェック",
               "2〜3件の資格を選び、次回日程・申込締切・受験料・合格率を同じ条件で比較できます。未確認は推測しません。",
               COMPARE_MAIN, COMPARE_CSS, COMPARE_JS.replace("__QUALS__", json.dumps(QUALS, ensure_ascii=False)), "compare")
    build_page("pass-rate", "合格率データ｜資格別・年度別の公式統計｜シカクチェック",
               "資格ごとに公式発表された合格率・受験者数・合格者数を年度別に確認できます。未確認は推測しません。",
               PASS_MAIN, PASS_CSS, PASS_JS, "pass-rate")
