/* =====================================================================
 *  SCS Chemical Order — পেজ অ্যাডাপ্টার (আসল Index.html এর পরে চলে)
 *  - পিন লগইন স্ক্রিন দেখায় না: SCS অ্যাকাউন্ট দিয়ে সরাসরি অ্যাপ
 *  - অ্যাপের ভেতরের সংযোগ (patches.json): এডিটে ইউজার পিন নেই, অ্যাডমিন = Admin Console এর পিন, লগআউট = SCS
 * ===================================================================== */
(function () {
  var st = document.createElement('style');
  st.textContent = '#loginView{display:none!important}' +
    // মোবাইলে কাস্টমার অংশ (মোবাইল নম্বর + নাম) এক কলামে, যাতে নম্বরের ঘর পুরো চওড়া হয়
    '@media (max-width:640px){.grid:has(#mobile){grid-template-columns:minmax(0,1fr)!important}.grid:has(#mobile)>*{grid-column:auto!important}#mobile{font-size:16px}}';
  document.head.appendChild(st);
  // History: সবাই দেখতে ও ফিল্টার করতে পারে; মোছার বাটন এখানে নেই (মোছা যায় শুধু Admin পাতার ভেতর থেকে)
  st.textContent += '#viewHistory [data-act="histClear"],#viewHistory [data-act="histDel"]{display:none!important}';
  // v20: ড্যাশবোর্ডের "আজ" অংশ — Monthly Report অ্যাপের মতো কালো (নেভি) কার্ড
  st.textContent += '#dToday{background:linear-gradient(135deg,#0f172a,#1e293b 55%,#0f172a)!important;color:#f8fafc!important;border:1px solid rgba(51,65,85,.6)!important;border-radius:24px!important;box-shadow:0 18px 40px rgba(15,23,42,.25)!important}' +
    '#dToday .bg-gradient-to-br{background:rgba(30,41,59,.75)!important;border-color:rgba(71,85,105,.6)!important;border-radius:16px!important}' +
    '#dToday .bg-gradient-to-br>div:first-child{color:#94a3b8!important}#dToday .bg-gradient-to-br .text-slate-900{color:inherit!important;font-size:1.2rem}' +
    '#dToday .text-pink-600{color:#f472b6!important}#dToday .text-emerald-600{color:#34d399!important}#dToday .text-blue-600{color:#60a5fa!important}#dToday .text-purple-600{color:#c084fc!important}#dToday .text-rose-600{color:#fb7185!important}#dToday .text-amber-600{color:#fbbf24!important}' +
    '#dToday .text-slate-500{color:#94a3b8!important}#dToday h3,#dToday h4{color:#e2e8f0!important}' +
    '#dToday table{background:transparent!important;color:#e2e8f0!important}#dToday th{background:#0b1220!important;color:#cbd5e1!important;border-color:#334155!important}#dToday td{border-color:#334155!important;background:transparent!important;color:#e2e8f0!important}' +
    '#dToday .bg-white,#dToday .bg-slate-50,#dToday .bg-slate-100{background:rgba(30,41,59,.6)!important}#dToday .border-slate-100,#dToday .border-slate-200{border-color:#334155!important}';
  function T(en, bn) { return (window.SCS && SCS.lang === 'bn') ? bn : en; }
  function call(fn) {
    var a = [].slice.call(arguments, 1);
    return new Promise(function (ok, no) { var r = google.script.run.withSuccessHandler(ok).withFailureHandler(no); r[fn].apply(r, a); });
  }
  function adminCard() {
    var v = document.getElementById('viewAdmin');
    if (!v || v.classList.contains('hidden') || document.getElementById('scs-hist-admin')) return;
    var S = window.__scsChem && __scsChem.S; if (!S || !S.adminPin) return;
    var c = document.createElement('div');
    c.id = 'scs-hist-admin';
    c.className = 'mt-4 rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-3';
    c.innerHTML = '<div class="text-sm font-black mb-1">🕘 ' + T('History cleanup (Admin)', 'হিস্ট্রি মোছা (অ্যাডমিন)') + '</div>' +
      '<div class="text-[11.5px] text-slate-500 mb-2">' + T('Delete old change history. Orders are not touched.', 'পুরনো পরিবর্তনের হিস্ট্রি মুছুন। অর্ডারে কোনো পরিবর্তন হয় না।') + '</div>' +
      '<div class="flex items-center gap-2 flex-wrap"><select id="scs-hist-age" class="inp" style="width:auto">' +
        '<option value="90">' + T('Older than 3 months', '৩ মাসের বেশি পুরনো') + '</option>' +
        '<option value="180">' + T('Older than 6 months', '৬ মাসের বেশি পুরনো') + '</option>' +
        '<option value="365">' + T('Older than 1 year', '১ বছরের বেশি পুরনো') + '</option>' +
        '<option value="ALL">' + T('ALL history', 'সব হিস্ট্রি') + '</option></select>' +
      '<button type="button" id="scs-hist-del" class="btn-p bg-rose-600 text-white">' + T('Delete', 'মুছুন') + '</button></div>';
    v.appendChild(c);
    c.querySelector('#scs-hist-del').onclick = function () {
      var age = c.querySelector('#scs-hist-age').value, btn = this;
      SCS.confirmBox(T('Delete history?', 'হিস্ট্রি মুছবেন?'), age === 'ALL' ? T('ALL change history will be deleted.', 'সব পরিবর্তনের হিস্ট্রি মুছে যাবে।') : T('History older than the selected time will be deleted.', 'বাছাই করা সময়ের চেয়ে পুরনো হিস্ট্রি মুছে যাবে।'), T('Delete', 'মুছুন'), true).then(function (ok) {
        if (!ok) return;
        btn.disabled = true;
        var job = age === 'ALL' ? call('deleteHistory', 'ALL', S.adminPin) : call('getHistory', 100000).then(function (r) {
          var cut = new Date(Date.now() - Number(age) * 86400000).toISOString().slice(0, 10);
          var ids = (r.items || []).filter(function (h) { return String(h.time).slice(0, 10) < cut; }).map(function (h) { return h.id; });
          return ids.length ? call('deleteHistory', ids, S.adminPin) : { deleted: 0 };
        });
        job.then(function (r) { alert(T('Deleted: ', 'মুছে ফেলা হয়েছে: ') + ((r && r.deleted) || 0)); S.hist = null; }, function (e) { alert(e.message || e); })
          .then(function () { btn.disabled = false; });
      });
    };
  }
  new MutationObserver(function () { clearTimeout(adminCard._t); adminCard._t = setTimeout(adminCard, 150); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  function go() { if (window.__scsChem) __scsChem.go(SCS.role); }
  if (/[?&]scs_test=1/.test(location.search)) { SCS.role = 'admin'; go(); }
  else if (window.SCS && SCS.ready) SCS.ready.then(go);
})();

/* অর্ডার যার, শুধু সে দেবে: "Order By" এ নিজের নাম নিজে থেকে বাছা; সাধারণ ইউজার বদলাতে পারে না (Admin পারে) */
(function () {
  function myName() { return window.SCS && SCS.me ? String(SCS.me.name || '').trim() : ''; }
  function isAdm() { var c = window.__scsChem; return (c && c.S && c.S.role === 'admin') || !!(window.SCS && SCS.me && SCS.me.isSuper); }
  function apply() {
    var sel = document.getElementById('orderBy'), nm = myName();
    if (!sel || !nm) return;
    var c = window.__scsChem, editing = c && c.S && c.S.edit;
    if (!editing && !sel.value) {
      var opt = [].filter.call(sel.options, function (o) { return o.value.trim().toLowerCase() === nm.toLowerCase(); })[0];
      if (!opt) { opt = document.createElement('option'); opt.value = nm; opt.textContent = nm; sel.appendChild(opt); }
      sel.value = opt.value;
    }
    var lock = !isAdm() && !editing;
    sel.disabled = lock; sel.title = lock ? (SCS.lang === 'bn' ? 'অর্ডার আপনার নামেই যাবে' : 'The order goes in your name') : '';
    sel.style.opacity = lock ? '.85' : '';
  }
  var FX = window.__scsChemFx || window;
  ['fillOrderBy', 'clearForm', 'lockAll'].forEach(function (fn) {
    var o = FX[fn]; if (typeof o !== 'function') return;
    FX[fn] = function () { var r = o.apply(this, arguments); try { apply(); } catch (e) {} return r; };
  });
  setInterval(function () { try { apply(); } catch (e) {} }, 1500);
})();

/* =====================================================================
 *  একই প্রোডাক্টে একাধিক প্যাক সাইজ (যেমন 20 kg ×1 + 10 kg ×1)
 *  - প্রতিটা প্রোডাক্ট সারিতে "+ প্যাক সাইজ" বাটন: প্যাক সাইজ ও পরিমাণের ঘর নিচে নিচে বাড়ে; দাম/কমিশন একই থাকে
 *  - সেভ হয় আগের মতো (প্রতি প্যাক সাইজ আলাদা আইটেম) — তাই হিসাব, SMS, রিপোর্ট, কালেকশন কিছুই ভাঙে না
 *  - অর্ডার এডিটে খুললে পাশাপাশি থাকা একই প্রোডাক্ট + একই দামের আইটেম আবার এক সারিতে চলে আসে
 * ===================================================================== */
(function () {
  var F = window.__scsChemFx;
  if (!F || typeof F.addRow !== 'function') return;
  var $ = F.$, fmt = F.fmt, recalc = function () { return F.recalc(); }, lockAll = function (on) { return F.lockAll(on); }, isResub = F.isResub;
  function T(en, bn) { return (window.SCS && SCS.lang === 'bn') ? bn : en; }
  var st = document.createElement('style');
  st.textContent =
    // প্যাক সাইজ + পরিমাণ = ছোট একটা জোড়া; একই সারিতে পাশাপাশি কয়েকটা বসে, জায়গা না থাকলে নিচে নামে
    '.pk-box{grid-column:1/-1;min-width:0}' +
    '.pk-list{display:flex;flex-wrap:wrap;gap:5px;align-items:center}' +
    '.pk-line{display:inline-flex;gap:3px;align-items:center;padding:2px;border-radius:11px;border:1px solid rgba(219,39,119,.28);background:rgba(219,39,119,.05);max-width:100%}' +
    '.pk-line .f-pack{width:auto!important;min-width:74px;max-width:120px;padding-left:6px!important;padding-right:18px!important;background-position:right 2px center!important}' +
    '.pk-line .f-qty{width:60px!important;min-width:0;padding-left:6px!important;padding-right:4px!important}' +
    '.pk-x{font-size:11px;font-weight:900;opacity:.5}' +
    '.pk-del{width:22px;height:22px;flex:0 0 22px;border-radius:7px;background:#ffe4e6;color:#e11d48;font-size:10px;font-weight:900;cursor:pointer;border:0;padding:0;line-height:22px}' +
    '.pk-del[hidden]{display:none}' +
    '.pk-add{height:34px;font-size:11px;font-weight:800;color:#db2777;background:transparent;border:1px dashed #f472b6;border-radius:10px;padding:0 9px;cursor:pointer;white-space:nowrap}' +
    '.pk-add:disabled,.pk-del:disabled{opacity:.45;cursor:not-allowed}';
  document.head.appendChild(st);

  function lines(row) { return [].slice.call(row.querySelectorAll('.pk-line')); }
  function delBtns(row) { var l = lines(row); l.forEach(function (x) { x.querySelector('.pk-del').hidden = l.length < 2; }); }
  function newLine(row, packVal, qtyVal) {
    var first = row.querySelector('.f-pack');
    var d = document.createElement('div'); d.className = 'pk-line';
    var sel = document.createElement('select'); sel.className = 'inp f-pack'; sel.setAttribute('data-lock', '');
    sel.innerHTML = first ? first.innerHTML : '';
    sel.value = packVal || '';
    if (packVal && sel.value !== String(packVal)) { var o = document.createElement('option'); o.value = o.textContent = packVal; sel.appendChild(o); sel.value = packVal; }
    if (!packVal && sel.options.length === 2) sel.selectedIndex = 1;
    var q = document.createElement('input'); q.type = 'number'; q.min = '0'; q.setAttribute('inputmode', 'decimal'); q.className = 'inp f-qty'; q.setAttribute('data-lock', ''); q.value = qtyVal || '';
    var x = document.createElement('button'); x.type = 'button'; x.className = 'pk-del'; x.setAttribute('data-lock', ''); x.textContent = '✕'; x.title = T('Remove this pack size', 'এই প্যাক সাইজ বাদ দিন');
    x.onclick = function () { if (lines(row).length > 1) { d.remove(); delBtns(row); recalc(); } };
    pair(d, sel, q, x);
    var lst = row.querySelector('.pk-list'); lst.insertBefore(d, lst.querySelector('.pk-add'));
    delBtns(row);
    return d;
  }
  function pair(d, sel, q, x) {
    var xs = document.createElement('span'); xs.className = 'pk-x'; xs.textContent = '×';
    q.placeholder = T('Qty', 'পরিমাণ'); sel.title = T('Pack size', 'প্যাক সাইজ'); q.title = T('Quantity', 'পরিমাণ');
    d.appendChild(sel); d.appendChild(xs); d.appendChild(q); d.appendChild(x);
  }
  function build(row) {
    var ps = row.querySelector('.f-pack'), qt = row.querySelector('.f-qty');
    if (!ps || !qt || row.querySelector('.pk-box')) return;
    var pw = ps.parentNode, qw = qt.parentNode, lb = pw.querySelector('label');
    // দামের ঘরের পরে পুরো চওড়া এক সারি; প্যাক জোড়াগুলো পাশাপাশি বসে
    var box = document.createElement('div'); box.className = 'pk-box';
    box.innerHTML = '<label class="' + (lb ? lb.className : '') + '">' + T('Pack Size* × Quantity*', 'প্যাক সাইজ* × পরিমাণ*') + '</label><div class="pk-list"></div>';
    pw.parentNode.appendChild(box);   // দামের ঘরগুলোর পরে, পুরো চওড়া এক সারিতে — পাশাপাশি কয়েকটা প্যাক
    var d = document.createElement('div'); d.className = 'pk-line';
    var x = document.createElement('button'); x.type = 'button'; x.className = 'pk-del'; x.setAttribute('data-lock', ''); x.textContent = '✕'; x.title = T('Remove this pack size', 'এই প্যাক সাইজ বাদ দিন');
    x.onclick = function () { if (lines(row).length > 1) { d.remove(); delBtns(row); recalc(); } };
    pair(d, ps, qt, x);
    var add = document.createElement('button'); add.type = 'button'; add.className = 'pk-add'; add.setAttribute('data-lock', '');
    add.textContent = '+ ' + T('Pack', 'প্যাক'); add.title = T('Add another pack size', 'আরেকটা প্যাক সাইজ যোগ করুন');
    add.onclick = function () { var l = newLine(row, '', ''); recalc(); var s = l.querySelector('.f-pack'); (s.value ? l.querySelector('.f-qty') : s).focus(); };
    var lst = box.querySelector('.pk-list'); lst.appendChild(d); lst.appendChild(add);
    pw.remove(); qw.remove();
    delBtns(row);
  }
  function num(v) { return Number(v || 0); }
  function key(p) { return [String(p.productName || '').trim(), String(p.unit || ''), num(p.unitPrice), num(p.discountUnitPrice), num(p.engCom), num(p.conCom), String(p.freeType || '')].join('|'); }
  function rowKey(r) {
    var q = function (c) { var e = r.querySelector(c); return e ? e.value : ''; };
    return key({ productName: q('.f-name'), freeType: q('.f-free'), unit: q('.f-unit'), unitPrice: q('.f-up'), discountUnitPrice: q('.f-dup'), engCom: q('.f-eng'), conCom: q('.f-con') });
  }

  var origAdd = F.addRow;
  F.addRow = function (p) {
    // এডিটে খোলা / ভাষা বদলানোর সময়: আগের সারির সাথে একই প্রোডাক্ট + একই দাম হলে নতুন সারি না করে প্যাক লাইন যোগ
    if (p && p.productName && p.packSize) {
      var rows = document.querySelectorAll('#productRows .prow'), last = rows[rows.length - 1];
      if (last && last.querySelector('.pk-box') && last.querySelector('.f-name').value.trim() && rowKey(last) === key(p)) {
        var l0 = lines(last), f0 = l0[0];
        if (l0.length === 1 && !f0.querySelector('.f-pack').value && !f0.querySelector('.f-qty').value) { f0.querySelector('.f-pack').value = p.packSize; f0.querySelector('.f-qty').value = p.quantity || ''; }
        else newLine(last, p.packSize, p.quantity);
        return;
      }
    }
    var r = origAdd.apply(this, arguments);
    var rows2 = document.querySelectorAll('#productRows .prow');
    build(rows2[rows2.length - 1]);
    if (typeof isResub === 'function' && isResub()) lockAll(true);
    return r;
  };

  var origChoose = F.chooseProduct;
  F.chooseProduct = function (row) {
    var keep = lines(row).slice(1).map(function (l) { return l.querySelector('.f-pack').value; });
    var r = origChoose.apply(this, arguments);
    var first = row.querySelector('.f-pack');
    lines(row).slice(1).forEach(function (l, i) {
      var s = l.querySelector('.f-pack');
      s.innerHTML = first.innerHTML;
      s.value = keep[i] || '';
      if (keep[i] && s.value !== keep[i]) s.value = '';
      if (!s.value && s.options.length === 2) s.selectedIndex = 1;
    });
    return r;
  };

  F.rowsData = function () {
    var out = [];
    $('productRows').querySelectorAll('.prow').forEach(function (r) {
      var q = function (c) { return r.querySelector(c); };
      var up = num(q('.f-up').value), dup = num(q('.f-dup').value), eng = num(q('.f-eng').value), con = num(q('.f-con').value);
      var ls = lines(r);
      if (!ls.length) ls = [r];
      ls.forEach(function (l) {
        var qv = l.querySelector('.f-qty').value, qty = num(qv);
        out.push({ productName: q('.f-name').value.trim(), orig: q('.f-name').dataset.orig, freeType: r.querySelector('.f-free') ? q('.f-free').value : '', unit: q('.f-unit').value, packSize: l.querySelector('.f-pack').value, quantity: qv, unitPrice: q('.f-up').value, discountUnitPrice: q('.f-dup').value, totalPrice: qty * up, specialPrice: qty * dup, engCom: eng, conCom: con, rowCommission: qty * (eng + con) });
      });
    });
    return out;
  };

  F.recalc = function () {
    var tf = num($('transportFee').value), gt = 0, sp = 0, cm = 0;
    $('productRows').querySelectorAll('.prow').forEach(function (r) {
      var q = function (c) { return r.querySelector(c); };
      var qty = 0; r.querySelectorAll('.f-qty').forEach(function (e) { qty += num(e.value); });
      var up = num(q('.f-up').value), dup = num(q('.f-dup').value), eng = num(q('.f-eng').value), con = num(q('.f-con').value);
      q('.f-total').value = fmt(qty * up); q('.f-special').value = fmt(qty * dup); q('.f-comm').value = fmt(qty * (eng + con));
      gt += qty * up; sp += qty * dup; cm += qty * (eng + con);
    });
    $('tTotal').textContent = fmt(gt); $('tSpecial').textContent = fmt(sp); $('tNet').textContent = fmt(sp + tf);
    $('tDiscount').textContent = fmt(Math.max(0, gt - sp)); $('tComm').textContent = fmt(cm);
  };

  // পেজ খোলার সময় যে সারি আগেই তৈরি হয়ে গেছে, সেটাতেও বাটন বসানো
  document.querySelectorAll('#productRows .prow').forEach(build);
})();

/* =====================================================================
 *  v43: ফ্রি পণ্য — প্রতিটা সারিতে "টাকায় / স্যাম্পল / গিফট / অফার"
 *  ফ্রি হলে দাম ও কমিশন শূন্য (লেখা বন্ধ); আবার "টাকায়" করলে আগের দাম ফেরে
 * ===================================================================== */
(function () {
  var F = window.__scsChemFx;
  if (!F || typeof F.addRow !== 'function') return;
  function T(en, bn) { return (window.SCS && SCS.lang === 'bn') ? bn : en; }
  var MONEY = ['.f-up', '.f-dup', '.f-eng', '.f-con'];
  var st = document.createElement('style');
  st.textContent = '.fr-box{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}.fr-box label{font-size:11px;font-weight:800;opacity:.7}.fr-box .f-free{width:auto!important;min-width:190px;font-weight:800}' +
    '.fr-note{font-size:11px;font-weight:800;color:#047857;display:none}.prow.fr-on{border-color:#10b981!important;box-shadow:inset 4px 0 0 #10b981}.prow.fr-on .fr-note{display:inline}.prow.fr-on .f-free{border-color:#10b981!important;color:#047857}.prow.fr-on .f-up,.prow.fr-on .f-dup,.prow.fr-on .f-eng,.prow.fr-on .f-con{opacity:.5;pointer-events:none}';
  document.head.appendChild(st);
  function apply(row) {
    var sel = row.querySelector('.f-free'); if (!sel) return;
    var free = !!sel.value, was = row.classList.contains('fr-on');
    MONEY.forEach(function (c) {
      var e = row.querySelector(c); if (!e) return;
      if (free) { if (!was && e.value !== '0') e.setAttribute('data-paid', e.value); e.value = '0'; e.readOnly = true; e.tabIndex = -1; }
      else if (was) { e.value = e.getAttribute('data-paid') || ''; e.readOnly = false; e.removeAttribute('tabindex'); }
    });
    row.classList.toggle('fr-on', free);
  }
  function build(row, val) {
    if (!row || row.querySelector('.f-free')) return;
    var box = document.createElement('div'); box.className = 'fr-box';
    box.innerHTML = '<label>' + T('Price type', 'দামের ধরন') + '</label><select data-lock class="inp f-free">' +
      [['', T('💵 Paid', '💵 টাকায়')], ['Sample', T('🧪 Free — Sample', '🧪 ফ্রি — স্যাম্পল')], ['Gift', T('🎁 Free — Gift', '🎁 ফ্রি — গিফট')], ['Offer', T('🏷 Free — Offer', '🏷 ফ্রি — অফার')]].map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') +
      '</select><span class="fr-note">' + T('No amount. Written on the bill and challan.', 'টাকা আসবে না। বিল ও চালানে লেখা থাকবে।') + '</span>';
    var name = row.querySelector('.f-name'), anchor = name && name.parentNode;
    if (anchor && anchor.parentNode === row) row.insertBefore(box, anchor.nextSibling); else row.appendChild(box);
    var sel = box.querySelector('.f-free'); sel.value = val || '';
    sel.addEventListener('change', function () { apply(row); F.recalc(); });
    apply(row);
  }
  var add = F.addRow;
  F.addRow = function (p) {
    var before = document.querySelectorAll('#productRows .prow').length;
    var r = add.apply(this, arguments);
    var rows = document.querySelectorAll('#productRows .prow');
    if (rows.length > before) { build(rows[rows.length - 1], p && p.freeType); if (typeof F.isResub === 'function' && F.isResub()) F.lockAll(true); F.recalc(); }
    return r;
  };
  var choose = F.chooseProduct;
  F.chooseProduct = function (row) {
    var r = choose.apply(this, arguments);
    if (row.classList.contains('fr-on')) { apply(row); var h = row.querySelector('.f-hint'); if (h) h.textContent = ''; F.recalc(); }
    return r;
  };
  document.querySelectorAll('#productRows .prow').forEach(function (r) { build(r, ''); });
})();
/* =====================================================================
 *  v25: প্রোডাক্ট বাছাই — সব প্রোডাক্ট ড্রপডাউনে, সাথে খোঁজা
 *  - কম্পিউটার: ঘরে ক্লিক করলেই পুরো তালিকা (লিখলে ছেঁকে নেয়), পাশে ▾ বাটন
 *  - মোবাইল: পুরো পর্দার তালিকা — উপরে খোঁজার ঘর, নিচে তালিকা; কিবোর্ড উঠলেও তালিকা কিবোর্ডের উপরে থাকে, পাতা লাফায় না
 * ===================================================================== */
(function () {
  var F = window.__scsChemFx;
  if (!F || typeof F.products !== 'function') return;
  function T(en, bn) { return (window.SCS && SCS.lang === 'bn') ? bn : en; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mobile() { return window.innerWidth <= 768 || (window.matchMedia && matchMedia('(pointer: coarse)').matches); }
  var css = document.createElement('style');
  css.textContent =
    '.prow .f-name{padding-right:34px!important}' +
    '.pp-tg{position:absolute;right:6px;bottom:6px;width:26px;height:26px;border:0;border-radius:8px;background:rgba(219,39,119,.1);color:#db2777;font-size:13px;font-weight:900;cursor:pointer;line-height:26px;padding:0}' +
    '.prow .ac{max-height:min(320px,45vh)!important}' +
    '.prow .ac [data-act=pickProd]{font-size:13px!important;padding:9px 12px!important}' +
    '#ppSheet{position:fixed;left:0;right:0;top:0;z-index:2147483500;display:flex;flex-direction:column;background:#fff;color:#0f172a}' +
    '.dark #ppSheet{background:#0f172a;color:#f1f5f9}' +
    '#ppSheet .hd{display:flex;gap:8px;align-items:center;padding:10px 10px 8px;border-bottom:1px solid #e2e8f0;flex:none}' +
    '#ppSheet .hd input{flex:1;min-width:0;font-size:16px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:12px;outline:none;background:inherit;color:inherit}' +
    '#ppSheet .hd input:focus{border-color:#db2777;box-shadow:0 0 0 3px rgba(219,39,119,.15)}' +
    '#ppSheet .hd button{flex:none;border:0;border-radius:12px;padding:10px 12px;font-weight:800;background:#f1f5f9;color:#0f172a;font-size:14px}' +
    '#ppSheet .ls{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}' +
    '#ppSheet .it{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #f1f5f9;background:none;color:inherit;padding:13px 14px;font-size:15px;font-weight:600}' +
    '#ppSheet .it.on{background:rgba(219,39,119,.08);color:#db2777}' +
    '#ppSheet .em{padding:30px 14px;text-align:center;color:#64748b;font-size:14px}' +
    '#ppSheet .cnt{font-size:11px;color:#64748b;padding:6px 14px 0;flex:none}';
  document.head.appendChild(css);

  function locked(inp) { return !inp || inp.disabled || inp.hasAttribute('readonly') && inp.getAttribute('data-pp') !== '1'; }
  function choose(row, name) {
    var inp = row.querySelector('.f-name');
    F.chooseProduct(row, name, true);
    inp.value = name;
    try { F.recalc(); } catch (e) {}
    var u = row.querySelector('.f-unit'); if (u && !u.value) u.focus();
  }
  /* ---------- কম্পিউটার: পুরো তালিকা ---------- */
  function showList(inp, all) {
    var row = inp.closest('.prow'), ac = row && row.querySelector('.ac'); if (!ac) return;
    var list = F.products(), q = all ? '' : inp.value.toLowerCase().trim();
    if (q && list.indexOf(inp.value) > -1) q = '';
    var L = list.filter(function (n) { return !q || n.toLowerCase().indexOf(q) > -1; });
    ac.innerHTML = L.length ? L.map(function (n) { return '<div data-act="pickProd" data-v="' + esc(n) + '" class="px-3 py-2 text-xs cursor-pointer hover:bg-pink-50 dark:hover:bg-slate-700 border-b border-slate-100 dark:border-slate-700' + (n === inp.value ? ' font-bold text-pink-600' : '') + '">' + esc(n) + '</div>'; }).join('')
      : '<div class="px-3 py-3 text-xs text-slate-500">' + T('No product found', 'কোনো প্রোডাক্ট পাওয়া যায়নি') + '</div>';
    ac.classList.remove('hidden');
  }
  /* ---------- মোবাইল: পুরো পর্দার তালিকা ---------- */
  var sheet = null, cur = null;
  function size() { if (!sheet) return; var vv = window.visualViewport; sheet.style.height = (vv ? vv.height : window.innerHeight) + 'px'; sheet.style.top = (vv ? vv.offsetTop : 0) + 'px'; }
  function paint() {
    var q = sheet.querySelector('input').value.toLowerCase().trim(), list = F.products(), now = cur ? cur.querySelector('.f-name').value : '';
    var L = list.filter(function (n) { return !q || n.toLowerCase().indexOf(q) > -1; });
    sheet.querySelector('.cnt').textContent = L.length + ' / ' + list.length + T(' products', ' টি প্রোডাক্ট');
    sheet.querySelector('.ls').innerHTML = L.length ? L.map(function (n) { return '<button type="button" class="it' + (n === now ? ' on' : '') + '" data-pp="' + esc(n) + '">' + esc(n) + '</button>'; }).join('')
      : '<div class="em">' + T('No product found', 'কোনো প্রোডাক্ট পাওয়া যায়নি') + '</div>';
  }
  function closeSheet() { if (sheet) sheet.remove(); sheet = null; cur = null; document.documentElement.style.overflow = ''; }
  function openSheet(row) {
    if (sheet && cur === row) return;   // একই চাপে দুবার খোলা নয়
    closeSheet(); cur = row;
    sheet = document.createElement('div'); sheet.id = 'ppSheet';
    sheet.innerHTML = '<div class="hd"><input type="search" autocomplete="off" enterkeyhint="search" placeholder="' + T('Search product…', 'প্রোডাক্ট খুঁজুন…') + '"><button type="button" data-ppx>✕</button></div><div class="cnt"></div><div class="ls"></div>';
    document.body.appendChild(sheet); document.documentElement.style.overflow = 'hidden';
    size(); paint();
    var inp = sheet.querySelector('input');
    inp.addEventListener('input', paint);
    // তালিকা স্ক্রল করলে কিবোর্ড নামে, যাতে পুরো তালিকা দেখা যায়
    sheet.querySelector('.ls').addEventListener('touchstart', function () { if (document.activeElement === inp) inp.blur(); }, { passive: true });
    sheet.addEventListener('click', function (e) {
      if (e.target.closest('[data-ppx]')) { closeSheet(); return; }
      var b = e.target.closest('[data-pp]'); if (!b) return;
      var r = cur, n = b.getAttribute('data-pp'); closeSheet(); choose(r, n);
    });
    setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }, 60);
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', size); visualViewport.addEventListener('scroll', size); }

  /* প্রতিটা প্রোডাক্টের ঘরে ▾ বাটন; মোবাইলে ঘরে চাপলে কিবোর্ড নয়, তালিকা খোলে */
  function decorate() {
    document.querySelectorAll('#productRows .prow .f-name').forEach(function (inp) {
      var box = inp.parentNode;
      if (!box.querySelector('.pp-tg')) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'pp-tg'; b.textContent = '▾'; b.title = T('Show all products', 'সব প্রোডাক্ট দেখুন'); b.setAttribute('data-lock', '');
        box.appendChild(b);
      }
      var m = mobile();
      if (m && !inp.disabled) { inp.setAttribute('readonly', ''); inp.setAttribute('data-pp', '1'); inp.setAttribute('inputmode', 'none'); }
      else if (inp.getAttribute('data-pp') === '1') { inp.removeAttribute('readonly'); inp.removeAttribute('data-pp'); inp.removeAttribute('inputmode'); }
    });
  }
  new MutationObserver(function () { clearTimeout(decorate._t); decorate._t = setTimeout(decorate, 40); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', function () { clearTimeout(decorate._r); decorate._r = setTimeout(decorate, 150); });
  decorate();

  document.addEventListener('click', function (e) {
    var tg = e.target.closest('.pp-tg');
    var inp = tg ? tg.parentNode.querySelector('.f-name') : (e.target.classList && e.target.classList.contains('f-name') ? e.target : null);
    if (!inp || inp.disabled) return;
    if (mobile()) { e.preventDefault(); openSheet(inp.closest('.prow')); return; }
    if (tg) { e.preventDefault(); var ac = inp.closest('.prow').querySelector('.ac'); if (ac && !ac.classList.contains('hidden')) { ac.classList.add('hidden'); return; } inp.focus(); showList(inp, true); return; }
    showList(inp, false);
  }, true);
  document.addEventListener('focusin', function (e) {
    var inp = e.target; if (!inp.classList || !inp.classList.contains('f-name') || inp.disabled) return;
    if (mobile()) { inp.blur(); openSheet(inp.closest('.prow')); return; }
    showList(inp, false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet) closeSheet(); });
})();

/* =====================================================================
 *  কন্টাক্ট থেকে নম্বর — সব ফোনে
 *  - Android Chrome: ফোনের কন্টাক্ট লিস্ট সরাসরি খোলে (আগের মতো)
 *  - iPhone / অন্য ব্রাউজার (যেখানে সরাসরি লিস্ট খোলে না): ছোট মেনু —
 *    ১) কপি করা নম্বর পেস্ট, ২) কন্টাক্ট কার্ড (.vcf) থেকে নাম+নম্বর, ৩) Safari তে সরাসরি লিস্ট চালুর নিয়ম
 * ===================================================================== */
(function () {
  var F = window.__scsChemFx;
  if (!F || !F.ACT) return;
  function T(en, bn) { return (window.SCS && SCS.lang === 'bn') ? bn : en; }
  var $ = F.$;
  var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function bdNum(s) {
    var d = String(s || '').replace(/[^\d+]/g, '');
    var m = d.replace(/^\+?880/, '0').match(/01[3-9]\d{8}/);
    return m ? m[0] : d.replace(/^\+?880/, '0');
  }
  function put(tel, name) {
    if (tel) $('mobile').value = bdNum(tel);
    if (name && !$('clientName').value) $('clientName').value = name;
    try { F.onMobile(); } catch (e) {}
    try { $('mobile').dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
  }
  function pickBest(list) {
    list = (list || []).filter(Boolean);
    var bd = list.filter(function (x) { return /01[3-9]\d{8}/.test(String(x).replace(/[^\d]/g, '').replace(/^880/, '0')); });
    return (bd[0] || list[0] || '');
  }
  function native() {
    return navigator.contacts.select(['name', 'tel'], { multiple: false }).then(function (r) {
      if (!r || !r.length) return; var c = r[0];
      put(pickBest(c.tel), c.name && c.name[0]);
    });
  }
  function parseVcf(txt) {
    txt = String(txt || '').replace(/\r?\n[ \t]/g, '');            // ভাঙা লাইন জোড়া
    var fn = (txt.match(/^FN[^:]*:(.*)$/mi) || [])[1] || '';
    if (!fn) { var n = (txt.match(/^N[^:]*:(.*)$/mi) || [])[1] || ''; fn = n.split(';').slice(0, 2).reverse().join(' ').trim(); }
    var tels = []; txt.replace(/^(?:item\d+\.)?TEL[^:]*:(.*)$/gmi, function (m, v) { tels.push(v.trim()); return m; });
    return { name: fn.replace(/\\,/g, ',').trim(), tel: pickBest(tels) };
  }
  function menu() {
    if (SCS.dialogCss) SCS.dialogCss();
    var d = document.createElement('div'); d.className = 'scs-dlg';
    var b = 'display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid #e5e7eb;background:#f8fafc;border-radius:14px;padding:12px;margin-top:8px;font:inherit;font-weight:700;cursor:pointer;color:#0f172a';
    d.innerHTML = '<div class="bx"><b style="font-size:16px">📇 ' + T('Number from contacts', 'কন্টাক্ট থেকে নম্বর') + '</b>' +
      '<button type="button" data-k="paste" style="' + b + '"><span style="font-size:22px">📋</span><span>' + T('Paste a copied number', 'কপি করা নম্বর পেস্ট করুন') + '<br><small style="font-weight:500;color:#64748b">' + T('Contacts → open the person → press & hold the number → Copy', 'কন্টাক্টস → মানুষটা খুলুন → নম্বরে চেপে ধরে Copy') + '</small></span></button>' +
      '<button type="button" data-k="vcf" style="' + b + '"><span style="font-size:22px">👤</span><span>' + T('Choose a contact card (.vcf)', 'কন্টাক্ট কার্ড (.vcf) বাছুন') + '<br><small style="font-weight:500;color:#64748b">' + T('Contacts → person → Share Contact → Save to Files, then choose it here (name + number)', 'কন্টাক্টস → মানুষটা → Share Contact → Save to Files, তারপর এখানে বাছুন (নাম + নম্বর দুটোই আসবে)') + '</small></span></button>' +
      (isIOS ? '<div style="font-size:12px;color:#64748b;margin-top:10px;line-height:1.5">💡 ' + T('To open the iPhone contact list directly: Settings → Apps → Safari → Advanced → Feature Flags → turn on "Contact Picker API", then reopen this page.', 'আইফোনের কন্টাক্ট লিস্ট সরাসরি খুলতে: Settings → Apps → Safari → Advanced → Feature Flags → "Contact Picker API" চালু করে পেজটা আবার খুলুন।') + '</div>' : '') +
      '<div class="bt"><button type="button" class="n" data-k="x">' + T('Close', 'বন্ধ') + '</button></div></div>';
    var f = document.createElement('input'); f.type = 'file'; f.accept = '.vcf,text/vcard,text/x-vcard,text/directory'; f.style.display = 'none'; d.appendChild(f);
    var close = function () { d.remove(); };
    f.onchange = function () {
      var x = f.files && f.files[0]; if (!x) return;
      var rd = new FileReader(); rd.onload = function () {
        var c = parseVcf(rd.result);
        if (!c.tel) { SCS.toast && SCS.toast(T('No phone number in this card', 'এই কার্ডে কোনো নম্বর নেই')); return; }
        put(c.tel, c.name); close();
      }; rd.readAsText(x);
    };
    d.addEventListener('click', function (e) {
      if (e.target === d) return close();
      var k = (e.target.closest('[data-k]') || {}).dataset; k = k && k.k;
      if (k === 'x') close();
      else if (k === 'vcf') f.click();
      else if (k === 'paste') {
        var fail = function () { close(); var m = $('mobile'); m.focus(); m.select && m.select(); SCS.toast && SCS.toast(T('Press and hold in the box → Paste', 'ঘরে চেপে ধরে Paste চাপুন')); };
        if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (t) { if (/\d{6,}/.test(String(t).replace(/\D/g, ''))) { put(t); close(); } else fail(); }, fail);
        else fail();
      }
    });
    document.body.appendChild(d);
  }
  F.ACT.pickContact = function () {
    if (navigator.contacts && navigator.contacts.select) native().catch(function () { menu(); });
    else menu();
  };
})();


/* =====================================================================
 *  v37: Delete Order — সব অর্ডারের তালিকা, সার্চ, আগের মাস, মার্ক করে একসাথে ডিলিট (৪ বার নিশ্চিতকরণ)
 * ===================================================================== */
(function () {
  if (!window.__scsAdmApi) return;
  var A = window.__scsDelApi = window.__scsAdmApi(), S = A.S;
  function t(en, bn) { return A.t(en, bn); }
  function esc(v) { return A.esc(v); }
  function admCard(a, b, c) { return A.admCard(a, b, c); }
  function gs() { return A.gs.apply(null, arguments); }
  function gsq() { return A.gsq.apply(null, arguments); }
  function gsRetry(a, n) { return A.gsRetry(a, n); }
  function loading(on) { A.loading(on); }
  function toast(m, k) { A.toast(m, k); }
  var now = new Date();
  var ST = { y: now.getFullYear(), m: now.getMonth() + 1, all: false, q: '', list: null, sel: {}, busy: false, err: '', more: false, seq: 0, tm: null };
  var MEN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MBN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  function T(en, bn) { return t(en, bn); }
  function el(id) { return document.getElementById(id); }
  var BTN = 'border:1px solid rgba(128,128,128,.4);border-radius:10px;padding:7px 12px;font-weight:800;font-size:12px;cursor:pointer;background:transparent;color:inherit';
  var RED = 'border:0;border-radius:10px;padding:7px 12px;font-weight:800;font-size:12px;cursor:pointer;background:#e11d48;color:#fff';

  function head() {
    return '<div style="display:flex;flex-wrap:wrap;gap:7px;align-items:center">' +
      '<button type="button" data-scsdel="prev" style="' + BTN + '"' + (ST.all ? ' disabled' : '') + '>‹</button>' +
      '<b style="font-size:13px;min-width:120px;text-align:center">' + (ST.all ? T('All months', 'সব মাস') : T(MEN[ST.m - 1], MBN[ST.m - 1]) + ' ' + ST.y) + '</b>' +
      '<button type="button" data-scsdel="next" style="' + BTN + '"' + (ST.all ? ' disabled' : '') + '>›</button>' +
      '<button type="button" data-scsdel="all" style="' + (ST.all ? RED.replace('#e11d48', '#0f172a') : BTN) + '">' + T('All months', 'সব মাস') + '</button>' +
      '<button type="button" data-scsdel="reload" style="' + BTN + '">⟳</button></div>';
  }
  function body() {
    if (ST.err) return '<div style="color:#e11d48;font-size:12px;padding:12px 0">' + esc(ST.err) + '</div>';
    if (!ST.list) return '<div style="font-size:12px;opacity:.6;padding:18px 0;text-align:center">' + T('Loading orders…', 'অর্ডার আনা হচ্ছে…') + '</div>';
    if (!ST.list.length) return '<div style="font-size:12px;opacity:.6;padding:18px 0;text-align:center">' + T('No orders found.', 'কোনো অর্ডার পাওয়া যায়নি।') + '</div>';
    var n = Object.keys(ST.sel).length;
    return '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;position:sticky;top:0;padding:6px 0">' +
      '<label style="display:flex;gap:7px;align-items:center;font-size:12px;font-weight:800;cursor:pointer"><input type="checkbox" data-scsdel="markall"' + (n && n === ST.list.length ? ' checked' : '') + ' style="width:17px;height:17px">' + T('Mark all', 'সব মার্ক') + ' (' + ST.list.length + (ST.more ? '+' : '') + ')</label>' +
      '<button type="button" data-scsdel="delsel" style="' + RED + (n ? '' : ';opacity:.4') + '"' + (n ? '' : ' disabled') + '>🗑 ' + T('Delete marked', 'মার্ক করা ডিলিট') + ' (' + n + ')</button></div>' +
      ST.list.map(function (o) {
        return '<div style="display:flex;gap:9px;align-items:flex-start;border:1px solid ' + (ST.sel[o.no] ? '#e11d48' : 'rgba(128,128,128,.28)') + ';border-radius:12px;padding:9px 10px;margin-top:7px">' +
          '<input type="checkbox" data-scsdel="mark" data-no="' + esc(o.no) + '"' + (ST.sel[o.no] ? ' checked' : '') + ' style="width:18px;height:18px;margin-top:2px;flex:none">' +
          '<div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:800">' + esc(o.no) + ' · ' + esc(o.client || '—') + '</div>' +
          '<div style="font-size:11px;opacity:.7">' + esc(o.date) + (o.mobile ? ' · ' + esc(o.mobile) : '') + (o.by ? ' · ' + esc(o.by) : '') + '</div>' +
          '<div style="font-size:11px;opacity:.85;word-break:break-word">' + esc(o.items.join(' · ')) + '</div></div>' +
          '<div style="text-align:right;flex:none"><div style="font-size:12px;font-weight:800">৳ ' + Math.round(o.total).toLocaleString('en-US') + '</div>' +
          '<button type="button" data-scsdel="one" data-no="' + esc(o.no) + '" style="' + RED + ';padding:4px 9px;margin-top:5px">' + T('Delete', 'ডিলিট') + '</button></div></div>';
      }).join('');
  }
  function paint() { var h = el('scsDelHead'), b = el('scsDelList'); if (h) h.innerHTML = head(); if (b) b.innerHTML = body(); }
  function load() {
    var seq = ++ST.seq; ST.list = null; ST.err = ''; paint();
    var q = ST.q.trim(), pre = (ST.all || q) ? '' : String(ST.y) + (ST.m < 10 ? '0' : '') + ST.m;   // সার্চ সবসময় সব মাসে
    gs('scsOrdersRange', pre, q).then(function (r) {
      if (seq !== ST.seq) return;
      var map = {}, list = [];
      (r.rows || []).forEach(function (x) {
        var no = String(x[1] || '').trim(); if (!no) return;
        var o = map[no]; if (!o) { o = map[no] = { no: no, date: String(x[0] || '').slice(0, 10), client: x[3], mobile: String(x[4] || ''), by: x[16], items: [], total: Number(x[14]) || 0 }; list.push(o); }
        o.items.push(String(x[6] || '') + ' ' + (x[7] || '') + ' ' + (x[8] || ''));
        o.total += Number(x[12]) || 0;
      });
      list.sort(function (a, b) { return b.no.localeCompare(a.no, undefined, { numeric: true }); });
      ST.list = list; ST.more = !!r.more;
      var keep = {}; list.forEach(function (o) { if (ST.sel[o.no]) keep[o.no] = 1; }); ST.sel = keep;
      paint();
    }).catch(function (e) { if (seq !== ST.seq) return; ST.list = []; ST.err = e.message; paint(); });
  }

  /* নিশ্চিতকরণ ঘর (টাইপ করে নিশ্চিত করার ধাপসহ) */
  function ask(title, text, yes, word) {
    return new Promise(function (res) {
      var w = document.createElement('div'); w.className = 'scs-ui';
      w.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(2,6,23,.65);display:flex;align-items:center;justify-content:center;padding:16px';
      w.innerHTML = '<div style="background:#fff;color:#0f172a;border-radius:18px;padding:18px;max-width:380px;width:100%;max-height:85vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.35)">' +
        '<div style="font-weight:800;font-size:15px;color:#be123c;margin-bottom:8px">' + esc(title) + '</div><div style="font-size:13px;white-space:pre-line;line-height:1.5">' + esc(text) + '</div>' +
        (word ? '<input data-w autocomplete="off" placeholder="' + word + '" style="width:100%;margin-top:10px;border:2px solid #fda4af;border-radius:10px;padding:9px 11px;font-weight:800;text-transform:uppercase;color:#0f172a;background:#fff">' : '') +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button type="button" data-n style="border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:10px;padding:9px 14px;font-weight:800;cursor:pointer">' + T('Cancel', 'বাতিল') + '</button>' +
        '<button type="button" data-y style="' + RED + ';padding:9px 14px' + (word ? ';opacity:.4' : '') + '"' + (word ? ' disabled' : '') + '>' + esc(yes) + '</button></div></div>';
      var y = w.querySelector('[data-y]'), inp = w.querySelector('[data-w]');
      function end(v) { w.remove(); res(v); }
      if (inp) inp.oninput = function () { var ok = inp.value.trim().toUpperCase() === word; y.disabled = !ok; y.style.opacity = ok ? '1' : '.4'; };
      w.querySelector('[data-n]').onclick = function () { end(false); };
      y.onclick = function () { end(true); };
      document.body.appendChild(w);
    });
  }
  function remove(nos) {
    if (!nos.length || ST.busy) return;
    var n = nos.length, names = nos.slice(0, 12).map(function (no) { var o = (ST.list || []).filter(function (x) { return x.no === no; })[0]; return '• ' + no + (o && o.client ? ' — ' + o.client : ''); }).join('\n') + (n > 12 ? '\n… +' + (n - 12) : '');
    ask('1 / 4 · ' + T('Delete ' + n + ' order(s)?', n + ' টি অর্ডার ডিলিট করবেন?'), names, T('Continue', 'এগিয়ে যান'))
      .then(function (ok) { return ok && ask('2 / 4 · ' + T('This cannot be undone', 'এটা আর ফেরানো যাবে না'), T('All products of these orders are removed from the sheet and the destination sheet. A copy stays in History.', 'এই অর্ডারগুলোর সব প্রোডাক্ট শিট ও ডেস্টিনেশন শিট থেকে মুছে যাবে। হিস্ট্রিতে একটা কপি থাকবে।'), T('I understand', 'বুঝেছি')); })
      .then(function (ok) { return ok && ask('3 / 4 · ' + T('Type DELETE', 'DELETE লিখুন'), T('Type the word DELETE in the box.', 'নিচের ঘরে ইংরেজিতে DELETE লিখুন।'), T('Continue', 'এগিয়ে যান'), 'DELETE'); })
      .then(function (ok) { return ok && ask('4 / 4 · ' + T('Last confirmation', 'শেষ নিশ্চিতকরণ'), T(n + ' order(s) will be deleted now.', 'এখনই ' + n + ' টি অর্ডার ডিলিট হবে।'), '🗑 ' + T('Delete now', 'এখনই ডিলিট')); })
      .then(function (ok) {
        if (!ok) return;
        ST.busy = true; loading(true);
        var done = 0, failed = [];
        var chain = nos.reduce(function (p, no) {
          return p.then(function () {
            return gsq('deleteOrder', no, S.adminPin).then(function () { done++; delete ST.sel[no]; gsRetry(['syncOrderBackground', no], 0).catch(function () {}); }, function (e) { failed.push(no + ': ' + e.message); });
          });
        }, Promise.resolve());
        chain.then(function () {
          ST.busy = false; loading(false); S.cache = {}; S.stats = null; S.hist = null;
          if (done) toast(T(done + ' order(s) deleted', done + ' টি অর্ডার ডিলিট হয়েছে'), 'success');
          if (failed.length) toast(failed.slice(0, 3).join(' | '), 'error');
          load();
        });
      });
  }

  window.__scsAdmOrders = function () {
    setTimeout(load, 0);
    return admCard(T('Delete Order', 'অর্ডার ডিলিট'), T('All orders are listed here. Search, open a previous month, or mark several and delete. Every delete asks 4 times.', 'সব অর্ডার এখানে দেখা যায়। সার্চ করুন, আগের মাস দেখুন, অথবা কয়েকটা মার্ক করে ডিলিট করুন। প্রতিবার ৪ বার নিশ্চিত করতে হবে।'),
      '<div id="scsDelHead">' + head() + '</div>' +
      '<input id="scsDelQ" class="inp mt-3" autocomplete="off" value="' + esc(ST.q) + '" placeholder="' + T('Search all months: order no, client, mobile, address, product…', 'সব মাসে খুঁজুন: অর্ডার নং, ক্লায়েন্ট, মোবাইল, ঠিকানা, প্রোডাক্ট…') + '">' +
      '<div id="scsDelList" class="mt-2">' + body() + '</div>');
  };
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'scsDelQ') return;
    ST.q = e.target.value; clearTimeout(ST.tm); ST.tm = setTimeout(load, 500);
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-scsdel]'); if (!b || ST.busy) return;
    var a = b.getAttribute('data-scsdel'), no = b.getAttribute('data-no');
    if (a === 'prev' || a === 'next') { ST.m += a === 'prev' ? -1 : 1; if (ST.m < 1) { ST.m = 12; ST.y--; } if (ST.m > 12) { ST.m = 1; ST.y++; } ST.sel = {}; load(); }
    else if (a === 'all') { ST.all = !ST.all; ST.sel = {}; load(); }
    else if (a === 'reload') load();
    else if (a === 'mark') { if (b.checked) ST.sel[no] = 1; else delete ST.sel[no]; paint(); }
    else if (a === 'markall') { ST.sel = {}; if (b.checked) (ST.list || []).forEach(function (o) { ST.sel[o.no] = 1; }); paint(); }
    else if (a === 'delsel') remove(Object.keys(ST.sel));
    else if (a === 'one') remove([no]);
  });
})();

/* v71: হিস্টোরি (রেকর্ড) মোছা শুধু অ্যাপের Admin এর — সাধারণ ইউজারের কাছে বোতামই দেখায় না, তাই পিনও চায় না */
(function () {
  var s = document.createElement('style');
  s.textContent = 'body.scs-nohistdel [data-act="histDel"],body.scs-nohistdel [data-act="histClear"]{display:none!important}';
  document.head.appendChild(s);
  var n = 0, iv = setInterval(function () { if (window.SCS && SCS.role) { clearInterval(iv); document.body.classList.toggle('scs-nohistdel', SCS.role !== 'admin'); } else if (++n > 100) clearInterval(iv); }, 150);
})();
