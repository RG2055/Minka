import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
test('ZET JSONP refreshes bypass the SW asset cache, even with script destination', async()=>{
 const events={},requests=[];
 vm.runInNewContext(fs.readFileSync(new URL('../../sw.js',import.meta.url),'utf8'),{
  URL,Request,Response,self:{registration:{scope:'https://app.example/'},location:{origin:'https://app.example'},addEventListener:(type,handler)=>events[type]=handler},
  fetch:async request=>{requests.push(request);return new Response('jsonData({})');},
  caches:{match(){throw Error('Live metadata must not use cached script responses');},open(){throw Error('Live metadata must not enter the asset cache');}}
 });
 for(const stamp of ['1','2']){
  // The worker leaves live metadata to the browser: no respondWith, so no
  // cached script can answer it and nothing enters the asset cache.
  let responded=false;const request={method:'GET',url:'https://rds.eurozet.pl/reader/history.php?true=jsonData&_='+stamp,destination:'script',cache:'default'};
  events.fetch({request,respondWith:()=>{responded=true;}});assert.equal(responded,false);
 }
 assert.equal(requests.length,0);
});

test('cache exclusions avoid cloning streams and private replies, assets still clone synchronously', async()=>{
 const events={},writes=[];
 vm.runInNewContext(fs.readFileSync(new URL('../../sw.js',import.meta.url),'utf8'),{
  URL,Request,Response,self:{registration:{scope:'https://app.example/'},location:{origin:'https://app.example'},addEventListener:(type,fn)=>events[type]=fn},
  setTimeout(){},caches:{match:async()=>null,open:async()=>({put:async r=>writes.push(r.url)})},
  fetch:async r=>r.response
 });
 for(const [suffix,ctype,expected] of [['','audio/aac',0],['','application/octet-stream',0],['?pair=x','image/png',0],['?pw=x','image/png',0],['?token=x','image/png',0],['','image/png',1]]){
  let cloned=0,reply,done;
  const response={ok:true,headers:{get:()=>ctype},clone(){cloned++;return {};}};
  const request={url:'https://app.example/image'+suffix,method:'GET',destination:'image',response};
  events.fetch({request,respondWith:p=>reply=p,waitUntil:p=>done=p});
  assert.equal(await reply,response);
  assert.equal(cloned,expected);
  if(expected)await done;
 }
 assert.deepEqual(writes,['https://app.example/image']);
});
