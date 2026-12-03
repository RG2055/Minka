// Konfektes: win rate per level, measured with the game's own engine and its own simple player (development only).
// As tools/candy-sim.mjs, but it never writes into the repo, counts the sim's speed, and takes the seeds and the
// extra moves from outside, so a proposed change can be tried on one set of seeds and checked on another.
//
//   node scripts/local-audit-server.mjs &
//   NODE_PATH=tests/e2e/node_modules node tools/candy-balance.mjs [fromLevel] [toLevel] [runs]
//   SEED0=5000  first seed (default 1000, as candy-sim.mjs: runs use SEED0, SEED0+1, ...)
//   BOOST=1     the player also fires one X-ray near the end
//   EXTRA='{"19":3,"7":-4}'  moves added to (or taken from) a level, through the hook's start(level, seed, extra)
//   LEVELS=5,19,33  only these levels      OUT=file.json  also write the rows there
//   COLS=real [VIEW=1470x745]  the sim lays 7 columns; the drawn game takes 7 to 10 by the box's width and height.
//               This plays the columns the drawn game would have in that window (printed at the end).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [FROM, TO, RUNS] = [+(process.argv[2] || 1), +(process.argv[3] || 100), +(process.argv[4] || 20)];
const PORT = process.env.PORT || 8012, SEED0 = +(process.env.SEED0 || 1000), BOOST = +(process.env.BOOST || 0), EXTRA = JSON.parse(process.env.EXTRA || '{}');
const VIEW = (process.env.VIEW || '1470x900').split('x').map(Number), REAL = process.env.COLS === 'real';
const LEVELS = process.env.LEVELS ? process.env.LEVELS.split(',').map(Number) : Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i);

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: VIEW[0], height: VIEW[1] } });
// COLS=real: as the game opens it reads window.__candySim twice, first for the columns, then for the sim itself; "no" to the first
// shortcut: counts the game's reads of the flag, so it breaks if the game reads it anywhere else first; the columns printed
// at the end show whether it took (7 = it did not, or the window gives no more). Upgrade: a columns argument in the hook.
// (no sound: the game's blip() builds audio nodes in the sim too, and a long run slows to a crawl on them)
await p.addInitScript((real) => { try { localStorage.setItem('minkaCandySfxOff', '1'); } catch (_e) {} let n = 0; if (real) Object.defineProperty(window, '__candySim', { get: () => n++ > 0 }); else window.__candySim = true; window.__candyTest = (a) => { window.__ct = a; }; }, REAL);
await p.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load' });
await p.waitForTimeout(5000);
const f = p.frames().find((x) => /kalendars/.test(x.url()));
await f.locator('.mk-cl-candy').first().click({ force: true });
await f.waitForFunction(() => window.__ct, null, { timeout: 15000 });
await p.waitForTimeout(3000);

const rows = []; let steps = 0, ms = 0, cols = 0;
for (const lv of LEVELS) {
  const r = await f.evaluate(({ lv, RUNS, SEED0, BOOST, extra }) => {
    const out = { win: 0, lose: 0, bomb: 0, none: 0, error: 0, errors: [], left: 0, steps: 0, score: 0 }, t0 = performance.now();
    for (let i = 0; i < RUNS; i++) {
      try {
        window.__ct.start(lv, SEED0 + i, extra); const m0 = window.__ct.G().moves, x = window.__ct.bot(null, BOOST);
        out[x.result]++; out.steps += m0 - x.moves; out.score += x.score; if (x.result === 'win') out.left += x.moves;
      } catch (e) { out.error++; out.errors.push('level ' + lv + ' seed ' + (SEED0 + i) + ': ' + e.message); }
    }
    const G = window.__ct.G(); out.ms = performance.now() - t0; out.cols = G.board[0].length; out.goals = G.def.goals.join('+'); out.moves = G.def.moves; out.shape = G.def.shape;
    return out;
  }, { lv, RUNS, SEED0, BOOST, extra: EXTRA[lv] || 0 });
  steps += r.steps; ms += r.ms; cols = r.cols;
  const row = { level: lv, goals: r.goals, shape: r.shape, moves: r.moves, extra: EXTRA[lv] || 0, winRate: Math.round(r.win / RUNS * 100), bombRate: Math.round(r.bomb / RUNS * 100),
    movesLeftOnWin: r.win ? +(r.left / r.win).toFixed(1) : 0, avgScore: Math.round(r.score / RUNS), unfinished: r.none, errors: r.errors.slice(0, 3) };
  rows.push(row);
  console.log(String(lv).padStart(3), row.goals.padEnd(16), String(row.moves).padStart(2) + (row.extra ? (row.extra > 0 ? '+' : '') + row.extra : ''), String(row.winRate).padStart(4) + '%', row.bombRate ? 'bomb ' + row.bombRate + '%' : '', 'left', row.movesLeftOnWin, row.unfinished ? 'UNFINISHED ' + row.unfinished : '', row.errors.length ? 'ERRORS ' + row.errors.join(' | ') : '');
}
const speed = Math.round(steps / ms * 1000);
console.log(steps + ' bot moves in ' + (ms / 1000).toFixed(1) + ' s: ' + speed + ' moves/s; runs ' + RUNS + ', seeds ' + SEED0 + '..' + (SEED0 + RUNS - 1) + ', ' + cols + ' columns' + (BOOST ? ', BOOST=' + BOOST : ''));
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ runs: RUNS, seed0: SEED0, boost: BOOST, extra: EXTRA, columns: cols, movesPerSecond: speed, rows }, null, 1) + '\n');
await b.close();
process.exit(rows.some((r) => r.errors.length || r.unfinished) ? 1 : 0);
