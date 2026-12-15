import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localWorker} from './refresh-fixture.mjs';
import {makeFixture} from './fatigue-fixture.mjs';
import {precomputeFatigue} from '../src/fatigue.js';
import {computeNightStats} from '../src/night-stats.js';
const now = Date.parse('2026-12-15T10:00:00Z');
const {schedule} = makeFixture({year:2026,month:12,months:1,tech:12,docs:6,now});
const date='15.12.2026', order=['RG TEST 01','RG TEST 02','RG TEST 03','RG TEST 04'];
const plan={date,order,sh:23.5,ei:455,savedAt:now};
function fixture(t) {
  t.mock.method(Date,'now',()=>now);
  const f=localWorker(schedule);
  f.db.exec(readFileSync(new URL('../migrations/0014_night_state.sql',import.meta.url),'utf8'));
  f.env.NIGHT_D1='1';
  t.after(()=>f.db.close());
  f.send=async (path,body) => {
    const {res,done}=await f.request('ns-'+path,body);
    await done;
    return res;
  };
  return f;
}
test('legacy history, D1 plan and independent room revision feed the same V17 reference',async t=>{
  const f=fixture(t);
  const get='order?date='+date;
  f.kv.set('ns::'+date,JSON.stringify({...plan,sh:0,ei:0,savedAt:now-6000}));
  assert.equal((await (await f.send(get)).json()).sh,0);
  const {rev}=await (await f.send('order',{...plan,base:'0'})).json();
  assert.ok(rev);
  const saved=await (await f.send(get)).json();
  assert.equal(saved.revisions.length,2);
  assert.equal(saved.ei,455);
  assert.equal((await f.send(get+'&rev='+rev)).status,204);
  const habit=computeNightStats(f.db.prepare('SELECT * FROM night_stats_log').all()).parts;
  const expected=precomputeFatigue({schedule,deptDays:{},plans:{[date]:saved},habit,now});
  assert.equal(f.fatigue().body,JSON.stringify(expected));
  const rooms={date,beds:{main_left_top:order[2]},base:'0'};
  assert.equal((await f.send('rooms',rooms)).status,200);
  assert.equal((await f.send('rooms',rooms)).status,409);
  assert.equal((await f.send(get+'&rev='+rev)).status,204);
  assert.equal(f.fatigue().body,JSON.stringify(expected));
  f.db.exec("UPDATE upstream_cache SET hash='' WHERE key='fatigue'");
  await f.send('stats');
  await (await f.request('fatigue')).done;
  assert.equal(JSON.parse(f.fatigue().body).plans[date].ei,455);
});
test('one writer wins per revision, conflicts cannot append history and failed log rolls back',async t=>{
  const f=fixture(t);
  const writes=await Promise.all([0,1].map(ei=>f.send('order',{...plan,ei,base:'0'})));
  assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
  assert.equal(f.db.prepare('SELECT count(*) n FROM night_stats_log').get().n,1);
  f.db.exec("CREATE TRIGGER fail_log BEFORE INSERT ON night_stats_log BEGIN SELECT RAISE(ABORT,'test rollback'); END");
  assert.equal((await f.send('rooms',{date,beds:{}})).status,502);
  assert.equal(f.db.prepare("SELECT count(*) n FROM night_state WHERE kind='rooms'").get().n,0);
});

test('long-lived clients revalidate without replaying writes, then catch a missed room edit',async t=>{
  const f=fixture(t);
  const notices=[];
  f.env.BOLUS_LIVE={getByName:()=>({changed:topic=>notices.push(topic)})};
  const save=async name=>{
    const response=await f.send('rooms',{date,beds:{main_left_top:name},base:rev});
    assert.equal(response.status,200);
    return (await response.json()).rev;
  };
  let rev='0';
  rev=await save(order[0]);
  const check='rooms?date='+date+'&rev='+rev;
  const statsRev=(await f.send('stats')).headers.get('x-rg-revision');
  assert.ok(statsRev);
  const before=notices.length;
  for(let i=0;i<500;i++){
    assert.equal((await f.send(check)).status,204);
    assert.equal((await f.send('stats?rev='+statsRev)).status,204);
  }
  assert.equal(notices.length,before);
  const next=await save(order[1]);
  assert.notEqual(next,rev);
  assert.equal(notices.at(-1),'rooms:'+date);
  const corrected=await (await f.send(check)).json();
  assert.equal(corrected.beds.main_left_top,order[1]);
  const after=await f.send('stats?rev='+statsRev);
  assert.equal(after.status,200);
  const rows=f.db.prepare('SELECT * FROM night_stats_log ORDER BY id').all();
  assert.equal(rows.length,2);
  assert.deepEqual(await after.json(),JSON.parse(JSON.stringify(computeNightStats(rows))));
});
