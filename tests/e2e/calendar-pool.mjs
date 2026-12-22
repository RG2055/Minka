// Biljards 9 in the calendar's middle: opened by its button, aimed and shot with a real mouse, the computer answers, a
// won game shows its result and sends it once, the game follows its box from small to large, and at rest nothing runs.
// SITE=dist or module-dist; SHOT=<prefix> keeps pictures.
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
process.env.SITE||='module-dist'
const a=await lab()
try{
 const size=(process.env.SIZE||'1920x1080').split('x').map(Number)
 const {p,start,errors}=await a.open(1,{viewport:{width:size[0],height:size[1]}},true)
 const pic=async n=>{if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+n+'.png'})}
 await start();await p.waitForTimeout(1200)
 await p.evaluate(()=>{
  const f=document.getElementById('calIframe'),R=window.RGCalendar?.root
  window.cal=R||f.contentDocument;window.cw=R?RGCalendar.api:f.contentWindow
  window.posts=[]
  const rec=cw.MinkaRecords,was=rec.enqueue;rec.enqueue=(k,b)=>{posts.push([k,b])}
 })
 const click=s=>p.evaluate(s=>cal.querySelector(s).click(),s), t=()=>p.evaluate(()=>{const g=pool.test.get();return {state:g.state,turn:g.game?.turn,brk:g.game?.brk,raf:!!g.raf,hand:g.hand,pts:g.game?.s[0].pts,a:g.aim.a,p:g.aim.p,balls:g.w.b.filter(b=>b.on).map(b=>[b.id,b.x,b.y]),hint:g.hint&&{a:g.hint.a,p:g.hint.p}}})
 const until=(f,ms=30000)=>p.waitForFunction(f,null,{timeout:ms})
 const bar=await p.evaluate(()=>[...cal.querySelectorAll('.mk-cl-bar .mk-cl-run')].map(b=>[b.title,b.getBoundingClientRect().left]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]))
 assert.deepEqual(bar.slice(-2),['Kaķu miegs','Biljards 9'],'the button stands after the cat')
 await click('.mk-cl-pool');await until(()=>cal.querySelector('.p9-door,.p9-over'))
 await p.evaluate(()=>{const P=cw.MinkaPool,o=P.open;P.open=x=>window.pool=o(x)})
 await click('.mk-cl-pool');await p.waitForTimeout(300);await click('.mk-cl-pool');await until(()=>window.pool&&cal.querySelector('.p9-over'))
 await until(()=>!pool.test.get().raf,5000)   // the door is still
 await click('.p9-face');await pic('menu');await click('[data-lv="0"]');await until(()=>pool.test.get().state==='aim');await p.waitForTimeout(300);await until(()=>!pool.test.get().raf,6000)   // aiming, nothing moves: nothing runs
 let s=await t()
 // a point of the table on the screen, whatever the zoom and the frame
 const at=(x,y)=>p.evaluate(([x,y])=>{const g=pool.test.get(),c=cal.querySelector('.p9-d'),b=c.getBoundingClientRect(),k=b.width/c.offsetWidth,f=window.RGCalendar?.root?null:document.getElementById('calIframe'),q=f?f.getBoundingClientRect():{x:0,y:0,width:1},z=f?q.width/f.contentWindow.innerWidth:1;return [q.x+(b.x+(g.ox+x*g.S)*k)*z,q.y+(b.y+(g.oy+y*g.S)*k)*z]},[x,y])
 // a click without a pull does not shoot
 const one=s.balls.find(b=>b[0]===1);let [mx,my]=await at(one[1],one[2]);await p.mouse.move(mx,my);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(100);assert.equal((await t()).state,'aim','a bare click is no shot')
 // the white moved by hand behind the line, never past it
 let c=await at(...s.balls[0].slice(1)),to=await at(1.2,0.3);await p.mouse.move(...c);await p.mouse.down();await p.mouse.move(...to,{steps:5});await p.mouse.up();s=await t()
 assert.ok(s.balls[0][1]<=0.496&&Math.abs(s.balls[0][2]-0.3)<0.02,'the white in hand stays in its quarter '+s.balls[0])
 const pull=async(x,y,far)=>{const [ax,ay]=await at(x,y),b=(await t()).balls[0],[bx,by]=await at(b[1],b[2]),l=Math.hypot(ax-bx,ay-by);await p.mouse.move(ax,ay);await p.mouse.down();await p.mouse.move(ax-(ax-bx)/l*far,ay-(ay-by)/l*far,{steps:6})}
 await pull(one[1],one[2],400);await p.waitForTimeout(80);await pic('pull');assert.ok((await t()).p>0.9,'pulled back: full power')
 await p.keyboard.press('Escape');assert.equal((await t()).p,0,'Escape takes the pull back');await p.mouse.up();assert.equal((await t()).state,'aim')
 await pull(one[1],one[2],400);await p.mouse.up();await p.waitForTimeout(450);await pic('break');assert.equal((await t()).state,'roll')
 await until(()=>pool.test.get().state!=='roll',40000);await pic('after')
 // the hint: a shot of the master's, aimed and shot with its own numbers
 const table=b=>p.evaluate(b=>{pool.test.begin(pool.test.get().game.p1,'cpu',0);pool.test.get().game.brk=false;pool.test.set(b)},b)
 await table([{id:0,x:.6,y:.5},{id:3,x:1.4,y:.3},{id:9,x:1.0,y:.8}])
 await click('[data-x="hint"]');await until(()=>pool.test.get().hint);await pic('hint');const h=(await t()).hint
 await p.evaluate(h=>pool.test.fire(h),h);await until(()=>['aim','over'].includes(pool.test.get().state)&&pool.test.get().game.s[0].pots>0)
 s=await t();assert.ok(!s.balls.some(b=>b[0]===3),'the hinted shot falls');assert.equal(s.turn,0,'a pot keeps the turn')
 // small to large in the middle of a game
 await click('.mk-cl-wb.is-max');await p.waitForTimeout(900);assert.deepEqual((await t()).balls,s.balls);await pic('max')
 // the computer's turn after a miss, then the last ball and the result
 await p.evaluate(()=>pool.test.fire({a:Math.PI,p:.12}));await until(()=>pool.test.get().state==='cpu');await p.waitForTimeout(700);await pic('cpu')
 await until(()=>pool.test.get().state==='aim'||pool.test.get().state==='over')
 await p.waitForTimeout(1500)
 await table([{id:0,x:1.2,y:.72},{id:9,x:1.7,y:.86}])
 const m=await p.evaluate(()=>{const b=cw.MinkaPool.sim,s=b.shots([{id:0,x:1.2,y:.72},{id:9,x:1.7,y:.86}],9)[0];posts.length=0;pool.test.fire({a:s.a,p:.45});return s.k});assert.equal(m,5)
 await p.waitForTimeout(800);await pic('nine');await until(()=>cal.querySelector('.p9-end'));await p.waitForTimeout(600);await pic('end')
 const sent=await p.evaluate(()=>posts);assert.equal(sent.length,1,'one result');assert.equal(sent[0][0],'pool');assert.equal(sent[0][1].won,1);assert.ok(Number.isInteger(sent[0][1].score)&&sent[0][1].score<=10000)
 await click('[data-x="replay"]');await p.waitForTimeout(300);await until(()=>cal.querySelector('.p9-end'));assert.equal((await p.evaluate(()=>posts)).length,1,'the replay sends nothing')
 await click('[data-x="board"]');await p.waitForTimeout(500);await pic('board')
 await click('.mk-cl-wb.is-close');await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>!!cal.querySelector('.p9')),false)
 assert.deepEqual(errors,[]);console.log(process.env.SITE,size.join('x'),'ok')
}finally{await a.close()}
