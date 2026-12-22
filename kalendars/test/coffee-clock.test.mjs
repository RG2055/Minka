import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../js/calendar.js', import.meta.url), 'utf8');
const fn = name => { const at = source.indexOf('function ' + name + '('); return source.slice(at, source.indexOf('\n    }\n', at) + 7); };

test('a drink the server dated a moment ahead of this computer\'s clock is the one in hand', () => {
  const now = Date.now(), saved = {};
  const c = vm.createContext({ now, Date: { now: () => now }, saved, CAF_KA: Math.LN2 / 0.25, CAF_KE: Math.LN2 / 5 });
  vm.runInContext('const coffeeTimesStore = () => saved, saveCoffeeTimes = () => {}, getCoffeePersonKey = n => n.toLowerCase();'
    + fn('caffeineAt') + fn('caffeineNowOf') + fn('applyCoffeeTimes'), c);
  c.times = { ANNA: [['philips', now - 3600000], ['lofbergs', now + 90000]] };
  vm.runInContext("applyCoffeeTimes('22.12.2026', times, true)", c);
  c.drinks = saved['22.12.2026'].anna.map(([src, at]) => ({ src, at, mg: 95 }));
  assert.equal(vm.runInContext('caffeineNowOf(drinks, now).src', c), 'lofbergs');
});
