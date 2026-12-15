import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../src/index.js';

test('monthly read respects auth, pending deduplication, leap days and the last 100 comments', async()=>{
  const db=new DatabaseSync(':memory:');
  for(const name of ['0001_feedback','0002_message_edit_tokens']) db.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'));
  const hints=[],jobs=[];
  const env={REQUIRE_AUTH:'1',AUTH:{fetch:async()=>new Response('ok')},
    RG_LIVE:{getByName:name=>({changed:topic=>hints.push([name,topic])})},
    DB:{
      prepare(sql){return {bind(...args){this.params=Object.fromEntries(args.map((a,i)=>[i+1,a]));return this},
        all(){return {results:db.prepare(sql).all(this.params),meta:{changes:db.prepare('SELECT changes() n').get().n}}}}},
      batch:items=>items.map(s=>s.all())
    }};
  const url='https://feedback.test/api/feedback/';
  const request=(path,body)=>worker.fetch(new Request(url+path,{method:body?'POST':'GET',headers:{authorization:'Bearer test-month','content-type':'application/json'},body:JSON.stringify(body)}),env,{waitUntil:p=>jobs.push(p)});
  const month='month?month=2024-02', date='2024-02-29';
  assert.equal((await worker.fetch(new Request(url+month),env)).status,401);
  assert.equal((await request('month?month=2024-13')).status,400);
  const marker={date,kind:'comment',text:'[[rgmood;emoji=%F0%9F%98%80]] hi',clientId:'private-id'};
  for(let i=0;i<2;i++)assert.equal((await request('message',marker)).status,201);
  await request('rating',{date,reaction:'good',delta:2});
  await Promise.all(jobs);
  assert.deepEqual(hints,[['bolus','comment:'+date],['bolus','rating:'+date]]);
  const first=await (await request(month)).json();
  assert.equal(Object.keys(first.days).length,29);
  assert.equal(first.days[date].ratings.good,2);
  assert.equal(first.days[date].own.emoji,'😀');
  assert(!JSON.stringify(first).includes(marker.clientId));
  const insert=db.prepare("INSERT INTO feedback_messages(client_id,shift_day,kind,body,created_at) VALUES (?,?,'comment','private body',?)");
  for(let i=0;i<100;i++)insert.run('test-'+i,date,i);
  const second=await (await request(month)).json();
  assert(!second.days[date].own);
  assert(!JSON.stringify(second).includes('private body'));
  db.close();
});
