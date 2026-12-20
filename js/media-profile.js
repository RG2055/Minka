/* One authenticated account for radio and Lācītis. No PINs stored in the browser. */
(function(){
 'use strict';
 // the local test servers (this computer, or it by its home-network address from a phone or another
 // computer) forward the profile API themselves: the real API's CORS allows only the real sites
 const local=/^(127\.0\.0\.1|localhost|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.test(location.hostname);
 const API=local?'/dezura/v2':'https://lacitis-api.gamernr1elite.workers.dev/dezura/v2';
 const KEY='minka:media-session:v2';
 // Keep the persisted handover deadline independent of the selected calendar date.
 function nextDutyBoundary(now=Date.now()){
  const format=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const parts=time=>Object.fromEntries(format.formatToParts(new Date(time)).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
  const p=parts(now),wall=Date.UTC(p.year,p.month-1,p.day+(p.hour>=8?1:0),8),z=parts(wall);
  return wall-(Date.UTC(z.year,z.month-1,z.day,z.hour,z.minute,z.second)-wall);
 }
 function checkSessionDeadline(){
  if(!session)return false;
  if(Date.now()<Math.min(session.expiresAt,session.dutyEndsAt))return true;
  void logout();status('Maiņa vai sesija beigusies. Ielogojies savā profilā.');return false;
 }
 function armSessionDeadline(){
  clearTimeout(expiryTimer);if(!session)return;
  expiryTimer=setTimeout(()=>{if(checkSessionDeadline())armSessionDeadline();},Math.max(0,Math.min(session.expiresAt,session.dutyEndsAt)-Date.now()));
 }
 const pretty=s=>String(s||'').toLocaleLowerCase('lv-LV').replace(/(^|[\s-])([a-zāčēģīķļņōŗšūž])/g,(_,a,b)=>a+b.toLocaleUpperCase('lv-LV'));
 const norm=s=>String(s||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('lv-LV');
 let rosterDate='',session=null,radio={favorites:[],settings:{},lastStation:''},generation=0,busy=false,queue=[],flushing=false,expiryTimer=0,selected=null,recovering=false,guestLook=null,loaded=false,editingFavorites=false,favoriteUndo=null;
 const $=id=>document.getElementById(id);
 const hasAccount=new Map(),ACCOUNTS_KEY='minka:media-accounts:v1';
 const ACCOUNT_MARK='<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="7" fill="#f00"/><path fill="#fff" d="M5.25 10.5h1.5v3h-1.5zM8.25 7.5h1.5v9h-1.5zM11.25 4.5h1.5v15h-1.5zM14.25 7.5h1.5v9h-1.5zM17.25 10.5h1.5v3h-1.5z"/></svg>';
 const dialog=document.createElement('dialog');dialog.id='mediaProfile';dialog.autofocus=true;  // opens with no field focused or lit (the search used to light up on open)
 dialog.setAttribute('aria-labelledby','mediaProfileTitle');
 dialog.innerHTML=`<header><div class="media-identity"><span class="media-key" aria-hidden="true"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm5.65-4C11.83 7.67 9.61 6 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6c2.61 0 4.83-1.67 5.65-4H17v4h4v-4h2v-4H12.65z"/></svg></span><span id="mediaProfileAvatar" hidden></span><div><small>TAVS KONTS</small><h2 id="mediaProfileTitle">Ielogoties</h2></div></div><button type="button" data-close aria-label="Aizvērt profilu"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button></header>
 <p id="mediaDate"></p><p id="mediaStatus" role="status" aria-live="polite"></p><div id="mediaContent"></div>
 <section id="mediaRecoveryNotice" hidden><h3>Saglabā atkopšanas kodu</h3><p>Ar to varēsi nomainīt aizmirstu PIN, saglabājot favorītus. Šis kods tiek parādīts tikai vienu reizi.</p><code id="mediaRecoveryCode"></code><button type="button" id="mediaRecoveryCopy">Kopēt kodu</button><button type="button" id="mediaRecoveryDone">Esmu saglabājis</button></section>`;
 document.body.append(dialog);
 const statusEl=$('mediaStatus');   // moved between the panes and the top: kept by reference
 const trigger=document.createElement('button');trigger.type='button';trigger.id='mediaProfileButton';trigger.textContent='Ielogoties';trigger.title='Ielogoties savā kontā: radio, izskats un kartīšu izkārtojums';trigger.addEventListener('click',open);
 const exitTrigger=button('Iziet',()=>{void logout();dialog.close();trigger.focus();});exitTrigger.id='mediaLogoutButton';exitTrigger.hidden=true;
 exitTrigger.prepend(icon('exit'));exitTrigger.title='Iziet no sava profila';exitTrigger.setAttribute('aria-label','Iziet no profila');
 /* Logged-out: a segmented "Ielogoties | Reģistrēties" pill with a quiet hint
    below it in the tour popover's look (no driver.js, no overlay). Both open
    the same dialog: pick your name, then enter or create a PIN. */
 const seg=document.createElement('span');seg.id='mediaAuthSeg';seg.setAttribute('role','group');seg.setAttribute('aria-label','Tavs konts');
 const registerTrigger=document.createElement('button');registerTrigger.type='button';registerTrigger.id='mediaRegisterButton';registerTrigger.textContent='Reģistrēties';registerTrigger.title='Izveidot savu kontu';
 registerTrigger.addEventListener('click',()=>{open();status('Izvēlies savu vārdu un izveido PIN. Favorīti un izskats paliks tavi.');});
 seg.append(trigger,registerTrigger);
 $('radioSourceBar')?.prepend(seg,exitTrigger);
 /* Logged-out hint: an M3 rich tooltip next to the login pill — small, tonal,
    and quiet. It comes a moment after the radio has opened (not with it),
    leaves by itself after a few seconds, and is shown at most once a week;
    ✕ keeps it away for a month. Plain DOM, never intercepts a click outside
    itself (driver.js swallowed every click and would lock the radio). */
 let hint=null,hintDismissed=false,hintTimer=0,hintHideTimer=0;
 const TIP_SEEN='mkRadioLoginTipAt',TIP_OFF='mkRadioLoginTipOff',DAY=864e5;
 function tipAllowed(){try{const now=Date.now();if(now-(+localStorage.getItem(TIP_OFF)||0)<30*DAY)return false;return now-(+localStorage.getItem(TIP_SEEN)||0)>=7*DAY;}catch(_){return false;}}
 // Idle no longer means display:none (the window is pre-warmed in layout), and
 // radio-anim is the dock-button reveal in flight: neither counts as open.
 function radioOpen(){const win=$('radioWindow'),cls=document.body.classList;if(!win||cls.contains('radio-hidden')||cls.contains('radio-idle')||cls.contains('radio-anim'))return false;try{const cs=getComputedStyle(win);return cs.display!=='none'&&cs.visibility!=='hidden'&&seg.getClientRects().length>0;}catch(_){return false;}}
 function positionHint(){
  if(!hint)return;const b=trigger.getBoundingClientRect();if(!b.width){hint.style.visibility='hidden';return;}
  hint.style.visibility='';
  const w=hint.offsetWidth,h=hint.offsetHeight;
  const left=Math.max(8,Math.min(b.right-w,innerWidth-w-8));
  hint.style.left=left+'px';hint.style.top=Math.max(8,b.top-h-10)+'px';
  hint.style.setProperty('--tip-arrow',Math.max(14,Math.min(w-22,b.left+b.width/2-left-5))+'px');
 }
 function showLoginHint(){
  if(session||hintDismissed||hint||hintTimer||tour||!radioOpen()||!tipAllowed()||(typeof matchMedia==='function'&&matchMedia('(max-width: 520px)').matches))return;
  // A beat after the window has arrived, so it never jumps out with it.
  hintTimer=setTimeout(()=>{
   hintTimer=0;
   if(session||hintDismissed||hint||tour||!radioOpen()||!tipAllowed())return;
   try{localStorage.setItem(TIP_SEEN,String(Date.now()));}catch(_){}
   hint=document.createElement('div');hint.className='media-login-tip';hint.setAttribute('role','note');
   // The player's own colour (radio.js writes it inline on the window); <body> only has the old default.
   const acc=($('radioWindow')?.style.getPropertyValue('--radio-accent')||'').trim();if(acc)hint.style.setProperty('--radio-accent',acc);
   hint.innerHTML='<svg class="media-login-tip-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.9c0 5.6-7.5 10-7.5 10Z" fill="currentColor"/></svg><span><b>Tavs konts</b> saglabā radio, izskatu un kartīšu izkārtojumu</span>';
   const close=document.createElement('button');close.type='button';close.className='media-login-tip-x';close.setAttribute('aria-label','Aizvērt');
   close.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
   close.addEventListener('click',()=>{hintDismissed=true;try{localStorage.setItem(TIP_OFF,String(Date.now()));}catch(_){}hideLoginHint();});
   hint.append(close);document.body.append(hint);positionHint();
   requestAnimationFrame(()=>{if(hint)hint.classList.add('is-in');});
   hintHideTimer=setTimeout(()=>{hintDismissed=true;hideLoginHint();},6500);
  },1400);
 }
 function hideLoginHint(){
  clearTimeout(hintTimer);hintTimer=0;clearTimeout(hintHideTimer);hintHideTimer=0;
  if(!hint)return;const el=hint;hint=null;el.classList.remove('is-in');el.classList.add('is-out');
  setTimeout(()=>el.remove(),200);
 }
 // Runs on every <body> class change (day switches too): class flags only;
 // computed styles are read just before a tip could actually be shown.
 function syncLoginHint(){
  const cls=document.body.classList,closed=cls.contains('radio-hidden')||cls.contains('radio-idle');
  if(session||closed){hideLoginHint();if(closed)hintDismissed=false;return;}
  if(hint)positionHint();else if(!hintTimer&&!hintDismissed)showLoginHint();
 }
 if(typeof MutationObserver==='function')new MutationObserver(syncLoginHint).observe(document.body,{attributes:true,attributeFilter:['class']});
 window.addEventListener('resize',positionHint,{passive:true});
 {const win=$('radioWindow');if(win){win.addEventListener('transitionend',positionHint);if(typeof ResizeObserver==='function')new ResizeObserver(positionHint).observe(win);}}
 trigger.title='Saglabā radio, izskatu un kartīšu izkārtojumu savā kontā.';
 trigger.setAttribute('aria-description',trigger.title);
 function avatar(name){
  const el=document.createElement('span');el.className='media-worker-avatar';let emoji='';
  try{emoji=$('calIframe')?.contentWindow?.MinkaEmoji?.get(name)||'';}catch(_){}
  el.textContent=emoji||String(name||'').trim().split(/\s+/).map(n=>n[0]).slice(0,2).join('');
  if(emoji)el.classList.add('has-emoji');el.setAttribute('aria-hidden','true');return el;
 }
 function status(text,error=false){statusEl.textContent=text;statusEl.classList.toggle('is-error',error);}
 function roster(){
  let state=window.__minkaLastSelectedDayState,all=null;
  try{const cal=$('calIframe')?.contentWindow;state=cal?.__minkaGetSelectedDayState?.()||state;all=cal?.__minkaGetAllWorkers?.()||null;}catch(_){}
  // /rad: residents (left) and radiologists (right) both log in; RG keeps its own list.
  const rad=window.MINKA_APP==='rad',people=rad?[...(state?.rg||[]),...(state?.rd||[])]:(state?.rg||[]);
  // Everyone on the schedule can sign in on any day: the selected day's people first, the rest by name.
  const map=new Map();for(const w of people)if(w?.name)map.set(norm(w.name),{name:String(w.name),shift:'Dežūra'});
  const rest=(all?(rad?[...all.rg,...all.rd]:all.rg):[]).filter(name=>!map.has(norm(name))).sort((a,b)=>norm(a).localeCompare(norm(b),'lv'));
  for(const name of rest)map.set(norm(name),{name,shift:''});
  if(!map.size)for(const name of window.__lacitisTodayWorkers?.()||[])map.set(norm(name),{name,shift:'Dežūra'});
  return {date:state?.activeDateStr||state?.date||state?.dateKey||state?.day||'',workers:[...map.values()]};
 }
 // The local preview uses the deployed API, which may not yet accept new look fields.
 const localLookKey=id=>'minka:media-local-look:'+id;
 function localLookSettings(value={}){
  const out={};if(['classic','clean','pioneer','pixel','amp','dither'].includes(value.layout))out.layout=value.layout;
  if(typeof value.pioneerPixels==='boolean')out.pioneerPixels=value.pioneerPixels;
  if(['webamp','classic','mirror','wave'].includes(value.ampVis))out.ampVis=value.ampVis;
  if(['bayer','field','rowled','torus'].includes(value.ditherVis))out.ditherVis=value.ditherVis;
  if(['auto','on','off'].includes(value.vizFrame))out.vizFrame=value.vizFrame;
  if(value.vizPositions&&typeof value.vizPositions==='object'){out.vizPositions={};for(const layout of ['classic','clean','pioneer','pixel','amp','dither']){const point=value.vizPositions[layout];if(point&&Number.isFinite(point.x)&&Number.isFinite(point.y))out.vizPositions[layout]={x:Math.max(-1,Math.min(1,point.x)),y:Math.max(-1,Math.min(1,point.y))};}}
  if(/^#[\da-f]{6}$/i.test(value.metalColor||''))out.metalColor=value.metalColor;
  for(const key of ['metalLight','metalShine'])if(Number.isFinite(value[key]))out[key]=Math.max(0,Math.min(100,value[key]));
  return out;
 }
 function withLocalLook(data,owner=session){
  if(!local||!owner)return data;
  try{const saved=localLookSettings(JSON.parse(localStorage.getItem(localLookKey(owner.workerId))||'{}'));return {...data,settings:{...saved,...data.settings}};}catch(_){return data;}
 }
 function saveLocalLook(op){
  if(!local||!session)return;
  try{
   const key=localLookKey(session.workerId);
   if(op.type==='reset-look'){localStorage.removeItem(key);return;}
   if(op.type!=='settings')return;
   const saved=localLookSettings(JSON.parse(localStorage.getItem(key)||'{}'));
   localStorage.setItem(key,JSON.stringify({...saved,...localLookSettings(op.settings)}));
  }catch(_){status('Pārlūks nevar saglabāt lokālo izskatu.');}
 }
 const pendingKey=id=>'minka:media-pending:'+id;
 function persistQueue(){if(session)try{localStorage.setItem(pendingKey(session.workerId),JSON.stringify(queue));}catch(_){status('Pārlūks nevar saglabāt gaidošās izmaiņas.');}}
 async function api(path,data={},auth=session){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
  try{
   const r=await fetch(API+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,...(auth?{sessionToken:auth.sessionToken}:{})}),signal:ctrl.signal,cache:'no-store'});
   let out;try{out=await r.json();}catch(_){throw new Error('Profila serveris nav pieejams.');}
   if(!r.ok)throw Object.assign(new Error(out.error||'Neizdevās saglabāt.'),{status:r.status});
   return out;
  }finally{clearTimeout(timer);}
 }
 function emit(){
  exitTrigger.hidden=!session;trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded',String(dialog.open));
  trigger.replaceChildren();if(session)trigger.append(avatar(session.name));
  const label=document.createElement('span');label.textContent=session?'Radio '+pretty(session.name).split(' ')[0]:'Ielogoties';trigger.append(label);
  seg.classList.toggle('is-logged',!!session);registerTrigger.hidden=!!session;syncLoginHint();

  const brand=document.querySelector('#radioWindow .brand-text');if(brand){brand.textContent=session?'RADIO '+pretty(session.name).split(' ')[0].toLocaleUpperCase('lv-LV'):'RG RADIO';brand.hidden=!!session;}
  trigger.setAttribute('aria-description',session?'Tavs konts':'Saglabā radio, izskatu un kartīšu izkārtojumu savā kontā.');
  trigger.title=session?'Atvērt kontu':'Saglabā radio, izskatu un kartīšu izkārtojumu savā kontā.';
  document.dispatchEvent(new CustomEvent('media-profile-change',{detail:{session:session?{name:session.name,workerId:session.workerId}:null,radio}}));
 }
 function applyOperation(data,op){
  const n={...data,favorites:[...(data.favorites||[])],settings:{...(data.settings||{})}};
  if(op.type==='favorite-add'&&!n.favorites.includes(op.id))n.favorites.push(op.id);
  if(op.type==='favorite-remove')n.favorites=n.favorites.filter(id=>id!==op.id);
  if(op.type==='favorite-move'&&n.favorites.includes(op.id)){n.favorites=n.favorites.filter(id=>id!==op.id);const at=n.favorites.indexOf(op.before);n.favorites.splice(at<0?n.favorites.length:at,0,op.id);}
  if(op.type==='station')n.lastStation=op.id;
  if(op.type==='settings')n.settings={...n.settings,...op.settings};
  if(op.type==='reset-look')n.settings={};
  return n;
 }
 async function flush(){
  if(session&&!checkSessionDeadline())return;
  if(flushing||!session||!queue.length||!navigator.onLine)return;
  flushing=true;const gen=generation,owner=session;
  try{
   while(queue.length&&gen===generation){
    const op=queue[0];status('Saglabā…');
    const result=await api('radio/change',{operation:op},owner);
    if(gen!==generation||!checkSessionDeadline())return;
    queue.shift();persistQueue();radio=queue.reduce(applyOperation,withLocalLook(result.data,owner));emit();
   }
   if(gen===generation)status('Saglabāts');
  }catch(e){
   if(gen!==generation)return;
   if(e.status===401){await logout(false);status('Sesija beigusies. Ielogojies vēlreiz; izmaiņas gaidīs tavu profilu.');}
   else status('Gaida savienojumu. '+(e.status?e.message:'Mēģināsim vēlreiz, atverot profilu.'));
  }finally{flushing=false;if(gen!==generation&&session&&queue.length)void flush();}
 }
 function change(op){
  if(session&&!checkSessionDeadline())return false;
  if(!session){open();status('Ielogojies, lai saglabātu savā profilā.');return false;}
  if(!loaded){status('Vispirms jāielādē profils.');return false;}
  saveLocalLook(op);queue.push(op);radio=applyOperation(radio,op);persistQueue();emit();void flush();return true;
 }
 function applyLook(){
  if(!window.rgTheme)return;
  window.rgTheme.applyProfile(radio.settings);
  const imageCrops=window.rgTheme.snapshot()?.imageCrops;
  if(!radio.settings.imageCrops&&imageCrops&&Object.keys(imageCrops).length)change({type:'settings',settings:{imageCrops}});
 }
 function recoveryNotice(code){if(!code)return;$('mediaRecoveryCode').textContent=code.match(/.{1,4}/g).join('-');$('mediaRecoveryNotice').hidden=false;}
 let favoriteStartGeneration=0;
 function startProfileFavorite(){
  if(!favoriteStartGeneration||favoriteStartGeneration!==generation||!session||!loaded)return;
  if(!radio.favorites.length){favoriteStartGeneration=0;return;}
  if(window.rgStations?.startFavorite?.(radio.favorites))favoriteStartGeneration=0;
 }
 window.addEventListener('rg-stations-ready',startProfileFavorite);
 async function adopt(next,startFavorite=false){
  next={...next,dutyEndsAt:Math.min(Number(next.dutyEndsAt)||nextDutyBoundary(),nextDutyBoundary())};
  if(Date.now()>=Math.min(next.expiresAt,next.dutyEndsAt)){sessionStorage.removeItem(KEY);void api('logout',{},next).catch(()=>{});status('Maiņa vai sesija beigusies. Ielogojies savā profilā.');return;}
  // A valid session follows real duty time, not the calendar day being viewed.
  const gen=++generation;selected=null;recovering=false;loaded=false;session=next;
  if(!guestLook&&window.rgTheme)guestLook=window.rgTheme.captureGuest?.()||window.rgTheme.snapshot();
  try{sessionStorage.setItem(KEY,JSON.stringify(next));}catch(_){}
  armSessionDeadline();
  try{queue=JSON.parse(localStorage.getItem(pendingKey(next.workerId))||'[]');if(!Array.isArray(queue))queue=[];}catch(_){queue=[];}
  radio={favorites:[],settings:{},lastStation:''};emit();status('Ielādē profilu…');
  try{
   const result=await api('radio/load',{},next);if(gen!==generation||!checkSessionDeadline())return;
   radio=queue.reduce(applyOperation,withLocalLook(result.data,next));loaded=true;applyLook();emit();if(startFavorite){favoriteStartGeneration=gen;startProfileFavorite();}if(dialog.open)renderLogged();void flush();status(queue.length?'Gaida saglabāšanu':'Profils ielādēts');
  }catch(e){if(gen===generation){status(e.message);if(dialog.open)renderLogged();}}
 }
 async function logout(revoke=true){
  endTour();editingFavorites=false;favoriteUndo=null;const old=session;persistQueue();generation++;session=null;loaded=false;queue=[];radio={favorites:[],settings:{},lastStation:''};clearTimeout(expiryTimer);
  $('mediaRecoveryCode').textContent='';$('mediaRecoveryNotice').hidden=true;
  sessionStorage.removeItem(KEY);if(guestLook){if(window.rgTheme?.restoreGuest)window.rgTheme.restoreGuest(guestLook);else window.rgTheme?.applyProfile(guestLook);guestLook=null;}emit();
  if(revoke&&old)void api('logout',{},old).catch(()=>{});
  if(dialog.open)renderWorkers();
 }
 function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',fn);return b;}
 function icon(kind){
  const paths={heart:'M12 20.5s-7.5-4.6-7.5-10A4 4 0 0 1 12 8a4 4 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10Z',list:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',shirt:'m8 4 4 2 4-2 4 3-2 3-2-1v11H8V9L6 10 4 7l4-3Z',exit:'M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M10 12h10m-4-4 4 4-4 4',look:'m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',help:'M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.2-1.5 2M12 17h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',play:'m9 5 11 7-11 7V5Z',star:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z',close:'m7 7 10 10M17 7 7 17'};
  const el=document.createElement('span');el.className='media-icon';el.setAttribute('aria-hidden','true');
  el.innerHTML='<svg viewBox="0 0 24 24" fill="none"><path d="'+paths[kind]+'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';return el;
 }
 let favoriteIntent = null;
 function setHeading(name){
  dialog.classList.toggle('is-logged',!!name);dialog.classList.toggle('is-pick',!name);if(name)$('mediaContent').before(statusEl);$('mediaProfileTitle').textContent=name?pretty(name):favoriteIntent?'Saglabāt “'+favoriteIntent.title+'” favorītos':'Ielogoties';
  $('mediaDate').hidden=!!name;const pic=$('mediaProfileAvatar');pic.replaceChildren();pic.hidden=!name;if(name)pic.append(avatar(name));
 }
 function showStations(){dialog.close();$('radioSourceBroadcast')?.click();document.querySelector('#radioWindow .station-btn')?.click();}
 function renderLogged(){
  if(!session)return;setHeading(session.name);const host=$('mediaContent'),scroll=host.querySelector('.media-favorite-list')?.scrollTop||0,focusLabel=document.activeElement?.getAttribute('aria-label');host.replaceChildren();
  const actions=document.createElement('div');actions.className='media-shortcuts';
  function shortcut(kind,title,subtitle,action){const b=button('',action),copy=document.createElement('span'),strong=document.createElement('strong'),small=document.createElement('small');strong.textContent=title;small.textContent=subtitle;copy.append(strong,small);b.append(icon(kind),copy);return b;}
  actions.append(shortcut('look','Radio izskats','Fons un krāsas',()=>{dialog.close();$('radioSourceBroadcast')?.click();$('themeBtn')?.click();}),shortcut('help','Pamācība','Parādi pie pogām',()=>{dialog.close();if(!radioVisible()&&typeof window.toggleRadio==='function'){window.toggleRadio();setTimeout(()=>void startTour(),700);}else void startTour();}));host.append(actions);
  if(!loaded)host.append(button('Mēģināt ielādēt vēlreiz',()=>adopt(session)));
  const section=document.createElement('section');section.className='media-favorites';const head=document.createElement('div');head.className='media-section-head';
  const heading=document.createElement('h3');heading.textContent='Favorīti';if(radio.favorites.length){const count=document.createElement('span');count.className='media-favorite-count';count.textContent=String(radio.favorites.length);heading.append(count);}head.append(heading);
  if(radio.favorites.length){const edit=button(editingFavorites?'Gatavs':'Pārkārtot',()=>{editingFavorites=!editingFavorites;renderLogged();});edit.setAttribute('aria-pressed',String(editingFavorites));head.append(edit);}
  section.append(head);const catalog=window.rgStations?.list()||[],list=document.createElement('div');list.className='media-favorite-list';
  if(!radio.favorites.length){const p=document.createElement('p');p.className='media-empty';p.textContent='Tavas stacijas būs šeit. Pievieno tās ar zvaigznīti staciju sarakstā.';list.append(p);}
  radio.favorites.forEach((id,i)=>{
   const station=catalog.find(s=>s.key===id),title=station?.title||id.replace(/^[^:]+:/,''),line=document.createElement('div');line.className='media-favorite';
   const play=button('',()=>{if(station)window.rgStations.play(id);});play.title='Atskaņot '+title;play.setAttribute('aria-label','Atskaņot '+title);const name=document.createElement('span');name.textContent=title;play.append(icon('play'),name);line.append(play);
   if(editingFavorites){
    const up=button('↑',()=>{if(change({type:'favorite-move',id,before:radio.favorites[i-1]}))renderLogged();});up.setAttribute('aria-label','Pārvietot augstāk '+title);up.title='Augstāk';up.disabled=i===0;
    const down=button('↓',()=>{if(change({type:'favorite-move',id,before:radio.favorites[i+2]||''}))renderLogged();});down.setAttribute('aria-label','Pārvietot zemāk '+title);down.title='Zemāk';down.disabled=i===radio.favorites.length-1;
    const remove=button('',()=>{const before=radio.favorites[i+1]||'';if(change({type:'favorite-remove',id})){favoriteUndo={id,title,before};renderLogged();}});remove.append(icon('close'));remove.setAttribute('aria-label','Noņemt '+title);remove.title='Noņemt no favorītiem';line.append(up,down,remove);
   }list.append(line);
  });
  section.append(list);const add=button('Atvērt staciju sarakstu',showStations);add.className='media-stations-link';add.prepend(icon('star'));section.append(add);host.append(section);
  if(favoriteUndo){const undo=document.createElement('div');undo.className='media-undo';const copy=document.createElement('span');copy.textContent=favoriteUndo.title+' noņemta';undo.append(copy,button('Atjaunot',()=>{const item=favoriteUndo;if(change({type:'favorite-add',id:item.id})){change({type:'favorite-move',id:item.id,before:item.before});favoriteUndo=null;renderLogged();}}));host.append(undo);}
  const footer=document.createElement('div');footer.className='media-account-actions';footer.append(button('Mainīt profilu',()=>logout()));const exit=button('Iziet',()=>{void logout();dialog.close();trigger.focus();});exit.prepend(icon('exit'));footer.append(exit);host.append(footer);list.scrollTop=scroll;
  if(focusLabel)host.querySelectorAll('button[aria-label]').forEach(b=>{if(b.getAttribute('aria-label')===focusLabel)b.focus({preventScroll:true});});
 }
 // The sign-in list, the same as RG Music's: search, first names, emoji, a mark on people who already have
 // an account (those come first), everyone visible at once.
 function loadAccounts(){
  try{const saved=JSON.parse(localStorage.getItem(ACCOUNTS_KEY)||'null');if(saved&&Array.isArray(saved.names)){for(const n of saved.names)hasAccount.set(n,true);return saved.at||0;}}catch(_){}
  return 0;
 }
 async function renderWorkers(){
  setHeading(null);const gen=generation;selected=null;recovering=false;const {date,workers}=roster();rosterDate=date;$('mediaDate').textContent='';
  const host=$('mediaContent');host.replaceChildren();
  // two panes (the user's choice "B"): who you are on the left, you and your PIN on the right
  const pick=document.createElement('div');pick.className='media-pick';const side=document.createElement('div');side.className='media-side';
  side.innerHTML='<div class="media-side-empty"><span class="media-side-pic" aria-hidden="true">👤</span><strong>Izvēlies savu vārdu</strong></div>';side.append(statusEl);host.append(pick,side);
  status('Saglabā savu radio, izskatu un kartīšu izkārtojumu.');
  if(!workers.length){status('Grafiks vēl ielādējas. Pamēģini pēc brīža.');return;}
  const find=document.createElement('input');find.type='search';find.className='media-find';find.placeholder='Meklēt vārdu…';find.autocomplete='off';find.setAttribute('aria-label','Meklēt vārdu');
  const grid=document.createElement('div');grid.className='media-workers';const step=document.createElement('h3');step.className='media-step';step.textContent='1. Izvēlies savu vārdu';
  const box=document.createElement('label');box.className='media-find-box';box.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';box.append(find);
  const pager=document.createElement('div');pager.className='media-pager';pager.hidden=true;const prev=button('‹',()=>{page--;draw();}),next=button('›',()=>{page++;draw();}),where=document.createElement('span');
  prev.setAttribute('aria-label','Iepriekšējā lapa');next.setAttribute('aria-label','Nākamā lapa');pager.append(prev,where,next);pick.append(step,box,grid,pager);let page=0;
  // the first name; where two people share it, also the initial of the next name
  const firsts=new Map();for(const w of workers){const f=pretty(w.name).split(' ')[0];firsts.set(f,(firsts.get(f)||0)+1);}
  const short=name=>{const w=pretty(name).split(' ');return firsts.get(w[0])>1&&w[1]?w[0]+' '+w[1][0]+'.':w[0];};
  const draw=()=>{
   const q=norm(find.value);grid.replaceChildren();
   const list=workers.filter(w=>!q||norm(w.name).includes(q)).sort((x,y)=>(hasAccount.get(norm(y.name))===true)-(hasAccount.get(norm(x.name))===true)||norm(x.name).localeCompare(norm(y.name),'lv'));
   const fit=fitNames(grid,list.length),pages=Math.ceil(list.length/fit.per)||1;page=Math.max(0,Math.min(page,pages-1));
   grid.style.gridTemplateColumns=`repeat(${fit.cols},minmax(0,1fr))`;pager.hidden=pages<2;where.textContent=`${page+1} / ${pages}`;prev.disabled=page===0;next.disabled=page===pages-1;
   for(const worker of list.slice(page*fit.per,(page+1)*fit.per)){
    const b=button('',async()=>{
     if(busy)return;busy=true;
     $('mediaRecoveryCode').textContent='';$('mediaRecoveryNotice').hidden=true;
     try{const data=await api('pin-status',{name:worker.name},null);if(gen!==generation||session)return;selected={...worker,...data};grid.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderPin();}
     catch(e){status(e.message,true);}finally{busy=false;}
    });
    let emoji='';try{emoji=$('calIframe')?.contentWindow?.MinkaEmoji?.get(worker.name)||'';}catch(_){}
    const picture=document.createElement('span');picture.className='media-worker-avatar has-emoji';picture.textContent=emoji||'👤';
    const name=document.createElement('span');name.className='media-worker-name';name.textContent=short(worker.name);
    b.append(picture,name);b.setAttribute('aria-label',pretty(worker.name));b.setAttribute('aria-pressed',String(!!selected&&norm(selected.name)===norm(worker.name)));
    if(hasAccount.get(norm(worker.name))===true){const m=document.createElement('span');m.className='media-worker-mark';m.title='Ir konts';m.innerHTML=ACCOUNT_MARK;b.append(m);}
    grid.append(b);
   }
   positionDialog();
  };
  find.addEventListener('input',()=>{page=0;draw();});refitNames=()=>{if(grid.isConnected&&dialog.open)draw();};
  find.addEventListener('keydown',e=>{if(e.key==='Enter'&&grid.children.length===1){e.preventDefault();grid.firstChild.click();}});
  const fresh=Date.now()-loadAccounts()<600000;draw();
  if(fresh)return;
  // who has an account: asked from the profile server, kept on this device so the next opening shows it at once
  const answers=await Promise.all(workers.map(w=>api('pin-status',{name:w.name},null).then(d=>!!d.hasPin,()=>null)));
  if(answers.every(x=>x===null))return;
  workers.forEach((w,i)=>{if(answers[i]!==null)hasAccount.set(norm(w.name),answers[i]);});
  try{localStorage.setItem(ACCOUNTS_KEY,JSON.stringify({at:Date.now(),names:[...hasAccount].filter(([,v])=>v===true).map(([k])=>k)}));}catch(_){}
  if(gen===generation&&!session&&grid.isConnected)draw();
 }
 // Every name on screen at once: as many columns as the height needs (at least 4 where they fit),
 // pages only when even the widest grid cannot hold them all. Sizes match the CSS (48 px rows, 7 px gaps).
 let refitNames=null;window.addEventListener('resize',()=>refitNames?.(),{passive:true});
 function fitNames(grid,n){
  const GAP=7,ROW=48,MIN_W=136,PAGER=40+12,d=dialog.getBoundingClientRect(),top=grid.getBoundingClientRect().top-d.top;
  const pad=parseFloat(getComputedStyle(dialog).paddingBottom)||16,avail=Math.min(innerHeight*.94,innerHeight-24)-top-pad;
  const maxCols=Math.max(1,Math.floor(((grid.clientWidth||640)+GAP)/(MIN_W+GAP))),rows=Math.max(1,Math.floor((avail+GAP)/(ROW+GAP)));
  const cols=Math.max(Math.min(4,maxCols),Math.ceil(n/rows));
  if(cols<=maxCols)return {cols,per:Math.max(n,1)};
  return {cols:maxCols,per:maxCols*Math.max(1,Math.floor((avail-PAGER+GAP)/(ROW+GAP)))};
 }
 function renderPin(){
  const side=$('mediaContent').querySelector('.media-side'),host=side||$('mediaContent');host.replaceChildren();
  const h=document.createElement('h3');h.className='media-person-heading';const pic=document.createElement('span');pic.className='media-side-pic';pic.setAttribute('aria-hidden','true');
  let emoji='';try{emoji=$('calIframe')?.contentWindow?.MinkaEmoji?.get(selected.name)||'';}catch(_){}
  if(emoji)pic.textContent=emoji;else pic.append(avatar(selected.name));const who=document.createElement('span');who.textContent=pretty(selected.name);
  h.append(pic,document.createTextNode(recovering?'2. Atjauno PIN':selected.hasPin?'2. Ievadi PIN':'2. Izveido PIN'),who);host.append(h);
  const form=document.createElement('form');form.className='media-pin';host.append(form);
  // A PIN is not the site password: a type=password field makes Chrome fill
  // the saved calendar password into it (autocomplete=off is ignored there).
  // Where dots can be drawn on a text field, the PIN is a masked text field
  // that password managers leave alone; elsewhere it stays a password field.
  const maskedText=!!(window.CSS&&CSS.supports&&CSS.supports('-webkit-text-security','disc'));
  const makeField=(label,type,id,max)=>{const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.id=id;input.name=id;input.required=true;input.maxLength=max;input.autocomplete='one-time-code';input.spellcheck=false;input.setAttribute('autocapitalize','off');
   if(type==='password'){input.type=maskedText?'text':'password';if(maskedText)input.style.setProperty('-webkit-text-security','disc');else input.autocomplete='off';input.inputMode='numeric';input.pattern=recovering||!selected.hasPin?'[0-9]{6}':'[0-9]{4,8}';}else input.type=type;
   if(type==='password'){const f=document.createElement('span');f.className='media-pin-field';const eye=document.createElement('button');eye.type='button';eye.className='media-eye';eye.setAttribute('aria-label','Rādīt PIN');eye.setAttribute('aria-pressed','false');
    eye.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>';
    eye.addEventListener('click',()=>{const show=eye.getAttribute('aria-pressed')!=='true';eye.setAttribute('aria-pressed',String(show));eye.setAttribute('aria-label',show?'Slēpt PIN':'Rādīt PIN');if(maskedText)input.style.setProperty('-webkit-text-security',show?'none':'disc');else input.type=show?'text':'password';input.focus();});
    f.append(input,eye);l.append(f);}else l.append(input);
   form.append(l);return input;};
  if(recovering)makeField('Atkopšanas kods','text','mediaRecoveryInput',40);
  const pin=makeField(recovering||!selected.hasPin?'Jauns PIN, 6 cipari':'Tavs PIN','password','mediaPin',recovering||!selected.hasPin?6:8);
  if(recovering||!selected.hasPin)makeField('Atkārto PIN','password','mediaConfirm',6);
  const submit=document.createElement('button');submit.type='submit';submit.textContent=recovering?'Atjaunot PIN':selected.hasPin?(favoriteIntent?'Ielogoties un saglabāt':'Ielogoties'):(favoriteIntent?'Izveidot profilu un saglabāt':'Izveidot profilu');submit.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>');form.append(submit);
  if(!side){const back=button('Atpakaļ',()=>renderWorkers());back.className='media-back';form.append(back);}
  host.append(statusEl);
  if(!recovering&&selected.hasPin)form.append(Object.assign(button('Aizmirsi PIN?',()=>{recovering=true;renderPin();status('Ievadi saglabāto atkopšanas kodu. Ja tas pazudis, sazinies ar administratoru.');}),{className:'media-link'}));
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(busy)return;const worker=selected,gen=generation;busy=true;submit.disabled=true;
   const data={name:worker.name,pin:pin.value,confirm:$('mediaConfirm')?.value,createPin:!worker.hasPin,recoveryCode:$('mediaRecoveryInput')?.value};
   if((recovering||!worker.hasPin)&&data.pin!==data.confirm){status('PIN atkārtojums nesakrīt.',true);busy=false;submit.disabled=false;return;}
   try{
    const intent = favoriteIntent;
    status('Pārbauda…');const result=await api(recovering?'recover':'login',data,null);if(gen!==generation)return;
    if(recovering){recovering=false;selected.hasPin=true;renderPin();status('PIN atjaunots. Tagad ielogojies ar jauno PIN.');recoveryNotice(result.recoveryCode);}
    else {
     await adopt(result.session,!intent);
     if (intent && intent === favoriteIntent && dialog.open && loaded && session?.sessionToken === result.session.sessionToken) {
      if (!radio.favorites?.includes(intent.id)) change({type:'favorite-add',id:intent.id});
      favoriteIntent = null;
     }
     recoveryNotice(result.recoveryCode);
     if (!result.recoveryCode && session && (!intent || loaded)) { dialog.close(); if (!intent) startTour(); }
    }
   }catch(e){if(gen===generation)status(e.message,true);}finally{busy=false;submit.disabled=false;pin.value='';const c=$('mediaConfirm');if(c)c.value='';}
  });status(recovering?'Atjaunošana nemaina tavas dziesmas un favorītus.':'');pin.focus();
 }
 // Load local UI helpers only when needed. Positioning observers run only while open.
 const assets=new Map();
 function loadAsset(src,css=false){
  if(assets.has(src))return assets.get(src);
  const task=new Promise((resolve,reject)=>{const el=document.createElement(css?'link':'script');if(css){el.rel='stylesheet';el.href=src;}else{el.src=src;el.async=true;}
   el.onload=resolve;el.onerror=()=>{assets.delete(src);el.remove();reject(new Error('Neizdevās ielādēt pamācību. Mēģini vēlreiz.'));};document.head.append(el);
  });assets.set(src,task);return task;
 }
 let tour=null,tourGeneration=0,tourObserver=null;
 function endTour(){tourGeneration++;tourObserver?.disconnect();tourObserver=null;const old=tour;tour=null;old?.destroy();}
 function radioVisible(){return !document.hidden&&!document.body.classList.contains('radio-hidden')&&!document.body.classList.contains('radio-idle');}
 async function startTour(){
  if(!session)return;endTour();hideLoginHint();$('radioSourceBroadcast')?.click();const gen=tourGeneration;
  try{
   await Promise.all([loadAsset('vendor/driver/1.8.0/driver.js.iife.js'),loadAsset('vendor/driver/1.8.0/driver.css',true)]);
   if(gen!==tourGeneration||!session||!radioVisible())return;
   const steps=[
    {element:'#themeBtn',popover:{title:'Tavs radio izskats',description:'Izvēlies fonu un krāsas. Poga Kā mana kartīte pārņem tavas kartītes izskatu.',side:'top',align:'start'}},
    {element:'#radioWindow .station-btn',popover:{title:'Tavas iecienītās stacijas',description:'Atver staciju sarakstu un nospied zvaigznīti. Stacija paliks tavos Favorītos.',side:'top',align:'end'}},
    {element:'#mediaProfileButton',popover:{title:'Tavs profils',description:'Šeit ir tavi favorīti un izskats. Ar Pārkārtot vari mainīt staciju secību.',side:'top',align:'end'}},
    {element:'#mediaLogoutButton',popover:{title:'Pirms dodies prom',description:'Kad beidz klausīties, neaizmirsti iziet no sava profila. Tavi favorīti un radio izskats paliks saglabāti.',side:'top',align:'end'}}
   ].filter(step=>document.querySelector(step.element)?.getClientRects().length);
   if(!steps.length)return;
   const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches&&(navigator.hardwareConcurrency||8)>4;
   tour=window.driver.js.driver({steps,animate,duration:180,smoothScroll:false,allowClose:true,disableActiveInteraction:true,overlayOpacity:.42,stagePadding:5,stageRadius:12,popoverClass:'media-radio-tour',showProgress:true,progressText:'{{current}} no {{total}}',nextBtnText:'Tālāk',prevBtnText:'Atpakaļ',doneBtnText:'Gatavs',onPopoverRender:popover=>{popover.closeButton.setAttribute('aria-label','Aizvērt pamācību');},onDestroyed:()=>{tour=null;tourObserver?.disconnect();tourObserver=null;}});
   tourObserver=new MutationObserver(()=>{if(!radioVisible())endTour();});tourObserver.observe(document.body,{attributes:true,attributeFilter:['class']});tourObserver.observe($('radioWindow'),{attributes:true,attributeFilter:['class']});tour.drive();
  }catch(e){if(gen===tourGeneration&&session){open();status(e.message);}}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)endTour();});
 let fallbackObserver=null;
 // always in the middle of the window (from the radio, the header or the layout editor)
 function positionDialog(){
  if(!dialog.open)return;
  // layout size, not getBoundingClientRect: the opening scale (.97) made the measured box smaller and the dialog sat off centre
  dialog.style.left=Math.max(12,Math.round((innerWidth-dialog.offsetWidth)/2))+'px';dialog.style.top=Math.max(12,Math.round((innerHeight-dialog.offsetHeight)/2))+'px';
 }
 function open(opts){checkSessionDeadline();favoriteIntent = !session && opts?.favorite || null;endTour();if(session){renderLogged();void flush();}else void renderWorkers();if(!dialog.open){dialog.showModal();trigger.setAttribute('aria-expanded','true');fallbackObserver=new ResizeObserver(positionDialog);fallbackObserver.observe(dialog);refitNames?.();positionDialog();}}
 window.addEventListener('resize',positionDialog,{passive:true});
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 dialog.addEventListener('close',()=>{favoriteIntent=null;fallbackObserver?.disconnect();fallbackObserver=null;trigger.setAttribute('aria-expanded','false');const p=$('mediaPin');if(p)p.value='';const c=$('mediaConfirm');if(c)c.value='';});
 $('mediaRecoveryCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('mediaRecoveryCode').textContent);status('Atkopšanas kods nokopēts.');}catch(_){status('Iezīmē un nokopē redzamo kodu.');}};
 $('mediaRecoveryDone').onclick=()=>{$('mediaRecoveryCode').textContent='';$('mediaRecoveryNotice').hidden=true;if(session){dialog.close();startTour();}};
 const resumeSession=()=>{if(checkSessionDeadline()){armSessionDeadline();void flush();}};
 window.addEventListener('online',resumeSession);
 window.addEventListener('focus',resumeSession);
 window.addEventListener('pageshow',resumeSession);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeSession();});
 document.addEventListener('pointerdown',checkSessionDeadline,true);
 document.addEventListener('keydown',checkSessionDeadline,true);
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==$('calIframe')?.contentWindow)return;
  if(e.data?.type==='minka-personal-emoji-updated'){emit();return;}
  if(e.data?.type!=='minka-calendar-selected-day-state')return;
  window.__minkaLastSelectedDayState=e.data.payload;
  if(session&&!checkSessionDeadline())return;
  const r=roster();
  // another day no longer interrupts a PIN entry: the list has everyone, only its order follows the day
  const selectionChanged=selected&&!r.workers.some(w=>norm(w.name)===norm(selected.name));
  if(selectionChanged&&!session){generation++;busy=false;selected=null;}rosterDate=r.date;
  if(!session&&dialog.open&&!busy&&!selected)void renderWorkers();
 });
 // signIn: the card window's PIN prompt (kalendars card-lock.js) signs in without starting the radio.
 window.__mkUnifiedMedia={open,logout,change,signIn:next=>adopt(next),getSession:()=>session,isLoaded:()=>loaded,getRadio:()=>radio,api,roster,refresh:()=>session&&adopt(session)};
 window.addEventListener('rg-theme-ready',()=>{if(session&&loaded){if(!guestLook)guestLook=window.rgTheme.captureGuest?.()||window.rgTheme.snapshot();applyLook();}});
 let saved;try{saved=JSON.parse(sessionStorage.getItem(KEY)||'null');}catch(_){}
 if(saved?.sessionToken&&Math.min(saved.expiresAt,saved.dutyEndsAt||Infinity)>Date.now()){
  const gen=generation;void api('session',{},saved).then(r=>{if(gen===generation&&!session)return adopt({...saved,...r.session},true);}).catch(()=>{if(gen===generation)sessionStorage.removeItem(KEY);});
 }else if(saved?.sessionToken){sessionStorage.removeItem(KEY);void api('logout',{},saved).catch(()=>{});}
})();
