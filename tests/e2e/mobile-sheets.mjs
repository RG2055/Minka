// Phone shell: every sheet opens and closes with its own control, the dock never lies over the calendar frame
// (on the iPhone a fixed bar over the scrolling frame stopped taking taps), the calendar loads once, and nothing
// in the Statistika header is wider than the screen.
// usage: node mobile-sheets.mjs <baseUrl>
import {chromium} from 'playwright';
const base=process.argv[2]; const b=await chromium.launch(); const fails=[];
const ctx=await b.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true}); const p=await ctx.newPage();
await p.addInitScript(()=>localStorage.setItem('minka:audit-staff','7'));   // a full night: seven rows in the history table
let navs=0; p.on('request',q=>{ if(q.isNavigationRequest()&&q.frame()!==p.mainFrame()&&/kalendars\/index\.html/.test(q.url())) navs++; });
await p.goto(base+'/mobile.html',{waitUntil:'load'});
const fr=()=>p.frames().find(f=>/kalendars\/index\.html/.test(f.url()));
await p.waitForFunction(()=>{ try{ return !!document.getElementById('calIframe').contentDocument.querySelector('#grafiks-list .card'); }catch(_){ return false; } },null,{timeout:30000});
await p.waitForTimeout(2500);
if(navs!==1) fails.push('calendar loaded '+navs+' times');
const overFrame=await p.evaluate(()=>Math.round(document.getElementById('calendarEmbed').getBoundingClientRect().bottom-document.getElementById('dockShelf').getBoundingClientRect().top));
if(overFrame>0) fails.push('the dock lies '+overFrame+' px over the calendar frame');
async function sheet(name,open,isOpen,close){
  await open(); await p.waitForTimeout(1200);
  if(!await isOpen()){ fails.push(name+': did not open'); return; }
  await close(); await p.waitForTimeout(1200);
  if(await isOpen()) fails.push(name+': did not close');
}
const f=fr();
// a close button is a circle with its cross in the middle (a pill with its label hidden came out lopsided)
const round=async(where,sel,name)=>{ const r=await where.evaluate(s=>{ const e=document.querySelector(s); if(!e) return 'missing'; const a=e.getBoundingClientRect(), i=e.querySelector('svg,.material-icons-round'); if(!i) return 'no icon'; const q=i.getBoundingClientRect();
  const dx=(q.left+q.width/2)-(a.left+a.width/2), dy=(q.top+q.height/2)-(a.top+a.height/2); return Math.abs(a.width-a.height)>1||Math.abs(dx)>1.5||Math.abs(dy)>1.5?a.width.toFixed(0)+'x'+a.height.toFixed(0)+', icon off by '+dx.toFixed(1)+','+dy.toFixed(1):''; },sel); if(r) fails.push(name+': close button '+r); };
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
  await round(f,'#stats-modal .mk-stats-close','Statistika');
  await f.tap('#stats-modal .mk-stats-close');
});
await sheet('Nakts',()=>p.click('#nsToggleBtnParent'),()=>f.evaluate(()=>document.getElementById('nsOverlay').classList.contains('open')),async()=>{
  const led=await f.evaluate(()=>[...document.querySelectorAll('#nsPanel canvas.nsc-led')].filter(cv=>{ const d=cv.parentElement.querySelector('.nsc-deco'); return d&&d.clientWidth<cv.parentElement.clientWidth-8&&cv.getBoundingClientRect().width>d.clientWidth+2; }).length);
  if(led) fails.push('Nakts: '+led+' light canvases stretched past their picture');
  await f.evaluate(()=>{ const c=document.getElementById('nsPanelContent'); c.scrollTo(0,c.scrollHeight); }); await p.waitForTimeout(500);
  const hist=await f.evaluate(()=>{ const box=document.querySelector('#nsPanel .ns-stats-box'), rows=[...document.querySelectorAll('#nsStatsBody .ns-stat-row')]; if(!rows.length) return ''; const bb=box.getBoundingClientRect(); let cut=0, over=0;
    rows.forEach(r=>{ if(r.getBoundingClientRect().bottom>bb.bottom+1) cut++; const k=[...r.children].map(c=>c.getBoundingClientRect()); for(let i=0;i<k.length-1;i++) if(k[i].right>k[i+1].left+1) over++;
      const n=r.querySelector('.ns-stat-name'), v=r.querySelector('.ns-stat-fav'); if(n&&v&&n.getBoundingClientRect().bottom>v.getBoundingClientRect().top+2&&n.getBoundingClientRect().right>v.getBoundingClientRect().left+2) over++; });
    return cut||over?rows.length+' rows, '+cut+' past the box, '+over+' overlapping':''; });
  if(hist) fails.push('Nakts history: '+hist);
  await f.tap('#nsCloseBtn');
});
await sheet('Darbinieks',()=>f.tap('#grafiks-list .card'),()=>f.evaluate(()=>document.getElementById('worker-modal').classList.contains('open')),async()=>{
  await round(f,'#worker-modal .modal-close','Darbinieks');
  // Izskats: its tab strip stays inside the window
  await f.locator('#worker-modal .toggle-btn',{hasText:'Izskats'}).tap().catch(()=>{}); await p.waitForTimeout(1500);
  const wide=await f.evaluate(()=>{ const m=document.getElementById('worker-modal').getBoundingClientRect(); return [...document.querySelectorAll('#worker-modal .org-tabs-band > .org-tabs button')].filter(e=>e.getBoundingClientRect().right>m.right+1).length; });
  if(wide) fails.push('Darbinieks Izskats: '+wide+' tabs past the window edge');
  await f.tap('#worker-modal .modal-close'); });
await sheet('Bolus',()=>p.click('#bolusDocBtn'),()=>p.evaluate(()=>{ const s=document.getElementById('bolus-sheet'); return !!s&&s.getBoundingClientRect().top<innerHeight-40&&getComputedStyle(document.getElementById('bolus-overlay')).visibility!=='hidden'&&getComputedStyle(document.getElementById('bolus-overlay')).display!=='none'&&+getComputedStyle(document.getElementById('bolus-overlay')).opacity>.5; }),async()=>{ await round(p,'#bolus-close-btn','Bolus'); await p.tap('#bolus-close-btn'); });
await sheet('RG Music',()=>p.click('#rgMusicDockBtn'),()=>p.evaluate(()=>document.getElementById('rgMusicSheet').classList.contains('is-open')),()=>p.tap('#rgMusicSheet .mk-msheet-back'));
// a frame sheet never opens as a bare black screen: it has its loading line and, until its page is in, our way back
const bare=await p.evaluate(()=>['rgMusicSheet','planotajsSheet'].filter(id=>{ const s=document.getElementById(id), w=s.querySelector('.mk-msheet-wait'); return !w||!w.querySelector('p')||!w.querySelector('button')||!s.querySelector('.mk-msheet-back'); }));
if(bare.length) fails.push('no loading state in '+bare.join(', '));
const src=await p.evaluate(()=>document.getElementById('rgMusicSheetFrame').dataset.url||'');
// frames are loaded with location.replace(): a src change adds a history entry in Safari, and our history.back() on
// close then walked the frame back to its empty page (the sheet reopened black on the iPhone)
const viaSrc=await p.evaluate(()=>['rgMusicSheetFrame','planotajsSheetFrame'].filter(id=>document.getElementById(id).hasAttribute('src')));
if(viaSrc.length) fails.push('frame loaded through its src attribute: '+viaSrc.join(', '));
if(!/^https:\/\/music\.rgapp\.page\/#minka=/.test(src)) fails.push('RG Music: frame src '+src.slice(0,40));
await sheet('Plānotājs',()=>p.click('#planotajsDockBtn'),()=>p.evaluate(()=>document.getElementById('planotajsSheet').classList.contains('is-open')),()=>p.tap('#planotajsSheet .mk-msheet-back'));
// the system back closes the top sheet
await p.click('#statsDocBtn'); await p.waitForTimeout(1000); await p.goBack().catch(()=>{}); await p.waitForTimeout(1200);
if(await f.evaluate(()=>document.getElementById('stats-modal').dataset.state==='open')) fails.push('back did not close Statistika');
await b.close(); console.log(fails.length?'FAIL mobile-sheets: '+fails.join('; '):'PASS mobile-sheets: 6 sheets open and close, dock clear of the calendar frame, one calendar load'); process.exit(fails.length?1:0);
