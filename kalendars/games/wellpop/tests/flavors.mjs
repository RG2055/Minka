import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {getCubeLevelConfig, setActiveFruitPalette, COLS} from '../src/constants.js';
import {INGREDIENTS, tileArt} from '../src/flavors.js';
import {faceSeed,collect} from '../src/recipe.js';
import {Match3Engine} from '../src/match3-engine.js';

for(const f of Object.values(INGREDIENTS))assert(existsSync(new URL('../'+f.icon,import.meta.url)),f.id);
function setup(level,i=0){
  const fc=getCubeLevelConfig(level).faces[i];
  setActiveFruitPalette(fc.fruits);
  const events=[];
  const e=new Match3Engine({seed:1,onEvent:ev=>events.push(ev)});
  e.initBoard(faceSeed(level,i),fc);
  e._after=()=>{}; // Inspect the effect before gravity or the next cascade.
  const hit=(r,c)=>e._executeClear(new Set([r*COLS+c]),[],false,0);
  return {e,fc,events,hit};
}

for(const [level,axis] of [[3,'h'],[6,'v']]){
  const {fc,events,hit}=setup(level);
  const [r,c]=fc.spots[0];
  hit(r,c-1);
  assert(events.some(ev=>ev.type==='beam' && ev.axis===axis && ev.r===r && ev.c===c));
  assert(events.some(ev=>ev.type==='clear' && ev.harvest.count>0 && ev.harvest.id===fc.prop));
}
for(const level of [42,68]){
  const {fc,e,events,hit}=setup(level,1);
  const [r,c]=fc.spots[0];
  hit(r,c-1);
  assert.equal(tileArt(e.board[r][c]),'crack');
  assert.equal(events.at(-1).harvest.count,0);
  hit(r,c+1);
  assert.equal(events.at(-1).harvest.count,1);
}
{
  const {e,hit,events}=setup(4);
  e.board[3][4].t=0;
  e.board[3][5].t=4;
  hit(3,4);
  assert(events.at(-1).cleared.some(p=>p.r===3 && p.c===5));
}
{
  const {e,hit,events}=setup(8);
  e.board[3][4].t=4;
  hit(3,4);
  assert.equal(events.find(ev=>ev.type==='prism').targets.length,3);
}
{
  const {fc}=setup(7);
  const goals=fc.goals.map(g=>({...g,got:0,count:1}));
  const pieces=goals.map(g=>({t:fc.fruits.indexOf(g.fruit)}));
  for(let i=1;i<=3;i++){
    collect(goals,fc.fruits,pieces,null,fc.sequential);
    assert.deepEqual(goals.map(g=>g.got),[0,1,2].map(j=>Number(j<i)));
  }
}
console.log('Menu sprites, launchers, ice, pollen, brew and order OK');
