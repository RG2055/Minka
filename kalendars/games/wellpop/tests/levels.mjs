// Run with Node 22+ from the game directory: node tests/levels.mjs
// Play each stage independently with the hint heuristic and no consumables.
import {getCubeLevelConfig,setActiveFruitPalette} from '../src/constants.js'
import {collect,faceSeed} from '../src/recipe.js'
import {Match3Engine} from '../src/match3-engine.js'
import assert from 'node:assert/strict'
const stats={}, types={}, losses=[]
let n=0,stuck=0,rescues=0
for(let level=1;level<=1000;level++){
 const cfg=getCubeLevelConfig(level)
 assert(cfg.faces.length>=2 && cfg.faces.length<=6)
 assert(cfg.faces.every((fc,i)=>!i || fc.menu || fc.bottles || fc.targetCount>cfg.faces[i-1].targetCount))
 const section=level<11?'intro':Math.ceil(level/100)
 const s=stats[section]??={n:0,won:0,moves:0,faces:0}
 s.n++
 let win=true
 for(const [index,fc] of cfg.faces.entries()){
  setActiveFruitPalette(fc.fruits)
  const goals=fc.goals.map(g=>({...g,got:0}))
  for(const g of goals)assert(fc.fruits.includes(g.fruit)||fc.prop===g.fruit)
  if(fc.bottles)rescues++
  const e=new Match3Engine({seed:1,onEvent(ev){
   if(ev.type==='clear')collect(goals,fc.fruits,ev.cleared,ev.harvest,fc.sequential)}})
  e._after=fn=>fn()
  e.initBoard(faceSeed(level,index),fc)
  if(fc.prop)assert.equal(e.board.flat().filter(p=>p?.art===fc.prop).length,fc.spots.length)
  if(fc.dropIcon)assert.equal(e.board.flat().filter(p=>p?.art===fc.dropIcon).length,fc.dropCount)
  assert(!e.findMatches().length && e.findHintMove(),'opening '+level)
  assert.equal(e.board.flat().filter(p=>p?.bottle).length,fc.bottles)
  assert.equal(e.sodaHeight()>0,!!fc.bottles)
  if(fc.bottles)assert(e.board.every(row=>!row[4]&&!row[5]))
  let won=false
  const mode=fc.menu ? fc.mechanic : fc.dropCount?'star':fc.shapeId!=='classic'?fc.shapeId:fc.boss?'boss':fc.mechanic
  const t=types[mode]??=[0,0]
  t[0]++
  for(let turn=0;turn<fc.moves;turn++){
   const h=e.findHintMove(goals.filter(g=>g.got<g.count).map(g=>fc.fruits.indexOf(g.fruit)).filter(t=>t>=0).slice(0,fc.sequential?1:5))
   if(!h){stuck++;console.log('STUCK',level,index);break}
   const before=e.sodaHeight(),opened=e.opened
   assert(e.trySwap(h.r1,h.c1,h.r2,h.c2))
   assert.equal(e.sodaHeight()>before,e.opened>opened)
   assert(e.sodaHeight()>=before && e.sodaHeight()<=1)
   assert.equal(e.board.flat().filter(p=>p?.bottle).length,e.bottles-e.opened)
   assert(!e.busy&&!e.findMatches().length,'settle '+level)
   assert.equal(e.board.flat().filter(p=>p?.s==='drop').length,e.dropsRemaining)
   if(e.opened===e.bottles&&!e.dropsRemaining&&goals.every(g=>g.got>=g.count)){won=true;break}
  }
  s.moves+=e.moves;s.faces++;n++
  if(!won){t[1]++;win=false;losses.push([level,index])}
 }
 if(win)s.won++
}
assert(rescues>0)
console.log({n,rescues,stats,types,stuck,losses:losses.slice(0,20)})
assert.equal(stuck,0)
assert.equal(new Set([2,3,4,5,6,7,8].map(l=>getCubeLevelConfig(l).menu)).size,7)
for(const lv of [2,3,4,5,6,7,8,42,68])assert(!losses.some(([n])=>n===lv),'hint path for level '+lv)
for(const lv of [42,68])assert.equal(getCubeLevelConfig(lv).faces.length,4)
