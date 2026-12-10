/* ===== SCS v20: 💳 ধার / Loan (Borrowed) — কালেকশন বা ক্যাশ ও ব্যাংকের হিসাবের সাথে মেশে না ===== */
var LN = null, LNbusy = false;
function lnLoad(force) {
  if (LNbusy || (LN && !force)) return;
  LNbusy = true;
  srv('scsLoanList').then(function (l) { LN = l || []; LNbusy = false; if (S.view === 'loans' || S.view === 'report') render(); })
    .catch(function (e) { LNbusy = false; LN = LN || []; toast(e.message, 'error'); if (S.view === 'loans') render(); });
}
function lnPaid(x) { return (x.pays || []).reduce(function (s, p) { return s + n(p.amount); }, 0); }
function lnLeft(x) { return Math.round((n(x.amount) - lnPaid(x)) * 100) / 100; }
function lnStatus(x) {
  var left = lnLeft(x), today = todayStr();
  if (left <= 0) return ['paid', L('Paid off', 'পরিশোধ শেষ'), 'bg-emerald-50 text-emerald-700 border-emerald-200'];
  if (x.due && x.due < today) return ['late', L('Overdue', 'মেয়াদ পার'), 'bg-rose-50 text-rose-700 border-rose-200'];
  if (lnPaid(x) > 0) return ['part', L('Part paid', 'আংশিক শোধ'), 'bg-amber-50 text-amber-700 border-amber-200'];
  return ['open', L('Not paid', 'শোধ হয়নি'), 'bg-sky-50 text-sky-700 border-sky-200'];
}
function lnRows() {
  var m = gMatch(), q = String(S.lnq || '').trim().toLowerCase(), f = S.lnf || 'all';
  var list = (LN || []).filter(function (x) {
    if (!m(x.date)) return false;
    if (q && (x.lender + ' ' + (x.phone || '') + ' ' + (x.note || '')).toLowerCase().indexOf(q) < 0) return false;
    var st = lnStatus(x)[0];
    if (f === 'due' && st === 'paid') return false;
    if (f === 'paid' && st !== 'paid') return false;
    if (f === 'late' && st !== 'late') return false;
    return true;
  });
  var srt = S.lns || 'new';
  list.sort(function (a, b) {
    if (srt === 'big') return n(b.amount) - n(a.amount);
    if (srt === 'left') return lnLeft(b) - lnLeft(a);
    if (srt === 'az') return String(a.lender).localeCompare(String(b.lender), 'en', { sensitivity: 'base' });
    if (srt === 'due') return String(a.due || '9999').localeCompare(String(b.due || '9999'));
    var c = a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    return srt === 'old' ? c : -c;
  });
  return list;
}
function loansView() {
  if (!LN) { lnLoad(); return '<div class="' + CARD + ' text-xs text-slate-500 flex items-center gap-2">' + ic('sync', 'w-4 h-4 animate-spin') + L('Loading loans…', 'ধারের হিসাব আসছে…') + '</div>'; }
  var R = lnRows(), tb = 0, tp = 0, tl = 0, who = {};
  R.forEach(function (x) { tb += n(x.amount); tp += lnPaid(x); tl += lnLeft(x); who[x.lender] = 1; });
  var sel = function (id, cur, opts) { return '<select id="' + id + '" class="no-print text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 cursor-pointer">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; };
  var bar = '<div class="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3 py-1.5 shadow-xs"><div class="flex items-center flex-wrap gap-2"><span class="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">' + ic('wallet', 'w-4 h-4') + '</span><b class="text-sm">' + L('Loan / Borrowed amount', 'ধার / লোন') + '</b>' + gPill() +
    sel('lnf', S.lnf || 'all', [['all', L('All loans', 'সব ধার')], ['due', L('Still owed', 'বাকি আছে')], ['late', L('Overdue', 'মেয়াদ পার')], ['paid', L('Paid off', 'পরিশোধ শেষ')]]) +
    sel('lns', S.lns || 'new', [['new', '↓ ' + L('Newest first', 'নতুন আগে')], ['old', '↑ ' + L('Oldest first', 'পুরনো আগে')], ['big', L('Highest amount', 'বেশি টাকা আগে')], ['left', L('Most remaining', 'বেশি বাকি আগে')], ['due', L('Due date', 'শোধের তারিখ')], ['az', L('Lender A → Z', 'নাম A → Z')]]) +
    '<input id="lnq" value="' + esc(S.lnq || '') + '" placeholder="' + L('Search name / phone…', 'নাম / ফোন খুঁজুন…') + '" class="no-print text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 w-40">' +
    '</div><div class="flex items-center flex-wrap gap-1.5">' +
    '<button type="button" data-a="lnadd" class="' + BTN_P + '">' + ic('plus', 'w-3.5 h-3.5') + '<span>' + L('Add Entry', 'অ্যাড এন্ট্রি') + '</span></button>' +
    '<button type="button" data-a="lnhist" class="' + BTN_S + '">' + ic('refresh', 'w-3.5 h-3.5') + '<span>' + L('Entry History', 'এন্ট্রি হিস্টোরি') + '</span></button>' +
    '<button type="button" data-a="lncsv" class="' + BTN_S + '">' + ic('down', 'w-3.5 h-3.5') + '<span>CSV</span></button>' +
    '<button type="button" data-a="printp" class="' + BTN_S + '">' + ic('print', 'w-3.5 h-3.5') + '<span>' + L('Print all', 'সব প্রিন্ট') + '</span></button>' +
    '<button type="button" data-a="lnref" title="' + L('Refresh', 'রিফ্রেশ') + '" class="' + BTN_S + '">' + ic('refresh', 'w-3.5 h-3.5') + '</button></div></div>';
  var tiles = '<div class="grid grid-cols-2 lg:grid-cols-4 gap-2">' +
    [[L('Total borrowed', 'মোট ধার'), money(tb), 'text-slate-900 dark:text-white'], [L('Repaid', 'শোধ হয়েছে'), money(tp), 'text-emerald-600'], [L('Remaining', 'বাকি আছে'), money(tl), 'text-rose-600'], [L('Lenders', 'যাদের কাছে ধার'), String(Object.keys(who).length), 'text-sky-600']]
      .map(function (t) { return '<div class="rounded-2xl p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"><div class="text-[11px] font-bold text-slate-500 uppercase tracking-wide">' + t[0] + '</div><div class="text-lg font-black ' + t[2] + '">' + t[1] + '</div></div>'; }).join('') + '</div>';
  var rows = R.length ? R.map(function (x, i) {
    var st = lnStatus(x), paid = lnPaid(x), left = lnLeft(x);
    return '<tr><td class="' + TD + ' text-center">' + (i + 1) + '</td><td class="' + TD + ' text-center whitespace-nowrap">' + esc(x.date) + '</td>' +
      '<td class="' + TD + ' text-left font-bold">' + esc(x.lender) + (x.phone ? '<div class="text-[10px] font-normal text-slate-500">' + esc(x.phone) + '</div>' : '') + (x.note ? '<div class="text-[10px] font-normal text-slate-500">' + esc(x.note) + '</div>' : '') + '</td>' +
      '<td class="' + TD + ' text-left whitespace-nowrap">' + esc(x.account ? accName(x.account) : '—') + '</td>' +
      '<td class="' + TDN + '">' + fmt(x.amount) + '</td><td class="' + TDN + ' text-emerald-700">' + fmt(paid) + '</td><td class="' + TDN + ' font-black ' + (left > 0 ? 'text-rose-600' : '') + '">' + fmt(left) + '</td>' +
      '<td class="' + TD + ' text-center whitespace-nowrap">' + esc(x.due || '—') + '</td>' +
      '<td class="' + TD + ' text-center"><span class="text-[10px] px-1.5 py-0.5 rounded-full font-bold border whitespace-nowrap ' + st[2] + '">' + st[1] + '</span></td>' +
      '<td class="' + TD + ' text-center no-print whitespace-nowrap"><button type="button" data-a="lnview" data-id="' + esc(x.id) + '" title="' + L('Repayments — add / see', 'শোধ — যোগ / দেখুন') + '" class="p-1 rounded-md text-emerald-700 hover:bg-emerald-50 cursor-pointer">' + ic('wallet', 'w-3.5 h-3.5') + '</button>' +
      '<button type="button" data-a="lnhist" data-id="' + esc(x.id) + '" title="' + L('Entry history of this entry (edit / delete)', 'এই এন্ট্রির হিস্টোরি (এডিট / ডিলিট)') + '" class="p-0.5 rounded text-slate-400 hover:text-sky-700 hover:bg-sky-50 cursor-pointer text-[11px] leading-none">🕘</button></td></tr>';
  }).join('') : emptyRow(10, L('No loans yet. Tap "Add Entry" to add one.', 'এখনো কোনো ধার নেই। "অ্যাড এন্ট্রি" চাপুন।'));
  var foot = '<td colspan="4" class="' + TD + ' text-center uppercase tracking-wider">Total =</td><td class="' + TDN + '">' + fmt(tb) + '</td><td class="' + TDN + '">' + fmt(tp) + '</td><td class="' + TDN + '">' + fmt(tl) + '</td><td colspan="3" class="' + TD + '"></td>';
  var card1 = tableCard(L('Loan list', 'ধারের তালিকা'), th('SL', 'w-10') + th(L('Date', 'তারিখ')) + th(L('From whom', 'কার কাছ থেকে'), 'text-left') + th(L('Received in', 'কোথায় এসেছে'), 'text-left') + th(L('Borrowed', 'ধার')) + th(L('Repaid', 'শোধ'), 'text-emerald-300') + th(L('Remaining', 'বাকি'), 'text-rose-300') + th(L('Repay by', 'শোধের তারিখ')) + th(L('Status', 'অবস্থা')) + th('', 'no-print w-14'),
    rows, foot, '', { key: 'ln1', words: tl, ptitle: L('Loan / Borrowed amount', 'ধার / লোন') + ' — ' + gLabel() });
  // কার কাছে কত (নাম অনুযায়ী)
  var by = {};
  R.forEach(function (x) { var k = x.lender; by[k] = by[k] || { c: 0, b: 0, p: 0, l: 0 }; by[k].c++; by[k].b += n(x.amount); by[k].p += lnPaid(x); by[k].l += lnLeft(x); });
  var names = Object.keys(by).sort(function (a, b) { return by[b].l - by[a].l; });
  var rows2 = names.length ? names.map(function (k, i) { var o = by[k]; return '<tr><td class="' + TD + ' text-center">' + (i + 1) + '</td><td class="' + TD + ' text-left font-bold">' + esc(k) + '</td><td class="' + TD + ' text-center">' + o.c + '</td><td class="' + TDN + '">' + fmt(o.b) + '</td><td class="' + TDN + ' text-emerald-700">' + fmt(o.p) + '</td><td class="' + TDN + ' font-black ' + (o.l > 0 ? 'text-rose-600' : '') + '">' + fmt(o.l) + '</td></tr>'; }).join('') : emptyRow(6, '—');
  var card2 = tableCard(L('By lender', 'কার কাছে কত'), th('SL', 'w-10') + th(L('Lender', 'নাম'), 'text-left') + th(L('Loans', 'কয়বার')) + th(L('Borrowed', 'ধার')) + th(L('Repaid', 'শোধ'), 'text-emerald-300') + th(L('Remaining', 'বাকি'), 'text-rose-300'),
    rows2, '<td colspan="3" class="' + TD + ' text-center uppercase tracking-wider">Total =</td><td class="' + TDN + '">' + fmt(tb) + '</td><td class="' + TDN + '">' + fmt(tp) + '</td><td class="' + TDN + '">' + fmt(tl) + '</td>', '', { key: 'ln2', ptitle: L('Loans by lender', 'কার কাছে কত ধার') + ' — ' + gLabel() });
  return '<div class="space-y-3">' + bar + '<p class="no-print text-[11px] text-slate-500 -mt-1 px-1">ℹ️ ' + L('The borrowed amount is added to the Total Amount report. Repayments are never subtracted there — they are kept only here.', 'ধার নেওয়া টাকা টোটাল অ্যামাউন্ট রিপোর্টে যোগ হয়। শোধের টাকা সেখানে কখনো বিয়োগ হয় না — শুধু এখানে থাকে।') + '</p>' + tiles + card1 + card2 + '</div>';
}
function lnAccSel(name, val) {
  return '<select name="' + name + '" class="' + INP + '"><option value="">—</option>' + accList().map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === val ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('') + '</select>';
}
function lnForm(x) {
  x = x || { date: todayStr(), pays: [] };
  modal(mHead(x.id ? L('Edit loan', 'ধার এডিট') : L('Add Entry — Loan (borrowed money)', 'অ্যাড এন্ট্রি — ধার / লোন')) +
    '<form id="lnf2" class="space-y-3"><div class="grid grid-cols-2 gap-3">' +
    fld(L('Date borrowed', 'ধারের তারিখ') + ' *', inp('date', x.date, 'date')) + fld(L('Amount', 'টাকার পরিমাণ') + ' *', numi('amount', x.amount)) + '</div>' +
    fld(L('From whom (name)', 'কার কাছ থেকে (নাম)') + ' *', inp('lender', x.lender, 'text', L('e.g. Rahim Uddin / ABC Bank', 'যেমন রহিম উদ্দিন / ABC ব্যাংক'), 'list="lnNames" autocomplete="off"')) +
    '<datalist id="lnNames">' + Object.keys((LN || []).reduce(function (o, y) { o[y.lender] = 1; return o; }, {})).map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist>' +
    '<div class="grid grid-cols-2 gap-3">' + fld(L('Phone', 'ফোন'), inp('phone', x.phone, 'tel')) + fld(L('Repay by (optional)', 'কবে শোধ করতে হবে (ঐচ্ছিক)'), inp('due', x.due, 'date')) + '</div>' +
    fld(L('Money received in (optional)', 'টাকা কোথায় এসেছে (ঐচ্ছিক)'), lnAccSel('account', x.account)) +
    fld(L('Note', 'নোট'), inp('note', x.note)) +
    '<div class="flex justify-end gap-2 pt-1"><button type="button" data-a="' + cancelA() + '" class="' + BTN_S + '">' + L('Cancel', 'বাতিল') + '</button><button type="button" data-a="lnsave" data-id="' + esc(x.id || '') + '" class="' + BTN_P + '">' + ic('check', 'w-3.5 h-3.5') + '<span>' + L('Save', 'সেভ করুন') + '</span></button></div></form>');
}
function lnSaveObj(o, msg) {
  toast(L('Saving…', 'সেভ হচ্ছে…'), 'info');
  return srv('scsLoanSave', JSON.stringify(o), S.role).then(function (l) { LN = l || []; toast(msg || L('Saved', 'সেভ হয়েছে')); render(); return true; })
    .catch(function (e) { toast(e.message, 'error'); return false; });
}
function lnFind(id) { return (LN || []).filter(function (x) { return x.id === id; })[0]; }
function lnPayModal(id) {
  var x = lnFind(id); if (!x) return closeModal();
  var paid = lnPaid(x), left = lnLeft(x);
  var list = (x.pays || []).map(function (p, i) { return '<tr><td class="' + TD + ' text-center">' + (i + 1) + '</td><td class="' + TD + ' text-center whitespace-nowrap">' + esc(p.date) + '</td><td class="' + TDN + '">' + fmt(p.amount) + '</td><td class="' + TD + '">' + esc(p.account ? accName(p.account) : '—') + (p.note ? '<div class="text-[10px] text-slate-500">' + esc(p.note) + '</div>' : '') + '</td><td class="' + TD + ' text-center"><button type="button" data-a="lnprm" data-id="' + esc(x.id) + '" data-v="' + esc(p.id) + '" title="' + L('Delete', 'ডিলিট') + '" class="p-1 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer">' + ic('trash', 'w-3.5 h-3.5') + '</button></td></tr>'; }).join('');
  modal(mHead('💳 ' + esc(x.lender)) +
    '<div class="grid grid-cols-3 gap-2 mb-3 text-center"><div class="rounded-xl bg-slate-50 dark:bg-slate-800 p-2"><div class="text-[10px] text-slate-500 font-bold">' + L('Borrowed', 'ধার') + '</div><b>' + money(x.amount) + '</b><div class="text-[10px] text-slate-500">' + esc(x.date) + '</div></div>' +
    '<div class="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-2"><div class="text-[10px] text-slate-500 font-bold">' + L('Repaid', 'শোধ') + '</div><b class="text-emerald-700">' + money(paid) + '</b></div>' +
    '<div class="rounded-xl bg-rose-50 dark:bg-rose-950/30 p-2"><div class="text-[10px] text-slate-500 font-bold">' + L('Remaining', 'বাকি') + '</div><b class="text-rose-600">' + money(left) + '</b></div></div>' +
    '<div class="text-xs font-bold mb-1">' + L('Repayments', 'শোধের তালিকা') + '</div>' +
    (list ? '<div class="overflow-x-auto mb-3"><table class="w-full border-collapse text-xs"><thead><tr class="bg-slate-800 text-white">' + th('SL') + th(L('Date', 'তারিখ')) + th(L('Amount', 'টাকা')) + th(L('Paid from', 'কোথা থেকে')) + th('') + '</tr></thead><tbody>' + list + '</tbody></table></div>' : '<p class="text-xs text-slate-500 mb-3">' + L('No repayment yet.', 'এখনো কিছু শোধ হয়নি।') + '</p>') +
    (left > 0 ? '<form id="lnpf" class="rounded-2xl border border-slate-200 dark:border-slate-700 p-3 space-y-2"><div class="text-xs font-bold">➕ ' + L('Add Entry — Repayment', 'অ্যাড এন্ট্রি — ধার শোধ') + '</div><div class="grid grid-cols-2 gap-2">' +
      fld(L('Date', 'তারিখ'), inp('date', todayStr(), 'date')) + fld(L('Amount', 'টাকা') + ' (' + L('max ', 'সর্বোচ্চ ') + fmt(left) + ')', numi('amount', '')) + '</div>' +
      '<div class="grid grid-cols-2 gap-2">' + fld(L('Paid from', 'কোথা থেকে দিলেন'), lnAccSel('account', '')) + fld(L('Note', 'নোট'), inp('note', '')) + '</div>' +
      '<div class="flex justify-end gap-2"><button type="button" data-a="lnpfull" data-v="' + left + '" class="' + BTN_S + '">' + L('Pay the rest', 'বাকি সব') + '</button><button type="button" data-a="lnpadd" data-id="' + esc(x.id) + '" class="' + BTN_G + '">' + ic('check', 'w-3.5 h-3.5') + '<span>' + L('Save repayment', 'শোধ সেভ করুন') + '</span></button></div></form>'
      : '<div class="rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold p-2 text-center">✅ ' + L('This loan is fully repaid.', 'এই ধার পুরো শোধ হয়েছে।') + '</div>'), true);
}
/* v28: ধারের হিস্টোরিও এখন সবগুলোর একটাই বড় এন্ট্রি হিস্টোরি (tools/collection-history.js) */
function lnHist(only) { return histModal(true, 'loans', only || ''); }
function lnCsv() {
  var cell = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var out = [['SL', 'Date', 'Lender', 'Phone', 'Received in', 'Borrowed', 'Repaid', 'Remaining', 'Repay by', 'Status', 'Note']];
  lnRows().forEach(function (x, i) { out.push([i + 1, x.date, x.lender, x.phone, x.account ? accName(x.account) : '', x.amount, lnPaid(x), lnLeft(x), x.due, lnStatus(x)[1], x.note]); });
  dl('Loans_' + todayStr() + '.csv', '﻿' + out.map(function (r) { return r.map(cell).join(','); }).join('\r\n'));
}
function lnClick(a, v, id, t) {
  if (a === 'lnref') { LN = null; lnLoad(true); return render(); }
  if (a === 'lnadd') return lnForm();
  if (a === 'lncsv') return lnCsv();
  if (a === 'lnview') return lnPayModal(id);
  if (a === 'lnhist') return lnHist(id || '');
  if (a === 'lnsave') {
    var f = $('#lnf2'), g = function (k) { var el = f.querySelector('[name=' + k + ']'); return el ? el.value : ''; };
    var old = id ? lnFind(id) : null;
    var o = { id: id || '', date: g('date'), amount: g('amount'), lender: g('lender'), phone: g('phone'), due: g('due'), account: g('account'), note: g('note'), pays: old ? old.pays : [] };
    if (!o.date || !(n(o.amount) > 0) || !String(o.lender).trim()) return toast(L('Enter the date, amount and name.', 'তারিখ, টাকা আর নাম দিন।'), 'error');
    if (old && n(o.amount) < lnPaid(old)) return toast(L('The amount cannot be less than what is already repaid.', 'যত শোধ হয়েছে তার চেয়ে কম টাকা দেওয়া যাবে না।'), 'error');
    t.disabled = true;
    var back = S.histOpen;
    return lnSaveObj(o, id ? L('Loan updated', 'ধার আপডেট হয়েছে') : L('Loan added', 'ধার যোগ হয়েছে')).then(function (ok) { if (ok) { closeModal(); if (back) histModal(); } else t.disabled = false; });
  }
  if (a === 'lnpfull') { var am = $('#lnpf [name=amount]'); if (am) am.value = v; return; }
  if (a === 'lnpadd') {
    var x = lnFind(id); if (!x) return;
    var pf = $('#lnpf'), pg = function (k) { var el = pf.querySelector('[name=' + k + ']'); return el ? el.value : ''; };
    var p = { date: pg('date'), amount: pg('amount'), account: pg('account'), note: pg('note') };
    if (!p.date || !(n(p.amount) > 0)) return toast(L('Enter the date and amount.', 'তারিখ আর টাকা দিন।'), 'error');
    if (n(p.amount) > lnLeft(x) + 0.001) return toast(L('More than the remaining amount.', 'বাকির চেয়ে বেশি।'), 'error');
    var o2 = JSON.parse(JSON.stringify(x)); o2.pays = (o2.pays || []).concat([p]);
    t.disabled = true;
    return lnSaveObj(o2, L('Repayment saved', 'শোধ সেভ হয়েছে')).then(function () { lnPayModal(id); });
  }
  if (a === 'lnprm') {
    var x2 = lnFind(id); if (!x2) return;
    var pp = (x2.pays || []).filter(function (q) { return q.id === v; })[0]; if (!pp) return;
    return ask(L('Delete this repayment? ', 'এই শোধের এন্ট্রি ডিলিট করবেন? ') + '<b>' + esc(pp.date) + ' · ' + money(pp.amount) + '</b>', L('Delete', 'ডিলিট'), function () {
      var o3 = JSON.parse(JSON.stringify(x2)); o3.pays = o3.pays.filter(function (q) { return q.id !== v; });
      lnSaveObj(o3, L('Deleted', 'ডিলিট হয়েছে')).then(function () { lnPayModal(id); });
    }, true);
  }
}
document.addEventListener('change', function (e) {
  if (!e.target || S.view !== 'loans') return;
  if (e.target.id === 'lnf') { S.lnf = e.target.value; render(); }
  if (e.target.id === 'lns') { S.lns = e.target.value; render(); }
});
document.addEventListener('input', function (e) {
  if (!e.target || e.target.id !== 'lnq' || S.view !== 'loans') return;
  S.lnq = e.target.value; var pos = e.target.selectionStart;
  clearTimeout(lnClick._t); lnClick._t = setTimeout(function () { render(); var q = $('#lnq'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) {} } }, 250);
});

/* ===== v27: সার্চ / টিক দেওয়া সারির যোগফল — সার্চের পাশে ছোট চিপ, Σ চাপলে প্রতিটা সারিতে ছোট টিক ===== */
S.ticks = S.ticks || {};
function qChip(c, R) {
  var tk = S.ticks[c] || {}, ids = Object.keys(tk), on = !!S.tickOn;
  var sel = ids.length ? R.filter(function (x) { return tk[x.id]; }) : [];
  var sum = function (L2) { return L2.reduce(function (s, x) { return s + n(x.amount); }, 0); };
  var chip = '';
  if (sel.length) chip = '<span class="no-print inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap" title="' + L('Sum of ticked rows', 'টিক দেওয়া সারির যোগফল') + '">✔ ' + sel.length + ' · ' + money(sum(sel)) + '<button type="button" data-a="tickclr" data-v="' + c + '" class="ml-0.5 cursor-pointer opacity-70 hover:opacity-100">✕</button></span>';
  else if (String(S.q || '').trim()) chip = '<span class="no-print inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 whitespace-nowrap" title="' + L('Total of the search result', 'সার্চে পাওয়া সবগুলোর যোগফল') + '">🔎 ' + R.length + ' · ' + money(sum(R)) + '</span>';
  return '<button type="button" data-a="tickon" title="' + (on ? L('Hide tick boxes', 'টিক বক্স লুকান') : L('Tick rows to add them up', 'সারিতে টিক দিয়ে যোগফল দেখুন')) + '" class="no-print w-6 h-6 rounded-md text-[12px] font-black cursor-pointer border ' + (on ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700') + '">Σ</button>' + chip;
}
function tickBox(c, x) {
  if (!S.tickOn) return '';
  var on = !!((S.ticks[c] || {})[x.id]);
  return '<input type="checkbox" data-a="tick" data-c="' + c + '" data-id="' + esc(x.id) + '"' + (on ? ' checked' : '') + ' class="no-print w-3 h-3 accent-emerald-600 cursor-pointer" title="' + L('Add to the sum', 'যোগফলে নিন') + '">';
}
function tickAct(a, t) {
  if (a === 'tickon') { S.tickOn = !S.tickOn; return render(); }
  if (a === 'tickclr') { S.ticks[t.getAttribute('data-v')] = {}; return render(); }
  if (a === 'tick') {
    var c = t.getAttribute('data-c'), id = t.getAttribute('data-id'), m = S.ticks[c] = S.ticks[c] || {};
    if (m[id]) delete m[id]; else m[id] = 1;
    var sc = window.scrollY; render(); window.scrollTo(0, sc);
  }
}