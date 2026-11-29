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
