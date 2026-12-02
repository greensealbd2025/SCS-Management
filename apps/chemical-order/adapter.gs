/* =====================================================================
 *  SCS Chemical Order — সার্ভার অ্যাডাপ্টার (আসল Code.gs এর পরে চলে)
 *  - লগইন পিন নেই: SCS অ্যাকাউন্ট দিয়েই ঢোকা (অর্ডার দেওয়া/এডিট = অ্যাপের ইউজার)
 *  - অ্যাডমিন = Admin রোল + Admin Console এর অ্যাপ পিন (অ্যাপের নিজের পিন বদলানো যায় না)
 *  - হিস্ট্রিতে কে করেছে = অ্যাকাউন্টের নাম
 *  - নতুন অর্ডার -> নোটিফিকেশন (Admin Console > Notifications & Log এর নিয়ম অনুযায়ী)
 * ===================================================================== */
isUserPin_ = function () { return true; };
isAdminPin_ = function (pin) { return SCS_GAS.isAdminPin(pin); };
getLoginInfo = function () { return { adminLen: SCS_GAS.adminPinLen() }; };
verifyLogin = function () { return { ok: true, role: SCS_GAS.isAdmin() ? 'admin' : 'user' }; };
verifyEditPin = function () { return { ok: true }; };
changeAdminPin = function () {
  throw new Error('Change the admin PIN in SCS Management → Admin Console → Apps & admin PINs. / অ্যাডমিন পিন Admin Console থেকে বদলান।');
};

var __scsLogHistory = logHistory_;
logHistory_ = function (entity, ref, action, before, after, by) {
  var u = SCS_GAS.user();
  return __scsLogHistory.call(this, entity, ref, action, before, after, (u && u.name ? u.name : '') + (by ? ' (' + by + ')' : ''));
};

/* v29: বিল ও চালানে "Order by" এর নিচে তার মোবাইল নম্বর — তার SCS অ্যাকাউন্টে যে নম্বর আছে */
function scsOrderByPhone_(name) {
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9ঀ-৿]+/g, ''); }, k = norm(name);
  if (!k) return '';
  var hit = (SCS_GAS.employees() || []).filter(function (e) { return norm(e.full_name || e.name) === k && String(e.phone || '').trim(); })[0];
  return hit ? String(hit.phone).trim() : '';
}
var __scsCopyHtml = buildCopyHtml_;
buildCopyHtml_ = function (o, copyTitle, opts) {
  var html = __scsCopyHtml.apply(this, arguments);
  try {
    var ph = o && o.orderBy ? scsOrderByPhone_(o.orderBy) : '';
    if (ph) {
      var line = 'Order by : <span style="font-weight:400">' + esc_(o.orderBy) + '</span>';
      html = html.replace(line, function () { return line + '<br>Mobile : <span style="font-weight:400">' + esc_(ph) + '</span>'; });
    }
  } catch (e) { Logger.log('order by phone: ' + e); }
  return html;
};

var __scsSubmitOrder = submitOrder;
submitOrder = function (payload) {
  // অর্ডার যার, শুধু সে দেবে: সাধারণ ইউজারের "Order by" সবসময় নিজের নাম; Admin অন্যের নামে দিলে নোটিফিকেশন/হিস্ট্রিতে লেখা থাকে
  var me = SCS_GAS.user(), myName = String((me && me.name) || '').trim();
  if (payload && payload.mode !== 'resubmit' && myName) {
    if (!SCS_GAS.isAdmin()) payload.orderBy = myName;
    else if (payload.orderBy && String(payload.orderBy).trim().toLowerCase() !== myName.toLowerCase()) payload.__scsByAdmin = myName;
  }
  var r = __scsSubmitOrder.apply(this, arguments);
  try {
    if (r && r.ok && payload && payload.mode !== 'resubmit') {
      var total = (payload.items || []).reduce(function (s, i) { return s + (Number(i.quantity) || 0) * (Number(i.discountUnitPrice || i.unitPrice) || 0); }, 0) + (Number(payload.transportFee) || 0);
      SCS_GAS.notify('new_order', 'New order ' + r.orderNo,
        (payload.clientName || 'Customer') + ' · Tk ' + Math.round(total).toLocaleString('en-US') + (payload.orderBy ? ' · by ' + payload.orderBy : '') + (payload.__scsByAdmin ? ' (entered by Admin ' + payload.__scsByAdmin + ')' : ''));
    }
  } catch (e) {}
  return r;
};

// অর্ডার এডিট / ডিলিট -> অ্যাপের Admin দের নোটিফিকেশন (নিয়ম: chemical-order.order_changed)
['updateOrder', 'deleteOrder'].forEach(function (fn) {
  var orig = self[fn];
  if (typeof orig !== 'function') return;
  self[fn] = function (a) {
    var r = orig.apply(this, arguments);
    try {
      if (r && r.ok !== false) {
        var u = SCS_GAS.user(), no = fn === 'deleteOrder' ? String(a || '') : String((a && (a.orderNo || a.order_no)) || '');
        SCS_GAS.notify('order_changed', (fn === 'deleteOrder' ? 'Order deleted · ' : 'Order edited · ') + no,
          (a && a.clientName ? a.clientName + ' · ' : '') + 'by ' + ((u && u.name) || 'someone'));
      }
    } catch (e) {}
    return r;
  };
});

/* =====================================================================
 *  একই প্রোডাক্টের একাধিক প্যাক সাইজ (যেমন 20 kg + 10 kg)
 *  - ফর্মে একটা প্রোডাক্ট সারিতে কয়েকটা প্যাক সাইজ; সেভ হয় আগের মতোই (প্রতি প্যাক সাইজ একটা আইটেম) — হিসাব, SMS, রিপোর্ট বদলায় না
 *  - বিল / চালান ছাপার সময়: পাশাপাশি থাকা একই প্রোডাক্ট + একই দামের আইটেম এক সারিতে (নাম একবার, পরিমাণ ও টাকা যোগ),
 *    চালানের Remark এ সব প্যাক: "20×1, 10×1"
 * ===================================================================== */
var __scsChemExt = extractPackSizeNumber_;
extractPackSizeNumber_ = function (s) {
  var m = String(s || '').match(/^SCSMULTI(\d{4})$/);
  if (m) return 77770000 + Number(m[1]);          // ছাপার সময়ের চিহ্ন — পরে আসল লেখা বসে
  return __scsChemExt.apply(this, arguments);
};
var __scsChemCopy = buildCopyHtml_;
buildCopyHtml_ = function (o, copyTitle, opts) {
  var items = (o && Array.isArray(o.items)) ? o.items : [];
  var key = function (it) { return [String(it.productName || '').trim(), String(it.unit || ''), Number(it.unitPrice || 0), Number(it.discountUnitPrice || 0)].join('|'); };
  var groups = [];
  items.forEach(function (it) {
    var last = groups[groups.length - 1];
    if (last && last.k === key(it)) last.parts.push(it); else groups.push({ k: key(it), parts: [it] });
  });
  if (groups.every(function (g) { return g.parts.length === 1; })) return __scsChemCopy.apply(this, arguments);
  var remarks = {};
  var merged = groups.map(function (g, i) {
    if (g.parts.length === 1) return g.parts[0];
    var a = {}, q = 0, tot = 0, rm = [], tag = ('000' + i).slice(-4);
    Object.keys(g.parts[0]).forEach(function (k) { a[k] = g.parts[0][k]; });
    g.parts.forEach(function (p) {
      var n = Number(p.quantity || 0), pk = __scsChemExt(p.packSize);
      q += n; tot += Number(p.total || 0);
      if (pk && n) { var c = n / pk; rm.push(pk + '×' + (Number.isInteger(c) ? String(c) : String(Math.round(c * 100) / 100))); }
    });
    a.quantity = q; a.total = tot; a.packSize = 'SCSMULTI' + tag; remarks[tag] = rm.join(', ');
    return a;
  });
  var o2 = {}; Object.keys(o).forEach(function (k) { o2[k] = o[k]; }); o2.items = merged;
  var html = __scsChemCopy.call(this, o2, copyTitle, opts);
  return String(html).replace(/7777(\d{4})×[0-9.]+/g, function (m, k) { return remarks[k] != null ? remarks[k] : ''; });
};

/* =====================================================================
 *  v19: অর্ডার ডিলিট হলে তার টাকাও সব জায়গা থেকে যায়
 *  - SCS Monthly Report: সব মাসের ডাটা থেকে এই অর্ডারের কালেকশন (আর অর্ডারের কপি) সরে
 *  - SCS Collection: "Chemical Sales Collection" এ এই অর্ডারের অটো এন্ট্রি সরে (হাতে দেওয়া এন্ট্রি থাকে)
 *  ভুল করে মুছলে: Admin Console > Activity Log থেকে ফেরানো যায়
 * ===================================================================== */
function scsChemOrderGone_(orderNo) {
  orderNo = String(orderNo || '').trim(); if (!orderNo) return;
  var gone = {};   // 'report:<মাস>:<কালেকশন id>' -> 1
  // ১) Monthly Report
  try {
    var mr = SpreadsheetApp.openById('scs-monthly-report'), sh = mr.getSheetByName('DB_ManualData');
    var n = sh ? sh.getLastRow() : 0, by = {};
    if (n >= 2) sh.getRange(2, 1, n - 1, 3).getValues().forEach(function (v, i) {
      var mk = String(v[0]).trim(); if (!/^\d{4}-\d{2}$/.test(mk)) return;
      (by[mk] = by[mk] || []).push({ row: i + 2, idx: Number(v[1]) || 0, txt: String(v[2] || '') });
    });
    Object.keys(by).forEach(function (mk) {
      var parts = by[mk].sort(function (a, b) { return a.idx - b.idx; }), d = null;
      try { d = JSON.parse(parts.map(function (p) { return p.txt; }).join('')); } catch (e) { return; }
      if (!d) return;
      var same = function (x) { return x && String(x.orderNo || (x.order && x.order.orderNo) || '').trim() === orderNo; };
      var cols = d.collections || [], ords = d.orders || [];
      var drop = cols.filter(same);
      if (!drop.length && !ords.some(same)) return;
      drop.forEach(function (c) { if (c.id) gone['report:' + mk + ':' + c.id] = 1; });
      d.collections = cols.filter(function (c) { return !same(c); });
      d.orders = ords.filter(function (o) { return !same(o); });
      var js = JSON.stringify(d), chunks = [];
      for (var i = 0; i < js.length; i += 45000) chunks.push(js.substr(i, 45000));
      if (!chunks.length) chunks.push('{}');
      var now = new Date().toISOString();
      chunks.forEach(function (c2, k) {
        if (k < parts.length) sh.getRange(parts[k].row, 1, 1, 4).setNumberFormat('@').setValues([[mk, String(k), c2, now]]);
        else sh.appendRow([mk, String(k), c2, now]);
      });
      for (var k2 = chunks.length; k2 < parts.length; k2++) sh.getRange(parts[k2].row, 1, 1, 4).clearContent();
    });
  } catch (e) { Logger.log('monthly report cleanup: ' + e); }
  // ২) SCS Collection
  try {
    var cs = SpreadsheetApp.openById('scs-collection').getSheetByName('Chemical_Sales_Collection');
    var m = cs ? cs.getLastRow() : 0;
    if (m >= 2) {
      var rows = cs.getRange(2, 1, m - 1, 11).getValues();
      for (var r = rows.length - 1; r >= 0; r--) {
        var src = String(rows[r][10] || '');
        if (gone[src] || (src && String(rows[r][2] || '').trim() === orderNo)) cs.deleteRow(r + 2);
      }
    }
  } catch (e2) { Logger.log('collection cleanup: ' + e2); }
}
(function () {
  var orig = self.deleteOrder;
  if (typeof orig !== 'function') return;
  self.deleteOrder = function (orderNo) {
    var r = orig.apply(this, arguments);
    try { if (r && r.ok !== false) scsChemOrderGone_(orderNo); } catch (e) {}
    return r;
  };
})();

/* =====================================================================
 *  v20: সব অর্ডার — লাইফটাইম / বছর / মাস, আর সার্চ সবসময় সব মাসে (A থেকে Z)
 *  pre: '' = লাইফটাইম, '2026' = বছর, '202611' = মাস · q: খোঁজার লেখা (ফাঁকা = সব)
 * ===================================================================== */
function scsOrdersRange(pre, q) {
  pre = String(pre || '').replace(/[^0-9]/g, ''); q = String(q || '').toLowerCase().trim();
  var headers = getOrderHeaders_(), rows = [], sheets = {}, count = 0, MAX = 5000;
  orderSheets_().forEach(function (sh) {
    if (sh.getLastRow() < 2) return;
    var vals = sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).getValues(), groups = {}, order = [];
    vals.forEach(function (r) {
      var no = String(r[1] || '').trim(); if (!no) return;
      // পুরনো অ্যাপ থেকে আসা প্রোডাক্ট লিস্টের সারি (Chemical-1 …) অর্ডার নয়
      if (!/^\d{6}-\d+/.test(no) && !(r[0] instanceof Date) && !/\d{4}-\d{2}-\d{2}/.test(String(r[0] || ''))) return;
      if (pre && no.replace(/[^0-9]/g, '').indexOf(pre) !== 0) return;
      if (!groups[no]) { groups[no] = []; order.push(no); }
      groups[no].push(r);
    });
    order.forEach(function (no) {
      if (count >= MAX) return;
      var g = groups[no], f = g[0];
      if (q) {
        var hay = (no + ' ' + f[3] + ' ' + f[4] + ' ' + f[5] + ' ' + f[16] + ' ' + f[19] + ' ' + g.map(function (r) { return r[6]; }).join(' ')).toLowerCase();
        if (hay.indexOf(q) === -1) return;
      }
      count++; sheets[no] = sh.getName();
      g.forEach(function (r) {
        rows.push(r.map(function (c) {
          if (c instanceof Date) return Utilities.formatDate(c, APP_CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
          if (typeof c === 'string') return c.replace(/^'/, '');
          return c === null || c === undefined ? '' : c;
        }));
      });
    });
  });
  return { ok: true, headers: headers, rows: rows, sheets: sheets, sheetName: '', edited: editedMap_(), more: count >= MAX };
}
/* =====================================================================
 *  v21: একই মানুষের আলাদা নাম মেলানো (Admin Console → Employees → মার্জ)
 *  "Order By" (বিক্রেতা) কলামে পুরনো নাম -> এখনকার নাম; সেলার তালিকায় পুরনো নাম থাকলে বাদ
 * ===================================================================== */
function scsChemNameRekeys_() {
  SCS_GAS.eachNewRekey(function (r) {
    var from = String(r.from_name || '').trim(), to = String(r.to_name || '').trim();
    if (!from || !to || from === to) return;
    orderSheets_().forEach(function (sh) { if (sh.getLastRow() >= 2) SCS_GAS.rekeyCol(sh.getName(), 17, from, to); });
    var ss = dbSheet_(DB.SELLERS), n = ss.getLastRow();
    if (n >= 2) {
      var v = ss.getRange(2, 2, n - 1, 1).getValues(), lf = from.toLowerCase(), lt = to.toLowerCase(), hasTo = false, rm = [];
      if (lf === lt) {   // শুধু বড়-ছোট অক্ষরের পার্থক্য: একটা রেখে নাম ঠিক করা, বাকি একই নাম বাদ
        var keepAt = -1;
        v.forEach(function (x, i) { if (String(x[0]).trim().toLowerCase() === lf) { if (keepAt < 0) { keepAt = i; ss.getRange(i + 2, 2).setValue(to); } else rm.push(i + 2); } });
        rm.sort(function (a, b) { return b - a; }).forEach(function (rw) { ss.deleteRow(rw); });
        try { props_().deleteProperty('APP_CACHE'); } catch (e) {}
        return;
      }
      v.forEach(function (x, i) { var s = String(x[0]).trim().toLowerCase(); if (s === lt) hasTo = true; if (s === lf) rm.push(i + 2); });
      if (rm.length) {
        if (!hasTo) { ss.getRange(rm[0], 2).setValue(to); rm = rm.slice(1); }
        rm.sort(function (a, b) { return b - a; }).forEach(function (rw) { ss.deleteRow(rw); });
      }
    }
    try { props_().deleteProperty('APP_CACHE'); } catch (e) {}
  });
}
['getBootstrapData', 'getSummary', 'getAllStats', 'getLists', 'searchOrdersAll', 'scsOrdersRange'].forEach(function (fn) {
  var orig = self[fn]; if (typeof orig !== 'function') return;
  self[fn] = function () { try { scsChemNameRekeys_(); } catch (e) { Logger.log('name rekey: ' + e); } return orig.apply(this, arguments); };
});
/* =====================================================================
 *  v31: Order By = SCS অ্যাকাউন্ট
 *  - Order By তালিকা এখন অ্যাডমিনের হাতে যোগ করা সেলার নয়, অ্যাকাউন্টের নাম (Admin Console → Employees)
 *  - নিজের অ্যাকাউন্ট অটো বাছা (পেজ অ্যাডাপ্টারে); Super Admin যে কারো নামে অর্ডার দিতে পারে
 *  - অ্যাডমিন অন্যের নামে দিলে অর্ডারে ছোট চিহ্ন (🛡 অ্যাডমিনের নাম) — SCS_CHEM_BYADM এ জমা থাকে
 * ===================================================================== */
var __scsLoadLists = loadLists_;
loadLists_ = function () {
  var l = __scsLoadLists.apply(this, arguments), seen = {}, out = [];
  try {
    (SCS_GAS.employees() || []).forEach(function (e, i) {
      var nm = String(e.full_name || e.name || '').trim(), k = nm.toLowerCase();
      if (!nm || seen[k]) return; seen[k] = 1; out.push({ id: String(e.employee_id || e.user_id || ('a' + i)), name: nm });
    });
  } catch (e) { Logger.log('order-by accounts: ' + e); }
  if (out.length) { out.sort(function (a, b) { return a.name < b.name ? -1 : 1; }); l.sellers = out; }
  return l;
};
function scsByAdm_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SCS_CHEM_BYADM') || '{}') || {}; } catch (e) { return {}; } }
var __scsSubmitOrder2 = submitOrder;
submitOrder = function (payload) {
  var r = __scsSubmitOrder2.apply(this, arguments);
  try {
    if (r && r.ok && r.orderNo && payload && payload.__scsByAdmin) {
      var m = scsByAdm_(); m[r.orderNo] = String(payload.__scsByAdmin).slice(0, 60);
      PropertiesService.getScriptProperties().setProperty('SCS_CHEM_BYADM', JSON.stringify(m));
    }
  } catch (e) { Logger.log('by admin: ' + e); }
  return r;
};
['scsOrdersRange', 'searchOrdersAll', 'getOrders', 'getAllOrders'].forEach(function (fn) {
  var orig = self[fn]; if (typeof orig !== 'function') return;
  self[fn] = function () { var r = orig.apply(this, arguments); try { if (r && r.rows) r.byAdmin = scsByAdm_(); } catch (e) {} return r; };
});