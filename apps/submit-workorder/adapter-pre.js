/* SCS Submit Workorder — আগে-চলা অ্যাডাপ্টার: পিন লগইন স্ক্রিন ছাড়া সরাসরি (SCS অ্যাকাউন্ট), ডিফল্ট ইংরেজি */
(function () {
  var P = 'scswo_';
  try {
    var v = localStorage.getItem(P + 'sess'), cur = null;
    try { cur = v ? JSON.parse(decodeURIComponent(escape(atob(v)))) : null; } catch (e) {}
    if (!cur || cur.p !== 'scs-account') localStorage.setItem(P + 'sess', btoa(unescape(encodeURIComponent(JSON.stringify({ p: 'scs-account' })))));
    if (!localStorage.getItem(P + 'lang')) localStorage.setItem(P + 'lang', 'en');
  } catch (e) {}
  // পিন-লগইন স্ক্রিন বিল্ডের সময়ই বাদ (patches.json); খোলার সময় SCS এর খোলার স্ক্রিন দেখায়
})();
/* খোলার সময় একটাই লোডিং: অ্যাপের নিজেরটা থাকে, SCS এর ঘুরন্ত চাকা আর "খুলছে…" লেখা দেখায় না */
(function () {
  var st = document.createElement('style');
  st.textContent = '#login [data-scs-start-box] .sp,#login [data-scs-start-box] p{display:none!important}#login [data-scs-start-box]{background:transparent!important}';
  (document.head || document.documentElement).appendChild(st);
})();

/* v70: উপরের বারে ভার্সন লেখা আর সার্চ বাটন নেই (Ctrl+K আর টুলবারের 🔍 আগের মতো); খোলার সময় কোনো লেখা নেই */
(function () {
  var st = document.createElement('style');
  st.textContent = '#gsTopBtn,.v6tag{display:none!important}#login [data-scs-start-box] .sp,#login [data-scs-start-box] p{display:none!important}#login [data-scs-start-box]{background:transparent!important}';
  (document.head || document.documentElement).appendChild(st);
})();
/* v70: compact one-line page headers (title/search/buttons) in the Workorder / Import / History pages */
(function () {
  var st = document.createElement('style');
  var C = '#companiesBody', A = '#archiveBody', I = '#importBody';
  var bodies = C + ',' + A;
  var head = C + '>.row:first-child:has(>.h1),' + C + '>.row:first-child:has(>.h1)~.row,' + A + '>.row:first-child:has(>.h1),' + A + '>.row:first-child:has(>.h1)~.row';
  st.textContent = '@media screen{' +
    bodies + '{display:flex;flex-wrap:wrap;align-items:center;align-content:flex-start;column-gap:6px;row-gap:6px;padding:6px 12px}' +
    C + '>*,' + A + '>*{flex:1 1 100%;min-width:0;order:3;margin-top:0!important}' +
    head + '{display:contents}' +
    head.split(',').map(function (s) { return s + '>*'; }).join(',') + '{order:1;margin:0!important}' +
    C + '>.row:first-child:has(>.h1)>:not(.h1),' + A + '>.row:first-child:has(>.h1)>:not(.h1){order:2;margin-left:auto!important;display:flex;gap:6px;flex-wrap:wrap}' +
    C + ' .row:first-child>.h1,' + A + '>.row:first-child>.h1{font-size:0}' + C + ' .row:first-child>.h1 .badge{font-size:12px;margin:0!important}' +
    C + ' #coq,' + A + ' #hq{flex:1 1 150px!important;max-width:300px}' + C + ' #cosort,' + A + ' #hst{width:auto!important;flex:0 0 auto}' +
    bodies + ',' + I + '{--scs-h:30px}' +
    '#companiesBody .btn,#archiveBody .row>.btn,#archiveBody .row .row>.btn,#importBody .row .btn{min-height:30px;padding-top:3px;padding-bottom:3px;font-size:12.5px}' +
    '#coq,#cosort,#hq,#hst,#impq{height:30px!important;padding-top:2px!important;padding-bottom:2px!important;font-size:13px}' +
    C + '>.tbl-wrap>table,' + A + '>.tbl-wrap>table,' + I + '>.tbl-wrap>table{margin-top:0!important}' +
    /* Import page: tabs + search + buttons share one line */
    '#vImport.view.on{display:flex;flex-wrap:wrap;align-items:center;align-content:flex-start;gap:6px;max-width:1150px;margin:0 auto;padding:6px 12px}' +
    '#vImport.on>#impTabs{flex:0 0 auto;margin:0!important;padding:0!important;order:0}' +
    '#vImport.on>#pdfBody{flex:1 1 100%;margin:0;padding:0;order:3}' +
    '#vImport.on>' + I + '{display:contents}' +
    I + '>*{flex:1 1 100%;order:3;margin:0!important}' +
    I + '>.row:first-child,' + I + '>.row:first-child>.row:first-child{display:contents}' +
    I + '>.row:first-child .h1{display:none}' +
    '#impq{flex:1 1 120px;order:1;min-width:0}' +
    I + '>.row:first-child>.row:last-child{order:2;flex:0 0 auto;margin-left:auto!important;display:flex;gap:6px;flex-wrap:wrap}' +
    '#impTabs .pf-tabs{padding:2px!important;border-radius:10px!important}#impTabs button{padding:4px 10px!important;border-radius:8px!important;font-size:12.5px}' +
    '#dropz{padding:8px 12px!important}#dropz .muted{margin-top:2px!important}' +
    '#adminBody>.row:first-child{padding-top:5px!important;padding-bottom:5px!important;min-height:0!important}' +
    '}';
  (document.head || document.documentElement).appendChild(st);
})();