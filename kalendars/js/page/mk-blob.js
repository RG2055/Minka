/* MkBlob: the living blob in the middle of the mood card (RG's Noskaņa M3; the user's reference pictures,
   2026-12-09: "organic bioluminescent fluid energy blob": fluid membrane, particle depth, clean core; the
   material and the particles as on a WHOOP band's screen; no glow outside it, the user took that out). One
   small 2D canvas, 184 px; no WebGL, no DOM or SVG per particle, no blur filter.

   What is drawn, back to front:
   - the membrane's own picture: the shape filled dark (the middle stays clean for the number); two off-centre
     radial lights that reach in from the membrane and fade before the middle, uneven round the shape, as light
     scattered in a liquid; a thin translucent wall between the outline and a second, differently waved inner
     outline (its thickness changes round the shape); the outline itself as a hair line whose brightness changes
     along it;
   - the particles: several hundred, placed as points of a hollow ball seen from the front (not a 3D model: only
     where they stand comes from one), so they crowd towards the membrane and thin out to nothing before the
     middle. Most are fine dust; a few are larger: soft and faint (far, out of focus) or bright with a glow of
     their own (near), from three small sprites made once per colour. They are four still pictures, drawn once
     (near and far dust, near and far lights), and each picture turns as a whole: the near ones one way, the
     far ones the other.
   The colour is the team's level (green, yellow, orange, red: fatigue.js FATIGUE_LEVELS); the lights are that
   colour and a paler tone of it, so every level looks the same but for its hue. More energy: more particles,
   a little faster.

   Cost (measured 2026-12-09 in real Chrome with its GPU, 17 ways of drawing it, 3 x 30 s each in random order,
   against the still glass it replaced): what costs is that a frame is shown at all, not what is in it. Even a
   ready picture shown 7 times a second came to +27 ms of CPU a second (renderer and GPU process together); 30
   frames a second +128, 60 +251; a lower canvas resolution, layers moved by the compositor and whole frames
   kept ready (50 MB) did not pay. So: about 7 frames a second on the shared slow clock (MinkaMotion.onSlowTick,
   the header weather's own ticks); a frame is five picture copies and nothing is made per frame (the pictures,
   the gradients and the sprites are kept; the membrane's is drawn again every fourth frame); and it stands
   still, costing nothing, while it cannot be seen (off screen, under a modal window), with reduced motion, and
   when nobody has moved the pointer or pressed a key for a minute (it goes on at the first move).

   MkBlob.sync(canvas, { color: '#rrggbb', energy: 0..100, dpr }): page/mood-feedback.js, when the team's numbers change. */
(function () {
  'use strict';
  var S = 184, R = 75, N = 120, MANY = 560;   // the canvas (css px), the membrane's mean radius, points round it, particles at most
  // waves round the outline: how many, how deep (of the radius), radians a second, where it starts. Unequal on
  // purpose: bulges of different sizes, never a regular flower.
  var WAVES = [[2, .013, .07, 1.3], [3, .012, -.1, 4.1], [4, .008, .13, .4], [5, .008, -.16, 2.6], [7, .006, .2, 5.2], [9, .0045, -.24, 3.3], [12, .003, .29, 1.1]];
  var COS = [], SIN = [];
  for (var i = 0; i < N; i++) { COS.push(Math.cos(i / N * Math.PI * 2)); SIN.push(Math.sin(i / N * Math.PI * 2)); }
  var st = { cv: null, ctx: null, px: 0, memb: null, shells: null, lights: null, ticks: 0, color: '', rgb: '', pale: '', sprites: null, energy: 50, drawn: '', t: 0, at: 0, off: null, io: null, seen: true, used: 0, resting: false };
  var rim = new Float32Array(N), wall = new Float32Array(N), REST = 60000;   // (REST: how long after the last move of the pointer or key it keeps moving)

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
      var light = kind === 0 ? .32 + rnd() * .22 : kind === 1 ? .85 + rnd() * .15 : 1;
      out.push([rnd() * Math.PI * 2, far, kind, size, light, near * (.008 + rnd() * .022) * (kind === 0 ? .6 : 1), .2 + rnd() * .45, rnd() * 6.28]);
    }
    return out;
  })();

  function sprites(rgb, pale) {   // three small pictures, made once per colour: a soft glow, a soft disc in the colour, a disc in its pale tone
    var cv = document.createElement('canvas'), c = cv.getContext('2d'), D = 48;
    cv.addEventListener('contextrestored', recoverBlob);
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
  // the membrane and everything of it (core, light inside, wall, outline), into its own still picture
  function membrane() {
    var px = st.px, ctx = st.memb.getContext('2d'), t = st.t, c = st.rgb, p = st.pale, i, j;
    for (i = 0; i < N; i++) {
      var a = i / N * Math.PI * 2, r = 1;
      for (j = 0; j < WAVES.length; j++) { var w = WAVES[j]; r += w[1] * Math.sin(w[0] * a + w[3] + w[2] * t); }
      rim[i] = r * R;
      wall[i] = rim[i] * (.955 - .016 * Math.sin(3 * a + 1.9 - .11 * t) - .01 * Math.sin(5 * a + .7 + .16 * t));   // the membrane's inner side: its thickness changes round the shape
    }
    var outline = new Path2D(), skin = new Path2D();
    for (i = 0; i < N; i++) outline.lineTo(rim[i] * COS[i], rim[i] * SIN[i]);
    outline.closePath();
    skin.addPath(outline);
    for (i = 0; i < N; i++) { if (i) skin.lineTo(wall[i] * COS[i], wall[i] * SIN[i]); else skin.moveTo(wall[0], 0); }
    skin.closePath();
    if (!st.lights) {   // made once per colour, not per frame: richer crisp inner rim and vivid outline
      st.lights = [0, 1].map(function (n) {
        var gx = Math.cos(n * 2.4) * R * (n ? .15 : .09), gy = Math.sin(n * 2.4) * R * (n ? .15 : .09), g = ctx.createRadialGradient(gx, gy, R * .44, gx, gy, R * 1.08);
        g.addColorStop(0, 'rgba(' + c + ',0)'); g.addColorStop(.42, 'rgba(' + c + ',.06)'); g.addColorStop(.74, 'rgba(' + c + ',.16)'); g.addColorStop(1, 'rgba(' + c + ',.28)');
        return g;
      });
      var line = ctx.createConicGradient(0, 0, 0);
      [[0, .96], [.13, .62], [.3, .98], [.46, .58], [.63, .92], [.8, .66], [1, .96]].forEach(function (s) { line.addColorStop(s[0], 'rgba(' + p + ',' + s[1] + ')'); });
      st.lights.push(line);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, px, px);
    ctx.setTransform(px / S, 0, 0, px / S, px / 2, px / 2);
    ctx.fillStyle = 'rgba(5,12,11,.96)'; ctx.fill(outline);   // deep crisp core for high number contrast
    ctx.fillStyle = st.lights[0]; ctx.fill(outline);
    ctx.fillStyle = st.lights[1]; ctx.fill(outline);
    ctx.fillStyle = 'rgba(' + p + ',.22)'; ctx.fill(skin, 'evenodd');
    ctx.strokeStyle = st.lights[2]; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke(outline);
  }
  // the particles as four still pictures, drawn once: dust and lights, each as the near ones and the far ones
  // (they turn opposite ways). [picture, radians a second]
  function shells() {
    var px = st.px, c = st.rgb, p = st.pale, count = Math.round((.5 + st.energy / 200) * MANY), sp = st.sprites, D = 48;
    // With dancers, combine the dust and lights of each depth into a single layer.
    var layers = st.album ? [[null, 1], [null, -1]] : [[1, 1], [1, -1], [0, 1], [0, -1]];
    return layers.map(function (g) {
      var cv = document.createElement('canvas'), ctx = cv.getContext('2d'), turn = 0, n = 0, i, q, x, y, z, far;
      cv.addEventListener('contextrestored', recoverBlob);
      cv.width = cv.height = px;
      ctx.setTransform(px / S, 0, 0, px / S, px / 2, px / 2);
      for (var kind = 0; kind < 5; kind++) {
        if (g[0] !== null && (kind > 1) !== !!g[0]) continue;
        if (kind > 1) ctx.beginPath();
        for (i = 0; i < count; i++) {
          q = PARTS[i];
          if (q[2] !== kind || (q[5] > 0) !== (g[1] > 0)) continue;
          far = R * Math.min(.93, q[1]); x = far * Math.cos(q[0]); y = far * Math.sin(q[0]); z = q[3];   // (.93: inside the membrane wherever it bends in)
          turn += q[5]; n++;
          if (kind > 1) { ctx.moveTo(x + z, y); ctx.arc(x, y, z, 0, 6.2832); continue; }
          if (kind === 1) { ctx.globalAlpha = q[4] * .5; ctx.drawImage(sp, 0, 0, D, D, x - z * 3.2, y - z * 3.2, z * 6.4, z * 6.4); }   // a near one's own glow
          ctx.globalAlpha = q[4];
          ctx.drawImage(sp, (kind + 1) * D, 0, D, D, x - z, y - z, z * 2, z * 2);
        }
        if (kind > 1) { ctx.globalAlpha = 1; ctx.fillStyle = kind === 4 ? 'rgba(' + p + ',.95)' : kind === 3 ? 'rgba(' + p + ',.72)' : 'rgba(' + c + ',.6)'; ctx.fill(); }   // (stronger, and the middle strength in the pale tone: at .38 and .7 of an orange it read as brown and faint on the work PC's monitor, the user)
      }
      return [cv, n ? turn / n : 0];
    });
  }
  // The blob can be asleep when the GPU returns. Repaint even when
  // motion is disabled, without adding a new animation subscription.
  var repairFrame = 0;
  function recoverBlob() {
    if (repairFrame || !st.cv) return;
    repairFrame = requestAnimationFrame(function () {
      repairFrame = 0;
      st.lights = st.shells = null; st.ticks = 0;
      st.sprites = sprites(st.rgb, st.pale);
      if (st.cv && st.cv.isConnected) draw();
    });
  }
  function draw() {
    var ctx = st.ctx, px = st.px;
    if (!ctx) return;
    if (!st.shells) st.shells = shells();
    if (st.ticks++ % 4 === 0) membrane();   // its shape moves slowly: every fourth frame is enough (under a third of a pixel a step)
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, px, px);
    ctx.drawImage(st.memb, 0, 0);
    for (var i = 0; i < st.shells.length; i++) {
      var turn = st.shells[i][1] * st.t, cos = Math.cos(turn) * px / S, sin = Math.sin(turn) * px / S;
      ctx.setTransform(cos, sin, -sin, cos, px / 2, px / 2);
      ctx.drawImage(st.shells[i][0], -S / 2, -S / 2, S, S);
    }
  }
  function tick(now) {
    if (!st.cv || !st.cv.isConnected) { st.cv = null; listen(); return; }
    if (now - st.used > REST) { st.resting = true; listen(); return; }   // nobody at the computer: it stands still until someone is
    var dt = Math.min(.3, (now - st.at) / 1000);
    st.at = now;
    if (document.querySelector(':modal')) return;
    st.t += dt * (.7 + st.energy / 170);
    draw();
  }
  function listen() {
    var M = window.MinkaMotion, want = !!st.cv && st.seen && !st.resting && document.documentElement.dataset.motion !== 'reduced' && !!(M && M.onSlowTick);
    if (want && !st.off) { st.at = performance.now(); st.off = M.onSlowTick(tick); }
    else if (!want && st.off) { st.off(); st.off = null; }
  }
  function used(e) { st.used = e.timeStamp; if (st.resting) { st.resting = false; listen(); } }
  ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach(function (type) { window.addEventListener(type, used, { passive: true, capture: true }); });
  // Only the dancing backdrop borrows colour from the artwork. Keep the team's real value
  // separately so a mood update mid-song is reflected immediately when playback stops.
  function setAlbum(cv, rgb) {
    if (!cv || cv !== st.cv || !st.base) return;
    var parts = rgb ? rgb.split(',').map(Number) : [];
    var album = parts.length === 3 && parts.every(function (n) { return n >= 0 && n <= 255; })
      ? '#' + parts.map(function (v) { return Math.round(44 + v * .78).toString(16); }).join('') : '';
    if (st.album === album) return;
    st.album = album;
    sync(cv, { color: st.base, energy: st.energy, dpr: st.px / S });
  }
  function sync(cv, o) {
    var px = Math.round(S * (o.dpr || window.devicePixelRatio || 1)), energy = Math.max(0, Math.min(100, +o.energy || 0));
    if (st.cv !== cv) st.album = '';
    st.base = o.color;
    var color = st.album || st.base;
    if (st.cv !== cv || cv.width !== px) {
      st.cv = cv; cv.width = cv.height = px; st.px = px; st.ctx = cv.getContext('2d'); st.seen = true; st.shells = null; st.ticks = 0;
      st.memb = st.memb || document.createElement('canvas'); st.memb.width = st.memb.height = px;
      cv.addEventListener('contextrestored', recoverBlob);
      st.memb.addEventListener('contextrestored', recoverBlob);
      if (st.io) st.io.disconnect();
      if (typeof IntersectionObserver === 'function') {
        st.io = new IntersectionObserver(function (entries) { st.seen = entries[entries.length - 1].isIntersecting; listen(); });
        st.io.observe(cv);
      }
    }
    if (st.color !== color) {
      st.color = color;
      var v = [1, 3, 5].map(function (n) { return parseInt(color.slice(n, n + 2), 16); });
      st.rgb = v.join(); st.pale = v.map(function (x) { return Math.round(x + (255 - x) * .42); }).join();
      st.sprites = sprites(st.rgb, st.pale); st.lights = null;
    }
    var key = color + energy + (st.album ? ':music' : '');
    if (st.drawn !== key) { st.drawn = key; st.shells = null; st.ticks = 0; }
    st.energy = energy;
    // A data refresh can repeat before the next animation tick. Only a
    // changed value, canvas, resolution or restored context needs a redraw.
    // Drawing resolves the canvas's style, so behind the launch screen it waits for the first layout.
    if (!st.shells && document.host && document.documentElement.classList.contains('mk-schedule-booting')) MkFrame.mutate(function () { if (!st.shells) draw(); });
    else if (!st.shells) draw();
    listen();
  }
  window.MkBlob = { sync: sync, setAlbum: setAlbum, state: st };
})();
