import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function section(file, start, end) {
  const src = readFileSync(new URL('../js/page/' + file + '.js', import.meta.url), 'utf8');
  const a = src.indexOf(start), b = src.indexOf(end, a);
  assert.ok(a >= 0 && b > a, start);
  return src.slice(a, b);
}

class Surface extends EventTarget {
  isConnected = true;
  draws = [];
  getContext() { return this; }
  save() {}
  restore() {}
  drawImage(...args) { this.draws.push(args); }
  lose() { this.draws.length = 0; this.dispatchEvent(new Event('contextlost')); }
  recover() { this.dispatchEvent(new Event('contextrestored')); }
}

test('Candy restores the source then repaints once, including a stationary boss board', () => {
  const cv = new Surface(), pending = [], board = Object.freeze([[17]]);
  let paints = 0;
  const env = {
    document: { createElement: () => new Surface() }, cv, g: cv, SIM: false, performance,
    requestAnimationFrame: fn => pending.push(fn), G: Object.freeze({ board, moves: 12, score: 45 }),
    draw() { assert.equal(env.wholeDraw, true); paints++; }, workshop: null,
  };
  runInNewContext(section('mood-gallery-pc', 'var repaintCandy =', '// Riga') +
    section('mood-gallery-pc', 'var repairFrame =', 'w.onClose ='), env);
  const piece = env.sprite(128, 128, 'moon', 0, 0, 128, 128);
  cv.lose();
  piece.lose();
  piece.recover();
  assert.deepEqual(piece.draws, [['moon', 0, 0, 128, 128]]);
  assert.equal(pending.length, 0);
  cv.recover();
  piece.lose();
  piece.recover();
  assert.equal(pending.length, 1);
  pending.shift()();
  assert.equal(paints, 1);
  assert.equal(env.wholeDraw, false);
  assert.equal(env.G.board, board);
  assert.equal(env.still, null);
  assert.equal(env.cachedTray, null);
  cv.recover();
  cv.isConnected = false;
  pending.shift()();
  assert.equal(paints, 1);
});

test('Mood restores the latest number without a change of value', () => {
  const cv = new Surface(), calls = [], card = { querySelector: () => cv };
  const env = { window: {}, moodDpr: () => 1, mbNumberDraw: (...args) => calls.push(args) };
  runInNewContext(section('mood-feedback', 'function mbNumber(card', 'function mbAccent('), env);
  env.mbNumber(card, 72, true, 'red');
  env.mbNumber(card, 68, false, 'green');
  cv.lose();
  cv.recover();
  env.mbNumber(card, 68, false, 'green');
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[2], [cv, 68, false, 'green', 184]);
});

test('A late glyph recovery cannot evict a new copy or replace another person', () => {
  const env = { mxGlyphDraw: () => ({ cv: new Surface() }) };
  runInNewContext(section('mood-feedback', 'var mxGlyphCache =', 'function mxGlyphShadows'), env);
  const cv = new Surface(), g = { key: 'face' };
  cv.__glyph = g;
  cv.parentElement = { __mxKey: g.key };
  cv.addEventListener('contextrestored', env.restoreGlyph);
  const old = env.glyphBitmap(g).cv;
  old.lose();
  cv.recover();
  old.recover();
  const replacement = env.glyphBitmap(g).cv;
  assert.notEqual(replacement, old);
  assert.equal(cv.draws[0][0], replacement);
  cv.parentElement.__mxKey = 'other';
  cv.lose();
  cv.recover();
  assert.equal(cv.draws.length, 0);
});
