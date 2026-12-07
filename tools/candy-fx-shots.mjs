// Konfektes: frames of the effects (a match on jelly, a special combo) for the 2.0 before/after (development only).
// The same level, seed and move every run; frames taken back to back after the move.
//   PORT=8027 NODE_PATH=tests/e2e/node_modules node tools/candy-fx-shots.mjs OUT_DIR label      (C2=1 for the 2.0 sprites)
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [OUT, LABEL = 'now'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1470, height: 900 }, deviceScaleFactor: 2 });
await p.route(/.*/, (r) => (r.request().method() !== 'GET' || /rgapp\.page|workers\.dev/.test(r.request().url()) ? r.fulfill({ status: 200, body: '{}' }) : r.continue()));   // never writes real data
await p.addInitScript((c2) => { window.__candyTest = (a) => { window.__ct = a; }; try { localStorage.setItem('minkaCandy2', c2 ? '1' : '0'); } catch (_e) {} }, !!process.env.C2);
await p.goto('http://127.0.0.1:' + (process.env.PORT || 8027) + '/index.html', { waitUntil: 'load' });
await p.waitForTimeout(5000);
const f = p.frames().find((x) => /kalendars/.test(x.url()));
await f.locator('.mk-cl-candy').first().click({ force: true });
await f.waitForFunction(() => window.__ct, null, { timeout: 15000 });
await p.waitForTimeout(3000);

// the swap that matches the most plain pieces (as tools/candy-perf.mjs)
const PICK = () => {
  const G = window.__ct.G(), B = G.board, NY = B.length, NX = B[0].length;
  const ok = (c) => c && c.t >= 0 && !c.lock, t = (x, y) => (x >= 0 && y >= 0 && x < NX && y < NY && B[y][x] ? B[y][x].t : -9);
  const len = (x, y, k) => { let h = 1, v = 1; for (let i = x - 1; t(i, y) === k; i--) h++; for (let i = x + 1; t(i, y) === k; i++) h++;
    for (let i = y - 1; t(x, i) === k; i--) v++; for (let i = y + 1; t(x, i) === k; i++) v++; return (h >= 3 ? h : 0) + (v >= 3 ? v : 0); };
  let best = null, bv = 0;
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const x2 = x + dx, y2 = y + dy; if (x2 >= NX || y2 >= NY || !ok(B[y][x]) || !ok(B[y2][x2])) continue;
    [B[y][x], B[y2][x2]] = [B[y2][x2], B[y][x]];
    const v = len(x, y, B[y][x].t) + len(x2, y2, B[y2][x2].t);
    [B[y][x], B[y2][x2]] = [B[y2][x2], B[y][x]];
    if (v > bv) { bv = v; best = [x, y, x2, y2, NX, NY]; }
  }
  return best;
};
const board = f.locator('.pc98-well').first();
async function frames(name, act) {
  await act();
  for (let i = 0; i < 6; i++) { await board.screenshot({ path: `${OUT}/${LABEL}-${name}-${i}.png` }); }
  console.log(name);
}
for (const [lv, name] of [[14, 'match'], [16, 'ice']]) {
  await f.evaluate((lv) => { window.__ct.start(lv, 4242); document.querySelectorAll('.sw-over,.sw-sheet').forEach((e) => e.remove()); }, lv);
  await p.waitForTimeout(2500);
  const m = await f.evaluate(PICK), bb = await f.locator('.pc98-board').first().boundingBox(), at = (x, y) => [bb.x + (x + 0.5) * bb.width / m[4], bb.y + (y + 0.5) * bb.height / m[5]];
  await frames(name, async () => { await p.mouse.move(...at(m[0], m[1])); await p.mouse.down(); await p.mouse.move(...at(m[2], m[3]), { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(260); });
  await p.waitForTimeout(2500);
}
// a striped and a wrapped side by side, set off together: beams, rings, chips
await f.evaluate(() => { window.__ct.start(3, 4242); document.querySelectorAll('.sw-over,.sw-sheet').forEach((e) => e.remove()); });
await p.waitForTimeout(2500);
await frames('combo', async () => { await f.evaluate(() => { const B = window.__ct.G().board; B[3][3].s = 'h'; B[3][4].s = 'w'; window.__ct.combo(3, 3, 4, 3); }); await p.waitForTimeout(120); });
await b.close();
