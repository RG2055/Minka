import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The side cards' creatures (js/page/mk-side-faces.js): every picture the code can ask for is there, and all are the
// one size the code lays out (a body in the same place in a 256 px square: a change of state never moves the card).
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
const STATES = ['happy', 'normal', 'tired', 'very-tired', 'hold-low', 'hold-high', 'hold-crit', 'sip-low'];   // (no melted one: the user did not like it)

test('every creature has its seven pictures, all the square the card lays out, the drink on the picture', () => {
  const top = table('KIND_TOP'), body = table('BODY'), [left, y, height] = list('PAW_DRINK');
  const kinds = Object.keys(top);
  assert.equal(kinds.length, 12);
  for (const k of kinds) {
    for (const s of STATES) {   // the hold-* poses are drawn at 512 px (2x): the same square, the body in the same place
      const [w, h] = size(k + '-' + s + '.webp');
      assert.ok(w === h && w % body.pic === 0, k + '-' + s + ': ' + w + 'x' + h);
    }
    assert.ok(top[k] >= 0 && top[k] < y, k + ': it begins above its raised paw');
  }
  assert.ok(left > body.pic / 2 && left + height <= body.pic && y + height < body.foot, 'the drink stays on the picture, at the body\'s right');
});
test('every drink the creature can hold has its picture; nothing of the old films is asked for', () => {
  for (const d of list('DRINKS')) assert.ok(fs.existsSync(new URL('dz-' + d + '.webp', art)), d);
  assert.ok(!/-film-|dzf-|hold-(mid|exh)|-exhausted/.test(src));
  assert.equal(fs.readdirSync(art).filter((f) => /-film-|^dzf-|hold-(mid|exh)|-exhausted/.test(f)).length, 0);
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
