// Phone shell: every sheet opens and closes with its own control, the dock steps aside while one is open,
// the calendar loads once, and nothing in the Statistika header is wider than the screen.
// usage: node mobile-sheets.mjs <baseUrl>
import {chromium} from 'playwright';
const base=process.argv[2]; const b=await chromium.launch(); const fails=[];
const ctx=await b.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true}); const p=await ctx.newPage();
let navs=0; p.on('request',q=>{ if(q.isNavigationRequest()&&q.frame()!==p.mainFrame()&&/kalendars\/index\.html/.test(q.url())) navs++; });
await p.goto(base+'/mobile.html',{waitUntil:'load'});
const fr=()=>p.frames().find(f=>/kalendars\/index\.html/.test(f.url()));
await p.waitForFunction(()=>{ try{ return !!document.getElementById('calIframe').contentDocument.querySelector('#grafiks-list .card'); }catch(_){ return false; } },null,{timeout:30000});
await p.waitForTimeout(2500);
if(navs!==1) fails.push('calendar loaded '+navs+' times');
const dockHidden=()=>p.evaluate(()=>document.documentElement.classList.contains('mk-sheet-open'));
async function sheet(name,open,isOpen,close){
  await open(); await p.waitForTimeout(1200);
  if(!await isOpen()){ fails.push(name+': did not open'); return; }
  if(!await dockHidden()) fails.push(name+': dock stayed over the open sheet');
  await close(); await p.waitForTimeout(1200);
  if(await isOpen()) fails.push(name+': did not close');
  if(await dockHidden()) fails.push(name+': dock did not come back');
}
const f=fr();
// A tap sends a synthetic mouseover first: nothing may rebuild a card's emoji then (iPhone Safari takes that for a
// hover and the first tap does not open the card).
const cardBox=await f.locator('#grafiks-list .card:not(.mk-has-skin):not(.rg-feedback-card)').first().boundingBox();
if(cardBox){ await p.mouse.move(cardBox.x+cardBox.width/2,cardBox.y+cardBox.height-22,{steps:4}); await p.waitForTimeout(400);
  if(await f.evaluate(()=>!!document.querySelector('#grafiks-list .mk-emoji-nudge-box, #grafiks-list .mk-emoji-film.is-playing'))) fails.push('card emoji rebuilt on a touch device hover');
  await p.mouse.move(2,2); }
await sheet('Statistika',()=>p.click('#statsDocBtn'),()=>f.evaluate(()=>document.getElementById('stats-modal').dataset.state==='open'),async()=>{
  const wide=await f.evaluate(()=>[...document.querySelectorAll('#stats-modal .mk-stats-head *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).length);
  if(wide) fails.push('Statistika: '+wide+' header elements wider than the screen');
  const cut=await f.evaluate(()=>[...document.querySelectorAll('#stats-modal .db-card')].filter(c=>{ const r=c.getBoundingClientRect(), k=r.width/r.height, s=getComputedStyle(c), want=parseFloat(s.getPropertyValue('--cw'))/parseFloat(s.getPropertyValue('--ch')); return Math.abs(k-want)>.03; }).length);
  if(cut) fails.push('Statistika: '+cut+' cards off their drawn proportions');
  await f.tap('#stats-modal .mk-stats-close');
});
await sheet('Nakts',()=>p.click('#nsToggleBtnParent'),()=>f.evaluate(()=>document.getElementById('nsOverlay').classList.contains('open')),async()=>{
  const led=await f.evaluate(()=>[...document.querySelectorAll('#nsPanel canvas.nsc-led')].filter(cv=>{ const d=cv.parentElement.querySelector('.nsc-deco'); return d&&d.clientWidth<cv.parentElement.clientWidth-8&&cv.getBoundingClientRect().width>d.clientWidth+2; }).length);
  if(led) fails.push('Nakts: '+led+' light canvases stretched past their picture');
  await f.tap('#nsCloseBtn');
});
await sheet('Darbinieks',()=>f.tap('#grafiks-list .card'),()=>f.evaluate(()=>document.getElementById('worker-modal').classList.contains('open')),()=>f.tap('#worker-modal .modal-close'));
await sheet('Bolus',()=>p.click('#bolusDocBtn'),()=>p.evaluate(()=>{ const s=document.getElementById('bolus-sheet'); return !!s&&s.getBoundingClientRect().top<innerHeight-40&&getComputedStyle(document.getElementById('bolus-overlay')).visibility!=='hidden'&&getComputedStyle(document.getElementById('bolus-overlay')).display!=='none'&&document.documentElement.classList.contains('mk-sheet-open'); }),()=>p.tap('#bolus-close-btn'));
await sheet('RG Music',()=>p.click('#rgMusicDockBtn'),()=>p.evaluate(()=>document.getElementById('rgMusicSheet').classList.contains('is-open')),()=>p.tap('#rgMusicSheet .mk-msheet-back'));
const src=await p.evaluate(()=>document.getElementById('rgMusicSheetFrame').getAttribute('src')||'');
if(!/^https:\/\/music\.rgapp\.page\/#minka=/.test(src)) fails.push('RG Music: frame src '+src.slice(0,40));
await sheet('Plānotājs',()=>p.click('#planotajsDockBtn'),()=>p.evaluate(()=>document.getElementById('planotajsSheet').classList.contains('is-open')),()=>p.tap('#planotajsSheet .mk-msheet-back'));
// the system back closes the top sheet
await p.click('#statsDocBtn'); await p.waitForTimeout(1000); await p.goBack().catch(()=>{}); await p.waitForTimeout(1200);
if(await f.evaluate(()=>document.getElementById('stats-modal').dataset.state==='open')) fails.push('back did not close Statistika');
await b.close(); console.log(fails.length?'FAIL mobile-sheets: '+fails.join('; '):'PASS mobile-sheets: 6 sheets open and close, dock steps aside, one calendar load'); process.exit(fails.length?1:0);
