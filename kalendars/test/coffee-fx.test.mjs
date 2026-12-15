import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const script = await readFile(new URL('../js/page/coffee-fx.js', import.meta.url), 'utf8');
const calendar = await readFile(new URL('../js/calendar.js', import.meta.url), 'utf8');
const sources = JSON.parse(calendar.match(/const COFFEE_SOURCES = (\[.*?\]);/)[1].replaceAll("'", '"'));

function fixture() {
  const button = { getAttribute(k) { return this[k]; }, setAttribute(k,v) { this[k] = v; }, removeAttribute(k) { delete this[k]; } };
  const make = () => ({ ...button, dataset: {}, style: {}, remove() { this.removed = true; } });
  const cup = { ...make(), viewBox: '0 0 24 24', innerHTML: '<path/>', closest() { return button; },
    after(node) { node.classList = { contains: cls => node.className === cls }; this.nextElementSibling = node; } };
  const card = { querySelector(selector) { return selector.includes('coffee-mid') ? cup : this.layer?.removed ? null : this.layer; },
    appendChild(layer) { this.layer = layer; } };
  const window = { matchMedia: () => ({ matches: true }), __minkaCoffeeLabel: s => s,
    __minkaCupSvg: () => '<svg viewBox="0 0 24 24"><path d="M1 1"/></svg>' };
  vm.runInNewContext(script, { window, matchMedia: window.matchMedia, document: { createElement: make }, setInterval() {} });
  return { card, cup, button, ...window.MkCoffeeFx };
}

test('every drink has its own persistent mark, even without motion', () => {
  const { card, cup, button, aura, pour } = fixture();
  const drawings = new Set();
  for (const name of sources) {
    aura(card, name, '', 80);
    pour(card, name);
    assert.equal(cup.dataset.cfx, name);
    assert.equal(button['aria-description'], name);
    assert.equal(button['data-drink'], name);
    assert.equal(card.layer.dataset.k, name);
    assert.ok(!cup.innerHTML.includes('<text'));
    assert.equal(card.__stopPour, undefined);
    drawings.add(cup.innerHTML);
  }
  assert.equal(drawings.size, sources.length);
});

test('tier priority, expiry and undo restore the original cup', () => {
  const { card, cup, button, aura } = fixture();
  aura(card, 'mycoffee', '', 900);
  assert.equal(card.layer.dataset.k, 'mycoffee');
  aura(card, 'mycoffee', 'gold', 80);
  assert.equal(cup.dataset.cfx, 'goldcup');
  assert.equal(button['data-drink'], 'mycoffee');
  aura(card, 'narvesen', 'gold');
  assert.equal(button['data-drink'], 'narvesen');
  aura(card, '', 'diamond', 0);
  assert.equal(cup.dataset.cfx, 'diamondcup');
  assert.equal(button['data-drink'], 'diamond');
  assert.equal(card.layer.innerHTML, '');
  assert.equal(button.title, 'Dimanta krūzīte');
  aura(card, '', '', 0);
  assert.equal(cup.innerHTML, '<path/>');
  assert.equal(cup.dataset.cfx, undefined);
  assert.equal(button.title, undefined);
  assert.equal(button['data-drink'], undefined);
  assert.ok(card.layer.removed);
});

test('the cup keeps its drink without a progress ring, including on refresh and undo', async () => {
  const { card, cup, button, aura } = fixture();
  const css = await readFile(new URL('../css/card-faces-x.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /--sip-(level|ink)/);
  button.style = {};
  aura(card, 'narvesen', '', 80);
  const mark = cup.innerHTML, key = card.layer.dataset.k;
  aura(card, 'narvesen', '', 250);
  assert.equal(card.layer.dataset.k, key);
  assert.equal(cup.dataset.cfx, 'narvesen');
  assert.equal(cup.innerHTML, mark);
  assert.equal(card.layer.innerHTML, '');
  aura(card, '', '', 0);
  assert.equal(cup.dataset.cfx, undefined);
});
