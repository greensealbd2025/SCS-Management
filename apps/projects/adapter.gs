/* =====================================================================
 *  SCS Projects (+ Bill & Measurement) — সার্ভার অ্যাডাপ্টার
 *  - লগইন পিন নেই: SCS অ্যাকাউন্ট দিয়ে ঢোকা ("scs-account" -> user)
 *  - অ্যাডমিন পিন = Admin Console এর Projects পিন + অ্যাপে Admin অ্যাক্সেস (মূল অ্যাপ ও বিল দুটোতেই)
 *  - এডিটের পিন আগের মতোই (অ্যাপের ইউজার পিন বা অ্যাডমিন পিন)
 *  - বিল পাতা: বিল্ডের সময় বানানো bill.html (Apps Script এ সার্ভার Index.html থেকে কেটে দিত)
 * ===================================================================== */
var __scsPjCheck = loginCheck;
loginCheck = function (pin) {
  pin = String(pin == null ? '' : pin);
  if (SCS_GAS.isAdminPin(pin)) return 'admin';
  if (pin === 'scs-account') return 'user';
  var r = __scsPjCheck.apply(this, arguments);
  return r === 'admin' ? '' : r;                 // অ্যাপের পুরনো অ্যাডমিন পিন আর চলে না
};
isAdmin_ = function (pin) { return SCS_GAS.isAdminPin(String(pin == null ? '' : pin)); };
// ইউজার পিন নেই: অ্যাকাউন্টই যথেষ্ট — বিল পাতা পিনের জায়গায় "scs-user" পাঠায় (উপরের tokenRole_ এটাকে 'user' ধরে)
// (বিলের নিজের pinRole_ SCSBILL এর ভেতরে বন্ধ — বাইরে থেকে বদলানো যায় না, তাই এখানে কিছু বদলাই না)
mkToken_ = function (role) { return role === 'admin' && SCS_GAS.isAdmin() ? 'scs-admin' : 'scs-user'; };
tokenRole_ = function (t) {
  t = String(t || '');
  if (t === 'scs-admin') return SCS_GAS.isAdmin() ? 'admin' : 'user';
  /* v80: ডিলিট ইত্যাদিতে পিনের জায়গায় "scs-account" বা ফাঁকা যায় — অ্যাকাউন্টই যথেষ্ট (আগে "PIN required to delete this bill" আসত) */
  return (t === 'scs-user' || t === 'scs-account' || t === '') ? 'user' : '';
};
changeAdminPin = function () {
  throw new Error('Change the admin PIN in SCS Management → Admin Console → Apps & admin PINs. / অ্যাডমিন পিন Admin Console থেকে বদলান।');
};
var __scsPjReset = resetPinWithCode;
resetPinWithCode = function (code, which) {
  if (which === 'admin') throw new Error('The admin PIN is set in SCS Management → Admin Console. / অ্যাডমিন পিন Admin Console থেকে।');
  return __scsPjReset.apply(this, arguments);
};
getAppUrl = function () { return ScriptApp.getService().getUrl(); };
getBillHtml = function (knownHash) {
  var u = ScriptApp.getService().getUrl().replace(/\/?$/, '/') + 'bill-raw.html';   // ফ্রেমের জন্য ইঞ্জিন ছাড়া পাতা
  var x = new XMLHttpRequest();
  x.open('GET', u + '?nc=' + Date.now(), false); x.send();
  if (x.status !== 200) throw new Error('Bill page not found (' + x.status + '). Upload apps/projects/bill.html.');
  var html = x.responseText;
  var h = 'v' + ((html.match(/v=(\d{12})/) || [])[1] || html.length);
  return h === knownHash ? { hash: h, same: true } : { hash: h, html: html };
};

/* =====================================================================
 *  v16: কালেকশন -> SCS Collection অ্যাপ (অটো)
 *  - প্রজেক্টে কালেকশন (kind = payment) দিলে/এডিট করলে Collection অ্যাপের "Project Bill Collection" এ যায়
 *    টাকা = নিট কালেকশন (কালেকশন − ভ্যাট/ট্যাক্স/এআইটি); নাম = প্রজেক্টের নাম হুবহু; ব্যাংক/চেক/ট্রান্সফার সব তথ্য সহ
 *    ওয়ান টাইম প্রজেক্ট হলে Project Type = onetime (Collection এ "One-time Project Collection" এ দেখায়)
 *  - শুধু কালেকশনটা ডিলিট করলে Collection থেকেও যায়; পুরো প্রজেক্ট ডিলিট করলে Collection এর টাকার রেকর্ড থেকে যায়
 * ===================================================================== */
var SCS_COL_HEAD = ['ID', 'Serial No', 'Bill No', 'Date', 'Company Name', 'Contact No', 'Amount', 'Payment Method', 'Bank Name', 'Cheque No',
  'Cheque Date', 'Receiver Name', 'Signature', 'Remark', 'Created At', 'Updated At', 'Deposited To (Account)', 'Source (auto)', 'Project Type'];
var SCS_COL_FMT = SCS_COL_HEAD.map(function (h) { return h === 'Amount' ? '#,##0.00' : h === 'Serial No' ? '0' : '@'; });
function scsColBills_() {
  var ss = SpreadsheetApp.openById('scs-collection'), sh = ss.getSheetByName('Project_Bill_Collection');
  if (!sh) { sh = ss.insertSheet('Project_Bill_Collection'); sh.getRange(1, 1, 1, SCS_COL_HEAD.length).setValues([SCS_COL_HEAD]); }
  return sh;
}
function scsColRows_(sh) { var n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, SCS_COL_HEAD.length).getValues(); }
function scsPjRecord_(coll, id) {
  var sh = rec_(), r = findRow_(sh, coll, id);
  return r ? safeJ_(String(sh.getRange(r, 3).getValue())) : null;
}
function scsPjNet_(b) { return Math.round(((Number(b.amount) || 0) - (Number(b.vat) || 0) - (Number(b.tax) || 0) - (Number(b.ait) || 0)) * 100) / 100; }
function scsPjMethod_(m) { m = String(m || '').toLowerCase(); return m === 'cheque' || m === 'transfer' ? m : 'cash'; }
/** একটা কালেকশন Collection অ্যাপে বসানো / বদলানো (sh, rows আগে থেকে পড়া থাকলে দ্রুত) */
function scsPjPushPay_(b, proj, sh, rows) {
  sh = sh || scsColBills_(); rows = rows || scsColRows_(sh);
  var src = 'projects:' + b.id, at = -1, mx = 0;
  for (var i = 0; i < rows.length; i++) { if (String(rows[i][17]) === src) at = i; mx = Math.max(mx, Number(rows[i][1]) || 0); }
  var now = new Date().toISOString(), old = at >= 0 ? rows[at] : null, meth = scsPjMethod_(b.method);
  var row = [
    old ? old[0] : 'P' + String(b.id).replace(/[^\w-]/g, '').slice(0, 40), old ? old[1] : mx + 1, String(b.billNo || ''), String(b.date || ''),
    String((proj && proj.name) || b.company || ''), String(b.contact || (proj && proj.contact) || ''), scsPjNet_(b), meth,
    meth === 'cash' ? '' : String(b.bank || ''), meth === 'cheque' ? String(b.chequeNo || '') : '', meth === 'cheque' ? String(b.chequeDate || '') : '',
    String(b.receiver || ''), old ? old[12] : '', String(b.remark || b.note || ''), old ? old[14] : now, now, String(b.acct || ''),
    src, 'major'];   // ছোট-বড় সব প্রজেক্টই প্রজেক্ট (ওয়ান টাইম আর নেই)
  var r = at >= 0 ? at + 2 : sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, row.length).setNumberFormats([SCS_COL_FMT]).setValues([row]);
  if (at >= 0) rows[at] = row; else rows.push(row);
}
function scsPjDropPay_(billId) {
  var sh = scsColBills_(), rows = scsColRows_(sh), src = 'projects:' + billId;
  for (var i = rows.length - 1; i >= 0; i--) if (String(rows[i][17]) === src) sh.deleteRow(i + 2);
}
/** প্রজেক্টের নাম/ধরন বদলালে তার সব কালেকশনে */
function scsPjRenameAll_(proj) {
  var sh = scsColBills_(), rows = scsColRows_(sh), mine = {}, recs = rec_(), n = recs.getLastRow();
  if (n < 2) return;
  recs.getRange(2, 1, n - 1, 3).getValues().forEach(function (v) { if (v[0] === 'bills') { var o = safeJ_(String(v[2])); if (o && o.pid === proj.id) mine['projects:' + o.id] = 1; } });
  var ptype = 'major';
  rows.forEach(function (r, i) {
    if (!mine[String(r[17])] || (r[4] === proj.name && r[18] === ptype)) return;
    sh.getRange(i + 2, 5).setNumberFormat('@').setValue(proj.name); sh.getRange(i + 2, 19).setNumberFormat('@').setValue(ptype);
  });
}
function scsPjAfterSave_(coll, list) {
  return;   // v26: Collection অ্যাপ নিজেই নতুন কালেকশন আনে (এখান থেকে অন্য অ্যাপে লেখা হয় না); একবার গেলে আর বদলায়/মোছে না
  try {
    if (!scsPjAutoOn_()) return;                                   // Admin > SCS Collection এ বন্ধ করা থাকলে পাঠায় না
    if (coll === 'projects') { list.forEach(function (p) { scsPjRenameAll_(p); }); return; }
    if (coll !== 'bills') return;
    var sh = scsColBills_(), rows = scsColRows_(sh), projs = {};
    list.forEach(function (b) {
      if (b.kind !== 'payment') { scsPjDropPay_(b.id); return; }       // বিল (কালেকশন নয়) হলে Collection এ থাকে না
      var p = projs[b.pid] || (projs[b.pid] = scsPjRecord_('projects', b.pid));
      scsPjPushPay_(b, p, sh, rows);
    });
  } catch (e) {
    Logger.log('collection sync: ' + e);
    try { PropertiesService.getScriptProperties().setProperty('SCS_PJ_COLERR', new Date().toISOString().slice(0, 16) + ' · ' + String(e && e.message || e).slice(0, 250)); } catch (e2) {}
  }
}
/** v25: অবস্থা — প্রজেক্টে কয়টা কালেকশন, Collection অ্যাপে তার কয়টা পৌঁছেছে, শেষ সমস্যা */
function scsPjColStatus() {
  var recs = rec_(), n = recs.getLastRow(), pays = 0, out = { payments: 0, inCollection: 0, auto: scsPjAutoOn_(), err: PropertiesService.getScriptProperties().getProperty('SCS_PJ_COLERR') || '' };
  if (n >= 2) recs.getRange(2, 1, n - 1, 3).getValues().forEach(function (v) { if (v[0] !== 'bills') return; var o = safeJ_(String(v[2])); if (o && o.kind === 'payment') pays++; });
  out.payments = pays;
  try { out.inCollection = scsColRows_(scsColBills_()).filter(function (r) { return /^projects:/.test(String(r[17] || '')); }).length; }
  catch (e) { out.readErr = String(e && e.message || e).slice(0, 250); }
  return out;
}
var __scsPjSave = saveRecord;
saveRecord = function (coll, json) {
  var r = __scsPjSave.apply(this, arguments);
  scsPjAfterSave_(coll, [JSON.parse(json)]);
  return r;
};
var __scsPjSaveMany = saveRecords;
saveRecords = function (coll, jsonList) {
  var r = __scsPjSaveMany.apply(this, arguments);
  scsPjAfterSave_(coll, JSON.parse(jsonList));
  return r;
};
var __scsPjDel = deleteRecords;
deleteRecords = function (listJson) {
  var own = JSON.parse(listJson || '[]').filter(function (x) { return x && x.c === 'bills' && x.id; });   // শুধু সরাসরি ডিলিট করা কালেকশন
  // v26: প্রজেক্টে ডিলিট করলেও Collection এ যা গেছে তা থাকে (ডিলিট শুধু Collection থেকে)
  return __scsPjDel.apply(this, arguments);
};

/** Collection অ্যাপের ব্যাংক অ্যাকাউন্টের নাম (কালেকশন ফর্মের "কোন অ্যাকাউন্টে জমা") */
function scsColAccounts() {
  try {
    var sh = SpreadsheetApp.openById('scs-collection').getSheetByName('Settings'); if (!sh) return [];
    var v = sh.getDataRange().getValues();
    for (var i = 1; i < v.length; i++) if (String(v[i][0]) === 'accounts') {
      return (JSON.parse(String(v[i][1]) || '[]') || []).filter(function (a) { return a && a.name && !a.off; }).map(function (a) { return a.name; });
    }
  } catch (e) {}
  return [];
}

/**
 * প্রথমবার: প্রজেক্টের সব কালেকশন Collection অ্যাপে আনা (Admin)।
 * আগে হাতে দেওয়া একই তারিখ + একই টাকা + একই নামের এন্ট্রি থাকলে নতুন বসায় না — সেটার সাথে যুক্ত করে (ব্যাংক/চেকের তথ্য থাকে)।
 */
function scsSyncAllCollections(pin) {
  if (!SCS_GAS.isAdmin()) throw new Error('Admin only / শুধু Admin');
  // v20: ভুল করে চাপ লেগে যেন না যায় — অ্যাপের অ্যাডমিন পিন লাগে
  if (!SCS_GAS.isAdminPin(String(pin == null ? '' : pin))) throw new Error('ভুল অ্যাডমিন পিন — কিছু পাঠানো হয়নি। / Wrong admin PIN — nothing was sent.');
  /* v26: অন্য অ্যাপে সরাসরি লেখা নয় — নিজের "SCS_Collection_Queue" শিটে সব কালেকশনের তালিকা রাখা হয়;
     Collection অ্যাপ খুললেই সেখান থেকে নিজে আনে (একবার এলে আর যায় না) */
  return lock_(function () {
    var recs = rec_(), n = recs.getLastRow(), ids = [];
    if (n >= 2) recs.getRange(2, 1, n - 1, 3).getValues().forEach(function (v) { if (v[0] !== 'bills') return; var o = safeJ_(String(v[2])); if (o && o.kind === 'payment' && o.id) ids.push(String(o.id)); });
    var ss = SpreadsheetApp.getActiveSpreadsheet(), q = ss.getSheetByName('SCS_Collection_Queue');
    if (!q) { q = ss.insertSheet('SCS_Collection_Queue'); q.getRange(1, 1, 1, 2).setValues([['Payment ID', 'Queued At']]); }
    var have = {}, last = q.getLastRow();
    if (last >= 2) q.getRange(2, 1, last - 1, 1).getValues().forEach(function (r) { have[String(r[0])] = 1; });
    var now = new Date().toISOString(), add = ids.filter(function (id) { return !have[id]; }).map(function (id) { return [id, now]; });
    if (add.length) q.getRange(last + 1, 1, add.length, 2).setNumberFormat('@').setValues(add);
    return { payments: ids.length, queued: add.length, already: ids.length - add.length, pull: true };
  });
}
function scsSyncAllCollectionsOld_(pin) {
  return lock_(function () {
    var recs = rec_(), n = recs.getLastRow(), projs = {}, pays = [];
    if (n >= 2) recs.getRange(2, 1, n - 1, 3).getValues().forEach(function (v) {
      var o = safeJ_(String(v[2])); if (!o) return;
      if (v[0] === 'projects') projs[o.id] = o; else if (v[0] === 'bills' && o.kind === 'payment') pays.push(o);
    });
    var sh = scsColBills_(), rows = scsColRows_(sh), linked = 0, added = 0, already = 0;
    var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]+/g, ''); };
    var dstr = function (d) { return d instanceof Date ? Utilities.formatDate(d, 'Asia/Dhaka', 'yyyy-MM-dd') : String(d || '').slice(0, 10); };
    pays.forEach(function (b) {
      var src = 'projects:' + b.id, p = projs[b.pid];
      if (rows.some(function (r) { return String(r[17]) === src; })) { already++; scsPjPushPay_(b, p, sh, rows); return; }
      var net = scsPjNet_(b), nm = norm(p && p.name), hit = -1;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i]; if (String(r[17] || '')) continue;
        if (dstr(r[3]) !== String(b.date) || Math.abs((Number(r[6]) || 0) - net) > 1) continue;
        var c = norm(r[4]); if (nm && c && (c.indexOf(nm) >= 0 || nm.indexOf(c) >= 0)) { hit = i; break; }
      }
      if (hit >= 0) {   // আগের হাতে দেওয়া এন্ট্রির সাথে যুক্ত — তার তথ্য থাকে, শুধু লিংক আর ধরন বসে
        sh.getRange(hit + 2, 18, 1, 2).setNumberFormat('@').setValues([[src, p && p.type === 'onetime' ? 'onetime' : 'major']]);
        rows[hit][17] = src; linked++;
      } else { scsPjPushPay_(b, p, sh, rows); added++; }
    });
    var unlinked = rows.filter(function (r) { return String(r[0] || '').trim() && !String(r[17] || ''); }).length;
    return { payments: pays.length, linked: linked, added: added, already: already, unlinkedInCollection: unlinked };
  });
}

/* =====================================================================
 *  Admin > SCS Collection: প্রজেক্টের কালেকশন নিজে থেকে Collection অ্যাপে যাবে কি না (ডিফল্ট চালু)
 * ===================================================================== */
function scsPjAutoOn_() { return PropertiesService.getScriptProperties().getProperty('SCS_PJ_AUTOCOL') !== '0'; }
function scsPjAutoColGet() { return { on: scsPjAutoOn_() }; }
function scsPjAutoColSet(on) {
  if (!SCS_GAS.isAdmin()) throw new Error('Admin only / শুধু Admin');
  PropertiesService.getScriptProperties().setProperty('SCS_PJ_AUTOCOL', on ? '1' : '0');
  return { on: !!on };
}

/* =====================================================================
 *  v71: Bill & Measurement — হেডার ডিজাইনার আর PDF ফাইল (Submit Workorder এর মতো)
 *  PDF বদলানো / মোছায় পিন লাগে না (অ্যাপের অ্যাক্সেস যার আছে সে পারে)
 * ===================================================================== */
function scsBlSheet_(name, headers) {
  var ss = SCSBILL.int.getHome_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); }
  return sh;
}
function scsCleanHdr_(x) {
  if (!x) return null;
  try { x = JSON.parse(x); } catch (e) { return null; }
  var items = (x.items || []).slice(0, 40).map(function (f) {
    return { k: String(f.k || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 20) || ('x' + Math.random().toString(36).slice(2, 6)), l: String(f.l || '').slice(0, 80), v: String(f.v || '').slice(0, 300), s: /^(l|r|f)$/.test(f.s) ? f.s : 'f', b: f.b ? 1 : 0, on: f.on === 0 ? 0 : 1 };
  });
  return items.length ? { items: items } : null;
}
function scsBlSavedCfg_() { var s = SCSBILL.int.readSettings_(); try { return s.app_config ? JSON.parse(String(s.app_config)) : {}; } catch (e) { return {}; } }
SCSBILL.api.saveHeaderLayout = function (kind, json) {
  SCSBILL.int.ensureDb_();
  kind = kind === 'meas' ? 'meas' : 'bill';
  return lock_(function () {
    var saved = scsBlSavedCfg_(), all = saved.hdrLayout || {};
    all[kind] = scsCleanHdr_(json);
    saved.hdrLayout = all;
    SCSBILL.int.writeSetting_('app_config', JSON.stringify(saved));
    return SCSBILL.int.readConfig_();
  });
};
/* সেটিংস সেভ করলে হেডার ডিজাইন যেন মুছে না যায় */
var __scsBlSaveCfg = SCSBILL.api.saveConfig;
SCSBILL.api.saveConfig = function () {
  var keep = scsBlSavedCfg_().hdrLayout;
  var out = __scsBlSaveCfg.apply(this, arguments);
  if (keep) {
    var saved = scsBlSavedCfg_(); saved.hdrLayout = keep;
    SCSBILL.int.writeSetting_('app_config', JSON.stringify(saved));
    if (out && typeof out === 'object') out.hdrLayout = keep;
  }
  return out;
};
var WS_PDF_SH = 'PDF_Files', WS_PDF_HEAD = ['ID', 'Name', 'Folder', 'Size', 'Path', 'UploadedAt', 'By', 'ByUid'];
function scsPdfSheet_() { return scsBlSheet_(WS_PDF_SH, WS_PDF_HEAD); }
function scsPdfText_(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').replace(/^[=+\s]+/, '').trim().slice(0, n); }
function scsPdfRows_() {
  var sh = scsPdfSheet_(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, WS_PDF_HEAD.length).getValues().map(function (r, i) {
    return { row: i + 2, id: String(r[0]), name: String(r[1]), folder: String(r[2]), size: Number(r[3]) || 0, path: String(r[4]), at: r[5] instanceof Date ? r[5].toISOString() : String(r[5]), by: String(r[6]), uid: String(r[7]) };
  }).filter(function (x) { return x.id; });
}
var WS_PDF_FSH = 'PDF_Folders', WS_PDF_FHEAD = ['Name', 'CreatedAt', 'By', 'ByUid'];
function scsPdfFolderSheet_() { return scsBlSheet_(WS_PDF_FSH, WS_PDF_FHEAD); }
function scsPdfFolderRows_() {
  var sh = scsPdfFolderSheet_(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, WS_PDF_FHEAD.length).getValues().map(function (r, i) { return { row: i + 2, name: String(r[0]), uid: String(r[3]) }; }).filter(function (x) { return x.name; });
}
function scsPdfList() {
  var files = scsPdfRows_().sort(function (a, b) { return a.at < b.at ? 1 : -1; }).map(function (x) { return { id: x.id, name: x.name, folder: x.folder, size: x.size, path: x.path, at: x.at, by: x.by }; });
  return { files: files, folders: scsPdfFolderRows_().map(function (x) { return x.name; }) };
}
function scsPdfFolderFind_(name) {
  var k = String(name).toLowerCase(), hit = '';
  scsPdfFolderRows_().forEach(function (x) { if (x.name.toLowerCase() === k) hit = x.name; });
  if (!hit) scsPdfRows_().forEach(function (x) { if (x.folder.toLowerCase() === k) hit = x.folder; });
  return hit;
}
function scsPdfFolderAdd(name) {
  name = scsPdfText_(name, 80);
  if (!name) throw new Error('ফোল্ডারের নাম দিন। / Enter a folder name.');
  return lock_(function () {
    var had = scsPdfFolderFind_(name);
    if (had) return { ok: true, name: had };
    var u = SCS_GAS.user() || {};
    scsPdfFolderSheet_().appendRow([name, new Date().toISOString(), u.name || u.email || '', u.id || '']);
    return { ok: true, name: name };
  });
}
/* ফোল্ডার বদলানো / মোছা: যিনি বানিয়েছেন (বা ভেতরের সব ফাইল যাঁর), অথবা অ্যাডমিন */
function scsPdfFolderMine_(name, pin) {
  var rows = scsPdfFolderRows_().filter(function (x) { return x.name === name; });
  var files = scsPdfRows_().filter(function (x) { return x.folder === name; });
  if (!rows.length && !files.length) throw new Error('Folder not found. Please refresh.');
  var uid = String((SCS_GAS.user() || {}).id || '');
  var mine = !!uid && rows.every(function (x) { return x.uid === uid; }) && files.every(function (x) { return x.uid === uid; });
  return { rows: rows, files: files };
}
function scsPdfFolderRename(name, to, pin) {
  to = scsPdfText_(to, 80);
  if (!to) throw new Error('ফোল্ডারের নাম দিন। / Enter a folder name.');
  return lock_(function () {
    var x = scsPdfFolderMine_(String(name), pin), other = scsPdfFolderFind_(to);
    if (other && other !== String(name)) throw new Error('এই নামে ফোল্ডার আগে থেকেই আছে। / A folder with this name already exists.');
    x.rows.forEach(function (r) { scsPdfFolderSheet_().getRange(r.row, 1).setValue(to); });
    x.files.forEach(function (r) { scsPdfSheet_().getRange(r.row, 3).setValue(to); });
    return { ok: true, name: to };
  });
}
function scsPdfFolderRemove(name, pin) {
  return lock_(function () {
    var x = scsPdfFolderMine_(String(name), pin);
    x.files.forEach(function (r) { scsPdfSheet_().getRange(r.row, 3).setValue(''); });
    x.rows.map(function (r) { return r.row; }).sort(function (a, b) { return b - a; }).forEach(function (r) { scsPdfFolderSheet_().deleteRow(r); });
    return { ok: true };
  });
}
function scsPdfAdd(m) {
  m = m || {};
  var path = String(m.path || '');
  if (!/^projects\/pdf\/[a-z0-9-]+\.pdf$/.test(path)) throw new Error('Bad file path');
  var name = scsPdfText_(m.name, 200) || 'file.pdf', u = SCS_GAS.user() || {};
  var id = 'pdf_' + path.slice('projects/pdf/'.length, -4);
  return lock_(function () {
    scsPdfSheet_().appendRow([id, name, scsPdfText_(m.folder, 80), Number(m.size) || 0, path, new Date().toISOString(), u.name || u.email || '', u.id || '']);
    return { ok: true, id: id };
  });
}
function scsPdfMine_(id, pin) {
  var x = scsPdfRows_().filter(function (r) { return r.id === String(id); })[0];
  if (!x) throw new Error('File not found. Please refresh.');
  var u = SCS_GAS.user() || {};
  return x;
}
function scsPdfEdit(id, name, folder, pin) {
  return lock_(function () {
    var x = scsPdfMine_(id, pin);
    scsPdfSheet_().getRange(x.row, 2, 1, 2).setValues([[scsPdfText_(name, 200) || x.name, scsPdfText_(folder, 80)]]);
    return { ok: true };
  });
}
function scsPdfRemove(id, pin) {
  return lock_(function () {
    var x = scsPdfMine_(id, pin);
    scsPdfSheet_().deleteRow(x.row);
    return { ok: true, path: x.path };
  });
}

['scsPdfList', 'scsPdfFolderAdd', 'scsPdfFolderRename', 'scsPdfFolderRemove', 'scsPdfAdd', 'scsPdfEdit', 'scsPdfRemove'].forEach(function (n) { SCSBILL.api[n] = { scsPdfList: scsPdfList, scsPdfFolderAdd: scsPdfFolderAdd, scsPdfFolderRename: scsPdfFolderRename, scsPdfFolderRemove: scsPdfFolderRemove, scsPdfAdd: scsPdfAdd, scsPdfEdit: scsPdfEdit, scsPdfRemove: scsPdfRemove }[n]; });
