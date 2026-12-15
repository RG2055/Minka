import test from 'node:test';
import assert from 'node:assert/strict';
import { localWorker } from './refresh-fixture.mjs';
import { computeNightStats } from '../src/night-stats.js';

function setup(t, migrated=true) {
  const f = localWorker({}, migrated);
  t.after(() => f.db.close());
  const insert = f.db.prepare('INSERT INTO night_stats_log(date,saved_at,order_json,beds_json) VALUES(?,?,?,?)');
  f.add = (order, beds={}, when=1, date='15.12.2026') =>
    insert.run(date,when,JSON.stringify(order),JSON.stringify(beds));
  f.get = async () => {
    const {res,done} = await f.request('ns-stats');
    await done;
    assert.equal(res.status,200);
    assert.equal(res.headers.get('cache-control'),'no-store');
    return res.text();
  };
  f.reference = () => JSON.stringify(computeNightStats(f.db.prepare('SELECT * FROM night_stats_log ORDER BY id').all()));
  return f;
}

test('repeated reads use one snapshot including empty history, order and independent bed edits', async t => {
  const f=setup(t);
  assert.equal(await f.get(),f.reference());
  f.add(['A','B','C']);
  assert.equal(await f.get(),f.reference());
  const before=f.counts.historyRows;
  for(let i=0;i<8;i++) assert.equal(await f.get(),f.reference());
  assert.equal(f.counts.historyRows,before);
  const {done,res}=await f.request('ns-rooms',{date:'15.12.2026',beds:{main_left_top:'B'}});
  await done;
  assert.equal(res.status,200);
  assert.equal(await f.get(),f.reference());
  assert.equal(f.counts.historyRows,before+2);
  assert.equal(f.counts.plans,undefined);
  assert.equal(JSON.parse(await f.get()).beds.B.main_left_top,1);
});

test('same-time edits follow id order, backfills, corrections and deletes invalidate the snapshot', async t => {
  const f=setup(t);
  for(const order of [['A','B'], ['B','A']]) {
    f.add(order);
    assert.equal(await f.get(),f.reference());
  }
  assert.equal(JSON.parse(await f.get()).parts.B[0],1);
  f.add(['A','B'],{},0);
  f.add(['A','C'],{},2,'12.12.2026');
  assert.equal(await f.get(),f.reference());
  f.db.exec('UPDATE night_stats_log SET saved_at=10 WHERE id=1');
  assert.equal(await f.get(),f.reference());
  f.db.exec('DELETE FROM night_stats_log WHERE id=1');
  assert.equal(await f.get(),f.reference());
});

test('a late read cannot restore the snapshot after a write',async t=>{
  const f=setup(t);
  f.add(['A','B']);
  f.hooks.afterQuery=()=>{
    delete f.hooks.afterQuery;
    f.add(['B','A'],{},2);
  };
  await f.get();
  assert.equal(f.db.prepare('SELECT body FROM night_stats_cache').get().body,null);
  assert.equal(await f.get(),f.reference());
  assert.equal(JSON.parse(await f.get()).parts.B[0],1);
});

test('the original log remains readable without the migration or if caching fails',async t=>{
  for (const migrated of [false,true]) {
    const f=setup(t,migrated);
    if(migrated)f.db.exec("CREATE TRIGGER broken_cache BEFORE UPDATE OF body ON night_stats_cache WHEN new.body IS NOT NULL BEGIN SELECT RAISE(ABORT,'cache unavailable'); END;");
    f.add(['A','B']);
    assert.equal(await f.get(),f.reference());
    f.add(['B','A'],{},2);
    assert.equal(await f.get(),f.reference());
  }
});

test('night history version validates an exact snapshot and catches bed-only edits', async t => {
  const f=setup(t);
  f.add(['A','B']);
  const {res}=await f.request('ns-stats');
  const rev=res.headers.get('x-rg-revision');
  assert.ok(rev);
  assert.equal(await res.text(), f.reference());
  const path='ns-stats?rev='+rev;
  const same=await f.request(path);
  assert.equal(same.res.status,204);
  assert.equal(await same.res.text(),'');
  f.add(['A','B'],{main_left_top:'B'},2);
  const next=await f.request(path);
  assert.equal(next.res.status,200);
  assert.notEqual(next.res.headers.get('x-rg-revision'),rev);
  assert.equal(await next.res.text(),f.reference());
});
