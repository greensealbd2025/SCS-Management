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
