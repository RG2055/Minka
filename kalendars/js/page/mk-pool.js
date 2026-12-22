// Biljards 9: nine-ball in the mood's place (card-layout.js, after Kaķu miegs). Own code and own art, no pictures to load:
// the table is painted once per size into a still canvas, and only the balls, the cue and the effects are drawn over it,
// only while something moves. The balls are real spheres shaded in plain JS at their few pixels, so no GPU is needed.
// One physics (step) runs the shot on screen, the aiming line, the computer's thinking and the judge, so the line never lies.
(function () {
  'use strict';
  var LITE = (navigator.hardwareConcurrency || 8) <= 4, CALM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ── the table, in metres ──
  var L = 1.98, W = 0.99, R = 0.03, DT = 1 / 500, G = 9.81, MU_S = 0.2, MU_R = 0.0105, EB = 0.95, MU_B = 0.03;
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

  function ball(id, x, y) { return { id: id, x: x, y: y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, on: true, mv: false, rails: 0, sx: x, sy: y }; }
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
    var j = (1 + EB) / 2 * vn, tx = -ny, ty = nx, s = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty + R * (a.wz + b.wz);
    var f = Math.sign(s) * Math.min(MU_B * j, Math.abs(s) / 7);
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
      var e = Math.max(0.62, 0.86 - 0.035 * vn), tx = -ny, ty = nx, sl = b.vx * tx + b.vy * ty - R * b.wz;
      var f = Math.sign(sl) * Math.min(0.15 * (1 + e) * vn, Math.abs(sl) / 3.5);
      b.vx += (1 + e) * vn * nx - f * tx; b.vy += (1 + e) * vn * ny - f * ty; b.wz += 2.5 / R * f; b.wx *= 0.35; b.wy *= 0.35;
      b.rails++; if (w.first) w.rail = true;
      if (w.ev && vn > 0.05) w.ev('rail', vn, b.x - nx * R, b.y - ny * R);
    }
  }
  function step(w) {
    var B = w.b, n = B.length, left = DT, i, j, a, b, guard = 0, going = false;
    for (i = 0; i < n; i++) if (B[i].on && B[i].mv) roll(B[i]);
    while (left > 0) {   // ball meets ball at the exact moment inside the step, one meeting after another
      var best = left, A = null, C = null;
      if (guard++ < 90) for (i = 0; i < n; i++) {
        a = B[i]; if (!a.on) continue;
        for (j = i + 1; j < n; j++) {
          b = B[j]; if (!b.on || !(a.mv || b.mv)) continue;
          var x = b.x - a.x, y = b.y - a.y, vx = b.vx - a.vx, vy = b.vy - a.vy, dv = x * vx + y * vy; if (dv >= 0) continue;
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
      if (a.mv) going = true;
    }
    return going;
  }
  function nearest(x, y) { var k = 0, m = 9; POCKETS.forEach(function (p, i) { var d = Math.hypot(x - p[0], y - p[1]); if (d < m) { m = d; k = i; } }); return k; }
  function run(balls, s) { var w = world(balls); strike(w, s.a, s.p, s.sx || 0, s.sy || 0); var n = 0; while (step(w) && ++n < 15000); return w; }
  function low(balls) { var m = 99; balls.forEach(function (b) { if (b.id && b.on !== false && b.id < m) m = b.id; }); return m; }
  // the judge: nine-ball's rules in the four a player meets. foul: '' or why
  function judge(before, w, brk) {
    var want = low(before), white = w.pots.some(function (p) { return p.id === 0; }), pots = w.pots.filter(function (p) { return p.id; }), foul = '';
    if (white) foul = 'white'; else if (!w.first) foul = 'none'; else if (w.first !== want) foul = 'wrong'; else if (!pots.length && !w.rail && !brk) foul = 'rail';
    return { foul: foul, want: want, first: w.first, pots: pots, nine: pots.some(function (p) { return p.id === 9; }), win: !foul && pots.some(function (p) { return p.id === 9; }) };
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
  var CPU = [{ name: 'Iesācējs', em: '🐣', aim: 0.021, pw: 0.12, pos: 0, win: 200, guide: 1 }, { name: 'Klubnieks', em: '🎩', aim: 0.0075, pw: 0.06, pos: 0.5, win: 500, guide: 0.5 }, { name: 'Meistars', em: '🤖', aim: 0.0014, pw: 0.02, pos: 1, win: 1000, guide: 0.25 }];
  function after(w) { return w.b.filter(function (b) { return b.on; }).map(function (b) { return { id: b.id, x: b.x, y: b.y }; }); }
  function worth(balls, w, pos) {
    var J = judge(balls, w), n; if (J.win) return 1000; if (J.foul) return -400;
    var next = after(w), s = shots(next, low(next)); n = s.length ? s[0].ease : 0;
    return J.pots.length ? 200 + 60 * n * pos : -90 * n;   // a miss: better the less it leaves
  }
  // the computer's thinking, in small pieces (a generator: each yield is a place to stop for this frame)
  function* think(balls, lv, hand, tips) {   // tips: advice for a person, so a shot that forgives an unsteady hand
    var o = CPU[lv], sigma = tips ? 0.003 : o.aim, best = null, id = low(balls), i, j, k, set = balls, places = [null], cand = [];
    // advice counts no lucky early nine
    var gain = function (at, s) { var v = worth(at, run(at, s), o.pos); return tips && v > 260 ? 260 : v; };
    if (hand) {   // the white in hand: behind the ball, in line with each open pocket
      var t = balls.filter(function (b) { return b.id === id; })[0];
      MOUTHS.forEach(function (m) {
        var d = Math.hypot(m[0] - t.x, m[1] - t.y) || 1;
        [0.24, 0.42].forEach(function (q) { var x = t.x - (m[0] - t.x) / d * q, y = t.y - (m[1] - t.y) / d * q; if (free(balls, x, y, 0) && clear(balls, t.x, t.y, m[0], m[1], [0, id], 2 * R)) places.push([x, y]); });
      });
    }
    for (i = 0; i < places.length; i++) {
      if (places[i]) set = balls.map(function (b) { return b.id ? b : { id: 0, x: places[i][0], y: places[i][1] }; }); else set = balls;
      var S = shots(set, id).slice(0, tips || !lv ? 2 : 4);
      for (j = 0; j < S.length; j++) {
        var need = Math.min(0.75, 0.2 + 0.16 * (S[j].dist + S[j].far) / Math.max(0.35, S[j].cos)), ps = lv === 2 ? [need, need * 1.35, need * 1.8] : [need * 1.15], ss = lv === 2 ? [0, 0.35, -0.35] : lv ? [0, -0.3] : [0];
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
      v /= 3; if (!best || v > best.v) best = Object.assign({}, cand[i], { v: v });
    }
    if (best && best.v > 40) return best;
    // no clear pot: look round for a legal touch, off the cushions too, that leaves little
    var N = lv === 2 ? 110 : lv ? 70 : 40, c = balls[0], tb = balls.filter(function (b) { return b.id === id; })[0], to = Math.atan2(tb.y - c.y, tb.x - c.x);
    for (i = 0; i < N; i++) {
      var near = i < 14, q = { a: near ? to + (i - 6.5) * 0.02 : i * 6.2832 / N, p: near ? 0.25 + (i % 3) * 0.12 : 0.42 + (i % 2) * 0.16, sx: 0, sy: 0, at: null, set: balls };
      q.v = worth(balls, run(balls, q), 1); if (!best || q.v > best.v) best = q; yield 0;
    }
    return best;
  }
  function gauss() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 0.87; }

  // ── the art: balls ──
  var RGB = [[250, 246, 236], [250, 188, 14], [24, 82, 196], [220, 36, 42], [104, 46, 156], [244, 112, 22], [12, 134, 72], [138, 28, 40], [26, 27, 32], [250, 188, 14]];
  var MASK = {}, LUT = {};
  function mask(n) {   // a number as 64×64 darkness
    if (MASK[n]) return MASK[n];
    var c = document.createElement('canvas'); c.width = c.height = 64; var q = c.getContext('2d', { willReadFrequently: true });
    q.font = '800 50px Inter, Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(n, 32, 35);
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
  function paintBall(cv, id, M, D) {
    var T = lut(D), v = T.v, d = T.img.data, col = RGB[id], ivory = RGB[0], mk = id ? mask(id) : null, SP = 0.5, cs = Math.sqrt(1 - SP * SP);
    for (var i = 0; i < v.length; i += 7) {
      var nx = v[i + 1], ny = v[i + 2], nz = v[i + 3], bx = nx * M[0] + ny * M[1] + nz * M[2], by = nx * M[3] + ny * M[4] + nz * M[5], bz = nx * M[6] + ny * M[7] + nz * M[8];
      var c = col, ink = 0;
      if (!id) { if (Math.abs(bx) > 0.972 || Math.abs(by) > 0.972 || Math.abs(bz) > 0.972) c = RGB[3]; }   // the white's red dots show its spin
      else {
        if (id === 9 && Math.abs(by) > 0.6) c = ivory;
        if (Math.abs(bz) > cs) { c = ivory; var u = ((bz > 0 ? bx : -bx) / SP * 0.74 + 0.5) * 64 | 0, w = (by / SP * 0.74 + 0.5) * 64 | 0; if (u >= 0 && w >= 0 && u < 64 && w < 64) ink = mk[w * 64 + u]; }
      }
      var sh = v[i + 4], rim = v[i + 5], k = v[i], q = 1 - ink * 0.92;
      d[k] = c[0] * sh * q + 26 * rim; d[k + 1] = c[1] * sh * q + 92 * rim; d[k + 2] = c[2] * sh * q + 84 * rim; d[k + 3] = v[i + 6];
    }
    if (cv.width !== D) cv.width = cv.height = D;
    cv.getContext('2d').putImageData(T.img, 0, 0);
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
  // the cloth of the day of the week
  var CLOTH = [['#1C7C8C', '#0B4350'], ['#157A5B', '#08402F'], ['#2466AE', '#0E3264'], ['#1C7C8C', '#0B4350'], ['#7A2E4A', '#3D1224'], ['#157A5B', '#08402F'], ['#4A4A8C', '#222250']];
  function noiseTile() {
    var c = document.createElement('canvas'); c.width = c.height = 128; var q = c.getContext('2d'), im = q.createImageData(128, 128), r = rng(7);
    for (var i = 0; i < 16384; i++) { var v = r() < 0.5 ? 0 : 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = r() * 15 + ((i + (i >> 7)) % 3 ? 0 : 5); }
    q.putImageData(im, 0, 0); return c;
  }
  function paintTable(q, w, h, ox, oy, S, cloth) {
    var X = function (v) { return ox + v * S; }, Y = function (v) { return oy + v * S; }, r = rng(11), i, g;
    var box = function (m, rad) { q.beginPath(); q.roundRect(X(-m), Y(-m), (L + 2 * m) * S, (W + 2 * m) * S, rad * S); };
    // the room: dark parquet under the lamp
    q.fillStyle = '#17110D'; q.fillRect(0, 0, w, h);
    var pw = Math.max(16, S * 0.09), pl = pw * 7;
    for (var py = 0, row = 0; py < h; py += pw, row++) for (var px = -(row * 0.37 % 1) * pl; px < w; px += pl) {
      var t = r(); q.fillStyle = 'rgb(' + (34 + t * 17 | 0) + ',' + (23 + t * 11 | 0) + ',' + (16 + t * 7 | 0) + ')'; q.fillRect(px, py, pl - 1, pw - 1);
      q.fillStyle = 'rgba(0,0,0,.13)'; for (i = 0; i < 3; i++) q.fillRect(px + r() * pl * 0.6, py + r() * pw, pl * 0.4, 1);
    }
    g = q.createRadialGradient(X(L / 2), Y(W / 2), S * 0.4, X(L / 2), Y(W / 2), S * 1.75); g.addColorStop(0, 'rgba(255,196,110,.2)'); g.addColorStop(0.6, 'rgba(20,10,4,.18)'); g.addColorStop(1, 'rgba(4,2,1,.72)'); q.fillStyle = g; q.fillRect(0, 0, w, h);
    // the body: walnut with grain, a brass line round it
    q.save(); q.shadowColor = 'rgba(0,0,0,.75)'; q.shadowBlur = S * 0.1; q.shadowOffsetY = S * 0.045; box(0.122, 0.075); q.fillStyle = '#3A2114'; q.fill(); q.restore();
    q.save(); box(0.122, 0.075); q.clip();
    g = q.createLinearGradient(0, Y(-0.122), 0, Y(W + 0.122)); g.addColorStop(0, '#8A5431'); g.addColorStop(0.06, '#6B3D22'); g.addColorStop(0.5, '#4E2A17'); g.addColorStop(0.95, '#5E351D'); g.addColorStop(1, '#2C170C'); q.fillStyle = g; q.fillRect(X(-0.13), Y(-0.13), (L + 0.26) * S, (W + 0.26) * S);
    for (i = 0; i < 90; i++) {
      var top = i % 2, yy = top ? -0.122 + r() * 0.075 : W + 0.047 + r() * 0.075, x0 = r() * L - 0.2, len = 0.3 + r() * 0.9;
      q.strokeStyle = r() < 0.6 ? 'rgba(20,8,2,' + (0.1 + r() * 0.16) + ')' : 'rgba(255,190,120,.07)'; q.lineWidth = Math.max(0.6, S * 0.002 * (1 + r()));
      q.beginPath(); q.moveTo(X(x0), Y(yy)); q.bezierCurveTo(X(x0 + len / 3), Y(yy + 0.007 * (r() - 0.5)), X(x0 + len * 0.66), Y(yy + 0.007 * (r() - 0.5)), X(x0 + len), Y(yy)); q.stroke();
      var xx = top ? -0.122 + r() * 0.075 : L + 0.047 + r() * 0.075, y1 = r() * W;
      q.beginPath(); q.moveTo(X(xx), Y(y1 - 0.2)); q.lineTo(X(xx + 0.004 * (r() - 0.5)), Y(y1 + 0.3)); q.stroke();
    }
    q.restore();
    q.lineWidth = Math.max(1, S * 0.004); q.strokeStyle = 'rgba(255,214,160,.32)'; box(0.119, 0.072); q.stroke();
    q.strokeStyle = '#C9983F'; q.lineWidth = Math.max(1, S * 0.0045); box(0.05, 0.03); q.stroke();
    // the cloth: the whole bed with the cushions' ground, then the lit field
    q.save(); box(0.047, 0.028); q.clip();
    q.fillStyle = cloth[1]; q.fillRect(X(-0.05), Y(-0.05), (L + 0.1) * S, (W + 0.1) * S);
    q.beginPath(); q.rect(X(0), Y(0), L * S, W * S); q.save(); q.clip();
    q.fillStyle = cloth[1]; q.fill();
    [0.2, 0.5, 0.8].forEach(function (f) {
      g = q.createRadialGradient(X(L * f), Y(W / 2), 0, X(L * f), Y(W / 2), S * 0.78); g.addColorStop(0, cloth[0]); g.addColorStop(0.55, cloth[0] + '99'); g.addColorStop(1, cloth[0] + '00'); q.fillStyle = g; q.fillRect(X(0), Y(0), L * S, W * S);
    });
    g = q.createRadialGradient(X(L / 2), Y(W / 2), 0, X(L / 2), Y(W / 2), S * 0.95); g.addColorStop(0, 'rgba(255,240,205,.17)'); g.addColorStop(1, 'rgba(255,240,205,0)'); q.fillStyle = g; q.fillRect(X(0), Y(0), L * S, W * S);
    q.fillStyle = q.createPattern(noiseTile(), 'repeat'); q.fillRect(X(0), Y(0), L * S, W * S);
    // the marks: the head string, the spots, a quiet monogram
    q.strokeStyle = 'rgba(255,255,255,.13)'; q.lineWidth = Math.max(0.8, S * 0.002); q.beginPath(); q.moveTo(X(L / 4), Y(0)); q.lineTo(X(L / 4), Y(W)); q.stroke();
    q.fillStyle = 'rgba(255,255,255,.3)'; [[L / 4, W / 2], [L * 0.735, W / 2]].forEach(function (p) { q.beginPath(); q.arc(X(p[0]), Y(p[1]), S * 0.006, 0, 7); q.fill(); });
    q.fillStyle = 'rgba(255,255,255,.05)'; q.font = '800 ' + S * 0.22 + 'px Inter, Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('RG', X(L / 2), Y(W / 2 + 0.012));
    q.restore();
    // the cushions: six with slanted ends, lit from above, their shade on the cloth
    var cu = [[[CC, 0], [L / 2 - SC, 0], [L / 2 - SC + 0.011, -0.046], [CC - 0.052, -0.046]], [[L / 2 + SC, 0], [L - CC, 0], [L - CC + 0.052, -0.046], [L / 2 + SC - 0.011, -0.046]]];
    cu = cu.concat(cu.map(function (c) { return c.map(function (p) { return [p[0], W - p[1]]; }); }), [[[0, CC], [0, W - CC], [-0.046, W - CC + 0.052], [-0.046, CC - 0.052]], [[L, CC], [L, W - CC], [L + 0.046, W - CC + 0.052], [L + 0.046, CC - 0.052]]]);
    cu.forEach(function (c) {
      var vert = c[0][0] === c[1][0];
      q.beginPath(); c.forEach(function (p, n) { q[n ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1])); }); q.closePath();
      q.save(); q.shadowColor = 'rgba(0,0,0,.55)'; q.shadowBlur = S * 0.022; q.shadowOffsetX = vert ? (c[0][0] ? -1 : 1) * S * 0.008 : 0; q.shadowOffsetY = vert ? 0 : (c[0][1] ? -1 : 1) * S * 0.008; q.fillStyle = cloth[1]; q.fill(); q.restore();
      g = vert ? q.createLinearGradient(X(c[0][0]), 0, X(c[2][0]), 0) : q.createLinearGradient(0, Y(c[0][1]), 0, Y(c[2][1]));
      g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(0.12, 'rgba(255,255,255,.13)'); g.addColorStop(0.5, 'rgba(0,0,0,.02)'); g.addColorStop(1, 'rgba(0,0,0,.42)'); q.fillStyle = cloth[0] + 'B0'; q.fill(); q.fillStyle = g; q.fill();
    });
    q.restore();
    // the pockets: leather, brass, depth
    POCKETS.forEach(function (p, n) {
      var side = n === 1 || n === 4, pr = side ? 0.05 : 0.061, x = X(p[0]), y = Y(p[1]);
      q.beginPath(); q.arc(x, y, (pr + 0.012) * S, 0, 7); g = q.createLinearGradient(x - pr * S, y - pr * S, x + pr * S, y + pr * S); g.addColorStop(0, '#F4D58A'); g.addColorStop(0.45, '#A9772B'); g.addColorStop(1, '#5B3B10'); q.save(); q.clip();
      // brass only where there is wood: the cloth's side of the ring stays cloth
      q.beginPath(); q.rect(0, 0, w, h); q.rect(X(-0.02), Y(-0.02), (L + 0.04) * S, (W + 0.04) * S); q.fillStyle = g; q.fill('evenodd'); q.restore();
      q.beginPath(); q.arc(x, y, pr * S, 0, 7); g = q.createRadialGradient(x, y, pr * S * 0.2, x, y, pr * S); g.addColorStop(0, '#000'); g.addColorStop(0.72, '#070505'); g.addColorStop(1, '#2A1C14'); q.fillStyle = g; q.fill();
    });
    // the diamonds
    q.save(); q.shadowColor = 'rgba(0,0,0,.5)'; q.shadowBlur = 2;
    var dia = function (x, y) { var s = S * 0.0095; q.fillStyle = '#F6EFDD'; q.beginPath(); q.moveTo(X(x), Y(y) - s); q.lineTo(X(x) + s, Y(y)); q.lineTo(X(x), Y(y) + s); q.lineTo(X(x) - s, Y(y)); q.fill(); };
    for (i = 1; i < 8; i++) if (i !== 4) { dia(L * i / 8, -0.085); dia(L * i / 8, W + 0.085); }
    for (i = 1; i < 4; i++) { dia(-0.085, W * i / 4); dia(L + 0.085, W * i / 4); }
    q.restore();
  }
  function cueArt(S) {   // the cue lying to the left, its tip at the right end
    var len = 1.35 * S, hh = Math.max(5, 0.03 * S), c = document.createElement('canvas'), k = 2; c.width = len * k; c.height = hh * k; var q = c.getContext('2d'); q.scale(k, k);
    var half = function (x) { return hh * (0.2 + 0.24 * (1 - x / len)); };
    var part = function (a, b, col) { a *= len; b *= len; q.beginPath(); q.moveTo(a, hh / 2 - half(a)); q.lineTo(b, hh / 2 - half(b)); q.lineTo(b, hh / 2 + half(b)); q.lineTo(a, hh / 2 + half(a)); q.fillStyle = col; q.fill(); };
    part(0, 0.03, '#17181C'); part(0.03, 0.2, '#4A1420'); part(0.2, 0.212, '#E3B656'); part(0.212, 0.36, '#23252C'); part(0.36, 0.372, '#E3B656'); part(0.372, 0.45, '#6A2A1C'); part(0.45, 0.456, '#F2E6CC'); part(0.456, 0.965, '#E2B77A'); part(0.965, 0.99, '#F8F3E6'); part(0.99, 1, '#3E86C9');
    q.globalCompositeOperation = 'source-atop'; var g = q.createLinearGradient(0, 0, 0, hh); g.addColorStop(0.12, 'rgba(255,255,255,.1)'); g.addColorStop(0.34, 'rgba(255,255,255,.62)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(0.9, 'rgba(0,0,0,.55)'); q.fillStyle = g; q.fillRect(0, 0, len, hh);
    return { c: c, w: len, h: hh };
  }
  window.MinkaPool = { sim: { L: L, W: W, R: R, POCKETS: POCKETS, world: world, strike: strike, step: step, run: run, judge: judge, rack: rack, shots: shots, think: think, after: after, low: low, free: free, freeNear: freeNear, CPU: CPU, gauss: gauss, seedOf: seedOf },
    art: { paintBall: paintBall, axes: axes, blob: blob } };
  // ── the page's part ──
  var GAME = 'minkaPoolGameV1|', PLAYER = 'minkaPoolPlayerV1', MUTE = 'minkaPoolMute', TIPS = 'minkaPoolTips', BEST = 'minkaPoolBestV1', board = null;
  var IC = {
    x: 'M6.4 19 5 17.6 10.6 12 5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6z', find: 'M9.5 3a6.5 6.5 0 0 1 5.2 10.4l5.4 5.4-1.4 1.4-5.4-5.4A6.5 6.5 0 1 1 9.5 3m0 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9',
    cup: 'M19 5h-2V3H7v2H5a2 2 0 0 0-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5 5 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5 5 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7a2 2 0 0 0-2-2M5 8V7h2v3.82C5.84 10.4 5 9.3 5 8m14 0c0 1.3-.84 2.4-2 2.82V7h2z',
    menu: 'M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z', hint: 'M9 21h6v-1H9zm3-19a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2', play: 'M8 5v14l11-7z', again: 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7', help: 'M11 18h2v-2h-2zm1-16a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16m0-14a4 4 0 0 0-4 4h2a2 2 0 1 1 4 0c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5a4 4 0 0 0-4-4'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + IC[k] + '"/></svg>'; }
  function btn(k, x, title) { return '<button type="button" class="p9-ib" data-x="' + x + '" title="' + title + '" aria-label="' + title + '">' + svg(k) + '</button>'; }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_e) {} return null; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nice(n) { n = String(n || '').trim(); return n === n.toLocaleUpperCase('lv') ? n.toLocaleLowerCase('lv').replace(/(^|[\s-])(\S)/g, function (m, a, b) { return a + b.toLocaleUpperCase('lv'); }) : n; }
  function short(n) { return String(n).replace(/^Anonīm(ā|ais) /, '').split(' ')[0]; }
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u202f'); }
  function rigaDay() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now()); }
  function capi() { var a = window.MinkaApi; return a && typeof a.apiFetch === 'function' && a.getToken && a.getToken() ? a : null; }
  function animals() { try { return (window.MinkaAnimals && window.MinkaAnimals()) || []; } catch (_e) { return []; } }
  // a person's own emoji (a 3D one as its picture), an animal's, a computer player's, else initials
  function pic(name, raw) {
    var a = animals().concat(CPU.map(function (c) { return { name: c.name, emoji: c.em }; })).filter(function (x) { return x.name === name; })[0]; if (a) return esc(a.emoji);
    var e = ''; try { e = (window.MinkaEmoji && window.MinkaEmoji.get(raw || name)) || ''; } catch (_e) {}
    if (!e && raw) { try { var c = document.querySelector(':is(#radiographers-duty, #radiologists-duty) .mk-side-card[data-worker="' + CSS.escape(raw) + '"] .mk-emoji-side'); if (c) e = c.textContent.trim(); } catch (_e) {} }
    var E3 = window.MinkaEmoji3D, id = null; try { id = e && E3 && E3.decode ? E3.decode(e) : null; } catch (_e) {}
    if (id) return '<img alt="" draggable="false" src="' + esc(new URL(E3.url(id, 128), location.href).href) + '">';
    var p = name.split(/\s+/);
    return esc(e.replace(/\uDB40[\uDC00-\uDC7F]/g, '') || (p[0].charAt(0) + (p[1] || '').charAt(0)).toUpperCase());
  }
  function loadBoard() {
    var a = capi(); if (!a) return Promise.resolve(board);
    return a.apiFetch('/api/pool/players').then(function (r) { return r.json(); }).then(function (d) { return (board = d && d.ok ? d : board); }, function () { return board; });
  }

  var CSSTXT = '.p9{position:absolute;inset:0;container-type:size;overflow:hidden;color:#F6F1E6;font:600 13px/1.25 Inter,system-ui,sans-serif;background:#120d0a;user-select:none;-webkit-user-select:none;outline:none;border-radius:14px}'
    + '.p9 :is(b,h3,p,ol,ul){margin:0;padding:0}.p9 button{font:inherit;color:inherit;cursor:pointer;border:0;touch-action:manipulation}.p9 svg{width:18px;height:18px;fill:currentColor;display:block}'
    + '.p9-view{position:absolute;inset:0;transform-origin:0 0}.p9-view canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.p9-d{touch-action:none;cursor:crosshair}.p9-d.is-hand{cursor:grab}.p9-d.is-wait{cursor:default}'
    + '.p9-bar{position:absolute;left:8px;right:112px;top:8px;height:40px;display:flex;align-items:center;gap:8px;z-index:2;pointer-events:none}.p9-bar>*{pointer-events:auto}'
    + '.p9-pl{display:flex;align-items:center;gap:7px;height:40px;padding:0 12px 0 4px;border-radius:20px;background:#0d1214d9;box-shadow:inset 0 0 0 1px #ffffff1c;min-width:0;transition:box-shadow .25s,background-color .25s}.p9-pl.is-on{background:#2b2412f2;box-shadow:inset 0 0 0 2px #EDBE55}'
    + '.p9-pl i{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font:700 13px/1 Inter,system-ui;font-style:normal;background:#ffffff1f;overflow:hidden}.p9-pl i:not(:has(img)){font-size:var(--e,19px)}.p9-pl i img{width:28px;height:28px;object-fit:contain}'
    + '.p9-pl span{display:block;min-width:0;max-width:92px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:14px}.p9-pl b{display:block;font:800 14px/15px Inter,system-ui;font-variant-numeric:tabular-nums;color:#F5CC6B}'
    + '.p9-ib{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:#0d1214d9;box-shadow:inset 0 0 0 1px #ffffff24;transition:background-color .15s}.p9-ib:hover{background:#2c3437}'
    + '.p9 .p9-bar .p9-ib{margin-left:auto}'
    + '.p9-panel{position:absolute;z-index:1;display:flex;align-items:center;justify-content:center;gap:12px;box-sizing:border-box;padding:8px 10px;pointer-events:none}.p9-panel>*{pointer-events:auto}.p9.is-side .p9-panel{flex-direction:column;gap:10px;padding:6px}'
    + '.p9-rack{display:flex;gap:3px;justify-content:center;flex-wrap:wrap}.p9-rack canvas{width:var(--b,22px);height:var(--b,22px);transition:opacity .3s,filter .3s;border-radius:50%}.p9-rack .is-out{opacity:.2;filter:grayscale(1)}.p9-rack .is-next{box-shadow:0 0 0 2px #17110d,0 0 0 4px #EDBE55}'
    + '.p9-lens{flex:none;width:var(--l,110px);height:var(--l,110px);border-radius:50%;box-shadow:0 0 0 3px #C9983F,0 0 0 4px #3b270b,0 6px 16px #000a;background:#0b4350}'
    + '.p9-spin{flex:none;position:relative;width:var(--s,70px);height:var(--s,70px);border-radius:50%;background:radial-gradient(circle at 38% 30%,#fff 0 12%,#F7F1E2 40%,#C9BFA6 82%,#8c8269);box-shadow:0 5px 12px #0009;touch-action:none;cursor:pointer}.p9-spin::before,.p9-spin::after{content:"";position:absolute;background:#6b5c3f40;left:50%;top:22%;bottom:22%;width:1px}.p9-spin::after{top:50%;left:22%;right:22%;width:auto;height:1px;bottom:auto}'
    + '.p9-spin u{position:absolute;z-index:1;left:50%;top:50%;width:24%;height:24%;margin:-12%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff9b8f,#D7263D 60%,#8b1021);box-shadow:0 1px 3px #0008;transform:translate(calc(var(--x,0)*140%),calc(var(--y,0)*-140%))}'
    + '.p9-ctl{display:flex;flex-direction:column;gap:8px;min-width:0;width:var(--c,220px)}.p9-tip{min-height:32px;display:grid;align-content:center;text-align:center;font-size:12.5px;line-height:16px;color:#FFF6E0;text-shadow:0 1px 3px #000;text-wrap:balance}'
    + '.p9-pow{position:relative;height:26px;border-radius:13px;background:#0b0f11e0;box-shadow:inset 0 0 0 1px #ffffff2e;overflow:hidden;touch-action:none;cursor:ew-resize}.p9-pow::before{content:"";position:absolute;inset:3px;border-radius:10px;background:linear-gradient(90deg,#39B58A,#EDBE55 55%,#E5484D);clip-path:inset(0 calc(100% - var(--p,0)*100%) 0 0 round 10px)}.p9-pow u{position:absolute;top:0;bottom:0;width:3px;margin-left:-1px;background:#fff;left:calc(var(--h,0)*100%);display:none}.p9-pow.has-h u{display:block}.p9-pow span{position:absolute;inset:0;display:grid;place-items:center;font-size:11.5px;text-shadow:0 1px 2px #000}'
    + '.p9-hint{height:34px;border-radius:17px;background:#EDBE55;color:#2b1c03!important;font-weight:750!important;display:flex;align-items:center;justify-content:center;gap:6px;transition:filter .15s}.p9-hint:hover{filter:brightness(1.1)}.p9-hint:disabled{opacity:.4;cursor:default}'
    + '.p9-toast{position:absolute;z-index:3;left:50%;top:var(--ty,40%);translate:-50% -50%;scale:.9;padding:10px 20px;border-radius:24px;background:#0b0f11ee;box-shadow:0 8px 28px #000a,inset 0 0 0 1px #EDBE5588;font-size:15px;font-weight:700;text-align:center;width:max-content;max-width:86%;box-sizing:border-box;opacity:0;pointer-events:none;transition:opacity .2s,scale .25s;text-wrap:balance}.p9-toast.on{opacity:1;scale:1}.p9-toast.is-bad{box-shadow:0 8px 28px #000a,inset 0 0 0 2px #E5484D}'
    + '.p9-over{position:absolute;inset:0;z-index:4;display:grid;place-items:center;padding:52px 10px 10px;box-sizing:border-box;background:#080604a6}'
    + '.p9-card{width:min(100%,400px);max-height:100%;box-sizing:border-box;overflow:auto;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent;padding:18px;border-radius:22px;background:linear-gradient(#1d2629,#12181a);box-shadow:0 18px 50px #000b,inset 0 0 0 1px #ffffff1f;display:flex;flex-direction:column;gap:12px;outline:none}.p9-card h3{font:800 20px/1.15 Inter,system-ui;text-align:center;text-wrap:balance}.p9-head{display:flex;align-items:center;gap:10px}.p9-head h3{flex:1;text-align:left}'
    + '.p9-faces{display:grid;grid-template-columns:repeat(auto-fit,minmax(68px,1fr));gap:8px}.p9-face{display:flex;flex-direction:column;align-items:center;gap:5px;padding:6px 2px;border-radius:16px;background:none;min-width:0}.p9-face:hover{background:#ffffff14}.p9-face i,.p9-row i,.p9-pod i{display:grid;place-items:center;flex:none;font-style:normal;border-radius:50%;background:#ffffff1a;overflow:hidden;width:52px;height:52px;font:700 24px/1 Inter,system-ui}.p9-face i img,.p9-row i img,.p9-pod i img{width:86%;height:86%;object-fit:contain}.p9-face span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px}'
    + '.p9-line{display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap}.p9-pill{min-height:40px;padding:0 16px;border-radius:20px;background:#ffffff1c;display:inline-flex;align-items:center;justify-content:center;gap:8px;font-weight:700!important}.p9-pill:hover{background:#ffffff30}.p9-pill.is-go{background:#EDBE55;color:#2b1c03!important}.p9-pill.is-go:hover{background:#F8D27A}.p9-line .p9-ib{width:40px;height:40px;background:#ffffff1c}'
    + '.p9-mode{display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:12px;text-align:left;padding:11px 14px;border-radius:18px;background:#ffffff12;box-shadow:inset 0 0 0 1px #ffffff14}.p9-mode:is(button):hover{background:#ffffff24}.p9-mode.is-gold{background:linear-gradient(100deg,#7a5414,#3c2a0c);box-shadow:inset 0 0 0 1px #EDBE5580}.p9-mode>i{font:700 30px/1 Inter,system-ui;font-style:normal;text-align:center}.p9-mode b{display:block;font-size:15px}.p9-mode small{display:block;font-size:12px;line-height:15px;font-weight:500;color:#ffffffc4}.p9-mode em{font-style:normal;font-weight:800;color:#F5CC6B;font-variant-numeric:tabular-nums}'
    + '.p9-lv{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.p9-lv button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 2px;border-radius:16px;background:#ffffff12;box-shadow:inset 0 0 0 1px #ffffff14;font-size:12.5px;min-width:0}.p9-lv button:hover{background:#ffffff28}.p9-lv i{font:700 25px/1.1 Inter,system-ui;font-style:normal}.p9-lv small{font-size:11px;font-weight:500;color:#ffffffb8}'
    + '.p9-find{height:40px;flex:1;min-width:0;border:0;border-radius:20px;padding:0 16px;background:#ffffff1c;color:inherit;font:inherit;outline-offset:2px}.p9-list{overflow:auto;min-height:90px;scrollbar-width:thin;scrollbar-color:#ffffff40 transparent}.p9-row{display:grid;grid-template-columns:38px 1fr;align-items:center;gap:10px;width:100%;padding:5px 8px;border-radius:14px;background:none;text-align:left}.p9-row:hover{background:#ffffff18}.p9-row i{width:36px;height:36px;font-size:18px}.p9-row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.p9-tabs{display:grid;grid-template-columns:repeat(3,1fr);padding:3px;border-radius:18px;background:#0006}.p9-tabs button{height:32px;border-radius:16px;background:none;font-size:12.5px}.p9-tabs [aria-pressed=true]{background:#EDBE55;color:#2b1c03}'
    + '.p9-pod{display:grid;grid-template-columns:1fr 1.15fr 1fr;align-items:end;gap:6px;text-align:center}.p9-pod div{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;border-radius:16px 16px 6px 6px;padding:8px 4px 7px;background:linear-gradient(#ffffff1f,#ffffff08)}.p9-pod div:nth-child(2){padding-bottom:20px;background:linear-gradient(#a9772bb0,#ffffff0a)}.p9-pod i{width:46px;height:46px;font-size:24px}.p9-pod div:nth-child(2) i{width:60px;height:60px;font-size:32px;box-shadow:0 0 0 3px #EDBE55}.p9-pod span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}.p9-pod b{font-variant-numeric:tabular-nums;color:#F5CC6B}'
    + '.p9-board{list-style:none}.p9-board li{display:grid;grid-template-columns:24px 34px 1fr auto;gap:9px;align-items:center;padding:4px 10px 4px 4px;border-radius:14px}.p9-board li.is-me{background:#EDBE5533;box-shadow:inset 0 0 0 1px #EDBE5599}.p9-board li>b{text-align:right;color:#ffffff9e;font-size:12px}.p9-board i{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:#ffffff1a;font:700 16px/1 Inter,system-ui;font-style:normal}.p9-board i img{width:86%;height:86%;object-fit:contain}.p9-board span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p9-board em{font-style:normal;font-weight:800;font-variant-numeric:tabular-nums;text-align:right}.p9-board em small{display:block;font-size:10.5px;font-weight:500;color:#ffffffa8}.p9-none{text-align:center;padding:18px 0;color:#ffffffb0}'
    + '.p9-end{text-align:center}.p9-end>i{align-self:center;display:grid;place-items:center;width:84px;height:84px;font:700 54px/1 Inter,system-ui;font-style:normal;animation:p9-pop .6s cubic-bezier(.2,1.6,.4,1)}.p9-end>i img{width:100%;height:100%;object-fit:contain}.p9-end .p9-big{font:800 40px/1 Inter,system-ui;color:#F5CC6B;font-variant-numeric:tabular-nums}.p9-sum{display:grid;grid-template-columns:1fr auto;gap:4px 16px;text-align:left;font-weight:500;font-size:13px}.p9-sum b{font-variant-numeric:tabular-nums;text-align:right}@keyframes p9-pop{0%{scale:.2;opacity:0}}'
    + '.p9-help{display:grid;gap:9px;font-weight:500;line-height:1.4;font-size:13.5px}.p9-help b{color:#F5CC6B}.p9.is-cover :is(.p9-bar,.p9-panel,.p9-toast){visibility:hidden}'
    + '@container (max-width:520px){.p9-bar{left:6px;right:88px;top:7px;gap:5px}.p9-pl{height:36px;padding-right:9px;gap:5px}.p9-pl i{width:28px;height:28px;--e:17px}.p9-pl i img{width:25px;height:25px}.p9-pl span{max-width:58px;font-size:11px;line-height:12px}.p9-pl b{font-size:12.5px;line-height:14px}.p9-ib{width:32px;height:32px}.p9-toast{font-size:13px;padding:8px 14px}.p9-tip{font-size:11.5px;line-height:14px;min-height:28px}.p9-panel{gap:9px;padding:4px 8px}.p9-over{padding:46px 8px 8px}}'
    + '@container (max-height:480px){.p9-card{padding:12px;gap:8px;border-radius:18px}.p9-card h3{font-size:17px}.p9-face i{width:42px;height:42px;font-size:20px}.p9-mode{padding:7px 12px}.p9-mode>i{font-size:24px}.p9-end>i{width:52px;height:52px;font-size:36px}.p9-end .p9-big{font-size:30px}.p9-lv button{padding:6px 2px}.p9-lv i{font-size:20px}}'
    + '@media (prefers-reduced-motion:reduce){.p9 *{animation:none!important;transition:none!important}}';

  function open(o) {
    if (!document.getElementById('p9-css')) { var st = document.createElement('style'); st.id = 'p9-css'; st.textContent = CSSTXT; document.head.appendChild(st); }
    var box = document.createElement('div'); box.className = 'p9'; box.tabIndex = -1; box.setAttribute('role', 'application'); box.setAttribute('aria-label', 'Biljards 9');
    box.innerHTML = '<div class="p9-view"><canvas class="p9-t"></canvas><canvas class="p9-d"></canvas></div><div class="p9-bar"></div>'
      + '<div class="p9-panel"><canvas class="p9-lens" title="Trāpījums tuvplānā"></canvas><div class="p9-spin" role="img" title="Kur kija trāpa baltajai: augšā ripo tālāk, lejā nāk atpakaļ" aria-label="Rotācija"><u></u></div>'
      + '<div class="p9-ctl"><div class="p9-rack"></div><div class="p9-tip" role="status" aria-live="polite"></div><div class="p9-pow" title="Spēks: velc un atlaid"><u></u><span>Spēks</span></div><button type="button" class="p9-hint" data-x="hint" title="Parāda labāko sitienu">' + svg('hint') + '<span>Padoms</span></button></div></div><div class="p9-toast" role="status"></div>';
    (o.mount || document.body).appendChild(box);
    var $ = function (s) { return box.querySelector(s); }, view = $('.p9-view'), tc = $('.p9-t'), dc = $('.p9-d'), g = dc.getContext('2d'), lens = $('.p9-lens'), lg = lens.getContext('2d'), panel = $('.p9-panel'), spinEl = $('.p9-spin'), powEl = $('.p9-pow'), tipEl = $('.p9-tip'), rackEl = $('.p9-rack'), toastEl = $('.p9-toast'), hintBtn = $('.p9-hint');
    var closed = false, raf = 0, last = 0, cw = 0, ch = 0, Q = 1, S = 300, ox = 0, oy = 0, side = false, cueIm = null, SH, GL, slow = 0, seen = 0, quality = 1, lensPx = 110;
    var who = '', who2 = '', game = null, w = null, state = 'idle', acc = 0, speed = 1, fin = null, shot = null, pre = null, replaying = false;
    var aim = { a: 0, p: 0, sx: 0, sy: 0 }, ptr = null, hand = false, handKitchen = false, drag = null, pv = null, freeze = null, hintShot = null, thinking = null, cpuT = 0, cpuFrom = 0, cueBack = 0, fx = [], texts = [], falling = [], ring = 0, timers = [];
    var later = function (f, ms) { var t = setTimeout(function () { if (!closed) f(); }, ms); timers.push(t); return t; };
    var X = function (v) { return ox + v * S; }, Y = function (v) { return oy + v * S; };

    var soon = function (f, ms) { var of = game; later(function () { if (game === of) f(); }, ms); };   // dropped when another game has begun meanwhile

    // ── sound: made here from noise and tones, nothing to load ──
    var ac = null, out = null, noise = null, muted = !!store(MUTE), lastSnd = 0;
    function audio() {
      if (muted || closed) return null;
      if (!ac) { try { ac = new AudioContext({ latencyHint: 'interactive' }); } catch (_e) { return null; } out = ac.createGain(); out.gain.value = 0.55; var cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate); var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (ac.state === 'suspended') ac.resume(); return ac;
    }
    function hiss(f, q, vol, len, type) { var a = audio(); if (!a) return; var s = a.createBufferSource(), b = a.createBiquadFilter(), v = a.createGain(), t = a.currentTime; s.buffer = noise; b.type = type || 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(b); b.connect(v); v.connect(out); s.start(t, Math.random() * 0.2); s.stop(t + len); }
    function tone(f, vol, len, at, type, to) { var a = audio(); if (!a) return; var s = a.createOscillator(), v = a.createGain(), t = a.currentTime + (at || 0); s.type = type || 'sine'; s.frequency.setValueAtTime(f, t); if (to) s.frequency.exponentialRampToValueAtTime(to, t + len); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + 0.004); v.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(v); v.connect(out); s.start(t); s.stop(t + len + 0.02); }
    function snd(k, v) {
      if (k === 'hit') { var n = performance.now(); if (n - lastSnd < 9) return; lastSnd = n; v = Math.min(1, v / 4); tone(2300 + v * 700, 0.1 + 0.5 * v, 0.035, 0, 'triangle'); hiss(4200, 1.4, 0.12 + 0.75 * v, 0.03); }
      else if (k === 'rail') { v = Math.min(1, v / 4); tone(130, 0.5 * v + 0.05, 0.11, 0, 'sine', 70); hiss(420, 0.8, 0.45 * v, 0.07); }
      else if (k === 'cue') { tone(620, 0.12 + 0.3 * v, 0.05, 0, 'triangle', 300); hiss(1700, 1, 0.25 + 0.5 * v, 0.035); }
      else if (k === 'pot') { hiss(240, 0.8, 0.7, 0.16, 'lowpass'); tone(155, 0.5, 0.2, 0.03, 'sine', 78); tone(112, 0.35, 0.18, 0.15, 'sine', 70); }
      else if (k === 'good') { tone(660, 0.1, 0.16, 0.05); tone(990, 0.1, 0.22, 0.12); }
      else if (k === 'bad') { tone(240, 0.16, 0.2, 0, 'triangle', 170); tone(170, 0.16, 0.3, 0.14, 'triangle', 110); }
      else if (k === 'win') [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.17, 0.5, i * 0.09, 'triangle'); });
    }

    // ── words ──
    var toastT = 0;
    function toast(s, bad, ms) { toastEl.textContent = s; toastEl.classList.toggle('is-bad', !!bad); toastEl.classList.add('on'); clearTimeout(toastT); toastT = later(function () { toastEl.classList.remove('on'); }, ms || 1900); }
    function tip() {
      var t = '', touch = ptr && ptr.touch, tips = store(TIPS) || 0;
      if (state === 'aim') {
        var l = low(w.b);
        if (drag && drag.k === 'pull') t = aim.p > 0.03 ? 'Atlaid, lai sistu' : 'Velc atpakaļ, prom no mērķa';
        else if (hand && !tips) t = 'Balto vari pārvilkt, kur gribi';
        else if (pv && pv.hit && pv.hit !== l) t = 'Vispirms jātrāpa ' + l;
        else if (tips < 3) t = touch ? 'Velc pa galdu, lai mērķētu. Sit ar spēka joslu' : 'Mērķē ar peli. Nospied, velc atpakaļ un atlaid';
        else t = hand ? 'Balto vari pārvilkt. Mērķē uz ' + l : 'Mērķē uz ' + l + (l !== 9 ? ', tad 9 beigās' : ', un galds ir tavs');
      } else if (state === 'cpu') t = CPU[game.lv].name + ' domā'; else if (state === 'roll' && !replaying) t = speed > 1 ? '' : 'Klikšķis paātrina';
      if (tipEl.textContent !== t) tipEl.textContent = t;
    }
    function player(i) { return i ? game.p2 : game.p1; }
    function paintBar() {
      var bar = $('.p9-bar'); if (!game) { bar.innerHTML = ''; return; }
      var one = function (i) { var n = player(i); return '<div class="p9-pl' + (game.turn === i && !game.over ? ' is-on' : '') + '" data-i="' + i + '"><i>' + pic(n) + '</i><div><span title="' + esc(n) + '">' + esc(short(n)) + '</span><b>' + num(game.s[i].pts) + '</b></div></div>'; };
      var lead = game.mode === 'daily' && board && board.today && board.today[0];
      bar.innerHTML = one(0) + (game.p2 ? one(1) : lead ? '<div class="p9-pl" title="Šodienas līderis: ' + esc(lead.name) + '"><i>' + pic(lead.name) + '</i><div><span>👑 ' + esc(short(lead.name)) + '</span><b>' + num(lead.score) + '</b></div></div>' : '') + btn('menu', 'menu', 'Izvēlne');
    }
    function paintRack() {
      if (!rackEl.firstChild) for (var i = 1; i < 10; i++) { var c = document.createElement('canvas'); paintBall(c, i, [1, 0, 0, 0, 1, 0, 0, 0, 1], 56); rackEl.appendChild(c); }
      var l = low(w.b); for (var k = 0; k < 9; k++) { var on = w.b.some(function (b) { return b.id === k + 1 && b.on; }); rackEl.children[k].className = !on ? 'is-out' : k + 1 === l ? 'is-next' : ''; }
    }
    function cover(html, cls) {
      uncover(); var el = document.createElement('div'); el.className = 'p9-over'; el.innerHTML = '<div class="p9-card ' + (cls || '') + '" tabindex="-1">' + html + '</div>'; box.appendChild(el); box.classList.add('is-cover');
      el.firstChild.focus({ preventScroll: true }); return el;
    }
    function uncover() { var e = $('.p9-over'); if (e) e.remove(); box.classList.remove('is-cover'); document.removeEventListener('minka:personal-emoji', redoor); }

    // ── the size: the table as large as it goes, its panel beside it or under it ──
    function layout() {
      cw = box.offsetWidth; ch = box.offsetHeight; if (!cw || !ch) return;
      var small = cw <= 520, top = small ? 48 : 54, OW = L + 0.27, OH = W + 0.27, pw = small ? 108 : cw > 1100 ? 168 : 128, ph = small ? 118 : 138;
      var sA = Math.min((cw - pw - 6) / OW, (ch - top - 4) / OH), sB = Math.min((cw - 10) / OW, (ch - top - ph) / OH); side = sA > sB; S = side ? sA : sB;
      var tw = OW * S, th = OH * S;
      if (side) { ox = (cw - pw - tw) / 2 + 0.135 * S + 2; oy = top + (ch - top - th) / 2 + 0.135 * S; } else { ox = (cw - tw) / 2 + 0.135 * S; oy = top + Math.min(26, (ch - top - ph - th) / 3) + 0.135 * S; }
      box.classList.toggle('is-side', side);
      var pt = side ? top : oy + (W + 0.135) * S, pH = ch - pt - 4, pW = side ? pw : cw;
      Object.assign(panel.style, side ? { left: cw - pw + 'px', top: top + 'px', width: pw + 'px', height: pH + 'px' } : { left: 0, top: pt + 'px', width: cw + 'px', height: pH + 'px' });
      lensPx = Math.round(side ? Math.min(pw - 14, pH * 0.27, 150) : Math.min(pH - 14, cw * 0.27, 210));
      var sp = Math.round(side ? Math.min(pw * 0.62, pH * 0.19, 92) : Math.min(pH * 0.62, cw * 0.18, 116)), cW = side ? pw - 14 : Math.min(330, cw - lensPx - sp - (small ? 36 : 60));
      box.style.setProperty('--l', lensPx + 'px'); box.style.setProperty('--s', sp + 'px'); box.style.setProperty('--c', cW + 'px'); box.style.setProperty('--b', (side ? 20 : Math.max(13, Math.min(26, (cW - 26) / 9 - 1))) + 'px'); box.style.setProperty('--ty', oy + W * S * 0.13 + 'px');
      canvases();
    }
    function canvases() {
      if (!cw) return;
      // the screen's own pixels (the calendar's zoom counted in), within what an old graphics chip draws with ease
      var q = Math.min(2, (seen || (window.devicePixelRatio || 1))), cap = LITE ? 1.1e6 : 2.6e6; if (cw * ch * q * q > cap) q = Math.sqrt(cap / cw / ch); Q = q * quality;
      tc.width = Math.round(cw * q); tc.height = Math.round(ch * q); dc.width = Math.round(cw * Q); dc.height = Math.round(ch * Q);
      var t = tc.getContext('2d'); t.setTransform(q, 0, 0, q, 0, 0); paintTable(t, cw, ch, ox, oy, S, CLOTH[new Date().getDay()]);
      lens.width = lens.height = Math.round(lensPx * Math.min(2, q)); cueIm = cueArt(S * Math.min(1.5, Q));
      if (!SH) { SH = blob(64, [[0, 'rgba(0,0,0,.62)'], [0.55, 'rgba(0,0,0,.36)'], [1, 'rgba(0,0,0,0)']]); GL = blob(48, [[0, 'rgba(255,255,255,1)'], [0.42, 'rgba(255,254,246,.95)'], [0.62, 'rgba(255,250,235,.3)'], [1, 'rgba(255,250,235,0)']]); }
      if (w) w.b.forEach(function (b) { b.D = 0; b.LD = 0; });
      dirty();
    }

    // ── drawing ──
    function drawBall(q, b, x, y, r, px, big) {   // r in the canvas' own units, px: real pixels per unit
      var D = Math.max(14, Math.min(108, Math.round(r * 2 * px * (r * px < 14 ? 2 : 1.25)))), key = big ? 'L' : '';
      if (b[key + 'D'] !== D || b[key + 'V'] !== b.V) { if (!b[key + 'c']) b[key + 'c'] = document.createElement('canvas'); paintBall(b[key + 'c'], b.id, b.M, D); b[key + 'D'] = D; b[key + 'V'] = b.V; }
      q.drawImage(b[key + 'c'], x - r, y - r, r * 2, r * 2);
      // the three lamps over the table, each mirrored where this ball would show it
      for (var i = 0; i < 3; i++) { var lx = L * (0.2 + 0.3 * i) - b.x, ly = W / 2 - 0.12 - b.y, d = Math.hypot(lx, ly, 0.75), nz = 0.75 / d + 1, n = Math.hypot(lx / d, ly / d, nz), e = r * (i === 1 ? 0.5 : 0.36); q.globalAlpha = (q === g && b.fade != null ? b.fade : 1) * (i === 1 ? 0.95 : 0.6); q.drawImage(GL, x + lx / d / n * r - e / 2, y + ly / d / n * r - e / 2, e, e); }
      q.globalAlpha = 1;
    }
    function shadow(q, b, x, y, r) { var dx = (b.x - L / 2) * 0.32 * r, dy = (b.y - W / 2 + 0.25) * 0.6 * r; q.globalAlpha = 0.75; q.drawImage(SH, x - r * 1.35 + dx, y - r * 1.35 + dy, r * 2.7, r * 2.7); q.globalAlpha = 0.6; q.drawImage(SH, x - r * 1.12 + dx * 0.25, y - r * 1.12 + dy * 0.25 + r * 0.1, r * 2.24, r * 2.24); q.globalAlpha = 1; }
    function line(q, a, wd, col, dash) { q.beginPath(); a.forEach(function (p, i) { q[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); q.lineWidth = wd; q.strokeStyle = col; q.setLineDash(dash || []); q.stroke(); q.setLineDash([]); }
    function reach(x, y, d, len) { for (var i = 0; i < 2; i++) { var p = i ? y : x, v = d[i], m = i ? W : L; if (v > 0) len = Math.min(len, (m - p) / v); else if (v < 0) len = Math.min(len, -p / v); } return Math.max(0, len); }   // no line leaves the cloth
    function guideLen() { return game.mode === 'cpu' ? CPU[game.lv].guide : 0.5; }
    function preview() {   // the real shot, run to the first meeting: what the line shows is what will happen
      var c = w.b[0], p = aim.p > 0.03 ? aim.p : 0.42, v = world(w.b.filter(function (b) { return b.on; })), k = v.b[0], path = [[c.x, c.y]], r0 = 0, n = 0;
      strike(v, aim.a, p, aim.sx, aim.sy);
      while (n++ < 4000 && !v.first && k.on && k.mv && k.rails < 3) { var x = k.x, y = k.y; step(v); if (k.rails !== r0) { r0 = k.rails; path.push([x, y]); } }
      pv = { path: path, hit: v.first, end: null, bad: false };
      if (v.first) {
        var m = v.meet, tv = Math.hypot(m[2], m[3]) || 1, cv = Math.hypot(m[4], m[5]);
        pv.end = [m[0], m[1]]; pv.t = w.b.filter(function (b) { return b.id === v.first; })[0]; pv.dir = [m[2] / tv, m[3] / tv]; pv.share = tv / (tv + cv); pv.cdir = cv > 0.02 ? [m[4] / cv, m[5] / cv] : [0, 0]; pv.bad = v.first !== low(w.b);
      } else pv.end = [k.x, k.y];
      path.push(pv.end); tip();
    }
    function drawAim(q) {
      if (!pv) preview();
      var col = pv.bad ? 'rgba(255,92,92,.95)' : 'rgba(255,255,255,.88)', r = R * S, e = [X(pv.end[0]), Y(pv.end[1])], gl = guideLen();
      line(q, pv.path.map(function (p) { return [X(p[0]), Y(p[1])]; }), Math.max(1.2, S * 0.0034), col);
      q.beginPath(); q.arc(e[0], e[1], r, 0, 7); q.lineWidth = Math.max(1.2, S * 0.0036); q.strokeStyle = col; q.stroke();
      if (pv.bad) { var z = r * 0.5; line(q, [[e[0] - z, e[1] - z], [e[0] + z, e[1] + z]], 2, col); line(q, [[e[0] + z, e[1] - z], [e[0] - z, e[1] + z]], 2, col); }
      else if (pv.hit) {
        var tx = X(pv.t.x), ty = Y(pv.t.y), len = reach(pv.t.x + pv.dir[0] * R, pv.t.y + pv.dir[1] * R, pv.dir, (0.16 + 0.75 * gl) * (0.35 + 0.65 * pv.share)) * S;
        line(q, [[tx + pv.dir[0] * r, ty + pv.dir[1] * r], [tx + pv.dir[0] * (r + len), ty + pv.dir[1] * (r + len)]], Math.max(1.6, S * 0.005), '#FFD873');
        line(q, [[e[0] + pv.cdir[0] * r, e[1] + pv.cdir[1] * r], [e[0] + pv.cdir[0] * (r + S * 0.13), e[1] + pv.cdir[1] * (r + S * 0.13)]], Math.max(1, S * 0.003), 'rgba(255,255,255,.55)');
      }
      if (hintShot) { var c = w.b[0]; line(q, [[X(c.x), Y(c.y)], [X(c.x) + Math.cos(hintShot.a) * S * 0.5, Y(c.y) + Math.sin(hintShot.a) * S * 0.5]], Math.max(2, S * 0.006), '#EDBE55', [S * 0.02, S * 0.016]); }
    }
    function drawLens() {
      var q = lg, k = lens.width / lensPx, n = lensPx, z = n * 0.21 / R, mid = pv && pv.hit ? [(pv.end[0] + pv.t.x) / 2, (pv.end[1] + pv.t.y) / 2] : pv ? pv.end : [L / 2, W / 2], cl = CLOTH[new Date().getDay()], r = R * z;
      var lx = function (v) { return n / 2 + (v - mid[0]) * z; }, ly = function (v) { return n / 2 + (v - mid[1]) * z; };
      q.setTransform(k, 0, 0, k, 0, 0); q.save(); q.beginPath(); q.arc(n / 2, n / 2, n / 2, 0, 7); q.clip();
      q.drawImage(tc, X(mid[0] - n / 2 / z) * tc.width / cw, Y(mid[1] - n / 2 / z) * tc.width / cw, n / z * S * tc.width / cw, n / z * S * tc.width / cw, 0, 0, n, n);
      if (pv) {
        w.b.forEach(function (b) { if (!b.on || !b.id) return; var x = lx(b.x), y = ly(b.y); if (x < -r || y < -r || x > n + r || y > n + r) return; shadow(q, b, x, y, r); drawBall(q, b, x, y, r, k, true); });
        var col = pv.bad ? '#FF5C5C' : '#fff', p = pv.path[pv.path.length - 2];
        line(q, [[lx(p[0]), ly(p[1])], [lx(pv.end[0]), ly(pv.end[1])]], 1.5, col); q.beginPath(); q.arc(lx(pv.end[0]), ly(pv.end[1]), r, 0, 7); q.fillStyle = 'rgba(255,255,255,.2)'; q.fill(); q.lineWidth = 1.8; q.strokeStyle = col; q.stroke();
        if (pv.hit && !pv.bad) line(q, [[lx(pv.t.x), ly(pv.t.y)], [lx(pv.t.x + pv.dir[0]), ly(pv.t.y + pv.dir[1])]], 2.5, '#FFD873');
      } else { q.fillStyle = cl[1] + '88'; q.fillRect(0, 0, n, n); }
      q.restore();
    }
    function drawCue(q, back) {
      var c = w.b[0]; if (!c.on) return; var k = 1 / Math.min(1.5, Q), x = X(c.x), y = Y(c.y), gap = R * S * 1.12 + back * S;
      q.save(); q.translate(x, y); q.rotate(aim.a);
      q.save(); q.rotate(-aim.a); q.translate(S * 0.008, S * 0.018); q.rotate(aim.a); q.globalAlpha = 0.28; q.fillStyle = '#000'; q.beginPath(); q.moveTo(-gap, -1); q.lineTo(-gap - cueIm.w * k, -cueIm.h * k * 0.42); q.lineTo(-gap - cueIm.w * k, cueIm.h * k * 0.42); q.lineTo(-gap, 1); q.fill(); q.restore();
      q.drawImage(cueIm.c, -gap - cueIm.w * k, -cueIm.h * k / 2 + aim.sx * R * S * 0.8, cueIm.w * k, cueIm.h * k); q.restore();
    }
    function render() {
      g.setTransform(Q, 0, 0, Q, 0, 0); g.clearRect(0, 0, cw, ch); if (!w) return;
      var r = R * S, i;
      if (ring > 0 && state === 'aim') { var l = low(w.b), t = w.b.filter(function (b) { return b.id === l; })[0]; if (t && t.on) { g.beginPath(); g.arc(X(t.x), Y(t.y), r * (1.35 + 0.5 * Math.abs(Math.sin(ring * 5))), 0, 7); g.lineWidth = Math.max(1.5, S * 0.006); g.strokeStyle = 'rgba(237,190,85,.9)'; g.stroke(); } }
      else if (state === 'aim') { var lo = low(w.b); w.b.forEach(function (b) { if (b.on && b.id === lo) { g.beginPath(); g.arc(X(b.x), Y(b.y), r * 1.35, 0, 7); g.lineWidth = Math.max(1.2, S * 0.0045); g.strokeStyle = 'rgba(237,190,85,.75)'; g.stroke(); } }); }
      w.b.forEach(function (b) { if (b.on) shadow(g, b, X(b.x), Y(b.y), r); });
      if (state === 'aim' && !(drag && drag.k === 'hand')) drawAim(g);
      falling.forEach(function (f) { var u = f.t / 0.34, p = POCKETS[f.k], e = Math.min(1, u * 1.4), x = f.x + (p[0] - f.x) * e, y = f.y + (p[1] - f.y) * e; f.b.fade = Math.max(0, 1 - Math.max(0, u - 0.35) / 0.65); g.globalAlpha = f.b.fade; drawFall(f.b, X(x), Y(y), r * (1 - 0.3 * u)); });
      w.b.forEach(function (b) {
        if (!b.on) return;
        if (b.trail && !LITE) for (i = 0; i < b.trail.length; i++) { g.globalAlpha = 0.05 + 0.045 * i; g.drawImage(b.c || GL, X(b.trail[i][0]) - r, Y(b.trail[i][1]) - r, r * 2, r * 2); }
        g.globalAlpha = 1; drawBall(g, b, X(b.x), Y(b.y), r, Q);
      });
      if (hand && state === 'aim') { var c = w.b[0]; g.setLineDash([4, 4]); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(X(c.x), Y(c.y), r * 1.6, 0, 7); g.stroke(); g.setLineDash([]); }
      if ((state === 'aim' && !(drag && drag.k === 'hand')) || state === 'cpu' || state === 'swing') drawCue(g, state === 'aim' ? 0.012 + aim.p * 0.24 : cueBack);
      for (i = 0; i < fx.length; i++) {
        var f = fx[i], v = 1 - f.t / f.m; g.globalAlpha = Math.max(0, v) * (f.o || 1);
        if (f.k === 'ring') { g.beginPath(); g.arc(f.x, f.y, f.s * (0.3 + 1.2 * (1 - v)), 0, 7); g.lineWidth = Math.max(1, f.s * 0.12 * v); g.strokeStyle = f.c; g.stroke(); }
        else if (f.k === 'puff') { var s = f.s * (1 + 2 * (1 - v)); g.drawImage(GL, f.x - s, f.y - s, s * 2, s * 2); }
        else { g.save(); g.translate(f.x, f.y); g.rotate(f.r); g.fillStyle = f.c; g.fillRect(-f.s / 2, -f.s / 4 * Math.abs(Math.cos(f.r * 2)), f.s, f.s / 2 * Math.abs(Math.cos(f.r * 2)) + 0.5); g.restore(); }
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      texts.forEach(function (t) { var u = t.t / 1.3; g.globalAlpha = u < 0.7 ? 1 : (1 - u) / 0.3; g.font = '800 ' + Math.max(13, S * 0.052) + 'px Inter, system-ui, sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.65)'; g.strokeText(t.s, t.x, t.y - u * S * 0.09); g.fillStyle = '#FFD873'; g.fillText(t.s, t.x, t.y - u * S * 0.09); });
      g.globalAlpha = 1;
      if (state === 'aim') drawLens();
    }
    function drawFall(b, x, y, r) { var D = Math.max(14, Math.round(r * 2 * Q)); if (!b.c) b.c = document.createElement('canvas'); paintBall(b.c, b.id, b.M, D); g.drawImage(b.c, x - r, y - r, r * 2, r * 2); }

    // ── the one loop: asked for by kick(), it ends by itself when nothing moves ──
    var need = false;
    function kick() { if (!raf && !closed) { last = 0; raf = requestAnimationFrame(frame); } }
    function dirty() { need = true; kick(); }
    function frame(t) {
      raf = 0; var ms = last ? t - last : 16; last = t; var dt = Math.min(0.05, ms / 1000), going = false;
      if (state === 'roll') {
        going = true; var sp = speed, nine = fin && fin.nine; if (nine != null && !CALM) { var d = nine - w.t; if (d < 0.55 && d > -0.06) { sp = 0.3; if (!fin.zoom) { fin.zoom = true; zoom(fin.k); } } }
        acc += dt * sp; var moving = true, B = w.b, old = B.map(function (b) { return [b.x, b.y]; });
        while (acc >= DT && moving) { acc -= DT; moving = step(w); }
        B.forEach(function (b, i) {
          if (!b.on) return; if (turn(b.M, b.wx, b.wy, b.wz, dt * sp)) b.V++;
          var v = Math.hypot(b.vx, b.vy); if (v > 2.2) { (b.trail = b.trail || []).push(old[i]); if (b.trail.length > 4) b.trail.shift(); } else b.trail = null;
        });
        if (!moving) settle();
        // an old computer: when frames come late for long, fewer pixels
        if (ms > 27 && ms < 200) { if (++slow > 45 && quality > 0.5) { quality *= 0.75; slow = 0; canvases(); } } else if (slow) slow--;
      } else if (state === 'swing') {
        going = true; cpuT += dt; var u = cpuT / 0.11; cueBack = Math.max(-0.004, shot.back * (1 - u * u)); if (u >= 1) launch();
      } else if (state === 'cpu') { going = true; cpuFrame(dt); }
      if (ring > 0) { ring -= dt; going = true; }
      falling = falling.filter(function (f) { f.t += dt; return f.t < 0.34; }); texts = texts.filter(function (f) { f.t += dt; return f.t < 1.3; });
      fx = fx.filter(function (f) { f.t += dt; if (f.vx != null) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.g || 0) * dt; f.r += (f.vr || 0) * dt; } return f.t < f.m; });
      if (thinking && state === 'aim') { going = true; pump(function (s) { hintShot = s; freeze = ptr && { x: ptr.x, y: ptr.y }; aim.a = s.a; aim.sy = s.sy || 0; aim.sx = 0; powEl.style.setProperty('--h', s.p); powEl.classList.add('has-h'); paintSpin(); pv = null; toast('Tēmē šādi, spēks ' + Math.round(s.p * 100) + ' %', false, 2600); }); }
      need = false; render();
      if (going || need || falling.length || texts.length || fx.length) { if (!raf) raf = requestAnimationFrame(frame); } else last = 0;
    }
    function pump(done) { var t0 = performance.now(), r; do { r = thinking.next(); } while (!r.done && performance.now() - t0 < 6); if (r.done) { thinking = null; done(r.value); } }
    function zoom(k) { if (k == null) { view.style.transition = 'transform .5s ease'; view.style.transform = ''; return; } var p = POCKETS[k], z = 1.55, x = X(Math.max(0.2, Math.min(L - 0.2, p[0]))), y = Y(Math.max(0.15, Math.min(W - 0.15, p[1]))); view.style.transition = 'transform .45s cubic-bezier(.3,0,.2,1)'; view.style.transform = 'translate(' + (x - x * z) + 'px,' + (y - y * z) + 'px) scale(' + z + ')'; }
    function ringFx(x, y, s, c) { fx.push({ k: 'ring', x: x, y: y, s: s, c: c, t: 0, m: 0.5 }); }
    function party() { if (CALM) return; var n = LITE ? 40 : 110, C = ['#EDBE55', '#E5484D', '#39B58A', '#4B8BF4', '#F6F1E6', '#B45CE0']; for (var i = 0; i < n; i++) { var l = i % 2; fx.push({ x: l ? 0 : cw, y: ch * 0.75, vx: (l ? 1 : -1) * (120 + Math.random() * cw * 0.75), vy: -ch * (0.5 + Math.random() * 0.95), g: ch * 1.5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 16, s: 6 + Math.random() * 7, c: C[i % 6], t: 0, m: 1.7 + Math.random() }); } kick(); }
    function heard(k, v, x, y, b, j) {
      snd(k, v);
      if (k === 'hit' && v > 3.2 && !LITE) { ringFx(X(x), Y(y), R * S * 2, 'rgba(255,244,214,.9)'); }
      else if (k === 'rail' && v > 1.6 && !LITE) fx.push({ k: 'puff', x: X(x), y: Y(y), s: R * S * 0.5, o: 0.25, t: 0, m: 0.35 });
      else if (k === 'pot') { falling.push({ b: b, k: j, x: x, y: y, t: 0 }); ringFx(X(POCKETS[j][0]), Y(POCKETS[j][1]), S * 0.09, b.id ? '#EDBE55' : '#E5484D'); }
    }

    // ── the game ──
    function fresh() { return { pts: 0, run: 0, best: 0, miss: 0, foul: 0, hint: 0, pots: 0 }; }
    function put(list) { w = world(list); w.b.forEach(function (b) { b.M = axes(b.id); b.V = 1; }); w.ev = heard; falling = []; }
    function begin(mode, lv) {
      var day = rigaDay();
      game = { v: 1, id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10), mode: mode, lv: lv || 0, day: day, p1: who, p2: mode === 'cpu' ? CPU[lv].name : mode === 'duo' ? who2 : '', turn: 0, s: [fresh(), fresh()], brk: true, over: false };
      put(rack(mode === 'daily' ? seedOf('RG9 ' + day) : (Math.random() * 1e9) | 0)); hand = handKitchen = true; aim = { a: 0, p: 0, sx: 0, sy: 0 };
      uncover(); zoom(null); paintBar(); paintRack(); go(); if (mode === 'daily') { loadBoard().then(function () { if (!closed && game && !game.over) paintBar(); }); toast('Dienas galds: visiem vienāds', false, 2200); } else toast('Sasit piramīdu!');
    }
    function resume(sv) {
      game = sv.g; put(sv.b); hand = sv.hand; handKitchen = sv.kit; who2 = game.mode === 'duo' ? game.p2 : who2; aim = { a: 0, p: 0, sx: 0, sy: 0 }; uncover(); paintBar(); paintRack(); go(); if (sv.sent) { thinking = null; cueBack = sv.sent.back; fire(sv.sent); }
    }
    function keep(sent) { store(GAME + who, game && !game.over ? { g: game, b: sent ? pre : after(w), hand: hand, kit: handKitchen, sent: sent } : null); }   // sent: a shot on its way; closing the game does not take it back
    function go() {   // a turn begins
      hintShot = null; powEl.classList.remove('has-h'); drag = null; aim.p = 0; aim.sx = aim.sy = 0; paintSpin(); pv = null; freeze = null; thinking = null; powEl.style.setProperty('--p', 0); keep();
      var c = w.b[0], t = w.b.filter(function (b) { return b.id === low(w.b); })[0]; aim.a = Math.atan2(t.y - c.y, t.x - c.x);
      if (game.mode === 'cpu' && game.turn === 1) { state = 'cpu'; cpuT = 0; shot = null; cueBack = 0.03; cpuFrom = aim.a; thinking = game.brk ? null : think(after(w), game.lv, hand); if (game.brk) { c.x = L / 4; c.y = W / 2 + (Math.random() - 0.5) * 0.4; aim.a = cpuFrom = Math.atan2(t.y - c.y, t.x - c.x); shot = { a: aim.a, p: 0.95, sy: 0 }; } }
      else { state = 'aim'; ring = CALM ? 0 : 1.3; }
      hintBtn.disabled = state !== 'aim' || game.brk; cursor(); tip(); dirty();
    }
    function cpuFrame(dt) {
      if (box.classList.contains('is-cover')) return;
      cpuT += dt;
      if (thinking) { pump(function (s) { shot = s; if (s.at) { w.b[0].x = s.at[0]; w.b[0].y = s.at[1]; } hand = false; var o = CPU[game.lv]; shot.a += gauss() * o.aim; shot.p = Math.max(0.05, Math.min(1, s.p * (1 + gauss() * o.pw))); cpuT = Math.min(cpuT, 0.5); }); return; }
      var u = Math.max(0, Math.min(1, (cpuT - 0.5) / 0.55)), e = u * u * (3 - 2 * u), d = Math.atan2(Math.sin(shot.a - cpuFrom), Math.cos(shot.a - cpuFrom)); aim.a = cpuFrom + d * e; cueBack = 0.02 + (cpuT > 1.05 ? Math.min(1, (cpuT - 1.05) / 0.35) * (0.04 + shot.p * 0.22) : 0);
      if (cpuT > 1.5) fire(shot);
    }
    function fire(s) {
      hand = handKitchen = false; pre = after(w); shot = { a: s.a, p: s.p, sx: s.sx || 0, sy: s.sy || 0, back: state === 'aim' ? 0.012 + s.p * 0.24 : cueBack }; aim.a = s.a; aim.sx = shot.sx; aim.sy = shot.sy; hintBtn.disabled = true;
      state = 'swing'; cpuT = 0; speed = 1; toastEl.classList.remove('on'); cursor(); tip(); kick();
    }
    function launch() {
      // the shot is known before it is seen (the same steps, run ahead): the last ball's fall can be slowed and shown close
      var ahead = run(pre, shot), J = judge(pre, ahead, game.brk), n = J.win && ahead.pots.filter(function (p) { return p.id === 9; })[0]; fin = n ? { nine: n.t, k: n.k } : {}; if (!replaying) keep(shot);
      w.b = w.b.filter(function (b) { return b.on; }); w.t = 0; w.first = 0; w.rail = false; w.pots = []; w.hits = 0; w.b.forEach(function (b) { b.vx = b.vy = b.wx = b.wy = b.wz = b.rails = 0; b.mv = false; b.sx = b.x; b.sy = b.y; b.trail = null; });
      var c = w.b[0]; strike(w, shot.a, shot.p, shot.sx, shot.sy); acc = 0; state = 'roll'; snd('cue', shot.p);
      if (!LITE) fx.push({ k: 'puff', x: X(c.x) - Math.cos(shot.a) * R * S, y: Y(c.y) - Math.sin(shot.a) * R * S, s: R * S * 0.6, o: 0.4, t: 0, m: 0.4 });
      if (shot.p > 0.8 && game.brk && !CALM) later(function () { box.animate([{ translate: '0 0' }, { translate: '3px -2px' }, { translate: '-3px 2px' }, { translate: '2px 1px' }, { translate: '0 0' }], { duration: 220 }); }, 130);
      tip();
    }
    var FOUL = { white: 'Baltā iekrita', none: 'Neviena bumba netika trāpīta', wrong: 'Vispirms bija jātrāpa ', rail: 'Pēc trāpījuma neviena bumba neskāra malu' };
    function say(k, s, n) { var p = POCKETS[k]; texts.push({ x: Math.max(60, Math.min(cw - 60, X(p[0]))), y: Math.max(70, Y(p[1]) - n * 18), s: s, t: 0 }); }
    function settle() {
      if (replaying) { replaying = false; state = 'over'; zoom(null); ending(); return; }
      var J = judge(pre, w, game.brk), me = game.s[game.turn], brk = game.brk, solo = game.mode === 'daily'; game.brk = false; state = 'idle';
      if (J.foul) {
        me.foul++; me.run = 0; if (!brk) me.miss++; me.pts = Math.max(0, me.pts - 50); snd('bad'); toast(FOUL[J.foul] + (J.foul === 'wrong' ? J.want : '') + (solo ? '. −50' : '. Baltā pretiniekam'), true, 2700);
        if (J.nine) spot(9);
        if (!solo) game.turn = game.turn ? 0 : 1; hand = true; handKitchen = false;
      } else if (J.pots.length) {
        J.pots.forEach(function (p, i) {
          me.run++; me.pots++; me.best = Math.max(me.best, me.run); var v = 100 + 50 * Math.min(8, me.run - 1), why = '';
          if (!brk && p.id !== J.first) { v += 100; why = ' kombinācija'; } else if (!brk && p.rails) { v += 100; why = ' no malas'; } else if (!brk && p.far > 1.1) { v += 50; why = ' tāls'; }
          if (p.id === 9) v += 300; me.pts += v; say(p.k, '+' + v + why, i);
        });
        snd('good'); if (me.run >= 3 && !J.win) toast('Sērija ×' + me.run + (me.run > 5 ? ' 🔥🔥' : ' 🔥'), false, 1300);
      } else { me.run = 0; if (!brk) me.miss++; if (!solo) game.turn = game.turn ? 0 : 1; }
      if (!w.b.some(function (b) { return b.id === 0 && b.on; })) { var f = freeNear(after(w), L / 4, W / 2, 0), b0 = ball(0, f[0], f[1]); b0.M = axes(0); b0.V = 1; w.b = [b0].concat(w.b.filter(function (b) { return b.id && b.on; })); }
      else w.b = w.b.filter(function (b) { return b.on; });
      paintRack(); paintBar();
      if (J.win) { finish(); return; }
      if (!J.foul && !J.pots.length && !solo && !brk) toast(game.turn && game.mode === 'cpu' ? CPU[game.lv].name + ' sit' : short(player(game.turn)) + ' sit', false, 1200);
      soon(go, J.foul ? 500 : 120); kick();
    }
    function spot(id) { var f = freeNear(after(w), L * 0.735, W / 2, id), b = ball(id, f[0], f[1]); b.M = axes(id); b.V = 1; w.b.push(b); w.b.sort(function (a, c) { return a.id - c.id; }); }
    function finish() {
      var i = game.turn, me = game.s[i]; game.over = true; game.win = i; state = 'over'; game.extra = [];
      var add = function (n, v) { if (v) { me.pts += v; game.extra.push([n, v]); } };
      if (game.mode === 'daily') add('Precizitāte', Math.max(0, 800 - 100 * me.miss - 50 * me.hint)); else if (game.mode === 'cpu' && !i) add('Uzvara pret ' + CPU[game.lv].name.replace(/s$/, 'u'), CPU[game.lv].win);
      if (!me.miss && !me.foul && !me.hint && me.pots === 9) add('Tīrs galds', 1000);
      keep();
      [0, 1].forEach(function (k) {   // a person's result only: the computer has no place among the colleagues
        if (k && game.mode !== 'duo') return; var s = game.s[k], n = player(k); if (game.mode === 'daily') { var b = store(BEST) || {}; if (b.day !== game.day) b = { day: game.day, by: {} }; game.record = s.pts > (b.by[n] || 0) && !!b.by[n]; b.by[n] = Math.max(b.by[n] || 0, s.pts); store(BEST, b); }
        if (window.MinkaRecords && s.pts > 0) window.MinkaRecords.enqueue('pool', { id: game.id + (k ? 'b' : 'a'), name: n, mode: game.mode, day: game.day, score: Math.round(s.pts), won: game.win === k ? 1 : 0, run: s.best });
      });
      var lost = game.mode === 'cpu' && i === 1; snd(lost ? 'bad' : 'win'); if (!lost) party(); paintBar();
      soon(function () { zoom(null); }, 500); soon(ending, lost ? 900 : 1300);
    }
    function ending() {
      var i = game.win, s = game.s[game.mode === 'cpu' ? 0 : i], lost = game.mode === 'cpu' && i === 1, n = player(i);
      var el = cover('<i>' + pic(n) + '</i><h3>' + (lost ? 'Šoreiz uzvar ' + esc(n) : game.mode === 'daily' ? (game.record ? 'Tavs jaunais dienas rekords!' : 'Galds notīrīts!') : esc(short(n)) + ' uzvar!') + '</h3><div class="p9-big">' + num(s.pts) + '</div>'
        + '<div class="p9-sum"><span>Iesistas bumbas</span><b>' + s.pots + '</b><span>Garākā sērija</span><b>' + s.best + '</b><span>Kļūdas un sodi</span><b>' + s.miss + '</b>' + (lost ? [] : game.extra).map(function (e) { return '<span>' + e[0] + '</span><b>+' + num(e[1]) + '</b>'; }).join('') + '</div>'
        + '<div class="p9-line"><button type="button" class="p9-pill is-go" data-x="again">' + svg('again') + 'Vēlreiz</button><button type="button" class="p9-pill" data-x="replay">' + svg('play') + 'Atkārtot sitienu</button>' + btn('cup', 'board', 'Rekordi') + btn('menu', 'menu', 'Izvēlne') + '</div>', 'p9-end');
      el.querySelector('[data-x="again"]').focus({ preventScroll: true });
    }
    function replay() { uncover(); replaying = true; put(pre); shot = Object.assign({}, shot); aim.a = shot.a; state = 'swing'; cpuT = 0; speed = 1; cueBack = shot.back; game.brk = false; kick(); }

    // ── who plays, what, and the records ──
    function duty() { var d = []; try { d = (window.__minkaGetDutyRosterForDate() || []).filter(function (p) { return p.role === 'rg'; }).map(function (p) { return p.name; }); } catch (_e) {} return d; }
    function redoor() { if (!closed && $('.p9-faces')) door(+$('.p9-faces').dataset.n); }
    function door(second) {
      var D = duty(), firsts = {}, day = window.MinkaMyAnimal ? window.MinkaMyAnimal() : '', kept = (store(PLAYER) || {}).name, an = animals(), anon = an.some(function (a) { return a.name === kept; }) ? kept : day; if (!second) game = null; state = 'idle';
      if (second && anon === who) anon = (an.filter(function (a) { return a.name !== who; })[0] || {}).name;
      D.forEach(function (r) { var f = nice(r).split(' ')[0]; firsts[f] = (firsts[f] || 0) + 1; });
      var faces = D.filter(function (r) { return !second || nice(r) !== who; }).map(function (r) { var n = nice(r), p = n.split(' '); return '<button type="button" class="p9-face" data-p="' + esc(n) + '" title="' + esc(n) + '"><i>' + pic(n, r) + '</i><span>' + esc(firsts[p[0]] > 1 && p[1] ? p[0] + ' ' + p[p.length - 1].charAt(0) + '.' : p[0]) + '</span></button>'; }).join('');
      var el = cover((second ? '<div class="p9-head"><h3>Kas ir pretinieks?</h3>' + btn('x', 'menu', 'Atpakaļ') + '</div>' : '<h3>Biljards 9<br><small style="font-size:14px;font-weight:600;opacity:.75">Kas spēlē?</small></h3>') + '<div class="p9-faces" data-n="' + (second ? 1 : 0) + '">' + faces + '</div><div class="p9-line">' + (anon ? '<button type="button" class="p9-pill" data-p="' + esc(anon) + '" title="' + esc(anon) + '"><i style="font-style:normal">' + pic(anon) + '</i>Anonīmi</button>' : '') + btn('find', 'find', 'Meklēt kolēģi') + (second ? '' : btn('cup', 'board', 'Rekordi') + btn('help', 'help', 'Kā spēlēt')) + '</div>');
      el.dataset.second = second ? 1 : ''; document.addEventListener('minka:personal-emoji', redoor);
    }
    function finder(second) {
      var all = [], had = {}; try { var a = window.__minkaGetAllWorkers(); all = (a.rg || []).concat(a.rd || []); } catch (_e) {}
      all = duty().concat(all).map(nice).filter(function (n) { if (!n || had[n] || (second && n === who)) return false; had[n] = 1; return true; });
      var row = function (n) { return '<button type="button" class="p9-row" data-p="' + esc(n) + '" data-n="' + esc(n.toLocaleLowerCase('lv')) + '"><i>' + pic(n) + '</i><span>' + esc(n) + '</span></button>'; };
      var el = cover('<div class="p9-head"><input class="p9-find" type="search" placeholder="Meklēt vārdu" aria-label="Meklēt vārdu" autocomplete="off">' + btn('x', second ? 'duo' : 'door', 'Atpakaļ') + '</div><div class="p9-list">' + all.map(row).join('') + animals().filter(function (a) { return a.name !== who; }).map(function (a) { return row(a.name); }).join('') + '</div>');
      el.dataset.second = second ? 1 : ''; var f = el.querySelector('input'); f.focus({ preventScroll: true });
      f.addEventListener('input', function () { var q = f.value.trim().toLocaleLowerCase('lv'); el.querySelectorAll('.p9-row').forEach(function (b) { b.hidden = !!q && b.dataset.n.indexOf(q) < 0; b.style.display = b.hidden ? 'none' : ''; }); });
    }
    function mine() { var b = store(BEST); return b && b.day === rigaDay() ? b.by : {}; }
    function menu() {
      if (!who) { door(0); return; }
      var sv = game && !game.over ? 1 : store(GAME + who), best = mine()[who]; if (sv && sv !== 1 && sv.g.mode === 'daily' && sv.g.day !== rigaDay()) sv = null;
      cover('<div class="p9-head"><button type="button" class="p9-face" data-x="door" title="Mainīt spēlētāju" style="padding:0"><i style="width:44px;height:44px">' + pic(who) + '</i></button><h3>' + esc(short(who)) + '</h3>' + btn('cup', 'board', 'Rekordi') + btn('help', 'help', 'Kā spēlēt') + (sv === 1 ? btn('x', 'back', 'Atpakaļ uz spēli') : '') + '</div>'
        + (sv ? '<button type="button" class="p9-pill is-go" data-x="' + (sv === 1 ? 'back' : 'resume') + '">' + svg('play') + 'Turpināt spēli</button>' : '')
        + '<button type="button" class="p9-mode is-gold" data-x="daily"><i>🏆</i><span><b>Dienas galds</b><small>Visiem vienāds. Kurš notīra labāk?</small></span><em>' + (best ? num(best) : '') + '</em></button>'
        + '<div class="p9-lv">' + CPU.map(function (c, i) { return '<button type="button" data-lv="' + i + '"><i>' + c.em + '</i>' + c.name + '<small>uzvara +' + c.win + '</small></button>'; }).join('') + '</div>'
        + '<button type="button" class="p9-mode" data-x="duo"><i>🤝</i><span><b>Divatā</b><small>Pie viena datora, pēc kārtas</small></span></button>');
    }
    function help() {
      cover('<div class="p9-head"><h3>Kā spēlēt</h3>' + btn('x', 'menu', 'Aizvērt') + '</div><div class="p9-help"><p><b>Mērķis:</b> iesist 9. Baltajai vienmēr vispirms jātrāpa <b>mazākajam numuram</b> uz galda, tas ir apvilkts. Iekrist drīkst jebkura.</p><p><b>Sitiens:</b> mērķē ar peli, nospied, velc atpakaļ un atlaid. Pārdomāji? Aizbīdi peli atpakaļ vai spied Esc.</p><p><b>Precīzi:</b> peles ritenis vai ← → groza pa matam. Apaļajā lupā redzi trāpījumu tuvplānā.</p><p><b>Rotācija:</b> klikšķini uz lielās baltās. Augšā tā ripo tālāk, lejā nāk atpakaļ.</p><p><b>Sods:</b> baltā iekrīt, trāpa nepareizai vai neviena bumba neskar malu. Tad balto liek, kur grib.</p><p><b>Punkti:</b> katra nākamā bumba sērijā dod vairāk. Laika limita nav.</p></div>');
    }
    var boardTab = 0;
    function records() {
      var el = cover('<div class="p9-head"><h3>Rekordi</h3>' + btn('x', game && game.over ? 'end' : 'menu', 'Atpakaļ') + '</div><div class="p9-tabs">' + ['Šodien', 'Nedēļa', 'Kopā'].map(function (t, i) { return '<button type="button" data-tab="' + i + '" aria-pressed="' + (i === boardTab) + '">' + t + '</button>'; }).join('') + '</div><div class="p9-res"><p class="p9-none">Ielādē</p></div>');
      var rev = 0, read = function () { var me = ++rev; return loadBoard().then(function () { if (me === rev && el.isConnected && !closed) list(el); }); };
      read(); if (window.MinkaWatchBoard) window.MinkaWatchBoard(el, ['pool'], read);
    }
    function list(el) {
      var b = board || {}, by = {}, sub = {}, m = mine(), k = boardTab;
      (k === 2 ? b.players || [] : k ? b.week || [] : b.today || []).forEach(function (p) { by[p.name] = k === 2 ? p.points : p.score; if (k === 2) sub[p.name] = 'uzvaras ' + p.wins + ', sērija ' + p.run; });
      if (k < 2) for (var n in m) by[n] = Math.max(by[n] || 0, m[n]);   // this computer's own, before the server has it
      if (board) { var sn = {}; (board.players || []).forEach(function (p) { sn[p.name] = p.points; }); store('minkaPoolSeenV1', sn); window.dispatchEvent(new CustomEvent('minkaPoolPlayed')); }
      var rows = Object.keys(by).map(function (n) { return { name: n, v: by[n] }; }).sort(function (x, y) { return y.v - x.v || x.name.localeCompare(y.name, 'lv'); }).slice(0, 100), res = el.querySelector('.p9-res');
      var pod = function (p) { return p ? '<div><i>' + pic(p.name) + '</i><span title="' + esc(p.name) + '">' + esc(short(p.name)) + '</span><b>' + num(p.v) + '</b></div>' : '<div style="visibility:hidden"></div>'; };
      res.innerHTML = !rows.length ? '<p class="p9-none">' + (k === 2 ? 'Vēl neviens nav spēlējis' : 'Dienas galdu vēl neviens nav notīrījis. Esi pirmais!') + '</p>' : '<div class="p9-pod">' + pod(rows[1]) + pod(rows[0]) + pod(rows[2]) + '</div><ol class="p9-board">' + rows.map(function (p, i) { return '<li' + (p.name === who ? ' class="is-me"' : '') + '><b>' + (i + 1) + '</b><i>' + pic(p.name) + '</i><span title="' + esc(p.name) + '">' + esc(p.name.replace(/^Anonīm(ā|ais) /, '')) + '</span><em>' + num(p.v) + (sub[p.name] ? '<small>' + sub[p.name] + '</small>' : '') + '</em></li>'; }).join('') + '</ol>';
      if (board && window.MinkaRecords && window.MinkaRecords.mark) window.MinkaRecords.mark(res.querySelector('ol'), 'pool' + k, rows, k === 2 ? '' : b.day || '');
    }
    function hint() { if (state !== 'aim' || thinking || game.brk) return; if (hintShot) return; game.s[game.turn].hint++; thinking = think(after(w), 2, false, true); toast('Meklē labāko sitienu', false, 900); kick(); }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var el = $('.p9-over'), sec = el && el.dataset.second;
      if (b.dataset.p) { if (sec) { who2 = b.dataset.p; begin('duo'); } else { who = b.dataset.p; store(PLAYER, animals().some(function (a) { return a.name === who; }) ? { name: who } : null); menu(); } return; }   // a person's name is not kept on a shared computer
      if (b.dataset.lv) { begin('cpu', +b.dataset.lv); return; }
      if (b.dataset.tab) { boardTab = +b.dataset.tab; el.querySelectorAll('[data-tab]').forEach(function (t) { t.setAttribute('aria-pressed', String(t === b)); }); list(el); return; }
      var x = b.dataset.x;
      if (x === 'menu') menu(); else if (x === 'door') door(0); else if (x === 'find') finder(sec); else if (x === 'board') records(); else if (x === 'help') help(); else if (x === 'daily') begin('daily'); else if (x === 'duo') door(1);
      else if (x === 'back') { uncover(); kick(); box.focus({ preventScroll: true }); } else if (x === 'resume') { var sv = store(GAME + who); if (sv) resume(sv); else menu(); } else if (x === 'again') begin(game.mode, game.lv); else if (x === 'end') ending(); else if (x === 'replay') replay(); else if (x === 'hint') hint();
    });

    // ── the hand: aim by moving, press and pull back for power, let go to shoot ──
    function at(e) { var r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, touch: e.pointerType === 'touch' }; }
    function cursor() { dc.classList.toggle('is-wait', state !== 'aim'); }
    function setPow(p) { aim.p = p; pv = null; powEl.style.setProperty('--p', p); powEl.lastChild.textContent = p > 0.02 ? Math.round(p * 100) + ' %' : 'Spēks'; tip(); dirty(); }
    function shoot() { var p = aim.p; if (p <= 0.03) { setPow(0); toast('Nospied, velc atpakaļ un atlaid', false, 1600); return; } store(TIPS, (store(TIPS) || 0) + 1); var s = { a: aim.a, p: p, sx: aim.sx, sy: aim.sy }; fire(s); aim.p = 0; powEl.style.setProperty('--p', 0); powEl.lastChild.textContent = 'Spēks'; }
    function cancel() { if (drag && drag.k !== 'hand') { drag = null; setPow(0); } }
    function angTo(p) { var c = w.b[0]; return Math.atan2(p.y - Y(c.y), p.x - X(c.x)); }
    function setAim(a) { if (hintShot && Math.abs(Math.atan2(Math.sin(a - hintShot.a), Math.cos(a - hintShot.a))) < 0.02) a = hintShot.a; if (a === aim.a) return; aim.a = a; pv = null; dirty(); }
    dc.addEventListener('pointerdown', function (e) {
      audio(); box.focus({ preventScroll: true }); if (state === 'roll') { speed = 3; tip(); return; } if (state !== 'aim' || e.button || drag) return; e.preventDefault(); var p = ptr = at(e), c = w.b[0]; try { dc.setPointerCapture(e.pointerId); } catch (_e) {}
      if (hand && Math.hypot(p.x - X(c.x), p.y - Y(c.y)) < Math.max(18, R * S * 1.8)) drag = { k: 'hand', id: e.pointerId };
      else if (p.touch) drag = { k: 'turn', id: e.pointerId, a: angTo(p) };
      else { if (!freeze) setAim(angTo(p)); drag = { k: 'pull', id: e.pointerId, x: p.x, y: p.y }; }
      tip(); dirty();
    });
    dc.addEventListener('pointermove', function (e) {
      if (state !== 'aim') return; var p = ptr = at(e), c = w.b[0];
      if (!drag) {
        if (p.touch) return; var near = Math.hypot(p.x - X(c.x), p.y - Y(c.y)); dc.classList.toggle('is-hand', hand && near < Math.max(18, R * S * 1.8));
        if (freeze) { if (Math.hypot(p.x - freeze.x, p.y - freeze.y) < 14) return; freeze = null; }
        if (near > R * S && p.x > X(-0.14) && p.x < X(L + 0.14) && p.y > Y(-0.14) && p.y < Y(W + 0.14)) setAim(angTo(p));   // over the table only: the way to the panel does not spoil the aim
      } else if (e.pointerId !== drag.id) return;
      else if (drag.k === 'hand') { var x = Math.max(R, Math.min(handKitchen ? L / 4 : L - R, (p.x - ox) / S)), y = Math.max(R, Math.min(W - R, (p.y - oy) / S)), f = freeNear(after(w), x, y, 0, handKitchen ? L / 4 : L); c.x = f[0]; c.y = f[1]; pv = null; dirty(); }
      else if (drag.k === 'turn') { var a = angTo(p), d = Math.atan2(Math.sin(a - drag.a), Math.cos(a - drag.a)); drag.a = a; setAim(aim.a + d); }
      else setPow(Math.max(0, Math.min(1, ((drag.x - p.x) * Math.cos(aim.a) + (drag.y - p.y) * Math.sin(aim.a) - 4) / Math.max(110, S * 0.42))));
    });
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return; var k = drag.k; drag = null; if (state !== 'aim') return;
      if (e.type === 'pointercancel') { setPow(0); return; }
      if (k === 'pull' || k === 'pow') shoot(); else if (k === 'hand') { var t = w.b.filter(function (b) { return b.id === low(w.b); })[0]; aim.a = Math.atan2(t.y - w.b[0].y, t.x - w.b[0].x); hintShot = null; powEl.classList.remove('has-h'); pv = null; keep(); }
      tip(); dirty();
    }
    dc.addEventListener('pointerup', up); dc.addEventListener('pointercancel', up); powEl.addEventListener('pointerup', up); powEl.addEventListener('pointercancel', up);
    box.addEventListener('contextmenu', function (e) { e.preventDefault(); cancel(); });
    dc.addEventListener('wheel', function (e) { e.preventDefault(); if (state !== 'aim' || (drag && drag.k !== 'pull')) return; fine(Math.sign(e.deltaY || e.deltaX) * (e.shiftKey ? 0.0002 : 0.0008)); }, { passive: false });
    function fine(d) { freeze = ptr ? { x: ptr.x, y: ptr.y } : null; aim.a += d; pv = null; dirty(); }
    function pow(e) { var r = powEl.getBoundingClientRect(); setPow(Math.max(0, Math.min(1, (e.clientX - r.left - 6) / (r.width - 12)))); }
    powEl.addEventListener('pointerdown', function (e) { if (state !== 'aim' || drag || e.button) return; e.preventDefault(); audio(); try { powEl.setPointerCapture(e.pointerId); } catch (_e) {} drag = { k: 'pow', id: e.pointerId }; pow(e); });
    powEl.addEventListener('pointermove', function (e) { if (drag && drag.k === 'pow' && drag.id === e.pointerId) pow(e); });
    function paintSpin() { spinEl.style.setProperty('--x', aim.sx / 0.5); spinEl.style.setProperty('--y', aim.sy / 0.5); }
    function spinAt(e) { if (state !== 'aim') return; var r = spinEl.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, d = Math.hypot(x, y); if (d < 0.14) x = y = 0; else if (d > 0.7) { x *= 0.7 / d; y *= 0.7 / d; } aim.sx = x / 0.7 * 0.5; aim.sy = y / 0.7 * 0.5; paintSpin(); pv = null; dirty(); }
    spinEl.addEventListener('pointerdown', function (e) { e.preventDefault(); try { spinEl.setPointerCapture(e.pointerId); } catch (_e) {} spinAt(e); }); spinEl.addEventListener('pointermove', function (e) { if (e.buttons) spinAt(e); }); spinEl.addEventListener('dblclick', function () { aim.sx = aim.sy = 0; paintSpin(); pv = null; dirty(); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (drag) { cancel(); e.stopPropagation(); } return; }
      if ($('.p9-over') || state !== 'aim' || /^(BUTTON|INPUT)$/.test(e.target.tagName)) return;
      var k = e.key, s = e.shiftKey ? 0.0008 : 0.006;
      if (k === 'ArrowLeft') fine(-s); else if (k === 'ArrowRight') fine(s); else if (k === 'ArrowUp') setPow(Math.min(1, aim.p + 0.04)); else if (k === 'ArrowDown') setPow(Math.max(0, aim.p - 0.04)); else if ((k === ' ' || k === 'Enter') && !e.repeat) { if (aim.p <= 0.03) setPow(0.4); else shoot(); } else return;
      e.preventDefault(); e.stopPropagation();
    });

    var ro = new ResizeObserver(function (en) { var p = en[0].devicePixelContentBoxSize, a = box.offsetWidth; if (p && a) seen = p[0].inlineSize / a; layout(); });
    try { ro.observe(box, { box: 'device-pixel-content-box' }); } catch (_e) { ro.observe(box); }
    function hide() { if (document.visibilityState === 'hidden') { cancel(); if (ac && ac.state === 'running') ac.suspend(); } }
    document.addEventListener('visibilitychange', hide);
    function sync() { window.dispatchEvent(new CustomEvent('mk-candy-hud', { detail: { sfxOff: muted } })); }
    var cmd = window.__mkPoolCmd = { sound: function () { muted = !muted; store(MUTE, muted || null); if (muted && ac) ac.suspend(); else snd('good'); sync(); } };
    function close() {
      if (closed) return; if (game && state === 'aim' && !(drag && drag.k === 'hand')) keep(); closed = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); ro.disconnect(); document.removeEventListener('visibilitychange', hide); document.removeEventListener('minka:personal-emoji', redoor);
      if (window.__mkPoolCmd === cmd) window.__mkPoolCmd = null; if (ac) ac.close().catch(function () {}); [tc, dc, lens].forEach(function (c) { c.width = c.height = 0; }); LUT = {}; box.remove(); w = null;
    }
    layout(); sync(); put(rack(seedOf(rigaDay()))); hand = false; door(0); loadBoard();
    return { close: close, test: { begin: function (n, m, l) { who = n; begin(m, l || 0); }, get: function () { return { state: state, game: game, w: w, aim: aim, raf: raf, ox: ox, oy: oy, S: S, Q: Q, pv: pv, hint: hintShot }; }, set: function (b) { put(b); go(); }, fire: fire, ending: ending } };
  }
  window.MinkaPool.open = open;
})();
