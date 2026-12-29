/* =====================================================================
 *  SCS compact document list — SCS Quotation, SCS Workspace, Bill & Measurement
 *  List:    # · number · full title · date   (nothing else, no spare space)
 *  Actions: click a row: icons appear in the empty space beside the heading (name on hover)
 *  Sort:    date, serial, title A→Z / Z→A
 *  Title:   Rename in that icon bar, or 📝 in the editor toolbar
 *  The app's own buttons are kept (hidden) and clicked by the icons, so they work as before.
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
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-title .tt.auto{font-weight:600;opacity:.78}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .c-title .sub{display:inline;opacity:.55;font-size:11px;margin-left:6px}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc .kindtag{padding:0 2px!important;margin-left:3px;border:0!important;background:none!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc tbody tr{cursor:pointer}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc tbody tr.scs-on,:is(#companiesBody,#archiveBody).scsc-body table.scsc tbody tr.scs-on>td{background:rgba(229,0,125,.13)!important}' +
    /* the row's own buttons stay in the page (the icons click them) but are not shown */
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-act{display:none!important}' +
    '#scsSel{position:fixed;z-index:45;box-sizing:border-box;display:flex;align-items:center;gap:6px;width:max-content;max-width:calc(100vw - 8px);background:var(--card);color:var(--ink);border:1.5px solid #e5007d;border-radius:11px;box-shadow:0 6px 18px rgba(0,0,0,.18);padding:3px 5px}' +
    '#scsSel .hd{font-size:12px;font-weight:800;white-space:nowrap;padding:0 3px}' +
    '#scsSel .bs{display:flex;flex-wrap:wrap;gap:2px}' +
    '#scsSel button{position:relative;display:inline-flex;align-items:center;justify-content:center;width:31px;height:30px;padding:0;border:0;border-radius:8px;background:none;color:inherit;font:inherit;font-size:16px;line-height:1;cursor:pointer;flex:none}' +
    '#scsSel button:hover{background:rgba(229,0,125,.14)}' +
    '#scsSel button i{font-style:normal;display:flex}' +
    '#scsSel button svg{width:19px;height:19px}' +
    '#scsSel button>span{display:none}' +
    '#scsSel button.dn:hover{background:rgba(220,38,38,.18)}' +
    /* the name of an icon shows as soon as the mouse is on it */
    '@media (hover:hover){#scsSel button:hover::after{content:attr(data-n);position:absolute;top:calc(100% + 7px);left:50%;transform:translateX(-50%);background:#111827;color:#fff;font-size:11.5px;font-weight:700;line-height:1;padding:6px 8px;border-radius:6px;white-space:nowrap;pointer-events:none;z-index:5}}' +
    /* a phone has no mouse: the names stay under the icons */
    '@media (max-width:720px){#scsSel .hd{display:none}#scsSel{align-items:flex-start}#scsSel .bs{display:grid;grid-template-columns:repeat(6,1fr);flex:1}#scsSel>div.bs button{width:auto;height:auto;flex-direction:column;gap:2px;padding:3px 0;min-width:0}#scsSel>div.bs button>span{display:block;font-size:9.5px;font-weight:700;white-space:nowrap}}' +
    '@media (max-width:720px){' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc thead{display:none}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc,:is(#companiesBody,#archiveBody).scsc-body table.scsc tbody{display:block!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc tr{display:flex!important;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line);padding:3px 0}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td{display:block!important;border:0!important;padding:1px 4px!important;width:auto!important}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-title{order:5;flex:1 1 100%}' +
    ':is(#companiesBody,#archiveBody).scsc-body table.scsc td.c-title .tt{cursor:pointer}' +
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

  /* ---------------- no title written: show the important things inside the document ----------------
     the list has no document body, so untitled rows are read one by one and the result is remembered */
  var AUTO = {};
  try { AUTO = JSON.parse(localStorage.getItem('scs_doclist_auto') || '{}') || {}; } catch (e) {}
  var plain = function (html) { var d = new DOMParser().parseFromString(String(html == null ? '' : html).replace(/<(br|\/div|\/p|\/li)[^>]*>/gi, '$&\n'), 'text/html'); return String(d.body.textContent || ''); };
  var tidy = function (s) { return String(s || '').replace(/\s+/g, ' ').replace(/^[\s:：\-–•*.,]+|[\s:：\-–,]+$/g, '').trim(); };
  var DULL = /^(to\b|date\b|ref\b|dear\b|sir\b|madam\b|subject\b|sub\b|attn\b|attention\b|thank|sincerely|yours|best regards|regards|we |with reference|reference\b|the (managing|manager|director|engineer|chairman)|managing director|swarup construction|prepared by|checked by|approved by|received by|page \d|in word|total\b|grand total|note\b|terms)/i;
  var HEADWORD = /^(s\.?l\.?|serial|description( of .*)?|particulars?|item( name)?|name|qty|quantity|unit|rate|amount|total|size|sizes?|remarks?|no\.?|nos|length|width|height|area|sft|cft|rft|taka|tk|location|work|details)( *\(.*\))?$/i;
  var useful = function (s) { return s.length > 3 && s.length < 160 && /[A-Za-zঀ-৿]{3}/.test(s) && !DULL.test(s) && !/…|\.{4,}/.test(s) && !/^=/.test(s); };
  function importantOf(doc) {
    var tagged = [], head = [], items = [], lines = [];
    (doc.els || []).forEach(function (o) {
      if (!o) return;
      if (o.type === 'header') (o.fields || []).forEach(function (f) {
        var v = tidy(plain(f.v));
        if (/project|subject|work|client|company|to|name|att/i.test(String(f.k) + ' ' + String(f.l)) && useful(v)) head.push(v);
      });
      else if (o.type === 'text') {
        var raw = String(o.html || ''), m, rx = /<span[^>]*data-tag="(\w+)"[^>]*>([\s\S]*?)<\/span>/g;
        while ((m = rx.exec(raw))) { var tv = tidy(plain(m[2])); if (tv) tagged.push(tv); }
        plain(raw).split('\n').forEach(function (l) {
          var s = tidy(l.replace(/^\s*(Subject|Sub|Project( Name)?)\s*[:：\-–]/i, ''));
          if (useful(s)) lines.push(s);
        });
      } else if (o.type === 'table' && o.t && o.t.rows) o.t.rows.forEach(function (row) {
        var best = '';
        (row.cells || []).forEach(function (c) { var s = c && c.t != null && String(c.t).charAt(0) !== '=' ? tidy(plain(c.t)) : ''; if (s.length > best.length && useful(s) && !HEADWORD.test(s)) best = s; });
        if (best) items.push(best);
      });
    });
    var out = [], seen = {};
    tagged.concat(head.slice(0, 2), items.slice(0, 2), lines).forEach(function (s) {
      var k = s.toLowerCase();
      if (out.length < 3 && !seen[k]) { seen[k] = 1; out.push(s); }
    });
    var text = out.join(' · ');
    return text.length > 150 ? text.slice(0, 148) + '…' : text;
  }
  var waiting = [], reading = false;
  function readNext() {
    if (reading) return;
    var job = waiting.shift(); if (!job) return;
    reading = true;
    var done = function () { reading = false; setTimeout(readNext, 60); };
    api('getQuotation', job.id).then(function (res) {
      var text = importantOf(JSON.parse(res.doc));
      AUTO[job.id] = [job.stamp, text];
      var keys = Object.keys(AUTO); if (keys.length > 800) keys.slice(0, keys.length - 800).forEach(function (k) { delete AUTO[k]; });
      try { localStorage.setItem('scs_doclist_auto', JSON.stringify(AUTO)); } catch (e) {}
      [].forEach.call(document.querySelectorAll('[data-auto="' + job.id + '"]'), function (n) { if (text) n.textContent = text; });
      done();
    }).catch(done);
  }
  function autoTitle(r) {
    var quick = [r.project, r.company, r.attn || r.contact].filter(function (v, i, a) { return v && a.indexOf(v) === i; }).join(' · ');
    var stamp = String(r.updatedAt || ''), had = AUTO[r.id];
    var span = el('span', 'tt auto', (had && had[1]) || quick || tx('(nothing written yet)', '(এখনো কিছু লেখা নেই)'));
    span.setAttribute('data-auto', r.id);
    if ((!had || had[0] !== stamp) && !waiting.some(function (j) { return j.id === r.id; })) { waiting.push({ id: r.id, stamp: stamp }); setTimeout(readNext, 150); }
    return span;
  }

  function titleCell(r, showWhere) {
    var td = el('td', 'c-title'), t = titleOf(r);
    td.appendChild(t ? el('span', 'tt', t) : autoTitle(r));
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
      act.className = 'c-min c-act'; x.tr.appendChild(act);
    });
    var head = table.tHead && table.tHead.rows[0];
    if (head) {
      var all = head.querySelector('[data-selall]'), allTh = all && all.closest('th');
      while (head.firstChild) head.removeChild(head.firstChild);
      var th = function (text, cls) { var h = el('th', cls || 'c-min', text); head.appendChild(h); return h; };
      if (hasCb) { if (allTh) head.appendChild(allTh); else th(''); }
      th('#'); th(tx('No.', 'নং')); th(tx('Title', 'টাইটেল'), 'c-title'); th(tx('Date', 'তারিখ'));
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
    markRow();
  }

  /* ---------------- icon bar for the clicked row ---------------- */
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
  /* drawn icons: clear at a small size, each with its own colour */
  var ICONS = {
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    ren: '<path d="M3 8V6h10v2M8 6v12M6 18h4"/><path d="M16 4h4M18 4v16M16 20h4"/>',
    tab: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
    pdf: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M12 10v7M9 14l3 3 3-3"/>',
    word: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M8.5 11l1.5 6 2-4 2 4 1.5-6"/>',
    drive: '<path d="M7 18a4.5 4.5 0 01-.5-9A6 6 0 0118 10a4 4 0 01-.5 8"/><path d="M12 20v-8M9 15l3-3 3 3"/>',
    dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/><path d="M14 11v6M11 14h6"/>',
    copy: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M12 11v6M9 14h6"/>',
    move: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M8 14h8M13 11l3 3-3 3"/>',
    del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>'
  };
  function ico(name, color) { return '<svg viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>'; }
  function actions(id) {
    var list = [
      [ico('eye', '#334155'), tx('View', 'দেখুন'), function () { run('view', id); }],
      [ico('pen', '#ea580c'), tx('Edit', 'এডিট'), function () { run('edit', id); }],
      [ico('ren', '#7c3aed'), tx('Rename', 'রিনেম'), function (a) { renameFromList(id, a); }]];
    if (typeof openInNewTab === 'function') list.push([ico('tab', '#0284c7'), tx('New tab', 'নতুন ট্যাব'), function () { run('newtab', id); }]);
    list.push(null, [ico('pdf', '#dc2626'), tx('PDF', 'PDF ডাউনলোড'), function () { run('pdf', id); }]);
    if (typeof downloadDocx === 'function') list.push([ico('word', '#2563eb'), tx('Word', 'Word ডাউনলোড'), function () { openDoc(id, 'view', function () { setTimeout(function () { downloadDocx('editable'); }, 400); }); }]);
    if (typeof uploadCurrentToTree === 'function') list.push([ico('drive', '#059669'), tx('To Drive', 'ড্রাইভে আপলোড'), function () { run('up', id); }]);
    list.push(null, [ico('dup', '#0f766e'), tx('Duplicate', 'ডুপ্লিকেট'), function () { run('dup', id); }]);
    if (typeof dupQuote === 'function' && typeof pickGroupProject === 'function') list.push([ico('copy', '#b45309'), tx('Copy to…', 'কপি…'), function () { copyTo(id); }]);
    if (typeof moveModal === 'function') list.push([ico('move', '#a16207'), tx('Move…', 'মুভ…'), function () { run('move', id); }]);
    list.push(null, [ico('del', '#dc2626'), tx('Delete', 'ডিলিট'), function () { run('del', id); }, 'dn']);
    return list;
  }
  function nameOf(r) { return (r.no || '') + (titleOf(r) ? ' — ' + titleOf(r) : ''); }
  function actButton(a) {
    var b = el('button', a[3] || ''); b.type = 'button';
    /* the site asks "Delete this?" when the row's real button is clicked; not here as well */
    if (a[3] === 'dn') b.setAttribute('data-scsdel', '1');
    b.setAttribute('data-n', a[1]); b.setAttribute('aria-label', a[1]);
    var i = el('i'); i.innerHTML = a[0]; b.appendChild(i); b.appendChild(el('span', '', a[1]));
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); a[2](b); });
    return b;
  }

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
  /* the widest empty stretch on the heading's line (between the name and the buttons) */
  function gapBeside(body) {
    var h = [].filter.call(body.querySelectorAll('.wscrumb, .h1'), function (x) { return x.getClientRects().length; })[0]; if (!h) return null;
    var row = h.parentElement;
    while (row.parentElement && row.parentElement !== body && row.parentElement.classList.contains('row')) row = row.parentElement;
    var line = h.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(h);
    var boxes = [range.getBoundingClientRect()];
    [].forEach.call(row.querySelectorAll('button,input,select,a,span,.badge'), function (n) {
      var r = n.getBoundingClientRect();
      if (r.width && r.top < line.bottom && r.bottom > line.top) boxes.push(r);
    });
    boxes.sort(function (a, b) { return a.left - b.left; });
    var end = boxes[0].right, best = { left: end, width: 0 };
    var take = function (to) { if (to - end > best.width) best = { left: end, width: to - end }; };
    boxes.forEach(function (r) { take(r.left); end = Math.max(end, r.right); });
    take(row.getBoundingClientRect().right);
    best.mid = (line.top + line.bottom) / 2;
    return best;
  }
  /* beside the heading; under the pink menu bar when the heading is scrolled away or too narrow */
  function placeSel() {
    var bar = document.getElementById('scsSel'); if (!bar) return;
    var tr = selRow(); if (!tr || !rowOf(sel)) { clearSel(); return; }
    var nav = document.querySelector('#app .nav') || document.querySelector('.nav');
    var navB = nav && nav.getClientRects().length ? Math.max(0, nav.getBoundingClientRect().bottom) : 0;
    var hd = bar.querySelector('.hd'), wide = window.innerWidth > 720;
    hd.textContent = rowOf(sel).no || '';
    bar.style.left = '0px'; bar.style.width = ''; hd.style.display = '';
    var gap = wide && gapBeside(tr.closest('#companiesBody,#archiveBody'));
    if (gap && bar.offsetWidth + 12 > gap.width) hd.style.display = 'none';
    if (gap && bar.offsetWidth + 12 <= gap.width && gap.mid - bar.offsetHeight / 2 >= navB) {
      bar.style.top = (gap.mid - bar.offsetHeight / 2) + 'px';
      bar.style.left = (gap.left + (gap.width - bar.offsetWidth) / 2) + 'px';
      return;
    }
    hd.style.display = '';
    var box = tr.closest('table').getBoundingClientRect();
    if (!wide) bar.style.width = Math.min(box.width, window.innerWidth - 8) + 'px';
    bar.style.top = (navB + 3) + 'px';
    bar.style.left = Math.max(4, wide ? box.right - bar.offsetWidth : box.left) + 'px';
  }
  function select(id) {
    clearSel();
    if (!rowOf(id)) return;
    sel = id; markRow();
    var bar = el('div'); bar.id = 'scsSel';
    bar.appendChild(el('span', 'hd'));
    var bs = el('div', 'bs');
    actions(id).forEach(function (a) { if (a) bs.appendChild(actButton(a)); });
    bar.appendChild(bs);
    var x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('data-n', tx('Close', 'বন্ধ')); x.setAttribute('aria-label', tx('Close', 'বন্ধ')); x.onclick = clearSel;
    bar.appendChild(x); document.body.appendChild(bar);
    placeSel();
    /* the bar must not hide the row that was just clicked */
    setTimeout(function () { var tr = selRow(); if (sel !== id || !tr) return; var b = bar.getBoundingClientRect(), r = tr.getBoundingClientRect(); if (b.bottom > r.top && b.top < r.bottom) window.scrollBy(0, r.top - b.bottom - 4); }, 450);
    selTimer = setInterval(placeSel, 400);
  }
  window.addEventListener('scroll', placeSel, { passive: true });
  window.addEventListener('resize', placeSel);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sel && !document.getElementById('scsTitlePop')) clearSel(); });
  ['companiesBody', 'archiveBody'].forEach(function (id) {
    var body = document.getElementById(id); if (!body) return;
    body.addEventListener('click', function (e) {
      var tr = e.target.closest('table.scsc tbody tr[data-scsid]');
      if (!tr || e.target.closest('input,button,a,label,select,[data-ar],.c-cb')) return;
      if (e.detail > 1) return;
      if (sel === tr.getAttribute('data-scsid')) clearSel(); else select(tr.getAttribute('data-scsid'));
    });
  });

  /* ---------------- live: every open list follows a save at once ----------------
     Bill & Measurement keeps the list and each opened file in separate tabs (frames), and
     a hidden tab did not redraw itself. Saves are announced to all of them (and to other
     browser tabs); changes from other people arrive through the engine's realtime watch. */
  var HOST = window.SCS_GAS_HOST; try { HOST = HOST || window.parent.SCS_GAS_HOST; } catch (e) {}
  var bus = null; try { if (window.BroadcastChannel) bus = new BroadcastChannel('scs-live-' + ((HOST && HOST.app) || 'docs')); } catch (e) {}
  var tell = function (m) { m.from = S.cid; try { if (bus) bus.postMessage(m); } catch (e) {} };

  var paintT = null;
  /* draws the list even while its tab is hidden; waits if something is being typed into it */
  function paint() {
    clearTimeout(paintT);
    if (S.view !== 'Companies' && S.view !== 'Archive') return;
    var a = document.activeElement;
    if (a && !document.hidden && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'checkbox' && a.getClientRects().length && a.closest('#companiesBody,#archiveBody')) { paintT = setTimeout(paint, 1500); return; }
    redraw();
  }
  if (typeof rerenderLists === 'function') {
    rerenderLists = function () { paint(); try { if (S.view === 'Import' && typeof renderImport === 'function') renderImport(); } catch (e) {} };
  }
  function applyRow(row, addNew) {
    var r = rowOf(row.id);
    if (r) { Object.keys(row).forEach(function (k) { if (row[k] !== undefined) r[k] = row[k]; }); return; }
    if (!addNew || !S.list) return;
    var n = {}; Object.keys(row).forEach(function (k) { if (row[k] !== undefined) n[k] = row[k]; });
    n.seq = Number((String(n.no || '').match(/-(\d+)$/) || [])[1]) || 0; n.createdAt = n.updatedAt;
    S.list.unshift(n);
  }
  var syncT = null, syncing = false;
  function sync(wait) {
    clearTimeout(syncT);
    syncT = setTimeout(function () {
      if (syncing || !S.list) { sync(1500); return; }
      syncing = true;
      Promise.all([api('listQuotations'), api('getRegistry').catch(function () { return null; })]).then(function (rs) {
        var list = rs[0], reg = rs[1], changed = false;
        if (!list) return;
        if (JSON.stringify(list) !== JSON.stringify(S.list)) { S.list = list; if (typeof rememberList === 'function') rememberList(list); changed = true; }
        if (reg && reg.length) {
          /* the project this window was opened for stays, even before it has a file */
          (S.reg || []).forEach(function (c) { if (typeof CV !== 'undefined' && c.name === CV.co && !reg.some(function (x) { return x.name === c.name; })) reg.push(c); });
          if (JSON.stringify(reg) !== JSON.stringify(S.reg)) { S.reg = reg; changed = true; }
        }
        if (changed) paint();
        followOpenDoc();
      }).catch(function () {}).then(function () { syncing = false; });
    }, wait);
  }
  /* the file open here was saved somewhere else: show that version (never over unsaved work) */
  function followOpenDoc() {
    var d = S.doc; if (S.view !== 'Builder' || !d || S.dirty || S.saving || typeof reloadDocSilent !== 'function') return;
    var r = rowOf(d.id), a = document.activeElement;
    if (!r || !r.updatedAt || S.docBaseId !== d.id || !S.docBase || String(r.updatedAt) <= String(S.docBase)) return;
    if (a && (a.isContentEditable || /^(INPUT|TEXTAREA)$/.test(a.tagName))) return;
    reloadDocSilent(d.id);
  }
  if (bus) bus.onmessage = function (e) {
    var m = e.data || {}; if (m.from && m.from === S.cid) return;
    if (m.type === 'row' && m.row) { applyRow(m.row, true); paint(); sync(2500); return; }
    sync(500);
  };

  var CHANGES = /^(delete|move|rename|restore|file|add|remove|set|merge|save)\w*(Quotation|Quotations|Company|Project|Imports|Registry|Folder)/i;
  var _api = api;
  api = function (name, p) {
    /* a copy of a measurement stays a measurement (the app's duplicate left the kind out) */
    if (name === 'saveQuotation' && p && p.meta && !p.meta.kind) {
      try { var k = JSON.parse(p.doc).kind; if (k) p.meta.kind = k; } catch (e) {}
    }
    var out = _api.apply(this, arguments);
    if (!out || !out.then) return out;
    if (name === 'saveQuotation' && p && p.meta) {
      out.then(function (res) {
        var m = p.meta, row = { id: p.id, no: (res && res.no) || p.no, status: (res && res.status) || p.status, subject: m.subject || '', total: m.total, date: m.dateISO, kind: m.kind || undefined, updatedAt: res && res.updatedAt,
          company: m.company || undefined, contact: m.contact || undefined, project: m.project || undefined };
        applyRow(row, false); tell({ type: 'row', row: row }); paint();
      }, function () {});
    } else if (CHANGES.test(name)) out.then(function () { tell({ type: 'changed' }); }, function () {});
    return out;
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
    if (window.SCS_TOOLS_OWN) return;   /* SCS Submit Workorder brings its own */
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

/* v63: an element's own bar (duplicate / delete / lock) while its text or a cell is being typed in.
   Leaving the editor redraws the element, so the button vanished under the pointer and the click
   (and the delete question) was lost. Keep the focus on press; finish typing on click, then act. */
(function () {
  if (window.__scsElBar) return;
  window.__scsElBar = 1;
  function barBtn(e) { return e.target && e.target.closest ? e.target.closest('.el .elbar button[data-act]') : null; }
  window.addEventListener('pointerdown', function (e) { if (barBtn(e)) e.preventDefault(); }, true);
  window.addEventListener('click', function (e) {
    var b = barBtn(e); if (!b) return;
    var a = document.activeElement;
    if (!a || a === document.body || !(a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    var node = b.closest('.el'), id = node && node.getAttribute('data-id'), act = b.getAttribute('data-act');
    a.blur();
    if (document.contains(b)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var nb = document.querySelector('.el[data-id="' + id + '"] .elbar button[data-act="' + act + '"]');
    if (nb) nb.click();
  }, true);
})();

/* ডাবল ক্লিকে ফাইল খোলা · সিলেক্ট মেনু ওপরে · "নতুন ফোল্ডার" লেখা বোতাম */
(function () {
  if (/\/(projects|bill)\//.test(location.pathname)) return;   /* শুধু কোটেশন / ওয়ার্ক অর্ডার / ওয়ার্কস্পেস */
  var tx = function (en, bn) { return typeof L === 'function' ? L(en, bn) : bn; };
  var ROW = '#companiesBody table.scsc tbody tr[data-scsid], #archiveBody table.scsc tbody tr[data-scsid], #companiesBody .qc, #archiveBody .qc';
  var SKIP = 'input,button,a,label,select,textarea,.c-cb';
  function hit(e) { return e.target.closest && !e.target.closest(SKIP) && e.target.closest(ROW); }
  document.addEventListener('mousedown', function (e) { if (e.detail > 1 && hit(e)) e.preventDefault(); });
  document.addEventListener('dblclick', function (e) {
    var row = hit(e); if (!row) return;
    var id = row.getAttribute('data-scsid') || (row.querySelector('[data-id]') || { getAttribute: function () { return ''; } }).getAttribute('data-id');
    var b = row.querySelector('[data-ar="view"]') || (id && e.currentTarget.querySelector('.acts [data-ar="view"][data-id="' + id + '"]'));
    var x = document.querySelector('#scsSel > button'); if (x) x.click();
    if (b) b.click(); else if (id && typeof archiveAction === 'function') archiveAction('view', id);
  });

  var body = document.getElementById('companiesBody'); if (!body) return;
  var css = document.createElement('style');
  css.textContent = '#companiesBody>#wsfBar,#companiesBody>#wsxSel,#companiesBody>#scsTopSel{display:flex;flex-wrap:wrap;gap:6px;align-items:center;position:sticky;z-index:30;margin:0 0 8px;padding:8px 10px;border-radius:12px;border:1px solid rgba(219,39,119,.35);background:linear-gradient(rgba(219,39,119,.08),rgba(219,39,119,.08)),var(--card,#fff)}';
  document.head.appendChild(css);

  function selBtn(bar, act, label) {
    var src = body.querySelector('[data-co-act="' + act + '"]');
    if (!src || bar.querySelector('[data-top="' + act + '"]')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.setAttribute('data-top', act); b.textContent = label;
    if (act === 'delSel') b.setAttribute('data-scsdel', '');
    b.onclick = function () { var s = body.querySelector('[data-co-act="' + act + '"]'); if (s) s.click(); };
    bar.appendChild(b);
  }
  function tidy() {
    /* নতুন ফোল্ডার: আইকন নয়, সরাসরি লেখা */
    [].forEach.call(body.querySelectorAll('[data-co-act="ws:newSub"], [data-co-act="ws:newMain"], [data-co-act="ws:newDoc"]'), function (b) {
      var t = b.getAttribute('data-co-act') === 'ws:newDoc' ? tx('New Document', 'নতুন ডকুমেন্ট') : tx('New Folder', 'নতুন ফোল্ডার');
      if (b.textContent !== t || b.firstElementChild) { b.textContent = t; b.classList.remove('wsib'); }
    });
    /* ফাইল মার্ক করলে মেনু ওপরে */
    var n = body.querySelectorAll('[data-sel]:checked').length;
    var bar = document.getElementById('wsxSel'), own = document.getElementById('scsTopSel');
    if (own && (bar || !n)) { own.remove(); own = null; }
    if (!bar && n) {
      bar = own;
      if (!bar && body.querySelector('[data-co-act="mvSel"], [data-co-act="delSel"]')) {
        bar = document.createElement('div'); bar.id = 'scsTopSel'; bar.className = 'no-print';
        bar.appendChild(document.createElement('b')); body.insertBefore(bar, body.firstChild);
      }
      if (bar) { var h = bar.querySelector('b'), label = n + ' ' + tx('selected', 'টি মার্ক'); if (h.textContent !== label) h.textContent = label; }
    }
    if (bar && n) { selBtn(bar, 'mvSel', '⇄ ' + tx('Move', 'সরান')); selBtn(bar, 'delSel', '🗑 ' + tx('Delete', 'ডিলিট')); }
    var nav = document.querySelector('#app .nav') || document.querySelector('.nav');
    var top = (nav && /sticky|fixed/.test(getComputedStyle(nav).position) ? nav.offsetHeight : 0) + 'px';
    var first = body.firstChild;
    ['scsTopSel', 'wsxSel', 'wsfBar'].forEach(function (id) {
      var m = document.getElementById(id); if (!m) return;
      if (m.style.top !== top) m.style.top = top;
      if (m.parentNode !== body || (m !== first && !/^(scsTopSel|wsxSel|wsfBar)$/.test((m.previousSibling || {}).id))) body.insertBefore(m, body.firstChild);
    });
  }
  var due = 0;
  function later() { if (!due) due = setTimeout(function () { due = 0; tidy(); }, 30); }
  new MutationObserver(later).observe(body, { childList: true, subtree: true });
  body.addEventListener('change', later);
  tidy();
})();
