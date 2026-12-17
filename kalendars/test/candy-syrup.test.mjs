import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script=readFileSync(new URL('../js/page/coffee-world.js',import.meta.url),'utf8');
function campaign() {
  const values=new Map();
  const window={__minkaCoffeeDayKey:()=> '2026-12-17'};
  const localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  runInNewContext(script.replace('window.MinkaCoffeeWorld = {','window.MinkaCoffeeWorld = {recipe,reward,grantStreak,barista,region,bossFor,'),{window,localStorage});
  return {game:window.MinkaCoffeeWorld,values};
}

test('Syrup uses the shared match engine with obtainable targets on all 1000 levels',()=>{
  const {game}=campaign();
  const shapes=new Set();
  for(let n=1;n<=1000;n++){
    const d=game.recipe(n);
    assert.ok(d.moves>0 && d.goals.length>0);
    assert.ok(d.set.length>=5 && new Set(d.set).size===d.set.length);
    assert.ok(d.set.every(t=>t>=11 && t<=16));
    assert.equal(d.goals.includes('boss'),n%5===0);
    assert.ok(['sugar','water','lava','latte'].includes(d.scene));
    assert.ok(game.region(n).name && !game.region(n).mascot.includes('undefined'));
    if(d.boss){
      assert.ok(d.bossHp>0);
      assert.equal(d.chief,game.bossFor(n));
      if(d.chief.weak)assert.ok(d.set.includes(d.chief.weak));
    }
    if(d.brew){
      assert.ok(game.barista.drinks[d.brew.kind]);
      assert.ok(game.barista.start(d.brew,10,7).need>0);
      if(d.brew.types){
        assert.equal(new Set(d.brew.types).size,3);
        assert.ok(d.brew.types.every(t=>d.set.includes(t)));
      }
    }
    if(d.goals.includes('collect'))assert.ok(d.set.includes(d.collectT) && d.collect>0);
    if(d.goals.includes('ice'))assert.ok(d.iceN>0);
    if(d.goals.includes('glaze'))assert.ok(d.glazeN>0);
    if(d.goals.includes('specials'))assert.ok(d.specials>0);
    shapes.add(d.shape);
  }
  assert.ok(shapes.size>=8);
});

test('Old coffee progress, stars and rewards survive replay, sync and the level cap',()=>{
  const {game,values}=campaign(), player='Test User', saved=[];
  const ctx={player,onProgress:p=>saved.push(p)};
  values.set('minkaCoffeeWorldV1',JSON.stringify({[player]:{unlocked:5,stars:{4:3},beans:80,cups:1,bestScore:900}}));
  assert.equal(game.reward(ctx,4,0,180),1);
  assert.equal(game.reward(ctx,5,8,950),3);
  assert.equal(saved.length,2);
  assert.equal(saved[1].stars[4],3);
  assert.equal(saved[1].stars[5],3);
  assert.equal(saved[1].unlocked,6);
  assert.equal(saved[1].beans,100);
  assert.equal(saved[1].cups,2);
  assert.equal(saved[1].bestScore,950);
  game.mergeRemoteProg(player,{unlocked:100,beans:5,stars:{5:1}});
  assert.equal(game.reward(ctx,100,4,200),2);
  const p=game.getProg(player);
  assert.equal(p.unlocked,101);
  assert.equal(p.beans,115);
  assert.equal(p.stars[5],3);
  assert.equal(game.getLeaderboard()[0].cups,3);
  assert.deepEqual([...values.keys()],['minkaCoffeeWorldV1']);
});

test('Gate respects names and awards the three-day streak once per shift',()=>{
  const {game,values}=campaign(), name='Test User';
  assert.equal(game.gate(name).unlocked,false);
  values.set('minkaCoffeeCountsV1',JSON.stringify({
    '2026-12-17':{[name]:2},'2026-12-16':{[name]:1},'2026-12-15':{[name]:1}
  }));
  assert.equal(game.gate('Test Other').unlocked,false);
  const gate=game.gate(name);
  assert.ok(gate.unlocked && gate.startFullCombo && gate.streakBonus);
  for(let i=0;i<2;i++)game.grantStreak(name,game.getProg(name),gate);
  assert.equal(game.getProg(name).boosts.bomb,3);
});

test('A previous finale unlocks 101, an unfinished finale stays playable, and 1000 is the cap',()=>{
  const {game}=campaign(), player='Test User';
  game.mergeRemoteProg(player,{unlocked:100,stars:{99:2}});
  assert.equal(game.getProg(player).unlocked,100);
  game.mergeRemoteProg(player,{unlocked:100,stars:{100:1}});
  assert.equal(game.getProg(player).unlocked,101);
  game.mergeRemoteProg(player,{unlocked:1001,stars:{777:2}});
  game.reward({player},1000,9,500);
  const p=game.getProg(player);
  assert.equal(p.unlocked,1000);
  assert.equal(p.stars[777],2);
  assert.equal(p.stars[1000],3);
});

test('Layered drinks consume one flavour per cascade and keep the order across a save',()=>{
  const {game}=campaign(), rules=game.barista;
  const b=rules.start(game.recipe(3).brew,10,7);
  const line=[[0,0],[1,0],[2,0]];
  const clear=(state,t)=>rules.match(state,line,[line.map(()=>({t}))]);
  clear(b,b.types[1]);
  assert.equal(b.got,0);
  clear(b,b.types[0]);
  assert.equal(b.got,1);
  const saved=JSON.parse(JSON.stringify(b));
  clear(saved,saved.types[1]);
  clear(saved,saved.types[2]);
  assert.equal(saved.got,3);
});

test('Paired taps fire once, the whisk moves and disconnected matches do not pour',()=>{
  const {game}=campaign(), rules=game.barista;
  const board=Array.from({length:7},()=>Array.from({length:10},()=>({t:11})));
  const start=n=>rules.start(game.recipe(n).brew,10,7);
  const targets=b=>board.flatMap((row,y)=>row.map((_,x)=>[x,y]).filter(([x,y])=>rules.value(b,x,y,11)));
  const taps=start(7), pair=targets(taps);
  assert.equal(pair.length,2);
  assert.deepEqual([...rules.match(taps,pair,board).out],pair[1]);
  assert.equal(taps.got,1);
  const foam=start(9),zone=targets(foam);
  assert.equal(zone.length,9);
  rules.match(foam,zone,board);
  assert.equal(foam.got,9);
  foam.turn++;
  assert.notDeepEqual(zone,targets(foam));
  const pour=start(12);
  rules.match(pour,[[9,2]],board);
  assert.equal(pour.got,0);
  for(let x=1;x<10;x+=2)rules.match(pour,[[x,2]],board);
  assert.equal(pour.got,pour.need);
});

test('Syrup standings use each level’s best score, independent of currency and replay count',()=>{
  const {game,values}=campaign(), player='Zane';
  values.set('minkaCoffeeWorldV1',JSON.stringify({Jānis:{cups:80,beans:2300,bestScore:900}}));
  game.reward({player},1,2,500);
  game.reward({player},1,1,400);
  game.reward({player},2,1,650);
  assert.deepEqual(Array.from(game.getLeaderboard(),r=>[r.name,r.points]),[['Zane',1150],['Jānis',900]]);
  game.mergeRemoteProg(player,{scores:{1:700,2:40,3:200}});
  assert.equal(game.getLeaderboard()[0].points,1550);
  game.reward({player:'Jānis'},1,4,150);
  assert.equal(game.getLeaderboard()[1].points,900);
});
