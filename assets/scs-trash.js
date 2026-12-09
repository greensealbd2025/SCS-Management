/* =====================================================================
 *  SCS — Trash (v75): ডিলিট হওয়া সব কিছু
 *  Activity Log > Trash  : শুধু কী মোছা হয়েছে + "ফেরত আনুন" (ইউজার: নিজের, ১ দিন · অ্যাপ Admin: ৩ দিন)
 *  Admin Console > Trash : সবার জিনিস ফেরত (Super Admin, ৭ দিন) / চিরতরে মোছা — অ্যাডমিন পিন লাগে
 *  অ্যাডমিন পিন চাওয়ার পপআপ (Activity Log ও এটা ব্যবহার করে)
 * ===================================================================== */
(function () {
  'use strict';
  if (window.SCSTrash || !window.SCS) return;
  var T = SCS.t, esc = SCS.esc, sb = SCS.sb;
  var PINS = {};   // app -> সঠিক পিন (পাতা খোলা থাকা পর্যন্ত)

  var css = document.createElement('style');
  css.textContent =
    '.trpin{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.trpin>div{background:#fff;color:#0f172a;border-radius:18px;padding:20px;width:100%;max-width:320px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.3)}' +
    '.trpin h3{margin:4px 0}.trpin p{margin:0 0 10px;font-size:13px;color:#475569}.trpin input{width:100%;box-sizing:border-box;font-size:22px;text-align:center;letter-spacing:6px;padding:8px;border:1px solid #cbd5e1;border-radius:10px}' +
    '.trpin .er{color:#be123c;font-size:12.5px;min-height:18px;margin:4px 0}.trpin .bt{display:flex;gap:8px}.trpin button{flex:1;border:0;border-radius:10px;padding:10px;font-weight:700;cursor:pointer;background:#f1f5f9;color:#0f172a}.trpin button.o{background:#e91e63;color:#fff}' +
    '.trbox .tr-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}.trbox .tr-top .in-f{flex:1;min-width:150px;max-width:260px}' +
    '.trbox .tr-row{display:flex;gap:10px;align-items:flex-start;padding:11px 4px;border-bottom:1px solid rgba(148,163,184,.3)}.trbox .tr-row input{margin-top:4px;width:18px;height:18px;flex:none}' +
    '.trbox .tr-main{flex:1;min-width:0;word-break:break-word}.trbox .tr-main b{font-size:14.5px}.trbox .tr-main small{display:block;color:#475569;font-size:12px;margin-top:2px}' +
    '.trbox .tr-main small b{font-size:12px}.trbox .tr-acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}';
  document.head.appendChild(css);

  /** অ্যাডমিন পিন -> Promise<পিন | null>। appKey তে পিন না থাকলে (যেমন core) যেকোনো অ্যাপের পিন */
  function askPin(appKey, appName) {
    if (PINS[appKey]) return Promise.resolve(PINS[appKey]);
    return SCS.q(sb.from('app_pins').select('app_key,pin')).then(function (rows) {
      var mine = (rows || []).filter(function (r) { return r.app_key === appKey; });
      var ok = (mine.length ? mine : rows || []).map(function (r) { return String(r.pin); });
      return new Promise(function (res) {
        var d = document.createElement('div'); d.className = 'trpin';
        d.innerHTML = '<div><div style="font-size:28px">🔐</div><h3>' + T('Admin PIN', 'অ্যাডমিন পিন') + '</h3><p>' + esc(mine.length ? (appName || appKey) : T('Any app\'s admin PIN', 'যেকোনো অ্যাপের অ্যাডমিন পিন')) + '</p>' +
          '<input type="password" inputmode="numeric" autocomplete="off" maxlength="12"><div class="er"></div><div class="bt"><button type="button" class="c">' + T('Cancel', 'বাতিল') + '</button><button type="button" class="o">' + T('OK', 'ঠিক আছে') + '</button></div></div>';
        document.body.appendChild(d);
        var inp = d.querySelector('input');
        var done = function (v) { d.remove(); res(v); };
        var go = function () { if (ok.indexOf(inp.value) >= 0) { PINS[appKey] = inp.value; done(inp.value); } else { d.querySelector('.er').textContent = T('Wrong PIN', 'ভুল পিন'); inp.value = ''; inp.focus(); } };
        d.querySelector('.o').onclick = go;
        d.querySelector('.c').onclick = function () { done(null); };
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); if (e.key === 'Escape') done(null); });
        setTimeout(function () { inp.focus(); }, 30);
      });
    });
  }

  /* ---------------- Trash পাতা ---------------- */
  var box, ME = null, CON = false;   // CON = Admin Console (বাছাই আর চিরতরে মোছা আছে)
  var st = { rows: [], app: '', q: '', sel: {}, names: {}, more: false, busy: false };
  var COLS = 'id,at,app_key,kind,table_name,entity,record_ref,info,actor_name,actor_id,batch';
  var PAGE = 400;

  function toast(m) { if (SCS.toast) SCS.toast(m); else alert(m); }
  function appName(k) { return k === 'core' ? T('System', 'সিস্টেম') : st.names[k] || k; }
  function isAdminOf(app) { return !!(ME && (ME.isSuper || (app !== 'core' && SCS.roleFor(ME, app) === 'admin'))); }
  /* ফেরানোর বাকি সময় (মিলিসেকেন্ড): Super Admin ৭ দিন · অ্যাপ Admin ৩ দিন · ইউজার শুধু নিজের, ১ দিন */
  function timeLeft(r) {
    var days = !ME ? 0 : ME.isSuper ? 7 : isAdminOf(r.app_key) ? 3 : r.actor_id === ME.id ? 1 : 0;
    return days ? new Date(r.at).getTime() + days * 86400000 - Date.now() : 0;
  }
  function leftText(ms) {
    if (ms <= 0) return T('Time is over', 'সময় শেষ');
    var h = Math.floor(ms / 3600000);
    return h >= 48 ? T(Math.floor(h / 24) + ' days left', 'আর ' + Math.floor(h / 24) + ' দিন বাকি') : h >= 1 ? T(h + ' hours left', 'আর ' + h + ' ঘণ্টা বাকি') : T('Less than 1 hour left', '১ ঘণ্টারও কম বাকি');
  }
  var NICE = { Q_Index: ['Document', 'ডকুমেন্ট'], Q_Data: ['Document', 'ডকুমেন্ট'], Q_Companies: ['Folder', 'ফোল্ডার'] };
  function nice(r) { var n = NICE[r.entity]; return n ? T(n[0], n[1]) : String(r.entity || '').replace(/^[A-Z]{1,3}_/, '').replace(/_/g, ' '); }

  /* v81: সহজ ভাষায় — "এই ফাইল / ডকুমেন্ট / ফোল্ডার ডিলিট করা হয়েছে"; ভেতরের টেবিল-কলামের নাম আর দেখানো হয় না */
  function pick(o, keys) {
    for (var i = 0; i < keys.length; i++) { var v = o[keys[i]]; if (v != null && typeof v !== 'object') { v = String(v).trim(); if (v && !/^[0-9a-f-]{30,}$/i.test(v) && !/^[a-z]?[a-z0-9]{10,}$/i.test(v) || /^(SCS|Q|B)[A-Z0-9-]+$/i.test(v)) return v.slice(0, 80); } }
    return '';
  }
  function friendly(r) {
    var o = r.info || {}, e = String(r.entity || ''), ic = '🧩', kind = '', name = '', extra = [];
    var pretty = e.replace(/^[A-Z]{1,3}_/, '').replace(/_/g, ' ');
    if (r.kind === 'sheet') { ic = '🗂'; kind = T('Section deleted', 'অংশ ডিলিট করা হয়েছে'); name = pretty; }
    else if (e === 'Q_Index') { ic = '📄'; kind = T('Document deleted', 'ডকুমেন্ট ডিলিট করা হয়েছে'); name = pick(o, ['QuoteNo', 'No']); extra = [pick(o, ['Subject', 'Company']), pick(o, ['Project'])]; }
    else if (e === 'PDF_Files') { ic = '📎'; kind = T('File deleted', 'ফাইল ডিলিট করা হয়েছে'); name = pick(o, ['Name']); extra = [pick(o, ['Folder'])]; }
    else if (e === 'Q_Companies' || e === 'PDF_Folders') { ic = '📁'; kind = T('Folder deleted', 'ফোল্ডার ডিলিট করা হয়েছে'); name = pick(o, ['Name', 'Company']) || (/^[\w ]{1,60}$/.test(r.record_ref || '') ? r.record_ref : ''); }
    else if (r.kind === 'table') { ic = '🗑'; kind = T(e + ' deleted', e + ' ডিলিট করা হয়েছে'); name = pick(o, ['name', 'title', 'project_name', 'product_name', 'order_no']) || (/^[^#]{1,60}$/.test(r.record_ref || '') && !/^[0-9a-f-]{30,}$/i.test(r.record_ref || '') ? r.record_ref : ''); }
    else { kind = T('Item deleted', 'এন্ট্রি ডিলিট করা হয়েছে'); name = pick(o, ['Name', 'Title', 'Subject', 'Project', 'Company', 'No', 'ID']); extra = [pretty]; }
    return { ic: ic, kind: kind, name: name, extra: extra.filter(Boolean).join(' · ') };
  }
  function load(add) {
    if (!add) { st.rows = []; st.sel = {}; }
    var q = sb.from('scs_trash').select(COLS).is('restored_at', null).order('id', { ascending: false }).range(st.rows.length, st.rows.length + PAGE - 1);
    if (st.app) q = q.eq('app_key', st.app);
    return SCS.q(q).then(function (rows) { st.rows = st.rows.concat(rows || []); st.more = (rows || []).length === PAGE; draw(); })
      .catch(function (e) { box.querySelector('#trList').innerHTML = '<div class="empty">' + esc(SCS.err(e)) + '<br>' + T('Run supabase/schema.sql first.', 'আগে supabase/schema.sql চালান।') + '</div>'; });
  }
  /* একই কাজে মোছা জিনিস এক সারিতে (যেমন একটা ডকুমেন্টের তালিকা + ভেতরের লেখা) */
  function groups() {
    var out = [], map = {};
    st.rows.forEach(function (r) {
      var k = r.app_key + '|' + r.batch + '|' + (r.kind === 'row' ? String(r.record_ref || '').replace(/′/g, '') : '');
      if (!map[k]) out.push(map[k] = { key: k, items: [] });
      map[k].items.push(r);
    });
    return out;
  }
  function describe(r) {
    var o = r.info || {};
    return Object.keys(o).filter(function (k) {
      var v = o[k];
      return !/^__|^id$|_id$|^created|^updated|_by$|^doc|^body$|json|photo|image/i.test(k) && v !== null && v !== '' && typeof v !== 'object' && !/^•|^\[|^[0-9a-f-]{30,}$/i.test(String(v));
    }).slice(0, 5).map(function (k) { return k + ': ' + String(o[k]).slice(0, 60); }).join(' · ');
  }
  function lead(g) {
    var best = g.items[0], score = -1;
    g.items.forEach(function (r) { var s = describe(r).length - (/data/i.test(r.table_name) ? 500 : 0); if (s > score) { best = r; score = s; } });
    return best;
  }
  function shown() {
    var q = st.q.toLowerCase().trim();
    return groups().filter(function (g) {
      if (g.items.every(function (r) { return r.table_name === 'sheet:Q_Data'; })) return false;   // ভেতরের টুকরো, আলাদা কিছু নয়
      if (!CON && timeLeft(lead(g)) <= 0) return false;
      if (!q) return true;
      return g.items.some(function (r) { var f = friendly(r); return (f.kind + ' ' + f.name + ' ' + f.extra + ' ' + r.record_ref + ' ' + r.actor_name + ' ' + appName(r.app_key)).toLowerCase().indexOf(q) >= 0; });
    });
  }
  function draw() {
    var list = shown(), el = box.querySelector('#trList'), n = Object.keys(st.sel).length;
    if (CON) {
      box.querySelector('#trRes').textContent = '♻️ ' + T('Restore', 'ফেরত আনুন') + (n ? ' (' + n + ')' : '');
      box.querySelector('#trDel').textContent = '🗑 ' + T('Delete for ever', 'চিরতরে মুছুন') + (n ? ' (' + n + ')' : '');
      box.querySelector('#trRes').disabled = box.querySelector('#trDel').disabled = !n || st.busy;
    }
    box.querySelector('#trMore').style.display = st.more ? '' : 'none';
    if (!list.length) { el.innerHTML = '<div class="empty">' + T('Nothing here to bring back.', 'ফেরত আনার মতো কিছু নেই।') + '</div>'; return; }
    el.innerHTML = list.map(function (g) {
      var r = lead(g), fr = friendly(r);
      var left = timeLeft(r);
      return '<div class="tr-row">' + (CON ? '<input type="checkbox" data-trk="' + esc(g.key) + '"' + (st.sel[g.key] ? ' checked' : '') + ' aria-label="Select">' : '') +
        '<div class="tr-main"><b>' + fr.ic + ' ' + esc(fr.kind) + (fr.name ? ' — ' + esc(fr.name) : '') + '</b>' +
        (fr.extra ? '<small>' + esc(fr.extra) + '</small>' : '') +
        '<small>' + esc(appName(r.app_key)) + ' · 🕘 ' + esc(SCS.fmt(r.at, 'd MMM yyyy, HH:mm')) + ' · ' + T('deleted by ', 'মুছেছেন ') + esc(r.actor_name || T('System', 'সিস্টেম')) + ' · <b>' + esc(leftText(left)) + '</b></small></div>' +
        '<div class="tr-acts">' + (left > 0 ? '<button type="button" class="btn p s" data-trres="' + esc(g.key) + '">♻️ ' + T('Restore', 'ফেরত আনুন') + '</button>' : '') +
        (CON ? '<button type="button" class="btn g s" data-scsdel data-trdel="' + esc(g.key) + '" title="' + T('Delete for ever', 'চিরতরে মুছুন') + '">🗑</button>' : '') + '</div></div>';
    }).join('');
  }

  /* চিরতরে মোছার পর জড়িত ফাইলও স্টোরেজ থেকে */
  function removeFiles(purged) {
    var priv = [], pub = [];
    (purged || []).forEach(function (p) {
      if (p.table === 'brand_assets' && p.data && p.data.path) pub.push(p.data.path);
      else if (p.table === 'profile_documents' && p.data && p.data.path) priv.push(p.data.path);
      else if (/^sheet:/.test(p.table)) (JSON.stringify(p.data).match(/(?:workspace|quotation|submit-workorder|projects)\/pdf\/[\w.-]+\.pdf/g) || []).forEach(function (x) { priv.push(x); });
    });
    var rm = function (bucket, paths) { return paths.length ? sb.storage.from(bucket).remove(paths).catch(function () {}) : Promise.resolve(); };
    return Promise.all([rm('scs-files', priv), rm('scs-public', pub)]);
  }

  /* বাছাই করা সারিগুলো: অ্যাপ ধরে পিন নিয়ে কাজ */
  function run(keys, forever) {
    if (st.busy) return;
    var byApp = {}, count = 0;
    groups().forEach(function (g) { if (keys.indexOf(g.key) >= 0) { count++; g.items.forEach(function (r) { (byApp[r.app_key] = byApp[r.app_key] || []).push(r.id); }); } });
    if (!count) return;
    var ok = !forever ? Promise.resolve(true) : SCS.confirmBox(T('Delete for ever?', 'চিরতরে মুছবেন?'), T(count + ' item(s) can never be brought back.', count + 'টি জিনিস আর কখনো ফেরত আনা যাবে না।'), T('Delete for ever', 'চিরতরে মুছুন'), true);
    ok.then(function (yes) {
      if (!yes) return;
      var apps = Object.keys(byApp), pins = {};
      var getPins = apps.reduce(function (p, a) {
        return p.then(function (go) {
          if (!go) return false;
          if (!isAdminOf(a)) { pins[a] = ''; return true; }   // ইউজার নিজেরটা ফেরায়, পিন লাগে না
          return askPin(a, appName(a)).then(function (pin) { pins[a] = pin; return !!pin; });
        });
      }, Promise.resolve(true));
      return getPins.then(function (go) {
        if (!go) return;
        st.busy = true; draw();
        var done = 0, failed = [];
        return apps.reduce(function (p, a) {
          return p.then(function () {
            return SCS.q(sb.rpc(forever ? 'scs_trash_purge' : 'scs_trash_restore', { p_ids: byApp[a], p_pin: pins[a] })).then(function (x) {
              if (forever) { done += (x || []).length; return removeFiles(x); }
              done += (x && x.restored) || 0; failed = failed.concat((x && x.failed) || []);
            });
          });
        }, Promise.resolve()).then(function () {
          toast(forever ? '🗑 ' + T('Deleted for ever', 'চিরতরে মুছে গেছে') : '♻️ ' + done + T(' restored', 'টি ফেরত এসেছে'));
          if (failed.length) alert(T('Could not restore ', 'ফেরানো যায়নি ') + failed.length + ':\n' + failed.slice(0, 8).map(function (f) { return '• ' + (f.ref || f.id) + ' — ' + f.error; }).join('\n'));
        });
      }).catch(function (e) { PINS = {}; alert(SCS.err(e)); }).then(function () { st.busy = false; return load(); });
    });
  }

  function mount(el, o) {
    o = o || {};
    ME = o.me || SCS.me; CON = !!o.console;
    if (box) return load();
    box = el; st.app = o.app || ''; box.classList.add('trbox');
    box.innerHTML = '<div class="tr-top"><select class="in-f" id="trApp"><option value="">' + T('All apps', 'সব অ্যাপ') + '</option></select>' +
      '<input class="in-f" id="trQ" placeholder="' + T('Search…', 'খুঁজুন…') + '">' +
      (CON ? '<button type="button" class="btn g s" id="trAll">' + T('Select all', 'সব বাছুন') + '</button><button type="button" class="btn p s" id="trRes"></button><button type="button" class="btn g s" data-scsdel id="trDel"></button>' : '') +
      '<button type="button" class="btn g s" id="trRef">↻</button></div>' +
      '<div id="trList"><div class="spin"></div></div><div style="text-align:center;margin-top:10px"><button type="button" class="btn g s" id="trMore">' + T('Load more', 'আরও দেখুন') + '</button></div>';
    SCS.q(sb.from('apps').select('key,name').order('sort_order')).then(function (a) {
      a.forEach(function (x) { st.names[x.key] = x.name; });
      box.querySelector('#trApp').innerHTML += a.map(function (x) { return '<option value="' + esc(x.key) + '">' + esc(x.name) + '</option>'; }).join('') + (CON ? '<option value="core">' + T('System', 'সিস্টেম') + '</option>' : '');
      box.querySelector('#trApp').value = st.app;
      draw();
    }).catch(function () {});
    box.addEventListener('change', function (e) {
      if (e.target.id === 'trApp') { st.app = e.target.value; load(); return; }
      var k = e.target.getAttribute('data-trk'); if (!k) return;
      if (e.target.checked) st.sel[k] = 1; else delete st.sel[k];
      draw();
    });
    box.querySelector('#trQ').addEventListener('input', function () { st.q = this.value; st.sel = {}; draw(); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'trRef') return load();
      if (b.id === 'trMore') return load(true);
      if (b.id === 'trAll') { var all = shown(), every = all.every(function (g) { return st.sel[g.key]; }); st.sel = {}; if (!every) all.forEach(function (g) { st.sel[g.key] = 1; }); return draw(); }
      if (b.id === 'trRes') return run(Object.keys(st.sel), false);
      if (b.id === 'trDel') return run(Object.keys(st.sel), true);
      if (b.hasAttribute('data-trres')) return run([b.getAttribute('data-trres')], false);
      if (b.hasAttribute('data-trdel')) return run([b.getAttribute('data-trdel')], true);
    });
    return load();
  }

  window.SCSTrash = { mount: mount, askPin: askPin };
})();
