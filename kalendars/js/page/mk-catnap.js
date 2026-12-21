// Kaķu miegs: a game of its own in the mood's place (card-layout.js, beside Konfektes and Skrējiens): sleepy cats laid
// on a rug until every cell of it is filled. The art is the RG Cat Nap asset kit (assets/catnap, made by
// tools/catnap/prep.py). Canvas 2D: the floor, the rug and the cats at rest are one cached layer; only a cat that moves
// is drawn each frame, and nothing at all is drawn while nothing moves. Every level is built from the cats themselves
// and counted by an exact-cover solver, so each one has a solution.
(function () {
  'use strict';
  var SELF = document.currentScript && document.currentScript.src || location.href;
  var BASE = new URL('../../assets/catnap/', SELF).href, V = '?v=20261212cn16';
  var ROOMS = [
    { id: 'sunny', name: 'Saulainā istaba', floor: 'wood-room', tint: 'rgba(155,46,34,.18)' },
    { id: 'evening', name: 'Vakara istaba', floor: 'room-evening', tint: 'rgba(116,38,60,.25)' },
    { id: 'kitchen', name: 'Virtuve', floor: 'room-kitchen', tint: 'rgba(152,66,44,.16)' }
  ];
  function roomOf(L) { return ROOMS[Math.floor((Math.max(1, L) - 1) / 10) % ROOMS.length]; }
  var PROPS = ['plant', 'sock', 'fish', 'pillow', 'yarn'], BUBS = ['fish', 'pillow', 'yarn'], FXN = ['heart', 'sparkle', 'star'];
  var SAVE = 'minkaCatNapV1', MUTE = 'minkaCatNapMute';
  var LITE = (navigator.hardwareConcurrency || 8) <= 4 || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ── the puzzle: shapes, turns, the solver, the levels ──
  function rng(seed) { var a = seed >>> 0 || 1; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function seedOf(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function norm(cells) { var mx = Infinity, my = Infinity; cells.forEach(function (c) { mx = Math.min(mx, c[0]); my = Math.min(my, c[1]); }); return cells.map(function (c) { return [c[0] - mx, c[1] - my]; }); }
  function rot(cells) { return norm(cells.map(function (c) { return [-c[1], c[0]]; })); }   // a quarter turn clockwise on screen, cell order kept
  function rotN(cells, n) { for (var i = 0; i < ((n % 4) + 4) % 4; i++) cells = rot(cells); return cells; }
  function dims(cells) { var w = 0, h = 0; cells.forEach(function (c) { w = Math.max(w, c[0] + 1); h = Math.max(h, c[1] + 1); }); return [w, h]; }
  function turns(cells) {   // each different turn of a shape once: {cells, r}
    var out = [], seen = {}, c = cells;
    for (var r = 0; r < 4; r++) { var k = c.map(function (p) { return p + ''; }).sort().join(' '); if (!seen[k]) { seen[k] = 1; out.push({ cells: c, r: r }); } c = rot(c); }
    return out;
  }
  function boardOf(cells) { var s = {}; cells.forEach(function (c) { s[c[0] + ',' + c[1]] = 1; }); return { cells: cells, has: function (x, y) { return !!s[x + ',' + y]; } }; }
  // exact cover: the first empty cell (rows, then columns) must be covered by some unused cat's leading cell;
  // optional `wishes[c]` lists target item coords [[x,y],...] that cat `c` must orthogonally touch
  function solve(board, fixed, pieces, limit, budget, wishes) {
    var order = board.cells.slice().sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; }), filled = {}, used = pieces.map(function () { return false; }), count = 0, first = null, pick = [], nodes = 0;
    Object.keys(fixed).forEach(function (k) { filled[k] = 1; });
    var keys = pieces.map(function (p, idx) {
      var w = wishes && wishes[idx];
      return turns(p).map(function (t) { return t.cells.join(' '); }).sort()[0] + (w ? '|' + w.map(function (q) { return q[0] + ',' + q[1]; }).sort().join(';') : '');
    }), prev = keys.map(function (k, i) { return i ? keys.lastIndexOf(k, i - 1) : -1; });
    var minP = Math.min.apply(null, pieces.map(function (p) { return p.length; }));
    function smallHole() {
      var seen = {};
      for (var i = 0; i < order.length; i++) {
        var k0 = order[i][0] + ',' + order[i][1]; if (filled[k0] || seen[k0]) continue;
        var st = [order[i]], n = 0; seen[k0] = 1;
        while (st.length) { var p = st.pop(); n++; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var x = p[0] + d[0], y = p[1] + d[1], k = x + ',' + y; if (board.has(x, y) && !filled[k] && !seen[k]) { seen[k] = 1; st.push([x, y]); } }); }
        if (n < minP) return true;
      }
      return false;
    }
    var T = pieces.map(function (p) { return turns(p).map(function (t) { var lead = t.cells.slice().sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; })[0]; return { cells: t.cells, r: t.r, lead: lead }; }); });
    (function go() {
      if (count >= limit || (budget && ++nodes > budget)) return;
      var e = null; for (var i = 0; i < order.length; i++) if (!filled[order[i][0] + ',' + order[i][1]]) { e = order[i]; break; }
      if (!e) { count++; if (!first) first = pick.slice(); return; }
      if (pick.length && smallHole()) return;
      for (var c = 0; c < T.length; c++) {
        if (used[c] || (prev[c] >= 0 && !used[prev[c]])) continue;
        var w = wishes && wishes[c];
        for (var t = 0; t < T[c].length; t++) {
          var tt = T[c][t], ax = e[0] - tt.lead[0], ay = e[1] - tt.lead[1], ok = true;
          for (var j = 0; j < tt.cells.length && ok; j++) { var x = tt.cells[j][0] + ax, y = tt.cells[j][1] + ay; if (!board.has(x, y) || filled[x + ',' + y]) ok = false; }
          if (!ok) continue;
          if (w && !tt.cells.some(function (p) { var x = p[0] + ax, y = p[1] + ay; return w.some(function (q) { return Math.abs(x - q[0]) + Math.abs(y - q[1]) === 1; }); })) continue;
          tt.cells.forEach(function (p) { filled[(p[0] + ax) + ',' + (p[1] + ay)] = 1; }); used[c] = true; pick.push({ c: c, r: tt.r, x: ax, y: ay });
          go();
          pick.pop(); used[c] = false; tt.cells.forEach(function (p) { delete filled[(p[0] + ax) + ',' + (p[1] + ay)]; });
          if (count >= limit) return;
        }
      }
    })();
    return { count: count, first: first, cut: !!budget && nodes > budget };
  }
  function holed(taken) {   // an empty cell the rug closes round (it would read as a hole): flood the outside in
    var all = Object.keys(taken).map(function (s) { return s.split(',').map(Number); }), x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    all.forEach(function (p) { x0 = Math.min(x0, p[0] - 1); y0 = Math.min(y0, p[1] - 1); x1 = Math.max(x1, p[0] + 1); y1 = Math.max(y1, p[1] + 1); });
    var out = {}, st = [[x0, y0]], n = 0; out[x0 + ',' + y0] = 1;
    while (st.length) { var p = st.pop(); n++; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var x = p[0] + d[0], y = p[1] + d[1], k = x + ',' + y; if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && !taken[k] && !out[k]) { out[k] = 1; st.push([x, y]); } }); }
    return n + all.length < (x1 - x0 + 1) * (y1 - y0 + 1);
  }
  // a rug grown from the chosen cats laid side by side (always solvable), plus optional cozy obstacle & wish props attached to the rug
  function build(r, roster, n, maxW, maxH, must, propCfg) {
    for (var tries = 0; tries < 300; tries++) {
      var pool = n > roster.length ? roster.concat(roster) : roster.slice(), chosen = [], seen = {};
      if (must) { pool.splice(pool.indexOf(must), 1); chosen.push(must); }
      while (chosen.length < n) chosen.push(pool.splice((r() * pool.length) | 0, 1)[0]);
      chosen = chosen.map(function (c) { var k = seen[c.id] = (seen[c.id] || 0) + 1; return k > 1 ? Object.assign({}, c, { id: c.id + '-' + k }) : c; });
      var taken = {}, placed = [], ok = true;
      for (var i = 0; i < chosen.length && ok; i++) {
        var ts = turns(chosen[i].cells), best = null;
        for (var k = 0; k < 48; k++) {
          var tt = ts[(r() * ts.length) | 0].cells, ax = 0, ay = 0;
          if (i) { var base = placed[(r() * placed.length) | 0], bc = base[(r() * base.length) | 0], dd = [[1, 0], [-1, 0], [0, 1], [0, -1]][(r() * 4) | 0], cc = tt[(r() * tt.length) | 0]; ax = bc[0] + dd[0] - cc[0]; ay = bc[1] + dd[1] - cc[1]; }
          var cells = tt.map(function (p) { return [p[0] + ax, p[1] + ay]; });
          if (cells.some(function (p) { return taken[p[0] + ',' + p[1]]; })) continue;
          var all = Object.keys(taken).map(function (s) { return s.split(',').map(Number); }).concat(cells), xs = all.map(function (p) { return p[0]; }), ys = all.map(function (p) { return p[1]; });
          if (Math.max.apply(null, xs) - Math.min.apply(null, xs) + 1 > maxW || Math.max.apply(null, ys) - Math.min.apply(null, ys) + 1 > maxH) continue;
          var touch = 0; cells.forEach(function (p) { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { if (taken[(p[0] + d[0]) + ',' + (p[1] + d[1])]) touch++; }); });
          if (i && !touch) continue;
          var score = touch + r() * 1.6; if (!best || score > best.score) best = { score: score, cells: cells };
        }
        if (!best) { ok = false; break; }
        best.cells.forEach(function (p) { taken[p[0] + ',' + p[1]] = 1; }); placed.push(best.cells);
      }
      if (!ok || holed(taken)) continue;
      // Attach cozy obstacle & comfort-wish props on adjacent empty rug cells (always preserving exact cover + zero holes)
      var rugTaken = Object.assign({}, taken), props = [], wishes = chosen.map(function () { return null; }), owner = {};
      placed.forEach(function (cs, ci) { cs.forEach(function (p) { owner[p[0] + ',' + p[1]] = ci; }); });
      var allPts = Object.keys(taken).map(function (s) { return s.split(',').map(Number); });
      var bx0 = Math.min.apply(null, allPts.map(function (p) { return p[0]; })), bx1 = Math.max.apply(null, allPts.map(function (p) { return p[0]; }));
      var by0 = Math.min.apply(null, allPts.map(function (p) { return p[1]; })), by1 = Math.max.apply(null, allPts.map(function (p) { return p[1]; }));
      function pickPropCell(preferCat) {
        var cands = [], seenC = {};
        Object.keys(taken).forEach(function (k) {
          var p = k.split(',').map(Number);
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
            var x = p[0] + d[0], y = p[1] + d[1], ck = x + ',' + y;
            if (rugTaken[ck] || seenC[ck]) return;
            seenC[ck] = 1;
            var inside = (x >= bx0 && x <= bx1 && y >= by0 && y <= by1) ? 2 : 0;
            if (Math.max(bx1, x) - Math.min(bx0, x) + 1 > maxW + 1 || Math.max(by1, y) - Math.min(by0, y) + 1 > maxH + 1) return;
            var nbrCats = [], touchN = 0;
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d2) {
              var nk = (x + d2[0]) + ',' + (y + d2[1]);
              if (rugTaken[nk]) touchN++;
              if (owner[nk] !== undefined && nbrCats.indexOf(owner[nk]) < 0) nbrCats.push(owner[nk]);
            });
            if (preferCat && !nbrCats.some(function (ci) { return !wishes[ci]; })) return;
            var testT = Object.assign({}, rugTaken); testT[ck] = 1;
            if (holed(testT)) return;
            cands.push({ x: x, y: y, ck: ck, nbrCats: nbrCats, sc: inside * 2 + touchN + r() * 1.2 });
          });
        });
        cands.sort(function (a, b) { return b.sc - a.sc; });
        return cands[0] || null;
      }
      if (propCfg) {
        (propCfg.targets || []).forEach(function (kind) {
          var cand = pickPropCell(true); if (!cand) return;
          var freeCats = cand.nbrCats.filter(function (ci) { return !wishes[ci]; });
          if (!freeCats.length) return;
          var ci = freeCats[(r() * freeCats.length) | 0];
          rugTaken[cand.ck] = 1;
          props.push({ x: cand.x, y: cand.y, kind: kind, type: 'target' });
          wishes[ci] = kind;
        });
        (propCfg.obs || []).forEach(function (kind) {
          var cand = pickPropCell(false); if (!cand) return;
          rugTaken[cand.ck] = 1;
          props.push({ x: cand.x, y: cand.y, kind: kind, type: 'obs' });
        });
      }
      var rugPts = Object.keys(rugTaken).map(function (s) { return s.split(',').map(Number); });
      var mx = Math.min.apply(null, rugPts.map(function (p) { return p[0]; })), my = Math.min.apply(null, rugPts.map(function (p) { return p[1]; }));
      var catCells = allPts.map(function (p) { return [p[0] - mx, p[1] - my]; });
      var rugCells = rugPts.map(function (p) { return [p[0] - mx, p[1] - my]; });
      var normProps = props.map(function (pr) { return { x: pr.x - mx, y: pr.y - my, kind: pr.kind, type: pr.type }; });
      var wishCats = chosen.map(function (c, ci) { return Object.assign({}, c, { wish: wishes[ci] || null }); });
      return { cells: catCells, rugCells: rugCells, props: normProps, cats: wishCats };
    }
    return null;
  }
  function propPlan(L, r) {
    if (L <= 1) return null;
    if (L === 2) return { targets: ['fish'], obs: [] };
    if (L === 3) return { targets: ['pillow'], obs: ['plant'] };
    if (L === 4) return { targets: ['yarn'], obs: ['sock'] };
    var tPool = ['fish', 'pillow', 'yarn'], oPool = ['plant', 'sock'];
    var tCount = L < 9 ? 1 : L < 18 ? 2 : 3;
    var oCount = L < 7 ? 1 : (L % 3 === 0 ? 2 : 1);
    var targets = [], obs = [];
    for (var i = 0; i < tCount && tPool.length; i++) targets.push(tPool.splice((r() * tPool.length) | 0, 1)[0]);
    for (var j = 0; j < oCount; j++) obs.push(oPool[(L + j) % oPool.length]);
    return { targets: targets, obs: obs };
  }
  function wishCoordsFor(cats, props) {
    return cats.map(function (c) {
      if (!c.wish) return null;
      var list = props.filter(function (pr) { return pr.kind === c.wish; }).map(function (pr) { return [pr.x, pr.y]; });
      return list.length ? list : null;
    });
  }
  // level L: deterministic by level number; progressive cat counts, obstacles & comfort-wish bubbles across 3 cozy rooms
  function level(L, roster) {
    var n = Math.min(9, 3 + Math.floor((L - 1) / 3)), lim = [[5, 4], [6, 4], [7, 5], [7, 5], [8, 5], [8, 6], [9, 6]][n - 3];
    var fresh = L >= 7 && roster[L - 1] || null, pool = roster.slice(0, Math.min(roster.length, Math.max(6, L)));
    var r = rng(seedOf('catnap2|' + L)), list = [], plan = propPlan(L, r);
    for (var i = 0; list.length < (n > 6 ? 4 : 8) && i < 16; i++) {
      var b = build(r, pool, n, lim[0] + (i >> 3), lim[1] + (i >> 3), fresh, plan); if (!b) continue;
      b.ways = solve(boardOf(b.cells), {}, b.cats.map(function (c) { return c.cells; }), 80, n > 6 ? 1500 : 3000, wishCoordsFor(b.cats, b.props)).count || 1;
      if (b.ways) list.push(b);
    }
    list.sort(function (a, b) { return b.ways - a.ways; });
    var step = (L - 1) % 3, lv = list[step === 0 ? 0 : step === 1 ? (list.length / 2) | 0 : list.length - 1];
    lv.n = L; lv.r = r; lv.fresh = fresh; lv.room = roomOf(L); return lv;
  }

  // ── the art and the sound, fetched once ──
  var META = null, IMGS = {}, PURRS = null;
  function meta() { return META || (META = fetch(BASE + 'cats.json' + V).then(function (r) { if (!r.ok) throw new Error('cats'); return r.json(); }).catch(function (e) { META = null; throw e; })); }
  function img(name) {
    return IMGS[name] || (IMGS[name] = new Promise(function (ok, no) { var im = new Image(); im.decoding = 'async'; im.onload = function () { ok(im); }; im.onerror = function () { delete IMGS[name]; no(new Error(name)); }; im.src = BASE + name + V; }));
  }
  function loadPurrs(ac) {
    // one real purr for every cat (freesound 855008, the one picked by ear); each cat purrs at its own pitch (c.rate)
    return PURRS || (PURRS = fetch(BASE + 'purr-0.opus' + V).then(function (r) { return r.arrayBuffer(); }).then(function (a) { return new Promise(function (ok) { ac.decodeAudioData(a, ok, function () { ok(null); }); }); }).then(loudParts).catch(function () { return null; }));
  }
  // a purr file holds LOOP_PAD s of the loop on each side (tools/catnap/pack.mjs: Opus smears its first and last frame),
  // the loop is the inside. Where it is loud (the breath out) a stroke starts, not in the quiet breath in: quarter seconds, once per decode
  var LOOP_PAD = 0.25;
  function loudParts(b) {
    if (!b) return b;
    var d = b.getChannelData(0), w = Math.round(b.sampleRate / 4), p0 = Math.round(LOOP_PAD * b.sampleRate), e = [], top = 0;
    for (var i = p0; i + w <= d.length - p0; i += w) { var s = 0; for (var j = i; j < i + w; j += 8) s += d[j] * d[j]; e.push(s); top = Math.max(top, s); }
    b.loud = []; e.forEach(function (s, k) { if (s > top * 0.5) b.loud.push(LOOP_PAD + Math.max(0, k * 0.25 - 0.15)); });
    return b;
  }
  // a cat's soft shadow: its own outline, blurred once
  function shadowOf(im) {
    var p = 18, c = document.createElement('canvas'); c.width = im.width + 2 * p; c.height = im.height + 2 * p;
    var q = c.getContext('2d'); q.filter = 'blur(7px)'; q.drawImage(im, p, p); q.filter = 'none';
    q.globalCompositeOperation = 'source-in'; q.fillStyle = 'rgb(74,32,14)'; q.fillRect(0, 0, c.width, c.height);
    c.pad = p; return c;
  }

  // ── the rug's outline: the cells' outer edges joined into loops (no inner lines), grown and rounded ──
  function loops(cells) {
    var has = {}, next = {}; cells.forEach(function (c) { has[c[0] + ',' + c[1]] = 1; });
    var add = function (a, b) { next[a[0] + ',' + a[1]] = b; };
    cells.forEach(function (c) {   // clockwise on screen: the inside on the right of each edge
      var x = c[0], y = c[1];
      if (!has[x + ',' + (y - 1)]) add([x, y], [x + 1, y]);
      if (!has[(x + 1) + ',' + y]) add([x + 1, y], [x + 1, y + 1]);
      if (!has[x + ',' + (y + 1)]) add([x + 1, y + 1], [x, y + 1]);
      if (!has[(x - 1) + ',' + y]) add([x, y + 1], [x, y]);
    });
    var out = [], left = Object.keys(next);
    while (left.length) {
      var k = left[0], loop = [], cur = k.split(',').map(Number);
      while (next[cur[0] + ',' + cur[1]]) { var key = cur[0] + ',' + cur[1], nx = next[key]; delete next[key]; loop.push(cur); cur = nx; }
      // drop the corners that are not corners
      loop = loop.filter(function (p, i) { var a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length]; return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1])); });
      out.push(loop); left = Object.keys(next);
    }
    return out;
  }
  function grow(loop, d) {   // each corner moved out along both of its edges' outward normals
    return loop.map(function (p, i) {
      var a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length];
      var n1 = [Math.sign(p[1] - a[1]), -Math.sign(p[0] - a[0])], n2 = [Math.sign(b[1] - p[1]), -Math.sign(b[0] - p[0])];
      return [p[0] + (n1[0] + n2[0]) * d, p[1] + (n1[1] + n2[1]) * d];
    });
  }
  function rounded(q, loop, r) {
    var n = loop.length, mid = function (a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, m = mid(loop[n - 1], loop[0]);
    q.moveTo(m[0], m[1]);
    for (var i = 0; i < n; i++) {
      var p = loop[i], nx = loop[(i + 1) % n], pv = loop[(i + n - 1) % n];
      var rr = Math.min(r, Math.hypot(p[0] - pv[0], p[1] - pv[1]) / 2, Math.hypot(nx[0] - p[0], nx[1] - p[1]) / 2);
      q.arcTo(p[0], p[1], nx[0], nx[1], rr);
    }
    q.closePath();
  }

  var CSS = '.cn-over{position:absolute;inset:0;overflow:hidden;border-radius:inherit;background:#C98245;touch-action:none;user-select:none;-webkit-user-select:none;font-family:"Google Sans Flex","Google Sans",system-ui,sans-serif;--cn-ink:#5A3218;--cn-ink-soft:#7A4B2A;container-type:size}'
    + '.cn-over::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:2;box-shadow:inset 0 0 0 4px #A66834,inset 0 0 0 5.5px rgba(255,228,186,.45),inset 0 2px 10px rgba(68,30,6,.25)}'
    + '.cn-over canvas{position:absolute;inset:0;width:100%;height:100%;display:block}'
    + '.cn-over canvas.is-grab{cursor:grab}.cn-over canvas.is-drag{cursor:grabbing}'
    + '.cn-bar{position:absolute;top:5px;left:5px;right:5px;height:42px;z-index:1;display:flex;align-items:center;gap:7px;padding:0 100px 0 14px;border-radius:11px;background:linear-gradient(180deg,#FFFBF2 0%,#F7E9D0 58%,#ECD3AE 100%);border:1.5px solid #B67942;box-shadow:0 3px 10px rgba(72,34,8,.28),inset 0 1.5px 0 rgba(255,255,255,.88),inset 0 -1px 0 rgba(166,104,52,.22);color:var(--cn-ink);box-sizing:border-box}'
    + '.cn-title{display:inline-flex;align-items:center;gap:6px;font-weight:800;font-size:16.5px;letter-spacing:-.015em;white-space:nowrap;color:#522B14;text-shadow:0 1px 0 rgba(255,255,255,.7)}'
    + '.cn-lv{margin-right:auto;display:inline-flex;align-items:center;gap:6px;height:29px;padding:0 10px 0 11px;border-radius:99px;background:linear-gradient(180deg,#FFFDF8 0%,#F8E7CA 100%);border:1.5px solid #D3A26A;box-shadow:inset 0 1px 0 #fff,0 1.5px 4px rgba(88,44,12,.15);font-family:inherit;font-size:13px;font-weight:700;color:#5A3218;font-variant-numeric:tabular-nums;white-space:nowrap;cursor:pointer;transition:transform .14s,filter .14s}'
    + '.cn-lv:hover{filter:brightness(1.04)}.cn-lv:active{transform:scale(.96)}.cn-lv:focus-visible{outline:2px solid #5A3218;outline-offset:2px}'
    + '.cn-lv:empty{display:none}'
    + '.cn-lv-cat{height:23px;width:auto;display:block;margin:-2px -2px -2px 0;filter:drop-shadow(0 1px 1.5px rgba(90,42,10,.25))}'
    + '.cn-b{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:30px;min-width:30px;padding:0 12px;border:1.5px solid #965624;border-radius:10px;background:linear-gradient(180deg,#E5A86A 0%,#C77D3E 100%);color:#FFF9EE;font-family:inherit;font-weight:700;font-size:13.5px;line-height:1;cursor:pointer;box-shadow:inset 0 1.5px 0 rgba(255,238,210,.65),0 2px 4px rgba(72,32,6,.26);text-shadow:0 1px 1.5px rgba(84,36,8,.42);transition:transform .14s cubic-bezier(.3,1.4,.5,1),filter .15s,box-shadow .15s}'
    + '.cn-b:hover{filter:brightness(1.07)}.cn-b:active{transform:scale(.93)}.cn-b:focus-visible{outline:2px solid #5A3218;outline-offset:2px}'
    + '.cn-b.cn-i{padding:0;width:30px}'
    + '.cn-b[data-x=hint]{border-radius:12px;border-color:#9B581A;background:linear-gradient(180deg,#FFE28B 0%,#E8A245 55%,#C97B2A 100%);box-shadow:inset 0 1.5px 0 rgba(255,250,222,.85),0 0 10px rgba(255,196,86,.5),0 2px 5px rgba(78,36,8,.28);padding:0 13px}'
    + '.cn-b[data-x=hint]:hover{box-shadow:inset 0 1.5px 0 rgba(255,250,222,.9),0 0 14px rgba(255,204,96,.72),0 2px 6px rgba(78,36,8,.32)}'
    + '.cn-b svg{width:17px;height:17px;fill:currentColor;filter:drop-shadow(0 1px 1px rgba(84,36,8,.3))}'
    + '.cn-b[data-x=who]{background:linear-gradient(180deg,#FFF8EB 0%,#F2DAB7 100%);border-color:#BD834B;color:#5A3218;text-shadow:none;box-shadow:inset 0 1px 0 #fff,0 1.5px 3px rgba(72,32,6,.2)}'
    + '.cn-who{font-style:normal;font-size:17px;line-height:1}.cn-who img{width:21px;height:21px;display:block}'
    + '@container (max-width:520px){.cn-title{display:none}.cn-bar{gap:5px;padding:0 96px 0 10px}}'
    + '@container (max-width:440px){.cn-b[data-x=hint]{width:30px;padding:0}.cn-b[data-x=hint] span{display:none}}'
    + '.cn-lv .cn-lv-s{display:none}'
    + '@container (max-width:400px){.cn-bar{padding:0 84px 0 8px;gap:4px}.cn-lv{padding:0 8px;gap:4px;font-size:12px}.cn-lv .cn-lv-l{display:none}.cn-lv .cn-lv-s{display:inline}.cn-lv-cat{display:none}.cn-over .cn-toast{white-space:normal;width:max-content;line-height:1.25;border-radius:14px;font-size:12.5px}.cn-bar .cn-b{width:28px;min-width:28px;height:28px}}'
    + '.cn-door{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:56px 12px 12px;box-sizing:border-box;background:#D98F57 url(' + BASE + 'door-mini.webp' + V + ') center/cover}@container (min-aspect-ratio:7/4){.cn-door{background-image:url(' + BASE + 'door-wide.webp' + V + ')}}'
    + '.cn-dlogo{flex:none;display:flex;align-items:center;gap:10px;font-size:clamp(26px,6.5cqi,42px);font-family:"RG Toy","Allo",system-ui,sans-serif;font-weight:400;letter-spacing:.02em;color:#FFFDF6;-webkit-text-stroke:.085em #4A230A;paint-order:stroke fill;text-shadow:.02em .025em #C9772B,.04em .05em #C9772B,.06em .075em #C9772B,.08em .1em #C9772B,.1em .13em .01em #4A230A,0 4px 16px rgba(72,32,8,.42)}.cn-dlogo img{height:1.6em;width:auto;filter:drop-shadow(0 3px 4px rgba(72,32,8,.35))}'
    + '.cn-dcard{position:relative;width:min(100%,360px);max-height:100%;box-sizing:border-box;padding:20px 14px 16px;border-radius:24px;background:linear-gradient(180deg,#FFFBF3 0%,#F9ECDA 100%);border:2px solid #C68B53;color:var(--cn-ink);box-shadow:0 10px 28px rgba(72,32,8,.3),inset 0 1.5px 0 #fff;display:flex;flex-direction:column;align-items:center;gap:14px;overflow:auto;overscroll-behavior:contain}.cn-door .cn-dcard{border:0 solid transparent;border-radius:0;box-shadow:none;background:none;padding:26px 22px 22px;border-image:url(' + BASE + '../candy/kit/frame-paper.svg?v=1) 28 fill/24px stretch}'
    + '.cn-over:has(.cn-door) :is(.cn-bar,.cn-toast){visibility:hidden}'
    + '@container (max-height:340px){.cn-door{padding:48px 8px 8px;gap:4px}.cn-dlogo{display:none}.cn-dcard{padding:12px 10px;gap:8px;border-radius:20px}.cn-dh{font-size:17px}.cn-faces{gap:6px 4px}.cn-face i{width:42px;height:42px;border-radius:14px;font-size:22px}.cn-face img{width:30px;height:30px}.cn-face{font-size:12px}.cn-pill{height:34px}.cn-pill.cn-sq{width:34px}}'
    + '.cn-dh{font-size:20px;font-weight:800;color:#522B14}'
    + '.cn-faces{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 6px;flex:none}'
    + '.cn-face{display:flex;flex-direction:column;align-items:center;gap:4px;width:74px;padding:0;border-radius:16px;border:0;background:none;color:inherit;font-family:inherit;font-weight:600;font-size:13px;line-height:1.1;cursor:pointer}'
    + '.cn-face i{display:grid;place-items:center;width:52px;height:52px;border-radius:16px;background:linear-gradient(180deg,#FFEBD6,#F6D7B6);border:1.5px solid #DFAF7F;font-style:normal;font-size:28px;line-height:1;box-shadow:inset 0 1px 0 rgba(255,255,255,.75),0 2px 5px rgba(84,40,10,.12);transition:border-radius .2s cubic-bezier(.3,1.4,.5,1),transform .15s}'
    + '.cn-face:hover i{border-radius:24px;transform:translateY(-1px)}.cn-face:active i{border-radius:12px;transform:scale(.95)}.cn-face.is-me i{background:linear-gradient(180deg,#FFD79B,#EBA357);border-color:#B56B27}.cn-face img{width:38px;height:38px}'
    + '.cn-face span{line-height:1.4;max-width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cn-face span.cn-long{font-size:11.5px}'
    + '.cn-drow{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:8px}'
    + '.cn-pill{display:inline-flex;align-items:center;gap:8px;max-width:100%;height:38px;padding:0 15px;border:1.5px solid #D4A16D;border-radius:19px;background:linear-gradient(180deg,#FFF5E5,#F3D8B5);color:var(--cn-ink);font-family:inherit;font-weight:700;font-size:14px;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 2px 4px rgba(84,40,10,.14);transition:transform .15s,filter .15s}'
    + '.cn-pill:hover{filter:brightness(1.04)}.cn-pill:active{transform:scale(.95)}.cn-pill i{font-style:normal;font-size:18px}.cn-pill span{line-height:1.4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.cn-pill.is-go{background:linear-gradient(180deg,#E9A54F,#C37226);border-color:#914E15;color:#fff;text-shadow:0 1px 1.5px rgba(72,32,6,.4)}.cn-pill.cn-sq{width:38px;padding:0;justify-content:center}.cn-pill svg{width:19px;height:19px;fill:currentColor}'
    + '.cn-dx{position:absolute;top:8px;right:8px}'
    + '.cn-pill:focus-visible,.cn-face:focus-visible,.cn-prow:focus-visible{outline:2px solid var(--cn-ink);outline-offset:2px}'
    + '.cn-dtop{display:flex;gap:8px;width:100%}.cn-find{flex:1;min-width:0;height:38px;box-sizing:border-box;padding:0 15px;border:1.5px solid #D9AF80;border-radius:19px;background:#FFFDF8;color:var(--cn-ink);font-family:inherit;font-size:15px;outline:none}'
    + '.cn-find:focus-visible{border-color:#A66834;box-shadow:0 0 0 2px rgba(166,104,52,.22)}'
    + '.cn-plist{width:100%;min-height:0;flex:1;overflow:auto;display:flex;flex-direction:column;gap:2px}.cn-plist h4{margin:10px 6px 4px;font-size:12px;font-weight:700;opacity:.72}'
    + '.cn-prow{display:flex;align-items:center;gap:10px;flex:none;min-height:44px;padding:0 10px;border:0;border-radius:14px;background:none;color:inherit;font-family:inherit;font-size:15px;text-align:left;cursor:pointer}.cn-prow:hover{background:rgba(138,78,34,.09)}'
    + '.cn-prow i{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:11px;background:#F6DEC0;font-style:normal;font-size:18px}.cn-prow img{width:24px;height:24px}'
    + '.cn-prow span{flex:1;min-width:0;line-height:1.35;overflow-wrap:anywhere}.cn-prow small{font-size:12px;opacity:.72;white-space:nowrap}'
    + '.cn-dtop .cn-dh{flex:1;align-self:center;padding-left:8px}'
    + '.cn-board{list-style:none;margin:0;padding:0;width:100%;min-height:0;flex:1;overflow:auto;display:flex;flex-direction:column;gap:2px}'
    + '.cn-board li{display:grid;grid-template-columns:20px 32px minmax(0,1fr) auto;align-items:center;gap:8px;flex:none;min-height:44px;padding:0 10px;border-radius:14px;font-size:14px}'
    + '.cn-board li.is-me{background:#F5D9B5}.cn-board b{text-align:right;font-variant-numeric:tabular-nums;opacity:.72}'
    + '.cn-board i{display:grid;place-items:center;width:32px;height:32px;border-radius:11px;background:#F6DEC0;font-style:normal;font-size:18px}.cn-board li.is-me i{background:#FFF9EE}.cn-board i img{width:24px;height:24px}'
    + '.cn-board span{line-height:1.35;overflow-wrap:anywhere}.cn-board em{font-style:normal;font-size:12px;opacity:.78;white-space:nowrap}'
    + '.cn-board em{min-width:28px;justify-content:flex-end;text-align:right;font-size:14px;font-weight:700;opacity:1;font-variant-numeric:tabular-nums}.cn-board .cn-bhead{min-height:24px;font-size:12px}.cn-board .cn-bhead i{background:none}.cn-board .cn-bhead em{font-size:12px;font-weight:500;opacity:.72}'
    + '.cn-board .cn-bnone{display:block;height:auto;padding:16px;text-align:center;opacity:.72}'
    + '.cn-toast{position:absolute;left:50%;bottom:12px;z-index:2;transform:translateX(-50%);max-width:calc(100% - 28px);padding:7px 16px;border-radius:99px;background:linear-gradient(180deg,rgba(255,251,242,.96),rgba(246,231,206,.96));border:1.5px solid #C68B53;color:var(--cn-ink);font-size:13.5px;font-weight:700;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 14px rgba(72,32,8,.24),inset 0 1px 0 #fff;opacity:0;transition:opacity .25s;pointer-events:none}'
    + '.cn-toast.on{opacity:1}'
    + '@container (max-width:520px){.cn-over .cn-toast{top:50px;bottom:auto;font-size:12px;line-height:15px;padding:2px 9px;width:max-content;max-width:calc(100% - 24px);box-sizing:border-box}}'
    + '.cn-win{position:absolute;inset:0;z-index:2;display:grid;place-items:center;padding:54px 12px 14px;box-sizing:border-box;pointer-events:none}'
    + '.cn-card{position:relative;pointer-events:auto;display:flex;flex-direction:column;align-items:center;gap:9px;width:min(100%,330px);max-height:100%;padding:22px 20px 16px;box-sizing:border-box;border-radius:22px;background:linear-gradient(180deg,#FFFDF7 0%,#F7E6CA 100%);border:2.5px solid #B57740;color:var(--cn-ink);box-shadow:0 14px 36px rgba(62,26,6,.42),inset 0 1.5px 0 #fff;animation:cn-in .34s cubic-bezier(.3,1.4,.5,1)}'
    + '.cn-wrib{margin-top:-36px;padding:6px 22px;border-radius:14px;background:linear-gradient(180deg,#E8AB6B 0%,#C87D3E 100%);border:2px solid #91501E;color:#FFF9EE;font-size:19px;font-weight:800;letter-spacing:-.01em;text-shadow:0 1.5px 2px rgba(72,32,6,.45);box-shadow:inset 0 1.5px 0 rgba(255,238,210,.7),0 4px 10px rgba(68,28,6,.28)}'
    + '.cn-wsub{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:#7A4B2A;margin-top:-2px}.cn-wsub img{width:20px;height:20px;filter:drop-shadow(0 1px 2px rgba(72,32,8,.25));animation:cn-star .42s cubic-bezier(.3,1.5,.5,1) both}'
    + '.cn-wsnap{position:relative;display:grid;place-items:center;width:100%;max-height:158px;padding:8px;box-sizing:border-box;border-radius:16px;background:rgba(214,158,104,.16);border:1.5px dashed rgba(182,121,66,.45)}'
    + '.cn-wsnap > img.cn-wsimg{max-width:100%;max-height:140px;width:auto;height:auto;border-radius:12px;filter:drop-shadow(0 4px 10px rgba(72,32,8,.22))}'
    + '.cn-wdeco{position:absolute;width:22px;height:22px;pointer-events:none;filter:drop-shadow(0 1px 2px rgba(72,32,8,.25))}'
    + '.cn-wdeco.d1{top:6px;left:10px;transform:rotate(-14deg)}.cn-wdeco.d2{top:8px;right:10px;transform:rotate(12deg)}.cn-wdeco.d3{bottom:6px;right:12px;transform:rotate(-8deg)}.cn-wdeco.d4{bottom:8px;left:12px;transform:rotate(10deg)}'
    + '.cn-wact{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:2px}'
    + '.cn-go{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:40px;padding:0 22px;border:1.5px solid #96541B;border-radius:14px;background:linear-gradient(180deg,#F5BE58 0%,#DC8B34 55%,#BD6A21 100%);color:#fff;font-family:inherit;font-weight:800;font-size:15.5px;text-shadow:0 1px 2px rgba(72,32,6,.42);box-shadow:inset 0 1.5px 0 rgba(255,248,215,.8),0 3px 8px rgba(72,32,6,.26);cursor:pointer;outline:none;transition:transform .15s,filter .15s}.cn-go:hover{filter:brightness(1.06)}.cn-go:active{transform:scale(.95)}.cn-go:focus-visible{outline:2px solid #5A3218;outline-offset:2px}.cn-go svg{width:18px;height:18px;fill:currentColor;flex:none}'
    + '.cn-wbtn{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border:1.5px solid #965624;border-radius:13px;background:linear-gradient(180deg,#E5A86A 0%,#C77D3E 100%);color:#FFF9EE;box-shadow:inset 0 1.5px 0 rgba(255,238,210,.65),0 2px 5px rgba(72,32,6,.26);cursor:pointer;transition:transform .14s,filter .14s}.cn-wbtn:hover{filter:brightness(1.07)}.cn-wbtn:active{transform:scale(.94)}.cn-wbtn svg{width:20px;height:20px;fill:currentColor}'
    + '.cn-map{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;padding:54px 12px 12px;box-sizing:border-box;background:#C98245 url(' + BASE + 'wood-room.webp' + V + ') center/cover;overflow:hidden}'
    + '.cn-map::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(46,20,6,.18),rgba(46,20,6,.32));pointer-events:none}'
    + '.cn-mbar{position:absolute;top:5px;left:5px;right:5px;height:42px;z-index:2;display:flex;align-items:center;gap:8px;padding:0 100px 0 10px;border-radius:11px;background:linear-gradient(180deg,#FFFBF2 0%,#F7E9D0 58%,#ECD3AE 100%);border:1.5px solid #B67942;box-shadow:0 3px 10px rgba(72,34,8,.28),inset 0 1.5px 0 rgba(255,255,255,.88);color:var(--cn-ink);box-sizing:border-box}'
    + '.cn-mstar{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 10px;border-radius:99px;background:linear-gradient(180deg,#FFFDF8,#F8E7CA);border:1.5px solid #D3A26A;font-size:13px;font-weight:800;font-variant-numeric:tabular-nums}.cn-mstar img{width:17px;height:17px}'
    + '.cn-mgrid{position:relative;z-index:1;flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-content:center;overflow:auto;padding:4px 2px}'
    + '@container (max-width:680px){.cn-mgrid{grid-template-columns:1fr;grid-auto-rows:max-content;align-content:start;gap:8px;padding:4px 2px 10px}.cn-mnode{height:44px}}'
    + '.cn-mroom{position:relative;display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:18px;border:2.5px solid #A66834;background-size:cover;background-position:center;box-shadow:0 8px 20px rgba(48,20,6,.34),inset 0 1.5px 0 rgba(255,244,224,.5);overflow:hidden}'
    + '.cn-mroom::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,248,236,.22),rgba(48,22,8,.28));pointer-events:none}'
    + '.cn-mrh{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 10px;border-radius:11px;background:linear-gradient(180deg,rgba(255,251,242,.95),rgba(246,232,208,.94));border:1.5px solid #C68B53;box-shadow:0 2px 6px rgba(60,26,6,.2)}'
    + '.cn-mrh b{font-size:13.5px;font-weight:800;color:#522B14;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.cn-mrh span{display:inline-flex;align-items:center;gap:3px;font-size:12px;font-weight:800;color:#7A441A;font-variant-numeric:tabular-nums}.cn-mrh img{width:14px;height:14px}'
    + '.cn-mnodes{position:relative;z-index:1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}'
    + '.cn-mnode{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;height:48px;padding:3px 2px;border-radius:13px;border:1.5px solid #B67942;background:linear-gradient(180deg,#FFFDF7,#F5E0BE);color:#522B14;font-family:inherit;font-weight:800;font-size:14px;line-height:1;cursor:pointer;box-shadow:inset 0 1px 0 #fff,0 2px 5px rgba(52,22,6,.28);transition:transform .14s,filter .14s}'
    + '.cn-mnode:hover:not(:disabled){transform:translateY(-1.5px);filter:brightness(1.05)}.cn-mnode:active:not(:disabled){transform:scale(.94)}'
    + '.cn-mnode.is-cur{border-color:#9B5215;background:linear-gradient(180deg,#FFE28B 0%,#E8A245 60%,#C97B2A 100%);color:#FFFDF8;text-shadow:0 1px 1.5px rgba(72,32,6,.45);box-shadow:0 0 0 2.5px rgba(255,232,148,.9),0 4px 10px rgba(62,26,6,.36)}'
    + '.cn-mnode:disabled{opacity:.52;cursor:default;background:rgba(246,234,214,.76);color:#8A6242}'
    + '.cn-mst{display:flex;height:14px;align-items:center;justify-content:center}.cn-mst img{width:14px;height:14px;opacity:.92}'
    + '.cn-over:has(.cn-map) :is(.cn-bar,.cn-toast){visibility:hidden}'
    + '@container (max-height:260px){.cn-door{padding-top:40px}.cn-dcard > .cn-dh{display:none}.cn-over .cn-face i{width:36px;height:36px;border-radius:12px;font-size:18px}.cn-over .cn-face img{width:26px;height:26px}.cn-over .cn-faces{gap:4px}}@container (max-height:340px){.cn-win{padding:50px 8px 8px}.cn-wsnap{display:none}.cn-card{padding:14px 14px 12px;gap:6px}.cn-wrib{margin-top:-26px;padding:4px 16px;font-size:16px}}'
    + '@keyframes cn-in{from{opacity:0;transform:scale(.9)}}'
    + '@keyframes cn-star{0%{opacity:0;transform:scale(.3) rotate(-20deg)}70%{transform:scale(1.18) rotate(6deg)}100%{opacity:1;transform:scale(1) rotate(0)}}'
    + '@media (prefers-reduced-motion:reduce){.cn-card,.cn-wsub img{animation:none}}';
  var ICON = {
    map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5.1 9 3 3 5.02v15.46l6-2.1 6 2.1 6-2.02V3l-6 2.1zm0 13.79-6-2.11V5.11l6 2.11v11.67z"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    hint: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21h6v-1H9zm3-19a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2"/></svg>',
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7"/></svg>',
    on: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4"/></svg>',
    off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z"/></svg>'
  };
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (_e) {} return null; }

  // ── who plays: the door as Konfektes' (mood-gallery-pc.js "Kas spēlē?"): today's radiographers on duty, everyone, or
  // anonymous as the day's animal; each name keeps its own level here and its furthest one in minka-api
  // (/api/catnap/players), so it follows the name to any computer. Unsent levels wait in an outbox until the net is back ──
  var PLAYER = 'minkaCatNapPlayerV1', OUT = 'minkaCatNapOutV1', outBusy = false, boardCache = null;
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nice(n) { n = String(n || '').trim(); return n === n.toLocaleUpperCase('lv') ? n.toLocaleLowerCase('lv').replace(/(^|[\s-])(\S)/g, function (m, a, b) { return a + b.toLocaleUpperCase('lv'); }) : n; }
  function capi() {
    function ready(a) { return a && typeof a.apiFetch === 'function' && a.getToken && a.getToken(); }
    try { if (ready(window.MinkaApi)) return window.MinkaApi; } catch (_e) {}
    try { if (window.parent !== window && ready(window.parent.MinkaApi)) return window.parent.MinkaApi; } catch (_e) {}
    return null;
  }
  function animals() { try { return (window.MinkaAnimals || window.parent.MinkaAnimals)() || []; } catch (_e) { return []; } }
  function initials(name) { var p = String(name || '?').trim().split(/\s+/); return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase(); }
  // a person's picture as Konfektes shows it: their own emoji (a 3D one as its picture), an animal's, else initials
  function pic(name, raw) {
    var a = animals().filter(function (x) { return x.name === name; })[0]; if (a) return esc(a.emoji);
    var e = ''; try { e = (window.MinkaEmoji && window.MinkaEmoji.get(raw || name)) || ''; } catch (_e) {}
    if (!e && raw) { try { var c = document.querySelector(':is(#radiographers-duty, #radiologists-duty) .mk-side-card[data-worker="' + CSS.escape(raw) + '"] .mk-emoji-side'); if (c) e = c.textContent.trim(); } catch (_e) {} }
    var E3 = window.MinkaEmoji3D, id = null; try { id = e && E3 && E3.decode ? E3.decode(e) : null; } catch (_e) {}
    if (id) return '<img alt="" draggable="false" src="' + esc(new URL(E3.url(id, 128), location.href).href) + '">';
    return esc(e.replace(/\uDB40[\uDC00-\uDC7F]/g, '') || initials(name));
  }
  function loadBoard() {
    var a = capi(); if (!a) return Promise.resolve(boardCache || []);
    return a.apiFetch('/api/catnap/players').then(function (r) { return r.json(); }).then(function (d) { return (boardCache = d && d.ok ? d.players : boardCache || []); }, function () { return boardCache || []; });
  }
  function levelOf(name) { var p = (boardCache || []).filter(function (x) { return x.name === name; })[0]; return p ? p.level : 0; }
  var retrySend, retryDelay = 5000;
  function sendOut() {
    clearTimeout(retrySend);
    var a = capi(), q = (store(OUT) || {}).q || [];
    if (!a || outBusy || !q.length) return;
    outBusy = true; var it = q[0];
    a.apiFetch('/api/catnap/players', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(it) }).then(function (r) {
      // kept for another try: no login, too many, the server down; dropped: a request the server will never take
      if (!r.ok && (r.status < 400 || r.status >= 500 || r.status === 401 || r.status === 408 || r.status === 429)) throw new Error('later');
      store(OUT, { q: ((store(OUT) || {}).q || []).filter(function (x) { return !(x.name === it.name && x.level <= it.level); }) }); retryDelay = 5000; outBusy = false; sendOut();
    }).catch(function () {
      outBusy = false;
      retrySend = setTimeout(sendOut, retryDelay);
      retryDelay = Math.min(120000, retryDelay * 2);
    });
  }
  function outbox(name, level) {   // one entry a name, its furthest level
    var q = ((store(OUT) || {}).q || []).filter(function (x) { return x.name !== name || x.level > level; });
    if (!q.some(function (x) { return x.name === name; })) q.push({ name: name, level: level });
    store(OUT, { q: q.slice(-100) }); sendOut();
  }

  function open(o) {
    o = o || {};
    if (!document.getElementById('cn-css')) { var st = document.createElement('style'); st.id = 'cn-css'; st.textContent = CSS; document.head.appendChild(st); }
    var box = document.createElement('div'); box.className = 'cn-over';
    box.innerHTML = '<canvas class="is-grab"></canvas><div class="cn-bar"><span class="cn-title">Kaķu miegs</span><button type="button" class="cn-lv" data-x="map" title="Istabu karte"></button>'
      + '<button type="button" class="cn-b cn-i cn-who" data-x="who"></button>'
      + '<button type="button" class="cn-b cn-i" data-x="sfx"></button>'
      + '<button type="button" class="cn-b cn-i" data-x="again" title="No sākuma" aria-label="Visus kaķus atpakaļ">' + ICON.again + '</button>'
      + '<button type="button" class="cn-b" data-x="hint" title="Padoms" aria-label="Padoms">' + ICON.hint + '<span>Padoms</span></button></div>'
      + '<div class="cn-toast" role="status" aria-live="polite"></div><div class="cn-win"></div>';
    (o.mount || document.body).appendChild(box);
    var cv = box.querySelector('canvas'), g = cv.getContext('2d'), toastEl = box.querySelector('.cn-toast'), winEl = box.querySelector('.cn-win');
    var room = document.createElement('canvas'), rg = room.getContext('2d'), stat = document.createElement('canvas'), sg = stat.getContext('2d');
    var floor = null, fabric = null, propIms = {}, bubIms = {}, fxIms = {}, tagIm = null, cats = [], order = [], fx = [], lv = null, board = null, BW = 0, BH = 0, cell = 128;
    var W = 0, H = 0, DPR = 1, S = 40, ox = 0, oy = 0, rect = null, dirty = true, roomDirty = true, raf = 0, last = 0, closed = false;
    var drag = null, press = null, hover = null, hint = null, won = false, hintsUsed = 0, petFxT = 0, warnUntil = 0, ac = null, master = null, voice = null, sbuf = {}, rus = null, muted = !!store(MUTE), toastT = 0, timers = [];
    setTimeout(function () { if (!closed) audio(); }, 0);   // opened by a click: sounds load now, so the first pickup is heard
    var who = '', saveKey = function () { return SAVE + (who ? '|' + who : ''); };
    var later = function (f, ms) { var t = setTimeout(function () { timers.splice(timers.indexOf(t), 1); if (!closed) f(); }, ms); timers.push(t); return t; };

    function paintBar() {
      var wb = box.querySelector('[data-x="who"]'); wb.innerHTML = who ? pic(who) : '?'; wb.title = wb.ariaLabel = who ? 'Spēlē ' + who + '. Mainīt spēlētāju' : 'Izvēlies spēlētāju';
      box.querySelector('.cn-lv').innerHTML = lv ? '<span class="cn-lv-l">' + lv.n + '. līmenis</span><span class="cn-lv-s">' + lv.n + '. līm.</span><img class="cn-lv-cat" src="' + BASE + 'pill-cat.webp' + V + '" alt="" draggable="false">' : '';
      var s = box.querySelector('[data-x="sfx"]'); s.innerHTML = muted ? ICON.off : ICON.on; s.setAttribute('aria-pressed', String(!muted)); s.title = s.ariaLabel = muted ? 'Skaņa izslēgta' : 'Skaņa ieslēgta';
    }
    function toast(s, ms) { toastEl.textContent = s; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, ms || 2400); }
    function spawnFx(x, y, kind, count) {
      if (LITE && count > 2) count = 2;
      for (var i = 0; i < (count || 1); i++) {
        var ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.5, spd = (0.45 + Math.random() * 0.75) * (S / 64);
        fx.push({ x: x + (Math.random() - 0.5) * S * 0.35, y: y + (Math.random() - 0.5) * S * 0.25, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.45, rot: (Math.random() - 0.5) * 0.4, vrot: (Math.random() - 0.5) * 0.03, s: (0.28 + Math.random() * 0.14) * S, life: 0, max: 520 + Math.random() * 280, kind: kind });
      }
      kick();
    }
    function wishOk(c) {
      if (!c.wish) return true;
      if (!c.at || !lv || !lv.props) return false;
      return c.cells.some(function (p) {
        var x = p[0] + c.at[0], y = p[1] + c.at[1];
        return lv.props.some(function (pr) { return pr.kind === c.wish && Math.abs(x - pr.x) + Math.abs(y - pr.y) === 1; });
      });
    }

    // ── a level: the art for its cats, props & themed room, then the cats laid out beside the rug ──
    function start(L) {
      won = false; hintsUsed = 0; hint = null; drag = null; press = null; fx = []; winEl.innerHTML = '';
      var mp = box.querySelector('.cn-map'); if (mp) mp.remove();
      cats.forEach(function (c) { purr(c, false); });
      return meta().then(function (M) {
        cell = M.cell;
        var roster = M.cats.map(function (d) { return { id: d.id, name: d.name, cells: d.cells, d: d }; });
        var L2 = lv = level(L, roster); board = boardOf(L2.cells); var dm = dims(L2.rugCells || L2.cells); BW = dm[0]; BH = dm[1];
        var flName = L2.room.floor + (LITE ? '-lite.webp' : '.webp');
        var needP = []; (L2.props || []).forEach(function (pr) { if (needP.indexOf(pr.kind) < 0) needP.push(pr.kind); });
        var needB = []; L2.cats.forEach(function (c) { if (c.wish && needB.indexOf(c.wish) < 0) needB.push(c.wish); });
        var loads = [img(flName), img('fabric.webp'), img('rug-tag.webp').catch(function () { return null; })]
          .concat(L2.cats.map(function (c) { return img(c.d.src); }))
          .concat(needP.map(function (k) { return img('prop-' + k + '.webp').catch(function () { return null; }); }))
          .concat(needB.map(function (k) { return img('bub-' + k + '.webp').catch(function () { return null; }); }))
          .concat(FXN.map(function (k) { return img('fx-' + k + '.webp').catch(function () { return null; }); }));
        return Promise.all(loads).then(function (ims) {
          if (closed || lv !== L2) return;
          floor = ims[0]; fabric = ims[1]; tagIm = ims[2];
          var off = 3, saved = store(saveKey()) || {}, keep = saved.lv === L && saved.place || {};
          cats = L2.cats.map(function (c, i) {
            var im = ims[off + i], rr = (L2.r() * 4) | 0, k = keep[c.id];
            var cat = { id: c.id, name: c.name, d: c.d, wish: c.wish || null, img: im, sh: shadowOf(im), base: c.cells, r: k ? k[0] : rr, at: k && k[1] || null, rate: 0.92 + (i % 5) * 0.04, x: 0, y: 0, vx: 0, vy: 0, s: 1, vs: 0, sq: 0, vsq: 0, lean: 0, vlean: 0, ang: 0, vang: 0, drot: 0, vdrot: 0, hop: 0, vhop: 0, live: false };
            cat.cells = rotN(cat.base, cat.r); return cat;
          });
          off += L2.cats.length;
          needP.forEach(function (k, i) { propIms[k] = ims[off + i]; }); off += needP.length;
          needB.forEach(function (k, i) { bubIms[k] = ims[off + i]; }); off += needB.length;
          FXN.forEach(function (k, i) { fxIms[k] = ims[off + i]; });
          if (cats.some(function (c) { return c.at && !fits(c, c.cells, c.at); })) cats.forEach(function (c) { c.at = null; });
          order = cats.slice(); paintBar(); layout(true);
          if (L === 1) toast('Velc uz paklāja. Pieskaries, lai pagrieztu');
          else if (L === 2) toast('Noliec kaķi blakus mantiņai no mākonīša');
          else if (L2.fresh) toast('Jauns kaķis: ' + L2.fresh.name);
          else toast(L2.room.name + ', ' + L + '. līmenis', 1800);
          if (o.test) o.test(api);
        });
      }).catch(function () { toast('Neizdevās ielādēt kaķus'); });
    }
    function keepState() {
      var prev = store(saveKey()) || {};
      var place = {}; cats.forEach(function (c) { place[c.id] = [c.r, c.at]; });
      store(saveKey(), { lv: lv.n, place: place, best: Math.max(lv.n, prev.best || 1) });
    }

    // ── layout: the rug as large as it can be with every cat beside it at a fixed tray scale ──
    var lastTraySide;
    function layout(snap) {
      var r = cv.getBoundingClientRect(); rect = r; if (!r.width || !r.height || !lv) return;
      W = r.width; H = r.height; DPR = Math.min(LITE ? 1.5 : 2, window.devicePixelRatio || 1);
      cv.width = stat.width = room.width = Math.round(W * DPR); cv.height = stat.height = room.height = Math.round(H * DPR);
      var top = W <= 520 ? 74 : 62, pad = W <= 520 ? 9 : 12, GAP = 0.35, RIM = 0.45, best = null;
      [0.85, 0.72, 0.6].forEach(function (ts) {
        [1, 2].forEach(function (k) {   // the cats in k columns on each side of the rug
          var cols = []; for (var i = 0; i < 2 * k; i++) cols.push({ h: 0, w: 0, list: [] });
          cats.slice().sort(function (a, b) { return dims(b.base)[1] - dims(a.base)[1]; }).forEach(function (c) {
            var d = dims(c.base), tall = d[1] >= d[0] ? d : [d[1], d[0]], col = cols.reduce(function (m, x) { return x.h < m.h ? x : m; }, cols[0]);
            col.list.push({ c: c, w: tall[0], h: tall[1], rr: d[1] >= d[0] ? 0 : 1 }); col.h += tall[1] + GAP; col.w = Math.max(col.w, tall[0]);
          });
          var cw = cols.reduce(function (s, x) { return s + x.w * ts + GAP; }, 0), ch = Math.max.apply(null, cols.map(function (x) { return (x.h - GAP) * ts; }));
          var s1 = Math.min((W - 2 * pad) / (BW + 2 * RIM + cw + GAP), (H - top - pad) / Math.max(BH + 2 * RIM, ch));
          var sc = s1 * (0.7 + 0.3 * ts); if (!best || sc > best.sc) best = { sc: sc, S: s1, ts: ts, side: true, cols: cols, k: k };
        });
        [1, 2].forEach(function (k) {   // the cats in k rows under the rug
          var rows = []; for (var i = 0; i < k; i++) rows.push({ h: 0, w: 0, list: [] });
          cats.slice().sort(function (a, b) { return dims(b.base)[0] - dims(a.base)[0]; }).forEach(function (c) {
            var d = dims(c.base), wide = d[0] >= d[1] ? d : [d[1], d[0]], row = rows.reduce(function (m, x) { return x.w < m.w ? x : m; }, rows[0]);
            row.list.push({ c: c, w: wide[0], h: wide[1], rr: d[0] >= d[1] ? 0 : 1 }); row.w += wide[0] + GAP; row.h = Math.max(row.h, wide[1]);
          });
          var rw = Math.max.apply(null, rows.map(function (x) { return (x.w - GAP) * ts; })), rh = rows.reduce(function (s, x) { return s + x.h * ts + GAP; }, 0);
          var s2 = Math.min((W - 2 * pad) / Math.max(BW + 2 * RIM, rw), (H - top - pad) / (BH + 2 * RIM + rh));
          var sc = s2 * (0.7 + 0.3 * ts); if (!best || sc > best.sc) best = { sc: sc, S: s2, ts: ts, side: false, rows: rows, k: k };
        });
      });
      S = Math.max(16, Math.min(LITE ? 96 : 120, Math.floor(best.S))); var ts = best.ts, cy = top + (H - top - pad) / 2;
      var changedSide = best.side !== lastTraySide;
      lastTraySide = best.side;
      if (best.side) {
        var cols = best.cols, k = best.k, totalW = (BW + 2 * RIM) * S + cols.reduce(function (s, x) { return s + (x.w * ts + GAP) * S; }, 0), x = (W - totalW) / 2;
        cols.forEach(function (col, i) {
          if (i === k) { ox = Math.round(x + RIM * S); x += (BW + 2 * RIM) * S; }
          var cx = x + (col.w * ts * S) / 2, y = cy - (col.h - GAP) * ts * S / 2;
          col.list.forEach(function (e) { e.c.home = { x: cx, y: y + e.h * ts * S / 2, r: e.rr, ts: ts }; y += (e.h + GAP) * ts * S; });
          x += (col.w * ts + GAP) * S;
        });
        oy = Math.round(cy - BH * S / 2);
      } else {
        var rows = best.rows, rh = rows.reduce(function (s, x) { return s + x.h * ts * S + GAP * S; }, 0), y0 = top + ((H - top - pad) - (BH + 2 * RIM) * S - rh) / 2;
        ox = Math.round((W - BW * S) / 2); oy = Math.round(y0 + RIM * S); var y = y0 + (BH + 2 * RIM) * S + GAP * S;
        rows.forEach(function (row) {
          var x = (W - (row.w - GAP) * ts * S) / 2;
          row.list.forEach(function (e) { e.c.home = { x: x + e.w * ts * S / 2, y: y + row.h * ts * S / 2, r: e.rr, ts: ts }; x += (e.w + GAP) * ts * S; });
          y += (row.h * ts + GAP) * S;
        });
      }
      // a cat in the tray lies the way its place there was made for (its turn kept relative to its own picture)
      cats.forEach(function (c) {
        if ((snap || changedSide) && !c.at && !(drag && drag.c === c) && c.home && (c.r % 2) !== c.home.r) { c.r = c.r - (c.r % 2) + c.home.r; c.cells = rotN(c.base, c.r); }
        var t = target(c); if (snap || !c.live) { c.x = t.x; c.y = t.y; c.s = t.s; c.vx = c.vy = c.vs = 0; }
      });
      roomDirty = dirty = true; kick();
    }
    function target(c) {
      var d = dims(c.cells);
      if (drag && drag.c === c) return { x: drag.x + drag.ox, y: drag.y + drag.oy, s: LITE ? 1.02 : 1.09 };
      if (c.at) return { x: ox + (c.at[0] + d[0] / 2) * S, y: oy + (c.at[1] + d[1] / 2) * S, s: 1 };
      return { x: c.home.x, y: c.home.y, s: c.home.ts };
    }

    // ── drawing: the room and props cached, then the cats, their thought bubbles and the little effects ──
    function paintRoom() {
      var q = rg; q.setTransform(DPR, 0, 0, DPR, 0, 0); q.clearRect(0, 0, W, H);
      var fw = floor.width, fh = floor.height, k = Math.max(W / fw, H / fh);
      var dx = (W - fw * k) * (W < H * 1.45 ? 0.14 : 0.5), dy = (H - fh * k) * 0.42;
      q.drawImage(floor, 0, 0, fw, fh, dx, dy, fw * k, fh * k);
      var rCells = lv.rugCells || lv.cells, rBoard = boardOf(rCells);
      var L = loops(rCells).map(function (lp) { return lp.map(function (p) { return [ox + p[0] * S, oy + p[1] * S]; }); });
      var path = function (d, r) { q.beginPath(); L.forEach(function (lp) { rounded(q, grow(lp, d), r); }); };
      var pat = q.createPattern(fabric, 'repeat'), fk = Math.max(0.32, S / 210); if (pat.setTransform) pat.setTransform(new DOMMatrix([fk, 0, 0, fk, ox, oy]));
      // 1. Soft floor drop shadow
      q.save(); q.filter = LITE ? 'none' : 'blur(' + Math.round(S * 0.13) + 'px)'; q.translate(S * 0.04, S * 0.09); path(S * 0.43, S * 0.41); q.fillStyle = 'rgba(66,26,6,' + (LITE ? 0.2 : 0.34) + ')'; q.fill(); q.restore();
      // 2. Cute stitched cream woven cat-face fabric tag sewn onto the bottom-right outer edge
      var tagCell = null;
      rCells.forEach(function (p) { if (!rBoard.has(p[0] + 1, p[1]) && (!tagCell || p[1] > tagCell[1] || (p[1] === tagCell[1] && p[0] > tagCell[0]))) tagCell = p; });
      if (tagCell && S >= 28) {
        var tx = ox + (tagCell[0] + 1) * S + S * 0.34, ty = oy + (tagCell[1] + 0.5) * S, th = S * 0.4, tw = tagIm ? th * tagIm.width / tagIm.height : 0;
        if (tagIm) {
          q.save(); q.shadowColor = 'rgba(66,26,6,.26)'; q.shadowBlur = 4; q.shadowOffsetY = 2;
          q.drawImage(tagIm, tx - S * 0.04, ty - th / 2, tw, th); q.restore();
        }
      }
      // 3. Thick warm cream-piped outer rim
      var rimG = q.createLinearGradient(ox, oy, ox + BW * S, oy + BH * S);
      rimG.addColorStop(0, '#FAF0E0'); rimG.addColorStop(0.55, '#EFE0C9'); rimG.addColorStop(1, '#D8C0A2');
      path(S * 0.43, S * 0.41); q.fillStyle = rimG; q.fill();
      q.lineWidth = Math.max(1, S * 0.018); q.strokeStyle = 'rgba(112,56,24,.32)'; q.stroke();
      // 4. Quilted woven border band (tinted softly per room theme)
      path(S * 0.34, S * 0.34); q.fillStyle = pat; q.fill(); q.fillStyle = (lv.room && lv.room.tint) || 'rgba(155,46,34,.18)'; q.fill();
      path(S * 0.34, S * 0.34); q.save(); q.clip(); q.lineWidth = S * 0.07; q.strokeStyle = 'rgba(255,236,220,.26)'; q.translate(-S * 0.02, -S * 0.025); path(S * 0.33, S * 0.33); q.stroke(); q.restore();
      q.setLineDash([S * 0.085, S * 0.06]); q.lineCap = 'round';
      q.lineWidth = Math.max(1, S * 0.026); q.strokeStyle = 'rgba(105,34,20,.24)'; q.save(); q.translate(0, 1); path(S * 0.24, S * 0.26); q.stroke(); q.restore();
      q.strokeStyle = 'rgba(255,247,238,.9)'; path(S * 0.24, S * 0.26); q.stroke(); q.setLineDash([]);
      // 5. Inner quilted mat body + warm room light
      path(S * 0.14, S * 0.2); q.fillStyle = pat; q.fill();
      if (lv.room && lv.room.id === 'evening') { q.fillStyle = 'rgba(84,22,48,.10)'; q.fill(); }
      var lg = q.createLinearGradient(ox + BW * S, oy, ox, oy + BH * S);
      lg.addColorStop(0, 'rgba(255,244,218,.14)'); lg.addColorStop(0.55, 'rgba(255,232,216,.02)'); lg.addColorStop(1, 'rgba(100,28,18,.11)');
      q.fillStyle = lg; q.fill();
      q.lineWidth = Math.max(1, S * 0.022); q.strokeStyle = 'rgba(118,38,26,.22)'; path(S * 0.14, S * 0.2); q.stroke();
      // 6. Puffy 3D quilted pillow cells (light cream-patch contrast on prop cells so obstacles/items read in 0.2s!)
      var propMap = {}; (lv.props || []).forEach(function (pr) { propMap[pr.x + ',' + pr.y] = pr; });
      rCells.forEach(function (p) {
        var cx = ox + p[0] * S, cy = oy + p[1] * S, padC = S * 0.045, cw = S - padC * 2, pr = propMap[p[0] + ',' + p[1]];
        q.strokeStyle = 'rgba(116,36,24,.18)'; q.lineWidth = Math.max(1, S * 0.024);
        q.beginPath(); q.roundRect(cx + 0.5, cy + 0.5, S - 1, S - 1, S * 0.06); q.stroke();
        if (pr) {
          q.fillStyle = pr.type === 'target' ? 'rgba(255,246,226,.54)' : 'rgba(244,226,204,.38)';
          q.beginPath(); q.roundRect(cx + padC, cy + padC, cw, cw, S * 0.12); q.fill();
        }
        var pg = q.createLinearGradient(cx + padC, cy + padC, cx + S - padC, cy + S - padC);
        pg.addColorStop(0, 'rgba(255,246,236,.20)'); pg.addColorStop(0.45, 'rgba(255,236,224,.02)'); pg.addColorStop(1, 'rgba(112,34,22,.16)');
        q.fillStyle = pg; q.beginPath(); q.roundRect(cx + padC, cy + padC, cw, cw, S * 0.1); q.fill();
        var sp = S * 0.095, sw = S - sp * 2;
        q.setLineDash([S * 0.065, S * 0.05]); q.lineWidth = Math.max(1, S * 0.021);
        q.strokeStyle = 'rgba(105,34,20,.18)'; q.beginPath(); q.roundRect(cx + sp, cy + sp + 0.8, sw, sw, S * 0.08); q.stroke();
        q.strokeStyle = 'rgba(255,246,238,.82)'; q.beginPath(); q.roundRect(cx + sp, cy + sp, sw, sw, S * 0.08); q.stroke();
      });
      q.setLineDash([]); q.lineCap = 'butt';
      // 7. Physical 3D clay props sitting on their rug cells (potted succulent, sock, fish, pillow, yarn ball)
      (lv.props || []).forEach(function (pr) {
        var im = propIms[pr.kind]; if (!im) return;
        var px = ox + (pr.x + 0.5) * S, py = oy + (pr.y + 0.5) * S, maxD = S * 0.84;
        var sc = Math.min(maxD / im.width, maxD / im.height), pw = im.width * sc, ph = im.height * sc;
        q.save();
        q.fillStyle = 'rgba(62,24,6,.24)';
        q.beginPath(); q.ellipse(px + S * 0.03, py + ph * 0.34, pw * 0.4, ph * 0.16, 0, 0, Math.PI * 2); q.fill();
        q.drawImage(im, px - pw / 2, py - ph / 2 - S * 0.02, pw, ph);
        q.restore();
      });
      if (!LITE) {
        q.save();
        var sg2 = q.createLinearGradient(W * 0.55, 0, W, H * 0.72);
        sg2.addColorStop(0, 'rgba(255,244,210,0)'); sg2.addColorStop(0.55, 'rgba(255,240,196,.08)'); sg2.addColorStop(1, 'rgba(255,236,184,.02)');
        q.fillStyle = sg2; q.fillRect(0, 0, W, H); q.restore();
      }
      roomDirty = false;
    }
    function drawCat(q, c, t) {
      var k = (S / cell) * c.s, bx = (c.d.body[0] + c.d.body[2]) / 2, by = (c.d.body[1] + c.d.body[3]) / 2, held = drag && drag.c === c;
      var sp = Math.hypot(c.vx, c.vy), a = Math.atan2(c.vy, c.vx), st = LITE ? 0 : Math.min(0.14, sp * 0.005), breathe = c.petting && !LITE ? Math.sin(t / 115) * 0.026 : 0;
      var shape = function (dx, dy) {
        q.translate(c.x + dx, c.y + c.hop + dy);
        if (st) { q.rotate(a); q.scale(1 + st, 1 - st * 0.58); q.rotate(-a); }
        q.scale(1 + c.sq + breathe, 1 - c.sq - breathe * 0.65);
        if (c.lean) q.transform(1, 0, c.lean, 1, 0, 0);
        q.rotate(c.r * Math.PI / 2 + c.ang + (c.drot || 0)); q.scale(k, k);
      };
      var lift = held ? 1 : Math.min(1, -c.hop / (S * 0.3));
      q.save(); q.globalAlpha = 0.34 - lift * 0.12; shape(S * (0.04 + lift * 0.11), S * (0.07 + lift * 0.18)); q.drawImage(c.sh, -bx - c.sh.pad, -by - c.sh.pad); q.restore();
      q.save(); shape(0, 0); q.drawImage(c.img, -bx, -by); q.restore();
    }
    function drawBubble(q, c, t) {
      if (!c.wish || S < 24) return;
      var im = bubIms[c.wish]; if (!im) return;
      var ok = wishOk(c), d = dims(c.cells), hc = c.cells[c.d.head || 0];
      var hx = c.x + (hc[0] + 0.5 - d[0] / 2) * S * c.s, hy = c.y + c.hop + (hc[1] + 0.5 - d[1] / 2) * S * c.s;
      var bw = Math.max(30, Math.min(54, S * 0.68)), bh = bw * (im.height / im.width);
      var bx = hx + (hx < W * 0.52 ? S * 0.36 : -S * 0.36), by = hy - S * 0.44;
      bx = Math.max(bw * 0.55 + 8, Math.min(W - bw * 0.55 - 8, bx));
      by = Math.max(54 + bh * 0.5, Math.min(H - bh * 0.5 - 8, by));
      q.save();
      if (ok && fxIms.heart) {
        var hs = Math.max(18, Math.min(28, S * 0.34));
        q.shadowColor = 'rgba(180,45,60,.32)'; q.shadowBlur = 6;
        q.drawImage(fxIms.heart, bx - hs / 2, by - hs / 2, hs, hs * (fxIms.heart.height / fxIms.heart.width));
      } else {
        var pulse = (c.at && !ok && t < warnUntil) ? 1 + 0.08 * Math.sin(t / 150) : 1;
        q.translate(bx, by); q.scale(pulse, pulse);
        q.shadowColor = (c.at && !ok) ? 'rgba(225,85,48,.55)' : 'rgba(66,28,8,.28)';
        q.shadowBlur = (c.at && !ok) ? 10 : 5; q.shadowOffsetY = 2;
        q.drawImage(im, -bw / 2, -bh / 2, bw, bh);
      }
      q.restore();
    }
    function render(t) {
      if (!W || !lv) return;
      if (roomDirty) paintRoom();
      if (dirty) {
        sg.setTransform(1, 0, 0, 1, 0, 0); sg.drawImage(room, 0, 0); sg.setTransform(DPR, 0, 0, DPR, 0, 0);
        order.forEach(function (c) { if (!c.live) drawCat(sg, c, t); });
        order.forEach(function (c) { if (!c.live && c.wish && !(c.at && !wishOk(c))) drawBubble(sg, c, t); });
        dirty = false;
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(stat, 0, 0); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      // Highlight desired target prop when dragging its wishing cat or when a placed cat's wish isn't met yet
      var activeWish = (drag && drag.c.wish) ? drag.c.wish : null;
      (lv.props || []).forEach(function (pr) {
        if (pr.type !== 'target') return;
        var warn = cats.some(function (c) { return c.at && c.wish === pr.kind && !wishOk(c); });
        if (activeWish === pr.kind || warn) {
          var al = t < warnUntil || activeWish ? 0.42 + 0.38 * Math.sin(t / 160) : 0.7;   // pulses for a moment, then holds still (no frames while idle)
          g.save(); g.lineWidth = Math.max(2.5, S * 0.055);
          g.strokeStyle = warn ? 'rgba(255,146,84,' + al + ')' : 'rgba(255,228,118,' + al + ')';
          g.beginPath(); g.roundRect(ox + pr.x * S + S * 0.05, oy + pr.y * S + S * 0.05, S * 0.9, S * 0.9, S * 0.14); g.stroke(); g.restore();
        }
      });
      if (drag) { var at = placeFor(drag.c); if (at) { g.fillStyle = 'rgba(255,244,224,.46)'; drag.c.cells.forEach(function (p) { g.beginPath(); g.roundRect(ox + (p[0] + at[0]) * S + S * 0.06, oy + (p[1] + at[1]) * S + S * 0.06, S * 0.88, S * 0.88, S * 0.12); g.fill(); }); } }
      if (hint && hint.cells) { var al2 = 0.48 + 0.36 * Math.sin(t / 170); g.lineWidth = Math.max(2, S * 0.055); g.strokeStyle = 'rgba(255,245,204,' + al2 + ')'; hint.cells.forEach(function (p) { g.beginPath(); g.roundRect(ox + p[0] * S + S * 0.09, oy + p[1] * S + S * 0.09, S * 0.82, S * 0.82, S * 0.14); g.stroke(); }); }
      order.forEach(function (c) { if (c.live) drawCat(g, c, t); });
      order.forEach(function (c) { if (c.wish && (c.live || (c.at && !wishOk(c)))) drawBubble(g, c, t); });
      // the little effects: hearts, sparkles, stars
      fx.forEach(function (p) {
        var im = fxIms[p.kind]; if (!im) return;
        var u = p.life / p.max, al3 = u < 0.2 ? u / 0.2 : Math.max(0, 1 - (u - 0.2) / 0.8), sc = u < 0.22 ? 0.5 + 0.65 * (u / 0.22) : 1.15 - 0.25 * u;
        var pw = p.s * sc, ph = pw * (im.height / im.width);
        g.save(); g.globalAlpha = al3; g.translate(p.x, p.y); g.rotate(p.rot); g.drawImage(im, -pw / 2, -ph / 2, pw, ph); g.restore();
      });
    }
    // springs: the place follows the hand with a little lag, the body leans and turns with the move and settles
    function step(dt) {
      var any = false, n = Math.min(4, Math.max(1, Math.round(dt / 16.7))), now = performance.now();
      cats.forEach(function (c) {
        var t = target(c), held = drag && drag.c === c, was = c.live;
        for (var i = 0; i < n; i++) {
          var kk = held ? 0.36 : 0.22, dmp = held ? 0.60 : 0.66;
          c.vx = c.vx * dmp + (t.x - c.x) * kk; c.vy = c.vy * dmp + (t.y - c.y) * kk; c.x += c.vx; c.y += c.vy;
          c.vs = c.vs * 0.68 + (t.s - c.s) * 0.24; c.s += c.vs;
          c.vsq = c.vsq * 0.78 - c.sq * 0.22; c.sq += c.vsq;
          if (!LITE) {
            c.vlean = c.vlean * 0.70 + (Math.max(-0.24, Math.min(0.24, -c.vx * 0.013)) - c.lean) * 0.25; c.lean += c.vlean;
            var wantRot = held ? Math.max(-0.14, Math.min(0.14, c.vx * 0.008)) : 0;
            c.vdrot = (c.vdrot || 0) * 0.72 + (wantRot - (c.drot || 0)) * 0.22; c.drot = (c.drot || 0) + c.vdrot;
          }
          c.vang = c.vang * 0.64 - c.ang * 0.26; c.ang += c.vang;
          if (c.hop < 0 || c.vhop) { c.vhop += S * 0.013; c.hop += c.vhop; if (c.hop >= 0) { c.hop = 0; c.vhop = Math.abs(c.vhop) > S * 0.02 ? -c.vhop * 0.28 : 0; } }
        }
        if (c.petting && now - petFxT > 420) { petFxT = now; spawnFx(c.x, c.y - S * 0.25, Math.random() < 0.6 ? 'heart' : 'sparkle', 1); }
        var moving = Math.abs(c.vx) + Math.abs(c.vy) > 0.04 || Math.abs(t.x - c.x) + Math.abs(t.y - c.y) > 0.1 || Math.abs(c.vs) + Math.abs(t.s - c.s) > 0.001
          || Math.abs(c.sq) + Math.abs(c.vsq) > 0.0008 || Math.abs(c.lean) + Math.abs(c.vlean) > 0.001 || Math.abs(c.ang) + Math.abs(c.vang) > 0.001 || Math.abs(c.drot || 0) + Math.abs(c.vdrot || 0) > 0.001 || c.hop || c.vhop;
        c.live = !!(held || moving || c.petting || (c.shakeUntil && c.shakeUntil > now));
        if (c.shakeUntil > now) c.lean = Math.sin(now / 26) * 0.14 * (c.shakeUntil - now) / 500;
        if (!c.live) { c.x = t.x; c.y = t.y; c.s = t.s; c.vx = c.vy = c.vs = c.sq = c.vsq = c.lean = c.vlean = c.ang = c.vang = c.drot = c.vdrot = 0; }
        if (was !== c.live) dirty = true;
        if (c.live) any = true;
      });
      for (var fi = fx.length - 1; fi >= 0; fi--) {
        var fp = fx[fi]; fp.life += dt;
        fp.x += fp.vx * (dt / 16.7); fp.y += fp.vy * (dt / 16.7); fp.vy *= 0.97; fp.rot += fp.vrot * (dt / 16.7);
        if (fp.life >= fp.max) fx.splice(fi, 1);
      }
      var pulsing = now < warnUntil;
      if (hint && now > hint.until) { hint = null; }
      return any || !!hint || fx.length > 0 || pulsing;
    }
    function frame(now) {
      raf = 0; if (closed) return;
      var dt = last ? Math.min(50, now - last) : 16.7; last = now;
      var more = step(dt); render(now);
      if (more) raf = requestAnimationFrame(frame); else last = 0;
    }
    function kick() { if (!raf && !closed) raf = requestAnimationFrame(frame); }

    // ── rules ──
    function fits(c, cells, at) {
      return cells.every(function (p) {
        var x = p[0] + at[0], y = p[1] + at[1];
        return board.has(x, y) && !cats.some(function (o2) { return o2 !== c && o2.at && o2.cells.some(function (q2) { return q2[0] + o2.at[0] === x && q2[1] + o2.at[1] === y; }); });
      });
    }
    function placeFor(c) {   // the nearest place it fits from where the hand holds it (not the lagging body), forgiving by most of a cell
      var d = dims(c.cells), t = target(c), fx = (t.x - ox) / S - d[0] / 2, fy = (t.y - oy) / S - d[1] / 2, best = null;
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (o2) {
        var a = [Math.floor(fx) + o2[0], Math.floor(fy) + o2[1]], dd = Math.hypot(a[0] - fx, a[1] - fy);
        if (dd > 0.7 || (best && best.d <= dd)) return;
        if (fits(c, c.cells, a)) best = { at: a, d: dd };
      });
      return best && best.at;
    }
    function snapRug() {
      try {
        var pad = Math.round(S * 0.56);
        var sx = Math.max(0, Math.round((ox - pad) * DPR)), sy = Math.max(0, Math.round((oy - pad) * DPR));
        var sw = Math.min(stat.width - sx, Math.round((BW * S + pad * 2) * DPR)), sh = Math.min(stat.height - sy, Math.round((BH * S + pad * 2) * DPR));
        if (sw < 10 || sh < 10) return '';
        var tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh;
        tmp.getContext('2d').drawImage(stat, sx, sy, sw, sh, 0, 0, sw, sh);
        return tmp.toDataURL('image/webp', 0.86);
      } catch (_e) { return ''; }
    }
    function done() {
      if (won || !cats.every(function (c) { return c.at; })) return;
      var badWish = cats.filter(function (c) { return !wishOk(c); });
      if (badWish.length) {
        var bw = badWish[0]; bw.shakeUntil = performance.now() + 520; warnUntil = bw.shakeUntil + 1800; bw.live = true; dirty = true; kick();
        toast(bw.name + ' grib gulēt blakus savai mantiņai'); return;
      }
      won = true; hint = null; keepState();
      var s = store(saveKey()) || {};
      store(saveKey(), { lv: lv.n + 1, place: {}, best: Math.max(lv.n + 1, s.best || 1) });
      if (who) outbox(who, lv.n + 1);
      cats.forEach(function (c, i) {
        later(function () {
          c.vhop = -S * 0.12; c.hop = -0.01; c.vsq = 0.08;
          spawnFx(c.x, c.y - S * 0.2, i % 2 ? 'heart' : 'sparkle', 2);
          kick();
        }, 100 + i * 105);
      });
      later(function () { sfx('win'); }, 220);
      later(function () {
        // Ensure every cat is cleanly settled onto stat before snapshotting the completed rug
        cats.forEach(function (c) { var tt = target(c); c.x = tt.x; c.y = tt.y; c.s = tt.s; c.hop = c.sq = c.lean = c.ang = c.drot = 0; c.live = false; });
        dirty = true; render(performance.now());
        var snap = snapRug();
        winEl.innerHTML = '<div class="cn-card">'
          + '<div class="cn-wrib">Līmenis pabeigts!</div>'
          + '<div class="cn-wsub"><img src="' + BASE + 'fx-star.webp' + V + '" alt=""><span>' + lv.room.name + ', ' + lv.n + '. līmenis</span></div>'
          + (snap ? '<div class="cn-wsnap"><img class="cn-wsimg" src="' + snap + '" alt="">'
            + '<img class="cn-wdeco d1" src="' + BASE + 'fx-heart.webp' + V + '" alt="">'
            + '<img class="cn-wdeco d2" src="' + BASE + 'fx-sparkle.webp' + V + '" alt="">'
            + '<img class="cn-wdeco d3" src="' + BASE + 'fx-star.webp' + V + '" alt="">'
            + '<img class="cn-wdeco d4" src="' + BASE + 'fx-heart.webp' + V + '" alt=""></div>' : '')
          + '<div class="cn-wact">'
          + '<button type="button" class="cn-wbtn" data-w="replay" title="Spēlēt vēlreiz" aria-label="Spēlēt vēlreiz">' + ICON.again + '</button>'
          + '<button type="button" class="cn-go" data-w="next">' + ICON.play + 'Tālāk</button>'
          + '<button type="button" class="cn-wbtn" data-w="map" title="Istabu karte" aria-label="Istabu karte">' + ICON.map + '</button>'
          + '</div></div>';
        winEl.querySelector('[data-w="next"]').addEventListener('click', function () { sfx('next'); start(lv.n + 1); });
        winEl.querySelector('[data-w="replay"]').addEventListener('click', function () { sfx('ui'); start(lv.n); });
        winEl.querySelector('[data-w="map"]').addEventListener('click', function () { sfx('ui'); openMap(); });
        winEl.querySelector('[data-w="next"]').focus({ preventScroll: true });
      }, 1100 + cats.length * 105);
    }

    // ── hands: the box's place is read once a press, not on every move ──
    function local(e) { return { x: e.clientX - rect.left, y: e.clientY - rect.top }; }
    function hit(pt) {
      for (var i = order.length - 1; i >= 0; i--) {
        var c = order[i], d = dims(c.cells), lx = (pt.x - c.x) / (S * c.s) + d[0] / 2, ly = (pt.y - c.y - c.hop) / (S * c.s) + d[1] / 2, cx = Math.floor(lx), cy = Math.floor(ly);
        for (var j = 0; j < c.cells.length; j++) if (c.cells[j][0] === cx && c.cells[j][1] === cy) return { c: c, i: j };
      }
      return null;
    }
    function toTop(c) { order.splice(order.indexOf(c), 1); order.push(c); }
    function turn(c, i) {
      var cells = rot(c.cells);
      if (c.at) {   // on the rug: turned about the touched cell if it still fits there, else where it was, else to its place
        var a = [c.at[0] + c.cells[i][0] - cells[i][0], c.at[1] + c.cells[i][1] - cells[i][1]];
        c.at = fits(c, cells, a) ? a : fits(c, cells, c.at) ? c.at : null;
        if (!c.at) purr(c, false);
      }
      sfx('turn'); c.r = (c.r + 1) % 4; c.cells = cells; c.ang -= Math.PI / 2; c.vsq += 0.085; c.live = true; dirty = true;
      spawnFx(c.x, c.y - S * 0.15, 'sparkle', 2);
      keepState(); kick(); done();
    }
    function drop() {
      var c = drag.c, at = placeFor(c); drag = null; cv.classList.remove('is-drag'); rustle(-1);
      if (at) {
        c.at = at; c.vsq = 0.13; c.vhop = -S * 0.048; c.hop = -0.01; sfx('place');
        var tt = target(c);
        if (c.wish) {
          if (wishOk(c)) {
            c.vhop = -S * 0.085;
            spawnFx(tt.x, tt.y - S * 0.2, 'heart', 3); spawnFx(tt.x, tt.y - S * 0.1, 'sparkle', 2); spawnFx(tt.x, tt.y - S * 0.3, 'star', 1);
          } else {
            c.shakeUntil = performance.now() + 460; warnUntil = c.shakeUntil + 1800;
          }
        } else {
          spawnFx(tt.x, tt.y - S * 0.2, 'heart', 1); spawnFx(tt.x, tt.y - S * 0.1, 'sparkle', 2);
        }
      } else { c.at = null; c.vsq = 0.07; sfx('miss'); purr(c, false); }
      dirty = true; keepState(); kick(); done();
    }
    function onDown(e) {
      if (won || !lv) return;
      rect = cv.getBoundingClientRect(); audio();
      if (drag && e.button === 2) { turn(drag.c, drag.i); e.preventDefault(); return; }   // a right click while held turns it
      var pt = local(e), h = hit(pt); if (!h) return;
      press = { c: h.c, i: h.i, x0: pt.x, y0: pt.y, t0: performance.now(), id: e.pointerId, moved: false };
      try { cv.setPointerCapture(e.pointerId); } catch (_e) {}
      if (e.pointerType !== 'mouse') press.timer = later(function () { if (press && !press.moved) { press.pet = true; pet(press.c, true); } }, 450);   // a finger held still strokes
    }
    function onMove(e) {
      if (!rect) return;
      var pt = local(e);
      if (press && press.id === e.pointerId) {
        if (!press.moved && !press.pet && Math.hypot(pt.x - press.x0, pt.y - press.y0) > 6) {
          press.moved = true; clearTimeout(press.timer);
          var c = press.c; if (c.petting) pet(c, false);
          var k = 1 / c.s;   // the grabbed spot stays under the hand as the cat grows to its full size
          drag = { c: c, i: press.i, x: pt.x, y: pt.y, ox: (c.x - pt.x) * k, oy: (c.y - pt.y) * k }; c.at = null; toTop(c); cv.classList.add('is-drag');
          c.vsq = -0.10; sfx('pickup'); hint = null; dirty = true; drag.t = performance.now();
        }
        if (drag) {
          var now2 = performance.now(), dt = Math.max(8, now2 - (drag.t || now2));
          rustle(Math.hypot(pt.x - drag.x, pt.y - drag.y) / dt); drag.t = now2;
          drag.x = pt.x; drag.y = pt.y; kick();
        }
        return;
      }
      if (e.pointerType !== 'mouse' || won) return;
      // a stroke with the mouse over a cat: a small squish, then it purrs while the hand moves and quiets slowly after it rests
      var h = hit(pt), c2 = h ? h.c : null, now = performance.now();
      if (hover && hover.c !== c2) { pet(hover.c, false); hover = null; }
      if (!c2) return;
      if (!hover) { hover = { c: c2, path: 0, x: pt.x, y: pt.y, t: now }; if (!LITE) { c2.vsq = Math.max(c2.vsq, 0.036); c2.live = true; kick(); } }
      hover.path += Math.hypot(pt.x - hover.x, pt.y - hover.y); hover.x = pt.x; hover.y = pt.y;
      if (now - hover.t > 400) { hover.path *= 0.5; hover.t = now; }
      if (hover.path > 40 && !c2.petting) pet(c2, true);
      clearTimeout(hover.stop); var hv = hover; hover.stop = later(function () { if (hover === hv) { pet(hv.c, false); hover = null; } }, 450);
    }
    function onUp(e) {
      if (!press || press.id !== e.pointerId) return;
      clearTimeout(press.timer); var p = press; press = null;
      if (p.pet) { pet(p.c, false); return; }
      if (drag) { drop(); return; }
      if (!p.moved && performance.now() - p.t0 < 400) turn(p.c, p.i);
    }
    function onCancel(e) { if (drag) { drag.x = -1e4; drop(); } if (press) { clearTimeout(press.timer); if (press.pet) pet(press.c, false); } press = null; }
    function onLeave() { if (hover) { pet(hover.c, false); hover = null; } }
    function onMenu(e) { e.preventDefault(); }
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onCancel); cv.addEventListener('pointerleave', onLeave); cv.addEventListener('contextmenu', onMenu);

    // ── sound: one real purr (assets/catnap/purr-0.opus, decoded once), one voice at a time: a new purr takes over from the
    // last with a short fade, a stopped stroke dies away slowly; nothing runs between sounds ──
    function audio() {
      if (muted || ac) { if (ac && ac.state === 'suspended') ac.resume(); return ac; }
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination); loadPurrs(ac); loadSfx(); } catch (_e) { ac = null; }
      return ac;
    }
    function pet(c, on) {
      if (!!c.petting === on) return;
      c.petting = on; purr(c, on, 0.55); if (on) c.vsq = 0.03;
      c.live = true; dirty = true; kick();
    }
    function fade(v, sec) {
      var g = v.gain.gain, t = ac.currentTime; clearTimeout(v.end); clearTimeout(v.kill);
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t, sec / 4);
      v.kill = setTimeout(function () { if (voice === v) voice = null; try { if (v.src) v.src.stop(); } catch (_e) {} v.gain.disconnect(); }, sec * 1000 + 100);
    }
    // on: this cat purrs at vol (for hold ms, then dies away); off: its purr dies away, if it is the one purring
    function purr(c, on, vol, hold) {
      if (!ac || !master || !PURRS) return;
      if (!on) { if (voice && voice.c === c && !voice.off) { voice.off = true; fade(voice, 1.8); } return; }
      if (muted) return;
      vol = vol || 0.8;
      if (voice && voice.c !== c) { fade(voice, 0.25); voice = null; }
      if (voice) {   // the same cat, even while it dies away: louder or softer, the same breath goes on (no new start)
        clearTimeout(voice.end); clearTimeout(voice.kill); voice.off = false; voice.want = vol;
        if (voice.src) { var g = voice.gain.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(vol, t + 0.3); }
      } else {
        var v = voice = { c: c, gain: ac.createGain(), src: null, end: 0, want: vol };
        v.gain.gain.value = 0; v.gain.connect(master);
        PURRS.then(function (b) {
          if (voice !== v || closed || !b) return;
          var src = v.src = ac.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = LOOP_PAD; src.loopEnd = b.duration - LOOP_PAD; src.playbackRate.value = c.rate; src.connect(v.gain);
          src.start(0, b.loud && b.loud.length ? b.loud[(Math.random() * b.loud.length) | 0] : LOOP_PAD);   // a loud part of the breath, a different one each stroke
          var t2 = ac.currentTime; v.gain.gain.setValueAtTime(0, t2); v.gain.gain.linearRampToValueAtTime(v.want, t2 + 0.35);
        });
      }
      if (hold) voice.end = later(function () { purr(c, false); }, hold);
    }
    // the other sounds (assets/catnap/sfx-*.opus, sfx/SOUND_STYLE.md): decoded once with the first sound, each play a hair
    // off in pitch and level so a hundred pickups never sound alike; quieter while other audio on the page plays (read only)
    function loadSfx() {
      ['pickup', 'rustle', 'turn', 'place', 'miss', 'hint', 'win', 'next', 'ui'].forEach(function (n) {
        sbuf[n] = sbuf[n] || fetch(BASE + 'sfx-' + n + '.opus' + V).then(function (r) { return r.arrayBuffer(); }).then(function (a) { return new Promise(function (ok) { ac.decodeAudioData(a, ok, function () { ok(null); }); }); }).catch(function () { return null; });
      });
    }
    function duck() { var m = document.querySelectorAll('audio,video'); for (var i = 0; i < m.length; i++) if (!m[i].paused && !m[i].muted) return 0.5; return 1; }
    function sfx(n, vol) {
      if (muted || !audio() || !sbuf[n]) return;
      var t0 = performance.now();
      sbuf[n].then(function (b) {
        if (!b || closed || !ac || performance.now() - t0 > 400) return;   // too late to belong to the hand: skipped
        var s = ac.createBufferSource(), g = ac.createGain();
        s.buffer = b; s.playbackRate.value = 0.97 + Math.random() * 0.06; g.gain.value = (vol || 1) * (0.88 + Math.random() * 0.12) * duck();
        s.connect(g); g.connect(master); s.onended = function () { g.disconnect(); }; s.start();
      });
    }
    // cloth under a carried cat: one loop, as loud as the hand is fast; each move sets it and lets it settle, so it hushes by itself
    function rustle(speed) {
      if (speed < 0) {
        if (!rus) return; var r = rus; rus = null; if (!ac) return;
        var t = ac.currentTime; r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0, t, 0.05);
        setTimeout(function () { try { if (r.s) r.s.stop(); } catch (_e) {} r.g.disconnect(); }, 400); return;
      }
      if (muted || !ac || !sbuf.rustle) return;
      if (!rus) {
        var r2 = rus = { g: ac.createGain(), s: null }; r2.g.gain.value = 0; r2.g.connect(master);
        sbuf.rustle.then(function (b) {
          if (rus !== r2 || !b || closed) return;
          var src = r2.s = ac.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = LOOP_PAD; src.loopEnd = b.duration - LOOP_PAD; src.connect(r2.g);
          src.start(0, LOOP_PAD + Math.random() * (b.duration - 3 * LOOP_PAD));
        });
      }
      var g = rus.g.gain, t2 = ac.currentTime, v = Math.min(1, speed / 1.5) * duck();
      g.cancelScheduledValues(t2); g.setValueAtTime(g.value, t2); g.setTargetAtTime(v, t2, 0.04); g.setTargetAtTime(0, t2 + 0.12, 0.12);
    }

    // ── the hint: checks unmet wishes and unsolvable placements first; else highlights the most constrained free cat ──
    function giveHint() {
      if (won || !lv) return;
      hintsUsed++;
      var badW = cats.filter(function (c) { return c.at && !wishOk(c); });
      if (badW.length) {
        var b0 = badW[0]; b0.shakeUntil = performance.now() + 520; warnUntil = b0.shakeUntil + 1800; b0.live = true; dirty = true; kick();
        toast(b0.name + ' grib gulēt blakus savai mantiņai'); return;
      }
      var placed = cats.filter(function (c) { return c.at; }), free = cats.filter(function (c) { return !c.at; });
      var fixedOf = function (list) { var f = {}; list.forEach(function (c) { c.cells.forEach(function (p) { f[(p[0] + c.at[0]) + ',' + (p[1] + c.at[1])] = 1; }); }); return f; };
      var fixed = fixedOf(placed), res = solve(board, fixed, free.map(function (c) { return c.cells; }), 1, 20000, wishCoordsFor(free, lv.props || []));
      if (!res.count) {
        for (var i = placed.length - 1; i >= 0; i--) {
          var others = placed.filter(function (_c, j) { return j !== i; }), tryFree = free.concat([placed[i]]);
          if (solve(board, fixedOf(others), tryFree.map(function (c) { return c.cells; }), 1, 4000, wishCoordsFor(tryFree, lv.props || [])).count) {
            var bad = placed[i]; bad.shakeUntil = performance.now() + 500; bad.live = true; dirty = true; kick();
            toast(bad.name + ' guļ nepareizā vietā'); return;
          }
        }
        toast('Noņem kādu kaķi un mēģini vēlreiz'); return;
      }
      var fewest = null;
      res.first.forEach(function (pk) {
        var c = free[pk.c], ways = 0;
        turns(c.cells).forEach(function (tt) { lv.cells.forEach(function (b) { var a = [b[0] - tt.cells[0][0], b[1] - tt.cells[0][1]]; if (tt.cells.every(function (p) { var x = p[0] + a[0], y = p[1] + a[1]; return board.has(x, y) && !fixed[x + ',' + y]; })) ways++; }); });
        if (!fewest || ways < fewest.ways) fewest = { pk: pk, c: c, ways: ways };
      });
      var tc = rotN(fewest.c.cells, fewest.pk.r);
      hint = { cells: tc.map(function (p) { return [p[0] + fewest.pk.x, p[1] + fewest.pk.y]; }), until: performance.now() + 2800 };
      sfx('hint'); fewest.c.vsq = 0.08; fewest.c.live = true; dirty = true;
      spawnFx(fewest.c.x, fewest.c.y - S * 0.2, 'sparkle', 2);
      toast(fewest.c.name + ' grib gulēt šeit'); kick();
    }
    function openMap() {
      var old = box.querySelector('.cn-map'); if (old) old.remove();
      var sv = store(saveKey()) || {}, best = Math.max(lv ? lv.n : 1, sv.best || 1);
      var total = Math.min(30, Math.max(0, best - 1));
      var starImg = '<img src="' + BASE + 'fx-star.webp' + V + '" alt="">';
      var roomsHtml = ROOMS.map(function (rm, ri) {
        var rStart = ri * 10 + 1, rDone = 0, nodes = '';
        for (var ln = rStart; ln < rStart + 10; ln++) {
          var solved = ln < best; if (solved) rDone++;
          var unlocked = ln <= best, isCur = lv && ln === lv.n;
          nodes += '<button type="button" class="cn-mnode' + (isCur ? ' is-cur' : '') + '" data-lv="' + ln + '"' + (unlocked ? '' : ' disabled') + '>'
            + '<span>' + ln + '</span>' + (solved ? '<span class="cn-mst">' + starImg + '</span>' : '') + '</button>';
        }
        return '<section class="cn-mroom" style="background-image:url(' + BASE + rm.floor + (LITE ? '-lite.webp' : '.webp') + V + ')">'
          + '<div class="cn-mrh"><b>' + rm.name + '</b><span>' + starImg + rDone + '/10</span></div>'
          + '<div class="cn-mnodes">' + nodes + '</div></section>';
      }).join('');
      var el = document.createElement('div'); el.className = 'cn-map';
      el.innerHTML = '<div class="cn-mbar">'
        + '<button type="button" class="cn-b cn-i" data-m="back" title="Atpakaļ" aria-label="Atpakaļ">' + ICON.back + '</button>'
        + '<span class="cn-title">Kaķu miegs</span>'
        + '<span class="cn-mstar">' + starImg + total + '/30</span>'
        + (best > 30 ? '<button type="button" class="cn-b" data-lv="' + best + '" style="margin-left:auto">' + best + '. līm.' + ICON.play + '</button>' : '')
        + '</div><div class="cn-mgrid">' + roomsHtml + '</div>';
      el.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        sfx('ui');
        if (b.dataset.m === 'back') el.remove();
        else if (b.dataset.lv) { el.remove(); start(+b.dataset.lv); }
      });
      box.appendChild(el);
    }
    function again() {
      if (won) return;
      cats.forEach(function (c) { c.at = null; purr(c, false); c.petting = false; });
      layout(true); keepState();
    }
    box.querySelector('.cn-bar').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.x !== 'hint') sfx('ui');
      if (b.dataset.x === 'who') door(false);
      else if (b.dataset.x === 'map') openMap();
      else if (b.dataset.x === 'hint') giveHint();
      else if (b.dataset.x === 'again') again();
      else if (b.dataset.x === 'sfx') { muted = !muted; store(MUTE, muted || null); if (muted && ac) { cats.forEach(function (c) { purr(c, false); }); rustle(-1); } paintBar(); if (!muted) { audio(); sfx('ui'); } }
    });
    var ro = new ResizeObserver(function () { if (lv) layout(false); }); ro.observe(box);
    var onHide = function () { if (document.visibilityState === 'hidden') { cats.forEach(function (c) { if (c.petting) pet(c, false); }); if (ac && ac.state === 'running') ac.suspend(); } };
    document.addEventListener('visibilitychange', onHide);

    function close() {
      if (closed) return; closed = true;
      if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(toastT); timers.forEach(clearTimeout); timers = [];
      ro.disconnect(); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('online', sendOut); document.removeEventListener('minka:personal-emoji', redoor);
      if (voice) { try { if (voice.src) voice.src.stop(); } catch (_e) {} voice = null; }
      if (ac) { try { ac.close(); } catch (_e) {} ac = null; master = null; PURRS = null; } sbuf = {}; rus = null;   // its decoded buffers go with it
      cv.width = cv.height = stat.width = stat.height = room.width = room.height = 0;
      box.remove(); cats = []; order = [];
    }
    var api = { close: close, level: function () { return lv; }, geo: function () { return { S: S, ox: ox, oy: oy, rect: cv.getBoundingClientRect() }; }, cats: function () { return cats; }, start: start, hint: giveHint, map: openMap,
      // development: lay every cat but `keep` where the first wish-valid solution puts them
      fill: function (keep) {
        var res = solve(board, {}, cats.map(function (c) { return c.base; }), 1, 20000, wishCoordsFor(cats, lv.props || []));
        if (!res.first) return;
        res.first.forEach(function (pk, j) { if (j < res.first.length - (keep || 0)) { var c = cats[pk.c]; c.r = pk.r; c.cells = rotN(c.base, pk.r); c.at = [pk.x, pk.y]; } });
        dirty = true; cats.forEach(function (c) { c.live = true; }); kick(); done();
      } };
    // the door: who plays (first thing on every open, as Konfektes'), then that name's level
    function door(find) {
      var old = box.querySelector('.cn-door'); if (old) old.remove();
      var duty = [], onDuty = false, day = window.MinkaMyAnimal ? window.MinkaMyAnimal() : '';
      var last = who || nice((store(PLAYER) || {}).name || (store('minkaCandyPlayerV1') || {}).name || '');
      if (!who && !animals().some(function (a) { return a.name === last; })) last = '';   // a person's name is not kept between openings (a shared PC): only an anonymous animal goes on
      var anon = last && animals().some(function (a) { return a.name === last; }) ? last : day;   // anonymous goes on as the animal already played
      try { duty = (window.__minkaGetDutyRosterForDate() || []).filter(function (p) { return p.role === 'rg'; }).map(function (p) { return p.name; }); } catch (_e) {}
      var el = document.createElement('div'); el.className = 'cn-door';
      var shut = who ? '<button type="button" class="cn-pill cn-sq cn-dx" data-x="shut" title="Atpakaļ" aria-label="Atpakaļ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 19 5 17.6 10.6 12 5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6z"/></svg></button>' : '';
      if (find === 'board') {   // Rekordi: everyone's furthest level
        el.innerHTML = '<div class="cn-dcard"><div class="cn-dtop"><b class="cn-dh">Rekordi</b>'
          + '<button type="button" class="cn-pill cn-sq" data-x="back" title="Atpakaļ" aria-label="Atpakaļ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 19 5 17.6 10.6 12 5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6z"/></svg></button></div>'
          + '<ol class="cn-board"><li class="cn-bnone">Ielādē</li></ol></div>';
        var boardRead = 0;
        function readRecords(live) {
          var rev = ++boardRead;
          return loadBoard().then(function (list) {
          if (rev !== boardRead || !el.isConnected) return;
          var ol = el.querySelector('.cn-board'); if (closed || !ol) return;
          var by = {}; list.forEach(function (p) { by[p.name] = p.level; });
          if (who) by[who] = Math.max(by[who] || 0, (store(saveKey()) || {}).lv || 1);   // this computer's own level, before the server has it
          try { localStorage.setItem('minkaCatNapSeenV1', JSON.stringify(by)); window.dispatchEvent(new CustomEvent('minkaCatNapPlayed')); } catch (_e) {}   // the count on the toolbar button (card-layout.js)
          var rows = Object.keys(by).map(function (n) { return { name: n, level: by[n] }; }).sort(function (x, y) { return y.level - x.level || x.name.localeCompare(y.name, 'lv'); });
          ol.innerHTML = rows.length ? '<li class="cn-bhead" aria-hidden="true"><b></b><i></i><span></span><em>Līmenis</em></li>' + rows.slice(0, 100).map(function (p, i) {
            return '<li' + (p.name === who ? ' class="is-me"' : '') + '><b>' + (i + 1) + '</b><i>' + pic(p.name) + '</i><span title="' + esc(p.name) + '">' + esc(p.name.replace(/^Anonīm(ā|ais) /, '')) + '</span>'
              + '<em>' + p.level + '</em></li>';
          }).join('') : '<li class="cn-bnone">Vēl neviens nav pabeidzis līmeni</li>';
          if (boardCache) window.MinkaRecords?.mark(ol,'catnap',rows);
          var me = ol.querySelector('.is-me'); if (!live && me) me.scrollIntoView({ block: 'nearest' });
          });
        }
        readRecords(false);
        window.MinkaWatchBoard?.(el, ['catnap'], function () { return readRecords(true); });
      } else if (!find) {
        var firsts = {}; duty.forEach(function (raw) { var f0 = nice(raw).split(' ')[0]; firsts[f0] = (firsts[f0] || 0) + 1; });
        var label = function (n) { var p = n.split(' '); return firsts[p[0]] > 1 && p[1] ? p[0] + ' ' + p[p.length - 1].charAt(0) + '.' : p[0]; };   // two Viktorijas: "Viktorija B.", "Viktorija P."
        var faces = duty.map(function (raw) { var n = nice(raw); if (n === last) onDuty = true; return '<button type="button" class="cn-face' + (n === last ? ' is-me' : '') + '" data-p="' + esc(n) + '" title="' + esc(n) + '"><i>' + pic(n, raw) + '</i><span' + (label(n).length > 8 ? ' class="cn-long"' : '') + '>' + esc(label(n)) + '</span></button>'; }).join('');
        el.innerHTML = '<div class="cn-dcard">' + shut + '<b class="cn-dh">Izvēlies spēlētāju</b>' + (faces ? '<div class="cn-faces">' + faces + '</div>' : '')
          + '<div class="cn-drow">' + (last && !onDuty && last !== anon ? '<button type="button" class="cn-pill is-go" data-p="' + esc(last) + '"><i>' + pic(last) + '</i><span>Turpināt: ' + esc(last) + '</span></button>' : '')
          + (anon ? '<button type="button" class="cn-pill" data-p="' + esc(anon) + '" title="' + esc(anon) + '"><i>' + pic(anon) + '</i><span>Anonīmi</span></button>' : '')
          + '<button type="button" class="cn-pill cn-sq" data-x="board" title="Rekordi" aria-label="Rekordi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5h-2V3H7v2H5a2 2 0 0 0-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5 5 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5 5 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7a2 2 0 0 0-2-2M5 8V7h2v3.82C5.84 10.4 5 9.3 5 8m14 0c0 1.3-.84 2.4-2 2.82V7h2z"/></svg></button>'
          + '<button type="button" class="cn-pill cn-sq" data-x="find" title="Meklēt kolēģi" aria-label="Meklēt kolēģi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 3a6.5 6.5 0 0 1 5.2 10.4l5.4 5.4-1.4 1.4-5.4-5.4A6.5 6.5 0 1 1 9.5 3m0 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9"/></svg></button></div></div>';
      } else {
        var all = [], seen = {};
        try { var aw = window.__minkaGetAllWorkers(); all = (aw.rg || []).concat(aw.rd || []); } catch (_e) {}
        duty = duty.map(nice); duty.forEach(function (n) { seen[n] = 1; });
        all = all.map(nice).filter(function (n) { if (seen[n]) return false; seen[n] = 1; return true; }).sort(function (x, y) { return x.localeCompare(y, 'lv'); });
        var an = animals(); an.sort(function (x, y) { return (y.name === day) - (x.name === day); });
        var row = function (n, label) { var l = levelOf(n); return '<button type="button" class="cn-prow" data-p="' + esc(n) + '" data-n="' + esc(n.toLocaleLowerCase('lv')) + '"><i>' + pic(n) + '</i><span>' + esc(label || n) + '</span><small>' + (l ? l + '. līmenis' : '') + '</small></button>'; };
        el.innerHTML = '<div class="cn-dcard"><div class="cn-dtop"><input class="cn-find" type="search" placeholder="Meklēt vārdu" aria-label="Meklēt vārdu" autocomplete="off">'
          + '<button type="button" class="cn-pill cn-sq" data-x="back" title="Atpakaļ" aria-label="Atpakaļ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 19 5 17.6 10.6 12 5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6z"/></svg></button></div><div class="cn-plist">'
          + (duty.length ? '<h4>Šodien dežūrā</h4>' + duty.map(function (n) { return row(n); }).join('') : '')
          + (all.length ? '<h4>Visi</h4>' + all.map(function (n) { return row(n); }).join('') : '')
          + (an.length ? '<h4>Anonīmi</h4>' + an.map(function (a) { return row(a.name, a.name.replace(/^Anonīm(ā|ais) /, '')); }).join('') : '') + '</div></div>';
        var fi = el.querySelector('.cn-find');
        fi.addEventListener('input', function () {
          var q = fi.value.trim().toLocaleLowerCase('lv');
          el.querySelectorAll('.cn-prow').forEach(function (b) { b.hidden = !!q && b.dataset.n.indexOf(q) < 0; });
          el.querySelectorAll('.cn-plist h4').forEach(function (h) { var n = h.nextElementSibling, any = false; while (n && n.tagName !== 'H4') { if (!n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; });
        });
        later(function () { fi.focus({ preventScroll: true }); }, 30);
      }
      el.insertAdjacentHTML('afterbegin', (find ? '' : '<b class="cn-dlogo" aria-hidden="true">Kaķu miegs<img alt="" src="' + BASE + 'a0.webp' + V + '"></b>'));
      el.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.p) choose(b.dataset.p); else if (b.dataset.x === 'find') door(true); else if (b.dataset.x === 'board') door('board'); else if (b.dataset.x === 'back') door(false); else if (b.dataset.x === 'shut') el.remove();
      });
      box.appendChild(el);
      // the people's emoji may come a moment after the page (emoji.js loads them): the faces drawn again then
      document.removeEventListener('minka:personal-emoji', redoor);
      if (!find) document.addEventListener('minka:personal-emoji', redoor);
      loadBoard().then(function () {   // the levels come with the records: filled in where the list already stands
        if (closed) return;
        el.querySelectorAll('.cn-prow').forEach(function (b) { var l = levelOf(b.dataset.p); if (l) b.querySelector('small').textContent = l + '. līmenis'; });
      });
      // Start on the picker itself. Tab moves to the first player without preselecting one.
      if (!find) {
        el.tabIndex = -1;
        el.setAttribute('role', 'group');
        el.setAttribute('aria-label', 'Izvēlies spēlētāju');
        el.focus({ preventScroll: true });
      }
    }
    function redoor() { document.removeEventListener('minka:personal-emoji', redoor); var d = box.querySelector('.cn-door'); if (!closed && d && d.querySelector('.cn-faces, .cn-drow')) door(false); }
    function choose(name) {
      var d = box.querySelector('.cn-door'); if (d) d.remove();
      who = name; store(PLAYER, { name: name });
      var mine = (store(saveKey()) || {}).lv || 1, there = levelOf(name);   // another computer may have taken the name further
      if (mine > there && boardCache) outbox(name, mine);
      paintBar(); start(Math.max(mine, there || 1)); sendOut();
      if (!boardCache) loadBoard().then(function (l) { var t = levelOf(name); if (!closed && who === name && lv && t > lv.n && !cats.some(function (c) { return c.at; })) start(t); else if (mine > t) outbox(name, mine); });
    }
    paintBar();
    window.addEventListener('online', sendOut);
    if (o.door === false) start((store(saveKey()) || {}).lv || 1); else { door(false); meta().catch(function () {}); }
    return api;
  }
  window.MinkaCatNap = { open: open, level: level, solve: solve, rot: rot, turns: turns };
})();
