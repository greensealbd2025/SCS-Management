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

  var _renderToolsH = renderTools;
  renderTools = function () {
    _renderToolsH.apply(this, arguments);
    var tb = $('tools'); if (!tb || !S.doc || $('tbHistBtn')) return;
    var html = '<button class="btn" id="tbHistBtn" data-do="histOpen" title="' + esc(L('History — all saved bills & measurements', 'হিস্টোরি — সব সেভ করা বিল ও মেজারমেন্ট')) + '">🕘 ' + esc(L('History', 'হিস্টোরি')) + '</button>' +
      '<button class="btn" id="tbCfgBtn" data-do="cfgOpen" title="' + esc(L('Settings — default signatures, seals, letterhead, numbering', 'সেটিংস — ডিফল্ট সিগনেচার, সিল, লেটারহেড, নম্বর')) + '">⚙ ' + esc(L('Settings', 'সেটিংস')) + '</button>';
    var ref = $('tbCutBtn') || $('tbPSBtn'); if (ref) ref.insertAdjacentHTML('beforebegin', html); else tb.insertAdjacentHTML('beforeend', html);
  };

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
  /* ---------------------------------------------------------------
   *  7) Toolbar: nothing can get lost off the right edge
   *     - the bar scrolls: finger swipe, mouse drag, mouse wheel
   *     - a ⋮ button stays at the right corner: History, Settings
   *       and every tool that does not fit on the screen
   * ------------------------------------------------------------- */
  (function () {
    var tst = document.createElement('style');
    tst.textContent =
      '.tools{overflow-x:auto!important;overflow-y:hidden!important;flex-wrap:nowrap!important;min-width:0;max-width:100%;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain}' +
      '.tools::-webkit-scrollbar{display:none}' +
      '.tools>*{flex-shrink:0}' +
      '.tools #tbHistBtn,.tools #tbCfgBtn{display:none!important}' +
      '#tbMoreBtn{position:sticky;right:0;margin-left:auto;z-index:15;font-size:18px!important;font-weight:900;min-width:34px;background:var(--card);box-shadow:-10px 0 10px -4px var(--card)}' +
      '#tbMorePop{position:fixed;z-index:800;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.25);padding:6px;min-width:210px;max-width:92vw;overflow-y:auto}' +
      '#tbMorePop button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;color:inherit;font:inherit;font-size:13px;font-weight:700;text-align:left;padding:9px 10px;border-radius:8px;cursor:pointer}' +
      '#tbMorePop button:hover{background:rgba(229,0,125,.12)}' +
      '#tbMorePop i{font-style:normal;width:22px;display:inline-flex;justify-content:center;flex:none}' +
      '#tbMorePop i svg{width:16px;height:16px}' +
      '#tbMorePop hr{border:0;border-top:1px solid var(--line);margin:5px 2px}';
    document.head.appendChild(tst);

    function closeMore() { var p = $('tbMorePop'); if (p) p.parentNode.removeChild(p); }
    function offScreen(tb, more) {
      var box = tb.getBoundingClientRect(), lim = more.getBoundingClientRect().left;
      return qsa('button', tb).filter(function (b) {
        if (b === more || b.id === 'tbHistBtn' || b.id === 'tbCfgBtn' || b.closest('#tbSubRow')) return false;
        var r = b.getBoundingClientRect();
        return r.width > 0 && (r.right > lim + 1 || r.left < box.left - 1);
      });
    }
    function label(b) { return b.getAttribute('data-tip') || b.getAttribute('title') || b.textContent.trim() || b.id; }
    function openMore() {
      if ($('tbMorePop')) { closeMore(); return; }
      var tb = $('tools'), more = $('tbMoreBtn'); if (!tb || !more) return;
      var pop = document.createElement('div'); pop.id = 'tbMorePop';
      function add(icon, text, fn) {
        var b = document.createElement('button'); b.type = 'button';
        b.innerHTML = '<i></i><span></span>';
        b.firstChild.innerHTML = icon; b.lastChild.textContent = text;
        b.addEventListener('click', function () { closeMore(); setTimeout(fn, 0); });
        pop.appendChild(b);
      }
      if ($('tbHistBtn')) add('🕘', L('History', 'হিস্টোরি'), function () { var x = $('tbHistBtn'); if (x) x.click(); });
      if ($('tbCfgBtn')) add('⚙', L('Settings', 'সেটিংস'), function () { var x = $('tbCfgBtn'); if (x) x.click(); });
      var rest = offScreen(tb, more);
      if (rest.length && pop.childNodes.length) pop.appendChild(document.createElement('hr'));
      rest.forEach(function (x) {
        var svg = x.querySelector('svg'), own = '';
        [].forEach.call(x.childNodes, function (n) { if (n.nodeType === 3) own += n.nodeValue; });
        var icon = svg ? svg.outerHTML : esc(own.trim() || x.textContent.trim().slice(0, 3));
        add(icon, label(x), function () {
          /* bring the tool into view first, so its own menu opens on screen */
          x.scrollIntoView({ block: 'nearest', inline: 'center' });
          x.click();
        });
      });
      if (!pop.childNodes.length) return;
      document.body.appendChild(pop);
      var r = more.getBoundingClientRect();
      pop.style.top = (r.bottom + 6) + 'px';
      pop.style.right = Math.max(6, window.innerWidth - r.right) + 'px';
      pop.style.maxHeight = Math.max(140, window.innerHeight - r.bottom - 16) + 'px';
    }
    document.addEventListener('pointerdown', function (e) { if ($('tbMorePop') && !e.target.closest('#tbMorePop,#tbMoreBtn')) closeMore(); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMore(); });
    window.addEventListener('resize', closeMore);

    function keepMore() {
      var tb = $('tools'); if (!tb) return;
      var m = $('tbMoreBtn');
      if (!tb.querySelector('button:not(#tbMoreBtn)')) { if (m) m.parentNode.removeChild(m); return; }
      if (!m) {
        m = document.createElement('button'); m.type = 'button'; m.className = 'btn'; m.id = 'tbMoreBtn'; m.textContent = '⋮';
        m.title = L('More — History, Settings, other tools', 'আরও — হিস্টোরি, সেটিংস, বাকি টুল');
        m.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openMore(); });
      }
      /* stays the last item (the open sub-menu row is positioned, so it does not count) */
      var last = tb.lastElementChild; if (last && last.id === 'tbSubRow') last = last.previousElementSibling;
      if (last !== m) tb.appendChild(m);
    }

    /* mouse: wheel and drag scroll the bar (touch swipes natively) */
    var drag = null, dragged = false;
    function wire(tb) {
      if (tb.__scsScroll) return; tb.__scsScroll = 1;
      tb.addEventListener('wheel', function (e) {
        if (e.target.closest('#tbSubRow,select,input') || tb.scrollWidth <= tb.clientWidth) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tb.scrollLeft += e.deltaY; e.preventDefault(); }
      }, { passive: false });
      tb.addEventListener('pointerdown', function (e) {
        dragged = false;
        if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('select,input,#tbSubRow')) return;
        drag = { x: e.clientX, s: tb.scrollLeft };
      });
      window.addEventListener('pointermove', function (e) {
        if (!drag) return;
        if (!(e.buttons & 1)) { drag = null; return; }
        var dx = e.clientX - drag.x;
        if (Math.abs(dx) > 6) dragged = true;
        if (dragged) tb.scrollLeft = drag.s - dx;
      });
      window.addEventListener('pointerup', function () { drag = null; });
      tb.addEventListener('click', function (e) { if (dragged) { dragged = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
      new MutationObserver(keepMore).observe(tb, { childList: true });
    }

    var _renderToolsM = renderTools;
    renderTools = function () {
      closeMore();
      var r = _renderToolsM.apply(this, arguments);
      var tb = $('tools'); if (tb) { wire(tb); keepMore(); }
      return r;
    };
    if ($('tools')) { wire($('tools')); keepMore(); }

    /* the sub-menu row of a tool has to follow the scroll position of the bar */
    var _popMenuS = popMenu;
    popMenu = function (anchor, items) {
      var r = _popMenuS.apply(this, arguments);
      var row = $('tbSubRow'), tb = anchor && anchor.closest ? anchor.closest('#tools') : null;
      if (!row || !tb) return r;
      var ar = anchor.getBoundingClientRect(), tr = tb.getBoundingClientRect();
      row.style.left = '0px'; row.style.right = 'auto'; row.style.width = 'auto'; row.style.maxWidth = tr.width + 'px';
      var w = Math.min(row.scrollWidth + 4, tr.width), left = Math.max(0, Math.min(ar.left - tr.left, tr.width - w));
      row.style.left = (left + tb.scrollLeft) + 'px';
      row.style.maxWidth = (tr.width - left) + 'px';
      return r;
    };
  })();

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
  setTimeout(function () { var dl = document.createElement('script'); dl.src = '../../assets/scs-doclist.js?v=54'; document.head.appendChild(dl); }, 0);

  /* day · month name · year pickers (same file the other Projects pages use) */
  if (!window.__scsDP) { var dp = document.createElement('script'); dp.src = '../../assets/scs-datepick.js'; document.head.appendChild(dp); }
})();
