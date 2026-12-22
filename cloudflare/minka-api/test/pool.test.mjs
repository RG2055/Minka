// Biljards 9's shared records: each game counted once, the day's table by its best, only sane numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localWorker} from './refresh-fixture.mjs';

const riga = (ms) => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit'}).format(ms);
const today = riga(Date.now()), old = '2026-01-05';
function site() {
  const w = localWorker({});
  w.db.exec(readFileSync(new URL('../migrations/0015_pool.sql', import.meta.url), 'utf8'));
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
  assert.deepEqual(d.players, [{name: 'Anonīmais gulbis', points: 11100, games: 4, wins: 1, run: 5}, {name: 'Anonīmā pūce', points: 1500, games: 1, wins: 0, run: 3}]);
  assert.deepEqual(s.events[0], ['games', 'pool']);
});
test('refuses what no game can give', async () => {
  const s = site();
  for (const bad of [{id: 'x'}, {id: 'game-0001', name: ' '}, {id: 'game-0001', score: -1}, {id: 'game-0001', score: 10001}, {id: 'game-0001', score: 'lots'}, {id: 'game-0001', run: 10}, {id: 'game-0001', mode: 'free'}]) assert.equal(await s.post(bad), 400, JSON.stringify(bad));
  assert.deepEqual((await s.get()).players, []);
  assert.equal((await s.request('pool/players', undefined, 'wrong')).res.status, 401);
});
