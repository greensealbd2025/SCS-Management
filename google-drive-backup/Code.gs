/**
 * SCS Management - Google Drive backup receiver (Google Apps Script) - v17
 *
 * One-time setup:
 *  1. Open https://script.google.com -> New project -> delete everything -> paste this whole code.
 *  2. TOKEN below must match Admin Console > Backup (the copied code already has it).
 *  3. At the top choose the function "authorize" -> Run -> allow access to Google Drive.
 *  4. Deploy -> New deployment -> type: Web app
 *       Execute as: Me      Who has access: Anyone      -> Deploy -> copy the Web app URL.
 *  5. In Admin Console > Backup paste that URL and your Drive folder link -> Save connection.
 * After changing this code: Deploy -> Manage deployments -> (pencil) -> Version: New version -> Deploy.
 *
 * What it does: every app's backup goes to its own sub-folder ("SCS Backup - <app>").
 * Big files arrive in 8 MB pieces and are joined by Google Drive (resumable upload).
 */
var TOKEN = 'PASTE-THE-TOKEN-FROM-ADMIN-CONSOLE';

function doPost(e) {
  try {
    var q = JSON.parse(e.postData.contents);
    if (!q.token || q.token !== TOKEN) return out_({ ok: false, error: 'Wrong token' });
    if (q.op === 'begin') return out_(begin_(q));
    if (q.op === 'chunk') return out_(chunk_(q));
    if (q.op === 'keep') return out_({ ok: true, removed: keep_(sub_(q.folderId, q.sub), q.prefix, Number(q.keep) || 0) });
    if (q.op === 'ping') return out_({ ok: true, v: 17 });
    // old style: the whole JSON at once
    if (!q.folderId) return out_({ ok: false, error: 'Drive folder is missing' });
    var folder = DriveApp.getFolderById(q.folderId);
    var name = q.filename || ('SCS-backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json');
    var file = folder.createFile(Utilities.newBlob(JSON.stringify(q.data), 'application/json', name));
    if (Number(q.keep) > 0) keep_(folder, 'SCS-backup-', Number(q.keep));
    return out_({ ok: true, id: file.getId(), name: name, size: file.getSize() });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

/* Start a new upload: Google Drive resumable session */
function begin_(q) {
  var folder = sub_(q.folderId, q.sub);
  var r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true', {
    method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': q.mime || 'application/gzip' },
    payload: JSON.stringify({ name: q.name, parents: [folder.getId()], mimeType: q.mime || 'application/gzip' })
  });
  if (r.getResponseCode() !== 200) return { ok: false, error: 'Drive ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 300) };
  var h = r.getAllHeaders(), loc = '';
  Object.keys(h).forEach(function (k) { if (k.toLowerCase() === 'location') loc = h[k]; });
  if (!loc) return { ok: false, error: 'Drive did not give an upload address' };
  var sid = Utilities.getUuid();
  CacheService.getScriptCache().put('s_' + sid, loc, 21600);
  return { ok: true, sid: sid };
}

/* One piece (base64) to Drive; the last piece creates the file */
function chunk_(q) {
  var url = CacheService.getScriptCache().get('s_' + q.sid);
  if (!url) return { ok: false, error: 'Upload session expired - run the backup again' };
  var bytes = q.data ? Utilities.base64Decode(q.data) : [];
  var start = Number(q.offset) || 0, total = q.last ? String(start + bytes.length) : '*';
  var range = bytes.length ? 'bytes ' + start + '-' + (start + bytes.length - 1) + '/' + total : 'bytes */' + total;
  var opt = { method: 'put', contentType: 'application/octet-stream', headers: { 'Content-Range': range }, muteHttpExceptions: true };
  if (bytes.length) opt.payload = bytes;
  var r = UrlFetchApp.fetch(url, opt), c = r.getResponseCode();
  if (c === 308) return { ok: true };
  if (c === 200 || c === 201) {
    var j = JSON.parse(r.getContentText() || '{}');
    CacheService.getScriptCache().remove('s_' + q.sid);
    return { ok: true, done: true, id: j.id, name: j.name };
  }
  return { ok: false, error: 'Drive ' + c + ': ' + r.getContentText().slice(0, 300) };
}

/* The app's sub-folder inside the backup folder (created if missing) */
function sub_(folderId, name) {
  var root = DriveApp.getFolderById(folderId);
  if (!name) return root;
  var it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

/* Keep only the newest "keep" files whose name starts with prefix */
function keep_(folder, prefix, keep) {
  if (!(keep > 0)) return 0;
  var list = [], it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (f.getName().indexOf(prefix) === 0) list.push(f); }
  list.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  list.slice(keep).forEach(function (f) { f.setTrashed(true); });
  return Math.max(0, list.length - keep);
}

function doGet() {
  return out_({ ok: true, service: 'SCS Management backup receiver', v: 17 });
}

/* Run this once and allow access */
function authorize() {
  DriveApp.getRootFolder().getName();
  UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/about?fields=user', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  Logger.log('Authorized. Now: Deploy -> New deployment -> Web app.');
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
