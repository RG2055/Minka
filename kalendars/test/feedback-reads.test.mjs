import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
test('overlapping month reads coalesce and a late response cannot replace the next revision',async()=>{
  let notify;
  const jobs=[], c={window:{},AbortSignal,document:{addEventListener:(type,fn)=>notify=fn},
    fetch:url=>new Promise(resolve=>jobs.push(value=>resolve({ok:true,json:async()=>({ok:true,month:'2026-10',days:value})})))};
  vm.runInNewContext(fs.readFileSync(new URL('../js/feedback-reads.js',import.meta.url),'utf8'),c);
  const read=()=>c.window.MinkaFeedbackReads.month('https://feedback.test','2026-10');
  const a=read(),b=read();assert.equal(jobs.length,1);
  notify({detail:'rating:2026-10-04'});
  const next=read();assert.equal(jobs.length,2);
  jobs[1]({n:2});jobs[0]({n:1});
  assert.equal((await next).n,2);assert.equal(await a,await b);
  assert.equal((await read()).n,2);
});
