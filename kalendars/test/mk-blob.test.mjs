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
  const frames = [];
  const canvas = () => Object.assign(new EventTarget(), { width: 0, height: 0, isConnected: true, getContext: () => ctx2d });
  const ticks = [], heard = {};
  const win = { MinkaMotion: { onSlowTick: (fn) => { ticks.push(fn); return () => ticks.splice(ticks.indexOf(fn), 1); } }, devicePixelRatio: 1, addEventListener: (type, fn) => { heard[type] = fn; } };
  const sandbox = { requestAnimationFrame: fn => frames.push(fn), window: win, document: { createElement: canvas, documentElement: { dataset: { motion } }, querySelector: () => null },
    performance: { now: () => 0 }, Path2D: class { lineTo() {} moveTo() {} closePath() {} addPath() {} }, Float32Array, Math };
  vm.runInContext(src, vm.createContext(sandbox));
  return { blob: win.MkBlob, canvas, ticks, drawn, heard, frames };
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
test('it moves on the shared slow clock; rests a minute after the last move of the pointer and goes on at the next; stops when its canvas leaves the page; stands still with reduced motion', () => {
  const w = world('full'), cv = w.canvas();
  w.blob.sync(cv, { color: '#42d991', energy: 50, dpr: 1 });
  assert.equal(w.ticks.length, 1);
  const before = w.blob.state.t;
  w.ticks[0](200);
  assert.ok(w.blob.state.t > before);
  w.heard.pointermove({ timeStamp: 5000 });
  w.ticks[0](64000);                         // 59 s after that move: still moving
  assert.equal(w.ticks.length, 1);
  w.ticks[0](65200);                         // over a minute: it rests, nothing runs
  assert.equal(w.ticks.length, 0);
  w.heard.keydown({ timeStamp: 90000 });
  assert.equal(w.ticks.length, 1);
  cv.isConnected = false;
  w.ticks[0](90200);
  assert.equal(w.ticks.length, 0);
  const still = world('reduced');
  still.blob.sync(still.canvas(), { color: '#42d991', energy: 50, dpr: 1 });
  assert.equal(still.ticks.length, 0);
  assert.ok(still.drawn.arcs.length > 0, 'one frame is drawn');
});

// The face of an energy level (page/mk-outline.js energyFace): the team's in the mood card, a side card's "Seja".
test('every energy from 0 to 100 has a face whose picture is there; no number, no face', () => {
  const w = {};
  vm.runInContext(fs.readFileSync(new URL('../js/page/mk-outline.js', import.meta.url), 'utf8'), vm.createContext({ window: w }));
  const seen = new Set();
  for (let e = 0; e <= 100; e++) {
    const pic = w.MkOutline.energyFace(e);
    assert.ok(fs.existsSync(new URL('../' + pic, import.meta.url)), 'energy ' + e + ': ' + pic);
    seen.add(pic);
  }
  assert.equal(seen.size, 20);
  assert.equal(w.MkOutline.energyFace(60), 'assets/energy/rg-energy-060.webp');   // tiredness shows up to 60
  assert.equal(w.MkOutline.energyFace(61), 'assets/energy/rg-energy-065.webp');   // the first open eyes
  assert.equal(w.MkOutline.energyFace(84), 'assets/energy/rg-energy-086.webp');   // the wide grin
  assert.equal(w.MkOutline.energyFace(null), '');
  assert.equal(w.MkOutline.energyFace(NaN), '');
});

test('a sleeping blob recovers once without starting a motion loop', () => {
  const w = world('reduced'), cv = w.canvas();
  w.blob.sync(cv, { color: '#42d991', energy: 70, dpr: 1 });
  w.drawn.images = 0;
  cv.dispatchEvent(new Event('contextrestored'));
  cv.dispatchEvent(new Event('contextrestored'));
  assert.equal(w.frames.length, 1);
  w.frames.shift()();
  assert.ok(w.drawn.images >= 5);
  assert.equal(w.ticks.length, 0);
});

test('dancing borrows the album light, then restores even a mood changed mid-song', () => {
  const w = world('full'), cv = w.canvas();
  w.blob.sync(cv, { color: '#ff9f43', energy: 55, dpr: 2 });
  w.blob.setAlbum(cv, '66, 131, 247');
  const st = w.blob.state, blue = st.color, layers = st.shells;
  assert.notEqual(blue, '#ff9f43');
  assert.equal(layers.length, 2);
  w.blob.setAlbum(cv, '66,131,247');
  assert.equal(st.shells, layers);
  w.blob.sync(cv, { color: '#42d991', energy: 65, dpr: 2 });
  assert.equal(st.color, blue);
  w.blob.setAlbum(cv, '');
  assert.equal(st.color, '#42d991');
  assert.equal(st.shells.length, 4);
  assert.equal(w.ticks.length, 1);
});

test('identical updates reuse the frame, resizing and energy changes still draw', () => {
  const w = world('reduced'), cv = w.canvas();
  const options = { color:'#42d991', energy:55, dpr:1 };
  w.blob.sync(cv, options);
  w.drawn.images = 0;
  w.blob.sync(cv, options);
  assert.equal(w.drawn.images, 0);
  w.blob.sync(cv, { ...options, energy:60 });
  assert.ok(w.drawn.images > 0);
  w.drawn.images = 0;
  w.blob.sync(cv, { ...options, energy:60, dpr:2 });
  assert.ok(w.drawn.images > 0);
  assert.equal(w.ticks.length, 0);
});
