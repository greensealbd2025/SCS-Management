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
    SCS_GAS.rekeyCol('SCS_Signs', 'EmpID', from, to);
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
  try { var plan = scsNoPlan_(); if (plan.changes.length || plan.seqOff) withLock_(scsRenumber_); } catch (e) { Logger.log('voucher serial: ' + e); }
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
  try { withLock_(scsRenumber_); if (v && v.id) { var nv = findVoucher_(v.id); if (nv) v.voucherNo = str_(nv.VoucherNo); } } catch (e) { Logger.log('voucher serial: ' + e); }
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

/* =====================================================================
 *  v43: সাবমিট হওয়া খরচ মুছতে অ্যাডমিন পিন বাধ্যতামূলক — অ্যাপের Admin + সঠিক অ্যাডমিন পিন (Super Admin হলেও)।
 *  ড্রাফট (এখনো সাবমিট হয়নি): নিজের হলে ইউজার, বা অ্যাপের Admin — আগের মতো পিন ছাড়া।
 * ===================================================================== */
var __scsDelVoucher = deleteVoucher;
var __scsRoleOfDel = roleOf_;
var __scsDelOk = false;
roleOf_ = function (token) {
  if (token === 'scs-admin-del') return __scsDelOk ? 'admin' : '';
  return __scsRoleOfDel.apply(this, arguments);
};
function scsNeedDelPin_(pin) {
  if (!SCS_GAS.isAdmin()) throw new Error('সাবমিট করা খরচ শুধু অ্যাডমিন ডিলিট করতে পারেন। / Only an admin can delete a submitted expense.');
  if (!String(pin == null ? '' : pin).trim()) throw new Error('ডিলিট করতে অ্যাডমিন পিন লাগবে। / The admin PIN is required to delete.');
  if (!SCS_GAS.isAdminPin(String(pin).trim())) throw new Error('ভুল অ্যাডমিন পিন! ডিলিট হয়নি। / Wrong admin PIN.');
}
deleteVoucher = function (token, voucherId, adminPin) {
  if (token === 'scs-admin-del') throw new Error('Login required');   // বাইরে থেকে এই টোকেন চলে না
  var v = findVoucher_(voucherId);
  if (v && str_(v.Status) !== 'Draft') {
    scsNeedDelPin_(adminPin);
    return __scsDelVoucher.call(this, token, voucherId, String(adminPin).trim());
  }
  if (v && !adminPin && (SCS_GAS.isAdmin() || scsExpMine_(v.EmpID))) {
    __scsDelOk = true;
    try { return __scsDelVoucher.call(this, 'scs-admin-del', voucherId); } finally { __scsDelOk = false; }
  }
  return __scsDelVoucher.apply(this, arguments);
};
var __scsDelItem = deleteItem;
deleteItem = function (token, voucherId, itemId, adminPin) {
  var v = findVoucher_(voucherId);
  if (v && (str_(v.Status) === 'Submitted' || str_(v.Status) === 'Approved')) scsNeedDelPin_(adminPin);
  return __scsDelItem.call(this, token, voucherId, itemId);
};

/* =====================================================================
 *  v34: প্রত্যেকের আগে থেকে সেট করা সিগনেচার — সাবমিট করলে সেটাই নিজে থেকে বসে
 *  শিট "SCS_Signs": EmpID | Sign (ছবি) | UpdatedAt
 * ===================================================================== */
function scsSignSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('SCS_Signs');
  if (!sh) { sh = ss.insertSheet('SCS_Signs'); sh.getRange(1, 1, 1, 3).setValues([['EmpID', 'Sign', 'UpdatedAt']]); }
  return sh;
}
function scsSignRows_() { var sh = scsSignSheet_(), n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, 3).getValues(); }
function scsSignOf_(empId) {
  var k = str_(empId).toLowerCase();
  var r = scsSignRows_().filter(function (x) { return str_(x[0]).toLowerCase() === k; })[0];
  return r ? String(r[1] || '') : '';
}
/* v66: সুপার অ্যাডমিনের নিজের ভাউচারে "Prepared By" সই — সই যে চাবিতেই সেভ থাকুক (অ্যাকাউন্ট / নতুন ID / পুরনো ID) */
function scsNameKey_(s) { return str_(s).toLowerCase().replace(/[\s.]+/g, ''); }
function scsSignFor_(empId, empName) {
  var s = scsSignOf_(empId); if (s) return s;
  var k = str_(empId).toLowerCase(), emps = readTable_(APP.SH_EMP), nm = scsNameKey_(empName);
  if (!nm) emps.forEach(function (e) { if (str_(e.EmpID).toLowerCase() === k) nm = scsNameKey_(e.Name); });
  var sp = scsSupers_().filter(function (x) { return (k && str_(x.empId).toLowerCase() === k) || (nm && scsNameKey_(x.name) === nm); })[0];
  if (!sp) return '';
  var keys = [sp.key, 'uid:' + sp.uid, sp.empId];
  emps.forEach(function (e) { if (scsNameKey_(e.Name) === scsNameKey_(sp.name)) keys.push(str_(e.EmpID)); });
  for (var i = 0; i < keys.length; i++) if (keys[i] && (s = scsSignOf_(keys[i]))) return s;
  return '';
}
function scsCanSign_(empId) { return SCS_GAS.isAdmin() || scsExpMine_(empId); }
function scsSignGet(token, empId) { need_(token); var s = scsSignFor_(empId); return scsCanSign_(empId) ? s : (s ? 'set' : ''); }
function scsSignList(token) {
  need_(token);
  var mine = scsSignRows_(), map = {};
  mine.forEach(function (r) { map[str_(r[0]).toLowerCase()] = String(r[1] || ''); });
  return readTable_(APP.SH_EMP).filter(function (e) { return str_(e.EmpID) && scsCanSign_(e.EmpID); })
    .map(function (e) { return { id: str_(e.EmpID), name: str_(e.Name || e.EmpName), sign: map[str_(e.EmpID).toLowerCase()] || '' }; });
}
function scsSignSave(token, empId, data) {
  need_(token);
  if (!scsCanSign_(empId)) throw new Error('নিজের সিগনেচারই বদলাতে পারবেন। / You can change only your own signature.');
  data = str_(data);
  if (data && !/^data:image\/(png|jpeg);base64,/.test(data)) throw new Error('Bad image');
  if (data.length > 47000) throw new Error('সিগনেচার ছবি অনেক বড়। / Signature image is too large.');
  return withLock_(function () {
    var sh = scsSignSheet_(), rows = scsSignRows_(), k = str_(empId).toLowerCase(), at = -1;
    rows.forEach(function (r, i) { if (str_(r[0]).toLowerCase() === k) at = i + 2; });
    if (!data) { if (at > 0) sh.deleteRow(at); return true; }
    sh.getRange(at > 0 ? at : sh.getLastRow() + 1, 1, 1, 3).setNumberFormat('@').setValues([[str_(empId), data, new Date().toISOString()]]);
    return true;
  });
}
var __scsSubmitSign = submitVoucher;
submitVoucher = function (token, voucherId, pin, sign) {
  var v = findVoucher_(voucherId), saved = v ? scsSignFor_(v.EmpID, v.EmpName) : '';
  if (saved) sign = saved;                       // সেট করা সিগনেচারই বসে
  return __scsSubmitSign.call(this, token, voucherId, pin, sign);
};

/* =====================================================================
 *  v38: টোটাল সামারির নিচের সই = দুইজন Super Admin (নাম ও পদবি অ্যাকাউন্ট থেকে)
 *  প্রত্যেকের সিগনেচার আলাদা সারিতে (SCS_Signs) থাকে, তাই একসাথে বড় হয়ে আটকায় না
 *  সুপার অ্যাডমিনের তালিকা: Super Admin অ্যাপ / কনসোল খুললে অ্যাকাউন্ট থেকে সেভ হয় + কর্মী তালিকার is_super
 * ===================================================================== */
function scsSupers_() {
  var snap = [], by = {}, out = [];
  try { snap = JSON.parse(getSetting_('super_list', '[]')) || []; } catch (e) { snap = []; }
  var live = (SCS_GAS.employees() || []).filter(function (e) { return e.is_super === true; })
    .map(function (e) { return { uid: str_(e.user_id), name: str_(e.full_name), designation: str_(e.designation), empId: str_(e.employee_id) }; });
  snap.concat(live).forEach(function (s) {
    if (!s || !s.uid || !s.name) return;
    var o = by[s.uid];
    if (!o) { o = by[s.uid] = { uid: s.uid, name: s.name, designation: s.designation || '', empId: s.empId || '' }; out.push(o); return; }
    o.name = s.name; if (s.designation) o.designation = s.designation; if (s.empId) o.empId = s.empId;
  });
  out.forEach(function (s) { s.key = s.empId || ('uid:' + s.uid); });
  return out;
}
function scsSupersPut(token, json) {
  need_(token);
  if (!SCS_GAS.isAdmin()) return false;
  var l = (JSON.parse(String(json || '[]')) || []).slice(0, 12).map(function (x) {
    return { uid: str_(x.uid).slice(0, 60), name: str_(x.name).slice(0, 80), designation: str_(x.designation).slice(0, 80), empId: str_(x.empId).slice(0, 40) };
  }).filter(function (x) { return x.uid && x.name; });
  if (!l.length) return false;
  var j = JSON.stringify(l);
  if (j !== getSetting_('super_list', '[]')) withLock_(function () { writeSetting_('super_list', j); });
  return true;
}
function scsTotalPicks_(supers) {
  var keys = supers.map(function (s) { return s.key; }), p = [], out = [];
  try { p = JSON.parse(getSetting_('total_signer_keys', '[]')) || []; } catch (e) { p = []; }
  [0, 1].forEach(function (i) {
    var k = p[i];
    if (k && keys.indexOf(k) >= 0 && out.indexOf(k) < 0) out[i] = k;
  });
  [0, 1].forEach(function (i) { if (!out[i]) out[i] = keys.filter(function (k) { return out.indexOf(k) < 0 && p.indexOf(k) < 0; })[0] || keys.filter(function (k) { return out.indexOf(k) < 0; })[0] || ''; });
  return out;
}
function scsTotalSigners(token) {
  need_(token);
  var s = scsSupers_(), text = scsTotalText_();
  return scsTotalPicks_(s).map(function (k, i) {
    var x = s.filter(function (v) { return v.key === k; })[0], t = text[i];
    return { org: t.org, name: t.name || (x ? x.name : ''), title: t.title || (x && x.designation) || 'Super Admin', sign: x ? scsSignOf_(x.key) : '' };
  });
}
/* v43: টোটাল সামারির সিগনেচারের লেখা — উপরের প্রতিষ্ঠানের নাম, আর চাইলে নিজের মতো নাম / পদবি */
function scsTotalText_() {
  var saved = [], org = 'Swarup Construction Solution';
  try { saved = JSON.parse(getSetting_('total_sign_text', '[]')) || []; } catch (e) {}
  try { org = publicSettings_().companyName || org; } catch (e) {}
  return [0, 1].map(function (i) {
    var t = saved[i] || {};
    return { org: t.org === undefined ? org : str_(t.org), name: str_(t.name), title: str_(t.title) };
  });
}
function scsTotalTextSave(token, json) {
  need_(token);
  if (!SCS_GAS.isAdmin()) throw new Error('Admin only / শুধু অ্যাপের Admin');
  var l = JSON.parse(String(json || '[]')) || [];
  var clean = [0, 1].map(function (i) {
    var t = l[i] || {}, cut = function (v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').replace(/^[=+\s]+/, '').trim().slice(0, 80); };
    return { org: cut(t.org), name: cut(t.name), title: cut(t.title) };
  });
  withLock_(function () { writeSetting_('total_sign_text', JSON.stringify(clean)); });
  return scsSignPanel(token);
}
/* অ্যাডমিন → সিগনেচার সেটআপ: সবার তালিকা, প্রত্যেকের সিগনেচার, আর সামারির দুইজন */
function scsSignPanel(token) {
  need_(token);
  if (!SCS_GAS.isAdmin()) throw new Error('Admin only / শুধু অ্যাপের Admin');
  var map = {}, people = [], seen = {}, supers = scsSupers_();
  scsSignRows_().forEach(function (r) { map[str_(r[0]).toLowerCase()] = String(r[1] || ''); });
  function add(key, name, designation, isSuper) {
    var k = str_(key).toLowerCase();
    if (!k || seen[k]) return;
    seen[k] = 1;
    people.push({ key: str_(key), name: name || str_(key), designation: designation || '', isSuper: isSuper, sign: map[k] || '' });
  }
  supers.forEach(function (s) { add(s.key, s.name, s.designation, true); });
  readTable_(APP.SH_EMP).forEach(function (e) { if (str_(e.Active) !== 'false') add(e.EmpID, str_(e.Name), str_(e.Designation), false); });
  return { people: people, supers: supers.map(function (s) { return { key: s.key, name: s.name, designation: s.designation }; }), picks: scsTotalPicks_(supers), text: scsTotalText_() };
}
function scsTotalPickSave(token, a, b) {
  need_(token);
  if (!SCS_GAS.isAdmin()) throw new Error('Admin only / শুধু অ্যাপের Admin');
  if (a && a === b) throw new Error('দুইজন আলাদা হতে হবে / Choose two different people');
  withLock_(function () { writeSetting_('total_signer_keys', JSON.stringify([str_(a), str_(b)])); });
  return scsSignPanel(token);
}

/* v38: ভাউচার যিনি সাবমিট করেছেন তাঁর সেট করা সিগনেচার — আগে সাবমিট হওয়া (সই ছাড়া) ভাউচারেও "Prepared By" তে বসে */
function scsFillSign_(v, cache) {
  /* v52: সেট করা (নতুন) সিগনেচার থাকলে ভাউচারে আগের সেভ হওয়া পুরনো সইয়ের বদলে সবসময় এটাই বসে; সেট না থাকলে পুরনোটাই থাকে */
  if (!v || (v.status !== 'Submitted' && v.status !== 'Approved')) return v;
  var k = str_(v.empId).toLowerCase();
  if (!(k in cache)) cache[k] = scsSignFor_(v.empId, v.empName);
  if (cache[k]) v.userSign = cache[k];
  return v;
}
var __scsGetVSign = getVoucher;
getVoucher = function () {
  var v = __scsGetVSign.apply(this, arguments);
  try { scsFillSign_(v, {}); } catch (e) { Logger.log('sign fill: ' + e); }
  return v;
};
var __scsListSign = listVouchers;
listVouchers = function (token, f) {
  var r = __scsListSign.apply(this, arguments);
  try {
    if (f && f.withItems && f.withSign) { var c = {}; (Array.isArray(r) ? r : (r && r.vouchers) || []).forEach(function (v) { scsFillSign_(v, c); }); }
  } catch (e) { Logger.log('sign fill: ' + e); }
  return r;
};

/* =====================================================================
 *  v40: ভাউচার সিরিয়াল সবসময় ফাঁকা ছাড়া ক্রমানুসারে (01, 02, 03 …)
 *  মাঝের কোনো ভাউচার ডিলিট হলে পরের গুলো পিছিয়ে এসে জায়গা পূরণ করে; ক্রম = ভাউচারের তারিখ অনুযায়ী, একটাই চলমান সিরিয়াল, মাসে রিসেট হয় না; পুরনো সব ফাঁকাও একই নিয়মে ভরে।
 *  নম্বরের মাসের অংশ (SCSV202612-) যার যা ছিল তাই থাকে। পুরনো শিট থেকে আনা "OLD-…" নম্বর বদলায় না।
 * ===================================================================== */
function scsNoPlan_() {
  var list = [];
  readTable_(APP.SH_VOU).forEach(function (v) {
    var m = str_(v.VoucherNo).match(/^SCSV(\d{6})-(\d+)$/);
    if (m) {
      var vd = str_(v.Date).match(/^(\d{4})-(\d{2})-(\d{2})/), sub = str_(v.SubmittedAt) || str_(v.CreatedAt);
      list.push({ v: v, ym: vd ? vd[1] + vd[2] : m[1], key: vd ? vd[0] : '0000-00-00', at: sub, seq: Number(m[2]) });
    }
  });
  /* v45: সিরিয়াল ভাউচারের তারিখ অনুযায়ী (পুরনো তারিখ আগে); একই তারিখে সাবমিটের সময়, তারপর আগের নম্বর */
  list.sort(function (a, b) { return (a.key < b.key ? -1 : a.key > b.key ? 1 : 0) || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || a.seq - b.seq; });
  var changes = [];
  var cnt = 0;   /* v46: একটাই সিরিয়াল — একবার 01 থেকে শুরু, মাস বদলালে রিসেট হয় না */
  list.forEach(function (x) {
    var n = ++cnt, no = 'SCSV' + x.ym + '-' + (n < 10 ? '0' + n : String(n));
    if (no !== str_(x.v.VoucherNo)) changes.push({ v: x.v, no: no });
  });
  return { changes: changes, last: list.length, seqOff: num_(getSetting_('voucher_seq', '0')) !== list.length };
}
function scsRenumber_() {   // লকের ভেতরে
  var p = scsNoPlan_();
  p.changes.forEach(function (c) {
    var old = str_(c.v.VoucherNo);
    c.v.VoucherNo = c.no;
    writeObj_(APP.SH_VOU, c.v, c.v._row);
    log_(str_(c.v.VoucherID), 'Voucher Renumbered', 'System', old + ' → ' + c.no, old, c.no);
  });
  if (p.seqOff) writeSetting_('voucher_seq', String(p.last));
  return p.changes.length;
}
var __scsDelNo = deleteVoucher;
deleteVoucher = function () {
  var r = __scsDelNo.apply(this, arguments);
  withLock_(scsRenumber_);
  return r;
};
/* v45: তারিখ বদলালে/ফেরত পাঠালেও সিরিয়াল সবসময় ঠিক থাকে */
['updateDraftHeader', 'returnVoucher', 'approveVoucher'].forEach(function (fn) {
  var orig = self[fn]; if (typeof orig !== 'function') return;
  self[fn] = function () { var r = orig.apply(this, arguments); try { withLock_(scsRenumber_); } catch (e) { Logger.log('voucher serial: ' + e); } return r; };
});

/* v47: ভাউচারের তালিকা/দিন দেখানোর আগেও সিরিয়াল ঠিক করে নেয় (লিস্টে পুরনো নম্বর যেন না আসে) */
['listVouchers', 'getDayVouchers', 'getVoucher'].forEach(function (fn) {
  var orig = self[fn]; if (typeof orig !== 'function') return;
  self[fn] = function () { try { var pl = scsNoPlan_(); if (pl.changes.length) withLock_(scsRenumber_); } catch (e) { Logger.log('voucher serial: ' + e); } return orig.apply(this, arguments); };
});
