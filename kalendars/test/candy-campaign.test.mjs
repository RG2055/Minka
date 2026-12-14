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
  section('var NX = SW ? 10', '\n'),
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

test('Resume old boards at 10 by 7 without losing progress or dealing a second time', () => {
  const ctx = { ...game, SIM: false, RUN_V: 1, runKey: () => 'saved', store: () => structuredClone(ctx.saved),
    laid() {}, saveRun() { ctx.writes++; ctx.saved = structuredClone({ ...ctx.saved, nx: ctx.NX,
      rs: ctx.G.rnd.get(), g: { ...ctx.G, rnd: undefined } }); } };
  runInNewContext([
    section('function buildLavaPath(', 'function lvNum('),
    section('function pickT()', 'function paintBar()'),
    section('var at = function (x, y)', '/* ── a move'),
    section('function levelHoles(', '// o: { level, seed'),
  ].join('\n'), ctx);
  for (const cols of [7, 8, 9, 10]) {
    const grid = fn => Array.from({length: 7}, (_, y) => Array.from({length: cols}, (_, x) => fn(x,y)));
    const board = grid((x,y) => ({t:(x+y)%5}));
    board[1][1].s = 'h';
    board[1][2].s = 'v';
    ctx.writes = 0;
    ctx.saved = { v: 1, rs: 56, nx: cols, ny: 7, g: {
      level: 1, def: game.levelDef(1), moves: 17, score: 280, goal: { t: 1, got: 3, need: 18 },
      set: [0,1,2,3,4], board, hole: grid(()=>false), jelly: grid(()=>0), jCrack: grid(()=>0),
    } };
    assert.ok(ctx.resumeRun({level: 1}));
    const g = ctx.G;
    assert.equal(ctx.NX, 10);
    for (const layer of [g.board,g.hole,g.jelly,g.jCrack]) assert.ok(layer.length===7 && layer.every(r=>r.length===10));
    assert.deepEqual([g.moves,g.score,g.goal.got,g.goal.need], [17,280,3,18]);
    assert.equal(g.board[1][1].s, 'h');
    assert.equal(ctx.runs().length, 0);
    assert.ok(ctx.hasMove());
    assert.ok(ctx.resumeRun({level: 1}));
    const tiles = b => b.flat().map(c => [c.t, c.s]);
    assert.deepEqual(tiles(ctx.G.board), tiles(g.board));
    assert.equal(ctx.writes, cols===10 ? 0 : 1);
    if (cols === 9) {
      // The new lava path turns on a previously occupied square.
      board[2][7] = {t: -6};
      board[2][8].timer = 8;
      ctx.saved.nx = cols;
      Object.assign(ctx.saved.g, {level: 408, def: game.levelDef(408), board,
        hole: grid(()=>false), jelly: grid(()=>0), jCrack: grid(()=>0)});
      assert.ok(ctx.resumeRun({level: 408}));
      assert.equal(ctx.G.board[2][8].t, -6);
      assert.equal(ctx.G.board.flat().filter(c => c.timer === 8).length, 1);
    }
    if (cols === 7) {
      // A pre-existing locked line must not cause unrelated pieces to shuffle.
      for (let x = 0; x < 3; x++) board[2][x] = {t: 1, lock: true};
      ctx.saved.nx = cols;
      Object.assign(ctx.saved.g, {board, hole: grid(()=>false), jelly: grid(()=>0), jCrack: grid(()=>0)});
      assert.ok(ctx.resumeRun({level: 1}));
      for (let y = 0; y < 7; y++) for (let x = 0; x < cols; x++) {
        assert.equal(ctx.G.board[y][x].t, board[y][x].t);
      }
    }
  }
});
