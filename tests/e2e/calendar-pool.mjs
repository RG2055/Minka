// Biljards in the calendar's middle: opened by its button, aimed and shot with a real mouse pulled any way, eight-ball's
// sides and clock, the computer answers, a won game shows its result and sends it once, a level gives its stars, the game follows its box from small to large, and at rest nothing runs.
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
 assert.deepEqual(bar.slice(-2),['Kaķu miegs','Biljards'],'the button stands after the cat')
 await click('.mk-cl-pool');await until(()=>cal.querySelector('.p9-door,.p9-over'))
 await p.evaluate(()=>{const P=cw.MinkaPool,o=P.open;P.open=x=>window.pool=o(x)})
 await click('.mk-cl-pool');await p.waitForTimeout(300);await click('.mk-cl-pool');await until(()=>window.pool&&cal.querySelector('.p9-over'))
 await until(()=>!pool.test.get().raf,5000)   // the door is still
 await click('.p9-face');await pic('menu');await click('[data-lv="0"]');await until(()=>pool.test.get().state==='aim');await p.waitForTimeout(300);await until(()=>!pool.test.get().raf,6000)   // aiming, nothing moves: nothing runs
 let s=await t()
 // a point of the table on the screen, whatever the zoom and the frame
 const at=(x,y)=>p.evaluate(([x,y])=>{const g=pool.test.get(),c=cal.querySelector('.p9-d'),b=c.getBoundingClientRect(),k=b.width/c.offsetWidth,f=window.RGCalendar?.root?null:document.getElementById('calIframe'),q=f?f.getBoundingClientRect():{x:0,y:0,width:1},z=f?q.width/f.contentWindow.innerWidth:1;return [q.x+(b.x+(g.ox+x*g.S)*k)*z,q.y+(b.y+(g.oy+y*g.S)*k)*z]},[x,y])
 // a click without a pull does not shoot
 const one=s.balls[1];let [mx,my]=await at(one[1],one[2]);await p.mouse.move(mx,my);await p.mouse.down();await p.mouse.up();await p.waitForTimeout(100);assert.equal((await t()).state,'aim','a bare click is no shot')
 // the white moved by hand behind the line, never past it
 let c=await at(...s.balls[0].slice(1)),to=await at(1.2,0.3);await p.mouse.move(...c);await p.mouse.down();await p.mouse.move(...to,{steps:5});await p.mouse.up();s=await t()
 assert.ok(s.balls[0][1]<=0.496&&Math.abs(s.balls[0][2]-0.3)<0.02,'the white in hand stays in its quarter '+s.balls[0])
 const pull=async(x,y,dx,dy)=>{const [ax,ay]=await at(x,y);await p.mouse.move(ax,ay);const a=(await t()).a;await p.mouse.down();await p.mouse.move(ax+dx,ay+dy,{steps:6});const e=await t();assert.equal(e.a,a,'the pull leaves the aim alone');return e.p}
 for(const [dx,dy] of [[-300,0],[300,0],[0,-300],[0,300]]){assert.ok(await pull(one[1],one[2],dx,dy)>.6,'pulled any way: power '+[dx,dy]);await p.keyboard.press('Escape');await p.mouse.up()}
 // the bar at the side: from where it is taken, down
 const spot=(s,fx,fy)=>p.evaluate(([s,fx,fy])=>{const b=cal.querySelector(s).getBoundingClientRect(),f=window.RGCalendar?.root?null:document.getElementById('calIframe'),q=f?f.getBoundingClientRect():{x:0,y:0,width:1},z=f?q.width/f.contentWindow.innerWidth:1;return [q.x+(b.x+b.width*fx)*z,q.y+(b.y+b.height*fy)*z,b.height*z]},[s,fx,fy]),powBar=()=>spot('.p9-pow',.5,.2);let pw=await powBar()
 await p.mouse.move(pw[0],pw[1]);await p.mouse.down();assert.equal((await t()).p,0,'a touch is no power');await p.mouse.move(pw[0],pw[1]+pw[2]*.3,{steps:4});let q=(await t()).p;assert.ok(q>.4&&q<.6,'half the way, half the power '+q);await p.keyboard.press('Escape');await p.mouse.up();assert.equal((await t()).state,'aim')
 await pull(one[1],one[2],-400,60);await p.waitForTimeout(80);await pic('pull');assert.ok((await t()).p>0.9,'pulled back: full power')
 await p.keyboard.press('Escape');assert.equal((await t()).p,0,'Escape takes the pull back');await p.mouse.up();assert.equal((await t()).state,'aim')
 await pull(one[1],one[2],-400,60);await p.mouse.up();await p.waitForTimeout(450);await pic('break');assert.equal((await t()).state,'roll')
 await until(()=>pool.test.get().state!=='roll',40000);await pic('after')
 // the hint: a shot of the master's, aimed and shot with its own numbers
 const table=(b,side)=>p.evaluate(([b,side])=>{pool.test.begin(pool.test.get().game.p1,'cpu',0);const g=pool.test.get().game;g.brk=false;g.side=side||null;pool.test.set(b)},[b,side])
 await table([{id:0,x:.6,y:.5},{id:3,x:1.4,y:.3},{id:8,x:.3,y:.8},{id:12,x:1.0,y:.8},{id:5,x:1.8,y:.5}])
 await click('[data-x="hint"]');await until(()=>pool.test.get().hint);await pic('hint');const h=(await t()).hint
 await p.evaluate(h=>pool.test.fire(h),h);await until(()=>['aim','over'].includes(pool.test.get().state)&&pool.test.get().game.s[0].pots>0)
 s=await t();assert.ok(s.balls.length<5,'the hinted shot falls');assert.equal(s.turn,0,'a pot keeps the turn')
 const sd=await p.evaluate(()=>pool.test.get().game.side),full=!s.balls.some(b=>b[0]===3)||!s.balls.some(b=>b[0]===5);assert.deepEqual(sd,full?[1,2]:[2,1],'the first ball potted chooses the sides');assert.ok(await p.evaluate(()=>cal.querySelectorAll('.p9-bs img').length)>=7,'the sides stand under the names')
 // sharp: the canvases hold exactly the screen's pixels, a ball is drawn in as many as it covers
 const px=await p.evaluate(()=>new Promise(r=>{const c=cal.querySelector('.p9-d'),o=new ResizeObserver(e=>{const q=e[0].devicePixelContentBoxSize[0];o.disconnect();const G=pool.test.get();r([c.width-q.inlineSize,c.height-q.blockSize,cal.querySelector('.p9-t').width-q.inlineSize,G.sheetD-Math.round(2*cw.MinkaPool.sim.R*G.S*G.Q)])});o.observe(c,{box:'device-pixel-content-box'})}));if(size[0]<2500)assert.deepEqual(px,[0,0,0,0],'pixel for pixel')
 // small to large in the middle of a game
 await click('.mk-cl-wb.is-max');await p.waitForTimeout(900);assert.deepEqual((await t()).balls,s.balls);await pic('max')
 // the computer's turn after a miss, then the last ball and the result
 await p.evaluate(()=>pool.test.fire({a:Math.PI,p:.12}));await until(()=>pool.test.get().state==='cpu');await p.waitForTimeout(700);await pic('cpu')
 await until(()=>pool.test.get().state==='aim'||pool.test.get().state==='over')
 await p.waitForTimeout(1500)
 // the angle and the lines stand still while the power is pulled, from the bar too, and after a pull taken back
 await table([{id:0,x:.5,y:.7},{id:3,x:1.1,y:.4},{id:8,x:1.8,y:.9},{id:12,x:1.5,y:.2}],[1,2])
 const lines=()=>p.evaluate(()=>{const g=pool.test.get();return JSON.stringify([g.aim.a,g.pv&&[g.pv.path,g.pv.end,g.pv.dir]])})
 let [gx,gy]=await at(1.08,.45);await p.mouse.move(gx-30,gy-30);await p.mouse.move(gx,gy,{steps:3});await p.waitForTimeout(250);const l0=await lines(),q0=new Set()
 await p.mouse.down();for(let i=1;i<=12;i++){await p.mouse.move(gx-30*i,gy+17*i*(i%2?1:-1));await p.waitForTimeout(30);q0.add(await lines())}assert.ok((await t()).p>.9);assert.deepEqual([...q0],[l0],'nothing swings while pulling')
 await p.keyboard.press('Escape');await p.mouse.up();await p.mouse.move(gx-200,gy-90,{steps:5});assert.equal(await lines(),l0,'a pull taken back leaves the aim')
 await p.mouse.down();await p.mouse.up();assert.equal(await p.evaluate(()=>pool.test.get().held),false,'a click lets it go')
 await p.mouse.move(gx,gy,{steps:3});await p.waitForTimeout(250);const l1=await lines();pw=await powBar();await p.mouse.move(pw[0],pw[1],{steps:25});await p.waitForTimeout(80);assert.equal(await lines(),l1,'the way to the power bar does not spoil the aim')
 await p.mouse.down();await p.mouse.move(pw[0]+25,pw[1]+pw[2]*.3,{steps:6});await p.waitForTimeout(60);assert.ok((await t()).p>.3);assert.equal(await lines(),l1);await p.keyboard.press('Escape');await p.mouse.up()
 // the lines tell which way, not where to: the shot is followed to its first meeting only, off a cushion just a stub
 await table([{id:0,x:.5,y:.7},{id:3,x:1.1,y:.4},{id:8,x:1.8,y:.9},{id:12,x:1.5,y:.2}],[1,2]);const [cx,cy]=await at(.62,.98);await p.mouse.move(cx,cy,{steps:3});await p.waitForTimeout(200);await pic('cushion');assert.deepEqual(await p.evaluate(()=>{const v=pool.test.get().pv;return [v.path.length,v.hit,v.off.length]}),[2,0,2])
 // pulled from the white itself (not in hand, as in a level)
 await p.evaluate(()=>pool.test.begin(pool.test.get().game.p1,'path',0,0));await p.waitForTimeout(300);await p.evaluate(()=>cal.querySelector('.p9-toast').classList.remove('on'));const w0=(await t()).balls[0],[wx,wy]=await at(w0[1],w0[2]);await p.mouse.move(wx+4,wy-3,{steps:4});await p.waitForTimeout(80);const l2=await lines();await p.mouse.down();await p.mouse.move(wx-120,wy+90,{steps:5});await p.waitForTimeout(60);assert.ok((await t()).p>.3);assert.equal(await lines(),l2,'pulled from the white itself');await p.keyboard.press('Escape');await p.mouse.up()
 // nothing holds the aim for good: a click, the spin ball, a pull taken back, a button let go unseen
 const ang=async()=>(await t()).a,away=async()=>{const a=await ang();await p.waitForTimeout(400);for(const [x,y] of [[1.2,.2],[1.6,.5],[1.2,.85]]){const [ax,ay]=await at(x,y);await p.mouse.move(ax,ay,{steps:4})}return Math.abs(await ang()-a)>.05}
 const [ex,ey]=await at(1.5,.3);await p.mouse.move(ex,ey,{steps:3});await p.mouse.down();await p.mouse.up();assert.ok(await away(),'a click does not hold the aim')
 await p.mouse.move(ex,ey,{steps:3});await p.mouse.down();await p.mouse.move(ex+200,ey,{steps:3});await p.keyboard.press('Escape');await p.mouse.up();assert.ok(await away(),'nor a pull taken back')
 const [sx,sy]=await spot('.p9-spin',.5,.3);await p.mouse.move(sx,sy,{steps:3});const a5=await ang();await p.mouse.down();await p.mouse.up();await p.mouse.move(ex,ey,{steps:3});assert.equal(await ang(),a5,'the aim waits for the mouse to come back from the spin ball');assert.ok(await away(),'then it aims again')
 await p.evaluate(()=>pool.test.begin(pool.test.get().game.p1,'cpu',0));await p.waitForTimeout(300);const w1b=(await t()).balls[0],[hx,hy]=await at(w1b[1],w1b[2]);await p.mouse.move(hx,hy);await p.mouse.down();await p.mouse.move(hx+6,hy+6)
 await p.evaluate(()=>{const c=cal.querySelector('.p9-d'),o=c.onpointerup;c.addEventListener('pointerup',e=>e.stopImmediatePropagation(),{capture:true,once:true})});await p.mouse.up();assert.ok(await away(),'a release nobody told us of does not leave the white in hand')
 // a ball is seen to roll: its number travels over it, forward on the side we see
 const roll=await p.evaluate(async()=>{const g=pool.test.get().game,A=cw.MinkaPool.art;pool.test.begin(g.p1,'duo',0);pool.test.get().game.brk=false;pool.test.set([{id:0,x:.3,y:.5},{id:3,x:.6,y:.5},{id:8,x:1.8,y:.9}]);await new Promise(r=>setTimeout(r,200));pool.test.fire({a:0,p:.3});const seen=new Set();let n=0,fwd=0,rows=0,last=null
  for(let t0=performance.now();performance.now()-t0<2500&&n<25;){await new Promise(requestAnimationFrame);const b=pool.test.get().w.b.find(b=>b.id===3);if(!b||!b.mv)continue;n++;const G=pool.test.get(),d=G.sheet.getContext('2d').getImageData(3*(G.sheetD+2),0,G.sheetD,G.sheetD).data;let h=0;for(let i=0;i<d.length;i+=4)h=(h*31+d[i+1])|0;seen.add(h);const z=[b.M[2],b.M[5],b.M[8]],m=[b.M[0],b.M[3],b.M[6]];if(last&&b.vx>.1){for(let k=0;k<3;k++)if(last.z[k]>.7){rows++;if(m[k]>last.m[k])fwd++}}last={z,m}}
  return {n,seen:seen.size,fwd,rows}})
 assert.ok(roll.n>8&&roll.seen>roll.n*.8,'the ball rolls before our eyes '+JSON.stringify(roll));assert.ok(roll.rows>2&&roll.fwd===roll.rows,'and forward '+JSON.stringify(roll))
 // the clock: when it runs out the other one shoots, the white in hand
 await table([{id:0,x:1.2,y:.72},{id:3,x:.5,y:.3},{id:8,x:1.7,y:.86},{id:12,x:1,y:.3}],[2,1]);await p.evaluate(()=>pool.test.clock(.3));await until(()=>pool.test.get().state==='cpu',5000);assert.equal((await t()).turn,1,'time is up')
 await table([{id:0,x:1.2,y:.72},{id:3,x:.5,y:.3},{id:8,x:1.7,y:.86}],[2,1])
 const m=await p.evaluate(()=>{const b=cw.MinkaPool.sim,s=b.shots([{id:0,x:1.2,y:.72},{id:8,x:1.7,y:.86}],8)[0];posts.length=0;localStorage.removeItem('minkaPoolStatV1');pool.test.fire({a:s.a,p:.45});return s.k});assert.equal(m,5)
 // the last ball falls first, the win is stored, only then the close-up shows it again; a click ends it
 const S0=await p.evaluate(()=>pool.test.get().S);await until(()=>pool.test.get().game.over);assert.deepEqual(await p.evaluate(()=>[cal.querySelector('.p9').classList.contains('is-replay'),pool.test.get().S,posts.length]),[false,S0,1],'nothing gives it away');await pic('fell')
 await until(()=>cal.querySelector('.p9.is-replay')&&pool.test.get().S>pool.test.get().w.b.length&&pool.test.get().state==='roll',4000);assert.ok(await p.evaluate(()=>pool.test.get().S)>S0*1.2,'closer');assert.ok(await p.evaluate(()=>pool.test.get().w.b.find(b=>b.id===8).on),'before the fall');await p.waitForTimeout(900);await pic('nine')
 await until(()=>cal.querySelector('.p9-end'),9000);assert.equal(await p.evaluate(()=>pool.test.get().S),S0,'the table is back');await p.waitForTimeout(400);await pic('end')
 const sent=await p.evaluate(()=>posts);assert.equal(sent.length,1,'one result');assert.equal(sent[0][0],'pool');assert.equal(sent[0][1].won,1);assert.ok(Number.isInteger(sent[0][1].score)&&sent[0][1].score<=10000)
 await click('[data-x="replay"]');await until(()=>cal.querySelector('.p9.is-replay')&&pool.test.get().state==='roll');await p.keyboard.press(' ');await until(()=>cal.querySelector('.p9-end'),1500);assert.equal((await p.evaluate(()=>posts)).length,1,'the replay sends nothing')
 await click('.p9-end [data-x="stats"]');await p.waitForTimeout(200);await click('[data-x="board"]');await p.waitForTimeout(500);await pic('board')
 // the statistics: this win is there, against this opponent
 assert.equal(sent[0][1].vs,'0');assert.ok(sent[0][1].shots>=1&&sent[0][1].hits===1);await click('[data-tab="2"]');assert.equal(await p.evaluate(()=>cal.querySelectorAll('.p9-board li.is-me').length),1,'among those who beat the computer')
 assert.equal(sent[0][1].won,1);await p.evaluate(()=>cal.querySelector('.p9-board li').click());await p.waitForTimeout(300);await pic('stats');assert.match(await p.evaluate(()=>cal.querySelector('.p9-vs div').textContent.replace(/\s/g,'')),/Iesācējs1:0$/);assert.equal(await p.evaluate(()=>cal.querySelector('.p9-tiles b').textContent),'1')
 const fits=await p.evaluate(()=>{const b=cal.querySelector('.p9').getBoundingClientRect();return ['menu','map','stats','cues'].map(x=>{cal.querySelector('.p9-nav [data-x="'+x+'"]').click();const c=cal.querySelector('.p9-body');return [x,c.scrollWidth-c.clientWidth,x==='stats'||x==='cues'?0:c.scrollHeight-c.clientHeight]})});for(const [x,dx,dy] of fits)assert.ok(dx<=1&&dy<=1,x+' fits its window '+[dx,dy])
 // the menu fits with a game to go on with too, and every face is whole in its frame
 const whole=await p.evaluate(()=>{cal.querySelector('.p9-nav [data-x="menu"]').click();const c=cal.querySelector('.p9-body');if(!c.querySelector('.p9-go'))c.insertAdjacentHTML('afterbegin','<button class="p9-pill is-go p9-go"><span>Turpināt</span></button>');return [c.scrollHeight-c.clientHeight<=1,...[...cal.querySelectorAll('.p9-opp>i')].map(i=>{const m=i.firstElementChild.getBoundingClientRect(),q=i.getBoundingClientRect();return m.top>=q.top-.5&&m.bottom<=q.bottom+.5&&m.height>20})]});assert.deepEqual(whole,[true,true,true,true,true])
 // the journey: the first level by its own advice, three stars, sent once, the next one opens
 await click('.p9-nav [data-x="cues"]');await pic('cues')
 // a cue of one's own: taken, kept and drawn in the game; the rare ones wait
 assert.equal(await p.evaluate(()=>cal.querySelectorAll('.p9-cue').length),24);assert.match(await p.evaluate(()=>cal.querySelector('.p9-pick em').textContent),/^Kolekcija 6 \/ 24/);assert.ok(await p.evaluate(()=>cal.querySelector('[data-cue="11"]').disabled),'the gold one is earned')
 await click('[data-cue="3"]');assert.equal(await p.evaluate(()=>cal.querySelector('.p9-cue[aria-pressed=true]').dataset.cue),'3');assert.equal(await p.evaluate(()=>{const c=JSON.parse(localStorage.getItem('minkaPoolCueV1'));return Object.values(c)[0].on}),3)
 // the computer talks: a bubble at its face for everything that happens, inside the window, and silence when asked for
 const said=await p.evaluate(()=>{const P=pool.test,ev=Object.keys(P.words[0]),out=[],faces=new Set(),box=cal.querySelector('.p9');for(let lv=0;lv<9;lv++){P.begin(P.get().game.p1,'cpu',lv);for(const e of ev)for(let i=0;i<3;i++){P.talk(e,1);const b=cal.querySelector('.p9-say'),q=b.getBoundingClientRect(),B=box.getBoundingClientRect(),H=cal.querySelector('.p9-pl.is-r').getBoundingClientRect();faces.add(cal.querySelector('.p9-pl.is-r .p9-bot').src);if(!b.textContent||q.left<B.left||q.right>B.right||q.top<H.bottom||q.height>B.height*.2)out.push([lv,e,b.textContent])}}return [out,faces.size]})
 assert.deepEqual(said[0],[]);assert.ok(said[1]>50,'a face for each feeling '+said[1])
 assert.deepEqual(await p.evaluate(()=>{pool.test.begin(pool.test.get().game.p1,'cpu',1);const n=pool.test.get().game.p2;localStorage.setItem('minkaPoolHush','1');cal.querySelector('.p9-say')?.remove();pool.test.talk('ymiss',1);const quiet=!cal.querySelector('.p9-say');localStorage.removeItem('minkaPoolHush');return [n,quiet]}),['Dr. Kikss',true])
 await p.evaluate(()=>{pool.test.set([{id:0,x:1,y:.5},{id:1,x:1.4,y:.5},{id:9,x:1.4,y:.8},{id:8,x:1.8,y:.5}]);pool.test.get().game.brk=false});await p.evaluate(()=>pool.test.fire({a:Math.PI/2,p:.3}));await until(()=>pool.test.get().game.turn===1,8000);await pic('talk')
 // the computer's spin is seen before it shoots: the dot goes down over the big white ball, words say it, and the next turn clears it
 await p.evaluate(()=>{pool.test.begin(pool.test.get().game.p1,'cpu',8);pool.test.set([{id:0,x:.7,y:.5},{id:3,x:1.2,y:.5},{id:12,x:1.4,y:.8},{id:8,x:1.8,y:.2}]);pool.test.get().game.brk=false;cal.querySelector('.p9-meet')?.remove();pool.test.bot({a:.02,p:.4,sx:0,sy:-.35})})
 await until(()=>{const e=cal.querySelector('.p9-spin');return pool.test.get().state==='cpu'&&pool.test.get().aim.sy<-.34&&e.classList.contains('is-bot')&&+e.style.getPropertyValue('--y')<-.6&&/spins atpakaļ/.test(cal.querySelector('.p9-tip').textContent)},5000);await pic('spin')
 await until(()=>pool.test.get().state==='aim'||pool.test.get().state==='cpu'&&!cal.querySelector('.p9-spin').classList.contains('is-bot'),30000);assert.equal(await p.evaluate(()=>+cal.querySelector('.p9-spin').style.getPropertyValue('--y')),0)
 // the tournament: three wins, the cup sent with the last one, the gold cue given for it
 await p.evaluate(()=>{pool.test.cup(pool.test.get().game.p1);cal.querySelector('.p9-nav [data-x="menu"]').click();cal.querySelector('[data-x="cup"]').click()});await p.waitForTimeout(300);await pic('cup')
 assert.equal(await p.evaluate(()=>cal.querySelectorAll('.p9-ma').length),7)
 for(let k=1;k<4;k++){await p.evaluate(()=>{posts.length=0});await click('[data-x="cupgo"]');await p.waitForTimeout(250);if(k===1)await pic('meet');const g=await p.evaluate(()=>{const g=pool.test.get().game;return [g.cup,g.th,g.p2]});assert.deepEqual(g.slice(0,2),[k,5]);assert.ok(g[2]);if(k>1)assert.equal(g[2],['Klubnieks','Dr. Kikss'][k-2],'the bosses wait in the semifinal and the final');await p.evaluate(()=>pool.test.finish(0));await until(()=>cal.querySelector('.p9-end'),6000);if(k===3)await pic('champion');assert.equal(await p.evaluate(()=>posts[0][1].cup),k===3?1:undefined);assert.equal(!!await p.evaluate(()=>cal.querySelector('.p9-won')),k===3)
  if(k===3)assert.ok(await p.evaluate(()=>[...cal.querySelectorAll('.p9-gift')].length===1),'a new cue');await click('.p9-end [data-x="cup"]');await p.waitForTimeout(150)}
 assert.ok(await p.evaluate(()=>/Kauss ir tavs/.test(cal.querySelector('.p9-next').textContent)&&!!cal.querySelector('[data-x="cupnew"]')))
 // the colleagues' tournament: a new draw each time, everybody in it once, nobody but computers fills the rest; a coin decides who breaks
 const D=await p.evaluate(()=>{const P=pool.test,seen=new Set(),out=[];for(const names of [['A a','B b'],['A a','B b','C c'],['A a','B b','C c','D d','E e'],'12345678'.split('').map(x=>'Q'+x)])for(let i=0;i<40;i++){const C=P.draw(names),ppl=C.f.filter(x=>typeof x==='string'),pc=C.f.filter(x=>typeof x==='number'),alone=C.f.filter((x,k)=>k%2===0&&typeof x==='number'&&typeof C.f[k+1]==='number').length;if(C.f.length!==(names.length>4?8:4)||ppl.slice().sort().join()!==names.slice().sort().join()||new Set(pc).size!==pc.length||alone>Math.max(0,C.f.length/2-names.length))out.push(C.f);if(names.length===8)seen.add(C.f.join());}return {out,seen:seen.size}})
 assert.deepEqual(D.out,[]);assert.ok(D.seen>35,'different each time '+D.seen)
 await click('.p9-nav [data-x="menu"]');await click('[data-x="duo"]');await click('[data-x="crew"]');await p.waitForTimeout(200);if(!await p.evaluate(()=>!!cal.querySelector('.p9-crew')))await click('[data-x="crewnew"]')
 await p.evaluate(()=>{let g=0;while(cal.querySelector('.p9-crew button')&&g++<9)cal.querySelector('.p9-crew button').click()});assert.ok(await p.evaluate(()=>cal.querySelector('[data-x="redraw"]').disabled),'nobody alone')
 const N=await p.evaluate(()=>{const n=[...cal.querySelectorAll('.p9-face')].map(b=>b.dataset.p);for(const x of n)[...cal.querySelectorAll('.p9-face')].find(b=>b.dataset.p===x).click();return n.length});await pic('crew');assert.equal(await p.evaluate(()=>cal.querySelectorAll('.p9-crew button').length),Math.min(8,N))
 await click('[data-x="redraw"]');await p.waitForTimeout(1300);await pic('draw')
 const T=[];for(let k=0;k<8;k++){const d=await p.evaluate(()=>{const C=pool.test.crew(),d=pool.test.due(C);return d&&{no:d.no,a:C.f[d.a],b:C.f[d.b],seat:d.b}});if(!d)break;await p.evaluate(()=>{posts.length=0});await click('[data-x="crewgo"]');const g=await p.evaluate(()=>{const g=pool.test.get().game;return [g.p1,g.mode,g.p2,g.cup,g.turn]});assert.equal(g[0],d.a);assert.equal(g[1],typeof d.b==='string'?'duo':'cpu');assert.equal(g[3],d.no);if(g[1]==='duo')assert.equal(g[2],d.b);await p.evaluate(k=>pool.test.finish(k%2),k);await until(()=>cal.querySelector('.p9-end'),6000)
  const sentC=await p.evaluate(()=>posts.map(x=>[x[1].mode,x[1].cup||0]));assert.deepEqual(sentC,g[1]==='duo'?[['duo',0],['duo',0]]:[['cpu',0]],'each result once, no cup of one\'s own');T.push(d.no);await click('.p9-end [data-x="crew"]');await p.waitForTimeout(100)}
 assert.ok(T.length>0&&T.at(-1)<=3);assert.match(await p.evaluate(()=>cal.querySelector('.p9-next h3').textContent),/^Čempions: /);await pic('crewend')
 await click('[data-x="redraw"]');assert.equal(await p.evaluate(()=>pool.test.crew().w.flat().length),0);assert.equal(await p.evaluate(()=>pool.test.crew().f.filter(x=>typeof x==='string').length),Math.min(8,N))
 await p.evaluate(()=>{pool.test.draw(['A a','B b']);cal.querySelector('.p9-nav [data-x="menu"]').click();cal.querySelector('[data-x="duo"]').click();cal.querySelector('[data-x="crew"]').click()});await p.waitForTimeout(200);await pic('four');const cf=await p.evaluate(()=>{const c=cal.querySelector('.p9-body');return [c.scrollWidth-c.clientWidth,c.scrollHeight-c.clientHeight]});assert.ok(cf[0]<=1&&cf[1]<=1,'fits '+cf)
 await click('.p9-nav [data-x="menu"]');await pic('lobby');await click('.p9-over [data-x="map"]');await p.waitForTimeout(500);await pic('map');assert.equal(await p.evaluate(()=>[...cal.querySelectorAll('.p9-lvl')].filter(b=>!b.disabled).length),1,'one level open')
 await click('.p9-lvl');await until(()=>pool.test.get().state==='aim');await p.waitForTimeout(500);await pic('level');await p.evaluate(()=>{posts.length=0;const l=cw.MinkaPool.sim.LEVELS[0].sol[0];pool.test.fire({a:l[0],p:l[1],sy:l[2]})})
 await until(()=>cal.querySelector('.p9-stars'));await p.waitForTimeout(700);await pic('stars');const w1=await p.evaluate(()=>[posts,cal.querySelectorAll('.p9-stars b').length]);assert.equal(w1[1],3);assert.equal(w1[0].length,1);assert.equal(w1[0][0][1].mode,'path');assert.equal(w1[0][0][1].stars,3)
 await click('[data-x="next"]');assert.equal(await p.evaluate(()=>pool.test.get().game.lvl),1)
 await click('.mk-cl-wb.is-close');await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>!!cal.querySelector('.p9')),false)
 assert.deepEqual(errors,[]);console.log(process.env.SITE,size.join('x'),'ok')
}finally{await a.close()}
