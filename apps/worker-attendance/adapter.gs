/* =====================================================================
 *  SCS Worker Attendance & Wage — সার্ভার অ্যাডাপ্টার
 *  - লগইন পিন নেই: SCS অ্যাকাউন্ট (অ্যাপের অ্যাক্সেস) দিয়েই ঢোকা
 *  - অ্যাডমিন পিন = Admin Console এর পিন + অ্যাপে Admin অ্যাক্সেস
 *  - ভিজিটর লিংক (লগইন ছাড়া দেখা) এখানে বন্ধ — সবাইকে অ্যাকাউন্ট দিয়ে ঢুকতে হয়
 * ===================================================================== */
pinOk_ = function (p) { return SCS_GAS.isAdminPin(String(p == null ? '' : p)); };
auth_ = function (t) { return !!t; };
login = function () { return { success: true, token: 'scs-session' }; };
logout = function () { return { success: true }; };
changePin = function () {
  return { success: false, error: 'Change the admin PIN in SCS Management → Admin Console → Apps & admin PINs. / অ্যাডমিন পিন Admin Console থেকে বদলান।' };
};
// ভিজিটর লিংক: শুধু ভিজিটর মোডে (লগইন ছাড়া, ডাটাবেস যাচাই করে শুধু দেখার ডাটা দেয়) আসল নিয়ম চলে
if (!SCS_GAS.isVisitor()) visitorOk_ = function () { return false; };
// ভিজিটর লিংকের ঠিকানা = এই সাইটের অ্যাপ পেজ + ?v=টোকেন
var __scsVInfo = visitorInfo_;
visitorInfo_ = function () {
  var r = __scsVInfo.apply(this, arguments);
  try { var s = vSettings_(); if (s.token) r.url = ScriptApp.getService().getUrl() + '?v=' + s.token; } catch (e) {}
  return r;
};

var __scsWGetData = getData;
getData = function (ctx) {
  if (SCS_GAS.isAdmin()) { try { ensureAutoBackup_(); } catch (e) {} }   // Apps Script এ doGet এ হতো
  var r = __scsWGetData.apply(this, arguments);
  // v27: এন্ট্রি হিস্ট্রিতে "কে দিয়েছেন" (নাম + ছবি)
  try {
    if (r && r.success && r.tx) {
      var m = scsWhoMap_('SCS_TX_BY'), ph = scsWhoMap_('SCS_WHO_PHOTO');
      r.tx.forEach(function (x) { var w = m[x.id]; if (w) { x.by = w.n; x.byAt = w.at; x.byPhoto = ph[w.n] || ''; if (w.e) x.edBy = w.e; } });
    }
  } catch (e) {}
  return r;
};

/* v27: কে এন্ট্রি দিয়েছে — শিটে কলাম না বাড়িয়ে আলাদা জায়গায় রাখা (id -> নাম, সময়) */
function scsWhoMap_(k) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || '{}') || {}; } catch (e) { return {}; } }
function scsWhoNow_() {
  var u = Session.getActiveUser(), n = u.getUsername() || u.getEmail() || '';
  var p = (u.getPhotoUrl && u.getPhotoUrl()) || '';
  if (n && p && !/^data:/.test(p)) { var ph = scsWhoMap_('SCS_WHO_PHOTO'); if (ph[n] !== p) { ph[n] = p; PropertiesService.getScriptProperties().setProperty('SCS_WHO_PHOTO', JSON.stringify(ph)); } }
  return { n: n, at: new Date().toISOString() };
}
function scsWhoMark_(ids, edit) {
  if (!ids || !ids.length) return;
  var m = scsWhoMap_('SCS_TX_BY'), w = scsWhoNow_();
  if (!w.n) return;
  ids.forEach(function (id) { if (edit) { m[id] = m[id] || {}; m[id].e = w.n; } else m[id] = w; });
  PropertiesService.getScriptProperties().setProperty('SCS_TX_BY', JSON.stringify(m));
}
var __scsWSaveTx = saveTx;
saveTx = function (t, p, pin) {
  var r = __scsWSaveTx.apply(this, arguments);
  try { if (r && r.success && r.id && !r.dup) scsWhoMark_([String(r.id)]); } catch (e) {}
  return r;
};
var __scsWSaveTxBatch = saveTxBatch;
saveTxBatch = function (t, list, pin) {
  var before = {};
  try { col_('tx', 1).forEach(function (x) { before[String(x)] = 1; }); } catch (e) {}
  var r = __scsWSaveTxBatch.apply(this, arguments);
  try { if (r && r.success) scsWhoMark_(col_('tx', 1).map(String).filter(function (x) { return x && !before[x]; })); } catch (e) {}
  return r;
};
var __scsWUpdateTx = updateTx;
updateTx = function (t, p, pin) {
  var r = __scsWUpdateTx.apply(this, arguments);
  try { if (r && r.success && p && p.id) scsWhoMark_([String(p.id)], true); } catch (e) {}
  return r;
};

/* জাতীয় সংগীত: অন্য গান/লিংক/ফাইল সেট করা না থাকলে এটাই বাজে (ফাইল: assets ফোল্ডারে) */
function scsAnthemUrl_() {
  var base = ScriptApp.getService().getUrl().replace(/apps\/[^/]+\/?$/, '');
  return base + 'assets/Aamr%20sonar%20bangla%20ami%20tomay%20valobasi%20bangladesh%20er%20jatiyo%20sangit.mp3';
}
var __scsGetUiConfig = getUiConfig;
getUiConfig = function () {
  var r = __scsGetUiConfig.apply(this, arguments);
  try { if (r && r.success && !r.musicUrl && !r.musicFile) r.musicUrl = scsAnthemUrl_(); } catch (e) {}
  return r;
};

/* Asset Configure: লাইব্রেরির লোগো লিংক হিসেবে রাখা — Replace করলে নিজে থেকে বদলায় */
var __scsSaveLogo = saveLogo;
saveLogo = function (t, dataUrl, name) {
  if (!/^https:\/\/\S+\/scs-public\/brand\/\S+$/.test(String(dataUrl || ''))) return __scsSaveLogo.apply(this, arguments);
  if (!auth_(t)) return NOAUTH;
  setProp_('logo_file_id', String(dataUrl));
  log_('Settings', 'Admin', 'Logo changed', name || '', '', 'লাইব্রেরির লোগো');
  return { success: true, logo: logoDataUrl_() };
};

/* v71: কাজের পাতায় পিন লাগে না — অ্যাপের অ্যাক্সেস যার আছে তার নাম দিয়ে Activity Log এ থাকে; অ্যাডমিন মেনু আগের মতো */
var __scsPinGate = pinGate_;
pinGate_ = function (pin) { return pin === 'scs-account' ? null : __scsPinGate.apply(this, arguments); };
var __scsLogW = log_;
log_ = function (action, section, item, details, before, after) { return __scsLogW(action, section, item, String(details || '').replace(/PIN verified;?\s*/, ''), before, after); };
