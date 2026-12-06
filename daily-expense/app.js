/* daily-expense UI — Apps Script Index.html থেকে (tools/build-app.ps1) */
if(!window.SCS_GAS_HOST){(function(){var k='scs_reload_daily-expense';try{if(!sessionStorage.getItem(k)){sessionStorage.setItem(k,'1');location.replace(location.pathname+'?r='+Date.now()+location.hash);return}}catch(e){}alert('This page is outdated: please upload the new apps/daily-expense/index.html to the site, then reload.\nপেজটা পুরনো: সাইটে নতুন apps/daily-expense/index.html আপলোড করে রিলোড করুন।')})();throw new Error('SCS: outdated index.html')}
try{sessionStorage.removeItem('scs_reload_daily-expense')}catch(e){}
var VOUCHER_BG="voucher-form.svg?v=42";
var ICONS={"table":"<path d=\"M12 3v18\" /><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /><path d=\"M3 9h18\" /><path d=\"M3 15h18\" />","circle":"<circle cx=\"12\" cy=\"12\" r=\"10\" />","info":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M12 16v-4\" /><path d=\"M12 8h.01\" />","circle-alert":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\" /><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\" />","circle-check":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"m9 12 2 2 4-4\" />","check":"<path d=\"M20 6 9 17l-5-5\" />","file-pen-line":"<path d=\"m18 5-2.414-2.414A2 2 0 0 0 14.172 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2\" /><path d=\"M21.378 12.626a1 1 0 0 0-3.004-3.004l-4.01 4.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z\" /><path d=\"M8 18h1\" />","clock":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><polyline points=\"12 6 12 12 16 14\" />","undo-2":"<path d=\"M9 14 4 9l5-5\" /><path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11\" />","badge-check":"<path d=\"M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z\" /><path d=\"m9 12 2 2 4-4\" />","delete":"<path d=\"M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z\" /><path d=\"m12 9 6 6\" /><path d=\"m18 9-6 6\" />","globe":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\" /><path d=\"M2 12h20\" />","lock":"<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\" /><path d=\"M7 11V7a5 5 0 0 1 10 0v4\" />","arrow-right":"<path d=\"M5 12h14\" /><path d=\"m12 5 7 7-7 7\" />","shield-check":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" /><path d=\"m9 12 2 2 4-4\" />","rotate-cw":"<path d=\"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8\" /><path d=\"M21 3v5h-5\" />","settings":"<path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\" /><circle cx=\"12\" cy=\"12\" r=\"3\" />","moon":"<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\" />","log-out":"<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\" /><polyline points=\"16 17 21 12 16 7\" /><line x1=\"21\" x2=\"9\" y1=\"12\" y2=\"12\" />","layers":"<path d=\"m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z\" /><path d=\"m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65\" /><path d=\"m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65\" />","list":"<path d=\"M3 12h.01\" /><path d=\"M3 18h.01\" /><path d=\"M3 6h.01\" /><path d=\"M8 12h13\" /><path d=\"M8 18h13\" /><path d=\"M8 6h13\" />","users":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /><circle cx=\"9\" cy=\"7\" r=\"4\" /><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /><path d=\"M16 3.13a4 4 0 0 1 0 7.75\" />","list-checks":"<path d=\"m3 17 2 2 4-4\" /><path d=\"m3 7 2 2 4-4\" /><path d=\"M13 6h8\" /><path d=\"M13 12h8\" /><path d=\"M13 18h8\" />","layout-dashboard":"<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\" /><rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\" />","file-plus":"<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\" /><path d=\"M14 2v4a2 2 0 0 0 2 2h4\" /><path d=\"M9 15h6\" /><path d=\"M12 18v-6\" />","receipt":"<path d=\"M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z\" /><path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8\" /><path d=\"M12 17.5v-11\" />","chevron-left":"<path d=\"m15 18-6-6 6-6\" />","calendar":"<path d=\"M8 2v4\" /><path d=\"M16 2v4\" /><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\" /><path d=\"M3 10h18\" />","chevron-right":"<path d=\"m9 18 6-6-6-6\" />","folder-open":"<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\" />","printer":"<path d=\"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2\" /><path d=\"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6\" /><rect x=\"6\" y=\"14\" width=\"12\" height=\"8\" rx=\"1\" />","loader-circle":"<path d=\"M21 12a9 9 0 1 1-6.219-8.56\" />","view":"<path d=\"M21 17v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2\" /><path d=\"M21 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2\" /><circle cx=\"12\" cy=\"12\" r=\"1\" /><path d=\"M18.944 12.33a1 1 0 0 0 0-.66 7.5 7.5 0 0 0-13.888 0 1 1 0 0 0 0 .66 7.5 7.5 0 0 0 13.888 0\" />","bell-ring":"<path d=\"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9\" /><path d=\"M10.3 21a1.94 1.94 0 0 0 3.4 0\" /><path d=\"M4 2C2.8 3.7 2 5.7 2 8\" /><path d=\"M22 8c0-2.3-.8-4.3-2-6\" />","trending-up":"<polyline points=\"22 7 13.5 15.5 8.5 10.5 2 17\" /><polyline points=\"16 7 22 7 22 13\" />","chart-column":"<path d=\"M3 3v16a2 2 0 0 0 2 2h16\" /><path d=\"M18 17V9\" /><path d=\"M13 17V5\" /><path d=\"M8 17v-3\" />","file-spreadsheet":"<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\" /><path d=\"M14 2v4a2 2 0 0 0 2 2h4\" /><path d=\"M8 13h2\" /><path d=\"M14 13h2\" /><path d=\"M8 17h2\" /><path d=\"M14 17h2\" />","pencil":"<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" /><path d=\"m15 5 4 4\" />","trash-2":"<path d=\"M3 6h18\" /><path d=\"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6\" /><path d=\"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2\" /><line x1=\"10\" x2=\"10\" y1=\"11\" y2=\"17\" /><line x1=\"14\" x2=\"14\" y1=\"11\" y2=\"17\" />","plus":"<path d=\"M5 12h14\" /><path d=\"M12 5v14\" />","check-check":"<path d=\"M18 6 7 17l-5-5\" /><path d=\"m22 10-7.5 7.5L13 16\" />","save":"<path d=\"M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z\" /><path d=\"M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7\" /><path d=\"M7 3v4a1 1 0 0 0 1 1h7\" />","send":"<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\" /><path d=\"m21.854 2.147-10.94 10.939\" />","triangle-alert":"<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\" /><path d=\"M12 9v4\" /><path d=\"M12 17h.01\" />","hand-coins":"<path d=\"M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17\" /><path d=\"m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9\" /><path d=\"m2 16 6 6\" /><circle cx=\"16\" cy=\"9\" r=\"2.9\" /><circle cx=\"6\" cy=\"5\" r=\"3\" />","pin":"<path d=\"M12 17v5\" /><path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\" />","circle-plus":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M8 12h8\" /><path d=\"M12 8v8\" />","arrow-down-wide-narrow":"<path d=\"m3 16 4 4 4-4\" /><path d=\"M7 20V4\" /><path d=\"M11 4h10\" /><path d=\"M11 8h7\" /><path d=\"M11 12h4\" />","arrow-up-narrow-wide":"<path d=\"m3 8 4-4 4 4\" /><path d=\"M7 4v16\" /><path d=\"M11 12h4\" /><path d=\"M11 16h7\" /><path d=\"M11 20h10\" />","user":"<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\" /><circle cx=\"12\" cy=\"7\" r=\"4\" />","pen-line":"<path d=\"M12 20h9\" /><path d=\"M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z\" />","signature":"<path d=\"m21 17-2.156-1.868A.5.5 0 0 0 18 15.5v.5a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1c0-2.545-3.991-3.97-8.5-4a1 1 0 0 0 0 5c4.153 0 4.745-11.295 5.708-13.5a2.5 2.5 0 1 1 3.31 3.284\" /><path d=\"M3 21h18\" />","redo-2":"<path d=\"m15 14 5-5-5-5\" /><path d=\"M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13\" />","eraser":"<path d=\"m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21\" /><path d=\"M22 21H7\" /><path d=\"m5 11 9 9\" />","eye":"<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\" /><circle cx=\"12\" cy=\"12\" r=\"3\" />","table-2":"<path d=\"M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18\" />","layout-grid":"<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\" />","sheet":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\" /><line x1=\"3\" x2=\"21\" y1=\"9\" y2=\"9\" /><line x1=\"3\" x2=\"21\" y1=\"15\" y2=\"15\" /><line x1=\"9\" x2=\"9\" y1=\"9\" y2=\"21\" /><line x1=\"15\" x2=\"15\" y1=\"9\" y2=\"21\" />","clipboard-check":"<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\" /><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\" /><path d=\"m9 14 2 2 4-4\" />","message-square-warning":"<path d=\"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z\" /><path d=\"M12 7v2\" /><path d=\"M12 13h.01\" />","key-round":"<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\" /><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />","database-backup":"<ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\" /><path d=\"M3 12a9 3 0 0 0 5 2.69\" /><path d=\"M21 9.3V5\" /><path d=\"M3 5v14a9 3 0 0 0 6.47 2.88\" /><path d=\"M12 12v4h4\" /><path d=\"M13 20a5 5 0 0 0 9-3 4.5 4.5 0 0 0-4.5-4.5c-1.33 0-2.54.54-3.41 1.41L12 16\" />","history":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\" /><path d=\"M3 3v5h5\" /><path d=\"M12 7v5l4 2\" />","cat":"<path d=\"M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z\" /><path d=\"M8 14v.5\" /><path d=\"M16 14v.5\" /><path d=\"M11.25 16.25h1.5L12 17l-.75-.75Z\" />","arrow-up":"<path d=\"m5 12 7-7 7 7\" /><path d=\"M12 19V5\" />","arrow-down":"<path d=\"M12 5v14\" /><path d=\"m19 12-7 7-7-7\" />","user-pen":"<path d=\"M11.5 15H7a4 4 0 0 0-4 4v2\" /><path d=\"M21.378 16.626a1 1 0 0 0-3.004-3.004l-4.01 4.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z\" /><circle cx=\"10\" cy=\"7\" r=\"4\" />","user-plus":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /><circle cx=\"9\" cy=\"7\" r=\"4\" /><line x1=\"19\" x2=\"19\" y1=\"8\" y2=\"14\" /><line x1=\"22\" x2=\"16\" y1=\"11\" y2=\"11\" />","tags":"<path d=\"m15 5 6.3 6.3a2.4 2.4 0 0 1 0 3.4L17 19\" /><path d=\"M9.586 5.586A2 2 0 0 0 8.172 5H3a1 1 0 0 0-1 1v5.172a2 2 0 0 0 .586 1.414L8.29 18.29a2.426 2.426 0 0 0 3.42 0l3.58-3.58a2.426 2.426 0 0 0 0-3.42z\" /><circle cx=\"6.5\" cy=\"9.5\" r=\".5\" fill=\"currentColor\" />","wallet":"<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\" /><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\" />","pen-tool":"<path d=\"M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z\" /><path d=\"m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18\" /><path d=\"m2.3 2.3 7.286 7.286\" /><circle cx=\"11\" cy=\"11\" r=\"2\" />","upload":"<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" /><polyline points=\"17 8 12 3 7 8\" /><line x1=\"12\" x2=\"12\" y1=\"3\" y2=\"15\" />","building-2":"<path d=\"M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z\" /><path d=\"M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2\" /><path d=\"M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2\" /><path d=\"M10 6h4\" /><path d=\"M10 10h4\" /><path d=\"M10 14h4\" /><path d=\"M10 18h4\" />","arrow-left":"<path d=\"m12 19-7-7 7-7\" /><path d=\"M19 12H5\" />","circle-dot":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><circle cx=\"12\" cy=\"12\" r=\"1\" />","type":"<polyline points=\"4 7 4 4 20 4 20 7\" /><line x1=\"9\" x2=\"15\" y1=\"20\" y2=\"20\" /><line x1=\"12\" x2=\"12\" y1=\"4\" y2=\"20\" />","download":"<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" /><polyline points=\"7 10 12 15 17 10\" /><line x1=\"12\" x2=\"12\" y1=\"15\" y2=\"3\" />","cloud-upload":"<path d=\"M12 13v8\" /><path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\" /><path d=\"m8 17 4-4 4 4\" />","infinity":"<path d=\"M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z\" />","external-link":"<path d=\"M15 3h6v6\" /><path d=\"M10 14 21 3\" /><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\" />","group":"<path d=\"M3 7V5c0-1.1.9-2 2-2h2\" /><path d=\"M17 3h2c1.1 0 2 .9 2 2v2\" /><path d=\"M21 17v2c0 1.1-.9 2-2 2h-2\" /><path d=\"M7 21H5c-1.1 0-2-.9-2-2v-2\" /><rect width=\"7\" height=\"5\" x=\"7\" y=\"7\" rx=\"1\" /><rect width=\"7\" height=\"5\" x=\"10\" y=\"12\" rx=\"1\" />","file-input":"<path d=\"M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4\" /><path d=\"M14 2v4a2 2 0 0 0 2 2h4\" /><path d=\"M2 15h10\" /><path d=\"m9 18 3-3-3-3\" />","x":"<path d=\"M18 6 6 18\" /><path d=\"m6 6 12 12\" />","calendar-days":"<path d=\"M8 2v4\" /><path d=\"M16 2v4\" /><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\" /><path d=\"M3 10h18\" /><path d=\"M8 14h.01\" /><path d=\"M12 14h.01\" /><path d=\"M16 14h.01\" /><path d=\"M8 18h.01\" /><path d=\"M12 18h.01\" /><path d=\"M16 18h.01\" />","calendar-range":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\" /><path d=\"M16 2v4\" /><path d=\"M3 10h18\" /><path d=\"M8 2v4\" /><path d=\"M17 14h-6\" /><path d=\"M13 18H7\" /><path d=\"M7 14h.01\" /><path d=\"M17 18h.01\" />"};
var DEFAULT_LOGO="data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Crect%20width%3D%2264%22%20height%3D%2264%22%20rx%3D%2214%22%20fill%3D%22white%22%2F%3E%3Ccircle%20cx%3D%2232%22%20cy%3D%2232%22%20r%3D%2226%22%20fill%3D%22none%22%20stroke%3D%22%23e5007d%22%20stroke-width%3D%225%22%2F%3E%3Ctext%20x%3D%2232%22%20y%3D%2238%22%20text-anchor%3D%22middle%22%20font-family%3D%22Arial%2Csans-serif%22%20font-size%3D%2218%22%20font-weight%3D%22700%22%20fill%3D%22%23334155%22%3ESCS%3C%2Ftext%3E%3C%2Fsvg%3E";
/* =====================================================================
 *  SCS Daily Expense - Frontend
 *  UI copied from SCS Monthly Report (same Tailwind classes / layout)
 * ===================================================================== */
var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
var MONTHS_BN = ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
var YEARS = (function(){ var y=new Date().getFullYear(), a=[]; for(var i=2023;i<=Math.max(2030,y+2);i++) a.push(i); return a; })();

var LS = { get:function(k){ try{return localStorage.getItem(k);}catch(e){return null;} }, set:function(k,v){ try{ if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v);}catch(e){} } };

var now0 = new Date();
var S = {
  token: LS.get('scs_exp_token') || '',
  role: LS.get('scs_exp_role') || '',
  lang: LS.get('scs_exp_lang') || 'en',
  dark: LS.get('scs_exp_dark') === '1',
  page: 'dashboard',
  boot: null,
  year: now0.getFullYear(), month: now0.getMonth()+1,
  pin: '', pinBusy: false,
  dash: null, dashDate: '',
  ne: { tab:'edit', vid:'', empId: '', date: '', title:'', v:null, drafts:null },
  f: { category:'', description:'', paymentMode:'Cash', amount:'', qty:'', rate:'', remarks:'' },
  all: { tab:'all', mode: 'month', view: (window.innerWidth<768?'cards':'table'), sort:'new', empId: '', status: 'All', date: '', from: '', to: '', data: null, loading: false, back:null },
  admin: { tab: 'queue', queue: null, log: null, emp: null, st: 'All', mode: 'month', sort: 'new' },
  modal: null,
  ddOpen: false
};

/* ------------------------------ i18n ------------------------------ */
var TX = {
  appName: ['SCS Daily Expense','SCS ডেইলি এক্সপেন্স'],
  enterPin: ['Enter Security PIN','সিকিউরিটি পিন দিন'],
  enterPinSub: ['Enter your PIN (user 4 digits, admin 4–8 digits)','আপনার পিন দিন (ইউজার ৪ ডিজিট, অ্যাডমিন ৪–৮ ডিজিট)'],
  authorize: ['Authorize & Enter','অনুমোদন করুন ও প্রবেশ করুন'],
  engine: ['SCS Enterprise Daily Expense & Voucher Engine','SCS এন্টারপ্রাইজ ডেইলি এক্সপেন্স ও ভাউচার সিস্টেম'],
  rights: ['© {y} Swarup Construction Solution (SCS). All Rights Reserved.','© {y} স্বরূপ কনস্ট্রাকশন সলিউশন (SCS)। সর্বস্বত্ব সংরক্ষিত।'],
  dashboard: ['Dashboard','ড্যাশবোর্ড'],
  newExpense: ['Add Expense','খরচ যোগ'],
  allExpenses: ['All Expenses','সকল খরচ'],
  admin: ['Admin','অ্যাডমিন'],
  export: ['Export','এক্সপোর্ট'],
  sync: ['Sync','সিঙ্ক'],
  logout: ['Logout','লগআউট'],
  dashSummary: ['Dashboard Summary','ড্যাশবোর্ড সারসংক্ষেপ'],
  dashSub: ['Live daily expense summary from Google Sheet','গুগল শিট থেকে লাইভ দৈনিক খরচের সারসংক্ষেপ'],
  newEntryBtn: ['New Expense Entry','নতুন খরচ এন্ট্রি'],
  todayLive: ["Today's Live Expense Overview",'আজকের লাইভ খরচের হিসাব'],
  todayLiveSub: ["Real-time audit of today's expense entries, submissions and approvals",'আজকের খরচ এন্ট্রি, সাবমিশন ও অ্যাপ্রুভালের রিয়েল-টাইম হিসাব'],
  date: ['Date','তারিখ'],
  tTotal: ["Today's Total Expense",'আজকের মোট খরচ'],
  tVouchers: ["Today's Vouchers",'আজকের ভাউচার'],
  tApproved: ['Approved Today','আজ অ্যাপ্রুভড'],
  tPending: ['Pending Approval','অ্যাপ্রুভালের অপেক্ষায়'],
  tReturned: ['Sent Back to User','সংশোধনে ফেরত'],
  tDraft: ['Draft (Not Submitted)','ড্রাফট (সাবমিট হয়নি)'],
  entries: ['Entries','এন্ট্রি'],
  vouchers: ['Vouchers','ভাউচার'],
  mExpense: ['Total Expense','মোট খরচ'],
  mApproved: ['Approved Amount','অ্যাপ্রুভড টাকা'],
  mPending: ['Pending Approval','অ্যাপ্রুভালের অপেক্ষায়'],
  mReturned: ['Returned for Correction','সংশোধনের জন্য ফেরত'],
  mDraft: ['Draft Amount','ড্রাফট টাকা'],
  mVouchers: ['Total Vouchers','মোট ভাউচার'],
  mEmployees: ['Active Employees','খরচকারী এমপ্লয়ি'],
  yExpense: ['Yearly Expense','বার্ষিক খরচ'],
  view: ['View →','দেখুন →'],
  submittedApproved: ['Submitted + Approved','সাবমিটেড + অ্যাপ্রুভড'],
  finalApproved: ['Final approved by admin','অ্যাডমিন কর্তৃক চূড়ান্ত অনুমোদিত'],
  waitingAdmin: ['Waiting for admin review','অ্যাডমিন রিভিউয়ের অপেক্ষায়'],
  needCorrection: ['User must correct & resubmit','ইউজার সংশোধন করে আবার সাবমিট করবে'],
  notSubmitted: ['Saved but not submitted','সেভ আছে কিন্তু সাবমিট হয়নি'],
  thisMonth: ['In this period','এই সময়ে'],
  withExpense: ['Employees with expense','যাদের খরচ আছে'],
  yearTotal: ['Year {y} total','{y} সালের মোট'],
  empWise: ['Employee-wise Expense','এমপ্লয়ি অনুযায়ী খরচ'],
  catWise: ['Category-wise Monthly Expense','ক্যাটাগরি অনুযায়ী মাসিক খরচ'],
  noData: ['No data','কোনো ডাটা নেই'],
  allReports: ['All Expense Reports','সকল খরচের রিপোর্ট'],
  recent: ['Recent Submitted Vouchers','সাম্প্রতিক সাবমিট করা ভাউচার'],
  viewAll: ['View All Expenses →','সকল খরচ দেখুন →'],
  voucherNo: ['Voucher No','ভাউচার নং'],
  empId: ['Employee ID','এমপ্লয়ি আইডি'],
  empName: ['Employee Name','এমপ্লয়ির নাম'],
  items: ['Items','আইটেম'],
  amount: ['Amount','টাকা'],
  status: ['Status','স্ট্যাটাস'],
  action: ['Action','অ্যাকশন'],
  Draft: ['Draft','ড্রাফট'], Submitted: ['Pending','পেন্ডিং'], Returned: ['Sent Back','ফেরত পাঠানো'], Approved: ['Approved','অ্যাপ্রুভড'],
  r1: ['All Vouchers','সব ভাউচার'], r2: ['Pending','পেন্ডিং'], r3: ['Sent Back','ফেরত পাঠানো'],
  r4: ['Accepted','অ্যাকসেপ্টেড'], r5: ['Employee-wise','এমপ্লয়ি অনুযায়ী'], r6: ['Drafts','ড্রাফট'],
  r7: ['Item Details','আইটেম বিস্তারিত'],
  newExpTitle: ['NEW EXPENSE (DRAFT)','নতুন খরচ (ড্রাফট)'],
  selectEmp: ['Select Employee','এমপ্লয়ি সিলেক্ট করুন'],
  selectEmpHint: ['Select name or ID — the other one fills automatically','নাম অথবা আইডি সিলেক্ট করুন — অন্যটি অটোমেটিক চলে আসবে'],
  chooseName: ['— Select name —','— নাম সিলেক্ট করুন —'],
  chooseId: ['— Select ID —','— আইডি সিলেক্ট করুন —'],
  expDate: ['Expense Date','খরচের তারিখ'],
  designation: ['Designation','পদবি'],
  mobile: ['Mobile','মোবাইল'],
  noEmp: ['No employee set up yet. Ask admin to add employees from Admin › Employee Setup.','এখনো কোনো এমপ্লয়ি সেটআপ করা হয়নি। অ্যাডমিন › Employee Setup থেকে এমপ্লয়ি যোগ করুন।'],
  pickEmpFirst: ['Select an employee to start writing today\'s expenses.','আজকের খরচ লেখা শুরু করতে এমপ্লয়ি সিলেক্ট করুন।'],
  addExpense: ['Add Expense','খরচ যোগ করুন'],
  updateExpense: ['Update Expense','খরচ আপডেট করুন'],
  cancel: ['Cancel','বাতিল'],
  category: ['Category / Head','খাত / ক্যাটাগরি'],
  description: ['Description','বিবরণ'],
  payMode: ['Payment Mode','পেমেন্ট মাধ্যম'],
  remarks: ['Remarks','মন্তব্য'],
  descPh: ['e.g. Rickshaw fare office to site','যেমন: অফিস থেকে সাইট রিকশা ভাড়া'],
  draftItems: ['Expense List','খরচের তালিকা'],
  noItems: ['No expense added yet. Add your first expense above.','এখনো কোনো খরচ যোগ করা হয়নি। উপরে প্রথম খরচ যোগ করুন।'],
  total: ['Total','মোট'],
  totalExpense: ['TOTAL EXPENSE =','মোট খরচ ='],
  inWord: ['In Word:','কথায়:'],
  autoSaved: ['Saved as draft automatically','অটোমেটিক ড্রাফট হিসেবে সেভ হয়েছে'],
  submitPin: ['Submit with PIN','পিন দিয়ে সাবমিট করুন'],
  print: ['Generate Voucher','ভাউচার জেনারেট'],
  deleteDraft: ['Delete Draft','ড্রাফট ডিলিট'],
  returnedBanner: ['Sent back by admin for correction. Edit and submit again.','অ্যাডমিন সংশোধনের জন্য ফেরত পাঠিয়েছেন। এডিট করে আবার সাবমিট করুন।'],
  adminNote: ['Admin note','অ্যাডমিনের মন্তব্য'],
  dayOther: ['Already submitted for this date','এই তারিখে আগেই সাবমিট করা ভাউচার'],
  openDrafts: ['Open Drafts / Returned','খোলা ড্রাফট / ফেরত আসা'],
  open: ['Open','খুলুন'],
  lockedMsg: ['Submitted vouchers are locked. You can only view & print them.','সাবমিট করা ভাউচার লক থাকে। শুধু দেখা ও প্রিন্ট করা যাবে।'],
  newDraftMsg: ['A new draft will be created when you add the first expense.','প্রথম খরচ যোগ করলেই নতুন ড্রাফট তৈরি হবে।'],
  finalSubmit: ['Final Submit','ফাইনাল সাবমিট'],
  submitPinSub: ['Enter PIN to submit. After submit you cannot edit or delete.','সাবমিট করতে পিন দিন। সাবমিটের পর আর এডিট/ডিলিট করা যাবে না।'],
  allTitle: ['ALL EXPENSES','সকল খরচ'],
  fDate: ['Date-wise','তারিখ অনুযায়ী'], fMonth: ['Month-wise','মাস অনুযায়ী'], fYear: ['Year-wise','বছর অনুযায়ী'], fLife: ['Lifetime','লাইফটাইম'], fRange: ['Date Range','তারিখের সীমা'],
  vList: ['Voucher List','ভাউচার তালিকা'], vEmp: ['Employee-wise','এমপ্লয়ি অনুযায়ী'], vItems: ['Item Details','আইটেম বিস্তারিত'],
  employee: ['Employee','এমপ্লয়ি'], allEmp: ['All Employees','সকল এমপ্লয়ি'],
  allStatus: ['All (Submitted + Approved + Returned)','সব (সাবমিটেড + অ্যাপ্রুভড + ফেরত)'],
  from: ['From','হতে'], to: ['To','পর্যন্ত'], year: ['Year','বছর'], month: ['Month','মাস'],
  reportType: ['Report Type','রিপোর্টের ধরন'], period: ['Period','সময়কাল'],
  apply: ['Load Report','রিপোর্ট দেখুন'],
  grandTotal: ['GRAND TOTAL =','সর্বমোট ='],
  csv: ['CSV','CSV'],
  edit: ['Edit','এডিট'], del: ['Delete','ডিলিট'], review: ['Review','রিভিউ'],
  approve: ['Approve','অ্যাপ্রুভ'], sendUser: ['Send Back to User','ইউজারের কাছে ফেরত পাঠান'],
  close: ['Close','বন্ধ'],
  adminTitle: ['Admin Control & System Settings','অ্যাডমিন কন্ট্রোল ও সিস্টেম সেটিংস'],
  adminSub: ['Approval control, Employee setup, Voucher & Security','অ্যাপ্রুভাল, এমপ্লয়ি সেটআপ, ক্যাটাগরি, ভাউচার ও সিকিউরিটি'],
  syncData: ['Sync Data','ডাটা সিঙ্ক'],
  a1: ['1. All Expenses','১. সকল খরচ'], a2: ['2. Employee Setup','২. এমপ্লয়ি সেটআপ'], a3: ['3. Categories','৩. ক্যাটাগরি'], a4n: ['3. Voucher & Signature','৩. ভাউচার ও সিগনেচার'], a5n: ['4. Security PIN','৪. সিকিউরিটি পিন'], a6n: ['6. Activity Log','৬. অ্যাক্টিভিটি লগ'], a7: ['5. Backup / Export / Import','৫. ব্যাকআপ / এক্সপোর্ট / ইমপোর্ট'],
  a4: ['4. Voucher & Signature','৪. ভাউচার ও সিগনেচার'], a5: ['5. Security PIN','৫. সিকিউরিটি পিন'], a6: ['6. Activity Log','৬. অ্যাক্টিভিটি লগ'],
  adminPin: ['Admin Security PIN','অ্যাডমিন সিকিউরিটি পিন'],
  adminPinSub: ['Enter PIN to access Admin','অ্যাডমিন প্যানেলে প্রবেশ করতে পিন দিন'],
  save: ['Save','সেভ করুন'],
  loading: ['Loading...','লোড হচ্ছে...'],
  queueEmpty: ['No voucher is waiting for approval.','অ্যাপ্রুভালের অপেক্ষায় কোনো ভাউচার নেই।'],
  submittedAt: ['Submitted At','সাবমিটের সময়'],
  approvedAt: ['Approved At','অ্যাপ্রুভের সময়'],
  printedOn: ['Printed on','প্রিন্টের সময়']
};
function t(k, vars){ var v = TX[k]; var s = v ? v[S.lang==='bn'?1:0] : k; if(vars) for(var x in vars) s = s.split('{'+x+'}').join(vars[x]); return s; }
function mName(m){ return (S.lang==='bn'?MONTHS_BN:MONTHS)[m-1]; }

/* ------------------------------ helpers ------------------------------ */
function h(s){ return String(s===undefined||s===null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function ic(name, cls){ var p = ICONS[name] || ICONS['circle']; return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-'+name+' '+(cls||'w-4 h-4')+'" aria-hidden="true">'+p+'</svg>'; }
function num(v){ var n = parseFloat(v); return isNaN(n)?0:n; }
function fmt(n){ n = num(n); var neg = n<0; n = Math.abs(n); var r = Math.round(n*100)/100; var parts = r.toFixed(r%1?2:0).split('.'); var x = parts[0]; var last3 = x.slice(-3), rest = x.slice(0,-3); if(rest) last3 = ','+last3; rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ','); return (neg?'-':'')+rest+last3+(parts[1]?'.'+parts[1]:''); }
function tk(n){ return '৳ '+fmt(n); }
function pad2(n){ return ('0'+n).slice(-2); }
function todayStr(){ var d=new Date(); return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
function dmy(s){ if(!s) return ''; var p=String(s).slice(0,10).split('-'); return p.length===3? p[2]+'-'+p[1]+'-'+p[0] : s; }
function emps(){ return (S.boot && S.boot.employees) || []; }
function empById(id){ var e = emps().filter(function(x){return x.id===id;}); return e[0]||null; }
function sett(){ return (S.boot && S.boot.settings) || { companyName:'Swarup Construction Solution', tagline:'Honesty is our Business Capital', categories:[], paymentModes:['Cash'], signatures:[], voucherTitle:'DAILY EXPENSE VOUCHER' }; }
function logoSrc(){ var l=sett().logo; return l ? (typeof signUrl==='function'?signUrl(l):l) : DEFAULT_LOGO; }
function isAdmin(){ return S.role==='admin'; }

/* Taka in words (Bangladeshi system) */
function inWords(amount){
  amount = Math.round(num(amount)*100)/100;
  var ones=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  var tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  function two(n){ return n<20?ones[n]:tens[Math.floor(n/10)]+(n%10?' '+ones[n%10]:''); }
  function three(n){ var hh=Math.floor(n/100), r=n%100; return (hh?ones[hh]+' Hundred'+(r?' ':''):'')+(r?two(r):''); }
  function conv(n){ if(n===0) return ''; var out=[]; var cr=Math.floor(n/10000000); n%=10000000; var lk=Math.floor(n/100000); n%=100000; var th=Math.floor(n/1000); n%=1000;
    if(cr) out.push(conv(cr)+' Crore'); if(lk) out.push(two(lk)+' Lakh'); if(th) out.push(two(th)+' Thousand'); if(n) out.push(three(n)); return out.join(' '); }
  var neg = amount<0; amount=Math.abs(amount);
  var taka=Math.floor(amount), paisa=Math.round((amount-taka)*100);
  var s = taka? conv(taka)+' Taka' : 'Zero Taka';
  if(paisa) s += ' and '+two(paisa)+' Paisa';
  return (neg?'Minus ':'')+s+' Only';
}

/* ------------------------------ server ------------------------------ */
function api(fn){
  var args = Array.prototype.slice.call(arguments,1);
  return new Promise(function(res, rej){
    if(typeof google==='undefined' || !google.script || !google.script.run){ rej(new Error('Google Apps Script সংযোগ নেই (Web App হিসেবে ডিপ্লয় করে খুলুন)।')); return; }
    var r = google.script.run.withSuccessHandler(res).withFailureHandler(function(err){
      var msg = (err && err.message) || String(err);
      if(msg.indexOf('AUTH:')>=0){ doLogout(true); toast(msg.replace(/^.*AUTH:\s*/,''),'error'); }
      rej(new Error(msg.replace(/^Error:\s*/,'').replace(/^Exception:\s*/,'')));
    });
    r[fn].apply(r, args);
  });
}
var busyCount = 0;
function busy(on){ busyCount += on?1:-1; if(busyCount<0) busyCount=0; var b=document.getElementById('scs-busy'); if(b) b.style.display = busyCount? 'block':'none'; }
function call(fn){ var a = arguments; busy(true); return api.apply(null, a).then(function(r){ busy(false); return r; }, function(e){ busy(false); toast(e.message,'error'); throw e; }); }

/* ------------------------------ toast ------------------------------ */
var toastTimer=null;
function toast(msg, type){
  var el = document.getElementById('toast-root'); if(!el) return;
  var c = type==='error' ? 'bg-rose-950/90 border-rose-700 text-rose-100' : type==='info' ? 'bg-slate-900/90 border-slate-700 text-slate-100' : 'bg-emerald-950/90 border-emerald-700 text-emerald-100';
  var i = type==='error' ? ic('circle-alert','w-4 h-4 text-rose-400') : type==='info' ? ic('info','w-4 h-4 text-sky-400') : ic('circle-check','w-4 h-4 text-emerald-500');
  el.innerHTML = '<div class="fixed bottom-5 right-5 z-[70] animate-slide-up pointer-events-none max-w-[90vw]"><div class="flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl border text-xs font-semibold '+c+'">'+i+'<span>'+h(msg)+'</span></div></div>';
  clearTimeout(toastTimer); toastTimer = setTimeout(function(){ el.innerHTML=''; }, 3500);
}

/* ------------------------------ status badge ------------------------------ */
function ticks(v){
  if(!v || v.status!=='Approved') return '';
  var n=(v.appr1At?1:0)+(v.appr2At?1:0); if(!n) n=1;
  return '<span title="'+n+'/2 approved" class="inline-flex items-center -space-x-2 text-emerald-600">'+ic('check','w-4 h-4 stroke-[3.5]')+(n>1?ic('check','w-4 h-4 stroke-[3.5]'):'')+'</span>';
}
function badge(st, v){
  /* Pending shows nothing; Approved shows only green ticks (one per approver) */
  if(st==='Submitted') return '';
  if(st==='Approved') return ticks(v||{status:'Approved', appr1At:1});
  var m = { Draft:'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600',
    Submitted:'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    Returned:'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    Approved:'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' };
  var i = { Draft:'file-pen-line', Submitted:'clock', Returned:'undo-2', Approved:'badge-check' };
  return '<span class="inline-flex items-center gap-1 text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-bold border whitespace-nowrap '+(m[st]||m.Draft)+'">'+ic(i[st]||'circle','w-3 h-3')+'<span>'+h(t(st))+'</span></span>'+ticks(v);
}

/* ------------------------------ layout ------------------------------ */
/* SCS: পিন-লগইন স্ক্রিন বাদ (SCS অ্যাকাউন্টই লগইন) */
function renderLogin(){ return SCS.startHTML(); }

/* update PIN dots and the go-button in place (no full re-render, so nothing jumps) */
function pinPaint(dotsId, pin, btnId){
  var box=document.getElementById(dotsId); if(!box) return;
  var on='bg-pink-600 scale-125 shadow-md shadow-pink-500/50', off='bg-slate-200 dark:bg-slate-700';
  var need=Math.max(4, pin.length);
  while(box.children.length<need){ var d=document.createElement('div'); d.className='w-4 h-4 rounded-full transition-all duration-150 '+off; box.appendChild(d); }
  while(box.children.length>need) box.removeChild(box.lastChild);
  for(var i=0;i<box.children.length;i++) box.children[i].className='w-4 h-4 rounded-full transition-all duration-150 '+(pin.length>i?on:off);
  var b=document.getElementById(btnId); if(b) b.disabled = pin.length<4;
}
function pinKey(k){
  if(S.pinBusy) return;
  if(k==='C') S.pin=''; else if(k==='B') S.pin=S.pin.slice(0,-1); else if(S.pin.length<8) S.pin+=k;
  pinPaint('pin-dots', S.pin, 'pin-go');
  clearTimeout(S.pinT);
  var apl=parseInt(LS.get('scs_apl')||'4',10);
  if(/^[0-9]$/.test(k) && S.pin.length>=4){ if(S.pin.length>=apl) doLogin(); else S.pinT=setTimeout(doLogin, 900); }
}
function doLogin(){
  if(S.pin.length<4 || S.pinBusy) return;
  S.pinBusy=true; render();
  api('login', S.pin).then(function(r){
    S.pinBusy=false;
    if(!r.ok){ S.pin=''; render(); toast(r.message || 'Invalid PIN','error'); return; }
    S.token=r.token; S.role=r.role; S.pin=''; LS.set('scs_exp_token',r.token); LS.set('scs_exp_role',r.role);
    toast(S.lang==='bn'?(r.role==='admin'?'স্বাগতম! অ্যাডমিন হিসেবে লগইন হয়েছে।':'স্বাগতম! সফলভাবে লগইন হয়েছে।'):(r.role==='admin'?'Welcome! Logged in as Admin.':'Welcome! Logged in successfully.'),'success');
    boot();
  }, function(e){ S.pinBusy=false; S.pin=''; render(); toast(e.message,'error'); });
}
function doLogout(silent){
  LS.set('scs_boot', null); S.boot=null; S.vview=null;
  if(S.token && !silent) api('logout', S.token).catch(function(){});
  S.token=''; S.role=''; S.boot=null; S.dash=null; S.all.data=null; S.admin.queue=null; S.modal=null; S.page='dashboard';
  LS.set('scs_exp_token',null); LS.set('scs_exp_role',null);
  render();
}
function toggleLang(){ S.lang = S.lang==='bn'?'en':'bn'; LS.set('scs_exp_lang',S.lang); render(); }
function toggleDark(){ S.dark=!S.dark; LS.set('scs_exp_dark',S.dark?'1':'0'); applyDark(); }
function applyDark(){ document.documentElement.classList.toggle('dark', S.dark); }

function hdrBtn(onclick, title, inner, extra){ return '<button type="button" onclick="'+onclick+'" title="'+h(title)+'" class="'+(extra||'flex items-center gap-1.5 px-2 sm:px-2.5 py-1')+' rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 active:scale-95 transition-all border border-white/25 cursor-pointer text-white">'+inner+'</button>'; }

function renderHeader(){
  var s = sett();
  return '<div class="no-print"><header class="no-print sticky top-0 z-40 w-full bg-pink-600 text-white shadow-md transition-colors duration-200"><div class="w-full px-2.5 sm:px-4 lg:px-6 min-h-11 py-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:gap-4">'+
   '<div class="flex items-center gap-2.5 sm:gap-3"><div class="bg-white text-slate-900 px-2 py-0.5 rounded-lg shadow-xs flex items-center gap-1.5 border border-pink-200 cursor-pointer" onclick="go(\'dashboard\')"><img alt="SCS Logo" class="w-6 h-6 rounded-full border border-pink-300 shrink-0 bg-white p-0.5 object-contain" src="'+h(logoSrc())+'"><span class="font-extrabold text-[13px] sm:text-sm tracking-tight whitespace-nowrap text-slate-900 font-sans">'+h(t('appName'))+'</span></div>'+
   '<div class="hidden lg:flex flex-col text-xs text-pink-100"><span class="font-bold text-white tracking-wide text-xs">'+h(s.companyName)+'</span><span class="text-[10px] text-pink-200 italic font-medium">"'+h(s.tagline)+'"</span></div></div>'+
   '<div class="flex flex-wrap items-center justify-end gap-1 sm:gap-2 ml-auto">'+
     (isAdmin()?'<span class="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-900/80 border border-white/20 text-white">'+ic('shield-check','w-3.5 h-3.5 text-emerald-400')+'ADMIN</span>':'')+
     hdrBtn('syncAll()', t('sync'), '<span id="sync-ic" class="inline-flex '+(S.syncing?'animate-spin':'')+'">'+ic('rotate-cw','w-3.5 h-3.5 text-white')+'</span>'+'<span class="hidden sm:inline">'+h(t('sync'))+'</span>')+
     hdrBtn('toggleLang()', S.lang==='bn'?'Switch to English':'বাংলায় পরিবর্তন করুন', ic('globe','w-3.5 h-3.5')+'<span class="font-bold">'+(S.lang==='bn'?'EN':'বাং')+'</span>')+
     hdrBtn('openSettings()', S.lang==='bn'?'সেটিংস':'Settings', ic('settings','w-3.5 h-3.5 text-white'), 'p-1.5')+
     hdrBtn('toggleDark()', 'Dark Mode', ic('moon','w-3.5 h-3.5 text-white'), 'p-1.5')+
     '<button type="button" onclick="doLogout()" title="'+h(t('logout'))+'" class="p-1.5 rounded-xl text-xs font-semibold bg-rose-700/80 hover:bg-rose-800 active:scale-95 transition-all border border-rose-500/40 cursor-pointer text-white">'+ic('log-out','w-3.5 h-3.5')+'</button>'+
   '</div></div></header></div>';
}

var NAV_BASE='flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-3 py-1.5 rounded-xl text-[10.5px] leading-tight sm:text-xs md:text-sm whitespace-nowrap font-semibold transition-all cursor-pointer active:scale-95 ';
var NAV_OFF='text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-slate-700';
var NAV_ON='bg-pink-600 text-white shadow-sm shadow-pink-600/30';
var NAV_OUT='bg-white dark:bg-slate-800 text-pink-600 dark:text-pink-400 border-2 border-pink-500 shadow-xs';
var CHIP_OFF='flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer active:scale-95 text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-pink-50 hover:text-pink-600 dark:hover:bg-slate-700 border border-slate-200/60 dark:border-slate-700';
var CHIP_ON='flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer active:scale-95 bg-pink-600 text-white shadow-xs font-bold scale-[1.02]';

var REPORTS = [
  { k:'r1', icon:'layers', color:'text-pink-600', set:{ view:'list', status:'All' } },
  { k:'r2', icon:'clock', color:'text-amber-600', set:{ view:'list', status:'Submitted' } },
  { k:'r4', icon:'badge-check', color:'text-emerald-600', set:{ view:'list', status:'Approved' } },
  { k:'r3', icon:'undo-2', color:'text-rose-600', set:{ view:'list', status:'Returned' } },
  { k:'r6', icon:'file-pen-line', color:'text-slate-600', set:{ view:'list', status:'Draft' } },
  { k:'r5', icon:'users', color:'text-blue-600', set:{ view:'emp', status:'All' } },
  { k:'r7', icon:'list-checks', color:'text-indigo-600', set:{ view:'items', status:'All' } }
];
function activeReport(){
  if(S.page!=='all') return '';
  var a=S.all;
  for(var i=0;i<REPORTS.length;i++){ var r=REPORTS[i].set; if(r.view===a.view && r.status===a.status) return REPORTS[i].k; }
  return '';
}

function renderNav(){
  var ar = activeReport();
  var mo=''; for(var m=1;m<=12;m++) mo+='<option value="'+m+'"'+(m===S.month?' selected':'')+' class="bg-white text-slate-900">'+mName(m)+'</option>';
  var yo=''; YEARS.forEach(function(y){ yo+='<option value="'+y+'"'+(y===S.year?' selected':'')+' class="bg-white text-slate-900">'+y+'</option>'; });
  var dd = '';
  if(S.ddOpen){
    dd = '<div class="absolute left-0 top-full mt-1.5 z-50 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-1.5 animate-slide-up">'+
      REPORTS.map(function(r){ return '<button type="button" onclick="openReport(\''+r.k+'\')" class="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-left cursor-pointer '+(ar===r.k?'bg-pink-50 text-pink-600 dark:bg-pink-950/40':'text-slate-700 dark:text-slate-200 hover:bg-pink-50 hover:text-pink-600 dark:hover:bg-slate-800')+'">'+ic(r.icon,'w-4 h-4 '+r.color)+'<span>'+h(t(r.k))+'</span></button>'; }).join('')+'</div>';
  }
  var chips = subChips();
  return '<div class="no-print"><nav class="no-print w-full bg-slate-50 dark:bg-slate-900 border-b border-slate-300 dark:border-slate-700 transition-colors shadow-xs"><div class="w-full px-3 sm:px-4 lg:px-6"><div class="flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-2 py-1.5 sm:py-2">'+
   '<div class="grid grid-cols-5 sm:flex items-center sm:flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto">'+
    '<button type="button" onclick="go(\'dashboard\')" class="'+NAV_BASE+(S.page==='dashboard'?NAV_ON:NAV_OFF)+'">'+ic('layout-dashboard','w-4 h-4')+'<span>'+h(t('dashboard'))+'</span></button>'+
    '<button type="button" onclick="newDraft()" class="'+NAV_BASE+(S.page==='new'?NAV_ON:NAV_OFF)+'">'+ic('file-plus','w-4 h-4 '+(S.page==='new'?'':'text-pink-600 dark:text-pink-400'))+'<span>'+h(t('newExpense'))+'</span></button>'+
    '<button type="button" onclick="expenseTab(\'all\')" class="'+NAV_BASE+(S.page==='all'?NAV_ON:NAV_OFF)+'">'+ic('receipt','w-4 h-4 '+(S.page==='all'?'':'text-pink-600 dark:text-pink-400'))+'<span>'+h(t('allExpenses'))+'</span></button>'+
    '<button type="button" onclick="go(\'total\')" class="'+NAV_BASE+(S.page==='total'?NAV_ON:NAV_OFF)+'">'+ic('file-text','w-4 h-4 '+(S.page==='total'?'':'text-pink-600 dark:text-pink-400'))+'<span>'+h(S.lang==='bn'?'টোটাল সামারি':'Total Summary')+'</span></button>'+
     '<button type="button" onclick="go(\'admin\')" class="'+NAV_BASE+(S.page==='admin'?'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm':'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700')+'">'+ic('shield-check','w-4 h-4 '+(S.page==='admin'?'':'text-emerald-600'))+'<span>'+h(t('admin'))+'</span></button>'+
   '</div>'+
   '<div class="'+(S.page!=='dashboard'?'hidden':'flex')+' items-center gap-1 sm:gap-2 self-end sm:self-auto"><div class="flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-xl shadow-xs">'+
    '<button type="button" onclick="shiftMonth(-1)" title="Previous Month" class="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors cursor-pointer">'+ic('chevron-left','w-4 h-4')+'</button>'+
    ic('calendar','w-3.5 h-3.5 text-pink-600 shrink-0 mx-0.5')+
    '<select onchange="setMonth(this.value)" class="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-hidden cursor-pointer">'+mo+'</select>'+
    '<select onchange="setYear(this.value)" class="bg-transparent text-xs font-bold text-pink-600 dark:text-pink-400 focus:outline-hidden cursor-pointer border-l border-slate-200 dark:border-slate-700 pl-1.5">'+yo+'</select>'+
    '<button type="button" onclick="shiftMonth(1)" title="Next Month" class="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors cursor-pointer">'+ic('chevron-right','w-4 h-4')+'</button>'+
   '</div></div></div></div>'+
   (S.page!=='all'&&S.page!=='new'?'':'<div class="w-full border-t border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 transition-all duration-300 "><div class="w-full px-2 sm:px-4 lg:px-6 relative flex items-center">'+
    '<button type="button" onclick="scrollChips(-1)" class="flex p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700" aria-label="Scroll left">'+ic('chevron-left','w-4 h-4')+'</button>'+
    '<div id="scs-chips" class="scs-nav-scroll flex items-center gap-1.5 sm:gap-2 overflow-x-auto py-2 px-1 scrollbar-none scroll-smooth w-full touch-pan-x select-none" style="scrollbar-width: none;">'+chips+'</div>'+
    '<button type="button" onclick="scrollChips(1)" class="flex p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700" aria-label="Scroll right">'+ic('chevron-right','w-4 h-4')+'</button>'+
   '</div></div>')+'</nav></div>';
}
function subChips(){
  var bn=S.lang==='bn', L=[];
  if(S.page==='new'){
    var dc=S.ne.drafts?S.ne.drafts.length:'';
    L=[ {on:S.ne.tab==='edit', fn:"neTab('edit')", icon:'file-plus', label:bn?'খরচ যোগ':'Add Expense'},
        {on:S.ne.tab==='drafts', fn:"neTab('drafts')", icon:'folder-open', label:bn?'সেভড ড্রাফট':'Saved Drafts', count:'<span id="ne-dcount" class="min-w-5 h-5 px-1 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center">'+dc+'</span>'},
        {on:S.ne.tab==='back', fn:"neTab('back')", icon:'undo-2', label:bn?'ফেরত আসা':'Sent Back', count:'<span id="ne-bcount" class="min-w-5 h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center">'+(S.ne.backList?S.ne.backList.length:(S.ne.back||0))+'</span>'} ];
  } else {
    var bc=S.all.back?S.all.back.length:(S.ne.back||'');
    L=[ {on:S.all.tab==='all', fn:"expenseTab('all')", icon:'layers', label:bn?'সকল খরচ':'All Expenses'},
        {on:S.all.tab==='back', fn:"expenseTab('back')", icon:'undo-2', label:bn?'ফেরত আসা (Send Back)':'Send Back', count:bc!==''?'<span id="back-count" class="min-w-5 h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center">'+bc+'</span>':''} ];
  }
  return L.filter(function(c){ return !(S.page!=='new' && /expenseTab\('back'\)/.test(c.fn)); }).map(function(c){ return '<button type="button" onclick="'+c.fn+'" class="'+(c.on?CHIP_ON:CHIP_OFF)+'">'+ic(c.icon,'w-4 h-4 '+(c.on?'text-white':'text-pink-600'))+'<span>'+h(c.label)+'</span>'+(c.count||'')+'</button>'; }).join('');
}
function expenseTab(k){ S.all.tab=k; if(!S.all.date) S.all.date=todayStr(); go('all'); }
function scrollChips(d){ var el=document.getElementById('scs-chips'); if(el) el.scrollBy({left:d*300,behavior:'smooth'}); }
function toggleDD(ev){ if(ev) ev.stopPropagation(); S.ddOpen=!S.ddOpen; render(); }
document.addEventListener('click', function(e){ if(S.ddOpen && !(e.target.closest && e.target.closest('.scs-dd'))){ S.ddOpen=false; render(); } });

function renderFooter(){
  var s=sett();
  return '<footer class="no-print border-t border-slate-300 dark:border-slate-700 py-3 text-center text-xs text-slate-400"><div class="w-full px-4 flex flex-col sm:flex-row items-center justify-between gap-2"><span>'+h(t('rights',{y:new Date().getFullYear()}))+'</span><span class="text-pink-600 dark:text-pink-400 font-semibold">"'+h(s.tagline)+'"</span></div></footer>';
}

/* page top bar (same as report header strip of reference) */
function topBar(num, title, badgeText, buttons){
  return '<div class="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-3.5 sm:px-4 py-2 shadow-xs"><div class="flex items-center flex-wrap gap-2"><div class="w-2 h-2 rounded-full bg-pink-600"></div><h2 class="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">'+(num?'<span class="text-pink-600 font-extrabold">'+h(num)+'</span>':'')+'<span>'+h(title)+'</span></h2>'+(badgeText?'<span class="text-[11px] px-2 py-0.5 rounded-full bg-pink-50 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 font-bold border border-pink-200 dark:border-pink-800">'+h(badgeText)+'</span>':'')+'</div><div class="flex items-center flex-wrap gap-1.5">'+(buttons||'')+'</div></div>';
}
function btnPrint(onclick, label){ return '<button type="button" onclick="'+onclick+'" title="Print / Export PDF" class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-pink-600 text-white hover:bg-pink-700 active:scale-95 transition-all shadow-sm shadow-pink-600/25 cursor-pointer">'+ic('printer','w-3.5 h-3.5')+'<span>'+h(label||t('print'))+'</span></button>'; }
function btnLight(onclick, icon, iconCls, label, title){ return '<button type="button" onclick="'+onclick+'" title="'+h(title||label)+'" class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-95 transition-all shadow-xs cursor-pointer">'+ic(icon,'w-3.5 h-3.5 '+(iconCls||''))+'<span>'+h(label)+'</span></button>'; }
function btnPink(onclick, icon, label, extra){ return '<button type="button" onclick="'+onclick+'" class="px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-sm shadow-pink-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer '+(extra||'')+'">'+(icon?ic(icon,'w-3.5 h-3.5'):'')+'<span>'+h(label)+'</span></button>'; }

/* report header (logo + company + title) */
function reportHead(title, sub){
  var s=sett();
  return '<div class="relative text-center pb-2 mb-3 border-b border-slate-200 dark:border-slate-700 print:border-black print:pb-1.5 print:mb-2">'+
    '<img alt="SCS Logo" class="scs-hdr-logo hidden sm:block absolute left-1 top-0 rounded-full object-contain bg-white" src="'+h(logoSrc())+'" style="top: -18px; height: calc(100% + 14px); width: auto; aspect-ratio: 1 / 1;">'+
    '<div class="flex items-center justify-center gap-2 mb-1"><img alt="SCS Logo" class="sm:hidden w-6 h-6 rounded-full border border-slate-300 p-0.5 object-contain shrink-0" src="'+h(logoSrc())+'"><div class="text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider print:text-black"><span>'+h(s.companyName)+'</span><span class="mx-1.5">•</span><span class="italic text-pink-600 dark:text-pink-400 print:text-black">"'+h(s.tagline)+'"</span></div></div>'+
    '<h1 class="text-base sm:text-lg font-black uppercase tracking-wide text-slate-900 dark:text-slate-100 font-sans print:text-black leading-tight">'+h(title)+'</h1>'+
    (sub?'<p class="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5 print:text-black">'+h(sub)+'</p>':'')+
  '</div>';
}
function sigBlock(){
  var sig = sett().signatures || [];
  if(!sig.length) return '';
  return '<div class="mt-8 pt-4 print-break-inside-avoid"><div class="scs-sig-grid gap-4 text-center text-xs" style="--n: '+sig.length+';">'+sig.map(function(g){
    return '<div class="flex flex-col items-center"><div class="h-10"></div><div class="w-full border-t border-slate-400 dark:border-slate-600 my-1"></div><span class="scs-sig-label text-[11px] font-semibold text-slate-800 dark:text-slate-100">'+h(g.label)+'</span>'+(g.name?'<span class="scs-sig-name font-bold text-slate-900 dark:text-white text-xs">'+h(g.name)+'</span>':'')+(g.sub?'<span class="text-[10px] text-slate-500">'+h(g.sub)+'</span>':'')+'</div>';
  }).join('')+'</div></div>';
}

/* ------------------------------ navigation ------------------------------ */
function go(p){
  S.ddOpen=false; if(S.vview){ S.vview=null; RE.modal=null; }
  if(p==='admin' && !isAdmin()){ openAdminPin(); return; }
  S.page=p; render(); window.scrollTo(0,0);
  if(p==='dashboard') loadDash();
  if(p==='all') loadAll();
  if(p==='admin') loadAdminTab();
  if(p==='new') loadDraftCount();
  if(p==='settings') loadSetLog();
}
function openReport(k, mode){
  S.ddOpen=false;
  if(k==='r6'){ S.ne.tab='drafts'; go('new'); return; }
  if(k==='r3'){ S.ne.tab='back'; go('new'); return; }
  S.all.tab = k==='r3' ? 'back' : 'all';
  if(k==='r1') S.all.status='All';
  if(k==='r2') S.all.status='Submitted';
  if(k==='r4') S.all.status='Approved';
  if(k==='r5') S.all.view='emp';
  if(k==='r7') S.all.view='table';
  if(mode) S.all.mode=mode;
  if(!S.all.date) S.all.date = todayStr();
  go('all');
}

function setMonth(v){ S.month=parseInt(v,10); afterPeriod(); }
function setYear(v){ S.year=parseInt(v,10); afterPeriod(); }
function shiftMonth(d){ var m=S.month+d, y=S.year; if(m<1){m=12;y--;} if(m>12){m=1;y++;} S.month=m; S.year=y; afterPeriod(); }
function afterPeriod(){ render(); if(S.page==='dashboard') loadDash(); if(S.page==='all') loadAll(); }
function syncAll(){
  if(S.syncing) return;
  S.syncing=true; var el=document.getElementById('sync-ic'); if(el) el.classList.add('animate-spin');
  api('getBootstrap', S.token).then(function(b){
    S.boot=b; LS.set('scs_boot', JSON.stringify(b));
    return refreshPage();
  }).then(function(){ S.syncing=false; render(); toast(S.lang==='bn'?'সিঙ্ক ও রিফ্রেশ হয়েছে।':'Synced & refreshed.','success'); },
    function(e){ S.syncing=false; render(); toast(e.message,'error'); });
}
function refreshPage(){
  if(S.vview) return api('getVoucher', S.token, S.vview.v.id).then(function(v){ S.vview.v=v; });
  if(S.page==='dashboard') return api('getDashboard', S.token, S.year, S.month, todayStr()).then(function(d){ S.dash=d; }).catch(function(){});
  if(S.page==='all'){ loadAll(true); return Promise.resolve(); }
  if(S.page==='admin'){ loadAdminTab(true); return Promise.resolve(); }
  if(S.page==='new'){ loadDraftCount(); return Promise.resolve(); }
  return Promise.resolve();
}

function boot(){
  if(!S.token){ render(); return; }
  try{ var cb=LS.get('scs_boot'); if(cb && !S.boot){ S.boot=JSON.parse(cb); if(S.boot.role!==S.role) S.boot=null; } }catch(e){ S.boot=null; }
  if(S.boot){ if(!S.all.date) S.all.date=todayStr(); go(S.page); } else render();
  call('getBootstrap', S.token).then(function(b){
    S.boot=b; S.role=b.role; LS.set('scs_exp_role',b.role); LS.set('scs_boot', JSON.stringify(b)); LS.set('scs_apl', String(b.settings.adminPinLen||4));
    if(!S.ne.date) S.ne.date=b.today; if(!S.all.date) S.all.date=b.today; if(!S.dashDate) S.dashDate=b.today;
    go(S.page);
    /* warm the All Expenses cache in the background so the Expense tab opens instantly */
    if(S.page!=='all'){ var f=allFilter(), key=JSON.stringify(f); if(!QC[key]) api('listVouchers', S.token, f).then(function(r){ QC[key]=r.vouchers; }).catch(function(){}); }
  }, function(e){ if(!S.boot){ var r=document.getElementById('root'); if(r&&window.SCS) r.innerHTML=SCS.startHTML((e&&e.message)||String(e)); } });
}

/* ------------------------------ render root ------------------------------ */
function render(){
  applyDark();
  var root=document.getElementById('root');
  var y = window.scrollY;
  if(!S.token){ root.innerHTML = renderLogin(); renderModal(); return; }
  var body;
  if(!S.boot) body = '<div class="py-24 flex flex-col items-center gap-3 text-slate-400 text-sm">'+ic('loader-circle','w-8 h-8 animate-spin text-pink-600')+'<span>'+h(t('loading'))+'</span></div>';
  else if(S.vview) body = voucherPage(S.vview);
  else if(S.page==='dashboard') body = renderDash();
  else if(S.page==='new') body = renderNew();
  else if(S.page==='all') body = renderAll();
  else if(S.page==='total') body = scsRenderTotal();
  else if(S.page==='admin') body = renderAdmin();
  else if(S.page==='settings') body = renderSettingsPage();
  var __h = '<div class="min-h-screen flex flex-col transition-colors duration-200 bg-slate-100/70 text-slate-900 dark:bg-slate-950 dark:text-slate-100">'+renderHeader()+renderNav()+
    '<main class="flex-1 w-full px-2 sm:px-3 lg:px-4 py-3 print:max-w-none print:w-full print:p-0 print:m-0 overflow-x-hidden">'+body+'</main>'+renderFooter()+'</div>'; if(window.scsPaint) window.scsPaint(root,__h); else root.innerHTML=__h;
  window.scrollTo(0,y);
  renderModal();
}

/* ============================== DASHBOARD ============================== */
function loadDash(){
  if(!S.boot) return;
  call('getDashboard', S.token, S.year, S.month, S.dashDate || S.boot.today, S.dashMode||'month').then(function(d){ S.dash=d; if(S.page==='dashboard') render(); });
}
function setDashMode(m){ S.dashMode=m; render(); loadDash(); }
function setDashDate(v){ S.dashDate=v; loadDash(); }

function liveTile(label, val, sub, color, big){
  return '<div class="p-2.5 sm:p-3.5 rounded-2xl bg-white/5 border border-white/10 hover:border-'+color+'-400/50 transition-all"><span class="text-[10px] sm:text-xs text-slate-400 font-semibold block mb-0.5">'+h(label)+'</span><div class="'+(big?'text-xl sm:text-2xl md:text-3xl':'text-sm sm:text-lg md:text-xl')+' font-black text-'+color+'-400 font-sans">'+h(val)+'</div><div class="text-[9px] sm:text-[11px] text-slate-400 mt-0.5"><span>'+h(sub)+'</span></div></div>';
}
function statCard(label, val, sub, grad, icon, onclick){
  return '<div onclick="'+onclick+'" class="group cursor-pointer rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-md hover:shadow-xl hover:border-pink-300 dark:hover:border-pink-900/50 transition-all duration-200 flex flex-col justify-between"><div class="flex items-center justify-between mb-3"><span class="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">'+h(label)+'</span><div class="p-2.5 rounded-2xl bg-gradient-to-tr '+grad+' shadow-sm group-hover:scale-110 transition-transform">'+ic(icon,'w-5 h-5 text-white')+'</div></div><div><div class="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">'+h(val)+'</div><div class="mt-1 flex items-center justify-between text-[11px] text-slate-400"><span>'+h(sub)+'</span><span class="text-pink-600 dark:text-pink-400 font-bold group-hover:translate-x-1 transition-transform">'+h(t('view'))+'</span></div></div></div>';
}
function barList(rows, labelFn, valFn, color, onclickFn){
  if(!rows.length) return '<p class="text-xs text-slate-500">'+h(t('noData'))+'</p>';
  var max = Math.max.apply(null, rows.map(valFn).concat([1]));
  return '<div class="space-y-2.5">'+rows.map(function(r){
    var v=valFn(r), w=Math.max(3, Math.round(v/max*100));
    return '<div '+(onclickFn?'onclick="'+onclickFn(r)+'" class="cursor-pointer group"':'')+'><div class="flex items-center justify-between text-xs mb-1"><span class="font-semibold text-slate-700 dark:text-slate-200 group-hover:text-pink-600 truncate pr-2">'+labelFn(r)+'</span><span class="font-black font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">'+tk(v)+'</span></div><div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div class="h-full rounded-full bg-gradient-to-r '+color+'" style="width:'+w+'%"></div></div></div>';
  }).join('')+'</div>';
}

function renderDash(){
  var d = S.dash;
  var dm=S.dashMode||'month', bnn=S.lang==='bn';
  var mLabel = dm==='lifetime' ? (bnn?'লাইফটাইম':'Lifetime') : dm==='year' ? String(S.year) : mName(S.month)+' '+S.year;
  if(!d) return '<div class="py-24 flex flex-col items-center gap-3 text-slate-400 text-sm">'+ic('loader-circle','w-8 h-8 animate-spin text-pink-600')+'<span>'+h(t('loading'))+'</span></div>';
  var T=d.today, M=d.month;
  var html = '<div class="space-y-5">'+
  '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-300 dark:border-slate-700"><div><h1 class="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2"><span>'+h(t('dashSummary'))+'</span><span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300">'+h(mLabel)+'</span></h1><p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">'+h(t('dashSub'))+'</p></div><div class="flex flex-wrap items-center gap-2">'+
    seg("setDashMode('%V')",[['month',bnn?'মাসিক':'Monthly'],['year',bnn?'বার্ষিক':'Yearly'],['lifetime',bnn?'লাইফটাইম':'Lifetime']],dm)+
    (dm==='month'?stepper(mName(S.month)+' '+S.year,'shiftMonth'):dm==='year'?stepper(String(S.year),'shiftYear'):'')+
    (isAdmin() && d.pendingAll ? '<button type="button" onclick="go(\'admin\')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer">'+ic('bell-ring','w-3.5 h-3.5')+'<span>'+d.pendingAll+' '+h(t('tPending'))+'</span></button>' : '')+
    '<button type="button" onclick="go(\'new\')" class="px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-sm shadow-pink-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"><span>'+h(t('newEntryBtn'))+'</span>'+ic('arrow-right','w-3.5 h-3.5')+'</button></div></div>'+

  '<div class="rounded-3xl p-5 md:p-6 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white shadow-xl border border-slate-700/60"><div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-700/70"><div class="flex items-center gap-2.5"><div class="w-3 h-3 rounded-full bg-emerald-400 animate-pulse"></div><div><h2 class="text-base sm:text-lg font-black tracking-tight flex items-center gap-2"><span>'+h(t('todayLive'))+'</span><span class="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">LIVE</span></h2><p class="text-xs text-slate-400">'+h(t('todayLiveSub'))+'</p></div></div>'+
    '<div class="flex items-center gap-2 bg-slate-800/90 border border-slate-700 px-3 py-1.5 rounded-2xl">'+ic('calendar','w-4 h-4 text-pink-400 shrink-0')+'<span class="text-xs text-slate-400 font-semibold">'+h(t('date'))+':</span><input type="date" value="'+h(T.date)+'" onchange="setDashDate(this.value)" class="bg-transparent text-xs font-bold text-white focus:outline-hidden cursor-pointer [color-scheme:dark]"></div></div>'+
    '<div class="grid grid-cols-3 gap-2 sm:gap-3 mt-4">'+
      liveTile(t('tTotal'), tk(T.total), T.entries+' '+t('entries'), 'blue')+
      liveTile(t('tVouchers'), String(T.vouchers), t('vouchers')+' ('+t('Draft')+': '+T.draft+')', 'sky', true)+
      liveTile(t('tApproved'), tk(T.approvedAmt), T.approved+' '+t('vouchers'), 'emerald')+
      liveTile(t('tPending'), tk(T.submittedAmt), T.submitted+' '+t('vouchers'), 'amber')+
      liveTile(t('tReturned'), tk(T.returnedAmt), T.returned+' '+t('vouchers'), 'purple')+
      liveTile(t('tDraft'), tk(T.draftAmt), T.draft+' '+t('vouchers'), 'pink')+
    '</div></div>'+

  '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">'+
    statCard(t('mExpense'), tk(M.total), M.entries+' '+t('entries')+' • '+t('submittedApproved'), 'from-blue-600 to-cyan-600', 'trending-up', "openReport('r1',S.dashMode||'month')")+
    statCard(t('mApproved'), tk(M.approved), M.approvedCnt+' '+t('vouchers')+' • '+t('finalApproved'), 'from-emerald-600 to-teal-600', 'badge-check', "openReport('r4',S.dashMode||'month')")+
    statCard(t('mPending'), tk(M.pending), M.pendingCnt+' '+t('vouchers')+' • '+t('waitingAdmin'), 'from-amber-600 to-orange-600', 'clock', "openReport('r2','lifetime')")+
    statCard(t('mReturned'), tk(M.returned), M.returnedCnt+' '+t('vouchers')+' • '+t('needCorrection'), 'from-rose-600 to-pink-600', 'undo-2', "openReport('r3','lifetime')")+
    statCard(t('mDraft'), tk(M.draft), M.draftCnt+' '+t('vouchers')+' • '+t('notSubmitted'), 'from-purple-600 to-indigo-600', 'file-pen-line', "openReport('r6','month')")+
    statCard(t('mVouchers'), String(M.vouchers), t('thisMonth'), 'from-orange-500 to-red-500', 'receipt', "openReport('r1',S.dashMode||'month')")+
    statCard(t('mEmployees'), String(M.employees), t('withExpense'), 'from-sky-600 to-blue-700', 'users', "openReport('r5',S.dashMode||'month')")+
    statCard(t('yExpense'), tk(d.yearTotal), t('yearTotal',{y:S.year}), 'from-pink-600 to-rose-600', 'chart-column', "openReport('r1','year')")+
  '</div>'+

  '<div class="grid grid-cols-1 gap-4">'+
    '<div class="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-md border border-slate-200/80 dark:border-slate-800 hover:border-pink-300 transition-all"><div class="flex items-center justify-between mb-3 gap-2"><h2 class="text-sm font-bold text-slate-900 dark:text-slate-100">'+h(t('empWise'))+'</h2><span class="text-[11px] font-bold text-pink-600">'+h(mLabel)+'</span></div>'+
      barList(d.byEmployee, function(r){ return h(r.name)+' <span class="text-slate-400 font-mono">('+h(r.empId)+')</span>'; }, function(r){ return r.total; }, 'from-pink-500 to-rose-500', function(r){ return "openEmpReport('"+h(r.empId)+"')"; })+'</div>'+
  '</div>'+

  '<div class="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-md border border-slate-200/80 dark:border-slate-800"><h2 class="text-base font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">'+ic('file-spreadsheet','w-5 h-5 text-pink-600')+'<span>'+h(t('allReports'))+'</span></h2><div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">'+
    REPORTS.map(function(r){ return '<button type="button" onclick="openReport(\''+r.k+'\')" class="p-3 text-left rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-pink-50 dark:hover:bg-pink-950/30 border border-slate-200/60 dark:border-slate-700/60 hover:border-pink-300 dark:hover:border-pink-800 transition-all text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">'+h(t(r.k))+'</button>'; }).join('')+
    '<button type="button" onclick="go(\'new\')" class="p-3 text-left rounded-2xl bg-pink-50 dark:bg-pink-950/30 hover:bg-pink-100 border border-pink-200 dark:border-pink-800 transition-all text-xs font-bold text-pink-700 dark:text-pink-300 cursor-pointer">+ '+h(t('newExpense'))+'</button>'+
  '</div></div>'+

  '<div class="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-md border border-slate-200/80 dark:border-slate-800"><div class="flex items-center justify-between mb-4"><h2 class="text-base font-bold text-slate-900 dark:text-slate-100">'+h(t('recent'))+'</h2><button type="button" onclick="openReport(\'r1\',\'lifetime\')" class="text-xs font-bold text-pink-600 hover:text-pink-700 cursor-pointer">'+h(t('viewAll'))+'</button></div><div class="overflow-x-auto custom-scrollbar"><table class="w-full text-left text-xs"><thead><tr class="border-b border-slate-300 dark:border-slate-700 text-slate-400 font-bold uppercase"><th class="py-2 px-3">'+h(t('voucherNo'))+'</th><th class="py-2 px-3">'+h(t('date'))+'</th><th class="py-2 px-3">'+h(t('empId'))+'</th><th class="py-2 px-3">'+h(t('empName'))+'</th><th class="py-2 px-3 text-center">'+h(t('items'))+'</th><th class="py-2 px-3 text-right">'+h(t('amount'))+'</th><th class="py-2 px-3">'+h(t('status'))+'</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">'+
    (d.recent.length? d.recent.map(function(v){ return '<tr onclick="openVoucher(\''+h(v.id)+'\')" class="cursor-pointer hover:bg-pink-50/50 dark:hover:bg-slate-800/50"><td class="py-2 px-3 font-mono font-bold text-pink-600">'+h(v.id)+'</td><td class="py-2 px-3">'+h(dmy(v.date))+'</td><td class="py-2 px-3 font-mono">'+h(v.empId)+'</td><td class="py-2 px-3 font-semibold">'+h(v.empName)+'</td><td class="py-2 px-3 text-center">'+v.itemCount+'</td><td class="py-2 px-3 text-right font-bold font-mono">'+tk(v.total)+'</td><td class="py-2 px-3">'+badge(v.status)+'</td></tr>'; }).join('') : '<tr><td colspan="7" class="py-4 px-3 text-center text-slate-400">'+h(t('noData'))+'</td></tr>')+
  '</tbody></table></div></div>'+
  '</div>';
  return html;
}
function openEmpReport(empId){ S.all.view='list'; S.all.status='All'; S.all.mode='month'; S.all.empId=empId; go('all'); }


/* ============================== NEW DRAFT ============================== */
function blankNe(){ return { tab:'edit', vid:'', empId:'', date:todayStr(), title:'', v:null, drafts:(S.ne&&S.ne.drafts)||null }; }
function newDraft(){ S.ne=blankNe(); RE.ne=null; go('new'); }
function neTab(k){ S.ne.tab=k; render(); window.scrollTo(0,0); if(k==='drafts' || k==='back') loadDraftCount(); }
function loadDraftCount(){
  api('listOpenDrafts', S.token).then(function(r){
    S.ne.drafts=r.filter(function(v){ return v.status==='Draft'; });
    S.ne.backList=r.filter(function(v){ return v.status==='Returned'; }); S.ne.back=S.ne.backList.length; var bb=document.getElementById('ne-bcount'); if(bb) bb.textContent=S.ne.back;
    var b=document.getElementById('ne-dcount'); if(b) b.textContent=S.ne.drafts.length;
    if(S.page==='new' && (S.ne.tab==='drafts' || S.ne.tab==='back')) render();
  }).catch(function(){});
}
function ensureNeEditor(){ if(!RE.ne) RE.ne=newEditor(S.ne.vid, S.ne.empId, S.ne.date, S.ne.v?S.ne.v.items:[]); RE.ne.empId=S.ne.empId; RE.ne.date=S.ne.date; RE.ne.title=S.ne.title; }
function neHeaderSync(){
  var E=RE.ne; if(!E || !E.vid) return;
  var hd={ empId:S.ne.empId, date:S.ne.date, title:S.ne.title };
  E.pending++; refreshEditorBits('ne');
  E.q=E.q.then(function(){ return api('updateDraftHeader', S.token, E.vid, hd).then(function(v){ E.pending--; S.ne.v=v; refreshEditorBits('ne'); }, function(e){ E.pending--; refreshEditorBits('ne'); toast(e.message,'error'); }); });
}
function setNeEmp(id){
  S.ne.empId=id;
  if(id){ if(!S.ne.date) S.ne.date=todayStr(); ensureNeEditor(); neHeaderSync(); }
  render();
}
function setNeDate(v){ S.ne.date=v||todayStr(); if(RE.ne){ RE.ne.date=S.ne.date; neHeaderSync(); } }
var neTitleTimer=null;
function setNeTitle(v){ S.ne.title=v; if(RE.ne) RE.ne.title=v; clearTimeout(neTitleTimer); neTitleTimer=setTimeout(neHeaderSync, 700); }
function resetForm(){ S.f={ category:'', description:'', paymentMode:'', amount:'', qty:'', rate:'', remarks:'' }; }
function loadDay(){ loadDraftCount(); }

function inputCls(extra){ return 'w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500 '+(extra||''); }
function lbl(s){ return '<label class="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">'+h(s)+'</label>'; }
function selectOpts(list, cur){ var has=false; var o = list.map(function(x){ if(x===cur) has=true; return '<option value="'+h(x)+'"'+(x===cur?' selected':'')+'>'+h(x)+'</option>'; }).join(''); if(cur && !has) o = '<option value="'+h(cur)+'" selected>'+h(cur)+'</option>'+o; return o; }

/* ---------- row editor state (ctx = 'ne' page or 'modal' admin edit) ---------- */
var RE = {};
var rowSeq = 0;
function newEditor(vid, empId, date, items){
  var rows = (items||[]).map(function(it){ return { key:'r'+(++rowSeq), id:it.id, description:it.description||'', qty:it.qty?String(it.qty):'', rate:it.rate?String(it.rate):'', amount:it.amount?String(it.amount):'', category:it.category||'', paymentMode:it.paymentMode||'', remarks:it.remarks||'', st:'ok', lock:true }; });
  rows.push(blankRow());
  return { vid:vid||'', empId:empId, date:date, rows:rows, q:Promise.resolve(), timers:{}, pending:0 };
}
function blankRow(){ return { key:'r'+(++rowSeq), id:'', description:'', qty:'', rate:'', amount:'', category:'', paymentMode:'', remarks:'', st:'new' }; }
function rowFilled(r){ return String(r.description).trim()!=='' || num(r.amount)>0 || num(r.qty)>0 || num(r.rate)>0; }
function rowValid(r){ return String(r.description).trim()!=='' && num(r.amount)>0; }
function reTotal(E){ return E.rows.reduce(function(a,r){ return a + (rowFilled(r)? num(r.amount):0); },0); }

var RI='w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-hidden focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500';
var RT='px-2 py-1.5 text-sm min-h-[34px] flex items-center';
function lockedRow(ctx, r, i){
  var bn=S.lang==='bn';
  var ed='<button type="button" title="'+h(bn?'এডিট':'Edit')+'" onclick="reEdit(\''+ctx+'\',\''+r.key+'\')" class="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-pink-600 hover:border-pink-400 cursor-pointer">'+ic('pencil','w-3.5 h-3.5')+'</button>';
  return '<div class="re-row re-locked grid grid-cols-12 gap-1 sm:gap-2 items-center py-1 border-b border-slate-100 dark:border-slate-800" data-key="'+r.key+'">'+
    '<div class="col-span-1 flex flex-col items-center gap-0.5"><span class="w-6 h-6 rounded-full bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 text-[11px] font-black flex items-center justify-center">'+(i+1)+'</span><span id="st-'+r.key+'" class="h-3 flex items-center"></span></div>'+
    '<div class="col-span-10 sm:col-span-4 '+RT+' font-medium break-words">'+h(r.description)+(r.remarks?' <span class="text-slate-400 italic text-xs ml-1">('+h(r.remarks)+')</span>':'')+'</div>'+
    '<div class="col-span-1 sm:hidden flex flex-col items-center gap-0.5">'+ed+rowDelBtn(ctx,r)+'</div>'+
    '<div class="col-start-2 col-span-3 sm:col-start-auto sm:col-span-2 '+RT+' justify-center font-mono text-slate-600 dark:text-slate-300">'+(num(r.qty)?h(r.qty):'<span class="text-slate-300">-</span>')+'</div>'+
    '<div class="col-span-3 sm:col-span-2 '+RT+' justify-center font-mono text-slate-600 dark:text-slate-300">'+(num(r.rate)?h(r.rate):'<span class="text-slate-300">-</span>')+'</div>'+
    '<div class="col-span-5 sm:col-span-2 '+RT+' justify-center font-mono font-bold">'+fmt(num(r.amount))+'</div>'+
    '<div class="hidden sm:flex sm:col-span-1 justify-center gap-0.5">'+ed+rowDelBtn(ctx,r)+'</div></div>';
}
function rowsHtml(ctx){
  var E=RE[ctx]; if(!E) return '';
  var bn=S.lang==='bn';
  return E.rows.map(function(r,i){
    if(r.lock && rowValid(r)) return lockedRow(ctx, r, i);
    var dot = r.st==='saving' ? '<span title="saving" class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>' : r.st==='ok' ? '<span title="saved" class="text-emerald-500">'+ic('check','w-3 h-3')+'</span>' : r.st==='bad' ? '<span title="incomplete" class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>' : '';
    return '<div class="re-row grid grid-cols-12 gap-1 sm:gap-2 items-center py-1.5 border-b border-slate-100 dark:border-slate-800" data-key="'+r.key+'">'+
      '<div class="col-span-1 flex flex-col items-center gap-0.5"><span class="w-6 h-6 rounded-full bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 text-[11px] font-black flex items-center justify-center">'+(i+1)+'</span><span id="st-'+r.key+'" class="h-3 flex items-center">'+dot+'</span></div>'+
      '<div class="col-span-10 sm:col-span-4"><input type="text" value="'+h(r.description)+'" placeholder="'+h(bn?'খরচের বিবরণ':'Expense description')+'" oninput="reInput(\''+ctx+'\',\''+r.key+'\',\'description\',this.value)" onkeydown="reKey(event,\''+ctx+'\',\''+r.key+'\')" class="re-desc '+RI+'"></div>'+
      '<div class="col-span-1 sm:hidden flex flex-col items-center gap-0.5">'+doneBtn(ctx,r)+rowDelBtn(ctx,r)+'</div>'+
      '<div class="col-start-2 col-span-3 sm:col-start-auto sm:col-span-2"><input type="number" inputmode="decimal" min="0" step="any" value="'+h(r.qty)+'" placeholder="'+h(bn?'পরিমাণ':'Qty')+'" oninput="reInput(\''+ctx+'\',\''+r.key+'\',\'qty\',this.value)" class="'+RI+' text-center font-mono"></div>'+
      '<div class="col-span-3 sm:col-span-2"><input type="number" inputmode="decimal" min="0" step="any" value="'+h(r.rate)+'" placeholder="'+h(bn?'দর':'Rate')+'" oninput="reInput(\''+ctx+'\',\''+r.key+'\',\'rate\',this.value)" class="'+RI+' text-center font-mono"></div>'+
      '<div class="col-span-5 sm:col-span-2"><input id="am-'+r.key+'" type="number" inputmode="decimal" min="0" step="any" value="'+h(r.amount)+'" placeholder="'+h(bn?'টাকা':'Amount')+'" oninput="reInput(\''+ctx+'\',\''+r.key+'\',\'amount\',this.value)" onkeydown="reKey(event,\''+ctx+'\',\''+r.key+'\')" class="'+RI+' text-center font-mono font-bold"></div>'+
      '<div class="hidden sm:flex sm:col-span-1 justify-center gap-0.5">'+doneBtn(ctx,r)+rowDelBtn(ctx,r)+'</div>'+
    '</div>';
  }).join('');
}
function doneBtn(ctx,r){ return '<button type="button" title="'+h(S.lang==='bn'?'ঠিক আছে (লক)':'Done (lock)')+'" onclick="reDone(\''+ctx+'\',\''+r.key+'\')" class="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 cursor-pointer">'+ic('check','w-4 h-4 stroke-[3]')+'</button>'; }
function reRows(ctx){ var el=document.getElementById('rows-'+ctx); if(el) el.innerHTML=rowsHtml(ctx); refreshEditorBits(ctx); }
function reLockAll(ctx, exceptKey){ var E=RE[ctx]; if(!E) return; E.rows.forEach(function(r){ if(r.key!==exceptKey && rowValid(r)){ r.lock=true; if(r.st==='dirty') reSave(ctx, r.key); } }); }
function reEdit(ctx, key){
  var E=RE[ctx]; var r=findRow(E,key); if(!r) return;
  reLockAll(ctx, key); r.lock=false; reRows(ctx);
  var el=document.querySelector('#rows-'+ctx+' [data-key="'+key+'"] .re-desc'); if(el){ el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}
function reDone(ctx, key){
  var E=RE[ctx]; var r=findRow(E,key); if(!r) return;
  if(!rowValid(r)){ toast(S.lang==='bn'?'বিবরণ ও টাকা দুটোই দিন।':'Fill description and amount.','error'); return; }
  r.lock=true; if(r.st==='dirty' || !r.id) reSave(ctx, key);
  var last=E.rows[E.rows.length-1]; if(last===r || rowFilled(last)) E.rows.push(blankRow());
  reRows(ctx);
}
function rowDelBtn(ctx,r){ return '<button type="button" title="'+h(t('del'))+'" onclick="reDel(\''+ctx+'\',\''+r.key+'\')" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 cursor-pointer">'+ic('trash-2','w-4 h-4')+'</button>'; }

function editorBox(ctx){
  var E=RE[ctx]; var bn=S.lang==='bn';
  var total=reTotal(E);
  return '<div id="re-'+ctx+'">'+
    '<div class="hidden sm:grid grid-cols-12 gap-2 px-0 pb-1.5 border-b-2 border-slate-800 dark:border-slate-500 text-[11px] font-bold uppercase text-slate-500"><div class="col-span-1 text-center">SL</div><div class="col-span-4">'+h(bn?'বিবরণ':'Description')+'</div><div class="col-span-2 text-center">'+h(bn?'পরিমাণ':'Qty')+'</div><div class="col-span-2 text-center">'+h(bn?'দর':'Rate')+'</div><div class="col-span-2 text-center">'+h(bn?'টাকা':'Amount')+'</div></div>'+
    '<div id="rows-'+ctx+'">'+rowsHtml(ctx)+'</div>'+
    '<div class="flex items-center justify-between gap-2 mt-2"><button type="button" onclick="reAdd(\''+ctx+'\')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-pink-300 dark:border-pink-800 text-pink-600 dark:text-pink-400 text-xs font-bold hover:bg-pink-50 dark:hover:bg-pink-950/30 cursor-pointer active:scale-95 transition-all">'+ic('plus','w-3.5 h-3.5')+'<span>'+h(bn?'সারি যোগ':'Add Row')+'</span></button>'+
    '<div class="flex items-baseline gap-2"><span class="text-[11px] font-bold uppercase text-slate-500">'+h(t('total'))+'</span><span id="tot-'+ctx+'" class="font-black font-mono text-base text-slate-900 dark:text-white">'+tk(total)+'</span></div></div>'+
    '<div id="words-'+ctx+'" class="text-[10px] italic text-slate-500 text-right">'+h(inWords(total))+'</div>'+
  '</div>';
}
function saveStateText(ctx){
  var E=RE[ctx]; var bn=S.lang==='bn';
  if(!E) return '';
  if(E.pending>0) return '<span class="text-amber-600 flex items-center gap-1">'+ic('loader-circle','w-3.5 h-3.5 animate-spin')+(bn?'সেভ হচ্ছে…':'Saving…')+'</span>';
  if(E.rows.some(function(r){ return r.st==='bad'; })) return '<span class="text-rose-600 flex items-center gap-1">'+ic('circle-alert','w-3.5 h-3.5')+(bn?'বিবরণ ও টাকা দুটোই দিন':'Fill description & amount')+'</span>';
  if(E.vid) return '<span class="text-emerald-600 flex items-center gap-1">'+ic('check-check','w-3.5 h-3.5')+(bn?'অটো সেভ হয়েছে (ড্রাফট)':'Auto-saved as draft')+'</span>';
  return '<span class="text-slate-400">'+(bn?'লিখলেই অটো সেভ হবে':'Saves automatically as you type')+'</span>';
}
function refreshEditorBits(ctx){
  var E=RE[ctx]; if(!E) return;
  var tt=reTotal(E);
  var a=document.getElementById('tot-'+ctx); if(a) a.textContent=tk(tt);
  var w=document.getElementById('words-'+ctx); if(w) w.textContent=inWords(tt);
  var s=document.getElementById('save-'+ctx); if(s) s.innerHTML=saveStateText(ctx);
  E.rows.forEach(function(r){ var el=document.getElementById('st-'+r.key); if(!el) return;
    el.innerHTML = r.st==='saving' ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>' : r.st==='ok' ? '<span class="text-emerald-500">'+ic('check','w-3 h-3')+'</span>' : r.st==='bad' ? '<span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>' : ''; });
  var sb=document.getElementById('submit-amt'); if(sb) sb.textContent=tk(tt);
}
function findRow(E,key){ for(var i=0;i<E.rows.length;i++) if(E.rows[i].key===key) return E.rows[i]; return null; }
function reInput(ctx, key, field, val){
  var E=RE[ctx]; var r=findRow(E,key); if(!r) return;
  r[field]=val;
  if((field==='qty'||field==='rate') && num(r.qty)>0 && num(r.rate)>0){ r.amount=String(Math.round(num(r.qty)*num(r.rate)*100)/100); var am=document.getElementById('am-'+key); if(am) am.value=r.amount; }
  r.st = !rowFilled(r) ? (r.id?'bad':'new') : (rowValid(r)?'dirty':'bad');
  clearTimeout(E.timers[key]);
  if(r.st==='dirty') E.timers[key]=setTimeout(function(){ reSave(ctx,key); }, 700);
  refreshEditorBits(ctx);
}
function reKey(ev, ctx, key){
  if(ev.key!=='Enter') return;
  ev.preventDefault();
  var E=RE[ctx]; var idx=E.rows.findIndex(function(r){return r.key===key;});
  if(idx===E.rows.length-1) reAdd(ctx); else { var n=document.querySelector('#rows-'+ctx+' [data-key="'+E.rows[idx+1].key+'"] .re-desc'); if(n) n.focus(); }
}
function reSave(ctx, key){
  var E=RE[ctx]; var r=findRow(E,key); if(!r || !rowValid(r)) return Promise.resolve();
  clearTimeout(E.timers[key]);
  r.st='saving'; E.pending++; refreshEditorBits(ctx);
  var snap={ description:r.description.trim(), qty:r.qty, rate:r.rate, amount:r.amount, category:r.category, paymentMode:r.paymentMode, remarks:r.remarks };
  E.q = E.q.then(function(){
    snap.id = r.id || '';
    var payload = E.vid ? { voucherId:E.vid, item:snap } : { newDraft:true, empId:E.empId, date:E.date, title:E.title||'', item:snap };
    return api('saveItem', S.token, payload).then(function(v){
      E.vid=v.id; if(!r.id) r.id=v.savedItemId;
      E.pending--;
      var same = r.description.trim()===snap.description && String(r.amount)===String(snap.amount) && String(r.qty)===String(snap.qty) && String(r.rate)===String(snap.rate);
      r.st = same ? 'ok' : (rowValid(r)?'dirty':'bad');
      if(!same && r.st==='dirty') E.timers[key]=setTimeout(function(){ reSave(ctx,key); }, 300);
      afterSaved(ctx, v);
      refreshEditorBits(ctx);
    }, function(e){ E.pending--; r.st='bad'; refreshEditorBits(ctx); toast(e.message,'error'); });
  });
  return E.q;
}
function afterSaved(ctx, v){
  if(ctx==='ne'){
    var firstTime = !S.ne.vid;
    S.ne.vid=v.id; S.ne.v=v;
    if(firstTime){ var bar=document.getElementById('ne-actions'); if(bar) bar.outerHTML = neActions(); var hid=document.getElementById('ne-vid'); if(hid) hid.textContent=v.id; loadDraftCount(); }
  } else if(S.vview){ S.vview.v = v; S.vview.dirty=true; var pv=document.getElementById('vm-preview'); if(pv) pv.innerHTML=detailView(v); }
}
function reFlush(ctx){
  var E=RE[ctx]; if(!E) return Promise.resolve();
  E.rows.forEach(function(r){ if(r.st==='dirty') reSave(ctx, r.key); });
  return E.q;
}
function reAdd(ctx){
  var E=RE[ctx]; var last=E.rows[E.rows.length-1];
  if(last && !rowFilled(last)){ var el=document.querySelector('#rows-'+ctx+' [data-key="'+last.key+'"] .re-desc'); if(el) el.focus(); return; }
  reLockAll(ctx);
  var nr=blankRow(); E.rows.push(nr);
  document.getElementById('rows-'+ctx).innerHTML = rowsHtml(ctx);
  var el2=document.querySelector('#rows-'+ctx+' [data-key="'+nr.key+'"] .re-desc'); if(el2) el2.focus();
}
function reDel(ctx, key){
  var E=RE[ctx]; var r=findRow(E,key); if(!r) return;
  var doIt=function(){
    clearTimeout(E.timers[key]);
    E.rows=E.rows.filter(function(x){ return x.key!==key; });
    if(!E.rows.length) E.rows.push(blankRow());
    document.getElementById('rows-'+ctx).innerHTML=rowsHtml(ctx); refreshEditorBits(ctx);
    /* সেভ চলাকালীন সারি মুছলেও যেন সার্ভারে পড়ে না থাকে: কিউয়ের পরে r.id দেখে মোছা */
    if(r.id || r.st==='saving'){ E.pending++; refreshEditorBits(ctx); E.q=E.q.then(function(){ if(!r.id){ E.pending--; refreshEditorBits(ctx); return; } return api('deleteItem', S.token, E.vid, r.id, window.__scsItemPin||'').then(function(v){ E.pending--; afterSaved(ctx,v); refreshEditorBits(ctx); }, function(e){ E.pending--; refreshEditorBits(ctx); toast(e.message,'error'); }); }); }
  };
  /* v32: সারিতে ডাটা থাকলে (সেভ হোক বা না হোক) একবার জিজ্ঞেস, পিন নয়; খালি সারি সরাসরি */
  if(rowFilled(r)) confirmBox(S.lang==='bn'?'এই সারিতে ডাটা আছে, ডিলিট করবেন?':'This row has data. Delete it?', (String(r.description||'').trim()||'—')+(num(r.amount)?' — '+tk(r.amount):''), doIt); else doIt();
}

/* ---------- page ---------- */
function neActions(){
  var bn=S.lang==='bn';
  return '<div id="ne-actions" class="sticky bottom-0 z-20 -mx-2 sm:mx-0 px-2 sm:px-0 py-1.5 bg-slate-100/90 dark:bg-slate-950/90 sm:bg-transparent sm:backdrop-blur-none"><div class="flex items-center justify-end gap-2">'+
    '<button type="button" onclick="neSaveDraft()" class="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-xs">'+ic('save','w-3.5 h-3.5 text-pink-600')+'<span>'+h(bn?'সেভ ড্রাফট':'Save Draft')+'</span></button>'+
    '<button type="button" onclick="neSubmit()" class="px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-sm shadow-pink-600/30 flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all">'+ic('send','w-3.5 h-3.5')+'<span>'+h(bn?'সাবমিট':'Submit')+'</span><span id="submit-amt" class="font-mono bg-white/20 px-1.5 rounded-md text-[11px]">'+tk(RE.ne?reTotal(RE.ne):0)+'</span></button>'+
  '</div></div>';
}
function renderNew(){
  if(S.ne.tab==='drafts') return renderDraftList();
  if(S.ne.tab==='back') return renderDraftList(true);
  var list = emps().filter(function(e){ return e.active || e.id===S.ne.empId; }).filter(function(e){ return !window.scsExpOnlyMe || window.scsExpOnlyMe(e.id); });
  if(window.scsExpMeId && !S.ne.empId){ var __me=window.scsExpMeId(); if(__me && list.some(function(e){ return e.id===__me; })) S.ne.empId=__me; }
  var ne = S.ne, emp = empById(ne.empId), bn=S.lang==='bn', v=ne.v;
  var nameOpts = '<option value="">'+h(t('chooseName'))+'</option>'+list.map(function(e){ return '<option value="'+h(e.id)+'"'+(e.id===ne.empId?' selected':'')+'>'+h(e.name)+'</option>'; }).join('');
  var idOpts = list.map(function(e){ return '<option value="'+h(e.id)+'"'+(e.id===ne.empId?' selected':'')+'>'+h(e.id)+'</option>'; }).join('');
  var L='block text-[9px] font-bold text-slate-400 uppercase leading-none mb-0.5';
  var C=' !px-1.5 !py-1 !text-xs';
  var html = '<div class="space-y-2 w-full">'+
    '<div class="bg-white dark:bg-slate-900 rounded-xl px-2.5 py-2 shadow-xs border border-slate-300 dark:border-slate-700">'+
      '<div class="flex items-center gap-1.5 mb-1.5"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><span class="text-[11px] font-bold text-slate-700 dark:text-slate-200">'+h(ne.vid?(bn?'ড্রাফট এডিট':'Edit Draft'):(bn?'নতুন ড্রাফট':'New Draft'))+'</span><span id="ne-vid" class="font-mono text-[10px] text-slate-400 truncate">'+h(ne.vid)+'</span>'+(v?'<span class="ml-auto">'+badge(v.status)+'</span>':'')+'</div>'+
    (list.length ?
      '<div class="grid grid-cols-6 md:grid-cols-12 gap-1.5 items-end">'+
        '<div class="col-span-4 md:col-span-3"><label class="'+L+'">'+h(t('selectEmp'))+'</label><select id="ne-name" onchange="setNeEmp(this.value)" class="'+RI+C+' font-bold">'+nameOpts+'</select></div>'+
        '<div class="col-span-2 md:col-span-2"><label class="'+L+'">'+h(t('empId'))+'</label>'+(emp?'<select id="ne-id" onchange="setNeEmp(this.value)" class="'+RI+C+' font-mono font-bold">'+idOpts+'</select>':'<div class="'+RI+C+' text-slate-300">—</div>')+'</div>'+
        '<div class="col-span-3 md:col-span-2"><label class="'+L+'">'+h(t('designation'))+'</label><div id="ne-desig" class="'+RI+C+' font-semibold bg-slate-50 dark:bg-slate-800/60 truncate">'+h(emp?(emp.designation||'-'):'—')+'</div></div>'+
        '<div class="col-span-3 md:col-span-2"><label class="'+L+'">'+h(t('expDate'))+'</label><input type="date" value="'+h(ne.date)+'" onchange="setNeDate(this.value)" class="'+RI+C+' font-bold"></div>'+
        '<div class="col-span-6 md:col-span-3"><label class="'+L+'">'+h(bn?'ড্রাফট টাইটেল (ঐচ্ছিক)':'Draft title (optional)')+'</label><input id="ne-title" type="text" value="'+h(ne.title)+'" oninput="setNeTitle(this.value)" placeholder="'+h(bn?'যেমন: সাইট-১ এর খরচ':'e.g. Site-1 expenses')+'" class="'+RI+C+'"></div>'+
      '</div>'
     : '<div class="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">'+ic('triangle-alert','w-4 h-4')+h(t('noEmp'))+'</div>')+
    '</div>';
  if(!emp){
    return html + '<div class="bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-400 flex flex-col items-center gap-2">'+ic('hand-coins','w-10 h-10 text-pink-300')+'<span>'+h(bn?'এন্ট্রি শুরু করতে এমপ্লয়ির নাম সিলেক্ট করুন।':'Select an employee name to start the entries.')+'</span></div></div>';
  }
  ensureNeEditor();
  if(v && v.status==='Returned'){
    html += '<div class="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-start gap-2">'+ic('undo-2','w-4 h-4 shrink-0 mt-0.5')+'<div><div class="font-bold">'+h(t('returnedBanner'))+'</div>'+(v.adminNote?'<div class="mt-1 font-medium">'+h(t('adminNote'))+': <span class="italic">"'+h(v.adminNote)+'"</span></div>':'')+'</div></div>';
  }
  html += '<div class="bg-white dark:bg-slate-900 rounded-xl px-2.5 py-2 sm:p-3 shadow-xs border border-slate-300 dark:border-slate-700">'+
    '<div class="flex items-center justify-between gap-2 mb-1"><h3 class="text-sm font-bold flex items-center gap-1.5">'+ic('list-checks','w-4 h-4 text-pink-600')+h(bn?'খরচের তালিকা':'Expense Entries')+'</h3><div id="save-ne" class="text-[11px] font-semibold">'+saveStateText('ne')+'</div></div>'+
    editorBox('ne')+'</div>'+neActions()+'</div>';
  return html;
}
function neCheckRows(){
  var E=RE.ne;
  if(E.rows.some(function(r){ return rowFilled(r) && !rowValid(r); })){ toast(S.lang==='bn'?'প্রতিটি সারিতে বিবরণ ও টাকা দুটোই দিন।':'Each row needs a description and an amount.','error'); return false; }
  return true;
}
function neSaveDraft(){
  var E=RE.ne; if(!E || !S.ne.empId){ toast(S.lang==='bn'?'আগে এমপ্লয়ি সিলেক্ট করুন।':'Select an employee first.','error'); return; }
  if(!neCheckRows()) return;
  clearTimeout(neTitleTimer);
  reFlush('ne').then(function(){
    var done=function(){ loadDraftCount(); toast(S.lang==='bn'?'ড্রাফটে সেভ হয়েছে। "সেভড ড্রাফট" থেকে পিন দিয়ে খুলে এডিট করতে পারবেন।':'Saved. Reopen it any time from "Saved Drafts" with your PIN.','success'); S.ne.tab='drafts'; render(); };
    if(!E.vid) return api('createDraft', S.token, S.ne.empId, S.ne.date, S.ne.title).then(function(v){ E.vid=v.id; S.ne.vid=v.id; S.ne.v=v; done(); }, function(e){ toast(e.message,'error'); });
    return api('updateDraftHeader', S.token, E.vid, { empId:S.ne.empId, date:S.ne.date, title:S.ne.title }).then(function(v){ S.ne.v=v; done(); }, function(e){ toast(e.message,'error'); });
  });
}
function neSubmit(){
  var E=RE.ne; if(!E) return;
  if(!neCheckRows()) return;
  reFlush('ne').then(function(){
    var v = S.ne.v;
    if(!E.vid || !v || !v.items.length){ toast(S.lang==='bn'?'আগে অন্তত একটি খরচ লিখুন।':'Write at least one expense first.','error'); return; }
    openSubmit(v.id);
  });
}
function openSubmit(id){
  var v = S.ne.v;
  S.modal = { type:'sign', id:id, strokes:[], redo:[], extra: v ? (v.empName+' • '+dmy(v.date)+' • '+tk(v.total)) : '' };
  renderModal(); setTimeout(initSignPad, 30);
}
function signNext(skip){
  var M=S.modal;
  var sign=(!skip && M.strokes.length) ? signExport() : '';
  S.modal = { type:'pin', purpose:'submit', id:M.id, sign:sign, pin:'', title:t('finalSubmit'), sub:t('submitPinSub'), extra:M.extra, prevSign:M, fromList:M.fromList };
  renderModal();
}
function doSubmit(pin){ setTimeout(loadDraftCount,1500);
  var id=S.modal.id, fromList=S.modal.fromList; S.modal.busy=true; renderModal();
  api('submitVoucher', S.token, id, pin, S.modal.sign).then(function(v){
    S.modal=null; renderModal(); QC={};
    toast(S.lang==='bn'?'সফলভাবে সাবমিট হয়েছে! অ্যাডমিনের অ্যাপ্রুভালের অপেক্ষায়।':'Submitted successfully! Waiting for admin approval.','success');
    if(fromList){ S.ne.drafts=(S.ne.drafts||[]).filter(function(x){ return x.id!==id; }); if(S.ne.vid===id){ var d=S.ne.drafts; S.ne=blankNe(); S.ne.tab='drafts'; S.ne.drafts=d; RE.ne=null; } render(); loadDraftCount(); return; }
    S.ne=blankNe(); RE.ne=null; render(); loadDraftCount();
  }, function(e){ S.modal.busy=false; S.modal.pin=''; renderModal(); toast(e.message,'error'); });
}
function setDraftSort(k){ S.ne.dsort=k; render(); }
function renderDraftList(isBack){
  var bn=S.lang==='bn', L=isBack?S.ne.backList:S.ne.drafts;
  var head='<div class="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-3 py-2 shadow-xs"><div class="flex items-center gap-2"><div class="w-2 h-2 rounded-full bg-amber-500"></div><h2 class="text-sm font-bold">'+h(isBack?(bn?'ফেরত আসা ভাউচার':'SENT BACK'):(bn?'সেভড ড্রাফট':'SAVED DRAFTS'))+(L?' ('+L.length+')':'')+'</h2></div>'+btnPink('newDraft()','circle-plus',bn?'খরচ যোগ':'Add Expense')+'</div>';
  var body = !L ? '<div class="py-12 flex justify-center">'+ic('loader-circle','w-8 h-8 animate-spin text-pink-600')+'</div>'
    : !L.length ? '<div class="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-400">'+h(isBack?(bn?'ফেরত আসা কোনো ভাউচার নেই।':'No sent-back vouchers.'):(bn?'কোনো ড্রাফট নেই।':'No drafts yet.'))+'</div>'
    : seg("setDraftSort('%V')",[['new',bn?'নতুন আগে':'Newest first','arrow-down-wide-narrow'],['old',bn?'পুরনো আগে':'Oldest first','arrow-up-narrow-wide']],S.ne.dsort||'new')+'<div class="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">'+sortList(L, S.ne.dsort||'new').map(function(o){
      return '<div class="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-xs"><button type="button" onclick="openDraftById(\''+h(o.id)+'\')" class="w-full text-left cursor-pointer">'+
        '<div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="font-bold text-sm truncate">'+(o.title?h(o.title):'<span class="text-slate-400 italic font-semibold">'+h(bn?'নামহীন ড্রাফট':'Untitled draft')+'</span>')+'</div>'+
        '<div class="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate mt-0.5">'+ic('user','w-3 h-3 inline -mt-0.5 text-pink-600')+' '+h(o.empName)+' <span class="font-mono text-[10px] text-slate-400">'+h(o.empId)+'</span></div></div><span class="font-black font-mono text-sm whitespace-nowrap">'+tk(o.total)+'</span></div>'+
        (isBack&&o.adminNote?'<div class="text-[11px] text-rose-600 mt-1">'+ic('undo-2','w-3 h-3 inline -mt-0.5')+' '+h(o.adminNote)+'</div>':'')+'<div class="flex items-center gap-2 text-[11px] text-slate-500 mt-1">'+ic('calendar','w-3 h-3')+'<span>'+h(dmy(o.date))+'</span><span>•</span><span>'+o.itemCount+' '+h(t('items'))+'</span></div></button>'+
        '<div class="flex items-center justify-end gap-1.5 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800"><span class="mr-auto text-[10px] text-slate-400 flex items-center gap-1">'+ic('lock','w-3 h-3')+h(bn?'পিন দিয়ে খুলুন':'PIN protected')+'</span>'+(isBack?'':'<button type="button" onclick="delDraftFromList(\''+h(o.id)+'\')" class="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">'+ic('trash-2','w-4 h-4')+'</button>')+'<button type="button" onclick="openDraftById(\''+h(o.id)+'\')" class="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold cursor-pointer active:scale-95">'+ic('pen-line','w-3.5 h-3.5')+h(bn?'খুলুন':'Open')+'</button>'+(o.itemCount?'<button type="button" onclick="submitFromList(\''+h(o.id)+'\')" class="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold cursor-pointer active:scale-95">'+ic('send','w-3.5 h-3.5')+h(bn?'সাবমিট':'Submit')+'</button>':'')+'</div></div>'; }).join('')+'</div>';
  return '<div class="space-y-2.5 w-full">'+head+body+'</div>';
}
function draftInfo(id){ var o=((S.ne.drafts||[]).concat(S.ne.backList||[])).filter(function(x){ return x.id===id; })[0]; return o ? (o.title?o.title+' • ':'')+o.empName+' • '+dmy(o.date)+' • '+tk(o.total) : id; }
function draftPin(id, title, then){
  var bn=S.lang==='bn';
  askPin(title, draftInfo(id), function(pin, M){
    api('verifyDraftPin', S.token, id, pin).then(function(ok){
      if(!ok){ pinFail(M, new Error(bn?'ভুল পিন!':'Wrong PIN!')); return; }
      S.modal=null; renderModal(); then(pin);
    }, function(e){ pinFail(M, e); });
  });
}
function openDraftById(id){
  draftPin(id, S.lang==='bn'?'ড্রাফট খুলতে পিন দিন':'Enter PIN to open the draft', function(){ openDraftNow(id); });
}
function submitFromList(id){
  var o=((S.ne.drafts||[]).concat(S.ne.backList||[])).filter(function(x){ return x.id===id; })[0];
  S.modal = { type:'sign', id:id, fromList:true, strokes:[], redo:[], extra: draftInfo(id) };
  renderModal(); setTimeout(initSignPad, 30);
}
function openDraftNow(id){
  if(S.modal){ S.modal=null; renderModal(); }
  call('getVoucher', S.token, id).then(function(v){
    S.ne={ tab:'edit', vid:v.id, empId:v.empId, date:v.date, title:v.title||'', v:v, drafts:S.ne.drafts };
    RE.ne=newEditor(v.id, v.empId, v.date, v.items); RE.ne.title=v.title||'';
    go('new');
  }).catch(function(){});
}
function delDraftFromList(id){
  var bn=S.lang==='bn';
  confirmBox(bn?'পুরো ড্রাফট ডিলিট করবেন?':'Delete the whole draft?', draftInfo(id), function(){
    askPin(bn?'ড্রাফট ডিলিট করতে পিন দিন':'Enter PIN to delete the draft', draftInfo(id), function(pin, M){
      api('deleteDraft', S.token, id, pin).then(function(){
        S.modal=null; renderModal();
        toast(bn?'ড্রাফট ডিলিট হয়েছে।':'Draft deleted.','success');
        S.ne.drafts=(S.ne.drafts||[]).filter(function(x){ return x.id!==id; });
        if(S.ne.vid===id){ var d=S.ne.drafts; S.ne=blankNe(); S.ne.tab='drafts'; S.ne.drafts=d; RE.ne=null; }
        render(); loadDraftCount();
      }, function(e){ pinFail(M, e); });
    });
  });
}

/* ---------- on-screen signature pad (touch / mouse) with Clear, Undo, Redo ---------- */
function signModal(M){
  var bn=S.lang==='bn';
  var b='flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300 dark:bg-slate-700 dark:text-white dark:border-slate-500 cursor-pointer active:scale-95';
  return '<div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/70"><div class="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-4 shadow-2xl border bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800 animate-slide-up">'+
    '<div class="flex items-center justify-between mb-1"><h3 class="font-bold text-sm flex items-center gap-2">'+ic('signature','w-4 h-4 text-pink-600')+h(bn?'আপনার সিগনেচার দিন':'Sign to submit')+'</h3><button type="button" onclick="closeModal()" class="p-1 rounded-lg text-slate-400 cursor-pointer">'+ic('x','w-5 h-5')+'</button></div>'+
    '<p class="text-[11px] text-slate-500 mb-2">'+h(bn?'আঙুল বা মাউস দিয়ে নিচের বক্সে সই করুন। এটি ভাউচারের "Prepared By" ঘরে বসবে। না দিতে চাইলে "সিগনেচার ছাড়া" চাপুন।':'Sign in the box with your finger or mouse. It goes in the "Prepared By" box of the voucher. Or tap "Skip signature".')+(M.extra?' <b class="text-pink-600">'+h(M.extra)+'</b>':'')+'</p>'+
    '<div class="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white overflow-hidden"><canvas id="sign-pad" class="w-full block touch-none cursor-crosshair" style="height:170px"></canvas></div>'+
    '<div class="flex flex-wrap items-center justify-between gap-2 mt-2"><div class="flex gap-1.5"><button type="button" onclick="signUndo()" class="'+b+'">'+ic('undo-2','w-3.5 h-3.5')+h(bn?'আন্ডু':'Undo')+'</button><button type="button" onclick="signRedo()" class="'+b+'">'+ic('redo-2','w-3.5 h-3.5')+h(bn?'রিডু':'Redo')+'</button><button type="button" onclick="signClear()" class="'+b+' text-rose-600">'+ic('eraser','w-3.5 h-3.5')+h(bn?'ক্লিয়ার':'Clear')+'</button></div>'+
    '<div class="flex gap-1.5 ml-auto"><button type="button" onclick="signNext(true)" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer active:scale-95">'+h(bn?'সিগনেচার ছাড়া':'Skip signature')+'</button>'+
    '<button type="button" onclick="signNext()" class="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold cursor-pointer active:scale-95">'+h(bn?'সাবমিট':'Submit')+ic('arrow-right','w-3.5 h-3.5')+'</button></div></div></div></div>';
}
var SP=null;
function initSignPad(){
  var c=document.getElementById('sign-pad'); if(!c) return;
  var r=c.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  c.width=Math.round(r.width*dpr); c.height=Math.round(r.height*dpr);
  SP={ c:c, ctx:c.getContext('2d'), dpr:dpr, cur:null };
  signDraw();
  var pos=function(e){ var b=c.getBoundingClientRect(); return [ (e.clientX-b.left), (e.clientY-b.top) ]; };
  c.addEventListener('pointerdown', function(e){ e.preventDefault(); c.setPointerCapture(e.pointerId); SP.cur=[pos(e)]; S.modal.strokes.push(SP.cur); S.modal.redo=[]; signDraw(); });
  c.addEventListener('pointermove', function(e){ if(!SP.cur) return; e.preventDefault(); SP.cur.push(pos(e)); signDraw(); });
  var end=function(){ SP.cur=null; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('pointerleave', end);
}
function signDraw(target, scale, ox, oy){
  var ctx = target || (SP && SP.ctx); if(!ctx) return;
  var M=S.modal, k = scale || (SP?SP.dpr:1);
  if(!target){ ctx.clearRect(0,0,SP.c.width,SP.c.height); }
  ctx.lineCap='round'; ctx.lineJoin='round'; ctx.strokeStyle='#0b1a5c'; ctx.lineWidth=2.4*k;
  (M.strokes||[]).forEach(function(st){
    ctx.beginPath();
    st.forEach(function(p,i){ var x=(p[0]-(ox||0))*k, y=(p[1]-(oy||0))*k; if(i===0){ ctx.moveTo(x,y); ctx.lineTo(x+0.1,y+0.1); } else ctx.lineTo(x,y); });
    ctx.stroke();
  });
}
function signUndo(){ var M=S.modal; if(M.strokes.length){ M.redo.push(M.strokes.pop()); signDraw(); } }
function signRedo(){ var M=S.modal; if(M.redo.length){ M.strokes.push(M.redo.pop()); signDraw(); } }
function signClear(){ var M=S.modal; if(M.strokes.length){ M.redo=M.strokes.slice().reverse(); M.strokes=[]; signDraw(); } }
function signExport(){
  var M=S.modal, x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  M.strokes.forEach(function(st){ st.forEach(function(p){ x0=Math.min(x0,p[0]); y0=Math.min(y0,p[1]); x1=Math.max(x1,p[0]); y1=Math.max(y1,p[1]); }); });
  var pad=6; x0-=pad; y0-=pad; x1+=pad; y1+=pad;
  var w=x1-x0, hh=y1-y0, sc=Math.min(2, 360/w, 120/hh);
  var cv=document.createElement('canvas'); cv.width=Math.max(10,Math.round(w*sc)); cv.height=Math.max(10,Math.round(hh*sc));
  signDraw(cv.getContext('2d'), sc, x0, y0);
  var url=cv.toDataURL('image/png');
  if(url.length>45000){ var c2=document.createElement('canvas'); c2.width=Math.round(cv.width/2); c2.height=Math.round(cv.height/2); c2.getContext('2d').drawImage(cv,0,0,c2.width,c2.height); url=c2.toDataURL('image/png'); }
  return url;
}

/* ============================== EXPENSE › ALL EXPENSES / SEND BACK ============================== */
function allFilter(){
  var a=S.all;
  var f = { mode:a.mode, empId:a.empId, status:a.status, withItems: true };
  if(a.mode==='date') f.date=a.date;
  if(a.mode==='month'){ f.year=S.year; f.month=S.month; }
  if(a.mode==='year') f.year=S.year;
  if(a.mode==='range'){ f.from=a.from; f.to=a.to; }
  return f;
}
var QC={};
function loadAll(silent){
  if(!S.boot) return;
  if(S.all.tab==='back'){ loadBack(); return; }
  var f=allFilter(), key=JSON.stringify(f);
  if(QC[key]){ S.all.data=QC[key]; S.all.loading=false; } else if(!silent) S.all.loading=true;
  (QC[key]?api:call)('listVouchers', S.token, f).then(function(r){ QC[key]=r.vouchers; S.all.loading=false; if(JSON.stringify(allFilter())!==key) return; S.all.data=r.vouchers; if(S.page==='all' && !S.vview) render(); }, function(){ S.all.loading=false; render(); });
  api('listVouchers', S.token, { mode:'lifetime', status:'Returned' }).then(function(r){ S.all.back=r.vouchers; var c=document.getElementById('back-count'); if(c) c.textContent=r.vouchers.length; }).catch(function(){});
}
function loadBack(){
  S.all.back=null;
  call('listVouchers', S.token, { mode:'lifetime', status:'Returned' }).then(function(r){ S.all.back=r.vouchers; if(S.page==='all') render(); }).catch(function(){});
}
function setAll(k, v){ S.all[k]=v; render(); if(k!=='view' && k!=='sort') loadAll(); }
function periodLabel(){
  var a=S.all;
  if(a.mode==='date') return dmy(a.date);
  if(a.mode==='month') return mName(S.month)+' '+S.year;
  if(a.mode==='year') return String(S.year);
  if(a.mode==='range') return (a.from?dmy(a.from):'…')+' — '+(a.to?dmy(a.to):'…');
  return t('fLife');
}
function reportTitle(){
  var a=S.all, base = a.view==='emp' ? 'EMPLOYEE-WISE EXPENSE REPORT' : 'DAILY EXPENSE REPORT';
  var p = a.mode==='month' ? MONTHS[S.month-1].toUpperCase()+'-'+S.year : a.mode==='year' ? 'YEAR-'+S.year : a.mode==='date' ? dmy(a.date) : a.mode==='range' ? periodLabel() : 'LIFETIME';
  return base+' '+p;
}
function reportSub(){
  var a=S.all, parts=[];
  var e = a.empId? empById(a.empId) : null;
  parts.push(t('employee')+': '+(e? e.name+' ('+e.id+')' : (a.empId||t('allEmp'))));
  parts.push(t('status')+': '+(a.status==='All'?'All':t(a.status)));
  return parts.join('   •   ');
}
function sortList(list, k){
  var ts=function(v){ return (v.date||'')+' '+(v.submittedAt||v.updatedAt||v.createdAt||''); };
  return (list||[]).slice().sort(function(a,b){ var x=ts(a), y=ts(b); return k==='old' ? (x<y?-1:x>y?1:0) : (x<y?1:x>y?-1:0); });
}
function sortedData(){
  var d=(S.all.data||[]).slice(), k=S.all.sort;
  var ts=function(v){ return v.date+' '+(v.submittedAt||v.updatedAt||v.createdAt||''); };
  d.sort(function(a,b){
    if(k==='old') return ts(a)<ts(b)?-1:ts(a)>ts(b)?1:0;
    if(k==='amtHi') return b.total-a.total;
    if(k==='amtLo') return a.total-b.total;
    if(k==='name') return a.empName.localeCompare(b.empName) || (a.date<b.date?1:-1);
    return ts(a)<ts(b)?1:ts(a)>ts(b)?-1:0;
  });
  return d;
}
function segBtn(on, onclick, label){ return '<button type="button" onclick="'+onclick+'" class="flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap '+(on?'bg-pink-600 text-white shadow-xs font-bold':'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800')+'">'+label+'</button>'; }
function pillBtn(on, onclick, label, onCls){ return '<button type="button" onclick="'+onclick+'" class="flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap '+(on?(onCls||'bg-white dark:bg-slate-900 text-pink-600 shadow-xs'):'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200')+'">'+label+'</button>'; }
function actBtns(v, big){
  var bn=S.lang==='bn';
  return '<button type="button" title="View" onclick="openVoucher(\''+h(v.id)+'\')" class="inline-flex items-center gap-1 '+(big?'px-3 py-2 rounded-xl text-xs':'px-2 py-1 rounded-lg text-[11px]')+' font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-pink-600 cursor-pointer">'+ic('eye','w-3.5 h-3.5')+'<span>'+h(bn?'ভিউ':'View')+'</span></button>'+
    '<button type="button" title="Generate Voucher" onclick="printVoucher(\''+h(v.id)+'\')" class="inline-flex items-center gap-1 ml-1 '+(big?'px-3 py-2 rounded-xl text-xs':'px-2 py-1 rounded-lg text-[11px]')+' font-bold bg-pink-600 hover:bg-pink-700 text-white cursor-pointer">'+ic('printer','w-3.5 h-3.5')+'<span>'+h(bn?'জেনারেট ভাউচার':'Generate Voucher')+'</span></button>';
}

function ddSel(onchange, opts, cur, extra){ return '<select onchange="'+onchange+'" class="'+inputCls('!py-1.5 !px-2 font-bold '+(extra||''))+'">'+opts.map(function(o){ return '<option value="'+h(o[0])+'"'+(String(cur)===String(o[0])?' selected':'')+'>'+h(o[1])+'</option>'; }).join('')+'</select>'; }
function pills(fn, opts, cur){
  return '<div class="flex flex-wrap gap-1">'+opts.map(function(o){ var on=String(cur)===String(o[0]); return '<button type="button" onclick="'+fn.replace('%V', String(o[0]).replace(/'/g,''))+'" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap '+(on?'bg-pink-600 border-pink-600 text-white shadow-xs':'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-pink-400 hover:text-pink-600')+'">'+h(o[1])+'</button>'; }).join('')+'</div>';
}
function shiftMonth(d){ var m=S.month+d, y=S.year; if(m<1){ m=12; y--; } if(m>12){ m=1; y++; } S.month=m; S.year=y; afterPeriod(); }
function stepper(label, fn){ var B='p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-pink-600 cursor-pointer'; return '<div class="flex items-center gap-1"><button type="button" onclick="'+fn+'(-1)" class="'+B+'">'+ic('chevron-left','w-3.5 h-3.5')+'</button><span class="px-2 py-1 rounded-lg bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 text-[11px] font-bold whitespace-nowrap min-w-[90px] text-center">'+h(label)+'</span><button type="button" onclick="'+fn+'(1)" class="'+B+'">'+ic('chevron-right','w-3.5 h-3.5')+'</button></div>'; }
function shiftYear(d){ S.year+=d; afterPeriod(); }
function viewToggle(cur, fn){
  var bn=S.lang==='bn';
  var views=[['table','table-2',bn?'টেবিল':'Table'],['cards','layout-grid',bn?'কার্ড':'Cards'],['list','list',bn?'লিস্ট':'List'],['emp','users',bn?'এমপ্লয়ি':'Employee']];
  return '<div class="flex gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">'+views.map(function(x){ var on=cur===x[0]; return '<button type="button" title="'+h(x[2])+'" onclick="'+fn+'(\''+x[0]+'\')" class="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer '+(on?'bg-white dark:bg-slate-900 text-pink-600 shadow-xs':'text-slate-500')+'">'+ic(x[1],'w-3.5 h-3.5')+'<span class="hidden lg:inline">'+h(x[2])+'</span></button>'; }).join('')+'</div>';
}
function setAllView(v){ setAll('view', v); }
function seg(fn, opts, cur){
  return '<div class="inline-flex shrink-0 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">'+opts.map(function(o){ var on=String(cur)===String(o[0]);
    return '<button type="button" onclick="'+fn.replace('%V', String(o[0]))+'" class="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer '+(on?'bg-white dark:bg-slate-900 text-pink-600 shadow-xs':'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200')+'" title="'+h(o[1])+'">'+(o[2]?ic(o[2],'w-3.5 h-3.5')+'<span class="hidden sm:inline">'+h(o[1])+'</span>':h(o[1]))+'</button>'; }).join('')+'</div>';
}
function renderAll(){
  if(S.all.tab==='back') return renderBack();
  var a=S.all, bn=S.lang==='bn';
  if(['date','range','month','year','lifetime'].indexOf(a.mode)<0) a.mode='month';
  if(!a.date) a.date=todayStr();
  if(a.sort!=='old') a.sort='new';
  if(['table','cards','list','emp'].indexOf(a.view)<0) a.view='table';
  var DI=inputCls('!py-1 !px-2 !w-auto font-bold');
  var periodIn = a.mode==='month' ? stepper(mName(S.month)+' '+S.year,'shiftMonth') : a.mode==='year' ? stepper(String(S.year),'shiftYear')
    : a.mode==='date' ? '<input type="date" value="'+h(a.date)+'" onchange="setAll(\'date\',this.value)" class="'+DI+'">'
    : a.mode==='range' ? '<div class="flex items-center gap-1"><input type="date" value="'+h(a.from||'')+'" onchange="setAll(\'from\',this.value)" class="'+DI+'"><span class="text-xs font-bold">→</span><input type="date" value="'+h(a.to||'')+'" onchange="setAll(\'to\',this.value)" class="'+DI+'"></div>' : '';
  var d=a.data||[], tot=0, pe=0, ac=0; d.forEach(function(v){ tot+=v.total; if(v.status==='Submitted') pe++; if(v.status==='Approved') ac++; });
  var sep='<span class="hidden md:block w-px h-5 bg-slate-200 dark:bg-slate-700"></span>';
  var bar = '<div class="no-print bg-white dark:bg-slate-900 rounded-xl p-2 shadow-xs border border-slate-300 dark:border-slate-700 space-y-1.5">'+
    '<div class="flex flex-wrap items-center gap-1.5">'+
      '<div class="flex items-center gap-1.5 mr-auto"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><h2 class="text-xs sm:text-sm font-bold whitespace-nowrap">'+h(t('allTitle'))+'</h2>'+
        '<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-bold">'+d.length+'</span><span class="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-700 font-bold">'+pe+' '+h(t('Submitted'))+'</span><span class="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 font-bold">'+ac+' '+h(t('Approved'))+'</span><span class="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-900 text-white font-mono font-bold">'+tk(tot)+'</span></div>'+
      '<button type="button" onclick="printReport()" class="flex items-center gap-1 px-2 py-1 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[11px] font-bold cursor-pointer">'+ic('printer','w-3.5 h-3.5')+h(bn?'সব ভাউচার':'All Vouchers')+'</button>'+
      '<button type="button" onclick="printReportTable()" class="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold cursor-pointer">'+ic('sheet','w-3.5 h-3.5')+h(bn?'টেবিল প্রিন্ট':'Print Table')+'</button>'+
    '</div>'+
    '<div class="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white"><span class="text-[11px] font-bold uppercase">'+h(bn?'মোট খরচ':'Total expense')+'</span><span class="text-[11px] px-1.5 py-0.5 rounded-md bg-white/10 font-bold">'+h(periodLabel())+'</span><span class="ml-auto font-mono font-black text-lg">'+tk(tot)+'</span><span class="text-[11px] font-bold">'+d.length+' '+h(t('vouchers'))+'</span></div>'+
    '<div class="flex flex-wrap items-center gap-1.5">'+
      seg("setAll('mode','%V')",[['date',bn?'তারিখ':'Date'],['range',bn?'ডেট রেঞ্জ':'Date range'],['month',bn?'মাসিক':'Monthly'],['year',bn?'বছর':'Year'],['lifetime',bn?'লাইফটাইম':'Lifetime']],a.mode)+periodIn+sep+
      seg("setAll('status','%V')",[['All',bn?'সব':'All'],['Submitted',t('Submitted')],['Approved',t('Approved')]],a.status)+sep+
      seg("setAll('sort','%V')",[['new',bn?'নতুন আগে':'Newest first','arrow-down-wide-narrow'],['old',bn?'পুরনো আগে':'Oldest first','arrow-up-narrow-wide']],a.sort)+sep+
      seg("setAllView('%V')",[['table',bn?'টেবিল':'Table','table-2'],['cards',bn?'কার্ড':'Card','layout-grid'],['list',bn?'লিস্ট':'List','list']],a.view)+sep+
      /* SCS: এমপ্লয়ি বাছাই — ছোট ড্রপডাউন (আগে সারি ধরে নামের বোতাম ছিল) */
      '<label class="flex items-center gap-1" title="'+h(bn?'এমপ্লয়ি অনুযায়ী':'By employee')+'"><span class="text-slate-400">'+ic('users','w-3.5 h-3.5')+'</span><select onchange="setAll(\'empId\',this.value)" class="'+inputCls('!py-1 !px-2 !w-auto max-w-[11rem] text-[11px] font-bold')+'">'+
        [['',bn?'সব এমপ্লয়ি':'All employees']].concat(emps().map(function(e){ return [e.id, e.name]; })).map(function(o){ return '<option value="'+h(o[0])+'"'+(String(a.empId||'')===o[0]?' selected':'')+'>'+h(o[1])+'</option>'; }).join('')+
      '</select></label>'+
    '</div>'+
  '</div>';
  var loading = a.data===null || a.loading;
  var inner = loading ? '<div class="py-16 flex flex-col items-center gap-3 text-slate-400 text-sm">'+ic('loader-circle','w-8 h-8 animate-spin text-pink-600')+'<span>'+h(t('loading'))+'</span></div>' : voucherViews(sortedData(), a.view, false);
  return '<div class="space-y-2 w-full">'+bar+inner+'</div>';
}
function voucherViews(list, view, admin){
  if(view==='emp') return '<div id="report-card" class="bg-white dark:bg-slate-900 rounded-xl p-2 sm:p-3 shadow-xs border border-slate-300 dark:border-slate-700">'+reportTable(list,'emp')+'</div>';
  if(!list.length) return noDataBox();
  if(view==='cards') return cardsView(list, admin);
  if(view==='list') return listView(list, admin);
  return tableView(list, admin);
}
function vNo(v){ return v.voucherNo || v.id; }
function delBtn(v){ return '<button type="button" title="'+h(S.lang==='bn'?'ডিলিট':'Delete')+'" onclick="pinDeleteVoucher(\''+h(v.id)+'\')" class="inline-flex items-center ml-1 p-1 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer">'+ic('trash-2','w-3.5 h-3.5')+'</button>'; }
function askPin(title, sub, cb){ S.modal={ type:'pin', purpose:'cb', pin:'', title:title, sub:sub, cb:cb }; renderModal(); }
function pinFail(M, e){ M.busy=false; M.pin=''; renderModal(); toast(e && e.message ? e.message : String(e),'error'); }
function findV(id){ return (S.all.data||[]).concat(S.admin.queue||[], S.vview&&S.vview.v?[S.vview.v]:[]).filter(function(x){ return x && x.id===id; })[0]; }
function pinDeleteVoucher(id){
  var bn=S.lang==='bn', v=findV(id)||{id:id,total:0};
  confirmBox(bn?'এই ভাউচার ডিলিট করবেন?':'Delete this voucher?', vNo(v)+(v.empName?' • '+v.empName:'')+' • '+tk(v.total||0)+(bn?' — অ্যাডমিন পিন লাগবে। এটি অ্যাক্টিভিটি লগে থাকবে।':' — needs the admin PIN. It is kept in the activity log.'), function(){
    askPin(t('adminPin'), bn?'ভাউচার ডিলিট করতে অ্যাডমিন পিন দিন':'Enter the admin PIN to delete the voucher', function(pin, M){
      api('deleteVoucher', S.token, id, pin).then(function(){
        S.modal=null; renderModal(); QC={};
        if(S.vview && S.vview.id===id){ S.vview.dirty=true; closeVoucher(); }
        refreshAfterChange(); toast(bn?'ভাউচার ডিলিট হয়েছে।':'Voucher deleted.','success');
      }, function(e){ pinFail(M, e); });
    });
  });
}
function rowActs(v, admin){
  var bn=S.lang==='bn';
  return (admin?'<button type="button" onclick="openVoucher(\''+h(v.id)+'\',true)" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-[11px] font-bold cursor-pointer">'+ic('clipboard-check','w-3.5 h-3.5')+h(t('review'))+'</button>'
    : '<button type="button" onclick="openVoucher(\''+h(v.id)+'\')" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold cursor-pointer hover:text-pink-600">'+ic('eye','w-3.5 h-3.5')+h(bn?'ভিউ':'View')+'</button>')+
    '<button type="button" onclick="printVoucher(\''+h(v.id)+'\')" class="inline-flex items-center gap-1 ml-1 px-2 py-1 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[11px] font-bold cursor-pointer">'+ic('printer','w-3.5 h-3.5')+h(bn?'জেনারেট ভাউচার':'Generate Voucher')+'</button>'+(admin?delBtn(v):'');
}
function itemsTable(v){
  var c='py-1 px-2 border border-black dark:border-slate-400';
  var rows=(v.items||[]).map(function(it,i){ return '<tr><td class="'+c+' text-center text-slate-400 w-8">'+(i+1)+'</td><td class="'+c+' tl">'+h(it.description)+(it.remarks?' <span class="text-slate-400 italic">('+h(it.remarks)+')</span>':'')+'</td><td class="'+c+' text-center font-mono w-14">'+(num(it.qty)?fmt(it.qty):'')+'</td><td class="'+c+' text-right font-mono w-16">'+(num(it.rate)?fmt(it.rate):'')+'</td><td class="'+c+' text-right font-mono font-bold w-20">'+fmt(it.amount)+'</td></tr>'; }).join('');
  return '<div class="overflow-x-auto p-1.5"><table class="xtab ctab w-full text-xs border-collapse border-2 border-black dark:border-slate-300"><thead><tr class="bg-slate-800 text-white text-[10px] uppercase"><th class="'+c+'">SL</th><th class="'+c+' tl">'+h(S.lang==='bn'?'বিবরণ':'Item / Particulars')+'</th><th class="'+c+'">Qty</th><th class="'+c+' text-right">Rate</th><th class="'+c+' text-right">'+h(t('amount'))+'</th></tr></thead><tbody>'+rows+'</tbody><tfoot><tr class="bg-slate-50 dark:bg-slate-800/60 font-black"><td colspan="4" class="'+c+' text-right text-[11px] uppercase">'+h(t('grandTotal'))+'</td><td class="'+c+' text-right font-mono text-pink-600">'+fmt(v.total)+'</td></tr></tfoot></table></div>';
}
function vHead(v){
  return '<div class="min-w-0"><div class="flex flex-wrap items-center gap-1.5"><span class="font-mono text-[11px] font-bold '+(v.voucherNo?'text-pink-600':'text-slate-400')+'">'+h(vNo(v))+'</span>'+badge(v.status, v)+(v.submitCount>1?'<span class="text-[9px] px-1 rounded bg-rose-100 text-rose-700 font-bold">RE-SUBMIT</span>':'')+'</div><div class="text-xs font-bold truncate">'+h(v.empName)+' <span class="font-mono text-[10px] text-slate-400">'+h(v.empId)+'</span>'+(v.title?' <span class="text-pink-600 font-semibold">• '+h(v.title)+'</span>':'')+'</div><div class="text-[10px] text-slate-500">'+h(dmy(v.date))+' • '+v.itemCount+' '+h(t('items'))+'</div></div>';
}
/* v42: All Expenses (টেবিল) এর প্রতিটা ভাউচারের মাথায় সিরিয়াল নম্বর, তারিখ, আইটেম বড় করে */
function scsTHead(v){
  var chip='display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:800;white-space:nowrap';
  return '<div class="min-w-0" style="flex:1 1 260px;display:flex;flex-wrap:wrap;align-items:center;gap:6px 28px">'+
    '<div class="min-w-0" style="flex:0 1 auto"><div class="flex flex-wrap items-center gap-1.5"><span class="font-mono '+(v.voucherNo?'text-pink-600':'text-slate-400')+'" style="font-size:19px;font-weight:900;line-height:1.25">'+h(vNo(v))+'</span>'+badge(v.status, v)+(v.submitCount>1?'<span class="px-1.5 rounded bg-rose-100 text-rose-700 font-bold" style="font-size:10px">RE-SUBMIT</span>':'')+'</div>'+
    '<div class="font-bold" style="font-size:14px;line-height:1.35">'+h(v.empName)+' <span class="font-mono text-slate-500" style="font-size:12px">'+h(v.empId)+'</span>'+(v.title?' <span class="text-pink-600 font-semibold">• '+h(v.title)+'</span>':'')+'</div></div>'+
    '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px"><span class="font-mono" style="'+chip+';font-size:17px">'+ic('calendar','w-4 h-4 text-pink-600')+h(dmy(v.date))+'</span><span style="'+chip+';font-size:14px">'+v.itemCount+' '+h(t('items'))+'</span></div></div>';
}
function tableView(list, admin){
  return '<div class="space-y-2">'+list.map(function(v){ return '<div class="bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs overflow-hidden"><div class="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/50">'+scsTHead(v)+'<div class="flex items-center">'+rowActs(v, admin)+'</div></div>'+itemsTable(v)+'</div>'; }).join('')+'</div>';
}
function cardsView(list, admin){
  return '<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">'+list.map(function(v){
    return '<div class="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-xs flex flex-col gap-1.5">'+vHead(v)+
      '<div class="flex items-center justify-between gap-2"><span class="font-black font-mono text-base">'+tk(v.total)+'</span><div class="flex">'+rowActs(v, admin)+'</div></div></div>'; }).join('')+'</div>';
}
function listView(list, admin){
  return '<div class="bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs divide-y divide-slate-100 dark:divide-slate-800">'+list.map(function(v,i){
    return '<button type="button" onclick="openVoucher(\''+h(v.id)+'\','+(admin?'true':'false')+')" class="w-full flex items-center gap-2 px-2.5 py-1.5 text-left hover:bg-pink-50/50 dark:hover:bg-slate-800/50 cursor-pointer"><span class="w-5 text-[10px] font-bold text-slate-400 text-center">'+(i+1)+'</span><span class="flex-1 min-w-0"><span class="block text-xs font-bold truncate">'+h(v.empName)+(v.title?' <span class="font-semibold text-pink-600">• '+h(v.title)+'</span>':'')+'</span><span class="block text-[10px] text-slate-500 truncate">'+h(dmy(v.date))+' • <span class="font-mono">'+h(vNo(v))+'</span></span></span>'+badge(v.status, v)+'<span class="font-mono font-black text-xs w-20 text-right">'+fmt(v.total)+'</span>'+ic('chevron-right','w-4 h-4 text-slate-300')+'</button>'; }).join('')+'</div>';
}
function noDataBox(){ return '<div class="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-400">'+h(t('noData'))+'</div>'; }
function renderBack(){
  var bn=S.lang==='bn', L=S.all.back;
  var html='<div class="space-y-2.5 w-full">'+topBar('', bn?'ফেরত আসা খরচ (SEND BACK)':'SENT BACK FOR CORRECTION', L?String(L.length):'', '');
  if(!L) return html+'<div class="py-16 flex justify-center">'+ic('loader-circle','w-8 h-8 animate-spin text-pink-600')+'</div></div>';
  if(!L.length) return html+'<div class="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-400">'+h(bn?'কোনো ফেরত আসা খরচ নেই।':'Nothing has been sent back.')+'</div></div>';
  return html+seg("setAll('sort','%V')",[['new',bn?'নতুন আগে':'Newest first','arrow-down-wide-narrow'],['old',bn?'পুরনো আগে':'Oldest first','arrow-up-narrow-wide']],S.all.sort==='old'?'old':'new')+'<div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 mt-2">'+sortList(L, S.all.sort==='old'?'old':'new').map(function(v){
    return '<div class="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-rose-200 dark:border-rose-900 shadow-xs space-y-2"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="font-bold text-sm truncate">'+h(v.empName)+' <span class="font-mono text-[10px] text-slate-400">'+h(v.empId)+'</span></div>'+(v.title?'<div class="text-[11px] font-semibold text-pink-600 truncate">'+h(v.title)+'</div>':'')+'<div class="text-[11px] text-slate-500">'+h(dmy(v.date))+' • '+v.itemCount+' '+h(t('items'))+' • <span class="font-mono">'+h(v.id)+'</span></div></div><span class="font-black font-mono">'+tk(v.total)+'</span></div>'+
      '<div class="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200"><div class="font-bold flex items-center gap-1">'+ic('message-square-warning','w-3.5 h-3.5')+h(t('adminNote'))+(v.returnedAt?' <span class="font-normal text-[10px] text-rose-500">('+h(v.returnedAt)+')</span>':'')+'</div><div class="italic mt-0.5">'+(v.adminNote?'"'+h(v.adminNote)+'"':h(bn?'(কোনো নোট নেই)':'(no note)'))+'</div></div>'+
      '<div class="flex items-center justify-end gap-1.5"><button type="button" onclick="openVoucher(\''+h(v.id)+'\')" class="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">'+ic('eye','w-3.5 h-3.5 inline -mt-0.5')+' '+h(bn?'ভিউ':'View')+'</button><button type="button" onclick="openDraftNow(\''+h(v.id)+'\')" class="px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-700 text-white cursor-pointer">'+ic('pen-line','w-3.5 h-3.5 inline -mt-0.5')+' '+h(bn?'এডিট করে আবার সাবমিট':'Edit & Resubmit')+'</button></div></div>'; }).join('')+'</div></div>';
}

var TH = 'py-2 px-3 border border-slate-600';
function reportTable(list, mode){
  var a={view:mode||'table'}, d=list||sortedData(), total=0, rows='', head='', foot='', cols=0;
  if(a.view==='emp'){
    var map={}, order=[];
    d.forEach(function(v){ if(!map[v.empId]){ map[v.empId]={ id:v.empId, name:v.empName, desig:v.designation, n:0, ap:0, pe:0, re:0, dr:0, tot:0 }; order.push(v.empId); } var m=map[v.empId]; m.n++; m.tot+=v.total; if(v.status==='Approved') m.ap+=v.total; if(v.status==='Submitted') m.pe+=v.total; if(v.status==='Returned') m.re+=v.total; if(v.status==='Draft') m.dr+=v.total; });
    order.sort(function(x,y){ return x.localeCompare(y, undefined, {numeric:true}); });
    head = '<th class="'+TH+' w-12">SL</th><th class="'+TH+' w-28">'+h(t('empId'))+'</th><th class="'+TH+' text-left">'+h(t('empName'))+'</th><th class="'+TH+'">'+h(t('designation'))+'</th><th class="'+TH+' w-20">'+h(t('vouchers'))+'</th><th class="'+TH+' text-right">'+h(t('Approved'))+'</th><th class="'+TH+' text-right">'+h(t('Submitted'))+'</th><th class="'+TH+' text-right">'+h(t('Returned'))+'</th><th class="'+TH+' text-right bg-slate-900 font-black w-36">'+h(t('total'))+' (৳)</th><th class="'+TH+' w-20 no-print">'+h(t('action'))+'</th>';
    cols=10;
    var sums={ap:0,pe:0,re:0,n:0};
    rows = order.map(function(id, i){ var m=map[id]; total+=m.tot; sums.ap+=m.ap; sums.pe+=m.pe; sums.re+=m.re; sums.n+=m.n;
      return '<tr class="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"><td class="py-1.5 px-2 text-center border border-slate-300 dark:border-slate-700">'+(i+1)+'</td><td class="py-1.5 px-3 text-center border border-slate-300 dark:border-slate-700 font-mono font-bold">'+h(m.id)+'</td><td class="py-1.5 px-3 border border-slate-300 dark:border-slate-700 font-semibold">'+h(m.name)+'</td><td class="py-1.5 px-3 border border-slate-300 dark:border-slate-700 text-center">'+h(m.desig)+'</td><td class="py-1.5 px-3 border border-slate-300 dark:border-slate-700 text-center">'+m.n+'</td><td class="py-1.5 px-3 border border-slate-300 dark:border-slate-700 text-right font-mono text-emerald-700 dark:text-emerald-400">'+fmt(m.ap)+'</td><td class="py-1.5 px-3 border border-slate-300 dark:border-slate-700 text-right font-mono text-amber-700 dark:text-amber-400">'+fmt(m.pe)+'</td><td class="py-1.5 px-3 border border-slate-300 dark:border-slate-700 text-right font-mono text-rose-700 dark:text-rose-400">'+fmt(m.re)+'</td><td class="py-1.5 px-3 border border-slate-300 dark:border-slate-700 text-right font-mono font-black">'+fmt(m.tot)+'</td><td class="py-1.5 px-2 border border-slate-300 dark:border-slate-700 text-center no-print"><button type="button" onclick="openEmpReport(\''+h(m.id)+'\')" class="text-[11px] font-bold text-pink-600 hover:underline cursor-pointer">'+h(t('view'))+'</button></td></tr>'; }).join('');
    foot = '<tr class="bg-slate-100 dark:bg-slate-800 font-black text-xs sm:text-sm border-t-2 border-slate-800"><td colspan="4" class="py-2 px-4 text-center border border-slate-400 uppercase tracking-wider">'+h(t('grandTotal'))+'</td><td class="py-2 px-3 text-center border border-slate-400">'+sums.n+'</td><td class="py-2 px-3 text-right border border-slate-400 font-mono">'+fmt(sums.ap)+'</td><td class="py-2 px-3 text-right border border-slate-400 font-mono">'+fmt(sums.pe)+'</td><td class="py-2 px-3 text-right border border-slate-400 font-mono">'+fmt(sums.re)+'</td><td class="py-2 px-3 text-right border border-slate-400 font-mono text-pink-600 dark:text-pink-400">'+tk(total)+'</td><td class="border border-slate-400 no-print"></td></tr>';
  } else {
    head = '<th class="'+TH+' w-12">SL</th><th class="'+TH+' w-24">'+h(t('date'))+'</th><th class="'+TH+' w-44">'+h(t('voucherNo'))+'</th><th class="'+TH+' w-24">'+h(t('empId'))+'</th><th class="'+TH+' text-left">'+h(t('empName'))+'</th><th class="'+TH+' w-16">'+h(t('items'))+'</th><th class="'+TH+' text-right bg-slate-900 font-black w-36">'+h(t('amount'))+' (৳)</th><th class="'+TH+' w-32">'+h(t('status'))+'</th><th class="'+TH+' w-48 no-print">'+h(t('action'))+'</th>';
    cols=9;
    rows = d.map(function(v,i){ total+=v.total;
      return '<tr class="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"><td class="py-1.5 px-2 text-center border border-slate-300 dark:border-slate-700">'+(i+1)+'</td><td class="py-1.5 px-2 text-center border border-slate-300 dark:border-slate-700 whitespace-nowrap">'+h(dmy(v.date))+'</td><td class="py-1.5 px-2 border border-slate-300 dark:border-slate-700 font-mono text-[11px] font-bold">'+h(vNo(v))+'</td><td class="py-1.5 px-2 text-center border border-slate-300 dark:border-slate-700 font-mono">'+h(v.empId)+'</td><td class="py-1.5 px-3 border border-slate-300 dark:border-slate-700 font-semibold">'+h(v.empName)+'</td><td class="py-1.5 px-2 text-center border border-slate-300 dark:border-slate-700">'+v.itemCount+'</td><td class="py-1.5 px-3 text-right border border-slate-300 dark:border-slate-700 font-mono font-bold">'+fmt(v.total)+'</td><td class="py-1.5 px-2 text-center border border-slate-300 dark:border-slate-700">'+badge(v.status)+'</td><td class="py-1.5 px-2 text-center border border-slate-300 dark:border-slate-700 no-print whitespace-nowrap">'+
        actBtns(v)+'</td></tr>'; }).join('');
    foot = '<tr class="bg-slate-100 dark:bg-slate-800 font-black text-xs sm:text-sm border-t-2 border-slate-800"><td colspan="6" class="py-2 px-4 text-center border border-slate-400 uppercase tracking-wider">'+h(t('grandTotal'))+'</td><td class="py-2 px-3 text-right border border-slate-400 font-mono text-pink-600 dark:text-pink-400">'+tk(total)+'</td><td colspan="2" class="border border-slate-400"></td></tr>';
  }
  if(!rows) rows = '<tr><td colspan="'+cols+'" class="py-8 text-center text-slate-400 border border-slate-300 dark:border-slate-700">'+h(t('noData'))+'</td></tr>';
  foot += '<tr class="bg-white dark:bg-slate-900 text-xs border-b border-slate-400 font-semibold"><td class="py-1.5 px-2 text-center border border-slate-400 font-bold">'+h(t('inWord'))+'</td><td colspan="'+(cols-1)+'" class="tl py-1.5 px-4 border border-slate-400 text-slate-700 dark:text-slate-300 italic">'+h(inWords(total))+'</td></tr>';
  return '<div class="border border-slate-700 dark:border-slate-400 rounded-lg overflow-hidden scs-hscroll scs-pan"><table class="ctab w-full border-collapse text-xs sm:text-sm font-sans print-table"><thead><tr class="bg-slate-800 text-white font-bold text-center border-b border-slate-700">'+head+'</tr></thead><tbody class="divide-y divide-slate-300 dark:divide-slate-700 font-medium">'+rows+'</tbody><tfoot>'+foot+'</tfoot></table></div>';
}

/* ============================== VOUCHER (user's own "VOUCHER FORM") ==============================
 * The scanned form (VOUCHER_BG) is the page; data is placed on it at exact positions (pt).
 * Form size 692.911pt x 470.331pt, 10 item rows per page (more items -> continuation pages). */
/* New A4-landscape VOUCHER FORM (vector SVG background, 841.89 x 595.28 pt, 17 item rows per page) */
var VF = { W:841.89, H:595.28, ROWS:(function(){ var r=[]; for(var i=0;i<=17;i++) r.push(140.53+i*19.163); return r; })(), IW:[466.31,485.47],
  COL:{ sl:[49.37,108.17], item:[108.17,543.8], qty:[543.8,624.89], rate:[624.89,698.11], amt:[698.11,793.26] } };
function vfBox(x0,x1,y0,y1,html,align,extra){ return '<div class="vf-t" style="left:'+x0+'pt;top:'+y0+'pt;width:'+(x1-x0)+'pt;height:'+(y1-y0)+'pt;justify-content:'+(align||'flex-start')+';'+(extra||'')+'"><span class="vf-in">'+html+'</span></div>'; }
function vfQty(it){ return num(it.qty)? fmt(it.qty) : ''; }
function vfParticular(it){
  var cat = String(it.category||'').split(' / ')[0];
  var s = h(it.description||'');
  if(it.remarks) s += ' <span class="vf-sm">('+h(it.remarks)+')</span>';
  return s;
}
function longDate(s){ var p=String(s||'').split('-'); if(p.length!==3) return s||''; return parseInt(p[2],10)+' '+MONTHS[parseInt(p[1],10)-1]+' '+p[0]; }
function voucherPages(v, mode){
  var withBg = mode!=='data' && sett().voucherMode!=='data';
  var per=17, R=VF.ROWS, C=VF.COL;
  var items=v.items||[], pages=[], n=Math.max(1,Math.ceil(items.length/per)), st=v.status;
  for(var p=0;p<n;p++){
    var chunk=items.slice(p*per,(p+1)*per), last=p===n-1, o='';
    o += vfBox(122,320,63,79, h(v.voucherNo||(st==='Draft'?'DRAFT':''))+(n>1?' <span class="vf-sm vf-mute">(Page '+(p+1)+'/'+n+')</span>':''), 'flex-start','font-weight:700');
    o += vfBox(184,320,76,92, h(v.empId), 'flex-start','font-weight:700');
    o += vfBox(138,320,93,109, h(v.empName)+(v.designation?' <span class="vf-sm vf-mute">('+h(v.designation)+')</span>':''), 'flex-start','font-weight:700');
    o += vfBox(645,795,93,109, h(longDate(v.date)), 'flex-start','font-weight:700');
    if(st==='Draft'||st==='Returned') o += vfBox(325,470,94,110,'<span class="vf-status">'+h(st==='Submitted'?'PENDING APPROVAL':st==='Returned'?'SENT BACK FOR CORRECTION':'DRAFT — NOT SUBMITTED')+'</span>','center');
    chunk.forEach(function(it,i){
      var y0=R[i], y1=R[i+1];
      o += vfBox(C.sl[0],C.sl[1],y0,y1, String(p*per+i+1),'center');
      o += vfBox(C.item[0]+4,C.item[1]-3,y0,y1, vfParticular(it),'flex-start','overflow:hidden;white-space:nowrap');
      o += vfBox(C.qty[0],C.qty[1],y0,y1, vfQty(it),'center');
      o += vfBox(C.rate[0],C.rate[1],y0,y1, num(it.rate)?fmt(it.rate):'','center');
      o += vfBox(C.amt[0],C.amt[1],y0,y1, fmt(it.amount),'center','font-weight:600');
    });
    if(last){
      o += vfBox(112,694,VF.IW[0],VF.IW[1], '<i>'+h(inWords(v.total))+'</i>','flex-start','font-weight:600');
      o += vfBox(C.amt[0],C.amt[1],VF.IW[0],VF.IW[1], '৳ '+fmt(v.total),'center','font-weight:800;font-size:11pt');
    } else {
      o += vfBox(112,694,VF.IW[0],VF.IW[1], '<span class="vf-sm vf-mute">Continued on next page… (Page total ৳ '+fmt(chunk.reduce(function(a,x){return a+num(x.amount);},0))+')</span>','flex-start');
    }
    var sg='position:absolute;object-fit:contain;';
    if(v.userSign) o += '<img src="'+v.userSign+'" style="'+sg+'left:30pt;top:509pt;width:100pt;height:34pt">';
    o += vfBox(25,135,569.5,580.5, h(v.empName),'center','font-weight:700;font-size:7.5pt');
    var AP=sett().approvers||[];
    var __ap=function(s){ var m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); if(!m) return String(s||''); var H=+m[4], ap=H>=12?'PM':'AM', h12=H%12||12; return parseInt(m[3],10)+' '+MONTHS[parseInt(m[2],10)-1]+' '+m[1]+', '+h12+':'+m[5]+' '+ap; };
    [[v.appr1At,AP[0],527],[v.appr2At,AP[1],722]].forEach(function(x){ if(!x[0]) return;
      if(x[1] && x[1].sign) o += '<img src="'+h(signUrl(x[1].sign))+'" style="'+sg+'filter:grayscale(1) contrast(2.6) brightness(.7);mix-blend-mode:multiply;left:'+(x[2]-85)+'pt;top:503pt;width:170pt;height:40pt">';
      o += '<div style="position:absolute;left:'+(x[2]-78)+'pt;top:545.5pt;width:156pt;text-align:center;font-size:6.5pt;font-weight:700;color:#000;line-height:1">'+h(__ap(x[0]))+'</div>'; });
    if(v.submittedAt && (v.status==='Submitted'||v.status==='Approved')) o += '<div style="position:absolute;left:22pt;top:545.5pt;width:116pt;text-align:center;font-size:6.5pt;font-weight:700;color:#000;line-height:1">'+h(__ap(v.submittedAt))+'</div>';
    pages.push(o);
  }
  return pages.map(function(o){
    return '<div class="vf-page vf-paper-a4"><div class="vf-form">'+(withBg?'<img class="vf-bg" src="'+VOUCHER_BG+'" alt="">':'')+o+'</div></div>';
  }).join('');
}
function voucherSheet(v){ return '<div class="vf-preview-wrap">'+voucherPages(v,'full')+'</div>'; }

function openVoucher(id, adminMode){
  if(S.modal){ S.modal=null; renderModal(); }
  var pre=(S.all.data||[]).concat(S.admin.queue||[]).filter(function(x){ return x.id===id && x.items; })[0];
  S.vview={ v:pre||null, id:id, adminMode:!!adminMode && isAdmin(), editMode:false, dirty:false, sel:0, from:window.scrollY };
  render(); window.scrollTo(0,0);
  api('getVoucher', S.token, id).then(function(v){ if(S.vview && S.vview.id===id){ S.vview.v=v; render(); } }).catch(function(e){ toast(e.message,'error'); });
}
function printVoucher(id){
  var go2 = function(v){ doPrint('<div class="print-voucher">'+voucherPages(v)+'</div>', 'voucher'); };
  var withNo = function(v){
    if(v.voucherNo || v.status==='Draft'){ go2(v); return; }
    call('assignVoucherNos', S.token, [v.id]).then(function(m){ v.voucherNo=m[v.id]||''; patchNo(v.id, v.voucherNo); go2(v); }).catch(function(){});
  };
  if(S.vview && S.vview.v && S.vview.v.id===id){ withNo(S.vview.v); return; }
  call('getVoucher', S.token, id).then(withNo).catch(function(){});
}
function patchNo(id, no){
  [S.all.data, S.admin.queue, S.vview && [S.vview.v]].forEach(function(L){ (L||[]).forEach(function(x){ if(x && x.id===id) x.voucherNo=no; }); });
  for(var k in QC) (QC[k]||[]).forEach(function(x){ if(x.id===id) x.voucherNo=no; });
  if(!S.modal) render();
}
/* Any report print = generate vouchers (one form per voucher) for everything in the current report */
function printReport(){
  var f = allFilter(); f.withItems = true; f.withSign = true;
  call('listVouchers', S.token, f).then(function(r){
    var list = r.vouchers.filter(function(v){ return (v.items||[]).length; });
    if(!list.length){ toast(S.lang==='bn'?'প্রিন্ট করার মতো কোনো ভাউচার নেই।':'No voucher to print.','error'); return; }
    list.sort(function(a,b){ return a.date===b.date ? (a.empId<b.empId?-1:1) : (a.date<b.date?-1:1); });
    list.forEach(function(v){ v.items.sort(function(a,b){ return a.createdAt<b.createdAt?-1:1; }); });
    toast((S.lang==='bn'?'ভাউচার তৈরি হচ্ছে: ':'Generating vouchers: ')+list.length,'info');
    var need=list.filter(function(v){ return !v.voucherNo && v.status!=='Draft'; }).map(function(v){ return v.id; });
    (need.length?call('assignVoucherNos', S.token, need):Promise.resolve({})).then(function(m){
      list.forEach(function(v){ if(m[v.id]){ v.voucherNo=m[v.id]; patchNo(v.id, v.voucherNo); } });
      doPrint('<div class="print-voucher">'+list.map(function(v){ return voucherPages(v); }).join('')+'</div>', 'voucher');
    });
  }).catch(function(){});
}
/* v31: মাসিক টোটাল রিপোর্ট — চলতি ফিল্টারের (মাস/বছর/লাইফটাইম/তারিখ) সব সাবমিট করা ভাউচার আলাদা আলাদা বিবরণসহ, শেষে সব মিলিয়ে টোটাল আর ডান পাশে ২ জন অ্যাপ্রুভারের সিগনেচার */
function printTotalReport(){
  var bn=S.lang==='bn', f=allFilter(); f.withItems=true; f.status='All';
  call('listVouchers', S.token, f).then(function(r){
    var list=(r.vouchers||[]).filter(function(v){ return (v.status==='Submitted'||v.status==='Approved') && (v.items||[]).length; });
    if(!list.length){ toast(bn?'রিপোর্ট করার মতো কোনো সাবমিট করা ভাউচার নেই।':'No submitted voucher to report.','error'); return; }
    list.sort(function(a,b){ return a.date===b.date ? (String(a.voucherNo)<String(b.voucherNo)?-1:1) : (a.date<b.date?-1:1); });
    var need=list.filter(function(v){ return !v.voucherNo; }).map(function(v){ return v.id; });
    (need.length?call('assignVoucherNos', S.token, need):Promise.resolve({})).then(function(m){
      list.forEach(function(v){ if(m&&m[v.id]){ v.voucherNo=m[v.id]; patchNo(v.id, v.voucherNo); } });
      var C='border:1px solid #000;padding:2px 4px;', grand=0, cnt=0, sl=0;
      var body=list.map(function(v){
        var its=(v.items||[]).slice().sort(function(a,b){ return a.createdAt<b.createdAt?-1:1; }), tot=0;
        var rows=its.map(function(it,i){ tot+=num(it.amount); sl++; return '<tr><td style="'+C+'text-align:center">'+(i+1)+'</td><td style="'+C+'">'+h(it.description||'')+(it.remarks?' <span style="font-size:8px">('+h(it.remarks)+')</span>':'')+'</td><td style="'+C+'text-align:center">'+(num(it.qty)?fmt(it.qty):'')+'</td><td style="'+C+'text-align:center">'+(num(it.rate)?fmt(it.rate):'')+'</td><td style="'+C+'text-align:center">'+fmt(it.amount)+'</td></tr>'; }).join('');
        grand+=num(v.total||tot); cnt++;
        return '<tbody style="break-inside:avoid;page-break-inside:avoid">'+
          '<tr style="background:#e2e8f0;font-weight:700"><td colspan="5" style="'+C+'">'+h(v.voucherNo||'')+' &nbsp;•&nbsp; '+h(dmy(v.date))+' &nbsp;•&nbsp; '+h(v.empName)+(v.designation?' ('+h(v.designation)+')':'')+' &nbsp;•&nbsp; '+h(v.status==='Approved'?(bn?'অ্যাপ্রুভড':'Approved'):(bn?'সাবমিটেড':'Submitted'))+'</td></tr>'+
          rows+
          '<tr style="font-weight:700"><td colspan="4" style="'+C+'text-align:right">'+h(bn?'ভাউচার মোট':'Voucher total')+'</td><td style="'+C+'text-align:center">'+fmt(v.total||tot)+'</td></tr></tbody>';
      }).join('');
      var AP=sett().approvers||[];
      var sigs='<div style="display:flex;justify-content:flex-end;gap:48px;margin-top:46px;break-inside:avoid;page-break-inside:avoid">'+[0,1].map(function(i){ var a=AP[i]||{}, nm=(a.name&&!/^\s*(https?:|data:)/i.test(a.name))?a.name:('Approver '+(i+1));
        return '<div style="width:190px;text-align:center"><div style="height:46px;display:flex;align-items:flex-end;justify-content:center">'+(a.sign?'<img src="'+h(signUrl(a.sign))+'" style="max-height:44px;max-width:170px;object-fit:contain">':'')+'</div><div style="border-top:1px solid #000;margin-top:3px;padding-top:3px;font-size:11px;font-weight:700">'+h(nm)+'</div><div style="font-size:10px">'+h(bn?'অ্যাপ্রুভার':'Approver')+'</div></div>'; }).join('')+'</div>';
      var table='<table style="width:100%;border-collapse:collapse;font-size:10px"><thead style="display:table-header-group"><tr style="background:#1e293b;color:#fff"><th style="'+C+'width:32px">SL</th><th style="'+C+'text-align:left">'+h(bn?'বিবরণ':'Description')+'</th><th style="'+C+'width:60px">'+h(bn?'পরিমাণ':'Qty')+'</th><th style="'+C+'width:70px">'+h(bn?'রেট':'Rate')+'</th><th style="'+C+'width:90px">'+h(bn?'টাকা':'Amount')+'</th></tr></thead>'+body+
        '<tfoot style="display:table-row-group"><tr style="font-weight:800;background:#f1f5f9"><td colspan="4" style="'+C+'text-align:right">'+h(bn?'সর্বমোট ('+cnt+' টি ভাউচার)':'GRAND TOTAL ('+cnt+' vouchers)')+'</td><td style="'+C+'text-align:center">'+fmt(grand)+'</td></tr><tr><td colspan="5" style="'+C+'text-align:left;font-size:10.5px"><b>'+h(t('inWord'))+'</b> <i>'+h(inWords(grand))+'</i></td></tr></tfoot></table>';
      doPrint('<div class="print-report">'+reportHead(bn?'মাসিক টোটাল খরচ রিপোর্ট':'TOTAL EXPENSE REPORT', reportSub())+table+sigs+'</div>', 'report');
    });
  }).catch(function(e){ toast((e&&e.message)||'Failed','error'); });
}
function printReportTable(){
  doPrint('<div class="print-report">'+reportHead(reportTitle(), reportSub())+reportTable(sortedData(), S.all.view==='emp'?'emp':'table')+sigBlock()+'</div>', 'report');
}
function doPrint(html, kind){
  var pa=document.getElementById('print-area');
  pa.innerHTML=html;
  document.body.classList.add('printing', 'printing-'+kind);
  var imgs=[].slice.call(pa.querySelectorAll('img'));
  Promise.all(imgs.map(function(i){ return i.decode ? i.decode().catch(function(){}) : null; })).then(function(){ setTimeout(function(){
    window.print();
    setTimeout(function(){ document.body.classList.remove('printing','printing-voucher','printing-report'); pa.innerHTML=''; }, 500);
  }, 80); });
}

/* ============================== ADMIN ============================== */
function openAdminPin(){ if(window.SCS&&SCS.superDirect && SCS.superDirect()){ api('adminUnlock',S.token,SCS.adminPin).then(function(r){ if(!r.ok){ toast(r.message,'error'); return; } S.token=r.token; S.role='admin'; LS.set('scs_exp_token',r.token); LS.set('scs_exp_role','admin'); call('getBootstrap',S.token).then(function(b){ S.boot=b; go('admin'); }); },function(e){ toast(e.message,'error'); }); return; } S.modal={ type:'pin', purpose:'admin', pin:'', title:t('adminPin'), sub:t('adminPinSub') }; renderModal(); }
function doAdminUnlock(pin){
  S.modal.busy=true; renderModal();
  api('adminUnlock', S.token, pin).then(function(r){
    if(!r.ok){ S.modal.busy=false; S.modal.pin=''; renderModal(); toast(r.message,'error'); return; }
    S.token=r.token; S.role='admin'; LS.set('scs_exp_token',r.token); LS.set('scs_exp_role','admin');
    S.modal=null; renderModal();
    toast(S.lang==='bn'?'অ্যাডমিন অ্যাক্সেস দেওয়া হয়েছে।':'Admin access granted.','success');
    call('getBootstrap', S.token).then(function(b){ S.boot=b; go('admin'); });
  }, function(e){ S.modal.busy=false; S.modal.pin=''; renderModal(); toast(e.message,'error'); });
}
function setAdminTab(k){ S.admin.tab=k; S.admin.emp=null; render(); loadAdminTab(); }
function loadAdminTab(silent){
  var k=S.admin.tab;
  if(k==='queue'){ var A0=S.admin, f={ mode:A0.mode||'month', status:A0.st||'All', empId:A0.emp2||'', withItems:true }; if(f.mode==='month'){ f.year=S.year; f.month=S.month; } if(f.mode==='date') f.date=A0.date||todayStr(); var key='A'+JSON.stringify(f);
    S.admin.queue=QC[key]||null;
    (QC[key]||silent?api:call)('listVouchers', S.token, f).then(function(r){ QC[key]=r.vouchers; S.admin.queue=r.vouchers; if(S.page==='admin' && !S.vview) render(); }).catch(function(){}); }
  if(k==='log') call('getActivityLog', S.token, 1000).then(function(r){ S.admin.log=r; render(); }).catch(function(){});
  if(k==='backup') call('getBackupInfo', S.token).then(function(r){ S.admin.bk=r; if(S.admin.tab==='backup') render(); }).catch(function(){});
}
function setAdminSort(k){ S.admin.sort=k; render(); }
function adminShiftMonth(d){ var m=S.month+d, y=S.year; if(m<1){ m=12; y--; } if(m>12){ m=1; y++; } S.month=m; S.year=y; render(); loadAdminTab(); }
function setAdminSt(k,v){ S.admin[k]=v; render(); loadAdminTab(); }
function adminCard(icon, title, body, right){
  return '<div class="bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-slate-300 dark:border-slate-700 space-y-4"><div class="flex items-center justify-between border-b border-slate-300 dark:border-slate-700 pb-2"><h2 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">'+ic(icon,'w-4 h-4 text-pink-600')+'<span>'+h(title)+'</span></h2>'+(right||'')+'</div>'+body+'</div>';
}

function renderAdmin(){
  var A=S.admin;
  var tabs=[['queue','clipboard-check','a1'],['voucher','receipt','a4n'],['sign','pen-tool','sign']]; if(A.tab!=='voucher' && A.tab!=='sign') A.tab='queue';
  var body='';
  if(A.tab==='queue') body = adminQueue();
  if(A.tab==='emp') body = adminEmp();
  if(A.tab==='cat') body = adminCat();
  if(A.tab==='voucher') body = adminVoucherSet();
  if(A.tab==='sign') body = scsAdminSigns();
  if(A.tab==='security') body = adminSecurity();
  if(A.tab==='log') body = adminLog();
  if(A.tab==='backup') body = adminBackup();
  return '<div class="space-y-4"><div class="bg-slate-900 text-white rounded-2xl px-5 py-3.5 shadow-md border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div class="flex items-center gap-2.5"><div class="w-9 h-9 rounded-xl bg-pink-600/20 text-pink-400 flex items-center justify-center shrink-0 border border-pink-500/30">'+ic('shield-check','w-5 h-5 text-pink-400')+'</div><div><h1 class="text-base sm:text-lg font-bold text-white leading-tight">'+h(t('adminTitle'))+'</h1><p class="text-[11px] text-slate-400">'+h(S.lang==='bn'?'খরচ অ্যাপ্রুভ এবং ভাউচার ও সিগনেচার সেটিং':'Expense approval, voucher & signature settings')+'</p></div></div><div class="flex items-center gap-2"><button type="button" onclick="syncAll()" class="px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"><span>'+h(t('syncData'))+'</span></button></div></div>'+
    '<div class="flex items-center gap-1 sm:gap-2 overflow-x-auto pb-1 border-b border-slate-300 dark:border-slate-700 text-xs font-semibold">'+tabs.map(function(x){ return segBtn(A.tab===x[0], "setAdminTab('"+x[0]+"')", ic(x[1],'w-3.5 h-3.5')+'<span>'+h(x[0]==='sign'?(S.lang==='bn'?'সিগনেচার সেটআপ':'Signature Setup'):String(t(x[2])).replace(/^[0-9০-৯]+\.\s*/,''))+'</span>'); }).join('')+'</div>'+
    body+'</div>';
}

function miniTable(head, rows, empty){
  return '<div class="overflow-x-auto custom-scrollbar"><table class="w-full text-left text-xs"><thead><tr class="border-b border-slate-300 dark:border-slate-700 text-slate-400 font-bold uppercase">'+head+'</tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">'+(rows||'<tr><td colspan="12" class="py-6 text-center text-slate-400">'+h(empty||t('noData'))+'</td></tr>')+'</tbody></table></div>';
}

function adminQueue(){
  var A=S.admin, q=A.queue?sortList(A.queue, A.sort||'new'):null, st=A.st||'All', bn=S.lang==='bn', av=A.view||(window.innerWidth<768?'cards':'table');
  var am=A.mode||'month', DI=inputCls('!py-1 !px-2 !w-auto font-bold');
  var aPer = seg("setAdminSt('mode','%V')",[['date',bn?'তারিখ':'Date'],['month',bn?'মাসিক':'Monthly'],['lifetime',bn?'লাইফটাইম':'Lifetime']],am)+
    (am==='month'?stepper(mName(S.month)+' '+S.year,'adminShiftMonth'):am==='date'?'<input type="date" value="'+h(A.date||todayStr())+'" onchange="setAdminSt(\'date\',this.value)" class="'+DI+'">':'')+
    seg("setAdminSort('%V')",[['new',bn?'নতুন আগে':'Newest first','arrow-down-wide-narrow'],['old',bn?'পুরনো আগে':'Oldest first','arrow-up-narrow-wide']],A.sort||'new');
  var empOpts=[['',t('allEmp')]].concat(emps().map(function(e){ return [e.id, e.name+' ('+e.id+')']; }));
  var filt='<div class="flex flex-wrap items-center gap-1.5">'+
    aPer+pills("setAdminSt('st','%V')",[['All',bn?'সব':'All'],['Submitted',bn?'অ্যাপ্রুভ বাকি':'Not approved'],['Approved',t('Approved')],['Returned',t('Returned')]],st)+
    '<div class="w-full overflow-x-auto custom-scrollbar order-last">'+pills("setAdminSt('emp2','%V')",[['',bn?'সবাই':'All']].concat(emps().map(function(e){ return [e.id, e.name]; })),A.emp2||'')+'</div>'+
    '<div class="ml-auto">'+viewToggle(av,'setAdminView')+'</div></div>';
  var tot=(q||[]).reduce(function(a,v){return a+v.total;},0);
  var head='<div class="flex items-center gap-2 bg-white dark:bg-slate-900 rounded-xl px-2.5 py-1.5 border border-slate-300 dark:border-slate-700"><span class="text-sm font-bold flex items-center gap-1.5">'+ic('clipboard-check','w-4 h-4 text-pink-600')+h(t('a1'))+(q?' ('+q.length+')':'')+'</span><span class="ml-auto text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-900 text-white">'+tk(tot)+'</span></div>';
  if(!q) return '<div class="space-y-2">'+head+filt+'<div class="py-10 flex justify-center">'+ic('loader-circle','w-7 h-7 animate-spin text-pink-600')+'</div></div>';
  return '<div class="space-y-2">'+head+filt+voucherViews(q, av, true)+'</div>';
}
function setAdminView(v){ S.admin.view=v; render(); }

function adminEmp(){
  var E = S.admin.emp || { id:'', name:'', designation:'', department:'', mobile:'', pin:'', active:true, _orig:'' };
  S.admin.emp = E;
  var form = '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">'+
    '<div>'+lbl(t('empId')+' *')+'<input type="text" value="'+h(E.id)+'" oninput="S.admin.emp.id=this.value" placeholder="E001" class="'+inputCls('font-mono font-bold')+'"></div>'+
    '<div class="lg:col-span-2">'+lbl(t('empName')+' *')+'<input type="text" value="'+h(E.name)+'" oninput="S.admin.emp.name=this.value" class="'+inputCls('font-bold')+'"></div>'+
    '<div>'+lbl(t('designation'))+'<input type="text" value="'+h(E.designation)+'" oninput="S.admin.emp.designation=this.value" class="'+inputCls()+'"></div>'+
    '<div>'+lbl(t('mobile'))+'<input type="text" value="'+h(E.mobile)+'" oninput="S.admin.emp.mobile=this.value" class="'+inputCls('font-mono')+'"></div>'+
    '<div>'+lbl(S.lang==='bn'?'ব্যক্তিগত সাবমিট পিন (ঐচ্ছিক)':'Personal Submit PIN (optional)')+'<input type="text" inputmode="numeric" maxlength="8" value="'+h(E.pin)+'" oninput="S.admin.emp.pin=this.value.replace(/\\D/g,\'\');this.value=S.admin.emp.pin" placeholder="2019" class="'+inputCls('font-mono')+'"></div>'+
    '<div class="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center justify-between gap-2"><label class="flex items-center gap-2 text-xs font-semibold cursor-pointer"><input type="checkbox" '+(E.active?'checked':'')+' onchange="S.admin.emp.active=this.checked" class="w-4 h-4 accent-pink-600"> Active</label><div class="flex gap-2">'+(E._orig?'<button type="button" onclick="S.admin.emp=null;render()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer">'+h(t('cancel'))+'</button>':'')+'<button type="button" onclick="saveEmp()" class="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all">'+ic('save','w-3.5 h-3.5')+'<span>'+h(E._orig?(S.lang==='bn'?'আপডেট করুন':'Update Employee'):(S.lang==='bn'?'এমপ্লয়ি যোগ করুন':'Add Employee'))+'</span></button></div></div></div>'+
    '<p class="text-[11px] text-slate-400">'+h(S.lang==='bn'?'ব্যক্তিগত পিন দিলে সেই এমপ্লয়ি শুধু নিজের পিন দিয়ে সাবমিট করতে পারবে। খালি রাখলে ইউজার পিন (2019) দিয়ে সাবমিট হবে।':'If a personal PIN is set, that employee must submit with it. If blank, the common user PIN (2019) is used.')+'</p>';
  var list=emps();
  var rows=list.map(function(e,ix){ return '<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td class="py-2 px-2 text-slate-400 font-bold">'+(ix+1)+'</td><td class="py-2 px-3 font-mono font-bold">'+h(e.id)+'</td><td class="py-2 px-3 font-semibold">'+h(e.name)+'</td><td class="py-2 px-3">'+h(e.designation)+'</td><td class="py-2 px-3 font-mono">'+h(e.mobile)+'</td><td class="py-2 px-3">'+(e.pin?'<span class="font-mono">••••</span>':'<span class="text-slate-400">2019</span>')+'</td><td class="py-2 px-3">'+(e.active?'<span class="text-emerald-600 font-bold">Active</span>':'<span class="text-slate-400 font-bold">Inactive</span>')+'</td><td class="py-2 px-3 text-right whitespace-nowrap"><button type="button" title="Up" onclick="moveEmp(\''+h(e.id)+'\',-1)" class="p-1.5 rounded-lg text-slate-500 hover:text-pink-600 hover:bg-pink-50 cursor-pointer">'+ic('arrow-up','w-3.5 h-3.5')+'</button><button type="button" title="Down" onclick="moveEmp(\''+h(e.id)+'\',1)" class="p-1.5 rounded-lg text-slate-500 hover:text-pink-600 hover:bg-pink-50 cursor-pointer">'+ic('arrow-down','w-3.5 h-3.5')+'</button><button type="button" onclick="editEmp(\''+h(e.id)+'\')" class="p-1.5 rounded-lg text-slate-500 hover:text-pink-600 hover:bg-pink-50 cursor-pointer">'+ic('pen-line','w-3.5 h-3.5')+'</button><button type="button" onclick="delEmp(\''+h(e.id)+'\')" class="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">'+ic('trash-2','w-3.5 h-3.5')+'</button></td></tr>'; }).join('');
  return adminCard(E._orig?'user-pen':'user-plus', E._orig?(S.lang==='bn'?'এমপ্লয়ি এডিট':'Edit Employee'):(S.lang==='bn'?'নতুন এমপ্লয়ি যোগ':'Add New Employee'), form)+
    adminCard('users', (S.lang==='bn'?'এমপ্লয়ি তালিকা':'Employee List')+' ('+list.length+')', miniTable('<th class="py-2 px-2">#</th><th class="py-2 px-3">ID</th><th class="py-2 px-3">'+h(t('empName'))+'</th><th class="py-2 px-3">'+h(t('designation'))+'</th><th class="py-2 px-3">'+h(t('mobile'))+'</th><th class="py-2 px-3">PIN</th><th class="py-2 px-3">'+h(t('status'))+'</th><th class="py-2 px-3"></th>', rows));
}
function moveEmp(id, d){
  var L=emps().slice(), i=L.findIndex(function(e){ return e.id===id; }), j=i+d;
  if(i<0 || j<0 || j>=L.length) return;
  var tmp=L[i]; L[i]=L[j]; L[j]=tmp; S.boot.employees=L; render();
  api('saveEmployeeOrder', S.token, L.map(function(e){ return e.id; })).then(function(list){ S.boot.employees=list; LS.set('scs_boot', JSON.stringify(S.boot)); }, function(e){ toast(e.message,'error'); });
}
function editEmp(id){ var e=empById(id); if(!e) return; S.admin.emp={ id:e.id, name:e.name, designation:e.designation, department:e.department, mobile:e.mobile, pin:e.pin||'', active:e.active, _orig:e.id }; render(); window.scrollTo({top:0,behavior:'smooth'}); }
function saveEmp(){
  var E=S.admin.emp;
  if(!String(E.id).trim() || !String(E.name).trim()){ toast(S.lang==='bn'?'আইডি ও নাম দিন।':'Enter ID and name.','error'); return; }
  call('saveEmployee', S.token, E, E._orig).then(function(list){ S.boot.employees=list; S.admin.emp=null; render(); toast(S.lang==='bn'?'এমপ্লয়ি সেভ হয়েছে।':'Employee saved.','success'); }).catch(function(){});
}
function delEmp(id){ confirmBox(S.lang==='bn'?'এমপ্লয়ি ডিলিট করবেন?':'Delete employee?', id+' — '+(empById(id)||{}).name+(S.lang==='bn'?' (পুরনো খরচের রেকর্ড থেকে যাবে)':' (old expense records stay)'), function(){ call('deleteEmployee', S.token, id).then(function(list){ S.boot.employees=list; render(); toast(S.lang==='bn'?'ডিলিট হয়েছে।':'Deleted.','success'); }).catch(function(){}); }); }

function listEditor(key, items, title){
  return adminCard(key==='categories'?'tags':'wallet', title,
    '<div class="flex flex-wrap gap-2">'+items.map(function(c,i){ return '<span class="inline-flex items-center gap-1.5 pl-3 pr-1 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">'+h(c)+'<button type="button" onclick="listDel(\''+key+'\','+i+')" class="p-0.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">'+ic('x','w-3.5 h-3.5')+'</button></span>'; }).join('')+'</div>'+
    '<div class="flex gap-2"><input id="add-'+key+'" type="text" onkeydown="if(event.key===\'Enter\')listAdd(\''+key+'\')" placeholder="'+h(S.lang==='bn'?'নতুন নাম লিখুন':'Type a new one')+'" class="'+inputCls()+'"><button type="button" onclick="listAdd(\''+key+'\')" class="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap">'+ic('plus','w-3.5 h-3.5')+h(S.lang==='bn'?'যোগ':'Add')+'</button></div>');
}
function adminCat(){ var s=sett(); return listEditor('categories', s.categories, (S.lang==='bn'?'খরচের খাত / ক্যাটাগরি':'Expense Categories / Heads'))+listEditor('paymentModes', s.paymentModes, (S.lang==='bn'?'পেমেন্ট মাধ্যম':'Payment Modes')); }
function listAdd(key){ var el=document.getElementById('add-'+key); var v=(el.value||'').trim(); if(!v) return; var arr=sett()[key].slice(); if(arr.indexOf(v)<0) arr.push(v); var p={}; p[key]=arr; saveSet(p); }
function listDel(key, i){ var arr=sett()[key].slice(); arr.splice(i,1); if(!arr.length){ toast(S.lang==='bn'?'কমপক্ষে একটি রাখতে হবে।':'Keep at least one.','error'); return; } var p={}; p[key]=arr; saveSet(p); }
function saveSet(p, msg){ call('saveSettings', S.token, p).then(function(s){ S.boot.settings=s; render(); toast(msg||(S.lang==='bn'?'সেটিংস সেভ হয়েছে।':'Settings saved.'),'success'); }).catch(function(){}); }

function adminVoucherSet(){
  var s=sett();
  S.admin.vs = S.admin.vs || { companyName:s.companyName, tagline:s.tagline, companyAddress:s.companyAddress, voucherTitle:s.voucherTitle, signatures:JSON.parse(JSON.stringify(s.signatures||[])) };
  var V=S.admin.vs;
  var sigRows = V.signatures.map(function(g,i){ return '<div class="grid grid-cols-12 gap-2 items-center"><input type="text" value="'+h(g.label)+'" oninput="S.admin.vs.signatures['+i+'].label=this.value" placeholder="Label (e.g. Approved By)" class="col-span-4 '+inputCls('font-bold')+'"><input type="text" value="'+h(g.name)+'" oninput="S.admin.vs.signatures['+i+'].name=this.value" placeholder="Name (optional)" class="col-span-4 '+inputCls()+'"><input type="text" value="'+h(g.sub)+'" oninput="S.admin.vs.signatures['+i+'].sub=this.value" placeholder="Sub text" class="col-span-3 '+inputCls()+'"><button type="button" onclick="S.admin.vs.signatures.splice('+i+',1);render()" class="col-span-1 p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer flex justify-center">'+ic('trash-2','w-4 h-4')+'</button></div>'; }).join('');
  var s2=sett();
  var AP=s2.approvers||[];
  S.admin.ap = S.admin.ap || AP.map(function(a){ return { name:a.name, sign:a.sign }; });
  var apc = adminCard('pen-tool', S.lang==='bn'?'অ্যাপ্রুভার ও তাঁদের সিগনেচার':'Approvers & their signatures',
    '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">'+S.admin.ap.map(function(a,i){ return '<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2"><div class="text-[11px] font-bold text-slate-500">'+(S.lang==='bn'?'অ্যাপ্রুভার ':'Approver ')+(i+1)+'</div>'+
      '<input type="text" value="'+h(a.name)+'" oninput="S.admin.ap['+i+'].name=this.value" placeholder="Approver name / অ্যাপ্রুভারের নাম" class="'+inputCls('font-bold')+'">'+
      '<input type="text" value="'+h(/^data:/.test(a.sign)?'':a.sign)+'" oninput="S.admin.ap['+i+'].sign=this.value" placeholder="'+h(S.lang==='bn'?'সিগনেচার PNG এর লিংক (Google Drive লিংকও চলবে)':'Signature PNG link (Google Drive link works)')+'" class="'+inputCls()+'">'+
      '<div class="flex items-center gap-2"><div class="h-12 flex-1 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden">'+(a.sign?'<img src="'+h(signUrl(a.sign))+'" class="max-h-11 object-contain">':'<span class="text-[10px] text-slate-400">'+(S.lang==='bn'?'কোনো সিগনেচার নেই':'No signature')+'</span>')+'</div><label class="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold cursor-pointer">'+ic('upload','w-3.5 h-3.5 inline -mt-0.5')+' PNG<input type="file" accept="image/png,image/*" class="hidden" onchange="uploadSign(this,'+i+')"></label><button type="button" onclick="scsApprPick('+i+')" class="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold cursor-pointer">📚 Documents</button></div></div>'; }).join('')+'</div>'+
    '<div class="flex justify-end"><button type="button" onclick="saveSet({approvers:S.admin.ap});S.admin.ap=null" class="px-4 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold cursor-pointer active:scale-95">'+ic('save','w-3.5 h-3.5 inline -mt-0.5')+' '+h(t('save'))+'</button></div>'+
    '<p class="text-[11px] text-slate-400">'+h(S.lang==='bn'?'যে অ্যাপ্রুভার অ্যাপ্রুভ করবেন, ভাউচারে তাঁর নামের উপরে এই সিগনেচারটা বসবে। লিংকের ছবিটা "Anyone with the link" শেয়ার করা থাকতে হবে।':'When an approver approves, this signature prints above their name on the voucher. A linked image must be shared as "Anyone with the link".')+'</p>');
  var vpc = apc + adminCard('printer', S.lang==='bn'?'ভাউচার প্রিন্ট সেটিং (আপনার VOUCHER FORM)':'Voucher Print Settings (your VOUCHER FORM)',
    '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><div>'+lbl(S.lang==='bn'?'কাগজের সাইজ':'Paper size')+'<div class="'+inputCls('font-bold bg-slate-50 dark:bg-slate-800')+'">A4 Landscape (841.89 × 595.28 pt)</div></div>'+
    '<div>'+lbl(S.lang==='bn'?'কী প্রিন্ট হবে':'What to print')+'<select onchange="saveSet({voucherMode:this.value})" class="'+inputCls('font-bold')+'"><option value="full"'+(s2.voucherMode!=='data'?' selected':'')+'>'+(S.lang==='bn'?'পুরো ভাউচার ফর্ম + ডাটা (সাদা কাগজে)':'Full voucher form + data (plain paper)')+'</option><option value="data"'+(s2.voucherMode==='data'?' selected':'')+'>'+(S.lang==='bn'?'শুধু ডাটা (আগে থেকে ছাপানো ভাউচার কাগজে)':'Data only (pre-printed voucher paper)')+'</option></select></div></div>'+
    '<p class="text-[11px] text-slate-400">'+h(S.lang==='bn'?'প্রিন্ট ডায়ালগে Scale "Default/100%" ও Margins "None" রাখুন, তাহলে ঘরগুলোর মধ্যে লেখা ঠিকঠাক বসবে।':'In the print dialog keep Scale at Default/100% and Margins at None so the text lands exactly inside the boxes.')+'</p>');
  return vpc+adminCard('building-2', S.lang==='bn'?'কোম্পানি ও রিপোর্ট তথ্য':'Company & Report Info',
    '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><div>'+lbl('Company Name')+'<input type="text" value="'+h(V.companyName)+'" oninput="S.admin.vs.companyName=this.value" class="'+inputCls('font-bold')+'"></div><div>'+lbl('Tagline')+'<input type="text" value="'+h(V.tagline)+'" oninput="S.admin.vs.tagline=this.value" class="'+inputCls()+'"></div><div>'+lbl('Address (voucher header)')+'<input type="text" value="'+h(V.companyAddress)+'" oninput="S.admin.vs.companyAddress=this.value" class="'+inputCls()+'"></div><div>'+lbl('Voucher Title')+'<input type="text" value="'+h(V.voucherTitle)+'" oninput="S.admin.vs.voucherTitle=this.value" class="'+inputCls('font-bold uppercase')+'"></div></div>'+
    '<div class="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700"><img src="'+h(logoSrc())+'" class="w-12 h-12 rounded-full border border-slate-300 bg-white object-contain p-0.5"><div class="text-xs"><div class="font-bold">Logo</div><div class="text-slate-400 text-[11px]">PNG/JPG/SVG, max 30KB</div></div><label class="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer hover:bg-pink-50">'+ic('upload','w-3.5 h-3.5 inline -mt-0.5')+' Upload<input type="file" accept="image/*" class="hidden" onchange="uploadLogo(this)"></label><input id="logo-url" type="text" value="'+h(/^data:/.test(sett().logo||'')?'':(sett().logo||''))+'" placeholder="'+h(S.lang==='bn'?'অথবা লোগোর লিংক দিন (Google Drive লিংকও চলবে)':'or paste a logo link (Google Drive link works)')+'" class="'+inputCls('flex-1 min-w-[200px]')+'"><button type="button" onclick="saveSet({logo:document.getElementById(\'logo-url\').value.trim()})" class="px-3 py-1.5 rounded-xl bg-pink-600 text-white text-xs font-bold cursor-pointer">'+h(t('save'))+'</button>'+(sett().logo?'<button type="button" onclick="saveSet({logo:\'\'})" class="text-xs font-bold text-rose-600 cursor-pointer">Remove</button>':'')+'</div>')+
   adminCard('signature', S.lang==='bn'?'সিগনেচার সেটআপ (ভাউচার ও রিপোর্টের নিচে)':'Signature Setup (bottom of voucher & reports)',
    '<div class="space-y-2">'+sigRows+'</div><div class="flex flex-wrap justify-between gap-2 pt-1">'+(V.signatures.length<6?'<button type="button" onclick="S.admin.vs.signatures.push({label:\'\',name:\'\',sub:\'\'});render()" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center gap-1">'+ic('plus','w-3.5 h-3.5')+'Add Signature</button>':'<span></span>')+
    '<button type="button" onclick="saveSet(S.admin.vs);S.admin.vs=null" class="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all">'+ic('save','w-3.5 h-3.5')+'<span>'+h(t('save'))+'</span></button></div>'+
    '<p class="text-[11px] text-slate-400">'+h(S.lang==='bn'?'প্রথম সিগনেচারের নাম খালি রাখলে ভাউচারে এমপ্লয়ির নাম বসবে।':'If the first signature name is blank, the employee name is printed there on the voucher.')+'</p>');
}
function uploadSign(inp, i){
  var f=inp.files[0]; if(!f) return;
  var rd=new FileReader(); rd.onload=function(){ var img=new Image(); img.onload=function(){ var sc=Math.min(1, 400/img.width, 140/img.height); var c=document.createElement('canvas'); c.width=Math.round(img.width*sc); c.height=Math.round(img.height*sc); c.getContext('2d').drawImage(img,0,0,c.width,c.height); var u=c.toDataURL('image/png'); if(u.length>45000){ toast(S.lang==='bn'?'ছবিটা অনেক বড়, লিংক ব্যবহার করুন।':'Image too large, use a link.','error'); return; } S.admin.ap[i].sign=u; render(); }; img.src=rd.result; }; rd.readAsDataURL(f);
}
function uploadLogo(inp){
  var f=inp.files && inp.files[0]; if(!f) return;
  if(f.size>32000){ toast(S.lang==='bn'?'ছবি ৩০KB এর ছোট হতে হবে।':'Image must be under 30KB.','error'); return; }
  var r=new FileReader(); r.onload=function(){ saveSet({logo:r.result}); }; r.readAsDataURL(f);
}

function adminSecurity(){
  function box(kind, title, sub){
    return adminCard('key-round', title, '<p class="text-[11px] text-slate-500">'+h(sub)+'</p><div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"><div>'+lbl(S.lang==='bn'?'বর্তমান অ্যাডমিন পিন':'Current Admin PIN')+'<input id="cp-'+kind+'-cur" type="password" inputmode="numeric" maxlength="8" class="'+inputCls('font-mono')+'"></div><div>'+lbl(S.lang==='bn'?'নতুন পিন':'New PIN')+'<input id="cp-'+kind+'-new" type="password" inputmode="numeric" maxlength="8" class="'+inputCls('font-mono')+'"></div><div>'+lbl(S.lang==='bn'?'নতুন পিন আবার':'Confirm New PIN')+'<input id="cp-'+kind+'-new2" type="password" inputmode="numeric" maxlength="8" class="'+inputCls('font-mono')+'"></div></div><div class="flex justify-end"><button type="button" onclick="changePinUI(\''+kind+'\')" class="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all">'+ic('save','w-3.5 h-3.5')+'<span>'+h(S.lang==='bn'?'পিন পরিবর্তন করুন':'Change PIN')+'</span></button></div>');
  }
  return box('user', S.lang==='bn'?'ইউজার লগইন / সাবমিট পিন (ডিফল্ট 2019)':'User Login / Submit PIN (default 2019)', S.lang==='bn'?'এই পিন দিয়ে সব ইউজার অ্যাপে প্রবেশ করে এবং (ব্যক্তিগত পিন না থাকলে) খরচ সাবমিট করে। ৪ ডিজিট।':'All users enter the app with this PIN and submit expenses with it (when no personal PIN is set). 4 digits.')+
    box('admin', S.lang==='bn'?'অ্যাডমিন পিন (ডিফল্ট 2026)':'Admin PIN (default 2026)', S.lang==='bn'?'অ্যাডমিন প্যানেল, অ্যাপ্রুভাল ও সেনসিটিভ সেটিংসের পিন। ৪–৮ ডিজিট।':'PIN for the admin panel, approvals and sensitive settings. 4–8 digits.')+
    '<div class="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 font-semibold">'+h(S.lang==='bn'?'পিন ভুলে গেলে: গুগল শিট খুলে মেনু SCS Expense › Reset PINs to default চাপুন (ইউজার 2019, অ্যাডমিন 2026 হয়ে যাবে)।':'Forgot a PIN? Open the Google Sheet and use menu SCS Expense › Reset PINs to default (user 2019, admin 2026).')+'</div>';
}
function changePinUI(kind){
  var cur=document.getElementById('cp-'+kind+'-cur').value, n1=document.getElementById('cp-'+kind+'-new').value, n2=document.getElementById('cp-'+kind+'-new2').value;
  if(n1!==n2){ toast(S.lang==='bn'?'নতুন পিন দুইবার একই হয়নি।':'New PINs do not match.','error'); return; }
  call('changePin', S.token, kind, cur, n1).then(function(){ toast(S.lang==='bn'?'পিন পরিবর্তন হয়েছে।':'PIN changed.','success'); render(); }).catch(function(){});
}
function adminLog(){
  var A=S.admin; var st={ q:A.lg_q||'', type:A.lg_type||'all' };
  return adminCard('history', t('a6n'), logView(A.log, st, 'setALogF'));
}

/* ============================== MODALS ============================== */
function renderModal(){
  var el=document.getElementById('modal-root'); if(!el) return;
  var M=S.modal;
  if(!M){ el.innerHTML=''; document.body.style.overflow=''; return; }
  document.body.style.overflow='hidden';
  var html = M.type==='pin' ? pinModal(M) : M.type==='confirm' ? confirmModal(M) : M.type==='sign' ? signModal(M) : M.type==='prompt' ? promptModal(M) : '';
  if(el._m===M) html=html.replace(/animate-slide-up/g,'');   /* same dialog re-drawn: no entry animation, so it does not jump */
  el._m=M; el.innerHTML=html;
}
function pinModal(M){
  /* SCS: ইউজার/কর্মীর পিন নেই — অ্যাকাউন্টই যথেষ্ট; অ্যাডমিন পিন আগের মতো
     সাবমিট: সিগনেচার (বা স্কিপ) → "সাবমিট করবেন?" → সরাসরি সাবমিট (কোনো কিপ্যাড নয়); ডিলিট: শুধু "নিশ্চিত?" প্রশ্ন */
  var __noPin = (M.purpose==='submit' || (M.purpose==='cb' && !/admin|অ্যাডমিন/i.test(String(M.title||'')+' '+String(M.sub||''))));
  if (__noPin && M.__scs && M.__go && !M.busy) { setTimeout(function(){ if(S.modal!==M) return; S.modal=(M.purpose==='submit'&&M.prevSign)?M.prevSign:null; renderModal(); if(S.modal&&S.modal.type==='sign') setTimeout(function(){ try{ initSignPad(); }catch(e){} },30); },0); }   /* ভুল হলে (বার্তা দেখায়) আগের ধাপে ফেরা */
  if (__noPin && M.__scs) return '<div class="p-6 text-center text-sm text-slate-500"><div class="inline-block w-6 h-6 border-2 border-pink-600 border-t-transparent rounded-full animate-spin mb-2"></div><div>'+(S.lang==='bn'?'হচ্ছে…':'Working…')+'</div></div>';
  if (__noPin) {
    M.__scs=1;
    var __del = M.purpose==='cb' && /delete|ডিলিট|মুছ/i.test(String(M.title||''));
    var __q = M.purpose==='submit' ? (S.lang==='bn'?'এই ভাউচারটি সাবমিট করবেন?':'Are you sure you want to submit this voucher?')+(M.extra?'\n\n'+M.extra:'') : __del ? String(M.title||'').replace(/পিন দিন|Enter PIN to /g,'').trim()+'?' : '';
    setTimeout(function(){
      if(S.modal!==M) return;
      var go=function(){ if(S.modal===M){ M.pin='scs-account'; M.__go=1; mPinGo(); } };
      if(!__q) { go(); return; }
      SCS.dialog('confirm', __q).then(function(ok){
        if(ok) { go(); return; }
        if(M.purpose==='submit' && M.prevSign){ S.modal=M.prevSign; renderModal(); setTimeout(function(){ try{ initSignPad(); }catch(e){} },30); }
        else { S.modal=null; renderModal(); }
      });
    },0);
    return '<div class="p-6 text-center text-sm text-slate-500">…</div>';
  }
  var len = Math.max(4, M.pin.length);
  var dots=''; for(var i=0;i<len;i++) dots+='<div class="w-4 h-4 rounded-full transition-all duration-150 '+(M.pin.length>i?'bg-pink-600 scale-125 shadow-sm shadow-pink-500/50':'bg-slate-200 dark:bg-slate-700')+'"></div>';
  var k='h-12 rounded-xl font-bold bg-slate-100 dark:bg-slate-800 hover:bg-pink-50 dark:hover:bg-slate-700 hover:text-pink-600 text-base active:scale-95 transition-all cursor-pointer';
  var kb=''; ['1','2','3','4','5','6','7','8','9'].forEach(function(d){ kb+='<button type="button" class="'+k+'" onclick="mPin(\''+d+'\')">'+d+'</button>'; });
  kb+='<button type="button" class="h-12 rounded-xl text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer" onclick="mPin(\'C\')">CLEAR</button><button type="button" class="'+k+'" onclick="mPin(\'0\')">0</button><button type="button" class="h-12 rounded-xl text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer" onclick="mPin(\'B\')">'+ic('delete','w-4 h-4')+'</button>';
  return '<div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70"><div class="w-full max-w-xs rounded-3xl p-6 shadow-2xl border transition-all bg-white border-slate-200 text-slate-900 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-100 animate-slide-up"><div class="flex justify-between items-center mb-3"><div class="flex items-center gap-2"><div class="p-2 rounded-xl bg-pink-100 dark:bg-pink-950/70 text-pink-600">'+ic(M.purpose==='submit'?'send':'lock','w-5 h-5')+'</div><h3 class="font-bold text-sm tracking-tight">'+h(M.title)+'</h3></div><button type="button" onclick="closeModal()" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">'+ic('x','w-4 h-4')+'</button></div><p class="text-xs text-slate-500 dark:text-slate-400 mb-1">'+h(M.sub)+'</p>'+(M.extra?'<p class="text-xs font-bold text-pink-600 mb-2">'+h(M.extra)+'</p>':'<div class="mb-3"></div>')+
    '<div id="mpin-dots" class="flex justify-center items-center gap-3 mb-5 h-9">'+dots+'</div><div class="grid grid-cols-3 gap-2 mb-2">'+kb+'</div>'+
    '<button id="mpin-go" type="button" onclick="mPinGo()" '+(M.pin.length<4||M.busy?'disabled':'')+' class="w-full mt-2 py-3 px-4 rounded-2xl bg-pink-600 hover:bg-pink-700 disabled:opacity-40 disabled:pointer-events-none text-white text-sm font-semibold shadow-lg shadow-pink-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer"><span>'+h(M.busy?t('loading'):(M.purpose==='submit'?t('finalSubmit'):t('authorize')))+'</span>'+ic('arrow-right','w-4 h-4')+'</button></div></div>';
}
function mPin(k){ var M=S.modal; if(!M||M.busy) return; if(k==='C') M.pin=''; else if(k==='B') M.pin=M.pin.slice(0,-1); else if(M.pin.length<8) M.pin+=k; pinPaint('mpin-dots', M.pin, 'mpin-go'); if(/^[0-9]$/.test(k) && (((M.purpose==='admin'||M.purpose==='gate') && M.pin.length===parseInt((sett().adminPinLen)||4,10)) || (M.purpose==='submit' && M.pin.length===4) || (M.purpose==='cb' && M.pin.length===parseInt((sett().adminPinLen)||4,10)))) mPinGo(); }
function mPinGo(){ var M=S.modal; if(!M||M.pin.length<4||M.busy) return; if(M.purpose==='cb'){ M.busy=true; var bb=document.getElementById('mpin-go'); if(bb) bb.disabled=true; M.cb(M.pin, M); return; } if(M.purpose==='admin') doAdminUnlock(M.pin); else if(M.purpose==='submit') doSubmit(M.pin); else if(M.purpose==='gate') doGate(M.pin); }
function closeModal(){ var M=S.modal; if(M && M.type==='pin' && M.prev){ S.modal=M.prev; renderModal(); return; } S.modal=null; renderModal(); }
function refreshAfterChange(){ QC={}; if(S.page==='all') loadAll(); if(S.page==='admin') loadAdminTab(); if(S.page==='dashboard') loadDash(); if(S.page==='new') loadDraftCount(); }
document.addEventListener('keydown', function(e){
  var M=S.modal;
  if(!S.token && !M){ if(/^[0-9]$/.test(e.key)) pinKey(e.key); else if(e.key==='Backspace') pinKey('B'); else if(e.key==='Enter') doLogin(); return; }
  if(M && M.type==='pin'){ if(/^[0-9]$/.test(e.key)) mPin(e.key); else if(e.key==='Backspace') mPin('B'); else if(e.key==='Enter') mPinGo(); else if(e.key==='Escape') closeModal(); return; }
  if(M && e.key==='Escape' && M.type!=='sign') closeModal();
});

function confirmBox(title, sub, onYes){ S.modal={ type:'confirm', title:title, sub:sub, onYes:onYes, prev:S.modal }; renderModal(); }
function confirmModal(M){
  return '<div class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70"><div class="w-full max-w-sm rounded-3xl p-6 shadow-2xl border bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800 animate-slide-up"><div class="flex items-center gap-2 mb-2"><div class="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600">'+ic('triangle-alert','w-5 h-5')+'</div><h3 class="font-bold text-sm">'+h(M.title)+'</h3></div><p class="text-xs text-slate-500 mb-5">'+h(M.sub)+'</p><div class="flex justify-end gap-2"><button type="button" onclick="confirmNo()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">'+h(t('cancel'))+'</button><button type="button" onclick="confirmYes()" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer active:scale-95">'+h(S.lang==='bn'?'হ্যাঁ, নিশ্চিত':'Yes, confirm')+'</button></div></div></div>';
}
function confirmNo(){ var p=S.modal.prev; S.modal=p||null; renderModal(); }
function confirmYes(){ var f=S.modal.onYes; var p=S.modal.prev; S.modal=p||null; renderModal(); f(); }

function promptBox(title, sub, btnLabel, btnCls, onOk){ S.modal={ type:'prompt', title:title, sub:sub, btn:btnLabel, btnCls:btnCls, onOk:onOk, prev:S.modal }; renderModal(); setTimeout(function(){ var x=document.getElementById('prompt-in'); if(x) x.focus(); },50); }
function promptModal(M){
  return '<div class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70"><div class="w-full max-w-md rounded-3xl p-6 shadow-2xl border bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800 animate-slide-up"><h3 class="font-bold text-sm mb-1">'+h(M.title)+'</h3><p class="text-xs text-slate-500 mb-3">'+h(M.sub)+'</p><textarea id="prompt-in" rows="3" class="'+inputCls()+'"></textarea><div class="flex justify-end gap-2 mt-4"><button type="button" onclick="confirmNo()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">'+h(t('cancel'))+'</button><button type="button" onclick="promptOk()" class="px-4 py-2 rounded-xl '+M.btnCls+' text-white text-xs font-bold cursor-pointer active:scale-95">'+h(M.btn)+'</button></div></div></div>';
}
function promptOk(){ var v=document.getElementById('prompt-in').value; var f=S.modal.onOk; var p=S.modal.prev; S.modal=p||null; renderModal(); f(v); }

function voucherPage(M){
  var v=M.v, admin=isAdmin() && M.adminMode, bn=S.lang==='bn';
  var back='<button type="button" onclick="closeVoucher()" class="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer bg-white dark:bg-slate-900">'+ic('arrow-left','w-3.5 h-3.5')+h(bn?'ফিরে যান':'Back')+'</button>';
  if(!v) return '<div class="space-y-2">'+back+'<div class="py-16 flex justify-center">'+ic('loader-circle','w-8 h-8 animate-spin text-pink-600')+'</div></div>';
  var userEditable = !admin && (v.status==='Draft' || v.status==='Returned');
  var B='flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer active:scale-95 ';
  var btns = '';
  if(admin){
    btns += '<button type="button" onclick="toggleAdminEdit()" class="'+B+(M.editMode?'bg-slate-900 text-white':'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900')+'">'+ic('pen-line','w-3.5 h-3.5')+h(M.editMode?(bn?'এডিট বন্ধ':'Done'):t('edit'))+'</button>';
    if(v.status==='Submitted' || v.status==='Approved') btns += '<button type="button" onclick="adminGate(adminReturn)" class="'+B+'bg-rose-600 text-white">'+ic('undo-2','w-3.5 h-3.5')+h(t('sendUser'))+'</button>';
    btns += '<button type="button" onclick="pinDeleteVoucher(S.vview.id)" title="Delete" class="'+B+'text-rose-600 border border-rose-200 dark:border-rose-900">'+ic('trash-2','w-3.5 h-3.5')+'</button>';
  }
  if(userEditable) btns += '<button type="button" onclick="openDraftNow(\''+h(v.id)+'\')" class="'+B+'bg-slate-900 text-white">'+ic('pen-line','w-3.5 h-3.5')+h(bn?'এডিট করুন':'Edit')+'</button>';
  btns += '<button type="button" onclick="printVoucher(\''+h(v.id)+'\')" class="'+B+'bg-pink-600 text-white">'+ic('printer','w-3.5 h-3.5')+h(bn?'জেনারেট ভাউচার':'Generate Voucher')+'</button>';
  var editArea = admin && M.editMode && RE.modal ? '<div class="bg-pink-50/60 dark:bg-pink-950/20 rounded-xl p-2.5 border border-pink-200 dark:border-pink-900"><div class="flex items-center justify-between gap-2 mb-1"><div class="text-xs font-bold text-pink-700 dark:text-pink-300 flex items-center gap-1.5">'+ic('shield-check','w-4 h-4')+h(bn?'অ্যাডমিন এডিট — লিখলেই সেভ হবে':'Admin edit — changes save automatically')+'</div><div id="save-modal" class="text-[11px] font-semibold">'+saveStateText('modal')+'</div></div>'+editorBox('modal')+'</div>' : '';
  var logHtml = (v.log && v.log.length) ? '<details class="bg-white dark:bg-slate-900 rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-700"><summary class="text-xs font-bold cursor-pointer flex items-center gap-1.5">'+ic('history','w-3.5 h-3.5 text-pink-600')+'History ('+v.log.length+')</summary><div class="space-y-1 mt-2">'+v.log.map(function(l){ return '<div class="text-[11px] flex flex-wrap gap-x-2"><span class="font-mono text-slate-400">'+h(l.time)+'</span><span class="font-bold">'+h(l.action)+'</span><span class="text-slate-500">by '+h(l.by)+'</span>'+(l.note?'<span class="italic text-slate-500">"'+h(l.note)+'"</span>':'')+'</div>'; }).join('')+'</div></details>' : '';
  return '<div class="space-y-2 w-full">'+
    '<div class="flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-2 py-1.5 shadow-xs">'+back+'<span class="font-mono text-xs font-bold '+(v.voucherNo?'text-pink-600':'')+'">'+h(vNo(v))+'</span>'+badge(v.status, v)+'<div class="flex flex-wrap items-center gap-1.5 ml-auto">'+btns+'</div></div>'+
    (admin?approvalBox(M):'')+editArea+'<div id="vm-preview">'+detailView(v)+'</div>'+logHtml+'</div>';
}
function closeVoucher(){ var M=S.vview; S.vview=null; RE.modal=null; render(); if(M){ window.scrollTo(0,M.from||0); if(M.dirty){ QC={}; refreshAfterChange(); } } }
function approvalBox(M){
  var v=M.v, bn=S.lang==='bn', AP=sett().approvers||[{name:'Approver 1'},{name:'Approver 2'}];
  if(v.status!=='Submitted' && v.status!=='Approved') return '';
  var done=[v.appr1At, v.appr2At];
  var chips=[0,1].map(function(i){
    var ok=!!done[i], on=M.sel===i+1;
    return '<button type="button" '+(ok?'disabled':'onclick="selAppr('+(i+1)+')"')+' class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer '+(ok?'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/40 cursor-default':on?'bg-pink-600 border-pink-600 text-white':'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700')+'">'+ic(ok?'circle-check':on?'circle-dot':'circle','w-4 h-4')+'<span>'+h((AP[i].name&&!/^\s*(https?:|data:)/i.test(AP[i].name))?AP[i].name:('Approver '+(i+1)))+'</span>'+(AP[i].sign?'<img src="'+h(signUrl(AP[i].sign))+'" alt="" style="height:20px;max-width:64px;object-fit:contain;background:#fff;border-radius:3px">':'')+(ok?'<span class="font-mono text-[9px] font-normal">'+h(done[i])+'</span>':'')+'</button>';
  }).join('');
  var left=[0,1].filter(function(i){ return !done[i]; }).length;
  return '<div class="flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-900 rounded-xl px-2 py-1.5 border border-emerald-200 dark:border-emerald-900"><span class="text-[11px] font-bold text-slate-500 mr-1">'+ic('badge-check','w-4 h-4 inline -mt-0.5 text-emerald-600')+' '+h(bn?'অ্যাপ্রুভার:':'Approvers:')+'</span>'+chips+
    (left?'<button type="button" onclick="doApprove()" '+(M.sel?'':'disabled')+' class="ml-auto flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer active:scale-95">'+ic('badge-check','w-3.5 h-3.5')+h(t('approve'))+'</button>':'<span class="ml-auto text-xs font-bold text-emerald-600">'+h(bn?'দুজনেই অ্যাপ্রুভ করেছেন':'Approved by both')+'</span>')+'</div>';
}
function selAppr(n){ S.vview.sel=n; render(); }
function doApprove(){ if(!S.vview.sel){ toast(S.lang==='bn'?'আগে অ্যাপ্রুভারের নাম বাছুন।':'Pick the approver name first.','error'); return; } adminGate(adminApprove); }
function signUrl(u){
  u=String(u||'').trim(); var m=u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
  return m ? 'https://lh3.googleusercontent.com/d/'+m[1] : u;
}
function apprCell(v){
  if(v.status==='Draft' || v.status==='Returned') return badge(v.status, v);
  var A=(sett().approvers||[]), out=[];
  [v.appr1At, v.appr2At].forEach(function(at, i){ if(at) out.push('<span class="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-300 font-bold">'+ic('check','w-3.5 h-3.5 stroke-[3.5]')+h((A[i]&&A[i].name)||('Approver '+(i+1)))+'</span>'); });
  return out.length ? out.join(' ') : '<span class="text-slate-500">—</span>';
}
function detailView(v){
  var bn=S.lang==='bn', cell='py-2 px-3 border border-black dark:border-slate-400';
  var info=[[bn?'ভাউচার নং':'Voucher No', v.voucherNo?'<span class="font-mono font-bold text-pink-600">'+h(v.voucherNo)+'</span>':'<span class="text-slate-400 italic text-[11px]">'+h(bn?'সাবমিট করলে তৈরি হবে':'Created on submit')+'</span>'],[t('date'),h(dmy(v.date))],[t('empName'),'<b>'+h(v.empName)+'</b>'],[t('empId'),'<span class="font-mono">'+h(v.empId)+'</span>'],[t('designation'),h(v.designation||'-')],[bn?'অ্যাপ্রুভাল':'Approval',apprCell(v)]];
  if(v.title) info.unshift([bn?'টাইটেল':'Title','<b class="text-pink-600">'+h(v.title)+'</b>']);
  if(v.submittedAt) info.push([t('submittedAt'),h(v.submittedAt)]);
  if(v.approvedAt) info.push([bn?'অ্যাপ্রুভ সময়':'Approved at',h(v.approvedAt)+(v.approvedBy?' • '+h(v.approvedBy):'')]);
  var rows=(v.items||[]).map(function(it,i){ return '<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td class="'+cell+' text-center">'+(i+1)+'</td><td class="'+cell+' tl">'+h(it.description)+(it.remarks?' <span class="text-slate-400 italic text-[11px]">('+h(it.remarks)+')</span>':'')+'</td><td class="'+cell+' text-center font-mono">'+(num(it.qty)?fmt(it.qty):'')+'</td><td class="'+cell+' text-right font-mono">'+(num(it.rate)?fmt(it.rate):'')+'</td><td class="'+cell+' text-right font-mono font-bold">'+fmt(it.amount)+'</td></tr>'; }).join('') || '<tr><td colspan="5" class="'+cell+' text-center text-slate-400 py-6">'+h(t('noData'))+'</td></tr>';
  return '<div class="bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-4 border border-slate-300 dark:border-slate-700 shadow-sm space-y-3">'+
    '<div class="grid grid-cols-2 sm:grid-cols-4 gap-2">'+info.map(function(x){ return '<div class="p-2 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 shadow-xs"><div class="text-[10px] font-bold uppercase text-pink-700 dark:text-pink-300 tracking-wide">'+h(x[0])+'</div><div class="text-[13px] mt-0.5 truncate font-semibold text-slate-900 dark:text-white">'+x[1]+'</div></div>'; }).join('')+'</div>'+
    (v.adminNote?'<div class="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200"><b>'+h(t('adminNote'))+':</b> <i>"'+h(v.adminNote)+'"</i></div>':'')+
    '<div class="overflow-x-auto"><table class="xtab ctab w-full border-collapse border-2 border-black dark:border-slate-300 text-xs sm:text-sm"><thead><tr class="bg-slate-800 text-white text-center"><th class="'+cell+' w-10">SL</th><th class="'+cell+' tl">'+h(bn?'বিবরণ':'Item / Particulars')+'</th><th class="'+cell+' w-16">'+h(bn?'পরিমাণ':'Qty')+'</th><th class="'+cell+' w-20 text-right">'+h(bn?'দর':'Rate')+'</th><th class="'+cell+' w-28 text-right">'+h(t('amount'))+'</th></tr></thead><tbody>'+rows+'</tbody>'+
    '<tfoot><tr class="bg-slate-100 dark:bg-slate-800 font-black"><td colspan="4" class="'+cell+' text-right uppercase">'+h(t('grandTotal'))+'</td><td class="'+cell+' text-right font-mono text-pink-600">'+tk(v.total)+'</td></tr><tr><td colspan="5" class="'+cell+' tl text-xs italic text-slate-600 dark:text-slate-300"><b class="not-italic">'+h(t('inWord'))+'</b> '+h(inWords(v.total))+'</td></tr></tfoot></table></div></div>';
}
function adminApprove(){
  var M=S.vview; if(!M) return;
  if(RE.modal && RE.modal.pending){ toast(S.lang==='bn'?'সেভ শেষ হওয়া পর্যন্ত অপেক্ষা করুন…':'Please wait, saving…','info'); return; }
  var v=M.v, n=M.sel;
  call('approveVoucher', S.token, v.id, n, '').then(function(nv){ M.v=nv; M.dirty=true; M.sel=0; M.editMode=false; RE.modal=null; render(); toast(S.lang==='bn'?'অ্যাপ্রুভ হয়েছে।':'Approved.','success'); }).catch(function(){});
}
function adminReturn(){
  var M=S.vview, v=M.v;
  promptBox(S.lang==='bn'?'ইউজারের কাছে সংশোধনের জন্য পাঠান':'Send to user for correction', S.lang==='bn'?'কী সংশোধন করতে হবে লিখুন (ইউজার দেখতে পাবে):':'Write what needs to be corrected (the user will see this):', t('sendUser'), 'bg-rose-600 hover:bg-rose-700', function(note){
    call('returnVoucher', S.token, v.id, note).then(function(nv){ M.v=nv; M.dirty=true; M.editMode=false; RE.modal=null; render(); toast(S.lang==='bn'?'ইউজারের কাছে পাঠানো হয়েছে।':'Sent back to user.','success'); }).catch(function(){});
  });
}
function adminDeleteVoucher(){
  var v=S.vview.v;
  confirmBox(S.lang==='bn'?'পুরো ভাউচার ডিলিট করবেন?':'Delete the whole voucher?', vNo(v)+' • '+tk(v.total)+(S.lang==='bn'?' — এটি আর ফেরত আনা যাবে না।':' — this cannot be undone.'), function(){
    call('deleteVoucher', S.token, v.id).then(function(){ S.vview.dirty=true; closeVoucher(); toast(S.lang==='bn'?'ভাউচার ডিলিট হয়েছে।':'Voucher deleted.','success'); }).catch(function(){});
  });
}

/* ============================== CSV ============================== */
function csvDownload(name, rows){
  var csv = '﻿'+rows.map(function(r){ return r.map(function(c){ var s=String(c===undefined||c===null?'':c); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; }).join(','); }).join('\n');
  var a=document.createElement('a'); a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv); a.download=name; document.body.appendChild(a); a.click(); a.remove();
}
function exportReportCsv(){
  var d=S.all.data||[];
  if(S.all.view==='items'){
    var rows=[['SL','Date','Voucher No','Employee ID','Employee Name','Description','Qty','Rate','Remarks','Amount','Status']], sl=0;
    d.forEach(function(v){ (v.items||[]).forEach(function(it){ sl++; rows.push([sl,v.date,v.voucherNo||v.id,v.empId,v.empName,it.description,it.qty,it.rate,it.remarks,it.amount,v.status]); }); });
    csvDownload('SCS_Expense_Items_'+periodLabel().replace(/\s+/g,'_')+'.csv', rows); return;
  }
  var r2=[['SL','Date','Voucher No','Employee ID','Employee Name','Items','Amount','Status','Submitted At','Approved At']];
  d.forEach(function(v,i){ r2.push([i+1,v.date,v.voucherNo||v.id,v.empId,v.empName,v.itemCount,v.total,v.status,v.submittedAt,v.approvedAt]); });
  csvDownload('SCS_Expense_'+periodLabel().replace(/\s+/g,'_')+'.csv', r2);
}
function exportMonthCsv(y, m){
  var f = y ? { mode:'month', year:y, month:m, status:'All', includeDrafts:true, withItems:true } : { mode:'lifetime', status:'All', includeDrafts:true, withItems:true };
  call('listVouchers', S.token, f).then(function(r){
    var rows=[['Date','Voucher No','Title','Employee ID','Employee Name','Designation','Description','Quantity','Rate','Amount','Status']];
    r.vouchers.forEach(function(v){ (v.items||[]).forEach(function(it){ rows.push([v.date,v.voucherNo||v.id,v.title,v.empId,v.empName,v.designation,it.description,it.qty||'',it.rate||'',it.amount,v.status]); }); });
    csvDownload('SCS_Daily_Expense_'+(y?MONTHS[m-1]+'_'+y:'All')+'.csv', rows);
    toast(S.lang==='bn'?'CSV ডাউনলোড হয়েছে।':'CSV downloaded.','success');
  }).catch(function(){});
}

/* ============================== INIT ============================== */
(function init(){
  applyDark();
  document.documentElement.lang = S.lang==='bn'?'bn':'en';
  resetForm();
  boot();
})();

/* admin must re-enter PIN before approve / send back / edit / delete */
function adminGate(fn){ if(window.SCS&&SCS.superDirect && SCS.superDirect()){ if(S.vview) S.vview.pinOk=true; fn(); return; }
  if(S.vview && S.vview.pinOk){ fn(); return; }
  S.modal={ type:'pin', purpose:'gate', pin:'', title:t('adminPin'), sub:(S.lang==='bn'?'অ্যাপ্রুভ / সেন্ড ব্যাক / এডিট / ডিলিট করতে অ্যাডমিন পিন দিন':'Enter admin PIN to approve / send back / edit / delete'), then:fn };
  renderModal();
}
function doGate(pin){
  var G=S.modal; G.busy=true; renderModal();
  api('verifyAdminPin', S.token, pin).then(function(ok){
    if(!ok){ G.busy=false; G.pin=''; renderModal(); toast(S.lang==='bn'?'ভুল অ্যাডমিন পিন!':'Invalid admin PIN!','error'); return; }
    S.modal=null; renderModal(); if(S.vview) S.vview.pinOk=true; G.then();
  }, function(e){ G.busy=false; G.pin=''; renderModal(); toast(e.message,'error'); });
}
function toggleAdminEdit(){
  adminGate(function(){
    var M=S.vview; M.editMode=!M.editMode;
    if(M.editMode){ var v=M.v; RE.modal=newEditor(v.id, v.empId, v.date, v.items); }
    else { RE.modal=null; }
    render();
  });
}

/* ============================== TOP-BAR SETTINGS (Export + Activity Log) ============================== */
function openSettings(){ if(!S.set) S.set={ tab:'log', log:null, q:'', type:'all', ey:S.year, em:S.month }; go('settings'); }
function loadSetLog(){ if(S.set.tab!=='log') return; api('getActivityLog', S.token, 1500).then(function(r){ S.set.log=r; if(S.page==='settings') render(); }, function(e){ toast(e.message,'error'); }); }
function setTab(k){ S.set.tab=k; render(); loadSetLog(); }
var LOGTYPES=[['all','All','সব'],['voucher','Vouchers','ভাউচার'],['item','Items','খরচের সারি'],['emp','Employees','এমপ্লয়ি'],['set','Settings & PIN','সেটিংস ও পিন'],['bk','Backup / Reset','ব্যাকআপ / রিসেট']];
function logType(a){ a=String(a||''); return /^Item/.test(a)?'item':/^Employee/.test(a)?'emp':/Settings|PIN/.test(a)?'set':/Backup|Reset|Restore/.test(a)?'bk':'voucher'; }
function logView(L, st, setFn){
  var bn=S.lang==='bn';
  if(!L) return '<div class="py-10 flex justify-center">'+ic('loader-circle','w-7 h-7 animate-spin text-pink-600')+'</div>';
  var q=(st.q||'').toLowerCase();
  var list=L.filter(function(l){ return (st.type==='all' || logType(l.action)===st.type) && (!q || [l.time,l.action,l.by,l.note,l.before,l.after,l.voucherId,l.voucherNo].join(' ').toLowerCase().indexOf(q)>=0); });
  var bar='<div class="flex flex-wrap items-center gap-1.5">'+seg(setFn+"('type','%V')", LOGTYPES.map(function(x){ return [x[0], bn?x[2]:x[1]]; }), st.type)+
    '<input type="search" value="'+h(st.q||'')+'" oninput="'+setFn+'(\'q\',this.value,1)" placeholder="'+h(bn?'খুঁজুন: নাম, ভাউচার, টাকা…':'Search: name, voucher, amount…')+'" class="'+inputCls('!py-1 !px-2 w-full sm:w-64 sm:ml-auto')+'"><span class="text-[10px] font-bold text-slate-400">'+list.length+' / '+L.length+'</span></div>';
  var C='py-1.5 px-2 border border-black dark:border-slate-500 align-top';
  var rows=list.map(function(l){
    var vref=l.voucherId?'<span class="font-mono font-bold text-pink-600 cursor-pointer" onclick="openVoucher(\''+h(l.voucherId)+'\')">'+h(l.voucherNo||l.voucherId)+'</span>':'-';
    return '<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td class="'+C+' font-mono whitespace-nowrap">'+h(l.time)+'</td><td class="'+C+' font-bold whitespace-nowrap">'+h(l.action)+'</td><td class="'+C+'">'+vref+'</td><td class="'+C+' whitespace-nowrap">'+h(l.by)+'</td>'+
      '<td class="'+C+' tl text-rose-700 dark:text-rose-300">'+h(l.before||'')+'</td><td class="'+C+' tl text-emerald-700 dark:text-emerald-300">'+h(l.after||'')+'</td><td class="'+C+' tl text-slate-500">'+h(l.note||'')+'</td></tr>'; }).join('') ||
    '<tr><td colspan="7" class="'+C+' py-6 text-slate-400">'+h(t('noData'))+'</td></tr>';
  return '<div class="space-y-2">'+bar+'<div class="overflow-x-auto custom-scrollbar"><table class="ctab xtab w-full min-w-[860px] border-collapse border-2 border-black dark:border-slate-300 text-[11px]"><thead><tr class="bg-slate-800 text-white"><th class="'+C+' w-36">'+h(bn?'সময়':'Time')+'</th><th class="'+C+'">'+h(t('action'))+'</th><th class="'+C+'">'+h(t('voucherNo'))+'</th><th class="'+C+'">'+h(bn?'কে':'By')+'</th><th class="'+C+' w-1/4">'+h(bn?'আগে যা ছিল':'Before')+'</th><th class="'+C+' w-1/4">'+h(bn?'পরে যা হলো':'After')+'</th><th class="'+C+'">'+h(bn?'নোট':'Note')+'</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
}
function setLogF(k, v, keepFocus){ S.set[k]=v; render(); if(keepFocus){ var el=document.querySelector('main input[type=search]'); if(el){ el.focus(); el.setSelectionRange(v.length, v.length); } } }
function setALogF(k, v, keepFocus){ S.admin['lg_'+k]=v; render(); if(keepFocus){ var el=document.querySelector('main input[type=search]'); if(el){ el.focus(); el.setSelectionRange(v.length, v.length); } } }
function renderSettingsPage(){
  if(!S.set) S.set={ tab:'log', log:null, q:'', type:'all', ey:S.year, em:S.month };
  var M=S.set, bn=S.lang==='bn';
  M.tab='log';
  return '<div class="space-y-3 w-full"><div class="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-900 rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-700 shadow-xs"><h2 class="text-sm font-bold flex items-center gap-1.5 mr-auto">'+ic('history','w-4 h-4 text-pink-600')+h(bn?'সেটিংস › অ্যাক্টিভিটি লগ':'Settings › Activity Log')+'</h2>'+
    '<button type="button" onclick="S.set.log=null;render();loadSetLog()" class="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-pink-600 cursor-pointer" title="Refresh">'+ic('rotate-cw','w-3.5 h-3.5')+'</button></div>'+
    '<div class="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-300 dark:border-slate-700 shadow-xs">'+logView(M.log, M, 'setLogF')+'</div></div>';
}
function exportLogCsv(){
  api('getActivityLog', S.token, 100000).then(function(L){
    var rows=[['Time','Action','Voucher No','Voucher ID','By','Before','After','Note']];
    L.forEach(function(l){ rows.push([l.time,l.action,l.voucherNo,l.voucherId,l.by,l.before,l.after,l.note]); });
    csvDownload('SCS_Activity_Log.csv', rows); toast(S.lang==='bn'?'CSV ডাউনলোড হয়েছে।':'CSV downloaded.','success');
  }, function(e){ toast(e.message,'error'); });
}

/* ============================== ADMIN › BACKUP & RESTORE ============================== */
function adminBackup(){
  var B=S.admin.bk, bn=S.lang==='bn';
  if(!B) return adminCard('database-backup', t('a7'), '<div class="py-10 flex justify-center">'+ic('loader-circle','w-7 h-7 animate-spin text-pink-600')+'</div>');
  var f=S.admin.bkf||{ freq:B.freq, hour:B.hour, keep:B.keep }; S.admin.bkf=f;
  var btn='inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer active:scale-95 ';
  var now='<div class="flex flex-wrap items-center gap-2">'+
      '<button type="button" onclick="bkDownload()" class="'+btn+'bg-pink-600 hover:bg-pink-700 text-white">'+ic('download','w-4 h-4')+h(bn?'পুরো ডাটা JSON এক্সপোর্ট (ডাউনলোড)':'Export all data (JSON download)')+'</button>'+
      '<button type="button" onclick="bkNow()" class="'+btn+'bg-slate-900 dark:bg-slate-700 text-white">'+ic('cloud-upload','w-4 h-4')+h(bn?'এখনই Google Drive-এ ব্যাকআপ':'Back up to Google Drive now')+'</button>'+
      '<a href="'+h(B.folderUrl)+'" target="_blank" rel="noopener" class="'+btn+'border border-slate-300 dark:border-slate-600">'+ic('folder-open','w-4 h-4 text-amber-600')+h(bn?'Drive ফোল্ডার':'Drive folder')+'</a></div>'+
    '<p class="text-[11px] text-slate-500">'+h(bn?'সব ডাটা (এমপ্লয়ি, সব ভাউচার, প্রতিটা খরচের সারি, সেটিংস, সিগনেচার, অ্যাক্টিভিটি লগ) এক ফাইলে সেভ হয়। শেষ ব্যাকআপ: ':'Everything (employees, vouchers, every expense row, settings, signatures, activity log) is saved in one file. Last backup: ')+'<b>'+h(B.last||'-')+'</b>'+(B.lastDownload?' • '+h(bn?'শেষ ডাউনলোড: ':'Last download: ')+'<b>'+h(B.lastDownload)+'</b>':'')+'</p>'+
    '<div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-700"><span class="text-[11px] font-bold text-slate-600 dark:text-slate-300">'+h(bn?'CSV এক্সপোর্ট:':'CSV export:')+'</span>'+
      '<select onchange="S.admin.ey=parseInt(this.value,10)" class="'+inputCls('!py-1 !px-2 !w-auto font-bold')+'">'+YEARS.map(function(y){ return '<option'+(y===(S.admin.ey||S.year)?' selected':'')+'>'+y+'</option>'; }).join('')+'</select>'+
      '<select onchange="S.admin.em=parseInt(this.value,10)" class="'+inputCls('!py-1 !px-2 !w-auto font-bold')+'">'+[1,2,3,4,5,6,7,8,9,10,11,12].map(function(m){ return '<option value="'+m+'"'+(m===(S.admin.em||S.month)?' selected':'')+'>'+mName(m)+'</option>'; }).join('')+'</select>'+
      '<button type="button" onclick="exportMonthCsv(S.admin.ey||S.year,S.admin.em||S.month)" class="'+btn+'border border-slate-300 dark:border-slate-600 !py-1">'+ic('calendar','w-4 h-4 text-pink-600')+h(bn?'মাসের CSV':'Month CSV')+'</button>'+
      '<button type="button" onclick="exportMonthCsv()" class="'+btn+'border border-slate-300 dark:border-slate-600 !py-1">'+ic('infinity','w-4 h-4 text-pink-600')+h(bn?'সব খরচ CSV':'All expenses CSV')+'</button>'+
      '<button type="button" onclick="exportLogCsv()" class="'+btn+'border border-slate-300 dark:border-slate-600 !py-1">'+ic('history','w-4 h-4 text-pink-600')+h(bn?'লগ CSV':'Log CSV')+'</button></div>';
  var hours=''; for(var i=0;i<24;i++) hours+='<option value="'+i+'"'+(i===f.hour?' selected':'')+'>'+(i<10?'0':'')+i+':00</option>';
  var auto='<div class="flex flex-wrap items-center gap-2">'+seg("bkSet('freq','%V')",[['off',bn?'বন্ধ':'Off'],['6h',bn?'প্রতি ৬ ঘণ্টা':'Every 6 hours'],['daily',bn?'প্রতিদিন':'Daily'],['weekly',bn?'সাপ্তাহিক':'Weekly']],f.freq)+
      (f.freq==='daily'||f.freq==='weekly'?'<label class="text-[11px] font-bold text-slate-500 flex items-center gap-1">'+h(bn?'সময়':'At')+'<select onchange="bkSet(\'hour\',parseInt(this.value,10))" class="'+inputCls('!py-1 !px-2 !w-auto font-bold')+'">'+hours+'</select></label>':'')+
      '<label class="text-[11px] font-bold text-slate-500 flex items-center gap-1">'+h(bn?'শেষ কয়টা রাখবে':'Keep last')+'<input type="number" min="3" max="365" value="'+f.keep+'" onchange="bkSet(\'keep\',parseInt(this.value,10)||30)" class="'+inputCls('!py-1 !px-2 !w-20 font-bold')+'"></label>'+
      '<button type="button" onclick="bkSaveAuto()" class="'+btn+'bg-slate-900 dark:bg-slate-700 text-white ml-auto">'+ic('save','w-4 h-4')+h(t('save'))+'</button></div>'+
    '<div class="flex flex-wrap items-center gap-2"><span class="text-[11px] font-bold text-slate-600 dark:text-slate-300">'+h(bn?'Drive ফোল্ডার:':'Drive folder:')+'</span><a href="'+h(B.folderUrl)+'" target="_blank" rel="noopener" class="text-xs font-bold text-pink-600 underline">'+h(B.folderName||'SCS Daily Expense Backups')+'</a>'+
      '<input id="bk-folder" type="text" placeholder="'+h(bn?'অন্য ফোল্ডারের লিংক দিন (ঐচ্ছিক)':'Paste another folder link (optional)')+'" class="'+inputCls('!py-1 !px-2 flex-1 min-w-[220px]')+'"><button type="button" onclick="bkFolder()" class="'+btn+'border border-slate-300 dark:border-slate-600 !py-1">'+ic('folder-open','w-4 h-4 text-amber-600')+h(bn?'ফোল্ডার সেট':'Set folder')+'</button></div>'+
    '<p class="text-[11px] text-slate-500">'+h(bn?'চালু থাকলে নির্দিষ্ট সময় পর পর নিজে থেকেই Google Drive-এর "SCS Daily Expense Backups" ফোল্ডারে পুরো ব্যাকআপ জমা হবে। পুরনোগুলো নিজে থেকে মুছে শুধু শেষ কয়েকটা রাখা হয়।':'When on, a full backup is saved automatically to the "SCS Daily Expense Backups" folder in Google Drive. Older ones are removed so only the last few are kept.')+'</p>';
  var C='py-1.5 px-2 border border-black dark:border-slate-500';
  var rows=(B.files||[]).map(function(x){ var kind=(x.name.match(/_(manual|auto|before-restore|before-reset)\.json$/)||[])[1]||'';
    return '<tr><td class="'+C+' font-mono whitespace-nowrap">'+h(x.time)+'</td><td class="'+C+'">'+h(kind)+'</td><td class="'+C+' font-mono">'+(Math.round(x.size/1024*10)/10)+' KB</td><td class="'+C+' whitespace-nowrap"><a href="'+h(x.url)+'" target="_blank" rel="noopener" class="inline-flex items-center p-1 rounded-lg text-slate-500 hover:text-pink-600">'+ic('external-link','w-3.5 h-3.5')+'</a><button type="button" onclick="bkRestore(\''+h(x.id)+'\',\''+h(x.time)+'\')" class="inline-flex items-center gap-1 ml-1 px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold cursor-pointer">'+ic('history','w-3.5 h-3.5')+h(bn?'রিস্টোর':'Restore')+'</button></td></tr>'; }).join('') ||
    '<tr><td colspan="4" class="'+C+' py-5 text-slate-400">'+h(bn?'এখনো কোনো ব্যাকআপ নেই।':'No backups yet.')+'</td></tr>';
  var restore='<div class="flex flex-wrap items-center gap-2"><label class="'+btn+'border border-slate-300 dark:border-slate-600">'+ic('upload','w-4 h-4 text-indigo-600')+h(bn?'JSON ফাইল ইমপোর্ট করে সব ডাটা ফিরিয়ে আনুন':'Import a JSON file to bring back all data')+'<input type="file" accept=".json,application/json" class="hidden" onchange="bkRestoreFile(this)"></label></div>'+
    '<div class="overflow-x-auto"><table class="ctab xtab w-full border-collapse border-2 border-black dark:border-slate-300 text-[11px]"><thead><tr class="bg-slate-800 text-white"><th class="'+C+'">'+h(bn?'সময়':'Time')+'</th><th class="'+C+'">'+h(bn?'ধরন':'Type')+'</th><th class="'+C+'">'+h(bn?'সাইজ':'Size')+'</th><th class="'+C+'">'+h(t('action'))+'</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<p class="text-[11px] text-slate-500">'+h(bn?'রিস্টোর করার আগে বর্তমান ডাটার একটা ব্যাকআপ নিজে থেকেই নেওয়া হয়, তাই ভুল হলেও ফেরত আনা যাবে।':'Before restoring, the current data is backed up automatically, so a mistake can be undone.')+'</p>';
  var ready=!!B.resetReady;
  var reset='<div class="p-3 rounded-xl border-2 '+(ready?'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200':'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200')+' text-xs font-semibold flex items-start gap-2">'+ic(ready?'shield-check':'triangle-alert','w-5 h-5 shrink-0')+'<span>'+h(ready?(bn?'ব্যাকআপ নেওয়া আছে। এখন রিসেট করা যাবে (ব্যাকআপের '+B.resetWindow+' মিনিটের মধ্যে)।':'A fresh backup exists. Reset is unlocked (within '+B.resetWindow+' minutes of the backup).'):(bn?'সতর্কতা: রিসেট করলে ডাটা মুছে যাবে। আগে উপরের "পুরো ডাটা JSON এক্সপোর্ট" বা "Google Drive-এ ব্যাকআপ" করুন, তারপরই রিসেট বাটন চালু হবে।':'Warning: reset erases data. First use "Export all data (JSON)" or "Back up to Google Drive" above; only then the reset buttons unlock.'))+'</span></div>'+
    '<div class="flex flex-wrap gap-2"><button type="button" '+(ready?'':'disabled')+' onclick="bkReset(\'expenses\')" class="'+btn+'border-2 border-rose-300 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40">'+ic('eraser','w-4 h-4')+h(bn?'সব খরচ ও ভাউচার মুছুন':'Erase all expenses & vouchers')+'</button>'+
    '<button type="button" '+(ready?'':'disabled')+' onclick="bkReset(\'all\')" class="'+btn+'bg-rose-600 hover:bg-rose-700 text-white">'+ic('triangle-alert','w-4 h-4')+h(bn?'পুরো অ্যাপ রিসেট (সবকিছু)':'Full reset (everything)')+'</button></div>'+
    '<p class="text-[11px] text-slate-500">'+h(bn?'"সব খরচ" মুছলে এমপ্লয়ি ও সেটিংস থাকে, ভাউচার নম্বর আবার ০১ থেকে শুরু হয়। "পুরো রিসেট" করলে এমপ্লয়ি, সেটিংস, লগ সব মুছে যায় আর পিন ডিফল্ট (2019 / 2026) হয়ে যায়। দুই ক্ষেত্রেই আগে নিজে থেকে ব্যাকআপ নেওয়া হয়।':'"Erase expenses" keeps employees and settings, and voucher numbers restart at 01. "Full reset" removes employees, settings and log too, and PINs go back to 2019 / 2026. A backup is taken automatically first in both cases.')+'</p>';
  return '<div class="space-y-4">'+adminCard('download', bn?'এক্সপোর্ট ও ব্যাকআপ':'Export & backup', now)+adminCard('upload', bn?'ইমপোর্ট / রিস্টোর (JSON)':'Import / restore (JSON)', restore)+adminCard('clock', bn?'অটো ব্যাকআপ (Google Drive)':'Automatic backup (Google Drive)', auto)+adminImport()+adminCard('triangle-alert', bn?'রিসেট':'Reset', reset)+'</div>';
}
/* ---------- import old data (paste from Google Sheet: SL | DATE | Description | AMOUNT) ---------- */
var MON3={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
function parseOldDate(x){
  x=String(x||'').trim(); var m, y, mo, d;
  var fixY=function(y){ y=parseInt(y,10); return y<100 ? 2000+y : y; };
  var p2=function(n){ return (n<10?'0':'')+n; };
  if((m=x.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))){ y=+m[1]; mo=+m[2]; d=+m[3]; }
  else if((m=x.match(/^(\d{1,2})[\s\-\/.,]+([A-Za-z]{3,9})[\s\-\/.,]+(\d{2,4})$/))){ d=+m[1]; mo=MON3[m[2].toLowerCase().slice(0,m[2].toLowerCase()==='sept'?4:3)]; y=fixY(m[3]); }
  else if((m=x.match(/^([A-Za-z]{3,9})[\s\-\/.,]+(\d{1,2})[\s\-\/.,]+(\d{2,4})$/))){ mo=MON3[m[1].toLowerCase().slice(0,3)]; d=+m[2]; y=fixY(m[3]); }
  else if((m=x.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/))){ d=+m[1]; mo=+m[2]; y=fixY(m[3]); }
  else return '';
  if(!mo || mo>12 || !d || d>31 || !y) return '';
  var dt=new Date(y, mo-1, d); if(dt.getMonth()!==mo-1) return '';
  return y+'-'+p2(mo)+'-'+p2(d);
}
function parseOldData(text){
  var out=[], bad=[];
  String(text||'').split(/\r?\n/).forEach(function(line, li){
    if(!line.trim()) return;
    var c=line.indexOf('\t')>=0 ? line.split('\t') : line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
    c=c.map(function(x){ return String(x).replace(/^"|"$/g,'').trim(); });
    while(c.length && c[c.length-1]==='') c.pop();
    var sl='', date='', desc='', amt='';
    if(c.length>=4){ sl=c[0]; date=c[1]; desc=c.slice(2,c.length-1).join(' '); amt=c[c.length-1]; }
    else if(c.length===3){ date=c[0]; desc=c[1]; amt=c[2]; }
    else if(c.length===2){ date=c[0]; amt=c[1]; }
    else { bad.push({ line:li+1, text:line, why:'columns' }); return; }
    var a=parseFloat(String(amt).replace(/[^0-9.\-]/g,'')), d=parseOldDate(date);
    if(!d && !(a>0) && out.length===0){ return; }            /* header row */
    if(!d || !(a>0)){ bad.push({ line:li+1, text:line, why: !d?'date':'amount' }); return; }
    out.push({ sl:String(sl).replace(/[^0-9A-Za-z]/g,''), date:d, desc:desc||'Total Cost', amount:a });
  });
  return { rows:out, bad:bad };
}
function adminImport(){
  var bn=S.lang==='bn', I=S.admin.imp||(S.admin.imp={ text:'', empId:'', status:'Approved', group:'row' });
  var P=parseOldData(I.text), tot=P.rows.reduce(function(a,r){ return a+r.amount; },0);
  var empPills='<div class="flex flex-wrap gap-1">'+emps().map(function(e){ var on=I.empId===e.id; return '<button type="button" onclick="impSet(\'empId\',\''+h(e.id)+'\')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer '+(on?'bg-pink-600 border-pink-600 text-white':'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200')+'">'+h(e.name)+'</button>'; }).join('')+'</div>';
  var C='py-1 px-2 border border-black dark:border-slate-500';
  var prev = P.rows.length ? '<div class="overflow-x-auto max-h-72 overflow-y-auto custom-scrollbar"><table class="ctab xtab w-full border-collapse border-2 border-black dark:border-slate-300 text-[11px]"><thead class="sticky top-0"><tr class="bg-slate-800 text-white"><th class="'+C+'">SL</th><th class="'+C+'">'+h(t('date'))+'</th><th class="'+C+' tl">'+h(bn?'বিবরণ':'Description')+'</th><th class="'+C+'">'+h(t('amount'))+'</th></tr></thead><tbody>'+
      P.rows.map(function(r,i){ return '<tr><td class="'+C+'">'+h(r.sl||String(i+1))+'</td><td class="'+C+' font-mono">'+h(dmy(r.date))+'</td><td class="'+C+' tl">'+h(r.desc)+'</td><td class="'+C+' font-mono font-bold">'+fmt(r.amount)+'</td></tr>'; }).join('')+
      '</tbody><tfoot><tr class="bg-slate-100 dark:bg-slate-800 font-black"><td colspan="3" class="'+C+'">'+h(t('grandTotal'))+' ('+P.rows.length+')</td><td class="'+C+' font-mono text-pink-600">'+tk(tot)+'</td></tr></tfoot></table></div>' : '';
  var bad = P.bad.length ? '<div class="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 text-[11px] text-rose-800 dark:text-rose-200"><b>'+h(bn?'এই সারিগুলো পড়া যায়নি (বাদ যাবে):':'These lines could not be read (will be skipped):')+'</b><br>'+P.bad.slice(0,10).map(function(b){ return h(bn?'লাইন ':'Line ')+b.line+': '+h(b.text)+' ('+h(b.why==='date'?(bn?'তারিখ':'date'):b.why==='amount'?(bn?'টাকা':'amount'):(bn?'কলাম':'columns'))+')'; }).join('<br>')+(P.bad.length>10?'<br>…':'')+'</div>' : '';
  var body=
    '<p class="text-[12px] text-slate-700 dark:text-slate-200">'+h(bn?'পুরনো Google Sheet থেকে SL, DATE, Description, AMOUNT কলামগুলো সিলেক্ট করে কপি (Ctrl+C) করুন, তারপর নিচের বক্সে পেস্ট (Ctrl+V) করুন। হেডার সারি থাকলেও সমস্যা নেই। চাইলে CSV ফাইলও দিতে পারেন।':'In the old Google Sheet select the SL, DATE, Description, AMOUNT columns, copy (Ctrl+C) and paste (Ctrl+V) below. A header row is fine. A CSV file also works.')+'</p>'+
    '<textarea id="imp-text" rows="6" oninput="impText(this.value)" placeholder="1\t1 November 26\tTotal Cost\t4120" class="'+inputCls('font-mono text-[11px]')+'">'+h(I.text)+'</textarea>'+
    '<div class="flex flex-wrap items-center gap-2"><label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer">'+ic('upload','w-4 h-4 text-indigo-600')+h(bn?'CSV ফাইল বাছুন':'Choose CSV file')+'<input type="file" accept=".csv,.tsv,.txt,text/csv" class="hidden" onchange="impFile(this)"></label>'+(I.text?'<button type="button" onclick="impSet(\'text\',\'\')" class="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 border border-rose-300 cursor-pointer">'+h(bn?'মুছুন':'Clear')+'</button>':'')+'</div>'+
    '<div class="grid gap-2"><div class="flex flex-wrap items-center gap-2"><span class="text-[11px] font-bold text-slate-600 dark:text-slate-300 w-28">'+h(bn?'কার নামে':'Employee')+'</span>'+empPills+'</div>'+
    '<div class="flex flex-wrap items-center gap-2"><span class="text-[11px] font-bold text-slate-600 dark:text-slate-300 w-28">'+h(bn?'ভাউচার':'Vouchers')+'</span>'+seg("impSet('group','%V')",[['row',bn?'প্রতি সারি = ১টা ভাউচার':'One voucher per row'],['date',bn?'একই তারিখ = ১টা ভাউচার':'One voucher per date']],I.group)+'</div>'+
    '<div class="flex flex-wrap items-center gap-2"><span class="text-[11px] font-bold text-slate-600 dark:text-slate-300 w-28">'+h(bn?'অবস্থা':'Status')+'</span>'+seg("impSet('status','%V')",[['Approved',bn?'অ্যাপ্রুভড ✓✓':'Approved ✓✓'],['Submitted',bn?'অ্যাপ্রুভ বাকি':'Not approved']],I.status)+'</div></div>'+
    bad+prev+
    '<div class="flex items-center justify-between gap-2"><span class="text-[11px] text-slate-600 dark:text-slate-300">'+h(bn?'একই ডাটা দুবার ইমপোর্ট করলে আগেরগুলো বাদ দেওয়া হয়। আগে নিজে থেকে একটা ব্যাকআপ নেওয়া হয়।':'Rows already imported are skipped. A backup is taken first.')+'</span>'+
    '<button type="button" onclick="impGo()" '+(P.rows.length?'':'disabled')+' class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer whitespace-nowrap">'+ic('file-input','w-4 h-4')+h(bn?'ইমপোর্ট করুন':'Import')+(P.rows.length?' ('+P.rows.length+')':'')+'</button></div>';
  return adminCard('file-input', bn?'পুরনো ডাটা ইমপোর্ট (Google Sheet থেকে)':'Import old data (from Google Sheet)', body);
}
var impT=null;
function impText(v){ S.admin.imp.text=v; clearTimeout(impT); impT=setTimeout(function(){ render(); var el=document.getElementById('imp-text'); if(el){ el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 400); }
function impSet(k, v){ S.admin.imp[k]=v; render(); }
function impFile(inp){ var f=inp.files&&inp.files[0]; if(!f) return; var r=new FileReader(); r.onload=function(){ inp.value=''; S.admin.imp.text=String(r.result); render(); }; r.readAsText(f); }
function impGo(){
  var I=S.admin.imp, bn=S.lang==='bn', P=parseOldData(I.text);
  if(!I.empId){ toast(bn?'আগে কার নামে ইমপোর্ট হবে সেটা বাছুন।':'Pick the employee first.','error'); return; }
  if(!P.rows.length) return;
  var e=empById(I.empId)||{name:I.empId};
  confirmBox(bn?'পুরনো ডাটা ইমপোর্ট করবেন?':'Import old data?', P.rows.length+(bn?' সারি • ':' rows • ')+tk(P.rows.reduce(function(a,r){ return a+r.amount; },0))+' • '+e.name, function(){
    askPin(t('adminPin'), bn?'ইমপোর্ট করতে অ্যাডমিন পিন দিন':'Enter the admin PIN to import', function(pin, M){
      api('backupNow', S.token).catch(function(){}).then(function(){
        return api('importLegacy', S.token, pin, { empId:I.empId, status:I.status, group:I.group, rows:P.rows });
      }).then(function(r){
        S.modal=null; renderModal(); QC={}; S.admin.imp=null; S.admin.bk=null; loadAdminTab();
        toast((bn?'ইমপোর্ট হয়েছে: ':'Imported: ')+r.vouchers+(bn?' ভাউচার, ':' vouchers, ')+tk(r.total)+(r.skipped?(bn?' • আগে থেকে ছিল: ':' • already there: ')+r.skipped:''),'success');
      }, function(e){ pinFail(M, e); });
    });
  });
}
function bkFolder(){ var v=(document.getElementById('bk-folder')||{}).value||''; if(!v.trim()) return; call('setBackupFolder', S.token, v.trim()).then(function(r){ S.admin.bk=r; render(); toast(S.lang==='bn'?'ব্যাকআপ ফোল্ডার সেট হয়েছে।':'Backup folder set.','success'); }).catch(function(){}); }
function bkSet(k, v){ S.admin.bkf[k]=v; render(); }
function bkNow(){ call('backupNow', S.token).then(function(r){ S.admin.bk=r; render(); toast(S.lang==='bn'?'Google Drive-এ ব্যাকআপ হয়েছে।':'Backed up to Google Drive.','success'); }).catch(function(){}); }
function bkSaveAuto(){ var f=S.admin.bkf; call('setAutoBackup', S.token, f.freq, f.hour, f.keep).then(function(r){ S.admin.bk=r; S.admin.bkf=null; render(); toast(S.lang==='bn'?'অটো ব্যাকআপ সেভ হয়েছে।':'Auto backup saved.','success'); }).catch(function(){}); }
function bkDownload(){
  call('downloadBackupData', S.token).then(function(txt){
    var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));
    a.download='SCS_Expense_Backup_'+todayStr()+'.json'; document.body.appendChild(a); a.click(); a.remove();
    toast(S.lang==='bn'?'ব্যাকআপ ফাইল ডাউনলোড হয়েছে।':'Backup file downloaded.','success');
    api('getBackupInfo', S.token).then(function(r){ S.admin.bk=r; if(S.page==='admin') render(); });
  }).catch(function(){});
}
function bkAfterRestore(M, c){
  S.modal=null; renderModal(); QC={}; S.admin.bk=null;
  toast((S.lang==='bn'?'রিস্টোর হয়েছে। ভাউচার: ':'Restored. Vouchers: ')+c.Expense_Vouchers+(S.lang==='bn'?', খরচ: ':', items: ')+c.Expense_Items,'success');
  call('getBootstrap', S.token).then(function(b){ S.boot=b; LS.set('scs_boot', JSON.stringify(b)); loadAdminTab(); render(); });
}
function bkRestoreSrc(src, label){
  var bn=S.lang==='bn';
  confirmBox(bn?'এই ব্যাকআপ থেকে রিস্টোর করবেন?':'Restore from this backup?', label+(bn?' — বর্তমান সব ডাটা এই ব্যাকআপ দিয়ে বদলে যাবে (আগে নিজে থেকে একটা ব্যাকআপ নেওয়া হবে)।':' — all current data will be replaced by this backup (a safety backup is taken first).'), function(){
    askPin(t('adminPin'), bn?'রিস্টোর করতে অ্যাডমিন পিন দিন':'Enter the admin PIN to restore', function(pin, M){
      api('restoreBackup', S.token, pin, src).then(function(c){ bkAfterRestore(M, c); }, function(e){ pinFail(M, e); });
    });
  });
}
function bkRestore(id, time){ bkRestoreSrc({ fileId:id }, time); }
function bkRestoreFile(inp){
  var f=inp.files && inp.files[0]; if(!f) return;
  var r=new FileReader(); r.onload=function(){ inp.value=''; bkRestoreSrc({ json:String(r.result) }, f.name); }; r.readAsText(f);
}
function bkReset(scope){
  var bn=S.lang==='bn', all=scope==='all';
  confirmBox(all?(bn?'পুরো অ্যাপ রিসেট করবেন?':'Reset the whole app?'):(bn?'সব খরচ ও ভাউচার মুছবেন?':'Erase all expenses & vouchers?'), bn?'আগে নিজে থেকে Google Drive-এ ব্যাকআপ নেওয়া হবে, তারপর মুছবে।':'A backup is saved to Google Drive first, then the data is erased.', function(){
    promptBox(bn?'নিশ্চিত করতে RESET লিখুন':'Type RESET to confirm', bn?'এই কাজ ফেরানো যাবে না (শুধু ব্যাকআপ থেকে রিস্টোর করা যাবে)। চালিয়ে যেতে বড় হাতের অক্ষরে RESET লিখুন।':'This cannot be undone except by restoring a backup. Type RESET in capitals to continue.', bn?'চালিয়ে যান':'Continue', 'bg-rose-600 hover:bg-rose-700', function(txt){
    if(String(txt||'').trim()!=='RESET'){ toast(bn?'RESET লেখা মেলেনি। রিসেট হয়নি।':'RESET was not typed. Nothing was reset.','error'); return; }
    askPin(t('adminPin'), bn?'রিসেট করতে অ্যাডমিন পিন দিন':'Enter the admin PIN to reset', function(pin, M){
      api('resetData', S.token, pin, scope).then(function(){
        S.modal=null; renderModal(); QC={}; S.admin.bk=null; S.all.data=null; S.admin.queue=null;
        toast(bn?'রিসেট হয়েছে।':'Reset done.','success');
        if(all){ doLogout(true); render(); return; }
        call('getBootstrap', S.token).then(function(b){ S.boot=b; loadAdminTab(); render(); });
      }, function(e){ pinFail(M, e); });
    });
    });
  });
}
