import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const code = readFileSync(new URL('../js/page/game-records.js',import.meta.url),'utf8');

function page(send, online=true, storage={}) {
  const localStorage = Object.assign(Object.create({
    getItem(k){return this[k] || null}, setItem(k,v){this[k]=v}, removeItem(k){delete this[k]}
  }),storage);
  const window = {MinkaApi:{apiFetch:send,getToken:()=>true},addEventListener(){},dispatchEvent(){}};
  const navigator = {onLine:online};
  const document = {addEventListener(){},getElementById(){return {}}};
  runInNewContext(code,{window,document,localStorage,navigator,AbortController,CustomEvent:class {},clearTimeout(){},setTimeout(){}});
  return {api:window.MinkaRecords,navigator,localStorage};
}
const ok = () => Response.json({ok:true});
test('places compare consecutive observations and expire independently of refreshes',()=>{
  const {api}=page(ok);
  const moves=(seq,now,day='today',board='daily')=>Array.from(api.movements(board,day,seq.split(''),now),x=>x?.delta||0);
  assert.deepEqual(moves('abcd',1),[0,0,0,0]);
  assert.deepEqual(moves('dabc',2),[3,-1,-1,-1]);
  assert.deepEqual(moves('dabc',500),[3,-1,-1,-1]);
  assert.deepEqual(moves('abcd',600,'today','week'),[0,0,0,0]);
  assert.deepEqual(moves('dacb',900),[3,-1,1,-1]);
  assert.deepEqual(moves('dacb',86400002),[0,0,1,-1]);
  assert.deepEqual(moves('abcd',86400003,'tomorrow'),[0,0,0,0]);
  assert.deepEqual(moves('aabc',86400004,'tomorrow'),[0,0,-1,-1]);
});
test('offline scores survive reload, retain original day and merge maxima separately',async()=>{
  const posted=[];
  const send=async(path,o)=>{posted.push([path,JSON.parse(o.body)]);return ok()};
  const old=page(send,false);
  for(const score of [400,100,650000]) await old.api.enqueue('daily',{name:'A',day:'2026-12-15',score});
  await old.api.enqueue('daily',{name:'A',day:'2026-12-16',score:40});
  await old.api.enqueue('bubble',{name:'B',level:5,points:20,stars:3,proBest:0});
  await old.api.enqueue('bubble',{name:'B',level:2,points:10,stars:1,proBest:30});
  assert.equal(posted.length,0);
  const fresh=page(send,true,old.localStorage);
  await fresh.api.flush();
  assert.deepEqual(posted,[
    ['/api/candy',{name:'A',day:'2026-12-15',score:650000}],
    ['/api/candy',{name:'A',day:'2026-12-16',score:40}],
    ['/api/bubble/players',{name:'B',level:5,points:20,stars:3,proBest:30}]
  ]);
  assert.equal(Object.keys(fresh.localStorage).length,0);
});
test('failed sends wait for server confirmation and bad dates do not block later scores',async()=>{
  const replies=[()=>{throw Error('offline')},()=>Response.json({}, {status:503}),()=>Response.json({ok:false}),()=>Response.json({error:'day not open'},{status:400}),ok];
  const p=page(()=>replies.shift()());
  await p.api.enqueue('daily',{name:'A',score:2,day:'2026-12-14'});
  for(let i=0;i<2;i++) assert.equal(await p.api.flush(),false);
  assert.equal(Object.keys(p.localStorage).length,1);
  await p.api.enqueue('daily',{name:'B',score:5,day:'2026-12-15'});
  assert.equal(replies.length,0);
  assert.equal(Object.keys(p.localStorage).length,0);
});
test('acknowledging a slow post cannot erase an improvement',async()=>{
  let ack;
  const scores=[];
  const p=page((_,o)=>{scores.push(JSON.parse(o.body).score);return scores.length===1?new Promise(r=>ack=r):ok()});
  const first=p.api.enqueue('daily',{name:'A',day:'2026-12-15',score:1});
  p.api.enqueue('daily',{name:'A',day:'2026-12-15',score:99});
  ack(ok());
  await first;
  assert.deepEqual(scores,[1,99]);
  assert.equal(Object.keys(p.localStorage).length,0);
});

test('midnight separates the day total even if the game stays open, including a Monday',()=>{
  const text=readFileSync(new URL('../js/page/mood-gallery-pc.js',import.meta.url),'utf8');
  function between(start,end) {
    const i=text.indexOf(start), j=text.indexOf(end,i+1);
    assert.ok(i>=0 && j>i);
    return text.slice(i,j);
  }
  const scores=[],saved={},clock={now:()=>Date.parse('2026-12-13T21:59:59Z')};
  const ctx={
    Date:clock,player:'A',today:'2026-12-13',total:100,best:20,G:{daily:true},BEST_KEY:'best',
    mainId:()=>1,personalKey:()=> 'A',w:{el:{querySelector:()=>({})}},
    store:k=>saved[k]||{},keep:(k,v)=>saved[k]=v,social:{post:n=>scores.push(n)}
  };
  runInNewContext(between('var RIGA_DAY =','function daysSince')+between('function syncDay()','var sweetBooted ='),ctx);
  ctx.recordPlay(10,1);
  clock.now=()=>Date.parse('2026-12-13T22:00:01Z');
  ctx.recordPlay(15,1);
  ctx.recordPlay(5,1);
  assert.deepEqual(scores,[110,15,20]);
  assert.equal(saved['minkaCandyDayV1|A'].day,'2026-12-14');
});

test('an older server refusing 500001 points does not lose the score or stall other games', async()=>{
  const posted=[];
  let old=true;
  const p=page(path=>{
    posted.push(path);
    if(old && path==='/api/candy') return Response.json({error:'bad score'},{status:400});
    return ok();
  });
  await p.api.enqueue('daily',{name:'A',day:'2026-12-15',score:500001});
  await p.api.enqueue('bubble',{name:'A',level:2,points:88,stars:2,proBest:0});
  assert.equal(posted.at(-1),'/api/bubble/players');
  assert.equal(Object.keys(p.localStorage).length,1);
  old=false;
  await p.api.flush();
  assert.equal(posted.at(-1),'/api/candy');
  assert.equal(Object.keys(p.localStorage).length,0);
});
test('each game of pool is sent on its own, never merged with another',async()=>{
  const posted=[];
  const p=page(async(path,o)=>{posted.push([path,JSON.parse(o.body).id]);return ok()},false);
  await p.api.enqueue('pool',{id:'game-1',name:'A',day:'2026-12-22',score:900});
  await p.api.enqueue('pool',{id:'game-2',name:'A',day:'2026-12-22',score:100});
  p.navigator.onLine=true; await p.api.flush();
  assert.deepEqual(posted.sort(),[['/api/pool/players','game-1'],['/api/pool/players','game-2']]);
  assert.equal(Object.keys(p.localStorage).length,0);
});
test('a game the server does not know yet waits and lets the others through',async()=>{
  const posted=[];
  const p=page(async(path)=>{posted.push(path);return path.includes('pool')?Response.json({},{status:404}):ok()},false);
  await p.api.enqueue('pool',{id:'game-1',name:'A',score:900});
  await p.api.enqueue('bubble',{name:'B',level:5,points:20,stars:3,proBest:0});
  p.navigator.onLine=true; await p.api.flush();
  assert.ok(posted.includes('/api/bubble/players'));
  assert.deepEqual(Object.values(p.localStorage).map(x=>JSON.parse(x).kind),['pool']);
});
