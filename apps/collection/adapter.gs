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
  try { if (prev && prev.src && (Number(prev.amount) !== Number(res.amount) || prev.date !== res.date)) scsColPushBack_(prev.src, res); } catch (e) { Logger.log('push back: ' + e); }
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
    if (!x.date || !(x.amount > 0)) throw new Error('শোধের তারিখ আর টাকা দিন / Enter the repayment date and amount');
    paid += x.amount; return x;
  }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  if (paid > c.amount + 0.001) throw new Error('শোধ ধারের চেয়ে বেশি হতে পারে না / Repaid cannot be more than borrowed');
  return c;
}
function scsLoanList() { return scsLnRead_(); }
function scsLoanSave(json, who) {
  var c = scsLnClean_(JSON.parse(json));
  return lock_(function () {
    var sh = scsLnSheet_(), n = sh.getLastRow(), row = 0, now = new Date().toISOString(), prev = null;
    if (n >= 2) { var ids = sh.getRange(2, 1, n - 1, 1).getValues(); for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === c.id) { row = i + 2; break; } }
    if (row) prev = sh.getRange(row, 1, 1, SCS_LN_COLS.length).getValues()[0];
    var vals = [c.id, c.date, c.lender, c.phone, c.amount, c.account, c.due, c.note, JSON.stringify(c.pays), prev ? String(prev[9] || now) : now, now, String(Session.getActiveUser().getEmail() || who || '')];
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
