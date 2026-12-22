// Biljards' shared records: each game counted once, the day's table by its best, only sane numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localWorker} from './refresh-fixture.mjs';

const riga = (ms) => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit'}).format(ms);
const today = riga(Date.now()), old = '2026-01-05';
function site() {
  const w = localWorker({});
  for (const m of ['0015_pool', '0016_pool_path', '0017_pool_stats', '0018_pool_cups']) w.db.exec(readFileSync(new URL(`../migrations/${m}.sql`, import.meta.url), 'utf8'));
  const events = [];
  w.env.BOLUS_LIVE = {getByName: name => ({changed: topic => events.push([name, topic])})};
  const post = async (body) => { const {res, done} = await w.request('pool/players', {name: 'Anonīmais gulbis', mode: 'daily', day: today, score: 1000, won: 1, run: 3, ...body}); await done; return res.status; };
  const get = async () => (await (await w.request('pool/players')).res.json());
  return {...w, events, post, get};
}
test('a game is counted once and the day keeps its best', async () => {
  const s = site();
  assert.equal(await s.post({id: 'game-0001'}), 200);
  assert.equal(await s.post({id: 'game-0001'}), 200);
  assert.equal(await s.post({id: 'game-0002', score: 400, run: 5}), 200);
  assert.equal(await s.post({id: 'game-0003', mode: 'cpu', score: 700, run: 2}), 200);
  assert.equal(await s.post({id: 'game-0004', name: 'Anonīmā pūce', score: 1500}), 200);
  assert.equal(await s.post({id: 'game-0005', day: old, score: 9000}), 200);   // a day long shut: in the totals only
  const d = await s.get();
  assert.equal(d.day, today);
  assert.deepEqual(d.today, [{name: 'Anonīmā pūce', score: 1500}, {name: 'Anonīmais gulbis', score: 1000}]);
  assert.deepEqual(d.week, d.today);
  assert.deepEqual(d.players.map(({name, points, games, wins, run}) => ({name, points, games, wins, run})), [{name: 'Anonīmais gulbis', points: 11100, games: 4, wins: 1, run: 5}, {name: 'Anonīmā pūce', points: 1500, games: 1, wins: 0, run: 3}]);
  assert.deepEqual(s.events[0], ['games', 'pool']);
});
test('refuses what no game can give', async () => {
  const s = site();
  for (const bad of [{id: 'x'}, {id: 'game-0001', name: ' '}, {id: 'game-0001', score: -1}, {id: 'game-0001', score: 10001}, {id: 'game-0001', score: 'lots'}, {id: 'game-0001', run: 16}, {id: 'game-0001', mode: 'path'}, {id: 'game-0001', mode: 'path', lvl: 2, stars: 4}, {id: 'game-0001', mode: 'free'}, {id: 'game-0001', mode: 'cpu', vs: 'x'}, {id: 'game-0001', mode: 'duo', vs: '3'}, {id: 'game-0001', mode: 'duo', vs: 'Anonīmais gulbis'}, {id: 'game-0001', shots: 3, hits: 4}, {id: 'game-0001', shots: -1}, {id: 'game-0001', pots: 16}]) assert.equal(await s.post(bad), 400, JSON.stringify(bad));
  assert.deepEqual((await s.get()).players, []);
  assert.equal((await s.request('pool/players', undefined, 'wrong')).res.status, 401);
});
test('the journey keeps the best stars of each level', async () => {
  const s = site();
  for (const [id, lvl, stars] of [['way-00001', 0, 3], ['way-00002', 2, 1], ['way-00003', 2, 2], ['way-00004', 2, 1]]) assert.equal(await s.post({id, mode: 'path', lvl, stars, score: 100, won: 0}), 200);
  const d = await s.get();
  assert.deepEqual(d.path, [{name: 'Anonīmais gulbis', stars: 5, levels: '302'}]);
  assert.equal(d.players[0].points, 400); assert.equal(d.players[0].wins, 0); assert.deepEqual(d.today, []);
});
test('games won and lost are kept for each opponent, with the row of wins', async () => {
  const s = site(), g = (n, body) => s.post({id: 'stat-000' + n, mode: 'cpu', vs: '1', shots: 10, hits: 6, pots: 8, fouls: 1, ...body});
  for (const [n, body] of [[1, {}], [1, {}], [2, {}], [3, {won: 0, score: 0}], [4, {mode: 'duo', vs: 'Anonīmā pūce'}], [5, {vs: '2'}], [6, {mode: 'daily', vs: undefined}]]) assert.equal(await g(n, body), 200);
  assert.equal(await s.post({id: 'stat-0007', name: 'Anonīmā pūce', mode: 'duo', vs: 'Anonīmais gulbis', won: 0}), 200);
  const p = (await s.get()).players, me = p.find((x) => x.name === 'Anonīmais gulbis'), owl = p.find((x) => x.name === 'Anonīmā pūce');
  assert.deepEqual(me.vs, {1: [2, 1], 2: [1, 0], 'Anonīmā pūce': [1, 0]});
  assert.deepEqual([me.shots, me.hits, me.pots, me.fouls, me.streak, me.best], [60, 36, 48, 6, 2, 2]);
  assert.deepEqual(owl.vs, {'Anonīmais gulbis': [0, 1]}); assert.equal(owl.streak, 0);
});
test('a tournament won is counted once, and only for a win against the computer', async () => {
  const s = site(), g = (id, body) => s.post({id, mode: 'cpu', vs: '7', cup: 1, ...body});
  for (const [id, body] of [['cup-00001', {}], ['cup-00001', {}], ['cup-00002', {won: 0, score: 0}], ['cup-00003', {mode: 'duo', vs: 'Anonīmā pūce'}], ['cup-00004', {cup: undefined}]]) assert.equal(await g(id, body), 200);
  assert.equal((await s.get()).players[0].cups, 1);
});
