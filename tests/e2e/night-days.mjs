// The night split belongs to its own day: times, order, sort mode and beds set for one night never show on, or save to,
// another one; what was open for the previous night closes with it. SITE=dist or module-dist.
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
const a=await lab(),bad=[]
const check=(name,got,want)=>{try{assert.deepEqual(got,want)}catch{bad.push(name+': '+JSON.stringify(got)+' instead of '+JSON.stringify(want))}}
try{
 const {p,errors}=await a.open(1,{},true)
 await p.goto(a.origin+'/',{waitUntil:'load'})
 await p.waitForFunction(()=>(window.RGCalendar?.root||document.querySelector('#calIframe')?.contentDocument||document).querySelectorAll('#grafiks-list .card').length>=4)
 await p.waitForTimeout(2500)
 await p.evaluate(()=>{const w=window.RGCalendar?.api||document.getElementById('calIframe').contentWindow;window.cw=w
  window.KEY='minkaNightSplitByDateV1'
  window.saved=d=>{const v=JSON.parse(localStorage.getItem(KEY)||'{}')[d];return v?[v.sh,v.ei,v.mode,v.order]:null}
  window.shown=()=>{const v=w.__ns.getPlan();return [v.date,v.sh,v.ei,v.segments.map(s=>s.name)]}
  window.mode=()=>(window.RGCalendar?.root||w.document).querySelector('.ns-mode-btn.is-on')?.textContent.trim()
  window.el=id=>(window.RGCalendar?.root||w.document).querySelector('#'+id)})
 const pick=async d=>{await p.evaluate(d=>cw.g_selectDay(d),d);await p.waitForTimeout(450)}
 const D=['22.12.2026','23.12.2026','24.12.2026','25.12.2026']
 await p.evaluate(()=>cw.toggleNsOverlay(true));await p.waitForTimeout(1200)
 const plain={};for(const d of D){await pick(d);plain[d]=await p.evaluate(()=>shown())}
 for(const d of D)check('untouched '+d,plain[d].slice(0,3),[d,0,0])
 // times and mode
 await pick(D[0]);await p.evaluate(()=>{cw.__ns.ss('23');cw.__ns.se('2');cw.__ns.byFreq()});await p.waitForTimeout(700)
 check('set day',await p.evaluate(d=>saved(d).slice(0,3),D[0]),[23,2,'freq'])
 await pick(D[1]);check('next day keeps its own',await p.evaluate(()=>shown()),plain[D[1]])
 check('next day sorts by energy',await p.evaluate(()=>mode()),'Enerģija')
 check('nothing saved by looking',await p.evaluate(d=>saved(d),D[1]),null)
 // order: only the day changed
 const first=await p.evaluate(d=>saved(d),D[0])
 await p.evaluate(()=>cw.__ns.re());check('other day saves the defaults',await p.evaluate(d=>saved(d)?.slice(0,3),D[1]),[0,0,'fatigue'])
 check('first day untouched',await p.evaluate(d=>saved(d),D[0]),first)
 // a change in the moment after the switch belongs to the night still on screen
 await p.evaluate(d=>{cw.g_selectDay(d);cw.__ns.ss('22.5')},D[2]);await p.waitForTimeout(450)
 check('late change: old day',await p.evaluate(d=>saved(d)?.[0],D[1]),22.5)
 check('late change: new day',await p.evaluate(d=>saved(d),D[2]),null)
 check('late change: shown',await p.evaluate(()=>shown()),plain[D[2]])
 // dialogs of the previous night
 await p.evaluate(()=>{cw.__ns.openRaffle();cw.__ns.ss('own')});check('both open',await p.evaluate(()=>[!!el('nsRaffleLayer'),!!el('nsOwnTime')]),[true,true])
 await pick(D[3]);check('both closed',await p.evaluate(()=>[!!el('nsRaffleLayer'),!!el('nsOwnTime')]),[false,false])
 await p.keyboard.press('Enter');await p.waitForTimeout(200);check('nothing saved by Enter',await p.evaluate(d=>saved(d),D[3]),null)
 // and back: everything as it was left
 await pick(D[0]);check('back on the first day',await p.evaluate(()=>shown()),[D[0],23,2,first[3]])
 // the shift bar and the closed panel read the same per-day plan
 await p.evaluate(()=>cw.toggleNsOverlay(false));await p.waitForTimeout(700)
 await pick(D[3]);await p.evaluate(()=>cw.toggleNsOverlay(true));await p.waitForTimeout(1200)
 check('reopened on another day',await p.evaluate(()=>shown()),plain[D[3]])
 // beds: two trade places on one night only
 const beds=()=>p.evaluate(()=>cw.__ns.getRoomBeds().order)
 const were=await beds();await p.waitForTimeout(400)
 const at=await p.evaluate(()=>[0,1].map(i=>{const r=(window.RGCalendar?.root||cw.document).querySelector('.ns-room-bed[data-i="'+i+'"]').getBoundingClientRect(),f=window.RGCalendar?{left:0,top:0}:document.getElementById('calIframe').getBoundingClientRect();return [f.left+r.left+r.width/2,f.top+r.top+r.height/2]}))
 await p.mouse.move(...at[0]);await p.mouse.down();await p.mouse.move(at[0][0]+12,at[0][1]+12,{steps:3});await p.mouse.move(...at[1],{steps:8});await p.mouse.up();await p.waitForTimeout(500)
 const swapped=[were[1],were[0],...were.slice(2)];check('beds swapped',await beds(),swapped)
 check('only that night has beds saved',await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('nsrooms::'))),['nsrooms::'+D[3]])
 await pick(D[1]);await pick(D[3]);check('beds are still there',await beds(),swapped)
 // a colleague moves the beds while the panel is closed: it opens with the new places
 await p.evaluate(()=>cw.toggleNsOverlay(false));await p.waitForTimeout(700)
 await p.evaluate(([d,o])=>{const api=cw.MinkaApi,was=api.apiFetch;api.apiFetch=(u,x)=>u.startsWith('/api/ns-rooms')&&!x?.method?Promise.resolve(Response.json({date:d,rev:'r9',savedAt:cw.Date.now()+1000,beds:{main_left_top:o[0],main_left_bottom:o[1],main_right_top:o[2],nmp_center:o[3]}})):was(u,x)
  document.dispatchEvent(new CustomEvent('rg:change',{detail:'rooms:'+d}));if(cw.document!==document)cw.document.dispatchEvent(new CustomEvent('rg:change',{detail:'rooms:'+d}))},[D[3],were])
 await p.waitForTimeout(600);await p.evaluate(()=>cw.toggleNsOverlay(true));await p.waitForTimeout(1300)
 check('drawn with the new beds',await p.evaluate(()=>[...(window.RGCalendar?.root||cw.document).querySelectorAll('.ns-room-bed[data-worker]')].sort((x,y)=>x.dataset.i-y.dataset.i).map(b=>b.dataset.worker)),were)
 check('page errors',errors,[])
}finally{await a.close()}
if(bad.length){console.log(bad.join('\n'));process.exit(1)}
console.log('night split: every day on its own')
