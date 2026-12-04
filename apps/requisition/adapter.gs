/* =====================================================================
 *  SCS Requisition — সার্ভার অ্যাডাপ্টার
 *  - আসল অ্যাপে অ্যাডমিন পিন শুধু ব্রাউজারে যাচাই হতো; এখানে অ্যাডমিনের কাজগুলো সার্ভারেও
 *    অ্যাপে Admin অ্যাক্সেস ছাড়া হয় না
 *  - নতুন রিকুইজিশন -> অ্যাপের Admin দের নোটিফিকেশন
 * ===================================================================== */
['deleteRequisition', 'addProduct', 'editProduct', 'deleteProduct', 'addProject', 'editProject', 'deleteProject',
 'saveSealUrl', 'saveDriveFolderUrl', 'saveSettings', 'setSettingValue', 'restoreBackup', 'resetAllData', 'setAutoBackup',
 'resequenceRequisitionsSheet', 'reindexSheet'].forEach(function (fn) {
  var orig = self[fn];
  if (typeof orig !== 'function') return;
  self[fn] = function () {
    if (!SCS_GAS.isAdmin()) throw new Error('Admin access for Requisition is required. / এই কাজের জন্য Requisition-এ Admin অ্যাক্সেস লাগবে।');
    return orig.apply(this, arguments);
  };
});
/* চালানের প্যাড (ব্যাকগ্রাউন্ড ছবি) — সবাই পড়তে পারে, শুধু Admin বদলাতে পারে */
function scsGetPad() { return PropertiesService.getScriptProperties().getProperty('SCS_CHALLAN_PAD') || ''; }
function scsSetPad(dataUrl) {
  if (!SCS_GAS.isAdmin()) throw new Error('Admin access for Requisition is required. / এই কাজের জন্য Admin অ্যাক্সেস লাগবে।');
  dataUrl = String(dataUrl || '');
  if (dataUrl && !/^data:image\/(png|jpeg|webp);base64,/.test(dataUrl)) throw new Error('Please choose an image file.');
  if (dataUrl.length > 1800000) throw new Error('The image is too large.');
  var p = PropertiesService.getScriptProperties();
  if (dataUrl) p.setProperty('SCS_CHALLAN_PAD', dataUrl); else p.deleteProperty('SCS_CHALLAN_PAD');
  return true;
}
var __scsSubmitReq = submitRequisition;
submitRequisition = function (req) {
  // রিকুইজিশন যে দেবে তার নাম, আইডি আর মোবাইল অ্যাকাউন্ট থেকে (সাধারণ ইউজার বদলাতে পারে না; Admin অন্যের নামে দিলে লেখা থাকে)
  try {
    var me = SCS_GAS.user(), obj = typeof req === 'string' ? JSON.parse(req) : req;
    if (obj && me && me.name && (!obj.challanNo || obj.isNew !== false)) {
      var mine = String(me.name).toUpperCase() + (me.employeeId ? ' (' + me.employeeId + ')' : '');
      var phone = ((SCS_GAS.employees() || []).filter(function (e) { return me.employeeId && String(e.employee_id).toLowerCase() === String(me.employeeId).toLowerCase(); })[0] || {}).phone || '';
      if (!SCS_GAS.isAdmin()) { obj.requisitionBy = mine; if (phone) obj.contactNumber = phone; }
      else if (obj.requisitionBy && String(obj.requisitionBy).toUpperCase().indexOf(String(me.name).toUpperCase()) !== 0) obj.requisitionBy = String(obj.requisitionBy) + ' — by Admin ' + me.name;
      if (typeof req === 'string') arguments[0] = JSON.stringify(obj);
    }
  } catch (e0) {}
  var res = __scsSubmitReq.apply(this, arguments);
  try {
    var r = typeof req === 'string' ? JSON.parse(req) : (req || {});
    if (res && res.success !== false) {
      SCS_GAS.notify('new_requisition', 'New requisition' + (res.challanNo ? ' · ' + res.challanNo : ''),
        [r.projectName || r.project || '', r.requestedBy || r.name || '', (r.items && r.items.length ? r.items.length + ' item(s)' : '')].filter(String).join(' · '), '', null,
        { kind: 'review', what: 'requisition' + (res.challanNo ? ' ' + res.challanNo : '') });
    }
  } catch (e) {}
  return res;
};

/* v37: রিকুইজিশনের চালান আর Google Drive এ আপলোড হয় না (আগে আপলোড হওয়া ফাইল যেমন ছিল তেমনই থাকে) */
uploadChallanPdfToDrive = function () { return null; };
uploadDeliveredChallanToDrive = function () { return { success: false, message: 'Drive upload is turned off / ড্রাইভে আপলোড বন্ধ' }; };
