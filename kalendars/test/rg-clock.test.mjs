// RG clock (js/page/rg-clock.js): the label, the colours on any seed, and no DOM writes for an unchanged minute
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let created = 0, writes = 0;
class Node {
  constructor(tag) { created++; this.tag = tag; this.children = []; this.style = { setProperty() {} }; this._t = ''; }
  append(...els) { for (const e of els) this.children.push(e); }
  set textContent(v) { writes++; this._t = v; } get textContent() { return this._t; }
}
const ctx = { document: { createElement: t => new Node(t) } };
ctx.window = ctx;
vm.runInNewContext(readFileSync(new URL('../js/page/rg-clock.js', import.meta.url), 'utf8'), ctx);
const { formatRemaining, mount, palette } = ctx.RGClock;

test('the label', () => {
  assert.equal(formatRemaining(1440), 'atlicis 24 h 00 min');
  assert.equal(formatRemaining(14.2), 'atlicis 15 min');
  assert.equal(formatRemaining(0), 'atlicis 0 min');
  assert.equal(formatRemaining(null), 'atlicis —');
});
test('white words readable on the top of any seed; violet becomes blue', () => {
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((n, x, i) => n + x * [.2126, .7152, .0722][i], 0);
  for (const s of ['#ff007d', '#00ff00', '#000000', '#ffffff', '#a8d8ff', '#f5b041', 'bad']) assert.ok(1.05 / (lum(palette(s).top) + .05) >= 5.5, s);
  assert.deepEqual({ ...palette('#8a2be2') }, { ...palette('#227cb9') });
});
test('one face; an unchanged minute writes nothing', () => {
  const slot = new Node('div'), clock = mount(slot);
  clock.update('08:00', 1440); const w = writes, n = created;
  clock.update('08:00', 1440); assert.equal(writes, w);
  clock.update('08:01', 1439); assert.equal(writes, w + 2); assert.equal(created, n); assert.equal(slot.children.length, 1);
});
