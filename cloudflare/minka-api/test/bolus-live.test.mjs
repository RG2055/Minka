import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localWorker} from './refresh-fixture.mjs';

test('only committed Bolus mutations signal subscribers and delivery is best effort', async () => {
  const {db,env,request} = localWorker({});
  db.exec(readFileSync(new URL('../migrations/0002_bolus.sql',import.meta.url),'utf8'));
  const delivered = [];
  env.BOLUS_LIVE = {getByName(name) {
    assert.equal(name,'bolus');
    return {changed() {
      delivered.push(db.prepare('SELECT name FROM bolus_entries').all().map(row=>row.name));
      if (delivered.length === 3) throw Error('Disconnected');
    }};
  }};
  const body = {room:'ge',name:'A',ts:Date.UTC(2025,2,1)};
  for (const [action,status] of [['delete_entry',404],['write',200],['edit_entry',200],['delete_entry',200]]) {
    const {res,done} = await request('bolus',{...body,action,name:action==='edit_entry'?'B':'A'});
    await done;
    assert.equal(res.status,status);
  }
  assert.deepEqual(delivered,[['A'],['B'],[]]);
  assert.equal((await request('bolus/live',{},'wrong')).res.status,401);
  assert.equal((await request('bolus/live',{})).res.status,403);
  assert.equal((await request('bolus/live')).res.status,403);
});
