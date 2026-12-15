import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const script = await readFile(new URL('../js/page/coffee-fx.js', import.meta.url), 'utf8');
const calendar = await readFile(new URL('../js/calendar.js', import.meta.url), 'utf8');
const sources = JSON.parse(calendar.match(/const COFFEE_SOURCES = (\[.*?\]);/)[1].replaceAll("'", '"'));

function fixture() {
  const button = { style: {setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}}, getAttribute(k) { return this[k]; }, setAttribute(k,v) { this[k] = v; }, removeAttribute(k) { delete this[k]; } };
  const make = () => ({ ...button, dataset: {}, style: {}, remove() { this.removed = true; } });
  const cup = { ...make(), viewBox: '0 0 24 24', innerHTML: '<path/>', closest() { return button; },
    after(node) { node.classList = { contains: cls => node.className === cls }; this.nextElementSibling = node; } };
  const card = { querySelector(selector) { return selector.includes('coffee-mid') ? cup : this.layer?.removed ? null : this.layer; },
    appendChild(layer) { this.layer = layer; } };
  const window = { __minkaCoffeeColor: name => 'palette-'+name, matchMedia: () => ({ matches: true }), __minkaCoffeeLabel: s => s,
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
    assert.equal(button.style['--rg-drink'], 'palette-'+name);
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
  assert.equal(button.style['--rg-drink'], undefined);
  assert.equal(card.layer.innerHTML, '');
  assert.equal(button.title, 'Dimanta krūzīte');
  aura(card, '', '', 0);
  assert.equal(cup.innerHTML, '<path/>');
  assert.equal(cup.dataset.cfx, undefined);
  assert.equal(button.title, undefined);
  assert.equal(button['data-drink'], undefined);
  assert.equal(button.style['--rg-drink'], undefined);
  assert.ok(card.layer.removed);
});

test('the cup keeps its drink without a progress ring, including on refresh and undo', async () => {
  const { card, cup, button, aura } = fixture();
  const css = await readFile(new URL('../css/card-faces-x.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /--sip-(level|ink)/);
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

test('RG follows the last remaining drink, even after caffeine fades, until the duty day ends', () => {
  let drinks=[{src:'lofbergs',at:10},{src:'mycoffee',at:20}], live=true;
  const state={window:{}, coffeeDayLive:()=>live, COFFEE_SOURCES:sources,
    coffeeTimedDrinks:()=>({drinks,unknown:state.unknown}),caffeineAt:()=>0,
    getCoffeeDetail:()=>({sources:state.counts}),getCoffeeAddOrder:()=>state.order};
  vm.runInNewContext(calendar.slice(calendar.indexOf('    function coffeeAura('),calendar.indexOf('    function updateCoffeeAura(')),state);
  const mark=()=>state.coffeeAura('TEST');
  assert.equal(mark(),'mycoffee');
  state.window.MINKA_APP='rad';
  assert.equal(mark(),null);
  state.window.MINKA_APP='rg';
  drinks.pop();
  assert.equal(mark(),'lofbergs');
  drinks=[];
  assert.equal(mark(),null);
  state.unknown=2;state.counts={philips:1,monster:2};state.order=[];
  assert.equal(mark(),null);
  state.order=['monster','philips'];
  assert.equal(mark(),'philips');
  state.counts.philips=0;
  assert.equal(mark(),'monster');
  state.order=[];
  assert.equal(mark(),'monster');
  state.counts={philips:2}; // also used for untyped totals
  assert.equal(mark(),null);
  state.order=['philips'];
  assert.equal(mark(),'philips');
  live=false;
  assert.equal(mark(),null);
});

test('picker and card share the cup and gorilla emblems at small sizes', () => {
  const { card, cup, aura, pickerMark } = fixture();
  for (const id of ['lofbergs','kongstrong']) {
    aura(card,id,'');
    assert.ok(pickerMark(id).includes(cup.innerHTML));
    if (id === 'kongstrong') assert.match(cup.innerHTML,/mk-cfx-cut/);
    else {
      assert.match(cup.innerHTML,/#af82ff/);
      assert.equal(cup.innerHTML.match(/<path /g).length,2);
    }
    assert.match(cup.innerHTML,/mk-cfx-light/);
    assert.doesNotMatch(cup.innerHTML,/<image|<text/);
  }
  assert.equal(pickerMark('mycoffee'),'');
});
