// Single-View 3D Candy Club × Konfektes 2 HUD, Economy, Name Picker & Separate Leaderboard UI.
// Warm cream & caramel frosted glass styling matching the user's target design (zero POV clutter!).

import { BADGES, loadBadges, badgeCount } from '../integration/persistence.js';

const SAVE_KEY = 'rg_candy_club_v1';

// Compatibility for saved rewards. No drinks menu in the workshop.
const DRINKS=[
  {id:'espresso',cost:0,sips:3,boost:1.25},
  {id:'latte',cost:12,sips:4,boost:1.2},
  {id:'cinnamon',cost:15,sips:0,xp:20},
  {id:'monster',cost:25,sips:4,boost:1.35}
];
export const TREATS = [
  { id: 'dryFood',    name: 'Sausā barība',    desc: '+25% sāta kaķim',  cost: 12 },
  { id: 'gummyFish',  name: 'Želejas zivtiņa', desc: '+60% sāta + bonuss', cost: 24 },
  { id: 'goldenFish', name: 'Zelta zivtiņa',   desc: '100% sāta + dāvana', cost: 55 }
];

export class ClubState {
  constructor(owner='') {
    this.key=SAVE_KEY+'|'+(owner||'Viesis');
    this.stars={};
    // Keep an untouched legacy backup. Claim it once, never for a second player.
    try{
      const old=localStorage.getItem(SAVE_KEY);
      const claim=SAVE_KEY+'|migration-owner';
      if(old && !localStorage.getItem(claim)){
        if(!localStorage.getItem(this.key))localStorage.setItem(this.key,old);
        localStorage.setItem(claim,owner||'Viesis');
      }
    }catch{}
    this.stars={};
    this.repaired=0;
    this.recipes=0;
    this.coins = 70;
    this.xp = 0;
    this.level = 1;
    this.drinksDone = 0;
    this.heldDrink=this.activeBoost=null;
    this.catSatiety = 62;
    this.strawberries = 0;
    this.strawberryGoal = 30;
    this.portalSent = 0;
    this.bossWave = 1;
    this.bossHits = 0;
    this.fishFed = 0;
    this.valvePressure = 0;
    this.aquariumStarFishUnlocked = false;
    this.inv = { dryFood: 1, gummyFish: 2, goldenFish: 0 };
    this.reloadFromStorage();
  }

  reloadFromStorage() {
    try {
      const s = JSON.parse(localStorage.getItem(this.key) || '{}');
      if (typeof s.coins === 'number') this.coins = s.coins;
      if (typeof s.xp === 'number') this.xp = s.xp;
      if (typeof s.level === 'number') this.level = s.level;
      if (typeof s.drinksDone === 'number') this.drinksDone = s.drinksDone;
      if (typeof s.catSatiety === 'number') this.catSatiety = s.catSatiety;
      if (typeof s.strawberries === 'number') this.strawberries = s.strawberries;
      if (typeof s.portalSent === 'number') this.portalSent = s.portalSent;
      this.stars=s.stars||{};
      this.recipes=(s.recipes|0)&7;
      this.repaired=Math.max(s.repaired|0,(s.bossWave|0)-1,0);
      this.resume=s.resume;
      this.earned=s.earned||0;
      this.quest=s.quest;
      this.legacy=s.legacy??(!s.version && (s.movesLeft!=null || s.fishFed>0 || s.bossHits>0));
      this.tray=s.tray;
      this.chain=s.chain;
      this.sketchLevel = Number(s.sketchLevel)||0;
      this.movesLeft = Number.isInteger(s.movesLeft) && s.movesLeft>=0 ? s.movesLeft : undefined;
      this.dawnPalette = s.dawnPalette===1 ? 1 : 0;
      if (typeof s.bossWave === 'number') this.bossWave = Math.max(1, s.bossWave);
      if (typeof s.bossHits === 'number') this.bossHits = Math.max(0, s.bossHits);
      if (typeof s.fishFed === 'number') this.fishFed = Math.max(0, s.fishFed);
      if (typeof s.valvePressure === 'number') this.valvePressure = Math.max(0, Math.min(100, s.valvePressure));
      if (typeof s.aquariumStarFishUnlocked === 'boolean') this.aquariumStarFishUnlocked = s.aquariumStarFishUnlocked;
      if (s.inv) Object.assign(this.inv, s.inv);
    } catch {}
  }

  save() {
    try {
      localStorage.setItem(this.key, JSON.stringify({
        version:2,repaired:this.repaired,recipes:this.recipes,legacy:this.legacy,stars:this.stars,quest:this.quest,resume:this.resume,earned:this.earned,
        coins: this.coins, xp: this.xp, level: this.level, drinksDone: this.drinksDone,
        catSatiety: this.catSatiety, strawberries: this.strawberries, portalSent: this.portalSent,
        tray:this.tray,chain:this.chain,sketchLevel:this.sketchLevel,movesLeft:this.movesLeft, dawnPalette:this.dawnPalette,
        bossWave: this.bossWave, bossHits: this.bossHits, fishFed: this.fishFed,
        valvePressure: this.valvePressure, aquariumStarFishUnlocked: this.aquariumStarFishUnlocked,
        inv: this.inv
      }));
    } catch {}
  }

  addReward(coins = 0, xp = 0) {
    this.coins += coins;
    this.xp += xp;
    while (this.xp >= this.level * 120) {
      this.xp -= this.level * 120;
      this.level++;
    }
    this.save();
  }

  buyTreat(id) {
    const t = TREATS.find((x) => x.id === id);
    if (!t || this.coins < t.cost) return null;
    this.coins -= t.cost;
    this.inv[id] = (this.inv[id] || 0) + 1;
    this.save();
    return t;
  }

  takeDrink(id) {
    const d = DRINKS.find((x) => x.id === id);
    if (!d || this.coins < d.cost) return null;
    this.coins -= d.cost;
    if (d.sips > 0) {
      this.heldDrink = { ...d, sipsLeft: d.sips };
      this.activeBoost = { mult: d.boost || 1, until: performance.now() + 90000 };
    } else if (d.xp) {
      this.addReward(0, d.xp);
      return d;
    }
    this.save();
    return d;
  }

  sip() {
    if (!this.heldDrink) return null;
    this.heldDrink.sipsLeft--;
    const finished = this.heldDrink.sipsLeft <= 0;
    if (finished) {
      this.drinksDone++;
      this.heldDrink = null;
      this.addReward(8, 15);
    }
    return { finished, sipsLeft: this.heldDrink ? this.heldDrink.sipsLeft : 0 };
  }

  get speedBoost() {
    return (this.activeBoost && performance.now() < this.activeBoost.until) ? this.activeBoost.mult : 1;
  }
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function fmtNum(n) {
  return String(Math.max(0, Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function createGalleryShell(embedded) {
  const root = document.createElement('div');
  root.className = 'mx-cp-root is-minimal is-diorama' + (embedded ? ' is-embedded' : '');
  root.innerHTML = `
    <div class="mx-cp-frame">
      <div class="mx-cp-main">
        <aside class="mx-cp-rail">
          <button type="button" class="mx-cp-fps-btn" data-act="fpscap" title="Mainīt FPS limitu (60/30)" hidden><strong data-fps-val>60 FPS</strong><span data-fps-cap>60 FPS</span></button>
          <button type="button" class="mx-cp-tool" data-act="draw" title="Mākslas studija"><svg viewBox="0 0 24 24"><path fill="#ff7a45" stroke="#6b2e0c" stroke-width="1.3" d="M16.6 3.6l3.8 3.8-10.2 10.2-4.6.9.9-4.6z"/><path fill="#ffd95c" stroke="#6b2e0c" stroke-width="1.2" d="M14.3 5.9l3.8 3.8-7.9 7.9-3.8-3.8z"/><path fill="#3cb4ff" d="M5.6 18.4l2.7-.5-2.2-2.2z"/></svg><span>ZĪMĒT</span></button>
          <button type="button" class="mx-cp-tool" data-act="shop" title="Kaķu veikals"><svg viewBox="0 0 24 24"><path fill="#fff3db" stroke="#7d3b14" stroke-width="1.3" d="M4 10h16v10H4z"/><path fill="#ff5470" stroke="#7d3b14" stroke-width="1.3" d="M3 10l2-5h14l2 5a2.5 2.5 0 0 1-4.5 1.2A2.5 2.5 0 0 1 12 11.2 2.5 2.5 0 0 1 7.5 11.2 2.5 2.5 0 0 1 3 10z"/><rect x="9" y="13" width="6" height="7" rx="1" fill="#f7b955" stroke="#7d3b14" stroke-width="1.2"/></svg><span>VEIKALS</span></button>
          <button type="button" class="mx-cp-tool" data-act="works" title="Kolēģu darbi"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.8" fill="#8ee3a1" stroke="#6d3814" stroke-width="1.3"/><rect x="13" y="3" width="8" height="8" rx="1.8" fill="#ffd966" stroke="#6d3814" stroke-width="1.3"/><rect x="3" y="13" width="8" height="8" rx="1.8" fill="#ff9eb5" stroke="#6d3814" stroke-width="1.3"/><rect x="13" y="13" width="8" height="8" rx="1.8" fill="#8ad4ff" stroke="#6d3814" stroke-width="1.3"/></svg><span>DARBI</span></button>
          <button type="button" class="mx-cp-tool is-on" data-act="arcade" title="Rādīt vai paslēpt laukumu"><svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="5" fill="#fff4d6" stroke="#7a3410" stroke-width="1.4"/><path stroke="#e85d26" stroke-width="2.1" stroke-linecap="round" d="M7.5 12h4m-2-2v4"/><circle cx="15.5" cy="10.8" r="1.4" fill="#ff4d7d"/><circle cx="17.8" cy="13.2" r="1.4" fill="#2aa8ff"/></svg><span>SPĒLE</span></button>
          <button type="button" class="mx-cp-tool" data-act="rating" title="Karameļu darbnīcas Reitings"><svg viewBox="0 0 24 24"><path fill="#ffd54a" stroke="#7d3e0c" stroke-width="1.3" d="M7 4h10v6a5 5 0 0 1-10 0V4z"/><path fill="none" stroke="#c97a16" stroke-width="1.6" d="M7 6H4.5v2.2A2.8 2.8 0 0 0 7.3 11M17 6h2.5v2.2a2.8 2.8 0 0 1-2.8 2.8"/><path fill="#f2a922" stroke="#7d3e0c" stroke-width="1.2" d="M10 15h4v3h3v2H7v-2h3z"/></svg><span>REITINGS</span></button>
          <button type="button" class="mx-cp-tool" data-act="night" title="Nakts režīms (N)"><svg viewBox="0 0 24 24"><path fill="#ffd859" stroke="#7d4410" stroke-width="1.3" d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.5 6.5 0 0 0 9.7 9.7z"/><circle cx="17" cy="6.5" r="1.2" fill="#ff9f43"/><circle cx="19.5" cy="9.5" r="0.9" fill="#ffe680"/></svg><span>NAKTS</span></button>
          <button type="button" class="mx-cp-tool" data-sfx-mute aria-label="Izslēgt spēles skaņas">
            <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path fill="#fff" d="M3 9h4l5-5v16l-5-5H3z"/><path class="waves" d="M16 8q4 4 0 8m3-11q7 7 0 14"/><path class="silent" d="m16 9 6 6m0-6-6 6"/></svg>
            <span>SKAŅA</span>
          </button>
          <button type="button" class="mx-cp-tool" data-act="badges" title="Medaļas"><svg viewBox="0 0 24 24"><path fill="#ff5470" d="M8 14l-2 7 4-2 2 2 2-2 4 2-2-7z"/><circle cx="12" cy="10" r="6.5" fill="#ffd84d" stroke="#7d3e0c" stroke-width="1.3"/><path fill="#fff8d6" d="M12 5.8l1.3 2.7 3 .4-2.1 2.1.5 3-2.7-1.4-2.7 1.4.5-3-2.1-2.1 3-.4z"/></svg><span>MEDAĻAS</span><i class="mx-cp-badge-pill" data-badge-pill>0/10</i></button>
        </aside>

        <section class="mx-cp-stage">
          <div class="mx-cp-viewport"></div>

          <!-- Top-center clean dark-walnut & brass Club Rank pill (distinct from Mission #!) -->
          <div class="mx-cc-top-stack">
            <div class="mx-cp-prog-pill mx-cp-cream-pill mx-cc-winged-pill" data-top-pill>Karameļu darbnīca</div>
          </div>

          <!-- Standalone window buttons -->
          <div class="mx-cp-win-btns">
            <button type="button" class="mx-cp-wbtn" data-win="min" title="Mazs logs">−</button>
            <button type="button" class="mx-cp-wbtn" data-win="max" title="Pilns ekrāns">□</button>
            <button type="button" class="mx-cp-wbtn is-close" data-win="close" title="Aizvērt (Esc)">×</button>
          </div>

          <!-- On-demand Parchment Leaderboard Drawer (hidden by default to give the 3D room clean space!) -->
          <aside class="mx-cc-lb-card" data-lb-card hidden>
            <div class="mx-cc-lb-head">
              <span>🏆 Reitings</span>
              <button type="button" class="mx-cc-lb-player" data-act="player" title="Mainīt spēlētāja vārdu"><span data-player-name>Spēlētājs</span></button>
            </div>
            <ol class="mx-cc-lb-list" data-lb-list></ol>
            <div class="mx-cc-lb-foot">
              <button type="button" class="mx-cc-lb-more" data-act="rating-modal">Pilns tops</button>
              <button type="button" class="mx-cc-lb-close" data-act="rating-close" title="Paslēpt">×</button>
            </div>
          </aside>

          <!-- Physical In-Room Dark-Walnut & Brushed-Brass Konfektes Console + Connected Chute -->
          <div class="mx-cc-board-dock" data-board-dock>
            <div class="mx-cc-board-head">
              <div class="mx-moves"><b data-moves></b><span data-moves-unit>Gājieni</span></div><div class="mx-cc-bh-meta">
                <strong class="mx-cc-title" data-board-player>1. līmenis</strong>
                <span class="mx-cc-score-sub" data-board-score>0 p.</span>
              </div>
              <div class="mx-cc-combo-bar" title="Kombo x2 super-bumbas skala">
                <i class="mx-cc-combo-fill" data-combo-fill style="width:0%"></i>
                <em data-combo-lbl>KOMBO</em>
              </div>
              <button type="button" class="mx-cc-board-min" data-act="arcade" title="Paslēpt pulti (skatīt visu telpu)">−</button>
            </div>
            <div class="mx-cc-board-glass">
              <i class="mx-cc-filigree is-tl" aria-hidden="true"></i>
              <i class="mx-cc-filigree is-tr" aria-hidden="true"></i>
              <i class="mx-cc-filigree is-bl" aria-hidden="true"></i>
              <i class="mx-cc-filigree is-br" aria-hidden="true"></i>
              <canvas class="mx-cc-board-cv" data-board-cv width="420" height="420"></canvas>
            </div>
            <!-- Physical Riveted Brass & Blown-Glass Chute Collar bolted seamlessly to the bottom of the Console -->
            <div class="mx-cc-funnel" data-funnel aria-hidden="true">
              <svg class="mx-cc-funnel-back" viewBox="0 0 180 86" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="mxFnBrass" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stop-color="#6b4a20"/>
                    <stop offset="28%" stop-color="#cfa054"/>
                    <stop offset="56%" stop-color="#e7c37c"/>
                    <stop offset="84%" stop-color="#9e7130"/>
                    <stop offset="100%" stop-color="#583b18"/>
                  </linearGradient>
                  <linearGradient id="mxFnGlass" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stop-color="#87c4e8" stop-opacity="0.72"/>
                    <stop offset="24%" stop-color="#ffffff" stop-opacity="0.46"/>
                    <stop offset="58%" stop-color="#dcf2ff" stop-opacity="0.22"/>
                    <stop offset="84%" stop-color="#a2d6f4" stop-opacity="0.45"/>
                    <stop offset="100%" stop-color="#5da3ce" stop-opacity="0.74"/>
                  </linearGradient>
                </defs>
                <rect x="8" y="0" width="164" height="14" rx="5" fill="url(#mxFnBrass)" stroke="#3e240d" stroke-width="2"/>
                <circle cx="24" cy="7" r="2.6" fill="#f9e3ac"/><circle cx="90" cy="7" r="2.6" fill="#f9e3ac"/><circle cx="156" cy="7" r="2.6" fill="#f9e3ac"/>
                <path d="M18,14 C24,24 54,54 64,68 L64,78 C64,82 116,82 116,78 L116,68 C126,54 156,24 162,14 Z" fill="url(#mxFnGlass)" stroke="rgba(232,248,255,0.92)" stroke-width="2.2"/>
              </svg>
              <svg class="mx-cc-funnel-front" viewBox="0 0 180 86" preserveAspectRatio="none">
                <path d="M32,18 C46,38 60,56 67,71" fill="none" stroke="rgba(255,255,255,0.82)" stroke-width="5.5" stroke-linecap="round"/>
                <path d="M148,18 C136,38 122,56 114,71" fill="none" stroke="rgba(255,255,255,0.44)" stroke-width="3.2" stroke-linecap="round"/>
                <rect data-outlet x="61" y="72" width="58" height="10" rx="4" fill="url(#mxFnBrass)" stroke="#3e240d" stroke-width="1.8"/>
              </svg>
            </div>
          </div>

          <!-- Full-stage Falling Candy Streak Overlay (drops from matched cell -> through Glass Funnel -> onto ONE 3D conveyor belt!) -->
          <div class="mx-cc-drop-layer" data-drop-layer aria-hidden="true"></div>

          <!-- Hover tooltip for clickable 3D background characters & props -->
          <div class="mx-cc-hover-tip" data-hover-tip hidden></div>

          <!-- Live 3D-anchored floating character speech/reaction cards (Devil, Orange Cat, Hamster Barista!) -->
          <div class="mx-cc-bubble" data-bubble="red_devil" hidden></div>
          <div class="mx-cc-bubble" data-bubble="orange_cat" hidden></div>
          <div class="mx-cc-bubble is-cafe" data-bubble="hamster" hidden></div>

          <div class="mx-cc-bottom-bar">
            <button type="button" class="mx-cc-chip is-cat" data-act="feed-cat" title="Pabarot Oranžo Kaķi"><svg class="mx-cc-chip-ico" viewBox="0 0 24 24"><path fill="#ff9e3d" stroke="#7a3208" stroke-width="1.4" d="M4 9L6 3l4.5 3.2h3L18 3l2 6c1 2.2 1 6.5-1.5 9C16.5 20 14.5 20.5 12 20.5S7.5 20 5.5 18C3 15.5 3 11.2 4 9z"/><circle cx="9.2" cy="12.5" r="1.4" fill="#3b1606"/><circle cx="14.8" cy="12.5" r="1.4" fill="#3b1606"/><path fill="#ff5470" d="M11 14.5h2l-1 1.4z"/></svg><strong data-cat-sat>62%</strong><span>Kaķis</span></button>
          </div>

          <div class="mx-cp-toast" hidden></div>
          <div class="mx-cp-compat" hidden><h3>WebGL2 nav pieejams</h3><p>Ieslēdz aparatūras paātrinājumu pārlūkā.</p></div>
        </section>
      </div>
      <div class="mx-cp-modal-scrim" hidden><div class="mx-cp-modal mx-cp-candy-modal"></div></div>
    </div>`;
  return root;
}

const animals=['🐿️','🦦','🦊','🐼','🦋','🐰','🐙','🐨','🐳','🐥','🦁','🐸','🦄','🐯','🐬','🐞'];
const identity=n=>n.trim().replace(/\s+/g,' ').toLocaleUpperCase('lv');
function avatar(name){
  const key=identity(name);
  let hash=0;
  for(const c of key)hash=(Math.imul(hash,31)+c.codePointAt(0))>>>0;
  let symbol='';
  try {
    symbol=window.MinkaEmoji?.get(name)||window.MinkaEmoji?.get(key)||'';
    if(!symbol)symbol=document.querySelector(`:is(#radiographers-duty,#radiologists-duty) .mk-side-card[data-worker="${CSS.escape(name)}"] .mk-emoji-side`)?.textContent.trim()||'';
    const lib=window.MinkaEmoji3D,id=symbol && lib?.decode?.(symbol);
    if(id)return `<img draggable="false" alt="" src="${esc(new URL(lib.url(id,128),location.href).href)}">`;
  }catch{}
  return esc(String(symbol).replace(/\uDB40[\uDC00-\uDC7F]/g,'')||animals[hash%animals.length]);
}
export function renderNamePickerModalHtml(duty,currentName,mandatory){
  let staff=[],active=[];
  try{
    const list=window.__minkaGetAllWorkers?.()||{};
    staff=[...(list.rg||[]),...(list.rd||[])];
    active=window.__minkaCurrentShiftNames?.();
    if(!Array.isArray(active)){
      const day=window.__minkaGetSelectedDayState?.();
      active=day?.isToday?[...day.rg,...day.rd].filter(w=>w.active&&!w.done).map(w=>w.name):[];
    }
  }catch{active=[];}
  const seen=new Set(['VIESIS']);
  const unique=n=>{
    if(typeof n!=='string'||!n.trim()||seen.has(identity(n)))return false;
    seen.add(identity(n));return true;
  };
  const names=active.filter(unique);
  const others=[...staff,...duty].filter(unique).sort((a,b)=>a.localeCompare(b,'lv'));
  const last=currentName && identity(currentName)!=='VIESIS'?currentName:'';
  const display=n=>n.toLocaleLowerCase('lv').replace(/(^|[\s-])(\S)/gu,(_,a,b)=>a+b.toLocaleUpperCase('lv'));
  const row=(n,i,full=false)=>{
    const first=display(n).split(' ')[0];
    const duplicate=names.some(other=>other!==n&&display(other).split(' ')[0]===first);
    return `<button type="button" data-pick-name="${esc(n)}" title="${esc(display(n))}" data-tint="${i%6}"><i aria-hidden="true">${avatar(n)}</i><span>${esc(full||duplicate?display(n):first)}</span></button>`;
  };
  const again=last&&!names.some(n=>identity(n)===identity(last));
  const hero=new URL('../../../assets/butnes/pufs-happy.webp',import.meta.url).href;
  return `${mandatory?'<button type="button" class="mx-cp-x" data-exit aria-label="Iziet">×</button>':'<button type="button" class="mx-cp-x" data-mclose aria-label="Aizvērt">×</button>'}
    <div class="mx-entrance">
      <div class="mx-brand"><img src="${hero}" alt=""><h3>Karameļu<br>darbnīca</h3></div>
      ${names.length?`<div class="mx-faces" aria-label="Izvēlies savu vārdu" style="--cols:${names.length<=5?names.length:Math.min(6,Math.ceil(names.length/2))}">${names.map((n,i)=>row(n,i)).join('')}</div>`:''}
      <div class="mx-door-actions">
        ${again?`<button type="button" class="mx-continue" data-pick-name="${esc(last)}" title="Turpināt kā ${esc(last)}"><i>${avatar(last)}</i>${esc(display(last).split(' ')[0])}</button>`:''}
        <button type="button" data-pick-name="Viesis"><i></i>Anonīmi</button>
        <button type="button" data-find aria-label="Meklēt kolēģi" title="Meklēt kolēģi">${names.length?'':'Meklēt vārdu'}</button>
      </div>
    </div>
    <div class="mx-who" hidden>
      <form data-name-form><button type="button" data-back aria-label="Atpakaļ">←</button><input type="search" data-name-input maxlength="24" placeholder="Meklē vārdu" aria-label="Vārds" autocomplete="off"><button type="submit">Spēlēt</button></form>
      <div class="mx-roster">${[...names,...others].map((n,i)=>row(n,i,true)).join('')}</div>
    </div>`;
}

export function renderRatingModalHtml(rows=[],currentName='',mode='all',stage=1){
  const rank=rows.findIndex(r=>r.name===currentName)+1;
  const tabs=[['all','Kopvērtējums'],['week','Šonedēļ'],['stage',stage+'. līmeņa tops']];
  const body=rows.map((r,i)=>{
    const score=fmtNum(mode==='all'?r.totalScore:r.points);
    const mine=r.name===currentName;
    return `<li class="${mine?'mine':''}">
      <b class="mx-place">${i+1}</b><i aria-hidden="true">${avatar(r.name)}</i>
      <strong>${esc(r.name)}${mine?' <u>Tu</u>':''}<small>${mode==='stage'?'Labākais rezultāts':(r.stage||1)+'. līmenis'}</small></strong>
      <em>${score} p.</em></li>`;
  }).join('');
  return `<header class="mx-top-head"><button type="button" data-mclose aria-label="Atpakaļ">←</button>
    <h3>Rekordi</h3><button type="button" data-switch-player>${esc(currentName||'Viesis')} ⇄</button></header>
    <div class="mx-ranks">
      <nav>${tabs.map(([key,title])=>`<button type="button" data-tab="${key}" aria-pressed="${mode===key}">${title}</button>`).join('')}</nav>
      <ol>${body||'<li class="mx-no-scores">Vēl nav rezultātu. Izspēlē pirmo gājienu!</li>'}</ol>
      <footer><span>Šajā ierīcē</span>${rank?`<button type="button" data-rank-jump>${rank}. vieta ↓</button>`:''}</footer>
    </div>`;
}

export function renderShopModalHtml(club) {
  return `<div class="mx-cp-mhead"><h3>🛍️ Kaķu Veikals</h3><span class="mx-cp-mbal">🍬 ${club.coins}</span><button type="button" class="mx-cp-x" data-mclose>×</button></div>
    <div class="mx-cp-mbody"><div class="mx-cp-grid">${TREATS.map((t) => `
      <button type="button" class="mx-cp-card" data-buy="${t.id}"><strong>${esc(t.name)}</strong><span>${esc(t.desc)} (ir: ${club.inv[t.id] || 0})</span><em>${t.cost} 🍬</em></button>`).join('')}
    </div></div>`;
}

export function renderArtworkModalHtml(item, canEdit) {
  return `<div class="mx-cp-mhead"><h3>${esc(item?.title || 'Darbs')}</h3><button type="button" class="mx-cp-x" data-mclose>×</button></div>
    <div class="mx-cp-mbody">${item?.url ? `<img class="mx-cp-art-img" src="${esc(item.url)}" alt="${esc(item.title || '')}">` : ''}
      <p class="mx-cp-sub">${esc(item?.authorName || '')} ${esc(item?.year || '')}</p>
      ${canEdit ? `<button type="button" class="mx-cp-btn is-gold" data-open-draw>Zīmēt</button>` : ''}
    </div>`;
}

export function renderWorksModalHtml(items) {
  return `<div class="mx-cp-mhead"><h3>🎨 Darbi (${items.length})</h3><button type="button" class="mx-cp-x" data-mclose>×</button></div>
    <div class="mx-cp-mbody"><div class="mx-cp-works-grid">${items.length ? items.map((it) => `
      <div class="mx-cp-work-card"><img src="${esc(it.url)}" alt="${esc(it.title || '')}"><span>${esc(it.title || 'Darbs')}</span></div>`).join('')
      : '<p class="mx-cp-sub">Vēl tukšs — uzklikšķini uz Mākslinieces Kaķes vai ZĪMĒT!</p>'}</div>
      <button type="button" class="mx-cp-btn is-gold" data-open-draw>Zīmēt jaunu</button></div>`;
}

export function renderBadgesModalHtml() {
  const earned = loadBadges();
  return `<div class="mx-cp-mhead"><h3>⭐ Medaļas</h3><span class="mx-cp-mbal">⭐ ${badgeCount(earned)}/${BADGES.length}</span><button type="button" class="mx-cp-x" data-mclose>×</button></div>
    <div class="mx-cp-mbody"><div class="mx-cp-grid">${BADGES.map(([id, label]) => `
      <div class="mx-cp-card${earned[id] ? ' is-done' : ''}"><strong>${earned[id] ? '⭐' : '☆'} ${esc(label)}</strong></div>`).join('')}</div></div>`;
}

// Compatibility helper for older hosts. No music controls.
export function renderRadioModalHtml(mode, partyActive, sfxMuted=false) {
  return `<button type="button" data-sfx-mute aria-pressed="${sfxMuted}">${sfxMuted?'Ieslēgt':'Izslēgt'} spēles skaņas</button>`;
}
