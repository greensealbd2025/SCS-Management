/* =====================================================================
 *  SCS compact document list — SCS Quotation, SCS Workspace, Bill & Measurement
 *  List:    # · number · full title · date · buttons   (nothing else, no spare space)
 *  Sort:    date, serial, title A→Z / Z→A
 *  Title:   edit from the list (click it) or from the editor toolbar (📝)
 *  The app's own checkboxes and buttons are moved, not rebuilt, so they work as before.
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
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-title{white-space:normal!important;vertical-align:middle!important;word-break:break-word;overflow:visible!important;cursor:text}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-title .tt{font-weight:700}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-title .ph{opacity:.45;font-style:italic}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-title .sub{display:inline;opacity:.55;font-size:11px;margin-left:6px}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-title .pen{opacity:.35;margin-left:5px;font-size:11px}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-title:hover .pen{opacity:1;color:#e5007d}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .kindtag{padding:0 2px!important;margin-left:3px;border:0!important;background:none!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .acts{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;max-width:none!important;gap:2px!important;margin:0!important;padding:0!important;justify-content:flex-end;width:max-content;margin-left:auto!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .acts .btn{flex:0 0 auto!important;width:26px!important;height:26px!important;min-width:0!important;padding:0!important;justify-content:center;font-size:13px!important;overflow:hidden}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .acts .btn:has(svg){font-size:0!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .acts .btn svg{width:14px!important;height:14px!important}' +
    '@media (max-width:720px){' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc thead{display:none}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc,:is(#companiesBody,#archiveBody).scsc-body table.scsc tbody{display:block!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc tr{display:flex!important;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line);padding:3px 0}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td{display:block!important;border:0!important;padding:1px 4px!important;width:auto!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-title{order:5;flex:1 1 100%}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-act{order:6;flex:1 1 100%;overflow-x:auto}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .acts{justify-content:flex-start}}' +
    '#scsTitlePop{position:fixed;z-index:900;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.28);padding:8px;width:min(520px,94vw)}' +
    '#scsTitlePop textarea{width:100%;box-sizing:border-box;min-height:52px;resize:vertical;font:inherit;font-size:14px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:inherit}' +
    '#scsTitlePop .f{display:flex;justify-content:flex-end;gap:6px;margin-top:6px}';
  document.head.appendChild(css);

  /* ---------------- title box (list and toolbar use the same one) ---------------- */
  function closePop() { var p = document.getElementById('scsTitlePop'); if (p) p.parentNode.removeChild(p); }
  function askTitle(anchor, value, done) {
    closePop();
    var p = el('div'); p.id = 'scsTitlePop';
    var ta = el('textarea'); ta.value = value || ''; ta.maxLength = 300; ta.placeholder = tx('Write the title…', 'টাইটেল লিখুন…');
    var f = el('div', 'f'), no = el('button', 'btn sm', tx('Cancel', 'বাতিল')), ok = el('button', 'btn sm pk', tx('Save title', 'টাইটেল সেভ'));
    no.type = ok.type = 'button'; f.appendChild(no); f.appendChild(ok); p.appendChild(ta); p.appendChild(f);
    document.body.appendChild(p);
    var r = anchor.getBoundingClientRect();
    p.style.left = Math.max(6, Math.min(r.left, window.innerWidth - p.offsetWidth - 6)) + 'px';
    p.style.top = Math.max(6, Math.min(r.bottom + 4, window.innerHeight - p.offsetHeight - 6)) + 'px';
    var save = function () { var v = ta.value.replace(/\s+/g, ' ').trim(); closePop(); done(v); };
    no.onclick = closePop; ok.onclick = save;
    ta.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); }
      if (e.key === 'Escape') closePop();
    });
    ta.focus(); ta.select();
  }
  document.addEventListener('pointerdown', function (e) { var p = document.getElementById('scsTitlePop'); if (p && !p.contains(e.target)) closePop(); }, true);

  /* the "Subject: …" line written on the page itself (used when the own title is cleared) */
  function subjectOfDoc(doc) {
    var s = (doc.els || []).filter(function (o) { return o.type === 'text' && o.subj; })[0];
    if (!s) return '';
    var d = new DOMParser().parseFromString(String(s.html || ''), 'text/html');
    return String(d.body.textContent || '').replace(/^\s*Subject\s*[:：\-–]?\s*/i, '').trim().toUpperCase();
  }

  function saveTitle(id, title) {
    var run = function () {
      showLoad('…');
      return api('getQuotation', id).then(function (res) {
        var i = res.info, doc = JSON.parse(res.doc);
        if (title) doc.title = title; else delete doc.title;
        var subject = title || subjectOfDoc(doc);
        var meta = { company: i.company || '', contact: i.contact || '', project: i.project || '', subject: subject, total: i.total || 0, dateISO: doc.dateISO || i.date, pages: i.pages || 1 };
        if (i.kind) meta.kind = i.kind;
        return api('saveQuotation', { id: id, no: i.no, doc: JSON.stringify(doc), meta: meta, status: i.status || 'Saved', role: S.admin ? 'admin' : 'user', adminPin: S.adminPin, cid: S.cid, base: i.updatedAt })
          .then(function (out) {
            var r = rowOf(id); if (r) { r.subject = subject; if (out && out.updatedAt) r.updatedAt = out.updatedAt; }
            hideLoad(); redraw(); toast(tx('Title saved', 'টাইটেল সেভ হয়েছে'), 'ok', 2000);
          });
      }).catch(function (e) { hideLoad(); toast((e && e.message) || 'Failed', 'er', 4000); });
    };
    var row = rowOf(id);
    if (row && row.status === 'Final') return askAdmin().then(function (p) { if (p) run(); });
    return run();
  }

  function editFromList(id, anchor) {
    var r = rowOf(id); if (!r) return;
    askTitle(anchor, titleOf(r), function (v) {
      if (v === titleOf(r)) return;
      /* the document open in the editor is changed there, so the two never overwrite each other */
      if (S.doc && S.doc.id === id && !S.ro) { setOpenTitle(v); r.subject = v; redraw(); return; }
      saveTitle(id, v);
    });
  }
  function setOpenTitle(v) {
    if (v) S.doc.title = v; else delete S.doc.title;
    commit();
    if (typeof doSave === 'function') { var p = doSave(true); if (p && p.catch) p.catch(function () {}); }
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
        toast(tx('Title saved', 'টাইটেল সেভ হয়েছে'), 'ok', 2000);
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
    td.appendChild(el('span', t ? 'tt' : 'ph', t || tx('write title…', 'টাইটেল লিখুন…')));
    td.appendChild(el('span', 'pen', '✎'));
    if (showWhere) {
      var w = [r.company, r.project].filter(function (v, i, a) { return v && a.indexOf(v) === i; }).join(' › ');
      if (w) td.appendChild(el('span', 'sub', w));
    }
    if (r.status && r.status !== 'Saved' && r.status !== 'Final') td.appendChild(el('span', 'sub', tx('Unfinished', 'অসম্পূর্ণ')));
    td.title = tx('Click to edit the title', 'টাইটেল বদলাতে ক্লিক করুন');
    td.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); editFromList(r.id, td); });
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
      if (act) { act.className = 'c-min c-act'; x.tr.appendChild(act); }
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
  }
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
})();
