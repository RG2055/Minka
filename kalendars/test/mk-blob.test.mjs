import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// The mood card's blob (js/page/mk-blob.js), run whole against a canvas that only records what is drawn on it.
const src = fs.readFileSync(new URL('../js/page/mk-blob.js', import.meta.url), 'utf8');
function world(motion) {
  const drawn = { arcs: [], images: 0 };
  const ctx2d = new Proxy({}, { get: (t, k) => k === 'arc' ? (x, y, r) => drawn.arcs.push([x, y, r]) : k === 'drawImage' ? () => { drawn.images++; } : k in t ? t[k]
    : (/^create/.test(k) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = () => ({ width: 0, height: 0, isConnected: true, getContext: () => ctx2d });
  const ticks = [];
  const win = { MinkaMotion: { onSlowTick: (fn) => { ticks.push(fn); return () => ticks.splice(ticks.indexOf(fn), 1); } }, devicePixelRatio: 1 };
  const sandbox = { window: win, document: { createElement: canvas, documentElement: { dataset: { motion } }, querySelector: () => null },
    performance: { now: () => 0 }, Path2D: class { lineTo() {} moveTo() {} closePath() {} addPath() {} }, Float32Array, Math };
  vm.runInContext(src, vm.createContext(sandbox));
  return { blob: win.MkBlob, canvas, ticks, drawn };
}

test('the particles crowd towards the membrane and leave the middle clean for the number', () => {
  const w = world('full'), cv = w.canvas();
  w.blob.sync(cv, { color: '#42d991', energy: 100, dpr: 1 });
  const far = w.drawn.arcs.map(([x, y]) => Math.hypot(x, y) / 75);   // of the membrane's mean radius
  assert.ok(far.length > 300, 'several hundred are drawn: ' + far.length);
  assert.equal(far.filter((f) => f < .3).length, 0, 'none in the middle');
  assert.ok(far.filter((f) => f < .45).length < far.length * .04, 'hardly any near the number');
  assert.ok(far.filter((f) => f > .65).length > far.length * .6, 'most near the membrane');
  assert.ok(Math.max(...far) < 1.06, 'none outside the membrane');
});
test('less energy draws fewer particles; the canvas is sized by the screen', () => {
  const w = world('full'), cv = w.canvas();
  w.blob.sync(cv, { color: '#ff5c70', energy: 0, dpr: 2 });
  const low = w.drawn.arcs.length;
  w.drawn.arcs.length = 0;
  w.blob.sync(cv, { color: '#ff5c70', energy: 100, dpr: 2 });
  assert.ok(low < w.drawn.arcs.length * .6, low + ' against ' + w.drawn.arcs.length);
  assert.equal(cv.width, 368);
});
test('it moves on the shared slow clock, stops when its canvas leaves the page, and stands still with reduced motion', () => {
  const w = world('full'), cv = w.canvas();
  w.blob.sync(cv, { color: '#42d991', energy: 50, dpr: 1 });
  assert.equal(w.ticks.length, 1);
  const before = w.blob.state.t;
  w.ticks[0](200);
  assert.ok(w.blob.state.t > before);
  cv.isConnected = false;
  w.ticks[0](400);
  assert.equal(w.ticks.length, 0);
  const still = world('reduced');
  still.blob.sync(still.canvas(), { color: '#42d991', energy: 50, dpr: 1 });
  assert.equal(still.ticks.length, 0);
  assert.ok(still.drawn.arcs.length > 0, 'one frame is drawn');
});

// The team's face beside the blob (page/mood-feedback.js mbBlob): one picture per band of energy.
test('every energy from 1 to 100 has a face, and its picture is there', () => {
  const page = fs.readFileSync(new URL('../js/page/mood-feedback.js', import.meta.url), 'utf8');
  const tops = JSON.parse(/var MB_FACES = (\[[\d, ]+\]);/.exec(page)[1]);
  assert.equal(tops.length, 20);
  assert.deepEqual(tops, [...tops].sort((a, b) => a - b));
  assert.equal(tops[tops.length - 1], 100);
  for (let e = 1; e <= 100; e++) assert.ok(tops.find((top) => e <= top), 'energy ' + e);
  for (const top of tops) assert.ok(fs.existsSync(new URL('../assets/energy/rg-energy-' + String(top).padStart(3, '0') + '.webp', import.meta.url)), 'picture ' + top);
});
