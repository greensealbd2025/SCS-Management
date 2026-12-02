/* =====================================================================
 *  SCS Daily Expense — সার্ভার অ্যাডাপ্টার (আসল Code.gs এর পরে চলে)
 *  - লগইন পিন নেই: SCS অ্যাকাউন্ট দিয়েই ঢোকা (টোকেন = অ্যাকাউন্টের ভূমিকা)
 *  - অ্যাডমিন পিন = Admin Console এর Daily Expense পিন + অ্যাপে Admin অ্যাক্সেস
 *  - ভাউচার সাবমিটের পিন আগের মতোই (কর্মীর নিজের পিন, না থাকলে অ্যাপের ইউজার পিন)
 *  - কর্মী অটো-সিঙ্ক: SCS অ্যাকাউন্ট (Employee ID সহ) -> "Employees" শিট (পিন/ক্রম যেমন আছে থাকে)
 *  - সাধারণ ইউজার শুধু নিজের নামে ভাউচার বানাতে পারে
 *  - নোটিফিকেশন: সাবমিট -> অ্যাপের Admin; অ্যাপ্রুভ / ফেরত -> সেই কর্মী
 * ===================================================================== */
var __scsCheckPin = checkPin_;
checkPin_ = function (kind, pin) {
  if (kind === 'admin') return SCS_GAS.isAdminPin(String(pin == null ? '' : pin).trim());
  return __scsCheckPin.apply(this, arguments);
};
// ইউজার পিন নেই: "scs-account" = অ্যাকাউন্ট দিয়ে নিশ্চিত — নিজের ড্রাফট/ভাউচার (Admin সবার)
var __scsDraftPinOk = draftPinOk_;
draftPinOk_ = function (v, pin) {
  if (String(pin == null ? '' : pin) === 'scs-account') return SCS_GAS.isAdmin() || !v || scsExpMine_(v.EmpID) || !str_(v.EmpID);
  return __scsDraftPinOk.apply(this, arguments);
};
var __scsSubmitVoucher = submitVoucher;
submitVoucher = function (token, voucherId, pin, sign) {
  if (String(pin == null ? '' : pin) === 'scs-account') {
    var v = findVoucher_(voucherId);
    if (v && (SCS_GAS.isAdmin() || scsExpMine_(v.EmpID) || !str_(v.EmpID))) {
      var emp = null; readTable_(APP.SH_EMP).forEach(function (e) { if (str_(e.EmpID) === str_(v.EmpID)) emp = e; });
      if (emp && str_(emp.PIN)) pin = str_(emp.PIN);   // কর্মীর পুরনো পিন থাকলেও অ্যাকাউন্টই যথেষ্ট
    } else pin = '';
  }
  return __scsSubmitVoucher.call(this, token, voucherId, pin, sign);
};
checkPin_ = (function (prev) {
  return function (kind, pin) {
    if (kind !== 'admin' && String(pin == null ? '' : pin) === 'scs-account') return true;
    return prev.apply(this, arguments);
  };
})(checkPin_);
newToken_ = function (role) { return role === 'admin' ? 'scs-admin' : 'scs-user'; };
roleOf_ = function (token) {
  if (token === 'scs-admin' && SCS_GAS.isAdmin()) return 'admin';
  return /^scs-/.test(String(token || '')) ? 'user' : '';
};
login = function () { return { ok: true, role: 'user', token: 'scs-user' }; };
logout = function () { return true; };

var __scsChangePin = changePin;
changePin = function (token, kind) {
  if (kind === 'admin') throw new Error('Change the admin PIN in SCS Management → Admin Console → Apps & admin PINs. / অ্যাডমিন পিন Admin Console থেকে বদলান।');
  return __scsChangePin.apply(this, arguments);
};

/* v21: চাকরি ছাড়া (left) / পুরনো নাম-ID মার্জ (merge) — কর্মী মেলানোর আগে একবার করে */
function scsExpRekeys_() {
  SCS_GAS.eachNewRekey(function (r) {
    var from = str_(r.from_key), to = str_(r.to_key);
    if (!from || !to || from.toLowerCase() === to.toLowerCase()) return;
    var rows = readTable_(APP.SH_EMP), lf = from.toLowerCase(), lt = to.toLowerCase();
    if (r.kind === 'merge') {
      var tgt = rows.filter(function (x) { return str_(x.EmpID).toLowerCase() === lt; })[0];
      var leg = rows.filter(function (x) { return str_(x.EmpID).toLowerCase() === lf; });
      if (leg.length) {
        var sh = sheet_(APP.SH_EMP);
        if (!tgt) { var f = leg.shift(); f.EmpID = to; writeObj_(APP.SH_EMP, f, f._row); }
        leg.map(function (x) { return x._row; }).sort(function (a, b) { return b - a; }).forEach(function (rw) { sh.deleteRow(rw); });
      }
    } else {
      rows.forEach(function (x) { if (str_(x.EmpID).toLowerCase() === lf) { x.EmpID = to; x.Active = 'false'; x.UpdatedAt = now_(); writeObj_(APP.SH_EMP, x, x._row); } });
    }
    SCS_GAS.rekeyCol(APP.SH_VOU, 'EmpID', from, to);
    SCS_GAS.rekeyCol(APP.SH_ITEM, 'EmpID', from, to);
    if (typeof _TBL === 'object') Object.keys(_TBL).forEach(function (k) { delete _TBL[k]; });   // পড়া টেবিলের ক্যাশ মোছা
  });
}
function scsExpSyncEmployees_() {
  try { scsExpRekeys_(); } catch (e) { Logger.log('rekey: ' + e); }
  var emps = SCS_GAS.employees();
  if (!emps || !emps.length) return;
  var rows = readTable_(APP.SH_EMP), have = {}, maxSort = 0;
  rows.forEach(function (r) { have[str_(r.EmpID).toLowerCase()] = r; maxSort = Math.max(maxSort, num_(r.SortOrder)); });
  emps.forEach(function (e) {
    var id = str_(e.employee_id);
    if (!id) return;
    var r = have[id.toLowerCase()];
    if (!r) {
      writeObj_(APP.SH_EMP, { EmpID: id, Name: str_(e.full_name), Designation: str_(e.designation), Department: str_(e.department), Mobile: str_(e.phone),
        PIN: '', Active: 'true', CreatedAt: now_(), UpdatedAt: now_(), SortOrder: ++maxSort });
      return;
    }
    var ch = false;
    if (e.full_name && str_(r.Name) !== str_(e.full_name)) { r.Name = str_(e.full_name); ch = true; }
    if (e.designation && str_(r.Designation) !== str_(e.designation)) { r.Designation = str_(e.designation); ch = true; }
    if (e.department && str_(r.Department) !== str_(e.department)) { r.Department = str_(e.department); ch = true; }
    if (e.phone && str_(r.Mobile) !== str_(e.phone)) { r.Mobile = str_(e.phone); ch = true; }
    if (ch) { r.UpdatedAt = now_(); writeObj_(APP.SH_EMP, r, r._row); }
  });
}

var __scsBoot = getBootstrap;
getBootstrap = function (token) {
  try { setupDatabase(); scsExpSyncEmployees_(); } catch (e) { Logger.log('expense employee sync: ' + e); }
  var res = __scsBoot.apply(this, arguments);
  var me = SCS_GAS.user();
  res.scsMe = { employeeId: me.employeeId || '', isAdmin: SCS_GAS.isAdmin() };
  return res;
};

// সাধারণ ইউজার শুধু নিজের নামে
var __scsCreateVoucher = createVoucher_;
createVoucher_ = function (empId) {
  var me = SCS_GAS.user();
  if (!SCS_GAS.isAdmin() && me.employeeId && str_(empId) !== str_(me.employeeId)) {
    throw new Error('You can create vouchers only for yourself. / শুধু নিজের নামে ভাউচার বানানো যায়।');
  }
  return __scsCreateVoucher.apply(this, arguments);
};

function scsExpUserId_(empId) {
  var e = (SCS_GAS.employees() || []).filter(function (x) { return str_(x.employee_id).toLowerCase() === str_(empId).toLowerCase(); })[0];
  return e ? e.user_id : null;
}
var __scsSubmit = submitVoucher;
submitVoucher = function () {
  var v = __scsSubmit.apply(this, arguments);
  if (v) SCS_GAS.notify('submitted', 'Expense voucher · ' + (v.voucherNo || '') + ' · ' + (v.empName || ''), 'Total ৳' + (v.total || 0) + ' · ' + (v.date || ''), '', null,
    { kind: 'approve', what: 'expense voucher ' + (v.voucherNo || '') + (v.empName ? ' of ' + v.empName : '') });
  return v;
};
['approveVoucher', 'returnVoucher'].forEach(function (fn) {
  var orig = self[fn];
  self[fn] = function () {
    var v = orig.apply(this, arguments);
    var uid = v ? scsExpUserId_(v.empId) : null;
    if (uid) SCS_GAS.notify('decision', 'Expense voucher ' + (fn === 'approveVoucher' ? 'approved' : 'sent back') + ' · ' + (v.voucherNo || ''),
      'Total ৳' + (v.total || 0) + ' · ' + (v.date || '') + (v.adminNote ? ' · ' + v.adminNote : ''), '', uid);
    return v;
  };
});

/* ড্রাফট গোপন: ড্রাফটে থাকা ভাউচার শুধু যার, সে-ই দেখে; সাবমিট হলে সবাই দেখতে পারে */
function scsExpMine_(empId) { var me = SCS_GAS.user(); return !!me.employeeId && str_(empId).toLowerCase() === str_(me.employeeId).toLowerCase(); }
function scsExpHide_(v) { return v && (v.status || v.Status) === 'Draft' && !scsExpMine_(v.empId || v.EmpID); }
var __scsDay = getDayVouchers;
getDayVouchers = function () {
  var r = __scsDay.apply(this, arguments);
  if (!r) return r;
  if (scsExpHide_(r.editable)) r.editable = null;
  r.others = (r.others || []).filter(function (v) { return !scsExpHide_(v); });
  r.openDrafts = (r.openDrafts || []).filter(function (v) { return !scsExpHide_(v); });
  return r;
};
var __scsGetV = getVoucher;
getVoucher = function () {
  var v = __scsGetV.apply(this, arguments);
  if (scsExpHide_(v)) throw new Error('This draft can be seen only by the person who made it. / এই ড্রাফট শুধু যিনি বানিয়েছেন তিনি দেখতে পারেন।');
  return v;
};
/* v31: সেন্ড-ব্যাক (Returned) ভাউচারও শুধু যার ভাউচার তার নিজের ড্রাফট তালিকায় — অন্যের তালিকায় নয় (অ্যাডমিন রিপোর্টে সবই দেখে) */
function scsExpHideOpen_(v) { return v && ((v.status || v.Status) === 'Draft' || (v.status || v.Status) === 'Returned') && !scsExpMine_(v.empId || v.EmpID); }
var __scsOpenDrafts = listOpenDrafts;
listOpenDrafts = function () { return (__scsOpenDrafts.apply(this, arguments) || []).filter(function (v) { return !scsExpHideOpen_(v); }); };
var __scsDay2 = getDayVouchers;
getDayVouchers = function () {
  var r = __scsDay2.apply(this, arguments);
  if (r) {
    if (r.editable && scsExpHideOpen_(r.editable)) r.editable = null;
    r.openDrafts = (r.openDrafts || []).filter(function (v) { return !scsExpHideOpen_(v); });
  }
  return r;
};

/* v31: অ্যাপ্রুভারের নাম ঘরে ভুলে ছবির লিংক বসে গেলে (📚 পিকার) — লিংকটা সিগনেচার হিসেবে ধরা, নাম আগের ডিফল্ট */
var __scsPubSettings = publicSettings_;
publicSettings_ = function () {
  var s = __scsPubSettings.apply(this, arguments);
  try {
    var dflt = ['Ujjal Majumder', 'Shamiron Halder'], isUrl = function (x) { return /^\s*(https?:|data:image|blob:)/i.test(String(x || '')); };
    (s.approvers || []).forEach(function (a, i) {
      if (!a) return;
      if (isUrl(a.name)) { if (!str_(a.sign)) a.sign = str_(a.name); a.name = dflt[i] || ('Approver ' + (i + 1)); }
    });
  } catch (e) { Logger.log('settings fix: ' + e); }
  return s;
};
var __scsListV = listVouchers;
listVouchers = function () {
  var r = __scsListV.apply(this, arguments);
  if (Array.isArray(r)) return r.filter(function (v) { return !scsExpHide_(v); });
  if (r && Array.isArray(r.vouchers)) r.vouchers = r.vouchers.filter(function (v) { return !scsExpHide_(v); });
  return r;
};

/* v31: "সকল খরচ" এ ফেরত (Returned) ভাউচার আসে না — সেগুলো যার ভাউচার তার "খরচ যোগ → ফেরত আসা" ট্যাবে।
   (শুধু স্ট্যাটাস সরাসরি "Returned" চাইলে — অ্যাডমিনের হিসাবের জন্য — তালিকা আসে) */
var __scsListV3 = listVouchers;
listVouchers = function (token, f) {
  var r = __scsListV3.apply(this, arguments);
  try {
    if (!(f && f.status === 'Returned')) {
      if (Array.isArray(r)) r = r.filter(function (v) { return v.status !== 'Returned'; });
      else if (r && Array.isArray(r.vouchers)) r.vouchers = r.vouchers.filter(function (v) { return v.status !== 'Returned'; });
    }
  } catch (e) {}
  return r;
};