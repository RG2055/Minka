// Konfektes (the mood-bar match-3) performance, drawing ON: frames, CPU, GPU-process time, memory, before/after.
// Development only. Starts its own synthetic-data server (scripts/local-audit-server.mjs) from this checkout.
//
//   NODE_PATH=tests/e2e/node_modules node tools/candy-perf.mjs --label before [--q 2|1|0|auto] [--out dir] [--runs 3] [--rates 1,4,6] [--headed] [--port 8019]
// --q: the game's quality, fixed for the whole run (default 2, the full look), so old and new are compared at the same
//   quality; auto lets the game lower it as it does for players (measure that apart: a run that stays fast only by
//   dropping quality is not an improvement). Run tools/candy-fx-check.mjs first: a broken effect skews every number.
//   NODE_PATH=tests/e2e/node_modules node tools/candy-perf.mjs --compare before.json after.json
// --ab: the old look and 2.0 in one go, run by run in turn (old, new, new, old...): the machine's drift over the
//   minutes falls on both alike; written to OUT/old and OUT/new and compared at the end. Nothing else running meanwhile.
//
// Every run: a fresh browser context, level 12 with a fixed seed, 10 s idle, then 25 moves made with the real mouse
// (the same moves every time: the board is seeded, the move is chosen from it by a fixed rule).
// CPU throttling models a slower CPU only; the GPU is this machine's (not the target's Intel UHD 630).
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const median = a => { const s = a.filter(x => x != null).sort((p, q) => p - q); return s.length ? s[s.length >> 1] : null; };
const pct = (a, q) => { const s = [...a].sort((p, r) => p - r); return s.length ? +s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(1) : null; };

// metric key, label, lower-is-better (every one here is)
const ROWS = [
  ['play.frameP50', 'play frame p50 ms'], ['play.frameP95', 'play frame p95 ms'], ['play.frameP99', 'play frame p99 ms'],
  ['play.over33', 'play frames >33 ms'], ['play.over50', 'play frames >50 ms'], ['play.frames', 'play frames (count)'],
  ['play.taskMs', 'play main-thread task ms'], ['play.scriptMs', 'play script ms'], ['play.layoutMs', 'play layout ms'], ['play.styleMs', 'play style ms'],
  ['play.gpuMainMs', 'play GPU main thread ms'], ['play.vizMs', 'play Viz compositor ms'], ['play.gpuProcCpuMs', 'play GPU process CPU ms'], ['play.rendererCpuMs', 'play renderer CPU ms'],
  ['play.seconds', 'play wall s'],
  ['idle.taskMs', 'idle main-thread task ms'], ['idle.gpuMainMs', 'idle GPU main thread ms'], ['idle.vizMs', 'idle Viz compositor ms'], ['idle.gpuProcCpuMs', 'idle GPU process CPU ms'],
  ['mem.heapStartMB', 'JS heap after GC, start MB'], ['mem.heapEndMB', 'JS heap after GC, end MB'], ['mem.frameHeapMB', 'performance.memory used MB'], ['mem.uaMemoryMB', 'measureUserAgentSpecificMemory MB'],
  ['play.respP50', 'response: input to next frame p50 ms'], ['play.respMax', 'response: input to next frame max ms'],
  ['play.quality', 'game quality Q at end (0-2)'], ['play.qMin', 'game quality Q lowest (0-2)'], ['play.qLowMoves', 'moves made below Q 2'],
];
const get = (o, k) => k.split('.').reduce((a, x) => a?.[x], o);
const table = (cols, cell) => ['| metric | ' + cols.join(' | ') + ' |', '|---|' + cols.map(() => '---:').join('|') + '|',
  ...ROWS.map(([k, l]) => '| ' + l + ' | ' + cols.map(c => cell(c, k)).join(' | ') + ' |')].join('\n');

function compare(a, b) {
  const rates = Object.keys(a.rates).filter(r => b.rates[r]);
  console.log(`${a.label} -> ${b.label}\n`);
  if (a.headless !== b.headless || a.gpu?.renderer !== b.gpu?.renderer || a.moves !== b.moves || (a.q ?? 'auto') !== (b.q ?? 'auto')) console.log('WARNING: the two were measured differently (headless, GPU, moves or quality ' + (a.q ?? 'auto') + '/' + (b.q ?? 'auto') + '): the deltas mean little\n');
  console.log(table(rates.map(r => 'x' + r), (c, k) => {
    const r = c.slice(1), x = get(a.rates[r].median, k), y = get(b.rates[r].median, k);
    if (x == null || y == null) return `${x ?? '-'} -> ${y ?? '-'}`;
    return `${x} -> ${y} (${x ? (y >= x ? '+' : '') + Math.round((y - x) / x * 100) + '%' : 'n/a'})`;
  }));
}
if (argv[0] === '--compare') { compare(...[argv[1], argv[2]].map(f => JSON.parse(readFileSync(f, 'utf8')))); process.exit(0); }

const LABEL = opt('label', 'run'), OUT = opt('out', path.join(os.homedir(), 'RG-perf-lab', 'candy', LABEL));
const RUNS = +opt('runs', 3), RATES = opt('rates', '1,4,6').split(',').map(Number), MOVES = +opt('moves', 25), IDLE_MS = 10000;
const QMODE = opt('q', '2'), QFIX = QMODE === 'auto' ? null : +QMODE;
const LEVEL = 12, SEED = 4242;   // newLevel takes the seed as a number (a string becomes 0)
const PORT = +opt('port', 8019), HEADLESS = !argv.includes('--headed');   // headless (new) Chrome still draws on the real GPU (Metal); no window to cover or close

// our own server from this checkout (another one on 8012 may serve a different tree)
const srv = spawn(process.execPath, ['scripts/local-audit-server.mjs'], { cwd: ROOT, env: { ...process.env, MINKA_AUDIT_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, no) => { srv.stdout.once('data', ok); srv.once('exit', c => no(new Error('server exited ' + c + ' (port ' + PORT + ' in use? --port)'))); });
const URL0 = `http://127.0.0.1:${PORT}/index.html`;

const ARGS = ['--mute-audio', '--enable-precise-memory-info', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
let browser, bcdp;
async function launch() {
  try { browser = await chromium.launch({ channel: 'chrome', headless: HEADLESS, args: ARGS }); }
  catch (e) { console.warn('Google Chrome not found, bundled Chromium instead:', e.message.split('\n')[0]); browser = await chromium.launch({ headless: HEADLESS, args: ARGS }); }
  bcdp = await browser.newBrowserCDPSession();
}
await launch();
const gpuInfo = await bcdp.send('SystemInfo.getInfo').then(i => ({ renderer: i.gpu.devices.map(d => d.deviceString).join(', '), feature: i.gpu.featureStatus?.gpu_compositing })).catch(() => null);
// cumulative CPU seconds per Chrome process type (GPU, renderer...), the cross-check for the trace numbers
const procCpu = async () => { const r = {}; for (const p of (await bcdp.send('SystemInfo.getProcessInfo')).processInfo) r[p.type] = (r[p.type] || 0) + p.cpuTime; return r; };

// in every frame: frame deltas from rAF, only while recording (an always-on rAF would itself keep the page drawing)
const RECORDER = (c2) => {
  try { localStorage.setItem('minkaCandy2', c2 ? '1' : '0'); } catch (_e) {}   // C2=1: the Konfektes 2.0 sprites
  const R = window.__perf = { on: false, d: [], start() { R.on = true; R.d = []; let last = 0; const tick = t => { if (!R.on) return; if (last) R.d.push(t - last); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); } };
  window.__candyTest = a => { window.__ct = a; };   // the game's test hooks; drawing stays on (no __candySim)
  // response: a press, to the end of the next frame the page makes (the game's work for it included)
  R.resp = [];
  ['pointerdown', 'pointerup'].forEach(k => addEventListener(k, e => { if (!R.on) return; const t0 = e.timeStamp;
    requestAnimationFrame(() => { const ch = new MessageChannel(); ch.port1.onmessage = () => R.resp.push(performance.now() - t0); ch.port2.postMessage(0); }); }, true));
};

// one move: the swap that matches the most pieces (first in scan order on a tie); plain pieces only, so it never
// depends on combos. Returns [x1, y1, x2, y2, NX, NY] or null.
const PICK = () => {
  const G = window.__ct.G(), B = G.board, NY = B.length, NX = B[0].length;
  const ok = c => c && c.t >= 0 && !c.lock, t = (x, y) => (x >= 0 && y >= 0 && x < NX && y < NY && B[y][x] ? B[y][x].t : -9);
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
const PRINT = () => { const G = window.__ct.G(); return G.score + '|' + G.moves + '|' + G.over + '|' + G.board.map(r => r.map(c => c ? c.t + (c.s || '') : '_').join()).join(';'); };

async function openGame(c2) {
  const ctx = await browser.newContext({ viewport: { width: 1470, height: 745 }, timezoneId: 'Europe/Riga' });
  // a test never writes: every non-GET is dropped, and RG's real hosts are never reached at all
  await ctx.route('**/*', r => { const q = r.request(), u = q.url();
    if (/^https?:\/\/([^/]*\.)?(rgapp\.page|workers\.dev)(:\d+)?\//.test(u) || !/^(GET|HEAD)$/.test(q.method())) return r.abort(); return r.continue(); });
  await ctx.addInitScript(RECORDER, c2);
  const p = await ctx.newPage();
  p.on('pageerror', e => console.warn('  page error:', (process.env.STACK ? e.stack : e.message).slice(0, process.env.STACK ? 900 : 160)));
  await p.goto(URL0, { waitUntil: 'load' });
  let f; for (let i = 0; i < 60 && !(f = p.frames().find(x => /kalendars/.test(x.url()))); i++) await sleep(250);
  await f.locator('.mk-cl-candy').first().waitFor({ state: 'attached', timeout: 30000 });
  await sleep(2000);
  await f.locator('.mk-cl-candy').first().click({ force: true });
  await f.waitForFunction(() => window.__ct, null, { timeout: 15000 });
  await f.waitForFunction(() => { const e = document.querySelector('.pc98-candy'); return e && e.style.visibility !== 'hidden'; }, null, { timeout: 20000 });   // drink pictures decoded
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
  return { ctx, p, f, cdp };
}

const metrics = async cdp => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
async function heap(s) {
  await s.cdp.send('HeapProfiler.collectGarbage'); await sleep(200);
  return +((await metrics(s.cdp)).JSHeapUsedSize / 1048576).toFixed(2);
}

// GPU-side time from a Chrome trace: the summed duration of top-level tasks (ThreadControllerImpl::RunTask) on the
// GPU process main thread (CrGpuMain: command buffer decode, Skia/ANGLE -> Metal submission) and on the display
// compositor (VizCompositorThread). This is CPU time spent driving the GPU, not GPU hardware execution time.
async function traced(s, fn) {
  const ev = [], keep = e => { for (const x of e.value) if (x.name === 'thread_name' || (x.ph === 'X' && x.name === 'ThreadControllerImpl::RunTask')) ev.push(x); };
  s.cdp.on('Tracing.dataCollected', keep);
  await s.cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['toplevel', 'gpu', 'viz', 'disabled-by-default-devtools.timeline'] } });
  const m0 = await metrics(s.cdp), c0 = await procCpu(), t0 = Date.now();
  const extra = await fn();
  const m1 = await metrics(s.cdp), c1 = await procCpu(), sec = (Date.now() - t0) / 1000;
  const done = new Promise(r => s.cdp.once('Tracing.tracingComplete', r));
  await s.cdp.send('Tracing.end'); await done; s.cdp.off('Tracing.dataCollected', keep);
  const tids = re => new Set(ev.filter(e => e.name === 'thread_name' && re.test(e.args?.name || '')).map(e => e.pid + ':' + e.tid));
  const busy = set => { let sum = 0; const end = {};   // nested RunTasks counted once
    for (const e of ev.filter(e => e.ph === 'X' && set.has(e.pid + ':' + e.tid)).sort((a, b) => a.ts - b.ts)) { const k = e.pid + ':' + e.tid;
      if (e.ts >= (end[k] || 0)) { sum += e.dur; end[k] = e.ts + e.dur; } else if (e.ts + e.dur > end[k]) { sum += e.ts + e.dur - end[k]; end[k] = e.ts + e.dur; } }
    return +(sum / 1000).toFixed(1); };
  const d = k => +((m1[k] - m0[k]) * 1000).toFixed(1);
  return { seconds: +sec.toFixed(1), taskMs: d('TaskDuration'), scriptMs: d('ScriptDuration'), layoutMs: d('LayoutDuration'), styleMs: d('RecalcStyleDuration'),
    gpuMainMs: busy(tids(/^CrGpuMain$/)), vizMs: busy(tids(/^VizCompositorThread$/)),
    gpuProcCpuMs: Math.round(((c1.GPU || 0) - (c0.GPU || 0)) * 1000), rendererCpuMs: Math.round(((c1.renderer || 0) - (c0.renderer || 0)) * 1000), ...extra };
}

async function move(s) {
  const m = await s.f.evaluate(PICK);
  if (!m) throw new Error('no move on the board');
  const box = await s.f.locator('.pc98-board').first().boundingBox(), at = (x, y) => [box.x + (x + 0.5) * box.width / m[4], box.y + (y + 0.5) * box.height / m[5]];
  const before = await s.f.evaluate(() => window.__ct.G().moves);
  for (let tries = 0; tries < 20; tries++) {   // the game ignores input while busy: press again until the move counts
    await s.p.mouse.move(...at(m[0], m[1])); await s.p.mouse.down(); await s.p.mouse.move(...at(m[2], m[3]), { steps: 4 }); await s.p.mouse.up();
    if (await s.f.evaluate(b => window.__ct.G().moves < b, before)) break;
    await sleep(250);
  }
  // settled: the board, score and moves unchanged for 700 ms
  let last = '', since = Date.now();
  for (const t0 = Date.now(); Date.now() - t0 < 15000; await sleep(100)) {
    const now = await s.f.evaluate(PRINT); if (now !== last) { last = now; since = Date.now(); } else if (Date.now() - since > 700) break;
  }
}

async function runOnce(rate, c2) {
  const s = await openGame(c2);
  await s.f.evaluate(([lv, seed, extra, q]) => { window.__ct.start(lv, seed, extra); if (q != null) window.__ct.setQ(q, true); }, [LEVEL, SEED, MOVES, QFIX]);
  await s.p.mouse.move(5, 5); await sleep(2500);   // the level's intro plays out
  await s.cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const heapStartMB = await heap(s);
  // idle: the board shown, nothing pressed (the game's own hint wobbles from 5 s to ~8.6 s: part of idle)
  const idle = await traced(s, () => sleep(IDLE_MS));
  let restarts = 0;
  const play = await traced(s, async () => {
    await s.f.evaluate(() => window.__perf.start());
    const qs = [];
    for (let i = 0; i < MOVES; i++) {
      if (await s.f.evaluate(() => window.__ct.G().over)) { restarts++; await s.f.evaluate(([lv, seed, q]) => { window.__ct.start(lv, seed, 30); if (q != null) window.__ct.setQ(q, true); }, [LEVEL, SEED + restarts, QFIX]); await sleep(1500); }
      await move(s);
      qs.push(await s.f.evaluate(() => window.__ct.q()[0]));
    }
    const resp = await s.f.evaluate(() => window.__perf.resp);
    const d = await s.f.evaluate(() => { window.__perf.on = false; return window.__perf.d; });
    return { frames: d.length, frameP50: pct(d, .5), frameP95: pct(d, .95), frameP99: pct(d, .99), over33: d.filter(x => x > 33.4).length, over50: d.filter(x => x > 50).length,
      quality: (await s.f.evaluate(() => window.__ct.q()[0])), qMin: Math.min(...qs), qLowMoves: qs.filter(q => q < 2).length,
      respP50: pct(resp, .5), respMax: resp.length ? +Math.max(...resp).toFixed(1) : null, score: await s.f.evaluate(() => window.__ct.G().score), restarts };
  });
  await s.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const heapEndMB = await heap(s);
  const fm = await s.f.evaluate(async () => {
    let ua = null;
    try { if (self.crossOriginIsolated && performance.measureUserAgentSpecificMemory) ua = (await performance.measureUserAgentSpecificMemory()).bytes; } catch (_) {}
    return { used: performance.memory ? performance.memory.usedJSHeapSize : null, ua };
  });
  await s.ctx.close();
  return { idle, play, mem: { heapStartMB, heapEndMB, frameHeapMB: fm.used == null ? null : +(fm.used / 1048576).toFixed(2), uaMemoryMB: fm.ua == null ? null : +(fm.ua / 1048576).toFixed(2) } };
}

const out = { label: LABEL, q: QMODE, date: new Date().toISOString(), chrome: browser.version(), headless: HEADLESS, gpu: gpuInfo, viewport: '1470x745', level: LEVEL, seed: SEED, moves: MOVES, idleMs: IDLE_MS, runs: RUNS,
  git: { head: execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(), dirty: execSync('git status --porcelain -- kalendars/js/page/mood-gallery-pc.js', { cwd: ROOT }).toString().trim() },
  machine: `${os.cpus()[0].model}, ${os.cpus().length} cores, ${Math.round(os.totalmem() / 2 ** 30)} GB`, rates: {} };
const VARS = argv.includes('--ab') ? [['old', false], ['new', true]] : [[null, !!process.env.C2]];
const outs = VARS.map(([tag, c2]) => ({ ...out, label: tag ? LABEL + '-' + tag : LABEL, look: c2 ? '2.0' : 'old', rates: {}, dir: tag ? path.join(OUT, tag) : OUT }));
try {
  for (const rate of RATES) {
    const runs = VARS.map(() => []);
    for (let i = 0; i < RUNS; i++) for (const vi of (i % 2 ? [...VARS.keys()].reverse() : [...VARS.keys()])) {
      const c2 = VARS[vi][1];
      console.log(`cpu x${rate} run ${i + 1}/${RUNS}${VARS[vi][0] ? ' ' + VARS[vi][0] : ''}`);
      // a browser that died mid-run (crash, window closed): once more in a new one
      try { runs[vi].push(await runOnce(rate, c2)); } catch (e) { console.warn('  run failed, retrying:', e.message.split('\n')[0]); await browser.close().catch(() => {}); await launch(); runs[vi].push(await runOnce(rate, c2)); }
    }
    const keys = ROWS.map(r => r[0]).concat(['play.score', 'play.restarts']);
    outs.forEach((o, vi) => { const med = {}; for (const k of keys) { const [a, b] = k.split('.'); (med[a] ||= {})[b] = median(runs[vi].map(r => get(r, k))); }
      o.rates[rate] = { median: med, runs: runs[vi] }; save(o); });   // a later failure keeps what is done
  }
} finally { await browser.close(); srv.kill(); }

function save(out) {
  const OUT = out.dir;
  mkdirSync(OUT, { recursive: true });
  const RS = Object.keys(out.rates);
  const md = `# Konfektes perf: ${out.label} (${out.look})\n\n${out.date}, Chrome ${out.chrome}${HEADLESS ? ' headless' : ''}, GPU ${gpuInfo?.renderer}, ${out.machine}\n`
    + `git ${out.git.head}${out.git.dirty ? ' (game file modified)' : ''}; level ${LEVEL}, seed ${SEED}, ${MOVES} moves, quality ${QMODE}, idle ${IDLE_MS / 1000} s; median of ${RUNS} runs\n\n`
    + table(RS.map(r => 'x' + r), (c, k) => get(out.rates[c.slice(1)].median, k) ?? '-') + '\n';
  writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ ...out, dir: undefined }, null, 1) + '\n');
  writeFileSync(path.join(OUT, 'result.md'), md);
  return md;
}
outs.forEach(o => console.log('\n' + save(o) + '\nwritten to ' + o.dir));
if (outs.length === 2) { console.log(); compare(outs[0], outs[1]); }
