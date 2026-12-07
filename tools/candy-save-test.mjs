// Konfektes autosave and outbox checks (development only). Real play mode (tweens run), synthetic data, every
// /api/candy* request answered here: nothing reaches the real server.
//
//   MINKA_AUDIT_PORT=8027 node scripts/local-audit-server.mjs &
//   NODE_PATH=tests/e2e/node_modules PORT=8027 node tools/candy-save-test.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = process.env.PORT || 8027, WHO = 'Tests Spēlētājs', RUN = 'minkaCandyRunV1|' + WHO;

let failed = 0;
const check = (name, ok, note) => { if (!ok) failed++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (note ? ': ' + note : '')); };
const print = (G) => JSON.stringify([G.level, G.moves, G.score, G.goal, G.jellyLeft, G.iceLeft, G.board.map((r) => r.map((c) => (c ? [c.t, c.s || 0, c.lock ? 1 : 0, c.timer || 0, c.ice || 0, c.gold ? 1 : 0] : null)))]);

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1470, height: 900 } });
const posts = [];
let serverDown = false;
await ctx.route(/\/api\/candy/, (route) => {
  const r = route.request();
  if (r.method() === 'POST') posts.push(JSON.parse(r.postData() || '{}'));
  if (serverDown && r.method() === 'POST') return route.fulfill({ status: 503, body: '{"ok":false}' });
  return route.fulfill({ status: 200, contentType: 'application/json', body: r.method() === 'GET' ? '{"ok":true,"players":[],"top":[],"data":{"lv":1,"st":{}}}' : '{"ok":true,"counted":true}' });
});
await ctx.addInitScript((who) => {
  try { localStorage.setItem('minkaCandySfxOff', '1'); if (!localStorage.getItem('minkaCandyPlayerV1')) localStorage.setItem('minkaCandyPlayerV1', JSON.stringify({ name: who })); } catch (_e) {}
  window.__candyTest = (a) => { window.__ct = a; };
}, WHO);
const p = await ctx.newPage(), errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const openGame = async () => {
  await p.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load' });
  await p.waitForTimeout(5000);
  const f = p.frames().find((x) => /kalendars/.test(x.url()));
  await f.locator('.mk-cl-candy').first().click({ force: true });
  await f.waitForFunction(() => window.__ct, null, { timeout: 15000 });
  await p.waitForTimeout(3000);
  // the audit page answers every API call in the page itself: /api/candy goes through this stand-in instead
  for (const fr of p.frames()) await fr.evaluate(() => {
    const real = window.fetch; window.__posts = []; window.__down = false;
    window.fetch = async (input, o = {}) => {
      const url = String(input && input.url || input);
      if (!/\/api\/candy/.test(url)) return real(input, o);
      if ((o.method || 'GET') === 'POST') { window.top.__posts.push(JSON.parse(o.body || '{}')); if (window.top.__down) return new Response('{"ok":false}', { status: 503 }); return new Response('{"ok":true,"counted":true}', { status: 200 }); }
      return new Response('{"ok":true,"players":[],"top":[],"data":{"lv":1,"st":{}}}', { status: 200 });
    };
  }).catch(() => {});
  return f;
};

// 1. a move, closed while it still falls: the move is finished, then kept
let f = await openGame();
const mid = await f.evaluate(async ({ RUN }) => {
  const ct = window.__ct; ct.start(9, 777);
  const G = ct.G(), moves0 = G.moves, B = G.board;
  const runOf = () => { for (let y = 0; y < B.length; y++) for (let x = 0; x < B[y].length; x++) { const t = B[y][x] && B[y][x].t; if (!(t >= 0)) continue; if (B[y][x + 2] && B[y][x + 1].t === t && B[y][x + 2].t === t) return 1; if (B[y + 2] && B[y + 1][x].t === t && B[y + 2][x].t === t) return 1; } };
  let mv = null;
  for (let y = 0; y < B.length && !mv; y++) for (let x = 0; x < B[y].length && !mv; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const a = B[y][x], c = B[y + dy] && B[y + dy][x + dx]; if (!a || !c || a.t < 0 || c.t < 0 || a.lock || c.lock || a.s || c.s) continue;
    B[y][x] = c; B[y + dy][x + dx] = a; const ok = runOf(); B[y][x] = a; B[y + dy][x + dx] = c; if (ok) { mv = [x, y, x + dx, y + dy]; break; }
  }
  const cv = document.querySelector('.pc98-board'), r = cv.getBoundingClientRect(), at = (x, y) => ({ clientX: r.left + (x + 0.5) * r.width / B[0].length, clientY: r.top + (y + 0.5) * r.height / B.length, pointerId: 1, bubbles: true });
  cv.dispatchEvent(new PointerEvent('pointerdown', at(mv[0], mv[1]))); cv.dispatchEvent(new PointerEvent('pointerup', at(mv[0], mv[1])));
  cv.dispatchEvent(new PointerEvent('pointerdown', at(mv[2], mv[3]))); cv.dispatchEvent(new PointerEvent('pointerup', at(mv[2], mv[3])));
  await new Promise((res) => setTimeout(res, 60));   // mid-swap: the tweens are running
  const busyBefore = ct.G().moves === moves0 - 1;
  window.dispatchEvent(new Event('pagehide'));
  const saved = JSON.parse(localStorage.getItem(RUN) || 'null');
  return { moves0, busyBefore, saved, now: ct.G(), rs: ct.G().rnd.get() };
}, { RUN });
check('closed mid-move: the move counted', mid.busyBefore);
check('closed mid-move: a run is kept', !!mid.saved && mid.saved.g.moves === mid.moves0 - 1, mid.saved ? 'moves ' + mid.saved.g.moves : 'none');
check('closed mid-move: kept = the finished board', mid.saved && print(mid.saved.g) === print(mid.now) && mid.saved.rs === mid.rs);
check('kept board has no gaps', mid.saved && mid.saved.g.board.every((r) => r.every((c) => c && c.t !== undefined)));

// 2. the page again: the same board, moves, points and generator place
f = await openGame();
const back = await f.evaluate(() => { const G = window.__ct.G(); return { G, rs: G.rnd.get() }; });
check('reopened: exactly where it was left', print(back.G) === print(mid.saved.g) && back.rs === mid.saved.rs, 'level ' + back.G.level + ', moves ' + back.G.moves);

// 3. the next refill is the same as it would have been (the generator resumed, not reseeded)
const nextA = await f.evaluate(() => { const G = window.__ct.G(); return [G.rnd(), G.rnd(), G.rnd()]; });
const r2 = (() => { let a = mid.saved.rs >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
check('reopened: the generator continues', JSON.stringify(nextA) === JSON.stringify([r2(), r2(), r2()]));

// 4. a made level with the server down: kept in the outbox, sent once when it is back, never twice
await p.evaluate(() => { window.__posts = []; window.__down = true; });
await f.evaluate(() => { window.__ct.win(); });
await p.waitForTimeout(800);
const queued = await f.evaluate(() => (JSON.parse(localStorage.getItem('minkaCandyOutboxV1') || '{}').q || []).filter((x) => x.k === 'play'));
check('server down: the made level waits in the outbox', queued.length === 1, queued.length + ' waiting');
check('the made level ends the kept run', await f.evaluate((RUN) => !localStorage.getItem(RUN), RUN));
await p.evaluate(() => { window.__posts = []; window.__down = false; });
// (the 'online' event itself: the audit page's calendar re-inits on it and closes the game first; the game also sends on open)
await f.evaluate(() => window.__ct.sendOut());
await p.waitForTimeout(1500);
const playPosts = (await p.evaluate(() => window.__posts)).filter((x) => x.playId);
check('net back: sent once with its id', playPosts.length === 1 && playPosts[0].playId === queued[0].id, playPosts.length + ' sent');
check('net back: outbox empty', await f.evaluate(() => !(JSON.parse(localStorage.getItem('minkaCandyOutboxV1') || '{}').q || []).length));

check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await b.close();
console.log(failed ? failed + ' failed' : 'all passed');
process.exit(failed ? 1 : 0);
