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
const game = { SW: true, N: 7, syrup: null };
runInNewContext([
  section('var NX = SW ? 10', '\n'),
  section('function seedOf(', 'function api('),
  section('function isBossLevel(', 'function isDevilLevel('),
  section('var magicTypes=', '// The classic daily game'),
  section('var workshop=null, workshopId=', '\n'),
  section('var MAX_LV =', 'var BIOMES'),
  section('function mainId(', '\n'),
  section('var ISLAND_SIZE=30', 'function islandKey('),
  section('function cubeVisit(', 'function biomeFor('),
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
    section('function isReplay(', 'function runKey('),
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
    if (cols === 10) {
      ctx.levelsBest = () => ({level:54});
      ctx.saved.g.level = 32;
      assert.equal(ctx.resumeRun({}), false, 'a stale level 32 must not mask unlock 54');
      ctx.saved.g.level = 54;
      assert.ok(ctx.resumeRun({}), 'the same level keeps the unfinished board');
      ctx.saved.g.level = 1;
      ctx.saved.g.replayThrough = 54;
      assert.ok(ctx.resumeRun({}), 'deliberate replay is resumable');
      ctx.levelsBest = () => ({level:55});
      assert.equal(ctx.resumeRun({}), false, 'newer progress supersedes an old replay');
      delete ctx.saved.g.replayThrough;
    }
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

test('Candy sync waits for the selected player and reconciles confirmed main wins only', async () => {
  const values = new Map(), pending = [], opened = [];
  const ctx = {
    MAX_LV:2000, LV_KEY:'L', STARS_KEY:'S', PLAYER_KEY:'P', window:{}, islands:[],
    cwReady:Promise.resolve(), AbortSignal, overEl:null, w:{}, wins:{}, social:{}, today:'today', rigaDay:()=> 'today',
    sendOut(){}, paintLiveLb(){}, paintWho(){}, paintBoost(){}, boardOf(){}, outbox(){},
    personalKey:n=>'B|'+n, lvKey:()=> 'L|'+ctx.player, store:k=>values.get(k)||{},
    keep:(k,v)=>values.set(k,v), progOf:n=>({lv:values.get('L|'+n)?.level||1,st:{}}),
    api:()=>({apiFetch:()=>new Promise(resolve=>pending.push(data=>resolve({json:()=>data})))}),
    openWorldSelector:()=>opened.push([ctx.player,ctx.levelsBest().level])
  };
  ctx.wins.candy=ctx.w;
  runInNewContext([
    section('var sessionLevel =', 'function saveLevels('),
    section('function pullProg(', 'function cwPullAll('),
    section('function syncDay()', 'function recordPlay('),
    section('var selection;', 'function whoSheet(')
  ].join('\n'),ctx);
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  values.set('L|A',{level:32});
  ctx.choose('A'); await tick();
  assert.deepEqual(opened,[]);
  pending.shift()({ok:true,data:{lv:54},bests:{53:5000,1001:3000}});
  await tick();
  assert.deepEqual(opened,[['A',54]]);
  ctx.choose('B'); ctx.choose('C'); await tick();
  const late=pending.shift();
  pending.shift()({ok:true,data:{lv:32},bests:{53:100,1240:500}});
  await tick();
  late({ok:true,data:{lv:1200},bests:{2222:30}});
  await tick();
  assert.deepEqual(opened,[['A',54],['C',54]]);
  assert.equal(values.get('L|B').level,1223);
  ctx.choose('A'); await tick();
  pending.shift()({ok:true,data:{lv:32},bests:{31:50}});
  await tick();
  assert.deepEqual(opened.at(-1),['A',54]);
});

function playFinale(moves, endless = false) {
  const timers = [];
  const env = {
    G: { moves, score: 100, board: [[]], rnd: () => 0.5, def: !endless }, wins: { candy: true }, fx: {},
    setTimeout(fn) { timers.push(fn); }, FF: false, stripes: 0, cascades: 0,
    snd() { env.stripes++; }, paintBar() {}, clearCells() { env.cascades++; }
  };
  runInNewContext(section('function fmtScore(', '\n') +
    section('var MOVE_POINTS =', '// A shared PC can have an older board'), env);
  env.sugarRush();
  env.sugarRush();
  return { env, timers };
}

test('All unused moves earn points, even beyond ten animated stripes', () => {
  for (const moves of [1, 7, 10, 11, 12, 19, 40, 43]) {
    const { env, timers } = playFinale(moves);
    while (timers.length) timers.shift()();
    assert.equal(env.G.score, 100 + moves * 250);
    assert.equal(env.G.moves, 0);
    assert.equal(env.G.rushed, moves);
    assert.equal(env.stripes, Math.min(10, moves));
    assert.equal(env.cascades, 1);
    assert.ok(env.moveBonusLine().replaceAll('\u00a0', '').includes(moves + ' × 250 = +' + moves * 250));
  }
});

test('Finishing on close cannot pay the same moves or fire the last cascade twice', () => {
  const { env, timers } = playFinale(27);
  timers.shift()();
  env.FF = true;
  env.rushStep();
  assert.equal(env.rushStep, null);
  while (timers.length) timers.shift()();
  assert.equal(env.G.score, 6850);
  assert.equal(env.cascades, 1);
  env.G = { moves: 0 };
  assert.equal(env.moveBonusLine(), '');
});

test('Endless still leaves carry-over moves and the existing payout for levelUp', () => {
  const { env, timers } = playFinale(17, true);
  while (timers.length) timers.shift()();
  assert.equal(env.G.score, 700);
  assert.equal(env.G.moves, 7);
});

test('Gold or clock moves won during automatic explosions pay once without changing the saved move count', () => {
  const { env, timers } = playFinale(11);
  env.SIM = true;
  while (timers.length) timers.shift()();
  env.grantBoardMoves(2);
  assert.equal(env.G.moves, 0);
  assert.equal(env.G.rushed, 11);
  assert.equal(env.G.score, 100 + 13 * 250);
  env.G.rushing = false;
  env.grantBoardMoves(2);
  assert.equal(env.G.moves, 2);
  assert.equal(env.G.score, 100 + 13 * 250);
});

test('Cube visits avoid the dedicated campaign encounters and use separate island slots', () => {
  const visits = [];
  for (let n = 1; n <= game.MAX_LV; n++) {
    const visit = game.cubeVisit(n);
    if (!visit) continue;
    const d = game.levelDef(n, false);
    assert.ok(!d.magic && !d.boss && !d.devil && !d.frozen, 'encounter ' + n);
    assert.ok(!game.portalLevel(n) && game.excursion(n) < 0);
    visits.push(n);
    assert.equal(visit, visits.length);
  }
  assert.deepEqual(visits.slice(0, 3), [8, 39, 59]);
  assert.deepEqual(visits.slice(9, 14), [199, 204, 219, 224, 239]);
  assert.equal(visits.length, 190);
  assert.ok(visits.every(n => n % 10 !== 5), 'a chest level (every tenth from 15) keeps its own board');
  assert.equal(game.islandCount, 270);
  assert.equal(game.island(1240), game.magicId);
  for (let n = 1241; n <= 1270; n++) {
    assert.equal(game.island(n), game.cubeId);
    assert.equal(game.leg(n), n - 1240);
  }
  assert.equal(game.mainId(1000), 1000);
  assert.equal(game.mainId(1001), 2001);
});

test('Replaying a past cube never replaces or clears an unfinished campaign board', () => {
  const saves = new Map();
  const ctx = { ...game, syrup: null, player: 'Test', SIM: false, choosing: false, busy: false,
    levelsBest: () => ({ level: 850 }), store: k => structuredClone(saves.get(k) || {}),
    keep: (k, v) => saves.set(k, JSON.parse(JSON.stringify(v))), localStorage: {removeItem: k => saves.delete(k)},
    today: '2026-12-20', laid() {} };
  runInNewContext([
    section('var RUN_KEY =', '// what is moving ends now'),
    section('function levelHoles(', '// o: { level, seed'),
    section('function isReplay(', 'function runKey('),
  ].join('\n'), ctx);
  ctx.runOwner = ctx.player;
  const board = () => Array.from({length: 7}, () => Array.from({length: 10}, () => ({t: 1})));
  const deal = level => ({level, moves: 17, score: 280, board: board(), def: game.levelDef(level),
    rnd: {get: () => 1}, replay: ctx.isReplay({level})});
  const save = g => {
    ctx.G = g;
    ctx.saveRun();
  };
  save(deal(850));
  const main = 'minkaCandyRunV1|Test', original = saves.get(main);
  save({...deal(839), muris: 42, murisState: {moves: 4}});
  assert.equal(saves.size, 2);
  assert.deepEqual(saves.get(main), original);
  assert.ok(ctx.resumeRun({level: 839}));
  assert.equal(ctx.G.murisState.moves, 4);
  ctx.G.over = true;
  ctx.saveRun();
  assert.equal(saves.size, 1);
  assert.ok(ctx.resumeRun({}));
  assert.equal(ctx.G.level, 850);
  assert.equal(ctx.G.score, 280);
  assert.deepEqual(saves.get(main), original);
});

test('New board forms keep every column playable and stay off the special levels', () => {
  const seen = {};
  for (let n = 1; n <= game.MAX_LV; n++) {
    const d = game.levelDef(n, false);
    if (!game.FORMS[d.shape]) continue;
    seen[d.shape] = (seen[d.shape] || 0) + 1;
    assert.ok(n > game.LEVELS.length && !d.boss && !d.magic && !d.stream && !d.lavaPath && !game.portalLevel(n), 'level ' + n);
    assert.equal(JSON.stringify(game.levelDef(n, false)), JSON.stringify(d), 'same board every time ' + n);
  }
  assert.deepEqual(Object.keys(seen).sort(), Object.keys(game.FORMS).sort());
  for (const [name, hole] of Object.entries(game.FORMS)) {
    let holes = 0;
    for (let x = 0; x < game.NX; x++) {
      let open = 0;
      for (let y = 0; y < game.NY; y++) hole(x, y) ? holes++ : open++;
      assert.ok(open >= 3, name + ' column ' + x);
    }
    assert.ok(holes > 0 && holes <= 14, name + ' holes ' + holes);
  }
});

test('No sound hisses: noise is only ever a click, anything longer is made of tones', () => {
  const snaps = [...source.matchAll(/candySnap\(a, \{([^}]*)\}/g)].map(m => +/dur: ([\d.]+)/.exec(m[1])[1]);
  assert.ok(snaps.length > 4);
  assert.ok(Math.max(...snaps) <= .03, 'a longer noise is heard as a cheap explosion');
});
