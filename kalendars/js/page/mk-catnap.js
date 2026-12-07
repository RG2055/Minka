// Kaķu miegs: a game of its own in the mood's place (card-layout.js, beside Konfektes and Skrējiens): sleepy cats laid
// on a rug until every cell of it is filled. The art is the RG Cat Nap asset kit (assets/catnap, made by
// tools/catnap/prep.py). Canvas 2D: the floor, the rug and the cats at rest are one cached layer; only a cat that moves
// is drawn each frame, and nothing at all is drawn while nothing moves. Every level is built from the cats themselves
// and counted by an exact-cover solver, so each one has a solution.
(function () {
  'use strict';
  var SELF = document.currentScript && document.currentScript.src || location.href;
  var BASE = new URL('../../assets/catnap/', SELF).href, V = '?v=20261207cn12';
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
  // exact cover: the first empty cell (rows, then columns) must be covered by some unused cat's leading cell
  function solve(board, fixed, pieces, limit, budget) {   // budget: most search steps, so a big rug never stalls the page
    var order = board.cells.slice().sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; }), filled = {}, used = pieces.map(function () { return false; }), count = 0, first = null, pick = [], nodes = 0;
    Object.keys(fixed).forEach(function (k) { filled[k] = 1; });
    var keys = pieces.map(function (p) { return turns(p).map(function (t) { return t.cells.join(' '); }).sort()[0]; }), prev = keys.map(function (k, i) { return i ? keys.lastIndexOf(k, i - 1) : -1; });
    var minP = Math.min.apply(null, pieces.map(function (p) { return p.length; }));
    function smallHole() {   // an empty pocket too small for any cat ends this branch early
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
        if (used[c] || (prev[c] >= 0 && !used[prev[c]])) continue;   // twins go in order: one solution, not two
        for (var t = 0; t < T[c].length; t++) {
          var tt = T[c][t], ax = e[0] - tt.lead[0], ay = e[1] - tt.lead[1], ok = true;
          for (var j = 0; j < tt.cells.length && ok; j++) { var x = tt.cells[j][0] + ax, y = tt.cells[j][1] + ay; if (!board.has(x, y) || filled[x + ',' + y]) ok = false; }
          if (!ok) continue;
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
  // a rug grown from the chosen cats laid side by side (so it always has a solution), inside a size limit
  function build(r, roster, n, maxW, maxH, must) {
    for (var tries = 0; tries < 300; tries++) {
      var pool = n > roster.length ? roster.concat(roster) : roster.slice(), chosen = [], seen = {};   // fewer cats than places: a kind may come twice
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
      if (ok && !holed(taken)) return { cells: norm(Object.keys(taken).map(function (s) { return s.split(',').map(Number); })), cats: chosen };
    }
    return null;
  }
  // level L: the same for everyone (its seed is its number); one more cat every three levels up to nine, and within the three the
  // rug with many ways, then a middling one, then the one with the fewest
  function level(L, roster) {
    var n = Math.min(9, 3 + Math.floor((L - 1) / 3)), lim = [[5, 4], [6, 4], [7, 5], [7, 5], [8, 5], [8, 6], [9, 6]][n - 3];
    // the first six cats from level 1, then one new cat a level from level 7 on, and that level is sure to have it
    var fresh = L >= 7 && roster[L - 1] || null, pool = roster.slice(0, Math.min(roster.length, Math.max(6, L)));
    var r = rng(seedOf('catnap|' + L)), list = [];
    for (var i = 0; list.length < (n > 6 ? 4 : 8) && i < 16; i++) {   // big rugs cost more to count: fewer to choose from
      var b = build(r, pool, n, lim[0] + (i >> 3), lim[1] + (i >> 3), fresh); if (!b) continue;
      b.ways = solve(boardOf(b.cells), {}, b.cats.map(function (c) { return c.cells; }), 80, n > 6 ? 1500 : 3000).count || 1;   // built from its cats, so never 0
      if (b.ways) list.push(b);
    }
    list.sort(function (a, b) { return b.ways - a.ways; });
    var step = (L - 1) % 3, lv = list[step === 0 ? 0 : step === 1 ? (list.length / 2) | 0 : list.length - 1];
    lv.n = L; lv.r = r; lv.fresh = fresh; return lv;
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

  var CSS = '.cn-over{position:absolute;inset:0;overflow:hidden;border-radius:inherit;background:#D98F57;touch-action:none;user-select:none;-webkit-user-select:none;font-family:"Google Sans Flex","Google Sans",system-ui,sans-serif;--cn-ink:#7A0E44;container-type:size}'
    + '.cn-over canvas{position:absolute;inset:0;width:100%;height:100%;display:block}'
    + '.cn-over canvas.is-grab{cursor:grab}.cn-over canvas.is-drag{cursor:grabbing}'
    + '.cn-bar{position:absolute;top:8px;left:8px;right:8px;height:44px;display:flex;align-items:center;gap:6px;padding:0 6px 0 16px;border-radius:22px;background:rgba(255,246,236,.9);box-shadow:0 2px 10px rgba(90,40,10,.16);color:var(--cn-ink)}'
    + '.cn-title{font-weight:700;font-size:18px;letter-spacing:-.01em;white-space:nowrap}'
    + '.cn-lv{margin-right:auto;padding:3px 10px;border-radius:99px;background:rgba(122,14,68,.09);font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}'
    + '.cn-b{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;min-width:32px;padding:0 12px;border:0;border-radius:16px;background:#FFDCCF;color:var(--cn-ink);font-family:inherit;font-weight:600;font-size:14px;line-height:1;cursor:pointer;transition:border-radius .2s cubic-bezier(.3,1.4,.5,1),background-color .15s}'
    + '.cn-b:hover{background:#FFCDBB}.cn-b:active{border-radius:9px}.cn-b:focus-visible{outline:2px solid var(--cn-ink);outline-offset:2px}'
    + '.cn-b.cn-i{padding:0;width:32px;background:transparent}.cn-b.cn-i:hover{background:rgba(122,14,68,.08)}'
    + '.cn-b svg{width:18px;height:18px;fill:currentColor}'
    + '@container (max-width:440px){.cn-bar{gap:2px;padding-left:12px}.cn-title{font-size:16px}.cn-bar{padding-right:10px}.cn-b[data-x=hint]{width:32px;padding:0;background:transparent}.cn-b[data-x=hint]:hover{background:rgba(122,14,68,.08)}.cn-b[data-x=hint] span{display:none}}'
    + '.cn-who{font-style:normal;font-size:18px;line-height:1}.cn-who img{width:22px;height:22px}'
    + '@container (max-width:440px){.cn-title{display:none}}'
    + '.cn-door{position:absolute;inset:0;z-index:3;display:grid;place-items:center;padding:12px;box-sizing:border-box;background:rgba(80,30,10,.26)}'
    + '.cn-dcard{position:relative;width:min(100%,360px);max-height:100%;box-sizing:border-box;padding:20px 12px 16px;border-radius:28px;background:#FFF6EC;color:var(--cn-ink);box-shadow:0 8px 28px rgba(90,40,10,.25);display:flex;flex-direction:column;align-items:center;gap:14px;overflow:auto;overscroll-behavior:contain}'
    + '.cn-over:has(.cn-door) :is(.cn-bar,.cn-toast){visibility:hidden}'
    + '@container (max-height:340px){.cn-door{padding:8px}.cn-dcard{padding:12px 10px;gap:8px;border-radius:22px}.cn-dh{font-size:17px}.cn-faces{gap:6px 4px}.cn-face i{width:42px;height:42px;border-radius:14px;font-size:22px}.cn-face img{width:30px;height:30px}.cn-face{font-size:12px}.cn-pill{height:34px}.cn-pill.cn-sq{width:34px}}'
    + '.cn-dh{font-size:20px;font-weight:700}'
    + '.cn-faces{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 6px;flex:none}'
    + '.cn-face{display:flex;flex-direction:column;align-items:center;gap:4px;width:56px;padding:0;border:0;background:none;color:inherit;font-family:inherit;font-weight:600;font-size:13px;line-height:1.1;cursor:pointer}'
    + '.cn-face i{display:grid;place-items:center;width:52px;height:52px;border-radius:18px;background:#FFDCCF;font-style:normal;font-size:28px;line-height:1;transition:border-radius .2s cubic-bezier(.3,1.4,.5,1)}'
    + '.cn-face:hover i{border-radius:28px}.cn-face:active i{border-radius:12px}.cn-face.is-me i{background:#FFB59C}.cn-face img{width:38px;height:38px}'
    + '.cn-face span{max-width:60px;text-align:center;overflow-wrap:anywhere}'
    + '.cn-drow{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:8px}'
    + '.cn-pill{display:inline-flex;align-items:center;gap:8px;max-width:100%;height:40px;padding:0 16px;border:0;border-radius:20px;background:#FFDCCF;color:var(--cn-ink);font-family:inherit;font-weight:600;font-size:14px;cursor:pointer;transition:border-radius .2s cubic-bezier(.3,1.4,.5,1)}'
    + '.cn-pill:hover{background:#FFCDBB}.cn-pill:active{border-radius:12px}.cn-pill i{font-style:normal;font-size:18px}.cn-pill span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.cn-pill.is-go{background:var(--cn-ink);color:#fff}.cn-pill.cn-sq{width:40px;padding:0;justify-content:center}.cn-pill svg{width:20px;height:20px;fill:currentColor}'
    + '.cn-dx{position:absolute;top:8px;right:8px}'
    + '.cn-pill:focus-visible,.cn-face:focus-visible,.cn-prow:focus-visible{outline:2px solid var(--cn-ink);outline-offset:2px}'
    + '.cn-dtop{display:flex;gap:8px;width:100%}.cn-find{flex:1;min-width:0;height:40px;box-sizing:border-box;padding:0 16px;border:0;border-radius:20px;background:#FFE9DF;color:var(--cn-ink);font-family:inherit;font-size:15px;outline:none}'
    + '.cn-find:focus-visible{outline:2px solid var(--cn-ink)}'
    + '.cn-plist{width:100%;min-height:0;flex:1;overflow:auto;display:flex;flex-direction:column;gap:2px}.cn-plist h4{margin:10px 6px 4px;font-size:12px;font-weight:700;opacity:.72}'
    + '.cn-prow{display:flex;align-items:center;gap:10px;flex:none;height:44px;padding:0 10px;border:0;border-radius:14px;background:none;color:inherit;font-family:inherit;font-size:15px;text-align:left;cursor:pointer}.cn-prow:hover{background:rgba(122,14,68,.07)}'
    + '.cn-prow i{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:12px;background:#FFDCCF;font-style:normal;font-size:18px}.cn-prow img{width:24px;height:24px}'
    + '.cn-prow span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cn-prow small{font-size:12px;opacity:.72;white-space:nowrap}'
    + '.cn-dtop .cn-dh{flex:1;align-self:center;padding-left:8px}'
    + '.cn-board{list-style:none;margin:0;padding:0;width:100%;min-height:0;flex:1;overflow:auto;display:flex;flex-direction:column;gap:2px}'
    + '.cn-board li{display:grid;grid-template-columns:20px 32px minmax(0,1fr) auto;align-items:center;gap:8px;flex:none;height:44px;padding:0 10px;border-radius:14px;font-size:14px}'
    + '.cn-board li.is-me{background:#FFDCCF}.cn-board b{text-align:right;font-variant-numeric:tabular-nums;opacity:.72}'
    + '.cn-board i{display:grid;place-items:center;width:32px;height:32px;border-radius:12px;background:#FFDCCF;font-style:normal;font-size:18px}.cn-board li.is-me i{background:#FFF6EC}.cn-board i img{width:24px;height:24px}'
    + '.cn-board span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cn-board em{font-style:normal;font-size:12px;opacity:.78;white-space:nowrap}'
    + ''
    + '.cn-board em{min-width:28px;justify-content:flex-end;text-align:right}.cn-board em{font-size:14px;font-weight:600;opacity:1;font-variant-numeric:tabular-nums}.cn-board .cn-bhead{height:24px;font-size:12px}.cn-board .cn-bhead i{background:none}.cn-board .cn-bhead em{font-size:12px;font-weight:500;opacity:.72}'
    + '.cn-board .cn-bnone{display:block;height:auto;padding:16px;text-align:center;opacity:.72}'
    + '.cn-toast{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);max-width:calc(100% - 24px);padding:8px 16px;border-radius:99px;background:rgba(255,246,236,.94);color:var(--cn-ink);font-size:14px;font-weight:600;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 10px rgba(90,40,10,.16);opacity:0;transition:opacity .25s;pointer-events:none}'
    + '.cn-toast.on{opacity:1}'
    + '.cn-win{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}'
    + '.cn-card{pointer-events:auto;display:grid;justify-items:center;gap:10px;padding:20px 26px;border-radius:28px;background:rgba(255,246,236,.96);color:var(--cn-ink);box-shadow:0 8px 30px rgba(90,40,10,.25);animation:cn-in .32s cubic-bezier(.3,1.4,.5,1)}'
    + '.cn-card b{font-size:22px}.cn-card span{font-size:14px;opacity:.75}'
    + '.cn-go{height:44px;padding:0 26px;border:0;border-radius:22px;background:var(--cn-ink);color:#fff;font-family:inherit;font-weight:600;font-size:16px;cursor:pointer;transition:border-radius .2s cubic-bezier(.3,1.4,.5,1)}.cn-go:active{border-radius:12px}'
    + '@keyframes cn-in{from{opacity:0;transform:scale(.9)}}'
    + '@media (prefers-reduced-motion:reduce){.cn-card{animation:none}}';
  var ICON = {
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
  function sendOut() {
    var a = capi(), q = (store(OUT) || {}).q || [];
    if (!a || outBusy || !q.length) return;
    outBusy = true; var it = q[0];
    a.apiFetch('/api/catnap/players', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(it) }).then(function (r) {
      // kept for another try: no login, too many, the server down; dropped: a request the server will never take
      if (!r.ok && (r.status < 400 || r.status >= 500 || r.status === 401 || r.status === 408 || r.status === 429)) throw new Error('later');
      store(OUT, { q: ((store(OUT) || {}).q || []).filter(function (x) { return !(x.name === it.name && x.level <= it.level); }) }); outBusy = false; sendOut();
    }).catch(function () { outBusy = false; });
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
    box.innerHTML = '<canvas class="is-grab"></canvas><div class="cn-bar"><span class="cn-title">Kaķu miegs</span><span class="cn-lv"></span>'
      + '<button type="button" class="cn-b cn-i cn-who" data-x="who"></button>'
      + '<button type="button" class="cn-b cn-i" data-x="sfx"></button>'
      + '<button type="button" class="cn-b cn-i" data-x="again" title="No sākuma" aria-label="Visus kaķus atpakaļ">' + ICON.again + '</button>'
      + '<button type="button" class="cn-b" data-x="hint" title="Padoms" aria-label="Padoms">' + ICON.hint + '<span>Padoms</span></button></div>'
      + '<div class="cn-toast" role="status" aria-live="polite"></div><div class="cn-win"></div>';
    (o.mount || document.body).appendChild(box);
    var cv = box.querySelector('canvas'), g = cv.getContext('2d'), toastEl = box.querySelector('.cn-toast'), winEl = box.querySelector('.cn-win');
    var room = document.createElement('canvas'), rg = room.getContext('2d'), stat = document.createElement('canvas'), sg = stat.getContext('2d');
    var floor = null, fabric = null, cats = [], order = [], lv = null, board = null, BW = 0, BH = 0, cell = 128;
    var W = 0, H = 0, DPR = 1, S = 40, ox = 0, oy = 0, rect = null, dirty = true, roomDirty = true, raf = 0, last = 0, closed = false;
    var drag = null, press = null, hover = null, hint = null, won = false, ac = null, master = null, voice = null, sbuf = {}, rus = null, muted = !!store(MUTE), toastT = 0, timers = [];
    setTimeout(function () { if (!closed) audio(); }, 0);   // opened by a click: sounds load now, so the first pickup is heard
    var who = '', saveKey = function () { return SAVE + (who ? '|' + who : ''); };
    var later = function (f, ms) { var t = setTimeout(function () { timers.splice(timers.indexOf(t), 1); if (!closed) f(); }, ms); timers.push(t); return t; };

    function paintBar() {
      var wb = box.querySelector('[data-x="who"]'); wb.innerHTML = who ? pic(who) : '?'; wb.title = wb.ariaLabel = who ? 'Spēlē ' + who + '. Mainīt spēlētāju' : 'Izvēlies spēlētāju';
      box.querySelector('.cn-lv').textContent = lv ? lv.n + '. līmenis' : '';
      var s = box.querySelector('[data-x="sfx"]'); s.innerHTML = muted ? ICON.off : ICON.on; s.setAttribute('aria-pressed', String(!muted)); s.title = s.ariaLabel = muted ? 'Skaņa izslēgta' : 'Skaņa ieslēgta';
    }
    function toast(s, ms) { toastEl.textContent = s; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, ms || 2400); }

    // ── a level: the art for its cats, then the cats laid out beside the rug ──
    function start(L) {
      won = false; hint = null; drag = null; press = null; winEl.innerHTML = '';
      cats.forEach(function (c) { purr(c, false); });
      return meta().then(function (M) {
        cell = M.cell;
        var roster = M.cats.map(function (d) { return { id: d.id, name: d.name, cells: d.cells, d: d }; });
        var L2 = lv = level(L, roster); board = boardOf(L2.cells); var dm = dims(L2.cells); BW = dm[0]; BH = dm[1];
        return Promise.all([img(LITE ? 'wood-room-lite.webp' : 'wood-room.webp'), img('fabric.webp')].concat(L2.cats.map(function (c) { return img(c.d.src); }))).then(function (ims) {
          if (closed || lv !== L2) return;
          floor = ims[0]; fabric = ims[1];
          var saved = store(saveKey()) || {}, keep = saved.lv === L && saved.place || {};
          cats = L2.cats.map(function (c, i) {
            var im = ims[i + 2], rr = (L2.r() * 4) | 0, k = keep[c.id];
            var cat = { id: c.id, name: c.name, d: c.d, img: im, sh: shadowOf(im), base: c.cells, r: k ? k[0] : rr, at: k && k[1] || null, rate: 0.92 + (i % 5) * 0.04, x: 0, y: 0, vx: 0, vy: 0, s: 1, vs: 0, sq: 0, vsq: 0, lean: 0, vlean: 0, ang: 0, vang: 0, hop: 0, vhop: 0, live: false };
            cat.cells = rotN(cat.base, cat.r); return cat;
          });
          if (cats.some(function (c) { return c.at && !fits(c, c.cells, c.at); })) cats.forEach(function (c) { c.at = null; });   // a stale save: all back
          order = cats.slice(); paintBar(); layout(true);
          toast(L2.fresh ? 'Jauns kaķis: ' + L2.fresh.name : L === 1 ? 'Saliec kaķus uz paklāja. Pieskāriens pagriež' : 'Saliec kaķus uz paklāja');
          if (o.test) o.test(api);
        });
      }).catch(function () { toast('Neizdevās ielādēt kaķus'); });
    }
    function keepState() {
      var place = {}; cats.forEach(function (c) { place[c.id] = [c.r, c.at]; });
      store(saveKey(), { lv: lv.n, place: place, best: Math.max(lv.n, (store(saveKey()) || {}).best || 1) });
    }

    // ── layout: the rug as large as it can be with every cat beside it at a fixed tray scale ──
    function layout(snap) {
      var r = cv.getBoundingClientRect(); rect = r; if (!r.width || !r.height || !lv) return;
      W = r.width; H = r.height; DPR = Math.min(LITE ? 1.5 : 2, window.devicePixelRatio || 1);
      cv.width = stat.width = room.width = Math.round(W * DPR); cv.height = stat.height = room.height = Math.round(H * DPR);
      var top = 62, pad = 12, GAP = 0.35, RIM = 0.45, best = null;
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
        if (snap && !c.at && c.home && (c.r % 2) !== c.home.r) { c.r = (c.r + 1) % 4; c.cells = rotN(c.base, c.r); }
        var t = target(c); if (snap || !c.live) { c.x = t.x; c.y = t.y; c.s = t.s; c.vx = c.vy = c.vs = 0; }
      });
      roomDirty = dirty = true; kick();
    }
    function target(c) {
      var d = dims(c.cells);
      if (drag && drag.c === c) return { x: drag.x + drag.ox, y: drag.y + drag.oy, s: LITE ? 1 : 1.06 };
      if (c.at) return { x: ox + (c.at[0] + d[0] / 2) * S, y: oy + (c.at[1] + d[1] / 2) * S, s: 1 };
      return { x: c.home.x, y: c.home.y, s: c.home.ts };
    }

    // ── drawing ──
    function paintRoom() {
      var q = rg; q.setTransform(DPR, 0, 0, DPR, 0, 0); q.clearRect(0, 0, W, H);
      // the floor: only the bare planks between the picture's corner plant, basket and blanket, covering the box
      var fx = floor.width * 0.12, fy = floor.height * 0.25, fw = floor.width * 0.75, fh = floor.height * 0.61, k = Math.max(W / fw, H / fh);
      q.drawImage(floor, fx, fy, fw, fh, (W - fw * k) / 2, (H - fh * k) / 2, fw * k, fh * k);
      var L = loops(lv.cells).map(function (lp) { return lp.map(function (p) { return [ox + p[0] * S, oy + p[1] * S]; }); });
      var path = function (d, r) { q.beginPath(); L.forEach(function (lp) { rounded(q, grow(lp, d), r); }); };
      var pat = q.createPattern(fabric, 'repeat'), fk = Math.max(0.35, S / 220); if (pat.setTransform) pat.setTransform(new DOMMatrix([fk, 0, 0, fk, ox, oy]));
      // its shadow on the floor, then the rim (the same fabric, darker), the stitches, the face
      q.save(); q.filter = LITE ? 'none' : 'blur(' + Math.round(S * 0.12) + 'px)'; q.translate(S * 0.05, S * 0.1); path(S * 0.38, S * 0.36); q.fillStyle = 'rgba(80,30,10,' + (LITE ? 0.18 : 0.32) + ')'; q.fill(); q.restore();
      path(S * 0.4, S * 0.38); q.fillStyle = pat; q.fill(); q.fillStyle = 'rgba(120,30,20,.28)'; q.fill();
      path(S * 0.4, S * 0.38); q.save(); q.clip(); q.lineWidth = S * 0.08; q.strokeStyle = 'rgba(255,225,210,.28)'; q.translate(-S * 0.02, -S * 0.03); path(S * 0.38, S * 0.36); q.stroke(); q.restore();
      q.setLineDash([S * 0.08, S * 0.06]); q.lineWidth = Math.max(1, S * 0.03); q.strokeStyle = 'rgba(255,232,220,.85)'; path(S * 0.22, S * 0.26); q.stroke(); q.setLineDash([]);
      path(S * 0.12, S * 0.2); q.fillStyle = pat; q.fill();
      // a little light from the room's top left over the rug
      var lg = q.createLinearGradient(ox, oy, ox + BW * S, oy + BH * S); lg.addColorStop(0, 'rgba(255,240,220,.07)'); lg.addColorStop(1, 'rgba(90,20,10,.10)'); q.fillStyle = lg; q.fill();
      // the cells: stitched squares
      q.setLineDash([S * 0.06, S * 0.05]); q.lineWidth = Math.max(1, S * 0.022); q.strokeStyle = 'rgba(255,236,226,.7)';
      lv.cells.forEach(function (p) { q.beginPath(); q.roundRect(ox + p[0] * S + S * 0.07, oy + p[1] * S + S * 0.07, S * 0.86, S * 0.86, S * 0.08); q.stroke(); });
      q.setLineDash([]);
      roomDirty = false;
    }
    function drawCat(q, c, t) {
      var k = (S / cell) * c.s, bx = (c.d.body[0] + c.d.body[2]) / 2, by = (c.d.body[1] + c.d.body[3]) / 2, held = drag && drag.c === c;
      var sp = Math.hypot(c.vx, c.vy), a = Math.atan2(c.vy, c.vx), st = LITE ? 0 : Math.min(0.12, sp * 0.0045), breathe = c.petting && !LITE ? Math.sin(t / 120) * 0.018 : 0;
      var shape = function (dx, dy) {
        q.translate(c.x + dx, c.y + c.hop + dy);
        if (st) { q.rotate(a); q.scale(1 + st, 1 - st * 0.6); q.rotate(-a); }
        q.scale(1 + c.sq + breathe, 1 - c.sq - breathe * 0.6);
        if (c.lean) q.transform(1, 0, c.lean, 1, 0, 0);
        q.rotate(c.r * Math.PI / 2 + c.ang); q.scale(k, k);
      };
      var lift = held ? 1 : Math.min(1, -c.hop / (S * 0.3));
      q.save(); q.globalAlpha = 0.34 - lift * 0.12; shape(S * (0.04 + lift * 0.1), S * (0.07 + lift * 0.16)); q.drawImage(c.sh, -bx - c.sh.pad, -by - c.sh.pad); q.restore();
      q.save(); shape(0, 0); q.drawImage(c.img, -bx, -by); q.restore();
    }
    function render(t) {
      if (!W || !lv) return;
      if (roomDirty) paintRoom();
      if (dirty) { sg.setTransform(1, 0, 0, 1, 0, 0); sg.drawImage(room, 0, 0); sg.setTransform(DPR, 0, 0, DPR, 0, 0); order.forEach(function (c) { if (!c.live) drawCat(sg, c, t); }); dirty = false; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(stat, 0, 0); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (drag) { var at = placeFor(drag.c); if (at) { g.fillStyle = 'rgba(255,240,228,.42)'; drag.c.cells.forEach(function (p) { g.beginPath(); g.roundRect(ox + (p[0] + at[0]) * S + S * 0.06, oy + (p[1] + at[1]) * S + S * 0.06, S * 0.88, S * 0.88, S * 0.12); g.fill(); }); } }
      if (hint && hint.cells) { var al = 0.45 + 0.35 * Math.sin(t / 170); g.lineWidth = Math.max(2, S * 0.05); g.strokeStyle = 'rgba(255,248,240,' + al + ')'; hint.cells.forEach(function (p) { g.beginPath(); g.roundRect(ox + p[0] * S + S * 0.1, oy + p[1] * S + S * 0.1, S * 0.8, S * 0.8, S * 0.14); g.stroke(); }); }
      order.forEach(function (c) { if (c.live) drawCat(g, c, t); });
    }
    // springs: the place follows the hand with a little lag, the body leans against the way it moves and settles
    function step(dt) {
      var any = false, n = Math.min(4, Math.max(1, Math.round(dt / 16.7))), now = performance.now();
      cats.forEach(function (c) {
        var t = target(c), held = drag && drag.c === c, was = c.live;
        for (var i = 0; i < n; i++) {
          var kk = held ? 0.34 : 0.2, dmp = held ? 0.62 : 0.68;
          c.vx = c.vx * dmp + (t.x - c.x) * kk; c.vy = c.vy * dmp + (t.y - c.y) * kk; c.x += c.vx; c.y += c.vy;
          c.vs = c.vs * 0.7 + (t.s - c.s) * 0.22; c.s += c.vs;
          c.vsq = c.vsq * 0.8 - c.sq * 0.2; c.sq += c.vsq;
          if (!LITE) { c.vlean = c.vlean * 0.72 + (Math.max(-0.22, Math.min(0.22, -c.vx * 0.012)) - c.lean) * 0.24; c.lean += c.vlean; }
          c.vang = c.vang * 0.66 - c.ang * 0.24; c.ang += c.vang;
          if (c.hop < 0 || c.vhop) { c.vhop += S * 0.012; c.hop += c.vhop; if (c.hop >= 0) { c.hop = 0; c.vhop = Math.abs(c.vhop) > S * 0.02 ? -c.vhop * 0.25 : 0; } }
        }
        var moving = Math.abs(c.vx) + Math.abs(c.vy) > 0.04 || Math.abs(t.x - c.x) + Math.abs(t.y - c.y) > 0.1 || Math.abs(c.vs) + Math.abs(t.s - c.s) > 0.001
          || Math.abs(c.sq) + Math.abs(c.vsq) > 0.0008 || Math.abs(c.lean) + Math.abs(c.vlean) > 0.001 || Math.abs(c.ang) + Math.abs(c.vang) > 0.001 || c.hop || c.vhop;
        c.live = !!(held || moving || c.petting || (c.shakeUntil && c.shakeUntil > now));
        if (c.shakeUntil > now) c.lean = Math.sin(now / 28) * 0.12 * (c.shakeUntil - now) / 500;
        if (!c.live) { c.x = t.x; c.y = t.y; c.s = t.s; c.vx = c.vy = c.vs = c.sq = c.vsq = c.lean = c.vlean = c.ang = c.vang = 0; }
        if (was !== c.live) dirty = true;
        if (c.live) any = true;
      });
      if (hint && now > hint.until) { hint = null; }
      return any || !!hint;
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
    function done() {
      if (won || !cats.every(function (c) { return c.at; })) return;
      won = true; hint = null; keepState();
      var s = store(saveKey()) || {}; store(saveKey(), { lv: lv.n + 1, place: {}, best: Math.max(lv.n + 1, s.best || 1) }); if (who) outbox(who, lv.n + 1);
      cats.forEach(function (c, i) { later(function () { c.vhop = -S * 0.11; c.hop = -0.01; c.vsq = 0.05; kick(); }, 120 + i * 110); });
      later(function () { sfx('win'); }, 250);
      later(function () {
        winEl.innerHTML = '<div class="cn-card"><b>Visi aizmiga</b><button type="button" class="cn-go">Tālāk</button></div>';
        winEl.querySelector('.cn-go').addEventListener('click', function () { sfx('next'); start(lv.n + 1); });
        winEl.querySelector('.cn-go').focus({ preventScroll: true });
      }, 1500 + cats.length * 110);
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
      sfx('turn'); c.r = (c.r + 1) % 4; c.cells = cells; c.ang -= Math.PI / 2; c.vsq += 0.04; c.live = true; dirty = true;
      keepState(); kick(); done();
    }
    function drop() {
      var c = drag.c, at = placeFor(c); drag = null; cv.classList.remove('is-drag'); rustle(-1);
      if (at) { c.at = at; c.vsq = 0.07; c.vhop = 0; sfx('place'); }
      else { c.at = null; sfx('miss'); purr(c, false); }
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
          c.vsq = -0.05; sfx('pickup'); hint = null; dirty = true; drag.t = performance.now();
        }
        if (drag) {
          var now2 = performance.now(), dt = Math.max(8, now2 - (drag.t || now2));
          rustle(Math.hypot(pt.x - drag.x, pt.y - drag.y) / dt); drag.t = now2;
          drag.x = pt.x; drag.y = pt.y; kick();
        }
        return;
      }
      if (e.pointerType !== 'mouse' || won) return;
      // a stroke with the mouse over a cat (on the rug or not): it purrs while the hand moves, and quiets slowly after it rests
      var h = hit(pt), c2 = h ? h.c : null, now = performance.now();
      if (hover && hover.c !== c2) { pet(hover.c, false); hover = null; }
      if (!c2) return;
      if (!hover) hover = { c: c2, path: 0, x: pt.x, y: pt.y, t: now };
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

    // ── the hint: a cat lying where nothing can be finished is shown first; else the cat with the fewest places, and where ──
    function giveHint() {
      if (won || !lv) return;
      var placed = cats.filter(function (c) { return c.at; }), free = cats.filter(function (c) { return !c.at; });
      var fixedOf = function (list) { var f = {}; list.forEach(function (c) { c.cells.forEach(function (p) { f[(p[0] + c.at[0]) + ',' + (p[1] + c.at[1])] = 1; }); }); return f; };
      var fixed = fixedOf(placed), res = solve(board, fixed, free.map(function (c) { return c.cells; }), 1, 20000);
      if (!res.count) {
        for (var i = placed.length - 1; i >= 0; i--) {
          var others = placed.filter(function (_c, j) { return j !== i; });
          if (solve(board, fixedOf(others), free.concat([placed[i]]).map(function (c) { return c.cells; }), 1, 4000).count) {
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
      sfx('hint'); fewest.c.vsq = 0.06; fewest.c.live = true; dirty = true; toast(fewest.c.name + ' grib gulēt šeit'); kick();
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
    var api = { close: close, level: function () { return lv; }, geo: function () { return { S: S, ox: ox, oy: oy, rect: cv.getBoundingClientRect() }; }, cats: function () { return cats; }, start: start, hint: giveHint,
      // development: lay every cat but `keep` where the first solution puts them
      fill: function (keep) {
        var res = solve(board, {}, cats.map(function (c) { return c.base; }), 1);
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
        loadBoard().then(function (list) {
          var ol = el.querySelector('.cn-board'); if (closed || !ol) return;
          var by = {}; list.forEach(function (p) { by[p.name] = p.level; });
          if (who) by[who] = Math.max(by[who] || 0, (store(saveKey()) || {}).lv || 1);   // this computer's own level, before the server has it
          var rows = Object.keys(by).map(function (n) { return { name: n, level: by[n] }; }).sort(function (x, y) { return y.level - x.level || x.name.localeCompare(y.name, 'lv'); });
          ol.innerHTML = rows.length ? '<li class="cn-bhead" aria-hidden="true"><b></b><i></i><span></span><em>Līmenis</em></li>' + rows.slice(0, 100).map(function (p, i) {
            return '<li' + (p.name === who ? ' class="is-me"' : '') + '><b>' + (i + 1) + '</b><i>' + pic(p.name) + '</i><span title="' + esc(p.name) + '">' + esc(p.name.replace(/^Anonīm(ā|ais) /, '')) + '</span>'
              + '<em>' + p.level + '</em></li>';
          }).join('') : '<li class="cn-bnone">Vēl neviens nav pabeidzis līmeni</li>';
          var me = ol.querySelector('.is-me'); if (me) me.scrollIntoView({ block: 'nearest' });
        });
      } else if (!find) {
        var firsts = {}; duty.forEach(function (raw) { var f0 = nice(raw).split(' ')[0]; firsts[f0] = (firsts[f0] || 0) + 1; });
        var label = function (n) { var p = n.split(' '); return firsts[p[0]] > 1 && p[1] ? p[0] + ' ' + p[p.length - 1].charAt(0) + '.' : p[0]; };   // two Viktorijas: "Viktorija B.", "Viktorija P."
        var faces = duty.map(function (raw) { var n = nice(raw); if (n === last) onDuty = true; return '<button type="button" class="cn-face' + (n === last ? ' is-me' : '') + '" data-p="' + esc(n) + '" title="' + esc(n) + '"><i>' + pic(n, raw) + '</i><span>' + esc(label(n)) + '</span></button>'; }).join('');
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
      var f0 = el.querySelector('.cn-face.is-me, .cn-pill.is-go, .cn-face, .cn-pill'); if (f0 && !find) f0.focus({ preventScroll: true });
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
