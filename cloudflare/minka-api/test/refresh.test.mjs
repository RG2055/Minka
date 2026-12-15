import test from 'node:test';
import assert from 'node:assert/strict';
import { localWorker } from './refresh-fixture.mjs';
import { makeFixture } from './fatigue-fixture.mjs';
import { precomputeFatigue } from '../src/fatigue.js';
import { computeNightStats } from '../src/night-stats.js';

const now = Date.parse('2026-12-15T10:00:00Z');
const {schedule} = makeFixture({year:2026, month:12, months:1, tech:12, docs:6, now});
const date = '15.12.2026';
const order = ['RG TEST 01','RG TEST 02','RG TEST 03','RG TEST 04'];
const plan = {date, order, sh:0, ei:0, savedAt:now};
function fixture(t) {
  t.mock.method(Date, 'now', () => now);
  const local = localWorker(schedule);
  t.after(() => local.db.close());
  return local;
}
async function send(f, path, body) {
  const {res, done} = await f.request(path, body);
  await done;
  return res;
}
function heldRead(f) {
  const started = Promise.withResolvers(), resume = Promise.withResolvers();
  f.hooks.readPlan = () => {
    delete f.hooks.readPlan;
    started.resolve();
    return resume.promise;
  };
  return {started:started.promise, resume:resume.resolve};
}
function verify(f) {
  const rows = f.db.prepare('SELECT * FROM night_stats_log ORDER BY id').all();
  const habit = computeNightStats(rows).parts;
  const plans = {[date]:JSON.parse(f.kv.get('ns::'+date))};
  const reference = precomputeFatigue({schedule, deptDays:{}, plans, habit, now:Date.now()});
  assert.equal(f.fatigue().body, JSON.stringify(reference));
}

test('overlapping cold reads do one rebuild, warm reads return the body without loading schedule data', async t => {
  const f = fixture(t);
  const group = await Promise.all(Array.from({length:4},()=>f.request('fatigue')));
  await Promise.all(group.map(x => x.done));
  assert.equal(f.counts.plans,31);
  assert.equal(f.counts.scheduleBytes,Buffer.byteLength(JSON.stringify(schedule)));
  assert.equal(f.fatigue().lock_until,0);
  const before = {...f.counts};
  const r = await send(f,'fatigue');
  assert.equal(await r.text(),f.fatigue().body);
  assert.equal(f.counts.plans,before.plans);
  assert.equal(f.counts.scheduleBytes,before.scheduleBytes);
});

test('each start, end or order change alone replaces V17 while preserving past revisions', async t => {
  const f = fixture(t);
  let current = plan;
  for (const [i, change] of [{},{sh:23.5},{ei:455},{order:[...order].reverse()}].entries()) {
    current = {...current, ...change, savedAt:now+i};
    Date.now.mock.mockImplementation(()=>now+i);
    assert.equal((await send(f,'ns-order',current)).status,200);
    const value = JSON.parse(f.fatigue().body).plans[date];
    assert.deepEqual(value.order,current.order);
    assert.equal(value.sh,current.sh);
    assert.equal(value.ei,current.ei);
    assert.equal(value.revisions.length,i+1);
    assert.equal(value.revisions[0].sh,0);
    verify(f);
  }
  assert.equal((await send(f,'ns-order',plan)).status,409);
  const beforeBeds = f.fatigue().body;
  assert.equal((await send(f,'ns-rooms',{date,beds:{main_left_top:order[0]}})).status,200);
  assert.equal(f.fatigue().body,beforeBeds);
  assert.equal(f.counts.plans,4*31+1);
});

test('two edits finish during an older rebuild, including a time-only edit', {timeout:10000}, async t => {
  const f = fixture(t);
  const hold = heldRead(f);
  const old = await f.request('fatigue');
  await hold.started;
  assert.equal(old.res.status,503);
  await send(f,'ns-order',plan);
  await send(f,'ns-order',{...plan,ei:455,savedAt:now+1});
  verify(f);
  const result = f.fatigue().body;
  hold.resume();
  await old.done;
  assert.equal(f.fatigue().body,result);
  assert.equal(JSON.parse(result).plans[date].ei,455);
});

test('out-of-order background logging cannot replace a newer accepted plan', async t => {
  const f = fixture(t);
  const hold = Promise.withResolvers(), started = Promise.withResolvers();
  f.hooks.beforeBatch = () => { delete f.hooks.beforeBatch; started.resolve(); return hold.promise; };
  const old = await f.request('ns-order',plan);
  await started.promise;
  await send(f,'ns-order',{...plan,sh:0.5,savedAt:now+1});
  hold.resolve();
  await old.done;
  verify(f);
  assert.equal(JSON.parse(f.fatigue().body).plans[date].sh,0.5);
});

test('a replaced schedule cannot publish stale work and the next request can retry', async t => {
  const f = fixture(t);
  const hold = heldRead(f);
  const old = await f.request('fatigue');
  await hold.started;
  f.db.exec("UPDATE upstream_cache SET hash='s2' WHERE key='schedule'");
  hold.resume();
  await old.done;
  assert.equal(f.fatigue().body,null);
  assert.equal(f.fatigue().lock_until,0);
  await send(f,'fatigue');
  assert.ok(f.fatigue().hash.startsWith('s2|'));
});

test('failed work releases its lease and a crashed writer expires without hiding the old result', async t => {
  const f = fixture(t);
  await send(f,'fatigue');
  const body = f.fatigue().body;
  f.db.exec("UPDATE upstream_cache SET hash='building:lost',lock_until="+(now+300)+" WHERE key='fatigue'");
  assert.equal(await (await send(f,'fatigue')).text(),body);
  assert.equal(f.fatigue().hash,'building:lost');
  f.db.exec("UPDATE upstream_cache SET lock_until=1 WHERE key='fatigue'");
  f.hooks.readPlan = () => { throw Error('simulated read failure'); };
  t.mock.method(console,'error',()=>{});
  await send(f,'fatigue');
  assert.equal(f.fatigue().lock_until,0);
  assert.equal(f.fatigue().body,body);
  delete f.hooks.readPlan;
  await send(f,'fatigue');
  assert.ok(f.fatigue().hash.startsWith('s1|'));
});

test('requests with no credentials cannot read or initiate a refresh', async t => {
  const f = fixture(t);
  for (const route of ['fatigue','ns-stats']) {
    assert.equal((await f.request(route,undefined,'bad')).res.status,401);
  }
  assert.equal(f.fatigue(),undefined);
  assert.equal(f.counts.plans,undefined);
});

test('08:00 Riga changes the stamp while a pre-boundary flight is still reading plans', async t => {
  const f = fixture(t);
  const boundary = Date.parse('2026-12-15T06:00:00Z');
  Date.now.mock.mockImplementation(()=>boundary-1);
  const hold = heldRead(f);
  const old = await f.request('fatigue');
  await hold.started;
  Date.now.mock.mockImplementation(()=>boundary);
  hold.resume();
  await old.done;
  assert.equal(f.fatigue().body,null);
  await send(f,'fatigue');
  assert.equal(JSON.parse(f.fatigue().body).day,'2026-12-15');
});
