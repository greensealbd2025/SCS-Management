/* =====================================================================
 *  SCS compact document list — SCS Quotation, SCS Workspace, Bill & Measurement
 *  List:    # · number · full title · date · ⋮   (nothing else, no spare space)
 *  Actions: ⋮ at the end of each row, and a bar on top when a row is clicked
 *  Sort:    date, serial, title A→Z / Z→A
 *  Title:   Rename in the ⋮ menu / top bar, or 📝 in the editor toolbar
 *  The app's own buttons are kept (hidden) and clicked by the menu, so they work as before.
 * ===================================================================== */
(function () {
  if (window.__scsDocList) return;
  window.__scsDocList = 1;
  if (typeof S === 'undefined' || typeof api !== 'function') return;

  var tx = function (en, bn) { return S.lang === 'bn' ? bn : en; };
  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  var rowOf = function (id) { return (S.list || []).filter(function (r) { return r.id === id; })[0]; };
  /* an untouched "Subject: …… Bill." is not a title */
  var titleOf = function (r) {
    var s = String((r && r.subject) || '').trim();
    return /[^.…\s]/.test(s.replace(/\bbill\b/i, '')) ? s : '';
  };

  var SORTS = [['sn', 'Serial 1 → 9', 'সিরিয়াল ১ → ৯'], ['snd', 'Serial 9 → 1', 'সিরিয়াল ৯ → ১'],
    ['new', 'Date: new first', 'তারিখ: নতুন আগে'], ['old', 'Date: old first', 'তারিখ: পুরনো আগে'],
    ['az', 'Title A → Z', 'টাইটেল A → Z'], ['za', 'Title Z → A', 'টাইটেল Z → A']];
  var SORT = 'sn';
  try { SORT = localStorage.getItem('scs_doclist_sort') || 'sn'; } catch (e) {}

  var css = el('style');
  css.textContent =
    '#vCompanies,#vArchive{padding-top:6px!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body .h1{font-size:16px!important;margin:0!important;line-height:1.3}' +
    ':is(#companiesBody,#archiveBody).scsc-body .btn{height:30px!important;min-height:0!important;padding:0 9px!important;font-size:12.5px!important;border-radius:8px!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body .btn svg{width:15px!important;height:15px!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body input.inp,:is(#companiesBody,#archiveBody).scsc-body select.inp{height:30px!important;min-height:0!important;padding:0 8px!important;font-size:12.5px!important;border-radius:8px!important}' +
    '.scsc-bar{display:flex!important;flex-wrap:wrap;gap:5px!important;align-items:center;margin:6px 0 0!important}' +
    '.scsc-bar .scopebar,.scsc-bar .kindbar{display:contents!important}' +
    '.scsc-bar #coq,.scsc-bar #rq{flex:1 1 150px!important;min-width:120px!important;width:auto!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body #scsSort{flex:0 0 auto!important;width:158px!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body #cosort,:is(#companiesBody,#archiveBody).scsc-body #allsort{display:none!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body .qcards.scsc-hide{display:none!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc{display:table!important;width:100%!important;table-layout:auto!important;margin-top:6px!important;border-collapse:collapse}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc th,:is(#companiesBody,#archiveBody).scsc-body table.scsc td{padding:3px 6px!important;vertical-align:middle!important;font-size:12.5px;line-height:1.35;max-width:none!important;text-align:left}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-min{width:1%;white-space:nowrap}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-title{white-space:normal!important;vertical-align:middle!important;word-break:break-word;overflow:visible!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-title .tt{font-weight:700}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-title .ph{opacity:.45;font-style:italic}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-title .sub{display:inline;opacity:.55;font-size:11px;margin-left:6px}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .kindtag{padding:0 2px!important;margin-left:3px;border:0!important;background:none!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc tbody tr{cursor:pointer}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc tbody tr.scs-on,:is(#companiesBody,#archiveBody).scsc-body table.scsc tbody tr.scs-on>td{background:rgba(229,0,125,.13)!important}' +
    /* the row's own buttons stay in the page (the menu clicks them) but are not shown */
    ':is(#companiesBody,#archiveBody) table.scsc td.c-act .acts,:is(#companiesBody,#archiveBody) .scs-card .acts{display:none!important}' +
    'button.scs-more{width:30px;height:28px;padding:0;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:900 17px/1 inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}' +
    'button.scs-more:hover{background:#e5007d;color:#fff;border-color:#e5007d}' +
    '.scs-card{position:relative}.scs-card>button.scs-more{position:absolute;top:6px;right:6px;z-index:2}' +
    '#scsMenu{position:fixed;z-index:850;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.28);padding:5px;width:max-content;min-width:210px;max-width:92vw;overflow-y:auto}' +
    '#scsMenu .hd{font-size:11.5px;font-weight:800;opacity:.65;padding:4px 10px 6px;max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#scsMenu button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;color:inherit;font:inherit;font-size:13px;font-weight:700;text-align:left;padding:7px 10px;border-radius:8px;cursor:pointer}' +
    '#scsMenu button:hover{background:rgba(229,0,125,.12)}' +
    '#scsMenu button i{font-style:normal;width:20px;text-align:center;flex:none}' +
    '#scsMenu hr{border:0;border-top:1px solid var(--line);margin:4px 2px}' +
    '#scsMenu .dn,#scsSel .dn{color:#dc2626}' +
    '#scsSel{position:fixed;z-index:45;box-sizing:border-box;background:var(--card);color:var(--ink);border:2px solid #e5007d;border-radius:12px;box-shadow:0 10px 24px rgba(0,0,0,.22);padding:5px 6px}' +
    '#scsSel .hd{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:800;padding:0 2px 4px}' +
    '#scsSel .hd span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#scsSel .hd button{border:0;background:none;color:inherit;font-size:15px;cursor:pointer;padding:0 4px}' +
    '#scsSel .bs{display:flex;flex-wrap:wrap;gap:4px}' +
    '#scsSel .bs button{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:inherit;font:inherit;font-size:12px;font-weight:700;padding:4px 9px;cursor:pointer;white-space:nowrap}' +
    '#scsSel .bs button.dn{color:#dc2626}' +
    '#scsSel .bs button:hover{background:rgba(229,0,125,.12)}' +
    '#scsSel .bs i{font-style:normal}' +
    '@media (max-width:720px){#scsSel .bs{display:grid;grid-template-columns:repeat(6,1fr)}#scsSel .bs button{flex-direction:column;justify-content:center;gap:1px;padding:3px 0;font-size:10px;min-width:0}}' +
    '@media (max-width:720px){' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc thead{display:none}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc,:is(#companiesBody,#archiveBody).scsc-body table.scsc tbody{display:block!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc tr{display:flex!important;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line);padding:3px 0}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td{display:block!important;border:0!important;padding:1px 4px!important;width:auto!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-title{order:5;flex:1 1 100%}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-act{order:4;margin-left:auto}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc tbody tr.scs-on>td{background:transparent!important}}' +
    '#scsTitlePop{position:fixed;z-index:900;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.28);padding:8px;width:min(520px,94vw)}' +
    '#scsTitlePop textarea{width:100%;box-sizing:border-box;min-height:52px;resize:vertical;font:inherit;font-size:14px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:inherit}' +
    '#scsTitlePop .f{display:flex;justify-content:flex-end;align-items:center;gap:6px;margin-top:6px}' +
    '#scsTitlePop .st{margin-right:auto;font-size:12px;opacity:.65}' +
    /* the pink top bar stays at the very top however far the list is scrolled */
    'html,body{height:auto!important;min-height:100%}';
  document.head.appendChild(css);

  /* ---------------- title box (list and toolbar use the same one) ----------------
     whatever is typed is saved by itself: while typing (after a short pause) and when
     the box closes in any way. "Previous title" is the only way back. */
  var popFlush = null;
  function closePop() {
    var p = document.getElementById('scsTitlePop'); if (!p) return;
    var f = popFlush; popFlush = null; if (f) f();
    p.parentNode.removeChild(p);
  }
  function askTitle(anchor, value, save) {
    closePop();
    var clean = function (v) { return String(v || '').replace(/\s+/g, ' ').trim(); };
    var p = el('div'); p.id = 'scsTitlePop';
    var ta = el('textarea'); ta.value = value || ''; ta.maxLength = 300; ta.placeholder = tx('Write the title…', 'টাইটেল লিখুন…');
    var f = el('div', 'f'), state = el('span', 'st'), back = el('button', 'btn sm', tx('Previous title', 'আগের টাইটেল')), ok = el('button', 'btn sm pk', tx('Done', 'ঠিক আছে'));
    back.type = ok.type = 'button'; f.appendChild(state); f.appendChild(back); f.appendChild(ok); p.appendChild(ta); p.appendChild(f);
    document.body.appendChild(p);
    var r = anchor.getBoundingClientRect();
    p.style.left = Math.max(6, Math.min(r.left, window.innerWidth - p.offsetWidth - 6)) + 'px';
    p.style.top = Math.max(6, Math.min(r.bottom + 4, window.innerHeight - p.offsetHeight - 6)) + 'px';
    var last = clean(value), timer = null;
    var flush = function () {
      clearTimeout(timer);
      var v = clean(ta.value); if (v === last) return;
      last = v; save(v); state.textContent = '✓ ' + tx('Saved', 'সেভ হয়েছে');
    };
    popFlush = flush;
    ta.addEventListener('input', function () { clearTimeout(timer); state.textContent = '…'; timer = setTimeout(flush, 900); });
    back.onclick = function () { ta.value = value || ''; closePop(); };
    ok.onclick = closePop;
    ta.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') { e.preventDefault(); closePop(); }
    });
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  document.addEventListener('pointerdown', function (e) { var p = document.getElementById('scsTitlePop'); if (p && !p.contains(e.target)) closePop(); }, true);
  window.addEventListener('pagehide', closePop);
  /* the "Subject: …" line written on the page itself (used when the own title is cleared) */
  function subjectOfDoc(doc) {
    var s = (doc.els || []).filter(function (o) { return o.type === 'text' && o.subj; })[0];
    if (!s) return '';
    var d = new DOMParser().parseFromString(String(s.html || ''), 'text/html');
    return String(d.body.textContent || '').replace(/^\s*Subject\s*[:：\-–]?\s*/i, '').trim().toUpperCase();
  }

  /* saves run one after another, so a later one never collides with an earlier one */
  var queue = Promise.resolve();
  function saveTitle(id, title) {
    var r0 = rowOf(id), before = r0 && r0.subject;
    if (r0) { r0.subject = title; redraw(); }
    queue = queue.then(function () {
      return api('getQuotation', id).then(function (res) {
        var i = res.info, doc = JSON.parse(res.doc);
        if (title) doc.title = title; else delete doc.title;
        var subject = title || subjectOfDoc(doc);
        var meta = { company: i.company || '', contact: i.contact || '', project: i.project || '', subject: subject, total: i.total || 0, dateISO: doc.dateISO || i.date, pages: i.pages || 1 };
        if (i.kind) meta.kind = i.kind;
        return api('saveQuotation', { id: id, no: i.no, doc: JSON.stringify(doc), meta: meta, status: i.status || 'Saved', role: S.admin ? 'admin' : 'user', adminPin: S.adminPin, cid: S.cid, base: i.updatedAt })
          .then(function (out) {
            var r = rowOf(id); if (r) { r.subject = subject; if (out && out.updatedAt) r.updatedAt = out.updatedAt; }
            redraw();
          });
      });
    }).catch(function (e) {
      var r = rowOf(id); if (r) { r.subject = before; redraw(); }
      toast(tx('Title not saved: ', 'টাইটেল সেভ হয়নি: ') + ((e && e.message) || ''), 'er', 5000);
    });
    return queue;
  }

  function renameFromList(id, anchor) {
    var r = rowOf(id); if (!r) return;
    var open = function () {
      askTitle(anchor, titleOf(r), function (v) {
        /* the document open in the editor is changed there, so the two never overwrite each other */
        if (S.doc && S.doc.id === id && !S.ro) { setOpenTitle(v); var row = rowOf(id); if (row) row.subject = v; redraw(); return; }
        saveTitle(id, v);
      });
    };
    if (r.status === 'Final') return askAdmin().then(function (p) { if (p) open(); });
    open();
  }
  function setOpenTitle(v) {
    if (v) S.doc.title = v; else delete S.doc.title;
    commit();
    if (typeof doSave === 'function') { var p = doSave(false); if (p && p.catch) p.catch(function () {}); }
  }
  /* own title wins over the "Subject:" line when the document is saved */
  if (typeof docMeta === 'function') {
    var _docMeta = docMeta;
    docMeta = function () { var m = _docMeta.apply(this, arguments); if (S.doc && S.doc.title) m.subject = S.doc.title; return m; };
  }

  /* ---------------- 📝 in the editor toolbar (one small button, no extra row) ---------------- */
  function toolbarButton() {
    var tb = document.getElementById('tools');
    if (!tb || !S.doc || S.ro || document.getElementById('tbTitleBtn')) return;
    var anchor = document.getElementById('tbRedo'); if (!anchor) return;
    var b = el('button', 'btn', '📝'); b.type = 'button'; b.id = 'tbTitleBtn';
    var cur = S.doc.title || '';
    b.title = cur ? tx('Title: ', 'টাইটেল: ') + cur : tx('Document title', 'ডকুমেন্টের টাইটেল');
    b.setAttribute('data-tip', b.title);
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var now = S.doc.title || '';
      if (!now) { try { now = titleOf({ subject: docMeta().subject }); } catch (x) {} }
      askTitle(b, now, function (v) {
        if (!S.doc || S.ro) return;
        setOpenTitle(v);
        b.title = v ? tx('Title: ', 'টাইটেল: ') + v : tx('Document title', 'ডকুমেন্টের টাইটেল');
        b.setAttribute('data-tip', b.title);
      });
    });
    anchor.parentNode.insertBefore(b, anchor.nextSibling);
  }
  if (typeof renderTools === 'function') {
    var _renderTools = renderTools;
    renderTools = function () { var r = _renderTools.apply(this, arguments); toolbarButton(); return r; };
    toolbarButton();
  }

  /* ---------------- the list itself ---------------- */
  function compare(a, b) {
    var ra = a.r, rb = b.r;
    var serial = function () { return (Number(ra.seq) || 0) - (Number(rb.seq) || 0) || String(ra.no).localeCompare(String(rb.no)); };
    if (SORT === 'snd') return -serial();
    if (SORT === 'new') return String(rb.date).localeCompare(String(ra.date)) || -serial();
    if (SORT === 'old') return String(ra.date).localeCompare(String(rb.date)) || serial();
    if (SORT === 'az' || SORT === 'za') {
      var x = titleOf(ra), y = titleOf(rb);
      if (!x || !y) return (x ? 0 : 1) - (y ? 0 : 1) || serial();
      return (SORT === 'az' ? 1 : -1) * x.localeCompare(y) || serial();
    }
    return serial();
  }
  function order(tbody) {
    var rows = [].slice.call(tbody.children).map(function (tr) { return { tr: tr, r: rowOf(tr.getAttribute('data-scsid')) || {} }; });
    rows.sort(compare);
    rows.forEach(function (x, i) { tbody.appendChild(x.tr); var n = x.tr.querySelector('td.c-sl'); if (n) n.textContent = i + 1; });
  }

  function titleCell(r, showWhere) {
    var td = el('td', 'c-title'), t = titleOf(r);
    td.appendChild(el('span', t ? 'tt' : 'ph', t || tx('(no title)', '(টাইটেল নেই)')));
    if (showWhere) {
      var w = [r.company, r.project].filter(function (v, i, a) { return v && a.indexOf(v) === i; }).join(' › ');
      if (w) td.appendChild(el('span', 'sub', w));
    }
    if (r.status && r.status !== 'Saved' && r.status !== 'Final') td.appendChild(el('span', 'sub', tx('Unfinished', 'অসম্পূর্ণ')));
    return td;
  }

  function compact(table, body) {
    var tbody = table.tBodies[0]; if (!tbody) return false;
    var items = [].slice.call(tbody.rows).map(function (tr) {
      var b = tr.querySelector('[data-id]'), r = b && rowOf(b.getAttribute('data-id'));
      return r ? { tr: tr, r: r } : null;
    });
    if (!items.length || items.some(function (x) { return !x; })) return false;
    var wheres = {};
    items.forEach(function (x) { wheres[(x.r.company || '') + '|' + (x.r.project || '')] = 1; });
    var showWhere = Object.keys(wheres).length > 1, hasCb = false;
    items.forEach(function (x) {
      var cells = [].slice.call(x.tr.cells);
      var cb = cells.filter(function (c) { return c.querySelector('input[type=checkbox]'); })[0];
      var act = cells.filter(function (c) { return c.querySelector('[data-ar]'); }).pop();
      var no = cells.filter(function (c) { return c !== cb && c !== act && x.r.no && c.textContent.indexOf(x.r.no) >= 0; })[0];
      var noTd = el('td', 'c-min c-no');
      if (no) while (no.firstChild) noTd.appendChild(no.firstChild); else noTd.textContent = x.r.no || '—';
      var kt = noTd.querySelector('.kindtag');
      if (kt) { var ico = x.r.kind === 'meas' ? '📐' : '📄'; kt.title = kt.textContent.trim(); kt.textContent = ico; }
      while (x.tr.firstChild) x.tr.removeChild(x.tr.firstChild);
      x.tr.setAttribute('data-scsid', x.r.id);
      if (cb) { hasCb = true; cb.className = 'c-min c-cb'; x.tr.appendChild(cb); }
      x.tr.appendChild(el('td', 'c-min c-sl'));
      x.tr.appendChild(noTd);
      x.tr.appendChild(titleCell(x.r, showWhere));
      x.tr.appendChild(el('td', 'c-min c-date', x.r.date || ''));
      if (!act) act = el('td');
      act.className = 'c-min c-act'; act.appendChild(moreButton(x.r.id)); x.tr.appendChild(act);
    });
    var head = table.tHead && table.tHead.rows[0];
    if (head) {
      var all = head.querySelector('[data-selall]'), allTh = all && all.closest('th');
      while (head.firstChild) head.removeChild(head.firstChild);
      var th = function (text, cls) { var h = el('th', cls || 'c-min', text); head.appendChild(h); return h; };
      if (hasCb) { if (allTh) head.appendChild(allTh); else th(''); }
      th('#'); th(tx('No.', 'নং')); th(tx('Title', 'টাইটেল'), 'c-title'); th(tx('Date', 'তারিখ')); th('');
    }
    table.classList.add('scsc');
    order(tbody);
    var wrap = table.closest('.tbl-wrap');
    [].forEach.call(body.querySelectorAll('.qcards'), function (q) { q.classList.add('scsc-hide'); });
    if (wrap) wrap.style.overflowX = 'visible';
    return true;
  }

  function toolbarRow(body) {
    var q = body.querySelector('#coq, #rq, input.inp[type=search], .filters input, input.inp');
    var old = body.querySelector('#cosort, #allsort');
    var bar = q ? q.parentNode : old ? old.parentNode : null;
    if (!bar || bar === body) return;
    bar.classList.add('scsc-bar');
    ['.kindbar', '.scopebar'].forEach(function (s) {
      var n = body.querySelector(s);
      if (n && n.parentNode !== bar) bar.insertBefore(n, bar.firstChild);
    });
    if (!bar.querySelector('#scsSort')) {
      var sel = el('select', 'inp'); sel.id = 'scsSort'; sel.style.width = 'auto';
      sel.title = tx('Sort', 'সাজান');
      SORTS.forEach(function (s) { var o = el('option', '', tx(s[1], s[2])); o.value = s[0]; sel.appendChild(o); });
      sel.value = SORT;
      sel.addEventListener('change', function (e) {
        e.stopPropagation(); SORT = sel.value;
        try { localStorage.setItem('scs_doclist_sort', SORT); } catch (x) {}
        [].forEach.call(body.querySelectorAll('table.scsc'), function (t) { order(t.tBodies[0]); });
      });
      if (old && old.parentNode === bar) bar.insertBefore(sel, old); else bar.appendChild(sel);
    }
  }

  function apply(body) {
    var done = false;
    [].forEach.call(body.querySelectorAll('table.list:not(.scsc)'), function (t) { if (compact(t, body)) done = true; });
    if (done || body.querySelector('table.scsc')) { body.classList.add('scsc-body'); toolbarRow(body); }
    else body.classList.remove('scsc-body');
    cards(body);
    markRow();
  }

  /* ---------------- ⋮ per row, and the bar for a clicked row ---------------- */
  function moreButton(id) {
    var b = el('button', 'scs-more', '⋮'); b.type = 'button';
    b.title = tx('Options', 'অপশন'); b.setAttribute('data-scsmore', id);
    return b;
  }
  /* tile and card layouts get the same ⋮ in their corner */
  function cards(body) {
    [].forEach.call(body.querySelectorAll('.qtile, .qc'), function (c) {
      if (c.classList.contains('scs-card') || c.closest('.scsc-hide')) return;
      var n = c.getAttribute('data-id') ? c : c.querySelector('[data-id]');
      if (!n || !rowOf(n.getAttribute('data-id'))) return;
      c.classList.add('scs-card'); c.appendChild(moreButton(n.getAttribute('data-id')));
    });
  }
  /* the app's own button does the work when the row has it (PIN checks stay as they are) */
  function run(act, id) {
    var body = document.getElementById(S.view === 'Archive' ? 'archiveBody' : 'companiesBody');
    var b = body && body.querySelector('.acts [data-ar="' + act + '"][data-id="' + id + '"]');
    if (b) b.click(); else if (typeof archiveAction === 'function') archiveAction(act, id);
  }
  function copyTo(id) {
    if (!rowOf(id)) return;
    pickGroupProject(tx('Copy to…', 'কোথায় কপি হবে…'), function (co, pj) {
      var r = rowOf(id); if (!r) return;
      /* dupQuote reads the folder at once, so it is changed only for that moment */
      var c0 = r.company, p0 = r.project;
      r.company = co; r.project = pj || '';
      try { dupQuote(id); } finally { r.company = c0; r.project = p0; }
    });
  }
  function actions(id) {
    var list = [
      ['👁', tx('View', 'দেখুন'), function () { run('view', id); }],
      ['✏️', tx('Edit', 'এডিট'), function () { run('edit', id); }],
      ['🔤', tx('Rename', 'রিনেম'), function (a) { renameFromList(id, a); }]];
    if (typeof openInNewTab === 'function') list.push(['📑', tx('New tab', 'নতুন ট্যাব'), function () { run('newtab', id); }]);
    list.push(null, ['⬇️', tx('PDF', 'PDF ডাউনলোড'), function () { run('pdf', id); }]);
    if (typeof downloadDocx === 'function') list.push(['📃', tx('Word', 'Word ডাউনলোড'), function () { openDoc(id, 'view', function () { setTimeout(function () { downloadDocx('editable'); }, 400); }); }]);
    if (typeof uploadCurrentToTree === 'function') list.push(['☁️', tx('To Drive', 'ড্রাইভে আপলোড'), function () { run('up', id); }]);
    list.push(null, ['📋', tx('Duplicate', 'ডুপ্লিকেট'), function () { run('dup', id); }]);
    if (typeof dupQuote === 'function' && typeof pickGroupProject === 'function') list.push(['🗂️', tx('Copy to…', 'কপি…'), function () { copyTo(id); }]);
    if (typeof moveModal === 'function') list.push(['📁', tx('Move…', 'মুভ…'), function () { run('move', id); }]);
    list.push(null, ['🗑️', tx('Delete', 'ডিলিট'), function () { run('del', id); }, 'dn']);
    return list;
  }
  function nameOf(r) { return (r.no || '') + (titleOf(r) ? ' — ' + titleOf(r) : ''); }
  function actButton(a, anchor, before) {
    var b = el('button', a[3] || ''); b.type = 'button';
    /* the site asks "Delete this?" when the row's real button is clicked; not here as well */
    if (a[3] === 'dn') b.setAttribute('data-scsdel', '1');
    b.appendChild(el('i', '', a[0])); b.appendChild(el('span', '', a[1]));
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (before) before(); a[2](anchor || b); });
    return b;
  }

  var menuFor = null;
  function closeMenu() { var m = document.getElementById('scsMenu'); if (m) m.parentNode.removeChild(m); menuFor = null; }
  function openMenu(anchor, id) {
    var same = menuFor === anchor; closeMenu();
    var r = rowOf(id); if (same || !r) return;
    var m = el('div'); m.id = 'scsMenu';
    m.appendChild(el('div', 'hd', nameOf(r)));
    actions(id).forEach(function (a) { m.appendChild(a ? actButton(a, anchor, closeMenu) : el('hr')); });
    document.body.appendChild(m); menuFor = anchor;
    /* below the button, above it when there is more room there; never off the screen */
    var box = anchor.getBoundingClientRect(), h = m.offsetHeight;
    var below = window.innerHeight - box.bottom - 8, above = box.top - 8;
    var top = h <= below ? box.bottom + 4 : h <= above ? box.top - h - 4 : Math.max(6, (window.innerHeight - h) / 2);
    m.style.top = top + 'px';
    m.style.maxHeight = (window.innerHeight - 12) + 'px';
    m.style.left = Math.max(6, Math.min(box.right - m.offsetWidth, window.innerWidth - m.offsetWidth - 6)) + 'px';
  }
  /* on window, in the capture phase: a ⋮ on a tile must not also open the document */
  window.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-scsmore]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    openMenu(b, b.getAttribute('data-scsmore'));
  }, true);
  document.addEventListener('pointerdown', function (e) { if (menuFor && !e.target.closest('#scsMenu,[data-scsmore]')) closeMenu(); }, true);
  window.addEventListener('scroll', function (e) { if (menuFor && !(e.target && e.target.id === 'scsMenu')) closeMenu(); }, true);
  window.addEventListener('resize', closeMenu);

  var sel = null, selTimer = null;
  function selRow() {
    var rows = document.querySelectorAll('table.scsc tr[data-scsid="' + sel + '"]');
    for (var i = 0; i < rows.length; i++) if (rows[i].getClientRects().length) return rows[i];
    return null;
  }
  function markRow() {
    [].forEach.call(document.querySelectorAll('table.scsc tr[data-scsid]'), function (tr) { tr.classList.toggle('scs-on', tr.getAttribute('data-scsid') === sel); });
  }
  function clearSel() {
    sel = null; clearInterval(selTimer);
    var b = document.getElementById('scsSel'); if (b) b.parentNode.removeChild(b);
    markRow();
  }
  /* right under the pink menu bar, as wide as the list */
  function placeSel() {
    var bar = document.getElementById('scsSel'); if (!bar) return;
    var tr = selRow(); if (!tr || !rowOf(sel)) { clearSel(); return; }
    var nav = document.querySelector('#app .nav') || document.querySelector('.nav');
    var top = nav && nav.getClientRects().length ? Math.max(0, nav.getBoundingClientRect().bottom) : 0;
    var box = tr.closest('table').getBoundingClientRect();
    bar.style.top = (top + 3) + 'px';
    bar.style.left = Math.max(4, box.left) + 'px';
    bar.style.width = Math.min(box.width, window.innerWidth - 8) + 'px';
    var hd = bar.querySelector('.hd span'), name = nameOf(rowOf(sel));
    if (hd.textContent !== name) hd.textContent = name;
  }
  function select(id) {
    clearSel(); closeMenu();
    var r = rowOf(id); if (!r) return;
    sel = id; markRow();
    var bar = el('div'); bar.id = 'scsSel';
    var hd = el('div', 'hd'), x = el('button', '', '✕'); x.type = 'button'; x.title = tx('Close', 'বন্ধ'); x.onclick = clearSel;
    hd.appendChild(el('span', '', nameOf(r))); hd.appendChild(x); bar.appendChild(hd);
    var bs = el('div', 'bs');
    actions(id).forEach(function (a) { if (a) bs.appendChild(actButton(a)); });
    bar.appendChild(bs); document.body.appendChild(bar);
    placeSel();
    /* the bar must not hide the row that was just clicked */
    var tr = selRow(); if (tr) { var over = bar.getBoundingClientRect().bottom + 4 - tr.getBoundingClientRect().top; if (over > 0) window.scrollBy(0, -over); }
    selTimer = setInterval(placeSel, 400);
  }
  window.addEventListener('scroll', placeSel, { passive: true });
  window.addEventListener('resize', placeSel);
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (menuFor) closeMenu(); else if (sel && !document.getElementById('scsTitlePop')) clearSel(); });
  ['companiesBody', 'archiveBody'].forEach(function (id) {
    var body = document.getElementById(id); if (!body) return;
    body.addEventListener('click', function (e) {
      var tr = e.target.closest('table.scsc tbody tr[data-scsid]');
      if (!tr || e.target.closest('input,button,a,label,select,[data-ar],.c-cb')) return;
      if (sel === tr.getAttribute('data-scsid')) clearSel(); else select(tr.getAttribute('data-scsid'));
    });
  });

  /* a copy of a measurement stays a measurement (the app's duplicate left the kind out) */
  var _api = api;
  api = function (name, p) {
    if (name === 'saveQuotation' && p && p.meta && !p.meta.kind) {
      try { var k = JSON.parse(p.doc).kind; if (k) p.meta.kind = k; } catch (e) {}
    }
    return _api.apply(this, arguments);
  };
  var watched = [];
  function redraw() {
    var v = S.view;
    if (v === 'Archive' && typeof renderArchive === 'function') renderArchive();
    else if (v === 'Companies' && typeof renderCompanies === 'function') renderCompanies();
  }
  ['companiesBody', 'archiveBody'].forEach(function (id) {
    var body = document.getElementById(id); if (!body) return;
    var busy = false;
    var mo = new MutationObserver(function () {
      if (busy) return; busy = true;
      try { apply(body); } catch (e) { console.warn('doclist', e); }
      mo.takeRecords(); busy = false;
    });
    mo.observe(body, { childList: true, subtree: true });
    watched.push(body);
    try { apply(body); mo.takeRecords(); } catch (e) { console.warn('doclist', e); }
  });

  /* ---------------- menu bar: no gap above it ---------------- */
  function stickNav() {
    var n = document.querySelector('#app .nav') || document.querySelector('.nav'); if (!n) return;
    var h = document.querySelector('header.top');
    var v = h && getComputedStyle(h).display !== 'none' ? Math.floor(h.getBoundingClientRect().height) : 0;
    n.style.setProperty('top', v + 'px', 'important');
  }
  stickNav();
  window.addEventListener('resize', stickNav);
  window.addEventListener('scroll', stickNav, { passive: true });
  if (window.ResizeObserver && document.querySelector('header.top')) new ResizeObserver(stickNav).observe(document.querySelector('header.top'));
  new MutationObserver(stickNav).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* ---------------------------------------------------------------
   *  Toolbar: nothing can get lost off the right edge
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
      '#tbMoreBtn{position:sticky;right:0;margin-left:auto;z-index:15;font-size:18px!important;font-weight:900;min-width:34px;background:var(--card);box-shadow:-10px 0 10px -4px var(--card),9px 0 0 0 var(--card),14px 0 0 0 var(--card)}' +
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
      m.style.display = 'none';
      if ($('tbHistBtn') || $('tbCfgBtn') || tb.scrollWidth > tb.clientWidth + 1) m.style.display = '';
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
      if (window.ResizeObserver) new ResizeObserver(keepMore).observe(tb);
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
})();
