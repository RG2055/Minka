import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localWorker} from './refresh-fixture.mjs';

function fixture(migrate = true) {
  const local = localWorker({});
  for (const migration of ['0002_bolus', ...(migrate ? ['0013_bolus_revision'] : [])]) {
    local.db.exec(readFileSync(new URL('../migrations/' + migration + '.sql', import.meta.url), 'utf8'));
  }
  return local;
}
const ts = Date.UTC(2025, 6, 10);
const write = {action:'write',room:'ge',name:'A',ts,leftConc:370,leftMl:500};
const revision = r => r.headers.get('x-bolus-revision');

test('Bolus legacy client and unmigrated database both receive the complete history', async () => {
  const {request} = fixture(false);
  await request('bolus', write);
  const a = (await request('bolus?rev=')).res;
  assert.equal(revision(a), null);
  assert.deepEqual(await a.json(), await (await request('bolus')).res.json());
});

test('Bolus 204 requires authentication and changes with edits, deletions and imports', async () => {
  const {request,db,hooks,counts} = fixture();
  const get = async (rev = '') => (await request('bolus?rev=' + rev)).res;
  let rev = revision(await get());
  assert.match(rev,/^[A-F0-9]{32}$/);
  assert.equal((await request('bolus?rev='+rev,null,'wrong')).res.status,401);
  for (const body of [write,{...write,ts:ts+60000},{...write,room:'philips'},
    {...write,action:'edit_entry',name:'B'}, {...write,action:'delete_entry'}]) {
    assert.equal((await request('bolus',body)).res.status,200);
    const full = await get(rev);
    assert.equal(full.status,200);
    assert.notEqual(revision(full), rev);
    assert.deepEqual(await full.json(),await (await request('bolus')).res.json());
    rev = revision(full);
    const before = counts.bolusRows;
    const same = await get(rev);
    assert.equal(same.status,204);
    assert.equal(await same.text(),'');
    assert.equal(same.headers.get('cache-control'),'no-store');
    assert.equal(counts.bolusRows, before);
  }
  db.exec('BEGIN; DELETE FROM bolus_entries; ROLLBACK;');
  assert.equal((await get(rev)).status,204);
  hooks.beforeBatch = () => db.exec('DELETE FROM bolus_entries');
  const fresh = await get(rev);
  assert.equal(fresh.status,200);
  assert.equal((await fresh.json()).ge.history.length,0);
});
