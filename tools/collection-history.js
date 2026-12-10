/* ===== v28: একটাই বড় "এন্ট্রি হিস্টোরি" — প্রজেক্ট বিল, কেমিক্যাল সেলস, ব্যাংক জমা/উত্তোলন/ট্রান্সফার, ধার ও ধার শোধ =====
   ধরন বাছাই (একসাথে কয়েকটা), তারিখ, সার্চ, টিক দিয়ে একসাথে ডিলিট। যে পাতা থেকে খোলা হয় সেই ধরনটা আগে থেকে বাছা থাকে। */
var EH_PIN = 'scs-account', EH_CAP = 400, EH_BY = null;
var EH_TYPES = [
  ['bills', 'Project Bill', 'প্রজেক্ট বিল', '#1d4ed8', '#eff6ff'],
  ['chems', 'Chemical Sales', 'কেমিক্যাল সেলস', '#6d28d9', '#f5f3ff'],
  ['deposit', 'Bank deposit', 'ব্যাংকে জমা', '#047857', '#ecfdf5'],
  ['withdraw', 'Withdraw to cash', 'ব্যাংক থেকে উত্তোলন', '#b45309', '#fffbeb'],
  ['transfer', 'Bank to bank', 'ব্যাংক থেকে ব্যাংক', '#0369a1', '#f0f9ff'],
  ['loan', 'Loan borrowed', 'ধার নেওয়া', '#be185d', '#fdf2f8'],
  ['lpay', 'Loan repayment', 'ধার শোধ', '#334155', '#f1f5f9']
];
function ehType(k) { return EH_TYPES.filter(function (t) { return t[0] === k; })[0] || EH_TYPES[0]; }
function ehPreset(c0) {
  if (c0 === 'bills' || c0 === 'chems') { var o = {}; o[c0] = 1; return o; }
  if (c0 === 'moves') return { deposit: 1, withdraw: 1, transfer: 1 };
  if (c0 === 'loans') return { loan: 1, lpay: 1 };
  return {};
}
/* পুরনো সব জায়গা এই নামেই ডাকে: reset = নতুন করে খোলা, c0 = কোন পাতা থেকে, only = শুধু একটা ধার */
function histModal(reset, c0, only) {
  S.histOpen = true;
  if (reset || !S.eh) {
    S.eh = { types: ehPreset(c0), from: '', to: '', q: '', sort: 'new', m: {}, only: only || '', all: false };
    EH_BY = null;
  }
  if (!EH_BY) { EH_BY = {}; srv('scsEntryBy').then(function (r) { EH_BY = r || {}; ehDraw(); }).catch(function () {}); }
  if (!LN) srv('scsLoanList').then(function (l) { LN = l || []; ehDraw(); }).catch(function (e) { toast(e.message, 'error'); });
  ehShell();
  ehDraw();
}
function ehAll() {
  var out = [], by = EH_BY || {};
  var add = function (type, key, date, title, sub, acct, amount, who, at, ref) {
    out.push({ type: type, key: type + '|' + key, date: String(date || ''), title: title || '—', sub: sub.filter(Boolean).join(' · '), acct: acct || '', amount: n(amount), who: who || '', at: at || '', ref: ref });
  };
  var w = function (id) { var o = by[id]; return o ? o : { n: '', at: '' }; };
  D.bills.forEach(function (x) {
    var b = w(x.id), pm = PM[x.method] || PM.cash;
    add('bills', x.id, x.date, x.company, [x.billNo ? L('Bill ', 'বিল নং ') + x.billNo : '', L(pm[0], pm[1]), x.bank, x.chequeNo ? L('Cheque ', 'চেক ') + x.chequeNo : '', x.receiver ? L('Recv: ', 'গ্রহীতা: ') + x.receiver : '', x.contact ? bdPhone(x.contact) : '', x.remark], accName(acctOf('bills', x)), x.amount, b.n, b.at, { c: 'bills', id: x.id });
  });
  D.chems.forEach(function (x) {
    var b = w(x.id);
    add('chems', x.id, x.date, x.client, [x.orderNo ? L('Order ', 'অর্ডার ') + x.orderNo : '', x.mobile ? bdPhone(x.mobile) : ''], accName(acctOf('chems', x)), x.amount, b.n, b.at, { c: 'chems', id: x.id });
  });
  D.moves.forEach(function (x) {
    var b = w(x.id), k = KIND[x.kind] ? x.kind : 'transfer';
    add(k, x.id, x.date, accName(x.from) + ' → ' + accName(x.to), [x.note], '', x.amount, b.n, b.at, { c: 'moves', id: x.id });
  });
  (LN || []).forEach(function (x) {
    add('loan', x.id, x.date, x.lender, [x.phone, x.note, x.due ? L('Repay by ', 'শোধের তারিখ ') + x.due : ''], x.account ? accName(x.account) : '', x.amount, x.by, x.updatedAt || x.createdAt, { loan: x.id });
    (x.pays || []).forEach(function (p) {
      add('lpay', x.id + '~' + p.id, p.date, x.lender, [p.note, L('Loan of ', 'ধার ') + x.date + ' · ' + money(x.amount)], p.account ? accName(p.account) : '', p.amount, p.by || '', '', { loan: x.id, pay: p.id });
    });
  });
  return out;
}
/* তারিখ + সার্চ (ধরন বাদে) — ধরনের বোতামে সংখ্যা দেখাতে লাগে */
function ehBase() {
  var h = S.eh, q = String(h.q || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  return ehAll().filter(function (r) {
    if (h.only && !(r.ref.loan === h.only)) return false;
    if (h.from && r.date < h.from) return false;
    if (h.to && r.date > h.to) return false;
    if (!q.length) return true;
    var t = ehType(r.type), s = (r.date + ' ' + r.title + ' ' + r.sub + ' ' + r.acct + ' ' + r.amount + ' ' + fmt(r.amount) + ' ' + r.who + ' ' + t[1] + ' ' + t[2]).toLowerCase();
    return q.every(function (w) { return s.indexOf(w) >= 0; });
  });
}
function ehList(base) {
  var h = S.eh, any = Object.keys(h.types).length;
  var list = (base || ehBase()).filter(function (r) { return !any || h.types[r.type]; });
  list.sort(function (a, b) {
    if (h.sort === 'big') return b.amount - a.amount;
    var c = a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
    return h.sort === 'old' ? c : -c;
  });
  return list;
}
function ehMarked(list) { return (list || ehList()).filter(function (r) { return S.eh.m[r.key]; }); }
var ehQuick = function () {
  var t = todayStr();
  return [['today', L('Today', 'আজ'), t, t], ['month', L('This month', 'এই মাস'), t.slice(0, 7) + '-01', t.slice(0, 7) + '-31'], ['year', L('This year', 'এই বছর'), t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'], ['life', L('All time', 'সব সময়'), '', '']];
};
function ehShell() {
  var h = S.eh, IN = 'p-1.5 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs';
  $('#modal').innerHTML = '<div class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs" style="display:flex;align-items:center;justify-content:center;padding:8px" data-a="mbg">' +
    '<div data-a="mbox" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl text-slate-900 dark:text-slate-100" style="width:100%;max-width:1500px;height:calc(100vh - 16px);height:calc(100dvh - 16px);display:flex;flex-direction:column;border-radius:18px;padding:12px;overflow:auto">' +
    '<div class="flex items-center justify-between gap-2 mb-2"><h3 class="text-base font-black">' + L('Entry History', 'এন্ট্রি হিস্টোরি') + '</h3><button type="button" data-a="mclose" title="' + L('Close', 'বন্ধ') + '" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-slate-500">' + ic('x') + '</button></div>' +
    '<div id="ehTypes" class="flex flex-wrap gap-1.5 mb-2"></div>' +
    '<div class="flex flex-wrap items-center gap-2 mb-2 text-xs">' +
      '<div id="ehQuick" class="flex flex-wrap gap-1"></div>' +
      '<label class="flex items-center gap-1"><span class="text-[11px] font-bold text-slate-500">' + L('From', 'থেকে') + '</span><input type="date" id="ehF" value="' + esc(h.from) + '" class="' + IN + '"></label>' +
      '<label class="flex items-center gap-1"><span class="text-[11px] font-bold text-slate-500">' + L('To', 'পর্যন্ত') + '</span><input type="date" id="ehT" value="' + esc(h.to) + '" class="' + IN + '"></label>' +
      '<input id="ehQ" value="' + esc(h.q) + '" placeholder="' + L('Search name, bill / order no, amount, bank, who…', 'নাম, বিল / অর্ডার নং, টাকা, ব্যাংক, কে দিয়েছে…') + '" class="' + IN + '" style="flex:1;min-width:180px">' +
      '<select id="ehS" class="' + IN + '"><option value="new"' + (h.sort === 'new' ? ' selected' : '') + '>↓ ' + L('Newest first', 'নতুন আগে') + '</option><option value="old"' + (h.sort === 'old' ? ' selected' : '') + '>↑ ' + L('Oldest first', 'পুরনো আগে') + '</option><option value="big"' + (h.sort === 'big' ? ' selected' : '') + '>' + L('Highest amount', 'বেশি টাকা আগে') + '</option></select>' +
      '<button type="button" data-a="ehclr" class="' + BTN_S + '">' + L('Clear filter', 'ফিল্টার মুছুন') + '</button>' +
    '</div>' +
    '<div class="flex flex-wrap items-center justify-between gap-2 mb-2"><div id="ehSum" class="text-[11px] flex flex-wrap items-center gap-1.5"></div>' +
      '<button type="button" id="ehDel" data-a="ehdel" class="' + BTN_D + '">' + ic('trash', 'w-3.5 h-3.5') + '<span>' + L('Delete marked', 'মার্ক করা ডিলিট') + ' (<span id="ehCnt">0</span>)</span></button></div>' +
    '<div id="ehList" class="border border-slate-200 dark:border-slate-700 rounded-xl" style="flex:1 1 0;min-height:220px;overflow:auto"></div>' +
    '</div></div>';
  var dates = function () { S.eh.from = $('#ehF').value; S.eh.to = $('#ehT').value; S.eh.all = false; ehDraw(); };
  $('#ehF').onchange = dates; $('#ehT').onchange = dates;
  $('#ehS').onchange = function () { S.eh.sort = this.value; ehDraw(); };
  $('#ehQ').oninput = function () { var v = this.value; clearTimeout(ehShell._t); ehShell._t = setTimeout(function () { if (!$('#ehList')) return; S.eh.q = v; S.eh.all = false; ehDraw(); }, 180); };
}
function ehWho(r) {
  var b = String(r.who || ''); if (!b) return '<span class="text-slate-400">—</span>';
  var nm = /@/.test(b) ? b.replace(/@.*$/, '').replace(/[._]/g, ' ') : b;
  return '<span class="inline-flex items-center gap-1"><span class="w-5 h-5 rounded-full bg-pink-100 text-pink-700 text-[10px] font-black inline-flex items-center justify-center">' + esc(nm.charAt(0).toUpperCase()) + '</span>' + esc(nm) + '</span>' + (r.at && !isNaN(new Date(r.at).getTime()) ? '<div class="text-[10px] text-slate-400">' + esc(dstr(new Date(r.at))) + '</div>' : '');
}
function ehPill(k) { var t = ehType(k); return '<span style="color:' + t[3] + ';background:' + t[4] + ';border:1px solid ' + t[3] + '33;border-radius:999px;padding:1px 7px;font-size:10px;font-weight:700;white-space:nowrap">' + L(t[1], t[2]) + '</span>'; }
function ehSumUpd(list) {
  list = list || ehList();
  var per = {}, mk = ehMarked(list), ms = 0;
  list.forEach(function (r) { per[r.type] = per[r.type] || { c: 0, s: 0 }; per[r.type].c++; per[r.type].s += r.amount; });
  mk.forEach(function (r) { ms += r.amount; });
  var keys = EH_TYPES.map(function (t) { return t[0]; }).filter(function (k) { return per[k]; });
  var box = $('#ehSum'); if (!box) return;
  box.innerHTML = '<b>' + list.length + ' ' + L('entries', 'টি এন্ট্রি') + '</b>' +
    keys.map(function (k) { var t = ehType(k); return '<span style="color:' + t[3] + ';background:' + t[4] + ';border-radius:8px;padding:2px 7px">' + L(t[1], t[2]) + ': <b class="font-mono">' + fmt(per[k].s) + '</b></span>'; }).join('') +
    (mk.length ? '<span class="font-bold" style="color:#be123c;background:#fff1f2;border-radius:8px;padding:2px 7px">✔ ' + L('Marked ', 'মার্ক করা ') + mk.length + ' · <span class="font-mono">' + fmt(ms) + '</span></span>' : '');
  var c = $('#ehCnt'), b = $('#ehDel'); if (c) c.textContent = mk.length; if (b) b.disabled = !mk.length;
}
function ehDraw() {
  if (!$('#ehList') || !S.eh) return;
  var h = S.eh, base = ehBase(), list = ehList(base), cnt = {};
  base.forEach(function (r) { cnt[r.type] = (cnt[r.type] || 0) + 1; });
  var any = Object.keys(h.types).length;
  var chip = function (a, v, on, label) { return '<button type="button" data-a="' + a + '" data-v="' + v + '" class="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ' + (on ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700') + '">' + label + '</button>'; };
  $('#ehTypes').innerHTML = chip('ehtype', '', !any, L('All types', 'সব ধরন') + ' (' + base.length + ')') +
    EH_TYPES.map(function (t) { return chip('ehtype', t[0], !!h.types[t[0]], (h.types[t[0]] ? '✓ ' : '') + L(t[1], t[2]) + ' (' + (cnt[t[0]] || 0) + ')'); }).join('') +
    (h.only ? chip('ehonly', '', false, '✕ ' + L('Only one loan — show all', 'শুধু একটা ধার — সব দেখুন')) : '');
  $('#ehQuick').innerHTML = ehQuick().map(function (q) { return chip('ehquick', q[0], h.from === q[2] && h.to === q[3], q[1]); }).join('');
  $('#ehF').value = h.from; $('#ehT').value = h.to;
  var shown = h.all ? list : list.slice(0, EH_CAP);
  var allOn = list.length > 0 && list.every(function (r) { return h.m[r.key]; });
  var th2 = function (t, extra) { return '<th class="py-2 px-2 bg-slate-800 text-white font-bold ' + (extra || 'text-left') + '" style="position:sticky;top:0;z-index:1;white-space:nowrap">' + t + '</th>'; };
  var rows = shown.map(function (r, i) {
    var on = !!h.m[r.key];
    return '<tr class="border-b border-slate-200 dark:border-slate-700 align-top ' + (on ? 'bg-rose-50 dark:bg-rose-950/30' : '') + '">' +
      '<td class="py-1.5 px-2 text-center"><input type="checkbox" data-ehm="' + esc(r.key) + '"' + (on ? ' checked' : '') + ' class="w-4 h-4 cursor-pointer accent-rose-600"></td>' +
      '<td class="py-1.5 px-2 text-center text-slate-500">' + (i + 1) + '</td>' +
      '<td class="py-1.5 px-2 whitespace-nowrap">' + esc(r.date) + '</td>' +
      '<td class="py-1.5 px-2">' + ehPill(r.type) + '</td>' +
      '<td class="py-1.5 px-2"><b>' + esc(r.title) + '</b>' + (r.sub ? '<div class="text-[10.5px] text-slate-500">' + esc(r.sub) + '</div>' : '') + '</td>' +
      '<td class="py-1.5 px-2 text-[11px]">' + esc(r.acct || '—') + '</td>' +
      '<td class="py-1.5 px-2 text-right font-mono font-bold whitespace-nowrap">' + fmt(r.amount) + '</td>' +
      '<td class="py-1.5 px-2 text-[11px] whitespace-nowrap">' + ehWho(r) + '</td>' +
      '<td class="py-1.5 px-2 text-center whitespace-nowrap"><button type="button" data-a="ehed" data-v="' + esc(r.key) + '" title="' + L('Edit', 'এডিট') + '" class="p-1 rounded-lg hover:bg-amber-100 text-amber-700 cursor-pointer">' + ic('edit', 'w-3.5 h-3.5') + '</button><button type="button" data-a="ehrm" data-v="' + esc(r.key) + '" title="' + L('Delete', 'ডিলিট') + '" class="p-1 rounded-lg hover:bg-rose-100 text-rose-600 cursor-pointer">' + ic('trash', 'w-3.5 h-3.5') + '</button></td></tr>';
  }).join('') || '<tr><td colspan="9" class="py-8 text-center text-slate-400">' + (LN ? L('No entries match the filter', 'এই ফিল্টারে কোনো এন্ট্রি নেই') : L('Loading…', 'আসছে…')) + '</td></tr>';
  var box = $('#ehList'), st = box.scrollTop;
  box.innerHTML = '<table class="w-full text-xs" style="border-collapse:collapse;min-width:760px"><thead><tr>' +
    th2('<input type="checkbox" id="hmall"' + (allOn ? ' checked' : '') + ' title="' + L('Mark all in this filter', 'ফিল্টারের সব মার্ক') + '" class="w-4 h-4 cursor-pointer accent-rose-600">', 'text-center') + th2('SL', 'text-center') + th2(L('Date', 'তারিখ')) + th2(L('Type', 'ধরন')) + th2(L('Details', 'বিবরণ')) + th2(L('Account', 'অ্যাকাউন্ট')) + th2(L('Amount', 'টাকা'), 'text-right') + th2(L('Entered by', 'কে দিয়েছে')) + th2(L('Edit / Delete', 'এডিট / ডিলিট'), 'text-center') +
    '</tr></thead><tbody>' + rows + '</tbody></table>' +
    (list.length > shown.length ? '<div class="p-2 text-center"><button type="button" data-a="ehmore" class="' + BTN_S + '" style="margin:auto">' + L('Show all ', 'সব দেখান ') + list.length + '</button></div>' : '');
  box.scrollTop = st;
  ehSumUpd(list);
}
/* টিক বক্স (সব / একটি) */
function ehChange(t) {
  if (!$('#ehList') || !t) return false;
  if (t.id === 'hmall') { ehList().forEach(function (r) { if (t.checked) S.eh.m[r.key] = 1; else delete S.eh.m[r.key]; }); ehDraw(); return true; }
  var k = t.getAttribute && t.getAttribute('data-ehm');
  if (!k) return false;
  if (t.checked) S.eh.m[k] = 1; else delete S.eh.m[k];
  var tr = t.closest('tr'); if (tr) { tr.classList.toggle('bg-rose-50', t.checked); tr.classList.toggle('dark:bg-rose-950/30', t.checked); }
  var list = ehList(), all = $('#hmall'); if (all) all.checked = list.every(function (r) { return S.eh.m[r.key]; });
  ehSumUpd(list);
  return true;
}
function ehEdit(r) {
  var f = r.ref;
  if (f.pay) return lnPayModal(f.loan);
  if (f.loan) { var x = lnFind(f.loan); if (x) lnForm(JSON.parse(JSON.stringify(x))); return; }
  if (f.c === 'moves') { var m = D.moves.find(function (y) { return y.id === f.id; }); if (!m) return; S.editPin = EH_PIN; return moveForm(JSON.parse(JSON.stringify(m))); }
  editRec(f.c, f.id, EH_PIN);
}
/* একসাথে ডিলিট: আগে একবার নিশ্চিত, তারপর বিল/কেমিক্যাল/ট্রান্সফার একসাথে, ধার ও শোধ একটা একটা করে */
function ehDelete(rows) {
  if (!rows.length) return;
  var recs = [], loans = {}, pays = {}, per = {}, sum = 0;
  rows.forEach(function (r) { per[r.type] = (per[r.type] || 0) + 1; sum += r.amount; if (r.ref.c) recs.push(r.ref); else if (!r.ref.pay) loans[r.ref.loan] = 1; });
  rows.forEach(function (r) { if (r.ref.pay && !loans[r.ref.loan]) (pays[r.ref.loan] = pays[r.ref.loan] || {})[r.ref.pay] = 1; });
  var what = rows.length === 1
    ? '<b>' + esc(rows[0].date) + ' · ' + esc(rows[0].title) + ' · ' + money(rows[0].amount) + '</b>'
    : '<b>' + rows.length + '</b> ' + L('entries', 'টি এন্ট্রি') + ' (' + Object.keys(per).map(function (k) { var t = ehType(k); return L(t[1], t[2]) + ' ' + per[k]; }).join(', ') + ')';
  ask(L('Delete? ', 'ডিলিট করবেন? ') + what +
    (Object.keys(loans).length ? '<br><span class="text-rose-600">' + L('A deleted loan also removes all its repayments.', 'ধার ডিলিট করলে তার সব শোধের হিসাবও যাবে।') + '</span>' : '') +
    '<br><span class="text-[11px] text-slate-500">' + L('Recorded in ⚙ → Activity Log.', '⚙ → অ্যাক্টিভিটি লগে লেখা থাকবে।') + '</span>', L('Delete', 'ডিলিট'), function () {
    rows.forEach(function (r) { delete S.eh.m[r.key]; });
    var jobs = [];
    Object.keys(loans).forEach(function (id) { jobs.push(function () { return srv('scsLoanDelete', id, S.role); }); });
    Object.keys(pays).forEach(function (id) {
      jobs.push(function () {
        var x = lnFind(id); if (!x) return Promise.resolve(LN);
        var o = JSON.parse(JSON.stringify(x)); o.pays = (o.pays || []).filter(function (p) { return !pays[id][p.id]; });
        return srv('scsLoanSave', JSON.stringify(o), S.role);
      });
    });
    if (recs.length) delMany(recs, EH_PIN);
    histModal();
    if (!jobs.length) return;
    toast(L('Deleting…', 'ডিলিট হচ্ছে…'), 'info');
    jobs.reduce(function (p, j) { return p.then(j).then(function (l) { LN = l || LN; }); }, Promise.resolve())
      .then(function () { toast(L('Deleted', 'ডিলিট হয়েছে'), 'info'); })
      .catch(function (e) { toast(e.message, 'error'); })
      .then(function () { ehDraw(); if (S.view === 'loans' || S.view === 'report') render(); });
  }, true);
}
function ehClick(a, v) {
  var h = S.eh; if (!h) return;
  var find = function () { return ehAll().filter(function (r) { return r.key === v; })[0]; };
  if (a === 'ehtype') { if (!v) h.types = {}; else if (h.types[v]) delete h.types[v]; else h.types[v] = 1; h.all = false; return ehDraw(); }
  if (a === 'ehonly') { h.only = ''; return ehDraw(); }
  if (a === 'ehquick') { var q = ehQuick().filter(function (x) { return x[0] === v; })[0]; if (q) { h.from = q[2]; h.to = q[3]; h.all = false; } return ehDraw(); }
  if (a === 'ehclr') { h.types = {}; h.from = ''; h.to = ''; h.q = ''; h.only = ''; h.m = {}; h.all = false; var e = $('#ehQ'); if (e) e.value = ''; return ehDraw(); }
  if (a === 'ehmore') { h.all = true; return ehDraw(); }
  if (a === 'ehed') { var r = find(); if (r) ehEdit(r); return; }
  if (a === 'ehrm') { var r2 = find(); if (r2) ehDelete([r2]); return; }
  if (a === 'ehdel') return ehDelete(ehMarked());
}
