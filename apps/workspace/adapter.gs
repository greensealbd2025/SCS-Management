/* =====================================================================
 *  SCS Workspeace — সার্ভার অ্যাডাপ্টার
 *  - লগইন পিন নেই: SCS অ্যাকাউন্ট দিয়ে ঢোকা ("scs-account" -> user)
 *  - অ্যাডমিন পিন = Admin Console এর পিন + অ্যাপে Admin অ্যাক্সেস
 *  - ইউজার পিন (অ্যাপের ভেতরের) আগের মতোই কাজ করে
 * ===================================================================== */
var __scsPinRole = pinRole_;
pinRole_ = function (pin) {
  pin = String(pin == null ? '' : pin);
  if (SCS_GAS.isAdminPin(pin)) return 'admin';
  if (pin === 'scs-account' || pin === '') return 'user';   // v80: পিন ছাড়া ডাক (ডিলিট ইত্যাদি) — SCS অ্যাকাউন্টই যথেষ্ট, PIN required আর আসে না
  var r = __scsPinRole.apply(this, arguments);
  return r === 'admin' ? '' : r;                 // অ্যাপের পুরনো অ্যাডমিন পিন আর চলে না
};
var __scsChangePin = changePin;
changePin = function (kind) {
  if (kind === 'admin') throw new Error('Change the admin PIN in SCS Management → Admin Console → Apps & admin PINs. / অ্যাডমিন পিন Admin Console থেকে বদলান।');
  return __scsChangePin.apply(this, arguments);
};
/* =====================================================================
 *  প্রতিটা ডকুমেন্টের টাইটেল (v18)
 *  - আলাদা "Titles" শিট: ID · Title · Snip (লেখার শুরু) · UpdatedAt · By — আগের ডাটায় কোনো বদল নেই
 *  - তালিকায় টাইটেল দেখায়; টাইটেল না থাকলে ডকুমেন্টের ভেতরের লেখার শুরুটা
 * ===================================================================== */
var WS_TITLE_SH = 'Titles', WS_TITLE_HEAD = ['ID', 'Title', 'Snip', 'UpdatedAt', 'By'];
function scsWsTitleSheet_() { return ensureSheet_(getHome_(), WS_TITLE_SH, WS_TITLE_HEAD); }
function scsWsTitleMap_() {
  var sh = scsWsTitleSheet_(), n = sh.getLastRow(), m = {};
  if (n >= 2) sh.getRange(2, 1, n - 1, 3).getValues().forEach(function (r, i) { if (r[0] !== '') m[String(r[0])] = { title: String(r[1] || ''), snip: String(r[2] || ''), row: i + 2 }; });
  return m;
}
function scsWsTitlePut_(id, patch) {
  var sh = scsWsTitleSheet_(), m = scsWsTitleMap_(), cur = m[id], u = SCS_GAS.user() || {};
  var title = patch.title !== undefined ? patch.title : (cur ? cur.title : ''), snip = patch.snip !== undefined ? patch.snip : (cur ? cur.snip : '');
  var row = [id, title, snip, new Date().toISOString(), u.name || ''];
  if (cur) sh.getRange(cur.row, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
}
/** ডকুমেন্টের ভেতরের প্রথম লেখা (হেডার বাদে) — টাইটেল না থাকলে এটাই দেখায় */
function scsWsSnip_(docJson) {
  try {
    var d = typeof docJson === 'string' ? JSON.parse(docJson) : docJson, out = '';
    (d && d.els || []).some(function (e) {
      if (!e) return false;
      if (e.type === 'text') out = stripTags_(e.html || '');
      else if (e.type === 'table' && e.t && e.t.rows) e.t.rows.some(function (r) { (r.cells || []).forEach(function (c) { if (c && c.t != null && String(c.t).charAt(0) !== '=') out += ' ' + stripTags_(c.t); }); return out.length > 60; });
      out = String(out || '').replace(/\s+/g, ' ').trim();
      return out.length > 3;
    });
    return out.slice(0, 160);
  } catch (e) { return ''; }
}
var __scsWsSave = saveQuotation;
saveQuotation = function (payload) {
  var r = __scsWsSave.apply(this, arguments);
  try {
    var id = String((r && r.id) || (payload && payload.id) || '');
    if (id) { var sn = scsWsSnip_(payload && payload.doc); if (sn) scsWsTitlePut_(id, { snip: sn }); }
  } catch (e) {}
  return r;
};
var __scsWsList = listQuotations;
listQuotations = function () {
  var out = __scsWsList.apply(this, arguments);
  try {
    var m = scsWsTitleMap_(), fill = 0;
    (out || []).forEach(function (o) {
      var t = m[o.id]; o.title = t ? t.title : ''; o.snip = t ? t.snip : '';
      // পুরনো ডকুমেন্ট: লেখার শুরুটা একবার বের করে রাখা (প্রতিবারে সর্বোচ্চ ২৫টা, যাতে তালিকা ধীর না হয়)
      if (!o.snip && fill < 25) {
        fill++;
        try { var g = getQuotation_(o.id), sn = scsWsSnip_(g && (g.doc || g.json || g.data)); if (sn) { o.snip = sn; scsWsTitlePut_(o.id, { snip: sn }); } else scsWsTitlePut_(o.id, { snip: ' ' }); } catch (e2) {}
      }
    });
  } catch (e) {}
  return out;
};
/** টাইটেল লেখা / বদলানো (ফাঁকা দিলে মুছে যায়) */
function scsWsSetTitle(id, title) {
  id = String(id || ''); if (!id) throw new Error('No document');
  title = String(title == null ? '' : title).replace(/\s+/g, ' ').trim().slice(0, 200);
  return withLock_(function () { scsWsTitlePut_(id, { title: title }); return { ok: true, id: id, title: title }; });
}

/* v41: অ্যাপ খোলার সময় ডকুমেন্টের পুরো ডাটা (Q_Data) পড়া হয় না — ডকুমেন্ট খুললে / সেভ করলে তখন পড়ে */
var __scsEnsureSheet = ensureSheet_;
ensureSheet_ = function (ss, name, headers) {
  if (name === Q.SH_DATA) { var sh = ss.getSheetByName(name); if (sh) return sh; }
  return __scsEnsureSheet.apply(this, arguments);
};

/* =====================================================================
 *  PDF ফাইলের তালিকা (v41)
 *  - আসল ফাইল Storage এ (scs-files/workspace/pdf/…); "PDF_Files" শিটে শুধু নাম, ফোল্ডার, সাইজ, কে, কবে
 *  - বদলানো / মোছা: যিনি আপলোড করেছেন তিনি, অথবা অ্যাডমিন
 * ===================================================================== */
var WS_PDF_SH = 'PDF_Files', WS_PDF_HEAD = ['ID', 'Name', 'Folder', 'Size', 'Path', 'UploadedAt', 'By', 'ByUid'];
function scsPdfSheet_() { return ensureSheet_(getHome_(), WS_PDF_SH, WS_PDF_HEAD); }
function scsPdfText_(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').replace(/^[=+\s]+/, '').trim().slice(0, n); }
function scsPdfRows_() {
  var sh = scsPdfSheet_(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, WS_PDF_HEAD.length).getValues().map(function (r, i) {
    return { row: i + 2, id: String(r[0]), name: String(r[1]), folder: String(r[2]), size: Number(r[3]) || 0, path: String(r[4]), at: r[5] instanceof Date ? r[5].toISOString() : String(r[5]), by: String(r[6]), uid: String(r[7]) };
  }).filter(function (x) { return x.id; });
}
var WS_PDF_FSH = 'PDF_Folders', WS_PDF_FHEAD = ['Name', 'CreatedAt', 'By', 'ByUid'];
function scsPdfFolderSheet_() { return ensureSheet_(getHome_(), WS_PDF_FSH, WS_PDF_FHEAD); }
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
  return withLock_(function () {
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
  return withLock_(function () {
    var x = scsPdfFolderMine_(String(name), pin), other = scsPdfFolderFind_(to);
    if (other && other !== String(name)) throw new Error('এই নামে ফোল্ডার আগে থেকেই আছে। / A folder with this name already exists.');
    x.rows.forEach(function (r) { scsPdfFolderSheet_().getRange(r.row, 1).setValue(to); });
    x.files.forEach(function (r) { scsPdfSheet_().getRange(r.row, 3).setValue(to); });
    return { ok: true, name: to };
  });
}
function scsPdfFolderRemove(name, pin) {
  return withLock_(function () {
    var x = scsPdfFolderMine_(String(name), pin);
    x.files.forEach(function (r) { scsPdfSheet_().getRange(r.row, 3).setValue(''); });
    x.rows.map(function (r) { return r.row; }).sort(function (a, b) { return b - a; }).forEach(function (r) { scsPdfFolderSheet_().deleteRow(r); });
    return { ok: true };
  });
}
function scsPdfAdd(m) {
  m = m || {};
  var path = String(m.path || '');
  if (!/^workspace\/pdf\/[a-z0-9-]+\.pdf$/.test(path)) throw new Error('Bad file path');
  var name = scsPdfText_(m.name, 200) || 'file.pdf', u = SCS_GAS.user() || {};
  var id = 'pdf_' + path.slice(14, -4);
  return withLock_(function () {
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
  return withLock_(function () {
    var x = scsPdfMine_(id, pin);
    scsPdfSheet_().getRange(x.row, 2, 1, 2).setValues([[scsPdfText_(name, 200) || x.name, scsPdfText_(folder, 80)]]);
    return { ok: true };
  });
}
function scsPdfRemove(id, pin) {
  return withLock_(function () {
    var x = scsPdfMine_(id, pin);
    scsPdfSheet_().deleteRow(x.row);
    return { ok: true, path: x.path };
  });
}


/* =====================================================================
 *  v99: PDF ফাইল মূল ফোল্ডার মেনুতে — ডকুমেন্টের মতোই ফোল্ডার / সাব-ফোল্ডারে থাকে
 *  - PDF_Files শিটের "Folder" ঘরে লোকেশন: "COMPANY" বা "COMPANY||সাব / ফোল্ডার" (আগের ফ্ল্যাট ফোল্ডারের নাম = COMPANY ধরা হয়)
 *  - listQuotations এ PDF সারি (kind:'pdf') যায়, তাই ফোল্ডার সরানো / নাম বদল / ডিলিট ডকুমেন্টের সাথে PDF ও ধরে
 * ===================================================================== */
function scsPdfLoc_(folder) {
  var s = String(folder == null ? '' : folder), i = s.indexOf('||');
  return i < 0 ? { co: up_(s), pj: '' } : { co: up_(s.slice(0, i)), pj: wsPath_(s.slice(i + 2)) };
}
function scsPdfCell_(co, pj) {
  co = up_(co); pj = wsPath_(pj || '');
  return String(pj ? co + '||' + pj : co).replace(/^[=+\s]+/, '').slice(0, 400);
}
function scsPdfDocRows_(pin) {
  var acc = wsFilter_(pin), out = [];
  scsPdfRows_().forEach(function (x) {
    var loc = scsPdfLoc_(x.folder);
    if (acc && loc.co && acc[loc.co] === 0) return;
    var at = String(x.at || '');
    out.push({
      id: x.id, no: 'PDF', year: '', seq: 1000000000, date: at.slice(0, 10), company: loc.co, contact: '', project: loc.pj,
      total: 0, status: 'Saved', pages: 1, createdAt: at, updatedAt: at, driveUrl: '', createdBy: x.by, subject: x.name,
      attn: '', terms: '', indexed: true, mark: '', markAt: '', seenAt: '',
      kind: 'pdf', title: x.name, snip: '', size: x.size, path: x.path, by: x.by
    });
  });
  return out;
}
var __scsPdfListFn = listQuotations;
listQuotations = function () {
  var out = __scsPdfListFn.apply(this, arguments) || [];
  try { out = out.concat(scsPdfDocRows_(arguments[0])); } catch (e) {}
  return out;
};
/** নতুন PDF: m = { name, company, project, size, path } (পুরনো m.folder ও চলে) */
scsPdfAdd = function (m) {
  m = m || {};
  var path = String(m.path || '');
  if (!/^[a-z0-9-]+\/pdf\/[a-z0-9-]+\.pdf$/.test(path)) throw new Error('Bad file path');
  var name = scsPdfText_(m.name, 200) || 'file.pdf', u = SCS_GAS.user() || {};
  var id = 'pdf_' + path.replace(/^.*\//, '').replace(/\.pdf$/, '');
  var cell = (m.company !== undefined || m.project !== undefined) ? scsPdfCell_(m.company, m.project) : scsPdfText_(m.folder, 400);
  return withLock_(function () {
    scsPdfSheet_().appendRow([id, name, cell, Number(m.size) || 0, path, new Date().toISOString(), u.name || u.email || '', u.id || '']);
    bumpChange_('all', '');
    return { ok: true, id: id };
  });
};
function scsPdfRename(id, name) {
  var nm = scsPdfText_(name, 200);
  if (!nm) throw new Error('টাইটেল দিন। / Enter a title.');
  return withLock_(function () {
    var x = scsPdfMine_(id, '');
    scsPdfSheet_().getRange(x.row, 2).setValue(nm);
    bumpChange_('all', '');
    return { ok: true };
  });
}
/** PDF ফাইল বদলানো (সম্পাদনা করা নতুন PDF দিয়ে) — আইডি, ফোল্ডার, নাম একই থাকে; পুরনো ফাইল নিরাপত্তার জন্য Storage-এ থেকে যায় */
function scsPdfReplace(id, path, size) {
  path = String(path || '');
  if (!new RegExp('^' + SCSX_SELF + '\\/pdf\\/[a-z0-9-]+\\.pdf$').test(path)) throw new Error('Bad file path');
  return withLock_(function () {
    var x = scsPdfMine_(id, ''), sh = scsPdfSheet_();
    sh.getRange(x.row, 4).setValue(Number(size) || 0);
    sh.getRange(x.row, 5).setNumberFormat('@').setValue(path);
    bumpChange_('all', '');
    return { ok: true };
  });
}
function scsPdfMoveIds_(ids, company, project) {
  var co = up_(company); if (!co) throw new Error('Folder required.');
  var want = {}; ids.forEach(function (i) { want[String(i)] = 1; });
  var cell = scsPdfCell_(co, project);
  return withLock_(function () {
    var sh = scsPdfSheet_(), n = 0;
    scsPdfRows_().forEach(function (x) { if (want[x.id]) { sh.getRange(x.row, 3).setNumberFormat('@').setValue(cell); n++; } });
    if (n) bumpChange_('all', '');
    return n;
  });
}
var __scsPdfMvMany = moveQuotations;
moveQuotations = function (idsJson, company, project, pin) {
  var ids = []; try { ids = JSON.parse(String(idsJson || '[]')); } catch (e) {}
  var pdf = [], rest = [];
  (ids || []).forEach(function (id) { (/^pdf_/.test(String(id)) ? pdf : rest).push(id); });
  if (!pdf.length) return __scsPdfMvMany.apply(this, arguments);
  var n = scsPdfMoveIds_(pdf, company, up_(project));
  if (rest.length) n += Number(__scsPdfMvMany.call(this, JSON.stringify(rest), company, project, pin)) || 0;
  return n;
};
var __scsPdfMvOne = moveQuotation;
moveQuotation = function (id, company, project, pin) {
  if (/^pdf_/.test(String(id || ''))) { scsPdfMoveIds_([id], company, wsPath_(project)); return true; }
  return __scsPdfMvOne.apply(this, arguments);
};
var __scsPdfDel = deleteQuotation;
deleteQuotation = function (id, pin) {
  if (/^pdf_/.test(String(id || ''))) { scsPdfRemove(id, pin); bumpChange_(String(id), ''); return true; }
  return __scsPdfDel.apply(this, arguments);
};
function scsPdfRenamePath_(company, oldP, newP) {
  var c = up_(company), o = up_(wsPath_(oldP)), nw = wsPath_(newP);
  if (!c || !o || !nw) return 0;
  return withLock_(function () {
    var sh = scsPdfSheet_(), ch = 0;
    scsPdfRows_().forEach(function (x) {
      var loc = scsPdfLoc_(x.folder); if (loc.co !== c) return;
      var p = up_(loc.pj), y = null;
      if (p === o) y = nw; else if (p.indexOf(o + ' / ') === 0) y = nw + loc.pj.slice(o.length);
      if (y === null) return;
      sh.getRange(x.row, 3).setNumberFormat('@').setValue(scsPdfCell_(c, y)); ch++;
    });
    if (ch) bumpChange_('all', '');
    return ch;
  });
}
function scsPdfRenameCo_(oldName, newName) {
  var o = up_(oldName), n = up_(newName); if (!o || !n) return 0;
  return withLock_(function () {
    var sh = scsPdfSheet_(), ch = 0;
    scsPdfRows_().forEach(function (x) {
      var loc = scsPdfLoc_(x.folder); if (loc.co !== o) return;
      sh.getRange(x.row, 3).setNumberFormat('@').setValue(scsPdfCell_(n, loc.pj)); ch++;
    });
    if (ch) bumpChange_('all', '');
    return ch;
  });
}
var __scsPdfRenP = renameProject;
renameProject = function (company, oldP, newP, pin) {
  var r = __scsPdfRenP.apply(this, arguments);
  try { scsPdfRenamePath_(company, oldP, newP); } catch (e) {}
  return r;
};
var __scsPdfRenC = renameCompany;
renameCompany = function (oldName, newName, pin) {
  var r = __scsPdfRenC.apply(this, arguments);
  try { scsPdfRenameCo_(oldName, newName); } catch (e) {}
  return r;
};

/* =====================================================================
 *  v102: Workspace ⇄ Submit Workorder — ডকুমেন্ট / PDF / ফোল্ডার এক অ্যাপ থেকে আরেক অ্যাপে সরানো
 *  - দুই অ্যাপের ডাটা আলাদা শিটে; এখানে অন্য অ্যাপের শিটে (gas_links অনুযায়ী) লিখে নিজের থেকে মুছে ফেলা হয়
 *  - নম্বর: নিজের নম্বর বাদ, অন্য অ্যাপের নিয়মে (SCSW… / SCSWO No:…) তার পরের ফাঁকা সিরিয়াল; ডকুমেন্টের ভিতরের পুরনো নম্বরও বদলে যায়
 *  - PDF: ফাইল ক্লায়েন্ট অন্য অ্যাপের Storage ফোল্ডারে কপি করে, এখানে শুধু তালিকার সারি সরে
 * ===================================================================== */
var SCSX_SELF = 'workspace', SCSX_OTHER = 'submit-workorder';
var SCSX_NORE = { 'workspace': /^[A-Za-z0-9]+?(\d{4})(\d{2})-(\d+)$/, 'submit-workorder': /^[A-Za-z0-9]+ No:(\d{4})-(\d{2})-(\d+)$/ };
var SCSX_PFX = { 'workspace': 'SCSW', 'submit-workorder': 'SCSWO' };
function scsXNo_(app, prefix, year, seq, mo) {
  var s = String(seq); while (s.length < 2) s = '0' + s;
  mo = ('0' + mo).slice(-2);
  return app === 'submit-workorder' ? prefix + ' No:' + year + '-' + mo + '-' + s : prefix + year + mo + '-' + s;
}
function scsXSheet_(ss, name, head) {
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); }
  return sh;
}
function scsXSettings_(sh) {
  var o = {}, last = sh.getLastRow();
  if (last >= 2) sh.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) { if (r[0] !== '') o[String(r[0])] = r[1]; });
  return o;
}
function scsXBig_(o, key) { var s = String(o[key] || ''), n = Number(o[key + '#n'] || 0); for (var i = 1; i < n; i++) s += String(o[key + '#' + i] || ''); return s; }
function scsXPut_(sh, key, value) {
  var last = sh.getLastRow(), row = 0;
  if (last >= 2) { var keys = sh.getRange(2, 1, last - 1, 1).getValues(); for (var i = 0; i < keys.length; i++) if (String(keys[i][0]) === String(key)) { row = i + 2; break; } }
  if (!row) row = last + 1;
  sh.getRange(row, 1, 1, 3).setNumberFormat('@').setValues([[String(key), String(value), new Date().toISOString()]]);
}
function scsXPutBig_(sh, o, key, str) {
  var CH = 45000, parts = [];
  for (var p = 0; p < str.length; p += CH) parts.push(str.substr(p, CH));
  if (!parts.length) parts.push('');
  var oldN = Number(o[key + '#n'] || 0);
  scsXPut_(sh, key, parts[0]);
  for (var i = 1; i < parts.length; i++) scsXPut_(sh, key + '#' + i, parts[i]);
  for (var j = parts.length; j < oldN; j++) scsXPut_(sh, key + '#' + j, '');
  if (parts.length > 1 || oldN) scsXPut_(sh, key + '#n', String(parts.length));
}
function scsXRegistry_(o) { try { var raw = scsXBig_(o, 'registry'); var a = raw ? JSON.parse(raw) : []; return Array.isArray(a) ? a : []; } catch (e) { return []; } }

/** অন্য অ্যাপের ফোল্ডার তালিকা (রেজিস্ট্রি + ডকুমেন্টে থাকা ফোল্ডার) */
function scsXferTree() {
  var oss = SpreadsheetApp.openById('scs-' + SCSX_OTHER);
  var set = scsXSettings_(scsXSheet_(oss, Q.SH_SET, Q.SET_HEAD)), map = {};
  var add = function (co, pj) { co = wsSeg_(co); if (!co) return; var c = map[co] || (map[co] = { name: co, projects: [], seen: {} }); pj = wsPath_(pj); if (pj) { var segs = pj.split(' / '); for (var i = 1; i <= segs.length; i++) { var k = segs.slice(0, i).join(' / '); if (!c.seen[k]) { c.seen[k] = 1; c.projects.push(k); } } } };
  scsXRegistry_(set).forEach(function (c) { add(c.name, ''); (c.projects || []).forEach(function (p) { add(c.name, p); }); });
  var ix = scsXSheet_(oss, Q.SH_INDEX, Q.INDEX_HEAD), last = ix.getLastRow();
  if (last >= 2) ix.getRange(2, 6, last - 1, 3).getValues().forEach(function (r) { if (String(r[0]).trim()) add(r[0], r[2]); });
  return Object.keys(map).sort().map(function (k) { return { name: map[k].name, projects: map[k].projects.sort() }; });
}

/** payload = { list: [{ id, co, pj, path? }], reg: [{ co, pj }] } — ডকুমেন্ট ও PDF সরানো */
function scsXferMove(payloadJson, pin) {
  var p = JSON.parse(String(payloadJson || '{}')), list = p.list || [], regAdds = p.reg || [];
  if (!list.length && !regAdds.length) return { docs: 0, pdfs: 0 };
  var role = pinRole_(pin);
  return withLock_(function () {
    var ss = getHome_(), oss = SpreadsheetApp.openById('scs-' + SCSX_OTHER), now = new Date().toISOString();
    var ix = ensureSheet_(ss, Q.SH_INDEX, Q.INDEX_HEAD), dt = ensureSheet_(ss, Q.SH_DATA, Q.DATA_HEAD);
    var oix = scsXSheet_(oss, Q.SH_INDEX, Q.INDEX_HEAD), odt = scsXSheet_(oss, Q.SH_DATA, Q.DATA_HEAD), oset = scsXSheet_(oss, Q.SH_SET, Q.SET_HEAD);
    var ix_n = ix.getLastRow(), ixv = ix_n >= 2 ? ix.getRange(2, 1, ix_n - 1, Q.INDEX_HEAD.length).getValues() : [];
    var byId = {}; ixv.forEach(function (r, i) { byId[String(r[0])] = { row: i + 2, v: r }; });
    var docs = list.filter(function (x) { return !/^pdf_/.test(String(x.id)); }), pdfs = list.filter(function (x) { return /^pdf_/.test(String(x.id)); });
    // ১) যাচাই — কিছু বদলানোর আগে
    var bad = 0;
    docs.forEach(function (x) {
      var h = byId[String(x.id)]; if (!h) return;
      var st = String(h.v[9]);
      if (st === 'Final' && role !== 'admin') bad++;
      else if (st !== 'Import' && !role) bad++;
    });
    if (bad) throw new Error(bad + ' document(s) need the correct PIN (finalized ones need the Admin PIN). Nothing was moved.');
    var pdfRows = {}; scsPdfRows_().forEach(function (r) { pdfRows[r.id] = r; });
    pdfs.forEach(function (x) {
      if (!pdfRows[String(x.id)]) return;
      if (!new RegExp('^' + SCSX_OTHER + '\\/pdf\\/[a-z0-9-]+\\.pdf$').test(String(x.path || ''))) throw new Error('Bad file path');
    });
    // ২) অন্য অ্যাপের বর্তমান অবস্থা
    var olast = oix.getLastRow(), oidx = olast >= 2 ? oix.getRange(2, 1, olast - 1, 2).getValues() : [], oids = {}, used = {}, re = SCSX_NORE[SCSX_OTHER];
    oidx.forEach(function (r) { oids[String(r[0])] = 1; var m = String(r[1]).match(re); if (m) used[Number(m[3]) || 0] = true; });
    var oset_o = scsXSettings_(oset), ocfg = {};
    try { ocfg = oset_o.app_config ? JSON.parse(String(oset_o.app_config)) : {}; } catch (e) {}
    var onum = ocfg.numbering || {}, oprefix = String(onum.prefix || SCSX_PFX[SCSX_OTHER]).replace(/[^A-Za-z0-9]/g, '') || SCSX_PFX[SCSX_OTHER];
    var startSeq = Math.max(1, Number(onum.startSeq || 1)), ownRe = SCSX_NORE[SCSX_SELF];
    // ডেটা চাঙ্ক
    var dlast = dt.getLastRow(), dv = dlast >= 2 ? dt.getRange(2, 1, dlast - 1, 4).getValues() : [], chunks = {};
    dv.forEach(function (r, i) { var id = String(r[0]); if (id) (chunks[id] = chunks[id] || []).push({ n: Number(r[1]) || 0, d: String(r[2] || ''), row: i + 2 }); });
    var titles = null; try { titles = scsWsTitleSheet_(); } catch (e) {}
    var tv = titles && titles.getLastRow() >= 2 ? titles.getRange(2, 1, titles.getLastRow() - 1, 5).getValues() : [];
    var otitles = null; try { otitles = scsXSheet_(oss, WS_TITLE_SH, WS_TITLE_HEAD); } catch (e) {}
    // ৩) ডকুমেন্ট লেখা
    var newIdx = [], newData = [], delIx = [], delDt = [], delTitle = [], newTitle = [], n = 0, addReg = [];
    docs.forEach(function (x) {
      var h = byId[String(x.id)]; if (!h) return;
      var v = h.v.slice(), oldNo = String(v[1] || ''), id = String(v[0]);
      var parts = (chunks[id] || []).sort(function (a, b) { return a.n - b.n; }), json = parts.map(function (c) { return c.d; }).join('');
      var year = v[2], seq = v[3], no = '';
      if (oldNo) {
        var m0 = oldNo.match(ownRe), yy = m0 ? Number(m0[1]) : new Date().getFullYear(), mm = m0 ? Number(m0[2]) : (new Date().getMonth() + 1);
        seq = startSeq; while (used[seq]) seq++; used[seq] = true;
        year = yy; no = scsXNo_(SCSX_OTHER, oprefix, yy, seq, mm);
        if (json) json = json.split(oldNo).join(no);
      } else { year = ''; seq = ''; }
      var nid = id; if (oids[nid]) { nid = id + '-' + Math.random().toString(36).slice(2, 6); }
      oids[nid] = 1;
      if (json && nid !== id) { try { var dj = JSON.parse(json); dj.id = nid; json = JSON.stringify(dj); } catch (e) {} }
      var st = String(v[9]), co = wsSeg_(x.co), pj = wsPath_(x.pj);
      v[0] = nid; v[1] = no; v[2] = year; v[3] = seq; v[5] = co; v[7] = pj; v[12] = now;
      if (st !== 'Import') { v[19] = 'moved'; v[20] = now; v[21] = ''; }
      newIdx.push(v);
      var cs = []; for (var q = 0; q < json.length; q += Q.CHUNK) cs.push(json.substr(q, Q.CHUNK)); if (!cs.length) cs.push('{}');
      cs.forEach(function (c, k) { newData.push([nid, String(k), c, now]); });
      delIx.push(h.row); parts.forEach(function (c) { delDt.push(c.row); });
      tv.forEach(function (t, i) { if (String(t[0]) === id) { delTitle.push(i + 2); newTitle.push([nid, t[1], t[2], t[3], t[4]]); } });
      addReg.push({ co: co, pj: pj }); n++;
    });
    if (newIdx.length) {
      var r0 = oix.getLastRow() + 1;
      oix.getRange(r0, 1, newIdx.length, Q.INDEX_HEAD.length).setNumberFormat('@').setValues(newIdx);
      newIdx.forEach(function (v, i) { oix.getRange(r0 + i, 9).setNumberFormat('0.00').setValue(Number(v[8]) || 0); });
      var d0 = odt.getLastRow() + 1;
      odt.getRange(d0, 1, newData.length, 4).setNumberFormat('@').setValues(newData);
      if (newTitle.length && otitles) { var t0 = otitles.getLastRow() + 1; otitles.getRange(t0, 1, newTitle.length, 5).setNumberFormat('@').setValues(newTitle); }
    }
    // ৪) PDF সারি
    var pn = 0;
    if (pdfs.length) {
      var opdf = scsXSheet_(oss, WS_PDF_SH, WS_PDF_HEAD), delPdf = [], addPdf = [];
      pdfs.forEach(function (x) {
        var r = pdfRows[String(x.id)]; if (!r) return;
        var np = String(x.path), nid = 'pdf_' + np.slice((SCSX_OTHER + '/pdf/').length, -4), co = wsSeg_(x.co), pj = wsPath_(x.pj);
        addPdf.push([nid, r.name, scsPdfCell_(co, pj), r.size, np, r.at, r.by, r.uid || '']);
        delPdf.push(r.row); addReg.push({ co: co, pj: pj }); pn++;
      });
      if (addPdf.length) opdf.getRange(opdf.getLastRow() + 1, 1, addPdf.length, WS_PDF_HEAD.length).setNumberFormat('@').setValues(addPdf);
      delPdf.sort(function (a, b) { return b - a; }).forEach(function (r) { scsPdfSheet_().deleteRow(r); });
    }
    // ৫) অন্য অ্যাপের রেজিস্ট্রিতে ফোল্ডার
    regAdds.forEach(function (x) { addReg.push({ co: wsSeg_(x.co), pj: wsPath_(x.pj) }); });
    if (addReg.length) {
      var reg = scsXRegistry_(oset_o), byName = {};
      reg.forEach(function (c) { byName[c.name] = c; c.projects = c.projects || []; });
      addReg.forEach(function (x) {
        if (!x.co) return; var c = byName[x.co] || (byName[x.co] = { name: x.co, projects: [] }); if (reg.indexOf(c) < 0) reg.push(c);
        if (x.pj && c.projects.indexOf(x.pj) < 0) c.projects.push(x.pj);
      });
      scsXPutBig_(oset, oset_o, 'registry', JSON.stringify(reg));
    }
    // ৬) নিজের থেকে মুছে ফেলা (নিচ থেকে উপরে)
    delDt.sort(function (a, b) { return b - a; }).forEach(function (r) { dt.deleteRow(r); });
    delIx.sort(function (a, b) { return b - a; }).forEach(function (r) { ix.deleteRow(r); });
    if (titles) delTitle.sort(function (a, b) { return b - a; }).forEach(function (r) { titles.deleteRow(r); });
    bumpChange_('all', '');
    log_('xfer-out', '', role || 'user', n + ' doc, ' + pn + ' pdf -> ' + SCSX_OTHER);
    return { docs: n, pdfs: pn };
  });
}
