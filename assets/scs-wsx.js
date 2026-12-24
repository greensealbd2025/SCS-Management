/* =====================================================================
 *  SCS Workspace + SCS Submit Workorder — একই সিস্টেম (v102)
 *  ১) ডকুমেন্ট / PDF মার্ক করে একসাথে ডাউনলোড (Word ফাইল হিসেবে, একাধিক হলে ZIP)
 *  ২) ফোল্ডার (সাব-ফোল্ডারসহ) ZIP করে ডাউনলোড, আবার ইম্পোর্ট — প্রতিটা ফোল্ডারের ভিতরেই "Import"
 *  ৩) ডকুমেন্ট / PDF / ফোল্ডার এক অ্যাপ থেকে আরেক অ্যাপে সরানো (Workspace ⇄ Submit Workorder)
 *  অ্যাপের পাতার ফাংশন (S, CV, api, openDoc, buildDocxEditable …) ব্যবহার করে; দুই অ্যাপেই একই ফাইল।
 * ===================================================================== */
(function () {
  'use strict';
  if (window.__scsWsx) return; window.__scsWsx = 1;
  var tag = document.querySelector('script[data-app]'), m = [0, tag && tag.getAttribute('data-app')];
  if (!/^(workspace|submit-workorder)$/.test(m[1] || '')) m = location.pathname.match(/\/apps\/(workspace|submit-workorder)\//);
  if (!m) return;
  var SELF = m[1], OTHER = SELF === 'workspace' ? 'submit-workorder' : 'workspace';
  var NAMES = { 'workspace': 'SCS Workspace', 'submit-workorder': 'SCS Submit Workorder' };
  var LL = function (en, bn) { try { return L(en, bn); } catch (e) { return en; } };
  var E = function (s) { return esc(s); };
  var X = window.SCSWSX = {};
  X._t = {};

  /* ------------------------------------------------------------ ছোট সহায়ক */
  function fail(e) { try { hideLoad(); } catch (x) {} toast((e && e.message) || String(e), 'er', 7000); }
  function segSafe(s) { return String(s || '').replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 100) || '-'; }
  function pathSegs(p) { return String(p || '').split('/').map(function (x) { return x.trim(); }).filter(Boolean); }
  function isPdfRow(r) { return !!r && (r.kind === 'pdf' || /^pdf_/.test(String(r.id || ''))); }
  function fkey(co, pj) { return pj ? co + '|' + pj : co; }
  function rowsIn(co, pj) {
    return (S.list || []).filter(function (r) { return up(r.company) === co && wsIn(r.project, pj) && (isPdfRow(r) || r.status === 'Saved' || r.status === 'Final'); });
  }
  function selectedRows() {
    var ids = Object.keys(SELQ || {}).filter(function (k) { return SELQ[k]; });
    return (S.list || []).filter(function (r) { return ids.indexOf(r.id) >= 0; });
  }
  function folderSpecs(keys) {
    var fs = keys.map(wsfParse);
    return fs.filter(function (f) { return !fs.some(function (o) { return o !== f && o.co === f.co && (!o.pj ? !!f.pj : f.pj && f.pj !== o.pj && wsIn(f.pj, o.pj)); }); });   // ভিতরের ফোল্ডার আলাদা করে লাগে না
  }
  function regPaths(co, pj) {
    var out = {}, c = regOf(co);
    ((c && c.projects) || []).forEach(function (p) { if (wsIn(p, pj)) out[wsNorm(p)] = 1; });
    try { var g = wsTree()[co]; if (g) Object.keys(g.paths || {}).forEach(function (p) { if (wsIn(p, pj)) out[wsNorm(p)] = 1; }); } catch (e) {}
    return Object.keys(out).filter(Boolean);
  }
  function relPath(project, pj) {   // ফোল্ডারের ভিতরের সাব-ফোল্ডার পথ
    var p = wsNorm(project || ''); if (!pj) return p;
    return p === pj ? '' : p.slice(pj.length).replace(/^\s*\/\s*/, '');
  }
  function leafOf(f) { return f.pj ? wsLeaf(f.pj) : f.co; }
  function pdfBase(path) { return String(path || '').split('/').pop(); }
  function toU8(blob) { return blob.arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function zipBlob(files) { return new Blob([zipStore(files)], { type: 'application/zip' }); }
  function uniq(used, name) {
    var k = name.toLowerCase(), n = 1, dot = name.lastIndexOf('.'), base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
    while (used[k]) { n++; name = base + ' (' + n + ')' + ext; k = name.toLowerCase(); }
    used[k] = 1; return name;
  }

  /* ------------------------------------------------------------ ZIP পড়া (নাম সহ) */
  async function listZip(buf) {
    var dv = new DataView(buf), u8 = new Uint8Array(buf), n = u8.length, eocd = -1, dec = new TextDecoder(), out = [];
    for (var i = n - 22; i >= Math.max(0, n - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error(LL('Not a valid ZIP file', 'ZIP ফাইলটা ঠিক নেই'));
    var cnt = dv.getUint16(eocd + 10, true), p = dv.getUint32(eocd + 16, true);
    for (var k = 0; k < cnt; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
      out.push({ name: dec.decode(u8.subarray(p + 46, p + 46 + nl)), method: method, csize: csize, lho: lho });
      p += 46 + nl + xl + cl;
    }
    out.forEach(function (f) {
      f.read = async function () {
        var q = f.lho, nl2 = dv.getUint16(q + 26, true), xl2 = dv.getUint16(q + 28, true), start = q + 30 + nl2 + xl2, data = u8.subarray(start, start + f.csize);
        if (f.method === 0) return data;
        var o = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); return new Uint8Array(o);
      };
    });
    return out;
  }

  /* ------------------------------------------------------------ ১) Word / ZIP ডাউনলোড */
  /** একটা ডকুমেন্ট এডিটরে খুলে Word (.docx) বানানো */
  async function docxFor(r) {
    await openDoc(r.id, 'view');
    if (!S.doc || S.doc.id !== r.id) throw new Error(LL('Could not open ', 'খোলা যায়নি: ') + (r.no || r.id));
    await sleep(450); S.expPad = true;
    var blob = await buildDocxEditable();
    return { blob: blob, name: segSafe(pdfName().replace(/\.pdf$/i, '')) + '.docx' };
  }
  function backToList() { try { S.doc = null; S.dirty = false; S.ro = false; showView('Companies'); } catch (e) {} }
  async function pdfBytes(r) { var b = await SCS.download(r.path); return toU8(b); }

  /** items = [{ dir: 'Folder/Sub', row }] → { files:[{name,data}], bad:[…] } */
  async function collect(items, withDirs) {
    var files = [], bad = [], used = {}, i;
    for (i = 0; i < items.length; i++) {
      var it = items[i], r = it.row, dir = it.dir ? it.dir.split('/').map(segSafe).join('/') + '/' : '', nm;
      showLoad(LL('Preparing ', 'তৈরি হচ্ছে ') + (i + 1) + '/' + items.length + ' · ' + (r.no || r.subject || ''));
      try {
        if (isPdfRow(r)) {
          nm = uniq(used, dir + segSafe(String(r.title || r.subject || r.name || 'PDF').replace(/\.pdf$/i, '')) + '.pdf');
          files.push({ name: nm, data: await pdfBytes(r) });
        } else {
          var d = await docxFor(r); nm = uniq(used, dir + d.name);
          files.push({ name: nm, data: await toU8(d.blob) });
        }
      } catch (e) { bad.push((r.no || r.id) + ' — ' + ((e && e.message) || e)); }
    }
    (withDirs || []).forEach(function (d) { var nm2 = d.split('/').map(segSafe).join('/') + '/'; if (!used[nm2.toLowerCase()]) { used[nm2.toLowerCase()] = 1; files.push({ name: nm2, data: new Uint8Array(0) }); } });
    return { files: files, bad: bad };
  }
  function finish(files, bad, zipName) {
    hideLoad(); backToList();
    if (!files.length) { toast(LL('Nothing to download', 'ডাউনলোডের কিছু নেই') + (bad.length ? ' — ' + bad.join(' | ') : ''), 'er', 7000); return; }
    var onlyOne = files.length === 1 && !/\/$/.test(files[0].name);
    if (onlyOne) downloadBlob(new Blob([files[0].data], { type: /\.pdf$/i.test(files[0].name) ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), files[0].name.split('/').pop());
    else downloadBlob(zipBlob(files), segSafe(zipName) + '.zip');
    toast(LL('Downloaded ', 'ডাউনলোড হয়েছে: ') + files.filter(function (f) { return !/\/$/.test(f.name); }).length + LL(' file(s)', ' টি ফাইল') + (bad.length ? ' · ✗ ' + bad.join(' | ') : ''), bad.length ? 'er' : 'ok', bad.length ? 9000 : 3500);
  }
  /** মার্ক করা ডকুমেন্ট / PDF */
  X.downloadSelected = function () {
    var rows = selectedRows(); if (!rows.length) return toast(LL('Select documents first', 'আগে ডকুমেন্ট মার্ক করুন'), 'er');
    var co = CV.co, pj = CV.pj || '';
    collect(rows.map(function (r) { return { dir: '', row: r }; }), []).then(function (o) { finish(o.files, o.bad, (pj ? wsLeaf(pj) : co) + '_' + rows.length + '_files'); }).catch(fail);
  };
  /** ফোল্ডার (সাব-ফোল্ডার, ডকুমেন্ট, PDF সহ) */
  X.downloadFolders = function (keys) {
    var fs = folderSpecs(keys), items = [], dirs = [];
    fs.forEach(function (f) {
      var root = segSafe(leafOf(f));
      rowsIn(f.co, f.pj).forEach(function (r) { var rel = relPath(r.project, f.pj); items.push({ dir: root + (rel ? '/' + rel.split('/').map(function (x) { return x.trim(); }).join('/') : ''), row: r }); });
      dirs.push(root);
      regPaths(f.co, f.pj).forEach(function (p) { var rel = relPath(p, f.pj); if (rel) dirs.push(root + '/' + rel.split('/').map(function (x) { return x.trim(); }).join('/')); });
    });
    if (!items.length && !dirs.length) return toast(LL('The folder is empty', 'ফোল্ডারটা খালি'), 'er');
    collect(items, dirs).then(function (o) {
      var one = fs.length === 1 ? leafOf(fs[0]) : (fs.length + ' folders');
      if (!items.length) { o.files = o.files; }
      finish(o.files, o.bad, one);
    }).catch(fail);
  };

  /* ------------------------------------------------------------ ২) ইম্পোর্ট */
  async function importDocx(file, co, pj) {
    var res = await fileToBlocks(file);
    S.tidy = false; var d = newDocument('blank'); d.no = ''; d.status = 'Saved'; d.group = co; d.proj = pj; d.importName = file.name.replace(/\.[^.]+$/, '');
    loadDoc(d, false);
    var els = await blocksToEls(res.blocks);
    els.forEach(function (el, i) { el.y = i; S.doc.els.push(el); });
    S.tidy = true; commit(); refresh(); await sleep(250);
    clearTimeout(S.asT); while (S.saving) await sleep(150); S.dirty = true;
    var ok = await doSave(false); await sleep(50);
    if (ok === false) throw new Error(LL('Could not save', 'সেভ হয়নি'));
    try { await api('scsWsSetTitle', S.doc.id, d.importName); } catch (e) {}
    return res.skipped || 0;
  }
  var MAXB = 50 * 1048576;
  async function importPdf(file, co, pj) {
    if (file.size > MAXB) throw new Error(LL('larger than 50 MB', '৫০ MB এর বেশি'));
    if (!(window.SCS && SCS.upload)) throw new Error('Storage is not available');
    var path = SELF + '/pdf/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.pdf';
    await SCS.upload(path, file, 'application/pdf');
    try { await api('scsPdfAdd', { name: file.name.replace(/\.pdf$/i, ''), company: co, project: pj, size: file.size, path: path }); }
    catch (e) { try { SCS.removeFile(path); } catch (x) {} throw e; }
  }
  /** entries = [{ rel: 'Sub/Folder/file.docx', file: File|Blob(with name) }, { rel:'Sub/Empty/', dir:true }] — co/pj = কোথায় ঢুকবে */
  async function importEntries(entries, co, pj, asRoot) {
    var done = 0, bad = [], skipped = 0, regAdd = {}, i, n = entries.length;
    for (i = 0; i < n; i++) {
      var en = entries[i], segs = pathSegs(en.rel), name = en.dir ? '' : segs.pop(), tco = co, tpj = pj;
      if (asRoot) { if (!segs.length && en.dir) continue; tco = up(segs.shift() || co); tpj = wsNorm(segs.join(' / ')); }
      else tpj = wsNorm((pj ? pj + ' / ' : '') + segs.join(' / '));
      if (!tco) { bad.push(name + ' — ' + LL('no folder', 'ফোল্ডার নেই')); continue; }
      (regAdd[tco] = regAdd[tco] || {})[tpj] = 1;
      if (en.dir) continue;
      showLoad(LL('Importing ', 'ইম্পোর্ট হচ্ছে ') + (i + 1) + '/' + n + ' · ' + name);
      try {
        if (/\.docx$/i.test(name)) skipped += await importDocx(en.file, tco, tpj);
        else if (/\.pdf$/i.test(name)) await importPdf(en.file, tco, tpj);
        else { bad.push(name + ' — ' + LL('only Word (.docx), PDF and ZIP are supported', 'শুধু Word (.docx), PDF আর ZIP চলে')); continue; }
        done++;
      } catch (e) { bad.push(name + ' — ' + ((e && e.message) || e)); }
    }
    Object.keys(regAdd).forEach(function (c) {
      var g = regOf(c); if (!g) { g = { name: c, projects: [] }; S.reg.push(g); } g.projects = g.projects || [];
      Object.keys(regAdd[c]).forEach(function (p) { if (p && g.projects.map(up).indexOf(up(p)) < 0) g.projects.push(p); });
    });
    try { await saveReg(); } catch (e) {}
    S.doc = null; S.dirty = false; hideLoad();
    try { await reloadAll(); } catch (e) {}
    backToList(); try { rerenderLists(); } catch (e) {}
    toast(LL('Imported ', 'ইম্পোর্ট হয়েছে ') + done + '/' + entries.filter(function (x) { return !x.dir; }).length + (skipped ? LL(' · ' + skipped + ' image(s) skipped', ' · ' + skipped + 'টি ছবি বাদ') : '') + (bad.length ? ' · ✗ ' + bad.join(' | ') : ''), bad.length ? 'er' : 'ok', bad.length ? 10000 : 3500);
    return done;
  }
  /** বাছা ফাইল / ফোল্ডার / ZIP থেকে entries বানানো */
  async function toEntries(files) {
    var out = [], i;
    for (i = 0; i < files.length; i++) {
      var f = files[i], rel = f.webkitRelativePath || f.name;
      if (/\.zip$/i.test(f.name)) {
        var zs = await listZip(await f.arrayBuffer());
        for (var k = 0; k < zs.length; k++) {
          var z = zs[k]; if (/^__MACOSX\//.test(z.name) || /(^|\/)\.[^/]*$/.test(z.name.replace(/\/$/, ''))) continue;
          if (/\/$/.test(z.name)) { out.push({ rel: z.name, dir: true }); continue; }
          var nm = z.name.split('/').pop(), data = await z.read();
          out.push({ rel: z.name, file: new File([data], nm) });
        }
      } else out.push({ rel: rel, file: f });
    }
    return out;
  }
  function pickInput(kind, cb) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.style.display = 'none';
    if (kind === 'dir') { inp.webkitdirectory = true; inp.multiple = true; }
    else if (kind === 'zip') { inp.accept = '.zip,application/zip'; inp.multiple = true; }
    else { inp.accept = '.docx,.pdf,.zip'; inp.multiple = true; }
    document.body.appendChild(inp);
    inp.addEventListener('change', function () { var f = [].slice.call(inp.files); inp.remove(); if (f.length) cb(f); });
    inp.click();
  }
  /** co/pj = এই ফোল্ডারের ভিতরে; asRoot (co ফাঁকা) = ZIP / ফোল্ডারের প্রথম নামই মূল ফোল্ডার */
  X._t.importEntries = function () { return importEntries.apply(this, arguments); }; X._t.toEntries = function () { return toEntries.apply(this, arguments); }; X._t.listZip = function () { return listZip.apply(this, arguments); };
  X.importHere = function (co, pj) {
    var asRoot = !co, title = asRoot ? LL('Import folder / ZIP', 'ফোল্ডার / ZIP ইম্পোর্ট') : LL('Import into ', 'ইম্পোর্ট করুন: ') + (pj ? pj : co);
    var mo = modal('<h3>⬆ ' + E(title) + '</h3><div class="muted" style="margin-top:6px">' + E(asRoot ? LL('The first folder name in the ZIP / folder becomes the main folder. Loose files ask for a folder.', 'ZIP / ফোল্ডারের প্রথম নামটাই মূল ফোল্ডার হবে। আলাদা ফাইল হলে ফোল্ডার জিজ্ঞেস করা হবে।') : LL('Word (.docx) and PDF files go into this folder; sub-folders in a folder / ZIP are created here.', 'Word (.docx) আর PDF ফাইল এই ফোল্ডারে ঢুকবে; ফোল্ডার / ZIP এর সাব-ফোল্ডারও এখানে তৈরি হবে।')) + '</div>' +
      '<div style="display:grid;gap:8px;margin-top:12px"><button class="btn pk" data-xi="files">📄 ' + E(LL('Files (Word / PDF / ZIP)…', 'ফাইল (Word / PDF / ZIP)…')) + '</button><button class="btn" data-xi="dir">📁 ' + E(LL('A whole folder (with sub-folders)…', 'পুরো একটা ফোল্ডার (সাব-ফোল্ডারসহ)…')) + '</button><button class="btn" data-xi="zip">🗜 ' + E(LL('ZIP made by “Download folder”…', '“ফোল্ডার ডাউনলোড” এর ZIP…')) + '</button></div>' +
      '<div class="foot"><button class="btn" data-xi="x">' + E(t('cancel')) + '</button></div>');
    mo.box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-xi]'); if (!b) return; var k = b.getAttribute('data-xi'); mo.close(); if (k === 'x') return;
      pickInput(k, function (files) {
        showLoad('…');
        toEntries(files).then(function (entries) {
          hideLoad();
          if (!entries.length) return toast(LL('No files found', 'কোনো ফাইল পাওয়া যায়নি'), 'er');
          if (!asRoot) return importEntries(entries, co, pj, false);
          var isLoose = function (x) { return !x.dir && pathSegs(x.rel).length < 2; };
          if (!entries.some(isLoose)) return importEntries(entries, '', '', true);
          return pickGroupProject(LL('Which folder for the loose files?', 'আলাদা ফাইলগুলো কোন ফোল্ডারে?'), function (c2, p2) {
            var prefix = c2 + (p2 ? '/' + wsNorm(p2).split(' / ').join('/') : '');
            entries.forEach(function (x) { if (isLoose(x)) x.rel = prefix + '/' + x.rel; });
            importEntries(entries, '', '', true);
          });
        }).catch(fail);
      });
    });
  };

  /* ------------------------------------------------------------ ৩) অন্য অ্যাপে সরানো */
  function otherPicker(title, cb, opt) {
    showLoad('…');
    api('scsXferTree').then(function (tree) {
      hideLoad();
      var paths = []; (tree || []).forEach(function (c) { paths.push(c.name); (c.projects || []).forEach(function (p) { paths.push(c.name + ' / ' + p); }); });
      var same = opt && opt.same;
      var mo = modal('<h3>⇄ ' + E(title) + '</h3><div class="muted" style="margin-top:4px">' + E(LL('Choose the folder in ', 'ফোল্ডার বাছুন: ') + NAMES[OTHER]) + '</div>' +
        (same ? '<button class="btn pk" data-xp="@same" style="margin-top:10px;width:100%">⟲ ' + E(LL('Same folder name (create it there)', 'একই নামে ফোল্ডার (ওখানে তৈরি হবে)')) + '</button>' : '') +
        '<input class="inp" id="xpq" placeholder="' + E(LL('Search or type a new folder (A / B for a sub-folder)…', 'সার্চ করুন বা নতুন নাম লিখুন (সাব-ফোল্ডার: A / B)…')) + '" style="margin-top:10px"><div class="flist" id="xpl" style="margin-top:10px"></div>');
      var inp = mo.box.querySelector('#xpq'), box = mo.box.querySelector('#xpl');
      var draw = function () {
        var raw = inp.value.trim(), q = raw.toLowerCase(), arr = paths.filter(function (p) { return !q || p.toLowerCase().indexOf(q) >= 0; }).slice(0, 80);
        var h = arr.map(function (p) { return '<button data-xp="' + E(p) + '">' + ic('folder') + '<span>' + E(p) + '</span></button>'; }).join('');
        if (raw && !paths.some(function (p) { return p.toLowerCase() === q; })) h += '<button data-xp="' + E(raw) + '">' + ic('plus') + '<span>' + E(LL('Use new folder: ', 'নতুন ফোল্ডার: ')) + E(raw) + '</span></button>';
        box.innerHTML = h || '<div class="muted">—</div>';
      };
      draw(); setTimeout(function () { inp.focus(); }, 50); inp.addEventListener('input', draw);
      mo.box.addEventListener('click', function (e) {
        var b = e.target.closest('[data-xp]'); if (!b) return; var p = b.getAttribute('data-xp'); mo.close();
        if (p === '@same') return cb(null, null, true);
        var s = pathSegs(p).map(function (x) { return x.toUpperCase(); });
        cb(s.shift() || '', wsNorm(s.join(' / ')), false);
      });
    }).catch(fail);
  }
  /** docRows = ডকুমেন্ট / PDF সারি, fs = ফোল্ডারের তালিকা [{co,pj}] */
  async function moveToOther(docRows, fs) {
    var all = {}, map = [], hasFinal = false;
    fs = fs || [];
    fs.forEach(function (f) { rowsIn(f.co, f.pj).forEach(function (r) { all[r.id] = { r: r, f: f }; }); });
    docRows.forEach(function (r) { if (!all[r.id]) all[r.id] = { r: r, f: null }; });
    var ids = Object.keys(all);
    if (!ids.length && !fs.length) return toast(LL('Select something first', 'আগে কিছু মার্ক করুন'), 'er');
    ids.forEach(function (id) { if (all[id].r.status === 'Final') hasFinal = true; });
    var pin = await (hasFinal ? askAdmin() : askPin()); if (!pin) return;
    otherPicker(LL('Move to ', 'সরান → ') + NAMES[OTHER], function (tco, tpj, same) {
      var tgt = function (r, f) {
        if (same || !f) return { co: same ? up(r.company) : tco, pj: same ? wsNorm(r.project || '') : tpj };
        var rel = relPath(r.project, f.pj), base = wsNorm((tpj ? tpj + ' / ' : '') + leafOf(f));
        return { co: tco, pj: wsNorm(base + (rel ? ' / ' + rel : '')) };
      };
      var regAdds = [];
      fs.forEach(function (f) {
        var base = same ? { co: f.co, pj: f.pj } : { co: tco, pj: wsNorm((tpj ? tpj + ' / ' : '') + leafOf(f)) };
        regAdds.push(base);
        regPaths(f.co, f.pj).forEach(function (p) { var rel = relPath(p, f.pj); if (rel) regAdds.push({ co: base.co, pj: wsNorm((base.pj ? base.pj + ' / ' : '') + rel) }); });
      });
      var pdfs = ids.filter(function (id) { return isPdfRow(all[id].r); });
      var pdfNew = {};
      showLoad('…');
      var chain = Promise.resolve(), k = 0;
      pdfs.forEach(function (id) {
        chain = chain.then(function () {
          showLoad(LL('Copying PDF ', 'PDF কপি হচ্ছে ') + (++k) + '/' + pdfs.length);
          var r = all[id].r, np = OTHER + '/pdf/' + pdfBase(r.path);
          return SCS.download(r.path).then(function (b) { return SCS.upload(np, b, 'application/pdf'); })
            .then(function () { return SCS.download(np); })                       // কপি সত্যিই হয়েছে কি না যাচাই — না হলে সরানো শুরুই হবে না
            .then(function (v) { if (!v || !v.size) throw new Error(LL('The copy could not be verified. Nothing was moved.', 'কপি যাচাই হয়নি। কিছুই সরানো হয়নি।')); pdfNew[id] = np; });
        });
      });
      var serverDone = false;
      chain.then(function () {
        var list = ids.map(function (id) { var t = tgt(all[id].r, all[id].f); return { id: id, co: t.co, pj: t.pj, path: pdfNew[id] || '' }; });
        showLoad(LL('Moving…', 'সরানো হচ্ছে…'));
        return api('scsXferMove', JSON.stringify({ list: list, reg: regAdds }), pin);
      }).then(function (res) {
        serverDone = true;      // এখন থেকে নতুন PDF ফাইলগুলো অন্য অ্যাপের তালিকায় আছে — কোনো কারণেই এগুলো মুছে ফেলা যাবে না
        var warn = [];
        // পুরনো PDF ফাইল (Storage-এ) ইচ্ছে করেই মোছা হয় না — হারানোর ঝুঁকি নেই; তালিকা থেকে সরে গেছে বলে দেখা যায় না
        return Promise.resolve().then(function () { return fs.length ? wsfDelEntries(fs, pin).catch(function (e) { warn.push(LL('Old empty folder could not be removed: ', 'পুরনো খালি ফোল্ডার মোছা যায়নি: ') + ((e && e.message) || e)); }) : null; })
          .then(function () { return reloadAll(); }).then(function () {
            WSF.sel = {}; SELQ = {}; hideLoad();
            if (CV.co && !rowsIn(CV.co, CV.pj || '').length && fs.some(function (f) { return f.co === CV.co; })) { CV.co = null; CV.pj = ''; }
            try { renderCompanies(); } catch (e) {}
            toast(LL('Moved to ', 'সরানো হয়েছে → ') + NAMES[OTHER] + ' (' + ((res && res.docs) || 0) + LL(' docs, ', ' ডকুমেন্ট, ') + ((res && res.pdfs) || 0) + ' PDF)' + (warn.length ? ' · ' + warn.join(' ') : ''), warn.length ? 'er' : 'ok', warn.length ? 9000 : 5000);
          });
      }).catch(function (e) {
        // সার্ভারে সরানো না হয়ে থাকলেই শুধু নতুন কপি মুছি; সরানো হয়ে গেলে কিছুই মুছি না
        if (!serverDone) Object.keys(pdfNew).forEach(function (id) { try { SCS.removeFile(pdfNew[id]); } catch (x) {} });
        fail(e); try { reloadAll(); } catch (x) {}
      });
    }, { same: fs.length > 0 });
  }
  X.moveSelected = function () { var rows = selectedRows(); if (!rows.length) return toast(LL('Select documents first', 'আগে ডকুমেন্ট মার্ক করুন'), 'er'); moveToOther(rows, []); };
  X.moveFolders = function (keys) { moveToOther([], folderSpecs(keys)); };


  /* ------------------------------------------------------------ Transfer Center: ওপরের মেনু থেকে — ফোল্ডার / ফাইল বেছে Export বা অন্য অ্যাপে Move, আর Import */
  X.openCenter = function () {
    var groups = allGroups().filter(function (g) { return g.name !== '(NO COMPANY)' && (g.reg || g.rows.length); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var fl = [];
    groups.forEach(function (g) {
      fl.push({ co: g.name, pj: '', label: g.name, lvl: 0 });
      var ps = {}; regPaths(g.name, '').forEach(function (p) { ps[p] = 1; });
      g.rows.forEach(function (r) { if (r.project) { var sg = wsNorm(r.project).split(' / '); for (var i = 1; i <= sg.length; i++) ps[sg.slice(0, i).join(' / ')] = 1; } });
      Object.keys(ps).sort().forEach(function (p) { fl.push({ co: g.name, pj: p, label: wsLeaf(p), lvl: wsNorm(p).split(' / ').length }); });
    });
    var docs = (S.list || []).filter(function (r) { return isPdfRow(r) || r.status === 'Saved' || r.status === 'Final'; });
    var selF = {}, selD = {};
    var mo = modal('<h3>⇄ ' + E(LL('Export · Import · Move', 'এক্সপোর্ট · ইম্পোর্ট · মুভ')) + '</h3>' +
      '<div class="muted" style="margin-top:4px">' + E(LL('Tick folders (with all their sub-folders and files) and / or individual files.', 'ফোল্ডার (সাব-ফোল্ডার ও সব ফাইলসহ) এবং / অথবা আলাদা ফাইল টিক দিন।')) + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px"><button class="btn pk" data-xc="exp">⬇ ' + E(LL('Export (ZIP)', 'এক্সপোর্ট (ZIP)')) + '</button><button class="btn pk" data-xc="mv">⇄ ' + E(LL('Move to ', 'মুভ → ')) + E(NAMES[OTHER]) + '</button><button class="btn" data-xc="imp">⬆ ' + E(LL('Import (ZIP / folder / files)', 'ইম্পোর্ট (ZIP / ফোল্ডার / ফাইল)')) + '</button><b id="xcN" style="margin-left:auto;align-self:center"></b></div>' +
      '<input class="inp" id="xcq" placeholder="' + E(LL('Search folders and files…', 'ফোল্ডার ও ফাইল খুঁজুন…')) + '" style="margin-top:10px">' +
      '<div id="xcl" style="margin-top:8px;max-height:48vh;overflow:auto;border:1px solid var(--line,#e2e8f0);border-radius:10px;padding:6px"></div>' +
      '<div class="foot"><button class="btn" data-xc="x">' + E(t('cancel')) + '</button></div>');
    var box = mo.box.querySelector('#xcl'), inp = mo.box.querySelector('#xcq'), cnt = mo.box.querySelector('#xcN');
    var draw = function () {
      var q = inp.value.trim().toLowerCase();
      var fh = fl.filter(function (f) { return !q || (f.co + ' ' + f.pj).toLowerCase().indexOf(q) >= 0; }).map(function (f) {
        var k = fkey(f.co, f.pj); return '<label style="display:flex;gap:8px;align-items:center;padding:5px 4px;padding-left:' + (4 + f.lvl * 16) + 'px;cursor:pointer"><input type="checkbox" data-xcf="' + E(k) + '"' + (selF[k] ? ' checked' : '') + '><span>📁 ' + E(f.label) + '</span></label>';
      }).join('');
      var dh = docs.filter(function (r) { return !q || [r.no, r.title, r.subject, r.company, r.project].join(' ').toLowerCase().indexOf(q) >= 0; }).slice(0, 150).map(function (r) {
        return '<label style="display:flex;gap:8px;align-items:center;padding:5px 4px;cursor:pointer"><input type="checkbox" data-xcd="' + E(r.id) + '"' + (selD[r.id] ? ' checked' : '') + '><span>' + (isPdfRow(r) ? '📄 ' : '📝 ') + E((isPdfRow(r) ? (r.title || r.subject) : (r.no + ' · ' + (r.title || r.subject || ''))) || '') + ' <small class="muted">— ' + E(r.company + (r.project ? ' / ' + r.project : '')) + '</small></span></label>';
      }).join('');
      box.innerHTML = '<div style="font-weight:800;font-size:12px;color:#64748b;padding:4px">' + E(LL('FOLDERS', 'ফোল্ডার')) + '</div>' + (fh || '<div class="muted" style="padding:6px">—</div>') +
        '<div style="font-weight:800;font-size:12px;color:#64748b;padding:8px 4px 4px">' + E(LL('FILES', 'ফাইল')) + '</div>' + (dh || '<div class="muted" style="padding:6px">—</div>');
      cnt.textContent = (Object.keys(selF).length + Object.keys(selD).length) + ' ' + LL('selected', 'টি মার্ক');
    };
    draw(); inp.addEventListener('input', draw);
    mo.box.addEventListener('change', function (e) {
      var a = e.target.getAttribute('data-xcf'), d = e.target.getAttribute('data-xcd');
      if (a) { if (e.target.checked) selF[a] = 1; else delete selF[a]; }
      if (d) { if (e.target.checked) selD[d] = 1; else delete selD[d]; }
      cnt.textContent = (Object.keys(selF).length + Object.keys(selD).length) + ' ' + LL('selected', 'টি মার্ক');
    });
    mo.box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-xc]'); if (!b) return; var k = b.getAttribute('data-xc');
      var fk = Object.keys(selF), dk = Object.keys(selD);
      if (k === 'x') return mo.close();
      if (k === 'imp') { mo.close(); return X.importHere('', ''); }
      if (!fk.length && !dk.length) return toast(LL('Tick a folder or a file first', 'আগে ফোল্ডার বা ফাইল টিক দিন'), 'er');
      mo.close();
      var rows = docs.filter(function (r) { return selD[r.id]; });
      if (k === 'mv') return moveToOther(rows, folderSpecs(fk));
      var fs = folderSpecs(fk), items = [], dirs = [];
      fs.forEach(function (f) {
        var root = segSafe(leafOf(f));
        rowsIn(f.co, f.pj).forEach(function (r) { var rel = relPath(r.project, f.pj); items.push({ dir: root + (rel ? '/' + rel.split('/').map(function (x) { return x.trim(); }).join('/') : ''), row: r, id: r.id }); });
        dirs.push(root); regPaths(f.co, f.pj).forEach(function (p) { var rel = relPath(p, f.pj); if (rel) dirs.push(root + '/' + rel.split('/').map(function (x) { return x.trim(); }).join('/')); });
      });
      var have = {}; items.forEach(function (i2) { have[i2.id] = 1; });
      rows.forEach(function (r) { if (!have[r.id]) items.push({ dir: [up(r.company)].concat(pathSegs(r.project)).join('/'), row: r, id: r.id }); });
      collect(items, dirs).then(function (o) { finish(o.files, o.bad, (items.length + dirs.length > 1 ? 'SCS_export_' : 'SCS_') + new Date().toISOString().slice(0, 10)); }).catch(fail);
    });
  };

  /* ------------------------------------------------------------ UI */
  function css() {
    if (document.getElementById('wsxCss')) return;
    var st = document.createElement('style'); st.id = 'wsxCss';
    st.textContent = '#wsxSel{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px;padding:8px 10px;border-radius:12px;background:rgba(219,39,119,.08);border:1px solid rgba(219,39,119,.35)}#wsxSel b{margin-right:auto}' +
      '#wsfMenu [data-xf]{display:flex;gap:9px;align-items:center;width:100%;padding:9px 11px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600;background:none;border:0;color:inherit;text-align:left}#wsfMenu [data-xf]:hover{background:rgba(219,39,119,.1)}' +
      '@media print{#wsxSel{display:none!important}}';
    document.head.appendChild(st);
  }
  function selBar() {
    var b = document.getElementById('companiesBody'); if (!b) return;
    var bar = document.getElementById('wsxSel'), n = Object.keys(SELQ || {}).filter(function (k) { return SELQ[k]; }).length;
    if (!CV.co || !n) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'wsxSel'; bar.className = 'no-print';
      var at = b.querySelector('.qgrid') || b.querySelector('.tbl-wrap') || b.querySelector('.qtiles');
      if (at) at.parentNode.insertBefore(bar, at); else return;
    }
    bar.innerHTML = '<b>' + n + ' ' + E(LL('selected', 'টি মার্ক করা')) + '</b>' +
      '<button class="btn sm pk" data-xf="dsel">⬇ ' + E(LL('Download (Word / ZIP)', 'ডাউনলোড (Word / ZIP)')) + '</button>' +
      '<button class="btn sm" data-xf="msel">⇄ ' + E(LL('Move to ', 'সরান → ')) + E(NAMES[OTHER]) + '</button>';
  }
  function navPill() {
    var nav = document.querySelector('nav.nav'); if (!nav || nav.querySelector('[data-xf="center"]')) return;
    var imp = nav.querySelector('[data-view="Import"]');
    var h = '<button class="pill" data-xf="center" title="' + E(LL('Export / Import / Move folders and files', 'ফোল্ডার ও ফাইল এক্সপোর্ট / ইম্পোর্ট / মুভ')) + '"><span>⇄ ' + E(LL('Export / Move', 'এক্সপোর্ট / মুভ')) + '</span></button>';
    if (imp) imp.insertAdjacentHTML('afterend', h); else nav.insertAdjacentHTML('afterbegin', h);
  }
  function decorate() {
    try { navPill(); } catch (e) {}
    var b = document.getElementById('companiesBody'); if (!b) return; css();
    if (!CV.co) {
      var acts = b.querySelector('.wsacts');
      if (acts && !acts.querySelector('[data-xf="rimp"]')) acts.insertAdjacentHTML('afterbegin', '<button type="button" class="btn" data-xf="rimp" title="' + E(LL('Import a folder / ZIP (with sub-folders)', 'ফোল্ডার / ZIP ইম্পোর্ট (সাব-ফোল্ডারসহ)')) + '">⬆ ' + E(LL('Import folder / ZIP', 'ফোল্ডার / ZIP ইম্পোর্ট')) + '</button>');
    } else if (CV.co !== '(NO COMPANY)') {
      var bar = b.querySelector('.wsbar-r');
      if (bar && !bar.querySelector('[data-xf="imp"]')) bar.insertAdjacentHTML('afterbegin',
        '<button type="button" class="btn sm" data-xf="imp" title="' + E(LL('Import Word / PDF / folder / ZIP into this folder', 'এই ফোল্ডারে Word / PDF / ফোল্ডার / ZIP ইম্পোর্ট')) + '">⬆ ' + E(LL('Import', 'ইম্পোর্ট')) + '</button>' +
        '<button type="button" class="btn sm" data-xf="dl" title="' + E(LL('Download this folder with its sub-folders (ZIP)', 'এই ফোল্ডার সাব-ফোল্ডারসহ ডাউনলোড (ZIP)')) + '">⬇ ' + E(LL('Download folder', 'ফোল্ডার ডাউনলোড')) + '</button>' +
        '<button type="button" class="btn sm pk" data-xf="mcur" title="' + E(LL('Move this folder (with documents, PDFs and sub-folders) to ', 'এই ফোল্ডার (ডকুমেন্ট, PDF, সাব-ফোল্ডারসহ) সরান → ')) + E(NAMES[OTHER]) + '">⇄ ' + E(LL('Send to ', 'পাঠান → ')) + E(NAMES[OTHER]) + '</button>');
    }
    selBar();
    var fb = document.getElementById('wsfBar');
    if (fb && !fb.querySelector('[data-xf="fdl"]')) {
      var anchor = fb.querySelector('[data-wsf="bmv"]');
      var html = '<button class="btn sm" data-xf="fdl">⬇ ' + E(LL('Download', 'ডাউনলোড')) + '</button><button class="btn sm" data-xf="fmv">⇄ ' + E(NAMES[OTHER]) + '</button>';
      if (anchor) anchor.insertAdjacentHTML('afterend', html); else fb.insertAdjacentHTML('beforeend', html);
    }
  }
  if (typeof wsAfter === 'function') {
    var _wa = wsAfter;
    wsAfter = function () { var o = _wa.apply(this, arguments); try { decorate(); } catch (e) {} return o; };
  }
  if (typeof wsfBar === 'function') {
    var _fb = wsfBar;
    wsfBar = function () { var o = _fb.apply(this, arguments); try { decorate(); } catch (e) {} return o; };
  }
  if (typeof wsfMenu === 'function') {
    var _fm = wsfMenu;
    wsfMenu = function (anchor, k) {
      var o = _fm.apply(this, arguments), m = document.getElementById('wsfMenu');
      if (m && !m.querySelector('[data-xf]')) {
        var it = function (a, icon, label) { return '<button type="button" data-xf="' + a + '" data-k="' + E(k) + '">' + icon + '<span>' + E(label) + '</span></button>'; };
        var hr = m.querySelector('hr');
        var html = it('mdl', '⬇', LL('Download folder (ZIP)', 'ফোল্ডার ডাউনলোড (ZIP)')) + it('mimp', '⬆', LL('Import into this folder', 'এই ফোল্ডারে ইম্পোর্ট')) + it('mapp', '⇄', LL('Move to ', 'সরান → ') + NAMES[OTHER]);
        if (hr) hr.insertAdjacentHTML('beforebegin', html); else m.insertAdjacentHTML('beforeend', html);
        var r = anchor.getBoundingClientRect(), hgt = m.offsetHeight;
        m.style.top = (r.bottom + hgt + 8 > window.innerHeight ? Math.max(6, r.top - hgt - 4) : r.bottom + 4) + 'px';
      }
      return o;
    };
  }
  document.addEventListener('change', function (e) { if (e.target && e.target.matches && e.target.matches('[data-sel],[data-selall]')) setTimeout(function () { try { selBar(); } catch (x) {} }, 30); }, true);
  document.addEventListener('click', function (e) {
    var x = e.target.closest && e.target.closest('[data-xf]'); if (!x) return;
    e.preventDefault(); e.stopPropagation();
    var a = x.getAttribute('data-xf'), k = x.getAttribute('data-k') || '';
    try { wsfCloseMenu(); } catch (er) {}
    if (a === 'center') return X.openCenter();
    if (a === 'dsel') return X.downloadSelected();
    if (a === 'msel') return X.moveSelected();
    if (a === 'imp') return X.importHere(CV.co, CV.pj || '');
    if (a === 'rimp') return X.importHere('', '');
    if (a === 'dl') return X.downloadFolders([fkey(CV.co, CV.pj || '')]);
    if (a === 'mcur') return X.moveFolders([fkey(CV.co, CV.pj || '')]);
    if (a === 'fdl') return X.downloadFolders(Object.keys(WSF.sel));
    if (a === 'fmv') return X.moveFolders(Object.keys(WSF.sel));
    var f = wsfParse(k);
    if (a === 'mdl') return X.downloadFolders([k]);
    if (a === 'mimp') return X.importHere(f.co, f.pj);
    if (a === 'mapp') return X.moveFolders([k]);
  }, true);
  try { new MutationObserver(function () { try { navPill(); } catch (e) {} }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  try { navPill(); if (document.getElementById('companiesBody') && S.view === 'Companies') decorate(); } catch (e) {}
})();
