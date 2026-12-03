// Konfektes: repeatable scenario checks of the game's own engine (development only, never in play).
// Same launch as tools/candy-sim.mjs: headless Chrome, the game's window.__candySim mode and its __candyTest hook.
// Fixed seeds; one line per check; exit code 1 if any check fails.
//
//   node scripts/local-audit-server.mjs &          (port 8012, synthetic data; MINKA_AUDIT_PORT for another)
//   NODE_PATH=tests/e2e/node_modules node tools/candy-scenarios.mjs
//   TO=100   only levels 1..100 (default: as many as the game has)      SOAK=3   the soak over every level, 3 seeds each
//
// The hook gives G(), start(level, seed, extraMoves) and bot(rand, xrays). It does not give the boosters, so they are
// used as a player uses them: the tray's buttons and a pointerdown on the board (in sim mode that all ends at once).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = process.env.PORT || 8012;

let failed = 0;
const check = (name, bad, note) => { if (bad.length) failed++; console.log((bad.length ? 'FAIL ' : 'ok   ') + name + (bad.length ? ': ' + bad.slice(0, 6).join(' | ') + (bad.length > 6 ? ' (+' + (bad.length - 6) + ' more)' : '') : note ? ': ' + note : '')); };

// in the page: the rules re-stated apart from the game's own swapValue (so a wrong hasMove shows), a board's print, a tap
const helpers = () => {
  const fixed = (c) => !c || c.t === -2 || c.t === -3 || c.t === -4 || !!c.lock, special = (c) => !!(c.s || c.t === -1);
  const run = (B) => {
    for (let y = 0; y < B.length; y++) for (let x = 0; x < B[y].length; x++) {
      const t = B[y][x] && B[y][x].t; if (!(t >= 0)) continue;
      if (x + 2 < B[y].length && B[y][x + 1] && B[y][x + 1].t === t && B[y][x + 2] && B[y][x + 2].t === t) return true;
      if (y + 2 < B.length && B[y + 1][x] && B[y + 1][x].t === t && B[y + 2][x] && B[y + 2][x].t === t) return true;
    }
    return false;
  };
  window.__cs = {
    moves(G, plainOnly) {
      const B = G.board, out = [];
      for (let y = 0; y < B.length; y++) for (let x = 0; x < B[y].length; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const nx = x + dx, ny = y + dy; if (ny >= B.length || nx >= B[y].length) continue;
        const a = B[y][x], b = B[ny][nx]; if (fixed(a) || fixed(b)) continue;
        if ((special(a) && special(b)) || a.t === -1 || b.t === -1) { if (!plainOnly) out.push([x, y, nx, ny, 1]); continue; }
        B[y][x] = b; B[ny][nx] = a; const ok = run(B); B[y][x] = a; B[ny][nx] = b;
        if (ok) out.push([x, y, nx, ny, 0]);
      }
      return out;
    },
    print(G) { return JSON.stringify([G.moves, G.score, G.board.map((r) => r.map((c) => (c ? [c.t, c.s || 0, c.lock ? 1 : 0, c.timer || 0, c.ice || 0] : null)))]); },
    shape(G) { const B = G.board, bad = []; B.forEach((r, y) => { if (r.length !== B[0].length) bad.push('row ' + y + ' has ' + r.length + ' cells'); r.forEach((c, x) => { if (!c) bad.push('empty cell ' + x + ',' + y); }); }); return bad; },
    cv() { return document.querySelector('.pc98-board'); },
    tap(G, x, y) {
      const cv = this.cv(), r = cv.getBoundingClientRect(), o = { clientX: r.left + (x + 0.5) * r.width / G.board[0].length, clientY: r.top + (y + 0.5) * r.height / G.board.length, pointerId: 1, bubbles: true };
      cv.dispatchEvent(new PointerEvent('pointerdown', o)); cv.dispatchEvent(new PointerEvent('pointerup', o));
    },
    timer(G) { let m = 99; G.board.forEach((r) => r.forEach((c) => { if (c && c.timer && c.timer < m) m = c.timer; })); return m; },   // the lowest countdown on the board (99: none)
    left(G) { return { jelly: G.jellyLeft, ice: G.iceLeft, collect: G.goal.need - G.goal.got, beans: G.beanNeed - G.beanGot, choc: G.chocLeft, locks: G.lockLeft, specials: G.spNeed - G.spGot }; },
    rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  };
};

const b = await chromium.launch();
const open = async (sim) => {
  const p = await b.newPage({ viewport: { width: 1470, height: 900 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript((sim) => { try { localStorage.setItem('minkaCandySfxOff', '1'); } catch (_e) {} if (sim) window.__candySim = true; window.__candyTest = (a) => { window.__ct = a; }; }, sim);
  await p.addInitScript(helpers);
  await p.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load' });
  await p.waitForTimeout(5000);
  const f = p.frames().find((x) => /kalendars/.test(x.url()));
  await f.locator('.mk-cl-candy').first().click({ force: true });
  await f.waitForFunction(() => window.__ct, null, { timeout: 15000 });
  await p.waitForTimeout(3000);   // the pieces' pictures decode after the game opens (the game deals once more then)
  return { p, f, errors };
};
const { f, errors } = await open(true);

// (a) the same level and seed twice (another level played in between): the same board, result, points, moves
check('a determinism: same level+seed gives the same game', await f.evaluate(() => {
  const ct = window.__ct, cs = window.__cs, bad = [];
  const once = (lv, seed) => { ct.start(lv, seed); const board = cs.print(ct.G()), def = JSON.stringify(ct.G().def); return { board, def, end: JSON.stringify(ct.bot()) + cs.print(ct.G()) }; };
  for (const lv of [1, 8, 12, 19, 37, 64, 88, 100]) for (const seed of [7, 4242]) {
    const one = once(lv, seed); once(lv === 1 ? 50 : lv - 1, seed + 1); const two = once(lv, seed), other = once(lv, seed + 99);
    if (one.board !== two.board) bad.push('level ' + lv + ' seed ' + seed + ': the board is laid differently');
    else if (one.end !== two.end) bad.push('level ' + lv + ' seed ' + seed + ': the bot ends differently');
    if (one.def !== other.def) bad.push('level ' + lv + ': moves or goals differ by seed');
  }
  return bad;
}), '8 levels x 2 seeds');

// (b) every level starts: no error, goals with something to do, moves, a whole board with a move, square cells
// (as many levels as the game has: start() holds a level to the game's last one, so a far one tells the number)
// TO=100: only the first hundred
const starts = await f.evaluate((TO) => {
  const ct = window.__ct, cs = window.__cs, bad = [];
  ct.start(1e6, 1); const MAX = Math.min(TO || 1e6, ct.G().level); if (!(MAX >= 100)) bad.push('the game has ' + MAX + ' levels');
  for (let lv = 1; lv <= MAX; lv++) for (const seed of [1000 + lv, 77]) {
    const at = 'level ' + lv + ' seed ' + seed + ': ';
    try {
      ct.start(lv, seed); const G = ct.G(), left = cs.left(G), r = cs.cv().getBoundingClientRect();
      if (G.level !== lv) bad.push(at + 'is level ' + G.level);
      if (!G.def || !G.def.goals.length) bad.push(at + 'no goal');
      else G.def.goals.forEach((k) => { if (!(left[k] > 0)) bad.push(at + 'goal ' + k + ' has ' + left[k] + ' to do'); });
      if (!(G.moves > 0)) bad.push(at + G.moves + ' moves');
      cs.shape(G).forEach((s) => bad.push(at + s));
      if (!cs.moves(G).length) bad.push(at + 'no valid move');
      if (G.over) bad.push(at + 'over at the start');
      if (Math.abs(r.width / G.board[0].length - r.height / G.board.length) > 0.5 || !(r.width > 0)) bad.push(at + 'cells ' + (r.width / G.board[0].length).toFixed(1) + ' x ' + (r.height / G.board.length).toFixed(1) + ' px');
    } catch (e) { bad.push(at + 'threw ' + e.message); }
  }
  return { bad, max: MAX };
}, +(process.env.TO || 0));
check('b levels 1..' + starts.max + ' start: goal, moves, whole board, a valid move, equal cells', starts.bad, '2 seeds each');

// (c) the boosters, as a player: tray, button, tap. Each takes one from its counter and no move; play goes on after
const count = (k) => f.evaluate((k) => document.querySelector('.sw-boost .sw-bb[data-b="' + k + '"] .sw-badge').textContent, k);
for (const kind of ['hammer', 'row', 'hand']) {
  check('c booster ' + kind + ': counter -1, no move spent, no error, play goes on', await f.evaluate((kind) => {
    const ct = window.__ct, cs = window.__cs, bad = [], q = (s) => document.querySelector(s);
    const n = () => +q('.sw-boost .sw-bb[data-b="' + kind + '"] .sw-badge').textContent;
    try {
      ct.start(1, 11); const G = ct.G(), m0 = G.moves, s0 = G.score;
      if (q('.sw-boost').hidden) q('[data-c="boost"]').click();
      const n0 = n(), before = cs.print(G); q('.sw-boost .sw-bb[data-b="' + kind + '"]').click();
      if (!q('.sw-boost .sw-bb[data-b="' + kind + '"]').classList.contains('is-armed')) bad.push('the button did not arm');
      if (kind === 'hand') {
        // two neighbours that make no match: only the free swap can move them
        const valid = cs.moves(G).map((m) => m.slice(0, 4).join()), B = G.board; let pair = null;
        for (let y = 0; y < B.length && !pair; y++) for (let x = 0; x + 1 < B[y].length && !pair; x++) if (B[y][x].t >= 0 && B[y][x + 1].t >= 0 && B[y][x].t !== B[y][x + 1].t && valid.indexOf([x, y, x + 1, y].join()) < 0) pair = [x, y];
        const ta = B[pair[1]][pair[0]].t, tb = B[pair[1]][pair[0] + 1].t;
        cs.tap(G, pair[0], pair[1]); cs.tap(G, pair[0] + 1, pair[1]);
        if (B[pair[1]][pair[0]].t !== tb || B[pair[1]][pair[0] + 1].t !== ta) bad.push('the two pieces did not change places');
      } else {
        cs.tap(G, 3, 3);
        if (cs.print(G) === before) bad.push('the board did not change');
        if (!(G.score > s0)) bad.push('no points for the cleared pieces');
      }
      if (n() !== n0 - 1) bad.push('counter ' + n0 + ' -> ' + n());
      if (G.moves !== m0) bad.push('moves ' + m0 + ' -> ' + G.moves);
      cs.shape(G).forEach((s) => bad.push(s));
      if (!G.over) {   // an ordinary move after it still goes through (the board is not left locked)
        const mv = cs.moves(G, true)[0], m1 = G.moves; cs.tap(G, mv[0], mv[1]); cs.tap(G, mv[2], mv[3]);
        if (G.moves !== m1 - 1) bad.push('the next ordinary move did not count (moves ' + m1 + ' -> ' + G.moves + ')');
      }
    } catch (e) { bad.push('threw ' + e.message); }
    return bad;
  }, kind), 'left ' + await count(kind));
}
check('c booster at 0: its button is off and a tap takes nothing', await f.evaluate(() => {
  const ct = window.__ct, cs = window.__cs, bad = [], q = (s) => document.querySelector(s), btn = () => q('.sw-boost .sw-bb[data-b="hammer"]');
  ct.start(3, 12); const G = ct.G();
  for (let i = 0; i < 5 && +btn().querySelector('.sw-badge').textContent > 0; i++) { if (q('.sw-boost').hidden) q('[data-c="boost"]').click(); btn().click(); cs.tap(G, 1 + i, 5); }
  if (q('.sw-boost').hidden) q('[data-c="boost"]').click();
  if (+btn().querySelector('.sw-badge').textContent !== 0) bad.push('the hammers did not run out: ' + btn().querySelector('.sw-badge').textContent);
  if (!btn().disabled) bad.push('the button is still on at 0');
  const m0 = G.moves, before = cs.print(G); btn().click(); cs.tap(G, 0, 0);
  if (cs.print(G) !== before || G.moves !== m0) bad.push('a tap with no hammers left changed the board');
  q('.sw-boost .sw-bb[data-b="x"]').click();
  return bad;
}));

// the boosters on whatever is there mid-game (ice, chocolate, locks, beans, holes, countdowns, specials): a refused tap
// takes nothing, a used one takes one from its counter and never a move, the board stays whole and playable
const fuzz = await f.evaluate(() => {
  const ct = window.__ct, cs = window.__cs, bad = [], q = (s) => document.querySelector(s), KEY = 'minkaCandyBoostV1'; let used = 0, refused = 0;
  const left = (k) => (JSON.parse(localStorage.getItem(KEY))['?'] || {})[k];
  [4, 6, 8, 9, 10, 12, 13, 14, 15, 16, 18, 20, 27, 33, 41, 58, 63, 77, 92, 100].forEach((lv, i) => {
    const seed = 7000 + i, r = cs.rng(seed); let at = '';
    try {
      ct.start(lv, seed); const G = ct.G(), nx = G.board[0].length, ny = G.board.length;
      for (let round = 0; round < 10 && !G.over; round++) {
        for (let k = 0; k < 2 && !G.over; k++) { const all = cs.moves(G); if (!all.length) break; const mv = all[(r() * all.length) | 0]; cs.tap(G, mv[0], mv[1]); cs.tap(G, mv[2], mv[3]); }
        if (G.over) break;
        const kind = ['hammer', 'row', 'hand'][(r() * 3) | 0], x = (r() * nx) | 0, y = (r() * ny) | 0, c = G.board[y][x];
        at = 'level ' + lv + ' seed ' + seed + ' round ' + round + ' ' + kind + ' at ' + x + ',' + y + ' (t ' + c.t + (c.s ? ' ' + c.s : '') + (c.lock ? ' lock' : '') + (c.timer ? ' timer' : '') + '): ';
        localStorage.setItem(KEY, JSON.stringify({ '?': { hammer: 9, row: 9, hand: 9 } }));
        if (q('.sw-boost').hidden) q('[data-c="boost"]').click();
        q('.sw-boost .sw-bb[data-b="' + kind + '"]').click();
        const m0 = G.moves, s0 = G.score, before = cs.print(G), choc0 = G.chocLeft, tick0 = cs.timer(G);
        cs.tap(G, x, y); if (kind === 'hand') { const d = [[1, 0], [-1, 0], [0, 1], [0, -1]][(r() * 4) | 0]; cs.tap(G, Math.max(0, Math.min(nx - 1, x + d[0])), Math.max(0, Math.min(ny - 1, y + d[1]))); }
        const n1 = left(kind);
        if (n1 === 9) { refused++; if (cs.print(G) !== before) bad.push(at + 'refused, yet the board changed'); }
        else if (n1 === 8) used++; else bad.push(at + 'counter 9 -> ' + n1);
        if (G.moves < m0) bad.push(at + 'took a move (' + m0 + ' -> ' + G.moves + ')');
        if (G.score < s0) bad.push(at + 'points went down');
        if (G.chocLeft > choc0) bad.push(at + 'the chocolate grew');
        if (tick0 < 99 && cs.timer(G) < tick0) bad.push(at + 'a countdown went down (' + tick0 + ' -> ' + cs.timer(G) + ')');
        cs.shape(G).forEach((s) => bad.push(at + s));
        if (!G.over && !cs.moves(G).length) bad.push(at + 'left a board with no valid move');
        const on = q('.sw-boost .sw-bb.is-armed'); if (on) on.click();   // a refused tap leaves it armed: put it down
      }
    } catch (e) { bad.push(at + 'threw ' + e.message); }
  });
  localStorage.removeItem(KEY); q('.sw-boost .sw-bb[data-b="x"]').click();
  return { bad, note: used + ' used, ' + refused + ' refused' };
});
check('c boosters mid-game on any cell, 20 levels', fuzz.bad, fuzz.note);

// (d) 30 games over mixed levels, played through the board's own input by a seeded random player; after every move:
// one move spent, a whole board, a move to make (else the game must have reshuffled), points never down
// SOAK=n: every level with n seeds instead (a longer hunt)
const SOAK = +(process.env.SOAK || 0), GAMES = [];
if (SOAK) for (let lv = 1; lv <= starts.max; lv++) for (let k = 0; k < SOAK; k++) GAMES.push([lv, 20000 + lv * 100 + k]);
else [1, 2, 4, 6, 8, 10, 12, 13, 15, 19, 20, 23, 27, 31, 36, 38, 42, 46, 50, 53, 57, 61, 66, 70, 74, 79, 84, 90, 95, 100].forEach((lv, i) => GAMES.push([lv, 9000 + i]));
const soak = await f.evaluate((GAMES) => {
  const ct = window.__ct, cs = window.__cs, bad = [], ends = {}; let steps = 0; const t0 = performance.now();
  GAMES.forEach(([lv, seed]) => {
    const at = 'level ' + lv + ' seed ' + seed + ' move ';
    try {
      ct.start(lv, seed); const G = ct.G(), r = cs.rng(seed); let n = 0;
      while (!G.over && n < 200) {
        const all = cs.moves(G); if (!all.length) { bad.push(at + n + ': stuck board (no valid move, no reshuffle)'); break; }
        const mv = all[(r() * all.length) | 0], m0 = G.moves, s0 = G.score; n++; steps++;
        cs.tap(G, mv[0], mv[1]); cs.tap(G, mv[2], mv[3]);
        if (G.moves !== m0 - 1 && !(G.moves > m0 - 1 && G.moves <= m0 + 12)) { bad.push(at + n + ': swap ' + mv.slice(0, 4) + ' did not count (moves ' + m0 + ' -> ' + G.moves + ')'); break; }   // (a golden cup gives moves back)
        if (G.score < s0) { bad.push(at + n + ': points went down'); break; }
        const sh = cs.shape(G); if (sh.length) { bad.push(at + n + ': ' + sh[0]); break; }
        const left = cs.left(G); for (const k in left) if (left[k] < 0 && k !== 'collect' && k !== 'specials') { bad.push(at + n + ': ' + k + ' left is ' + left[k]); break; }
      }
      const end = G.over ? G.result : 'none'; ends[end] = (ends[end] || 0) + 1;
      if (!G.over && !bad.some((s) => s.indexOf(at) === 0)) bad.push(at + n + ': not over after 200 moves');
      if (G.over && ['win', 'lose', 'bomb'].indexOf(G.result) < 0) bad.push(at + n + ': ended as ' + G.result);
    } catch (e) { bad.push(at + '?: threw ' + e.message); }
  });
  return { bad, note: steps + ' moves, ' + JSON.stringify(ends) + ', ' + Math.round(steps / (performance.now() - t0) * 1000) + ' moves/s' };
}, GAMES);
check('d soak: ' + GAMES.length + ' games, mixed levels, no error, no stuck board', soak.bad, soak.note);
check('d page errors while all of it ran', errors);

// the real game (drawn, not the sim): the board as wide as the box gives (7 to 10 columns), its cells still square
const real = await open(false), drawn = await real.f.evaluate(() => {
  const G = window.__ct.G(), r = window.__cs.cv().getBoundingClientRect(), nx = G.board[0].length, ny = G.board.length, bad = window.__cs.shape(G), note = nx + ' x ' + ny + ' cells of ' + (r.width / nx).toFixed(1) + ' x ' + (r.height / ny).toFixed(1) + ' px';
  if (Math.abs(r.width / nx - r.height / ny) > 0.5 || !(r.width > 0)) bad.push(note);
  return { bad, note };
});
check('b equal cells in the drawn game', drawn.bad.concat(real.errors), drawn.note);

await b.close();
console.log(failed ? failed + ' check(s) FAILED' : 'all checks passed');
process.exit(failed ? 1 : 0);
