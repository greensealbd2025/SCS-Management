/* =====================================================================
 *  SCS Projects — Bill & Measurement editor: extras  (bill-extra.js)
 *  tools/build-app.ps1 এই ফাইলটা bill-raw.html ও bill.html এর ভেতরে বসিয়ে দেয়।
 *
 *   1) Click-through toasts: a message at the bottom of the page no longer
 *      swallows the click that should un-select the element
 *   2) Footer (signatures) — two layouts:
 *        "Classic"        = as before
 *        "Aligned + Date" = every heading (RECEIVED BY / Prepared By / Approved By)
 *                           on the same line, a signing space under each,
 *                           and an editable "Date:" line (RECEIVED BY by default)
 *   3) Tools that SCS Workspace / SCS Quotation got later (v6.7):
 *        ✂ cut / 🔗 join a table across pages from the toolbar,
 *        "repeat header on every part" option, "Join at this row", "Join all cuts"
 *   (the fill dot — drag to copy a formula with shifted references — is already
 *    in this editor; it is kept as is)
 * ===================================================================== */
(function () {
  'use strict';
  if (typeof nodeFor !== 'function' || typeof elSection !== 'function') return;

  /* ---------------------------------------------------------------
   *  styles
   * ------------------------------------------------------------- */
  (function () {
    var st = document.createElement('style');
    st.textContent =
      /* 1) toasts never catch clicks */
      '.toast,#toastHost{pointer-events:none!important}' +
      /* 2) footer: aligned layout */
      /* the last signature column ends exactly at the right edge (no empty strip after it) */
      '.sigs>.sg:last-child:not(:first-child){flex:0 0 auto;min-width:150px;max-width:48%}' +
      '.sigs.rowl{align-items:flex-start}' +
      '.sigs.rowl .sg{flex:1;min-width:0;text-align:left}' +
      '.sigs.rowl .st{font-weight:700;min-height:1.4em}' +
      '.sigs.rowl .sp{height:auto;display:flex;align-items:flex-end;justify-content:flex-start}' +
      '.sigs.rowl .sp img{max-height:54px;max-width:100%}' +
      '.sigs.rowl .ln{border-top:0;margin-top:0;padding-top:0;font-weight:400}' +
      '.sigs.rowl .so{font-weight:700}' +
      '.sigs.rowl .dtl{display:flex;align-items:flex-end;gap:6px;margin-top:2px}' +
      '.sigs.rowl .dtlab{white-space:nowrap}' +
      '.sigs.rowl .dtv{flex:1;display:inline-block;min-width:80px;min-height:1.3em;border-bottom:1.5px dotted #111;outline:none}' +
      '.sigs .sp.hasd{flex-direction:column;justify-content:flex-end;align-items:center}' +
      '.sigs .sg.v2 .sp.hasd{align-items:flex-start}' +
      '.sigs .sp.hasd img{max-height:46px}' +
      /* signature date: "Date: ........ 6 December 2026" — dotted leader, never a solid line */
      '.sigs .sdt{display:flex;align-items:flex-end;justify-content:flex-start;gap:4px;width:100%;font-size:.85em;line-height:1.25;margin-top:3px;white-space:nowrap}' +
      '.sigs .sdt .dl{flex:none}.sigs .sdt .dv{flex:none;min-width:0;border:0;padding:0;text-align:left}' +
      '#stage .sigs .sdt[title]{cursor:pointer}#stage .sigs .sdt[title]:hover .dv{background:rgba(229,0,125,.08)}' +
      /* switch buttons in the properties panel */
      '.props .swrow{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin-top:5px;padding:6px 9px;border:1px solid var(--line,#d6dbe3);border-radius:9px;background:transparent;color:inherit;font:inherit;font-size:12.5px;text-align:left;cursor:pointer}' +
      '.props .swrow:hover{border-color:var(--pink,#e5007d)}.props .swrow small{display:block;opacity:.65;font-size:11px}' +
      '.props .sw{flex:none;width:36px;height:20px;border-radius:999px;background:#cbd5e1;position:relative;transition:background .15s}' +
      '.props .sw:after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:left .15s}' +
      '.props .sw.on{background:#16a34a}.props .sw.on:after{left:18px}' +
      /* the bill's own date dialog already has Day / Month / Year lists: hide the extra native date box in it */
      '#dpN,#dpN+.scsdp{display:none!important}' +
      /* History / Settings opened from inside the editor */
      'body.embed .nav{display:flex!important;top:0!important}body.embed.bld .nav{display:none!important}body.embed .nav [data-view="NewQ"]{display:none!important}' +
      '#vAdmin.ovl{display:block!important;position:fixed;left:0;right:0;top:0;bottom:0;z-index:2500;overflow:auto;background:var(--bg,#fff)}' +
      '#vAdmin .ovbar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 14px;background:var(--card,#fff);border-bottom:1px solid var(--line,#d6dbe3);font-weight:700}' +
      /* 3) cut tool */
      'body.cutmode #stage .el.tbl,body.cutmode #stage .el.tbl *{cursor:row-resize!important}' +
      '#tbCutBtn.on{background:var(--pink)!important;color:#fff!important;border-color:var(--pink)!important}' +
      '#cutGuide{position:fixed;display:none;height:0;border-top:3px dashed #e5007d;z-index:3000;pointer-events:none}#cutGuide.join{border-top-color:#16a34a}' +
      '#cutGuide span{position:absolute;left:50%;transform:translate(-50%,-50%);top:-2px;background:#e5007d;color:#fff;font:700 12px/1.2 Arial,sans-serif;padding:4px 10px;border-radius:999px;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,.25)}#cutGuide.join span{background:#16a34a}';
    document.head.appendChild(st);
  })();

  /* ---------------------------------------------------------------
   *  2) footer layouts
   * ------------------------------------------------------------- */
  var hasTxt = function (x) { return x != null && String(x).trim() !== ''; };
  /* date line: explicit choice wins; otherwise only the "RECEIVED BY" column has it */
  function dtOn(g) { return g.dt === undefined ? /receiv/i.test(String(g.title || '')) : !!g.dt; }

  function sigRowHtml(el) {
    var h = '', gap = Math.max(sigGap(el) || 0, 56);   /* signing space: at least as tall as a signature picture */
    /* a line that only says "Date" / "Date:" typed in the settings is the date line itself — never printed twice */
    var isDateTxt = function (x) { return /^\s*(date|তারিখ)\s*[:：]?\s*$/i.test(String(x == null ? '' : x)); };
    for (var k = 0; k < el.count; k++) {
      var g = el.list[k] || {}, im = g.img ? getImg(g.img) : null, on = dtOn(g);
      var nm = on && isDateTxt(g.name) ? '' : g.name, ds = on && isDateTxt(g.designation) ? '' : g.designation, og = on && isDateTxt(g.org) ? '' : g.org;
      h += '<div class="sg v2 rowl">';
      h += '<div class="st"' + ceAttr('sg:' + k + ':title') + '>' + (hasTxt(g.title) ? esc(g.title) : ' ') + '</div>';
      h += '<div class="sp" style="height:' + Math.max(gap, im ? 56 : 0) + 'px">' + (im ? '<img alt="" src="' + im + '">' : '') + '</div>';
      if (hasTxt(nm)) h += '<div class="ln"' + ceAttr('sg:' + k + ':name') + '>' + esc(nm) + '</div>';
      else if (on && !hasTxt(ds)) h += '<div class="ln"> </div>';   /* empty name row: the Date line sits level with the others' designation row */
      if (hasTxt(ds)) h += '<div class="ds"' + ceAttr('sg:' + k + ':designation') + '>' + esc(ds) + '</div>';
      if (hasTxt(og)) h += '<div class="so"' + ceAttr('sg:' + k + ':org') + '>' + esc(og) + '</div>';
      if (on) h += '<div class="dtl"><span class="dtlab"' + ceAttr('sg:' + k + ':dtl') + '>' + esc(hasTxt(g.dtl) ? g.dtl : 'Date:') + '</span><span class="dtv"' + ceAttr('sg:' + k + ':dtv') + '>' + esc(g.dtv || '') + '</span></div>';
      h += '</div>';
    }
    return h;
  }

  var _nodeForX = nodeFor;
  nodeFor = function (el) {
    var d = _nodeForX.apply(this, arguments);
    if (d && el && el.type === 'sig') {
      var box = d.querySelector('.sigs');
      if (box && el.lay === 'row') { box.className = 'sigs rowl'; box.innerHTML = sigRowHtml(el); }
      /* signature date: sits under the signature picture, in the signing space */
      if (box) qsa('.sg', box).forEach(function (sgn, k) {
        var g = el.list[k] || {}, sp = sgn.querySelector('.sp');
        if (!sp || !g.img || !g.sdt || !fmtDate(g.sdt)) return;
        sp.classList.add('hasd');
        sp.style.height = Math.max(parseInt(sp.style.height, 10) || 0, 72) + 'px';
        sp.insertAdjacentHTML('beforeend', '<div class="sdt" data-sd="' + k + '"' + (S.ro ? '' : ' title="' + esc(L('Click to change the date (calendar)', 'তারিখ বদলাতে ক্লিক করুন (ক্যালেন্ডার)')) + '"') + '><span class="dl">Date:</span><span class="dv">' + esc(fmtDate(g.sdt)) + '</span></div>');
      });
      /* every signing space the same height, so names / dates of all columns stay level */
      if (box && box.querySelector('.sp.hasd')) {
        var sps = qsa('.sp', box), mx = 0;
        sps.forEach(function (s) { mx = Math.max(mx, parseInt(s.style.height, 10) || 0); });
        sps.forEach(function (s) { s.style.height = mx + 'px'; });
      }
    }
    return d;
  };

  /* signature date: stamped with today's date when the signature is placed; can be changed from a calendar */
  function stampSig(el) { (el.list || []).forEach(function (g) { if (g && g.img && !g.sdt) g.sdt = todayISO(); }); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.sdt[data-sd]'); if (!b || S.ro) return;
    var node = b.closest('.el'), el = node && findEl(node.getAttribute('data-id')), g = el && el.list[+b.getAttribute('data-sd')]; if (!g) return;
    e.preventDefault(); e.stopPropagation();
    var r = b.getBoundingClientRect();
    if (window.scsDatePop) { window.scsDatePop(r.left, r.bottom + 4, g.sdt || todayISO(), function (v) { g.sdt = v; commit(); refresh({ noProps: true }); }); return; }
    var inp = document.createElement('input'); inp.setAttribute('data-nodp', '1');
    inp.type = 'date'; inp.value = g.sdt || todayISO();
    inp.style.cssText = 'position:fixed;left:' + Math.round(r.left) + 'px;top:' + Math.round(r.bottom) + 'px;width:1px;height:1px;opacity:0;z-index:5000';
    document.body.appendChild(inp);
    var done = function () { setTimeout(function () { if (inp.parentNode) inp.parentNode.removeChild(inp); }, 200); };
    inp.addEventListener('change', function () { if (inp.value) { g.sdt = inp.value; commit(); refresh({ noProps: true }); } done(); });
    inp.addEventListener('blur', done);
    try { inp.focus(); if (inp.showPicker) inp.showPicker(); else inp.click(); } catch (er) { inp.click(); }
  }, true);

  /* new footers start in the layout that was chosen last */
  var _mkSigElX = mkSigEl;
  mkSigEl = function () {
    var el = _mkSigElX.apply(this, arguments);
    try { if (localStorage.getItem('scsb_siglay') === 'row') el.lay = 'row'; } catch (e) {}
    stampSig(el);
    return el;
  };
  var _sigDefaultX = DO.sigDefault;
  DO.sigDefault = function () { _sigDefaultX.apply(this, arguments); var el = curEl(); if (el && el.type === 'sig') { stampSig(el); afterEdit(true); } };

  var _elSectionX = elSection;
  elSection = function (el) {
    var h = _elSectionX(el);
    if (!el || el.type !== 'sig') return h;
    var row = el.lay === 'row';
    h += '<div class="grp"><label class="lab" style="margin-top:0">' + esc(L('Footer layout', 'ফুটারের সাজানো')) + '</label>' +
      '<div class="btns"><button class="btn sm' + (row ? '' : ' on') + '" data-do="sigLay" data-v="std">' + esc(L('Classic', 'বর্তমান')) + '</button>' +
      '<button class="btn sm' + (row ? ' on' : '') + '" data-do="sigLay" data-v="row">' + esc(L('Aligned + Date', 'সমান লাইন + তারিখ')) + '</button></div>' +
      '<div class="muted" style="margin-top:4px;line-height:1.5">' + esc(row
        ? L('All headings on one line · signing space · type the date right on the page. The space is set by “Space for signature”.', 'সব শিরোনাম এক লাইনে · সইয়ের জায়গা · তারিখ পেজেই লেখা যায়। জায়গার মাপ “সিগনেচারের জায়গা” থেকে।')
        : L('Classic: as it was. Choose “Aligned + Date” to put RECEIVED BY level with Prepared By / Approved By.', 'বর্তমান: আগের মতো। RECEIVED BY কে Prepared By / Approved By এর সমান লাইনে আনতে “সমান লাইন + তারিখ” বাছুন।')) + '</div>';
    var sw = function (act, label, on, sub) { return '<button type="button" class="swrow" data-do="' + act + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '"><span>' + label + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="sw' + (on ? ' on' : '') + '"></span></button>'; };
    var withImg = '';
    for (var j = 0; j < el.count; j++) {
      var gj = el.list[j] || {};
      if (gj.img) withImg += sw('sgSd' + j, '✍ #' + (j + 1) + ' ' + esc(L('Signature date', 'সইয়ের তারিখ')), !!gj.sdt, gj.sdt ? esc(fmtDate(gj.sdt)) : '');
    }
    if (withImg) h += '<label class="lab" style="margin-top:8px">' + esc(L('Date under signature', 'সইয়ের নিচে তারিখ')) + '</label>' + withImg + '<div class="muted" style="margin-top:4px">' + esc(L('The date is set to today when the signature is placed. Click the date on the page to change it (calendar).', 'সই বসানোর দিনের তারিখ নিজে বসে। পেজে তারিখে ক্লিক করলে ক্যালেন্ডার থেকে বদলানো যায়।')) + '</div>';
    if (row) {
      h += '<label class="lab" style="margin-top:8px">' + esc(L('Date line (type the date)', 'তারিখ লাইন (হাতে লেখার জন্য)')) + '</label>';
      for (var i = 0; i < el.count; i++) {
        var g = el.list[i] || {};
        h += sw('sgDt' + i, '📅 #' + (i + 1) + (hasTxt(g.title) ? ' · ' + esc(g.title) : ''), dtOn(g));
      }
    }
    return h + '</div>';
  };

  DO.sigLay = function (b) {
    var el = curEl(); if (!el || el.type !== 'sig') return;
    var v = b.getAttribute('data-v') === 'row' ? 'row' : 'std';
    if (v === 'row') el.lay = 'row'; else delete el.lay;
    try { localStorage.setItem('scsb_siglay', v === 'row' ? 'row' : ''); } catch (e) {}
    afterEdit(true);
  };
  [0, 1, 2, 3].forEach(function (i) {
    DO['sgSd' + i] = function () {
      var el = curEl(); if (!el || el.type !== 'sig' || !el.list[i]) return;
      if (el.list[i].sdt) delete el.list[i].sdt; else el.list[i].sdt = todayISO();
      afterEdit(true);
    };
    DO['sgDt' + i] = function () {
      var el = curEl(); if (!el || el.type !== 'sig') return;
      if (!el.list[i]) el.list[i] = {};
      el.list[i].dt = dtOn(el.list[i]) ? 0 : 1;
      afterEdit(true);
    };
  });

  /* ---------------------------------------------------------------
   *  3) ✂ cut / 🔗 join (same as SCS Workspace / Quotation v6.7)
   * ------------------------------------------------------------- */
  var CUT = { on: false, tgt: null };
  function cutGuideEl() { var g = $('cutGuide'); if (!g) { g = document.createElement('div'); g.id = 'cutGuide'; g.innerHTML = '<span></span>'; document.body.appendChild(g); } return g; }
  function cutHide() { var g = $('cutGuide'); if (g) g.style.display = 'none'; CUT.tgt = null; }
  function cutToggle(on) {
    CUT.on = on == null ? !CUT.on : !!on;
    document.body.classList.toggle('cutmode', CUT.on);
    var b = $('tbCutBtn'); if (b) b.classList.toggle('on', CUT.on);
    if (!CUT.on) cutHide(); else toast('✂ ' + L('Move over a table — click where it should continue on the next page. Click a cut again to join. Esc = stop', 'টেবিলের উপর নিয়ে যান — যেখান থেকে পরের পেজে যাবে সেখানে ক্লিক করুন। কাটা জায়গায় আবার ক্লিক = জোড়া। Esc = বন্ধ'), 'ok', 4500);
  }
  function cutFind(e) {
    var node = e.target.closest && e.target.closest('.el.tbl'); if (!node) return null;
    var el = findEl(node.getAttribute('data-id')); if (!el || el.type !== 'table') return null;
    var T = el.t, n = T.rows.length, hr = T.hr || 0, set = tblBreakSet(T), trs = qsa('tr', node), y = e.clientY, hit = null;
    for (var i = 0; i < trs.length; i++) { var rr = trs[i].getBoundingClientRect(); if (y >= rr.top && y <= rr.bottom) { hit = { tr: trs[i], rect: rr, r: +trs[i].getAttribute('data-r') }; break; } }
    if (!hit) return null;
    var upper = y < hit.rect.top + hit.rect.height / 2, b = upper ? hit.r : hit.r + 1, lineY = upper ? hit.rect.top : hit.rect.bottom;
    if (hit.r < hr) { b = hr; lineY = hit.rect.bottom; }
    if (b <= hr || b >= n || b <= 0) return null;
    var nr = node.querySelector('table').getBoundingClientRect();
    return { el: el, b: b, join: !!set[b], x: nr.left, w: nr.width, y: lineY };
  }
  document.addEventListener('mousemove', function (e) {
    if (!CUT.on) return;
    var c = cutFind(e); if (!c) { cutHide(); return; }
    CUT.tgt = c; var g = cutGuideEl();
    g.style.display = 'block'; g.style.left = c.x + 'px'; g.style.width = c.w + 'px'; g.style.top = (c.y - 1) + 'px';
    g.classList.toggle('join', c.join);
    g.querySelector('span').textContent = c.join ? '🔗 ' + L('Join here', 'এখানে জোড়া লাগান') : '✂ ' + L('Cut here — row ', 'এখান থেকে কাটুন — সারি ') + (c.b + 1) + L(' goes to the next page', ' পরের পেজে যাবে');
  });
  window.addEventListener('pointerdown', function (e) {
    if (!CUT.on) return;
    if (e.target.closest && e.target.closest('#tbCutBtn')) return;
    var c = cutFind(e) || CUT.tgt; if (!c || !(e.target.closest && e.target.closest('.el.tbl'))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var T = c.el.t, id = tblRowId(T, c.b), set = T.pbk || [];
    if (set.indexOf(id) >= 0) { T.pbk = set.filter(function (x) { return x !== id; }); if (!T.pbk.length) delete T.pbk; }
    else T.pbk = set.concat([id]);
    S.sel = c.el.id; S.cell = null; S.rng = null; cutToggle(false);
    commit(); refresh();
    toast(c.join ? '🔗 ' + L('Joined', 'জোড়া লাগানো হয়েছে') : '✂ ' + L('Cut — row ', 'কাটা হয়েছে — সারি ') + (c.b + 1) + L(' starts on the next page', ' পরের পেজ থেকে শুরু'), 'ok', 2500);
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && CUT.on) cutToggle(false); });
  DO.tblCutTool = function () { cutToggle(); };

  var _renderToolsX = renderTools;
  renderTools = function () {
    _renderToolsX.apply(this, arguments);
    var tb = $('tools'); if (!tb || !S.doc || S.ro || $('tbCutBtn')) return;
    var html = '<button class="btn" id="tbCutBtn" data-do="tblCutTool" data-tip="' + esc(L('Cut / join a table across pages (✂ then click on the table)', 'টেবিল কাটুন / জোড়া লাগান (✂ চেপে টেবিলে ক্লিক)')) + '" title="' + esc(L('Cut / join a table across pages', 'টেবিল কাটুন / জোড়া লাগান')) + '">✂</button>';
    var ref = $('tbPSBtn'); if (ref) ref.insertAdjacentHTML('beforebegin', html); else tb.insertAdjacentHTML('beforeend', html);
    if (CUT.on) $('tbCutBtn').classList.add('on');
  };

  /* header row on every part (option) */
  rowsForSeg = function (T, seg) {
    var out = [], hr = T.hr || 0, r;
    if (seg.cont && !T.noRep) for (r = 0; r < hr; r++) out.push(r);
    for (r = seg.from; r <= seg.to; r++) out.push(r);
    return out;
  };
  function joinHere() { var el = selTable(); if (!el || !S.cell) return; var id = tblRowId(el.t, S.cell.r); el.t.pbk = (el.t.pbk || []).filter(function (x) { return x !== id; }); if (!el.t.pbk.length) delete el.t.pbk; commit(); refresh(); }
  DO.tblJoinHere = joinHere;
  DO.tblHdrTog = function () { var el = selTable(); if (!el) return; if (el.t.noRep) delete el.t.noRep; else el.t.noRep = 1; commit(); refresh(); };
  DO.tblJoinAll = function () { var el = selTable(); if (!el) return; delete el.t.pbk; commit(); refresh(); toast('🔗 ' + L('All cuts joined', 'সব কাটা জোড়া লাগানো হয়েছে'), 'ok', 2000); };
  var _tableSectionX = tableSection;
  tableSection = function (el) {
    var h = _tableSectionX(el), k = h.indexOf('<div class="grp"><label class="lab" style="margin-top:0">📄');
    if (k >= 0) h = h.slice(0, k);
    var T = el.t, hr = T.hr || 0, set = tblBreakSet(T), ks = Object.keys(set).map(Number).sort(function (a, b) { return a - b; }), fm = fullMergedCol(T);
    h += '<div class="grp"><label class="lab" style="margin-top:0">📄 ' + esc(L('Page parts', 'পেজে ভাগ')) + (ks.length ? ' · ✂ ' + ks.length : '') + '</label>' +
      '<div class="btns"><button class="btn sm pk" data-do="tblBreak" title="Ctrl+Enter">✂ ' + esc(L('Break before this row', 'এই সারি থেকে পরের পেজে')) + '</button>' +
      '<button class="btn sm" data-do="tblJoinHere">🔗 ' + esc(L('Join at this row', 'এই সারিতে জোড়া')) + '</button></div>' +
      (ks.length ? '<div class="pbks">' + ks.map(function (r) { return '<span class="pbk">✂ ' + esc(L('Row ', 'সারি ')) + (r + 1) + '<button data-do="tblUnbreak" data-r="' + r + '" title="Remove">✕</button></span>'; }).join('') + '</div>' : '') +
      '<label class="lab"><input type="checkbox" data-do="tblHdrTog"' + (hr && !T.noRep ? ' checked' : '') + (hr ? '' : ' disabled') + '> ' + esc(hr ? L('Repeat the header row on every part', 'প্রতিটি অংশে হেডার সারি দেখাবে') : L('Repeat header (set “Header rows” first)', 'হেডার আসবে (আগে “Header rows” দিন)')) + '</label>' +
      '<label class="lab"><input type="checkbox" data-do="tblAutoTog"' + (T.noAuto || fm ? '' : ' checked') + (fm ? ' disabled' : '') + '> ' + esc(fm ? L('Splits only where you cut (a column is merged top to bottom)', 'শুধু কাটা জায়গায় ভাঙবে (একটি কলাম পুরো মার্জ)') : L('Split automatically when it does not fit', 'জায়গা না হলে নিজে থেকে ভাঙবে')) + '</label>' +
      (ks.length ? '<div class="btns"><button class="btn sm" data-do="tblJoinAll">🔗 ' + esc(L('Join all cuts', 'সব জোড়া লাগান')) + '</button></div>' : '') + '</div>';
    return h;
  };

  /* ---------------------------------------------------------------
   *  4) History + Settings, reachable while editing
   *     (inside SCS Projects the top menu is hidden, so these two are in the toolbar)
   * ------------------------------------------------------------- */
  var _showViewX = showView;
  showView = function () {
    var cfg = $('vAdmin'); if (cfg) cfg.classList.remove('ovl');
    var r = _showViewX.apply(this, arguments);
    document.body.classList.toggle('bld', S.view === 'Builder');
    return r;
  };
  document.body.classList.toggle('bld', S.view === 'Builder');

  DO.histOpen = function () {
    try { if (window.parent && window.parent !== window && window.parent.SCSBillGo) { window.parent.SCSBillGo('Archive'); return; } } catch (e) {}
    showView('Archive');
  };
  function cfgClose() { var v = $('vAdmin'); if (v) v.classList.remove('ovl'); }
  function cfgShow() {
    try { renderAdmin(); } catch (e) {}
    var v = $('vAdmin'); if (!v) return;
    if (!v.querySelector('.ovbar')) {
      v.insertAdjacentHTML('afterbegin', '<div class="ovbar"><span>⚙ ' + esc(L('Settings — signatures, seals, letterhead, numbering…', 'সেটিংস — সিগনেচার, সিল, লেটারহেড, নম্বর…')) + '</span><button type="button" class="btn sm pk" data-cfgx="1">✕ ' + esc(L('Close', 'বন্ধ')) + '</button></div>');
      v.querySelector('.ovbar').addEventListener('click', function (e) { if (e.target.closest('[data-cfgx]')) cfgClose(); });
    }
    v.classList.add('ovl'); v.scrollTop = 0;
  }
  DO.cfgOpen = function () { if (S.admin) cfgShow(); else askAdmin().then(function (p) { if (p) cfgShow(); }); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var v = $('vAdmin'); if (v && v.classList.contains('ovl') && !document.querySelector('.mask')) cfgClose(); } });

  window.SCS_TOOLS_OWN = 1;   /* v71: এই পাতার নিজের ⚙ / ⋮ আছে (নিচে) — scs-doclist এর ⋮ লাগে না */

  /* ---------------------------------------------------------------
   *  5) copy / paste of elements (a header, a table…) between SCS apps:
   *     Bill, Measurement, Workspace, Quotation share one clipboard
   * ------------------------------------------------------------- */
  if (typeof copyEls === 'function' && typeof pasteEls === 'function') {
    var _copyX = copyEls, _pasteX = pasteEls, SHK = 'scs_elclip_shared';
    copyEls = function () {
      var r = _copyX.apply(this, arguments);
      if (r && S.elClip) { try { localStorage.setItem(SHK, JSON.stringify(S.elClip)); } catch (e) {} }
      return r;
    };
    pasteEls = function () {
      try {
        var sh = JSON.parse(localStorage.getItem(SHK) || 'null');
        if (sh && sh.els && sh.els.length && (!S.elClip || (sh.t || 0) > (S.elClip.t || 0))) S.elClip = sh;
      } catch (e) {}
      return _pasteX.apply(this, arguments);
    };
  }

  /* ---------------------------------------------------------------
   *  6) Insert table — inside a MEASUREMENT the first choice is the measurement table
   *     (SL / Description / Length / Width / Nos / Qty / Op / Area, with the Grand Total);
   *     the bill table, a blank table and saved templates stay below it
   * ------------------------------------------------------------- */
  if (typeof tablePicker === 'function') {
    var _tablePickerM = tablePicker;
    tablePicker = function () {
      var r = _tablePickerM.apply(this, arguments);
      if (!S.doc || S.doc.kind !== 'meas' || !window.SCSB_build || !window.SCSB_build.meas) return r;
      var n = 0, iv = setInterval(function () {
        var std = document.querySelector('#modalHost [data-tp="std"]');
        if (++n > 60 || std) clearInterval(iv);
        if (!std || document.querySelector('#modalHost [data-tpm]')) return;
        var list = std.parentNode;
        std.querySelector('span').textContent = L('Bill table (Sl / Description / Unit / Qty / Rate / Amount)', 'বিল টেবিল (ক্র. / বিবরণ / একক / পরিমাণ / দর / টাকা)');
        list.insertAdjacentHTML('afterbegin', '<button data-tpm="meas">📐 <span><b>' + esc(L('Measurement table (default)', 'মেজারমেন্ট টেবিল (ডিফল্ট)')) + '</b> — ' + esc(L('Length × Width × Nos × Qty = Sft, Grand Total', 'দৈর্ঘ্য × প্রস্থ × সংখ্যা × পিস = বর্গফুট, গ্র্যান্ড টোটাল')) + '</span></button>');
        var mask = list.closest('.mask');
        list.firstChild.addEventListener('click', function () {
          var tmp = clone(S.doc); tmp.els = []; tmp.kind = 'meas';
          window.SCSB_build.meas(tmp, '', '');
          var el = null; (tmp.els || []).forEach(function (x) { if (!el && x.type === 'table') el = x; });
          if (mask && mask.parentNode) mask.parentNode.removeChild(mask);
          if (el) { el.w = PW - 2 * S.doc.m.s; placeOrAdd('table', el); }
        });
      }, 50);
      return r;
    };
  }
  /* 7) Toolbar ⋮ menu + swipe: in assets/scs-doclist.js (shared with Quotation / Workspace) */

  /* 7b) The grey "Sizes: feet-inch like …" note under the measurement table is not wanted:
   *     take it out of new measurements, and out of saved ones when they are opened */
  function dropSizeNote(d) {
    if (d && d.els) d.els = d.els.filter(function (el) { return !(el && el.type === 'text' && JSON.stringify(el).indexOf('Sizes: feet-inch like') >= 0); });
    return d;
  }
  if (typeof newDocument === 'function') {
    var _newDocN = newDocument;
    newDocument = function () { return dropSizeNote(_newDocN.apply(this, arguments)); };
  }
  if (typeof loadDoc === 'function') {
    var _loadDocN = loadDoc;
    loadDoc = function (d) { dropSizeNote(d); return _loadDocN.apply(this, arguments); };
  }

  /* ---------------------------------------------------------------
   *  8) Measurement: in a "(ft-in)" column plain numbers get the marks by themselves
   *     20 -> 20'-0"      20-6, 20 6 or 20.6 -> 20'-6"      20.11 -> 20'-11"
   *     (after the dot = inches; 12 or more, like 20.75, is not inches and stays as typed)
   * ------------------------------------------------------------- */
  function ftInText(raw) {
    var s = normDigits(raw).replace(/ /g, ' ').trim(), m;
    if ((m = s.match(/^(\d+)$/))) return m[1] + '\'-0"';
    if ((m = s.match(/^(\d+)\s*(?:-|\s)\s*(\d+(?:\.\d+)?)$/)) && parseFloat(m[2]) < 12) return m[1] + '\'-' + m[2] + '"';
    if ((m = s.match(/^(\d+)\.(\d{1,2})$/)) && Number(m[2]) < 12) return m[1] + '\'-' + Number(m[2]) + '"';
    return null;
  }
  function isFtInCol(T, r, c) {
    for (var i = 0; i < r; i++) {
      var h = T.rows[i] && T.rows[i].cells[c];
      if (h && !h.m && /ft\s*['’]?\s*[-–\/]?\s*in|feet\s*[-–\/]?\s*inch|ফুট\s*[-–\/]?\s*ইঞ্চি/i.test(String(h.t).replace(/\s+/g, ' '))) return true;
    }
    return false;
  }
  var _commitEditF = commitEdit;
  commitEdit = function (td) {
    if (td && td.classList.contains('ed') && S.editing) {
      var el = findEl(S.editing.id);
      if (el && el.t && isFtInCol(el.t, S.editing.r, S.editing.c)) {
        var v = ftInText(td.innerText);
        if (v) td.textContent = v;
      }
    }
    return _commitEditF.apply(this, arguments);
  };

  /* compact document list + title editing (shared with Quotation / Workspace) */
  setTimeout(function () { var dl = document.createElement('script'); dl.src = '../../assets/scs-doclist.js?v=202612072200'; document.head.appendChild(dl); }, 0);
  setTimeout(function () { var rt = document.createElement('script'); rt.src = '../../assets/scs-richtext.js?v=202612081500'; document.head.appendChild(rt); }, 0);

  /* day · month name · year pickers (same file the other Projects pages use) */
  if (!window.__scsDP) { var dp = document.createElement('script'); dp.src = '../../assets/scs-datepick.js?v=202612080100'; document.head.appendChild(dp); }
})();

/* Bill (v71) — পেজের মাপ বদলালে (A4 / Letter / Legal) সেই মাপের প্যাড নিজে থেকেই বসে */
(function () {
  function padKind(p) {
    if (!p) return '';
    if (/^(a4|letter|legal)$/.test(p.size)) return p.size;
    var n = String(p.name || '');
    return /letter/i.test(n) ? 'letter' : /legal/i.test(n) ? 'legal' : /a4/i.test(n) ? 'a4' : '';
  }
  // অ্যাপের নিজের হ্যান্ডলারের আগে (capture) — প্যাড বদলে দিই, তারপর অ্যাপ পেজের মাপ বসায়
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || t.id !== 'pgSel' || typeof S === 'undefined' || !S.doc || S.ro) return;
    var want = t.value; if (!want) return;
    var pads = (S.cfg && S.cfg.pads) || [], cur = S.doc.pad == null ? 0 : S.doc.pad;
    if (cur < 0 || padKind(pads[cur]) === want) return;          // লেটারহেড ছাড়া বা আগেই মিলে আছে
    for (var i = 0; i < pads.length; i++) if (padKind(pads[i]) === want) { S.doc.pad = i; break; }
  }, true);
})();

/* =====================================================================
 *  পেজের মার্জিন — লাইভ (v15.2)
 *  - টুলবারের ⇱ বাটন এখন একটা প্যানেল খোলে: উপরের, নিচের, পাশের মার্জিন আর প্রতি পেজে লেখা কোথা থেকে শুরু
 *  - মান বদলালেই পেজ সাথে সাথে নতুন মাপে সাজে (সেভ চাপতে হয় না, "ঠিক আছে" চাপলে কাজটা ইতিহাসে যায়)
 *  - Admin > পেজ সেটিংসের মার্জিন সেভ করলে খোলা কোটেশনেও সেটাই বসে
 * ===================================================================== */
(function () {
  if (typeof DO === 'undefined' || typeof S === 'undefined') return;
  var MM = 96 / 25.4;                       // ১ মিমি = কত px
  var toMM = function (px) { return Math.round((px || 0) / MM * 10) / 10; };
  var toPX = function (mm) { return Math.max(0, Math.round((Number(mm) || 0) * MM)); };
  var bn = function () { return S.lang === 'bn'; };
  var LL = function (en, b) { return bn() ? b : en; };
  var raf = 0, tmo = 0;
  function redraw() {
    var run = function () { cancelAnimationFrame(raf); clearTimeout(tmo); raf = tmo = 0; try { refresh({ noProps: true }); } catch (e) {} };
    cancelAnimationFrame(raf); clearTimeout(tmo);
    raf = requestAnimationFrame(run); tmo = setTimeout(run, 60);   // পরের ফ্রেমে; ট্যাব আড়ালে থাকলেও
  }

  var css = document.createElement('style');
  css.textContent =
    '.mgp{position:fixed;right:14px;top:84px;z-index:350;width:300px;max-width:calc(100vw - 20px);max-height:calc(100vh - 100px);overflow:auto;background:#fff;color:#0f172a;border:1px solid #f3c4d8;border-radius:18px;box-shadow:0 18px 50px rgba(15,23,42,.22);padding:14px;font-size:13px}' +
    'body.dark .mgp{background:#111827;color:#e5e7eb;border-color:#374151}' +
    '.mgp h4{margin:0 0 2px;font-size:15px}.mgp .mu{color:#64748b;font-size:11.5px;margin:0 0 10px}' +
    '.mgp .r{display:flex;align-items:center;gap:6px;margin:7px 0}.mgp .r>span{flex:1;font-weight:700}' +
    '.mgp .r button{width:30px;height:30px;border-radius:9px;border:1px solid #e5e7eb;background:#f8fafc;font-weight:800;cursor:pointer;color:inherit}' +
    'body.dark .mgp .r button{background:#1f2937;border-color:#374151}' +
    '.mgp .r input{width:66px;height:30px;text-align:center;border:1px solid #e5e7eb;border-radius:9px;font:inherit;font-weight:700;background:transparent;color:inherit}' +
    '.mgp .r small{width:26px;color:#64748b}' +
    '.mgp .sec{border-top:1px solid #f1f5f9;margin-top:10px;padding-top:8px}' +
    '.mgp .ft{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}.mgp .ft button{flex:1;min-width:80px;border:0;border-radius:10px;padding:9px;font-weight:700;cursor:pointer;background:#f1f5f9;color:#0f172a}' +
    '.mgp .ft .pk{background:#e91e63;color:#fff}' +
    '#pages .guide{transition:top .12s ease}';
  document.head.appendChild(css);

  var box = null, before = null;
  function close(keep) {
    if (!box) return;
    if (!keep && before) { S.doc.m = before.m; S.doc.pageTop = before.pt; redraw(); }
    else if (keep && before && JSON.stringify(before) !== JSON.stringify({ m: S.doc.m, pt: S.doc.pageTop || {} })) { try { commit(); } catch (e) {} }
    box.remove(); box = null; before = null;
  }
  function row(key, label, mm) {
    return '<div class="r"><span>' + label + '</span><button type="button" data-st="' + key + '|-1">−</button><input data-k="' + key + '" type="number" step="0.5" min="0" max="150" value="' + mm + '"><button type="button" data-st="' + key + '|1">+</button><small>mm</small></div>';
  }
  function render() {
    var d = S.doc, n = S.pageCount || 1, pt = d.pageTop || {}, h = '';
    h += '<h4>📐 ' + LL('Page margins', 'পেজের মার্জিন') + '</h4><p class="mu">' + LL('Changes show on the page at once.', 'বদলালেই পেজে সাথে সাথে দেখাবে।') + '</p>';
    h += row('t', LL('Top', 'উপরে'), toMM(d.m.t)) + row('b', LL('Bottom', 'নিচে'), toMM(d.m.b)) + row('s', LL('Left & right', 'দুই পাশে'), toMM(d.m.s));
    h += '<div class="sec"><b>' + LL('Text starts lower on a page', 'কোনো পেজে লেখা আরো নিচ থেকে শুরু') + '</b><p class="mu">' + LL('Extra space under the top margin (0 = none).', 'উপরের মার্জিনের নিচে বাড়তি ফাঁকা (0 = নেই)।') + '</p>';
    h += row('all', LL('All pages', 'সব পেজ'), '');
    for (var i = 0; i < n; i++) h += row('p' + i, LL('Page ', 'পেজ ') + (i + 1), toMM(pt[i] || 0));
    h += '</div><div class="ft"><button type="button" data-a="def">↺ ' + LL('Default', 'ডিফল্ট') + '</button><button type="button" data-a="x">' + LL('Cancel', 'বাতিল') + '</button><button type="button" class="pk" data-a="ok">✓ ' + LL('Done', 'ঠিক আছে') + '</button></div>';
    box.innerHTML = h;
  }
  function apply(key, mm) {
    var d = S.doc, px = toPX(mm);
    if (key === 't' || key === 'b' || key === 's') { d.m = Object.assign({}, d.m); d.m[key] = Math.max(key === 's' ? 0 : 4, px); }
    else {
      var pt = Object.assign({}, d.pageTop || {});
      if (key === 'all') { for (var i = 0; i < (S.pageCount || 1); i++) { if (px) pt[i] = px; else delete pt[i]; } }
      else { var p = key.slice(1); if (px) pt[p] = px; else delete pt[p]; }
      d.pageTop = pt;
    }
    redraw();
  }
  DO.tbPS = function () {
    if (!S.doc || S.ro) return;
    if (box) { close(true); return; }
    before = { m: Object.assign({}, S.doc.m), pt: Object.assign({}, S.doc.pageTop || {}) };
    box = document.createElement('div'); box.className = 'mgp';
    document.body.appendChild(box); render();
    box.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-k'); if (!k) return;
      if (e.target.value === '') return;
      apply(k, e.target.value);
      if (k === 'all') box.querySelectorAll('input[data-k^="p"]').forEach(function (x) { x.value = e.target.value; });
    });
    box.addEventListener('click', function (e) {
      var st = e.target.closest('[data-st]');
      if (st) {
        var p = st.getAttribute('data-st').split('|'), inp = box.querySelector('input[data-k="' + p[0] + '"]');
        var v = Math.max(0, Math.round(((parseFloat(inp.value) || 0) + Number(p[1])) * 2) / 2);
        inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); return;
      }
      var a = e.target.closest('[data-a]'); if (!a) return;
      var k = a.getAttribute('data-a');
      if (k === 'ok') close(true);
      else if (k === 'x') close(false);
      else if (k === 'def') {
        var m = (S.cfg && S.cfg.margins) || { top: 1, bottom: 1, side: 0.6 };
        S.doc.m = { t: Math.round(m.top * 96), b: Math.round(m.bottom * 96), s: Math.round(m.side * 96) }; S.doc.pageTop = {};
        render(); redraw();
      }
    });
  };
  // টুলবারের বাটন: 📐 পেজের মার্জিন
  if (typeof renderTools === 'function') {
    var _rt = renderTools;
    renderTools = function () {
      var r = _rt.apply(this, arguments);
      var b = document.querySelector('#tools [data-do="tbPS"]');
      if (b) { b.textContent = '📐'; b.setAttribute('data-tip', LL('Page margins (top, bottom, sides) — live', 'পেজের মার্জিন (উপর, নিচ, পাশ) — লাইভ')); }
      return r;
    };
    try { renderTools(); } catch (e) {}
  }
  // অন্য কোটেশন খুললে / পাতা বদলালে প্যানেল বন্ধ
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box) close(false); });

  // Admin > মার্জিন সেভ: খোলা কোটেশনেও সাথে সাথে বসে
  if (typeof api === 'function') {
    var _api = api;
    api = function (fn, a1) {
      var p = _api.apply(this, arguments);
      if (fn === 'saveConfig' && p && p.then) p.then(function (c) {
        try {
          var m = (c && c.margins) || JSON.parse(a1).margins;
          if (m && S.doc && !S.ro) { S.doc.m = { t: Math.round(m.top * 96), b: Math.round(m.bottom * 96), s: Math.round(m.side * 96) }; markDirty(); redraw(); }
        } catch (e) {}
      });
      return p;
    };
  }
})();


/* =====================================================================
 *  v71: হেডার ডিজাইনার (Submit Workorder এর মতো) — বিল আর মেজারমেন্টের হেডার আলাদা করে রাখা
 *  - কোন আইটেম থাকবে, লেবেল, ডিফল্ট লেখা, বাম/ডান, বোল্ড, ক্রম, নিজের আইটেম
 *  - খোলা যায়: টুলবার (বা ⋮), হেডার বক্সের ডান প্যানেল, ⚙ সেটিংস
 * ===================================================================== */
(function () {
  if (typeof S === 'undefined' || typeof mkHeader !== 'function' || typeof modal !== 'function') return;
  var LL = function (en, bn) { return S.lang === 'bn' ? bn : en; };
  var css = document.createElement('style');
  css.textContent = '.hdl-row{display:grid;grid-template-columns:22px minmax(90px,1fr) minmax(110px,1.3fr) auto 40px 34px 34px 34px;gap:6px;align-items:center;margin:4px 0}' +
    '.hdl-row .inp{min-width:0;width:100%}@media (max-width:700px){.hdl-row{grid-template-columns:22px 1fr 1fr 34px 34px 34px}.hdl-row>:nth-child(4),.hdl-row>:nth-child(5){grid-column:span 2}}';
  document.head.appendChild(css);

  var NAMES = { qno: ['Number (automatic)', 'নম্বর (অটো)'], date: ['Date (automatic)', 'তারিখ (অটো)'], to: ['To,', 'প্রাপক (To,)'], attn: ['Designation', 'পদবি'], client: ['Company / name', 'কোম্পানি / নাম'], project: ['Project', 'প্রজেক্ট'], loc: ['Address / location', 'ঠিকানা / লোকেশন'], att: ['Attention', 'অ্যাটেনশন'], mob: ['Mobile', 'মোবাইল'], email: ['Email', 'ইমেইল'] };
  var EXTRA = [['to', 'To,'], ['attn', ''], ['client', ''], ['project', ''], ['loc', ''], ['att', 'Attention:'], ['mob', 'Mobile:'], ['email', 'Email:']];
  var kindOf = function (doc) { return doc && doc.kind === 'meas' ? 'meas' : 'bill'; };
  var baseHeader = mkHeader;
  function layoutOf(kind) { var l = S.cfg && S.cfg.hdrLayout && S.cfg.hdrLayout[kind]; return l && l.items && l.items.length ? l : null; }
  function fieldsFrom(lay, doc, base) {
    var by = {}; (base || []).forEach(function (f) { if (!by[f.k]) by[f.k] = f; });
    return lay.items.filter(function (x) { return x.on !== 0; }).map(function (x) {
      var f = by[x.k], auto = x.k === 'qno' || x.k === 'date';
      var v = x.k === 'qno' ? '' : x.k === 'date' ? fmtDate((doc && doc.dateISO) || todayISO()) : (x.v || (f ? f.v : ''));
      var n = { id: uid('f'), k: x.k, l: x.l || '', v: v, s: x.s || 'f', b: x.b ? 1 : 0 };
      if (f && f.h && (auto || !x.v)) n.h = f.h;
      return n;
    });
  }
  mkHeader = function (doc, w) {
    var el = baseHeader.apply(this, arguments), lay = layoutOf(kindOf(doc));
    if (lay) el.fields = fieldsFrom(lay, doc, el.fields);
    return el;
  };
  /* ফোল্ডারের জমা হেডার বসার পরেও ডিজাইনারের বাছাই করা আইটেম আর ক্রমই থাকে */
  if (typeof applyHeaderTo === 'function') {
    var _applyHdr = applyHeaderTo;
    applyHeaderTo = function (doc, hd) {
      var r = _applyHdr.apply(this, arguments);
      var el = (doc.els || []).filter(function (e) { return e.type === 'header'; })[0], lay = layoutOf(kindOf(doc));
      if (!el || !lay || (hd && hd.saved && hd.saved._lines)) return r;
      var by = {}; el.fields.forEach(function (f) { if (!by[f.k]) by[f.k] = f; });
      el.fields = lay.items.filter(function (x) { return x.on !== 0; }).map(function (x) {
        var f = by[x.k] || fieldsFrom({ items: [x] }, doc, [])[0];
        f.l = x.l || ''; f.s = x.s || 'f'; f.b = x.b ? 1 : 0; return f;
      });
      return r;
    };
  }

  function catalog(kind) {
    var base = baseHeader({ kind: kind, dateISO: todayISO(), proj: '', group: '', m: { s: 0 }, els: [] }, 100).fields;
    var items = base.map(function (f) { return { k: f.k, l: f.l || '', v: '', s: f.s || 'f', b: f.b ? 1 : 0, on: 1, d: f.k === 'qno' || f.k === 'date' ? '' : f.v }; });
    EXTRA.forEach(function (e) { if (!items.some(function (x) { return x.k === e[0]; })) items.push({ k: e[0], l: e[1], v: '', s: 'f', b: 0, on: 0, d: '' }); });
    return items;
  }

  function designer(kind) {
    var canApply = !!(S.doc && !S.ro && S.view === 'Builder');
    kind = kind || (canApply ? kindOf(S.doc) : 'bill');
    var title = kind === 'meas' ? LL('Measurement header', 'মেজারমেন্টের হেডার') : LL('Bill header', 'বিলের হেডার');
    var cat = catalog(kind), lay = layoutOf(kind), items = lay ? JSON.parse(JSON.stringify(lay.items)) : cat.slice(), reset = false;
    cat.forEach(function (c) { var x = items.filter(function (y) { return y.k === c.k; })[0]; if (x) x.d = c.d; else items.push(Object.assign({}, c, { on: 0 })); });
    var applyNow = canApply && kindOf(S.doc) === kind;
    var m = modal('<h3>🧾 ' + esc(LL('Header designer', 'হেডার ডিজাইনার') + ' — ' + title) + '</h3>' +
      '<div class="btns"><button class="btn sm' + (kind === 'bill' ? ' pk' : '') + '" data-hd="k:bill">📄 ' + esc(LL('Bill', 'বিল')) + '</button><button class="btn sm' + (kind === 'meas' ? ' pk' : '') + '" data-hd="k:meas">📐 ' + esc(LL('Measurement', 'মেজারমেন্ট')) + '</button></div>' +
      '<div class="muted">' + esc(LL('Tick the items the header should have. Change the label and the default text. “L / R” puts two items on one line. ▲▼ changes the order.', 'হেডারে যা থাকবে টিক দিন। লেবেল ও ডিফল্ট লেখা বদলান। “L / R” দিলে দুটি আইটেম এক লাইনে বসে। ▲▼ দিয়ে ক্রম বদলান।')) + '</div>' +
      '<div id="hdlRows" style="margin-top:8px;max-height:48vh;overflow:auto"></div><div class="btns"><button class="btn sm" data-hd="add">＋ ' + esc(LL('Add item', 'আইটেম যোগ')) + '</button><button class="btn sm" data-hd="reset">↺ ' + esc(LL('Built-in header', 'বিল্ট-ইন হেডার')) + '</button></div>' +
      (applyNow ? '<label class="lab" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="hdlApply" checked> ' + esc(LL('Also apply to the document that is open now', 'এখন খোলা ডকুমেন্টেও প্রয়োগ করুন')) + '</label>' : '') +
      '<div class="foot"><button class="btn" data-x="0">' + esc(t('cancel')) + '</button><button class="btn pk" data-x="1">' + esc(t('save')) + '</button></div>', { wide: true });
    var box = m.box.querySelector('#hdlRows');
    function draw() {
      box.innerHTML = items.map(function (x, i) {
        var nm = NAMES[x.k], auto = x.k === 'qno' || x.k === 'date', hint = x.d || (nm ? LL(nm[0], nm[1]) : LL('Text', 'লেখা'));
        return '<div class="hdl-row"><input type="checkbox" data-hk="on" data-i="' + i + '"' + (x.on !== 0 ? ' checked' : '') + '>' +
          '<input class="inp" data-hk="l" data-i="' + i + '" placeholder="' + esc(nm ? LL(nm[0], nm[1]) : LL('Label', 'লেবেল')) + '" value="' + esc(x.l || '') + '">' +
          '<input class="inp" data-hk="v" data-i="' + i + '"' + (auto ? ' disabled' : '') + ' placeholder="' + esc(hint) + '" value="' + esc(auto ? '' : (x.v || '')) + '">' +
          '<select class="inp" data-hk="s" data-i="' + i + '"><option value="f"' + (x.s === 'f' ? ' selected' : '') + '>' + esc(LL('Full line', 'পুরো লাইন')) + '</option><option value="l"' + (x.s === 'l' ? ' selected' : '') + '>L ' + esc(LL('left', 'বামে')) + '</option><option value="r"' + (x.s === 'r' ? ' selected' : '') + '>R ' + esc(LL('right', 'ডানে')) + '</option></select>' +
          '<label title="Bold"><input type="checkbox" data-hk="b" data-i="' + i + '"' + (x.b ? ' checked' : '') + '> <b>B</b></label>' +
          '<button class="btn sm" data-hd="up" data-i="' + i + '">▲</button><button class="btn sm" data-hd="dn" data-i="' + i + '">▼</button>' +
          (nm ? '<span></span>' : '<button class="btn sm dn" data-hd="del" data-i="' + i + '">✕</button>') + '</div>';
      }).join('');
    }
    draw();
    function upd(e) { var n = e.target.closest('[data-hk]'); if (!n) return; var i = +n.getAttribute('data-i'), k = n.getAttribute('data-hk'); items[i][k] = (k === 'on' || k === 'b') ? (n.checked ? 1 : 0) : n.value; reset = false; }
    m.box.addEventListener('input', upd); m.box.addEventListener('change', upd);
    m.box.addEventListener('click', function (e) {
      var hb = e.target.closest('[data-hd]');
      if (hb) {
        var a = hb.getAttribute('data-hd'), i = +hb.getAttribute('data-i'), tmp;
        if (a.indexOf('k:') === 0) { m.close(); designer(a.slice(2)); return; }
        if (a === 'reset') { items = catalog(kind); reset = true; }
        else {
          reset = false;
          if (a === 'add') items.push({ k: 'x' + Math.random().toString(36).slice(2, 6), l: LL('New item:', 'নতুন আইটেম:'), v: '', s: 'f', b: 0, on: 1 });
          else if (a === 'del') items.splice(i, 1);
          else if (a === 'up' && i > 0) { tmp = items[i]; items[i] = items[i - 1]; items[i - 1] = tmp; }
          else if (a === 'dn' && i < items.length - 1) { tmp = items[i]; items[i] = items[i + 1]; items[i + 1] = tmp; }
        }
        draw(); return;
      }
      var b = e.target.closest('[data-x]'); if (!b) return;
      if (b.getAttribute('data-x') !== '1') { m.close(); return; }
      var apply = applyNow && m.box.querySelector('#hdlApply').checked;
      showLoad('…');
      api('saveHeaderLayout', kind, reset ? '' : JSON.stringify({ items: items })).then(function (cfg) {
        hideLoad(); m.close(); S.cfg = cfg || S.cfg;
        if (apply && S.doc) {
          var el = S.doc.els.filter(function (x) { return x.type === 'header'; })[0];
          if (el) {
            var old = {}; el.fields.forEach(function (f) { if (!old[f.k]) old[f.k] = f; });
            var fresh = baseHeader(S.doc, el.w).fields;
            el.fields = fieldsFrom(layoutOf(kind) || { items: catalog(kind) }, S.doc, fresh).map(function (f) { var o = old[f.k]; if (o && f.k !== 'date') { f.v = o.v; if (o.h) f.h = o.h; } return f; });
            try { commit(); refresh(); } catch (er) {}
          }
        }
        toast(LL('Header saved — new documents use it', 'হেডার সেভ হয়েছে — নতুন ডকুমেন্টে এটি বসবে'), 'ok', 3500);
      }).catch(function (er) { hideLoad(); toast(er.message, 'er', 5000); });
    });
  }

  DO.wsHdr = function () { designer(); };
  if (typeof elSection === 'function') {
    var _elSectionHD = elSection;
    elSection = function (el) {
      var h = _elSectionHD.apply(this, arguments);
      if (el && el.type === 'header') h += '<div class="grp"><div class="btns">' + pbtn('wsHdr', LL('Header designer (choose header items)', 'হেডার ডিজাইনার (হেডারের আইটেম বাছুন)'), 'sliders') + '</div></div>';
      return h;
    };
  }
  var _renderToolsHD = renderTools;
  renderTools = function () {
    var r = _renderToolsHD.apply(this, arguments);
    var tb = $('tools');
    if (tb && S.doc && !S.ro && !tb.querySelector('[data-do="wsHdr"]')) tb.insertAdjacentHTML('beforeend', '<button class="btn" data-do="wsHdr" title="' + esc(LL('Header settings', 'হেডার সেটিংস')) + '" data-tip="' + esc(LL('Header settings', 'হেডার সেটিংস')) + '">' + ic('sliders') + '</button>');
    return r;
  };
  var _renderAdminHD = renderAdmin;
  renderAdmin = function () {
    var r = _renderAdminHD.apply(this, arguments);
    var g = $('adminBody') && $('adminBody').querySelector('.admgrid');
    if (g && !$('hdrCard')) g.insertAdjacentHTML('afterbegin', '<div class="card" id="hdrCard"><h3>🧾 ' + esc(LL('Header designer', 'হেডার ডিজাইনার')) + '</h3><div class="muted">' + esc(LL('Header items of new bills and measurements.', 'নতুন বিল ও মেজারমেন্টের হেডারে কী কী থাকবে।')) + '</div><div class="btns" style="margin-top:8px"><button type="button" class="btn pk" data-hdopen="bill">📄 ' + esc(LL('Bill header', 'বিল হেডার')) + '</button><button type="button" class="btn" data-hdopen="meas">📐 ' + esc(LL('Measurement header', 'মেজারমেন্ট হেডার')) + '</button></div></div>');
    return r;
  };
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-hdopen]'); if (b) designer(b.getAttribute('data-hdopen')); });
})();

/* =====================================================================
 *  PDF ফাইল (v43) — Import পেজের ভেতরে
 *  - ফোল্ডার তৈরি করে ফোল্ডারে ফাইল রাখা, টাইটেল দেখা, অ্যাপের ভেতরেই খুলে দেখা
 *  - আসল ফাইল সরাসরি Storage এ (scs-files/projects/pdf/…), ডাটাবেসে শুধু টাইটেল ও ফোল্ডারের নাম
 * ===================================================================== */
(function () {
  if (typeof S === 'undefined' || typeof showView !== 'function') return;
  var sec = document.getElementById('vImport'), ib = document.getElementById('importBody');
  if (!sec || !ib) return;
  var MAX = 50 * 1048576;
  var P = { tab: 'doc', files: null, folders: [], cur: '', q: '', busy: '' };
  var LL = function (en, bn) { return S.lang === 'bn' ? bn : en; };

  var tabs = document.createElement('div'); tabs.className = 'wrap'; tabs.id = 'impTabs';
  sec.insertBefore(tabs, ib);
  var body = document.createElement('div'); body.className = 'wrap'; body.id = 'pdfBody'; body.style.display = 'none';
  sec.insertBefore(body, ib.nextSibling);

  var css = document.createElement('style');
  css.textContent = '#impTabs{padding-bottom:0;margin-bottom:0}#impTabs .pf-tabs{display:inline-flex;gap:4px;padding:4px;border-radius:14px;background:rgba(148,163,184,.18)}#impTabs button{border:0;background:transparent;color:inherit;font:inherit;font-weight:700;padding:8px 16px;border-radius:11px;cursor:pointer}#impTabs button.on{background:#e91e63;color:#fff}' +
    '#pdfBody .pf-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}#pdfBody .pf-top .inp{flex:1;min-width:160px}#pdfBody .pf-crumb{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-weight:800;margin:6px 0}' +
    '#pdfBody .pf-drop{border:2px dashed #f3a9c7;border-radius:14px;padding:12px;text-align:center;cursor:pointer;margin:8px 0}#pdfBody .pf-drop.over{background:rgba(233,30,99,.08)}' +
    '#pdfBody .pf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;margin:8px 0}#pdfBody .pf-fd{display:flex;gap:10px;align-items:center;padding:12px;border:1px solid rgba(148,163,184,.35);border-radius:14px;cursor:pointer;background:transparent;color:inherit;font:inherit;text-align:left;min-width:0}#pdfBody .pf-fd:hover{border-color:#e91e63}#pdfBody .pf-fd i{font-style:normal;font-size:28px}#pdfBody .pf-fd span{min-width:0}#pdfBody .pf-fd b{display:block;word-break:break-word}#pdfBody .pf-fd small{opacity:.65}' +
    '#pdfBody .pf-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 4px;border-bottom:1px solid rgba(148,163,184,.25)}#pdfBody .pf-row:last-child{border-bottom:0}#pdfBody .pf-ic{width:38px;height:44px;border-radius:8px;background:#e91e63;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;cursor:pointer;flex:none}' +
    '#pdfBody .pf-nm{flex:1;min-width:180px;word-break:break-word;cursor:pointer}#pdfBody .pf-nm b{display:block;font-size:15px}#pdfBody .pf-nm small{opacity:.65}#pdfBody .pf-acts{display:flex;gap:6px;flex-wrap:wrap}' +
    '#pfView{position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.92);display:flex;flex-direction:column}#pfView .pf-vh{display:flex;gap:8px;align-items:center;padding:8px 12px;color:#fff;flex-wrap:wrap}#pfView .pf-vh b{flex:1;min-width:140px;word-break:break-word}#pfView iframe{flex:1;border:0;width:100%;background:#fff}';
  document.head.appendChild(css);

  function $id(x) { return document.getElementById(x); }
  function size(n) { n = Number(n) || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function day(s) { var d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function title(r) { return String(r.name || '').replace(/\.pdf$/i, '') || 'PDF'; }
  function fail(e) { toast((e && e.message) || String(e), 'er', 6000); }
  function names() {
    var m = {}; (P.folders || []).forEach(function (f) { m[f] = 1; }); (P.files || []).forEach(function (r) { if (r.folder) m[r.folder] = 1; });
    return Object.keys(m).sort(function (a, b) { return a.localeCompare(b); });
  }
  function btn(a, id, label, cls, tip) { return '<button type="button" class="btn sm ' + (cls || '') + '" data-pf="' + a + '" data-id="' + esc(id) + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + label + '</button>'; }

  function drawTabs() {
    tabs.innerHTML = '<div class="pf-tabs"><button type="button" data-tab="doc" class="' + (P.tab === 'doc' ? 'on' : '') + '">📝 ' + esc(LL('Documents (Word / HTML)', 'ডকুমেন্ট (Word / HTML)')) + '</button><button type="button" data-tab="pdf" class="' + (P.tab === 'pdf' ? 'on' : '') + '">📁 ' + esc(LL('PDF Files', 'পিডিএফ ফাইল')) + '</button></div>';
    ib.style.display = P.tab === 'doc' ? '' : 'none';
    body.style.display = P.tab === 'pdf' ? '' : 'none';
  }
  tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; P.tab = b.getAttribute('data-tab'); open(); });

  function frame() {
    if (body.getAttribute('data-lang') === S.lang) return;
    body.setAttribute('data-lang', S.lang);
    body.innerHTML = '<div class="card"><div class="pf-top"><input class="inp" id="pfQ" placeholder="' + esc(LL('Search PDF title or folder…', 'পিডিএফের টাইটেল বা ফোল্ডার খুঁজুন…')) + '">' +
      btn('newfolder', '', '📁＋ ' + esc(LL('New folder', 'নতুন ফোল্ডার'))) + btn('pick', '', '⬆ ' + esc(LL('Upload PDF', 'পিডিএফ আপলোড')), 'pk') + '</div>' +
      '<input type="file" id="pfFile" accept="application/pdf,.pdf" multiple hidden>' +
      '<div class="pf-crumb" id="pfCrumb"></div><div class="pf-drop" id="pfDrop"></div><div id="pfFolderList"></div><div id="pfList"></div></div>';
    var drop = $id('pfDrop');
    $id('pfFile').addEventListener('change', function () { var f = [].slice.call(this.files); this.value = ''; upload(f); });
    ['dragenter', 'dragover'].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); e.stopPropagation(); this.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); e.stopPropagation(); this.classList.remove('over'); if (n === 'drop') upload([].slice.call(e.dataTransfer.files)); }); });
    $id('pfQ').value = P.q; $id('pfQ').addEventListener('input', function () { P.q = this.value; list(); });
  }
  body.addEventListener('click', function (e) {
    var t = e.target.closest('[data-pf]');
    if (t) return act(t.getAttribute('data-pf'), t.getAttribute('data-id'));
    if (e.target.closest('#pfDrop')) $id('pfFile').click();
  });

  function list() {
    var el = $id('pfList'); if (!el) return;
    var all = names(), q = P.q.toLowerCase().trim();
    if (P.cur && P.files && all.indexOf(P.cur) < 0) P.cur = '';
    $id('pfCrumb').innerHTML = P.cur ? btn('root', '', '← ' + esc(LL('All folders', 'সব ফোল্ডার'))) + '<span>📂 ' + esc(P.cur) + '</span>' + btn('frename', P.cur, '✏️ ' + esc(LL('Rename', 'নাম বদল'))) + btn('fdel', P.cur, '🗑 ' + esc(LL('Delete folder', 'ফোল্ডার মুছুন'))) : '';
    $id('pfDrop').innerHTML = P.busy ? '<b>' + esc(P.busy) + '</b>' : '<b>⬆ ' + esc(P.cur ? LL('Drop PDF files into “', 'পিডিএফ এখানে ছাড়ুন → ফোল্ডার “') + P.cur + '”' : LL('Drop PDF files here, or click', 'পিডিএফ ফাইল এখানে টেনে ছাড়ুন, বা ক্লিক করুন')) + '</b><div class="muted">' + esc(LL('Saved straight to file storage (up to 50 MB each)', 'সরাসরি ফাইল স্টোরেজে যায় (প্রতিটা ৫০ MB পর্যন্ত)')) + '</div>';
    var fl = $id('pfFolderList');
    fl.innerHTML = (!P.cur && !q && all.length) ? '<div class="pf-grid">' + all.map(function (f) {
      var n = (P.files || []).filter(function (r) { return r.folder === f; }).length;
      return '<button type="button" class="pf-fd" data-pf="enter" data-id="' + esc(f) + '"><i>📁</i><span><b>' + esc(f) + '</b><small>' + n + ' ' + esc(LL('file(s)', 'টা ফাইল')) + '</small></span></button>';
    }).join('') + '</div>' : '';
    if (!P.files) { el.innerHTML = '<div class="muted" style="text-align:center;padding:20px">…</div>'; return; }
    var rows = P.files.filter(function (r) { return q ? (title(r) + ' ' + r.folder).toLowerCase().indexOf(q) >= 0 && (!P.cur || r.folder === P.cur) : r.folder === P.cur; });
    if (!rows.length) {
      el.innerHTML = (!P.cur && !q && all.length) ? '' : '<div class="muted" style="text-align:center;padding:20px">' + esc(q ? LL('Nothing found', 'কিছু পাওয়া যায়নি') : P.cur ? LL('This folder is empty', 'এই ফোল্ডার ফাঁকা') : LL('No PDF uploaded yet', 'এখনো কোনো পিডিএফ আপলোড হয়নি')) + '</div>';
      return;
    }
    el.innerHTML = rows.map(function (r) {
      return '<div class="pf-row"><div class="pf-ic" data-pf="view" data-id="' + esc(r.id) + '">PDF</div><div class="pf-nm" data-pf="view" data-id="' + esc(r.id) + '"><b>' + esc(title(r)) + '</b><small>' + (r.folder && !P.cur ? '📁 ' + esc(r.folder) + ' · ' : '') + size(r.size) + ' · ' + esc(day(r.at)) + (r.by ? ' · ' + esc(r.by) : '') + '</small></div><div class="pf-acts">' +
        btn('view', r.id, '👁 ' + esc(LL('Open', 'খুলুন')), 'pk') + btn('down', r.id, '⬇', '', LL('Download', 'ডাউনলোড')) + btn('edit', r.id, '✏️', '', LL('Change title', 'টাইটেল বদল')) + btn('move', r.id, '📁', '', LL('Move to folder', 'ফোল্ডারে সরান')) + btn('del', r.id, '🗑', '', LL('Delete', 'মুছুন')) + '</div></div>';
    }).join('');
  }
  function load() {
    return api('scsPdfList').then(function (d) { d = d || {}; P.files = d.files || []; P.folders = d.folders || []; list(); }).catch(function (e) { P.files = P.files || []; list(); fail(e); });
  }
  function upload(files) {
    if (P.busy || !files.length) return;
    if (!(window.SCS && SCS.upload)) return fail(new Error('Storage is not available'));
    var into = P.cur, ok = 0, bad = [], chain = Promise.resolve();
    files.forEach(function (f, i) {
      chain = chain.then(function () {
        if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { bad.push(f.name + ' — ' + LL('not a PDF', 'পিডিএফ নয়')); return; }
        if (f.size > MAX) { bad.push(f.name + ' — ' + LL('larger than 50 MB', '৫০ MB এর বেশি')); return; }
        P.busy = LL('Uploading', 'আপলোড হচ্ছে') + ' ' + (i + 1) + '/' + files.length + ': ' + f.name; list();
        var path = 'projects/pdf/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.pdf';
        return SCS.upload(path, f, 'application/pdf').then(function () {
          return api('scsPdfAdd', { name: f.name.replace(/\.pdf$/i, ''), folder: into, size: f.size, path: path }).catch(function (e) { SCS.removeFile(path).catch(function () {}); throw e; });
        }).then(function () { ok++; }).catch(function (e) { bad.push(f.name + ' — ' + ((e && e.message) || e)); });
      });
    });
    P.busy = LL('Uploading…', 'আপলোড হচ্ছে…'); list();
    chain.then(function () {
      P.busy = ''; list();
      if (ok) toast(LL(ok + ' file(s) uploaded', ok + 'টা ফাইল আপলোড হয়েছে'), 'ok');
      if (bad.length) toast(bad.join(' | '), 'er', 9000);
      load();
    });
  }
  function ask(msg, cur) { return (window.SCS && SCS.dialog) ? SCS.dialog('prompt', msg, cur) : Promise.resolve(window.prompt(msg, cur)); }
  /* নিজের ফাইল / ফোল্ডার না হলে অ্যাডমিন লাগে */
  function guarded(run) {
    return run(S.admin ? S.adminPin : '').catch(function (e) {
      if (!/PDF_ADMIN/.test(e && e.message)) throw e;
      return askAdmin().then(function (pin) { if (pin) return run(pin); });
    }).then(load).catch(fail);
  }
  function viewer(r) {
    var mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    var w = mobile ? window.open('', '_blank') : null;   // মোবাইল ব্রাউজার ফ্রেমে PDF দেখায় না
    return SCS.signedUrl(r.path, 3600).then(function (u) {
      if (mobile) { if (w) w.location.href = u; else location.assign(u); return; }
      var o = $id('pfView'); if (o) o.remove();
      o = document.createElement('div'); o.id = 'pfView';
      o.innerHTML = '<div class="pf-vh"><b>📄 ' + esc(title(r)) + '</b><button type="button" class="btn sm" data-v="tab">↗ ' + esc(LL('New tab', 'নতুন ট্যাব')) + '</button><button type="button" class="btn sm pk" data-v="down">⬇ ' + esc(LL('Download', 'ডাউনলোড')) + '</button><button type="button" class="btn sm dn" data-v="x">✕ ' + esc(LL('Close', 'বন্ধ')) + '</button></div><iframe></iframe>';
      o.querySelector('iframe').src = u;
      o.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (!b) return; var k = b.getAttribute('data-v'); if (k === 'x') o.remove(); else if (k === 'tab') window.open(u, '_blank'); else act('down', r.id); });
      document.body.appendChild(o);
    }).catch(function (e) { if (w) w.close(); fail(e); });
  }
  function act(kind, id) {
    if (kind === 'pick') return $id('pfFile').click();
    if (kind === 'root') { P.cur = ''; return list(); }
    if (kind === 'enter') { P.cur = id; P.q = ''; $id('pfQ').value = ''; return list(); }
    if (kind === 'newfolder') {
      return ask(LL('New folder name', 'নতুন ফোল্ডারের নাম'), '').then(function (n) {
        n = String(n || '').trim(); if (!n) return;
        return api('scsPdfFolderAdd', n).then(function (x) { P.cur = x.name; P.q = ''; $id('pfQ').value = ''; return load(); }).catch(fail);
      });
    }
    if (kind === 'frename') {
      return ask(LL('Folder name', 'ফোল্ডারের নাম'), id).then(function (n) {
        n = String(n || '').trim(); if (!n || n === id) return;
        return guarded(function (pin) { return api('scsPdfFolderRename', id, n, pin).then(function (x) { P.cur = x.name; }); });
      });
    }
    if (kind === 'fdel') {
      return confirmBox(LL('Delete this folder? Its files are NOT deleted, they move out of the folder.', 'ফোল্ডার মুছবেন? ভেতরের ফাইল মুছবে না, ফোল্ডারের বাইরে চলে আসবে।') + ' — ' + id, LL('Delete', 'মুছুন'), true).then(function (yes) {
        if (yes) return guarded(function (pin) { return api('scsPdfFolderRemove', id, pin).then(function () { P.cur = ''; }); });
      });
    }
    var r = (P.files || []).filter(function (x) { return x.id === id; })[0]; if (!r) return;
    if (kind === 'view') return viewer(r);
    if (kind === 'down') {
      toast(LL('Downloading…', 'ডাউনলোড হচ্ছে…'), 'ok');
      return SCS.download(r.path).then(function (blob) {
        var a = document.createElement('a'), u = URL.createObjectURL(blob);
        a.href = u; a.download = title(r) + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
      }).catch(fail);
    }
    if (kind === 'edit') {
      return ask(LL('PDF title', 'পিডিএফের টাইটেল'), title(r)).then(function (n) {
        if (n === null || n === undefined || !String(n).trim()) return;
        return guarded(function (pin) { return api('scsPdfEdit', r.id, String(n), r.folder, pin); });
      });
    }
    if (kind === 'move') {
      var m = modal('<h3>' + esc(LL('Move to folder', 'কোন ফোল্ডারে রাখবেন')) + '</h3><div class="muted">' + esc(title(r)) + '</div><select class="inp" id="pfMv" style="margin-top:10px;width:100%"><option value="">' + esc(LL('(no folder)', '(ফোল্ডার ছাড়া)')) + '</option>' + names().map(function (f) { return '<option value="' + esc(f) + '"' + (f === r.folder ? ' selected' : '') + '>📁 ' + esc(f) + '</option>'; }).join('') + '</select><div class="foot"><button class="btn" data-x="0">' + esc(t('cancel')) + '</button><button class="btn pk" data-x="1">' + esc(LL('Move', 'সরান')) + '</button></div>', {});
      return m.box.addEventListener('click', function (e) {
        var b = e.target.closest('[data-x]'); if (!b) return;
        var to = m.box.querySelector('#pfMv').value; m.close();
        if (b.getAttribute('data-x') === '1' && to !== r.folder) guarded(function (pin) { return api('scsPdfEdit', r.id, title(r), to, pin); });
      });
    }
    if (kind === 'del') {
      return confirmBox(LL('Delete this file for good?', 'ফাইলটা পুরোপুরি মুছবেন?') + ' — ' + title(r), LL('Delete', 'মুছুন'), true).then(function (yes) {
        if (!yes) return;
        return guarded(function (pin) {
          return api('scsPdfRemove', r.id, pin).then(function (x) { P.files = P.files.filter(function (q) { return q.id !== r.id; }); list(); if (x && x.path) return SCS.removeFile(x.path).catch(function () {}); });
        });
      });
    }
  }
  function open() { drawTabs(); if (P.tab === 'pdf') { frame(); list(); load(); } }
  var _sv = showView;
  showView = function (name) {
    var out = _sv.apply(this, arguments);
    if (name === 'Import') open();
    return out;
  };
  if (typeof setLang === 'function') {
    var _sl = setLang;
    setLang = function () { var out = _sl.apply(this, arguments); if (S.view === 'Import') open(); return out; };
  }
  drawTabs();
  var H = window.SCS_GAS_HOST;
  if (H && H.onRemoteChange) H.onRemoteChange.push(function () { if (S.view === 'Import' && P.tab === 'pdf' && !P.busy) setTimeout(load, 300); });
})();

/* =====================================================================
 *  টুলবার (v67): কোনো টুল স্ক্রিনের বাইরে যায় না
 *  - ডান কোণে ⚙ সেটিংস আর ⋮ আরও (বিল-মেজারমেন্টের মতো: হিস্টোরি, সেটিংস, বাকি টুল)
 *  - যে টুল এক লাইনে ধরে না সেটা ⋮ এর ভেতরে যায়; স্ক্রিন বড় হলে আবার টুলবারে ফেরে
 *  - আসল বোতামটাই সরানো হয় (#tools এর ভেতরেই থাকে), তাই কাজ আগের মতো
 * ===================================================================== */
(function () {
  if (typeof S === 'undefined' || typeof renderTools !== 'function') return;
  var LL = function (en, bn) { return S.lang === 'bn' ? bn : en; };

  var css = document.createElement('style');
  css.textContent =
    '#tools{overflow:visible!important;flex-wrap:nowrap!important;min-width:0;max-width:100%}' +
    '#tools>*,#tools .tbg>*{flex-shrink:0}#tools .tbg{gap:3px}' +
    '#scsPin{display:flex;gap:4px;margin-left:auto}#scsPin .btn{font-size:16px!important;font-weight:900;min-width:32px}' +
    '#scsOvf{position:fixed;z-index:800;right:6px;display:none;flex-wrap:wrap;align-content:flex-start;gap:4px;width:min(290px,calc(100vw - 12px));overflow-y:auto;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.25);padding:7px}' +
    '#scsOvf.open{display:flex}' +
    '#scsOvf .sep{display:none!important}' +
    '#scsOvf>.btn{flex:1 1 100%;justify-content:flex-start!important;gap:10px;height:34px!important}' +
    '#scsOvf>.btn[data-tip]::after{content:attr(data-tip);font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#scsOvf>select,#scsOvf>input{flex:1 1 auto}' +
    /* a tool's own sub-menu wraps to more lines instead of running off the side */
    '#tbSubRow{flex-wrap:wrap!important;overflow:visible!important;height:auto!important;bottom:auto!important;min-height:100%;padding-top:3px!important;padding-bottom:3px!important}' +
    /* Settings opened over the editor */
    '#vAdmin.ovl{display:block!important;position:fixed;left:0;right:0;top:0;bottom:0;z-index:2500;overflow:auto;background:var(--bg,#fff)}' +
    '#vAdmin .ovbar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 14px;background:var(--card,#fff);border-bottom:1px solid var(--line,#d6dbe3);font-weight:700}' +
    '#vAdmin:not(.ovl) .ovbar{display:none}';
  document.head.appendChild(css);

  /* ---------------- History + Settings ---------------- */
  function cfgClose() { var v = $('vAdmin'); if (v) v.classList.remove('ovl'); }
  function cfgShow() {
    try { renderAdmin(); } catch (e) {}
    var v = $('vAdmin'); if (!v) return;
    if (!v.querySelector('.ovbar')) {
      v.insertAdjacentHTML('afterbegin', '<div class="ovbar"><span>⚙ ' + esc(LL('Settings — signatures, seals, letterhead, numbering…', 'সেটিংস — সিগনেচার, সিল, লেটারহেড, নম্বর…')) + '</span><button type="button" class="btn sm pk">✕ ' + esc(LL('Close', 'বন্ধ')) + '</button></div>');
      v.querySelector('.ovbar button').addEventListener('click', cfgClose);
    }
    v.classList.add('ovl'); v.scrollTop = 0;
  }
  function openSettings() { if (S.admin) cfgShow(); else askAdmin().then(function (p) { if (p) cfgShow(); }); }
  var _showView = showView;
  showView = function () { cfgClose(); closeMore(); return _showView.apply(this, arguments); };
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeMore();
    var v = $('vAdmin'); if (v && v.classList.contains('ovl') && !document.querySelector('.mask')) cfgClose();
  });

  /* ---------------- ⋮ : whatever does not fit ---------------- */
  var moved = [], isOpen = false, mo = null, queued = false;
  function closeMore() { isOpen = false; var p = $('scsOvf'); if (p) p.classList.remove('open'); }
  function placeMore() {
    var tb = $('tools'), p = $('scsOvf'); if (!tb || !p) return;
    var b = tb.getBoundingClientRect().bottom + 4;
    p.style.top = b + 'px'; p.style.maxHeight = Math.max(160, window.innerHeight - b - 8) + 'px';
  }
  function mkBtn(id, icon, tip, fn) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.id = id; b.textContent = icon;
    b.setAttribute('data-tip', tip); b.setAttribute('aria-label', tip);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
    return b;
  }
  function restore() {
    moved.forEach(function (m) {
      if (m.ph.parentNode && m.node.parentNode) m.ph.parentNode.replaceChild(m.node, m.ph);
      else if (m.ph.parentNode) m.ph.parentNode.removeChild(m.ph);
    });
    moved = [];
  }
  function fit() {
    queued = false;
    var tb = $('tools'); if (!tb || !tb.clientWidth) return;
    restore();
    var pin = $('scsPin'), pop = $('scsOvf');
    if (pin) pin.parentNode.removeChild(pin);
    if (pop) pop.parentNode.removeChild(pop);
    if (S.doc && tb.querySelector('button')) {
      pin = document.createElement('div'); pin.id = 'scsPin';
      pin.appendChild(mkBtn('tbSetBtn', '⚙', LL('Settings', 'সেটিংস'), function () { closeMore(); openSettings(); }));
      pin.appendChild(mkBtn('tbMoreBtn', '⋮', LL('More tools', 'আরও টুল'), function () {
        isOpen = !isOpen; $('scsOvf').classList.toggle('open', isOpen); if (isOpen) placeMore();
      }));
      pop = document.createElement('div'); pop.id = 'scsOvf';
      tb.appendChild(pin); tb.appendChild(pop);

      var list = [];
      [].forEach.call(tb.children, function (c) {
        if (c === pin || c === pop || c.id === 'tbSubRow') return;
        if (c.classList.contains('tbg')) [].push.apply(list, c.children); else list.push(c);
      });
      var limit = function () { var s = getComputedStyle(tb); return tb.getBoundingClientRect().right - parseFloat(s.paddingRight || 0) + 1; };
      var i = list.length;
      while (i-- > 0 && pin.getBoundingClientRect().right > limit()) {
        var n = list[i], ph = document.createComment('ovf');
        if (n.tagName === 'BUTTON' && !n.getAttribute('data-tip')) {
          var tip = n.getAttribute('title') || (n.querySelector('span') || {}).textContent;
          if (tip) n.setAttribute('data-tip', tip);
        }
        n.parentNode.replaceChild(ph, n);
        pop.insertBefore(n, pop.firstChild);
        moved.push({ node: n, ph: ph });
      }
      pop.insertBefore(mkBtn('scsOvfCfg', '⚙', LL('Settings', 'সেটিংস'), function () { closeMore(); openSettings(); }), pop.firstChild);
      pop.insertBefore(mkBtn('scsOvfHist', '🕘', LL('History', 'হিস্টোরি'), function () { closeMore(); DO.histOpen(); }), pop.firstChild);
      /* a tool picked from the menu: let it act first, then close the menu */
      pop.addEventListener('click', function (e) { if (e.target.closest('button')) setTimeout(closeMore, 0); });
      if (isOpen) { pop.classList.add('open'); placeMore(); }
    }
    if (mo) mo.takeRecords();
  }
  function later() { if (queued) return; queued = true; setTimeout(fit, 0); }

  function wire() {
    var tb = $('tools'); if (!tb || tb.__scsFit) return; tb.__scsFit = 1;
    mo = new MutationObserver(function (records) {
      var real = records.some(function (r) {
        return [].concat([].slice.call(r.addedNodes), [].slice.call(r.removedNodes)).some(function (n) { return n.nodeType === 1 && n.id !== 'tbSubRow'; });
      });
      if (real) later();
    });
    mo.observe(tb, { childList: true });
    if (window.ResizeObserver) new ResizeObserver(later).observe(tb);
    window.addEventListener('resize', later);
  }
  var _renderTools = renderTools;
  renderTools = function () { closeMore(); var r = _renderTools.apply(this, arguments); wire(); later(); return r; };
  /* bold / italic / align stay highlighted when they sit inside the menu */
  if (typeof syncTb === 'function') {
    var _syncTb = syncTb;
    syncTb = function () {
      _syncTb.apply(this, arguments);
      var el = S.sel && S.doc ? findEl(S.sel) : null; if (!el) return;
      qsa('#scsOvf [data-tbk]').forEach(function (b) { b.classList.toggle('on', !!el[b.getAttribute('data-tbk')]); });
    };
  }
  document.addEventListener('pointerdown', function (e) { if (isOpen && !e.target.closest('#scsOvf,#tbMoreBtn')) closeMore(); }, true);
  wire(); later();
})();

/* বাম পাশের টুল (Header, Text, Table …): দুই কলাম পুরো ধরে; উচ্চতায় না ধরলে বাকিগুলো নিচের ⋮ এ */
(function () {
  var lb = document.getElementById('leftbar'); if (!lb) return;
  var css = document.createElement('style');
  css.textContent =
    '#leftbar.c2{grid-template-columns:repeat(2,minmax(0,1fr))!important;width:108px!important}' +
    '#leftbar .lbb{min-width:0!important;max-width:100%;padding-left:1px!important;padding-right:1px!important}' +
    '#leftbar .lbb span{max-width:100%;overflow-wrap:anywhere;line-height:1.15}' +
    '@media (max-width:900px){#leftbar.c2{width:102px!important}#leftbar.c2 .lbb span{font-size:9px!important}}' +
    '#lbOvf{position:fixed;z-index:800;display:none;grid-template-columns:repeat(3,76px);gap:4px;max-width:calc(100vw - 12px);overflow-y:auto;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.25);padding:6px}' +
    '#lbOvf.open{display:grid}#leftbar #lbMore{grid-column:1/-1;font-size:18px!important;font-weight:900;min-height:30px}';
  document.head.appendChild(css);

  var moved = [], open = false, mo, queued = false;
  function close() { open = false; var p = document.getElementById('lbOvf'); if (p) p.classList.remove('open'); }
  function place() {
    var p = document.getElementById('lbOvf'), m = document.getElementById('lbMore'); if (!p || !m) return;
    var r = lb.getBoundingClientRect();
    p.style.left = Math.min(r.right + 4, window.innerWidth - p.offsetWidth - 6) + 'px';
    p.style.bottom = Math.max(6, window.innerHeight - m.getBoundingClientRect().bottom) + 'px';
    p.style.maxHeight = (window.innerHeight - 20) + 'px';
  }
  function fit() {
    queued = false;
    if (!lb.clientHeight) return;
    var pop = document.getElementById('lbOvf'), more = document.getElementById('lbMore');
    moved.forEach(function (n) { if (pop && n.parentNode === pop) lb.insertBefore(n, pop); });
    moved = [];
    if (pop) pop.parentNode.removeChild(pop);
    if (more) more.parentNode.removeChild(more);
    var items = [].slice.call(lb.children);
    if (lb.scrollHeight > lb.clientHeight + 1) {
      more = document.createElement('button'); more.type = 'button'; more.id = 'lbMore'; more.className = 'lbb'; more.textContent = '⋮';
      more.title = S.lang === 'bn' ? 'আরও টুল' : 'More tools';
      more.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open = !open; document.getElementById('lbOvf').classList.toggle('open', open); if (open) place(); });
      pop = document.createElement('div'); pop.id = 'lbOvf';
      lb.appendChild(more); lb.appendChild(pop);
      var i = items.length;
      while (i-- > 1 && lb.scrollHeight > lb.clientHeight + 1) { pop.insertBefore(items[i], pop.firstChild); moved.unshift(items[i]); }
      pop.addEventListener('click', function (e) { if (e.target.closest('button')) setTimeout(close, 0); });
      if (open) { pop.classList.add('open'); place(); }
    }
    mo.takeRecords();
  }
  function later() { if (queued) return; queued = true; setTimeout(fit, 0); }
  mo = new MutationObserver(later);
  mo.observe(lb, { childList: true });
  if (window.ResizeObserver) new ResizeObserver(later).observe(lb);
  window.addEventListener('resize', function () { close(); later(); });
  document.addEventListener('pointerdown', function (e) { if (open && !e.target.closest('#lbOvf,#lbMore')) close(); }, true);
  later();
})();
