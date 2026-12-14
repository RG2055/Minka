// Single-View 3D Candy Club × Enhanced Konfektes 2 Orchestrator.
// - ZERO POV / ZERO FPS walking / ZERO extra rooms / ZERO boxing-glove hands!
// - Enhanced Konfektes 2 Match-3 board docked on the left with translucent glass chute feeding
//   matched candies directly onto the live 3D conveyor belt -> rapidly spiraling into the Blue Portal!
// - Fully clickable dynamic 3D background (Wizard Cat -> Draw, Aquarium -> Feed Fish, Hamster -> jam,
//   Orange Cat -> Feed Gummy Fish, Red Devil, Green Pufs, Paintings, Portal, Conveyor Candies).
// - Own Player Name Picker at start + separate Candy Club Leaderboard / Rating (preserves classic Konfektes saves!).

import { mountCandyLayer } from './engine/candy-layer.js?v=20261214e2';
import { dawn, openDiary, setupTools } from './features/dawn.js?v=20261214e2';
import { checkWebGL2Support } from './engine/bootstrap.js';
import { QualityController } from './engine/quality.js';
import { createCandyDioramaRuntime } from './engine/diorama-3d.js?v=20261214e2';
import { KonfektesBoard, getCandySpriteCanvas, loadKonfektesSprites } from './features/konfektes-board.js?v=20261214e2';
import { realmFor, blends, LAST_LEVEL, getRoyalLevelSpec, MissionTracker } from './features/royal-levels.js?v=20261214e2';
import { GalleryAudio } from './systems/audio.js';
import { mountArtStudio } from './features/art-studio.js';
import {
  ClubState, createGalleryShell, renderNamePickerModalHtml, renderRatingModalHtml,
  renderShopModalHtml, renderWorksModalHtml, renderBadgesModalHtml,
  esc, fmtNum
} from './features/activities.js?v=20261214e2';
import { WindowManager } from './integration/window-manager.js';
import {
  loadBadges, saveBadge, badgeCount, loadFpsCap, saveFpsCap,
  loadClubPlayer, saveClubPlayer, loadClubRating, recordClubScore
} from './integration/persistence.js';

const quality = new QualityController();
const audio = new GalleryAudio();
let active = null;
let fpsCap = loadFpsCap();

function pctFromArray(arr, p) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  return +s[Math.min(s.length - 1, Math.max(0, Math.floor((p / 100) * s.length)))].toFixed(2);
}

export async function open(opts = {}) {
  const keepState = opts.__keep || null;
  if (active) close(true);

  const root = createGalleryShell(!!opts.mount);
  const main=root.querySelector('.mx-cp-main');
  const stageEl = root.querySelector('.mx-cp-stage');
  const viewportEl = root.querySelector('.mx-cp-viewport');
  const toastEl = root.querySelector('.mx-cp-toast');
  const topPillEl = root.querySelector('[data-top-pill]');
  const eventPillEl = root.querySelector('[data-event-pill]');
  const badgePillEl = root.querySelector('[data-badge-pill]');
  const scrimEl = root.querySelector('.mx-cp-modal-scrim');
  const modalEl = root.querySelector('.mx-cp-modal');
  const compatEl = root.querySelector('.mx-cp-compat');
  const fpsBtnEl = root.querySelector('.mx-cp-fps-btn');
  const fpsValEl = root.querySelector('[data-fps-val]');
  const fpsCapEl = root.querySelector('[data-fps-cap]');
  const lbCardEl = root.querySelector('[data-lb-card]');
  const boardDockEl = root.querySelector('[data-board-dock]');
  const boardCv = root.querySelector('[data-board-cv]');
  const boardPlayerEl = root.querySelector('[data-board-player]');
  const moveCount=root.querySelector('[data-moves]');
  const moveUnit=root.querySelector('[data-moves-unit]');
  const boardScoreEl = root.querySelector('[data-board-score]');
  const goals = document.createElement('div');
  goals.className = 'mx-order';
  goals.setAttribute('aria-live', 'polite');
  const fishIcon = new URL('../../assets/club/icons/orange_fish.webp', import.meta.url).href;
  goals.innerHTML = `<button type="button" disabled><img src="${fishIcon}" alt="">Zivis <b></b></button><button type="button" disabled>Boss <b></b></button>`;
  const [fishText, bossText] = goals.querySelectorAll('b');
  boardDockEl.querySelector('.mx-cc-board-head').after(goals);
  const questText = document.createElement('button');
  questText.type='button';
  questText.className='mx-quest';
  goals.append(questText);
  questText.onclick=()=>diary();
  fishText.parentElement.onclick = () => handleDioramaClick('boss_valve', 'fish');
  bossText.parentElement.onclick = () => handleDioramaClick('boss_valve', 'boss');
  function paintGoal(el, n, max) {
    const button = el.parentElement;
    const m = session.mission;
    const canTurn = m && !m.completed && m.valvePressure >= 40 && n < max;
    const bonus = el === fishText ? (m?.valvePressure >= 80 ? 2 : 1) : 2;
    const label = el === fishText ? 'Pabarot zivis' : m?.valvePressure >= 80 ? 'Trāpīt bosam' : 'Pastiprināt nākamo gājienu';
    button.disabled = !canTurn;
    button.title = canTurn ? label + ' ar tvaiku' : n >= max ? 'Izpildīts' : 'Sakrāj 40% tvaika';
    button.dataset.bonus = '+' + Math.min(max - n, bonus);
    const next = n + '/' + max;
    if (el.textContent === next) return;
    el.textContent = next;
    el.parentElement.classList.toggle('is-done', n >= max);
  }
  const comboFillEl = root.querySelector('[data-combo-fill]');
  const comboLblEl = root.querySelector('[data-combo-lbl]');
  const funnelEl = root.querySelector('[data-funnel]');
  const dropLayerEl = root.querySelector('[data-drop-layer]');
  const bubbles = {
    red_devil:  { el: root.querySelector('[data-bubble="red_devil"]'), until: 0 },
    orange_cat: { el: root.querySelector('[data-bubble="orange_cat"]'), until: 0 },
    hamster:    { el: root.querySelector('[data-bubble="hamster"]'), until: 0 }
  };
  function showBubble(actorKey, title, text, durMs = 3400) {
    const b = bubbles[actorKey];
    if (!b?.el) return;
    b.el.innerHTML = `<strong>${esc(title)}</strong><span>${esc(text)}</span>`;
    b.el.hidden = false;
    b.until = performance.now() + durMs;
  }
  function syncBubbles(nowMs) {
    if (!session.rt) return;
    for (const [key, b] of Object.entries(bubbles)) {
      if (!b.el) continue;
      if (nowMs > b.until) { b.el.hidden = true; continue; }
      const p = session.rt.getActorScreenPos?.(key);
      if (!p || p.x < 0.05 || p.x > 0.96 || p.y < 0.06 || p.y > 0.92) { b.el.hidden = true; continue; }
      b.el.style.left = `${(p.x * 100).toFixed(1)}%`;
      b.el.style.top = `${(p.y * 100).toFixed(1)}%`;
      b.el.hidden = false;
    }
  }
  const lbListEl = root.querySelector('[data-lb-list]');
  const playerNameEl = root.querySelector('[data-player-name]');
  const meChipEl = root.querySelector('[data-me-chip]');
  const worksCntEl = root.querySelector('[data-works-cnt]');
  const berryCntEl = root.querySelector('[data-berry-cnt]');
  const catSatEl = root.querySelector('[data-cat-sat]');

  const isDebugMode = (() => {
    try {
      return /[?&]debug=1\b/.test(window.location.search) || localStorage.getItem('rgGalleryDebug') === '1';
    } catch { return false; }
  })();
  if (fpsBtnEl) fpsBtnEl.hidden = !isDebugMode;

  const session = {
    opts, root, viewportEl, closed: false,
    modalCleanup: null, toastTimer: 0, eventTimer: 0, rafId: 0,
    rt: null, board: null, mission: null,
    nightMode: !!keepState?.nightMode,
    boardOpen: keepState?.boardOpen !== false,
    lbOpen: false,
    playerName: loadClubPlayer(),
    activeSwapMult: 1,
    lastRank: 99
  };
  active = session;
  const tools = setupTools(root, openModal,closeModal);
  const dock = opts.toolbar || opts.mount?.parentElement?.querySelector('.mk-gtool');
  root.classList.toggle('has-game-toolbar',!!dock);
  const topButton=root.querySelector('[data-act="rating"]');
  topButton.className='mx-open-scores';
  topButton.querySelector('span').textContent='Tops';
  stageEl.append(topButton);
  function reflectControl(id, pressed, title) {
    const button=dock?.querySelector(`[data-gt="${id}"]`);
    if(!button)return;
    button.title=title;
    button.setAttribute('aria-label',title);
    button.setAttribute('aria-pressed',String(pressed));
    if(id==='sound')button.classList.toggle('is-muted',!pressed);
  }
  const diary = () => openDiary(session, openModal, closeModal, refreshHud);

  function syncLayoutClass(cssW, cssH) {
    const w = root.clientWidth || cssW || window.innerWidth || 960;
    const h = root.clientHeight || cssH || window.innerHeight || 540;
    // Use the stable host dimensions for both the board and camera breakpoints.
    const narrow = w < 610 || (w < 740 && w < h*1.52) || (h > w * 1.15 && w < 870);
    root.classList.toggle('is-narrow', narrow);
    root.classList.toggle('is-compact', !narrow && (w < 1040 || h < 560));
  }

  const winMgr = new WindowManager(root, viewportEl, opts.mount, (cssW, cssH) => {
    syncLayoutClass(cssW, cssH);
    if (session.closed || !session.rt) return;
    session.rt.resize(cssW,cssH,root.classList.contains('is-narrow'));
    session.rt.clearPendingDrops();
    refreshHud();
  });
  session.winMgr = winMgr;
  winMgr.mount();
  syncLayoutClass(viewportEl.clientWidth, viewportEl.clientHeight);

  if (!checkWebGL2Support()) { compatEl.hidden = false; return session; }

  const vpRect = viewportEl.getBoundingClientRect();
  const initSz = quality.computeSize(vpRect.width || 960, vpRect.height || 540);
  const items = (opts.items || []).slice();
  const sleepers = (opts.sleepers || []).slice();
  const club = session.club = new ClubState(session.playerName);

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(session.toastTimer);
    session.toastTimer = setTimeout(() => { if (!session.closed) toastEl.hidden = true; }, 2600);
  }

  function showEventBanner(msg) {
    if (!eventPillEl) return;
    eventPillEl.textContent = msg;
    eventPillEl.hidden = false;
    clearTimeout(session.eventTimer);
    session.eventTimer = setTimeout(() => { if (!session.closed) eventPillEl.hidden = true; }, 2800);
  }

  function unlockBadge(id, label) {
    const res = saveBadge(id);
    if (res.isNew) {
      audio.sfxBadge();
      if(!session.boardOpen)showToast(`⭐ Medaļa: ${label}`);
      refreshHud();
    }
  }

  function paintLeaderboard(rowsOpt) {
    const rows = rowsOpt || loadClubRating();
    const top = rows.slice(0, 4);
    const me = session.playerName;
    if (lbListEl && session.lbOpen) {
      lbListEl.innerHTML = top.map((r, i) => `
        <li class="${r.name === me ? 'is-me' : ''}">
          <span class="mx-cc-lb-rk">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`}</span>
          <span class="mx-cc-lb-nm">${esc(r.name)}</span>
          <i class="mx-cc-lb-dots" aria-hidden="true"></i>
          <b>${fmtNum(r.bestScore)}</b>
        </li>`).join('');
    }
    const myRank = me ? (rows.findIndex((r) => r.name === me) + 1) : 0;
    if (session.lastRank === 99 && myRank > 0) session.lastRank = myRank;
  }

  let scenery;
  function refreshRealm(m){
    if(!session.rt||!scrimEl.hidden||!m)return;
    const world=realmFor(m.level);
    if(world===scenery)return;
    scenery=world;
    root.querySelector('.mx-arrival')?.remove();
    if(world||root.hasAttribute('data-realm'))session.rt.setRealm(world);
    if(!world){
      delete root.dataset.realm;
      if(dock)delete dock.dataset.realm;
      return;
    }
    root.dataset.realm=world.id;
    if(dock)dock.dataset.realm=world.id;
    for(const key of ['rim','mid','deep'])root.style.setProperty('--realm-'+key,world[key]);
    if(m.completed)return;
    const intro=document.createElement('div');
    intro.className='mx-arrival';
    intro.setAttribute('role','status');
    intro.innerHTML=`<img src="${new URL('../../assets/club/textures/gem'+world.id+'.webp',import.meta.url)}" alt=""><span><b>${world.title}</b>${world.hint}</span>`;
    stageEl.append(intro);
    intro.addEventListener('animationend',()=>intro.remove(),{once:true});
  }
  function refreshHud() {
    const bc = badgeCount(loadBadges());
    const m = session.mission;
    const spec = m?.spec || getRoyalLevelSpec(club.bossWave);
    if (badgePillEl) badgePillEl.textContent = `${bc}/10`;
    const q=spec.quest;
    questText.hidden=!q;
    fishText.parentElement.hidden=bossText.parentElement.hidden=!!q;
    if(q){
      const mix=spec.plan.mix;
      const teach=mix!=null&&!m.completed&&!session.board?.moves&&!(club.recipes&(1<<mix));
      if(q.order==='cargo'){
        const crates=[...m.ice.values()].filter(hp=>hp===2).length;
        if(questText.dataset.order!=='cargo'){
          questText.dataset.order='cargo';
          questText.innerHTML=['hz-crate','b-blue'].map((file,i)=>`<span class="mx-load"><img alt="${i?'Burbuļi':'Kastes'}" src="${new URL('../../assets/bubble/'+file+'.webp',import.meta.url).href}"><b></b></span>`).join('');
        }
        questText.querySelectorAll('b').forEach((el,i)=>el.textContent=(i?m.ice.size:crates)||'✓');
        questText.title=q.hint;
        questText.classList.toggle('is-done',!m.ice.size);
      }else{
      const badge=q.order+':'+q.color+':'+(teach?mix:'');
      if(questText.dataset.order!==badge){
        const icon=q.colors?['strawberry','blue_star','yellow_lemon','pink_donut','orange_fish'][q.color]:{fish:'orange_fish',jam:'strawberry',stars:'blue_star',mint:'green_jelly',king:'gold_coin',magic:'rainbow_bomb'}[q.order];
        const picture=icon?new URL('../../assets/club/icons/'+icon+'.webp',import.meta.url).href:'';
        questText.dataset.order=badge;
        const short={ice:'Salauz ledu',ice2:'Salauz ledu',honey:'Notīri medu',lava:'Atdzesē lavu',soda:'Burbuļi',chain:'Veido ķēdes',magic:'Savieno 4',all:'Konfektes',king:'Pildi katlu'};
        const icons={bean:'candy/coffee/tile-bean',bubble:'bubble/b-blue',bomb:'club/icons/rainbow_bomb'};
        const pair=teach?`<span class="mx-pair">${blends[mix].pair.map(id=>`<img src="${new URL('../../assets/'+icons[id]+'.webp',import.meta.url).href}" alt="">`).join('↔')}</span>`:'';
        questText.innerHTML=`${teach?pair:picture?`<img src="${picture}" alt="">`:''}<span>${teach?'Samaini!':short[q.order]||q.name}</span><b></b>`;
      }
      questText.querySelector('b').hidden=teach;
      questText.querySelector('b').textContent=q.colors&&m.progress<q.goal?
        (m.progress%q.batch)+'/'+q.batch:m.progress+'/'+q.goal;
      if(q.colors)questText.querySelector('span').textContent=`${Math.min(q.colors.length,1+Math.floor(m.progress/q.batch))}. no ${q.colors.length}`;
      questText.title=q.hint;
      questText.classList.toggle('is-done',m.progress>=q.goal);
      }
    }
    refreshRealm(m);
    const task=m.completed?(m.level%5===0||m.level===16||m.level===999?dawn(m).title+' — '+dawn(m).label:'Līmenis pabeigts!'):q?.hint||'Pabaro zivis un piepildi katlu.';
    if(topPillEl){
      const tray=session.board, mix=spec.plan.mix;
      const intro=!m.completed&&mix!=null&&tray&&!tray.moves&&!(club.recipes&(1<<mix));
      const sun=!m.completed && tray?.board.some(row=>row.some(v=>v?.s==='sun'));
      const hint=intro?blends[mix].hint:sun?'Pieskaries saulei, lai notīrītu diagonāles.':task;
      topPillEl.textContent=`${spec.level}. līmenis   —   ${hint}`;
    }
    session.rt?.setOrder?.(q?.order,m.charge);
    const left=m?.movesLeft??spec.moves;
    moveCount.textContent=left;
    moveUnit.textContent=left%10===1&&left%100!==11?'Gājiens':'Gājieni';
    if (fpsCapEl) fpsCapEl.textContent = `${fpsCap} FPS`;
    if (playerNameEl) playerNameEl.textContent = session.playerName || 'Vārds';
    if (boardPlayerEl) boardPlayerEl.textContent = root.classList.contains('is-narrow') ?
      `${spec.level}. līmenis` : `${spec.level}. līmenis — ${spec.plan.name}`;
    if (boardScoreEl) boardScoreEl.textContent = `${fmtNum(session.board?.score || 0)} p.`;
    paintGoal(fishText, m?.fishFed || 0, spec.fishGoal);
    paintGoal(bossText, m?.bossHits || 0, spec.bossGoal);
    if (berryCntEl) berryCntEl.textContent = `${club.strawberries}/${club.strawberryGoal}`;
    if (catSatEl) catSatEl.textContent = `${Math.round(club.catSatiety)}%`;
    if (comboFillEl) comboFillEl.style.width = `${100*m.charge/15}%`;
    if (comboLblEl) {
      comboLblEl.textContent = '⚡ '+m.charge+'/15';
      comboLblEl.parentElement.title='Portāls ik pēc 15 konfektēm notīra vienu rindu.';
    }
    if (boardDockEl) boardDockEl.classList.toggle('is-collapsed', !session.boardOpen);
    if (lbCardEl) lbCardEl.hidden = !session.lbOpen;
    session.rt?.setBoardOpen(session.boardOpen);
    root.querySelector('[data-act="arcade"]')?.classList.toggle('is-on', session.boardOpen);
    root.querySelector('[data-act="rating"]')?.classList.toggle('is-on', session.lbOpen);
    reflectControl('club:arcade',session.boardOpen,session.boardOpen?'Paslēpt laukumu':'Rādīt laukumu');
    if (session.lbOpen) paintLeaderboard();
  }

  function closeModal(force = false) {
    if (!force && session.modalCleanup?.isDirty?.()) {
      if (!window.confirm('Zīmējums nav saglabāts. Aizvērt studiju?')) return false;
    }
    if (session.modalCleanup) { try { session.modalCleanup(); } catch {} session.modalCleanup = null; }
    const wasEntry=scrimEl.classList.contains('is-entry');
    scrimEl.classList.remove('is-entry');
    if(wasEntry){
      main.inert=false;
      main.style.visibility='';
      session.resume?.();
    }
    modalEl.classList.remove('is-extras','is-talk','is-studio-modal','is-trail','is-finding','is-scores');
    modalEl.innerHTML = '';
    scrimEl.hidden = true;
    return true;
  }

  function openModal(html, bindFn, allowBackdropClose = true) {
    closeModal(true);
    modalEl.innerHTML = html;
    scrimEl.hidden = false;
    scrimEl.dataset.lock = allowBackdropClose ? '0' : '1';
    modalEl.querySelector('[data-mclose]')?.addEventListener('click', () => closeModal());
    bindFn?.(modalEl);
    modalEl.setAttribute('role','dialog');
    modalEl.setAttribute('aria-modal','true');
    const focus=modalEl.querySelector('.mx-faces button,[data-find]:only-child,.mx-door-actions button')||modalEl.querySelector('[data-play],.mx-continue')||modalEl.querySelector('[data-name-input],button:not(.mx-cp-x)');
    focus?.focus({preventScroll:true});
    modalEl.onkeydown=e=>{
      if(e.key!=='Tab')return;
      const tabs=[...modalEl.querySelectorAll('button:enabled,input,textarea,select')].filter(n=>n.getClientRects().length);
      if(!tabs.length)return;
      if(e.shiftKey&&e.target===tabs[0]){e.preventDefault();tabs.at(-1).focus();}
      if(!e.shiftKey&&e.target===tabs.at(-1)){e.preventDefault();tabs[0].focus();}
    };
  }

  function selectPlayer(clean) {
    if(!clean)return;
    if(session.playerName!==clean){
      root.querySelector(".mx-victory")?.remove();
      const token=mission.missionToken+1;
      session.playerName=clean;
      session.lastRank=99;
      session.activeSwapMult=1;
      Object.assign(club,new ClubState(clean));
      mission=session.mission=readMission();
      mission.missionToken=token;
      recover();
      board.resetForLevel(mission.spec.colors,mission.spec.plan);
      board.score=board.moves=board.maxCombo=0;
      board.restore(club.tray,clean,mission.level);
      session.stageBase=Math.min(board.score,club.tray?.base||0);
      session.palette=club.dawnPalette||0;
      rt.setDawn(restored(mission),session.palette);
      rt.setLevelMission(mission.level,mission.spec.bossGoal,mission.spec.fishGoal,mission.bossHits,mission.fishFed,mission.missionToken,mission.valvePressure);
      rt.setGoldenKoiUnlocked?.(!!club.aquariumStarFishUnlocked);
      dropLayerEl.replaceChildren();
      if(mission.completed)showResult(club.earned||club.stars[mission.level]||1);
    }
    closeModal(true);
    refreshHud();
  }

  function openNamePicker(mandatory = false) {
    const candidates = sleepers.map(s=>s.name||s.first).filter(Boolean);
    openModal(renderNamePickerModalHtml(candidates,session.playerName,mandatory), el=>{
      scrimEl.classList.add('is-entry');
      main.inert=true;
      main.style.visibility='hidden';
      const input=el.querySelector('[data-name-input]');
      const rows=[...el.querySelectorAll('.mx-roster [data-pick-name]')];
      const search=open=>{
        el.querySelector('.mx-entrance').hidden=open;
        el.querySelector('.mx-who').hidden=!open;
        el.classList.toggle('is-finding',open);
        if(open)input.focus();else el.querySelector('[data-find]').focus();
      };
      el.querySelector('[data-find]').onclick=()=>search(true);
      el.querySelector('[data-back]').onclick=()=>search(false);
      input.onkeydown=e=>{
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();search(false);}
      };
      const norm=v=>v.trim().toLocaleLowerCase('lv');
      const pick=raw=>{
        if(!norm(raw)){input.focus();return;}
        if(!session.board){
          // A fast click during model loading must never reveal the previous tray.
          if(!session.pendingPick){
            session.pendingPick=()=>pick(raw);
            el.classList.add('is-entering');
            el.querySelector('form')?.setAttribute('inert','');
            el.querySelectorAll('button:not([data-exit])').forEach(btn=>btn.disabled=true);
          }
          return;
        }
        el.classList.remove('is-entering');
        selectPlayer(saveClubPlayer(raw));
        audio.sfxCoin();
        session.boardOpen=true;
        refreshHud();
      };
      input.oninput=()=>{
        el.querySelector('.mx-roster').scrollTop=0;
        for(const b of rows)b.hidden=!norm(b.dataset.pickName).includes(norm(input.value));
      };
      el.querySelectorAll('[data-pick-name]').forEach(btn=>btn.onclick=()=>pick(btn.dataset.pickName));
      el.querySelector('[data-name-form]').onsubmit=e=>{
        e.preventDefault();
        const match=rows.find(b=>norm(b.dataset.pickName)===norm(input.value));
        pick(match?.dataset.pickName||input.value);
      };
      if(mandatory)el.querySelector('[data-exit]').onclick=()=>close();
    },!mandatory);
  }

  function openRatingModal(mode='all') {
    const rows = loadClubRating(mode,mission.level);
    openModal(renderRatingModalHtml(rows,session.playerName,mode,mission.level),el=>{
      el.classList.add('is-scores');
      const jump=el.querySelector('[data-rank-jump]');
      if(jump)jump.onclick=()=>el.querySelector('.mine')?.scrollIntoView({block:'center',behavior:'smooth'});
      el.querySelectorAll('[data-tab]').forEach(btn=>btn.onclick=()=>openRatingModal(btn.dataset.tab));
      el.querySelector('[data-switch-player]').onclick=()=>openNamePicker(false);
    });
  }

  function openShopModal() {
    openModal(renderShopModalHtml(club), (el) => {
      el.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
        const bought = club.buyTreat(b.dataset.buy);
        if (!bought) { showToast('Nepietiek monētu'); return; }
        audio.sfxCoin();
        refreshHud();
        showToast(`Nopirkts: ${bought.name}`);
        openShopModal();
      }));
    });
  }

  const soundButton=root.querySelector('[data-sfx-mute]');
  function syncSoundButton(){
    const muted=audio.sfxMuted;
    soundButton.setAttribute('aria-pressed',String(muted));
    soundButton.title=muted?'Ieslēgt spēles skaņas':'Izslēgt spēles skaņas';
    soundButton.setAttribute('aria-label',soundButton.title);
    soundButton.querySelector('span').textContent=muted?'KLUSS':'SKAŅA';
    reflectControl('sound',!muted,soundButton.title);
    session.board?.audio.mute(muted);
  }
  syncSoundButton();
  soundButton.onclick=()=>{
    audio.toggleSfxMute();
    syncSoundButton();
    if(!audio.sfxMuted)audio.sfxClick();
  };

  function talk(kind) {
    const m=session.mission;
    const task=['Uzzīmē zelta zivtiņu','Uzzīmē zvaigzni','Uzzīmē Pufu','Uzzīmē portālu','Uzzīmē kroni','Uzzīmē saullēktu'][(m.level-1)%6];
    const done=club.sketchLevel===m.level || m.completed;
    if(kind==='wizard_cat'){
      audio.sfx(kind);
      session.rt.triggerReaction('wizard_click',1);
      openArtStudio(done?null:{sketch:task,level:m.level});
      return;
    }
    const crew={
      green_jelly:['Pufs',dawn(m).text,'Skatīt līmeņus',diary,'pet_pufs'],
      red_devil:['Velniņš',m.valvePressure>=40?'Katls svilpj! Pieskaries misiņa vārstam, lai izlaistu tvaiku.':'Sakārto četras konfektes kvadrātā. Iegūsi zivtiņu, kas aizpeldēs pēc vēl vienas konfektes.','Izmēģināt',null,'pet_devil'],
      orange_cat:['Mizi',`Murr! Mans vēders ir par ${Math.round(club.catSatiety)}% pilns. Vai tev ir kas garšīgs?`,'Pacienāt',feedOrangeCat,'feed_cat'],
      cafe:['Kāmis Pipars',`Vāru zemeņu ievārījumu. Man ir ${club.strawberries} no ${club.strawberryGoal} ogām. Palīdzi savākt pārējās, un dalīsim balvu!`,'Meklēt zemenes',null,'hamster_click'],
      boss_chamber:[scenery?.label||'Karameļu karalis',m.spec.quest?.order==='king'?`Mana karamele burbuļo! Savāc vēl ${m.spec.bossGoal-m.bossHits} konfektes, lai katls nomierinātos.`:'Ik piektajā līmenī mans katls uzvārās. Sakrāj 15 konfektes, un portāls ar vienu staru notīrīs rindu!','Spēlēt',null,'boss_tap']
    };
    const [name,line,label,action,reaction]=crew[kind];
    audio.sfx(kind);
    session.rt.triggerReaction(reaction,1);
    openModal(`<div class="mx-line"><strong>${name}</strong><p>${line}</p></div><button class="mx-play" data-answer>${label}</button><button class="mx-cp-x" data-mclose aria-label="Aizvērt">×</button>`,el=>{
      el.classList.add('is-talk');
      el.querySelector('[data-answer]').onclick=()=>{
        closeModal(true);
        if(action) action();
        else {session.boardOpen=true;refreshHud();}
      };
    });
  }

  function openArtStudio(info) {
    closeModal(true);
    modalEl.classList.add('is-studio-modal');
    scrimEl.hidden = false;
    scrimEl.dataset.lock = '0';
    session.modalCleanup = mountArtStudio(modalEl, {
      info,
      onToast: showToast,
      onClose: () => closeModal(),
      onSave: async (blob, title, artInfo) => {
        if (artInfo.sketch) {
          const m=session.mission;
          if (!m.completed && m.level===artInfo.level && club.sketchLevel!==m.level) {
            club.sketchLevel=m.level;
            m.movesLeft+=2;
            persistMissionToClub();
            unlockBadge('coffee','Burves māceklis');
            audio.sfxBadge();
            showToast('Minka uzbur vēl divus gājienus!');
          }
          session.boardOpen=true;
          closeModal(true);
          refreshHud();
          return;
        }
        if (opts.onSaveArtwork) {
          try { await opts.onSaveArtwork(blob, title, artInfo); }
          catch (err) { showToast('Neizdevās saglabāt darbu — mēģini vēlreiz'); throw err; }
        }
        audio.sfxCoin();
        club.addReward(25, 40);
        unlockBadge('art', 'Mākslas studijas darbs');
        session.rt?.triggerReaction('big', 2);
        refreshHud();
        showToast('Darbs pievienots galerijai (+25 monētas)');
        closeModal(true);
      }
    });
  }

  function feedOrangeCat() {
    audio.sfxMeow();
    session.rt?.triggerReaction('feed_cat', 2);
    if (club.inv.goldenFish > 0) {
      club.inv.goldenFish--;
      club.catSatiety = 100;
      club.addReward(30, 55);
      audio.sfxCoin();
      showToast('Oranžais kaķis sajūsmā apēda Zelta zivtiņu (+30 🍬)');
    } else if (club.inv.gummyFish > 0) {
      club.inv.gummyFish--;
      club.catSatiety = Math.min(100, club.catSatiety + 50);
      club.addReward(14, 28);
      showToast('Oranžais kaķis apēda Želejas zivtiņu (+50% sāta, +14 🍬)');
    } else if (club.inv.dryFood > 0) {
      club.inv.dryFood--;
      club.catSatiety = Math.min(100, club.catSatiety + 25);
      club.addReward(10, 18);
      showToast('Oranžais kaķis pagrauzās sauso barību (+25% sāta)');
    } else {
      club.catSatiety = Math.min(100, club.catSatiety + 10);
      club.addReward(5, 10);
      showToast('Oranžais kaķis priecīgi murrā! (Pērc zivtiņas veikalā vai sakrāj Konfektēs!)');
    }
    unlockBadge('cats', 'Oranžais kaķis pabarots');
    club.save();
    refreshHud();
  }

  function toggleNight(force) {
    session.nightMode = typeof force === 'boolean' ? force : !session.nightMode;
    session.rt?.setNightMode(session.nightMode);
    root.classList.toggle('is-night-mode', session.nightMode);
    root.querySelector('[data-act="night"]')?.classList.toggle('is-on', session.nightMode);
    if (session.nightMode) unlockBadge('night', 'Nakts kluba viesis');
  }

  function persistMissionToClub() {
    const m = session.mission;
    if (!m) return;
    club.bossWave = m.level;
    club.legacy=!m.spec.quest;
    club.quest=m.spec.quest?{name:m.spec.quest.name,progress:m.progress,ice:[...m.ice]}:null;
    club.movesLeft = m.movesLeft;
    club.bossHits = m.bossHits;
    club.fishFed = m.fishFed;
    club.valvePressure = m.valvePressure;
    club.chain={charge:m.charge,meter:m.comboMeter,doubles:m.comboX2Moves,boosts:m.valveBoostCharges};
    club.save();
  }

  const threeStarMoves=m=>Math.ceil(m.spec.moves*.39);
  function handleMissionCompleted(res) {
    const m = session.mission;
    if (!m) return;
    audio.sfxBadge();
    club.tray=null;
    const earned=1+Number(m.movesLeft>=3)+Number(m.movesLeft>=threeStarMoves(m));
    club.repaired=Math.max(m.level,club.repaired||0);
    club.earned=earned;
    club.stars[m.level]=Math.max(earned,club.stars[m.level]||0);
    club.addReward(res.levelRewardCoins || m.spec.rewardCoins, res.levelRewardXp || m.spec.rewardXp);
    if(!m.spec.quest||m.spec.quest.order==='king')unlockBadge('portal', 'Katls piepildīts!');
    const unlockedKoi = !club.aquariumStarFishUnlocked;
    if (unlockedKoi) {
      club.aquariumStarFishUnlocked = true;
      session.rt?.setGoldenKoiUnlocked?.(true);
    }
    session.rt?.triggerReaction('overtake', 3);
    persistMissionToClub();
    refreshHud();
    const beat = dawn(m);
    if (beat.won===16) unlockBadge("monster","Rītausma atgriezusies");
    session.rt.setDawn(restored(m),session.palette);
    showResult(earned);
  }

  function showResult(earned){
    const m=mission;
    root.querySelector('.mx-victory')?.remove();
    const final=m.level===LAST_LEVEL;
    const next=final?null:getRoyalLevelSpec(m.level+1);
    const beat=dawn(m);
    const message=final?`${LAST_LEVEL} / ${LAST_LEVEL}`:m.level===16?'Dzirkstele ir mājās!':m.level===999?'Kronis ir vesels!':
      m.level===1?'Pulksteņa rāmis salabots!':
      m.level===2?'Ciparnīca ir vietā!':
      m.level===3?'Kristāli ir vietā!':
      m.level===5&&earned===3?'Pulkstenis atkal tikšķ!':
      m.level>1200?beat.label:m.level%100===0?`Atgūtas ${m.level/100} no 12 stundām`:
      earned<3?`Iegūsi ★★★, ja atliks<br>vismaz ${threeStarMoves(m)} gājieni`:
      m.level%5===0?beat.label:`${next.level}. līmenis — ${next.quest.name} ×${next.quest.goal}`;
    const card=document.createElement('div');
    card.className='mx-victory';
    card.setAttribute('role','status');
    card.innerHTML=`<div><strong>${final?'Darbnīcas meistars!':m.level+'. līmenis iziets!'}</strong>
      <span>${[0,1,2].map(i=>`<i class="${i<earned?'gold':''}">★</i>`).join('')}</span>
      <small>${message}</small>
      <button type="button" data-next>${final?'Karte':'Tālāk'}</button>
      <button type="button" data-replay>Spēlēt vēlreiz</button></div>`;
    boardCv.parentNode.append(card);
    card.querySelector('[data-next]').onclick=()=>final?diary():session.startLevel(next.level);
    card.querySelector('[data-replay]').onclick=()=>session.startLevel(m.level);
  }

  // Retain the furthest unfinished tray while replaying an earlier star.
  session.startLevel=level=>{
    const current=mission.level;
    const unlocked=Math.min(LAST_LEVEL,Math.max(club.resume?.bossWave||0,current+Number(!!club.stars[current])));
    if(!Number.isInteger(level)||level<1||level>unlocked)return;
    session.boardOpen=true;
    if(level===current&&!mission.completed){
      mission.retryCard?.remove();
      mission.retryCard=null;
      refreshHud();
      return;
    }
    if(level<current&&!mission.completed&&!club.resume&&!club.stars[current]){
      const {bossWave,movesLeft,bossHits,fishFed,quest,legacy,chain,tray,valvePressure,sketchLevel}=club;
      club.resume={bossWave,movesLeft,bossHits,fishFed,quest,legacy,chain,tray,valvePressure,sketchLevel};
    }else if(!club.resume && level<unlocked){
      club.resume={bossWave:unlocked,legacy:false};
    }
    const token=mission.missionToken+1;
    const resume=level===club.resume?.bossWave?club.resume:null;
    if(resume)club.resume=null;
    club.earned=0;
    club.tray=resume?.tray||null;
    club.sketchLevel=resume?.sketchLevel||0;
    mission=session.mission=readMission(resume||{bossWave:level,legacy:false});
    mission.missionToken=token;
    board.resetForLevel(mission.spec.colors,mission.spec.plan);
    if(club.tray)board.restore(club.tray,session.playerName,level);
    session.stageBase=club.tray?.base??board.score;
    root.querySelector('.mx-victory')?.remove();
    dropLayerEl.replaceChildren();
    persistMissionToClub();
    session.rt.setLevelMission(level,mission.spec.bossGoal,mission.spec.fishGoal,mission.bossHits,mission.fishFed,token,mission.valvePressure);
    session.rt.setDawn(restored(mission),session.palette);
    toastEl.hidden=true;
    refreshHud();
    audio.sfxCoin();
  };

  function handleDioramaClick(kind, route = 'auto') {
    if (!scrimEl.hidden) return;
    const m = session.mission;
    if (kind === 'wizard_cat') {
      talk(kind);
    } else if (kind === 'paintings') {
      audio.sfxClick();
      openModal(renderWorksModalHtml(items), (el) => {
        el.querySelector('[data-open-draw]')?.addEventListener('click', () => openArtStudio(null));
      });
    } else if (kind === 'aquarium') {
      const res = m ? m.feedAquariumManual(club.inv) : { status: 'full', rewardCoins: 0, rewardXp: 0 };
      if (res.status === 'full') {
        audio.sfxFishSplash();
        session.rt?.triggerReaction('aquarium_splash', 1);
        showToast('🐟 Zivis jau ir paēdušas un priecīgi šļakstās!');
      } else if (res.status === 'no_food') {
        audio.sfxWaterPlop();
        session.rt?.triggerReaction('aquarium_splash', 1);
        showToast('🐟 Nav zivju barības — savieno zivtiņas uz dēļa vai nopērc Veikalā!');
      } else {
        audio.sfxWaterPlop();
        session.rt?.dropAquariumFood?.(2);
        session.rt?.syncMissionVisuals?.({ ...m.getSnapshot(), fishDelta: res.fishDelta, bossDelta: 0 });
        if (res.fishJustCompleted) {
          club.addReward(res.rewardCoins, res.rewardXp);
          unlockBadge('fish', 'Visas zivtiņas paēdušas!');
          showToast(`🐟 Akvārijs pabarots! (+${res.rewardCoins} 🍬)`);
        } else {
          showToast(`🐟 Iemesta barība akvārijā (${m.fishFed}/${m.spec.fishGoal})`);
        }
        persistMissionToClub();
        refreshHud();
        if (res.levelJustCompleted) handleMissionCompleted(res);
      }
    } else if (kind === 'boss_valve') {
      const res = m ? m.turnBrassValve(route) : { ok: false, reason: 'low_pressure', pressure: 0 };
      if (!res.ok) {
        audio.sfxBounce();
        session.rt?.nudgeValve?.(false);
        showToast(res.reason === 'completed'
          ? '⚙️ Misija jau pabeigta!'
          : `⚙️ Spiediens ${Math.round(res.pressure)}% — sakrāj ≥40% ar gājieniem, lai atvērtu misiņa vārstu!`);
      } else {
        audio.sfxValveTurn();
        session.rt?.nudgeValve?.(true, res);
        session.rt?.syncMissionVisuals?.({ ...m.getSnapshot(), bossDelta: res.bossDelta, fishDelta: res.fishDelta });
        if (res.fishDelta > 0) session.rt?.dropAquariumFood?.(res.fishDelta);
        if (res.fishJustCompleted) {
          club.addReward(res.fishRewardCoins, res.fishRewardXp);
          unlockBadge('fish', 'Visas zivtiņas paēdušas!');
        }
        persistMissionToClub();
        refreshHud();
        if (res.levelJustCompleted) {
          handleMissionCompleted(res);
        } else if (res.fishDelta > 0) {
          showToast(`⚙️ Misiņa vārsts novirzīja barību akvārijam (+${res.fishDelta} 🐟)!`);
        } else if (res.bossDelta > 0) {
          showToast(`⚙️ Pilns tvaika trieciens Bosa katlā (+${res.bossDelta} 🍬)!`);
        } else {
          showToast('⚙️ Misiņa vārsts uzlādēts: nākamais gājiens dos +2 triecienu Bosam!');
        }
      }
    } else if (['cafe','orange_cat','red_devil','green_jelly'].includes(kind)) {
      talk(kind);
    } else if (kind === 'portal') {
      session.rt?.triggerReaction('portal_click', 1);
      audio.sfxPortalWhoosh();
      showToast(`Vēl ${15-m.charge} līdz staram! ${scenery?.hint||'Tas notīrīs rindu.'}`);
    } else if (kind === 'boss_chamber') {
      talk(kind);
    } else if (kind === 'arcade') {
      audio.sfxClick();
      session.boardOpen = !session.boardOpen;
      refreshHud();
    } else if (kind === 'belt_candy') {
      audio.sfxCoin();
      club.addReward(6, 10);
      refreshHud();
      showToast('🍬 Noķēri svaigu konfekti tieši no lentes! (+6 🍬)');
    }
  }

  // Cache exact 1:1 glossy candy PNG data URLs for ultra-crisp falling candy streaks from board cell -> 3D conveyor!
  const dropSpriteUrls = Array.from({ length: 6 }, (_, i) => getCandySpriteCanvas(i).toDataURL('image/png'));
  loadKonfektesSprites().then((sp) => {
    if (session.closed) return;
    sp.base.forEach((cv, i) => { if (cv) dropSpriteUrls[i] = cv.toDataURL('image/png'); });
  });

  // The brass lip is a real foreground layer. Keep each drop inside the
  // glass until it passes behind the lip, then release it vertically.
  const outlet=funnelEl.querySelector('[data-outlet]');
  function animateBoardDrops(candies) {
    if (!dropLayerEl || !boardCv || !stageEl || !session.boardOpen) return;
    const stRect = dropLayerEl.getBoundingClientRect();
    const bRect = boardCv.getBoundingClientRect();
    const fRect = funnelEl?.getBoundingClientRect();
    if (!stRect.width || !bRect.width) return;

    const padX = (10 / 420) * bRect.width;
    const cellW = (bRect.width - padX * 2) / 7;
    const cellH = (bRect.height - padX * 2) / 7;
    const upwards = !fRect?.height;
    const lip = upwards ? null : outlet.getBoundingClientRect();
    const cx = upwards ? .34*stRect.width : lip.left+lip.width/2-stRect.left;
    const cy = upwards ? bRect.top-stRect.top-14 : lip.top+lip.height/2-stRect.top;
    const beltNorm=session.rt.getBeltDropScreenPos(cx/stRect.width,cy/stRect.height,upwards);
    const beltX=beltNorm.x*stRect.width, beltY=beltNorm.y*stRect.height;
    const finalSize=beltNorm.size*stRect.width || 28;
    const duration=upwards?560:Math.round(320+Math.min(250,28*Math.sqrt(Math.max(0,beltY-cy))));
    const slots=session.rt.dropMatchedCandies(candies,duration,session.mission.missionToken);

    candies.slice(0, slots.length).forEach((c, i) => {
      const ti = ((c.type | 0) % 6 + 6) % 6;
      const col = typeof c.col === 'number' ? c.col : (i % 7);
      const row = typeof c.r === 'number' ? c.r : 5;
      const startX = (bRect.left - stRect.left) + padX + (col + 0.5) * cellW;
      const startY = (bRect.top - stRect.top) + padX + (row + 0.5) * cellH;
      const wrap=document.createElement('div');
      wrap.className='mx-cc-fall-candy';
      const size=upwards?cellW*.88:Math.min(finalSize,lip.width*.88);
      wrap.style.width=wrap.style.height=size+'px';
      const originX=upwards?startX:cx, originY=upwards?startY:cy;
      wrap.style.left=(upwards?startX:cx+stRect.left-fRect.left)+'px';
      wrap.style.top=(upwards?startY:cy+stRect.top-fRect.top)+'px';
      wrap.style.setProperty('--tail-col',c.color||'#ffe46b');
      wrap.innerHTML=`${upwards?'<i class="mx-cc-fall-tail"></i>':''}<img src="${dropSpriteUrls[ti]}" alt="" draggable="false">`;
      (upwards?dropLayerEl:funnelEl).appendChild(wrap);
      const slot=slots[i];
      slot.sprite=wrap;
      wrap.dataset.landing=[beltX,beltY,cx,cy].join(',');
      const frame=(x,y,scale,angle,offset,opacity=1)=>({
        transform:`translate(-50%,-50%) translate(${x}px,${y}px) scale(${scale}) rotate(${angle}deg)`,
        offset,opacity
      });
      const dx=beltX-originX,dy=beltY-originY;
      const turn=i%2?1:-1;
      const frames=upwards?[
        frame(0,0,1.06,0,0),frame(dx+(col-3)*6,dy-40,.95,turn*18,.44),
        frame(dx,dy-14,finalSize/size,turn*12,.76)
      ]:[
        frame((col-3)*fRect.width*.061,-fRect.height,.86,turn*24,0,0),
        frame((col-3)*fRect.width*.041,-fRect.height*.55,1,turn*12,155/duration),
        frame(0,-fRect.height*.24,1,0,250/duration),
        {...frame(0,0,1,0,320/duration),easing:'cubic-bezier(.36,.14,.67,.47)'}
      ];
      frames.push(frame(dx,dy,finalSize/size,0,1));
      // The DOM and WebGL renderers use the same timeline, including
      // queued deliveries. No stationary copies waiting above the board.
      const animation=wrap.animate(frames,{duration,fill:'forwards'});
      animation.startTime=slot.atMs-duration;
    });
  }

  // Authoritative MissionTracker initialized BEFORE board & 3D runtime (fixes Bug #1, #2, #3, #4!)
  function restored(m){
    return Math.max(dawn(m).won,(club.resume?.bossWave||1)-1,club.repaired||0);
  }
  function readMission(saved=club){
    const m=new MissionTracker(saved.bossWave,saved);
    if(saved.chain){
      m.comboMeter=Math.max(0,Math.min(100,saved.chain.meter|0));
      m.comboX2Moves=Math.max(0,Math.min(3,saved.chain.doubles|0));
      m.valveBoostCharges=Math.max(0,Math.min(2,saved.chain.boosts|0));
    }
    return m;
  }
  let mission=session.mission=readMission();
  function recover(){
    if(!mission.completed&&mission.movesLeft===0){
      club.tray=null;
      mission.retryMission();
      persistMissionToClub();
    }
  }

  recover();
  if(!keepState && !opts.skipNamePicker)openNamePicker(true);
  // Boot the single-view clickable 3D Candy Club Diorama
  const rt = await createCandyDioramaRuntime(viewportEl, initSz.w, initSz.h, quality, {
    onHover() {},
    onLand: ()=>audio.sfx('land'),
    onClick: handleDioramaClick,
    onPortalAbsorb() {
      club.portalSent++;
      club.save();
      if (club.portalSent >= 10) unlockBadge('portal', 'Portāla sūtījums (10 konfektes)');
    }
  });
  if (!rt || session.closed || active !== session) { rt?.dispose(); return session; }
  session.rt = rt;
  rt.resize(viewportEl.clientWidth,viewportEl.clientHeight,root.classList.contains('is-narrow'));
  session.palette = club.dawnPalette===1 ? 1 : 0;
  session.savePalette = choice => {
    session.palette = club.dawnPalette = choice;
    club.save();
    rt.setDawn(restored(mission),choice);
  };
  rt.setDawn(restored(mission),session.palette);
  rt.setGoldenKoiUnlocked?.(!!club.aquariumStarFishUnlocked);
  rt.setLevelMission(mission.level, mission.spec.bossGoal, mission.spec.fishGoal, mission.bossHits, mission.fishFed, mission.missionToken, mission.valvePressure);
  if (session.nightMode) toggleNight(true);

  // Boot the Enhanced Konfektes 2 Match-3 Engine with EXACT Level 1 color count BEFORE board init!
  const board = new KonfektesBoard(boardCv, {
    pointsMultiplier: () => session.activeSwapMult || 1,
    order:()=>mission.spec.quest,
    realm:()=>realmFor(mission.level),
    ice:()=>mission.ice,
    wantsFish: () => mission.spec.quest?.order==='fish' || (!mission.spec.quest && mission.fishFed < mission.spec.fishGoal),
    plan: mission.spec.plan,
    blocked: () => mission.completed || !!mission.retryCard || !scrimEl.hidden,
    activeColors: mission.spec.colors,
    isMuted: () => audio.sfxMuted,
    onSwapCommit() {
      root.querySelector('.mx-arrival')?.remove();
      club.tray=null;
      const c = mission.commitSwap();
      session.activeSwapMult = c.x2Mult;
      refreshHud();
    },
    onBlend(mix) {
      if(!(club.recipes&(1<<mix))){
        club.recipes|=1<<mix;
        club.addReward(50,60);
      }
      rt.triggerReaction('portal_click',1);
      audio.sfxPortalWhoosh();
    },
    onChuteDrop(candies) {
      animateBoardDrops(candies);
    },
    onMatch(ev) {
      if(scenery?.id===4)audio.sfx('chime'+Math.min(4,ev.combo||1));
      const before=mission.progress;
      const mRes = mission.applyMatch(ev, mission.missionToken);
      if (mRes.ignored) return;
      if(mission.progress>before && board.liquids){
        if(board.liquids.hot)audio.sfxBrew();
        else audio.sfxWaterPlop();
      }

      if(!board.portalSpent && !mission.completed) {
        mission.charge+=ev.count;
        if(mission.charge>=15&&!board.pendingBeam){
          board.pendingBeam=true;
          if(scenery && !board.reduced && !root.querySelector('.mx-pulse')){
            const pulse=document.createElement('div');
            pulse.className='mx-pulse';
            pulse.addEventListener('animationend',()=>pulse.remove(),{once:true});
            stageEl.append(pulse);
          }
          rt.triggerReaction('portal_click',1);
          audio.sfxPortalWhoosh();
        }
        mission.charge%=15;
      }
      if(mission.completed)board.pendingBeam=false;
      const earnedPts = ev.points;
      if (mRes.comboX2Triggered) {
        board.layer?.celebrate();
        club.addReward(25, 45);
        audio.sfxCoin();
      }

      const coinAdd = Math.max(3, Math.round(earnedPts / 75));
      club.addReward(coinAdd, Math.round(coinAdd * 1.4));

      if (ev.strawberries > 0) {
        club.strawberries = Math.min(club.strawberryGoal, club.strawberries + ev.strawberries);
        if (club.strawberries >= club.strawberryGoal) {
          unlockBadge('cafe', 'Kāmja zemeņu recepte');
          club.addReward(40, 80);
          club.strawberries = 0;
          showToast('🍓 Kāmja Zemeņu Recepte pabeigta! (+40 🍬)');
        }
      }
      if (ev.fishCount > 0) {
        club.inv.gummyFish = (club.inv.gummyFish || 0) + 1;
        club.catSatiety = Math.min(100, club.catSatiety + 12 * ev.fishCount);
      }
      if (mRes.fishJustCompleted && (!mission.spec.quest||mission.spec.quest.order==='fish')) {
        club.addReward(mRes.fishRewardCoins, mRes.fishRewardXp);
        unlockBadge('fish', 'Visas zivtiņas paēdušas!');
        showToast(`🐟 Akvārija mērķis sasniegts! (+${mRes.fishRewardCoins} 🍬)`);
      }
      if (!mission.spec.quest && mRes.bossJustCompleted && !mRes.levelJustCompleted) {
        showToast('Bosa katls pilns! Pabeidz zivju barošanu akvārijā!');
      }
      if (board.score >= 1000) unlockBadge('pc', 'Konfekšu meistars (1000+)');
      if (ev.combo >= 3) unlockBadge('combo', 'Saldais Kombo (x3+)');

      // Immediate (< 150ms) authoritative visual sync: aquarium pellets, boiler pressure, boss hits!
      if (mRes.fishDelta > 0) {
        audio.sfxWaterPlop();
        rt.dropAquariumFood?.(Math.min(4, mRes.fishDelta));
      }
      if (mRes.bossDelta > 0) audio.sfxBoilerClang();
      rt.syncMissionVisuals?.({
        ...mission.getSnapshot(),
        bossDelta: mRes.bossDelta,
        fishDelta: mRes.fishDelta,
        valveSurge: mRes.valveSurge
      });

      // Targeted event-driven Match-3 -> 3D Candy Club Bridge (ONLY relevant actors react!)
      const primaryType = ev.fishCount > 0 ? 'fish' : (ev.strawberries > 0 ? 'strawberry' : 'jelly');
      window.dispatchEvent(new CustomEvent('candyMatch', {
        detail: {
          type: primaryType,
          count: ev.count,
          combo: ev.combo,
          strawberries: ev.strawberries || 0,
          fishCount: ev.fishCount || 0,
          bossDelta: mRes.bossDelta,
          fishDelta: mRes.fishDelta
        }
      }));

      // Record into Karameļu darbnīca separate leaderboard
      if (session.playerName && session.playerName!=='Viesis') {
        const res = recordClubScore(session.playerName, board.score, earnedPts, board.maxCombo, club.level,mission.level,board.score-session.stageBase);
        paintLeaderboard(res.rows);
        if (res.climbed && session.lastRank!==99 && res.rank < session.lastRank) {
          session.lastRank = res.rank;
          rt.triggerReaction('overtake', ev.combo + 1);
          showToast(res.rank === 1 ? `🏆 ${session.playerName} ieņem 1. VIETU!` : `🚀 ${session.playerName} pakāpās uz #${res.rank}!`);
        }
      }

      persistMissionToClub();
      refreshHud();
      if (mRes.levelJustCompleted) handleMissionCompleted(mRes);
    },
    onTurnEnd() {
      const missed=mission.spec.quest?`${mission.spec.quest.name} ${mission.progress}/${mission.spec.quest.goal}`:`${mission.level}. līmenis`;
      const te = mission.checkTurnEnd();
      if (te.retry) {
        session.stageBase=board.score;
        club.tray=null;
        persistMissionToClub();
        rt.setLevelMission(mission.level, mission.spec.bossGoal, mission.spec.fishGoal, 0, 0, mission.missionToken, 0);
        board.resetForLevel(mission.spec.colors, mission.spec.plan);
        refreshHud();
        const card=mission.retryCard=document.createElement('div');
        card.className='mx-victory';
        card.setAttribute('role','status');
        card.innerHTML=`<div><strong>Gājieni beidzās</strong><small>${missed}</small>
          <button type="button" data-retry>Mēģināt vēlreiz</button></div>`;
        boardCv.parentNode.append(card);
        card.querySelector('[data-retry]').onclick=()=>{
          mission.retryCard=null;
          card.remove();
          audio.sfxClick();
        };
      } else if(!mission.completed) {
        club.tray=board.snapshot(session.playerName,mission.level);
        club.tray.base=session.stageBase;
        refreshHud();
        persistMissionToClub();
      }
    }
  });
  session.board = board;
  if(mission.completed)showResult(club.earned||club.stars[mission.level]||1);
  if(!mission.completed) board.restore(club.tray,session.playerName,mission.level);
  session.stageBase=Math.min(board.score,club.tray?.base||0);
  loadKonfektesSprites().then(sp=>{
    if (session.closed) return;
    board.layer = rt.state.boardLayer = mountCandyLayer(rt,board,boardDockEl,sp);
  });
  audio.wake();

  // Wire rail, quick-bar, and window buttons
  root.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', () => {
    const act = btn.dataset.act;
    audio.sfxClick();
    if(['story','arcade','more'].includes(act) && !scrimEl.hidden){
      if(scrimEl.dataset.lock==='1'||!closeModal())return;
    }
    if (act === 'story' && (!board.busy || mission.completed)) diary();
    else if (act === 'more') tools.more(club,fpsCap);
    else if (act === 'fpscap') {
      fpsCap = fpsCap === 60 ? 30 : 60;
      saveFpsCap(fpsCap);
      refreshHud();
    } else if (act === 'draw') talk('wizard_cat');
    else if (act === 'shop') openShopModal();
    else if (act === 'works') openModal(renderWorksModalHtml(items), (el) => {
      el.querySelector('[data-open-draw]')?.addEventListener('click', () => openArtStudio(null));
    });
    else if (act === 'arcade') { session.boardOpen = !session.boardOpen; refreshHud(); }
    else if (act === 'rating') openRatingModal();
    else if (act === 'rating-modal') { session.lbOpen = false; refreshHud(); openRatingModal(); }
    else if (act === 'rating-close') { session.lbOpen = false; refreshHud(); }
    else if (act === 'player') openNamePicker(false);
    else if (act === 'night') toggleNight();
    else if (act === 'badges') openModal(renderBadgesModalHtml());
    else if (act === 'feed-cat') feedOrangeCat();
  }));

  root.querySelectorAll('[data-win]').forEach((btn) => btn.addEventListener('click', () => {
    const w = btn.dataset.win;
    audio.sfxClick();
    if (w === 'close') close();
    else if (w === 'max' || w === 'min') {
      const keep = scrimEl.classList.contains('is-entry')?null:{ nightMode: session.nightMode, boardOpen: session.boardOpen };
      const nextMount = w === 'max' ? null : (opts.miniMount || opts.mount);
      open({ ...opts, mount: nextMount, __keep: keep });
    }
  }));

  scrimEl.addEventListener('click', (e) => {
    if (e.target === scrimEl && scrimEl.dataset.lock !== '1') closeModal();
  });

  const onKeyDown = (e) => {
    if (session.closed) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'Escape') {
      if (!scrimEl.hidden) {
        if (scrimEl.dataset.lock !== '1') closeModal();
        return;
      }
      if (!opts.mount) close();
      return;
    }
    if (!scrimEl.hidden || e.repeat) return;
    if (e.code === 'KeyN') toggleNight();
  };
  const onStorage = (e) => {
    if (e.key === 'rgCandyClubRatingV1' || e.key === 'minkaGalleryBadgesV1') refreshHud();
  };

  let lastStepAt = 0, lastSimAt = performance.now(), secStart = performance.now(), secFrames = 0, curFps = fpsCap, fpsShownAt = 0;

  function stepFrame(nowMs, fromRaf = false) {
    const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastSimAt) * 0.001));
    lastSimAt = nowMs;
    if (session.boardOpen || board.busy) board.update(dt, nowMs);
    const ms = rt.renderFrame(nowMs, dt, fromRaf);
    syncBubbles(nowMs);
    return ms;
  }

  function tick(now) {
    session.rafId = 0;
    if (session.closed || session.paused || document.hidden || scrimEl.classList.contains('is-entry')) return;
    const resting = !scrimEl.hidden && !board.busy;
    const minInt = resting ? 100 : fpsCap === 30 ? 32.5 : 14.0;
    if (!lastStepAt || now - lastStepAt >= minInt) {
      lastStepAt = now;
      stepFrame(now, true);
      secFrames++;
      if (now - secStart >= 1000) {
        curFps = Math.round((secFrames * 1000) / (now - secStart));
        secFrames = 0; secStart = now;
      }
      if (now - fpsShownAt > 450) {
        fpsShownAt = now;
        if (fpsValEl) fpsValEl.textContent = `${curFps || fpsCap} FPS`;
        const tel = rt.getTelemetry();
        if (!resting && quality.adapt(tel.cpuMeanMs, fpsCap, tel.intervalMeanMs, true)) {
          const r = viewportEl.getBoundingClientRect();
          rt.resize(r.width || 960, r.height || 540,root.classList.contains('is-narrow'));
        }
      }
    }
    session.rafId = requestAnimationFrame(tick);
  }

  session.resume=()=>{
    if(session.closed||session.paused||document.hidden||session.rafId)return;
    lastSimAt=secStart=performance.now();
    secFrames=0;
    session.rafId=requestAnimationFrame(tick);
  };
  const onVis = () => {
    if (document.hidden && session.rafId) { cancelAnimationFrame(session.rafId); session.rafId = 0; audio.sleep(); }
    else if (!document.hidden && !session.closed && !session.paused) { audio.wake(); session.resume(); }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('storage', onStorage);
  document.addEventListener('visibilitychange', onVis);

  session.cleanupListeners = () => {
    if (session.rafId) { cancelAnimationFrame(session.rafId); session.rafId = 0; }
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('storage', onStorage);
    document.removeEventListener('visibilitychange', onVis);
    if(dock)delete dock.dataset.realm;
    board.layer?.dispose();
    board.dispose();
    rt.dispose();
  };

  window.__RG_GALLERY_DEBUG = {
    state: () => {
      const tel = rt.getTelemetry();
      return {
        ...tel,
        open: !session.closed,
        mode: 'single-view-diorama',
        playerName: session.playerName,
        boardOpen: session.boardOpen,
        boardScore: board.score,
        boardMoves: board.moves,
        movesLeft: mission.movesLeft,
        missionLevel: mission.level,
        missionToken: mission.missionToken,order:mission.spec.quest?.order,progress:mission.progress,charge:mission.charge,
        bossHits: mission.bossHits,
        bossGoal: mission.spec.bossGoal,
        fishFed: mission.fishFed,
        fishGoal: mission.spec.fishGoal,
        valvePressure: mission.valvePressure,
        goldenKoiUnlocked: !!club.aquariumStarFishUnlocked,
        boardColorsPresent: [...new Set(board.board.flat().filter(Boolean).map((c) => c.t))].sort(),
        coins: club.coins,
        level: club.level,
        fps: curFps,
        fpsCap,
        lbOpen: session.lbOpen,
        debugFpsVisible: fpsBtnEl ? !fpsBtnEl.hidden : false,
        rafActive: session.rafId !== 0,
        qualityTier: quality.tier,
        nightMode: session.nightMode,
        verticalSliceLoaded: rt.state.loaded,
        bakedRoomLoaded: true
      };
    },
    telemetry: () => rt.getTelemetry(),
    setPlayer: name=>selectPlayer(saveClubPlayer(name)),
    playMove: () => {
      const ok = board.playHintMove();
      stepFrame(performance.now(), false);
      return ok;
    },
    clickTarget: (kind) => { handleDioramaClick(kind); stepFrame(performance.now(), false); },
    setBoardOpen: (v) => { session.boardOpen = !!v; refreshHud(); stepFrame(performance.now(), false); },
    setNight: (on) => { toggleNight(!!on); stepFrame(performance.now(), false); },
    bossState: () => rt.getBossState(),
    missionState: () => mission.getSnapshot(),
    turnValve: () => { handleDioramaClick('boss_valve'); stepFrame(performance.now(), false); return mission.getSnapshot(); },
    getTargetScreenCoords: () => rt.getTargetScreenCoords?.() || {},
    teleportToBoss: (n = 1) => {
      const mRes = mission.applyMatch({ count: n, fishCount: 0, isBig: n >= 4 }, mission.missionToken);
      rt.syncMissionVisuals?.({ ...mission.getSnapshot(), bossDelta: mRes.bossDelta, fishDelta: 0 });
      persistMissionToClub();
      refreshHud();
      if (mRes.levelJustCompleted) handleMissionCompleted(mRes);
      stepFrame(performance.now(), false);
      return mission.getSnapshot();
    },
    step: (n = 1) => { for (let i = 0; i < n; i++) stepFrame(performance.now() + i * 16, false); },
    bench: (frames = 120) => {
      const samples = [];
      const t0 = performance.now();
      for (let i = 0; i < frames; i++) samples.push(stepFrame(performance.now() + i * 16, false));
      const total = performance.now() - t0;
      return {
        ...rt.getTelemetry(),
        frames, totalMs: +total.toFixed(2),
        cpuMeanMs: +(total / frames).toFixed(2), cpuP95Ms: pctFromArray(samples, 95), cpuP99Ms: pctFromArray(samples, 99),
        estFps: +(1000 / Math.max(0.01, total / frames)).toFixed(1)
      };
    },
    close: () => close()
  };

  refreshHud();
  if(session.pendingPick){
    const commit=session.pendingPick;
    session.pendingPick=null;
    commit();
  }
  if(scrimEl.hidden){
    stepFrame(performance.now(), false);
    session.resume();
  }

  return session;
}

export function close(silent = false) {
  if (!active) return;
  const s = active;
  active = null;
  s.closed = true;
  clearTimeout(s.toastTimer);
  clearTimeout(s.eventTimer);
  s.cleanupListeners?.();
  if (s.modalCleanup) { try { s.modalCleanup(); } catch {} s.modalCleanup = null; }
  s.winMgr?.unmount();
  s.root?.remove();
  if (!silent) audio.stop?.();
  else audio.sleep?.();
  window.__RG_GALLERY_DEBUG = {
    state: () => ({ open: false, rafActive: false }),
    close: () => close()
  };
}

export function isOpen() { return !!(active && !active.closed); }
export function refresh(nextOpts) {
  if (active && !active.closed) {
    open({ ...active.opts, ...(nextOpts || {}), __keep: { nightMode: active.nightMode, boardOpen: active.boardOpen } });
  }
}
export function pause(flag) {
  if (!active) return;
  active.paused=!!flag;
  if(!flag)active.resume?.();
  if (flag && active.rafId) { cancelAnimationFrame(active.rafId); active.rafId = 0; }
}
export function pose() {}
export function act(what, a) {
  if (what === 'night') window.__RG_GALLERY_DEBUG?.setNight(a);
}
export function bench(n = 60) { return window.__RG_GALLERY_DEBUG?.bench(n) || null; }
export function setFpsCap(cap) { fpsCap = cap === 30 ? 30 : 60; saveFpsCap(fpsCap); return fpsCap; }
export function setQuality(tier) { quality.setTier(tier); return quality.tier; }
export function stats() { return window.__RG_GALLERY_DEBUG?.state() || { open: false }; }

export default { open, close, isOpen, refresh, pause, pose, act, bench, setFpsCap, setQuality, stats };
