// Konfektes: still pictures of the board for the art audit and the before/after comparison (development only).
// The game draws normally; levels picked for what they show (jelly, ice, chocolate, locks, beans, specials).
//   node scripts/local-audit-server.mjs &          (port 8012, synthetic data)
//   NODE_PATH=tests/e2e/node_modules node tools/candy-shots.mjs OUT_DIR [label]      (C2=1 for the 2.0 sprites, PORT= another server)
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [OUT, LABEL = 'now'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1470, height: 900 }, deviceScaleFactor: 2 });
await p.route(/.*/, (r) => (r.request().method() !== 'GET' || /rgapp\.page|workers\.dev/.test(r.request().url()) ? r.fulfill({ status: 200, body: '{}' }) : r.continue()));   // never writes real data
await p.addInitScript((c2) => { window.__candyTest = (a) => { window.__ct = a; }; try { localStorage.setItem('minkaCandy2', c2 ? '1' : '0'); } catch (_e) {} }, !!process.env.C2);   // C2=1: Konfektes 2.0 sprites
await p.goto('http://127.0.0.1:' + (process.env.PORT || 8012) + '/index.html', { waitUntil: 'load' });
await p.waitForTimeout(5000);
const f = p.frames().find((x) => /kalendars/.test(x.url()));
await f.locator('.mk-cl-candy').first().click({ force: true });
await f.waitForFunction(() => window.__ct, null, { timeout: 15000 });
await p.waitForTimeout(3000);

// level, what it shows, and whether to lay specials on it (striped both ways, wrapped, the colour bomb, gold, a timer)
const SHOTS = [[5, 'jelly'], [14, 'choc-jelly'], [15, 'locks-jelly'], [13, 'beans-ice'], [16, 'ice-jelly-holes'], [3, 'specials', true]];
for (const [lv, name, sp] of SHOTS) {
  await f.evaluate(({ lv, sp }) => {
    window.__ct.start(lv, 'audit'); document.querySelectorAll('.sw-over,.sw-sheet').forEach((e) => e.remove());
    if (!sp) return;
    const cs = []; window.__ct.G().board.forEach((r) => r.forEach((c) => { if (c && c.t >= 0 && !c.lock) cs.push(c); }));
    cs[3].s = 'h'; cs[9].s = 'v'; cs[14].s = 'w'; cs[20].t = -1; cs[20].s = ''; cs[25].gold = true; cs[30].timer = 5; cs[31].timer = 2;
  }, { lv, sp });
  const box = f.locator('.sw-candy').first(), bb = await f.locator('.sw-candy canvas').first().boundingBox();
  const u = bb.width / 8; await p.mouse.move(bb.x + u * 0.5, bb.y + u * 0.5); await p.waitForTimeout(150); await p.mouse.move(bb.x + u * 1.5, bb.y + u * 0.5); await p.waitForTimeout(150); await p.mouse.move(bb.x - 20, bb.y - 20);   // a hover over two cells redraws the board (it draws only on change), then off it
  await p.waitForTimeout(900);
  await box.screenshot({ path: `${OUT}/${LABEL}-${name}.png` });
  console.log(`${OUT}/${LABEL}-${name}.png`);
}
await b.close();
