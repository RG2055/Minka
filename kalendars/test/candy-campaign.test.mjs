import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Exercise the game's private generators without starting the gallery or its WebGL scene.
const source = readFileSync(new URL('../js/page/mood-gallery-pc.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, start);
  return source.slice(a, b);
}
const game = { SW: true, N: 7 };
runInNewContext([
  section('var DEAL_COLS =', '\n'),
  section('function seedOf(', 'function api('),
  section('function isBossLevel(', 'function isDevilLevel('),
  section('var magicTypes=', '// The classic daily game'),
  section('var workshop=null, workshopId=', '\n'),
  section('var MAX_LV =', 'var BIOMES'),
  section('function workshopSlot(', 'function biomeFor('),
  section('var LEVELS =', 'var BEST_KEY ='),
].join('\n'), game);

test('Campaign has one witch visit per episode after the introduction', () => {
  const visits = [], counts = { workshop: 0, witch: 0, boss: 0, frozen: 0, devil: 0 };
  for (let n = 1; n <= game.MAX_LV; n++) {
    const d = game.levelDef(n, false), world = game.routeIsland(n, d);
    assert.equal(game.routeIsland(n), world, 'map ' + n);
    assert.equal(!!d.magic, world === game.magicId, 'witch ' + n);
    assert.equal(game.portalLevel(n), world === game.workshopId, 'workshop ' + n);
    assert.equal(!!d.boss, game.isBossLevel(n), 'boss ' + n);
    if (world === game.workshopId) counts.workshop++;
    if (d.boss) counts.boss++;
    else if (d.devil) counts.devil++;
    if (d.frozen) counts.frozen++;
    if (d.magic) {
      counts.witch++;
      visits.push(Math.floor((n - 1) / 10));
      assert.ok(!d.devil && !d.frozen);
      assert.ok(d.rotation >= 0);
      const {set} = game.sweetSet(game.rng(n), n, d);
      assert.equal(new Set(set).size, set.length);
      assert.ok(set.includes(17) && set.includes(14));
      if (d.goals.includes('collect')) assert.equal(d.collectT, 17);
    }
  }
  assert.deepEqual(counts, { workshop: 300, witch: 198, boss: 199, frozen: 400, devil: 400 });
  assert.deepEqual(visits, Array.from({length: 198}, (_, i) => i + 2));
});

test('Converted workshops keep their objectives, move budget and saved route', () => {
  for (let n = 36; n <= game.MAX_LV; n += 20) {
    const base = n > 1000 ? game.lateOrder(n) : game.levelDef(n, true);
    assert.ok(!base.magic);
    assert.equal(game.routeIsland(n, base), game.workshopId);
    const next = game.levelDef(n, false);
    assert.equal(game.routeIsland(n, next), game.magicId);
    assert.deepEqual(next.goals, base.goals);
    assert.equal(next.moves, base.moves);
    assert.equal(next.shape, base.shape);
    const five = base.goals.includes('jelly') || base.goals.includes('beans');
    assert.equal(game.sweetSet(game.rng(n), n, next).set.length, five ? 5 : 6);
  }
  assert.equal(game.routeIsland(29, {}), -1);
  assert.equal(game.routeIsland(209, {}), game.chapterIsland(209));
  assert.equal(game.levelDef(51, false).specials, 4);
});

test('Calendar deals stay 10 by 7 after resuming an old board', () => {
  const start = section('function newLevel(o)', 'var daily = !!o.daily,');
  for (const cols of [7, 8, 9, 10]) {
    const ctx = { SW: true, N: 7, SIM: false, player: 'test', hoverScales: new Map(),
      resumeRun() { ctx.NX = cols; return true; } };
    runInNewContext(section('var DEAL_COLS =', '\n') + start + '}', ctx);
    assert.deepEqual([ctx.NX, ctx.NY], [10, 7]);
    ctx.newLevel({});
    assert.equal(ctx.NX, cols);
    ctx.newLevel({ seed: 1 });
    assert.deepEqual([ctx.NX, ctx.NY], [10, 7]);
    ctx.newLevel({});
    ctx.resumeRun = () => false;
    ctx.newLevel({ level: 2 });
    assert.deepEqual([ctx.NX, ctx.NY], [10, 7]);
  }
});
