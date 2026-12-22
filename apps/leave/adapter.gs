/* =====================================================================
 *  SCS Leave Application — সার্ভার অ্যাডাপ্টার (আসল Code.gs এর পরে চলে)
 *  - লগইন পিন নেই: SCS অ্যাকাউন্ট দিয়েই ঢোকা যায়
 *  - অ্যাডমিন পিন = Admin Console এর Leave পিন + অ্যাপে Admin অ্যাক্সেস
 *  - কর্মী অটো-সিঙ্ক: SCS অ্যাকাউন্ট (Employee ID সহ) -> "Employee List" (যাদের Employee ID নেই, শুধু তারা যোগ হয়;
 *    আগের কোটা, ছুটির ধরন, অ্যাপ্রুভার, ছবি যেমন আছে থাকে)
 *  - সাধারণ ইউজার শুধু নিজের নামে আবেদন দিতে পারে
 *  - নোটিফিকেশন: নতুন আবেদন -> অ্যাপের Admin রা, অ্যাপ্রুভ/আনঅ্যাপ্রুভ -> আবেদনকারী
 * ===================================================================== */
verifyLoginPin = function () { return { ok: true }; };
verifyAdminPin_ = function (pin) { return SCS_GAS.isAdminPin(String(pin || '').trim()); };
getAdminPinLen_ = function () { return SCS_GAS.adminPinLen(); };
changeAdminPin = function () {
  return { ok: false, error: 'Change the admin PIN in SCS Management → Admin Console → Apps & admin PINs. / অ্যাডমিন পিন Admin Console থেকে বদলান।' };
};

/* v21: চাকরি ছাড়া (left) / পুরনো নাম-ID মার্জ (merge) — কর্মী মেলানোর আগে একবার করে */
/* অ্যাকাউন্ট পুরো মুছলে (kind = purge): কর্মী তালিকা, ছুটির আবেদন আর ছুটির রেকর্ড থেকে ওই মানুষের সব সারি মুছে ফেলা */
function scsLeaveDelRows_(sheetName, cols, key) {
  var sh = getSheet_(sheetName);
  if (!sh || sh.getLastRow() < 2 || !key) return 0;
  var v = sh.getDataRange().getValues(), c = -1, n = 0;
  if (typeof cols === 'number') c = cols - 1;
  else { var want = cols.map(function (x) { return x.toLowerCase(); }); v[0].some(function (h, i) { if (want.indexOf(String(h).trim().toLowerCase()) >= 0) { c = i; return true; } return false; }); }
  if (c < 0) return 0;
  for (var i = v.length - 1; i >= 1; i--) if (String(v[i][c]).trim().toLowerCase() === key) { sh.deleteRow(i + 1); n++; }
  return n;
}
function scsLeavePurge_(r) {
  var key = String(r.from_key || '').trim().toLowerCase();
  if (!key) return;
  scsLeaveDelRows_(APP_CONFIG.EMPLOYEE_SHEET, 5, key);
  scsLeaveDelRows_(APP_CONFIG.APPLICATION_SHEET, 3, key);
  scsLeaveDelRows_(APP_CONFIG.LEAVE_RECORD_SHEET, ['Employee ID', 'EmployeeID', 'Emp ID', 'EmpID'], key);
}
function scsLeaveRekeys_() {
  SCS_GAS.eachNewRekey(function (r) {
    if (r.kind === 'purge') { scsLeavePurge_(r); return; }
    var from = String(r.from_key || '').trim(), to = String(r.to_key || '').trim();
    if (!from || !to || from.toLowerCase() === to.toLowerCase()) return;
    var sh = getSheet_(APP_CONFIG.EMPLOYEE_SHEET), data = sh.getDataRange().getValues(), lf = from.toLowerCase(), lt = to.toLowerCase();
    if (r.kind === 'merge') {
      var tgt = -1, leg = [];
      for (var i = 1; i < data.length; i++) { var e = String(data[i][4]).trim().toLowerCase(); if (e === lt) tgt = i; else if (e === lf) leg.push(i); }
      if (leg.length) {
        if (tgt < 0) { sh.getRange(leg[0] + 1, 5).setValue(to); leg = leg.slice(1); }
        leg.sort(function (a, b) { return b - a; }).forEach(function (i2) { sh.deleteRow(i2 + 1); });
      }
    } else SCS_GAS.rekeyCol(APP_CONFIG.EMPLOYEE_SHEET, 5, from, to);
    SCS_GAS.rekeyCol(APP_CONFIG.APPLICATION_SHEET, 3, from, to);
    SCS_GAS.rekeyCol(APP_CONFIG.LEAVE_RECORD_SHEET, ['Employee ID', 'EmployeeID', 'Emp ID', 'EmpID'], from, to);
  });
}
function scsLeaveSyncEmployees_() {
  try { scsLeaveRekeys_(); } catch (e) { Logger.log('rekey: ' + e); }
  var emps = SCS_GAS.employees();
  if (!emps || !emps.length) return;
  var sh = getSheet_(APP_CONFIG.EMPLOYEE_SHEET);
  var data = sh.getDataRange().getValues();
  if (!data.length || !data[0][0]) return;           // initializeSystem_ এখনো হেডার বসায়নি
  var have = {}, maxSl = 0;
  for (var i = 1; i < data.length; i++) {
    have[String(data[i][4]).trim().toLowerCase()] = i;
    maxSl = Math.max(maxSl, Number(data[i][0]) || 0);
  }
  emps.forEach(function (e) {
    var id = String(e.employee_id || '').trim();
    if (!id || e.is_employee === false) return;   // v31: কোম্পানির মালিক (কর্মচারী নয়) ছুটির তালিকায় যোগ হয় না — শুধু অ্যাপ্রুভার
    var i = have[id.toLowerCase()];
    if (i === undefined) {
      sh.appendRow([++maxSl, e.full_name || '', e.designation || '', e.phone || '', id, e.photo_url || '', 12, defaultLeaveTypes_(), defaultApprovers_()]);
      have[id.toLowerCase()] = -1;
      return;
    }
    // নাম/পদবি/মোবাইল/ছবি প্রোফাইল থেকে (ফাঁকা থাকলে আগেরটাই থাকে)
    var r = data[i], row = i + 1;
    if (e.full_name && String(r[1]) !== e.full_name) sh.getRange(row, 2).setValue(e.full_name);
    if (e.designation && String(r[2]) !== e.designation) sh.getRange(row, 3).setValue(e.designation);
    if (e.phone && String(r[3]) !== e.phone) sh.getRange(row, 4).setValue(e.phone);
    if (e.photo_url && !String(r[5] || '').trim()) sh.getRange(row, 6).setValue(e.photo_url);
  });
}

var scsLeaveInBoot_ = false;
var __scsLeaveBoot = getBootstrapData;
getBootstrapData = function () {
  if (!scsLeaveInBoot_) {
    scsLeaveInBoot_ = true;
    try {
      initializeSystem_(); scsLeaveSyncEmployees_();
      if (SCS_GAS.isAdmin()) { try { ensureAutoBackup_(); } catch (e2) {} }   // Apps Script এ doGet এ হতো
    } catch (e) { Logger.log('leave employee sync: ' + e); }
    finally { scsLeaveInBoot_ = false; }
  }
  var res = __scsLeaveBoot.apply(this, arguments);
  if (res && res.ok) {
    var me = SCS_GAS.user();
    res.scsMe = { employeeId: me.employeeId || '', isAdmin: SCS_GAS.isAdmin() };
  }
  return res;
};

function scsLeaveUserId_(empId) {
  var e = (SCS_GAS.employees() || []).filter(function (x) { return String(x.employee_id).toLowerCase() === String(empId).toLowerCase(); })[0];
  return e ? e.user_id : null;
}
function scsLeaveApp_(id) {
  return getApplications_().filter(function (a) { return a.applicationId === String(id); })[0] || null;
}

var __scsLeaveSubmit = submitLeaveApplication;
submitLeaveApplication = function (payload) {
  var me = SCS_GAS.user();
  if (!SCS_GAS.isAdmin() && !scsLeaveCanProxy_() && payload && me.employeeId && String(payload.employeeId) !== String(me.employeeId)) {
    return { ok: false, error: 'You can apply only for yourself. / শুধু নিজের নামে আবেদন করা যায়।' };
  }
  // অন্যের নামে আবেদন (Admin বা অনুমতি পাওয়া কেউ) দিলে বিবরণে লেখা থাকে কে দিয়েছেন
  if (payload && me.employeeId && String(payload.employeeId) !== String(me.employeeId)) {
    payload.description = (payload.description ? String(payload.description) + ' · ' : '') + 'আবেদন দিয়েছেন / Applied by: ' + (me.name || me.email || 'Admin');
  }
  var res = __scsLeaveSubmit.apply(this, arguments);
  if (res && res.ok) {
    var emp = findEmployeeById_(payload.employeeId) || { name: payload.employeeId };
    // কাজের নোটিফিকেশন: Admin "পরে মনে করিয়ে দিন" চাপলে, আবেদন তখনো Pending থাকলে ভদ্রভাবে আবার মনে করানো হয়
    var mine = getApplications_().filter(function (x) { return String(x.employeeId) === String(payload.employeeId) && x.fromDate === payload.fromDate && x.toDate === payload.toDate; }).pop();
    SCS_GAS.notify('new_application', 'New leave application · ' + emp.name,
      (Number(payload.totalDays) || 0) + ' day(s): ' + payload.fromDate + ' → ' + payload.toDate + (payload.leaveType ? ' · ' + payload.leaveType : ''), '', null,
      mine ? { kind: 'approve', what: 'leave application of ' + emp.name, sheet: 'Leave Applications', key: mine.applicationId, key_col: 1, status_col: 12, pending: 'Pending' } : { kind: 'approve', what: 'leave application of ' + emp.name });
  }
  return res;
};

['approveApplication', 'unapproveApplication'].forEach(function (fn) {
  var orig = self[fn];
  if (typeof orig !== 'function') return;
  self[fn] = function (applicationId) {
    // "Approved by" = যে Admin অ্যাকাউন্ট অনুমোদন দিচ্ছেন তাঁর নাম (অন্য কারও নাম বেছে দেওয়া যায় না)
    // v31: অ্যাপ্রুভার = Super Admin অ্যাকাউন্টগুলো (অটো); প্রত্যেককে নিজে অ্যাপ্রুভ করতে হয় — সবাই না করলে আবেদন Pending থাকে
    var apprs = scsLeaveApprovers_(), me0 = SCS_GAS.user(), myN = (me0 && me0.name) ? scsLeaveShownName_(me0.name) : '';
    var byAdmin = false;                         // Super Admin নন, কিন্তু অ্যাপে Admin অনুমতি আছে (পিন Code.gs এ যাচাই হয়)
    if (apprs.length) {
      var mineHit = apprs.filter(function (n) { return n.toLowerCase() === myN.toLowerCase(); })[0];
      if (!mineHit && !(SCS_GAS.isAdmin() && myN)) return { ok: false, error: 'You do not have permission to approve. / আপনার অ্যাপ্রুভ করার অনুমতি নেই।' };
      byAdmin = !mineHit;
      arguments[1] = mineHit || myN;                    // নিজের নামেই অ্যাপ্রুভ / নিজেরটাই সরানো
    } else if (myN) arguments[1] = myN;                 // সুপার অ্যাডমিন তালিকা না পেলেও: অ্যাপ্রুভ / আনঅ্যাপ্রুভ শুধু নিজের নামে
    var res = orig.apply(this, arguments);
    if (res && res.ok !== false && byAdmin && fn === 'approveApplication') scsLeaveAddAdminName_(myN);
    if (res && res.ok !== false && apprs.length && !(byAdmin && fn === 'approveApplication')) { try { if (scsLeaveFixStatus_(applicationId, apprs)) res = getBootstrapData(); } catch (e3) { Logger.log('leave status: ' + e3); } }
    if (res && res.ok !== false) {
      var a = scsLeaveApp_(applicationId);
      if (a) {
        var uid = scsLeaveUserId_(a.employeeId);
        if (uid) SCS_GAS.notify('decision', 'Leave ' + (a.status === 'Pending' && a.approvedBy ? 'partly approved (waiting for the other approver)' : a.status) + ' · ' + a.fromDate + ' → ' + a.toDate,
          a.totalDays + ' day(s)' + (a.approvedBy ? ' · ' + a.approvedBy : ''), '', uid);
      }
    }
    return res;
  };
});

/* অন্যের হয়ে ছুটির আবেদন: Admin যাদের অনুমতি দেন (Employee ID তালিকা) তারাই পারে; আবেদনে লেখা থাকে কে দিয়েছেন */
function scsLeaveProxyList_() { return String(PropertiesService.getScriptProperties().getProperty('SCS_LEAVE_PROXY') || '').split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean); }
function scsLeaveCanProxy_() { var me = SCS_GAS.user(); return !!me.employeeId && scsLeaveProxyList_().indexOf(String(me.employeeId).toLowerCase()) >= 0; }
function scsLeaveProxyGet() { return { ids: scsLeaveProxyList_(), me: SCS_GAS.user().employeeId || '', can: scsLeaveCanProxy_(), admin: SCS_GAS.isAdmin() }; }
function scsLeaveProxySet(ids) {
  if (!SCS_GAS.isAdmin()) throw new Error('Admin only / শুধু Admin');
  var list = (Array.isArray(ids) ? ids : String(ids || '').split(',')).map(function (s) { return String(s).trim(); }).filter(Boolean);
  PropertiesService.getScriptProperties().setProperty('SCS_LEAVE_PROXY', list.join(','));
  return scsLeaveProxyGet();
}
/* v37: অ্যাপ্রুভার = সব Super Admin অ্যাকাউন্ট (অটো)। Admin Console থেকে অ্যাপ্রুভার হিসেবে দেখানো নাম বদলানো যায় (অ্যাকাউন্ট একই) */
function scsAprAlias_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SCS_LEAVE_APR_ALIAS') || '{}') || {}; } catch (e) { return {}; } }
function scsLeaveSupers_() {
  var out = [], al = scsAprAlias_(), seen = {};
  try {
    (SCS_GAS.employees() || []).forEach(function (e) {
      if (e.is_super !== true) return;
      var acc = String(e.full_name || '').trim(), id = String(e.user_id || acc);
      if (!acc || seen[id]) return; seen[id] = 1;
      out.push({ id: id, acc: acc, name: String(al[id] || acc).trim() });
    });
  } catch (e) {}
  return out;
}
function scsLeaveApprovers_() {
  var out = [];
  scsLeaveSupers_().forEach(function (s) { if (out.indexOf(s.name) < 0) out.push(s.name); });
  return out;
}
/* অ্যাকাউন্টের নাম -> অ্যাপ্রুভার হিসেবে দেখানো নাম */
function scsLeaveShownName_(accName) {
  var n = String(accName || '').trim(), hit = scsLeaveSupers_().filter(function (s) { return s.acc.toLowerCase() === n.toLowerCase(); })[0];
  return hit ? hit.name : n;
}
function scsLeaveAprList() {
  if (!SCS_GAS.isAdmin()) throw new Error('Admin only / শুধু Admin');
  return { ok: true, list: scsLeaveSupers_() };
}
function scsLeaveAprSet(id, newName) {
  if (!SCS_GAS.isAdmin()) throw new Error('Admin only / শুধু Admin');
  var s = scsLeaveSupers_().filter(function (x) { return x.id === String(id); })[0];
  if (!s) throw new Error('Approver not found / অ্যাপ্রুভার পাওয়া যায়নি');
  var nv = String(newName || '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim() || s.acc, old = s.name;
  if (scsLeaveSupers_().some(function (x) { return x.id !== s.id && x.name.toLowerCase() === nv.toLowerCase(); })) throw new Error('This name is already used / এই নাম অন্য অ্যাপ্রুভারের আছে');
  var al = scsAprAlias_();
  if (nv === s.acc) delete al[s.id]; else al[s.id] = nv;
  PropertiesService.getScriptProperties().setProperty('SCS_LEAVE_APR_ALIAS', JSON.stringify(al));
  if (nv !== old) {
    // আগের অনুমোদন আর সিগনেচার নতুন নামে
    initializeSystem_();
    var swap = function (v) { return csvList_(v).map(function (x) { return x.toLowerCase() === old.toLowerCase() ? nv : x; }).join(', '); };
    var cfg = getSheet_(APP_CONFIG.CONFIG_SHEET);
    cfg.getRange('B3').setValue(swap(cfg.getRange('B3').getValue()));
    mapColumn_(getSheet_(APP_CONFIG.EMPLOYEE_SHEET), 9, swap);
    mapColumn_(getSheet_(APP_CONFIG.APPLICATION_SHEET), 14, swap);
    var sg = getSheet_('Signatures'), d = sg.getDataRange().getValues();
    for (var i = 1; i < d.length; i++) if (String(d[i][0]) === 'apr:' + old) sg.getRange(i + 1, 1).setValue('apr:' + nv);
    try { formatApplicationSheet_(); updateLeaveRecordSheet_(); } catch (e) {}
  }
  return { ok: true, list: scsLeaveSupers_() };
}
var __scsLeaveCfg = getGlobalConfig_;
getGlobalConfig_ = function () {
  var c = __scsLeaveCfg(), a = scsLeaveApprovers_();
  if (a.length) c.approvers = a.join(', ');
  return c;
};
/* যেসব অ্যাপ Admin অ্যাপ্রুভ করেছেন: তাঁদের অ্যাপ্রুভ থাকলে আবেদন Approved-ই থাকে */
function scsLeaveAdminNames_() { return String(PropertiesService.getScriptProperties().getProperty('SCS_LEAVE_ADMIN_APR') || '').split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean); }
function scsLeaveAddAdminName_(name) {
  var list = scsLeaveAdminNames_(), n = String(name).trim().toLowerCase();
  if (list.indexOf(n) < 0) PropertiesService.getScriptProperties().setProperty('SCS_LEAVE_ADMIN_APR', list.concat(n).join(','));
}
function scsLeaveFixStatus_(id, apprs) {
  var sh = getSheet_(APP_CONFIG.APPLICATION_SHEET), data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][1]) !== String(id)) continue;
    var have = splitNames_(data[i][13]).map(function (x) { return String(x).trim().toLowerCase(); });
    var all = apprs.every(function (n) { return have.indexOf(n.toLowerCase()) >= 0; }) ||
      scsLeaveAdminNames_().some(function (n) { return have.indexOf(n) >= 0 && !apprs.some(function (s) { return s.toLowerCase() === n; }); });
    var want = all ? 'Approved' : 'Pending';
    if (String(data[i][12]) === want) return false;
    sh.getRange(i + 1, 13).setValue(want);
    try { formatApplicationSheet_(); updateLeaveRecordSheet_(); } catch (e) {}
    return true;
  }
  return false;
}
function scsLeaveApproversGet() { return { names: scsLeaveApprovers_(), me: scsLeaveShownName_((SCS_GAS.user() || {}).name) }; }