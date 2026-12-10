import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The side cards' creatures (js/page/mk-side-faces.js): every picture the code can ask for is there, each kind's
// pictures are one size (a change of state never moves the card), and that size is the shape the code lays out.
const src = fs.readFileSync(new URL('../js/page/mk-side-faces.js', import.meta.url), 'utf8');
const table = (name) => JSON.parse(new RegExp('var ' + name + ' = (\\{[^;]+\\});').exec(src)[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"'));
const list = (name) => JSON.parse(new RegExp('var ' + name + ' = (\\[[^\\]]+\\]);').exec(src)[1].replace(/'/g, '"'));
const art = new URL('../assets/butnes/', import.meta.url);
function size(file) {   // a WebP's width and height from its header
  const b = fs.readFileSync(new URL(file, art)), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}
const STATES = ['happy', 'normal', 'tired', 'very-tired', 'exhausted', 'hold-low', 'hold-crit', 'sip-low'];

test('every creature has its eight pictures, all one size, in the shape the card lays out', () => {
  const ar = table('KIND_AR'), dz = table('KIND_DZ');
  const kinds = Object.keys(ar).filter((k) => k !== 'emoji');
  assert.equal(kinds.length, 12);
  assert.deepEqual(Object.keys(dz).sort(), [...kinds].sort(), 'each kind has a place for its drink');
  for (const k of kinds) {
    const sizes = STATES.map((s) => size(k + '-' + s + '.webp').join('x'));
    assert.equal(new Set(sizes).size, 1, k + ': ' + sizes.join(' '));
    const [w, h] = sizes[0].split('x').map(Number);
    assert.ok(Math.abs(w / h - ar[k]) < .011, k + ': ' + (w / h).toFixed(3) + ' against ' + ar[k]);
    const [left, top, height] = dz[k];
    assert.ok(left > 50 && left + 28 <= 100 && top + height <= 100, k + ': the drink stays on the picture');
  }
});
test('every drink the creature can hold has its picture; nothing of the old films is asked for', () => {
  for (const d of list('DRINKS')) assert.ok(fs.existsSync(new URL('dz-' + d + '.webp', art)), d);
  assert.ok(!/-film-|dzf-|hold-(mid|high|exh)/.test(src));
  assert.equal(fs.readdirSync(art).filter((f) => /-film-|^dzf-|hold-(mid|high|exh)/.test(f)).length, 0);
});

// The sweets game has three creatures among its pieces (js/page/mood-gallery-pc.js NOG): its own fluffy pictures,
// one wholly green, one orange, one red, so the three can be told apart at a piece's size.
test('the sweets game asks for its own three creature pictures, and they are there', () => {
  const game = fs.readFileSync(new URL('../js/page/mood-gallery-pc.js', import.meta.url), 'utf8');
  const names = JSON.parse(/var NOG = (\[[^\]]+\]);/.exec(game)[1].replace(/'/g, '"'));
  assert.equal(names.length, 3);
  assert.ok(game.includes("'../../assets/candy/nog/' + name + '.webp"), 'not the side cards\' pictures');
  for (const n of names) assert.ok(fs.existsSync(new URL('../assets/candy/nog/' + n + '.webp', import.meta.url)), n);
});
