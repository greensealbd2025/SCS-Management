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
  if (pin === 'scs-account') return 'user';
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
