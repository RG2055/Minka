// Candy level difficulty, estimated before levels ship (development only, never in play).
// Plays every level many times in headless Chrome with the game's own rules (mood-gallery-pc.js, its
// window.__candySim mode: no drawing, tweens end at once) and a simple player: the best-looking move most of
// the time, a random valid one otherwise. Prints the win rate per level and writes tools/candy-sim-report.json.
//
//   node scripts/local-audit-server.mjs &          (port 8012, synthetic data)
//   NODE_PATH=tests/e2e/node_modules node tools/candy-sim.mjs [fromLevel] [toLevel] [runs]
//
// Read it as: a level the bot wins under ~35% is a wall for people too; over ~95% teaches nothing.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [FROM, TO, RUNS] = [+(process.argv[2] || 1), +(process.argv[3] || 30), +(process.argv[4] || 40)];
const PORT = process.env.PORT || 8012;

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1470, height: 900 } });
await p.addInitScript(() => { window.__candySim = true; window.__candyTest = (a) => { window.__ct = a; }; });
await p.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load' });
await p.waitForTimeout(5000);
const f = p.frames().find((x) => /kalendars/.test(x.url()));
await f.locator('.mk-cl-candy').first().click({ force: true });
await f.waitForFunction(() => window.__ct, null, { timeout: 15000 });
await p.waitForTimeout(3000);   // the pieces' pictures decode after the game opens

// TUNE=1: for a level under 25 %, try 3, 6, 9, 12 more moves until it is over; prints the TUNE table for the game
const TUNE = process.env.TUNE === '1', tune = {};
// BOOST=n: the bot also fires n X-ray boosters (the game's own) near each level's end: how much the boosters help
const BOOST = +(process.env.BOOST || 0);
const play = (lv, extra) => f.evaluate(({ lv, RUNS, extra, BOOST }) => {
    const out = [];
    for (let i = 0; i < RUNS; i++) {
      try { window.__ct.start(lv, 1000 + i, extra); out.push(window.__ct.bot(null, BOOST)); }
      catch (e) { out.push({ result: 'error', moves: 0, score: 0, error: lv + '/' + i + ': ' + e.message + ' goal.t=' + window.__ct.G().goal.t }); }
    }
    return out;
  }, { lv, RUNS, extra, BOOST });
const rows = [];
for (let lv = FROM; lv <= TO; lv++) {
  let r = await play(lv, 0), extra = 0;
  while (TUNE && extra < 12 && r.filter((x) => x.result === 'win').length / r.length < 0.25) { extra += 3; r = await play(lv, extra); }
  if (extra) tune[lv] = extra;
  const wins = r.filter((x) => x.result === 'win');
  const row = {
    level: lv, extra,
    goals: await f.evaluate(() => window.__ct.G().def.goals.join('+')),
    winRate: Math.round(wins.length / r.length * 100),
    movesLeftOnWin: wins.length ? +(wins.reduce((s, x) => s + x.moves, 0) / wins.length).toFixed(1) : 0,
    avgScore: Math.round(r.reduce((s, x) => s + x.score, 0) / r.length),
    unfinished: r.filter((x) => x.result === 'none').length,
    errors: r.filter((x) => x.result === 'error').map((x) => x.error).slice(0, 2),
  };
  rows.push(row);
  console.log(String(lv).padStart(3), row.goals.padEnd(16), String(row.winRate).padStart(3) + '%', extra ? '(+' + extra + ' moves)' : '', 'moves left', row.movesLeftOnWin, row.unfinished ? 'UNFINISHED ' + row.unfinished : '', row.errors.length ? 'ERRORS ' + row.errors.join(' | ') : '');
}
writeFileSync(new URL('./candy-sim-report.json', import.meta.url), JSON.stringify({ runs: RUNS, bot: 'best move 70%, random valid 30%', rows }, null, 1) + '\n');
if (TUNE) console.log('TUNE (add to the game\'s own, mood-gallery-pc.js):', JSON.stringify(tune));
await b.close();
