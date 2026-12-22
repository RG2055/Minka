// Finds the tables of Biljards' journey: random layouts by seed until the game's own physics has a solution that a
// hand can repeat. Writes the levels into js/page/mk-pool.js. Run only when the list below or the physics changes:
//   node scripts/calendar/pool-levels.mjs          (all, four at a time)
//   node scripts/calendar/pool-levels.mjs 9 11     (these, printed, nothing written)
import {readFileSync, writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';
const FILE = new URL('../../kalendars/js/page/mk-pool.js', import.meta.url);
// n name, balls, any order, k this pocket, one: a single shot, co stars, land: the white must stop in the ring,
// sp springs, mi mines, par strokes for three stars, sec against the clock (stars: pots for one, two and three)
const L = [
  {n: 'Iesildīšanās', balls: [3], any: 1, par: 1, tol: .012}, {n: 'Divas', balls: [2, 5], any: 1, par: 2, tol: .008}, {n: 'Pēc kārtas', balls: [1, 2, 3], par: 3, tol: .006},
  {n: 'Īstais maks', balls: [4], k: 1, one: 1, par: 1, tol: .006}, {n: 'Zvaigžņu ceļš', balls: [6], any: 1, co: 2, par: 2, tol: .005}, {n: 'Kombinācija', balls: [1, 9], combo: 1, one: 1, par: 1, tol: .004},
  {n: 'Zibens', balls: [1, 2, 3, 4, 5, 6], any: 1, sec: 60, stars: [2, 4, 7]}, {n: 'Pele Pīka', boss: 3},
  {n: 'Slīd!', balls: [2, 7], any: 1, par: 2, tol: .006}, {n: 'Nolaišanās', balls: [5], one: 1, land: .16, par: 1, tol: .003}, {n: 'Sniegpārslas', balls: [2], any: 1, co: 3, par: 2, tol: .004},
  {n: 'No malas', balls: [3], bank: 1, one: 1, par: 1, tol: .003}, {n: 'Četras pēc kārtas', balls: [1, 2, 3, 4], par: 4, tol: .003}, {n: 'Ledus zibens', balls: [1, 2, 3, 4, 5, 6], any: 1, sec: 60, stars: [3, 5, 8]},
  {n: 'Divas ar vienu', balls: [2, 5], any: 1, one: 1, par: 1, tol: .003}, {n: 'Pingvīns Pūka', boss: 4},
  {n: 'Atsperes', balls: [1, 6], any: 1, sp: 3, par: 2, tol: .005}, {n: 'Tikai zvaigznes', balls: [], any: 1, co: 4, sp: 4, par: 2, tol: .004}, {n: 'Caur mežu', balls: [2, 9], combo: 1, one: 1, sp: 3, par: 1, tol: .003},
  {n: 'Slaloms', balls: [1, 2, 3], sp: 4, par: 3, tol: .004}, {n: 'Vidējais maks', balls: [7], k: 4, one: 1, sp: 3, par: 1, tol: .004}, {n: 'Pinbola zibens', balls: [1, 2, 3, 4, 5, 6], any: 1, sp: 3, sec: 60, stars: [3, 5, 8]},
  {n: 'Dubultais', balls: [3, 6], any: 1, one: 1, sp: 2, par: 1, tol: .003}, {n: 'Klauns Bims', boss: 5},
  {n: 'Lukturītis', balls: [1, 5], any: 1, par: 2, tol: .006}, {n: 'Tumšā kombinācija', balls: [3, 9], combo: 1, one: 1, par: 1, tol: .003}, {n: 'Zvaigžņu nakts', balls: [4], any: 1, co: 4, par: 3, tol: .004},
  {n: 'Naktsmaiņa', balls: [1, 2, 3, 4], par: 4, tol: .003}, {n: 'Aklā mala', balls: [6], bank: 1, one: 1, par: 1, tol: .003}, {n: 'Nakts zibens', balls: [1, 2, 3, 4, 5, 6], any: 1, sec: 75, stars: [3, 6, 9]},
  {n: 'Klusa nolaišanās', balls: [8], one: 1, land: .14, par: 1, tol: .003}, {n: 'Pūce Nakts', boss: 6},
  {n: 'Mīnu lauks', balls: [1, 2], any: 1, mi: 3, par: 2, tol: .004}, {n: 'Dārgumi', balls: [5], any: 1, co: 3, mi: 3, par: 2, tol: .003}, {n: 'Pa malu garām', balls: [3], bank: 1, one: 1, mi: 2, par: 1, tol: .0025},
  {n: 'Piecas pēc kārtas', balls: [1, 2, 3, 4, 5], mi: 2, par: 5, tol: .0025}, {n: 'Sprādziena mala', balls: [2, 7], any: 1, one: 1, mi: 2, par: 1, tol: .0025}, {n: 'Zelta zibens', balls: [1, 2, 3, 4, 5, 6], any: 1, sp: 2, sec: 60, stars: [4, 7, 10]},
  {n: 'Meistarstiķis', balls: [4, 9], combo: 1, one: 1, co: 1, mi: 2, par: 1, tol: .002}, {n: 'Zelta pūķis', boss: 7}
];
const ICE = 1;   // the second world's cloth is ice

function game() { const window = {}; runInNewContext(readFileSync(FILE, 'utf8'), {window, navigator: {}}); return window.MinkaPool.sim; }
function find(i) {
  const s = game(), spec = L[i], w = i >> 3, out = {n: spec.n, w}, round = (v) => Math.round(v * 1000) / 1000;
  for (const k of ['any', 'k', 'one', 'bank', 'combo', 'par', 'sec', 'stars', 'boss']) if (spec[k] != null) out[k] = spec[k];
  if (spec.boss) return out;
  s.rules({any: spec.any, ice: w === ICE});
  for (let seed = 1; seed < 4000; seed++) {
    const r = s.rng(i * 7919 + seed), put = [], far = (x, y, d) => put.every((p) => Math.hypot(p.x - x, p.y - y) > d);
    const place = (id, d, mx = .16, my = .16, x1 = s.L - mx) => { for (let n = 0; n < 200; n++) { const x = round(mx + r() * (x1 - mx)), y = round(my + r() * (s.W - 2 * my)); if (far(x, y, d)) { put.push({id, x, y}); return [x, y]; } } return null; };
    place(0, .1, .25, .22, 1.1);
    for (const id of spec.balls) place(id, spec.balls.length === 2 && spec.one ? .1 : .2);
    for (let n = 0; n < (spec.sp || 0); n++) place(20 + n, .2, .35, .25);
    for (let n = 0; n < (spec.mi || 0); n++) place(30 + n, .2, .3, .22);
    const b = put.slice().sort((x, y) => x.id - y.id), l = {...out};
    if (spec.co) { l.co = []; for (let n = 0; n < spec.co; n++) l.co.push(place(99, .15, .16, .14)); }
    if (spec.land) l.land = [...place(99, .3, .3, .25), spec.land];
    l.b = b.map((x) => [x.id, x.x, x.y]);
    if (spec.sec) return l;
    const sol = solve(s, l, b, spec); if (sol) { l.sol = sol; l.max = spec.par + (spec.one ? 5 : 4); return l; }
  }
  throw Error('no table for ' + spec.n);
}
function solve(s, l, b, spec) {
  // what a shot brings: only when a little to either side brings it too
  const aims = (st) => {
    const c = st.b[0], out = [], add = (a, wide, step) => { for (let d = -wide; d <= wide; d += step) out.push(a + d); };
    if (!spec.one) for (const x of s.chances(st.b)) out.push(x.a);   // straight pots, nothing by luck
    else for (const id of s.legal(st.b)) { const t = st.b.find((x) => x.id === id), d = Math.hypot(t.x - c.x, t.y - c.y); add(Math.atan2(t.y - c.y, t.x - c.x), Math.asin(Math.min(1, 1.9 * s.R / d)), .006); }
    if (spec.co && !spec.one) add(.003, Math.PI, .02);
    return out;
  };
  const tries = (st, ps, ss) => {
    const seen = [];
    const value = (sh) => { const w = s.run(st.b, sh, l.co, st.got), n = s.levelShot(l, st, w); return {n, v: n.done ? 100 : n.foul || l.one ? -1 : n.ok.length + (n.got || []).filter(Boolean).length - (st.got || []).filter(Boolean).length}; };
    for (const a of aims(st)) for (const p of ps) for (const sy of ss) {
      const sh = {a, p, sx: 0, sy}, q = value(sh); if (q.v <= 0) continue;
      if ([-1, 1, .5, -.5].every((d) => value({...sh, a: a + d * spec.tol}).v >= q.v)) seen.push({sh, ...q});
    }
    return seen.sort((x, y) => y.v - x.v);
  };
  const say = (x) => [Math.round(x.a * 1e4) / 1e4, x.p, x.sy];
  let states = [{st: {b, got: []}, sol: []}];
  for (let n = 0; n < spec.par; n++) {
    const next = [];
    for (const x of states) for (const t of tries(x.st, spec.one ? [.35, .55, .8] : [.35, .6], spec.land || !spec.one && !spec.co || spec.one && spec.co ? [0, .35, -.35] : [0]).slice(0, 4)) {
      const sol = [...x.sol, say(t.sh)];
      if (t.n.done) { if (n === spec.par - 1 && replay(s, l, b, sol)) return sol; continue; }   // done sooner: too easy
      next.push({st: {b: t.n.b, got: t.n.got}, sol, v: t.v});
    }
    if (n < spec.par - 1 && !next.length) return null;
    states = next.sort((x, y) => y.v - x.v).slice(0, 3);
  }
  return null;
}
export function replay(s, l, b, sol) { let st = {b, got: []}, n; for (const [a, p, sy] of sol) { n = s.levelShot(l, st, s.run(st.b, {a, p, sx: 0, sy}, l.co, st.got)); if (n.foul) return false; st = {b: n.b, got: n.got}; } return !!n.done; }

if (!isMainThread) { parentPort.postMessage([workerData, find(workerData)]); }
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = process.argv.slice(2).map(Number), list = only.length ? only : L.map((_x, i) => i), out = [], queue = list.slice(), t0 = Date.now();
  await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) { const i = queue.shift(); out[i] = await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), {workerData: i}); w.on('message', (m) => ok(m[1])); w.on('error', no); }); console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', i, JSON.stringify(out[i])); } }));
  if (!only.length) {
    const text = out.map((l) => '    ' + JSON.stringify(l).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")).join(',\n'), src = readFileSync(FILE, 'utf8');
    writeFileSync(FILE, src.replace(/var LEVELS = \[[\s\S]*?\];(?=\n  function gauss)/, () => 'var LEVELS = [\n' + text + '\n  ];'));
  }
}
