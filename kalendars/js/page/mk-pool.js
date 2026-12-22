// Biljards: eight-ball, a journey of forty levels and a daily table in the mood's place (card-layout.js, after Kaķu miegs). Own code and own art, no pictures to load:
// the table is painted once per size into a still canvas, and only the balls, the cue and the effects are drawn over it,
// only while something moves. The balls are real spheres shaded in plain JS at their few pixels, so no GPU is needed.
// One physics (step) runs the shot on screen, the aiming line, the computer's thinking and the judge, so the line never lies.
(function () {
  'use strict';
  var LITE = (navigator.hardwareConcurrency || 8) <= 4, CALM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ── the table, in metres ──
  var L = 1.98, W = 0.99, R = 0.03, DT = 1 / 500, G = 9.81, MU_S = 0.2, MU_R = 0.0105, EB = 0.95, NOSE = Math.asin(0.27);   // the cushion's nose stands 1.27 radii high
  var CC = 0.092, SC = 0.071;   // a corner's cut along each rail, half a side pocket's mouth
  var POCKETS = [[-0.02, -0.02, 0.064], [L / 2, -0.036, 0.06], [L + 0.02, -0.02, 0.064], [-0.02, W + 0.02, 0.064], [L / 2, W + 0.036, 0.06], [L + 0.02, W + 0.02, 0.064]];
  // where a ball is aimed to fall into each pocket
  var MOUTHS = [[0.03, 0.03], [L / 2, 0.004], [L - 0.03, 0.03], [0.03, W - 0.03], [L / 2, W - 0.004], [L - 0.03, W - 0.03]];
  var SEGS = [];
  (function () {
    function seg(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); SEGS.push([ax, ay, dx / l, dy / l, l]); }
    var fx = 0.05 * Math.cos(0.663), fy = 0.05 * Math.sin(0.663), sx = 0.012, sy = 0.048;
    [[0, 1], [W, -1]].forEach(function (e) {
      var y = e[0], o = -e[1];
      seg(CC, y, L / 2 - SC, y); seg(L / 2 + SC, y, L - CC, y);
      seg(CC, y, CC - fx, y + o * fy); seg(L - CC, y, L - CC + fx, y + o * fy);
      seg(L / 2 - SC, y, L / 2 - SC + sx, y + o * sy); seg(L / 2 + SC, y, L / 2 + SC - sx, y + o * sy);
    });
    [[0, -1], [L, 1]].forEach(function (e) {
      var x = e[0], o = e[1];
      seg(x, CC, x, W - CC); seg(x, CC, x + o * fy, CC - fx); seg(x, W - CC, x + o * fy, W - CC + fx);
    });
  })();

  function ball(id, x, y) { return { id: id, x: x, y: y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, on: true, mv: false, fix: id >= 20, rails: 0, bumps: 0, sx: x, sy: y }; }   // 20 and up stand still: springs, from 30 mines
  // what a table may change. kind 8: eight-ball (1-7 full, 9-15 striped, the 8 last; side: whose turn, 0 while open),
  // 9: the lowest number first, 0: any ball; and an icy cloth
  var RULE = { kind: 9, side: 0 };
  function sideOf(id) { return id < 8 ? 1 : 2; }
  function rules(m) { m = m || {}; RULE.kind = m.any ? 0 : m.eight ? 8 : 9; RULE.side = m.side || 0; MU_S = m.ice ? 0.1 : 0.2; MU_R = m.ice ? 0.006 : 0.0105; }
  function world(balls) { return { b: balls.map(function (o) { return ball(o.id, o.x, o.y); }), t: 0, first: 0, rail: false, pots: [], hits: 0, ev: null }; }
  function strike(w, ang, p, sx, sy) {   // power 0..1; the tip's place on the ball: sx right, sy up, in parts of its radius
    var c = w.b[0], v = 0.35 + 7.3 * Math.pow(p, 1.55), dx = Math.cos(ang), dy = Math.sin(ang), k = 2.5 * sy * v / R;
    c.vx = dx * v; c.vy = dy * v; c.wx = -dy * k; c.wy = dx * k; c.wz = -2.5 * sx * v / R; c.mv = true;
  }
  function roll(b) {   // the cloth: sliding until the ball rolls, then rolling to a stop
    var ux = b.vx - R * b.wy, uy = b.vy + R * b.wx, u = Math.hypot(ux, uy), d = MU_S * G * DT;
    if (u > 3.5 * d) {
      ux /= u; uy /= u; b.vx -= d * ux; b.vy -= d * uy;
      b.wx -= 2.5 / R * d * uy; b.wy += 2.5 / R * d * ux;
    } else {
      b.vx -= ux * 2 / 7; b.vy -= uy * 2 / 7;
      var v = Math.hypot(b.vx, b.vy), f = v > 0 ? Math.max(0, 1 - MU_R * G * DT / v) : 0;
      if (v * f < 0.004) { b.vx = b.vy = b.wx = b.wy = 0; if (Math.abs(b.wz) < 1.5) { b.wz = 0; b.mv = false; } }
      else { b.vx *= f; b.vy *= f; b.wy = b.vx / R; b.wx = -b.vy / R; }
    }
    b.wz -= Math.sign(b.wz) * Math.min(Math.abs(b.wz), 11 * DT);
  }
  function clash(w, a, b) {
    var nx = b.x - a.x, ny = b.y - a.y, d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
    var vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (vn <= 0) return;
    if (a.fix || b.fix) {   // off a spring as fast as it came; a mine goes off
      var m = a.fix ? b : a, o = a.fix ? a : b, sg = a.fix ? 1 : -1, kv = 2 * vn * sg; m.vx += kv * nx; m.vy += kv * ny; m.wx *= 0.35; m.wy *= 0.35; m.mv = true; m.bumps++;
      if (w.first) w.rail = true; if (o.id >= 30 && !w.boom) { w.boom = o; if (w.ev) w.ev('boom', 1, o.x, o.y, o); } else if (w.ev) w.ev('bump', vn, o.x, o.y, o); return;
    }
    var j = (1 + EB) / 2 * vn, tx = -ny, ty = nx, s = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty + R * (a.wz + b.wz);
    var f = Math.sign(s) * Math.min((0.01 + 0.108 * Math.exp(-1.088 * Math.abs(s))) * j, Math.abs(s) / 7);   // resin on resin: the slower the rub, the more it throws (Alciatore's measurements)
    a.vx -= j * nx + f * tx; a.vy -= j * ny + f * ty; b.vx += j * nx + f * tx; b.vy += j * ny + f * ty;
    a.wz -= 2.5 / R * f; b.wz -= 2.5 / R * f; a.mv = b.mv = true;
    if (!w.first && (a.id === 0 || b.id === 0)) { w.first = a.id || b.id; w.rail = false; w.meet = a.id ? [b.x, b.y, a.vx, a.vy, b.vx, b.vy] : [a.x, a.y, b.vx, b.vy, a.vx, a.vy]; }   // the white's place, both speeds
    w.hits++; if (w.ev && vn > 0.02) w.ev('hit', vn, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  function cushion(w, b) {
    for (var i = 0; i < SEGS.length; i++) {
      var s = SEGS[i], px = b.x - s[0], py = b.y - s[1], t = Math.max(0, Math.min(s[4], px * s[2] + py * s[3]));
      var nx = px - s[2] * t, ny = py - s[3] * t, d2 = nx * nx + ny * ny; if (d2 >= R * R || d2 === 0) continue;
      var d = Math.sqrt(d2); nx /= d; ny /= d; b.x += nx * (R - d); b.y += ny * (R - d);
      var vn = -(b.vx * nx + b.vy * ny); if (vn <= 0) continue;
      // Han's cushion (2005): it grips the ball above its middle, so follow, draw and side all change on the way out
      var e = Math.max(0.6, 0.9 - 0.035 * vn), tx = ny, ty = -nx, vt = b.vx * tx + b.vy * ty, wn = -(b.wx * nx + b.wy * ny), wt = b.wx * tx + b.wy * ty, sn = Math.sin(NOSE), cs = Math.cos(NOSE);
      var sx = vn * sn + R * wt, sy = -vt - R * b.wz * cs + R * wn * sn, E = (1 + e) * vn * cs, slip = Math.hypot(sx, sy), k = Math.min(2 / 7, 0.2 * E / (slip || 1)), PX = -k * sx * sn - E * cs, PY = k * sy, PZ = k * sx * cs - E * sn;
      vn += PX; vt += PY; wn -= 2.5 / R * PY * sn; wt += 2.5 / R * (PX * sn - PZ * cs); b.wz += 2.5 / R * PY * cs;
      b.vx = -vn * nx + vt * tx; b.vy = -vn * ny + vt * ty; b.wx = -wn * nx + wt * tx; b.wy = -wn * ny + wt * ty; vn = Math.abs(PX) / (1 + e);
      b.rails++; if (w.first) w.rail = true;
      if (w.ev && vn > 0.05) w.ev('rail', vn, b.x - nx * R, b.y - ny * R);
    }
  }
  function step(w) {
    var B = w.b, n = B.length, left = DT, i, j, a, b, guard = 0, going = false;
    var vm = 0; for (i = 0; i < n; i++) if (B[i].on && B[i].mv) { roll(B[i]); vm += B[i].vx * B[i].vx + B[i].vy * B[i].vy; }
    var near = 2 * R + 0.001 + 2.1 * DT * Math.sqrt(vm);   // farther apart than this, no two balls can meet within the step
    while (left > 0) {   // ball meets ball at the exact moment inside the step, one meeting after another
      var best = left, A = null, C = null;
      if (guard++ < 90) for (i = 0; i < n; i++) {
        a = B[i]; if (!a.on) continue;
        for (j = i + 1; j < n; j++) {
          b = B[j]; if (!b.on || !(a.mv || b.mv)) continue;
          var x = b.x - a.x, y = b.y - a.y; if (x > near || x < -near || y > near || y < -near) continue; var vx = b.vx - a.vx, vy = b.vy - a.vy, dv = x * vx + y * vy; if (dv >= 0) continue;
          var c = x * x + y * y - 4 * R * R, vv = vx * vx + vy * vy, t;
          if (c <= 0) t = 0; else { var q = dv * dv - vv * c; if (q < 0) continue; t = (-dv - Math.sqrt(q)) / vv; }
          if (t < best) { best = t; A = a; C = b; }
        }
      }
      for (i = 0; i < n; i++) { a = B[i]; if (a.on && a.mv) { a.x += a.vx * best; a.y += a.vy * best; } }
      if (A) clash(w, A, C);
      left -= best; if (!A) break;
    }
    w.t += DT;
    for (i = 0; i < n; i++) {
      a = B[i]; if (!a.on || !a.mv) continue;
      if (a.x < 0.1 || a.y < 0.1 || a.x > L - 0.1 || a.y > W - 0.1) {
        cushion(w, a);
        for (j = 0; j < 6; j++) {
          var p = POCKETS[j], out = a.x < -0.12 || a.y < -0.12 || a.x > L + 0.12 || a.y > W + 0.12;
          if (Math.hypot(a.x - p[0], a.y - p[1]) < p[2] || out) {
            if (out) j = nearest(a.x, a.y);
            a.on = a.mv = false; w.pots.push({ id: a.id, t: w.t, k: j, rails: a.rails, far: Math.hypot(a.sx - POCKETS[j][0], a.sy - POCKETS[j][1]) });
            if (w.ev) w.ev('pot', Math.hypot(a.vx, a.vy), a.x, a.y, a, j);
            break;
          }
        }
      }
      if (w.co && !a.id) for (j = 0; j < w.co.length; j++) if (!w.got[j] && Math.hypot(a.x - w.co[j][0], a.y - w.co[j][1]) < R + 0.026) { w.got[j] = 1; if (w.ev) w.ev('coin', 1, w.co[j][0], w.co[j][1], a, j); }
      if (a.mv) going = true;
    }
    return going;
  }
  function nearest(x, y) { var k = 0, m = 9; POCKETS.forEach(function (p, i) { var d = Math.hypot(x - p[0], y - p[1]); if (d < m) { m = d; k = i; } }); return k; }
  function run(balls, s, co, got) { var w = world(balls); if (co) { w.co = co; w.got = (got || []).slice(); } strike(w, s.a, s.p, s.sx || 0, s.sy || 0); var n = 0; while (step(w) && ++n < 15000); return w; }
  function low(balls) { var m = 99; balls.forEach(function (b) { if (b.id && b.id < 20 && b.on !== false && b.id < m) m = b.id; }); return m; }
  function legal(balls) {   // the numbers the white may meet first
    var ids = balls.filter(function (b) { return b.id && b.id < 20 && b.on !== false; }).map(function (b) { return b.id; }); if (!ids.length || RULE.kind === 0) return ids;
    if (RULE.kind === 9) return [Math.min.apply(null, ids)];
    var own = ids.filter(function (id) { return id !== 8 && (!RULE.side || sideOf(id) === RULE.side); }); return own.length ? own : [8];
  }
  // the judge: the rules in the few a player meets. foul: '' or why; mine: the pots that keep the turn
  function firstMeet(balls, a, p, sx, sy, path) {   // a shot run to the white's first meeting; path: its corners at the cushions
    var v = world(balls), k = v.b[0], r0 = 0, n = 0; strike(v, a, p, sx, sy);
    while (n++ < 4000 && !v.first && !v.boom && k.on && k.mv && k.rails + k.bumps < 3) { var x = k.x, y = k.y; step(v); if (k.rails + k.bumps !== r0) { r0 = k.rails + k.bumps; if (path) path.push([x, y]); } }
    return v;
  }
  // a faster ball is thrown less off its line than a slow one, by a few degrees. The guide shows one line for every power, so
  // the cue is turned by a hair (under a degree) for the ball to leave along the line that was shown
  function trueAim(balls, a, p, sx, sy, dir, id) {
    var off = function (x) { var v = firstMeet(balls, x, p, sx, sy), m = v.meet; return v.first === id && m ? Math.atan2(dir[0] * m[3] - dir[1] * m[2], dir[0] * m[2] + dir[1] * m[3]) : null; };
    var a0 = a, f0 = off(a0), a1 = a + 1e-4, f1 = off(a1), i, best = a, fb = f0; if (f0 == null || f1 == null) return a;
    for (i = 0; i < 12 && Math.abs(fb) > 1e-4; i++) { if (f1 === f0) break; var a2 = a1 - f1 * (a1 - a0) / (f1 - f0); a2 = Math.max(a - 0.015, Math.min(a + 0.015, a2)); var f2 = off(a2); if (f2 == null) break; a0 = a1; f0 = f1; a1 = a2; f1 = f2; if (Math.abs(f2) < Math.abs(fb)) { fb = f2; best = a2; } }
    return best;
  }
  function judge(before, w, brk) {
    var want = legal(before), eight = RULE.kind === 8, key = eight ? 8 : 9, white = w.pots.some(function (p) { return p.id === 0; }), pots = w.pots.filter(function (p) { return p.id; }), foul = '';
    if (w.boom) foul = 'mine'; else if (white) foul = 'white'; else if (!w.first) foul = 'none'; else if (want.indexOf(w.first) < 0 && !(eight && brk)) foul = 'wrong'; else if (!pots.length && !w.rail && !brk) foul = 'rail';
    var hit = pots.some(function (p) { return p.id === key; }), win = !foul && hit && (!eight || !brk && want[0] === 8);
    var mine = eight ? pots.filter(function (p) { return p.id !== 8 && (!RULE.side || sideOf(p.id) === RULE.side); }) : pots;
    return { foul: foul, want: want[0], first: w.first, pots: pots, mine: mine, key: hit, win: win, lose: eight && hit && !win && !brk };
  }
  // a level's judge. st: {b: the balls, got: the stars taken}; the next state, or the same one when the shot does not count
  function levelShot(l, st, w) {
    var J = judge(st.b, w), foul = /^(mine|white|wrong)$/.test(J.foul) ? J.foul : '', ok = [], back = [], got = (w.got || []).slice();
    if (!foul) J.pots.forEach(function (p) { (l.k != null && p.k !== l.k || l.bank && !p.rails || l.combo && p.id === J.first ? back : ok).push(p); });
    var next = after(w), c = next[0], left = function (list) { return list.some(function (b) { return b.id && b.id < 20 && (!l.combo || b.id === 9); }); };
    back.forEach(function (p) { var o = st.b.filter(function (b) { return b.id === p.id; })[0], f = freeNear(next, o.x, o.y, p.id); next.push({ id: p.id, x: f[0], y: f[1] }); });
    next.sort(function (a, b) { return a.id - b.id; });
    var land = l.land && c && !c.id && Math.hypot(c.x - l.land[0], c.y - l.land[1]) <= l.land[2], coins = !l.co || l.co.every(function (_c, i) { return got[i]; });
    var done = !foul && !left(next) && coins && (!l.land || land);
    if (!done && (foul || l.one)) next = st.b;
    return { foul: foul, want: J.want, first: J.first, ok: ok, back: back, done: done, b: next, got: !done && (foul || l.one) ? st.got : got, coins: coins, land: land };
  }
  function rng(seed) { var a = seed >>> 0 || 1; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function seedOf(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rack(seed) {   // the 1 on the spot, the 9 in the middle, the rest by the seed; hair-thin gaps, so no two breaks are alike
    var r = rng(seed), rest = [2, 3, 4, 5, 6, 7, 8], i, out = [{ id: 0, x: L / 4, y: W / 2 }];
    for (i = 6; i > 0; i--) { var j = (r() * (i + 1)) | 0, t = rest[i]; rest[i] = rest[j]; rest[j] = t; }
    var ids = [1, rest[0], rest[1], rest[2], 9, rest[3], rest[4], rest[5], rest[6]], k = 0;
    [1, 2, 3, 2, 1].forEach(function (n, row) {
      for (var q = 0; q < n; q++) out.push({ id: ids[k++], x: L * 0.735 + row * (R * 1.7321 + 0.0002) + r() * 0.00012, y: W / 2 + (q - (n - 1) / 2) * (2 * R + 0.0002) + (r() - 0.5) * 0.00012 });
    });
    return out;
  }
  function rack8(seed) {   // the 8 in the middle, a full and a striped ball in the back corners, the rest by the seed
    var r = rng(seed), out = [{ id: 0, x: L / 4, y: W / 2 }], mix = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = (r() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    var A = mix([1, 2, 3, 4, 5, 6, 7]), B = mix([9, 10, 11, 12, 13, 14, 15]), c = r() < 0.5, c1 = (c ? A : B).pop(), c2 = (c ? B : A).pop(), rest = mix(A.concat(B)), n = 0;
    for (var row = 0; row < 5; row++) for (var q = 0; q <= row; q++, n++) out.push({ id: n === 4 ? 8 : n === 10 ? c1 : n === 14 ? c2 : rest.pop(), x: L * 0.72 + row * (R * 1.7321 + 0.0002) + r() * 0.00012, y: W / 2 + (q - row / 2) * (2 * R + 0.0002) + (r() - 0.5) * 0.00012 });
    return out;
  }
  function free(balls, x, y, skip) { return x >= R && y >= R && x <= L - R && y <= W - R && balls.every(function (b) { return b.id === skip || Math.hypot(b.x - x, b.y - y) > 2 * R + 0.0005; }); }
  function freeNear(balls, x, y, skip, maxX) {
    if (free(balls, x, y, skip)) return [x, y];
    for (var r = 0.01; r < 1.5; r += 0.01) for (var i = 0; i < 24; i++) { var px = x + Math.cos(i * 0.2618) * r, py = y + Math.sin(i * 0.2618) * r; if (px <= (maxX || L) && free(balls, px, py, skip)) return [px, py]; }
    return [x, y];
  }
  function clear(balls, ax, ay, bx, by, skip, gap) {   // nothing within `gap` of the way from a to b
    var dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1e-9; dx /= l; dy /= l;
    return balls.every(function (b) {
      if (skip.indexOf(b.id) >= 0) return true;
      var t = (b.x - ax) * dx + (b.y - ay) * dy; if (t <= 0 || t >= l + R) return true;
      return Math.abs((b.x - ax) * dy - (b.y - ay) * dx) > gap;
    });
  }
  // every way of sending ball `id` from the white straight into a pocket: {a, k, cut, ease}
  function shots(balls, id) {
    var c = balls[0], t = balls.filter(function (b) { return b.id === id; })[0], out = []; if (!t) return out;
    MOUTHS.forEach(function (m, k) {
      var dx = m[0] - t.x, dy = m[1] - t.y, d = Math.hypot(dx, dy) || 1e-9; dx /= d; dy /= d;
      if ((k === 1 || k === 4) && Math.abs(dy) < 0.5 && d > 0.09) return;   // too flat for a side pocket
      var gx = t.x - dx * 2 * R, gy = t.y - dy * 2 * R, ax = gx - c.x, ay = gy - c.y, l = Math.hypot(ax, ay) || 1e-9, cos = (ax * dx + ay * dy) / l;
      if (cos < 0.2 || gx < R * 0.9 || gy < R * 0.9 || gx > L - R * 0.9 || gy > W - R * 0.9) return;
      if (!clear(balls, c.x, c.y, gx, gy, [0, id], 2 * R) || !clear(balls, t.x, t.y, m[0], m[1], [0, id], 2 * R)) return;
      out.push({ a: Math.atan2(ay, ax), k: k, cos: cos, dist: l, far: d, ease: cos * cos / (0.25 + l * 0.45 + d * 0.8) });
    });
    return out.sort(function (x, y) { return y.ease - x.ease; });
  }
  // aim: how far the hand strays (radians), twice as far on the black one; pw: the same for the power; pos: how much the next shot counts;
  // guide: how long the lines are against them. Measured against a player who pots every second ball
  var CPU = [{ name: 'Iesācējs', c: ['#FFE873', '#F09A1A'], cue: 1, aim: 0.028, pw: 0.14, pos: 0, win: 200, guide: 1 }, { name: 'Dr. Zalupa', c: ['#D59CFF', '#5A1FB0'], cue: 16, aim: 0.013, pw: 0.07, pos: 0.6, win: 1500, guide: 0.25, boss: 1 }, { name: 'Meistars', c: ['#7FF0FF', '#0F7FB8'], cue: 10, aim: 0.02, pw: 0.1, pos: 0.4, win: 600, guide: 0.6 },
    { name: 'Pele Pīka', c: ['#FFC4DC', '#E0508E'], cue: 12, aim: 0.03, pw: 0.15, pos: 0, win: 300, guide: 1 }, { name: 'Pingvīns Pūka', c: ['#A8E4FF', '#2C74D8'], cue: 8, aim: 0.024, pw: 0.12, pos: 0, win: 400, guide: 0.8 }, { name: 'Klauns Bims', c: ['#FF9C7A', '#D0202E'], cue: 13, aim: 0.021, pw: 0.1, pos: 0.4, win: 600, guide: 0.7 },
    { name: 'Pūce Nakts', c: ['#9AA4FF', '#2C2A8E'], cue: 14, aim: 0.018, pw: 0.09, pos: 0.5, win: 800, guide: 0.6 }, { name: 'Zelta pūķis', c: ['#A8F07A', '#1C8A3A'], cue: 11, aim: 0.0145, pw: 0.08, pos: 0.6, win: 1200, guide: 0.4 }, { name: 'Klubnieks', c: ['#FF8AE8', '#5B12B8'], cue: 15, aim: 0.0165, pw: 0.08, pos: 0.5, win: 1000, guide: 0.4, boss: 1 }];
  var BOSS = 1, CLUB = 8, OPPS = [0, 2, CLUB, BOSS];   // the last opponent of the journey and of every tournament; the one before him; the lobby's four, the easiest first
  function after(w) { return w.b.filter(function (b) { return b.on; }).map(function (b) { return { id: b.id, x: b.x, y: b.y }; }); }
  function chances(balls) { var o = []; legal(balls).forEach(function (id) { shots(balls, id).forEach(function (s) { s.id = id; o.push(s); }); }); return o.sort(function (x, y) { return y.ease - x.ease; }); }   // every pot on the table, the easiest first
  function worth(balls, w, pos) {
    var J = judge(balls, w), n; if (J.win) return 1000; if (J.lose) return -2000; if (J.foul) return -400;
    var next = after(w), s = chances(next)[0]; n = s ? s.ease : 0;
    return J.mine.length ? 200 + 60 * n * pos : -90 * n;   // a miss: better the less it leaves
  }
  // the computer's thinking, in small pieces (a generator: each yield is a place to stop for this frame)
  function* think(balls, lv, hand, tips) {   // tips: advice for a person, so a shot that forgives an unsteady hand
    var o = CPU[lv], sigma = tips ? 0.003 : o.aim, pos = tips ? 1 : o.pos, top = null, ids = legal(balls), i, j, k, set = balls, places = [null], cand = [];
    // advice counts no lucky early nine
    var gain = function (at, s) { var v = worth(at, run(at, s), pos); return tips && v > 260 ? 260 : v; };
    if (hand) {   // the white in hand: behind a ball, in line with an open pocket, the nearest first
      var P = []; ids.forEach(function (id) {
        var t = balls.filter(function (b) { return b.id === id; })[0];
        MOUTHS.forEach(function (m) {
          var d = Math.hypot(m[0] - t.x, m[1] - t.y) || 1; if (!clear(balls, t.x, t.y, m[0], m[1], [0, id], 2 * R)) return;
          [0.24, 0.42].forEach(function (q) { var x = t.x - (m[0] - t.x) / d * q, y = t.y - (m[1] - t.y) / d * q; if (free(balls, x, y, 0)) P.push([x, y, d + q]); });
        });
      });
      places = places.concat(P.sort(function (a, b) { return a[2] - b[2]; }).slice(0, 10));
    }
    for (i = 0; i < places.length; i++) {
      if (places[i]) set = balls.map(function (b) { return b.id ? b : { id: 0, x: places[i][0], y: places[i][1] }; }); else set = balls;
      var S = chances(set).slice(0, places[i] || tips || !o.pos ? 2 : 5);
      for (j = 0; j < S.length; j++) {
        var need = Math.min(0.75, 0.2 + 0.16 * (S[j].dist + S[j].far) / Math.max(0.35, S[j].cos)), ps = tips ? [need, need * 1.35, need * 1.8] : [need * 1.15], ss = tips ? [0, 0.35, -0.35] : o.boss ? [0, 0.35, -0.35] : o.pos ? [0, -0.3] : [0];
        for (k = 0; k < ps.length * ss.length; k++) {
          var s = { a: S[j].a, p: Math.min(1, ps[k % ps.length]), sx: 0, sy: ss[(k / ps.length) | 0], at: places[i], set: set };
          s.e = 100 * Math.min(1, S[j].ease); s.v = gain(set, s) + s.e; cand.push(s); yield 0;
        }
      }
    }
    // the few best again with this player's own shake of the hand
    cand.sort(function (a, b) { return b.v - a.v; });
    for (i = 0; i < Math.min(tips ? 9 : 4, cand.length); i++) {
      var v = cand[i].v - 90 * cand[i].p;
      for (j = -1; j < 2; j += 2) { v += gain(cand[i].set, { a: cand[i].a + j * Math.max(sigma, 0.0025), p: cand[i].p, sy: cand[i].sy }) + cand[i].e; yield 0; }
      v /= 3; if (!top || v > top.v) top = Object.assign({}, cand[i], { v: v });
    }
    if (top && top.v > 40) return top;
    // no clear pot: look round for a legal touch, off the cushions too, that leaves little
    var N = tips ? 110 : o.pos ? 70 : 40, c = balls[0], tb = balls.filter(function (b) { return ids.indexOf(b.id) >= 0; }).sort(function (a, b) { return Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y); })[0], to = Math.atan2(tb.y - c.y, tb.x - c.x);
    for (i = 0; i < N; i++) {
      var near = i < 14, q = { a: near ? to + (i - 6.5) * 0.02 : i * 6.2832 / N, p: near ? 0.25 + (i % 3) * 0.12 : 0.42 + (i % 2) * 0.16, sx: 0, sy: 0, at: null, set: balls };
      q.v = worth(balls, run(balls, q), 1); if (!top || q.v > top.v) top = q; yield 0;
    }
    return top;
  }
  // ── the journey: five worlds of eight levels (scripts/calendar/pool-levels.mjs finds the tables and proves each can be done) ──
  var WORLDS = [{ t: 'Klubs', d: 'Iesildies: taisni sitieni, maki un pirmās viltības' }, { t: 'Ledus', d: 'Bumbas slīd tālāk un ilgāk. Sit maigāk', ice: 1 }, { t: 'Pinbols', d: 'Atsperes atsit bumbas prom. Izmanto tās' }, { t: 'Nakts', d: 'Gaisma ir tikai tur, kur mērķē', dark: 1 }, { t: 'Zelts', d: 'Mīnas neaiztiec! Beigās gaida Dr. Zalupa' }];
  function goal(l) {   // what a level asks, in one sentence
    var n = (l.b || []).map(function (b) { return b[0]; }).filter(function (id) { return id && id < 20; }), t;
    if (l.boss) return 'Uzvar 8 bumbu spēlē';
    if (l.sec) t = 'Iesit, cik vari, ' + l.sec + ' sekundēs';
    else if (l.combo) t = 'Ar ' + n[0] + ' iesit 9' + (l.co ? ' un ar balto paņem zvaigzni' : '');
    else if (l.bank) t = 'Iesit ' + n[0] + ' no malas'; else if (l.land) t = 'Iesit ' + n[0] + ' un apstādini balto aplī'; else if (l.k != null) t = 'Iesit ' + n[0] + ' izgaismotajā makā';
    else if (l.one) t = 'Iesit abas ar vienu sitienu'; else if (!n.length) t = 'Ar balto savāc visas zvaigznes'; else if (l.co) t = 'Iesit ' + n[0] + ' un ar balto savāc zvaigznes';
    else t = n.length === 1 ? 'Iesit bumbu' : l.any ? 'Iesit abas bumbas' : 'Iesit pēc kārtas: ' + n.join(', ');
    return t + ((l.b || []).some(function (b) { return b[0] >= 30; }) ? '. Mīnas neaiztiec!' : '');
  }
  // the shared table of each weekday, Sunday first
  var DAYS = [{ t: 'Ledus pinbols', d: 'Slidens galds un divas atsperes. 8 pēdējā', ice: 1, bump: 1, th: 1 }, { t: 'Klasika', d: 'Notīri galdu, 8 pēdējā', th: 0 }, { t: 'Zvaigžņu diena', d: 'Baltā savāc zvaigznes: +100 par katru', co: 1, th: 4 }, { t: 'Ledus', d: 'Bumbas slīd tālāk. 8 pēdējā', ice: 1, th: 1 }, { t: 'Pinbols', d: 'Divas atsperes galda vidū. 8 pēdējā', bump: 1, th: 2 }, { t: 'Nakts galds', d: 'Gaisma tikai tur, kur mērķē. 8 pēdējā', dark: 1, th: 3 }, { t: 'Zelta maks', d: 'Izgaismotajā makā punkti dubultā', gold: 1, th: 4 }];
  var LEVELS = [
    {n:'Iesildīšanās',w:0,any:1,par:1,b:[[0,0.783,0.222],[3,1.036,0.817]],sol:[[1.1068,0.35,0]],max:5},
    {n:'Divas',w:0,any:1,par:2,b:[[0,0.49,0.35],[2,1.038,0.479],[5,0.191,0.251]],sol:[[-2.9523,0.35,0],[-1.5619,0.35,0]],max:6},
    {n:'Pēc kārtas',w:0,par:3,b:[[0,0.664,0.619],[1,0.501,0.217],[2,1.436,0.805],[3,0.923,0.421]],sol:[[-1.8459,0.35,0],[0.1172,0.35,-0.35],[-2.7118,0.35,0]],max:7},
    {n:'Īstais maks',w:0,k:1,one:1,par:1,b:[[0,1.034,0.724],[4,0.864,0.229]],sol:[[-1.9987,0.35,0]],max:6},
    {n:'Zvaigžņu ceļš',w:0,any:1,par:2,co:[[0.917,0.255],[0.344,0.275]],b:[[0,0.958,0.468],[6,0.24,0.584]],sol:[[-3.0986,0.6,0],[2.4414,0.35,0]],max:6},
    {n:'Kombinācija',w:0,one:1,combo:1,par:1,b:[[0,0.7,0.749],[1,0.676,0.586],[9,0.742,0.365]],sol:[[-1.9203,0.35,0]],max:6},
    {n:'Zibens',w:0,any:1,sec:60,stars:[2,4,7],b:[[0,0.689,0.417],[1,0.605,0.7],[2,0.193,0.683],[3,0.401,0.689],[4,1.506,0.289],[5,0.381,0.237],[6,1.012,0.608]]},
    {n:'Pele Pīka',w:0,boss:3},
    {n:'Slīd!',w:1,any:1,par:2,b:[[0,0.974,0.431],[2,0.867,0.702],[7,1.763,0.692]],sol:[[2.1156,0.35,0],[1.7058,0.35,0.35]],max:6},
    {n:'Nolaišanās',w:1,one:1,par:1,land:[0.831,0.73,0.16],b:[[0,0.404,0.222],[5,1.052,0.233]],sol:[[0.0429,0.35,-0.35]],max:6},
    {n:'Sniegpārslas',w:1,any:1,par:2,co:[[1.673,0.747],[1.151,0.272],[0.855,0.578]],b:[[0,0.914,0.312],[2,1.337,0.491]],sol:[[2.2214,0.6,0],[0.6607,0.6,0]],max:6},
    {n:'No malas',w:1,one:1,bank:1,par:1,b:[[0,0.951,0.757],[3,0.597,0.722]],sol:[[-3.096,0.55,0]],max:6},
    {n:'Četras pēc kārtas',w:1,par:4,b:[[0,0.498,0.498],[1,0.691,0.432],[2,0.185,0.374],[3,1.746,0.649],[4,1.199,0.62]],sol:[[-0.338,0.35,-0.35],[-1.5713,0.35,0],[0.6606,0.35,0],[2.9275,0.35,0]],max:8},
    {n:'Ledus zibens',w:1,any:1,sec:60,stars:[3,5,8],b:[[0,0.742,0.444],[1,0.728,0.659],[2,0.99,0.556],[3,0.216,0.265],[4,0.339,0.56],[5,1.063,0.161],[6,1.273,0.24]]},
    {n:'Divas ar vienu',w:1,any:1,one:1,par:1,b:[[0,1.046,0.476],[2,0.446,0.531],[5,0.52,0.335]],sol:[[-2.9126,0.8,0]],max:6},
    {n:'Pingvīns Pūka',w:1,boss:4},
    {n:'Atsperes',w:2,any:1,par:2,b:[[0,0.425,0.257],[1,1.622,0.826],[6,1.704,0.284],[20,1.31,0.28],[21,0.7,0.68],[22,0.916,0.315]],sol:[[0.4464,0.35,-0.35],[-1.7785,0.35,0.35]],max:6},
    {n:'Tikai zvaigznes',w:2,any:1,par:2,co:[[0.395,0.143],[1.322,0.447],[0.165,0.631],[1.798,0.365]],b:[[0,0.929,0.311],[20,1.448,0.673],[21,1.154,0.338],[22,0.877,0.552],[23,0.529,0.425]],sol:[[-2.5786,0.6,0],[0.8814,0.6,0]],max:6},
    {n:'Caur mežu',w:2,one:1,combo:1,par:1,b:[[0,0.391,0.258],[2,0.504,0.612],[9,0.293,0.758],[20,0.707,0.481],[21,1.057,0.507],[22,1.531,0.572]],sol:[[1.3598,0.55,0]],max:6},
    {n:'Slaloms',w:2,par:3,b:[[0,0.87,0.28],[1,0.674,0.45],[2,0.558,0.168],[3,1.263,0.604],[20,1.082,0.26],[21,0.709,0.647],[22,1.344,0.412],[23,1.577,0.541]],sol:[[2.4137,0.35,-0.35],[-2.9559,0.35,0.35],[0.4503,0.35,-0.35]],max:7},
    {n:'Vidējais maks',w:2,k:4,one:1,par:1,b:[[0,0.92,0.697],[7,0.844,0.435],[20,1.485,0.482],[21,0.608,0.651],[22,1.083,0.537]],sol:[[-1.9676,0.55,0]],max:6},
    {n:'Pinbola zibens',w:2,any:1,sec:60,stars:[3,5,8],b:[[0,0.395,0.386],[1,0.225,0.621],[2,1.81,0.297],[3,1.445,0.352],[4,0.196,0.358],[5,1.269,0.623],[6,1.106,0.493],[20,0.532,0.72],[21,0.743,0.462],[22,1.155,0.267]]},
    {n:'Dubultais',w:2,any:1,one:1,par:1,b:[[0,0.715,0.673],[3,0.214,0.624],[6,0.564,0.636],[20,0.727,0.431],[21,0.385,0.457]],sol:[[-2.7907,0.8,0]],max:6},
    {n:'Klauns Bims',w:2,boss:5},
    {n:'Lukturītis',w:3,any:1,par:2,b:[[0,0.465,0.513],[1,1.066,0.804],[5,0.818,0.625]],sol:[[0.311,0.35,0],[2.8915,0.35,0]],max:6},
    {n:'Tumšā kombinācija',w:3,one:1,combo:1,par:1,b:[[0,0.591,0.454],[3,0.756,0.625],[9,1.034,0.693]],sol:[[0.981,0.55,0]],max:6},
    {n:'Zvaigžņu nakts',w:3,any:1,par:3,co:[[1.51,0.568],[1.304,0.591],[1.329,0.142],[0.373,0.715]],b:[[0,1.09,0.345],[4,1.245,0.815]],sol:[[-0.6386,0.35,0],[-2.9786,0.35,0],[2.4684,0.35,0]],max:7},
    {n:'Naktsmaiņa',w:3,par:4,b:[[0,1.025,0.6],[1,1.557,0.34],[2,1.253,0.24],[3,0.196,0.391],[4,0.442,0.461]],sol:[[-0.4308,0.35,0],[-2.9558,0.35,0],[-1.8939,0.35,0.35],[0.375,0.6,0]],max:8},
    {n:'Aklā mala',w:3,one:1,bank:1,par:1,b:[[0,0.788,0.296],[6,0.432,0.635]],sol:[[2.3904,0.8,0]],max:6},
    {n:'Nakts zibens',w:3,any:1,sec:75,stars:[3,6,9],b:[[0,0.739,0.699],[1,0.633,0.307],[2,1.375,0.786],[3,1.052,0.503],[4,0.397,0.48],[5,1.688,0.608],[6,0.208,0.627]]},
    {n:'Klusa nolaišanās',w:3,one:1,par:1,land:[0.662,0.307,0.14],b:[[0,0.339,0.265],[8,0.261,0.524]],sol:[[1.783,0.35,0.35]],max:6},
    {n:'Pūce Nakts',w:3,boss:6},
    {n:'Mīnu lauks',w:4,any:1,par:2,b:[[0,0.802,0.447],[1,1.496,0.449],[2,0.943,0.185],[30,0.423,0.731],[31,0.47,0.229],[32,0.837,0.723]],sol:[[-1.0176,0.35,-0.35],[-0.3803,0.35,0.35]],max:6},
    {n:'Dārgumi',w:4,any:1,par:2,co:[[0.792,0.82],[1.116,0.506],[1.359,0.239]],b:[[0,1.075,0.313],[5,0.513,0.235],[30,1.556,0.745],[31,1.559,0.471],[32,0.93,0.543]],sol:[[0.8614,0.6,0],[-1.229,0.6,0]],max:6},
    {n:'Pa malu garām',w:4,one:1,bank:1,par:1,b:[[0,1.018,0.529],[3,1.128,0.336],[30,0.632,0.231],[31,0.79,0.636]],sol:[[-1.1083,0.55,0]],max:6},
    {n:'Piecas pēc kārtas',w:4,par:5,b:[[0,0.333,0.354],[1,0.221,0.524],[2,0.623,0.706],[3,1.158,0.314],[4,1.662,0.488],[5,0.553,0.361],[30,1.375,0.46],[31,0.809,0.622]],sol:[[2.2234,0.35,0],[0.3661,0.35,-0.35],[-0.5046,0.35,0],[1.3418,0.35,0],[-2.6278,0.6,0]],max:9},
    {n:'Sprādziena mala',w:4,any:1,one:1,par:1,b:[[0,0.498,0.487],[2,0.697,0.542],[7,0.927,0.678],[30,1.162,0.296],[31,1.513,0.343]],sol:[[0.1159,0.35,0]],max:6},
    {n:'Zelta zibens',w:4,any:1,sec:60,stars:[4,7,10],b:[[0,0.336,0.454],[1,0.201,0.259],[2,1.51,0.505],[3,0.846,0.825],[4,1.165,0.662],[5,0.858,0.553],[6,0.865,0.213],[20,0.565,0.382],[21,1.591,0.733]]},
    {n:'Meistarstiķis',w:4,one:1,combo:1,par:1,co:[[1.682,0.301]],b:[[0,0.558,0.709],[4,0.481,0.641],[9,0.93,0.463],[30,0.951,0.249],[31,1.382,0.689]],sol:[[-2.4844,0.8,-0.35]],max:6},
    {n:'Dr. Zalupa',w:4,boss:1}
  ];
  function gauss() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 0.87; }

  // ── the art: balls ──
  var RGB = [[250, 246, 236], [250, 188, 14], [24, 82, 196], [220, 36, 42], [104, 46, 156], [244, 112, 22], [12, 134, 72], [138, 28, 40], [26, 27, 32], [250, 188, 14]];
  var MASK = {}, LUT = {};
  function mask(n) {   // a number as 64×64 darkness
    if (MASK[n]) return MASK[n];
    var c = document.createElement('canvas'); c.width = c.height = 64; var q = c.getContext('2d', { willReadFrequently: true });
    q.font = '800 ' + (n > 9 ? 40 : 50) + 'px Inter, Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(n, 32, 35);
    if (n === 9 || n === 6) q.fillRect(19, 54, 26, 5);
    var d = q.getImageData(0, 0, 64, 64).data, m = new Float32Array(4096); for (var i = 0; i < 4096; i++) m[i] = d[i * 4 + 3] / 255; return (MASK[n] = m);
  }
  function lut(D) {   // the part of a ball's look that never turns with it: the normals, the light, the edge
    if (LUT[D]) return LUT[D];
    var a = [], h = D / 2;
    for (var y = 0; y < D; y++) for (var x = 0; x < D; x++) {
      var nx = (x + 0.5 - h) / (h - 0.5), ny = (y + 0.5 - h) / (h - 0.5), r = Math.hypot(nx, ny), al = Math.max(0, Math.min(1, (1 - r) * (h - 0.5) + 0.5)); if (!al) continue;
      if (r > 0.999) { nx *= 0.999 / r; ny *= 0.999 / r; r = 0.999; }
      var nz = Math.sqrt(1 - r * r); a.push((y * D + x) * 4, nx, ny, nz, 0.36 + 0.7 * Math.pow(nz, 0.75), Math.pow(1 - nz, 3), al * 255);
    }
    return (LUT[D] = { v: new Float32Array(a), img: new ImageData(D, D) });
  }
  function paintBall(cv, id, M, D, at) {   // at: the place on a sheet of many balls
      // every edge on the ball is smoothed over one pixel, so it does not crawl as it rolls
    var T = lut(D), v = T.v, d = T.img.data, stripe = id > 8, col = RGB[stripe ? id - 8 : id], ivory = RGB[0], mk = id ? mask(id) : null, SP = 0.5, cs = Math.sqrt(1 - SP * SP), e = D / 2.2, dot = Math.cos(0.2), red = [150, 166, 190];
    for (var i = 0; i < v.length; i += 7) {
      var nx = v[i + 1], ny = v[i + 2], nz = v[i + 3], bx = nx * M[0] + ny * M[1] + nz * M[2], by = nx * M[3] + ny * M[4] + nz * M[5], bz = nx * M[6] + ny * M[7] + nz * M[8], ax = Math.abs(bx), ay = Math.abs(by), az = Math.abs(bz);
      var c0 = col[0], c1 = col[1], c2 = col[2], k, t, ink = 0;
      if (!id) { t = ((ax > ay ? ax > az ? ax : az : ay > az ? ay : az) - dot) * e * 3.6 + 0.5; if (t > 0) { if (t > 1) t = 1; c0 += (red[0] - c0) * t; c1 += (red[1] - c1) * t; c2 += (red[2] - c2) * t; } }   // the white's six pale dots show its spin
      else {
        t = 0; if (stripe) t = (ay - 0.58) * e * 1.25 + 0.5; k = (az - cs) * e * 1.8 + 0.5; if (k > t) t = k;
        if (t > 0) { if (t > 1) t = 1; c0 += (ivory[0] - c0) * t; c1 += (ivory[1] - c1) * t; c2 += (ivory[2] - c2) * t; }
        if (k > 0) { var u = ((bz > 0 ? bx : -bx) / SP * 0.74 + 0.5) * 64 - 0.5, w = (by / SP * 0.74 + 0.5) * 64 - 0.5; if (u > 0 && w > 0 && u < 63 && w < 63) { var x0 = u | 0, y0 = w | 0, fu = u - x0, fw = w - y0, o = y0 * 64 + x0; ink = ((mk[o] * (1 - fu) + mk[o + 1] * fu) * (1 - fw) + (mk[o + 64] * (1 - fu) + mk[o + 65] * fu) * fw) * 0.92; } }
      }
      var sh = v[i + 4] * (1 - ink), rim = v[i + 5]; k = v[i];
      d[k] = c0 * sh + 26 * rim; d[k + 1] = c1 * sh + 92 * rim; d[k + 2] = c2 * sh + 84 * rim; d[k + 3] = v[i + 6];
    }
    if (at == null && cv.width !== D) cv.width = cv.height = D;
    cv.getContext('2d').putImageData(T.img, at || 0, 0);
  }
  function turn(M, wx, wy, wz, dt) {   // the ball's own axes turned by its spin
    var w = Math.hypot(wx, wy, wz), th = w * dt; if (th < 1e-5) return false;
    var x = wx / w, y = wy / w, z = wz / w, c = Math.cos(th), s = Math.sin(th);
    for (var i = 0; i < 9; i += 3) {
      var a = M[i], b = M[i + 1], e = M[i + 2], d = (x * a + y * b + z * e) * (1 - c);
      var p = a * c + (y * e - z * b) * s + x * d, q = b * c + (z * a - x * e) * s + y * d, r = e * c + (x * b - y * a) * s + z * d, l = Math.hypot(p, q, r);
      M[i] = p / l; M[i + 1] = q / l; M[i + 2] = r / l;
    }
    return true;
  }
  function axes(id) { var M = [1, 0, 0, 0, 1, 0, 0, 0, 1], r = rng(id * 77 + 5); turn(M, r() - 0.5, r() - 0.5, (r() - 0.5) * 0.5, 0.9); return M; }
  function blob(size, stops) {
    var c = document.createElement('canvas'); c.width = c.height = size; var q = c.getContext('2d'), h = size / 2, g = q.createRadialGradient(h, h, 0, h, h, h);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); q.fillStyle = g; q.fillRect(0, 0, size, size); return c;
  }
  // ── the tables: five of them, one for each world of the journey ──
  // room: the wall behind; lac: the rails' lacquer, light to dark; orn: the ornament, its shade, its outline; cloth; met: the pocket's metal
  var LOOK = [
    { room: ['#2F6FD0', '#0A1D55'], lac: ['#A5DDDF', '#5FA9B0', '#2E6C76'], orn: ['#FFF1D2', '#D9793F', '#4A1E12'], cloth: ['#4F9A97', '#123A41'], met: ['#F2C27B', '#7A3A1C'] },
    { room: ['#4FA8E8', '#0B2A5C'], lac: ['#F4FBFF', '#A9CFE8', '#5C8DB5'], orn: ['#FFFFFF', '#4E93C8', '#1B4468'], cloth: ['#7FC3EA', '#215A8C'], met: ['#F3FAFF', '#5E86A8'] },
    { room: ['#7B3FC4', '#1C0A44'], lac: ['#8D6BB5', '#573880', '#2E1A4C'], orn: ['#F6DFA8', '#C9688C', '#22103A'], cloth: ['#5566B0', '#1C2250'], met: ['#F0D08A', '#7A3F6A'] },
    { room: ['#2C3D94', '#070B2A'], lac: ['#4A5680', '#262F50', '#11162B'], orn: ['#E9EEFF', '#7C8CD8', '#0A0E1E'], cloth: ['#3D6B8C', '#0C2238'], met: ['#D5DCF5', '#3F4A75'] },
    { room: ['#C0304A', '#3A0616'], lac: ['#C4404B', '#8B1A29', '#4A0912'], orn: ['#FFE7A3', '#D99A2B', '#3F0B0B'], cloth: ['#2C9367', '#0A4230'], met: ['#FFE08A', '#8A5A12'] },
    { room: ['#2C93F0', '#08246A'], lac: ['#8AD0FF', '#2C7FE0', '#0D3C92'], orn: ['#FFF0C0', '#F0A52A', '#2A1404'], cloth: ['#F28A2C', '#8E3604'], met: ['#FFE08A', '#8A5A12'] }   // the tournament's
  ];
  function noiseTile() {
    var c = document.createElement('canvas'); c.width = c.height = 128; var q = c.getContext('2d'), im = q.createImageData(128, 128), r = rng(7);
    for (var i = 0; i < 16384; i++) { var v = r() < 0.5 ? 0 : 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = r() * 13 + ((i + (i >> 7)) % 3 ? 0 : 4); }
    q.putImageData(im, 0, 0); return c;
  }
  // the rails' filigree. Units: the rail's width is 1, x goes along it from a pocket's middle, y from the outer edge (-0.5) to the cloth
  function scroll(x0, y0, x1, y1, x2, y2, x3, y3, w0, w1, r, dir) {   // a tapering stroke along a curve; with r it ends rolled up
    var P = [], i, n = 22, t, u; for (i = 0; i <= n; i++) { t = i / n; u = 1 - t; P.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3, w0 + (w1 - w0) * t]); }
    if (r) { var h = Math.atan2(y3 - y2, x3 - x2), cx = x3 + Math.cos(h + dir * 1.5708) * r, cy = y3 + Math.sin(h + dir * 1.5708) * r; for (i = 1; i <= 24; i++) { t = i / 24; var g = h - dir * 1.5708 + dir * t * 7, k = r * (1 - 0.74 * t); P.push([cx + Math.cos(g) * k, cy + Math.sin(g) * k, w1 * (1 - 0.3 * t)]); } P.push([P[P.length - 1][0], P[P.length - 1][1], w1 * 1.5]); }
    return P;
  }
  var HORN = [scroll(0.35, -0.3, 1.2, -0.62, 1.55, 0.5, 2.15, 0.2, 0.34, 0.12, 0.17, -1), scroll(0.9, 0.34, 1.15, 0.46, 1.35, 0.42, 1.6, 0.36, 0.2, 0.05), scroll(0.6, -0.4, 1.3, -0.42, 1.7, -0.46, 2.35, -0.38, 0.2, 0.05), scroll(1.2, -0.2, 1.5, -0.3, 1.6, -0.28, 1.82, -0.2, 0.13, 0.08, 0.1, 1), scroll(2.05, 0.3, 2.35, 0.46, 2.6, 0.3, 2.85, 0.02, 0.13, 0.03), scroll(1.0, 0.0, 1.05, 0.2, 1.2, 0.28, 1.38, 0.2, 0.12, 0.07, 0.08, -1)];
  var BEND = [scroll(-1.22, -0.12, -0.95, -0.36, -0.4, -0.36, 0.45, -0.3, 0.16, 0.36), scroll(-0.5, -0.3, -0.75, -0.44, -1.0, -0.42, -1.12, -0.36, 0.14, 0.07, 0.07, -1)], ARCH = [scroll(-0.1, -0.33, 0.1, -0.33, 0.3, -0.31, 0.45, -0.3, 0.2, 0.36)];   // round a corner pocket, over a middle one
  var LACE = [scroll(0, -0.41, 0.6, -0.41, 0.95, -0.45, 1.28, -0.34, 0.1, 0.1, 0.14, 1), scroll(0.3, -0.05, 0.5, -0.32, 0.72, -0.3, 0.84, -0.18, 0.13, 0.08, 0.09, 1), scroll(1.3, -0.12, 1.55, -0.3, 1.75, -0.14, 2.05, 0, 0.15, 0.04), scroll(0.75, 0, 1.0, 0, 1.2, 0, 1.45, 0, 0.05, 0.13), scroll(1.35, -0.38, 1.5, -0.45, 1.6, -0.44, 1.8, -0.36, 0.1, 0.03)];
  function vines(q, list, more, k) { q.lineCap = 'round'; list.forEach(function (P) { for (var i = 1; i < P.length; i++) { q.lineWidth = P[i][2] * k + more; q.beginPath(); q.moveTo(P[i - 1][0], P[i - 1][1]); q.lineTo(P[i][0], P[i][1]); q.stroke(); } }); }
  function gem(q, o, no) {   // the middle of each rail: the world's own sign
    var i, a; q.beginPath(); q.arc(0, 0, 0.33, 0, 7); q.fillStyle = o[2]; q.fill(); q.beginPath(); q.arc(0, 0, 0.27, 0, 7); q.fillStyle = o[0]; q.fill(); q.beginPath(); q.arc(0, 0, 0.21, 0, 7); q.fillStyle = o[2]; q.fill();
    q.fillStyle = q.strokeStyle = o[0]; q.lineWidth = 0.045; q.lineCap = 'round';
    if (no === 1) for (i = 0; i < 3; i++) { q.save(); q.rotate(i * 1.0472); q.beginPath(); q.moveTo(-0.16, 0); q.lineTo(0.16, 0); [1, -1].forEach(function (m) { q.moveTo(m * 0.09, 0); q.lineTo(m * 0.14, 0.05); q.moveTo(m * 0.09, 0); q.lineTo(m * 0.14, -0.05); }); q.stroke(); q.restore(); }
    else if (no === 3) { q.beginPath(); q.arc(0, 0, 0.15, 0.6, 5.68); q.arc(0.09, 0, 0.115, 5.2, 1.08, true); q.fill(); }
    else { var n = no === 4 ? 5 : no === 2 ? 4 : 8, d = no === 0 ? 0.55 : no === 2 ? 0.35 : 0.45; q.beginPath(); for (i = 0; i < 2 * n; i++) { a = i * Math.PI / n - 1.5708; q[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.17 * (i % 2 ? d : 1), Math.sin(a) * 0.17 * (i % 2 ? d : 1)); } q.fill(); }
  }
  function railArt(q, len, look, no, ends) {   // one rail from pocket to pocket, the same both ways
    var o = look.orn, g, both = function (fn) { [1, -1].forEach(function (m, i) { q.save(); if (m < 0) q.translate(len, 0); q.scale(m, 1); fn(ends[i]); q.restore(); }); }, four = function (fn) { q.save(); q.translate(len / 2, 0); [1, -1].forEach(function (a) { [1, -1].forEach(function (b) { q.save(); q.scale(a, b); fn(); q.restore(); }); }); q.restore(); };
    // darker lacquer under the ornament, its end hollowed
    var ground = function (c) { q.beginPath(); q.moveTo(c ? -1.7 : 0, -0.5); q.lineTo(2.55, -0.5); q.quadraticCurveTo(3.05, 0, 2.55, 0.5); q.lineTo(c ? -0.6 : 0, 0.5); q.closePath(); };
    both(function (c) { ground(c); q.fillStyle = look.lac[2]; q.fill(); q.beginPath(); q.moveTo(2.55, -0.5); q.quadraticCurveTo(3.05, 0, 2.55, 0.5); q.strokeStyle = look.lac[0]; q.lineWidth = 0.05; q.stroke(); });
    q.save(); q.translate(len / 2, 0); q.beginPath(); q.moveTo(-1.55, -0.5); q.lineTo(1.55, -0.5); q.quadraticCurveTo(1.75, -0.1, 2.25, 0); q.quadraticCurveTo(1.75, 0.1, 1.55, 0.5); q.lineTo(-1.55, 0.5); q.quadraticCurveTo(-1.75, 0.1, -2.25, 0); q.quadraticCurveTo(-1.75, -0.1, -1.55, -0.5); q.closePath(); q.fillStyle = look.lac[2]; q.fill(); q.strokeStyle = look.lac[0]; q.lineWidth = 0.05; q.stroke(); q.restore();
    // the vines as one piece: the outline of all, then the body of all, then the light on their backs
    g = q.createLinearGradient(0, -0.5, 0, 0.5); g.addColorStop(0, o[0]); g.addColorStop(0.45, o[0]); g.addColorStop(1, o[1]);
    [[o[2], 0.1, 1], [g, 0, 1], ['rgba(255,255,255,.55)', 0, 0.28]].forEach(function (l, n) { q.strokeStyle = l[0]; if (n === 2) { q.save(); q.translate(0, -0.02); } both(function (c) { vines(q, (c ? BEND : ARCH).concat(HORN), l[1], l[2]); }); four(function () { vines(q, LACE, l[1], l[2]); }); if (n === 2) q.restore(); });
    q.save(); q.translate(len / 2, 0); gem(q, o, no); q.restore();
  }
  function damask(q, S, col) {   // the cloth's quiet pattern: a net of pointed arches, a palmette in each
    var c = document.createElement('canvas'), n = Math.max(36, Math.round(S * 0.2)), m = Math.round(n * 1.5); c.width = n; c.height = m; var t = c.getContext('2d'); t.scale(n / 4, n / 4); t.strokeStyle = t.fillStyle = col;
    [[2, 3], [0, 0], [4, 0], [0, 6], [4, 6]].forEach(function (p) {
      t.save(); t.translate(p[0], p[1]); [1, -1].forEach(function (a) { t.save(); t.scale(a, 1);
        vines(t, [scroll(0, -3, 0.25, -1.9, 1.95, -1.6, 2, 0, 0.1, 0.17), scroll(2, 0, 1.95, 1.6, 0.25, 1.9, 0, 3, 0.17, 0.1), scroll(0, 1.5, 0.3, 0.9, 1.2, 0.8, 1.25, 0.1, 0.22, 0.12, 0.26, -1), scroll(0, 0.9, 0.1, 0.1, 0.75, -0.2, 0.5, -0.85, 0.2, 0.1, 0.18, -1)], 0, 1); t.restore(); });
      t.beginPath(); t.moveTo(0, -1.75); t.quadraticCurveTo(0.42, -0.9, 0, 0.1); t.quadraticCurveTo(-0.42, -0.9, 0, -1.75); t.fill(); t.restore(); }); return q.createPattern(c, 'repeat');
  }
  var BAND = 0.05, RAIL = 0.128;   // the rail's inner and outer edge, from the cloth's edge
  function paintTable(q, w, h, ox, oy, S, look) {
    var X = function (v) { return ox + v * S; }, Y = function (v) { return oy + v * S; }, r = rng(11), i, g, cloth = look.cloth;
    var box = function (m, rad) { q.beginPath(); q.roundRect(X(-m), Y(-m), (L + 2 * m) * S, (W + 2 * m) * S, rad * S); };
    // the room: one lamp's glow on a dark wall
    g = q.createRadialGradient(X(L / 2), Y(W / 2), S * 0.3, X(L / 2), Y(W / 2), Math.max(w, h) * 0.75); g.addColorStop(0, look.room[0]); g.addColorStop(1, look.room[1]); q.fillStyle = g; q.fillRect(0, 0, w, h);
    q.fillStyle = 'rgba(255,255,255,.055)'; for (i = 0; i < 24; i++) { var ra = i * 0.2618, rl = w + h; q.beginPath(); q.moveTo(X(L / 2), Y(W / 2)); q.lineTo(X(L / 2) + Math.cos(ra) * rl, Y(W / 2) + Math.sin(ra) * rl); q.lineTo(X(L / 2) + Math.cos(ra + 0.13) * rl, Y(W / 2) + Math.sin(ra + 0.13) * rl); q.fill(); }   // the scene's own burst of light, faint
    q.globalAlpha = 0.5; q.fillStyle = q.createPattern(noiseTile(), 'repeat'); q.fillRect(0, 0, w, h); q.globalAlpha = 1;
    // the body: lacquer, lit from above, its edge bevelled
    q.save(); q.shadowColor = 'rgba(0,0,0,.8)'; q.shadowBlur = S * 0.11; q.shadowOffsetY = S * 0.05; box(RAIL, 0.06); q.fillStyle = look.lac[2]; q.fill(); q.restore();
    q.save(); box(RAIL, 0.06); q.clip();
    g = q.createLinearGradient(0, Y(-RAIL), 0, Y(W + RAIL)); g.addColorStop(0, look.lac[0]); g.addColorStop(0.07, look.lac[1]); g.addColorStop(0.93, look.lac[1]); g.addColorStop(1, look.lac[2]); q.fillStyle = g; q.fillRect(X(-0.14), Y(-0.14), (L + 0.28) * S, (W + 0.28) * S);
    // the ornament on six rails
    var b = RAIL - BAND, mid = BAND + b / 2, o = look.orn;
    [[0, -mid, 0, 1, 1, 0], [L / 2, -mid, 0, 1, 0, 1], [0, W + mid, 0, -1, 1, 0], [L / 2, W + mid, 0, -1, 0, 1], [-mid, 0, 1.5708, -1, 1, 1], [L + mid, 0, 1.5708, 1, 1, 1]].forEach(function (e) {
      q.save(); q.translate(X(e[0]), Y(e[1])); q.rotate(e[2]); q.scale(b * S, b * S * e[3]); railArt(q, 1 / b, look, LOOK.indexOf(look), [e[4], e[5]]); q.restore();
    });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { var x = X(L / 2 + c[0] * (L / 2 + 0.1)), y = Y(W / 2 + c[1] * (W / 2 + 0.1)); [[0.0165, o[2]], [0.0125, o[0]], [0.0085, o[1]], [0.004, o[2]]].forEach(function (k) { q.fillStyle = k[1]; q.beginPath(); q.arc(x, y, k[0] * S, 0, 7); q.fill(); }); });
    // gloss along the rails
    var far = 0.2, cx = L / 2, cy = W / 2; [[0, -1, ['rgba(255,255,255,.5)', 'rgba(255,255,255,.1)', 'rgba(0,0,0,.3)']], [0, 1, ['rgba(0,0,0,.45)', 'rgba(0,0,0,.05)', 'rgba(255,255,255,.18)']], [-1, 0, ['rgba(255,255,255,.22)', 'rgba(255,255,255,.04)', 'rgba(0,0,0,.3)']], [1, 0, ['rgba(0,0,0,.35)', 'rgba(0,0,0,.02)', 'rgba(255,255,255,.1)']]].forEach(function (e) {
      var u = e[0], v = e[1], hx = L / 2 + far, hy = W / 2 + far, k = W / 2, x0 = cx + u * (L / 2 + RAIL), y0 = cy + v * (W / 2 + RAIL), x1 = cx + u * (L / 2 + BAND), y1 = cy + v * (W / 2 + BAND);
      q.save(); q.beginPath(); if (v) { q.moveTo(X(cx - hx), Y(cy + v * hy)); q.lineTo(X(cx + hx), Y(cy + v * hy)); q.lineTo(X(cx + L / 2 - k), Y(cy)); q.lineTo(X(cx - L / 2 + k), Y(cy)); } else { q.moveTo(X(cx + u * hx), Y(cy - hy)); q.lineTo(X(cx + u * hx), Y(cy + hy)); q.lineTo(X(cx + u * (L / 2 - k)), Y(cy)); } q.closePath(); q.clip();
      g = q.createLinearGradient(u ? X(x0) : 0, v ? Y(y0) : 0, u ? X(x1) : 0, v ? Y(y1) : 0); g.addColorStop(0, e[2][0]); g.addColorStop(0.4, e[2][1]); g.addColorStop(1, e[2][2]); q.fillStyle = g; q.fillRect(0, 0, w, h); q.restore();
    });
    q.restore();
    q.lineWidth = Math.max(1.2, S * 0.007); q.strokeStyle = o[2]; box(RAIL - 0.002, 0.058); q.stroke(); box(BAND + 0.002, 0.03); q.stroke();
    q.lineWidth = Math.max(0.8, S * 0.003); q.strokeStyle = 'rgba(255,255,255,.45)'; box(RAIL - 0.008, 0.052); q.stroke();
    // the cloth: the whole bed with the cushions' ground, then the lit field
    q.save(); box(0.049, 0.028); q.clip();
    q.fillStyle = cloth[1]; q.fillRect(X(-0.05), Y(-0.05), (L + 0.1) * S, (W + 0.1) * S);
    q.save(); q.beginPath(); q.rect(X(0), Y(0), L * S, W * S); q.clip();
    q.save(); q.translate(X(L / 2), Y(W / 2)); q.scale(1, 0.62); g = q.createRadialGradient(0, 0, 0, 0, 0, S * 1.12); g.addColorStop(0, cloth[0]); g.addColorStop(0.45, cloth[0] + 'C8'); g.addColorStop(1, cloth[0] + '18'); q.fillStyle = g; q.fillRect(-L * S, -W * S, 2 * L * S, 2 * W * S);
    g = q.createRadialGradient(0, 0, 0, 0, 0, S * 0.62); g.addColorStop(0, 'rgba(255,250,225,.3)'); g.addColorStop(1, 'rgba(255,250,225,0)'); q.fillStyle = g; q.fillRect(-L * S, -W * S, 2 * L * S, 2 * W * S); q.restore();
    q.globalAlpha = 0.05; q.fillStyle = damask(q, S, '#fff'); q.save(); q.translate(X(L / 2) - S * 0.15, Y(W / 2) - S * 0.15); q.fillRect(-L * S, -W * S, 2 * L * S, 2 * W * S); q.restore(); q.globalAlpha = 1;
    q.fillStyle = q.createPattern(noiseTile(), 'repeat'); q.fillRect(X(0), Y(0), L * S, W * S);
    // the marks: the head string, the spots, a quiet monogram
    q.strokeStyle = 'rgba(255,255,255,.3)'; q.lineWidth = Math.max(1, S * 0.0035); q.beginPath(); q.moveTo(X(L / 4), Y(0)); q.lineTo(X(L / 4), Y(W)); q.stroke();
    q.fillStyle = 'rgba(255,255,255,.35)'; [[L / 4, W / 2], [L * 0.72, W / 2]].forEach(function (p) { q.beginPath(); q.arc(X(p[0]), Y(p[1]), S * 0.006, 0, 7); q.fill(); });
    q.fillStyle = 'rgba(255,255,255,.07)'; q.font = '800 ' + S * 0.17 + 'px Inter, Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('RG', X(L / 2), Y(W / 2 + 0.01));
    q.restore();
    // the cushions: six with slanted ends, lit from above, their shade on the cloth
    var cu = [[[CC, 0], [L / 2 - SC, 0], [L / 2 - SC + 0.011, -0.046], [CC - 0.052, -0.046]], [[L / 2 + SC, 0], [L - CC, 0], [L - CC + 0.052, -0.046], [L / 2 + SC - 0.011, -0.046]]];
    cu = cu.concat(cu.map(function (c) { return c.map(function (p) { return [p[0], W - p[1]]; }); }), [[[0, CC], [0, W - CC], [-0.046, W - CC + 0.052], [-0.046, CC - 0.052]], [[L, CC], [L, W - CC], [L + 0.046, W - CC + 0.052], [L + 0.046, CC - 0.052]]]);
    cu.forEach(function (c) {
      var vert = c[0][0] === c[1][0];
      q.beginPath(); c.forEach(function (p, n) { q[n ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1])); }); q.closePath();
      q.save(); q.shadowColor = 'rgba(0,0,0,.6)'; q.shadowBlur = S * 0.026; q.shadowOffsetX = vert ? (c[0][0] ? -1 : 1) * S * 0.009 : 0; q.shadowOffsetY = vert ? 0 : (c[0][1] ? -1 : 1) * S * 0.009; q.fillStyle = cloth[1]; q.fill(); q.restore();
      g = vert ? q.createLinearGradient(X(c[0][0]), 0, X(c[2][0]), 0) : q.createLinearGradient(0, Y(c[0][1]), 0, Y(c[2][1]));
      g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.1, 'rgba(255,255,255,.2)'); g.addColorStop(0.2, 'rgba(0,0,0,.12)'); g.addColorStop(0.75, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); q.fillStyle = cloth[0] + 'A8'; q.fill(); q.fillStyle = g; q.fill();
    });
    q.restore();
    // the pockets: a metal lip on the rail, leather, depth
    POCKETS.forEach(function (p, n) {
      var side = n === 1 || n === 4, pr = side ? 0.051 : 0.062, x = X(p[0]), y = Y(p[1]);
      q.save(); q.beginPath(); q.rect(0, 0, w, h); q.rect(X(-0.02), Y(-0.02), (L + 0.04) * S, (W + 0.04) * S); q.clip('evenodd');   // the lip only where there is a rail
      var ux = side ? 0 : n % 3 ? 1 : -1, uy = n < 3 ? -1 : 1, un = 0.009 / Math.hypot(ux, uy); [[0.0155, o[2]], [0.011, o[0]], [0.004, o[1]]].forEach(function (c) { q.beginPath(); q.arc(x + ux * un * S, y + uy * un * S, (pr + c[0]) * S, 0, 7); q.fillStyle = c[1]; q.fill(); }); q.restore();
      q.beginPath(); q.arc(x, y, pr * S, 0, 7); g = q.createRadialGradient(x, y - pr * S * 0.25, pr * S * 0.15, x, y, pr * S); g.addColorStop(0, '#0B0302'); g.addColorStop(0.6, '#1D0805'); g.addColorStop(0.9, '#4A1A10'); g.addColorStop(1, '#200A06'); q.fillStyle = g; q.fill();
    });
    // the sights: eighteen dots
    var dot = function (x, y) { q.fillStyle = look.lac[0]; q.beginPath(); q.arc(X(x), Y(y) + S * 0.0015, S * 0.0125, 0, 7); q.fill(); q.fillStyle = o[2]; q.beginPath(); q.arc(X(x), Y(y), S * 0.0115, 0, 7); q.fill(); q.fillStyle = o[0]; q.beginPath(); q.arc(X(x), Y(y), S * 0.0062, 0, 7); q.fill(); };
    for (i = 1; i < 8; i += 2) { dot(L * i / 8, -mid); dot(L * i / 8, W + mid); }
    for (i = 1; i < 4; i += 2) { dot(-mid, W * i / 4); dot(L + mid, W * i / 4); }
  }
  // what stands on the cloth in the journey: a spring, a mine, a star; each painted once at 128 px
  var SPR = {};
  function sprite(k) {
    if (SPR[k]) return SPR[k]; var c = document.createElement('canvas'), q = c.getContext('2d'), g, i; c.width = c.height = 128; q.translate(64, 64);
    if (k === 'spring') {
      q.fillStyle = 'rgba(0,0,0,.35)'; q.beginPath(); q.ellipse(2, 7, 56, 54, 0, 0, 7); q.fill();
      g = q.createRadialGradient(-16, -20, 4, 0, 0, 54); g.addColorStop(0, '#FFF3B8'); g.addColorStop(0.55, '#FFB52E'); g.addColorStop(1, '#C25A00'); q.fillStyle = g; q.beginPath(); q.arc(0, 0, 52, 0, 7); q.fill();
      q.lineWidth = 7; q.strokeStyle = '#fff'; q.beginPath(); q.arc(0, 0, 38, 0, 7); q.stroke(); g = q.createRadialGradient(-10, -12, 2, 0, 0, 34); g.addColorStop(0, '#FF9DB8'); g.addColorStop(0.6, '#F0336B'); g.addColorStop(1, '#8E0D38'); q.fillStyle = g; q.beginPath(); q.arc(0, 0, 33, 0, 7); q.fill(); q.fillStyle = 'rgba(255,255,255,.75)'; q.beginPath(); q.ellipse(-11, -15, 13, 7, -0.6, 0, 7); q.fill();
    } else if (k === 'mine') {
      q.fillStyle = 'rgba(0,0,0,.4)'; q.beginPath(); q.ellipse(3, 8, 54, 52, 0, 0, 7); q.fill(); q.fillStyle = '#4B515C'; for (i = 0; i < 8; i++) { q.save(); q.rotate(i * Math.PI / 4); q.beginPath(); q.roundRect(36, -8, 21, 16, 5); q.fill(); q.restore(); }
      g = q.createRadialGradient(-14, -18, 3, 0, 0, 44); g.addColorStop(0, '#AEB7C6'); g.addColorStop(0.4, '#4C5361'); g.addColorStop(1, '#14171D'); q.fillStyle = g; q.beginPath(); q.arc(0, 0, 43, 0, 7); q.fill(); g = q.createRadialGradient(-4, -5, 1, 0, 0, 20); g.addColorStop(0, '#FFE0D6'); g.addColorStop(0.35, '#FF4A33'); g.addColorStop(1, '#8B0F05'); q.fillStyle = g; q.beginPath(); q.arc(0, 0, 16, 0, 7); q.fill();
    } else {
      g = q.createRadialGradient(0, 0, 10, 0, 0, 62); g.addColorStop(0, 'rgba(255,220,90,.75)'); g.addColorStop(1, 'rgba(255,200,40,0)'); q.fillStyle = g; q.fillRect(-64, -64, 128, 128);
      q.beginPath(); for (i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? 19 : 41; q.lineTo(Math.cos(a) * d, Math.sin(a) * d); } q.closePath(); q.lineJoin = 'round'; q.lineWidth = 11; q.strokeStyle = '#A65A00'; q.stroke(); g = q.createLinearGradient(0, -40, 0, 38); g.addColorStop(0, '#FFF6B0'); g.addColorStop(0.5, '#FFC928'); g.addColorStop(1, '#F08A00'); q.fillStyle = g; q.lineWidth = 5; q.strokeStyle = '#FFE57A'; q.stroke(); q.fill();
    }
    return (SPR[k] = c);
  }
  // ── the cues: two dozen, each with its own wood, its own pattern on the butt and, the rare ones, its own silhouette ──
  // sh: the shaft; bt: the butt, light to dark; ri: the rings; ac: the pattern; fin: what stands out of the outline;
  // by: what earns it [the number looked at, how much of it, whom to beat]; ach: the name of that deed
  var CUES = [
    { n: 'Klasika', sh: '#EBC68B', bt: ['#7A3418', '#33110A'], ri: '#E9BE5C', ac: '#F3E3BF', pat: 'points' },
    { n: 'Okeāns', sh: '#DDF1F0', bt: ['#1AA6B8', '#063B5C'], ri: '#F4FBFF', ac: '#8DF1EA', pat: 'waves' },
    { n: 'Rubīns', sh: '#F0D2B4', bt: ['#D3203A', '#5A0418'], ri: '#FFD873', ac: '#FFE9A8', pat: 'gems' },
    { n: 'Konfekte', sh: '#FFF1F6', bt: ['#FFF6FA', '#F6C9DA'], ri: '#53D6C6', ac: '#F2407E', pat: 'stripes' },
    { n: 'Karbons', sh: '#C9CED8', bt: ['#3A414E', '#0D1016'], ri: '#A8F03C', ac: '#5D6778', pat: 'weave' },
    { n: 'Dambrete', sh: '#F3EBDC', bt: ['#F7F3EA', '#D5CDBD'], ri: '#E0312F', ac: '#15161B', pat: 'check' },
    { n: 'Zibens', sh: '#FFE58A', bt: ['#2B4BE0', '#0A1258'], ri: '#FFE14A', ac: '#FFE94D', pat: 'bolt', fin: 'bolt', by: ['lvl', 4], ach: 'Iesildījies' },
    { n: 'Liesma', sh: '#3A1712', bt: ['#7E1208', '#1B0504'], ri: '#FFB42E', ac: '#FF7A1A', pat: 'flame', fin: 'flame', by: ['wins', 10], ach: 'Desmitnieks' },
    { n: 'Ledus', sh: '#E9F8FF', bt: ['#8FDCFF', '#1C63B8'], ri: '#FFFFFF', ac: '#F2FCFF', pat: 'ice', fin: 'ice', by: ['stars', 24], ach: 'Zvaigžņu ķērājs' },
    { n: 'Galaktika', sh: '#5B3AA8', bt: ['#7A2BC9', '#120636'], ri: '#FF8AE2', ac: '#FFFFFF', pat: 'stars', fin: 'moon', by: ['lvl', 9], ach: 'Veterāns' },
    { n: 'Robots', sh: '#BFD0DC', bt: ['#5C7284', '#17222E'], ri: '#35F0FF', ac: '#35F0FF', pat: 'chip', fin: 'steel', by: ['beat', 1, 2], ach: 'Sistēmas kļūda' },
    { n: 'Zelta pūķis', sh: '#8E1220', bt: ['#FFD95A', '#A85A06'], ri: '#FFF2B0', ac: '#8A3B04', pat: 'scales', fin: 'wing', by: ['cups', 1], ach: 'Čempions' },
    { n: 'Siers', sh: '#FFF0C0', bt: ['#FFD54A', '#E08A10'], ri: '#FFF6D0', ac: '#B8620A', pat: 'cheese', by: ['beat', 1, 3], ach: 'Peļu slazds' },
    { n: 'Cirks', sh: '#F6E7D2', bt: ['#E3263A', '#7A0A1C'], ri: '#FFD84A', ac: '#1F5FE0', pat: 'circus', by: ['beat', 1, 5], ach: 'Pēdējais smejas' },
    { n: 'Pūces spalva', sh: '#D8C3A0', bt: ['#8A5C34', '#2E1A0C'], ri: '#F4DDA8', ac: '#E9CFA0', pat: 'feather', fin: 'quill', by: ['beat', 1, 6], ach: 'Nakts maiņa' },
    { n: 'Ķēde', sh: '#2A1638', bt: ['#4A1E78', '#12061F'], ri: '#FFD23C', ac: '#FFCF3A', pat: 'chain', fin: 'spike', by: ['beat', 1, 8], ach: 'VIP ieeja' },
    { n: 'Skalpelis', sh: '#DDE6EE', bt: ['#FBFDFF', '#AEBFCF'], ri: '#E0182C', ac: '#E0182C', pat: 'pulse', fin: 'blade', by: ['beat', 1, 1], ach: 'Izrakstīts!' },
    { n: 'Snaiperis', sh: '#8F8A62', bt: ['#6E7A3E', '#262C16'], ri: '#15170D', ac: '#C8B878', pat: 'camo', by: ['run', 5], ach: 'Piecas pēc kārtas' },
    { n: 'Neons', sh: '#1A1230', bt: ['#1B0F38', '#070312'], ri: '#23F0FF', ac: '#FF2FB4', pat: 'neon', fin: 'steel', by: ['best', 5], ach: 'Neapturams' },
    { n: 'Marmors', sh: '#F2F0EC', bt: ['#FFFFFF', '#C9C6C4'], ri: '#D9A93A', ac: '#D9A93A', pat: 'marble', by: ['pots', 200], ach: 'Divi simti' },
    { n: 'Tīģeris', sh: '#2A1406', bt: ['#FF9A22', '#D25404'], ri: '#FFF1D8', ac: '#170A04', pat: 'tiger', fin: 'claw', by: ['wins', 30], ach: 'Plēsējs' },
    { n: 'Varavīksne', sh: '#FFFFFF', bt: ['#FFFFFF', '#E6E6F4'], ri: '#FFFFFF', ac: '#FFFFFF', pat: 'rainbow', by: ['stars', 60], ach: 'Ceļotājs' },
    { n: 'Kafija', sh: '#C99A6A', bt: ['#5A3218', '#1D0D05'], ri: '#F3E2C8', ac: '#8A4F24', pat: 'beans', by: ['duo', 1], ach: 'Uzvarēts kolēģis' },
    { n: 'Karalis', sh: '#4B0F6E', bt: ['#8E1FB8', '#2C0646'], ri: '#FFE07A', ac: '#FFD24A', pat: 'crown', fin: 'crown', by: ['cups', 3], ach: 'Trīs kausi' }
  ];
  function paintCue(q, len, H, no) {   // lying from its butt at the left to its tip, H: the height with the fins
    var c = CUES[no] || CUES[0], m = H / 2, r = rng(no * 31 + 7), i, j, g, u = H * 0.27, e = len * 0.54, half = function (x) { return H * (0.075 + 0.195 * (1 - x / len)); };
    var body = function (a, b, more) { more = more || 0; q.beginPath(); q.moveTo(a, m - half(a) - more); q.lineTo(b, m - half(b) - more); q.lineTo(b, m + half(b) + more); q.lineTo(a, m + half(a) + more); q.closePath(); };
    var part = function (a, b, col) { body(a * len, b * len); q.fillStyle = col; q.fill(); };
    var poly = function (p, k) { q.beginPath(); p.forEach(function (v, n) { q[n ? 'lineTo' : 'moveTo'](v[0], m + v[1] * (k || 1)); }); q.closePath(); };
    var grad = function (a, b) { var t = q.createLinearGradient(0, 0, e, 0); t.addColorStop(0, a); t.addColorStop(1, b); return t; };
    q.lineJoin = 'round';
    // the silhouette first: what stands out above and below the butt
    if (c.fin) {
      var F = [], x0 = len * 0.03, s = H, up;
      if (c.fin === 'bolt') F = [[[0, -0.2], [0.55, -0.5], [0.5, -0.36], [1.15, -0.47], [1.05, -0.33], [1.9, -0.36], [2.5, -0.18]]];
      else if (c.fin === 'flame') F = [[[0, -0.2], [-0.1, -0.46], [0.3, -0.34], [0.42, -0.5], [0.72, -0.34], [0.95, -0.47], [1.2, -0.31], [1.55, -0.42], [1.75, -0.28], [2.2, -0.33], [2.6, -0.18]]];
      else if (c.fin === 'ice') F = [[[0, -0.2], [0.05, -0.4], [0.35, -0.3], [0.62, -0.5], [0.85, -0.28], [1.15, -0.43], [1.35, -0.26], [1.75, -0.35], [2.0, -0.18]]];
      else if (c.fin === 'moon') F = [[[0, -0.2], [-0.05, -0.42], [0.25, -0.5], [0.75, -0.44], [0.42, -0.4], [0.35, -0.3], [0.6, -0.25], [1.4, -0.36], [2.3, -0.2]]];
      else if (c.fin === 'steel') F = [[[0, -0.2], [0, -0.42], [0.7, -0.42], [0.85, -0.32], [1.2, -0.32], [1.3, -0.4], [1.9, -0.4], [2.1, -0.18]]];
      else if (c.fin === 'quill') F = [[[0, -0.2], [-0.1, -0.34], [0.3, -0.36], [0.2, -0.46], [0.75, -0.42], [0.7, -0.5], [1.3, -0.42], [1.25, -0.48], [1.9, -0.37], [2.7, -0.18]]];
      else if (c.fin === 'spike') F = [0, 1, 2, 3, 4, 5].map(function (n) { var a = n * 0.42; return [[a, -0.2], [a + 0.02, -0.28], [a + 0.15, -0.5 + n * 0.02], [a + 0.28, -0.28], [a + 0.3, -0.2]]; });
      else if (c.fin === 'blade') F = [[[0, -0.2], [0, -0.36], [0.5, -0.36], [0.6, -0.5], [1.5, -0.47], [2.3, -0.36], [2.9, -0.18]]];
      else if (c.fin === 'claw') F = [0, 1, 2].map(function (n) { var a = n * 0.72; return [[a, -0.2], [a - 0.08, -0.36], [a + 0.12, -0.46], [a + 0.75, -0.49], [a + 0.42, -0.36], [a + 0.62, -0.2]]; });
      else if (c.fin === 'crown') F = [[[0, -0.2], [-0.05, -0.48], [0.28, -0.33], [0.55, -0.5], [0.82, -0.33], [1.15, -0.48], [1.1, -0.2]]];
      else F = [[[0, -0.2], [-0.12, -0.5], [0.42, -0.42], [0.55, -0.5], [0.92, -0.4], [1.1, -0.48], [1.42, -0.36], [1.65, -0.43], [1.95, -0.3], [2.8, -0.18]]];
      [1, -1].forEach(function (k) { F.forEach(function (f) {
        poly(f.map(function (v) { return [x0 + v[0] * s * (len / H > 26 ? 1.35 : 1), v[1] * s]; }), k); g = q.createLinearGradient(0, m - k * H * 0.5, 0, m); g.addColorStop(0, c.ri); g.addColorStop(0.45, c.pat === 'flame' ? '#FF5A12' : c.pat === 'bolt' ? '#F2A900' : c.bt[0]); g.addColorStop(1, c.bt[1]); q.fillStyle = g; q.fill(); q.lineWidth = Math.max(0.6, H * 0.022); q.strokeStyle = 'rgba(0,0,0,.6)'; q.stroke();
      }); });
    }
    // the wood
    body(0, len, H * 0.018); q.fillStyle = 'rgba(0,0,0,.55)'; q.fill();
    part(0, 1, c.sh); body(0, e); q.fillStyle = grad(c.bt[0], c.bt[1]); q.fill();
    q.save(); body(0, e); q.clip(); q.fillStyle = q.strokeStyle = c.ac; q.lineCap = 'round';
    if (c.pat === 'points') { [['#1B0A06', 1], [c.ac, 0.62], ['#A3231C', 0.34]].forEach(function (p) { [-1, 1].forEach(function (k) { poly([[len * 0.27, -u * 1.05], [len * (0.27 + 0.25 * p[1]), -u * 0.4], [len * 0.27, u * 0.2]], k); q.fillStyle = p[0]; q.fill(); }); }); part(0.025, 0.055, c.ac); part(0.06, 0.26, '#20222A'); for (i = 0; i < 40; i++) { q.fillStyle = i % 2 ? '#3A3E4A' : '#14161B'; q.fillRect(len * (0.062 + i * 0.0049), 0, len * 0.003, H); } }
    else if (c.pat === 'waves') for (j = -2; j < 4; j++) { q.lineWidth = H * (j % 2 ? 0.035 : 0.08); q.strokeStyle = j % 2 ? '#FFFFFFB0' : c.ac + '90'; q.beginPath(); for (i = 0; i <= 90; i++) q[i ? 'lineTo' : 'moveTo'](e * i / 90, m + j * H * 0.12 + Math.sin(i * 0.42 + j) * H * 0.075); q.stroke(); }
    else if (c.pat === 'gems') for (i = 0; i < 9; i++) { var gx = len * (0.05 + i * 0.058), gw = u * (i % 2 ? 0.5 : 0.95); poly([[gx - gw * 1.4, 0], [gx, -gw * 0.8], [gx + gw * 1.4, 0], [gx, gw * 0.8]]); q.fillStyle = i % 2 ? '#FFFFFF' : c.ac; q.fill(); poly([[gx - gw * 0.9, 0], [gx, -gw * 0.5], [gx + gw * 0.9, 0], [gx, gw * 0.5]]); q.fillStyle = i % 2 ? '#7FE3FF' : '#FF4D6A'; q.fill(); }
    else if (c.pat === 'stripes') for (i = -1; i < 30; i++) { poly([[i * H * 0.62, -m], [i * H * 0.62 + H * 0.3, -m], [i * H * 0.62 + H * 0.72, m], [i * H * 0.62 + H * 0.42, m]]); q.fillStyle = i % 3 === 2 ? '#53D6C6' : c.ac; q.fill(); }
    else if (c.pat === 'weave') { var t = H * 0.085; for (i = 0; i < e / t; i++) for (j = -4; j < 5; j++) if ((i + j) % 2) { q.fillStyle = (i + 2 * j) % 4 ? c.ac : '#20252E'; q.fillRect(i * t, m + j * t, t * 0.92, t * 0.92); } [-1, 1].forEach(function (k) { poly([[len * 0.32, -u], [len * 0.5, -u * 0.26], [len * 0.32, u * 0.12]], k); q.fillStyle = c.ri; q.fill(); }); }
    else if (c.pat === 'check') { var z = H * 0.135; for (i = 0; i < e / z; i++) for (j = -3; j < 3; j++) if ((i + j + 6) % 2) q.fillRect(i * z, m + j * z, z, z); }
    else if (c.pat === 'bolt') for (i = 0; i < 5; i++) { var bx = len * (0.05 + i * 0.1), k = u * 0.9; poly([[bx, -k * 0.25], [bx + k * 2.2, -k * 0.95], [bx + k * 1.7, -k * 0.1], [bx + k * 3.1, -k * 0.3], [bx + k * 0.9, k * 0.95], [bx + k * 1.4, k * 0.1]]); q.lineWidth = H * 0.05; q.strokeStyle = '#7FE9FF'; q.stroke(); q.fillStyle = i % 2 ? '#fff' : c.ac; q.fill(); }
    else if (c.pat === 'flame') [['#FF3B0A', 1, 1.0], ['#FF9A1F', 0.72, 0.8], ['#FFE36B', 0.42, 0.56]].forEach(function (f, n) { [-1, 1].forEach(function (k) { q.beginPath(); q.moveTo(0, m - k * m); q.lineTo(0, m); for (var a = 0; a < 5; a++) { var fx = len * 0.1 * (a + 1) * f[2] + a * len * 0.012, top = u * (1.02 - 0.12 * a) * (1 - f[1] * 0.9); q.quadraticCurveTo(fx - len * 0.03, m - k * u * 0.05 * n, fx + len * 0.022, m - k * top * 0.4 - k * u * 0.12 * n); q.quadraticCurveTo(fx - len * 0.01, m - k * u * 0.7, fx - len * 0.006, m - k * u * (0.8 + 0.05 * a)); } q.lineTo(e * f[2], m - k * m); q.closePath(); q.fillStyle = f[0]; q.fill(); }); });
    else if (c.pat === 'ice') for (i = 0; i < 26; i++) { var ix = e * r(), iy = (r() - 0.5) * u * 1.9, il = H * (0.2 + r() * 0.5); poly([[ix - il, iy], [ix - il * 0.2, iy - il * 0.22], [ix + il, iy + il * 0.05], [ix, iy + il * 0.18]]); q.fillStyle = i % 3 ? 'rgba(255,255,255,.34)' : 'rgba(12,70,150,.42)'; q.fill(); q.lineWidth = H * 0.014; q.strokeStyle = 'rgba(255,255,255,.8)'; q.stroke(); }
    else if (c.pat === 'stars') { for (i = 0; i < 9; i++) { var nx = e * r(), nr = H * (0.4 + r() * 0.5); g = q.createRadialGradient(nx, m + (r() - 0.5) * u, 0, nx, m, nr); g.addColorStop(0, ['#FF5AC8C0', '#38C8FFB0', '#FFB45AA0'][i % 3]); g.addColorStop(1, '#0000'); q.fillStyle = g; q.fillRect(nx - nr, 0, nr * 2, H); } for (i = 0; i < 70; i++) { q.globalAlpha = 0.5 + r() * 0.5; q.fillStyle = '#fff'; var sr = H * (i % 9 ? 0.012 : 0.032); q.beginPath(); q.arc(e * r(), m + (r() - 0.5) * u * 2, sr, 0, 7); q.fill(); } q.globalAlpha = 1; }
    else if (c.pat === 'chip') { q.lineWidth = H * 0.032; for (i = 0; i < 10; i++) { var cx = len * (0.03 + i * 0.05), cy = (i % 2 ? 1 : -1) * u * 0.42; q.beginPath(); q.moveTo(cx, m - cy); q.lineTo(cx + len * 0.02, m - cy); q.lineTo(cx + len * 0.032, m + cy * 0.4); q.lineTo(cx + len * 0.055, m + cy * 0.4); q.stroke(); q.beginPath(); q.arc(cx, m - cy, H * 0.045, 0, 7); q.fill(); } }
    else if (c.pat === 'cheese') for (i = 0; i < 34; i++) { var hx = e * (i + r() * 0.8) / 34, hy = m + (r() - 0.5) * u * 1.8, hr = H * (0.05 + r() * 0.13); q.fillStyle = c.ac; q.beginPath(); q.ellipse(hx, hy, hr * 1.15, hr, 0, 0, 7); q.fill(); q.fillStyle = '#F3A51C'; q.beginPath(); q.ellipse(hx + hr * 0.12, hy + hr * 0.25, hr * 0.9, hr * 0.72, 0, 0, 7); q.fill(); }
    else if (c.pat === 'circus') { var cw = H * 0.52; for (i = -1; i < e / cw + 1; i++) [-1, 0, 1].forEach(function (k) { var cx0 = (i + (k ? 0.5 : 0)) * cw; poly([[cx0 - cw / 2, k * u], [cx0, k * u - u], [cx0 + cw / 2, k * u], [cx0, k * u + u]]); q.fillStyle = [c.ac, '#FFF6E2', '#E3263A', '#FFC928'][((i * 2 + (k ? 1 : 0)) % 4 + 4) % 4]; q.fill(); q.lineWidth = H * 0.02; q.strokeStyle = '#FFD84A'; q.stroke(); }); }
    else if (c.pat === 'feather') { var fs = H * 0.3; for (i = Math.ceil(e / fs / 0.6); i >= 0; i--) for (j = -1; j < 2; j++) { var fx0 = i * fs * 0.6, fy = m + (j + (i % 2) / 2 - 0.25) * fs * 0.72; q.beginPath(); q.ellipse(fx0, fy, fs * 0.72, fs * 0.36, 0, 0, 7); q.fillStyle = ['#8A5C34', '#C79A62', '#5E3A1E'][(i + j + 3) % 3]; q.fill(); q.lineWidth = H * 0.018; q.strokeStyle = '#24140A'; q.stroke(); q.beginPath(); q.moveTo(fx0 - fs * 0.6, fy); q.lineTo(fx0 + fs * 0.66, fy); q.strokeStyle = c.ac; q.stroke(); q.fillStyle = '#FFF3D6'; q.beginPath(); q.arc(fx0 + fs * 0.5, fy, fs * 0.09, 0, 7); q.fill(); } }
    else if (c.pat === 'chain') { q.lineWidth = H * 0.03; q.strokeStyle = '#FF5AD0'; [-1, 1].forEach(function (k) { q.beginPath(); q.moveTo(0, m + k * u * 0.86); q.lineTo(e, m + k * u * 0.62); q.stroke(); }); var lk = H * 0.46; for (i = 0; i < e / lk + 1; i++) { [['#3A2400', 0.13], [c.ac, 0.085], ['#FFF6C0', 0.025]].forEach(function (o) { q.lineWidth = H * o[1]; q.strokeStyle = o[0]; q.beginPath(); q.ellipse(i * lk, m, lk * 0.34, u * 0.42, 0, 0, 7); q.stroke(); }); [['#3A2400', 0.15], [c.ac, 0.1], ['#FFF6C0', 0.03]].forEach(function (o) { q.lineWidth = H * o[1]; q.strokeStyle = o[0]; q.beginPath(); q.moveTo((i + 0.32) * lk, m); q.lineTo((i + 0.68) * lk, m); q.stroke(); }); } }
    else if (c.pat === 'pulse') { [['rgba(224,24,44,.25)', 0.13], [c.ac, 0.05]].forEach(function (o) { q.lineWidth = H * o[1]; q.strokeStyle = o[0]; q.lineJoin = 'round'; q.beginPath(); q.moveTo(0, m); for (i = 0; i < 6; i++) { var px = len * (0.1 + i * 0.075), pw = len * 0.011; [[0, 0], [1, -0.25], [1.7, 0.2], [2.6, -0.95], [3.5, 0.85], [4.2, 0]].forEach(function (v) { q.lineTo(px + v[0] * pw, m + v[1] * u * 0.85); }); } q.lineTo(e, m); q.stroke(); }); var cr = u * 0.62, ccx = len * 0.055; q.fillStyle = c.ac; q.fillRect(ccx - cr, m - cr * 0.36, cr * 2, cr * 0.72); q.fillRect(ccx - cr * 0.36, m - cr, cr * 0.72, cr * 2); }
    else if (c.pat === 'camo') { for (i = 0; i < 60; i++) { q.fillStyle = ['#2C351A', c.ac, '#4A5A2A', '#5B4427'][i % 4]; var mx = e * r(), my = m + (r() - 0.5) * u * 2; q.beginPath(); for (j = 0; j < 3; j++) q.ellipse(mx + j * H * 0.13, my + (r() - 0.5) * H * 0.12, H * (0.08 + r() * 0.1), H * (0.05 + r() * 0.05), r() * 3, 0, 7); q.fill(); } var sx0 = len * 0.31; q.fillStyle = '#0C0E08'; q.beginPath(); q.arc(sx0, m, u * 0.86, 0, 7); q.fill(); q.lineWidth = H * 0.028; q.strokeStyle = '#FF3B30'; q.beginPath(); q.arc(sx0, m, u * 0.55, 0, 7); q.moveTo(sx0 - u * 0.8, m); q.lineTo(sx0 + u * 0.8, m); q.moveTo(sx0, m - u * 0.8); q.lineTo(sx0, m + u * 0.8); q.stroke(); }
    else if (c.pat === 'neon') [[c.ac, 1], [c.ri, -1]].forEach(function (o) { [0.2, 0.075].forEach(function (lw, n) { q.lineWidth = H * lw; q.globalAlpha = n ? 1 : 0.28; q.strokeStyle = o[0]; q.beginPath(); for (i = 0; i < 24; i++) q[i ? 'lineTo' : 'moveTo'](i * H * 0.62, m + o[1] * (i % 2 ? 0.62 : -0.62) * u); q.stroke(); }); q.lineWidth = H * 0.022; q.strokeStyle = '#fff'; q.stroke(); });
    else if (c.pat === 'marble') for (i = 0; i < 26; i++) { var gold = i % 4 === 0, vx = e * r(), vy = m - u + r() * 2 * u; q.lineWidth = H * (gold ? 0.035 : 0.012 + r() * 0.03); q.strokeStyle = gold ? c.ac : 'rgba(70,74,88,' + (0.18 + r() * 0.4).toFixed(2) + ')'; q.beginPath(); q.moveTo(vx, vy); for (j = 0; j < 5; j++) q.lineTo(vx += H * (0.15 + r() * 0.35), vy += (r() - 0.5) * u * 1.1); q.stroke(); }
    else if (c.pat === 'tiger') for (i = 0; i < 26; i++) { var tx0 = e * (i + 0.2) / 26, th = H * (0.07 + r() * 0.07), td = u * (0.9 + r() * 0.5); poly([[tx0 - th, -m], [tx0 + th, -m], [tx0 + th * 1.5, -u + td * 0.5], [tx0 + th * 2.4, -u + td], [tx0 + th * 0.3, -u + td * 0.55]], i % 2 ? 1 : -1); q.fill(); }
    else if (c.pat === 'rainbow') ['#FF3B4E', '#FF9A1F', '#FFE02E', '#35D45A', '#2FA8FF', '#9A4BFF'].forEach(function (o, n) { var y0 = function (x) { return m + (n - 3) * u * 0.36 + Math.sin(x / H * 1.1) * u * 0.2; }; q.fillStyle = o; q.beginPath(); for (i = 0; i <= 80; i++) q[i ? 'lineTo' : 'moveTo'](e * i / 80, n ? y0(e * i / 80) : 0); q.lineTo(e, H); q.lineTo(0, H); q.closePath(); q.fill(); });
    else if (c.pat === 'beans') for (i = 0; i < 70; i++) { q.save(); q.translate(e * (i + r()) / 70, m + (r() - 0.5) * u * 1.9); q.rotate(r() * 3.14); var br = H * 0.115; q.beginPath(); q.ellipse(0, 0, br * 1.35, br * 0.92, 0, 0, 7); g = q.createLinearGradient(0, -br, 0, br); g.addColorStop(0, '#B8733A'); g.addColorStop(1, '#5A2C10'); q.fillStyle = g; q.fill(); q.lineWidth = H * 0.018; q.strokeStyle = '#1D0D05'; q.stroke(); q.lineWidth = H * 0.026; q.beginPath(); q.moveTo(-br * 1.2, 0); q.bezierCurveTo(-br * 0.4, -br * 0.55, br * 0.4, br * 0.55, br * 1.2, 0); q.stroke(); q.restore(); }
    else if (c.pat === 'crown') { var kw = H * 1.02; for (i = 0; i < e / kw; i++) { var kx = (i + 0.55) * kw; poly([[kx - u, u * 0.62], [kx - u * 1.1, -u * 0.5], [kx - u * 0.5, u * 0.02], [kx, -u * 0.8], [kx + u * 0.5, u * 0.02], [kx + u * 1.1, -u * 0.5], [kx + u, u * 0.62]]); q.fillStyle = c.ac; q.fill(); q.lineWidth = H * 0.018; q.strokeStyle = '#5A2A00'; q.stroke(); [['#FF3B62', 0], ['#3BD4FF', -0.55], ['#3BD4FF', 0.55]].forEach(function (o) { q.fillStyle = o[0]; q.beginPath(); q.arc(kx + o[1] * u, m + u * 0.34, H * 0.042, 0, 7); q.fill(); }); poly([[kx + kw / 2 - H * 0.07, 0], [kx + kw / 2, -H * 0.11], [kx + kw / 2 + H * 0.07, 0], [kx + kw / 2, H * 0.11]]); q.fillStyle = '#FFF0B8'; q.fill(); } }
    else { var sc = H * 0.19; for (i = Math.ceil(e / sc / 0.62); i >= 0; i--) for (j = -2; j < 3; j++) { q.beginPath(); q.arc(i * sc * 0.62, m + (j + (i % 2) / 2) * sc * 0.86, sc * 0.55, 0, 7); g = q.createLinearGradient(i * sc * 0.62 - sc / 2, 0, i * sc * 0.62 + sc / 2, 0); g.addColorStop(0, '#FFF0A0'); g.addColorStop(0.5, '#F6A91C'); g.addColorStop(1, '#C25A06'); q.fillStyle = g; q.fill(); q.lineWidth = H * 0.018; q.strokeStyle = c.ac; q.stroke(); } }
    q.restore();
    // the rings, the joint, the ferrule and the chalked leather
    part(0, 0.014, '#15161A'); part(0.014, 0.022, c.ri); part(0.525, 0.532, c.ri); part(0.532, 0.543, c.bt[1]); part(0.543, 0.55, c.ri); part(0.7, 0.704, c.ri); part(0.963, 0.988, '#FBF7EC'); part(0.988, 1, '#3E86C9');
    // round: lit from above, dark below
    q.save(); body(0, len); q.clip(); for (i = 0; i < 12; i++) { var a = Math.round(len * i / 12), b = i === 11 ? Math.ceil(len) : Math.round(len * (i + 1) / 12), h = half((a + b) / 2); g = q.createLinearGradient(0, m - h, 0, m + h); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(0.2, 'rgba(255,255,255,.72)'); g.addColorStop(0.36, 'rgba(255,255,255,.12)'); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); q.fillStyle = g; q.fillRect(a, 0, b - a, H); } q.restore();
  }
  function cueArt(S, no) { var c = document.createElement('canvas'), k = 2, len = 1.12 * S, H = Math.max(12, 0.082 * S); c.width = Math.round(len * k); c.height = Math.round(H * k); var q = c.getContext('2d'); q.scale(c.width / len, c.height / H); paintCue(q, len, H, no || 0); return { c: c, w: len, h: H }; }
  var CUEP = {};
  function cuePic(no, up) {   // for the pages: lying, or standing with its tip up (the power bar)
    var k = no + (up ? 'u' : ''); if (!CUEP[k]) { var c = document.createElement('canvas'), q = c.getContext('2d'), len = up ? 900 : 760, H = up ? 60 : 50; c.width = up ? H : len; c.height = up ? len : H; if (up) { q.translate(0, len); q.rotate(-1.5708); } paintCue(q, len, H, no); CUEP[k] = c.toDataURL('image/webp', 0.9); } return CUEP[k];
  }
  // ── the scene behind the pages: light bursting over a lit table, badges in the air. Painted once ──
  function hex(q, x, y, r, rot) { q.beginPath(); for (var i = 0; i < 6; i++) { var a = rot + i * 1.0472; q[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } q.closePath(); }
  function badge(q, x, y, r, rot, col, id) {
    var g; q.save(); q.shadowColor = 'rgba(0,10,50,.55)'; q.shadowBlur = r * 0.4; q.shadowOffsetY = r * 0.2; hex(q, x, y, r, rot); q.fillStyle = col[2]; q.fill(); q.restore();
    g = q.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#fff'); g.addColorStop(0.3, col[0]); g.addColorStop(1, col[1]); hex(q, x, y, r * 0.95, rot); q.fillStyle = g; q.fill();
    hex(q, x, y, r * 0.76, rot); q.fillStyle = col[2]; q.fill(); g = q.createLinearGradient(x, y - r * 0.7, x, y + r * 0.7); g.addColorStop(0, col[0]); g.addColorStop(1, col[2]); hex(q, x, y, r * 0.69, rot); q.fillStyle = g; q.fill();
    ballAt(q, id, x, y, r * 0.42, 0.1);
  }
  function ballAt(q, id, x, y, r, lean) { var c = document.createElement('canvas'), M = [1, 0, 0, 0, 1, 0, 0, 0, 1], D = Math.round(r * 2); turn(M, 0.6, 0.5, 0.2, lean || 0); paintBall(c, id, M, D); q.drawImage(c, x - r, y - r, r * 2, r * 2); q.drawImage(blob(64, [[0, 'rgba(255,255,255,.95)'], [0.45, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]), x - r * 0.62, y - r * 0.8, r * 0.75, r * 0.5); }
  var SCENE = '';
  function scene() {
    if (SCENE) return SCENE; var c = document.createElement('canvas'), w = c.width = 1360, h = c.height = 765, q = c.getContext('2d'), g, i, cx = w * 0.5, cy = h * 0.46;
    g = q.createRadialGradient(cx, cy, 20, cx, cy, w * 0.62); g.addColorStop(0, '#7FE4FF'); g.addColorStop(0.22, '#27A4F2'); g.addColorStop(0.6, '#0D4FC0'); g.addColorStop(1, '#071C66'); q.fillStyle = g; q.fillRect(0, 0, w, h);
    for (i = 0; i < 30; i++) { var a = i * 6.2832 / 30 + 0.05, b = a + 0.09 + (i % 3) * 0.03; g = q.createRadialGradient(cx, cy, 60, cx, cy, w * 0.7); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.6, 'rgba(190,235,255,.16)'); g.addColorStop(1, 'rgba(190,235,255,.04)'); q.fillStyle = g; q.beginPath(); q.moveTo(cx, cy); q.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w); q.lineTo(cx + Math.cos(b) * w, cy + Math.sin(b) * w); q.fill(); }
    // printed dots, growing to the corners
    for (var y = 0; y < h; y += 13) for (var x = (y / 13 % 2) * 6.5; x < w; x += 13) { var d = Math.hypot((x - cx) / w, (y - cy) / h) - 0.36; if (d > 0) { q.fillStyle = 'rgba(4,16,84,.34)'; q.beginPath(); q.arc(x, y, Math.min(5.6, d * 20), 0, 7); q.fill(); } }
    // the table's far rail, its cloth to the front edge, a pocket in each corner
    var ty = h * 0.8; q.save(); q.shadowColor = 'rgba(0,8,40,.8)'; q.shadowBlur = 40; q.shadowOffsetY = -6; g = q.createLinearGradient(0, ty - 34, 0, ty + 22); g.addColorStop(0, '#FFCB7D'); g.addColorStop(0.12, '#C96A1E'); g.addColorStop(0.55, '#8A3A0C'); g.addColorStop(1, '#4C1B05'); q.fillStyle = g; q.fillRect(-60, ty - 34, w + 120, 60); q.restore();
    g = q.createLinearGradient(0, ty + 14, 0, h); g.addColorStop(0, '#C2500A'); g.addColorStop(0.14, '#FF9A2E'); g.addColorStop(0.2, '#E46A0C'); g.addColorStop(1, '#8E3204'); q.fillStyle = g; q.fillRect(0, ty + 14, w, h); q.fillStyle = 'rgba(70,20,0,.4)'; q.fillRect(0, ty + 40, w, 5);
    g = q.createRadialGradient(cx, h, 10, cx, h, w * 0.45); g.addColorStop(0, 'rgba(255,226,140,.6)'); g.addColorStop(1, 'rgba(255,200,90,0)'); q.fillStyle = g; q.fillRect(0, ty + 45, w, h);
    for (i = 1; i < 10; i++) { q.fillStyle = '#FFF3CF'; q.save(); q.translate(w * i / 10, ty - 10); q.rotate(0.785); q.fillRect(-4, -4, 8, 8); q.restore(); }
    [0, w].forEach(function (px) { g = q.createRadialGradient(px, ty + 20, 20, px, ty + 20, 92); g.addColorStop(0, '#050201'); g.addColorStop(0.78, '#1D0A04'); g.addColorStop(0.8, '#FFE0A0'); g.addColorStop(0.9, '#C98426'); g.addColorStop(1, '#5C2B08'); q.fillStyle = g; q.beginPath(); q.ellipse(px, ty + 24, 92, 56, 0, 0, 7); q.fill(); });
    [[8, 0.12, 0.915, 44], [1, 0.19, 0.955, 52], [11, 0.87, 0.92, 46], [0, 0.795, 0.965, 50], [3, 0.945, 0.985, 54], [14, 0.05, 0.99, 50]].forEach(function (o) { var bx = w * o[1], by = h * o[2]; q.fillStyle = 'rgba(50,12,0,.5)'; q.beginPath(); q.ellipse(bx + 12, by + o[3] * 0.86, o[3], o[3] * 0.32, 0, 0, 7); q.fill(); ballAt(q, o[0], bx, by, o[3], 0.35); });
    [[0.045, 0.2, 46, 0.2, ['#FFE680', '#F08A00', '#8A3C00'], 8], [0.955, 0.24, 50, -0.15, ['#E9A6FF', '#8E2BE0', '#3A0B78'], 9], [0.03, 0.55, 38, -0.1, ['#8CF6D0', '#0FA36B', '#064B36'], 6], [0.97, 0.58, 36, 0.3, ['#FFA7BE', '#E8265E', '#6C0628'], 7]].forEach(function (b) { badge(q, w * b[0], h * b[1], b[2], b[3], b[4], b[5]); });
    return (SCENE = c.toDataURL('image/webp', 0.86));
  }
  var CUPS = '';
  function cupPic() {   // the gold cup, on its stand, a laurel round it
    if (CUPS) return CUPS; var c = document.createElement('canvas'), q = c.getContext('2d'), g, i; c.width = c.height = 320; q.scale(1.6, 1.6); q.translate(100, 100);
    q.drawImage(blob(128, [[0, 'rgba(255,240,170,.85)'], [0.5, 'rgba(255,200,60,.3)'], [1, 'rgba(255,190,40,0)']]), -100, -104, 200, 200);
    var gold = function (a, b) { var t = q.createLinearGradient(a, 0, b, 0); [[0, '#8A4B00'], [0.14, '#F7B21F'], [0.3, '#FFF7C4'], [0.44, '#FFC933'], [0.72, '#D98000'], [0.88, '#FFD968'], [1, '#7A3E00']].forEach(function (s) { t.addColorStop(s[0], s[1]); }); return t; }, ink = function () { q.lineWidth = 3; q.strokeStyle = '#5A2A00'; q.stroke(); };
    [-1, 1].forEach(function (s) { for (i = 0; i < 8; i++) { var a = 1.95 - i * 0.29, lx = s * Math.cos(a - 1.57) * 0 + s * (30 + 48 * Math.sin(0.35 + i * 0.29)), ly = 74 - i * 17.5; q.save(); q.translate(lx, ly); q.rotate(s * (0.9 - i * 0.17)); q.beginPath(); q.ellipse(0, -6, 5.6, 12.5, 0, 0, 7); g = q.createLinearGradient(-6, 0, 6, 0); g.addColorStop(0, '#C9F27A'); g.addColorStop(1, '#2F8A1E'); q.fillStyle = g; q.fill(); q.lineWidth = 1.6; q.strokeStyle = '#174D10'; q.stroke(); q.restore(); } });
    [-1, 1].forEach(function (s) { q.beginPath(); q.moveTo(s * 34, -48); q.bezierCurveTo(s * 74, -58, s * 70, 2, s * 22, 8); q.lineWidth = 13; q.strokeStyle = '#5A2A00'; q.stroke(); q.lineWidth = 7.5; q.strokeStyle = s < 0 ? '#FFD34A' : '#E79A10'; q.stroke(); });
    q.beginPath(); q.moveTo(-42, -62); q.lineTo(42, -62); q.bezierCurveTo(42, -10, 26, 14, 8, 22); q.lineTo(8, 42); q.lineTo(-8, 42); q.lineTo(-8, 22); q.bezierCurveTo(-26, 14, -42, -10, -42, -62); q.closePath(); q.fillStyle = gold(-42, 42); ink(); q.fill();
    q.beginPath(); q.ellipse(0, -62, 42, 9, 0, 0, 7); q.fillStyle = '#FFF0A8'; ink(); q.fill(); q.beginPath(); q.ellipse(0, -61, 34, 6, 0, 0, 7); q.fillStyle = '#9A5600'; q.fill();
    q.beginPath(); q.roundRect(-24, 40, 48, 12, 4); q.fillStyle = gold(-24, 24); ink(); q.fill(); q.beginPath(); q.roundRect(-33, 52, 66, 24, 5); g = q.createLinearGradient(0, 52, 0, 76); g.addColorStop(0, '#3B4F96'); g.addColorStop(1, '#101A48'); q.fillStyle = g; ink(); q.fill(); q.beginPath(); q.roundRect(-20, 58, 40, 11, 2.5); q.fillStyle = '#FFD75A'; q.fill();
    q.beginPath(); for (i = 0; i < 10; i++) { var t = i * 0.62832 - 1.5708, d = i % 2 ? 8.5 : 19; q[i ? 'lineTo' : 'moveTo'](Math.cos(t) * d, -28 + Math.sin(t) * d); } q.closePath(); q.fillStyle = '#FFFBE0'; q.lineWidth = 3; q.strokeStyle = '#B06A00'; q.lineJoin = 'round'; q.stroke(); q.fill();
    return (CUPS = c.toDataURL('image/webp', 0.92));
  }
  window.MinkaPool = { sim: { rules: rules, levelShot: levelShot, firstMeet: firstMeet, trueAim: trueAim, LEVELS: LEVELS, WORLDS: WORLDS, DAYS: DAYS, goal: goal, chances: chances, legal: legal, rack8: rack8, sideOf: sideOf, RULE: RULE, rng: rng, L: L, W: W, R: R, POCKETS: POCKETS, world: world, strike: strike, step: step, run: run, judge: judge, rack: rack, shots: shots, think: think, after: after, low: low, free: free, freeNear: freeNear, CPU: CPU, gauss: gauss, seedOf: seedOf },
    art: { paintBall: paintBall, axes: axes, blob: blob, table: paintTable, LOOK: LOOK, sprite: sprite, paintCue: paintCue, CUES: CUES, scene: scene, cup: cupPic, cuePic: cuePic } };
  // ── the page's part ──
  var GAME = 'minkaPoolGameV1|', PLAYER = 'minkaPoolPlayerV1', MUTE = 'minkaPoolMute', TIPS = 'minkaPoolTips', BEST = 'minkaPoolBestV1', PATH = 'minkaPoolPathV1', STAT = 'minkaPoolStatV1', CUE = 'minkaPoolCueV1', CUP = 'minkaPoolCupV1', CREW = 'minkaPoolCrewV1', HUSH = 'minkaPoolHush', ROUND = ['Ceturtdaļfināls', 'Pusfināls', 'Fināls'], SHOT = 30, IMG = {}, THUMB = {}, board = null;
  var IC = {
    x: 'M6.4 19 5 17.6 10.6 12 5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6z', find: 'M9.5 3a6.5 6.5 0 0 1 5.2 10.4l5.4 5.4-1.4 1.4-5.4-5.4A6.5 6.5 0 1 1 9.5 3m0 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9',
    stat: 'M4 13h4v7H4zm6-9h4v16h-4zm6 5h4v11h-4z', map: 'm15 5.1-6-2.1-5.5 1.9a.8.8 0 0 0-.5.7v14.6l6-2.3 6 2.1 5.5-1.9a.8.8 0 0 0 .5-.7V2.8zm-5 .4 4 1.4v11.6l-4-1.4zM5 7.1l3-1v11.7l-3 1.2zm14 9.8-3 1V6.3l3-1.2z', cup: 'M19 5h-2V3H7v2H5a2 2 0 0 0-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5 5 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5 5 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7a2 2 0 0 0-2-2M5 8V7h2v3.82C5.84 10.4 5 9.3 5 8m14 0c0 1.3-.84 2.4-2 2.82V7h2z',
    menu: 'M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z', hint: 'M9 21h6v-1H9zm3-19a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2', play: 'M8 5v14l11-7z', again: 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7', cue: 'M20.7 3.3a1 1 0 0 0-1.4 0L3.6 17.6a2 2 0 1 0 2.8 2.8L20.7 4.7a1 1 0 0 0 0-1.4', help: 'M11 18h2v-2h-2zm1-16a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16m0-14a4 4 0 0 0-4 4h2a2 2 0 1 1 4 0c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5a4 4 0 0 0-4-4'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + IC[k] + '"/></svg>'; }
  function btn(k, x, title) { return '<button type="button" class="p9-ib" data-x="' + x + '" title="' + title + '" aria-label="' + title + '">' + svg(k) + '</button>'; }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_e) {} return null; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nice(n) { n = String(n || '').trim(); return n === n.toLocaleUpperCase('lv') ? n.toLocaleLowerCase('lv').replace(/(^|[\s-])(\S)/g, function (m, a, b) { return a + b.toLocaleUpperCase('lv'); }) : n; }
  function short(n) { return n === CPU[BOSS].name ? n : String(n).replace(/^Anonīm(ā|ais) /, '').split(' ')[0]; }
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u202f'); }
  function rigaDay() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now()); }
  function dayNo(d) { return new Date(d + 'T12:00:00Z').getUTCDay(); }
  function starOf(n, i) { return +(((store(PATH) || {})[n] || '')[i] || 0); }
  function isOpen(n, i) { return !i || !!starOf(n, i - 1) || !!starOf(n, i) || i > 1 && !!starOf(n, i - 2); }   // one hard level can be stepped over
  function capi() { var a = window.MinkaApi; return a && typeof a.apiFetch === 'function' && a.getToken && a.getToken() ? a : null; }
  function animals() { try { return (window.MinkaAnimals && window.MinkaAnimals()) || []; } catch (_e) { return []; } }
  // a person's own emoji (a 3D one as its picture), an animal's, a computer player's, else initials
  function botNo(n) { for (var i = 0; i < CPU.length; i++) if (CPU[i].name === n) return i; return -1; }
  function pic(name, raw) {
    if (botNo(name) >= 0) return botImg(botNo(name)); var a = animals().filter(function (x) { return x.name === name; })[0]; if (a) return esc(a.emoji);
    var e = ''; try { e = (window.MinkaEmoji && window.MinkaEmoji.get(raw || name)) || ''; } catch (_e) {}
    if (!e && raw) { try { var c = document.querySelector(':is(#radiographers-duty, #radiologists-duty) .mk-side-card[data-worker="' + CSS.escape(raw) + '"] .mk-emoji-side'); if (c) e = c.textContent.trim(); } catch (_e) {} }
    var E3 = window.MinkaEmoji3D, id = null; try { id = e && E3 && E3.decode ? E3.decode(e) : null; } catch (_e) {}
    if (id) return '<img alt="" draggable="false" src="' + esc(new URL(E3.url(id, 128), location.href).href) + '">';
    var p = name.split(/\s+/);
    return esc(e.replace(/\uDB40[\uDC00-\uDC7F]/g, '') || (p[0].charAt(0) + (p[1] || '').charAt(0)).toUpperCase());
  }
  var TINT = [['#7FE0FF', '#1E62DC'], ['#FFE27A', '#F08414'], ['#B4F58A', '#189A55'], ['#FFB0D2', '#D22C78'], ['#7DF0D8', '#0F8C94'], ['#FFB38A', '#D43A22']];
  function tint(n) { var c = CPU.filter(function (c) { return c.name === n; })[0], h = 0, i; if (!c) for (i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 997; c = c ? c.c : TINT[h % TINT.length]; return 'style="--a:' + c[0] + ';--b:' + c[1] + '"'; }
  function por(n, mood) { return '<i class="p9-por" ' + tint(n) + '>' + (mood && botNo(n) >= 0 ? botImg(botNo(n), mood) : pic(n)) + '</i>'; }   // a face on a burst of its own colour
  // ── the computer players: a drawn face for each feeling, and a tongue of their own ──
  // hd: the head, drawn once in its colours and once more as the blush of anger; bk behind it, md on it, tp over the mouth
  var BOT = [
    { sk: ['#FFEE7A', '#F5B51E'], ln: '#A86A00', br: '#A86A00', ex: 14, ey: 48, er: 8, my: 73, mw: 9, hd: '<circle cx="50" cy="53" r="35"/>', bk: '<path d="M8 58q6-10 12-4l-2 14q-8 2-10-10zM92 58q-6-10-12-4l2 14q8 2 10-10z" fill="#F0A818"/>', tp: '<path d="M41 60l9-5 9 5-9 6z" fill="#FF8420" stroke="#B4500A" stroke-width="1.5"/><path d="M17 38Q20 7 50 6q30 1 33 32l-8-7-8 7-8-8-9 8-9-8-8 8-8-7z" fill="#FFF8EA" stroke="#BFA77A" stroke-width="2"/>' },
    { rest: 'angry', sk: ['#FFD2B4', '#E08E68'], ln: '#7A3A22', br: '#3B2418', bw: 6, ex: 13, ey: 45, er: 7.5, my: 77, mw: 9, hd: '<ellipse cx="50" cy="51" rx="31" ry="37"/>', bk: '<path d="M4 100q4-18 30-20h32q26 2 30 20z" fill="#fff" stroke="#8FA3C4" stroke-width="2"/><path d="M36 82l14 14 14-14" fill="#5FC7C0"/><circle cx="18" cy="53" r="8" fill="#E9A07C"/><circle cx="82" cy="53" r="8" fill="#E9A07C"/><path d="M15 47q-3-14 8-20l3 18zM85 47q3-14-8-20l-3 18z" fill="#9AA0AE"/>', tp: '<ellipse cx="50" cy="57" rx="7" ry="6.5" fill="#E2805E"/><path d="M50 65q-10-7-22 3 11 6 22 0 11 6 22 0-12-10-22-3z" fill="#4A2C1C"/><path d="M20 32q30-14 60 0" fill="none" stroke="#27324E" stroke-width="5"/><circle cx="50" cy="19" r="11.5" fill="#DCE8F6" stroke="#6D809F" stroke-width="3"/><circle cx="50" cy="19" r="3" fill="#27324E"/><path d="M43 16q2-5 7-5" stroke="#fff" stroke-width="2.5" fill="none"/>' },
    { rest: 'smug', sk: ['#EEF5FF', '#93A9C8'], ln: '#3E506E', br: '#6FF3FF', ew: '#6FF3FF', lid: '#14233F', mk: '#6FF3FF', ex: 13, ey: 48, er: 7.5, my: 68, mw: 11, hd: '<rect x="17" y="24" width="66" height="60" rx="14"/>', bk: '<path d="M50 26V10" stroke="#3E506E" stroke-width="4"/><circle cx="50" cy="9" r="6" fill="#FF4D5E" stroke="#8E1220" stroke-width="2"/><rect x="8" y="44" width="12" height="20" rx="4" fill="#6B7F9F"/><rect x="80" y="44" width="12" height="20" rx="4" fill="#6B7F9F"/>', md: '<rect x="24" y="32" width="52" height="45" rx="9" fill="#14233F"/>' },
    { sk: ['#E3E6EE', '#949BAE'], ln: '#4C5266', br: '#4C5266', ex: 13, ey: 49, er: 8, my: 76, mw: 8, hd: '<ellipse cx="50" cy="57" rx="33" ry="32"/>', bk: '<g fill="#A9AFC0" stroke="#4C5266" stroke-width="2"><circle cx="21" cy="25" r="18"/><circle cx="79" cy="25" r="18"/></g><g fill="#FFB3CB"><circle cx="22" cy="26" r="11"/><circle cx="78" cy="26" r="11"/></g>', tp: '<path d="M28 64L8 59M28 69L9 73M72 64l20-5M72 69l19 4" stroke="#4C5266" stroke-width="1.8"/><ellipse cx="50" cy="65" rx="6" ry="4.5" fill="#FF6F9C"/>' },
    { sk: ['#4A5E8C', '#17213C'], ln: '#0A1022', br: '#17213C', ex: 13, ey: 48, er: 7.5, my: 76, mw: 9, hd: '<ellipse cx="50" cy="51" rx="38" ry="41"/>', md: '<g fill="#fff"><ellipse cx="36" cy="51" rx="18" ry="20"/><ellipse cx="64" cy="51" rx="18" ry="20"/><ellipse cx="50" cy="70" rx="25" ry="17"/></g><g fill="#FFB3C7"><circle cx="27" cy="65" r="5"/><circle cx="73" cy="65" r="5"/></g>', tp: '<path d="M40 60l10-5 10 5-10 7z" fill="#FFA21E" stroke="#B4600A" stroke-width="1.5"/>' },
    { rest: 'joy', sk: ['#FFFFFF', '#EBD6CC'], ln: '#8A4A4A', br: '#2456C8', ex: 14, ey: 46, er: 7.5, my: 74, mw: 11, hd: '<circle cx="50" cy="54" r="34"/>', bk: '<g fill="#FF7A1E" stroke="#B4400A" stroke-width="1.5"><circle cx="17" cy="37" r="13"/><circle cx="12" cy="56" r="12"/><circle cx="83" cy="37" r="13"/><circle cx="88" cy="56" r="12"/></g>', md: '<g fill="#7FD3FF"><path d="M36 30l6 16-6 16-6-16zM64 30l6 16-6 16-6-16z"/></g><ellipse cx="50" cy="75" rx="22" ry="11" fill="#FF6673"/>', tp: '<circle cx="50" cy="60" r="8" fill="#F0142E"/><circle cx="47" cy="57" r="2.5" fill="#fff"/><path d="M36 24L52 0l12 23q-14-6-28 1z" fill="#8B4BE8" stroke="#4B1F96" stroke-width="2"/><circle cx="52" cy="3" r="4" fill="#FFD23C"/>' },
    { rest: 'smug', sk: ['#B98253', '#5F391C'], ln: '#38200E', br: '#38200E', ex: 16, ey: 47, er: 10, my: 78, mw: 8, hd: '<path d="M12 8q14 2 22 11 16-5 32 0 8-9 22-11 0 18-3 28 4 8 4 20-4 33-39 33T11 56q0-12 4-20-3-10-3-28z"/>', md: '<g fill="#F8E2B8"><circle cx="34" cy="47" r="17"/><circle cx="66" cy="47" r="17"/><ellipse cx="50" cy="76" rx="18" ry="11"/></g>', tp: '<path d="M43 56h14l-7 13z" fill="#FFA21E" stroke="#A8560A" stroke-width="1.5"/>' },
    { rest: 'smug', sk: ['#8FEB6E', '#23913A'], ln: '#0E4A1E', br: '#0E4A1E', ex: 13, ey: 42, er: 8.5, my: 77, mw: 12, hd: '<path d="M21 44q0-27 29-27t29 27q4 10 1 22-4 24-30 24T20 66q-3-12 1-22z"/>', bk: '<path d="M27 26Q10 20 12 2q6 12 22 15zM73 26Q90 20 88 2q-6 12-22 15z" fill="#FFD23C" stroke="#A86A00" stroke-width="2"/><path d="M12 62L2 52l3 20 12 6zM88 62l10-10-3 20-12 6z" fill="#FFB42E"/>', md: '<ellipse cx="50" cy="72" rx="25" ry="15" fill="#CFF7A8"/>', tp: '<path d="M43 20l7-16 7 16z" fill="#FFD23C" stroke="#A86A00" stroke-width="1.5"/><g fill="#0E4A1E"><ellipse cx="42" cy="63" rx="2.5" ry="2"/><ellipse cx="58" cy="63" rx="2.5" ry="2"/></g>' },
    { rest: 'smug', sk: ['#F7C49A', '#C47F52'], ln: '#5E2E16', br: '#1C1220', bw: 5.5, ex: 13, ey: 49, er: 7.5, my: 73, mw: 10, hd: '<path d="M21 40q0-24 29-24t29 24v18q0 13-11 22-9 9-18 9t-18-9Q21 71 21 58z"/>', bk: '<path d="M3 100q3-16 27-20h40q24 4 27 20z" fill="#2A1147" stroke="#0E0620" stroke-width="2"/><path d="M28 79l-6 21M72 79l6 21" stroke="#FF5AD0" stroke-width="3"/><circle cx="19" cy="55" r="7.5" fill="#D9925F"/><circle cx="81" cy="55" r="7.5" fill="#D9925F"/><circle cx="18" cy="64" r="3" fill="#FFD23C" stroke="#8A5A00"/>', md: '<path d="M24 62q1 26 26 26t26-26q-4 7-13 5-6-3-13-3t-13 3q-9 2-13-5z" fill="#3A2418" opacity=".38"/>', tp: '<path d="M18 44Q12 8 48 7q36-2 34 37-4-6-6-15-24 4-52 0-1 9-6 15z" fill="#1C1220" stroke="#000" stroke-width="1.5"/><path d="M28 17q18-10 40 0" fill="none" stroke="#B45CFF" stroke-width="3"/><path d="M20 27h60" stroke="#FFD23C" stroke-width="3"/><path d="M23 24h24l-3 12q-8 4-17 0zM53 24h24l-4 12q-9 4-17 0z" fill="#26E0FF" stroke="#0A0A18" stroke-width="2.5"/><path d="M28 27l7 0-4 7zM58 27l7 0-4 7z" fill="#fff" opacity=".7"/><path d="M47 60q3 4 6 0" fill="none" stroke="#5E2E16" stroke-width="2.5"/><path d="M30 86q20 16 40 0" fill="none" stroke="#8A5A00" stroke-width="6"/><path d="M30 86q20 16 40 0" fill="none" stroke="#FFD23C" stroke-width="3.5" stroke-dasharray="4 3"/>' }
  ], BOTIM = {};
  // a feeling: e the eyes, p where they look, b the brows (1 angry, -1 sad), m the mouth, r the blush of anger
  var MOOD = { calm: { e: 'o', b: 0, m: 'smile' }, smug: { e: 'half', p: [2, 1], b: 0.35, m: 'smirk' }, think: { e: 'o', p: [3, -4], b: 0.2, up: 3, m: 'flat' }, joy: { e: 'arc', b: 0, up: 2, m: 'grin' }, laugh: { e: 'x', m: 'big', tear: 2 }, angry: { e: 'half', b: 1, m: 'teeth', r: 0.25 }, rage: { e: 'half', b: 1.2, m: 'swear', r: 0.6, fume: 1 }, sad: { e: 'o', p: [0, 3], b: -1, m: 'frown', tear: 1 }, shock: { e: 'wide', b: -0.4, up: 5, m: 'o', sweat: 1 } };
  function botPic(k, mood) {
    var key = k + mood; if (BOTIM[key]) return BOTIM[key]; var F = BOT[k], M = MOOD[mood], ink = '#20130F', l = F.mk || ink, my = F.my, mw = F.mw, h = '', p = M.p || [0, 0];
    [-1, 1].forEach(function (s) {
      var x = 50 + s * F.ex, y = F.ey, r = M.e === 'wide' ? F.er * 1.22 : F.er, t = ' transform="rotate(' + -s * 17 * (M.b || 0) + ' ' + x + ' ' + y + ')"';
      if (M.e === 'arc') h += '<path d="M' + (x - r) + ' ' + (y + 3) + 'Q' + x + ' ' + (y - r * 1.5) + ' ' + (x + r) + ' ' + (y + 3) + '" fill="none" stroke="' + l + '" stroke-width="4.5"/>';
      else if (M.e === 'x') h += '<path d="M' + (x + s * r) + ' ' + (y - r * 0.8) + 'L' + (x - s * r * 0.7) + ' ' + y + 'L' + (x + s * r) + ' ' + (y + r * 0.8) + '" fill="none" stroke="' + l + '" stroke-width="4.5"/>';
      else {
        h += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (F.ew || '#fff') + '" stroke="' + F.ln + '" stroke-width="1.5"/><circle cx="' + (x + p[0]) + '" cy="' + (y + p[1] + (M.e === 'half' ? 1.5 : 0)) + '" r="' + r * (M.e === 'wide' ? 0.3 : 0.52) + '" fill="' + ink + '"/><circle cx="' + (x + p[0] - r * 0.2) + '" cy="' + (y + p[1] - r * 0.12) + '" r="' + r * 0.17 + '" fill="#fff"/>';
        if (M.e === 'half') h += '<path' + t + ' d="M' + (x - r - 1) + ' ' + (y - 1) + 'A' + (r + 1) + ' ' + (r + 1) + ' 0 0 1 ' + (x + r + 1) + ' ' + (y - 1) + 'z" fill="' + (F.lid || F.sk[1]) + '" stroke="' + F.ln + '" stroke-width="1.5"/>';
      }
      if (M.b != null) h += '<path d="M' + (x - r) + ' ' + (y - r - 3) + 'h' + 2 * r + '" transform="rotate(' + -s * 20 * M.b + ' ' + x + ' ' + (y - r - 3) + ') translate(0 ' + (-(M.up || 0) * (mood === 'think' && s < 0 ? 0 : 1)) + ')" stroke="' + F.br + '" stroke-width="' + (F.bw || 4) + '"/>';
    });
    var line = function (d) { return '<path d="' + d + '" fill="none" stroke="' + l + '" stroke-width="3.5"/>'; }, open = function (w, d) { return '<path d="M' + (50 - w) + ' ' + (my - 4) + 'h' + 2 * w + 'q0 ' + d + ' -' + w + ' ' + d + 't-' + w + ' -' + d + 'z" fill="#5E0C1C" stroke="' + l + '" stroke-width="2"/><path d="M' + (50 - w + 2) + ' ' + (my - 3) + 'h' + (2 * w - 4) + 'v3.5h-' + (2 * w - 4) + 'z" fill="#fff"/>'; };
    h += F.tp || '';
    h += { smile: function () { return line('M' + (50 - mw) + ' ' + (my - 2) + 'Q50 ' + (my + 6) + ' ' + (50 + mw) + ' ' + (my - 2)); }, smirk: function () { return line('M' + (50 - mw * 0.7) + ' ' + (my + 1) + 'Q' + (50 + mw * 0.6) + ' ' + (my + 5) + ' ' + (50 + mw * 1.3) + ' ' + (my - 5)); }, flat: function () { return line('M' + (50 - mw * 0.7) + ' ' + (my + 1) + 'L' + (50 + mw * 0.8) + ' ' + (my - 1)); }, frown: function () { return line('M' + (50 - mw) + ' ' + (my + 4) + 'Q50 ' + (my - 6) + ' ' + (50 + mw) + ' ' + (my + 4)); },
      grin: function () { return open(mw + 1, 11); }, big: function () { return open(mw + 5, 17) + '<ellipse cx="50" cy="' + (my + 8) + '" rx="' + mw * 0.55 + '" ry="3.5" fill="#FF6F86"/>'; }, o: function () { return '<ellipse cx="50" cy="' + (my + 2) + '" rx="' + mw * 0.55 + '" ry="7" fill="#5E0C1C" stroke="' + l + '" stroke-width="2"/>'; },
      teeth: function () { var a = 50 - mw - 1, b = 2 * mw + 2; return '<rect x="' + a + '" y="' + (my - 4) + '" width="' + b + '" height="10" rx="4" fill="#fff" stroke="' + ink + '" stroke-width="2.5"/><path d="M' + a + ' ' + (my + 1) + 'h' + b + 'M' + (a + b / 4) + ' ' + (my - 4) + 'v10M50 ' + (my - 4) + 'v10M' + (a + b * 0.75) + ' ' + (my - 4) + 'v10" stroke="' + ink + '" stroke-width="1.5"/>'; },
      swear: function () { return '<rect x="22" y="' + (my - 8) + '" width="56" height="18" rx="6" fill="#15101C" stroke="#fff" stroke-width="1.5"/><text x="50" y="' + (my + 6) + '" text-anchor="middle" font-family="Arial,sans-serif" font-size="15" font-weight="900" fill="#fff">#@%!</text>'; } }[M.m]();
    if (M.tear) h += [-1, 1].slice(0, M.tear).map(function (s) { var x = 50 + s * (F.ex + F.er), y = F.ey + F.er; return '<path d="M' + x + ' ' + y + 'q-6 9 0 12 6-3 0-12z" fill="#5CC8FF" stroke="#1E7CC8" stroke-width="1.2"/>'; }).join('');
    if (M.sweat) h += '<path d="M86 14q-8 12 0 16 8-4 0-16z" fill="#5CC8FF" stroke="#1E7CC8" stroke-width="1.5"/>';
    if (M.fume) h += '<g fill="#fff" stroke="#8a93a8" stroke-width="1.5"><circle cx="7" cy="38" r="6"/><circle cx="3" cy="28" r="4"/><circle cx="93" cy="38" r="6"/><circle cx="97" cy="28" r="4"/></g>' + ['#fff" stroke-width="7.5', '#E0102A" stroke-width="3.5'].map(function (c) { return '<path d="M76 8v8h-8M82 8v8h8M76 30v-8h-8M82 30v-8h8" fill="none" stroke="' + c + '"/>'; }).join('');
    var g = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200" stroke-linecap="round" stroke-linejoin="round"><radialGradient id="a" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="' + F.sk[0] + '"/><stop offset="1" stop-color="' + F.sk[1] + '"/></radialGradient>' + (F.bk || '') + '<g fill="url(#a)" stroke="' + F.ln + '" stroke-width="2.5">' + F.hd + '</g>' + (F.md || '') + (M.r ? '<g fill="#F01020" opacity="' + M.r + '">' + F.hd + '</g>' : '') + h + '</svg>';
    return (BOTIM[key] = 'data:image/svg+xml,' + encodeURIComponent(g));
  }
  function botImg(k, mood) { return '<img class="p9-bot" alt="" draggable="false" src="' + botPic(k, mood || BOT[k].rest || 'calm') + '">'; }
  // what they say, by what has just happened: theirs, and what any of them may say (y…: the person did it)
  var WORDS = {
    start: 'Nu ko, sākam!|Šodien tevi noslaucīšu.|Tikai bez asarām, labi?', think: 'Klusē, es domāju!|Kur te bija tā luza…|Tūlīt būs smuki.',
    pot: 'Luzā!|Tā to dara!|Nākamā, lūdzu!|Šito liec rāmītī.', run: 'Es vēl pat neesmu iesilis!|Apsēdies, te būs ilgi.|Skaties un mācies!',
    miss: 'Kikss! Krīts beidzies!|Galds ir šķībs!|Vējš nopūta!|Tu elpo pārāk skaļi!|Šitā neskaitās!|Vistas zalupa, garām!', foul: 'Ups…|Tiesnesi uz ziepēm!|Šis galds mani ienīst!', white: 'Svojaks… Baltā aizpeldēja.|Baltā pati gribēja!',
    ypot: 'Ti čiter, čiter!|Paveicās.|Nu nu, profesionālis.|Otrreiz tā nesanāks.|Vistas zalupa, iekrita!', yluck: 'Fuksis! Tīrs fuksis!|Ti čiter! Tā nebija domāts!|Atzīsties, netīšām!|Fuksis skaitās, bet kauns paliek.', yrun: 'Pašol tu…!|Čiters! Atņemiet nūju!|Beidz! Atstāj man arī!|Ti čiter, čiter, ČITER!',
    ymiss: 'Ha! Vistas zalupa!|Luza ir tur, kur caurums.|Nūju tur aiz otra gala.|Vecmāmiņa sit labāk.|Paldies, tālāk es pats.|Cik smuki garām!', yfoul: 'Sods! Paldies, paldies!|Noteikumus lasīji?|Ne tā bumba! Brilles vajag?', ywhite: 'Svojaks! Paldies par dāvanu!|Baltā nirst, ūdens silts!',
    wait: 'Sit taču!|Tu tur aizmigi?|Es jau kafiju izdzēru.|Bumbas noveco, sit!', late: 'Laiks! Pamosties!|Nogulēji sitienu!', win: 'Nāc vēl, iemācīšu!|Vistas zalupa, viegli!', lose: 'Revanšu! Tūlīt!|Ti čiter, čiter, čiter!|Es tev ļāvu uzvarēt!'
  }, OWN = [
    { start: 'Čiep! Kurš gals jātur?|Čau! Es šodien pirmoreiz!', pot: 'Čiep! Pati iekrita!|Mammu, skaties!', miss: 'Čiep… garām.|Es vēl mācos!', ypot: 'Vau! Kā tu tā?', win: 'Es uzvarēju?! Čiep!', lose: 'Čiep! Pateikšu mammai!' },
    { start: 'Dr. Zalupa pieņem. Nākamais!|Nu ko, vistas zalupa, sākam procedūru.|Nosūtījums ir? Nav? Tad ciet bez tā!', think: 'Klusē, operēju!|Dziļi ieelpo. Neelpo!|Māsiņ, nūju!', pot: 'Luzā kā klizma!|Diagnoze: tev cauri!|Viena tablete iekšā.|Raksti slimības vēsturē!', run: 'Malā, vistas zalupa, profesors strādā!|Tev jau vajag reanimāciju!|Vēl viena, un tu esi izrakstīts!',
      miss: 'Pašol tu… bumba tāda!|Johaidī! Kurš te elpoja?!|Vistas zalupas, nevis bumbas!|Kikss, bļin! Kas ziepēja krītu?!|Ēdriķ kociņ! Galds jāamputē!', foul: 'Kas par sū… par galdu?!|Es šito neparakstīšu!|Pašol tu… ar taviem noteikumiem!', white: 'Svojaks! Lai to velns parauj!|Balto uz rentgenu! Tūlīt!',
      ypot: 'Ti čiter, čiter!|Paveicās, vistas zalupa.|Ko?! Parādi rokas!|Dopinga analīzes! Tūlīt!', yluck: 'Fuksis! Tīrs fuksis, vistas zalupa!|Pašol tu… ar tādu fuksi!|Ti čiter! To pat dators neredzēja!', yrun: 'PAŠOL TU… ar savu sēriju!|Trenējies darba laikā, ko?!|Čiter! Čiter! Zvanu inspekcijai!',
      ymiss: 'Rokas uz rentgenu! Abas!|Izrakstu brilles un klizmu.|Diagnoze: divas kreisās rokas.|Vistas zalupa, tas bija sitiens?!', yfoul: 'Sods! Un klizma!|Vistas zalupa, ne tā bumba!', ywhite: 'Svojaks! Balto trīs reizes dienā!|Balto norīja. Vajag kontrasvielu.', wait: 'Rinda gaida, vistas zalupa!|Pulss tev vēl ir?|Sit, kamēr nav pusdienlaiks!', late: 'Laiks! Pacients aizmidzis.',
      win: 'Izrakstīts! Nākamais!|Vistas zalupa, operācija izdevās!', lose: 'PAŠOL TU… REVANŠU!|Čiter! Atņemšu slimības lapu!|Vistas zalupa… labi, uzvarēji.' },
    { start: 'Sistēma gatava. Tu ne.', think: 'Rēķinu 14 miljonus variantu.|Ielādēju pazemojumu… 99 %', pot: 'Bīp. Luza.|Precizitāte: apvainojoša.', miss: 'Kļūda 404: luza nav atrasta.|Vainīgs atjauninājums!', ypot: 'Aizdomīga darbība. Čiters?', ymiss: 'Cilvēka kļūda. Kā parasti.', win: 'Cilvēks izslēgts. Bīp.', lose: 'Neiespējami. Pārstartējos.' },
    { start: 'Pīk! Spēlējam uz sieru!', pot: 'Pīk! Alā iekšā!', miss: 'Pīk! Nūja garāka par mani!', ypot: 'Zaglis! Tā bija mana ala!', ymiss: 'Pīk, pīk, pīk! Garām!', win: 'Siers ir mans!', lose: 'Ņem savu sieru un ej!' },
    { start: 'Te ir par siltu. Sākam!', pot: 'Auksti un precīzi.', miss: 'Paslīdēju!|Spārni slīd!', ypot: 'Čiters! Tev ir pirksti!', ymiss: 'Brr, cik auksts sitiens.', win: 'Peldi mājās!', lose: 'Eju atdzist.' },
    { start: 'Cirks atvērts! Galvenais numurs: tu.', pot: 'Tadā! Aplausus!', run: 'Cirks aizbrauca, es paliku!', miss: 'Tas bija joks! Tiešām!', ypot: 'Ei! Jokus te taisu es!', ymiss: 'Un klauns te esmu es?!', win: 'Biļešu naudu neatdodam!', lose: 'Nav smieklīgi. Nemaz.' },
    { start: 'Ū-hū! Nakts maiņa ir mana.', think: 'Ū… neguļu, domāju.', pot: 'Tumsā redzu, luzu arī.', miss: 'Kurš ieslēdza gaismu?!', ypot: 'Ū?! Čiters!', ymiss: 'Ū-hū-hū! Ej pagulēt.', wait: 'Līdz rītam sitīsi?', win: 'Ar labu nakti!', lose: 'Neskaitās! Es te jau 24 stundas!' },
    { start: 'Rrr! Mans galds, mans zelts!', pot: 'Sadega luzā!', miss: 'Aizsvilās nūja!', ypot: 'Zagļus es apēdu!', ymiss: 'Ha! Pat olu neiesistu!', win: 'Vēl viena pelnu kaudzīte.', lose: 'Rrr! Ņem zeltu un pazūdi!' },
    { start: 'Klubs atvērts! Ieeja caur luzu.|Nu, brāl, fejskontroli izgāji. Tikko.|Es šeit esmu katru vakaru. Tu esi pirmoreiz.', think: 'Pagaidi, jūtu ritmu.|Klusāk ar basiem, es domāju!|Turi manu kokteili.', pot: 'Drops! Luzā!|VIP galdiņš, lūdzu!|Rokas gaisā!|Šito uz mana rēķina.', run: 'Šovakar es dejoju, tu maksā!|Deju grīda ir mana!|Dīdžej, skaļāk! Man iet!',
      miss: 'Bļin, bass nogrūda nūju!|Dīdžej, kas tas bija?!|Pašol tu… lipīgā grīda!|Kikss! Tas kokteilis bija lieks.', foul: 'Apsargs! Izved šito galdu!|Tas ir tāds deju solis!', white: 'Svojaks! Baltā aizgāja uz bāru.|Baltā aizbrauca ar taksi!', ypot: 'Ti čiter! Kas tevi vispār ielaida?|Paveicās, brāl.|Vistas zalupa, iekrita!', yluck: 'Fuksis! Tā pat mans dīdžejs nemāk!|Ti čiter! Tu taču citur tēmēji!', yrun: 'Čiter, čiter! Apsargs!|Pašol tu… no mana kluba!|Brāl, atstāj arī citiem!',
      ymiss: 'Ha! Ej labāk padejo.|Garām, kā pēdējais trolejbuss!|Ar tādu sitienu tikai garderobē.', yfoul: 'Sods! Tu esi melnajā sarakstā.|Fejskontrole! Ne tā bumba!', ywhite: 'Baltā izmesta no kluba!|Svojaks! Paldies, brāl!', wait: 'Brāl, sešos klubs ver ciet!|Sit, dziesma jau beidzas!', late: 'Laiks! Gaismas iedegtas, visi mājās.', win: 'Ballīte beigusies, brāl!|Garderobe pa labi.', lose: 'Labi, tev VIP karte. Revanšu!|Ti čiter! Rīt nāc atkal!' }
  ], FEEL = { start: 'smug', think: 'think', pot: 'joy', run: 'laugh', miss: 'angry', foul: 'rage', white: 'shock', ypot: 'angry', yluck: 'shock', yrun: 'rage', ymiss: 'laugh', yfoul: 'joy', ywhite: 'laugh', wait: 'think', late: 'laugh', win: 'laugh', lose: 'sad' };
  function loadBoard() {
    var a = capi(); if (!a) return Promise.resolve(board);
    return a.apiFetch('/api/pool/players').then(function (r) { return r.json(); }).then(function (d) { return (board = d && d.ok ? d : board); }, function () { return board; });
  }

  var CSSTXT = '.p9{position:absolute;inset:0;container-type:size;overflow:hidden;color:#F6F1E6;font:600 13px/1.25 Inter,system-ui,sans-serif;background:#0b1122;user-select:none;-webkit-user-select:none;outline:none;border-radius:14px}'
    + '.p9 :is(b,h3,p,ol,ul){margin:0;padding:0}.p9 button{font:inherit;color:inherit;cursor:pointer;border:0;touch-action:manipulation}.p9 svg{width:18px;height:18px;fill:currentColor;display:block}'
    + '.p9-view{position:absolute;inset:0;transform-origin:0 0}.p9-view canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.p9-d{touch-action:none;cursor:crosshair}.p9-d.is-hand{cursor:grab}.p9-d.is-wait{cursor:default}'
    + '.p9-bar{position:absolute;left:6px;right:112px;top:5px;height:48px;display:flex;align-items:center;gap:8px;z-index:2;pointer-events:none}.p9-bar>*{pointer-events:auto}.p9-hud{flex:1;min-width:0;max-width:680px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:10px}'
    + '.p9-pl{display:flex;align-items:center;gap:9px;min-width:0;height:44px;padding-left:12px;border-radius:14px;background:linear-gradient(90deg,#0000,#0008);transition:opacity .25s;opacity:.72}.p9-pl.is-r{flex-direction:row-reverse;text-align:right;padding:0 12px 0 0;background:linear-gradient(270deg,#0000,#0008)}.p9-pl.is-on{opacity:1}.p9-pl.is-r .p9-nm{flex-direction:row-reverse}.p9-pl.is-r .p9-bs{justify-content:flex-end}'
    + '.p9-pl>div{flex:1;min-width:0}.p9-pl>i{order:2;flex:none;position:relative;width:44px;height:44px;border-radius:12px;font-style:normal;background:#ffffff26}.p9-pl.is-r>i{order:0}.p9-pl.is-on>i{background:conic-gradient(var(--tc,#62E26C) calc(var(--t,1)*1turn),#ffffff2e 0)}.p9-pl>i s{position:absolute;inset:3px;border-radius:9px;display:grid;place-items:center;overflow:hidden;text-decoration:none;background:linear-gradient(#2c3a5c,#161e35);font:700 14px/1 Inter,system-ui}.p9-pl>i s:not(:has(img)){font-size:23px}.p9-pl>i s.is-tx{font-size:14px!important}.p9-pl>i img{width:92%;height:92%;object-fit:contain}'
    + '.p9-nm{display:flex;align-items:baseline;justify-content:space-between;gap:8px;line-height:17px}.p9-nm span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px;font-weight:700}.p9-nm b{font:800 14px/17px Inter,system-ui;font-variant-numeric:tabular-nums;color:#FFD873}'
    + '.p9-bs{display:flex;gap:3px;margin-top:4px;height:16px;align-items:center;font-size:11.5px;font-weight:600;color:#ffffffc9;white-space:nowrap;overflow:hidden}.p9-bs :is(img,u){flex:none;width:16px;height:16px;border-radius:50%;box-shadow:0 1px 3px #000a}.p9-bs u{background:#0006;box-shadow:inset 0 1px 3px #000,0 0 0 1px #ffffff1a}.p9-bs .is-out{opacity:.22;filter:grayscale(1)}'
    + '.p9-mid{min-width:52px;height:44px;box-sizing:border-box;padding:0 8px;border-radius:12px;display:grid;place-content:center;justify-items:center;background:linear-gradient(#141b30,#080c18);box-shadow:inset 0 0 0 1px #ffffff2b;text-align:center}.p9-mid b{font:800 20px/22px Inter,system-ui;font-variant-numeric:tabular-nums;color:#FFD873}.p9-mid small{font-size:10.5px;line-height:12px;font-weight:600;color:#ffffffb5}.p9-mid.is-low b{color:#FF6B5E}'
    + '.p9-ib{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:#0b1020d9;box-shadow:inset 0 0 0 1px #ffffff2b;transition:background-color .15s}.p9-ib:hover{background:#2b3757}.p9-bar .p9-ib{width:42px;height:42px;border-radius:12px;background:linear-gradient(#4fc65a,#1f8f3a);box-shadow:inset 0 1px 0 #ffffff80,0 2px 5px #0008}.p9-bar .p9-ib:hover{filter:brightness(1.12)}.p9-bar .p9-ib svg{width:24px;height:24px}'
    + '.p9-panel{position:absolute;z-index:1;display:flex;align-items:center;justify-content:center;gap:14px;box-sizing:border-box;padding:6px 10px;pointer-events:none}.p9-panel>*{pointer-events:auto}.p9.is-side .p9-panel{flex-direction:column;gap:12px;padding:6px 4px}'
    + '.p9-tray{position:absolute;z-index:1;display:flex;flex-direction:column-reverse;justify-content:flex-start;align-items:center;gap:1px;box-sizing:border-box;padding:4px 0;border-radius:0 16px 16px 16px;border:2px solid;border-color:#b9c3d6 #6d788f #7d889e #b9c3d6;background:linear-gradient(90deg,#0009,#0004 45%,#0009);box-shadow:inset 0 0 6px #000,0 2px 6px #0007}.p9-tray img{flex:none;width:calc(100% - 4px);border-radius:50%}.p9-tray img.is-new{animation:p9-drop .5s cubic-bezier(.5,0,.8,.6)}.p9:not(.is-side) .p9-tray{position:static;flex-direction:row;height:var(--b,24px);width:100%;padding:0 4px;border-radius:14px;gap:1px}.p9:not(.is-side) .p9-tray img{width:auto;height:calc(100% - 3px)}.p9:not(.is-side) .p9-tray img.is-new{animation-name:p9-dropx}@keyframes p9-drop{0%{translate:0 -260px;opacity:0}20%{opacity:1}}@keyframes p9-dropx{0%{translate:180px 0;opacity:0}20%{opacity:1}}.p9.no-tray .p9-tray{display:none}'
    + '.p9-lens{flex:none;width:var(--l,110px);height:var(--l,110px);border-radius:50%;box-shadow:0 0 0 2px #0b1020,0 0 0 5px #a9b4c9,0 0 0 6px #3c465c,0 6px 16px #000a;background:#123A41}'
    + '.p9-spin{flex:none;position:relative;width:var(--s,70px);height:var(--s,70px);border-radius:50%;background:radial-gradient(circle at 38% 28%,#fff 0 10%,#F4F2EC 42%,#C2C0BC 80%,#85848a);box-shadow:0 0 0 2px #0b1020,0 0 0 4px #7d889e,0 5px 12px #0009;touch-action:none;cursor:pointer}'
    + '.p9-spin u{position:absolute;z-index:1;left:50%;top:50%;width:26%;height:26%;margin:-13%;box-sizing:border-box;border-radius:50%;border:max(2px,.2em) solid #D7263D;background:#D7263D33;transform:translate(calc(var(--x,0)*130%),calc(var(--y,0)*-130%))}.p9-spin.is-bot{box-shadow:0 0 0 2px #0b1020,0 0 0 5px #ffd23c,0 0 18px 4px #ffb400b0}.p9-spin.is-bot u{background:#D7263D}'
    + '.p9-ctl{display:flex;flex-direction:column;gap:8px;min-width:0;width:var(--c,220px)}.p9-tip{min-height:32px;display:grid;align-content:center;text-align:center;font-size:12.5px;line-height:16px;color:#EEF3FF;text-shadow:0 1px 3px #000;text-wrap:balance}'
    + '.p9-pow{position:absolute;z-index:1;box-sizing:border-box;padding:4px;border-radius:9px;background:linear-gradient(90deg,#8b96ab,#cdd5e3 45%,#6d788f);box-shadow:0 3px 9px #0009;touch-action:none;cursor:ns-resize}.p9-pow::before{content:"";position:absolute;inset:4px;border-radius:5px;background:repeating-linear-gradient(#0000 0 calc(20% - 1.5px),#0007 0 20%),linear-gradient(90deg,#0006,#0000 40%,#0006),linear-gradient(#8f9a2e,#d9b325 30%,#e07a1f 62%,#b3201a);filter:brightness(.55)}.p9-pow::after{content:"";position:absolute;inset:4px;border-radius:5px;background:linear-gradient(#a8c73a,#ffd23c 30%,#ff8a24 62%,#ff3526);clip-path:inset(0 0 calc(100% - var(--p,0)*100%) 0)}'
    + '.p9-pow i{position:absolute;z-index:1;left:50%;top:3%;height:94%;width:30%;max-width:11px;translate:-50% 0;border-radius:3px 3px 4px 4px;clip-path:polygon(28% 0,72% 0,100% 100%,0 100%);background:linear-gradient(90deg,#0005,#fff7 32%,#0000 55%,#0007),linear-gradient(#3E86C9 0 1.6%,#F8F3E6 0 5%,#E9C48C 0 56%,#F2E6CC 0 57%,#5a1d16 0 66%,#E3B656 0 67%,#1c1e26 0 84%,#E3B656 0 85%,#4A1420 0);transform:translateY(calc(var(--p,0)*56%));filter:drop-shadow(1px 1px 1px #0009)}.p9-pow{overflow:hidden}'
    + '.p9-pow u{position:absolute;z-index:2;left:2px;right:2px;height:4px;margin-top:-2px;border-radius:2px;background:#fff;box-shadow:0 0 6px #fff;top:calc(4px + var(--h,0)*(100% - 8px));display:none}.p9-pow.has-h u{display:block}.p9-pow span{position:absolute;z-index:2;left:0;right:0;bottom:6px;text-align:center;font:800 11px/1 Inter,system-ui;text-shadow:0 1px 2px #000,0 0 4px #000}'
    + '.p9-hint{height:36px;border-radius:12px;background:linear-gradient(#ffd766,#e29a1c);box-shadow:inset 0 1px 0 #ffffff90,0 2px 5px #0007;color:#2b1c03!important;font-weight:750!important;display:flex;align-items:center;justify-content:center;gap:6px;transition:filter .15s}.p9-hint:hover{filter:brightness(1.08)}.p9-hint:disabled{opacity:.35;cursor:default}'
    + '.p9-toast{position:absolute;z-index:3;left:var(--tx,50%);top:var(--ty,40%);translate:-50% -50%;scale:.9;padding:10px 20px;border-radius:14px;background:#0a0f1df2;box-shadow:0 8px 28px #000a,inset 0 0 0 1px #ffffff33;font-size:15px;font-weight:700;text-align:center;width:max-content;max-width:86%;box-sizing:border-box;opacity:0;pointer-events:none;transition:opacity .2s,scale .25s;text-wrap:balance}.p9-toast.on{opacity:1;scale:1}.p9-toast.is-bad{box-shadow:0 8px 28px #000a,inset 0 0 0 2px #E5484D}.p9-toast small{display:block;font-size:13px;font-weight:600;color:#ffffffcc;margin-top:3px}'
    + '.p9-over{position:absolute;inset:0;z-index:4;display:grid;place-items:center;padding:52px 10px 10px;box-sizing:border-box;background:#050810b0}'
    + '.p9-card{width:min(100%,420px);max-height:100%;box-sizing:border-box;overflow:auto;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent;padding:18px;border-radius:20px;background:linear-gradient(#1d2844,#0e1426);box-shadow:0 18px 50px #000b,inset 0 1px 0 #ffffff38,inset 0 0 0 1px #ffffff1c;display:flex;flex-direction:column;gap:12px;outline:none}.p9-card.is-wide{width:min(100%,600px)}.p9-card h3{font:800 20px/1.15 Inter,system-ui;text-align:center;text-wrap:balance}.p9-head{display:flex;align-items:center;gap:10px}.p9-head h3{flex:1;text-align:left}.p9-head em{font:800 15px/1 Inter,system-ui;color:#FFD873;font-variant-numeric:tabular-nums}'
    + '.p9-faces{display:grid;grid-template-columns:repeat(auto-fit,minmax(68px,1fr));gap:8px}.p9-face{display:flex;flex-direction:column;align-items:center;gap:5px;padding:6px 2px;border-radius:16px;background:none;min-width:0}.p9-face:hover{background:#ffffff14}.p9-face i,.p9-row i,.p9-pod i{display:grid;place-items:center;flex:none;font-style:normal;border-radius:50%;background:#ffffff1a;overflow:hidden;width:52px;height:52px;font:700 24px/1 Inter,system-ui}.p9-face i img,.p9-row i img,.p9-pod i img{width:86%;height:86%;object-fit:contain}.p9-face span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px}'
    + '.p9-line{display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap}.p9-pill{min-height:40px;padding:0 16px;border-radius:20px;background:#ffffff1c;display:inline-flex;align-items:center;justify-content:center;gap:8px;font-weight:700!important}.p9-pill:hover{background:#ffffff30}.p9-pill.is-go{background:#EDBE55;color:#2b1c03!important}.p9-pill.is-go:hover{background:#F8D27A}.p9-line .p9-ib{width:40px;height:40px;background:#ffffff1c}'
    + '.p9-mode{display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:12px;text-align:left;padding:11px 14px;border-radius:18px;background:#ffffff12;box-shadow:inset 0 0 0 1px #ffffff14}.p9-mode:is(button):hover{background:#ffffff24}.p9-mode>i{font:700 30px/1 Inter,system-ui;font-style:normal;text-align:center}.p9-mode b{display:block;font-size:15px}.p9-mode small{display:block;font-size:12px;line-height:15px;font-weight:500;color:#ffffffc4}.p9-mode em{font-style:normal;font-weight:800;color:#F5CC6B;font-variant-numeric:tabular-nums}'
    + '.p9-lv{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.p9-lv button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 2px;border-radius:16px;background:#ffffff12;box-shadow:inset 0 0 0 1px #ffffff14;font-size:12.5px;min-width:0}.p9-lv button:hover{background:#ffffff28}.p9-lv i{font:700 25px/1.1 Inter,system-ui;font-style:normal}.p9-lv small{font-size:11px;font-weight:500;color:#ffffffb8}'
    + '.p9-hero{position:relative;height:104px;border-radius:16px;overflow:hidden;text-align:left;padding:0 16px!important;background:#0b1020 100% 45%/72%;box-shadow:inset 0 0 0 1px #ffffff30}.p9-hero::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0b1326 30%,#0b1326b0 55%,#0b132600);transition:opacity .2s}.p9-hero:hover::before{opacity:.85}.p9-hero>span{position:relative;display:grid;gap:4px}.p9-hero b{font:800 21px/1.1 Inter,system-ui}.p9-hero small{font-size:12.5px;font-weight:600;color:#ffffffd0}.p9-hero em{font:800 14px/1 Inter,system-ui;color:#FFD873}'
    + '.p9-worlds{display:grid;grid-template-columns:repeat(5,1fr);gap:7px}.p9-worlds button{min-width:0;padding:0;border-radius:10px;overflow:hidden;background:#ffffff12;font-size:12px;line-height:22px;opacity:.72;box-shadow:inset 0 0 0 1px #ffffff1c}.p9-worlds img{display:block;width:100%}.p9-worlds button:hover{opacity:.95}.p9-worlds [aria-pressed=true]{opacity:1;box-shadow:0 0 0 2px #FFD873}.p9-worlds span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 3px}'
    + '.p9-map{position:relative;border-radius:12px;overflow:hidden}.p9-map>img{display:block;width:100%}.p9-lvl{position:absolute;width:15%;translate:-50% -50%;padding:0;background:none;display:grid;justify-items:center;gap:2px;filter:drop-shadow(0 4px 5px #0009)}.p9-lvl img{width:72%;transition:scale .15s}.p9-lvl:not(:disabled):hover img{scale:1.12}.p9-lvl span{font:800 clamp(9px,2.6cqw,14px)/1 Inter,system-ui;letter-spacing:1px;color:#FFD23C;text-shadow:0 1px 2px #000,0 0 3px #000}.p9-lvl span u{text-decoration:none;color:#0009;text-shadow:none}.p9-lvl:disabled{cursor:default}.p9-lvl:disabled img{filter:grayscale(1) brightness(.5)}.p9-lvl.is-now img{animation:p9-now 1.6s ease-in-out 3}@keyframes p9-now{50%{scale:1.14}}.p9-lvl i{position:absolute;right:4%;top:-8%;font-style:normal;font-size:clamp(15px,4.6cqw,27px)}'
    + '.p9-what{min-height:34px;display:grid;align-content:center;text-align:center;font-size:13px;line-height:17px;font-weight:600;color:#ffffffd8;text-wrap:balance}.p9-stars{display:flex;justify-content:center;gap:6px;font-size:46px;line-height:1;color:#FFD23C;text-shadow:0 3px 8px #000a}.p9-stars u{text-decoration:none;color:#ffffff24;text-shadow:none}.p9-stars b{animation:p9-pop .5s cubic-bezier(.2,1.6,.4,1) backwards}.p9-stars b:nth-child(2){animation-delay:.22s}.p9-stars b:nth-child(3){animation-delay:.44s}'
    + '.p9-find{height:40px;flex:1;min-width:0;border:0;border-radius:20px;padding:0 16px;background:#ffffff1c;color:inherit;font:inherit;outline-offset:2px}.p9-list{overflow:auto;min-height:90px;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent}.p9-row{display:grid;grid-template-columns:38px 1fr;align-items:center;gap:10px;width:100%;padding:5px 8px;border-radius:14px;background:none;text-align:left}.p9-row:hover{background:#ffffff18}.p9-row i{width:36px;height:36px;font-size:18px}.p9-row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.p9-tabs{display:grid;grid-template-columns:repeat(4,1fr);padding:3px;border-radius:18px;background:#0006}.p9-tabs button{height:32px;border-radius:16px;background:none;font-size:12.5px}.p9-tabs [aria-pressed=true]{background:#EDBE55;color:#2b1c03}'
    + '.p9-pod{display:grid;grid-template-columns:1fr 1.15fr 1fr;align-items:end;gap:6px;text-align:center}.p9-pod div{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;border-radius:16px 16px 6px 6px;padding:8px 4px 7px;background:linear-gradient(#ffffff1f,#ffffff08)}.p9-pod div:nth-child(2){padding-bottom:20px;background:linear-gradient(#a9772bb0,#ffffff0a)}.p9-pod i{width:46px;height:46px;font-size:24px}.p9-pod div:nth-child(2) i{width:60px;height:60px;font-size:32px;box-shadow:0 0 0 3px #EDBE55}.p9-pod span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}.p9-pod b{font-variant-numeric:tabular-nums;color:#F5CC6B}'
    + '.p9-board{list-style:none}.p9-board li{display:grid;grid-template-columns:24px 34px 1fr auto;gap:9px;align-items:center;padding:4px 10px 4px 4px;border-radius:14px}.p9-board li.is-me{background:#EDBE5533;box-shadow:inset 0 0 0 1px #EDBE5599}.p9-board li>b{text-align:right;color:#ffffff9e;font-size:12px}.p9-board i{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:#ffffff1a;font:700 16px/1 Inter,system-ui;font-style:normal}.p9-board i img{width:86%;height:86%;object-fit:contain}.p9-board span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p9-board em{font-style:normal;font-weight:800;font-variant-numeric:tabular-nums;text-align:right}.p9-board em small{display:block;font-size:10.5px;font-weight:500;color:#ffffffa8}.p9-none{text-align:center;padding:18px 0;color:#ffffffb0}'
    + '.p9-end{text-align:center}.p9-end>i{align-self:center;display:grid;place-items:center;width:84px;height:84px;font:700 54px/1 Inter,system-ui;font-style:normal;animation:p9-pop .6s cubic-bezier(.2,1.6,.4,1)}.p9-end>i img{width:100%;height:100%;object-fit:contain}.p9-end .p9-big{font:800 40px/1 Inter,system-ui;color:#F5CC6B;font-variant-numeric:tabular-nums}.p9-sum{display:grid;grid-template-columns:1fr auto;gap:4px 16px;text-align:left;font-weight:500;font-size:13px}.p9-sum b{font-variant-numeric:tabular-nums;text-align:right}@keyframes p9-pop{0%{scale:.2;opacity:0}}'
    + '.p9-help{display:grid;gap:9px;font-weight:500;line-height:1.4;font-size:13.5px}.p9-help b{color:#F5CC6B}.p9.is-cover :is(.p9-bar,.p9-panel,.p9-toast){visibility:hidden}'
    + '.p9-card{border:2px solid transparent;border-radius:16px;background:linear-gradient(#1b2745,#0d1428) padding-box,linear-gradient(#b9c4dc,#4c587a 45%,#7d8aab) border-box}'
    + '.p9-pill{border-radius:10px;background:linear-gradient(#3b4a72,#232f50);box-shadow:inset 0 1px 0 #ffffff40,0 2px 5px #0007}.p9-pill:hover{background:linear-gradient(#4a5b89,#2c3a62)}.p9-pill.is-go,.p9-pill.is-go:hover{background:linear-gradient(#34a64a,#17702c);color:#fff!important;text-shadow:0 1px 2px #0009;box-shadow:inset 0 1px 0 #ffffff80,inset 0 -2px 0 #0004,0 3px 8px #0008}.p9-pill.is-go:hover{filter:brightness(1.12)}'
    // the lobby: the whole window, the world's table far behind it
    + '.p9-over.is-full{padding:0;display:block;background:linear-gradient(#070c1bd9,#070c1bf2),var(--bg) center/cover #0b1122}.p9-card.is-shell{width:100%;height:100%;max-height:none;border:0;border-radius:0;background:none;box-shadow:none;padding:8px 10px 10px;gap:9px;overflow:hidden}'
    + '.p9-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 10px;align-items:center;flex:none}.p9-top>.p9-line{padding-right:86px;flex-wrap:nowrap}.p9-me{display:grid;grid-template-columns:auto minmax(0,1fr);gap:9px;align-items:center;text-align:left;background:none;padding:0;min-width:0}.p9-me>i,.p9-prof>i,.p9-duel i{display:grid;place-items:center;box-sizing:border-box;width:38px;height:38px;border-radius:9px;border:2px solid #57d364;background:#0c1226;font:700 22px/1 Inter,system-ui;font-style:normal;overflow:hidden}.p9-me>i img,.p9-prof>i img,.p9-duel i img,.p9-opp>i img,.p9-vs i img{width:88%;height:88%;object-fit:contain}.p9-me b{display:block;font-size:14px;line-height:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p9-me small{display:block;font-size:11px;line-height:13px;font-weight:600;color:#ffffffc4}.p9-me u,.p9-prof u{display:block;height:4px;margin-top:3px;max-width:150px;border-radius:2px;background:linear-gradient(90deg,#FFD23C calc(var(--v)*100%),#ffffff26 0)}'
    + '.p9-nav{grid-column:1/-1;display:grid;grid-template-columns:repeat(4,1fr);gap:4px}.p9-nav button{height:34px;padding:0 4px;border-radius:8px;background:#ffffff10;font-size:12.5px;display:flex;align-items:center;justify-content:center;gap:6px;min-width:0;color:#ffffffd0;box-shadow:inset 0 0 0 1px #ffffff14}.p9-nav button:hover{background:#ffffff22;color:#fff}.p9-nav svg{display:none}.p9-nav [aria-current]{background:linear-gradient(#f7d67c,#d79d2c);color:#2b1c03;box-shadow:inset 0 1px 0 #ffffff90,0 2px 6px #0006}.p9-nav [aria-current]:hover{color:#2b1c03}'
    + '.p9-body{flex:1;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent;display:grid;gap:8px;align-content:start}.p9-pan{background:linear-gradient(#1b2745e6,#0f172ee6);border-radius:12px;box-shadow:inset 0 0 0 1px #ffffff1f,0 4px 14px #0006}.p9 .p9-pan h4{margin:0;font:800 13px/16px Inter,system-ui;color:#FFD873}'
    // to play
    + '.p9-body.is-play{grid-template-columns:repeat(2,minmax(0,1fr))}.p9-body.is-play>*{min-width:0}.p9-go,.p9-hero,.p9-opps{grid-column:1/-1}.p9-go{min-height:38px}.p9-go span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p9-hero{height:92px;border-radius:12px;padding:0 14px!important;background:#0b1020 var(--im) 100% 45%/72%;box-shadow:inset 0 0 0 1px #ffffff30,0 4px 14px #0006}.p9-hero .p9-pill{display:none}'
    + '.p9-opps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.p9-opp{display:grid;justify-items:center;gap:2px;padding:8px 4px;text-align:center;min-width:0}.p9-opp:hover,.p9-two:hover{background:linear-gradient(#2b3a63e6,#182340e6)}.p9-opp>i,.p9-two>i{font:700 26px/30px Inter,system-ui;font-style:normal}.p9-opp b{font-size:13px}.p9-opp small{display:flex;gap:3px;justify-content:center;height:8px;align-items:center}.p9-opp small u{width:7px;height:7px;border-radius:50%;background:#ffffff2e}.p9-opp small u.on{background:#FFD23C}.p9-opp em{font:800 15px/18px Inter,system-ui;font-variant-numeric:tabular-nums}.p9-opp em s,.p9-vs em s,.p9-duel em s{text-decoration:none;color:#ffffff80;padding:0 3px}'
    + '.p9-two{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 10px;align-items:center;text-align:left;padding:9px 11px}.p9-two b{display:block;font-size:13.5px}.p9-two small{display:block;font-size:11.5px;line-height:14px;font-weight:500;color:#ffffffc4}'
    // the journey, the records
    + '.p9-body.is-map{justify-items:center}.p9-body.is-map>*{width:100%}.p9-map{aspect-ratio:2.27/1.27;max-width:calc((100cqh - 206px)*1.787)}.p9-map>img{height:100%}.p9-tabs{border-radius:10px;grid-template-columns:repeat(5,1fr);gap:2px}.p9-tabs button{height:30px;border-radius:8px;font-size:12px;padding:0 2px}.p9-tabs button:hover{background:#ffffff1c}.p9-tabs [aria-pressed=true]{background:linear-gradient(#4a5b89,#2c3a62);color:#fff;box-shadow:inset 0 1px 0 #ffffff50}.p9-res{min-width:0;display:grid;gap:8px;align-content:start}.p9-pod{padding:8px 8px 0}.p9-pod div{border-radius:8px 8px 0 0}.p9-pod i,.p9-board i{border-radius:9px}.p9-board{padding:4px}.p9-board li{border-radius:8px;cursor:pointer}.p9-board li:nth-child(odd){background:#ffffff0a}.p9-board li:hover{background:#ffffff1f}.p9-board li:focus-visible{outline:2px solid #FFD873;outline-offset:-2px}.p9-board li.is-me{background:#EDBE5533}'
    // statistics
    + '.p9-prof{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:11px;align-items:center;padding:10px 12px}.p9-prof>i{width:52px;height:52px;font-size:30px}.p9-prof b{display:block;font-size:16px;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p9-prof small{display:block;font-size:12px;line-height:15px;font-weight:600;color:#ffffffc4}.p9-ring{width:64px;height:64px;border-radius:50%;display:grid;place-content:center;text-align:center;background:radial-gradient(circle,#111a33 59%,#0000 60%),conic-gradient(#57d364 calc(var(--v)*360deg),#ffffff24 0);font:800 16px/17px Inter,system-ui}.p9-ring small{font-size:9.5px;line-height:10px}'
    + '.p9-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.p9-tiles div{padding:8px 4px 7px;text-align:center}.p9-tiles b{display:block;font:800 18px/21px Inter,system-ui;font-variant-numeric:tabular-nums}.p9-tiles span{display:block;font-size:10.5px;line-height:13px;font-weight:600;color:#ffffffbe}.p9-tiles .is-w b{color:#7be886}.p9-tiles .is-l b{color:#ff9a94}'
    + '.p9-vs{padding:9px 11px;display:grid;gap:3px;align-content:start}.p9-vs div{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:9px;align-items:center;min-height:36px}.p9-vs i{display:grid;place-items:center;width:30px;height:30px;font:700 20px/1 Inter,system-ui;font-style:normal}.p9-vs span{font-size:13px;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p9-vs span u{display:block;height:5px;margin-top:4px;border-radius:3px;background:linear-gradient(90deg,#57d364 calc(var(--v)*100%),#e0564f 0)}.p9-vs span u.is-no{background:#ffffff1f}.p9-vs em,.p9-duel em{font:800 17px/20px Inter,system-ui;font-variant-numeric:tabular-nums;min-width:56px;text-align:right}.p9-vs p{font-size:12px;font-weight:500;line-height:17px;color:#ffffffb8;padding:4px 0}'
    // the result of a game for two
    + '.p9-duel{display:grid;grid-template-columns:1fr auto 1fr;gap:4px 14px;align-items:center;justify-items:center}.p9-duel i{width:64px;height:64px;font-size:38px;border-color:#5b6788;animation:none}.p9-duel .is-won i{border-color:#57d364;box-shadow:0 0 18px #57d36480}.p9-duel div{display:grid;gap:5px;justify-items:center;min-width:0;max-width:100%}.p9-duel div span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p9-duel em{font-size:26px;line-height:30px;text-align:center}.p9-duel em small{display:block;font:600 11px/14px Inter,system-ui;color:#ffffffb8}.p9-cmp{display:grid;grid-template-columns:1fr auto 1fr;font-size:13px;line-height:25px;font-variant-numeric:tabular-nums;padding:4px 14px}.p9-cmp b:nth-child(6n+4),.p9-cmp b:nth-child(6n+6),.p9-cmp span:nth-child(6n+5){background:#ffffff0a}.p9-cmp b{text-align:left;padding-left:8px}.p9-cmp b:nth-child(3n){text-align:right;padding:0 8px 0 0}.p9-cmp b.on{color:#FFD873}.p9-cmp span{text-align:center;font-weight:500;color:#ffffffc8}'
    // ── the look of it all: bright frames, glossy buttons, portraits on a burst of light ──
    + '.p9{--cy:linear-gradient(135deg,#8ff5ff,#2a86ff 45%,#b14bff);--go:linear-gradient(135deg,#fff3ad,#ffb41f 48%,#e06500);--gr:linear-gradient(135deg,#d2ff83,#25c763 50%,#0b84b0);--pi:linear-gradient(135deg,#ffc0e0,#f43d90 48%,#8a3bff);--fr:var(--cy)}'
    + '.p9 .p9-pan,.p9-card:not(.is-shell){border:2px solid #0000;background:linear-gradient(#ffffff2b,#ffffff08 46%,#0000 46.5%) padding-box,linear-gradient(#17317fF5,#0a1444F7) padding-box,var(--fr) border-box;box-shadow:0 5px 14px #0006}.p9-card:not(.is-shell){background:linear-gradient(#ffffff24,#0000 90px) padding-box,linear-gradient(#17317f,#0a1444) padding-box,var(--go) border-box;border-width:3px;box-shadow:0 16px 44px #000a}'
    + '.p9-pill,.p9-hint{border-radius:12px;color:#fff!important;font-weight:800!important;text-shadow:0 1px 2px #0009;background:linear-gradient(#7fd2ff,#2f8df0 50%,#1a70da 51%,#1259b8);box-shadow:inset 0 0 0 1.5px #ffffff66,0 3px 0 #0a357c,0 6px 10px #0006}.p9-pill:hover{background:linear-gradient(#a0deff,#4a9ff8 50%,#2b80e6 51%,#1a66c8)}.p9-pill.is-go,.p9-pill.is-go:hover{background:linear-gradient(#b4f25a,#4fc42a 50%,#33a91a 51%,#1f8a12);box-shadow:inset 0 0 0 1.5px #ffffff80,0 3px 0 #0d5a0c,0 6px 12px #0007}.p9-hint{background:linear-gradient(#ffe88a,#ffb92e 50%,#f59b10 51%,#dc7d04);box-shadow:inset 0 0 0 1.5px #ffffff80,0 3px 0 #8a4600,0 5px 9px #0006}:is(.p9-pill,.p9-hint,.p9-nav button):active{translate:0 2px}'
    + '.p9 .p9-ib{border-radius:11px;background:linear-gradient(#5fa8f4,#2261c8 50%,#184fab 51%,#113f8f);box-shadow:inset 0 0 0 1.5px #ffffff59,0 2px 0 #08275f,0 4px 8px #0006}.p9 .p9-ib:hover{filter:brightness(1.15)}'
    + '.p9 h3,.p9-ttl{font-weight:900!important;letter-spacing:.2px;color:#fff;text-shadow:0 2px 0 #06103a,0 0 2px #06103a,0 3px 8px #000a}'
    + '.p9-por{display:grid;place-items:center;font-style:normal;overflow:hidden;background:repeating-conic-gradient(from 8deg at 50% 58%,#ffffff38 0 11deg,#0000 11deg 24deg),radial-gradient(circle at 50% 55%,#ffffff8c,#fff0 62%),linear-gradient(var(--a,#4fc3ff),var(--b,#1b4fd0))!important}.p9-por img{filter:drop-shadow(0 3px 3px #0006)}'
    + '.p9-over.is-full,.p9-over.is-scene{background:linear-gradient(#0a1b5c26,#0a1b5c59),var(--bg) center/cover #0d4fc0}.p9-over.is-scene{padding:52px 10px 10px}'
    + '.p9-me{padding:3px 12px 3px 3px!important;border-radius:12px;background:linear-gradient(#0a1444d9,#0a1444d9) padding-box,var(--cy) border-box!important;border:2px solid #0000!important}.p9-me>i,.p9-prof>i,.p9-duel i{border-color:#ffd24a;border-radius:10px}.p9-me u,.p9-prof u{height:6px;background:linear-gradient(90deg,#ffe45c,#ff9d1c calc(var(--v)*100%),#ffffff2e 0)}'
    + '.p9-nav button{border-radius:10px;font-weight:800;color:#fff;text-shadow:0 1px 2px #0009;background:linear-gradient(#3f6fd6,#1c3f9f 50%,#163388 51%,#10276b);box-shadow:inset 0 0 0 1.5px #ffffff40,0 2px 0 #081844}.p9-nav button:hover{background:linear-gradient(#5b8af0,#2a53bd 50%,#2145a4 51%,#183383)}.p9-nav [aria-current],.p9-nav [aria-current]:hover{color:#3b1d00;text-shadow:0 1px 0 #ffffff80;background:linear-gradient(#fff0a0,#ffc73a 50%,#ffb011 51%,#f08c00);box-shadow:inset 0 0 0 1.5px #ffffffa0,0 2px 0 #8a4600}'
    + '.p9 .p9-pan h4{color:#ffe07a}.p9-body{padding:1px 1px 5px}'
    // to play: the cup and the journey, three opponents, the rest
    + '.p9-body.is-play{grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}.p9-body.is-play>*{grid-column:span 2}.p9-body.is-play>:is(.p9-go,.p9-opps){grid-column:1/-1}.p9-body.is-play>:is(.p9-cupb,.p9-hero){grid-column:span 3}'
    + '.p9-cupb,.p9 .p9-hero{position:relative;overflow:hidden;height:74px;display:block;text-align:left;padding:0 10px!important;border:2px solid #0000!important}.p9 .p9-cupb{--fr:var(--go);background:repeating-conic-gradient(from 4deg at 78% 50%,#ffffff24 0 9deg,#0000 9deg 20deg) padding-box,linear-gradient(100deg,#b63a00,#ff8a1c 60%,#ffc94a) padding-box,var(--go) border-box}.p9-cupb>img{position:absolute;right:-4px;top:50%;height:112%;translate:0 -50%}.p9-cupb>span{position:relative;display:grid;gap:3px;max-width:72%}.p9 .p9-hero{background:linear-gradient(90deg,#081445e6 25%,#0814454d) padding-box,var(--im) 60% 45%/cover padding-box,var(--cy) border-box;box-shadow:0 5px 14px #0006}.p9-hero::before{display:none}.p9-hero:hover,.p9-cupb:hover,.p9-opp:hover,.p9-two:hover{filter:brightness(1.12)}'
    + ':is(.p9-cupb,.p9-hero) b{font:900 17px/1.1 Inter,system-ui;text-shadow:0 2px 0 #0008,0 2px 6px #0009}:is(.p9-cupb,.p9-hero) small{font-size:11px;line-height:13px;font-weight:700;color:#fff;text-shadow:0 1px 2px #000b;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}:is(.p9-cupb,.p9-hero) em{font:800 12px/1 Inter,system-ui;font-style:normal;color:#ffe45c;text-shadow:0 1px 2px #000}.p9-cupb .p9-pill{display:none}'
    + '.p9 .p9-opp{padding:0 0 5px;overflow:hidden;gap:2px}.p9-opp>i{width:100%;height:44px;font-size:31px!important;line-height:1!important}.p9-opp b{font-weight:800;text-shadow:0 1px 2px #000a}.p9-opp:nth-child(1){--fr:var(--gr)}.p9-opp:nth-child(2){--fr:var(--cy)}.p9-opp:nth-child(3){--fr:var(--go)}.p9-opp:nth-child(4){--fr:var(--pi)}.p9-opp small u{background:#ffffff33}.p9-opp small u.on{background:#ffd23c;box-shadow:0 0 5px #ffb400}'
    + '.p9 .p9-two{grid-template-columns:auto minmax(0,1fr);padding:7px 8px;gap:2px 7px}.p9-two.is-day{--fr:var(--pi)}.p9-two.is-duo{--fr:var(--gr)}.p9-two.is-cue{--fr:var(--go);grid-template-columns:1fr;overflow:hidden;position:relative}.p9-two.is-cue img{width:190%;max-width:none;margin:1px 0 0;rotate:-3deg;filter:drop-shadow(0 2px 2px #0008)}.p9-two small{color:#ffffffd9}'
    // the cues
    + '.p9-pick{position:relative;overflow:hidden;display:grid;gap:4px;padding:9px 14px 12px}.p9 .p9-pick{--fr:var(--go);background:radial-gradient(90% 160% at 50% 0,#ffffff3d,#0000 70%) padding-box,linear-gradient(#ff9a30,#b94a05) padding-box,var(--go) border-box}.p9-pick img{width:100%;filter:drop-shadow(0 6px 4px #0008)}.p9-pick>span{display:flex;justify-content:space-between;align-items:center;gap:12px}.p9-pick b{font:900 18px/1.1 Inter,system-ui;text-shadow:0 2px 0 #0007,0 2px 6px #0009}.p9-pick em{font:800 13px/16px Inter,system-ui;font-variant-numeric:tabular-nums;text-shadow:0 1px 2px #000a}.p9-pick u,.p9-cue u{display:block;height:4px;border-radius:2px;background:linear-gradient(90deg,#ffd23c calc(var(--v)*100%),#ffffff2e 0)}.p9-pick u{margin-top:4px;background:linear-gradient(90deg,#fff calc(var(--v)*100%),#0000004d 0)}.p9-cue strong{display:block;color:#ffe45c;font-weight:800}.p9-cues{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.p9 .p9-cue{position:relative;display:grid;gap:3px;padding:6px 9px 7px;text-align:left;overflow:hidden;min-width:0;--fr:linear-gradient(135deg,#7f9ae0,#33509f)}.p9-cue img{width:210%;max-width:none;filter:drop-shadow(0 3px 2px #0007)}.p9-cue b{font-size:12.5px;line-height:15px;font-weight:800;text-shadow:0 1px 2px #000a}.p9-cue small{font-size:10.5px;line-height:13px;font-weight:700;color:#ffffffc9}.p9-cue:hover{filter:brightness(1.14)}.p9 .p9-cue.is-rare{--fr:var(--cy)}.p9 .p9-cue[aria-pressed=true]{--fr:var(--go);box-shadow:0 0 0 2px #ffd23c,0 5px 16px #0007}.p9-cue[aria-pressed=true] small{color:#ffe45c}.p9-cue:disabled{cursor:default;filter:none}.p9-cue:disabled img{filter:grayscale(.75) brightness(.62)}.p9-cue:disabled b{color:#ffffffb8}'
    + '.p9-gift{display:grid;grid-template-columns:1fr;gap:3px;padding:7px 12px 9px;overflow:hidden;text-align:center;position:relative}.p9 .p9-gift{--fr:var(--go);background:linear-gradient(#ff9a30,#b94a05) padding-box,var(--go) border-box}.p9-gift img{width:100%;filter:drop-shadow(0 4px 3px #0008)}.p9-gift b{font-size:14px;font-weight:900;text-shadow:0 1px 2px #000a}.p9-gift small{font-size:11.5px;font-weight:700}'
    + '.p9-won{width:104px;margin:-10px auto -12px;display:block;animation:p9-pop .6s cubic-bezier(.2,1.6,.4,1)}'
    // the tournament: the table of matches, the next one beside it
    + '.p9-body.is-cup{grid-template-columns:1.25fr 1.1fr 1fr;grid-template-rows:minmax(0,1fr) auto;align-content:stretch;gap:8px 20px}.p9-rd{display:grid;grid-auto-rows:1fr;min-height:0}.p9-sl{position:relative;display:grid;align-items:center;min-height:0}.p9-rd+.p9-rd .p9-sl::before{content:"";position:absolute;left:-20px;width:10px;top:25%;bottom:25%;box-sizing:border-box;border:3px solid #fff;border-left:0;filter:drop-shadow(0 1px 2px #0008)}.p9-rd+.p9-rd .p9-sl::after{content:"";position:absolute;left:-10px;width:10px;top:calc(50% - 1.5px);height:3px;background:#fff}'
    + '.p9 .p9-ma{position:relative;z-index:1;display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:3px;border-radius:10px}.p9-sl:nth-child(1) .p9-ma{--fr:var(--gr)}.p9-sl:nth-child(2) .p9-ma{--fr:var(--cy)}.p9-sl:nth-child(3) .p9-ma{--fr:var(--pi)}.p9-sl:nth-child(4) .p9-ma,.p9-rd:nth-child(3) .p9-ma{--fr:var(--go)}.p9-mp{min-width:0;display:grid;gap:1px;text-align:center}.p9-mp i{height:32px;border-radius:7px;font:700 21px/1 Inter,system-ui}.p9-mp i img{height:28px}.p9-mp span{display:none;font-size:12px;line-height:16px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p9-mp.is-lost{filter:grayscale(.9) brightness(.55)}.p9-mp.is-me i{box-shadow:0 0 0 2px #ffd23c}.p9-mp.is-no i{--a:#3a4f96;--b:#1a2760;color:#ffffff90}.p9-ma s{position:absolute;z-index:1;left:50%;top:50%;translate:-50% -50%;font:900 italic 11px/1 Inter,system-ui;text-decoration:none;color:#ffe45c;-webkit-text-stroke:3px #0a1444;paint-order:stroke fill}'
    + '.p9-next{grid-column:1/-1;display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:3px 10px;align-items:center;padding:7px 12px 9px 8px}.p9 .p9-next{--fr:var(--go)}.p9-next>img{width:56px;margin:-4px;grid-row:1/3}.p9-next h3{font-size:16px!important;text-align:left!important}.p9-next p{font-size:11.5px;line-height:14px;font-weight:600;color:#ffffffdb;grid-column:2}.p9-next .p9-pill{grid-column:auto;grid-row:auto}.p9-next .p9-line{grid-column:3;grid-row:1/3;flex-wrap:wrap}.p9-next .p9-duel{display:none}.p9-ma.is-now{box-shadow:0 0 0 2px #ffe45c,0 0 16px #ffc400}.p9-body.is-cup.is-four{grid-template-columns:1.1fr 1fr}.is-draw .p9-rd:first-child .p9-mp{animation:p9-deal .45s backwards cubic-bezier(.2,1.6,.4,1)}.is-draw .p9-sl:nth-child(2) .p9-mp{animation-delay:.18s!important}.is-draw .p9-sl:nth-child(3) .p9-mp{animation-delay:.36s!important}.is-draw .p9-sl:nth-child(4) .p9-mp{animation-delay:.54s!important}@keyframes p9-deal{from{transform:scale(.2) rotate(-25deg);opacity:0}}.p9-crew{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}.p9-crew i{font-style:normal;display:grid;place-items:center;width:24px;height:24px;margin-right:4px}.p9-crew i img{width:24px;height:24px;object-fit:contain}.p9-face[aria-pressed=true]{background:#ffd23c33;box-shadow:0 0 0 2px #ffd23c}'
    // two names meet before a game
    + '.p9-meet{position:absolute;inset:0;z-index:3;pointer-events:none;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:min(3cqw,26px);padding:0 6cqw;background:linear-gradient(#0000 18%,#06104ac7 32% 68%,#0000 82%);animation:p9-out .3s 1.5s both}.p9-meet>div{display:grid;justify-items:center;gap:6px;padding:0 0 9px;width:min(30cqw,210px);overflow:hidden;animation:p9-l .45s cubic-bezier(.2,1.3,.4,1) both}.p9 .p9-meet>div{--fr:var(--go)}.p9-meet>div:first-child{justify-self:end}.p9 .p9-meet>div:last-child{--fr:var(--pi);animation-name:p9-r}.p9-meet i{width:100%;height:min(24cqw,150px);font:700 min(15cqw,96px)/1 Inter,system-ui}.p9-meet i img{height:min(20cqw,128px)}.p9-meet span{max-width:92%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:900 min(4.4cqw,22px)/1.2 Inter,system-ui;text-shadow:0 2px 0 #0008}.p9-meet em{font:900 italic min(14cqw,92px)/1 Inter,system-ui;color:#ffe045;-webkit-text-stroke:min(2.4cqw,14px) #7a1400;paint-order:stroke fill;filter:drop-shadow(0 4px 0 #3a0800);animation:p9-pop .45s .18s cubic-bezier(.2,1.7,.4,1) both}@keyframes p9-l{0%{translate:-60cqw 0}}@keyframes p9-r{0%{translate:60cqw 0}}@keyframes p9-out{to{opacity:0;visibility:hidden}}.p9.is-cover .p9-meet{display:none}'
    // the names over the table, the messages
    + '.p9-pl{border:2px solid #0000!important;background:linear-gradient(#ffffff26,#0000 50%) padding-box,linear-gradient(#17317f,#0a1444) padding-box,linear-gradient(135deg,#6f8ede,#2c469a) border-box!important}.p9-pl.is-on{background:linear-gradient(#ffffff33,#0000 50%) padding-box,linear-gradient(#1f49b8,#0d1c5e) padding-box,var(--go) border-box!important}.p9-pl>i s{background:repeating-conic-gradient(from 8deg at 50% 58%,#ffffff38 0 11deg,#0000 11deg 24deg),linear-gradient(#4fb8ff,#1b4fd0)!important}.p9-pl.is-r>i s{background:repeating-conic-gradient(from 8deg at 50% 58%,#ffffff38 0 11deg,#0000 11deg 24deg),linear-gradient(#ff8fb4,#b3226f)!important}'
    + '.p9-mid{border:2px solid #0000!important;background:linear-gradient(#17317f,#060d33) padding-box,var(--go) border-box!important}.p9-toast{border:2px solid #0000;border-radius:14px;background:linear-gradient(#ffffff2b,#0000 50%) padding-box,linear-gradient(#17317ff5,#0a1444fa) padding-box,var(--go) border-box;box-shadow:0 8px 24px #0009;font-weight:800;text-shadow:0 1px 2px #000a}.p9-toast.is-bad{background:linear-gradient(#ffffff2b,#0000 50%) padding-box,linear-gradient(#a01530,#4a0616) padding-box,linear-gradient(#ffc2c2,#e5484d) border-box;box-shadow:0 8px 24px #0009}'
    + '.p9-pow i{width:auto!important;max-width:none!important;aspect-ratio:1/15;height:92%;clip-path:none!important;border-radius:0;background:center/100% 100% no-repeat!important}'
    + '.p9-lvl:not(:disabled) img{filter:drop-shadow(0 0 5px #fff8)}.p9-worlds button{border:2px solid #0000;background:linear-gradient(#17317f,#0a1444) padding-box,linear-gradient(135deg,#7f9ae0,#33509f) border-box;opacity:.88;font-weight:700}.p9-worlds [aria-pressed=true]{background:linear-gradient(#17317f,#0a1444) padding-box,var(--go) border-box;box-shadow:0 0 0 1px #ffd23c}.p9-map{border:3px solid #ffc83a;box-shadow:0 6px 18px #0007}.p9-body.is-map .p9-what{color:#fff;text-shadow:0 1px 3px #001a,0 0 4px #001a66}'
    + '.p9-tabs{background:#081040b8}.p9-tabs [aria-pressed=true]{background:linear-gradient(#7fd2ff,#2f8df0 50%,#1a70da 51%,#1259b8);font-weight:800}.p9 .p9-pod{--fr:var(--go)}.p9-pod div{background:linear-gradient(#5f8cf0,#1c3f9f)}.p9-pod div:nth-child(2){background:linear-gradient(#ffd65a,#c86a00)}.p9-pod b{color:#ffe45c;text-shadow:0 1px 2px #000b}.p9-pod div:nth-child(2) b{color:#fff}.p9-pod span{font-weight:700;text-shadow:0 1px 2px #000a}.p9-ring{background:radial-gradient(circle,#0e1c58 59%,#0000 60%),conic-gradient(#7dee4f calc(var(--v)*360deg),#ffffff2e 0)}'
    + '.p9 .p9-tiles div{border-width:1.5px;--fr:linear-gradient(135deg,#7f9ae0,#33509f)}.p9 .p9-tiles .is-w{--fr:var(--gr)}.p9 .p9-tiles .is-l{--fr:var(--pi)}.p9 .p9-tiles .is-c{--fr:var(--go)}.p9 .p9-prof{--fr:var(--go)}'
    + '@container (min-width:760px) and (min-height:440px){.p9-end{width:min(100%,560px);padding:24px 26px;gap:16px}.p9-end h3{font-size:27px}.p9-end .p9-duel i{width:92px;height:92px;font-size:56px}.p9-end .p9-duel em{font-size:38px;line-height:44px}.p9-end .p9-duel em small{font-size:13px}.p9-end .p9-duel div span{font-size:15px}.p9-end .p9-cmp{font-size:15.5px;line-height:32px}.p9-end .p9-pill{min-height:44px;font-size:15px}.p9-end .p9-ib{width:44px;height:44px}.p9-card.is-shell{padding:12px 16px 16px;gap:14px}.p9-top{grid-template-columns:minmax(150px,230px) minmax(0,1fr) auto;gap:18px}.p9-top>.p9-line{padding-right:108px;order:3}.p9-nav{grid-column:auto;max-width:640px;width:100%;justify-self:center;gap:6px}.p9-nav button{height:42px;font-size:14.5px}.p9-nav svg{display:block}.p9-me>i{width:46px;height:46px;font-size:27px}.p9-body{width:100%;max-width:1180px;margin:0 auto;gap:14px;overflow:hidden;align-content:stretch}'
    + '.p9-body.is-play{grid-template-columns:1.35fr 1fr 1fr;grid-template-rows:auto minmax(0,1fr) auto;max-height:620px}.p9-go{min-height:50px;font-size:16px!important}.p9-hero{display:grid;grid-column:1;grid-row:2/4;height:auto;padding:24px!important;align-content:end;background-size:cover;background-position:30% 50%}.p9-hero::before{background:linear-gradient(#0b132600 35%,#0b1326f0 80%)}.p9-hero>span{gap:7px}.p9-hero b{font-size:32px}.p9-hero small{font-size:15px;line-height:20px}.p9-hero em{font-size:18px}.p9-hero .p9-pill{display:inline-flex;justify-self:start;margin-top:8px;min-height:46px;padding:0 26px;font-size:16px}.p9-opps{grid-column:2/4;grid-template-columns:1fr;gap:10px}.p9-opp{grid-template-columns:62px minmax(0,1fr) auto;grid-template-rows:1fr 1fr;gap:4px 14px;padding:0 20px 0 14px;text-align:left;justify-items:start;align-items:end}.p9-opp>i{grid-row:1/3;align-self:center;justify-self:center;font-size:44px;line-height:52px}.p9-opp b{font-size:17px}.p9-opp small{align-self:start;grid-column:2;gap:4px;height:12px}.p9-opp small u{width:10px;height:10px}.p9-opp em{grid-column:3;grid-row:1/3;align-self:center;font-size:25px;line-height:30px}.p9-two{padding:16px 18px;gap:14px}.p9-two>i{font-size:34px;line-height:38px}.p9-two b{font-size:16px}.p9-two small{font-size:13px;line-height:17px}'
    + '.p9-body.is-map{grid-template-columns:170px minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;align-items:start}.p9-body.is-map .p9-worlds{grid-template-columns:1fr;gap:9px;grid-row:1/3}.p9-body.is-map .p9-worlds button{font-size:13px;line-height:26px}.p9-body.is-map .p9-worlds img{height:clamp(24px,calc(20cqh - 62px),84px);object-fit:cover}.p9-map{max-width:calc((100cqh - 150px)*1.787)}.p9-body.is-map .p9-what{grid-column:2;font-size:14px;min-height:0}'
    + '.p9-body.is-rec{grid-template-columns:190px minmax(0,1fr)}.p9-body.is-rec .p9-tabs{grid-template-columns:1fr;grid-auto-rows:44px;align-content:start;padding:8px;gap:4px;background:none}.p9-body.is-rec .p9-tabs button{height:44px;font-size:14.5px;text-align:left;padding:0 14px}.p9-res{grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:14px;min-height:0;align-content:stretch}.p9-res>.p9-none{grid-column:1/-1}.p9-body.is-rec{max-height:660px}.p9-body.is-map{max-height:700px}.p9-pod{align-self:start;padding:18px 12px 0}.p9-board{align-self:start;max-height:100%;box-sizing:border-box}.p9-pod i{width:64px;height:64px;font-size:36px}.p9-pod div{padding:14px 4px 26px;gap:6px}.p9-pod div:nth-child(2){padding-bottom:58px}.p9-pod div:nth-child(2) i{width:86px;height:86px;font-size:48px}.p9-pod span{font-size:14px}.p9-pod b{font-size:16px}.p9-board{overflow:auto;padding:8px;font-size:14.5px;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent}.p9-board li{padding:6px 14px 6px 6px}'
    + '.p9-body.is-stat{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);max-height:620px}.p9-prof{grid-column:1/-1;padding:14px 20px;gap:18px}.p9-prof>i{width:76px;height:76px;font-size:46px}.p9-prof b{font-size:23px;line-height:28px}.p9-prof small{font-size:13.5px;line-height:18px}.p9-prof u{max-width:340px;height:7px;margin-top:7px;border-radius:4px}.p9-ring{width:94px;height:94px;font-size:24px;line-height:25px}.p9-ring small{font-size:12px;line-height:13px}.p9-tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.p9-tiles div{display:grid;align-content:center}.p9-tiles b{font-size:27px;line-height:32px}.p9-tiles span{font-size:13px;line-height:16px}.p9-vs{padding:14px 18px;gap:5px;overflow:auto;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent}.p9-vs div{grid-template-columns:40px minmax(0,1fr) auto;min-height:46px}.p9-vs i{width:40px;height:40px;font-size:29px}.p9-vs span{font-size:15px;line-height:19px}.p9-vs em{font-size:21px}.p9 .p9-pan h4{font-size:15px;line-height:22px}}'
    + '@container (max-width:520px){.p9-bar{left:4px;right:84px;top:4px;height:40px;gap:5px}.p9-hud{gap:4px}.p9-bar .p9-ib{width:32px;height:36px;border-radius:9px}.p9-bar .p9-ib svg{width:19px;height:19px}.p9-pl{height:36px;gap:5px;padding-left:4px}.p9-pl.is-r{padding-right:4px}.p9-pl>i{width:34px;height:34px;border-radius:9px}.p9-pl>i s{border-radius:7px}.p9-pl>i s:not(:has(img)){font-size:17px}.p9-pl>i s.is-tx{font-size:11px!important}.p9-nm{line-height:14px;gap:4px}.p9-nm span{font-size:11.5px}.p9-nm b{font-size:11px;line-height:14px}.p9-bs{gap:0;height:12px;font-size:10px;margin-top:2px}.p9-bs :is(img,u){width:9.5px;height:9.5px}.p9-mid{min-width:32px;height:36px;padding:0 3px;border-radius:9px}.p9-mid b{font-size:15px;line-height:16px}.p9-mid small{font-size:9px;line-height:10px}.p9-ib{width:32px;height:32px}.p9-toast{font-size:13px;padding:8px 14px}.p9-toast small{font-size:11.5px}.p9-tip{font-size:11.5px;line-height:14px;min-height:28px}.p9-panel{gap:9px;padding:4px 8px}.p9-hint{height:32px}.p9-over:not(.is-full){padding:44px 6px 6px}.p9-worlds{gap:4px}.p9-worlds button{font-size:10.5px;line-height:18px}}'
    + '@container (max-height:480px){.p9-map{max-width:calc((100cqh - 232px)*1.787)}.p9-body.is-map .p9-what{min-height:0}.p9-top .p9-line .p9-ib{width:34px;height:34px}.p9-card.is-shell{padding:7px 9px 8px;gap:7px}.p9-body{gap:6px}.p9-nav button{height:29px}.p9-go{min-height:32px}.p9-hero{height:70px}.p9-hero>span{gap:3px}.p9-hero b{font-size:18px}.p9-opps{gap:6px}.p9-opp{padding:5px 4px;gap:1px}.p9-opp>i{font-size:21px;line-height:24px}.p9-two{padding:6px 9px}.p9-two>i{font-size:22px;line-height:26px}.p9-tiles div{padding:5px 3px}.p9-tiles b{font-size:16px;line-height:19px}.p9-card:not(.is-shell){padding:12px;gap:8px;border-radius:14px}.p9-card h3{font-size:17px}.p9-face i{width:42px;height:42px;font-size:20px}.p9-mode{padding:7px 12px}.p9-mode>i{font-size:24px}.p9-end>i{width:52px;height:52px;font-size:36px}.p9-end .p9-big{font-size:30px}.p9-lv button{padding:6px 2px}.p9-lv i{font-size:20px}.p9-stars{font-size:36px}.p9-what{min-height:20px;font-size:12px;line-height:15px}}'
    + '@container (max-height:480px) and (min-width:700px){.p9-over:not(.is-full){padding:8px 100px 8px 10px}}'
    + '@container (min-width:640px){.p9-cues{grid-template-columns:repeat(3,minmax(0,1fr))}}'
    + '@container (min-width:760px) and (min-height:440px){.p9-nav{max-width:760px}.p9-body.is-play{grid-template-columns:1.35fr 1fr 1fr 1fr;grid-template-rows:auto minmax(0,1.55fr) minmax(0,1fr);gap:14px;max-height:600px}.p9-body.is-play>*{grid-column:auto!important;grid-row:auto!important}.p9-body.is-play>.p9-go{grid-column:1/-1!important;grid-row:1!important}.p9-body.is-play>.p9-cupb{grid-row:2!important}.p9-body.is-play>:is(.p9-hero,.p9-two){grid-row:3!important}.p9-body.is-play>.p9-opps{grid-column:2/5!important;grid-row:2!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}'
    + '.p9-cupb,.p9 .p9-hero{height:auto;padding:18px!important;display:grid;align-content:end;border-width:3px!important}.p9 .p9-hero{background:linear-gradient(#0814451a 20%,#081445e6 85%) padding-box,var(--im) 50% 30%/cover padding-box,var(--cy) border-box}:is(.p9-cupb,.p9-hero) b{font-size:31px}:is(.p9-cupb,.p9-hero) small{font-size:14px;line-height:18px}:is(.p9-cupb,.p9-hero) em{font-size:17px}.p9 .p9-cupb{background:linear-gradient(#0000 45%,#5a1a00c9) padding-box,repeating-conic-gradient(from 4deg at 50% 36%,#ffffff2b 0 9deg,#0000 9deg 20deg) padding-box,radial-gradient(circle at 50% 36%,#ffe27a,#ff9420 48%,#c24400) padding-box,var(--go) border-box}.p9-cupb>img{right:auto;left:50%;top:1%;height:54%;translate:-50% 0}.p9-cupb>span{max-width:none;gap:6px}.p9-hero>span{gap:5px}.p9-hero .p9-pill{display:none}.p9-cupb .p9-pill{display:inline-flex;min-height:46px;margin-top:4px;font-size:16px}'
    + '.p9 .p9-opp{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto auto auto;justify-items:center;align-items:center;text-align:center;padding:0 0 14px;gap:7px;border-width:3px}.p9-opp>i{grid-row:auto;height:100%;font-size:clamp(60px,15cqh,104px)!important;align-self:stretch}.p9-opp b{font-size:19px;font-weight:900}.p9-opp small{grid-column:1;align-self:center}.p9-opp small u{width:13px;height:13px}.p9-opp em{grid-column:1;grid-row:auto;font-size:25px}'
    + '.p9 .p9-two{border-width:3px;padding:14px 16px;gap:12px;align-content:center}.p9-two>i{font-size:44px!important;line-height:48px!important}.p9-two b{font-size:18px;font-weight:900;text-shadow:0 2px 0 #0006}.p9-two small{font-size:13px;line-height:17px}.p9-two.is-cue{gap:16px}.p9-two.is-cue img{width:170%}'
    + '.p9-body.is-cues{grid-template-rows:auto minmax(0,1fr);max-height:640px}.p9-pick{padding:18px 26px 24px;gap:12px;border-width:3px!important}.p9-pick b{font-size:27px}.p9-cues{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;grid-auto-rows:minmax(142px,auto);min-height:0;overflow:auto;padding:3px;scrollbar-width:thin;scrollbar-color:#ffffff66 #0000}.p9 .p9-cue{padding:11px 14px;gap:7px;align-content:center;border-width:3px}.p9-cue img{width:230%}.p9-cue b{font-size:16px;line-height:19px;font-weight:900}.p9-cue small{font-size:12.5px;line-height:16px}'
    + '.p9-body.is-cup{grid-template-columns:1.1fr 1.1fr 1.1fr 1.15fr;grid-template-rows:minmax(0,1fr);gap:0 44px;max-height:620px}.p9-rd+.p9-rd .p9-sl::before{left:-44px;width:22px;border-width:4px;border-left:0}.p9-rd+.p9-rd .p9-sl::after{left:-22px;width:22px;height:4px;top:calc(50% - 2px)}.p9 .p9-ma{padding:6px;gap:6px;border-width:3px;border-radius:13px}.p9-mp i{height:clamp(44px,9cqh,74px);font-size:clamp(32px,6.4cqh,52px)}.p9-mp i img{height:clamp(38px,8cqh,62px)}.p9-mp span{display:block}.p9-ma s{font-size:21px;top:42%;-webkit-text-stroke-width:5px}.p9-next{grid-column:4;grid-template-columns:1fr;justify-items:center;align-content:center;align-self:center;text-align:center;gap:12px;padding:16px 16px 22px;border-width:3px!important}.p9-next>img{width:150px;margin:-14px 0 -8px;grid-row:auto}.p9-next h3{font-size:25px!important;text-align:center!important}.p9-next p{font-size:14px;line-height:19px;grid-column:1}.p9-next .p9-line{grid-column:1;grid-row:auto}.p9-next .p9-pill{min-height:36px;padding:0 14px;font-size:14px}.p9-next .p9-pill.is-go{min-height:50px;padding:0 30px;font-size:17px;flex:1 0 100%}.p9-body.is-cup.is-four{grid-template-columns:1.2fr 1.2fr 1.1fr;max-height:520px}.is-four .p9-next{grid-column:3}.p9-next .p9-duel{display:grid}.p9-next .p9-duel i{width:74px;height:74px;font-size:44px}.p9-next .p9-duel em{font:900 italic 27px/1 Inter,system-ui;color:#ffe45c}'
    + '.p9-me>i{width:42px;height:42px}.p9-gift{padding:10px 20px 14px}.p9-gift b{font-size:16px}}'
    + '@container (max-width:520px){.p9-nav button{font-size:11.5px;padding:0 2px}.p9-tabs{grid-template-columns:repeat(6,1fr)}.p9-tabs button{font-size:11px;padding:0}.p9-me b{max-width:140px}.p9-two>i{font-size:20px!important}.p9-two b{font-size:12px}.p9-two small{font-size:10px;line-height:12px}}'
    + '@container (max-height:480px){.p9-cupb,.p9 .p9-hero{height:66px}:is(.p9-cupb,.p9-hero) b{font-size:16px}.p9-opp>i{height:36px;font-size:27px!important}.p9-me{padding:1px 8px 1px 1px!important}.p9-me>i{width:32px;height:32px;font-size:19px}}'
    + '.p9-me{justify-self:start;max-width:min(100%,230px)}.p9-me>span{min-width:124px}.p9-nav{grid-template-columns:repeat(5,minmax(0,1fr))}.p9 :is(.p9-cupb,.p9-hero,.p9-pick,.p9-gift){border-radius:13px;border:2px solid #0000!important}.p9-body.is-play{grid-auto-flow:dense}.p9-body:is(.is-cues,.is-play){grid-auto-rows:max-content}.p9-two>i{width:32px;height:32px;border-radius:9px;font-size:19px!important;line-height:1!important}.p9-two>span{min-width:0}'
    + '@container (min-width:760px) and (min-height:440px){.p9 :is(.p9-cupb,.p9-hero,.p9-pick){border-width:3px!important;border-radius:15px}.p9-two>i{width:76px;height:76px;border-radius:14px;font-size:48px!important}.p9 .p9-two:not(.is-cue){grid-template-columns:auto minmax(0,1fr)}.p9-body.is-rec .p9-tabs{background:linear-gradient(#17317f,#0a1444);border-radius:13px;align-self:start}}'
    + '@container (max-width:520px){.p9 :is(.p9-cupb,.p9-hero){display:grid;align-content:center;height:70px}:is(.p9-cupb,.p9-hero) b{font-size:15px}}'
    + '.p9-bot{width:88%;height:88%;object-fit:contain}.p9-pl>i .p9-bot{width:100%;height:100%}.p9-meet .p9-bot{height:min(22cqw,140px)}.p9 .p9-opp>i .p9-bot{height:96%;min-height:0}.p9-opp>i{min-height:0;box-sizing:border-box}.p9-opp.is-boss{--fr:linear-gradient(135deg,#ff5a4a,#ffd23c,#ff5a4a)!important;position:relative}.p9-opp.is-boss::after{content:"BOSS";position:absolute;top:5px;right:5px;padding:2px 6px;border-radius:6px;font:900 clamp(9px,1.5cqw,15px)/1.2 Inter,system-ui;color:#fff;background:linear-gradient(#ff5a4a,#a80f22);box-shadow:0 1px 4px #0008}'
    + '.p9-say{position:absolute;z-index:4;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;width:max-content;max-width:min(290px,48cqw);box-sizing:border-box;padding:5px 5px 5px 14px;border-radius:15px;background:#fff;color:#10193f;font:800 15px/1.22 Inter,system-ui;text-wrap:balance;box-shadow:0 6px 20px #000a,0 0 0 2px #10193f;pointer-events:none;transform-origin:calc(100% - 22px) 0;animation:p9-pop .28s cubic-bezier(.2,1.6,.4,1) both}.p9-say::before{content:"";position:absolute;right:18px;top:-9px;border:7px solid #0000;border-top:0;border-bottom:9px solid #fff}.p9-say .p9-por{width:66px;height:66px;border-radius:11px}.p9-say .p9-bot{width:96%;height:96%}.p9.is-cover .p9-say{visibility:hidden}'
    + '@container (max-width:520px){.p9-say{font-size:12.5px;gap:7px;padding:3px 3px 3px 10px;max-width:50cqw}.p9-say .p9-por{width:46px;height:46px;border-radius:9px}}@media (prefers-reduced-motion:reduce){.p9-say{animation:none}}'
    // the journey: a way from ball to ball, the opponent's portrait at its end
    + '.p9-way{position:absolute;inset:0;width:100%!important;height:100%!important;fill:none!important}.p9-way polyline{fill:none;stroke:#0a1444a6;stroke-width:9;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}.p9-way .on{stroke:#ffd23c;stroke-width:5}.p9 .p9-lvl{width:17%;gap:1px;translate:-50% -36%;filter:none}.p9 .p9-lvl>img{width:62%;filter:drop-shadow(0 4px 4px #0008)}.p9 .p9-lvl>i{position:static;width:58%;aspect-ratio:1;box-sizing:border-box;border-radius:14%;border:2px solid #ffd23c;font-size:clamp(20px,5.4cqw,58px);line-height:1}.p9 .p9-lvl:disabled>img{filter:brightness(.62) saturate(.55)}.p9 .p9-lvl:disabled>i{filter:brightness(.72)}.p9-lvl b{font:800 clamp(8.5px,1.35cqw,14.5px)/1.15 Inter,system-ui;color:#fff;-webkit-text-stroke:3px #06103ad0;paint-order:stroke fill;text-align:center;text-wrap:balance}.p9 .p9-lvl span{font-size:clamp(9px,1.7cqw,17px);-webkit-text-stroke:3px #06103ad0;paint-order:stroke fill}.p9 .p9-lvl span u{color:#93a3c8}'
    + '.p9-lvl em{position:absolute;z-index:1;left:50%;top:-3%;translate:-50% -55%;padding:.3em .7em;border-radius:.6em;font:900 clamp(9px,1.4cqw,15px)/1.1 Inter,system-ui;color:#fff;background:linear-gradient(#a6ea4e,#2f9f1a);box-shadow:inset 0 0 0 1.5px #ffffff80,0 2px 5px #0008;text-shadow:0 1px 2px #0009}.p9-lvl em.is-shut{top:auto;translate:-50% 0;margin-top:0;top:26%;left:74%;padding:0;background:none;box-shadow:none;font-size:clamp(14px,2.6cqw,30px)}.p9 .p9-lvl.is-now img{animation:none;filter:drop-shadow(0 0 5px #fff) drop-shadow(0 0 3px #ffd23c)}'
    + '@container (max-width:520px){.p9-nav{gap:3px}.p9-top>.p9-line{gap:5px}.p9-won{width:64px;margin:-6px auto -8px}.p9-end .p9-cmp{line-height:21px;font-size:12.5px}.p9-end .p9-duel i{width:54px;height:54px;font-size:32px}.p9 .p9-two{padding:5px 6px;gap:1px 6px}.p9-two>i{width:26px;height:26px;font-size:16px!important;border-radius:7px}.p9-two.is-cue b{font-size:12px}}'
    + '@media (prefers-reduced-motion:reduce){.p9 *{animation:none!important;transition:none!important}}';

  function open(o) {
    if (!document.getElementById('p9-css')) { var st = document.createElement('style'); st.id = 'p9-css'; st.textContent = CSSTXT; document.head.appendChild(st); }
    var box = document.createElement('div'); box.className = 'p9'; box.tabIndex = -1; box.setAttribute('role', 'application'); box.setAttribute('aria-label', 'Biljards');
    box.innerHTML = '<div class="p9-view"><canvas class="p9-t"></canvas><canvas class="p9-d"></canvas></div><div class="p9-bar"></div>'
      + '<div class="p9-panel"><canvas class="p9-lens" title="Trāpījums tuvplānā"></canvas><div class="p9-spin" role="img" title="Kur kija trāpa baltajai: augšā ripo tālāk, lejā nāk atpakaļ" aria-label="Rotācija"><u></u></div>'
      + '<div class="p9-ctl"><div class="p9-tray" aria-hidden="true"></div><div class="p9-tip" role="status" aria-live="polite"></div><button type="button" class="p9-hint" data-x="hint" title="Parāda labāko sitienu">' + svg('hint') + '<span>Padoms</span></button></div></div><div class="p9-pow" title="Spēks: nospied, velc lejā un atlaid"><i></i><u></u><span></span></div><div class="p9-toast" role="status"></div>';
    (o.mount || document.body).appendChild(box);
    var $ = function (s) { return box.querySelector(s); }, view = $('.p9-view'), tc = $('.p9-t'), dc = $('.p9-d'), g = dc.getContext('2d'), lens = $('.p9-lens'), lg = lens.getContext('2d'), panel = $('.p9-panel'), spinEl = $('.p9-spin'), powEl = $('.p9-pow'), tipEl = $('.p9-tip'), trayEl = $('.p9-tray'), toastEl = $('.p9-toast'), hintBtn = $('.p9-hint');
    var closed = false, raf = 0, last = 0, cw = 0, ch = 0, Q = 1, S = 300, ox = 0, oy = 0, side = false, cueIms = {}, SH, GL, slow = 0, seen = 0, quality = 1, lensPx = 110;
    var who = '', who2 = '', crew = null, game = null, w = null, state = 'idle', acc = 0, speed = 1, fin = null, shot = null, pre = null, replaying = false;
    var aim = { a: 0, p: 0, sx: 0, sy: 0 }, ptr = null, hand = false, handKitchen = false, drag = null, pv = null, freeze = null, held = false, trip = null, rest = [], moved = 0, hintShot = null, thinking = null, cpuT = 0, cpuFrom = 0, cueBack = 0, fx = [], texts = [], falling = [], ring = 0, timers = [], marks = [], glow = null, ahead = null, sheet = null, sheetD = 0, DK = null, themeNo = -1;
    var later = function (f, ms) { var t = setTimeout(function () { if (!closed) f(); }, ms); timers.push(t); return t; };
    var X = function (v) { return ox + v * S; }, Y = function (v) { return oy + v * S; };

    var soon = function (f, ms) { var of = game; later(function () { if (game === of) f(); }, ms); };   // dropped when another game has begun meanwhile

    // ── sound: struck things, computed once as real bodies ring (their own tones, each dying at its own pace), then
    // played in a small room, softer hits duller, from the side of the table where they happen ──
    var ac = null, out = null, room = null, BUF = null, rollG = null, muted = !!store(MUTE), lastSnd = 0;
    function audio() {
      if (muted || closed) return null;
      if (!ac) {
        try { ac = new AudioContext({ latencyHint: 'interactive' }); } catch (_e) { return null; }
        out = ac.createGain(); out.gain.value = 0.8; var cp = ac.createDynamicsCompressor(); cp.threshold.value = -10; cp.ratio.value = 5; out.connect(cp); cp.connect(ac.destination);
        room = ac.createConvolver(); room.buffer = bake(0.5, function (t, m) { m.a = (m.a || 0) * 0.55 + (Math.random() * 2 - 1) * 0.45; return (t < 0.004 ? 0 : m.a) * Math.exp(-t / 0.085); }); var wet = ac.createGain(); wet.gain.value = 0.32; room.connect(wet); wet.connect(out);
        var knock = function (modes, hit, soft) { return function (t, m) { var s = 0; for (var i = 0; i < modes.length; i++) s += modes[i][1] * Math.exp(-t / modes[i][2]) * Math.sin(6.2832 * modes[i][0] * m.d * t); m.a = (m.a || 0) * soft + (Math.random() * 2 - 1) * (1 - soft); return s + m.a * hit[0] * Math.exp(-t / hit[1]); }; };
        var click = knock([[1980, 0.3, 0.0045], [3150, 0.5, 0.0036], [4680, 0.42, 0.0028], [6950, 0.26, 0.0018], [9200, 0.12, 0.0011], [310, 0.1, 0.014], [176, 0.09, 0.024]], [0.9, 0.0007], 0.1);
        var net = knock([[96, 0.75, 0.05], [171, 0.42, 0.034], [268, 0.2, 0.022]], [1.6, 0.03], 0.86), wood = knock([[232, 0.5, 0.02], [512, 0.32, 0.013], [905, 0.2, 0.008]], [0.7, 0.004], 0.6);
        BUF = {
          hit: [0.985, 1, 1.012, 1.03].map(function (d) { return bake(0.09, click, d); }), rail: [bake(0.22, knock([[74, 0.8, 0.05], [128, 0.45, 0.034], [215, 0.2, 0.018]], [2.2, 0.011], 0.9))],
          cue: [bake(0.16, knock([[148, 0.28, 0.026], [540, 0.26, 0.013], [1210, 0.46, 0.0075], [1790, 0.3, 0.005], [3050, 0.16, 0.003]], [0.8, 0.0012], 0.3))],
          pot: [bake(0.95, function (t, m) { var s = net(t, m); if (t > 0.13) s += 0.5 * wood(t - 0.13, m); m.b = (m.b || 0) * 0.975 + (Math.random() * 2 - 1) * 0.025; if (t > 0.16 && t < 0.74) s += m.b * 1.5 * (1 - (t - 0.16) / 0.58) * (0.8 + 0.2 * Math.sin(150 * t)); if (t > 0.74) s += 0.32 * click(t - 0.74, m) + 0.25 * wood(t - 0.74, m); return s; })],
          tick: [bake(0.05, wood, 1.9)], star: [bake(1.1, knock([[1568, 0.2, 0.3], [2349, 0.13, 0.22], [3136, 0.1, 0.16], [4704, 0.05, 0.09]], [0.05, 0.002], 0.2))],
          bump: [bake(0.4, function (t) { return Math.sin(6.2832 * (190 * t + 260 * t * t)) * 0.6 * Math.exp(-t / 0.09) + Math.sin(6.2832 * 1330 * t) * 0.25 * Math.exp(-t / 0.03); })],
          boom: [bake(1.5, function (t, m) { m.a = (m.a || 0) * 0.93 + (Math.random() * 2 - 1) * 0.07; return Math.max(-1, Math.min(1, m.a * 5 * Math.exp(-t / 0.3) + Math.sin(6.2832 * (62 * t - 14 * t * t)) * 0.9 * Math.exp(-t / 0.35))); })],
          bar: [bake(1.2, knock([[523.25, 0.5, 0.26], [2093, 0.12, 0.07], [5190, 0.05, 0.025]], [0.12, 0.003], 0.7))]
        };
        var rl = ac.createBufferSource(), lp = ac.createBiquadFilter(); rl.buffer = bake(1.7, function (_t, m) { m.a = (m.a || 0) * 0.96 + (Math.random() * 2 - 1) * 0.04; return m.a * 3; }); rl.loop = true; lp.type = 'lowpass'; lp.frequency.value = 420; rollG = ac.createGain(); rollG.gain.value = 0; rl.connect(lp); lp.connect(rollG); rollG.connect(out); rl.start();
      }
      if (ac.state === 'suspended') ac.resume(); return ac;
    }
    function bake(len, f, d) { var n = Math.round(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), v = b.getChannelData(0), m = { d: d || 1 }; var top = 0; for (var i = 0; i < n; i++) { v[i] = f(i / ac.sampleRate, m) * Math.min(1, (n - i) / 200); top = Math.max(top, Math.abs(v[i])); } if (top > 0.85) for (i = 0; i < n; i++) v[i] *= 0.85 / top; return b; }
    function play(k, vol, x, dull, rate, at) {
      var a = audio(); if (!a) return; var s = a.createBufferSource(), v = a.createGain(), p = a.createStereoPanner(), B = BUF[k], t = a.currentTime + (at || 0); s.buffer = B[(Math.random() * B.length) | 0]; s.playbackRate.value = (rate || 1) * (at == null ? 0.985 + Math.random() * 0.03 : 1); v.gain.value = vol; p.pan.value = x == null ? 0 : Math.max(-0.7, Math.min(0.7, (x / L - 0.5) * 1.3));
      var e = s; if (dull) { var q = a.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = dull; s.connect(q); e = q; } e.connect(v); v.connect(p); p.connect(out); p.connect(room); s.start(t);
    }
    function rolling(v) { if (rollG && ac.state === 'running') rollG.gain.setTargetAtTime(muted ? 0 : Math.min(0.09, v * 0.012), ac.currentTime, 0.06); }
    function snd(k, v, x) {
      if (k === 'hit') { var n = performance.now(); if (n - lastSnd < 6 && v < 1.5) return; lastSnd = n; v = Math.min(1, v / 4.5); play('hit', 0.05 + 0.95 * Math.pow(v, 1.15), x, 2600 + 15000 * v); }
      else if (k === 'rail') { v = Math.min(1, v / 4); play('rail', 0.08 + 0.75 * v, x, 500 + 2600 * v); }
      else if (k === 'cue') play('cue', 0.2 + 0.7 * v, x, 2200 + 9000 * v);
      else if (k === 'pot') play('pot', 0.55 + Math.min(0.35, v * 0.1), x);
      else if (k === 'bump') play('bump', 0.25 + Math.min(0.4, v * 0.12), x); else if (k === 'boom') play('boom', 0.9, x); else if (k === 'coin') play('star', 0.5, x); else if (k === 'tick') play('tick', 0.3);
      else if (k === 'bad') { play('bar', 0.4, null, 900, 0.5, 0); play('bar', 0.4, null, 900, 0.42, 0.17); }
      else if (k === 'win') [1, 1.26, 1.5, 2].forEach(function (f, i) { play('bar', 0.42, null, 0, f, i * 0.11); });
    }

    // ── words ──
    var toastT = 0;
    function toast(s, bad, ms, more) { toastEl.textContent = s; if (more) { var m = document.createElement('small'); m.textContent = more; toastEl.appendChild(m); } toastEl.classList.toggle('is-bad', !!bad); toastEl.classList.add('on'); clearTimeout(toastT); toastT = later(function () { toastEl.classList.remove('on'); }, ms || 1900); }
    var KIND = ['', 'pilnās', 'strīpainās'];
    function yours(i) { var s = game.side && game.side[i]; return !s ? '' : w.b.some(function (b) { return b.on && b.id && b.id !== 8 && b.id < 20 && sideOf(b.id) === s; }) ? KIND[s] : 'melnā 8'; }
    function tip() {
      var t = '', touch = ptr && ptr.touch, tips = store(TIPS) || 0;
      if (state === 'aim') {
        if (drag && (drag.k === 'pull' || drag.k === 'pow')) t = aim.p > 0.03 ? 'Atlaid, lai sistu' : 'Velc jebkurā virzienā';
        else if (hand && !tips) t = 'Balto vari pārvilkt, kur gribi';
        else if (pv && pv.bad) t = pv.boom ? 'Tur ir mīna!' : game.mode === 'path' ? 'Vispirms jātrāpa ' + low(w.b) : 'Tev jāsit ' + (yours(game.turn) || 'jebkura, tikai ne 8');
        else if (tips < 4) t = touch ? 'Velc pa galdu, lai mērķētu. Spēks ir joslā pa kreisi' : 'Mērķē ar peli, nospied un velc jebkurā virzienā';
        else t = game.mode === 'path' ? goal(LEVELS[game.lvl]) : game.mode === 'daily' ? 'Notīri galdu, 8 pēdējā' : yours(game.turn) ? 'Tev jāsit ' + yours(game.turn) : 'Pirmā iesistā izšķir: pilnās vai strīpainās';
      } else if (state === 'cpu') t = shot && spinEl.classList.contains('is-bot') ? short(player(1)) + ': ' + spinName(shot).toLowerCase() : player(1) + ' domā'; else if (state === 'roll' && !replaying) t = speed > 1 ? '' : 'Klikšķis paātrina';
      if (tipEl.textContent !== t) tipEl.textContent = t;
    }
    // the computer's words: a bubble at its face; the face keeps the feeling a little longer
    var mood = '', moodT = 0, sayT = 0, said = [];
    function feel(m, ms) { mood = m; clearTimeout(moodT); var e = $('.p9-bar .p9-bot'); if (e) e.src = botPic(game.lv, m || BOT[game.lv].rest || 'calm'); if (m) moodT = later(function () { if (game && game.mode === 'cpu') feel(''); }, ms); }
    function hush() { clearTimeout(sayT); var e = $('.p9-say'); if (e) e.remove(); }
    function talk(ev, odds) {
      if (closed || replaying || !game || game.mode !== 'cpu') return; feel(FEEL[ev], ev === 'think' ? 1600 : 3600); if (store(HUSH) || Math.random() > (odds || (CPU[game.lv].boss ? 0.9 : 0.6))) return;
      var own = (OWN[game.lv][ev] || '').split('|').filter(Boolean), all = CPU[game.lv].boss && own.length ? own : own.concat(own, WORDS[ev].split('|')), fresh = all.filter(function (t) { return said.indexOf(t) < 0; }), t = (fresh.length ? fresh : all)[(Math.random() * (fresh.length || all.length)) | 0];
      said = said.concat(t).slice(-12); hush(); var pl = $('.p9-pl.is-r'); if (!pl) return; var B = box.getBoundingClientRect(), P = pl.getBoundingClientRect(), z = box.offsetWidth / B.width, e = document.createElement('div');
      e.className = 'p9-say'; e.innerHTML = '<span>' + esc(t) + '</span>' + por(game.p2, FEEL[ev]); e.style.right = Math.round((B.right - P.right) * z) + 'px'; e.style.top = Math.round((P.bottom - B.top) * z + 7) + 'px'; box.appendChild(e); sayT = later(hush, 1500 + t.length * 55);
    }
    function player(i) { return i ? game.p2 : game.p1; }
    function face(n) { var p = game.mode === 'cpu' && n === game.p2 ? botImg(game.lv, mood) : pic(n); return '<i><s' + (/^[A-ZĀ-Ž0-9]{1,2}$/i.test(p) ? ' class="is-tx"' : '') + '>' + p + '</s></i>'; }
    function paintBar() {
      var bar = $('.p9-bar'); if (!game) { bar.innerHTML = ''; return; }
      var l = game.lvl != null && game.mode === 'path' ? LEVELS[game.lvl] : null, lead = game.mode === 'daily' && board && board.today && board.today[0];
      var balls = function (i) {
        var s = game.side && game.side[i], h = '', k; if (!s) { for (k = 0; k < 7; k++) h += '<u></u>'; return h; } if (yours(i) === 'melnā 8') return '<img alt="8" src="' + ballImg(8) + '"> tikai melnā';
        for (k = s === 1 ? 1 : 9; k < (s === 1 ? 8 : 16); k++) h += '<img alt="' + k + '" src="' + ballImg(k) + '"' + (w.b.some(function (b) { return b.id === k && b.on; }) ? '' : ' class="is-out"') + '>'; return h;
      };
      var one = function (i, n, pts, row, on) { return '<div class="p9-pl' + (i ? ' is-r' : '') + (on ? ' is-on' : '') + '" title="' + esc(n) + '">' + face(n) + '<div><div class="p9-nm"><span>' + esc(short(n).replace('Dr. ', '')) + '</span><b>' + pts + '</b></div><div class="p9-bs">' + row + '</div></div></div>'; };
      var left = l ? 0 : w.b.filter(function (b) { return b.on && b.id && b.id < 20; }).length, stars = l && starOf(who, game.lvl);
      bar.innerHTML = btn('menu', 'menu', 'Izvēlne') + '<div class="p9-hud">' + one(0, game.p1, l ? (stars ? '★'.repeat(stars) : '') : num(game.s[0].pts), l ? esc(l.n) : game.mode === 'daily' ? esc(DAYS[dayNo(game.day)].t) : balls(0), !game.over && !game.turn)
        + '<div class="p9-mid">' + (l ? l.sec ? '<b>' + l.sec + '</b><small>sekundes</small>' : '<b>' + Math.max(0, l.max - game.shots) + '</b><small>sitieni</small>' : game.mode === 'daily' ? '<b>' + left + '</b><small>bumbas</small>' : '<b>' + SHOT + '</b><small>sek.</small>') + '</div>'
        + (l ? '<div class="p9-pl is-r is-on" style="--t:0"><div><div class="p9-nm"><span>' + (l.sec ? 'Iesistas ' + game.s[0].pots : '★★★ par ' + l.par) + '</span></div><div class="p9-bs">' + (l.sec ? '★ ' + l.stars[0] + ', ★★ ' + l.stars[1] + ', ★★★ ' + l.stars[2] : l.co ? '★ savāktas ' + game.got.filter(Boolean).length + ' no ' + l.co.length : '') + '</div></div></div>'
          : game.p2 ? one(1, game.p2, num(game.s[1].pts), balls(1), !game.over && game.turn) : lead ? one(1, lead.name, num(lead.score), 'šodienas līderis', false) : '<span></span>') + '</div>';
      clockEl = null; paintClock();
    }
    function ballImg(id) { if (!IMG[id]) { var c = document.createElement('canvas'); paintBall(c, id, [1, 0, 0, 0, 1, 0, 0, 0, 1], 72); var q = c.getContext('2d'); q.drawImage(blob(40, [[0, 'rgba(255,255,255,.95)'], [0.5, 'rgba(255,255,255,.4)'], [1, 'rgba(255,255,255,0)']]), 14, 7, 26, 18); IMG[id] = c.toDataURL(); } return IMG[id]; }
    function paintRack() {   // the return rail beside the table: every ball that fell, in its order
      var t = !game || game.mode === 'path'; box.classList.toggle('no-tray', t); if (t) { trayEl.textContent = ''; return; }
      var on = {}; w.b.forEach(function (b) { if (b.on) on[b.id] = 1; }); game.out = (game.out || []).filter(function (id) { return !on[id]; }); for (var k = 1; k < 16; k++) if (!on[k] && game.out.indexOf(k) < 0) game.out.push(k);
      [].slice.call(trayEl.children).forEach(function (e) { if (game.out.indexOf(+e.alt) < 0) e.remove(); });
      game.out.forEach(function (id) { if (!trayEl.querySelector('[alt="' + id + '"]')) { var e = new Image(); e.alt = id; e.src = ballImg(id); if (state === 'roll') e.className = 'is-new'; trayEl.appendChild(e); } });
    }
    // ── the clock: thirty seconds a shot between two players, a minute for a level against time ──
    var clockEl = null, leftS = SHOT, tickAt = 0, clk = setInterval(tick, 250);
    function paintClock() {
      if (!game) return; var l = game.mode === 'path' && LEVELS[game.lvl]; if (game.mode === 'daily' || l && !l.sec) return;
      clockEl = clockEl || $('.p9-mid'); if (!clockEl) return; var s = Math.max(0, Math.ceil(leftS)), low5 = s <= (l ? 10 : 7), pl = $('.p9-pl.is-on'); clockEl.firstChild.textContent = s; clockEl.classList.toggle('is-low', low5);
      if (pl) { pl.style.setProperty('--t', Math.max(0, leftS / (l ? l.sec : SHOT)).toFixed(3)); pl.style.setProperty('--tc', low5 ? '#FF5A4A' : '#62E26C'); }
    }
    function tick() {
      var n = performance.now(), dt = Math.min(1, (n - tickAt) / 1000); tickAt = n; if (closed || !game || game.over || replaying || document.visibilityState === 'hidden' || box.classList.contains('is-cover')) return;
      var l = game.mode === 'path' && LEVELS[game.lvl], was = Math.ceil(leftS);
      if (l ? !(l.sec && game.on && state !== 'idle') : game.mode === 'daily' || state !== 'aim') return;
      leftS -= dt; if (Math.ceil(leftS) < was) paintClock(); if (Math.ceil(leftS) < was && leftS < 5 && leftS > 0) snd('tick'); if (Math.ceil(leftS) < was && was === 15 && !l) talk('wait');
      if (leftS > 0) return; if (l) { if (state === 'aim') { cancel(); finishLevel(); } return; }
      cancel(); drag = null; game.s[game.turn].foul++; game.idle = (game.idle || 0) + 1; game.turn = game.turn ? 0 : 1; hand = true; handKitchen = game.brk; snd('bad'); toast('Laiks beidzies. Sit ' + short(player(game.turn)), true, 2200); paintBar(); talk('late', 1);
      if (game.idle > 1) { game.idle = 0; go(); menu(); } else go();   // nobody at the table: the game waits in its menu
    }
    function cover(html, cls) {
      uncover(); var el = document.createElement('div'); el.className = 'p9-over'; el.innerHTML = '<div class="p9-card ' + (cls || '') + '" tabindex="-1">' + html + '</div>'; box.appendChild(el); box.classList.add('is-cover');
      el.firstChild.focus({ preventScroll: true }); return el;
    }
    function uncover() { var e = $('.p9-over'); if (e) e.remove(); box.classList.remove('is-cover'); document.removeEventListener('minka:personal-emoji', redoor); }

    // ── the size: the table as large as it goes, its panel beside it or under it ──
    function layout() {
      cw = box.offsetWidth; ch = box.offsetHeight; if (!cw || !ch) return;
      var small = cw <= 520, top = small ? 46 : 58, OW = L + 0.27, OH = W + 0.27, lw = small ? 34 : 54, pw = cw > 1100 ? 158 : 124, tw = cw > 1100 ? 34 : 24, ph = small ? 112 : 138;
      var sA = Math.min((cw - lw - tw - pw - 14) / OW, (ch - top - 6) / OH), sB = Math.min((cw - lw - 6) / OW, (ch - top - ph) / OH); side = sA > sB; S = side ? sA : sB;
      var wd = OW * S, th = OH * S, m = 0.135 * S;
      if (side) { ox = lw + (cw - pw - tw - 10 - lw - wd) / 2 + m; oy = top + (ch - top - th) / 2 + m; } else { ox = lw + (cw - lw - wd) / 2 + m; oy = top + Math.min(20, (ch - top - ph - th) / 3) + m; }
      box.classList.toggle('is-side', side); if ((trayEl.parentNode === box) !== side) (side ? box : panel.lastChild).insertBefore(trayEl, side ? powEl : panel.lastChild.firstChild);
      var pt = side ? top : oy + (W + 0.135) * S, pH = ch - pt - 4, pW = side ? pw : cw, top0 = oy - RAIL * S, high = (W + 2 * RAIL) * S;
      Object.assign(panel.style, side ? { left: cw - pw - 2 + 'px', top: top + 'px', width: pw + 'px', height: pH + 'px' } : { left: 0, top: pt + 'px', width: cw + 'px', height: pH + 'px' });
      Object.assign(powEl.style, { left: Math.max(small ? 4 : 8, ox - m - lw + (small ? 4 : 8)) + 'px', top: top0 + 'px', width: (small ? 26 : 36) + 'px', height: high + 'px' });
      Object.assign(trayEl.style, side ? { left: ox + (L + RAIL) * S + 5 + 'px', top: top0 + high * 0.1 + 'px', width: tw + 'px', height: high * 0.9 + 'px' } : { left: '', top: '', width: '', height: '' });
      lensPx = Math.round(side ? Math.min(pw - 14, pH * 0.3, 146) : Math.min(pH - 16, cw * 0.27, 200));
      var sp = Math.round(side ? Math.min(pw * 0.66, pH * 0.22, 96) : Math.min(pH * 0.62, cw * 0.18, 112)), cW = side ? pw - 12 : Math.min(330, cw - lensPx - sp - (small ? 36 : 64));
      box.style.setProperty('--l', lensPx + 'px'); box.style.setProperty('--s', sp + 'px'); box.style.setProperty('--c', cW + 'px'); box.style.setProperty('--b', Math.max(13, Math.min(24, (cW - 12) / 15 + 3)) + 'px'); box.style.setProperty('--ty', oy + W * S * 0.15 + 'px'); box.style.setProperty('--tx', X(L / 2) + 'px');
      canvases();
    }
    function theme() { return game ? game.th || 0 : DAYS[dayNo(rigaDay())].th; }
    function look() { if (theme() !== themeNo) canvases(); }
    function canvases(balls) {   // balls: only their canvas, the table stays
      if (!cw) return;
      // the screen's own pixels (the calendar's zoom counted in), within what an old graphics chip draws with ease
      var q = Math.min(2, (seen || (window.devicePixelRatio || 1))), cap = LITE ? 1.1e6 : 2.6e6; if (cw * ch * q * q > cap) q = Math.sqrt(cap / cw / ch); Q = q * quality;
      dc.width = Math.round(cw * Q); dc.height = Math.round(ch * Q); if (balls) { dirty(); return; }
      tc.width = Math.round(cw * q); tc.height = Math.round(ch * q);
      var t = tc.getContext('2d'); t.setTransform(q, 0, 0, q, 0, 0); paintTable(t, cw, ch, ox, oy, S, LOOK[themeNo = theme()]);
      lens.width = lens.height = Math.round(lensPx * Math.min(2, q)); cueIms = {};
      if (!SH) { SH = blob(64, [[0, 'rgba(0,0,0,.62)'], [0.55, 'rgba(0,0,0,.36)'], [1, 'rgba(0,0,0,0)']]); GL = blob(48, [[0, 'rgba(255,255,255,1)'], [0.42, 'rgba(255,254,246,.95)'], [0.62, 'rgba(255,250,235,.3)'], [1, 'rgba(255,250,235,0)']]); }
      if (w) w.b.forEach(function (b) { b.D = 0; b.LD = 0; });
      dirty();
    }

    // ── drawing ──
    function paintSheet(r) {   // all the turned balls on one sheet first, so the graphics chip gets one picture a frame, not sixteen
      var D = Math.max(14, Math.min(72, Math.round(r * 2 * Q * (r * Q < 10 ? 2 : 1.3)))); if (!sheet) { sheet = document.createElement('canvas'); sheet.getContext('2d', { willReadFrequently: true }); }
      if (D !== sheetD) { sheetD = D; sheet.width = 16 * (D + 2); sheet.height = D; w.b.forEach(function (b) { b.D = 0; }); }
      w.b.forEach(function (b) { if (b.on && !b.fix && (b.D !== D || b.at !== b.V)) { paintBall(sheet, b.id, b.M, D, b.id * (D + 2)); b.D = D; b.at = b.V; } });
    }
    function drawBall(q, b, x, y, r, px, big) {   // r in the canvas' own units, px: real pixels per unit
      if (big) { var D = Math.max(14, Math.min(108, Math.round(r * 2 * px * 1.5))); if (b.LD !== D || b.Lat !== b.V) { if (!b.Lc) b.Lc = document.createElement('canvas'); paintBall(b.Lc, b.id, b.M, D); b.LD = D; b.Lat = b.V; } q.drawImage(b.Lc, x - r, y - r, r * 2, r * 2); }
      else q.drawImage(sheet, b.id * (sheetD + 2), 0, sheetD, sheetD, x - r, y - r, r * 2, r * 2);
      // the three lamps over the table, each mirrored where this ball would show it
      for (var i = 0; i < 3; i++) { var lx = L * (0.2 + 0.3 * i) - b.x, ly = W / 2 - 0.12 - b.y, d = Math.hypot(lx, ly, 0.75), nz = 0.75 / d + 1, n = Math.hypot(lx / d, ly / d, nz), e = r * (i === 1 ? 0.5 : 0.36); q.globalAlpha = (q === g && b.fade != null ? b.fade : 1) * (i === 1 ? 0.95 : 0.6); q.drawImage(GL, x + lx / d / n * r - e / 2, y + ly / d / n * r - e / 2, e, e); }
      q.globalAlpha = 1;
    }
    function shadow(q, b, x, y, r) { var dx = (b.x - L / 2) * 0.32 * r, dy = (b.y - W / 2 + 0.25) * 0.6 * r; q.globalAlpha = 0.75; q.drawImage(SH, x - r * 1.35 + dx, y - r * 1.35 + dy, r * 2.7, r * 2.7); q.globalAlpha = 0.6; q.drawImage(SH, x - r * 1.12 + dx * 0.25, y - r * 1.12 + dy * 0.25 + r * 0.1, r * 2.24, r * 2.24); q.globalAlpha = 1; }
    function line(q, a, wd, col, dash) { q.beginPath(); a.forEach(function (p, i) { q[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); q.lineWidth = wd; q.strokeStyle = col; q.setLineDash(dash || []); q.stroke(); q.setLineDash([]); }
    function reach(x, y, d, len) { for (var i = 0; i < 2; i++) { var p = i ? y : x, v = d[i], m = i ? W : L; if (v > 0) len = Math.min(len, (m - p) / v); else if (v < 0) len = Math.min(len, -p / v); } return Math.max(0, len); }   // no line leaves the cloth
    function guideLen() { return R * (2 + 3 * (game.mode === 'cpu' ? CPU[game.lv].guide : 0.55)); }   // two to five radii: which way, not where to
    function preview() {   // the real shot, run to the first meeting, always at one power (the advice's own, if there is one): the lines stand still while the power is pulled
      var c = w.b[0], p = hintShot ? hintShot.p : 0.42, path = [[c.x, c.y]], v = firstMeet(w.b.filter(function (b) { return b.on; }), aim.a, p, aim.sx, aim.sy, path), k = v.b[0];
      pv = { path: path, hit: v.first, end: null, bad: !!v.boom, boom: !!v.boom };
      if (v.first) {
        var m = v.meet, tv = Math.hypot(m[2], m[3]) || 1, cv = Math.hypot(m[4], m[5]);
        pv.end = [m[0], m[1]]; pv.t = w.b.filter(function (b) { return b.id === v.first; })[0]; pv.dir = [m[2] / tv, m[3] / tv]; pv.share = tv / (tv + cv); pv.cdir = cv > 0.02 ? [m[4] / cv, m[5] / cv] : [0, 0]; pv.bad = marks.indexOf(v.first) < 0 && !game.brk;
      } else pv.end = [k.x, k.y];
      path.push(pv.end);
      if (path.length > 2) { var q = path[1], z = path[2], n = Math.hypot(z[0] - q[0], z[1] - q[1]) || 1; pv = { path: path.slice(0, 2), end: q, hit: 0, bad: false, off: [(z[0] - q[0]) / n, (z[1] - q[1]) / n] }; }   // off a cushion the player has to judge for himself
      tip();
    }
    function drawAim(q) {
      if (!pv) preview();
      var col = pv.bad ? 'rgba(255,92,92,.95)' : 'rgba(255,255,255,.88)', r = R * S, e = [X(pv.end[0]), Y(pv.end[1])], gl = guideLen();
      var way = pv.path.map(function (p) { return [X(p[0]), Y(p[1])]; }), stub = function (x, y, d, from, len, a) {   // a short arrow
        len = reach(x + d[0] * from, y + d[1] * from, d, len) * S; if (len < 2) return; from *= S; var o = [X(x) + d[0] * from, Y(y) + d[1] * from], t = [o[0] + d[0] * len, o[1] + d[1] * len], h = Math.min(len * 0.6, r * 0.5), c = 'rgba(255,255,255,' + a + ')';
        line(q, [o, t], Math.max(1.6, S * 0.005), c); line(q, [[t[0] - (d[0] + d[1] * 0.7) * h, t[1] - (d[1] - d[0] * 0.7) * h], t, [t[0] - (d[0] - d[1] * 0.7) * h, t[1] - (d[1] + d[0] * 0.7) * h]], Math.max(1.6, S * 0.005), c);
      };
      line(q, way, Math.max(2.6, S * 0.0085), 'rgba(0,0,0,.28)'); line(q, way, Math.max(1.3, S * 0.0042), col);
      q.beginPath(); q.arc(e[0], e[1], r, 0, 7); q.lineWidth = Math.max(1.2, S * 0.0036); q.strokeStyle = col; q.stroke();
      if (pv.bad) { var z = r * 0.5; line(q, [[e[0] - z, e[1] - z], [e[0] + z, e[1] + z]], 2, col); line(q, [[e[0] + z, e[1] - z], [e[0] - z, e[1] + z]], 2, col); }
      else if (pv.hit) { stub(pv.t.x, pv.t.y, pv.dir, R, gl * (0.4 + 0.6 * pv.share), 1); if (pv.cdir[0] || pv.cdir[1]) stub(pv.end[0], pv.end[1], pv.cdir, R, gl * (1 - 0.6 * pv.share), 0.6); }
      else if (pv.off) stub(pv.end[0], pv.end[1], pv.off, R, gl * 0.7, 0.6);
      if (hintShot) { var c = w.b[0]; line(q, [[X(c.x), Y(c.y)], [X(c.x) + Math.cos(hintShot.a) * S * 0.5, Y(c.y) + Math.sin(hintShot.a) * S * 0.5]], Math.max(2, S * 0.006), '#EDBE55', [S * 0.02, S * 0.016]); }
    }
    function drawLens() {
      var q = lg, k = lens.width / lensPx, n = lensPx, z = n * 0.21 / R, mid = pv && pv.hit ? [(pv.end[0] + pv.t.x) / 2, (pv.end[1] + pv.t.y) / 2] : pv ? pv.end : [L / 2, W / 2], cl = LOOK[themeNo].cloth, r = R * z;
      var lx = function (v) { return n / 2 + (v - mid[0]) * z; }, ly = function (v) { return n / 2 + (v - mid[1]) * z; };
      q.setTransform(k, 0, 0, k, 0, 0); q.save(); q.beginPath(); q.arc(n / 2, n / 2, n / 2, 0, 7); q.clip();
      q.drawImage(tc, X(mid[0] - n / 2 / z) * tc.width / cw, Y(mid[1] - n / 2 / z) * tc.width / cw, n / z * S * tc.width / cw, n / z * S * tc.width / cw, 0, 0, n, n);
      if (pv) {
        w.b.forEach(function (b) { if (!b.on || !b.id || b.fix) return; var x = lx(b.x), y = ly(b.y); if (x < -r || y < -r || x > n + r || y > n + r) return; shadow(q, b, x, y, r); drawBall(q, b, x, y, r, k, true); });
        var col = pv.bad ? '#FF5C5C' : '#fff', p = pv.path[pv.path.length - 2];
        line(q, [[lx(p[0]), ly(p[1])], [lx(pv.end[0]), ly(pv.end[1])]], 1.5, col); q.beginPath(); q.arc(lx(pv.end[0]), ly(pv.end[1]), r, 0, 7); q.fillStyle = 'rgba(255,255,255,.2)'; q.fill(); q.lineWidth = 1.8; q.strokeStyle = col; q.stroke();
      } else { q.fillStyle = cl[1] + '88'; q.fillRect(0, 0, n, n); }
      q.restore();
    }
    function cueNo(i) { return i && game.mode === 'cpu' ? CPU[game.lv].cue : cueOf(player(i) || who); }
    function drawCue(q, back) {
      var c = w.b[0]; if (!c.on) return; var no = cueNo(game && !game.over || replaying ? game.turn : 0), cueIm = cueIms[no] || (cueIms[no] = cueArt(S * Math.min(1.5, Q), no)), k = 1 / Math.min(1.5, Q), x = X(c.x), y = Y(c.y), gap = R * S * 1.12 + back * S;
      q.save(); q.translate(x, y); q.rotate(aim.a);
      q.save(); q.rotate(-aim.a); q.translate(S * 0.008, S * 0.018); q.rotate(aim.a); q.globalAlpha = 0.28; q.fillStyle = '#000'; q.beginPath(); q.moveTo(-gap, -1); q.lineTo(-gap - cueIm.w * k, -cueIm.h * k * 0.26); q.lineTo(-gap - cueIm.w * k, cueIm.h * k * 0.26); q.lineTo(-gap, 1); q.fill(); q.restore();
      q.drawImage(cueIm.c, -gap - cueIm.w * k, -cueIm.h * k / 2 + aim.sx * R * S * 0.8, cueIm.w * k, cueIm.h * k); q.restore();
    }
    function render() {
      g.setTransform(Q, 0, 0, Q, 0, 0); g.clearRect(0, 0, cw, ch); if (!w) return;
      var r = R * S, i;
      if (glow != null && (state === 'aim' || state === 'roll' || state === 'cpu' || state === 'swing')) { var gp = POCKETS[glow], gr = (glow % 3 === 1 ? 0.052 : 0.064) * S; g.lineWidth = Math.max(3, S * 0.014); g.strokeStyle = game.mod.gold ? '#FFD23C' : '#5BE36A'; g.globalAlpha = 0.35; g.beginPath(); g.arc(X(gp[0]), Y(gp[1]), gr * 1.18, 0, 7); g.stroke(); g.globalAlpha = 1; g.lineWidth *= 0.5; g.beginPath(); g.arc(X(gp[0]), Y(gp[1]), gr, 0, 7); g.stroke(); }
      var lv = level(); if (lv && lv.land) { var ld = lv.land; g.fillStyle = 'rgba(91,227,106,.16)'; g.beginPath(); g.arc(X(ld[0]), Y(ld[1]), ld[2] * S, 0, 7); g.fill(); g.lineWidth = Math.max(1.5, S * 0.006); g.strokeStyle = 'rgba(120,245,135,.85)'; g.setLineDash([S * 0.02, S * 0.014]); g.stroke(); g.setLineDash([]); }
      if (w.co) w.co.forEach(function (c, k) { if (!w.got[k]) g.drawImage(sprite('star'), X(c[0]) - r * 1.5, Y(c[1]) - r * 1.5, r * 3, r * 3); });
      if (state === 'aim' && (ring > 0 || marks.length === 1)) w.b.forEach(function (b) { if (!b.on || marks.indexOf(b.id) < 0) return; g.beginPath(); g.arc(X(b.x), Y(b.y), r * (1.3 + (ring > 0 ? 0.4 * Math.abs(Math.sin(ring * 5)) : 0)), 0, 7); g.lineWidth = Math.max(1.4, S * 0.005); g.strokeStyle = 'rgba(255,255,255,' + (ring > 0 ? 0.85 : 0.5) + ')'; g.stroke(); });
      paintSheet(r); w.b.forEach(function (b) { if (b.on && !b.fix) shadow(g, b, X(b.x), Y(b.y), r); });
      falling.forEach(function (f) { var u = f.t / 0.34, p = POCKETS[f.k], e = Math.min(1, u * 1.4), x = f.x + (p[0] - f.x) * e, y = f.y + (p[1] - f.y) * e; f.b.fade = Math.max(0, 1 - Math.max(0, u - 0.7) / 0.3); f.b.dim = u; g.globalAlpha = f.b.fade; drawFall(f.b, X(x), Y(y), r * (1 - 0.3 * u)); });
      w.b.forEach(function (b) {
        if (!b.on || b.gone) return;
        if (b.fix) { var e = r * (b.id >= 30 ? 1.32 : 1.28) * (1 + (b.pop || 0) * 1.4); g.drawImage(sprite(b.id >= 30 ? 'mine' : 'spring'), X(b.x) - e, Y(b.y) - e, e * 2, e * 2); return; }
        g.globalAlpha = 1; drawBall(g, b, X(b.x), Y(b.y), r, Q);
      });
      if (game && game.mod.dark && !game.over) drawDark();
      if (state === 'aim' && !(drag && drag.k === 'hand')) drawAim(g);
      if (state === 'aim' && drag && drag.k !== 'hand' && aim.p > 0.02) {   // the pull, round the white
        var c0 = w.b[0], pr = Math.max(17, r * 2.3), hue = 105 - 105 * aim.p; g.lineWidth = Math.max(4, r * 0.38); g.strokeStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(X(c0.x), Y(c0.y), pr, 0, 7); g.stroke(); g.lineCap = 'round'; g.strokeStyle = 'hsl(' + hue + ' 90% 55%)'; g.beginPath(); g.arc(X(c0.x), Y(c0.y), pr, -1.5708, -1.5708 + 6.2832 * aim.p); g.stroke(); g.lineCap = 'butt';
      }
      if (hand && state === 'aim') { var c = w.b[0]; g.setLineDash([4, 4]); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(X(c.x), Y(c.y), r * 1.6, 0, 7); g.stroke(); g.setLineDash([]); }
      if ((state === 'aim' && !(drag && drag.k === 'hand')) || state === 'cpu' || state === 'swing') drawCue(g, state === 'aim' ? 0.012 + aim.p * 0.24 : cueBack);
      for (i = 0; i < fx.length; i++) {
        var f = fx[i], v = 1 - f.t / f.m; g.globalAlpha = Math.max(0, v) * (f.o || 1);
        if (f.k === 'ring') { g.beginPath(); g.arc(f.x, f.y, f.s * (0.3 + 1.2 * (1 - v)), 0, 7); g.lineWidth = Math.max(1, f.s * 0.12 * v); g.strokeStyle = f.c; g.stroke(); }
        else if (f.k === 'spark') { g.fillStyle = f.c; g.beginPath(); g.arc(f.x, f.y, f.s * v, 0, 7); g.fill(); }
        else if (f.k === 'puff') { var s = f.s * (1 + 2 * (1 - v)); g.drawImage(GL, f.x - s, f.y - s, s * 2, s * 2); }
        else { g.save(); g.translate(f.x, f.y); g.rotate(f.r); g.fillStyle = f.c; g.fillRect(-f.s / 2, -f.s / 4 * Math.abs(Math.cos(f.r * 2)), f.s, f.s / 2 * Math.abs(Math.cos(f.r * 2)) + 0.5); g.restore(); }
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      texts.forEach(function (t) { var u = t.t / 1.3; g.globalAlpha = u < 0.7 ? 1 : (1 - u) / 0.3; g.font = '800 ' + Math.max(13, S * 0.052) + 'px Inter, system-ui, sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.65)'; g.strokeText(t.s, t.x, t.y - u * S * 0.09); g.fillStyle = '#FFD873'; g.fillText(t.s, t.x, t.y - u * S * 0.09); });
      g.globalAlpha = 1;
      if (state === 'aim') drawLens();
    }
    function drawDark() {   // a dark hall: light only round the white, along the aim and on what rolls
      var k = 0.25, n = Math.ceil(cw * k), m = Math.ceil(ch * k), c = w.b[0], q, i, lit = function (x, y, s, a) { q.globalAlpha = a; q.drawImage(DK.l, X(x) * k - s * S * k, Y(y) * k - s * S * k, 2 * s * S * k, 2 * s * S * k); };
      if (!DK) { DK = { c: document.createElement('canvas'), l: blob(64, [[0, '#000'], [0.45, 'rgba(0,0,0,.8)'], [1, 'rgba(0,0,0,0)']]) }; } if (DK.c.width !== n || DK.c.height !== m) { DK.c.width = n; DK.c.height = m; }
      q = DK.c.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, n, m); q.fillStyle = 'rgba(2,4,12,.88)'; q.beginPath(); q.roundRect(X(-BAND) * k, Y(-BAND) * k, (L + 2 * BAND) * S * k, (W + 2 * BAND) * S * k, 0.03 * S * k); q.fill(); q.globalCompositeOperation = 'destination-out';
      if (c && !c.id && c.on) lit(c.x, c.y, 0.3, 1); w.b.forEach(function (b) { if (b.on && b.mv && b.id) lit(b.x, b.y, 0.17, 0.85); });
      if ((state === 'aim' && pv) || state === 'cpu') { var a = aim.a, len = state === 'aim' ? Math.hypot(pv.path[1][0] - c.x, pv.path[1][1] - c.y) : 0.8; for (i = 1; i < 9; i++) { var d = i / 8 * (len + 0.05); lit(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 0.13 + 0.05 * d, 0.6); } if (state === 'aim' && pv.hit) lit(pv.end[0], pv.end[1], 0.2, 1); }
      POCKETS.forEach(function (p) { lit(p[0], p[1], 0.1, 0.35); }); g.drawImage(DK.c, 0, 0, n / k, m / k);
    }
    function drawFall(b, x, y, r) { var D = Math.max(14, Math.round(r * 2 * Q)); if (!b.c) b.c = document.createElement('canvas'); paintBall(b.c, b.id, b.M, D); g.drawImage(b.c, x - r, y - r, r * 2, r * 2); g.globalAlpha = Math.min(0.75, b.dim || 0); g.fillStyle = '#0B0302'; g.beginPath(); g.arc(x, y, r + 0.5, 0, 7); g.fill(); g.globalAlpha = 1; }

    // ── the one loop: asked for by kick(), it ends by itself when nothing moves ──
    var need = false;
    function kick() { if (!raf && !closed) { last = 0; raf = requestAnimationFrame(frame); } }
    function dirty() { need = true; kick(); }
    function frame(t) {
      raf = 0; var ms = last ? t - last : 16; last = t; var dt = Math.min(0.05, ms / 1000), going = false; if (ahead) lookAhead();
      if (state === 'roll') {
        going = true; var sp = speed, nine = fin && fin.nine; if (nine != null && !CALM) { var d = nine - w.t; if (d < 0.55 && d > -0.06) { sp = 0.3; if (!fin.zoom) { fin.zoom = true; zoom(fin.k); } } }
        acc += dt * sp; var moving = true, B = w.b, fast = 0;
        while (acc >= DT && moving) { acc -= DT; moving = step(w); }
        B.forEach(function (b) {
          if (!b.on) return; if (turn(b.M, b.wx, b.wy, b.wz, dt * sp)) b.V++;
          if (b.pop) b.pop = Math.max(0, b.pop - dt); fast += Math.hypot(b.vx, b.vy);
        });
        rolling(moving ? fast : 0);
        if (!moving) settle();
        // an old computer: when frames come late for long, fewer pixels
        if (ms > 27 && ms < 200) { if (++slow > 45 && quality > 0.5) { quality *= 0.75; slow = 0; canvases(true); } } else if (slow) slow--;
      } else if (state === 'swing') {
        going = true; cpuT += dt; var u = cpuT / 0.11; cueBack = Math.max(-0.004, shot.back * (1 - u * u)); if (u >= 1) launch();
      } else if (state === 'cpu') { going = true; cpuFrame(dt); }
      if (ring > 0) { ring -= dt; going = true; }
      falling = falling.filter(function (f) { f.t += dt; return f.t < 0.34; }); texts = texts.filter(function (f) { f.t += dt; return f.t < 1.3; });
      fx = fx.filter(function (f) { f.t += dt; if (f.vx != null) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.g || 0) * dt; f.r += (f.vr || 0) * dt; } return f.t < f.m; });
      if (thinking && state === 'aim') { going = true; pump(advise); }
      need = false; render();
      if (going || need || falling.length || texts.length || fx.length) { if (!raf) raf = requestAnimationFrame(frame); } else last = 0;
    }
    function pump(done) { var t0 = performance.now(), r; do { r = thinking.next(); } while (!r.done && performance.now() - t0 < 6); if (r.done) { thinking = null; done(r.value); } }
    function zoom(k) { if (k == null) { view.style.transition = 'transform .5s ease'; view.style.transform = ''; return; } var p = POCKETS[k], z = 1.55, x = X(Math.max(0.2, Math.min(L - 0.2, p[0]))), y = Y(Math.max(0.15, Math.min(W - 0.15, p[1]))); view.style.transition = 'transform .45s cubic-bezier(.3,0,.2,1)'; view.style.transform = 'translate(' + (x - x * z) + 'px,' + (y - y * z) + 'px) scale(' + z + ')'; }
    function ringFx(x, y, s, c) { fx.push({ k: 'ring', x: x, y: y, s: s, c: c, t: 0, m: 0.5 }); }
    function party() { if (CALM) return; var n = LITE ? 40 : 110, C = ['#EDBE55', '#E5484D', '#39B58A', '#4B8BF4', '#F6F1E6', '#B45CE0']; for (var i = 0; i < n; i++) { var l = i % 2; fx.push({ x: l ? 0 : cw, y: ch * 0.75, vx: (l ? 1 : -1) * (120 + Math.random() * cw * 0.75), vy: -ch * (0.5 + Math.random() * 0.95), g: ch * 1.5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 16, s: 6 + Math.random() * 7, c: C[i % 6], t: 0, m: 1.7 + Math.random() }); } kick(); }
    function sparks(x, y, n, cols, sp) { for (var i = 0; i < (LITE ? n / 2 : n); i++) { var a = Math.random() * 6.2832, v = sp * (0.3 + Math.random()); fx.push({ k: 'spark', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: (0.004 + Math.random() * 0.007) * S, c: cols[i % cols.length], t: 0, m: 0.35 + Math.random() * 0.4 }); } }
    function shake(n) { if (!CALM) box.animate([{ translate: '0 0' }, { translate: n + 'px -' + n * 0.7 + 'px' }, { translate: -n + 'px ' + n * 0.7 + 'px' }, { translate: n * 0.6 + 'px ' + n * 0.3 + 'px' }, { translate: '0 0' }], { duration: 260 }); }
    function heard(k, v, x, y, b, j) {
      snd(k, v, x);
      if (k === 'pot') { falling.push({ b: b, k: j, x: x, y: y, t: 0 }); if (b.id) paintRack(); }
      else if (k === 'coin') { ringFx(X(x), Y(y), S * 0.07, '#FFD23C'); sparks(X(x), Y(y), 14, ['#FFE57A', '#FFB52E', '#fff'], S * 0.5); }
      else if (k === 'bump') b.pop = 0.22;
      else if (k === 'boom') { b.gone = true; fx.push({ k: 'puff', x: X(x), y: Y(y), s: S * 0.09, o: 1, t: 0, m: 0.4 }); ringFx(X(x), Y(y), S * 0.2, '#FF8A24'); sparks(X(x), Y(y), 46, ['#FF5A1F', '#FFB52E', '#FFE9A8', '#5a5f6b'], S * 1.1); shake(6); }
    }

    // ── the game ──
    function fresh() { return { pts: 0, run: 0, best: 0, miss: 0, foul: 0, hint: 0, pots: 0, shots: 0, hits: 0 }; }
    function stand(list) {   // these balls, the ones already there keep the way they are turned
      var old = {}; if (w) w.b.forEach(function (b) { old[b.id] = b.M; });
      w = world(list); w.b.forEach(function (b) { b.M = old[b.id] || axes(b.id); b.V = 1; }); w.ev = heard; if (game && game.co) { w.co = game.co; w.got = game.got.slice(); }
    }
    function put(list) { ahead = null; w = null; stand(list); falling = []; }
    function level() { return game && game.mode === 'path' ? LEVELS[game.lvl] : null; }
    function setRules() { var l = level(); rules({ any: l && l.any, eight: !l, ice: game.mod.ice, side: game.side ? game.side[game.turn] : 0 }); }
    function begin(mode, lv, lvl, cup, two) {   // two: the pair of a colleagues' tournament
      var day = rigaDay(), l = lvl != null ? LEVELS[lvl] : null, D = mode === 'daily' ? DAYS[dayNo(day)] : l ? WORLDS[l.w] : {}, r = rng(seedOf('RG8 ' + day)), list, i;
      game = { v: 2, id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10), mode: mode, lv: lv || 0, lvl: l ? lvl : null, day: day, p1: two ? two[0] : who, p2: mode === 'cpu' ? CPU[lv].name : mode === 'duo' ? two ? two[1] : who2 : '', turn: mode === 'duo' && Math.random() < 0.5 ? 1 : 0, s: [fresh(), fresh()], brk: mode !== 'path', over: false, side: null, shots: 0, got: [], mod: { ice: D.ice, dark: D.dark, gold: D.gold }, th: l ? l.w : mode === 'daily' ? D.th : cup ? 5 : mode === 'cpu' ? lv === BOSS ? 4 : lv === CLUB ? 3 : 0 : 0 }; if (cup) game.cup = cup; if (two) game.crew = 1;
      if (mode === 'path') { if (l.co) game.co = l.co; list = l.b.map(function (b) { return { id: b[0], x: b[1], y: b[2] }; }); }
      else { list = rack8(mode === 'daily' ? seedOf('RG8 ' + day) : (Math.random() * 1e9) | 0); if (D.bump) list.push({ id: 20, x: L / 2, y: W * 0.25 }, { id: 21, x: L / 2, y: W * 0.75 }); if (D.co) { game.co = []; for (i = 0; i < 4; i++) game.co.push([0.2 + 0.32 * i + r() * 0.2, i % 2 ? 0.14 + r() * 0.2 : W - 0.14 - r() * 0.2]); } }
      put(list); hand = handKitchen = mode !== 'path'; aim = { a: 0, p: 0, sx: 0, sy: 0 }; leftS = l && l.sec || SHOT;
      uncover(); zoom(null); look(); paintBar(); paintRack(); go();
      hush(); said = []; mood = ''; clearTimeout(moodT); if (mode === 'cpu') soon(function () { if (!game.on) talk('start', 1); }, CALM ? 600 : 1900); meet(); if (cup) toast('Turnīrs: ' + ROUND[cup - 1], false, 3600, short(game.p1) + ' pret ' + short(game.p2) + (mode === 'duo' ? '. Sasit ' + short(player(game.turn)) : '')); else if (mode === 'path') toast(l.n, false, 2800, goal(l)); else if (l) toast(CPU[lv].name, false, 3000, '8 bumbas. Uzvari, lai atvērtu tālāk');
      else if (mode === 'daily') { loadBoard().then(function () { if (!closed && game && !game.over) paintBar(); }); toast('Dienas galds: ' + D.t, false, 2800, D.d); } else toast(mode === 'duo' ? 'Izloze: sasit ' + short(player(game.turn)) + '!' : 'Sasit piramīdu!', false, 2400, 'Pirmā iesistā izšķir: pilnās vai strīpainās');
    }
    function meet() {   // two names meet; a touch of the table and they are gone
      var e = $('.p9-meet'); if (e) e.remove(); if (CALM || !game.p2) return; e = document.createElement('div'); e.className = 'p9-meet'; e.setAttribute('aria-hidden', 'true');
      e.innerHTML = [0, 1].map(function (i) { var n = player(i); return '<div class="p9-pan">' + por(n) + '<span>' + esc(short(n)) + '</span></div>'; }).join('<em>VS</em>'); box.appendChild(e); soon(function () { e.remove(); }, 1850);
    }
    function resume(sv) {
      game = sv.g; if (game.mode === 'cpu') game.p2 = CPU[game.lv].name; hush(); mood = ''; put(sv.b); hand = sv.hand; handKitchen = sv.kit; who2 = game.mode === 'duo' && !game.crew ? game.p2 : who2; aim = { a: 0, p: 0, sx: 0, sy: 0 }; uncover(); look(); paintBar(); paintRack(); go(); if (sv.sent) { thinking = null; cueBack = sv.sent.back; fire(sv.sent); }
    }
    function keep(sent) { var l = level(); store(GAME + who, game && !game.over && !(l && l.sec) ? { g: game, b: sent ? pre : after(w), hand: hand, kit: handKitchen, sent: sent } : null); }   // sent: a shot on its way; closing the game does not take it back
    function goldPocket() { return (rng(seedOf(game.day) + game.shots * 31)() * 6) | 0; }
    function go() {   // a turn begins
      var l = level(), c = w.b[0], to; setRules();
      hintShot = null; powEl.classList.remove('has-h'); drag = null; aim.sx = aim.sy = 0; spinEl.classList.remove('is-bot'); paintSpin(); setPow(0); freeze = null; held = false; rest = []; thinking = null; keep(); if (!l) leftS = SHOT;
      marks = legal(w.b); to = w.b.filter(function (b) { return marks.indexOf(b.id) >= 0; }).sort(function (a, b) { return Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y); })[0]; if (!to) { var i = game.got.length ? [0, 1, 2, 3, 4].filter(function (k) { return !game.got[k]; })[0] : 0, s = (game.co || [])[i] || [L / 2, W / 2]; to = { x: s[0], y: s[1] }; }
      aim.a = Math.atan2(to.y - c.y, to.x - c.x); glow = l && l.k != null ? l.k : game.mod.gold ? goldPocket() : null;
      powEl.firstChild.style.backgroundImage = 'url(' + cuePic(cueNo(game.turn), true) + ')';
      if (game.mode === 'cpu' && game.turn === 1) { state = 'cpu'; cpuT = 0; shot = null; cueBack = 0.03; cpuFrom = aim.a; thinking = game.brk ? null : think(after(w), game.lv, hand); if (game.brk) { c.x = L / 4; c.y = W / 2 + (Math.random() - 0.5) * 0.4; aim.a = cpuFrom = Math.atan2(W / 2 - c.y, L * 0.72 - c.x); shot = { a: aim.a, p: 0.95, sy: 0 }; } else if (!$('.p9-say')) talk('think', 0.3); }
      else { state = 'aim'; ring = CALM ? 0 : 1.3; }
      hintBtn.disabled = state !== 'aim' || game.brk || !!(l && l.sec); cursor(); tip(); paintClock(); dirty();
    }
    function cpuFrame(dt) {
      if (box.classList.contains('is-cover')) return;
      cpuT += dt;
      if (thinking) { pump(function (s) { shot = s; if (s.at) { w.b[0].x = s.at[0]; w.b[0].y = s.at[1]; } hand = false; var o = CPU[game.lv]; shot.a += gauss() * o.aim * (marks[0] === 8 ? 2 : 1); shot.p = Math.max(0.05, Math.min(1, s.p * (1 + gauss() * o.pw))); cpuT = Math.min(cpuT, 0.5); }); return; }
      var ease = function (a, b) { var u = Math.max(0, Math.min(1, (cpuT - a) / (b - a))); return u * u * (3 - 2 * u); }, d = Math.atan2(Math.sin(shot.a - cpuFrom), Math.cos(shot.a - cpuFrom)), past = (d < 0 ? -1 : 1) * Math.min(0.05, 0.012 + Math.abs(d) * 0.12);
      aim.a = cpuFrom + (d + past) * ease(0.45, 0.95) - past * ease(1.05, 1.4); cueBack = 0.02 + 0.03 * Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, (cpuT - 1.1) / 0.5)) * 2), 2) + ease(1.6, 1.95) * (0.04 + shot.p * 0.22);   // over the mark and back to it, two short strokes, the pull
      if (shot.sy || shot.sx) {   // the spin is seen: the dot travels over the big white ball, and it is said in words
        var n = ease(0.7, 1.3); aim.sx = (shot.sx || 0) * n; aim.sy = shot.sy * n; paintSpin();
        if (!spinEl.classList.contains('is-bot')) { spinEl.classList.add('is-bot'); var c = w.b[0]; texts.push({ x: Math.max(90, Math.min(cw - 90, X(c.x))), y: Math.max(70, Y(c.y) - R * S * 2.4), s: spinName(shot), t: -0.7 }); tip(); }
      }
      if (cpuT > 2.05) { aim.a = shot.a; fire(shot); }
    }
    function spinName(s) { return s.sy < 0 ? 'Spins atpakaļ' : s.sy > 0 ? 'Spins uz priekšu' : 'Sānu spins'; }
    function fire(s) {
      if (state === 'aim') game.idle = 0; game.on = true;
      hand = handKitchen = false; pre = after(w); shot = { a: s.a, p: s.p, sx: s.sx || 0, sy: s.sy || 0, back: state === 'aim' ? 0.012 + s.p * 0.24 : cueBack, got: game.got.slice(), brk: game.brk, side: RULE.side }; aim.a = s.a; aim.sx = shot.sx; aim.sy = shot.sy; hintBtn.disabled = true;
      foresee(); state = 'swing'; cpuT = 0; speed = 1; toastEl.classList.remove('on'); cursor(); tip(); kick();
    }
    function foresee() {   // the same shot run ahead, a few milliseconds a frame: the last ball's fall can then be slowed and shown close
      ahead = world(pre); if (game.co) { ahead.co = game.co; ahead.got = shot.got.slice(); } strike(ahead, shot.a, shot.p, shot.sx, shot.sy); fin = null;
    }
    function lookAhead() {
      var t0 = performance.now(), on = true, n = 0, l = level(), last = null, v = ahead; while (on && (++n % 24 || performance.now() - t0 < 4)) on = step(v); if (on) return; ahead = null;
      if (l) { if (!l.sec && levelShot(l, { b: pre, got: shot.got }, v).done) last = v.pots[v.pots.length - 1]; } else if (judge(pre, v, shot.brk).win) last = v.pots.filter(function (p) { return p.id === 8; })[0];
      fin = last ? { nine: last.t, k: last.k } : {};
    }
    function launch() {
      var l = level(); RULE.side = shot.side; if (!replaying) keep(shot);
      w.b = w.b.filter(function (b) { return b.on; }); w.t = 0; w.first = 0; w.rail = false; w.boom = null; w.pots = []; w.hits = 0; if (game.co) { w.co = game.co; w.got = shot.got.slice(); } w.b.forEach(function (b) { b.vx = b.vy = b.wx = b.wy = b.wz = b.rails = b.bumps = 0; b.mv = false; b.sx = b.x; b.sy = b.y; });
      strike(w, shot.a, shot.p, shot.sx, shot.sy); acc = 0; state = 'roll'; snd('cue', shot.p, w.b[0].x);
      if (l && l.sec) speed = 1.6; tip();
    }
    var FOUL = { white: 'Baltā iekrita', none: 'Neviena bumba netika trāpīta', rail: 'Pēc trāpījuma neviena bumba neskāra malu', mine: 'Trāpīta mīna' };
    function say(k, s, n) { var p = POCKETS[k]; texts.push({ x: Math.max(60, Math.min(cw - 60, X(p[0]))), y: Math.max(70, Y(p[1]) - n * 18), s: s, t: 0 }); }
    function settle() {
      rolling(0); if (replaying) { replaying = false; state = 'over'; zoom(null); ending(); return; }
      game.shots++; if (game.mode === 'path') { settleLevel(); return; }
      var t = game.turn, J = judge(pre, w, game.brk), me = game.s[t], brk = game.brk, solo = game.mode === 'daily', was = yours(t), mine = J.mine, gk = glow; game.brk = false; state = 'idle';
      if (game.co) { var n = w.got.filter(Boolean).length - game.got.filter(Boolean).length; game.got = w.got.slice(); me.pts += 100 * n; }
      if (!brk) { me.shots = (me.shots || 0) + 1; if (!J.foul && !J.lose && (mine.length || J.win)) me.hits = (me.hits || 0) + 1; }
      if (J.lose && !solo) { w.b = w.b.filter(function (b) { return b.on; }); paintRack(); finish(1 - t, true); return; }
      if (J.foul || J.lose) {
        me.foul++; me.run = 0; if (!brk) me.miss++; me.pts = Math.max(0, me.pts - 50); snd('bad'); toast((J.foul === 'wrong' ? J.first === 8 ? 'Melnā 8 ir pēdējā' : 'Bija jāsit ' + (was || 'cita bumba') : J.foul ? FOUL[J.foul] : 'Melnā 8 ir pēdējā') + (solo ? '. −50' : '. Balto liek ' + short(player(1 - t))), true, 2900);
        if (!solo) game.turn = 1 - t; hand = true; handKitchen = false;
      } else {
        var chose = !brk && !solo && !game.side && mine.length ? sideOf(mine[0].id) : 0;
        if (chose) { game.side = t ? [3 - chose, chose] : [chose, 3 - chose]; mine = mine.filter(function (p) { return sideOf(p.id) === chose; }); toast(short(player(t)) + ': ' + KIND[chose], false, 2600, short(player(1 - t)) + ': ' + KIND[3 - chose]); }
        if (J.win) mine = J.pots;
        mine.forEach(function (p, i) {
          me.run++; me.pots++; me.best = Math.max(me.best, me.run); var v = solo ? 60 + 30 * Math.min(8, me.run - 1) : 100 + 50 * Math.min(8, me.run - 1), why = '';
          if (!brk && p.id !== J.first) { v += 100; why = ' kombinācija'; } else if (!brk && p.rails) { v += 100; why = ' no malas'; } else if (!brk && p.far > 1.1) { v += 50; why = ' tāls'; }
          if (p.id === 8) v += 300; if (game.mod.gold && p.k === gk) { v *= 2; why += ' ×2'; } me.pts += v; say(p.k, '+' + v + why, i);
        });
        if (!mine.length) { me.run = 0; if (!brk) me.miss++; if (!solo) { game.turn = 1 - t; if (!brk || !J.pots.length) toast(short(player(game.turn)) + ' sit' + (yours(game.turn) ? ' ' + yours(game.turn) : ''), false, 1300); } }
      }
      if (!w.b.some(function (b) { return b.id === 0 && b.on; })) { var f = freeNear(after(w), L / 4, W / 2, 0), b0 = ball(0, f[0], f[1]); b0.M = axes(0); b0.V = 1; w.b = [b0].concat(w.b.filter(function (b) { return b.id && b.on; })); }
      else w.b = w.b.filter(function (b) { return b.on; });
      if (J.key && !J.win) spot(8);
      paintRack(); paintBar();
      if (J.win) { finish(t); return; }
      if (J.foul || !brk) talk(t ? J.foul ? J.foul === 'white' ? 'white' : 'foul' : !mine.length ? 'miss' : me.run > 2 ? 'run' : 'pot' : J.foul ? J.foul === 'white' ? 'ywhite' : 'yfoul' : !mine.length ? 'ymiss' : me.run > 2 ? 'yrun' : mine[0].id !== J.first || mine[0].rails ? 'yluck' : 'ypot');
      soon(go, J.foul ? 500 : 120); kick();
    }
    function spot(id) { var f = freeNear(after(w), L * 0.72, W / 2, id), b = ball(id, f[0], f[1]); b.M = axes(id); b.V = 1; w.b.push(b); w.b.sort(function (a, c) { return a.id - c.id; }); }
    function settleLevel() {
      var l = level(), me = game.s[0], N = levelShot(l, { b: pre, got: game.got }, w), list = N.b, r = Math.random; state = 'idle'; if (N.foul) me.foul++;
      N.ok.forEach(function (p, i) { me.pots++; me.run++; me.best = Math.max(me.best, me.run); say(p.k, l.sec ? String(me.pots) : p.rails ? 'No malas!' : 'Ir!', i); }); if (!N.ok.length) me.run = 0;
      if (l.sec) l.b.forEach(function (b) { if (b[0] && !list.some(function (o) { return o.id === b[0]; })) { var f = freeNear(list, 0.2 + r() * (L - 0.4), 0.15 + r() * (W - 0.3), b[0]); list.push({ id: b[0], x: f[0], y: f[1] }); } });
      list.sort(function (a, b) { return a.id - b.id; }); game.got = N.got.slice(); stand(list); paintBar();
      if (l.sec ? leftS <= 0 : N.done || game.shots >= l.max) { finishLevel(N.done); return; }
      var why = N.foul ? N.foul === 'wrong' ? 'Vispirms jātrāpa ' + N.want : FOUL[N.foul] : l.one && l.land && N.ok.length ? 'Baltā neapstājās aplī' : l.one && l.co && !N.coins ? 'Zvaigzne palika' : l.one && l.any && N.ok.length ? 'Vajag abas ar vienu sitienu' : N.back.length ? l.bank ? 'Vajag no malas' : l.k != null ? 'Cits maks. Vajag izgaismoto' : 'Vajag caur otru bumbu' : l.one ? 'Vēl ne' : '';
      if (N.foul) snd('bad'); if (why) toast(why, !!N.foul, 1900, N.foul || l.one ? 'Galds atlikts, kā bija' : ''); soon(go, N.foul || l.one ? 650 : 120); kick();
    }
    function award(i, st) {   // a level's stars: the best ones stay, points come only for new ones
      var had = starOf(who, i), gain = Math.max(0, st - had) * (100 + 50 * LEVELS[i].w); game.st = st; game.gain = gain; if (st <= had) return;
      count(who, { score: gain, run: Math.min(15, game.s[0].best) }); var P = store(PATH) || {}, d = (P[who] || '').split(''); for (var k = 0; k <= i; k++) d[k] = d[k] || '0'; d[i] = String(st); P[who] = d.join(''); store(PATH, P);
      if (window.MinkaRecords) window.MinkaRecords.enqueue('pool', { id: game.id + 'l', name: who, mode: 'path', lvl: i, stars: st, day: game.day, score: gain, won: 0, run: Math.min(15, game.s[0].best) });
    }
    function finishLevel(done) {
      var l = level(), me = game.s[0], st = l.sec ? l.stars.filter(function (n) { return me.pots >= n; }).length : !done ? 0 : game.shots <= l.par ? 3 : game.shots <= l.par + 2 ? 2 : 1; if (me.hint) st = Math.min(2, st);
      game.over = true; game.win = st ? 0 : 1; state = 'over'; award(game.lvl, st); keep(); snd(st ? 'win' : 'bad'); if (st === 3) party(); paintBar(); soon(function () { zoom(null); }, 500); soon(ending, st ? 900 : 600);
    }
    function finish(i, early) {
      var me = game.s[i], solo = game.mode === 'daily'; game.over = true; game.win = i; game.early = early; state = 'over'; game.extra = [];
      var add = function (n, v) { if (v) { me.pts += v; game.extra.push([n, v]); } };
      if (game.mode === 'daily') add('Precizitāte', Math.max(0, 800 - 80 * me.miss - 50 * me.hint)); else if (game.mode === 'cpu' && !i) add('Uzvara', CPU[game.lv].win);
      if (!me.miss && !me.foul && !me.hint && me.pots > 7) add('Tīrs galds', 1000);
      if (game.lvl != null) award(game.lvl, i ? 0 : 1 + (me.foul ? 0 : 1) + (me.best > 3 ? 1 : 0));
      keep();
      [0, 1].forEach(function (k) {   // a person's result only: the computer has no place among the colleagues
        if (k && game.mode !== 'duo') return; var s = game.s[k], n = player(k); s.pts = Math.min(10000, Math.round(s.pts)); if (game.mode === 'daily') { var b = store(BEST) || {}; if (b.day !== game.day) b = { day: game.day, by: {} }; game.record = s.pts > (b.by[n] || 0) && !!b.by[n]; b.by[n] = Math.max(b.by[n] || 0, s.pts); store(BEST, b); }
if (!s.pts && solo) return;
        var R9 = { id: game.id + (k ? 'b' : 'a'), name: n, mode: game.mode, day: game.day, score: s.pts, won: game.win === k ? 1 : 0, run: Math.min(15, s.best), vs: solo ? '' : game.mode === 'cpu' ? String(game.lv) : player(1 - k), shots: Math.min(500, s.shots || 0), hits: Math.min(500, s.hits || 0), pots: Math.min(15, s.pots), fouls: s.foul }; if (game.cup === 3 && !game.crew && !k && !i) R9.cup = 1;
        count(n, R9); if (window.MinkaRecords) window.MinkaRecords.enqueue('pool', R9);
      });
      if (game.cup) cupDone(i);
      var lost = game.mode === 'cpu' && i === 1; snd(lost ? 'bad' : 'win'); if (!lost) party(); paintBar();
      soon(function () { zoom(null); }, 500); talk(lost ? 'win' : 'lose', 1); soon(ending, game.mode === 'cpu' && !store(HUSH) ? 2600 : 1300);
    }
    function stars3(n) { var h = ''; for (var i = 0; i < 3; i++) h += i < n ? '<b>★</b>' : '<u>★</u>'; return '<div class="p9-stars" role="img" aria-label="' + n + ' no 3 zvaigznēm">' + h + '</div>'; }
    function hitPc(s) { return s.shots ? Math.round(s.hits / s.shots * 100) + ' %' : '–'; }
    function ending() {
      var i = game.win, j = game.lvl, l = level(), s = game.s[game.mode === 'cpu' ? 0 : i] || game.s[0], lost = game.mode === 'cpu' && i === 1, champ = game.cup === 3 && !lost, n = player(i) || who, el, next = j != null && j < LEVELS.length - 1 && isOpen(who, j + 1);
      var tail = gift() + '<div class="p9-line">' + (game.cup ? '<button type="button" class="p9-pill is-go" data-x="' + (game.crew ? 'crew' : 'cup') + '">' + svg('cup') + (game.crew || i || game.cup > 2 ? 'Turnīra tabula' : 'Tālāk') + '</button><button type="button" class="p9-pill" data-x="replay">' + svg('play') + 'Atkārtojums</button>' + btn('menu', 'menu', 'Izvēlne') + '</div>' : (next && game.st ? '<button type="button" class="p9-pill is-go" data-x="next">' + svg('play') + 'Nākamais</button>' : '') + '<button type="button" class="p9-pill' + (next && game.st ? '' : ' is-go') + '" data-x="again">' + svg('again') + 'Vēlreiz</button>' + (l && l.sec ? '' : '<button type="button" class="p9-pill" data-x="replay">' + svg('play') + 'Atkārtojums</button>') + (j != null ? btn('map', 'map', 'Karte') : (game.mode === 'daily' ? btn('cup', 'board', 'Rekordi') : btn('stat', 'stats', 'Statistika')) + btn('menu', 'menu', 'Izvēlne')) + '</div>');
      if (l) el = cover(stars3(game.st) + '<h3>' + (game.st === 3 ? 'Perfekti!' : game.st ? 'Izdevās!' : 'Vēl ne') + '</h3><div class="p9-what">' + (l.sec ? 'Iesistas ' + s.pots + '. ' + (game.st < 3 ? 'Nākamā zvaigzne par ' + l.stars[game.st] : '') : game.st ? 'Sitieni: ' + game.shots + (game.st < 3 ? s.hint && game.shots <= l.par ? '. Trešā zvaigzne ir bez padoma' : '. Trīs zvaigznes par ' + l.par : '') : goal(l)) + (game.gain ? '<br>+' + num(game.gain) + ' punkti' : '') + '</div>' + tail, 'p9-end');
      else if (game.mode === 'daily') el = cover(por(n) + '<h3>' + (game.record ? 'Tavs jaunais dienas rekords!' : 'Galds notīrīts!') + '</h3><div class="p9-big">' + num(s.pts) + '</div><div class="p9-sum"><span>Garākā sērija</span><b>' + s.best + '</b><span>Precizitāte</span><b>' + hitPc(s) + '</b><span>Sodi</span><b>' + s.foul + '</b>' + (game.extra || []).map(function (e) { return '<span>' + e[0] + '</span><b>+' + num(e[1]) + '</b>'; }).join('') + '</div>' + tail, 'p9-end');
      else {
        var A = game.s[0], B = game.s[1], a = player(0), o = player(1), v = stats(a).vs[game.mode === 'cpu' ? String(game.lv) : o] || [0, 0], line = function (t, x, y, X, Y) { return '<b' + (x > y ? ' class="on"' : '') + '>' + (X || x) + '</b><span>' + t + '</span><b' + (y > x ? ' class="on"' : '') + '>' + (Y || y) + '</b>'; }, ac = function (s) { return s.shots ? s.hits / s.shots : 0; };
        el = cover((champ ? '<img class="p9-won" alt="" src="' + cupPic() + '">' : '') + '<h3>' + (champ ? 'Turnīra čempions: ' + esc(short(n)) + '!' : lost ? 'Šoreiz uzvar ' + esc(n) : esc(short(n)) + ' uzvar!') + '</h3>' + (game.early ? '<div class="p9-what" style="min-height:0">Melnā 8 iekrita par agru</div>' : '')
          + '<div class="p9-duel"><div' + (i ? '' : ' class="is-won"') + '>' + por(a) + '<span>' + esc(short(a)) + '</span></div><em title="Visas jūsu partijas">' + v[0] + '<s>:</s>' + v[1] + '<small>kopā partijas</small></em><div' + (i ? ' class="is-won"' : '') + '>' + por(o, i ? 'laugh' : 'rage') + '<span>' + esc(short(o)) + '</span></div></div>'
          + (j != null ? stars3(game.st) + '<div class="p9-what">★ uzvara, ★ bez sodiem, ★ četras pēc kārtas</div>' : '')
          + '<div class="p9-cmp">' + line('Iesistas bumbas', A.pots, B.pots) + line('Precizitāte', ac(A), ac(B), hitPc(A), hitPc(B)) + line('Garākā sērija', A.best, B.best) + line('Sodi', -A.foul, -B.foul, String(A.foul), String(B.foul)) + (game.mode === 'cpu' ? line('Punkti', A.pts, 0, '+' + num(A.pts), ' ') : line('Punkti', A.pts, B.pts, '+' + num(A.pts), '+' + num(B.pts))) + '</div>' + tail, 'p9-end');
      }
      el.querySelector('.is-go').focus({ preventScroll: true });
    }
    function replay() { uncover(); replaying = true; put(pre); if (game.co) w.got = shot.got.slice(); shot = Object.assign({}, shot); aim.a = shot.a; aim.sx = shot.sx; aim.sy = shot.sy; paintSpin(); RULE.side = shot.side; foresee(); state = 'swing'; cpuT = 0; speed = 1; cueBack = shot.back; kick(); }

    // ── the journey: a table for each world, its levels standing on it as balls ──
    function thumb(i, big) {
      var k = i + (big ? 'b' : 's'); if (!THUMB[k]) { var wd = big ? 1100 : 220, c = document.createElement('canvas'), s = wd / (L + 0.27); c.width = wd; c.height = Math.round(s * (W + 0.27)); paintTable(c.getContext('2d'), c.width, c.height, 0.135 * s, 0.135 * s, s, LOOK[i]); THUMB[k] = c.toDataURL('image/webp', 0.86); } return THUMB[k];
    }
    var worldNo = -1;
    function sumStars(n) { return ((store(PATH) || {})[n] || '').split('').reduce(function (a, d) { return a + (+d || 0); }, 0); }
    function mergePath() {   // the stars earned at another computer
      var row = board && (board.path || []).filter(function (p) { return p.name === who; })[0]; if (!row) return;
      var P = store(PATH) || {}, d = (P[who] || '').split(''), any = false; String(row.levels || '').split('').forEach(function (v, k) { if ((+v || 0) > (+d[k] || 0)) { d[k] = v; any = true; } }); for (var k = 0; k < d.length; k++) d[k] = d[k] || '0'; if (any) { P[who] = d.join(''); store(PATH, P); }
    }
    function nextLevel() { for (var i = 0; i < LEVELS.length; i++) if (!starOf(who, i) && isOpen(who, i)) return i; return LEVELS.length - 1; }
    function map(no) {
      if (!who) { door(0); return; } mergePath(); var now = nextLevel(); if (no != null) worldNo = no; else if (worldNo < 0) worldNo = LEVELS[now].w;
      var wo = WORLDS[worldNo], at = [[13, 64], [24, 30], [37, 64], [48, 30], [61, 64], [71, 30], [86, 68], [87, 28]], way = function (a, b) { return at.slice(a, b + 1).map(function (p) { return p.join(','); }).join(' '); }, been = 0; while (been < 7 && isOpen(who, worldNo * 8 + been + 1)) been++; if (!isOpen(who, worldNo * 8)) been = 0;
      shell('map', '<div class="p9-worlds">' + WORLDS.map(function (v, i) { return '<button type="button" data-w="' + i + '" aria-pressed="' + (i === worldNo) + '"><img alt="" src="' + thumb(i) + '"><span>' + v.t + '</span></button>'; }).join('') + '</div>'
        + '<div class="p9-map"><img alt="" src="' + thumb(worldNo, true) + '"><svg class="p9-way" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + way(0, 7) + '"/><polyline class="on" points="' + way(0, been) + '"/></svg>' + at.map(function (p, i) {
          var n = worldNo * 8 + i, l = LEVELS[n], s = starOf(who, n), open = isOpen(who, n); return '<button type="button" class="p9-lvl' + (n === now ? ' is-now' : '') + '" style="left:' + p[0] + '%;top:' + p[1] + '%" data-l="' + n + '"' + (open ? '' : ' disabled') + ' title="' + esc(l.n + '. ' + goal(l)) + '" aria-label="' + esc((i + 1) + '. ' + l.n + '. ' + goal(l)) + '">' + (l.boss ? por(CPU[l.boss].name) : '<img alt="" src="' + ballImg(i + 1) + '">') + (n === now ? '<em>Spēlēt</em>' : open ? '' : '<em class="is-shut">🔒</em>') + '<b>' + (l.boss ? 'Pret: ' + esc(CPU[l.boss].name) : esc(l.n)) + '</b><span>' + (open ? '★'.repeat(s) + '<u>' + '★'.repeat(3 - s) + '</u>' : '') + '</span></button>';
        }).join('') + '</div><div class="p9-what">' + wo.d + (worldNo < 4 ? '. Pēdējā līmenī pretinieks ir ' + CPU[LEVELS[worldNo * 8 + 7].boss].name : '') + '<br>★ ' + sumStars(who) + ' no ' + LEVELS.length * 3 + '</div>', 'is-map');
    }

    // ── who plays, what, and the records ──
    function duty() { var d = []; try { d = (window.__minkaGetDutyRosterForDate() || []).filter(function (p) { return p.role === 'rg'; }).map(function (p) { return p.name; }); } catch (_e) {} return d; }
    // the pages' pictures are painted one at a time while the names are being looked at, so no page waits for them
    var warmed = false;
    function warm() {
      if (warmed) return; warmed = true; var jobs = [cupPic], i, idle = window.requestIdleCallback || function (f) { return setTimeout(f, 60); };
      jobs.push(function () { thumb(0, true); }, function () { cuePic(0, true); }, function () { cuePic(0); }); for (i = 0; i < 5; i++) jobs.push(thumb.bind(null, i)); for (i = 1; i < CUES.length; i++) jobs.push(cuePic.bind(null, i));
      (function next() { if (closed || !jobs.length) return; idle(function () { if (closed) return; if (state !== 'roll' && state !== 'swing') jobs.shift()(); next(); }, { timeout: 1500 }); })();
    }
    function scenic(el) { el.classList.add('is-scene'); el.style.setProperty('--bg', 'url(' + scene() + ')'); }
    function redoor() { var f = $('.p9-faces'); if (closed || !f) return; if (f.dataset.n === '2') crewPage(); else door(+f.dataset.n); }
    function faces(skip, on) {   // those on duty, to be clicked; on: the ones already chosen
      var D = duty(), firsts = {}; D.forEach(function (r) { var f = nice(r).split(' ')[0]; firsts[f] = (firsts[f] || 0) + 1; });
      return D.filter(function (r) { return nice(r) !== skip; }).map(function (r) { var n = nice(r), p = n.split(' '); return '<button type="button" class="p9-face" data-p="' + esc(n) + '" title="' + esc(n) + '"' + (on ? ' aria-pressed="' + (on.indexOf(n) >= 0) + '"' : '') + '><i class="p9-por" ' + tint(n) + '>' + pic(n, r) + '</i><span>' + esc(firsts[p[0]] > 1 && p[1] ? p[0] + ' ' + p[p.length - 1].charAt(0) + '.' : p[0]) + '</span></button>'; }).join('');
    }
    function door(second) {
      var day = window.MinkaMyAnimal ? window.MinkaMyAnimal() : '', kept = (store(PLAYER) || {}).name, an = animals(), anon = an.some(function (a) { return a.name === kept; }) ? kept : day; if (!second) game = null; state = 'idle';
      if (second && anon === who) anon = (an.filter(function (a) { return a.name !== who; })[0] || {}).name;
      var el = cover((second ? '<div class="p9-head"><h3>Kas ir pretinieks?</h3>' + btn('x', 'menu', 'Atpakaļ') + '</div>' : '<h3>Biljards<br><small style="font-size:14px;font-weight:600;opacity:.75">Kas spēlē?</small></h3>') + '<div class="p9-faces" data-n="' + (second ? 1 : 0) + '">' + faces(second && who) + '</div><div class="p9-line">' + (anon ? '<button type="button" class="p9-pill" data-p="' + esc(anon) + '" title="' + esc(anon) + '"><i style="font-style:normal">' + pic(anon) + '</i>Anonīmi</button>' : '') + btn('find', 'find', 'Meklēt kolēģi') + (second ? '<button type="button" class="p9-pill" data-x="crew">' + svg('cup') + 'Kolēģu turnīrs</button>' : btn('cup', 'board', 'Rekordi') + btn('help', 'help', 'Kā spēlēt')) + '</div>');
      scenic(el); warm(); el.dataset.second = second ? 1 : ''; document.addEventListener('minka:personal-emoji', redoor);
    }
    function finder(second) {
      var all = [], had = {}; try { var a = window.__minkaGetAllWorkers(); all = (a.rg || []).concat(a.rd || []); } catch (_e) {}
      all = duty().concat(all).map(nice).filter(function (n) { if (!n || had[n] || (second && n === who)) return false; had[n] = 1; return true; });
      if (second === 'crew') all = all.filter(function (n) { return crew.indexOf(n) < 0; });
      var row = function (n) { return '<button type="button" class="p9-row" data-p="' + esc(n) + '" data-n="' + esc(n.toLocaleLowerCase('lv')) + '"><i>' + pic(n) + '</i><span>' + esc(n) + '</span></button>'; };
      var el = cover('<div class="p9-head"><input class="p9-find" type="search" placeholder="Meklēt vārdu" aria-label="Meklēt vārdu" autocomplete="off">' + btn('x', second === 'crew' ? 'crewnew' : second ? 'duo' : 'door', 'Atpakaļ') + '</div><div class="p9-list">' + all.map(row).join('') + animals().filter(function (a) { return a.name !== who && (second !== 'crew' || crew.indexOf(a.name) < 0); }).map(function (a) { return row(a.name); }).join('') + '</div>');
      scenic(el); el.dataset.second = second || ''; var f = el.querySelector('input'); f.focus({ preventScroll: true });
      f.addEventListener('input', function () { var q = f.value.trim().toLocaleLowerCase('lv'); el.querySelectorAll('.p9-row').forEach(function (b) { b.hidden = !!q && b.dataset.n.indexOf(q) < 0; b.style.display = b.hidden ? 'none' : ''; }); });
    }
    // ── the lobby: to play, the journey, the records, the statistics ──
    // a name's numbers: the server's, and this computer's own until the server has them
    function stats(n) {
      var l = (store(STAT) || {})[n] || {}, B = board || {}, p = (B.players || []).filter(function (x) { return x.name === n; })[0] || {}, o = { vs: {}, won: 0, lost: 0 }, k;
      ['points', 'wins', 'run', 'shots', 'hits', 'pots', 'fouls', 'best', 'cups'].forEach(function (f) { o[f] = Math.max(l[f] || 0, p[f] || 0); });
      [l.vs || {}, p.vs || {}].forEach(function (v) { for (var k in v) { var a = o.vs[k] || [0, 0]; o.vs[k] = [Math.max(a[0], v[k][0]), Math.max(a[1], v[k][1])]; } });
      for (k in o.vs) { o.won += o.vs[k][0]; o.lost += o.vs[k][1]; }
      var ps = p.vs || {}, pg = 0; for (k in ps) pg += ps[k][0] + ps[k][1]; o.streak = (pg >= o.won + o.lost ? p.streak : l.streak) || 0;
      o.stars = Math.max(sumStars(n), ((B.path || []).filter(function (x) { return x.name === n; })[0] || {}).stars || 0); return o;
    }
    function count(n, b) {   // a finished game on top of all that is known, so it shows at once
      var A = store(STAT) || {}, l = A[n] = stats(n); delete l.stars; delete l.won; delete l.lost; ['shots', 'hits', 'pots', 'fouls'].forEach(function (f) { l[f] = (l[f] || 0) + (b[f] || 0); }); l.points = (l.points || 0) + b.score; l.run = Math.max(l.run || 0, b.run || 0);
      if (b.vs) { var v = l.vs[b.vs] = l.vs[b.vs] || [0, 0]; v[b.won ? 0 : 1]++; l.streak = b.won ? (l.streak || 0) + 1 : 0; l.best = Math.max(l.best || 0, l.streak); if (b.won && b.mode === 'cpu') l.wins = (l.wins || 0) + 1; l.cups = (l.cups || 0) + (b.cup || 0); } store(STAT, A);
    }
    function grade(p) { var n = Math.floor(Math.sqrt(p / 400)) + 1, a = 400 * (n - 1) * (n - 1), z = 400 * n * n; return { n: n, v: (p - a) / (z - a), left: z - p }; }
    function score2(v) { return '<em title="Uzvaras : zaudējumi">' + (v ? v[0] : 0) + '<s>:</s>' + (v ? v[1] : 0) + '</em>'; }
    function mePlate() { var g = grade(stats(who).points); return '<button type="button" class="p9-me" data-x="door" title="Mainīt spēlētāju">' + por(who) + '<span><b>' + esc(short(who)) + '</b><small>' + g.n + '. līmenis</small><u style="--v:' + g.v.toFixed(3) + '"></u></span></button>'; }
    function shell(tab, html, cls) {
      var on = game && !game.over, el = cover('<div class="p9-top">' + (who ? mePlate() : '<button type="button" class="p9-me" data-x="door"><i>🎱</i><span><b>Biljards</b><small>Izvēlies spēlētāju</small></span></button>') + '<div class="p9-line">' + btn('help', 'help', 'Kā spēlēt') + (on ? btn('x', 'back', 'Atpakaļ uz spēli') : '') + '</div><nav class="p9-nav">'
        + [['menu', 'Spēlēt', 'play'], ['map', 'Ceļojums', 'map'], ['cues', 'Nūjas', 'cue'], ['board', 'Rekordi', 'cup'], ['stats', 'Statistika', 'stat']].map(function (t) { return '<button type="button" data-x="' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + svg(t[2]) + t[1] + '</button>'; }).join('') + '</nav></div><div class="p9-body ' + cls + '">' + html + '</div>', 'is-shell');
      el.classList.add('is-full'); el.style.setProperty('--bg', 'url(' + scene() + ')'); return el;
    }
    function news(el, again) {   // shown at once with what is known, once more if the server knows more
      var was = JSON.stringify(board); loadBoard().then(function () { if (el.isConnected && !closed && JSON.stringify(board) !== was) again(); });
    }
    function mine() { var b = store(BEST); return b && b.day === rigaDay() ? b.by : {}; }
    function title(g) { return g.cup ? 'Turnīrs, ' + ROUND[g.cup - 1].toLowerCase() : g.mode === 'path' ? LEVELS[g.lvl].n : g.mode === 'daily' ? 'Dienas galds' : g.mode === 'cpu' ? CPU[g.lv].name : short(g.p2); }
    function menu(again) {
      if (!who) { door(0); return; }
      var on = game && !game.over, sv = on ? { g: game } : store(GAME + who), best = mine()[who]; if (sv && !on && (sv.g.v !== 2 || sv.g.mode === 'daily' && sv.g.day !== rigaDay())) sv = null; mergePath();
      var i = nextLevel(), now = LEVELS[i], D = DAYS[dayNo(rigaDay())], st = stats(who), top = board && board.today && board.today[0];
      seenCues(who); var C = (store(CUP) || {})[who], live = C && due(C);
      var el = shell('menu', (sv ? '<button type="button" class="p9-pill is-go p9-go" data-x="' + (on ? 'back' : 'resume') + '">' + svg('play') + '<span>Turpināt: ' + esc(title(sv.g)) + '</span></button>' : '')
        + '<button type="button" class="p9-cupb" data-x="cup"><img alt="" src="' + cupPic() + '"><span><b>Turnīrs</b><small>' + (live ? ROUND[live.r] + ' pret ' + nameIn(C, live.b) : 'Trīs uzvaras, un kauss ir tavs') + '</small><em>🏆 ' + st.cups + '</em><span class="p9-pill is-go">' + svg('play') + (live ? 'Turpināt' : 'Piedalīties') + '</span></span></button>'
        + '<div class="p9-opps">' + OPPS.map(function (n, k) { var c = CPU[n]; return '<button type="button" class="p9-opp p9-pan' + (CPU[n].boss ? ' is-boss' : '') + '" data-lv="' + n + '">' + por(c.name) + '<b>' + c.name + '</b><small role="img" aria-label="Grūtība ' + (k + 1) + ' no 4">' + OPPS.map(function (_n, j) { return j; }).map(function (j) { return '<u' + (j <= k ? ' class="on"' : '') + '></u>'; }).join('') + '</small>' + score2(st.vs[n]) + '</button>'; }).join('') + '</div>'
        + '<button type="button" class="p9-hero" data-l="' + i + '" style="--im:url(' + thumb(now.w, true) + ')"><span><b>Ceļojums</b><small>' + esc(WORLDS[now.w].t + ', ' + (i % 8 + 1) + '. līmenis: ' + now.n) + '</small><em>★ ' + sumStars(who) + ' / ' + LEVELS.length * 3 + '</em></span></button>'
        + '<button type="button" class="p9-two is-day p9-pan" data-x="daily"><i class="p9-por" style="--a:#FFA9D0;--b:#C2226E">🎯</i><span><b>Dienas galds</b><small>' + (best ? 'Tavs: ' + num(best) : D.t) + (top ? '<br>Vadībā ' + esc(short(top.name)) + ', ' + num(top.score) : '') + '</small></span></button>'
        + '<button type="button" class="p9-two is-duo p9-pan" data-x="duo"><i class="p9-por" style="--a:#B4F58A;--b:#189A55">🤝</i><span><b>Ar kolēģiem</b><small>Partija divatā vai turnīrs ar izlozi</small></span></button>'
        + '<button type="button" class="p9-two is-cue p9-pan" data-x="cues"><span><b>Nūju kolekcija</b><small>' + CUES[cueOf(who)].n + ', ' + allOwned(who).length + ' no ' + CUES.length + '</small></span><img alt="" src="' + cuePic(cueOf(who)) + '"></button>', 'is-play');
      if (again !== true) news(el, function () { menu(true); });
    }
    // ── the cues: one's own is kept on this computer; what earns the rare ones is in the numbers everyone sees ──
    function deed(c, s) {   // what a cue asks, from the numbers everyone sees: [there is, there must be, in words]
      var k = c.by[0], need = c.by[1], v = c.by[2], have = k === 'lvl' ? grade(s.points).n : k === 'beat' ? Math.min(1, (s.vs[v] || [0])[0]) : k === 'duo' ? Object.keys(s.vs).filter(function (o) { return !CPU[o] && s.vs[o][0]; }).length : s[k] || 0;
      return [have, need, { lvl: 'Sasniedz ' + need + '. līmeni', wins: 'Uzvari datoru ' + need + ' reizes', stars: 'Ceļojumā savāc ' + need + ' zvaigznes', cups: need > 1 ? 'Uzvari ' + need + ' turnīrus' : 'Uzvari turnīru', run: 'Iesit ' + need + ' pēc kārtas', best: 'Uzvari ' + need + ' partijas pēc kārtas', pots: 'Iesit ' + need + ' bumbas', duo: 'Uzvari kolēģi spēlē divatā', beat: k === 'beat' ? 'Uzvari: ' + CPU[v].name : '' }[k]];
    }
    function owned(n, i) { var c = CUES[i], d = c.by && deed(c, stats(n)); return !d || d[0] >= d[1]; }
    function mineCue(n) { return (store(CUE) || {})[n] || {}; }
    function keepCue(n, o) { var A = store(CUE) || {}; A[n] = Object.assign(A[n] || {}, o); store(CUE, A); }
    function cueOf(n) { return CUES[mineCue(n).on] ? mineCue(n).on : 0; }
    function allOwned(n) { return CUES.map(function (_c, i) { return i; }).filter(function (i) { return owned(n, i); }); }
    function seenCues(n) { if (!mineCue(n).seen) keepCue(n, { seen: allOwned(n) }); }
    function gift() {   // a cue just earned, on the card with the result
      var n = who, had, now; if (!n || !mineCue(n).seen) return ''; had = mineCue(n).seen; now = allOwned(n).filter(function (i) { return had.indexOf(i) < 0; }); if (!now.length) return ''; keepCue(n, { seen: had.concat(now) });
      var i = now[now.length - 1]; return '<button type="button" class="p9-gift" data-cue="' + i + '"><b>🏅 ' + now.map(function (k) { return CUES[k].ach || CUES[k].n; }).join(', ') + '</b><img alt="" src="' + cuePic(i) + '"><small>Jauna nūja: ' + now.map(function (k) { return CUES[k].n; }).join(', ') + '. Klikšķini, lai spēlētu ar to</small></button>';
    }
    function cues(again) {   // the collection: every cue, the deed that earns it and how far it is
      if (!who) { door(0); return; } seenCues(who); var on = cueOf(who), s = stats(who), old = $('.p9-cues'), top = old ? [old.scrollTop, old.parentNode.scrollTop] : [0, 0], have = allOwned(who).length;
      var el = shell('cues', '<div class="p9-pick"><span><b>' + CUES[on].n + '</b><em>Kolekcija ' + have + ' / ' + CUES.length + '<u style="--v:' + (have / CUES.length).toFixed(3) + '"></u></em></span><img alt="" src="' + cuePic(on) + '"></div><div class="p9-cues">' + CUES.map(function (c, i) {
        var d = c.by && deed(c, s), ok = !d || d[0] >= d[1]; return '<button type="button" class="p9-cue p9-pan' + (d ? ' is-rare' : '') + '" data-cue="' + i + '" aria-pressed="' + (i === on) + '"' + (ok ? '' : ' disabled') + '><b>' + (ok ? '' : '🔒 ') + c.n + '</b><img alt="" src="' + cuePic(i) + '"><small>' + (d ? '<strong>' + (ok ? '🏅 ' : '') + c.ach + '</strong>' : '') + (i === on ? '✓ Tava nūja' : ok ? 'Paņemt' : d[2] + (d[1] > 1 ? ' (' + num(d[0]) + ' no ' + d[1] + ')' : '')) + '</small>' + (ok ? '' : '<u style="--v:' + Math.min(1, d[0] / d[1]).toFixed(3) + '"></u>') + '</button>'; }).join('') + '</div>', 'is-cues');
      el.querySelector('.p9-cues').scrollTop = top[0]; el.querySelector('.p9-body').scrollTop = top[1]; if (again !== true) news(el, function () { cues(true); });
    }
    function takeCue(b) { var i = +b.dataset.cue; if (!owned(who, i)) return; keepCue(who, { on: i }); snd('coin'); if (game && powEl.firstChild) powEl.firstChild.style.backgroundImage = 'url(' + cuePic(cueNo(game.turn), true) + ')'; dirty(); if (b.classList.contains('p9-gift')) { b.disabled = true; b.querySelector('small').textContent = '✓ Tava nūja'; } else cues(true); }

    // ── the tournaments. f: who stands in each of the four or eight places (a number: a computer player, a name: a person, -1: the
    // one who plays); w: the winners' places round by round. A match with a person in it is played, the rest go by strength and luck ──
    function newCup() {   // one's own: Klubnieks waits in the semifinal, Dr. Zalupa in the final
      var r = Math.random, any = function (a) { return a.splice((r() * a.length) | 0, 1)[0]; }, weak = [0, 3, 4], mid = [2, 5, 6, 7], C = { f: [-1, any(weak), CLUB, any(weak), BOSS, any(mid), any(mid), any(mid)], w: [] }; keepCup(0, C); return C;
    }
    function draw(names) {   // the colleagues': a new draw each time. Everybody opens a match before two of them share one; computers fill the rest
      var mix = function (a) { for (var i = a.length; i > 1;) { var k = (Math.random() * i--) | 0, t = a[i]; a[i] = a[k]; a[k] = t; } return a; }, half = names.length > 4 ? 4 : 2, order = mix([0, 1, 2, 3].slice(0, half)), P = mix(names.slice()), bots = mix(CPU.map(function (_c, i) { return i; })), f = [];
      for (var i = 0; i < half * 2; i++) f[order[i % half] * 2 + (i < half ? 0 : 1)] = i < P.length ? P[i] : bots.pop();
      order.forEach(function (m) { if (Math.random() < 0.5) f.splice(2 * m, 2, f[2 * m + 1], f[2 * m]); }); var C = { f: f, w: [] }; keepCup(1, C); return C;
    }
    function theCup(crewed) { return crewed ? store(CREW) : (store(CUP) || {})[who]; }
    function keepCup(crewed, C) { if (crewed) store(CREW, C); else { var A = store(CUP) || {}; A[who] = C; store(CUP, A); } }
    function man(C, i) { return !(C.f[i] >= 0); }
    function nameIn(C, i) { return i == null ? '' : C.f[i] === -1 ? who : man(C, i) ? C.f[i] : CPU[C.f[i]].name; }
    function seats(C, r) { return r ? C.w[r - 1] || [] : C.f.map(function (_f, i) { return i; }); }
    function due(C) {   // the next match a person plays: its round, its number and the two places, a person's first. None: the cup is won
      for (var r = 0; C.f.length >> r > 1; r++) {
        var s = seats(C, r), w = C.w[r] = C.w[r] || [], n = s.length / 2, m, a, b;
        for (m = 0; m < n; m++) if (w[m] == null) { a = s[2 * m]; b = s[2 * m + 1]; if (man(C, a) || man(C, b)) return { r: r, m: m, a: man(C, a) ? a : b, b: man(C, a) ? b : a, no: r + (C.f.length > 4 ? 1 : 2) }; }
        for (m = 0; m < n; m++) if (w[m] == null) { a = CPU[C.f[s[2 * m]]]; b = CPU[C.f[s[2 * m + 1]]]; w[m] = s[2 * m + ((a.boss ? !b.boss : false) || !a.boss === !b.boss && Math.random() < b.aim / (a.aim + b.aim) ? 0 : 1)]; }
      }
      return null;
    }
    function same(C, d, g) { return d && g.cup === d.no && g.p1 === nameIn(C, d.a) && g.p2 === nameIn(C, d.b); }   // is this game that match
    function cupDone(i) { var C = theCup(game.crew), d = C && due(C); if (!same(C, d, game)) return; C.w[d.r][d.m] = i ? d.b : d.a; due(C); keepCup(game.crew, C); }
    function cup(crewed, fresh) {
      if (!who) { door(0); return; } var C = theCup(crewed); if (!C && crewed) { crewPage(); return; } C = C || newCup(); var d = due(C), last = C.w[C.w.length - 1], win = d ? null : last[0], name = function (i) { return nameIn(C, i); }, begun = C.w.some(function (w) { return w.some(function (x) { return x != null; }); });
      var nick = function (i) { var n = name(i), a = short(n); return man(C, i) && C.f.some(function (f, k) { return k !== i && man(C, k) && short(name(k)) === a; }) && n.split(' ')[1] ? a + ' ' + n.split(' ').pop().charAt(0) + '.' : man(C, i) ? a : n; };
      var side = function (i, w) { return i == null ? '<div class="p9-mp is-no"><i class="p9-por">?</i><span>&nbsp;</span></div>' : '<div class="p9-mp' + (w != null && w !== i ? ' is-lost' : '') + (man(C, i) ? ' is-me' : '') + '" title="' + esc(name(i)) + '">' + por(name(i)) + '<span>' + esc(nick(i)) + '</span></div>'; }, rounds = C.f.length > 4 ? [0, 1, 2] : [0, 1];
      var cols = rounds.map(function (r) { var s = seats(C, r), W1 = C.w[r] || [], h = ''; for (var m = 0; m < C.f.length / 2 >> r; m++) h += '<div class="p9-sl"><div class="p9-ma p9-pan' + (crewed && d && d.r === r && d.m === m ? ' is-now' : '') + '">' + side(s[2 * m], W1[m]) + '<s>VS</s>' + side(s[2 * m + 1], W1[m]) + '</div></div>'; return '<div class="p9-rd" aria-label="' + ROUND[r + 3 - rounds.length] + '">' + h + '</div>'; }).join('');
      var out = 0; if (!d && !crewed) while (out < 2 && C.w[out].indexOf(0) >= 0) out++;   // the round the person fell in
      var duel = d ? '<div class="p9-duel"><div>' + por(name(d.a)) + '<span>' + esc(nick(d.a)) + '</span></div><em>VS</em><div>' + por(name(d.b)) + '<span>' + esc(nick(d.b)) + '</span></div></div>' : '';
      var head = d ? ROUND[d.no - 1] : crewed ? 'Čempions: ' + esc(nick(win)) : win === 0 ? 'Kauss ir tavs!' : 'Šoreiz bez kausa';
      var text = crewed ? d ? esc(nick(d.a)) + ' pret ' + esc(nick(d.b)) + '<br>' + (man(C, d.b) ? 'Kurš sasit, izšķir loze' : 'Pie datora sēžas ' + esc(nick(d.a))) : man(C, win) ? 'Kauss paliek kolēģu rokās. Nākamreiz pāri būs citi' : 'Dators paņēma kausu. Prasiet revanšu!'
        : d ? 'Pretinieks: ' + esc(name(d.b)) + '. ' + ['Uzvarētājs iet pusfinālā', 'Uzvarētājs iet finālā', 'Uzvarētājs saņem kausu'][d.r] : win === 0 ? 'Trīs uzvaras pēc kārtas. Kausi kopā: ' + stats(who).cups : 'Izstājies: ' + ROUND[out].toLowerCase() + '. Uzvar ' + esc(name(win));
      var pill = function (x, ic, t, go) { return '<button type="button" class="p9-pill' + (go ? ' is-go' : '') + '" data-x="' + x + '">' + svg(ic) + t + '</button>'; };
      shell('menu', cols + '<div class="p9-next p9-pan"><img alt="" src="' + cupPic() + '"><h3>' + head + '</h3><p>' + text + '</p>' + duel + '<div class="p9-line">' + (d ? pill(crewed ? 'crewgo' : 'cupgo', 'play', 'Spēlēt', 1) : pill(crewed ? 'redraw' : 'cupnew', 'again', crewed ? 'Jauna izloze' : 'Jauns turnīrs', 1)) + (crewed ? (d && !begun ? pill('redraw', 'again', 'Pārlozēt') : '') + pill('crewnew', 'find', 'Spēlētāji') : pill('crew', 'cup', 'Ar kolēģiem')) + '</div></div>', 'is-cup' + (rounds.length < 3 ? ' is-four' : '') + (fresh && !CALM ? ' is-draw' : ''));
    }
    function cupGo(crewed) {
      var C = theCup(crewed), d = C && due(C), sv = store(GAME + who), it = function (g) { return !g.crew === !crewed && same(C, d, g); };
      if (!d) cup(crewed); else if (game && !game.over && it(game)) { uncover(); kick(); } else if (sv && it(sv.g)) resume(sv); else begin(man(C, d.b) ? 'duo' : 'cpu', man(C, d.b) ? 0 : C.f[d.b], null, d.no, crewed ? [nameIn(C, d.a), nameIn(C, d.b)] : null);
    }
    function crewPage() {   // who plays: two to eight, the free places are the computer's
      if (!who) { door(0); return; } state = 'idle'; if (!crew) { var C = theCup(1); crew = C ? C.f.filter(function (_f, i) { return man(C, i); }) : [who]; }
      var n = crew.length, el = cover('<div class="p9-head"><h3>Kolēģu turnīrs</h3>' + btn('x', 'menu', 'Atpakaļ') + '</div><div class="p9-crew">' + crew.map(function (p) { return '<button type="button" class="p9-pill" data-p="' + esc(p) + '" title="Izņemt: ' + esc(p) + '"><i>' + pic(p) + '</i>' + esc(short(p)) + ' ✕</button>'; }).join('') + '</div><div class="p9-faces" data-n="2">' + faces('', crew) + '</div><div class="p9-what">' + (n < 2 ? 'Izvēlies vismaz divus' : 'Spēlē ' + n + (n === 4 || n === 8 ? '' : ', tukšās vietas aizpilda datori') + '. Pārus katru reizi izšķir loze') + '</div><div class="p9-line">' + btn('find', 'find', 'Meklēt kolēģi') + '<button type="button" class="p9-pill is-go" data-x="redraw"' + (n < 2 ? ' disabled' : '') + '>' + svg('cup') + 'Izlozēt</button></div>');
      scenic(el); el.dataset.second = 'crew'; document.addEventListener('minka:personal-emoji', redoor);
    }
    function crewPick(n) { var i = crew.indexOf(n); if (i >= 0) crew.splice(i, 1); else if (crew.length < 8) crew.push(n); crewPage(); if (i < 0 && crew.length === 8 && crew.indexOf(n) < 0) toast('Vairāk par astoņiem nevar', false, 1800); }
    var statWho = null;
    function statistics(n, again) {
      statWho = n || who; if (!statWho) { door(0); return; }
      var s = stats(statWho), g = grade(s.points), all = s.won + s.lost, pc = function (a, b) { return b ? Math.round(a / b * 100) + ' %' : '–'; }, own = statWho === who;
      var tile = function (v, t, c) { return '<div class="p9-pan ' + (c || '') + '"><b>' + v + '</b><span>' + t + '</span></div>'; };
      var row = function (k) { var v = s.vs[k] || [0, 0], c = CPU[k], t = v[0] + v[1]; return '<div><i>' + pic(c ? c.name : k) + '</i><span title="' + esc(c ? c.name : k) + '">' + esc(c ? c.name : k) + '<u' + (t ? '' : ' class="is-no"') + ' style="--v:' + (t ? v[0] / t : 0) + '"></u></span>' + score2(v) + '</div>'; };
      var pcs = OPPS.concat([3, 4, 5, 6, 7].filter(function (k) { return s.vs[k]; })), ppl = Object.keys(s.vs).filter(function (k) { return !CPU[k]; }).sort(function (a, b) { return s.vs[b][0] + s.vs[b][1] - s.vs[a][0] - s.vs[a][1]; });
      var el = shell('stats', '<div class="p9-prof p9-pan">' + por(statWho) + '<span style="min-width:0"><b>' + esc(own ? short(statWho) : statWho) + '</b><small>' + g.n + '. līmenis, ' + num(s.points) + ' punkti</small><small>Līdz nākamajam ' + num(g.left) + '</small><u style="--v:' + g.v.toFixed(3) + '"></u></span><span class="p9-ring" style="--v:' + (all ? s.won / all : 0) + '">' + pc(s.won, all) + '<small>uzvaras</small></span></div>'
        + '<div class="p9-tiles">' + tile(s.won, 'Uzvaras', 'is-w') + tile(s.lost, 'Zaudējumi', 'is-l') + tile(s.streak, 'Uzvaras pēc kārtas') + tile(s.best, 'Garākā uzvaru sērija') + tile(pc(s.hits, s.shots), 'Precizitāte') + tile(num(s.pots), 'Iesistas bumbas') + tile('🏆 ' + s.cups, 'Turnīru kausi', 'is-c') + tile('★ ' + s.stars, 'Ceļojums') + '</div>'
        + '<div class="p9-vs p9-pan"><h4>Pret datoru</h4>' + pcs.map(row).join('') + '<h4>Pret kolēģiem</h4>' + (ppl.length ? ppl.map(row).join('') : '<p>Vēl nav nevienas partijas divatā.</p>') + '</div>', 'is-stat');
      if (again !== true) news(el, function () { statistics(statWho, true); });
    }
    function help() {
      scenic(cover('<div class="p9-head"><h3>Kā spēlēt</h3>' + btn('x', who ? 'menu' : 'door', 'Aizvērt') + '</div><div class="p9-help"><p><b>8 bumbas:</b> pirmā iesistā izšķir. Kam <b>strīpainā</b>, tas sit strīpainās, otrs pilnās. Kad savas iesistas, sit melno 8. Ja 8 iekrīt agrāk, zaudē.</p><p><b>Sitiens:</b> mērķē ar peli, nospied un velc <b>jebkurā virzienā</b>: jo tālāk, jo stiprāk. Leņķis velkot stāv uz vietas. Atlaid, lai sistu. Pārdomāji? Velc atpakaļ vai spied Esc. Var arī ar spēka joslu pa kreisi.</p><p><b>Precīzi:</b> peles ritenis vai ← → groza pa matam. Lupā redzi trāpījumu tuvplānā.</p><p><b>Rotācija:</b> klikšķini uz lielās baltās. Augšā tā ripo tālāk, lejā nāk atpakaļ, sāni maina atsitienu no malas.</p><p><b>Laiks:</b> 30 sekundes sitienam. Atverot izvēlni, laiks apstājas.</p><p><b>Sods:</b> baltā iekrīt, trāpa svešai, neviena neskar malu vai beidzas laiks. Tad pretinieks balto liek, kur grib.</p><p><b>Turnīrs:</b> trīs uzvaras pēc kārtas, un kauss ir tavs. Ar kolēģiem spēlē divi līdz astoņi, pārus katru reizi izlozē. <b>Nūjas:</b> sešas ir uzreiz, astoņpadsmit jānopelna ar sasniegumiem.</p></div><div class="p9-line"><button type="button" class="p9-pill" data-x="talk">' + (store(HUSH) ? 'Pretinieki klusē. Ļaut runāt' : 'Pretinieki runā. Apklusināt') + '</button></div>'));
    }
    var boardTab = 0;
    function records() {
      var el = shell('board', '<div class="p9-tabs">' + ['Šodien', 'Nedēļa', 'Uzvaras', 'Zvaigznes', 'Punkti', 'Kausi'].map(function (t, i) { return '<button type="button" data-tab="' + i + '" aria-pressed="' + (i === boardTab) + '">' + t + '</button>'; }).join('') + '</div><div class="p9-res"><p class="p9-none">Ielādē</p></div>', 'is-rec');
      var rev = 0, read = function () { var me = ++rev; return loadBoard().then(function () { if (me === rev && el.isConnected && !closed) list(el); }); };
      read(); if (window.MinkaWatchBoard) window.MinkaWatchBoard(el, ['pool'], read);
    }
    function list(el) {
      var b = board || {}, by = {}, sub = {}, m = mine(), k = boardTab, star = k === 3 ? '★ ' : k === 5 ? '🏆 ' : '', names = {};
      if (k < 2) { (k ? b.week || [] : b.today || []).forEach(function (p) { by[p.name] = p.score; }); for (var n in m) by[n] = Math.max(by[n] || 0, m[n]); }   // this computer's own, before the server has it
      else {
        [b.players || [], b.path || []].forEach(function (a) { a.forEach(function (p) { names[p.name] = 1; }); }); [STAT, PATH].forEach(function (key) { for (var n in store(key) || {}) names[n] = 1; });
        for (var q in names) {
          var t = stats(q), v = k === 2 ? t.wins : k === 3 ? t.stars : k === 5 ? t.cups : t.points; if (!v) continue; by[q] = v;
          if (k === 2) { var won = 0, all = 0; for (var c in t.vs) if (CPU[c]) { won += t.vs[c][0]; all += t.vs[c][0] + t.vs[c][1]; } sub[q] = all ? Math.round(won / all * 100) + ' % no ' + all + (all % 10 === 1 && all % 100 !== 11 ? ' partijas' : ' partijām') : ''; } else if (k === 4) sub[q] = grade(v).n + '. līmenis';
        }
      }
      if (board) { var sn = {}; (board.players || []).forEach(function (p) { sn[p.name] = p.points; }); store('minkaPoolSeenV1', sn); window.dispatchEvent(new CustomEvent('minkaPoolPlayed')); }
      var rows = Object.keys(by).map(function (n) { return { name: n, v: by[n] }; }).sort(function (x, y) { return y.v - x.v || x.name.localeCompare(y.name, 'lv'); }).slice(0, 100), res = el.querySelector('.p9-res');
      var pod = function (p) { return p ? '<div>' + por(p.name) + '<span title="' + esc(p.name) + '">' + esc(short(p.name)) + '</span><b>' + star + num(p.v) + '</b></div>' : '<div style="visibility:hidden"></div>'; };
      res.innerHTML = !rows.length ? '<p class="p9-none">' + (k === 2 ? 'Vēl neviens nav uzvarējis datoru. Esi pirmais!' : k === 5 ? 'Kausu vēl neviens nav ieguvis. Esi pirmais!' : k > 2 ? 'Vēl neviens nav spēlējis' : 'Dienas galdu vēl neviens nav notīrījis. Esi pirmais!') + '</p>' : '<div class="p9-pod p9-pan">' + pod(rows[1]) + pod(rows[0]) + pod(rows[2]) + '</div><ol class="p9-board p9-pan">' + rows.map(function (p, i) { return '<li tabindex="0" title="Skatīt statistiku" data-who="' + esc(p.name) + '"' + (p.name === who ? ' class="is-me"' : '') + '><b>' + (i + 1) + '</b>' + por(p.name) + '<span>' + esc(p.name.replace(/^Anonīm(ā|ais) /, '')) + '</span><em>' + star + num(p.v) + (sub[p.name] ? '<small>' + sub[p.name] + '</small>' : '') + '</em></li>'; }).join('') + '</ol>';
      if (board && window.MinkaRecords && window.MinkaRecords.mark) window.MinkaRecords.mark(res.querySelector('ol'), 'pool' + ['0', '1', 'w', '2', '3', 'c'][k], rows, k > 1 ? '' : b.day || '');
    }
    function play8(i) { var l = LEVELS[i]; worldNo = l.w; if (l.boss) begin('cpu', l.boss, i); else begin('path', 0, i); }
    function advise(s) { hintShot = s; keepAim(); freeze = ptr && { x: ptr.x, y: ptr.y }; aim.a = s.a; aim.sy = s.sy || 0; aim.sx = 0; powEl.style.setProperty('--h', s.p); powEl.classList.add('has-h'); paintSpin(); pv = null; toast('Tēmē šādi, spēks ' + Math.round(s.p * 100) + ' %', false, 2600); dirty(); }
    function hint() {
      if (state !== 'aim' || thinking || game.brk || hintShot) return; var l = level(), s = game.s[game.turn]; s.hint++;
      if (l && l.sol && (l.one || !game.shots)) { var q = l.sol[0]; advise({ a: q[0], p: q[1], sx: 0, sy: q[2] }); return; }
      if (!marks.length) { advise({ a: aim.a, p: 0.45, sx: 0, sy: 0 }); return; }   // only stars left: the nearest one
      thinking = think(after(w), BOSS, false, true); toast('Meklē labāko sitienu', false, 900); kick();
    }
    box.addEventListener('click', function (e) {
      var li = e.target.closest('[data-who]'); if (li) { statistics(li.dataset.who); return; }
      var b = e.target.closest('button'); if (!b) return; var el = $('.p9-over'), sec = el && el.dataset.second;
      if (b.dataset.p) { if (sec === 'crew') crewPick(b.dataset.p); else if (sec) { who2 = b.dataset.p; begin('duo'); } else { who = b.dataset.p; crew = null; store(PLAYER, animals().some(function (a) { return a.name === who; }) ? { name: who } : null); menu(); later(audio, 500); } return; }   // a person's name is not kept on a shared computer
      if (b.dataset.cue) { takeCue(b); return; } if (b.dataset.lv) { begin('cpu', +b.dataset.lv); return; } if (b.dataset.w) { map(+b.dataset.w); return; } if (b.dataset.l) { play8(+b.dataset.l); return; }
      if (b.dataset.tab) { boardTab = +b.dataset.tab; el.querySelectorAll('[data-tab]').forEach(function (t) { t.setAttribute('aria-pressed', String(t === b)); }); list(el); return; }
      var x = b.dataset.x;
      if (x === 'menu') menu(); else if (x === 'door') door(0); else if (x === 'find') finder(sec); else if (x === 'board') records(); else if (x === 'stats') statistics(); else if (x === 'cues') cues(); else if (x === 'cup') cup(); else if (x === 'cupgo') cupGo(); else if (x === 'cupnew') { newCup(); cup(); } else if (x === 'crew') cup(1); else if (x === 'crewgo') cupGo(1); else if (x === 'crewnew') crewPage(); else if (x === 'redraw') { if (!crew) { var K = theCup(1); crew = K.f.filter(function (_f, i) { return man(K, i); }); } draw(crew); snd('coin'); cup(1, true); } else if (x === 'help') help(); else if (x === 'talk') { store(HUSH, store(HUSH) ? null : 1); hush(); b.textContent = store(HUSH) ? 'Pretinieki klusē. Ļaut runāt' : 'Pretinieki runā. Apklusināt'; } else if (x === 'daily') begin('daily'); else if (x === 'duo') door(1);
      else if (x === 'back') { uncover(); kick(); box.focus({ preventScroll: true }); } else if (x === 'resume') { var sv = store(GAME + who); if (sv) resume(sv); else menu(); } else if (x === 'again') { if (game.lvl != null) play8(game.lvl); else begin(game.mode, game.lv); } else if (x === 'map') map(game && game.lvl != null ? LEVELS[game.lvl].w : null); else if (x === 'next') play8(game.lvl + 1); else if (x === 'end') ending(); else if (x === 'replay') replay(); else if (x === 'hint') hint();
    });

    // ── the hand: aim by moving, press and pull back for power, let go to shoot ──
    function at(e) { var r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, touch: e.pointerType === 'touch' }; }
    function cursor() { dc.classList.toggle('is-wait', state !== 'aim'); }
    function setPow(p) { aim.p = p; powEl.style.setProperty('--p', p); powEl.lastChild.textContent = p > 0.02 ? Math.round(p * 100) : ''; tip(); dirty(); }
    function shoot() { var p = aim.p; if (p <= 0.03) { setPow(0); toast('Nospied un velc jebkurā virzienā', false, 1700, 'Jo tālāk, jo stiprāk'); return; } store(TIPS, (store(TIPS) || 0) + 1); if (!pv) preview(); fire({ a: pv.hit ? trueAim(w.b.filter(function (b) { return b.on; }), aim.a, p, aim.sx, aim.sy, pv.dir, pv.hit) : aim.a, p: p, sx: aim.sx, sy: aim.sy }); aim.p = 0; powEl.style.setProperty('--p', 0); powEl.lastChild.textContent = ''; }
    function cancel() { if (drag && drag.k !== 'hand') { if (drag.k !== 'turn') keepAim(drag.k === 'pull'); drag = null; setPow(0); } }
    // the aim set by the advice, the spin ball or a pull taken back stays while the mouse comes back to the table; as soon as
    // the mouse has rested there and moves again, or keeps moving, it aims as always. Nothing holds the aim for good.
    function keepAim(here) { held = true; trip = here && ptr ? { x: ptr.x, y: ptr.y, on: 0, rest: false } : null; if (trip) moved = performance.now(); }   // here: the mouse is on the table already
    function stillHeld(p, t, gap) {
      if (!trip) trip = { x: p.x, y: p.y, on: 0, rest: false }; else if (gap > 300) { trip.rest = true; trip.x = p.x; trip.y = p.y; } else trip.on += gap;
      if (trip.on < 1200 && !(trip.rest && Math.hypot(p.x - trip.x, p.y - trip.y) > 14)) return true;
      held = false; trip = null; return false;
    }
    function over(p) { return p.x > X(-0.14) && p.x < X(L + 0.14) && p.y > Y(-0.14) && p.y < Y(W + 0.14); }
    function steady() {   // the mouse left for the power bar or the panel: the aim goes back to where it last stood still
      // the last real stop; when there was none, the longest pause
      var o = rest.filter(function (o) { return o.gap >= 200; }).pop() || rest.slice().sort(function (a, b) { return b.gap - a.gap; })[0];
      if (state === 'aim' && !drag && !held && !freeze && o) setAim(o.a); rest = [];
    }
    powEl.addEventListener('pointerenter', steady); panel.addEventListener('pointerenter', steady);
    function angTo(p) { var c = w.b[0]; return Math.atan2(p.y - Y(c.y), p.x - X(c.x)); }
    function setAim(a) { if (hintShot && Math.abs(Math.atan2(Math.sin(a - hintShot.a), Math.cos(a - hintShot.a))) < 0.02) a = hintShot.a; if (a === aim.a) return; aim.a = a; pv = null; dirty(); }
    dc.addEventListener('pointerdown', function (e) {
      audio(); box.focus({ preventScroll: true }); if ($('.p9-meet')) $('.p9-meet').remove(); if (state === 'aim') hush(); if (state === 'roll') { speed = 3; tip(); return; } if (state !== 'aim' || e.button || drag) return; e.preventDefault(); var p = ptr = at(e), c = w.b[0]; try { dc.setPointerCapture(e.pointerId); } catch (_e) {}
      if (hand && Math.hypot(p.x - X(c.x), p.y - Y(c.y)) < Math.max(18, R * S * 1.8)) drag = { k: 'hand', id: e.pointerId };
      else if (p.touch) drag = { k: 'turn', id: e.pointerId, a: angTo(p) };
      else { if (!freeze && !held && over(p) && Math.hypot(p.x - X(c.x), p.y - Y(c.y)) > R * S * 3) setAim(angTo(p)); drag = { k: 'pull', id: e.pointerId, x: p.x, y: p.y, far: 0 }; }
      tip(); dirty();
    });
    dc.addEventListener('pointermove', function (e) {
      if (state !== 'aim') return; var p = ptr = at(e), c = w.b[0];
      if (drag && lost(e)) { if (drag.k === 'hand') up(e); else cancel(); }
      if (!drag) {
        if (p.touch) return; var near = Math.hypot(p.x - X(c.x), p.y - Y(c.y)); dc.classList.toggle('is-hand', hand && near < Math.max(18, R * S * 1.8));
        var gap = e.timeStamp - moved; moved = e.timeStamp; if (held && stillHeld(p, moved, gap)) return; if (gap > 90) rest = rest.filter(function (o) { return moved - o.t < 5000; }).concat({ a: aim.a, t: moved, gap: gap });   // where the mouse stood still, and how long
        if (freeze) { if (Math.hypot(p.x - freeze.x, p.y - freeze.y) < 14) return; freeze = null; }
        if (near > R * S * 2 && over(p)) setAim(angTo(p));   // over the table only: the way to the panel does not spoil the aim
      } else if (e.pointerId !== drag.id) return;
      else if (drag.k === 'hand') { var x = Math.max(R, Math.min(handKitchen ? L / 4 : L - R, (p.x - ox) / S)), y = Math.max(R, Math.min(W - R, (p.y - oy) / S)), f = freeNear(after(w), x, y, 0, handKitchen ? L / 4 : L); c.x = f[0]; c.y = f[1]; pv = null; dirty(); }
      else if (drag.k === 'turn') { var a = angTo(p), d = Math.atan2(Math.sin(a - drag.a), Math.cos(a - drag.a)); drag.a = a; setAim(aim.a + d); }
      else { drag.far = Math.max(drag.far, Math.hypot(p.x - drag.x, p.y - drag.y)); setPow(Math.max(0, Math.min(1, (Math.hypot(p.x - drag.x, p.y - drag.y) - 6) / Math.max(110, S * 0.42)))); }   // any way at all: the aim stands, only the distance counts
    });
    function lost(e) { return e.pointerType === 'mouse' && e.pointerId === drag.id && !e.buttons; }   // the button was let go where nobody told us
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return; var k = drag.k, far = drag.far; drag = null; if (state !== 'aim') return;
      if (e.type === 'pointercancel') { setPow(0); return; }
      if (k === 'pull' && aim.p <= 0.03) { setPow(0); if (far >= 12) keepAim(true); else { held = false; freeze = null; var q = at(e); if (over(q) && Math.hypot(q.x - X(w.b[0].x), q.y - Y(w.b[0].y)) > R * S * 2) setAim(angTo(q)); } }   // a bare click aims there; pulled and taken back: the aim stays
      else if (k === 'pull' || k === 'pow') { if (aim.p <= 0.03) keepAim(); shoot(); } else if (k === 'hand') { var c = w.b[0], t = game.brk ? { x: L * 0.72, y: W / 2 } : w.b.filter(function (b) { return marks.indexOf(b.id) >= 0; }).sort(function (a, b) { return Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y); })[0]; aim.a = Math.atan2(t.y - c.y, t.x - c.x); hintShot = null; held = false; powEl.classList.remove('has-h'); pv = null; keep(); }
      tip(); dirty();
    }
    dc.addEventListener('pointerup', up); dc.addEventListener('pointercancel', up); powEl.addEventListener('pointerup', up); powEl.addEventListener('pointercancel', up);
    box.addEventListener('contextmenu', function (e) { e.preventDefault(); cancel(); });
    dc.addEventListener('wheel', function (e) { e.preventDefault(); if (state !== 'aim' || drag) return; fine(Math.sign(e.deltaY || e.deltaX) * (e.shiftKey ? 0.0002 : 0.0008)); }, { passive: false });
    function fine(d) { freeze = ptr ? { x: ptr.x, y: ptr.y } : null; aim.a += d; pv = null; dirty(); }
    function pow(e) { var r = powEl.getBoundingClientRect(); setPow(Math.max(0, Math.min(1, (e.clientY - drag.y) / (r.height * 0.6)))); }   // from where it was taken, so a bare touch does not shoot
    powEl.addEventListener('pointerdown', function (e) { if (state !== 'aim' || drag || e.button) return; e.preventDefault(); audio(); try { powEl.setPointerCapture(e.pointerId); } catch (_e) {} drag = { k: 'pow', id: e.pointerId, y: e.clientY }; pow(e); });
    powEl.addEventListener('pointermove', function (e) { if (drag && drag.k === 'pow' && drag.id === e.pointerId) { if (lost(e)) cancel(); else pow(e); } });
    function paintSpin() { spinEl.style.setProperty('--x', aim.sx / 0.5); spinEl.style.setProperty('--y', aim.sy / 0.5); }
    function spinAt(e) { if (state !== 'aim') return; keepAim(); var r = spinEl.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, d = Math.hypot(x, y); if (d < 0.14) x = y = 0; else if (d > 0.7) { x *= 0.7 / d; y *= 0.7 / d; } aim.sx = x / 0.7 * 0.5; aim.sy = y / 0.7 * 0.5; paintSpin(); pv = null; dirty(); }
    spinEl.addEventListener('pointerdown', function (e) { e.preventDefault(); try { spinEl.setPointerCapture(e.pointerId); } catch (_e) {} spinAt(e); }); spinEl.addEventListener('pointermove', function (e) { if (e.buttons) spinAt(e); }); spinEl.addEventListener('dblclick', function () { aim.sx = aim.sy = 0; paintSpin(); pv = null; dirty(); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.dataset.who) { e.preventDefault(); statistics(e.target.dataset.who); return; }
      if (e.key === 'Escape') { if (drag) { cancel(); e.stopPropagation(); } return; }
      if ($('.p9-over') || state !== 'aim' || drag || /^(BUTTON|INPUT)$/.test(e.target.tagName)) return;
      var k = e.key, s = e.shiftKey ? 0.0008 : 0.006;
      if (k === 'ArrowLeft') fine(-s); else if (k === 'ArrowRight') fine(s); else if (k === 'ArrowUp') setPow(Math.min(1, aim.p + 0.04)); else if (k === 'ArrowDown') setPow(Math.max(0, aim.p - 0.04)); else if ((k === ' ' || k === 'Enter') && !e.repeat) { if (aim.p <= 0.03) setPow(0.4); else shoot(); } else return;
      e.preventDefault(); e.stopPropagation();
    });

    var ro = new ResizeObserver(function (en) { var p = en[0].devicePixelContentBoxSize, a = box.offsetWidth; if (p && a) seen = p[0].inlineSize / a; layout(); });
    try { ro.observe(box, { box: 'device-pixel-content-box' }); } catch (_e) { ro.observe(box); }
    function hide() { if (document.visibilityState === 'hidden') { cancel(); if (ac && ac.state === 'running') ac.suspend(); } }
    document.addEventListener('visibilitychange', hide);
    function sync() { window.dispatchEvent(new CustomEvent('mk-candy-hud', { detail: { sfxOff: muted } })); }
    var cmd = window.__mkPoolCmd = { sound: function () { muted = !muted; store(MUTE, muted || null); if (muted && ac) ac.suspend(); else snd('coin'); sync(); } };
    function close() {
      if (closed) return; if (game && state === 'aim' && !(drag && drag.k === 'hand')) keep(); closed = true; clearInterval(clk); cancelAnimationFrame(raf); timers.forEach(clearTimeout); ro.disconnect(); document.removeEventListener('visibilitychange', hide); document.removeEventListener('minka:personal-emoji', redoor);
      if (window.__mkPoolCmd === cmd) window.__mkPoolCmd = null; if (ac) ac.close().catch(function () {}); [tc, dc, lens].forEach(function (c) { c.width = c.height = 0; }); LUT = {}; box.remove(); w = null;
    }
    layout(); sync(); put(rack8(seedOf(rigaDay()))); hand = false; door(0); loadBoard();
    return { close: close, test: { talk: talk, face: botPic, feelings: Object.keys(MOOD), words: [WORDS].concat(OWN), begin: function (n, m, l, v) { who = n; begin(m, l || 0, v); }, play: function (n, i) { who = n; play8(i); }, clock: function (s) { leftS = s; }, finish: finish, map: map, cup: function (n) { who = n; cup(); }, crew: function () { return theCup(1); }, draw: draw, due: due, get: function () { return { state: state, game: game, w: w, aim: aim, raf: raf, ox: ox, oy: oy, S: S, Q: Q, pv: pv, hint: hintShot, left: leftS, held: held, sheet: sheet, sheetD: sheetD }; }, set: function (b) { put(b); go(); }, fire: fire, ending: ending, bot: function (s) { game.turn = 1; hand = false; thinking = null; shot = s; cpuFrom = aim.a; cpuT = 0; state = 'cpu'; kick(); } } };
  }
  window.MinkaPool.open = open;
})();
