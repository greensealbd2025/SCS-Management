/* =====================================================================
 *  SCS হোম ব্যাকগ্রাউন্ড — হালকা সৌরজগৎ (আগের ডিজাইন, v16.3)
 *  - মাঝখানে লোগো 3D তে ধীরে ঘোরে; হেলানো কক্ষপথে ৬টা গ্রহ (লোগোর সামনে-পেছনে); ঘুরন্ত তারা
 *  - দিনের থিমে হালকা আকাশ, রাতের থিমে গাঢ়
 *  - ৩০ fps, ট্যাব লুকালে বা অ্যাপ খোলা থাকলে থামে; "কম অ্যানিমেশন" সেটিংসে স্থির
 * ===================================================================== */
(function () {
  'use strict';
  var art = document.querySelector('.bg-art');
  if (!art || art.classList.contains('solar') || art.classList.contains('space')) return;
  art.classList.add('solar');
  document.documentElement.classList.add('solar-on');

  var back = document.createElement('canvas'), front = document.createElement('canvas');
  back.className = 'sl-back'; front.className = 'sl-front';
  var stage = document.createElement('div'); stage.className = 'sl-logo';
  var spin = document.createElement('div'); spin.className = 'sl-spin';
  var src = (window.SCS && SCS.logo) || ((art.querySelector('img') || {}).src) || 'assets/logo.png';
  var LAYERS = 9;
  for (var i = LAYERS; i >= 0; i--) {
    var im = document.createElement('img'); im.alt = ''; im.setAttribute('data-scs-logo', ''); im.src = src; im.draggable = false;
    im.className = i === 0 ? 'f' : 'l';
    im.style.transform = 'translateZ(' + (-i * 1.6) + 'px)';
    if (i) im.style.filter = 'brightness(' + (0.55 + 0.03 * (LAYERS - i)) + ') saturate(.9)';
    spin.appendChild(im);
  }
  var shadow = document.createElement('div'); shadow.className = 'sl-shadow';
  stage.appendChild(shadow); stage.appendChild(spin);
  art.appendChild(back); art.appendChild(stage); art.appendChild(front);
  if (window.SCS && SCS.applyLogo) try { SCS.applyLogo(); } catch (e) {}

  var bx = back.getContext('2d'), fx = front.getContext('2d');
  var W = 0, H = 0, DPR = 1, CX = 0, CY = 0, R = 0, stars = [], dark = false;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PLANETS = [
    { r: 0.30, size: 7, c1: '#ffd6a5', c2: '#e76f51' },
    { r: 0.42, size: 10, c1: '#a8dadc', c2: '#1d8fd1', moon: true },
    { r: 0.55, size: 8.5, c1: '#ffb4c8', c2: '#e91e63' },
    { r: 0.70, size: 15, c1: '#ffe8a3', c2: '#d4a017', ring: true },
    { r: 0.86, size: 11, c1: '#c7b8ff', c2: '#7c3aed' },
    { r: 1.02, size: 9, c1: '#b7f0d8', c2: '#059669' }
  ];
  PLANETS.forEach(function (p, i) { p.a = (i * 2.399) % (Math.PI * 2); p.w = 0.11 / Math.pow(p.r / 0.3, 1.5); });
  function isDark() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'dark') return true; if (t === 'light') return false;
    return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function size() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    [back, front].forEach(function (c) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); c.style.width = W + 'px'; c.style.height = H + 'px'; });
    bx.setTransform(DPR, 0, 0, DPR, 0, 0); fx.setTransform(DPR, 0, 0, DPR, 0, 0);
    CX = W / 2; CY = H * 0.56; R = Math.max(Math.min(W, H) * 0.62, Math.min(W * 0.55, 760));
    var n = Math.round(Math.min(320, (W * H) / 5200)), D = Math.hypot(W, H) * 0.62;
    stars = [];
    for (var i = 0; i < n; i++) stars.push({ d: Math.sqrt(Math.random()) * D, a: Math.random() * Math.PI * 2, s: Math.random() * 1.3 + 0.3, t: Math.random() * 6.28, k: Math.random() * 0.8 + 0.4, hue: Math.random() < 0.15 ? (Math.random() < 0.5 ? 330 : 200) : 0 });
  }
  var TILT = 0.30, ROT = -0.16;
  function pos(p, a) {
    var x = Math.cos(a) * p.r * R, y = Math.sin(a) * p.r * R * TILT;
    return { x: CX + x * Math.cos(ROT) - y * Math.sin(ROT), y: CY + x * Math.sin(ROT) + y * Math.cos(ROT), z: Math.sin(a) };
  }
  function orbit(ctx, p, frontHalf) {
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(ROT); ctx.beginPath();
    ctx.ellipse(0, 0, p.r * R, p.r * R * TILT, 0, frontHalf ? 0 : Math.PI, frontHalf ? Math.PI : Math.PI * 2);
    ctx.strokeStyle = dark ? 'rgba(148,163,255,' + (frontHalf ? .16 : .12) + ')' : 'rgba(79,70,229,' + (frontHalf ? .14 : .1) + ')';
    ctx.lineWidth = 1; ctx.setLineDash(p.ring ? [4, 6] : []); ctx.stroke(); ctx.restore();
  }
  function planet(ctx, p, q) {
    var s = p.size * (0.78 + 0.28 * (q.z + 1) / 2) * Math.max(0.8, Math.min(1.4, R / 520));
    if (p.ring) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(-0.35); ctx.beginPath(); ctx.ellipse(0, 0, s * 2.1, s * 0.62, 0, Math.PI, Math.PI * 2); ctx.strokeStyle = 'rgba(234,196,110,.55)'; ctx.lineWidth = s * 0.28; ctx.stroke(); ctx.restore(); }
    var g = ctx.createRadialGradient(q.x - s * 0.35, q.y - s * 0.4, s * 0.1, q.x, q.y, s);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, p.c1); g.addColorStop(1, p.c2);
    ctx.beginPath(); ctx.arc(q.x, q.y, s, 0, Math.PI * 2); ctx.fillStyle = g;
    ctx.shadowColor = p.c2; ctx.shadowBlur = dark ? s * 1.4 : s * 0.7; ctx.fill(); ctx.shadowBlur = 0;
    var dx = q.x - CX, dy = q.y - CY, L = Math.hypot(dx, dy) || 1;
    var sh = ctx.createLinearGradient(q.x - dx / L * s, q.y - dy / L * s, q.x + dx / L * s, q.y + dy / L * s);
    sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.38)'); ctx.fillStyle = sh; ctx.fill();
    if (p.ring) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(-0.35); ctx.beginPath(); ctx.ellipse(0, 0, s * 2.1, s * 0.62, 0, 0, Math.PI); ctx.strokeStyle = 'rgba(244,214,140,.8)'; ctx.lineWidth = s * 0.28; ctx.stroke(); ctx.restore(); }
    if (p.moon) { var ma = p.a * 5.3; ctx.beginPath(); ctx.arc(q.x + Math.cos(ma) * s * 2.2, q.y + Math.sin(ma) * s * 0.9, Math.max(1.6, s * 0.28), 0, Math.PI * 2); ctx.fillStyle = dark ? '#e2e8f0' : '#94a3b8'; ctx.fill(); }
  }
  var starRot = 0;
  function draw(t) {
    dark = isDark();
    bx.clearRect(0, 0, W, H); fx.clearRect(0, 0, W, H);
    var sc = Math.cos(starRot), ss = Math.sin(starRot);
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i], x0 = Math.cos(st.a) * st.d, y0 = Math.sin(st.a) * st.d;
      var x = CX + x0 * sc - y0 * ss, y = CY + x0 * ss + y0 * sc;
      if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
      bx.globalAlpha = (dark ? 0.9 : 0.55) * (0.55 + 0.45 * Math.sin(t * 0.0012 * st.k + st.t));
      bx.fillStyle = st.hue ? 'hsl(' + st.hue + ',90%,' + (dark ? 75 : 55) + '%)' : (dark ? '#ffffff' : '#4338ca');
      bx.beginPath(); bx.arc(x, y, st.s * (dark ? 1 : 0.85), 0, Math.PI * 2); bx.fill();
    }
    bx.globalAlpha = 1;
    var gl = bx.createRadialGradient(CX, CY, 0, CX, CY, R * 0.42);
    gl.addColorStop(0, dark ? 'rgba(255,190,120,.30)' : 'rgba(255,170,90,.26)'); gl.addColorStop(0.5, 'rgba(233,30,99,.09)'); gl.addColorStop(1, 'rgba(233,30,99,0)');
    bx.fillStyle = gl; bx.beginPath(); bx.arc(CX, CY, R * 0.42, 0, Math.PI * 2); bx.fill();
    PLANETS.forEach(function (p) { orbit(bx, p, false); orbit(fx, p, true); });
    PLANETS.map(function (p) { return { p: p, q: pos(p, p.a) }; }).sort(function (a, b) { return a.q.z - b.q.z; })
      .forEach(function (o) { planet(o.q.z >= 0 ? fx : bx, o.p, o.q); });
  }
  var last = 0, lastFrame = 0;
  function paused() { if (document.hidden) return true; var sh = document.getElementById('appShell'); return !!(sh && !sh.classList.contains('hidden')); }
  function loop(t) {
    requestAnimationFrame(loop);
    if (t - lastFrame < 33) return;
    var dt = Math.min(100, t - (last || t)); last = t; lastFrame = t;
    if (paused()) return;
    PLANETS.forEach(function (p) { p.a += p.w * dt / 1000; });
    starRot += dt * 0.0000045;
    draw(t);
  }
  size(); draw(0);
  window.addEventListener('resize', function () { clearTimeout(size._t); size._t = setTimeout(function () { size(); draw(performance.now()); }, 120); });
  if (!reduce) requestAnimationFrame(loop); else stage.classList.add('still');
  document.addEventListener('visibilitychange', function () { last = 0; });
  new MutationObserver(function () { draw(performance.now()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();
