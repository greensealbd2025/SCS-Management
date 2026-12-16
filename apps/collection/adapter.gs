/* =====================================================================
 *  SCS Collection — সার্ভার অ্যাডাপ্টার
 *  - লগইন পিন নেই: SCS অ্যাকাউন্ট দিয়ে ঢোকা ("scs-account")
 *  - অ্যাডমিন পিন = Admin Console এর Collection পিন + অ্যাপে Admin অ্যাক্সেস
 *  - এডিট/টাকা সরানোর সময় পিন আগের মতোই (অ্যাপের ইউজার পিন বা অ্যাডমিন পিন)
 * ===================================================================== */
var __scsColCheck = loginCheck;
loginCheck = function (pin) {
  pin = String(pin == null ? '' : pin);
  if (SCS_GAS.isAdminPin(pin)) return 'admin';
  if (pin === 'scs-account') return 'user';
  var r = __scsColCheck.apply(this, arguments);
  return r === 'admin' ? '' : r;            // অ্যাপের পুরনো অ্যাডমিন পিন আর চলে না
};
isAdmin_ = function (pin) { return SCS_GAS.isAdminPin(String(pin == null ? '' : pin)); };
changeAdminPin = function () {
  throw new Error('Change the admin PIN in SCS Management → Admin Console → Apps & admin PINs. / অ্যাডমিন পিন Admin Console থেকে বদলান।');
};
var __scsColReset = resetPinWithCode;
resetPinWithCode = function (code, which) {
  if (which === 'admin') throw new Error('The admin PIN is set in SCS Management → Admin Console. / অ্যাডমিন পিন Admin Console থেকে।');
  return __scsColReset.apply(this, arguments);
};

/* =====================================================================
 *  v16: অন্য অ্যাপ থেকে অটো কালেকশন
 *  - Project Bill শিটের শেষে দুটো কলাম: "Source (auto)" (যেমন projects:<id>) আর "Project Type" (major / onetime)
 *    Chemical Sales শিটের শেষে: "Source (auto)" (যেমন report:<id>)
 *  - এখানে টাকার পরিমাণ এডিট করলে SCS Projects এর সেই কালেকশনেও বদলায় (ভ্যাট/ট্যাক্স যেমন আছে থাকে)
 *  - এখানে ডিলিট করলে শুধু এখান থেকে যায় (মূল অ্যাপের প্রজেক্ট ডিলিট করলে এখানের রেকর্ড থেকে যায়)
 * ===================================================================== */
F.bills.push(['src', 'Source (auto)', 't'], ['ptype', 'Project Type', 't']);
F.chems.push(['src', 'Source (auto)', 't']);
var __scsColClean = clean_;
clean_ = function (coll, o) {
  var r = __scsColClean.apply(this, arguments);
  if (coll !== 'moves') {
    r.src = String((o && o.src) || '').slice(0, 80);
    if (coll === 'bills') r.ptype = /^one/i.test(String((o && o.ptype) || '')) ? 'onetime' : ((o && o.ptype) ? 'major' : '');
  }
  return r;
};
function scsColRow_(coll, id) {
  var sh = dataSheet_(coll), row = findRow_(sh, id);
  return row ? rowToObj_(coll, sh.getRange(row, 1, 1, F[coll].length).getValues()[0], false) : null;
}
/** টাকা বদলালে মূল অ্যাপেও (এখন শুধু SCS Projects) */
function scsColPushBack_(src, rec) {
  var m = String(src || '').match(/^projects:(.+)$/); if (!m) return;
  var sh = SpreadsheetApp.openById('scs-projects').getSheetByName('DB_Records'); if (!sh) return;
  var n = sh.getLastRow(); if (n < 2) return;
  var v = sh.getRange(2, 1, n - 1, 3).getValues();
  for (var i = 0; i < v.length; i++) {
    if (v[i][0] !== 'bills' || String(v[i][1]) !== m[1]) continue;
    var o = JSON.parse(String(v[i][2]) || '{}');
    var cut = (Number(o.vat) || 0) + (Number(o.tax) || 0) + (Number(o.ait) || 0);
    o.amount = Math.round((Number(rec.amount) + cut) * 100) / 100;   // Collection এ নিট, Projects এ ভ্যাট কাটার আগের টাকা
    if (rec.date) o.date = rec.date;
    sh.getRange(i + 2, 1, 1, 4).setNumberFormat('@').setValues([['bills', String(o.id), JSON.stringify(o), new Date().toISOString()]]);
    return;
  }
}
var __scsColSave = saveRecord;
saveRecord = function (coll, json, pin, who) {
  var o = JSON.parse(json), prev = (o.id && coll !== 'moves') ? scsColRow_(coll, o.id) : null;
  if (prev) { if (!o.src) o.src = prev.src; if (coll === 'bills' && !o.ptype) o.ptype = prev.ptype; }
  var res = __scsColSave.call(this, coll, JSON.stringify(o), pin, who);
  // v26: এখানে এডিট করলে আর প্রজেক্টে ফেরত লেখা হয় না — প্রজেক্ট থেকে আসা টাকা এডিট/ডিলিট শুধু এখান থেকেই
  return res;
};
// অন্য অ্যাপ এখানে লিখলে খোলা স্ক্রিন নিজে থেকে নতুন ডাটা নেয়
var __scsColRev = getRev;
getRev = function () {
  var sig = '';
  try {
    ['bills', 'chems'].forEach(function (c) {
      var keys = F[c].map(function (f) { return f[0]; }), ia = keys.indexOf('amount'), iu = keys.indexOf('updatedAt');
      var sh = dataSheet_(c), n = sh.getLastRow(), sum = 0, mx = '';
      if (n >= 2) sh.getRange(2, 1, n - 1, F[c].length).getValues().forEach(function (r) { sum += Number(r[ia]) || 0; var u = String(r[iu] || ''); if (u > mx) mx = u; });
      sig += c + ':' + n + ':' + Math.round(sum * 100) + ':' + mx + ';';
    });
  } catch (e) {}
  return __scsColRev.apply(this, arguments) + '|' + sig;
};

/* =====================================================================
 *  v20: অ্যাপের নিজের "রিসেট" — সব ডাটা যায় (ক্যাশ ও ব্যাংকের Opening balance আর ধারের হিসাবও)
 *  ব্যাংকের তালিকা, কোম্পানির নাম ইত্যাদি সেটিং থাকে। সেটিংসসহ পুরো রিসেট: ⚙ → ব্যাকআপ · ফুল রিসেট
 * ===================================================================== */
var __scsColResetAll = resetAll;
resetAll = function (pin) {
  var r = __scsColResetAll.apply(this, arguments);
  lock_(function () {
    putSetting_('openings', '{}');
    // v29: রিসেটের পর প্রজেক্ট আর রিপোর্টের কালেকশন আবার নতুন করে আসবে
    var P = PropertiesService.getScriptProperties(); ['SCS_PJ_SEEN', 'SCS_PJ_DEL', 'SCS_COL_PULL_SIG', 'SCS_COL_BY'].forEach(function (k) { P.deleteProperty(k); });
    var sh = home_().getSheetByName(SCS_LN_SHEET), n = sh ? sh.getLastRow() : 0;
    if (n >= 2) sh.deleteRows(2, n - 1);
  });
  return r;
};

/* =====================================================================
 *  v20: 💳 ধার / Loan (Borrowed) — কার কাছ থেকে কবে কত টাকা ধার, কত শোধ, কত বাকি
 *  কালেকশন বা ক্যাশ ও ব্যাংকের হিসাবের সাথে মেশে না — আলাদা শিট "Loans"
 *  প্রতিটা ধারের ভেতরে শোধের তালিকা (pays): [{ id, date, amount, account, note }]
 * ===================================================================== */
var SCS_LN_SHEET = 'Loans';
var SCS_LN_COLS = ['id', 'date', 'lender', 'phone', 'amount', 'account', 'due', 'note', 'pays', 'createdAt', 'updatedAt', 'by'];
function scsLnSheet_() { return sheet_(SCS_LN_SHEET, ['ID', 'Date', 'Lender', 'Phone', 'Amount', 'Received in', 'Due date', 'Note', 'Repayments (JSON)', 'CreatedAt', 'UpdatedAt', 'By']); }
function scsLnDay_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Dhaka', 'yyyy-MM-dd');
  v = String(v == null ? '' : v).trim(); var m = v.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
}
function scsLnMoney_(v) { v = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(v) ? Math.round(v * 100) / 100 : 0; }
function scsLnRead_() {
  var sh = scsLnSheet_(), n = sh.getLastRow(); if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, SCS_LN_COLS.length).getValues().map(function (r) {
    var o = {}; SCS_LN_COLS.forEach(function (k, i) { o[k] = r[i] instanceof Date ? r[i].toISOString() : String(r[i] == null ? '' : r[i]); });
    o.date = scsLnDay_(r[1]); o.due = scsLnDay_(r[6]); o.amount = scsLnMoney_(o.amount);
    try { o.pays = JSON.parse(o.pays || '[]') || []; } catch (e) { o.pays = []; }
    return o;
  }).filter(function (o) { return o.id; });
}
function scsLnClean_(o) {
  var c = { id: String(o.id || '').slice(0, 40) || ('ln' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)) };
  c.date = scsLnDay_(o.date); if (!c.date) throw new Error('তারিখ দিন / Enter the date');
  c.lender = String(o.lender || '').trim().slice(0, 120); if (!c.lender) throw new Error('কার কাছ থেকে ধার — নাম দিন / Enter the lender name');
  c.phone = String(o.phone || '').trim().slice(0, 40);
  c.amount = scsLnMoney_(o.amount); if (!(c.amount > 0)) throw new Error('ধারের টাকার পরিমাণ দিন / Enter the borrowed amount');
  c.account = String(o.account || '').slice(0, 60); c.due = scsLnDay_(o.due); c.note = String(o.note || '').slice(0, 500);
  var paid = 0;
  c.pays = (o.pays || []).map(function (p) {
    var x = { id: String(p.id || '').slice(0, 40) || ('lp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)), date: scsLnDay_(p.date), amount: scsLnMoney_(p.amount), account: String(p.account || '').slice(0, 60), note: String(p.note || '').slice(0, 300) };
    var pby = String(p.by || (p.id ? '' : (Session.getActiveUser().getUsername() || Session.getActiveUser().getEmail() || ''))).slice(0, 120);
    if (pby) x.by = pby;   // v28: নতুন শোধ কে দিল (পুরনোগুলোতে জানা নেই)
    if (!x.date || !(x.amount > 0)) throw new Error('শোধের তারিখ আর টাকা দিন / Enter the repayment date and amount');
    paid += x.amount; return x;
  }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  if (paid > c.amount + 0.001) throw new Error('শোধ ধারের চেয়ে বেশি হতে পারে না / Repaid cannot be more than borrowed');
  return c;
}
function scsLoanList() { return scsLnRead_(); }

/* v28: এন্ট্রি হিস্টোরিতে "কে দিয়েছে" — প্রজেক্ট বিল, কেমিক্যাল, জমা/ট্রান্সফার (শিটে কলাম না বাড়িয়ে আলাদা রাখা) */
function scsEntryBy() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SCS_COL_BY') || '{}') || {}; } catch (e) { return {}; } }
var __scsColWriteLog = writeLog_;
writeLog_ = function (act, coll, id, details, who) {
  try {
    if (act === 'add' && id && (coll === 'bills' || coll === 'chems' || coll === 'moves')) {
      var u = Session.getActiveUser(), nm = u.getUsername() || u.getEmail() || '';
      if (nm) { var m = scsEntryBy(); m[id] = { n: nm, at: new Date().toISOString() }; PropertiesService.getScriptProperties().setProperty('SCS_COL_BY', JSON.stringify(m)); }
    }
  } catch (e) { Logger.log('entry by: ' + e); }
  return __scsColWriteLog.apply(this, arguments);
};
function scsLoanSave(json, who) {
  var c = scsLnClean_(JSON.parse(json));
  return lock_(function () {
    var sh = scsLnSheet_(), n = sh.getLastRow(), row = 0, now = new Date().toISOString(), prev = null;
    if (n >= 2) { var ids = sh.getRange(2, 1, n - 1, 1).getValues(); for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === c.id) { row = i + 2; break; } }
    if (row) prev = sh.getRange(row, 1, 1, SCS_LN_COLS.length).getValues()[0];
    var vals = [c.id, c.date, c.lender, c.phone, c.amount, c.account, c.due, c.note, JSON.stringify(c.pays), prev ? String(prev[9] || now) : now, now, String(Session.getActiveUser().getUsername() || Session.getActiveUser().getEmail() || who || '')];
    sh.getRange(row || n + 1, 1, 1, vals.length).setNumberFormat('@').setValues([vals.map(String)]);
    var paid = c.pays.reduce(function (s, p) { return s + p.amount; }, 0);
    writeLog_(row ? 'edit' : 'add', 'loans', c.id, 'Loan ' + c.date + ' · ' + c.lender + ' · ' + c.amount + ' · repaid ' + paid + ' · due ' + Math.round((c.amount - paid) * 100) / 100, who);
    return scsLnRead_();
  });
}
function scsLoanDelete(id, who) {
  return lock_(function () {
    var sh = scsLnSheet_(), n = sh.getLastRow();
    if (n >= 2) {
      var v = sh.getRange(2, 1, n - 1, SCS_LN_COLS.length).getValues();
      for (var i = 0; i < v.length; i++) if (String(v[i][0]) === String(id)) {
        sh.deleteRow(i + 2);
        writeLog_('delete', 'loans', id, 'Loan ' + scsLnDay_(v[i][1]) + ' · ' + v[i][2] + ' · ' + v[i][4], who);
        break;
      }
    }
    return scsLnRead_();
  });
}

/* =====================================================================
 *  v26: কালেকশন অ্যাপ নিজেই টাকা আনে (অন্য অ্যাপ এখানে লেখে না — তাই আটকায় না)
 *  - Monthly Report: সব মাসের কেমিক্যাল সেলস কালেকশন সবসময় হুবহু (রিপোর্টে যোগ হলে আসে, বদলালে বদলায়, বাদ গেলে চলে যায়)
 *  - Projects: নতুন কালেকশন নিজে থেকে আসে; আগের (পুরনো) গুলো আসে Projects এর "এখনই সব পাঠান" (পিন) চাপলে।
 *    একবার এলে আর যায় না — প্রজেক্টে ডিলিট/এডিট করলেও এখানে যেমন ছিল থাকে; এডিট/ডিলিট শুধু এখান থেকে
 *    (এখান থেকে ডিলিট করলে আর ফিরে আসে না)
 * ===================================================================== */
/** একটা ভুল রেকর্ডের জন্য বাকিগুলো যেন আটকে না যায় */
function scsTryClean_(coll, o, out, label) {
  try { return clean_(coll, o); } catch (e) { out.skip = (out.skip || 0) + 1; if ((out.skipList || (out.skipList = [])).length < 8) out.skipList.push(label + ': ' + e.message); return null; }
}
function scsPullDate_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Dhaka', 'yyyy-MM-dd') : String(v == null ? '' : v).slice(0, 10); }
function scsPullIso_(v) { return v instanceof Date ? v.toISOString() : String(v == null ? '' : v); }
function scsPjGone_(P) { try { return JSON.parse(P.getProperty('SCS_PJ_DEL') || '{}') || {}; } catch (e) { return {}; } }
function scsPjNorm_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]+/g, ''); }
function scsPjManualHit_(o, rows, isrc) {
  var nm = scsPjNorm_(o.company);
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i]; if (!String(r[0] || '') || String(r[isrc] || '')) continue;
    if (scsPullDate_(r[3]) !== o.date || Math.abs((Number(r[6]) || 0) - o.amount) > 1) continue;
    var c = scsPjNorm_(r[4]); if (nm && c && (c.indexOf(nm) >= 0 || nm.indexOf(c) >= 0)) return i;
  }
  return -1;
}
function scsPullFromProjects_(out, P) {
  /* v27: প্রজেক্টের আগের ও নতুন সব কালেকশন নিজে থেকে আসে (বাটন লাগে না)
   *  - প্রজেক্টে এডিট করলে এখানেও বদলায়
   *  - শুধু কালেকশনটা প্রজেক্টে মুছলে (প্রজেক্ট আছে) এখান থেকেও যায়
   *  - পুরো প্রজেক্ট ডিলিট হলে তার কালেকশনের টাকা এখানে থেকে যায়
   *  - এখান থেকে কেউ মুছে দিলে আর ফিরে আসে না */
  var ps; try { ps = SpreadsheetApp.openById('scs-projects'); } catch (e) { out.err.push('Projects: ' + e.message); return; }
  var rec = ps.getSheetByName('DB_Records');
  if (!rec) { out.err.push('Projects: ' + 'DB_Records পাওয়া যায়নি / not readable'); return; }
  var seen = {}, raw = String(P.getProperty('SCS_PJ_SEEN') || '');
  if (/^\s*\{/.test(raw)) { try { seen = JSON.parse(raw) || {}; } catch (e) { seen = {}; } }
  else raw.split(',').forEach(function (x) { if (x) seen[x] = ''; });   // আগের ধরনের তালিকা
  var n = rec.getLastRow(), projs = {}, pays = {}, order = [];
  if (n >= 2) rec.getRange(2, 1, n - 1, 4).getValues().forEach(function (v) {
    var o; try { o = JSON.parse(String(v[2] || '')); } catch (e) { return; }
    if (!o || !o.id) return;
    if (v[0] === 'projects') projs[o.id] = o; else if (v[0] === 'bills' && o.kind === 'payment') { pays[o.id] = o; order.push(o.id); }
  });
  out.pjTotal = order.length;
  var keys = F.bills.map(function (f) { return f[0]; }), w = keys.length, isrc = keys.indexOf('src');
  var sh = dataSheet_('bills'), rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, w).getValues() : [], at = {}, sl = 0, now = new Date().toISOString();
  rows.forEach(function (r, i) { var s = String(r[isrc] || ''); if (/^projects:/.test(s)) at[s.slice(9)] = i; sl = Math.max(sl, Number(r[1]) || 0); });
  var build = function (b, base) {
    var pj = projs[b.pid] || {}, meth = /^(cheque|transfer)$/i.test(String(b.method || '')) ? String(b.method).toLowerCase() : 'cash';
    var net = Math.round(((Number(b.amount) || 0) - (Number(b.vat) || 0) - (Number(b.tax) || 0) - (Number(b.ait) || 0)) * 100) / 100;
    return {
      id: base ? base.id : 'P' + String(b.id).replace(/[^\w-]/g, '').slice(0, 40), sl: base ? base.sl : sl + 1, billNo: String(b.billNo || ''), date: String(b.date || '').slice(0, 10),
      company: String(pj.name || b.company || (base && base.company) || 'Project'), contact: String(b.contact || pj.contact || ''), amount: net, method: meth,
      bank: meth === 'cash' ? '' : String(b.bank || ''), chequeNo: meth === 'cheque' ? String(b.chequeNo || '') : '', chequeDate: meth === 'cheque' ? String(b.chequeDate || '') : '',
      receiver: String(b.receiver || (base && base.receiver) || ''), remark: String(b.remark || b.note || (base && base.remark) || ''),
      createdAt: base ? base.createdAt : now, updatedAt: now, acct: String(b.acct || (base && base.acct) || ''), src: 'projects:' + b.id, ptype: 'major'
    };
  };
  var add = [], del = [], fmts = rowFmts_('bills'), gone = scsPjGone_(P);
  order.forEach(function (bid) {
    var b = pays[bid];
    if (at[bid] !== undefined) {                                   // আছে — প্রজেক্টে বদলালে এখানেও
      var r = rows[at[bid]], base = rowToObj_('bills', r, false), o = build(b, base);
      var same = ['billNo', 'date', 'company', 'contact', 'amount', 'method', 'bank', 'chequeNo', 'chequeDate', 'receiver', 'remark', 'acct'].every(function (k) { return String(base[k] == null ? '' : base[k]) === String(o[k] == null ? '' : o[k]); });
      if (!same) {
        var cc = scsTryClean_('bills', o, out, (o.company || '') + ' ' + o.date);
        if (cc) { cc.sl = base.sl; cc.createdAt = base.createdAt; cc.updatedAt = now; var vals = rowVals_('bills', cc); vals[keys.indexOf('sig')] = r[keys.indexOf('sig')]; sh.getRange(at[bid] + 2, 1, 1, w).setNumberFormats([fmts]).setValues([vals]); out.pjUpd = (out.pjUpd || 0) + 1; }
      }
      seen[bid] = b.pid || ''; return;
    }
    if (gone[bid]) { out.pjGone = (out.pjGone || 0) + 1; return; } // v29: শুধু ইউজার নিজে এখান থেকে ডিলিট করলে আর আনে না
    // v29: আগে হাতে দেওয়া একই তারিখ + টাকা + নামের এন্ট্রি থাকলে নতুন বসে না — সেটার সাথেই যুক্ত (টাকা দুইবার হয় না)
    var hit = scsPjManualHit_(build(b, null), rows, isrc);
    if (hit >= 0) { sh.getRange(hit + 2, isrc + 1).setNumberFormat('@').setValue('projects:' + bid); rows[hit][isrc] = 'projects:' + bid; at[bid] = hit; seen[bid] = b.pid || ''; out.pjLinked = (out.pjLinked || 0) + 1; return; }
    var c2 = scsTryClean_('bills', build(b, null), out, (projs[b.pid] || {}).name + ' ' + (b.date || ''));
    if (!c2) return;
    sl++; c2.sl = sl; add.push(c2); seen[bid] = b.pid || '';
  });
  // প্রজেক্টে আর নেই: প্রজেক্ট থাকলে (শুধু কালেকশনটা মোছা) এখান থেকেও যায়; প্রজেক্টই মুছে গেলে টাকা থাকে
  Object.keys(at).forEach(function (bid) {
    if (pays[bid]) return;
    var pid = seen[bid];
    if (pid && projs[pid]) del.push(at[bid] + 2);
  });
  if (add.length) writeRows_('bills', add);
  del.sort(function (a, b) { return b - a; }).forEach(function (rw) { sh.deleteRow(rw); });
  out.pj = add.length; out.pjDel = del.length;
  P.setProperty('SCS_PJ_SEEN', JSON.stringify(seen));
}function scsPullFromReport_(out) {
  var ms; try { ms = SpreadsheetApp.openById('scs-monthly-report'); } catch (e) { out.err.push('Monthly Report: ' + e.message); return; }
  var man = ms.getSheetByName('DB_ManualData');
  if (!man) { out.note = 'Monthly Report: ' + 'এখনো কোনো মাসের ডাটা নেই, অথবা পড়ার অনুমতি নেই (SQL Run করুন) / no month data yet, or not readable'; return; }
  var n = man.getLastRow(), byMonth = {};
  if (n >= 2) man.getRange(2, 1, n - 1, 3).getValues().forEach(function (v) {
    var mk = String(v[0]).trim(); if (!/^\d{4}-\d{2}$/.test(mk)) return;
    (byMonth[mk] = byMonth[mk] || [])[Number(v[1]) || 0] = String(v[2] || '');
  });
  var months = {}, allOrders = {};
  Object.keys(byMonth).forEach(function (mk) {
    var d = null; try { d = JSON.parse(byMonth[mk].join('')); } catch (e) { out.err.push('Monthly Report ' + mk + ': ' + e.message); return; }
    months[mk] = d || {};
    (months[mk].orders || []).forEach(function (o) { var k = String(o.orderNo || '').trim(); if (k && !allOrders[k]) allOrders[k] = o; });
  });
  var pick = function (o) { return o ? String(o.clientOrProjectName || o.clientName || o.client || o.customerName || o.projectName || o.name || '') : ''; };
  var want = {}, order = [];
  Object.keys(months).sort().forEach(function (mk) {
    var d = months[mk], mo = {};
    (d.orders || []).forEach(function (o) { var k = String(o.orderNo || '').trim(); if (k && !mo[k]) mo[k] = o; });
    (d.collections || []).forEach(function (c, ci) {
      if (!c || c.returned || !(Number(c.collectedAmount) > 0)) return;
      var cid = c.id || ('h' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, [c.orderNo, c.collectionDate, c.collectedAmount, ci].join('|'))).slice(0, 12));
      var on = String(c.orderNo || '').trim(), od = mo[on] || allOrders[on] || c.order || null;
      var src = 'report:' + mk + ':' + cid;
      want[src] = { orderNo: on, date: String(c.collectionDate || '').slice(0, 10), client: pick(c) || pick(c.order) || pick(od) || (on ? 'Order ' + on : ''),
        mobile: String(c.mobileNumber || c.mobile || (od && (od.mobileNumber || od.mobile)) || ''), amount: Math.round(Number(c.collectedAmount) * 100) / 100, cid: cid };
      order.push(src);
    });
  });
  out.rpTotal = order.length;
  var sh = dataSheet_('chems'), w = F.chems.length, keys = F.chems.map(function (f) { return f[0]; }), isrc = keys.indexOf('src');
  var rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, w).getValues() : [], at = {}, sl = 0, now = new Date().toISOString();
  rows.forEach(function (r, i) { var s = String(r[isrc] || ''); if (s) at[s] = i; sl = Math.max(sl, Number(r[1]) || 0); });
  // ১) রিপোর্টে আর নেই (মোছা / ফেরত) — এখান থেকেও যায় (নিচ থেকে মোছা, যাতে সারির নম্বর না সরে)
  var del = [];
  rows.forEach(function (r, i) { var s = String(r[isrc] || ''); if (s.indexOf('report:') === 0 && !want[s]) del.push(i + 2); });
  // ২) বদলেছে — হালনাগাদ
  order.forEach(function (src) {
    if (at[src] === undefined) return;
    var x = want[src], r = rows[at[src]];
    if (String(r[2]) === x.orderNo && scsPullDate_(r[3]) === x.date && String(r[4]) === x.client && Math.abs((Number(r[6]) || 0) - x.amount) < 0.005) return;
    var o = rowToObj_('chems', r, false); o.orderNo = x.orderNo; o.date = x.date; o.client = x.client; o.mobile = x.mobile || o.mobile; o.amount = x.amount; o.updatedAt = now; o.src = src;
    sh.getRange(at[src] + 2, 1, 1, w).setNumberFormats([rowFmts_('chems')]).setValues([rowVals_('chems', o)]); out.rpUpd++;
  });
  // ৩) নতুন — আগে হাতে দেওয়া একই তারিখ + একই টাকা (+ একই অর্ডার নং) থাকলে সেটার সাথেই যুক্ত, না হলে নতুন সারি
  var add = [];
  order.forEach(function (src) {
    if (at[src] !== undefined) return;
    var x = want[src], hit = -1;
    for (var j = 0; j < rows.length; j++) {
      var r = rows[j]; if (String(r[isrc] || '')) continue;
      if (scsPullDate_(r[3]) !== x.date || Math.abs((Number(r[6]) || 0) - x.amount) > 1) continue;
      if (String(r[2] || '').trim() && x.orderNo && String(r[2]).trim() !== x.orderNo) continue;
      hit = j; break;
    }
    if (hit >= 0) { sh.getRange(hit + 2, isrc + 1).setNumberFormat('@').setValue(src); rows[hit][isrc] = src; at[src] = hit; out.rpLinked++; return; }
    var cc = scsTryClean_('chems', { id: 'R' + String(x.cid).replace(/[^\w-]/g, '').slice(0, 40), sl: sl + 1, orderNo: x.orderNo, date: x.date, client: x.client || 'Chemical sale', mobile: x.mobile, amount: x.amount, createdAt: now, updatedAt: now, acct: '', src: src }, out, (x.orderNo || '') + ' ' + x.date);
    if (cc) { sl++; add.push(cc); }
  });
  if (add.length) writeRows_('chems', add);
  out.rp = add.length;
  del.sort(function (a, b) { return b - a; }).forEach(function (rw) { sh.deleteRow(rw); });
  out.rpDel = del.length;
}
/** উৎস বদলেছে কি না (প্রতিবার পুরো হিসাব না করে) */
function scsPullSig_() {
  var sig = [];
  try { var r = SpreadsheetApp.openById('scs-projects').getSheetByName('DB_Records'); sig.push(r ? r.getLastRow() + ':' + String(r.getRange(1, 1, Math.max(1, r.getLastRow()), 4).getValues().reduce(function (m, v) { var a = scsPullIso_(v[3]); return a > m ? a : m; }, '')) : 'x'); } catch (e) { sig.push('e'); }
  try { var m = SpreadsheetApp.openById('scs-monthly-report').getSheetByName('DB_ManualData'); sig.push(m ? m.getLastRow() + ':' + String(m.getRange(1, 1, Math.max(1, m.getLastRow()), 4).getValues().reduce(function (a, v) { return a + String(v[2] || '').length + '|' + String(v[3] || '').slice(-6); }, '').length) : 'x'); } catch (e) { sig.push('e'); }
  try { var q = SpreadsheetApp.openById('scs-projects').getSheetByName('SCS_Collection_Queue'); sig.push(q ? q.getLastRow() : 0); } catch (e) { sig.push('e'); }
  sig.push(dataSheet_('bills').getLastRow(), dataSheet_('chems').getLastRow(), 'v29');
  return sig.join('#');
}
function scsColPull_(force) {
  var P = PropertiesService.getScriptProperties(), out = { pj: 0, pjTotal: 0, rp: 0, rpUpd: 0, rpDel: 0, rpLinked: 0, rpTotal: 0, err: [], at: new Date().toISOString() };
  var sig = scsPullSig_();
  if (!force && P.getProperty('SCS_COL_PULL_SIG') === sig) { out.skipped = true; return out; }
  lock_(function () {
    try { scsPullFromProjects_(out, P); } catch (e) { out.err.push('Projects: ' + e.message); }
    try { scsPullFromReport_(out); } catch (e) { out.err.push('Monthly Report: ' + e.message); }
  });
  // v29: সমস্যা হলে "হয়ে গেছে" ধরা হয় না — পরের বার আবার চেষ্টা করে
  P.setProperty('SCS_COL_PULL_SIG', out.err.length ? '' : scsPullSig_());
  // v30: সমস্যা থাকলে আবার চেষ্টা হবে, তবে ৫ মিনিট পর (বারবার পুরো হিসাব চালিয়ে সার্ভার যেন ধীর না হয়)
  if (out.err.length) CacheService.getScriptCache().put('SCS_COL_PULL_WAIT', '1', 300);
  P.setProperty('SCS_COL_PULL_LAST', JSON.stringify(out).slice(0, 2000));
  return out;
}
/** বোতাম থেকে: এখনই আনুন + ফলাফল (কয়টা এলো, কোথায় সমস্যা) */
function scsColPullNow() { var r = scsColPull_(true), s = scsColPullStatus(); r.pjHave = s.pjHave; r.pjGone = s.pjGone; return r; }
/** v29: অবস্থা — প্রজেক্টে কয়টা কালেকশন, এখানে কয়টা আছে, কয়টা এখান থেকে মোছা, শেষ সমস্যা */
function scsColPullStatus() {
  var P = PropertiesService.getScriptProperties(), last = {};
  try { last = JSON.parse(P.getProperty('SCS_COL_PULL_LAST') || '{}') || {}; } catch (e) {}
  var out = { pjTotal: 0, pjHave: 0, pjGone: 0, err: last.err || [], skipList: last.skipList || [] }, gone = scsPjGone_(P);
  try {
    var keys = F.bills.map(function (f) { return f[0]; }), isrc = keys.indexOf('src'), sh = dataSheet_('bills'), have = {};
    if (sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, keys.length).getValues().forEach(function (r) { var s = String(r[isrc] || ''); if (/^projects:/.test(s)) have[s.slice(9)] = 1; });
    var rec = SpreadsheetApp.openById('scs-projects').getSheetByName('DB_Records');
    if (!rec) { if (!out.err.length) out.err = ['Projects: DB_Records পাওয়া যায়নি / not readable']; return out; }
    if (rec.getLastRow() >= 2) rec.getRange(2, 1, rec.getLastRow() - 1, 3).getValues().forEach(function (v) {
      if (v[0] !== 'bills') return; var o; try { o = JSON.parse(String(v[2] || '')); } catch (e) { return; }
      if (!o || !o.id || o.kind !== 'payment') return;
      out.pjTotal++; if (have[o.id]) out.pjHave++; else if (gone[o.id]) out.pjGone++;
    });
  } catch (e) { out.err = out.err.concat(['Projects: ' + (e && e.message || e)]); }
  return out;
}
/* v29: ইউজার এখান থেকে ডিলিট করলে সেটাই মনে রাখা হয় (প্রজেক্ট থেকে আর ফিরে আসে না) */
var __scsColDelete = deleteRecords;
deleteRecords = function (listJson, pin, who) {
  var want = {}, mine = [];
  try {
    JSON.parse(listJson || '[]').forEach(function (x) { if (x && x.c === 'bills' && x.id) want[String(x.id)] = 1; });
    if (Object.keys(want).length) {
      var keys = F.bills.map(function (f) { return f[0]; }), isrc = keys.indexOf('src'), sh = dataSheet_('bills');
      if (sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, keys.length).getValues().forEach(function (r) {
        var s = String(r[isrc] || ''); if (want[String(r[0])] && /^projects:/.test(s)) mine.push(s.slice(9));
      });
    }
  } catch (e) { Logger.log('tombstone: ' + e); }
  var res = __scsColDelete.apply(this, arguments);
  if (mine.length) { var P = PropertiesService.getScriptProperties(), g = scsPjGone_(P); mine.forEach(function (id) { g[id] = 1; }); P.setProperty('SCS_PJ_DEL', JSON.stringify(g)); }
  return res;
};
/* অ্যাপ খোলা থাকলে (নতুন ডাটা আছে কি না দেখার সময়) — সর্বোচ্চ ৪০ সেকেন্ডে একবার প্রজেক্ট ও রিপোর্ট দেখে নেয়;
   বদল এলে খোলা পর্দা নিজে থেকেই নতুন ডাটা নেয় */
(function () {
  var orig = self.getRev; if (typeof orig !== 'function') return;
  self.getRev = function () {
    try {
      // v30: সময়টা সার্ভারে না লিখে মেমরিতে রাখা (আগে প্রতি ৪০ সেকেন্ডে অকারণে সার্ভারে লেখা হত)
      var C = CacheService.getScriptCache();
      if (!C.get('SCS_COL_PULL_WAIT')) { C.put('SCS_COL_PULL_WAIT', '1', 40); scsColPull_(false); }
    } catch (e) { Logger.log('pull on rev: ' + e); }
    return orig.apply(this, arguments);
  };
})();
['loadAll', 'loginLoad'].forEach(function (fn) {
  var orig = self[fn]; if (typeof orig !== 'function') return;
  self[fn] = function () {
    var pull = null;
    try { pull = scsColPull_(false); } catch (e) { pull = { err: [String(e && e.message || e)] }; }
    var r = orig.apply(this, arguments);
    try { if (r && typeof r === 'object') { if (r.data) r.data.scsPull = pull; else r.scsPull = pull; } } catch (e) {}
    return r;
  };
});

/* =====================================================================
 *  v50: ➕ অন্যান্য কালেকশন / Others Collection — আলাদা শিট "OtherCollections"
 *  প্রজেক্ট বিল / কেমিক্যাল / ধার ছাড়া অন্য যেকোনো টাকা (যেমন পুরনো প্লাস্টিক বিক্রি). টোটাল অ্যামাউন্টে যোগ হয়,
 *  ক্যাশ ও ব্যাংকের ব্যালেন্সে মেশে না (ধারের মতোই).
 * ===================================================================== */
var SCS_OT_SHEET = 'OtherCollections';
var SCS_OT_COLS = ['id', 'date', 'source', 'amount', 'account', 'note', 'createdAt', 'updatedAt', 'by'];
function scsOtSheet_() { return sheet_(SCS_OT_SHEET, ['ID', 'Date', 'Source', 'Amount', 'Received in', 'Note', 'CreatedAt', 'UpdatedAt', 'By']); }
function scsOtRead_() {
  var sh = scsOtSheet_(), n = sh.getLastRow(); if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, SCS_OT_COLS.length).getValues().map(function (r) {
    var o = {}; SCS_OT_COLS.forEach(function (k, i) { o[k] = r[i] instanceof Date ? r[i].toISOString() : String(r[i] == null ? '' : r[i]); });
    o.date = scsLnDay_(r[1]); o.amount = scsLnMoney_(o.amount);
    return o;
  }).filter(function (o) { return o.id; });
}
function scsOtClean_(o) {
  var c = { id: String(o.id || '').slice(0, 40) || ('ot' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)) };
  c.date = scsLnDay_(o.date); if (!c.date) throw new Error('তারিখ দিন / Enter the date');
  c.source = String(o.source || '').trim().slice(0, 120); if (!c.source) throw new Error('কোথা থেকে / কী বাবদ — লিখুন / Enter the source');
  c.amount = scsLnMoney_(o.amount); if (!(c.amount > 0)) throw new Error('টাকার পরিমাণ দিন / Enter the amount');
  c.account = String(o.account || '').slice(0, 60); c.note = String(o.note || '').slice(0, 500);
  return c;
}
function scsOtherList() { return scsOtRead_(); }
function scsOtherSave(json, who) {
  var c = scsOtClean_(JSON.parse(json));
  return lock_(function () {
    var sh = scsOtSheet_(), n = sh.getLastRow(), row = 0, now = new Date().toISOString(), prev = null;
    if (n >= 2) { var ids = sh.getRange(2, 1, n - 1, 1).getValues(); for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === c.id) { row = i + 2; break; } }
    if (row) prev = sh.getRange(row, 1, 1, SCS_OT_COLS.length).getValues()[0];
    var vals = [c.id, c.date, c.source, c.amount, c.account, c.note, prev ? String(prev[6] || now) : now, now, String(Session.getActiveUser().getUsername() || Session.getActiveUser().getEmail() || who || '')];
    sh.getRange(row || n + 1, 1, 1, vals.length).setNumberFormat('@').setValues([vals.map(String)]);
    writeLog_(row ? 'edit' : 'add', 'others', c.id, 'Others collection ' + c.date + ' · ' + c.source + ' · ' + c.amount, who);
    return scsOtRead_();
  });
}
function scsOtherDelete(id, who) {
  return lock_(function () {
    var sh = scsOtSheet_(), n = sh.getLastRow();
    if (n >= 2) {
      var v = sh.getRange(2, 1, n - 1, SCS_OT_COLS.length).getValues();
      for (var i = 0; i < v.length; i++) if (String(v[i][0]) === String(id)) {
        sh.deleteRow(i + 2);
        writeLog_('delete', 'others', id, 'Others collection ' + scsLnDay_(v[i][1]) + ' · ' + v[i][2] + ' · ' + v[i][3], who);
        break;
      }
    }
    return scsOtRead_();
  });
}
