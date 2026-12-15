import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as tick} from 'node:timers/promises';
import vm from 'node:vm';

const src = readFileSync(new URL('../../../js/bolus.js',import.meta.url),'utf8');
function client() {
  const requests = [], errors = [];
  const c = vm.createContext({
    AbortController, setTimeout, clearTimeout, window:{}, document:{hidden:false},
    BOLUS_API:'bolus',_bolusHeaders:()=>({}),ROOMS:[{id:'ge'},{id:'philips'}],
    _state:{ge:{},philips:{}},_history:{ge:[],philips:[]},_save(){},_saveHistory(){},
    _syncMediaFromHistory(){},_mkToast(text){ errors.push(text); },
    fetch:url=>new Promise(resolve=>requests.push({url, resolve}))
  });
  vm.runInContext(src.slice(src.indexOf('  var _live ='),src.indexOf('  function _scheduleSync(')),c);
  c._runSync = () => c._kvPull();
  return {c,requests,errors};
}
const rev = 'A'.repeat(32);
const full = ge => Response.json({ge:{history:ge},philips:{history:[]}}, {headers:{'x-bolus-revision':rev}});
const first = {id:1,name:'A',ts:1};
const second = {id:2,name:'B',ts:2};

test('a signal during a read schedules one follow-up, and local writes invalidate old replies',async()=>{
  const {c,requests,errors} = client();
  c._requestFresh(); await tick();
  c._requestFresh(); c._requestFresh();
  requests[0].resolve(full([first]));
  await tick();
  assert.equal(requests.length,2);
  assert.equal(requests[1].url,'bolus?rev='+rev);
  requests[1].resolve(new Response(null,{status:204,headers:{'x-bolus-revision':rev}}));
  await tick();
  c._requestFresh(); await tick();
  c._invalidateBolus();
  requests[2].resolve(full([second])); await tick();
  assert.equal(c._history.ge[0].id,first.id);
  assert.equal(c._revision,'');
  assert.deepEqual(errors,[]);
});

test('open edit follows the entry across a reorder and closes on a conflicting edit',async()=>{
  const {c,requests,errors} = client();
  c._history.ge = [first]; c._histEdit.ge = 0;
  c._requestFresh(); await tick();
  requests[0].resolve(full([second,first])); await tick();
  assert.equal(c._histEdit.ge,1);
  c._requestFresh(); await tick();
  requests[1].resolve(full([second,{...first,name:'Other'}])); await tick();
  assert.equal(c._histEdit.ge,-1);
  assert.equal(errors.length,1);
});

test('first upgrade preserves locally recorded media when the legacy row had no ID', async()=>{
  const {c,requests} = client();
  c._history.ge = [{ts:1,name:'A',media:{left:{volumeMl:500}}}];
  c._requestFresh(); await tick();
  requests[0].resolve(full([first])); await tick();
  assert.equal(c._history.ge[0].id,first.id);
  assert.equal(c._history.ge[0].media.left.volumeMl,500);
});
