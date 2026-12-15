import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {localWorker} from './refresh-fixture.mjs';

test('games have a separate stream and a replayed play does not signal twice', async () => {
  const {db,env,request} = localWorker({});
  for (const migration of ['0008_candy_players','0009_candy_progress','0010_catnap_players','0011_bubble_players']) {
    db.exec(readFileSync(new URL('../migrations/'+migration+'.sql',import.meta.url),'utf8'));
  }
  const events=[];
  env.BOLUS_LIVE = {getByName: name => ({changed: topic => events.push([name,topic])})};
  const post=async (path, body) => {
    const {res,done}=await request(path, {name:'Test',level:2,...body});
    await done;
    assert.equal(res.status,200);
  };
  await post('catnap/players',{});
  await post('bubble/players',{stars:1,points:5,proBest:0});
  for(let i=0;i<2;i++) await post('candy/players',{score:24,playId:'test-game-id'});
  assert.deepEqual(events,[['games','catnap'],['games','bubble'],['games','candy']]);
  assert.equal((await request('games/live',{},'wrong')).res.status,401);
  assert.equal((await request('games/live',{})).res.status,403);
});
