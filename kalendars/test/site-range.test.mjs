// The site's Worker answers a video's byte ranges (Safari needs them) and leaves everything else whole.
import test from 'node:test'
import assert from 'node:assert/strict'
import {ranged} from '../../cloudflare/site/src/index.js'
const file=(type='video/mp4')=>new Response('0123456789',{headers:{'Content-Type':type}})
const ask=(range,type)=>ranged(new Request('https://x.test/a',{headers:range?{Range:range}:{}}),file(type))
test('ranges of a video',async()=>{
 for(const [range,body,where] of [['bytes=0-1','01','0-1'],['bytes=4-','456789','4-9'],['bytes=-3','789','7-9'],['bytes=8-99','89','8-9']]){
  const r=await ask(range);assert.equal(r.status,206);assert.equal(await r.text(),body);assert.equal(r.headers.get('Content-Range'),'bytes '+where+'/10')
 }
 assert.equal((await ask('bytes=20-30')).status,416)
 assert.equal((await ask('')).status,200)
 assert.equal((await ask('bytes=0-1','image/webp')).status,200)
})
