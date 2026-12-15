import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../js/store-build.js';

test('a saved schedule round-trip and a fresh Worker response enrich the same rows exactly once', () => {
  const api=globalThis.MinkaStoreBuild;
  const month='JANVĀRIS 2027',date='01.01.2027';
  const input={radiographers:{[month]:[{date,workers:[]}]},radiologists:{[month]:[{date,workers:[]}]}};
  const dept={[date]:[{name:'TEST',start:'09:00',end:'17:00'}]};
  const a=api.normalizeStoreKeys(input.radiographers);
  const b=api.normalizeStoreKeys(input.radiologists);
  api.prepareRoster(a,b);
  const saved=JSON.stringify({radiographers:a,radiologists:b});
  assert.equal(b[month][0].workers.length,0);
  api.completeRoster(a,b,dept);
  assert.equal(b[month][0].workers.length,1);
  assert.equal(b[month][0].workers[0].dept,true);
  assert.deepEqual(api.buildStores(JSON.parse(saved),dept),{store:a,storeRad:b});
  assert.deepEqual(api.buildStores(input,dept),{store:a,storeRad:b});
});
