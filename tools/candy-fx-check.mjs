// Konfektes: every effect set off once, at each fixed quality (Q 0, 1, 2), with the old and the 2.0
// graphics, on the same boards and moves. Fails on any page error, console error, or drawImage given
// something that is not a ready picture (a div, a number, an image not loaded) or a NaN size.
// Run it before any long benchmark (tools/candy-perf.mjs).
//   PORT=8027 NODE_PATH=tests/e2e/node_modules node tools/candy-fx-check.mjs [SHOTS_DIR]
// SHOTS_DIR: frames of each effect at Q 2, old and 2.0 side by side (design review)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium } = req('playwright'), { PNG } = req('pngjs'), pixelmatch = req('pixelmatch');
const SHOTS = process.argv[2];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null, QS = (process.env.QS || '0,1,2').split(',').map(Number);   // a quick look: ONLY=bomb QS=2

// in every frame: drawImage checked, console errors kept
const GUARD = (c2) => {
  try { localStorage.setItem('minkaCandy2', c2 ? '1' : '0'); } catch (_e) {}
  window.__candyTest = (a) => { window.__ct = a; };
  const bad = window.__bad = [];
  const D = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (im, ...a) {
    const ready = im && (im.tagName === 'IMG' ? im.complete && im.naturalWidth > 0 : im.tagName === 'CANVAS' ? im.width > 0 && im.height > 0
      : /^(ImageBitmap|OffscreenCanvas|HTMLVideoElement|SVGImageElement|VideoFrame)$/.test(im.constructor && im.constructor.name));
    if (!ready) bad.push('drawImage(' + (im == null ? im : im.tagName || (im.constructor && im.constructor.name) || typeof im) + ') ' + (new Error().stack.split('\n')[2] || '').trim());
    else if (a.some((v) => typeof v !== 'number' || !isFinite(v))) bad.push('drawImage size ' + a.join(',') + ' ' + (new Error().stack.split('\n')[2] || '').trim());
    return D.call(this, im, ...a);
  };
};

// the boards: a pattern with no match anywhere, then the few cells a test needs
const SETUPS = () => {
  const ct = window.__ct, G = ct.G(), B = G.board, NY = B.length, NX = B[0].length;
  const T = [...new Set(B.flat().filter((c) => c && c.t >= 0).map((c) => c.t))].sort((a, b) => a - b);
  const pc = (t, o) => Object.assign({ t, s: null, dy: 0, k: 1, a: 1, sq: 0 }, o || {});
  const calm = () => { for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { B[y][x] = pc(T[(x + 2 * y) % 4]); if (G.jelly[y]) G.jelly[y][x] = 0; } };
  const A = T[4 % T.length], Bt = T[5 % T.length] === A ? T[(4 + 1) % 4] : T[5 % T.length];
  const blockers = () => {   // round the middle: two ice, chocolate, a lock, a bean, jelly of both layers, a golden cup
    B[5][1] = pc(-2, { ice: 2 }); B[5][2] = pc(-2, { ice: 1 }); B[5][5] = pc(-4); B[2][5].lock = 1; B[1][6] = pc(-5);
    G.jelly[3][1] = 2; G.jelly[3][2] = 1; G.jelly[4][3] = 2; G.jelly[2][3] = 1; B[4][4].gold = true;
  };
  return { NX, NY, T, A, Bt, pc, calm, blockers, B, G };
};

const CASES = [
  // [name, level, setup (runs in the page with the helpers above), the move, check after]
  ['match', 12, null, 'pick'],
  ['jelly level', 14, null, 'pick'],
  ['ice level', 16, null, 'pick'],
  ['four: striped made', 12, 'S.calm(); S.blockers(); [0,1,3].forEach(x => S.B[3][x] = S.pc(S.A)); S.B[3][2] = S.pc(S.Bt); S.B[4][2] = S.pc(S.A);', [2, 3, 2, 4], 'hv'],
  ['five: bomb made', 12, 'S.calm(); S.blockers(); [0,1,3,4].forEach(x => S.B[3][x] = S.pc(S.A)); S.B[3][2] = S.pc(S.Bt); S.B[4][2] = S.pc(S.A);', [2, 3, 2, 4], 'bomb'],
  ['L: wrapped made', 12, 'S.calm(); S.blockers(); S.B[1][2] = S.pc(S.A); S.B[2][2] = S.pc(S.A); S.B[3][0] = S.pc(S.A); S.B[3][1] = S.pc(S.A); S.B[3][2] = S.pc(S.Bt); S.B[4][2] = S.pc(S.A);', [2, 3, 2, 4], 'w'],
  ['striped h fires', 12, 'S.calm(); S.blockers(); S.B[3][0] = S.pc(S.A); S.B[3][1] = S.pc(S.A); S.B[3][2] = S.pc(S.Bt); S.B[4][2] = S.pc(S.A, { s: "h" });', [2, 3, 2, 4]],
  ['striped v fires', 12, 'S.calm(); S.blockers(); S.B[3][0] = S.pc(S.A); S.B[3][1] = S.pc(S.A); S.B[3][2] = S.pc(S.Bt); S.B[4][2] = S.pc(S.A, { s: "v" });', [2, 3, 2, 4]],
  ['wrapped fires', 12, 'S.calm(); S.blockers(); S.B[3][0] = S.pc(S.A); S.B[3][1] = S.pc(S.A); S.B[3][2] = S.pc(S.Bt); S.B[4][2] = S.pc(S.A, { s: "w" });', [2, 3, 2, 4]],
  ['gold cup cleared', 12, 'S.calm(); S.B[3][0] = S.pc(S.A, { gold: true }); S.B[3][1] = S.pc(S.A); S.B[3][2] = S.pc(S.Bt); S.B[4][2] = S.pc(S.A);', [2, 3, 2, 4]],
  ['striped + striped', 12, 'S.calm(); S.blockers(); S.B[3][3] = S.pc(S.A, { s: "h" }); S.B[3][4] = S.pc(S.Bt, { s: "v" });', [3, 3, 4, 3], 'combo'],
  ['striped + wrapped', 12, 'S.calm(); S.blockers(); S.B[3][3] = S.pc(S.A, { s: "h" }); S.B[3][4] = S.pc(S.Bt, { s: "w" });', [3, 3, 4, 3], 'combo'],
  ['wrapped + wrapped', 12, 'S.calm(); S.blockers(); S.B[3][3] = S.pc(S.A, { s: "w" }); S.B[3][4] = S.pc(S.Bt, { s: "w" });', [3, 3, 4, 3], 'combo'],
  ['bomb + sweet', 12, 'S.calm(); S.blockers(); S.B[3][3] = S.pc(-1); S.B[3][4] = S.pc(S.A);', [3, 3, 4, 3], 'combo'],
  ['bomb + striped', 12, 'S.calm(); S.blockers(); S.B[3][3] = S.pc(-1); S.B[3][4] = S.pc(S.A, { s: "h" });', [3, 3, 4, 3], 'combo'],
  ['bomb + wrapped', 12, 'S.calm(); S.blockers(); S.B[3][3] = S.pc(-1); S.B[3][4] = S.pc(S.A, { s: "w" });', [3, 3, 4, 3], 'combo'],
  ['bomb + bomb', 12, 'S.calm(); S.blockers(); S.B[3][3] = S.pc(-1); S.B[3][4] = S.pc(-1);', [3, 3, 4, 3], 'combo'],
  ['hammer', 12, 'S.calm(); S.blockers();', ['hammer', [5, 5]]],
  ['row clear', 12, 'S.calm(); S.blockers();', ['row', [0, 5]]],
  ['hand swap', 12, 'S.calm(); S.B[3][0] = S.pc(S.A); S.B[3][1] = S.pc(S.A); S.B[3][2] = S.pc(S.Bt); S.B[4][2] = S.pc(S.A);', ['hand', [2, 3], [2, 4]]],
  ['level won', 12, null, 'win'],
];

const PICK = () => {   // the swap that matches the most plain pieces (as tools/candy-perf.mjs)
  const B = window.__ct.G().board, NY = B.length, NX = B[0].length;
  const ok = (c) => c && c.t >= 0 && !c.lock, t = (x, y) => (x >= 0 && y >= 0 && x < NX && y < NY && B[y][x] ? B[y][x].t : -9);
  const len = (x, y, k) => { let h = 1, v = 1; for (let i = x - 1; t(i, y) === k; i--) h++; for (let i = x + 1; t(i, y) === k; i++) h++;
    for (let i = y - 1; t(x, i) === k; i--) v++; for (let i = y + 1; t(x, i) === k; i++) v++; return (h >= 3 ? h : 0) + (v >= 3 ? v : 0); };
  let best = null, bv = 0;
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const x2 = x + dx, y2 = y + dy; if (x2 >= NX || y2 >= NY || !ok(B[y][x]) || !ok(B[y2][x2])) continue;
    [B[y][x], B[y2][x2]] = [B[y2][x2], B[y][x]];
    const v = len(x, y, B[y][x].t) + len(x2, y2, B[y2][x2].t);
    [B[y][x], B[y2][x2]] = [B[y2][x2], B[y][x]];
    if (v > bv) { bv = v; best = [x, y, x2, y2]; }
  }
  return best;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ args: ['--mute-audio'] });
const fails = [], seen = {};
for (const c2 of [false, true]) {
  const mode = c2 ? '2.0' : 'old';
  const ctx = await b.newContext({ viewport: { width: 1470, height: 745 }, deviceScaleFactor: SHOTS ? 2 : 1, timezoneId: 'Europe/Riga' });
  await ctx.route(/.*/, (r) => { const q = r.request(); return q.method() !== 'GET' && q.method() !== 'HEAD' || /rgapp\.page|workers\.dev/.test(q.url()) ? r.abort() : r.continue(); });   // never writes real data
  await ctx.addInitScript(GUARD, c2);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('page error: ' + (e.stack || e.message).split('\n').slice(0, 2).join(' ')));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:' + (process.env.PORT || 8027) + '/index.html', { waitUntil: 'load' });
  let f; for (let i = 0; i < 60 && !(f = p.frames().find((x) => /kalendars/.test(x.url()))); i++) await sleep(250);
  await f.locator('.mk-cl-candy').first().waitFor({ state: 'attached', timeout: 30000 }); await sleep(1500);
  await f.locator('.mk-cl-candy').first().click({ force: true });
  await f.waitForFunction(() => window.__ct, null, { timeout: 15000 });
  await f.waitForFunction(() => { const e = document.querySelector('.pc98-candy'); return e && e.style.visibility !== 'hidden'; }, null, { timeout: 20000 });
  await f.evaluate((s) => { window.__setups = s; }, SETUPS.toString());
  // The HUD can request individual sprites even in classic mode. Check the loaded board art.
  const c2on = await f.evaluate(() => window.__ct.graphics2());
  if (c2on !== c2) fails.push(mode + ': the 2.0 switch did not take');
  for (const q of QS) {
    for (const [name, lv, setup, move, expect] of CASES.filter(([n]) => !ONLY || ONLY.test(n))) {
      const before = errs.length;
      await f.evaluate(({ lv, q }) => { window.__ct.start(lv, 4242, 20); window.__ct.setQ(q, true); window.__bad.length = 0; document.querySelectorAll('.sw-over,.sw-sheet').forEach((e) => e.remove()); }, { lv, q });
      await f.waitForFunction(() => (() => { const s = window.__ct.state(); return !s.busy && !s.anim && !s.fx; })(), null, { timeout: 8000 }).catch(() => {});
      if (setup) await f.evaluate((src) => { const S = (0, eval)('(' + window.__setups + ')')(); new Function('S', src)(S); }, setup);
      const score0 = await f.evaluate(() => window.__ct.G().score);
      await f.evaluate(({ move, pick }) => {
        const ct = window.__ct;
        if (move === 'pick') { const m = (0, eval)('(' + pick + ')')(); if (m) ct.swap(...m); }
        else if (move === 'win') ct.win();
        else if (typeof move[0] === 'string') ct.boost(move[0], move[1], move[2]);
        else ct.swap(...move);
      }, { move, pick: PICK.toString() });
      if (SHOTS && q === 2) for (const [i, t] of [[0, 120], [1, 200], [2, 380]]) { await sleep(t); await f.locator('.pc98-well').first().screenshot({ path: `${SHOTS}/${name.replace(/[^a-z0-9]+/gi, '-')}-${c2 ? 'd' : 'old'}-${i}.png` }); }
      const settled = await f.waitForFunction(() => (() => { const s = window.__ct.state(); return !s.busy && !s.anim && !s.fx; })(), null, { timeout: 12000 }).then(() => true, () => false);
      const st = await f.evaluate(() => { const G = window.__ct.G(), all = G.board.flat().filter(Boolean); return { bad: window.__bad.slice(0, 3), nbad: window.__bad.length, score: G.score, hv: all.some((c) => c.s === 'h' || c.s === 'v'), w: all.some((c) => c.s === 'w'), bomb: all.some((c) => c.t === -1) }; });
      const why = [];
      if (st.nbad) why.push(st.nbad + ' bad draw(s): ' + st.bad.join(' | '));
      if (errs.length > before) why.push(errs.slice(before, before + 3).join(' | '));
      if (!settled) why.push('never settled (12 s): ' + JSON.stringify(await f.evaluate(() => window.__ct.state())));
      if (expect === 'combo' ? st.score < score0 + 300 : expect && !st[expect]) why.push('the effect did not happen (' + expect + ')');
      if (move === 'pick' && st.score <= score0) why.push('no match was made');
      const key = mode + ' Q' + q + ' ' + name;
      seen[key] = why.length ? 'FAIL' : 'ok'; if (process.env.V) console.log('  ' + key + ' ' + seen[key]);
      if (why.length) fails.push(key + ': ' + why.join('; '));
    }
    // the hint drawn from the still board (only its two cells each frame) must look exactly as the whole board drawn
    // (no colour bomb on it: a bomb's pulse is held still while only the hint moves)
    if (q === 2) {
      const pngs = await f.evaluate(() => {
        const ct = window.__ct; ct.start(12, 4242, 20); ct.setQ(2, true);
        const B = ct.G().board; B[2][3].s = 'w'; B[4][4].gold = true; B[5][2].s = 'h';
        const h = ct.hintNow(), out = [], t0 = performance.now();
        for (const t of [0, 90, 170, 260]) out.push([ct.paint(t0 + t, false), ct.paint(t0 + t, true)]);
        return { h, out };
      });
      let worst = 0;
      for (const [a, b2] of pngs.out) {
        const A = PNG.sync.read(Buffer.from(a.split(',')[1], 'base64')), Bp = PNG.sync.read(Buffer.from(b2.split(',')[1], 'base64'));
        const D = new PNG({ width: A.width, height: A.height }), n = pixelmatch(A.data, Bp.data, D.data, A.width, A.height, { threshold: 0.05 });
        if (SHOTS && n) { writeFileSync(`${SHOTS}/hint-diff-${mode}.png`, PNG.sync.write(D)); writeFileSync(`${SHOTS}/hint-a-${mode}.png`, PNG.sync.write(A)); writeFileSync(`${SHOTS}/hint-b-${mode}.png`, PNG.sync.write(Bp)); }
        worst = Math.max(worst, n / (A.width * A.height));
      }
      const key = mode + ' Q2 hint from the still board';
      seen[key] = pngs.h && worst < 0.002 ? 'ok' : 'FAIL';
      if (seen[key] !== 'ok') fails.push(key + ': ' + (pngs.h ? (worst * 100).toFixed(2) + '% of the pixels differ' : 'no hint'));
      if (process.env.V) console.log('  ' + key + ' ' + seen[key] + ' (' + (worst * 100).toFixed(3) + '% differ)');
    }
    console.log(mode + ' Q' + q + ': ' + CASES.filter(([n]) => seen[mode + ' Q' + q + ' ' + n] === 'ok').length + '/' + CASES.filter(([n]) => !ONLY || ONLY.test(n)).length + ' ok');
  }
  await ctx.close();
}
await b.close();
if (fails.length) { console.log('\nFAILED:\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('all ' + Object.keys(seen).length + ' effect runs clean');
