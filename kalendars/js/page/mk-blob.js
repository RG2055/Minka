/* MkBlob: the living blob in the middle of the mood card (RG's Noskaņa M3; the user's reference pictures,
   2026-12-09: "organic bioluminescent fluid energy blob": fluid membrane, particle depth, clean core; the
   material and the particles as on a WHOOP band's screen; no glow outside it, the user took that out). One
   small 2D canvas, 184 px; no WebGL, no DOM or SVG per particle, no blur filter.

   What is drawn, back to front:
   - the core: the shape filled dark, so the middle stays clean for the number;
   - the light inside: two off-centre radial fills that reach in from the membrane and fade before the middle,
     uneven round the shape (they turn slowly), as light scattered in a liquid;
   - the membrane: a thin translucent wall between the outline and a second, differently waved inner outline (its
     thickness changes round the shape), and the outline itself as a hair line whose brightness changes along it;
   - the particles: several hundred, placed as points of a hollow ball seen from the front (not a 3D model: only
     where they stand comes from one), so they crowd towards the membrane and thin out to nothing before the
     middle. Most are fine dust, drawn as three batches of small discs; a few are larger: soft and faint (far,
     out of focus) or bright with a glow of their own (near), from three small sprites made once per colour.
     The near ones drift one way round, the far ones the other, each at its own slow pace.
   The colour is the team's level (green, yellow, orange, red: fatigue.js FATIGUE_LEVELS); the lights are that
   colour and a paler tone of it, so every level looks the same but for its hue. More energy: more particles,
   a little faster.

   Cost: about 7 small frames a second on the shared slow clock (MinkaMotion.onSlowTick, the header weather's own
   ticks: no frames of its own while the weather moves). Still while it cannot be seen (off screen, under a modal
   window) and with reduced motion (one frame). If a frame takes long on this computer, fewer particles are drawn
   (quality, below).

   MkBlob.sync(canvas, { color: '#rrggbb', energy: 0..100, dpr }): page/mood-feedback.js, when the team's numbers change. */
(function () {
  'use strict';
  var S = 184, R = 75, N = 120, MANY = 560;   // the canvas (css px), the membrane's mean radius, points round it, particles at most
  // waves round the outline: how many, how deep (of the radius), radians a second, where it starts. Unequal on
  // purpose: bulges of different sizes, never a regular flower.
  var WAVES = [[2, .013, .07, 1.3], [3, .012, -.1, 4.1], [4, .008, .13, .4], [5, .008, -.16, 2.6], [7, .006, .2, 5.2], [9, .0045, -.24, 3.3], [12, .003, .29, 1.1]];
  var COS = [], SIN = [];
  for (var i = 0; i < N; i++) { COS.push(Math.cos(i / N * Math.PI * 2)); SIN.push(Math.sin(i / N * Math.PI * 2)); }
  var st = { cv: null, ctx: null, k: 1, color: '', rgb: '', pale: '', sprites: null, energy: 50, t: 0, at: 0, off: null, io: null, seen: true, quality: 1, cost: null, frames: 0 };
  var rim = new Float32Array(N + 1), wall = new Float32Array(N + 1);

  // The same particles on every computer: [angle, how far out (0..1 of the membrane's radius), kind, size (css px
  // radius), brightness, turn (radians a second), breath speed, breath phase]. Kinds: 0 far and soft, 1 near and
  // bright, 2..4 dust in three strengths. Where each stands: a point of a hollow ball (thick as a quarter of its
  // radius) seen from the front, so most are near its edge; what would fall in the middle is left out. In an
  // order that mixes the kinds, so a shorter list is still a whole picture.
  var PARTS = (function () {
    var seed = 20261209, rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, out = [];
    while (out.length < MANY) {
      var z = rnd() * 2 - 1, far = (.74 + .23 * rnd()) * Math.sqrt(1 - z * z);
      if (far < .34 || (far < .47 && rnd() > Math.pow(far / .47, 5) * .5)) continue;   // the clean core: nothing in the middle, almost nothing round it
      var pick = rnd(), kind = pick < .06 ? 0 : pick < .11 ? 1 : 2 + (rnd() * 3 | 0), near = z > 0 ? 1 : -1;
      var size = kind === 0 ? 1.5 + rnd() * 1.3 : kind === 1 ? 1.05 + rnd() * .85 : .32 + rnd() * rnd() * .85;
      var light = kind === 0 ? .2 + rnd() * .2 : kind === 1 ? .8 + rnd() * .2 : 1;
      out.push([rnd() * Math.PI * 2, far, kind, size, light, near * (.008 + rnd() * .022) * (kind === 0 ? .6 : 1), .2 + rnd() * .45, rnd() * 6.28]);
    }
    return out;
  })();

  function sprites(rgb, pale) {   // three small pictures, made once per colour: a soft glow, a soft disc in the colour, a disc in its pale tone
    var cv = document.createElement('canvas'), c = cv.getContext('2d'), D = 48;
    cv.width = D * 3; cv.height = D;
    var dot = function (n, stops) {
      var g = c.createRadialGradient(n * D + D / 2, D / 2, 0, n * D + D / 2, D / 2, D / 2);
      stops.forEach(function (s) { g.addColorStop(s[0], 'rgba(' + s[1] + ',' + s[2] + ')'); });
      c.fillStyle = g; c.fillRect(n * D, 0, D, D);
    };
    dot(0, [[0, pale, .8], [.16, rgb, .45], [.4, rgb, .17], [.7, rgb, .05], [1, rgb, 0]]);
    dot(1, [[0, rgb, 1], [.5, rgb, .9], [1, rgb, 0]]);
    dot(2, [[0, pale, 1], [.6, pale, 1], [.86, rgb, .55], [1, rgb, 0]]);
    return cv;
  }
  function outlineAt(a) {   // the membrane's radius at an angle, from this frame's table
    var f = ((a / (Math.PI * 2)) % 1 + 1) % 1 * N, j = f | 0;
    return rim[j] + (rim[j + 1] - rim[j]) * (f - j);
  }
  function draw() {
    var ctx = st.ctx, t = st.t, c = st.rgb, p = st.pale, i, j;
    if (!ctx) return;
    var t0 = performance.now();
    for (i = 0; i < N; i++) {
      var a = i / N * Math.PI * 2, r = 1;
      for (j = 0; j < WAVES.length; j++) { var w = WAVES[j]; r += w[1] * Math.sin(w[0] * a + w[3] + w[2] * t); }
      rim[i] = r * R;
      wall[i] = rim[i] * (.955 - .016 * Math.sin(3 * a + 1.9 - .11 * t) - .01 * Math.sin(5 * a + .7 + .16 * t));   // the membrane's inner side: its thickness changes round the shape
    }
    rim[N] = rim[0]; wall[N] = wall[0];
    var outline = new Path2D(), skin = new Path2D();
    for (i = 0; i < N; i++) outline.lineTo(rim[i] * COS[i], rim[i] * SIN[i]);
    outline.closePath();
    skin.addPath(outline);
    for (i = 0; i < N; i++) { if (i) skin.lineTo(wall[i] * COS[i], wall[i] * SIN[i]); else skin.moveTo(wall[0], 0); }
    skin.closePath();
    ctx.setTransform(st.k, 0, 0, st.k, S / 2 * st.k, S / 2 * st.k);
    ctx.clearRect(-S / 2, -S / 2, S, S);
    ctx.globalAlpha = 1;
    // the clean core
    ctx.fillStyle = 'rgba(6,15,14,.92)'; ctx.fill(outline);
    // light scattered inside: reaches in from the membrane, unevenly round the shape
    for (j = 0; j < 2; j++) {
      var ga = t * (j ? -.05 : .04) + j * 2.4, gx = Math.cos(ga) * R * (j ? .15 : .09), gy = Math.sin(ga) * R * (j ? .15 : .09);
      var g = ctx.createRadialGradient(gx, gy, R * .46, gx, gy, R * 1.12);
      g.addColorStop(0, 'rgba(' + c + ',0)'); g.addColorStop(.42, 'rgba(' + c + ',.04)'); g.addColorStop(.74, 'rgba(' + c + ',.11)'); g.addColorStop(1, 'rgba(' + c + ',.2)');
      ctx.fillStyle = g; ctx.fill(outline);
    }
    // the membrane: its wall, then its outline
    ctx.fillStyle = 'rgba(' + p + ',.09)'; ctx.fill(skin, 'evenodd');
    var line = ctx.createConicGradient(t * .03, 0, 0);
    [[0, .7], [.13, .36], [.3, .78], [.46, .32], [.63, .66], [.8, .4], [1, .7]].forEach(function (s) { line.addColorStop(s[0], 'rgba(' + p + ',' + s[1] + ')'); });
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.stroke(outline);
    // the particles: the far soft ones, the dust in three strengths, the near bright ones
    var count = Math.round((.5 + st.energy / 200) * MANY * st.quality), sp = st.sprites, D = 48, q, pa, pr, x, y, z;
    for (var kind = 0; kind < 5; kind++) {
      var layer = kind === 4 ? 1 : kind === 0 ? 0 : kind + 1;   // 0, 2, 3, 4, then 1
      if (layer > 1) ctx.beginPath();
      for (i = 0; i < count; i++) {
        q = PARTS[i];
        if (q[2] !== layer) continue;
        pa = q[0] + q[5] * t; pr = outlineAt(pa) * (q[1] + .014 * Math.sin(t * q[6] + q[7])); x = pr * Math.cos(pa); y = pr * Math.sin(pa); z = q[3];
        if (layer > 1) { ctx.moveTo(x + z, y); ctx.arc(x, y, z, 0, 6.2832); continue; }
        var al = q[4] * (.8 + .2 * Math.sin(t * q[6] * 1.7 + q[7] * 2));
        if (layer === 1) { ctx.globalAlpha = al * .5; ctx.drawImage(sp, 0, 0, D, D, x - z * 3.2, y - z * 3.2, z * 6.4, z * 6.4); }   // a near one's own glow
        ctx.globalAlpha = al;
        ctx.drawImage(sp, (layer + 1) * D, 0, D, D, x - z, y - z, z * 2, z * 2);
      }
      if (layer > 1) { ctx.globalAlpha = 1; ctx.fillStyle = layer === 4 ? 'rgba(' + p + ',.92)' : 'rgba(' + c + ',' + (layer === 2 ? .38 : .7) + ')'; ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    // a slow computer gets fewer particles (never more again in this visit: no hunting up and down)
    // (the first frames are not counted: the page is still starting then, and everything is slow)
    var cost = performance.now() - t0;
    if (++st.frames > 20) st.cost = st.cost == null ? cost : st.cost * .9 + cost * .1;
    if (st.frames > 40 && st.cost > 4 && st.quality > .4) { st.quality -= .2; st.frames = 20; st.cost = null; }
  }
  function tick(now) {
    if (!st.cv || !st.cv.isConnected) { st.cv = null; listen(); return; }
    var dt = Math.min(.3, (now - st.at) / 1000);
    st.at = now;
    if (document.querySelector(':modal')) return;
    st.t += dt * (.7 + st.energy / 170);
    draw();
  }
  function listen() {
    var M = window.MinkaMotion, want = !!st.cv && st.seen && document.documentElement.dataset.motion !== 'reduced' && !!(M && M.onSlowTick);
    if (want && !st.off) { st.at = performance.now(); st.off = M.onSlowTick(tick); }
    else if (!want && st.off) { st.off(); st.off = null; }
  }
  function sync(cv, o) {
    var px = Math.round(S * (o.dpr || window.devicePixelRatio || 1));
    if (st.cv !== cv || cv.width !== px) {
      st.cv = cv; cv.width = cv.height = px; st.ctx = cv.getContext('2d'); st.k = px / S; st.seen = true;
      if (st.io) st.io.disconnect();
      if (typeof IntersectionObserver === 'function') {
        st.io = new IntersectionObserver(function (entries) { st.seen = entries[entries.length - 1].isIntersecting; listen(); });
        st.io.observe(cv);
      }
    }
    if (st.color !== o.color) {
      st.color = o.color;
      var v = [1, 3, 5].map(function (n) { return parseInt(o.color.slice(n, n + 2), 16); });
      st.rgb = v.join(); st.pale = v.map(function (x) { return Math.round(x + (255 - x) * .42); }).join();
      st.sprites = sprites(st.rgb, st.pale);
    }
    st.energy = Math.max(0, Math.min(100, +o.energy || 0));
    draw();
    listen();
  }
  window.MkBlob = { sync: sync, state: st, frame: function (t) { st.t = t; draw(); } };
})();
