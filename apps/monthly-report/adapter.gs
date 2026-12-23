/* =====================================================================
 *  SCS Report — সার্ভার অ্যাডাপ্টার (আসল Code.gs এর পরে চলে)
 *  - অর্ডার সরাসরি Chemical Order অ্যাপের "SCS Order" শিট থেকে (আগের মতো কপি/সিঙ্ক লাগে না)
 *  - হাজিরার মাসিক সামারি: Attendance অ্যাপ নিজেই এই অ্যাপের "Employee Attendance" ট্যাবে লেখে
 *  - অ্যাডমিন পিন Admin Console থেকে (অ্যাপের ভেতর থেকে বদলানো যায় না)
 * ===================================================================== */
openSource_ = function (url) {
  try { return SpreadsheetApp.openById('scs-chemical-order'); }
  catch (e) { return getHome_(); }
};
// Chemical Order এ এখনো কোনো অর্ডার না থাকলে (শিট তৈরি হয়নি) এরর নয়, খালি লিস্ট
var __scsReadOrders = readOrders_;
readOrders_ = function (ss, tabName) {
  if (ss && !ss.getSheetByName(tabName)) return [];
  // v24: পুরনো অ্যাপ থেকে আনার সময় "SCS Order" শিটে প্রোডাক্ট লিস্টের সারি (Chemical-1, প্রোডাক্টের নাম, একক, প্যাক…) ঢুকে গেছে —
  // সেগুলো অর্ডার নয়, তাই বাদ (না হলে কলাম উল্টোপাল্টা আর সব 0 দেখায়)। আসল অর্ডার: নম্বর 202611-01 এর মতো, বা তারিখসহ টাইমস্ট্যাম্প
  return (__scsReadOrders.apply(this, arguments) || []).filter(scsIsRealOrder_);
};
function scsIsRealOrder_(o) {
  var no = String((o && o.orderNo) || '').trim(), ts = String((o && o.timestamp) || '').trim();
  if (/^\d{6}-\d+/.test(no)) return true;
  if (/^chemical-\d+$/i.test(no)) return false;
  return /\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}/.test(ts);
}
// আগের ইঞ্জিন মাসের টাইটেল (merge করা ঘর) সব ঘরে লিখত -> Google Sheets এর মতো শুধু প্রথম ঘরে রাখা
function scsFixTitles_() {
  var sh = getHome_().getSheetByName('Employee Attendance');
  if (!sh) return;
  var lr = sh.getLastRow(), lc = Math.min(sh.getLastColumn(), 12);
  if (lr < 1 || lc < 2) return;
  var v = sh.getRange(1, 1, lr, lc).getValues();
  for (var r = 0; r < v.length; r++) {
    var ne = v[r].filter(function (x) { return String(x).trim() !== ''; });
    if (ne.length > 1 && /SUMMARY/i.test(String(ne[0])) && ne.every(function (x) { return String(x) === String(ne[0]); })) {
      var row = [ne[0]]; for (var c = 1; c < lc; c++) row.push('');
      sh.getRange(r + 1, 1, 1, lc).setValues([row]);
    }
  }
}
['getLiveReportData', 'getEmployeeAttendanceData'].forEach(function (fn) {
  var orig = self[fn];
  if (typeof orig !== 'function') return;
  self[fn] = function () { try { scsFixTitles_(); } catch (e) { Logger.log('title fix: ' + e); } return orig.apply(this, arguments); };
});
changeAdminPin = function () {
  throw new Error('Change the admin PIN in SCS Management → Admin Console → Apps & admin PINs. / অ্যাডমিন পিন Admin Console থেকে বদলান।');
};
// সেটিংসে Google Sheet লিংক দিলেও অর্ডার সবসময় Chemical Order অ্যাপ থেকে আসে
var __scsGetIntegrationConfig = getIntegrationConfig;
getIntegrationConfig = function () {
  var c = __scsGetIntegrationConfig.apply(this, arguments);
  c.sheetUrl = '';
  c.tabName = 'SCS Order';   // Chemical Order অ্যাপের অর্ডার শিটের নাম
  return c;
};

/* জাতীয় সংগীত: অন্য গান/লিংক/ফাইল সেট করা না থাকলে এটাই বাজে (ফাইল: assets ফোল্ডারে) */
function scsAnthemUrl_() {
  var base = ScriptApp.getService().getUrl().replace(/apps\/[^/]+\/?$/, '');
  return base + 'assets/Aamr%20sonar%20bangla%20ami%20tomay%20valobasi%20bangladesh%20er%20jatiyo%20sangit.mp3';
}
var __scsGetAppSettings = getAppSettings;
getAppSettings = function () {
  var out = __scsGetAppSettings.apply(this, arguments);
  try {
    var s = readSettings_();
    if (out && !out.selected_song_id && !out.music_custom_url && !s.music_file_id) out.music_custom_url = scsAnthemUrl_();
  } catch (e) {}
  return out;
};

/* =====================================================================
 *  v16: কেমিক্যাল সেলসের কালেকশন -> SCS Collection অ্যাপের "Chemical Sales Collection" (অটো)
 *  - মাসের ডাটা সেভ হলেই: নতুন/বদলানো কালেকশন সেখানে বসে, মুছে ফেলা বা ফেরত (returned) হলে সেখান থেকেও যায়
 *  - লিংক: "Source (auto)" = report:<মাস>:<কালেকশনের id>
 * ===================================================================== */
var SCS_CHEM_HEAD = ['ID', 'Serial No', 'Order No', 'Collection Date', 'Client / Project Name', 'Mobile No', 'Collection Amount', 'Created At', 'Updated At', 'Deposited To (Account)', 'Source (auto)'];
var SCS_CHEM_FMT = SCS_CHEM_HEAD.map(function (h) { return h === 'Collection Amount' ? '#,##0.00' : h === 'Serial No' ? '0' : '@'; });
function scsChemSheet_() {
  var ss = SpreadsheetApp.openById('scs-collection'), sh = ss.getSheetByName('Chemical_Sales_Collection');
  if (!sh) { sh = ss.insertSheet('Chemical_Sales_Collection'); sh.getRange(1, 1, 1, SCS_CHEM_HEAD.length).setValues([SCS_CHEM_HEAD]); }
  return sh;
}
function scsChemRows_(sh) { var n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, SCS_CHEM_HEAD.length).getValues(); }
var scsChemPick_ = function (o) { return o ? String(o.clientOrProjectName || o.clientName || o.client || o.customerName || o.projectName || o.name || '') : ''; };
/** সব মাসের অর্ডার (আগের মাসের অর্ডারের ডিউ থেকে কালেকশন হলে নাম/মোবাইল খুঁজতে) */
var SCS_ALL_ORDERS = null;
function scsAllOrders_() {
  if (SCS_ALL_ORDERS) return SCS_ALL_ORDERS;
  SCS_ALL_ORDERS = {};
  try {
    var sh = getHome_().getSheetByName(SCS.SHEET_MANUAL), n = sh ? sh.getLastRow() : 0, byMonth = {};
    if (n >= 2) sh.getRange(2, 1, n - 1, 3).getValues().forEach(function (v) { var mk = String(v[0]).trim(); if (mk) (byMonth[mk] = byMonth[mk] || [])[Number(v[1]) || 0] = String(v[2] || ''); });
    Object.keys(byMonth).forEach(function (mk) {
      try { (JSON.parse(byMonth[mk].join('')).orders || []).forEach(function (o) { var k = String(o.orderNo || '').trim(); if (k && !SCS_ALL_ORDERS[k]) SCS_ALL_ORDERS[k] = o; }); } catch (e) {}
    });
  } catch (e) {}
  return SCS_ALL_ORDERS;
}
function scsChemOrder_(data, c) {
  var on = String(c.orderNo || '').trim(), hit = null;
  (data.orders || []).some(function (o) { if (String(o.orderNo || '').trim() === on) { hit = o; return true; } return false; });
  return hit || (on ? scsAllOrders_()[on] : null) || null;
}
function scsChemClient_(data, c) {
  var nm = scsChemPick_(c) || scsChemPick_(c.order) || scsChemPick_(scsChemOrder_(data, c));
  return nm || ('Order ' + String(c.orderNo || ''));
}
function scsChemMobile_(data, c) {
  var o = scsChemOrder_(data, c);
  return String(c.mobileNumber || c.mobile || (c.order && (c.order.mobileNumber || c.order.mobile)) || (o && (o.mobileNumber || o.mobile)) || '');
}
/** একটা মাসের সব কালেকশন Collection অ্যাপের সাথে মেলানো (match = আগের হাতে দেওয়া এন্ট্রির সাথে যুক্ত করবে কি না) */
function scsChemSyncMonth_(monthKey, data, sh, rows, match, cnt) {
  var pre = 'report:' + monthKey + ':', keep = {}, now = new Date().toISOString(), mx = 0;
  rows.forEach(function (r) { mx = Math.max(mx, Number(r[1]) || 0); });
  var dstr = function (d) { return d instanceof Date ? Utilities.formatDate(d, 'Asia/Dhaka', 'yyyy-MM-dd') : String(d || '').slice(0, 10); };
  (data.collections || []).forEach(function (c, ci) {
    if (!c || c.returned || !(Number(c.collectedAmount) > 0)) return;
    // পুরনো অ্যাপ থেকে আনা কালেকশনে id না থাকলে: অর্ডার নং + তারিখ + টাকা থেকে স্থায়ী id
    var cid = c.id || ('h' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, [c.orderNo, c.collectionDate, c.collectedAmount, ci].join('|'))).slice(0, 12));
    var src = pre + cid; keep[src] = 1;
    var at = -1; for (var i = 0; i < rows.length; i++) if (String(rows[i][10]) === src) { at = i; break; }
    var date = String(c.collectionDate || '').slice(0, 10), amt = Math.round(Number(c.collectedAmount) * 100) / 100;
    if (at < 0 && match) {   // আগে হাতে দেওয়া: একই তারিখ + টাকা (+ অর্ডার নং থাকলে সেটাও)
      for (var j = 0; j < rows.length; j++) {
        var r = rows[j]; if (String(r[10] || '')) continue;
        if (dstr(r[3]) !== date || Math.abs((Number(r[6]) || 0) - amt) > 1) continue;
        if (String(r[2] || '').trim() && String(c.orderNo || '').trim() && String(r[2]).trim() !== String(c.orderNo).trim()) continue;
        sh.getRange(j + 2, 11).setNumberFormat('@').setValue(src); rows[j][10] = src; at = -2; if (cnt) cnt.linked++; break;
      }
      if (at === -2) return;
    }
    var old = at >= 0 ? rows[at] : null;
    var row = [old ? old[0] : 'R' + String(cid).replace(/[^\w-]/g, '').slice(0, 40), old ? old[1] : ++mx, String(c.orderNo || ''), date,
      scsChemClient_(data, c), scsChemMobile_(data, c), amt, old ? old[7] : now, now, old ? old[9] : '', src];
    if (old && old.slice(2, 7).join('|') === row.slice(2, 7).join('|')) { if (cnt) cnt.already++; return; }
    var rr = at >= 0 ? at + 2 : sh.getLastRow() + 1;
    sh.getRange(rr, 1, 1, row.length).setNumberFormats([SCS_CHEM_FMT]).setValues([row]);
    if (at >= 0) rows[at] = row; else { rows.push(row); if (cnt) cnt.added++; }
  });
  for (var k = rows.length - 1; k >= 0; k--) {   // এই মাসের যেগুলো আর নেই / ফেরত হয়েছে
    var s = String(rows[k][10] || '');
    if (s.indexOf(pre) === 0 && !keep[s]) { sh.deleteRow(k + 2); rows.splice(k, 1); if (cnt) cnt.removed++; }
  }
}
if (typeof SCS_LOG === 'object' && SCS_LOG.COMPUTED) SCS_LOG.COMPUTED.editedAt = 1;
var __scsMrSave = saveManualMonthData;
saveManualMonthData = function (monthKey, jsonString, meta) {
  // v26: এখান থেকে Collection এ লেখা হয় না — Collection অ্যাপ খুললেই সব মাসের কালেকশন নিজে হুবহু নিয়ে নেয় (যোগ/বদল/বাদ)
  var keptLoans = 0;
  try {
    var kept = scsKeepLoans_(monthKey, jsonString);
    jsonString = kept.json; keptLoans = kept.n;
  } catch (e) { Logger.log('keep loans: ' + e); }
  var res = __scsMrSave.call(this, monthKey, jsonString, meta);
  if (keptLoans && res) res.rev = '';   // পাঠানো ডাটা পুরনো ছিল — অ্যাপ সার্ভার থেকে নতুন করে পড়বে
  return res;
};
/* v39: লোন কখনো হারাবে না — অন্য ট্যাব / ডিভাইসের পুরনো ডাটা সেভ হলেও পরে সেট করা লোন থেকে যায়।
   যে লোন যত পরে হাতে বদলানো (editedAt), সেটাই থাকে */
function scsKeepLoans_(monthKey, jsonString) {
  var inc = JSON.parse(String(jsonString || ''));
  var cur = __scsMrReadMonth_(monthKey);
  var n = 0;
  if (!inc || typeof inc !== 'object' || !cur || !cur.loans) return { json: jsonString, n: 0 };
  if (!inc.loans || typeof inc.loans !== 'object') inc.loans = {};
  Object.keys(cur.loans).forEach(function (id) {
    var o = cur.loans[id], x = inc.loans[id];
    if (!o) return;
    var has = (Number(o.totalLoanAmount) || 0) > 0 || (Number(o.monthlyDeduction) || 0) > 0;
    var newer = o.editedAt && (!x || String(x.editedAt || '') < String(o.editedAt));
    if (newer || (!x && has)) { inc.loans[id] = o; n++; }
  });
  return { json: n ? JSON.stringify(inc) : jsonString, n: n };
}
function __scsMrReadMonth_(monthKey) {
  var r = getManualMonthData(monthKey);
  return r && r.data;
}
/** প্রথমবার: সব মাসের কালেকশন Collection অ্যাপে আনা (Admin) — আগে হাতে দেওয়া একই এন্ট্রি থাকলে সেটার সাথে যুক্ত করে */
function scsSyncAllChemCollections() {
  if (!SCS_GAS.isAdmin()) throw new Error('Admin only / শুধু Admin');
  return scsMrChemSyncAll_();
}
/* v25: বাটন লাগে না — Monthly Report খুললেই (ডাটা বা Collection এর শিট বদলে থাকলে) সব মাসের কালেকশন নিজে থেকে Collection এ যায় */
function scsMrAutoChemSync_() {
  var P = PropertiesService.getScriptProperties();
  var src = getHome_().getSheetByName(SCS.SHEET_MANUAL), n = src ? src.getLastRow() : 0;
  if (n < 2) return null;
  var v = src.getRange(2, 1, n - 1, 4).getValues(), len = 0, mx = '';
  v.forEach(function (r) { len += String(r[2] || '').length; var u = String(r[3] || ''); if (u > mx) mx = u; });
  var csh = scsChemSheet_(), sig = n + ':' + len + ':' + mx + ':' + csh.getLastRow() + ':v25';
  if (P.getProperty('SCS_MR_COLSYNC') === sig) return null;
  var cnt = scsMrChemSyncAll_();
  P.setProperty('SCS_MR_COLSYNC', n + ':' + len + ':' + mx + ':' + csh.getLastRow() + ':v25');
  P.setProperty('SCS_MR_COLSYNC_AT', new Date().toISOString() + ' · +' + cnt.added + ' / linked ' + cnt.linked);
  P.deleteProperty('SCS_MR_COLSYNC_ERR');
  return cnt;
}
[].forEach(function (fn) {   // v26: বন্ধ — Collection অ্যাপ নিজেই আনে
  var orig = self[fn]; if (typeof orig !== 'function') return;
  self[fn] = function () {
    try { scsMrAutoChemSync_(); } catch (e) { Logger.log('auto chem sync: ' + e); try { PropertiesService.getScriptProperties().setProperty('SCS_MR_COLSYNC_ERR', String(e && e.message || e).slice(0, 300)); } catch (e2) {} }
    return orig.apply(this, arguments);
  };
});
function scsMrChemSyncAll_() {
  var src = getHome_().getSheetByName(SCS.SHEET_MANUAL); if (!src) return { months: 0, added: 0, linked: 0, already: 0, removed: 0 };
  var n = src.getLastRow(), byMonth = {};
  if (n >= 2) src.getRange(2, 1, n - 1, 3).getValues().forEach(function (v) {
    var mk = String(v[0]).trim(); if (!/^\d{4}-\d{2}$/.test(mk)) return;
    (byMonth[mk] = byMonth[mk] || [])[Number(v[1]) || 0] = String(v[2] || '');
  });
  var sh = scsChemSheet_(), rows = scsChemRows_(sh), cnt = { months: 0, added: 0, linked: 0, already: 0, removed: 0 };
  Object.keys(byMonth).sort().forEach(function (mk) {
    var d = null; try { d = JSON.parse(byMonth[mk].join('')); } catch (e) {}
    if (d) { scsChemSyncMonth_(mk, d, sh, rows, true, cnt); cnt.months++; }
  });
  cnt.unlinkedInCollection = rows.filter(function (r) { return String(r[0] || '').trim() && !String(r[10] || ''); }).length;
  return cnt;
}

/* =====================================================================
 *  v31: স্যালারি শিটে কারা যাবে — Admin Console → Employees → ম্যানেজ → "মান্থলি স্যালারি শিটে নাম যাবে"
 *  যাদের জন্য বন্ধ (যেমন কোম্পানির মালিক) তাদের হাজিরার সামারি থেকে বাদ, তাই স্যালারি শিটেও আসে না
 * ===================================================================== */
function scsSalaryOff_() {
  var off = {};
  try { (SCS_GAS.employees() || []).forEach(function (e) { if (e.salary_enabled === false) { off[String(e.employee_id || '').trim().toLowerCase()] = 1; if (e.full_name) off['n:' + String(e.full_name).trim().toLowerCase()] = 1; } }); } catch (e) {}
  return off;
}
function scsDropOff_(x, off) {
  if (Array.isArray(x)) {
    if (x.length && x.every(function (r) { return r && typeof r === 'object' && ('empId' in r); }))
      return x.filter(function (r) { return !off[String(r.empId || '').trim().toLowerCase()]; });
    return x.map(function (y) { return scsDropOff_(y, off); });
  }
  if (x && typeof x === 'object') { Object.keys(x).forEach(function (k) { x[k] = scsDropOff_(x[k], off); }); }
  return x;
}
/* =====================================================================
 *  অ্যাকাউন্ট পুরো মুছলে (Admin Console → ভুল করে খোলা) — Salary, Transport Cost, হাজিরা সামারি থেকে নাম চলে যায়
 *  - পরের বার অ্যাপ খুললে সব মাসের সেভ করা ডাটা থেকে ওই মানুষের সারি মুছে সেভ হয় (একবারই)
 *  - তার আগে বা পরে সামারি পড়ার সময়ও ওই মানুষ বাদ (এখন অন্য কেউ ওই Employee ID পেলে বাদ পড়ে না)
 *  - "চাকরি ছেড়েছে — ইতিহাস থাকবে" বাছলে এসবের কিছুই হয় না
 * ===================================================================== */
function scsLc_(s) { return String(s == null ? '' : s).trim().toLowerCase(); }
function scsPurgeSet_(only) {
  var act = {}, actN = {}, P = { ids: {}, names: {}, n: 0 };
  try { (SCS_GAS.employees() || []).forEach(function (e) { act[scsLc_(e.employee_id)] = 1; actN[scsLc_(e.full_name)] = 1; }); } catch (e) {}
  (only ? [only] : (SCS_GAS.rekeysAll() || [])).forEach(function (r) {
    if (r.kind !== 'purge') return;
    var k = scsLc_(r.from_key), nm = scsLc_(r.from_name);
    if (k && !act[k]) { P.ids[k] = 1; P.n++; }
    if (nm && !actN[nm]) { P.names[nm] = 1; P.n++; }
  });
  return P;
}
/** এই সারি কি মুছে যাওয়া মানুষের? ID থাকলে ID দিয়ে, ID ফাঁকা থাকলে নাম দিয়ে */
function scsPurgeHit_(row, P) {
  var id = scsLc_(row.employeeId || row.empId), nm = scsLc_(row.employeeName || row.nameOfEmployee || (('empId' in row) ? row.name : ''));
  return id ? !!P.ids[id] : (!!nm && !!P.names[nm]);
}
function scsPurgeDeep_(x, P, depth) {
  if (!x || typeof x !== 'object' || depth > 8) return x;
  if (Array.isArray(x)) {
    var personRows = x.length && x.every(function (r) { return r && typeof r === 'object' && ('employeeId' in r || 'empId' in r || 'employeeName' in r || 'nameOfEmployee' in r); });
    if (personRows) return x.filter(function (r) { return !scsPurgeHit_(r, P); });
    return x.map(function (y) { return scsPurgeDeep_(y, P, depth + 1); });
  }
  Object.keys(x).forEach(function (k) {
    var v = x[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && ('employeeId' in v || 'empId' in v || 'employeeName' in v || 'nameOfEmployee' in v) && scsPurgeHit_(v, P)) { delete x[k]; return; }   // loans: { id: {...} }
    if (v && typeof v === 'object') x[k] = scsPurgeDeep_(v, P, depth + 1);
  });
  return x;
}
var scsMrPurging_ = false;
function scsMrRunPurges_() {
  if (scsMrPurging_) return;
  scsMrPurging_ = true;
  try {
    SCS_GAS.eachNewRekey(function (r) {
      if (r.kind !== 'purge') return;
      var P = scsPurgeSet_(r); if (!P.n) return;
      var all = __scsGetAppState.call(this) || {};
      Object.keys(all).forEach(function (mk) {
        var before = JSON.stringify(all[mk]), after = JSON.stringify(scsPurgeDeep_(JSON.parse(before), P, 0));
        if (after !== before) __scsMrSave.call(this, mk, after, {});
      });
    });
  } catch (e) { Logger.log('purge: ' + e); }
  finally { scsMrPurging_ = false; }
}
var __scsGetEmpAtt = getEmployeeAttendanceData;
getEmployeeAttendanceData = function () {
  var r = __scsGetEmpAtt.apply(this, arguments);
  try { var PG = scsPurgeSet_(); if (PG.n) r = scsPurgeDeep_(r, PG, 0); } catch (e) { Logger.log('purge read: ' + e); }
  try { var off = scsSalaryOff_(); if (Object.keys(off).length) r = scsDropOff_(r, off); } catch (e) { Logger.log('salary off: ' + e); }
  return r;
};
var __scsGetLive = getLiveReportData;
getLiveReportData = function () {
  var r = __scsGetLive.apply(this, arguments);
  try { var PG = scsPurgeSet_(); if (r && PG.n) r.attendance = scsPurgeDeep_(r.attendance, PG, 0); } catch (e) { Logger.log('purge live: ' + e); }
  try { var off = scsSalaryOff_(); if (r && Object.keys(off).length) r.attendance = scsDropOff_(r.attendance, off); } catch (e) { Logger.log('salary off live: ' + e); }
  return r;
};
/* =====================================================================
 *  v31b: অর্ডারের "Order By" নাম = এখনকার অ্যাকাউন্টের নাম
 *  - মার্জ করা পুরনো নাম (Admin Console → Employees → মার্জ) -> নতুন নাম; Chemical Order অ্যাপ না খুললেও এখানে ঠিক দেখায়
 *  - শুধু বড়-ছোট হাতের অক্ষরে আলাদা (SABUJ ↔ Sabuj) নাম অ্যাকাউন্টের নামে মেলানো
 * ===================================================================== */
function scsNameMap_() {
  var m = {};
  try { (SCS_GAS.employees() || []).forEach(function (e) { var n = String(e.full_name || '').trim(); if (n) m[n.toLowerCase()] = n; }); } catch (e) {}
  try {
    (SCS_GAS.rekeysAll() || []).forEach(function (r) {
      if (r.kind !== 'name') return;
      var f = String(r.from_name || '').trim().toLowerCase(), t = String(r.to_name || '').trim();
      if (f && t) m[f] = t;
    });
  } catch (e) {}
  return m;
}
var __scsReadOrdersNm = readOrders_;
readOrders_ = function () {
  var rows = __scsReadOrdersNm.apply(this, arguments);
  try {
    var m = scsNameMap_();
    (rows || []).forEach(function (r) {
      var cur = String(r.orderBy || '').trim(), g = 0;
      while (cur && m[cur.toLowerCase()] && m[cur.toLowerCase()] !== cur && g++ < 4) cur = m[cur.toLowerCase()];
      if (cur && m[cur.toLowerCase()]) cur = m[cur.toLowerCase()];
      if (cur) r.orderBy = cur;
    });
  } catch (e) { Logger.log('order-by names: ' + e); }
  return rows;
};
/* v31c: মান্থলি রিপোর্টের সেভ করা মাসের ডাটাতেও "orderBy" (বিক্রেতা) এর পুরনো নাম -> এখনকার অ্যাকাউন্টের নাম */
function scsRenameDeep_(x, m, depth) {
  if (!x || typeof x !== 'object' || depth > 8) return x;
  if (Array.isArray(x)) { x.forEach(function (y) { scsRenameDeep_(y, m, depth + 1); }); return x; }
  Object.keys(x).forEach(function (k) {
    var v = x[k];
    if (k === 'orderBy' && typeof v === 'string') {
      var cur = v.trim(), g = 0;
      while (cur && m[cur.toLowerCase()] && m[cur.toLowerCase()] !== cur && g++ < 4) cur = m[cur.toLowerCase()];
      if (cur && m[cur.toLowerCase()]) cur = m[cur.toLowerCase()];
      if (cur) x[k] = cur;
    } else if (v && typeof v === 'object') scsRenameDeep_(v, m, depth + 1);
  });
  return x;
}
var __scsGetMonthData = getManualMonthData;
getManualMonthData = function () {
  scsMrRunPurges_();
  var r = __scsGetMonthData.apply(this, arguments);
  try { var PG = scsPurgeSet_(); if (r && r.data && PG.n) scsPurgeDeep_(r.data, PG, 0); } catch (e) { Logger.log('purge month: ' + e); }
  try { if (r && r.data) scsRenameDeep_(r.data, scsNameMap_(), 0); } catch (e) { Logger.log('rename month: ' + e); }
  return r;
};
var __scsGetAppState = getManualAppState;
getManualAppState = function () {
  scsMrRunPurges_();
  var r = __scsGetAppState.apply(this, arguments);
  try { var PG = scsPurgeSet_(); if (PG.n) scsPurgeDeep_(r, PG, 0); } catch (e) { Logger.log('purge state: ' + e); }
  try { scsRenameDeep_(r, scsNameMap_(), 0); } catch (e) { Logger.log('rename state: ' + e); }
  return r;
};
/* Asset Configure: লাইব্রেরির লোগো লিংক হিসেবে রাখা — Replace করলে নিজে থেকে বদলায় */
var __scsSaveLogoData = saveLogoDataUrl;
saveLogoDataUrl = function (dataUrl, fileName) {
  var u = String(dataUrl || '');
  if (!/^https:\/\/\S+\/scs-public\/brand\/\S+$/.test(u)) return __scsSaveLogoData.apply(this, arguments);
  var blob = DriveApp.getFileById(u).getBlob();
  writeSetting_('logo_file_id', u);
  safeLog_([{ user: 'Admin', action: 'Settings', report: 'Admin', item: 'Logo changed', details: String(fileName || '') }]);
  return { dataUrl: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()), fileId: u };
};

/* =====================================================================
 *  v70: SCS Daily Visit এর মাসের আপ্যায়ন খরচ → Monthly Salary → "Engineer & Contractor Tea-bill"
 *  হাজিরার প্রতিটা রো তে visitCost বসে (ID, না মিললে নাম দিয়ে)। পাওয়া না গেলে কিছুই বদলায় না।
 * ===================================================================== */
function scsVisitCost_(monthKey, rows) {
  if (!Array.isArray(rows) || !rows.length || !/^\d{4}-\d{2}$/.test(String(monthKey || ''))) return;
  var list = SCS_GAS.rest('POST', '/rest/v1/rpc/visit_cost_month', { p_month: String(monthKey) });
  if (!Array.isArray(list)) return;
  var low = function (s) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase(); };
  var byId = {}, byName = {};
  list.forEach(function (x) {
    var id = low(x.employee_id), n = low(x.full_name), v = Number(x.total) || 0;
    if (id) byId[id] = (byId[id] || 0) + v;
    if (n) byName[n] = (byName[n] || 0) + v;
  });
  rows.forEach(function (r) {
    if (!r || typeof r !== 'object') return;
    var id = low(r.empId), n = low(r.name);
    r.visitCost = byId[id] !== undefined ? byId[id] : (byName[n] !== undefined ? byName[n] : 0);
  });
}
var __scsGetEmpAtt70 = getEmployeeAttendanceData;
getEmployeeAttendanceData = function (monthKey) {
  var r = __scsGetEmpAtt70.apply(this, arguments);
  try { scsVisitCost_(monthKey, r); } catch (e) { Logger.log('visit cost: ' + e); }
  return r;
};
var __scsGetLive70 = getLiveReportData;
getLiveReportData = function (url, tab, monthKey) {
  var r = __scsGetLive70.apply(this, arguments);
  try { if (r) scsVisitCost_(monthKey, r.attendance); } catch (e) { Logger.log('visit cost live: ' + e); }
  return r;
};
