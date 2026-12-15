import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

test('daily coffee revision changes atomically with times, counts and removals',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for(const name of ['0001_init','0002_coffee_events','0003_coffee_revisions'])
    db.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'));
  const signals=[];
  const env={RG_LIVE:{getByName:()=>({changed(topic){signals.push(topic);}})}, COFFEE_DB:{
    prepare(sql){
      const stmt=db.prepare(sql);
      return {bind(...values){
        const args=sql.includes('?1')?[Object.fromEntries(values.map((v,i)=>[i+1,v]))]:values;
        return {all:()=>({results:stmt.all(...args)}),first:()=>stmt.get(...args),run:()=>stmt.run(...args)};
      }};
    },
    batch(items){db.exec('BEGIN');try{items.forEach(q=>q.run());db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
  }};
  const date='15.12.2026';
  async function send(rev='',delta=0) {
    const pending=[];
    const request=new Request('https://example.test/api/coffee?date='+date+'&rev='+rev,{
      headers:{authorization:'Bearer test'},method:delta?'POST':'GET',
      body:delta?JSON.stringify({date,worker:'A',source:'philips',delta}):undefined
    });
    const res=await worker.fetch(request,env,{waitUntil(p){pending.push(p);}});
    await Promise.all(pending);
    return res;
  }
  for(const delta of [1,1,-1])assert.equal((await send('',delta)).status,200);
  const a=await (await send()).json();
  assert.equal(a.counts.A,1);
  assert.equal(a.times.A.length,1);
  assert.equal((await send(a.rev)).status,204);
  assert.deepEqual(signals,Array(3).fill('coffee:'+date));
  db.exec('UPDATE coffee_events SET created_at=1000');
  assert.equal((await send(a.rev)).status,200);
  db.exec("CREATE TRIGGER broken BEFORE INSERT ON coffee_events BEGIN SELECT RAISE(ABORT,'fail'); END");
  await assert.rejects(send('',1));
  assert.equal((await (await send()).json()).counts.A,1);
  assert.equal(signals.length,3);
});
