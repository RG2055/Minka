import {boardLifetime,releaseScenes} from './lifetime.js';
import {menuAt,MENUS,clues} from './flavors.js';
import { collect, faceSeed } from './recipe.js';
import { getShapeMask, CANDY_TYPES, FRUIT_BY_ID, FACES_PER_CUBE, getCubeLevelConfig, setActiveFruitPalette } from './constants.js';
import { PopAudio } from './audio.js';
import { Match3Engine } from './match3-engine.js';
import { WellPopStage3D } from './cat-stage-3d.js?v=20261221engine1';
import { CubeBoard3D } from './cube-board-3d.js';
import { ScreenJuiceFX } from './screen-juice-fx.js';
import { CocktailShowcase3D } from './cocktail-showcase-3d.js';
import { FruitSliceBonus } from './fruit-slice-bonus.js?v=20261221engine1';

const $ = id => document.getElementById(id);

const IS_EMBED = new URLSearchParams(location.search).get('embed') === '1';
const candyHost=IS_EMBED && parent!==window && new URLSearchParams(location.search).get('candy')==='1';
let candy=null;
function hostEvent(action,data={}){
  if(candyHost)parent.postMessage({type:'candy:'+action,...data},location.origin);
}
if (IS_EMBED) {
  document.body.classList.add('is-embed');
  if (new URLSearchParams(location.search).get('big') !== '1') {
    document.body.classList.add('is-mini');
  }
}

const canvas = $('gameCanvas');
const juiceCanvas = $('juiceCanvas');
const cocktailCanvas = $('cocktailCanvas');
const cocktailStageWrap = $('cocktailStageWrap');
const recipeStrip = $('recipeStrip');
const levelEl = $('hudLevel');
const scoreEl = $('hudScore');
const movesEl = $('hudMoves');
const movesBox = $('movesBox');
const comboBanner = $('comboBanner');
const wellBtn = $('wellBtn');
const wellCountBadge = $('wellCountBadge');
const wellMeterFill = $('wellMeterFill');
const trackStars = [$('trackStar1'), $('trackStar2'), $('trackStar3')];

const btnPlayer = $('btnPlayer');
const hudPlayerAva = $('hudPlayerAva');
const hudPlayerName = $('hudPlayerName');
const boosterHint = $('boosterHint');
const boosterHintText = $('boosterHintText');
const cubeStepper = $('cubeStepper');
const spinStreak = $('spinStreak');

const doorModal = $('doorModal');
const doorFaces = $('doorFaces');
const doorSub = $('doorSub');
const btnDoorClose = $('btnDoorClose');
const btnDoorContinue = $('btnDoorContinue');
const doorContAva = $('doorContAva');
const doorContName = $('doorContName');
const btnDoorAnon = $('btnDoorAnon');
const doorAnonAva = $('doorAnonAva');
const btnDoorFind = $('btnDoorFind');
const doorManualWrap = $('doorManualWrap');
const doorManualInput = $('doorManualInput');

const findModal = $('findModal');
const findInput = $('findInput');
const findList = $('findList');

const recordsModal = $('recordsModal');
const recordsList = $('recordsList');

const resultModal = $('resultModal');
const resultTitle = $('resultTitle');
const resultQuote = $('resultQuote');
const resultStats = $('resultStats');
const btnNextLevel = $('btnNextLevel');

const audio = new PopAudio();
let cocktail3D;

// ===== KONFEKTES-PARITY PLAYER & STORAGE LAYER =====
const PLAYER_KEY = 'minkaWellPopPlayerV1';
const BOARD_KEY = 'minkaWellPopBoardV1';
const BOOST_KEY = 'minkaWellPopBoostV1';
const PROG_PREFIX = 'minkaWellPopProgV1|';

const FALLBACK_ANIMALS = [
  { name: 'Anonīmais Kaķēns', emoji: '🐱' },
  { name: 'Anonīmā Lapsa', emoji: '🦊' },
  { name: 'Anonīmā Pūce', emoji: '🦉' },
  { name: 'Anonīmais Pingvīns', emoji: '🐧' },
  { name: 'Anonīmais Koala', emoji: '🐨' },
  { name: 'Anonīmais Delfīns', emoji: '🐬' },
];

let roster = { duty: [], all: [], animals: FALLBACK_ANIMALS, dayAnimal: FALLBACK_ANIMALS[0].name };
let activePlayer = '';
let hasEnteredOnce = false;
let recordsReturnTo = 'game'; // 'door' | 'game' | 'result'

let currentLevelNum = 1;
let cubeCfg = getCubeLevelConfig(1);
let currentFaceIdx = 0;
let faceCfg = cubeCfg.faces[0];
setActiveFruitPalette(faceCfg.fruits);

let faceProgress = 0;
let cubeScore = 0;
let faceTransitioning = false;
let bowlStarsEarned = 0;
let wellBoostersLeft = 1;
let armedBoost = null; // null | 'color' | 'hammer' | 'row' | 'hand'
let handFirstCell = null;
let levelEnded = false;
let fruitCounts = Object.create(null);
let goals = [];
let lastFaceScore = 0;
let savedCounts = {};
let mapPage = 0;
const modalOpen = () => !!document.querySelector('.modal.open');
const blocked = () => candy?.paused || levelEnded || faceTransitioning || engine.busy || cubeBoard.isSpinning || modalOpen();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fmt = n => n.toLocaleString('lv-LV');
const scenes = ['./assets/img/fruit_island_bg.jpg', '../../assets/candy/ui/map-w1.webp',
  '../../assets/candy/ui/map-w2.webp','../../assets/candy/ui/map-w3.webp','./assets/img/candy_world_bg.jpg'];

function updateLeaders() {
  const rows = candyHost ? (candy?.leaders || []).slice() : Object.entries(readJson(BOARD_KEY, {}) || {}).sort((a,b) => b[1].points-a[1].points);
  if (!rows.length && activePlayer) rows.push([activePlayer, {points:0}]);
  $('leaders').innerHTML = rows.slice(0,3).map(([name,d]) =>
    `<span><i></i><b>${esc(firstNameOnly(name))}<br>${fmt(+d.points || 0)}</b></span>`
  ).join('') || '<small>Tavs pirmais<br>rekords?</small>';
}

function drawMap(page) {
  mapPage = Math.max(0, Math.min(99, page));
  const start = mapPage * 10 + 1;
  const cfg = getCubeLevelConfig(start);
  const prog = loadProg(activePlayer);
  $('worldName').textContent = cfg.world.name;
  $('pageRange').textContent = start + ' – ' + (start + 9) + ' / 1000';
  $('prevMap').disabled = mapPage === 0;
  $('nextMap').disabled = mapPage === 99;
  $('mapModal').style.setProperty('--scene', 'url(' + scenes[cfg.worldIndex % scenes.length] + ')');
  const points = [[9,70],[28,77],[46,66],[64,75],[85,70],[91,32],[72,21],[53,30],[34,21],[14,29]];
  const path = 'M9 70 Q23 82 28 77 T46 66 T64 75 T85 70 Q98 64 91 32 Q86 18 72 21 T53 30 T34 21 T14 29';
  $('trail').innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
    <path d="${path}" stroke="#fff1d8" stroke-width="5"/><path d="${path}" stroke="#ee4978" stroke-dasharray="2 2"/></svg>` +
    points.map(([x,y],i) => {
      const n = start+i;
      const menu=MENUS[menuAt(n)];
      const badge=menu ? FRUIT_BY_ID[menu[1].split(' ')[0]].icon : '';
      const cls = n === currentLevelNum ? 'current' : n < prog.level || prog.stars[n] ? 'past' : '';
      return `<button title="${menu?.[0] || 'Līmenis '+n}" data-level="${n}" class="${cls}" style="left:${x}%;top:${y}%"
        ${n > prog.level && n !== currentLevelNum ? 'disabled' : ''}>
        ${i===9 ? '<img src="../../assets/candy/ui/crown-gold.webp" alt="">' : badge ? `<img src="${badge}" alt="${menu[0]}">` : ''}${n}
        <small>${'★'.repeat(Math.min(3,prog.stars[n] || 0))}</small></button>`;
    }).join('');
}
function openMap() {
  if (blocked() && !levelEnded) return;
  setArmedBoost(null);
  drawMap(Math.floor((currentLevelNum-1)/10));
  $('mapModal').classList.add('open');
}
$('btnMap').onclick = () => candy ? (!blocked() && hostEvent('map')) : openMap();
$('closeMap').onclick = () => $('mapModal').classList.remove('open');
$('prevMap').onclick = () => drawMap(mapPage-1);
$('nextMap').onclick = () => drawMap(mapPage+1);
$('currentMap').onclick = () => drawMap(Math.floor((currentLevelNum-1)/10));
$('trail').onclick = e => {
  const node = e.target.closest('button[data-level]');
  if (!node || node.disabled) return;
  $('closeMap').click();
  if (+node.dataset.level !== currentLevelNum || levelEnded) startLevel(+node.dataset.level);
};

function enterRecipe() {
  goals = faceCfg.goals.map(g => ({ ...g, got:0 }));
  faceProgress = 0;
  savedCounts = {...fruitCounts};
  lastFaceScore = cubeScore;
  comboBanner.classList.remove('pop');
  $('combo').textContent = '⚡ Kombo';
  const menu=faceCfg.menu;
  document.body.dataset.menu=menu || '';
  document.body.style.setProperty('--flavor',faceCfg.themeHex);
  const scene=menu ? './assets/'+(menu==='citrus'?'citrus-bg':menu)+'.webp' : scenes[cubeCfg.worldIndex % scenes.length];
  document.querySelector('.bg-ambient').style.setProperty('--scene','url('+scene+')');
  updateLeaders();
}

function flyFruit(item,fruit) {
  if (reduced.matches || document.querySelectorAll('.flying-fruit').length >= 5) return;
  const p = cubeBoard.cellToScreenNorm(item.r,item.c);
  const rect = canvas.getBoundingClientRect();
  const img = document.createElement('img');
  img.className = 'flying-fruit';
  img.alt = '';
  img.src = fruit.icon;
  const x = p.x*innerWidth, y = p.y*innerHeight;
  img.style.cssText = 'position:fixed;pointer-events:none;z-index:28;width:6vmin;left:calc(' + x + 'px - 3vmin);top:calc(' + y + 'px - 3vmin)';
  document.body.append(img);
  const dx = rect.x + rect.width * .76 - x, dy = rect.y + rect.height * .57 - y;
  const anim = img.animate([{transform:'scale(1.3)'},{transform:`translate(${dx*.5}px,${dy*.5-innerHeight*.14}px) rotate(110deg)`},
    {transform:`translate(${dx}px,${dy}px) rotate(245deg) scale(.27)`}],{duration:420,easing:'ease-in'});
  anim.onfinish = anim.oncancel = () => img.remove();
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

function writeJson(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

function isAnonName(name) {
  const n = String(name || '').trim();
  if (!n) return true;
  if (/^Anonīm(ā|ais) /i.test(n)) return true;
  return (roster.animals || []).some(a => a.name === n);
}

function firstNameOnly(name) {
  const clean = String(name || '').replace(/^Anonīm(ā|ais) /i, '').trim();
  if (!clean) return 'Anonīmi';
  return clean.split(/\s+/)[0];
}

function faceHtmlFor(name) {
  if (!name) return '🐾';
  const hit = (roster.duty || []).find(p => p.name === name) || (roster.all || []).find(p => p.name === name);
  if (hit && hit.face) return hit.face;
  const an = (roster.animals || []).find(a => a.name === name);
  if (an && an.emoji) return esc(an.emoji);
  const choices = ['🐬', '🦋', '🐳', '🐧', '🐨', '🐸', '🦊', '🐼', '🦉', '🐝', '🐙', '🐢', '🐯', '🐞', '🦄', '🐠'];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return choices[h % choices.length];
}

function loadProg(name) {
  const p = readJson(PROG_PREFIX + (name || '?'), null);
  if (!p || typeof p !== 'object') return { level: 1, points: 0, cocktails: 0, stars:{}, bestByLevel: {} };
  return {
    level: Math.min(1000,Math.max(1, +p.level || 1)),
    points: Math.max(0, +p.points || 0),
    cocktails: Math.max(0, +p.cocktails || 0),
    stars: p.stars || {},
    bestByLevel: p.bestByLevel && typeof p.bestByLevel === 'object' ? p.bestByLevel : {},
  };
}

function saveProg(name, prog) {
  if (!name) return;
  writeJson(PROG_PREFIX + name, prog);
}

function loadBoosts(name) {
  const all = readJson(BOOST_KEY, {}) || {};
  const b = all[name || '?'];
  if (!b || typeof b !== 'object') return { hammer: 2, row: 2, hand: 2 };
  return {
    hammer: Math.max(0, b.hammer == null ? 2 : +b.hammer),
    row: Math.max(0, b.row == null ? 2 : +b.row),
    hand: Math.max(0, b.hand == null ? 2 : +b.hand),
  };
}

function saveBoosts(name, b) {
  if (!name) return;
  const all = readJson(BOOST_KEY, {}) || {};
  all[name] = { hammer: Math.min(9, b.hammer), row: Math.min(9, b.row), hand: Math.min(9, b.hand) };
  writeJson(BOOST_KEY, all);
}

let playerBoosts = { hammer: 2, row: 2, hand: 2 };

function recordPlayerScore(levelNum, score, stars, blendedCocktail) {
  if (!activePlayer) return;
  const prog = loadProg(activePlayer);
  const k = String(levelNum);
  const prevBest = +prog.bestByLevel[k] || 0;
  const gain = Math.max(0, score - prevBest);
  if (gain > 0) {
    prog.bestByLevel[k] = score;
    prog.points += gain;
  }
  if (blendedCocktail) {
    prog.stars[k] = Math.max(prog.stars[k] || 0,stars);
    prog.level = Math.min(1000, Math.max(prog.level, levelNum + 1));
    prog.cocktails += 1;
  }
  saveProg(activePlayer, prog);

  const board = readJson(BOARD_KEY, {}) || {};
  const row = board[activePlayer] || { level: 1, points: 0, cocktails: 0, games: 0 };
  row.level = Math.max(row.level || 1, prog.level);
  row.points = Math.max(row.points || 0, prog.points);
  row.cocktails = Math.max(row.cocktails || 0, prog.cocktails);
  row.games = (row.games || 0) + 1;
  board[activePlayer] = row;
  writeJson(BOARD_KEY, board);
}

// ===== SYNC TO MINKA'S BOTTOM .mk-gtool TOOLBAR =====
function syncHostHud() {
  const b = playerBoosts;
  $('cntHammer').textContent = String(b.hammer);
  $('cntRow').textContent = String(b.row);
  $('cntHand').textContent = String(b.hand);
  document.querySelectorAll('.wp-btool').forEach(btn => {
    const k = btn.dataset.boost;
    btn.disabled = (b[k] || 0) <= 0 || levelEnded;
    btn.classList.toggle('is-armed', armedBoost === k);
  });

  if (IS_EMBED && window.parent !== window) {
    try {
      window.parent.postMessage({
        type: 'wellpop:hud',
        hud: {
          hammer: b.hammer,
          row: b.row,
          hand: b.hand,
          armed: armedBoost === 'hammer' || armedBoost === 'row' || armedBoost === 'hand' ? armedBoost : null,
          sfxOff: audio.muted,
          theme: 'soda',
          paused: !hasEnteredOnce || levelEnded || faceTransitioning || modalOpen(),
        },
      }, location.origin);
    } catch {}
  }
}

function setArmedBoost(kind) {
  if (kind && (!engine || blocked() || engine.gameOver)) return;
  if (kind && armedBoost === kind) {
    armedBoost = null;
    handFirstCell = null;
  } else if (kind === 'color') {
    if (wellBoostersLeft <= 0) return;
    armedBoost = 'color';
    handFirstCell = null;
  } else if (kind === 'hammer' || kind === 'row' || kind === 'hand') {
    if ((playerBoosts[kind] || 0) <= 0) return;
    armedBoost = kind;
    handFirstCell = null;
  } else {
    armedBoost = null;
    handFirstCell = null;
  }

  if (engine) {
    engine.selected = null;
    engine.hint = null;
    engine.idleMs = 0;
    cubeBoard.setSelection(null,null);
  }
  if (armedBoost) {
    audio.play('select', 0);
  }
  updateBoosterHintUI();
  updateBowlUI();
  syncHostHud();
}

function updateBoosterHintUI() {
  if (!armedBoost) {
    boosterHint.hidden = true;
    return;
  }
  const labels = {
    hammer: 'Pieskaries auglim',
    row: 'Izvēlies rindu, kuru notīrīt',
    hand: handFirstCell ? 'Izvēlies blakus augli' : 'Samaini divus augļus',
    color: 'Pieskaries auglim',
  };
  boosterHintText.textContent = labels[armedBoost] || '';
  boosterHint.hidden = false;
}

// ===== KONFEKTES "KAS SPĒLĒ?" DOOR, FIND & REKORDI UI =====
function paintPlayerPill() {
  hudPlayerAva.innerHTML = faceHtmlFor(activePlayer);
  hudPlayerName.textContent = activePlayer ? firstNameOnly(activePlayer) : 'Kas spēlē?';
  btnPlayer.title = activePlayer ? `Spēlē ${activePlayer}. Mainīt spēlētāju` : 'Kas spēlē?';
}

function renderDoor() {
  const duty = roster.duty || [];
  const animals = roster.animals && roster.animals.length ? roster.animals : FALLBACK_ANIMALS;
  const savedAnon = readJson(PLAYER_KEY, null);
  const anonCandidate = (activePlayer && isAnonName(activePlayer))
    ? activePlayer
    : (savedAnon && savedAnon.name && isAnonName(savedAnon.name) ? savedAnon.name : (roster.dayAnimal || animals[0].name));

  btnDoorClose.hidden = !hasEnteredOnce;

  let onDuty = false;
  if (duty.length) {
    doorFaces.innerHTML = duty.map((p, idx) => {
      const first = firstNameOnly(p.name);
      const dup = duty.some(x => x.name !== p.name && firstNameOnly(x.name) === first);
      const parts = p.name.split(/\s+/);
      const label = dup && parts[1] ? `${first} ${parts[1][0]}.` : first;
      if (p.name === activePlayer) onDuty = true;
      return `<button type="button" class="wp-face${p.name === activePlayer ? ' is-me' : ''}" data-s="${idx % 6}" data-pick="${esc(p.name)}" title="${esc(p.name)}"><i aria-hidden="true">${p.face || faceHtmlFor(p.name)}</i><span>${esc(label)}</span></button>`;
    }).join('');
    doorManualWrap.hidden = true;
    doorSub.textContent = 'Kas spēlē?';
  } else {
    doorFaces.innerHTML = '';
    doorManualWrap.hidden = false;
    doorSub.textContent = 'Kas spēlē?';
  }

  if (activePlayer && !onDuty && activePlayer !== anonCandidate) {
    btnDoorContinue.hidden = false;
    doorContAva.innerHTML = faceHtmlFor(activePlayer);
    doorContName.textContent = `Turpināt: ${firstNameOnly(activePlayer)}`;
    btnDoorContinue.dataset.pick = activePlayer;
  } else {
    btnDoorContinue.hidden = true;
  }

  doorAnonAva.innerHTML = faceHtmlFor(anonCandidate);
  btnDoorAnon.dataset.pick = anonCandidate;
  btnDoorAnon.title = anonCandidate;
  btnDoorFind.hidden = duty.length === 0 && (roster.all || []).length === 0 && animals.length <= 1;
}

function renderFindList() {
  const board = readJson(BOARD_KEY, {}) || {};
  const duty = roster.duty || [];
  const all = roster.all || [];
  const animals = roster.animals && roster.animals.length ? roster.animals : FALLBACK_ANIMALS;
  const rowHtml = p => {
    const rec = board[p.name];
    const lv = rec ? `Līmenis ${rec.level}` : '';
    return `<button type="button" class="wp-prow" data-pick="${esc(p.name)}" data-q="${esc(p.name.toLocaleLowerCase('lv'))}"><i class="wp-ava">${p.face || faceHtmlFor(p.name)}</i><span>${esc(p.name)}</span><small>${lv}</small></button>`;
  };
  let html = '';
  if (duty.length) html += `<h4>Šodien maiņā</h4>${duty.map(rowHtml).join('')}`;
  if (all.length) html += `<h4>Visi kolēģi</h4>${all.map(rowHtml).join('')}`;
  html += `<h4>Anonīmi</h4><div class="wp-anon-grid">${animals.map(a => `<button type="button" class="wp-prow is-anon" data-pick="${esc(a.name)}" data-q="${esc(a.name.toLocaleLowerCase('lv'))}"><i class="wp-ava">${esc(a.emoji)}</i><span>${esc(firstNameOnly(a.name))}</span></button>`).join('')}</div>`;
  findList.innerHTML = html;
  findInput.value = '';
}

function renderRecords() {
  const board = readJson(BOARD_KEY, {}) || {};
  const rows = Object.entries(board)
    .map(([name, d]) => ({ name, level: +d.level || 1, points: +d.points || 0, cocktails: +d.cocktails || 0 }))
    .sort((a, b) => b.points - a.points || b.level - a.level);

  if (!rows.length) {
    recordsList.innerHTML = '<li class="wp-board-empty">Vēl nav rekordu — izspēlē pirmo kokteili! 🍹</li>';
    return;
  }
  const medals = ['🥇', '🥈', '🥉'];
  recordsList.innerHTML = rows.map((r, i) => `
    <li class="${r.name === activePlayer ? 'is-me' : ''}">
      <span>${medals[i] || `${i + 1}.`}</span>
      <div class="wp-board-who"><i class="wp-ava">${faceHtmlFor(r.name)}</i><span>${esc(firstNameOnly(r.name))}</span></div>
      <span>Līm. ${r.level}</span>
      <span>${r.points.toLocaleString('lv-LV')}</span>
    </li>
  `).join('');
}

function openDoor() {
  setArmedBoost(null);
  findModal.classList.remove('open');
  recordsModal.classList.remove('open');
  resultModal.classList.remove('open');
  renderDoor();
  doorModal.classList.add('open');
}

function openFind() {
  doorModal.classList.remove('open');
  recordsModal.classList.remove('open');
  renderFindList();
  findModal.classList.add('open');
  setTimeout(() => findInput.focus(), 40);
}

function openRecords(from = 'game') {
  recordsReturnTo = from;
  doorModal.classList.remove('open');
  findModal.classList.remove('open');
  resultModal.classList.remove('open');
  renderRecords();
  recordsModal.classList.add('open');
}

function choosePlayer(name) {
  const clean = String(name || '').trim();
  if (!clean) return;
  const isNewPlayer = clean !== activePlayer || !hasEnteredOnce;
  if (!isNewPlayer) { doorModal.classList.remove('open'); findModal.classList.remove('open'); return; }
  activePlayer = clean;
  if (isAnonName(clean)) {
    writeJson(PLAYER_KEY, { name: clean });
  }
  const prog = loadProg(activePlayer);
  playerBoosts = loadBoosts(activePlayer);
  paintPlayerPill();

  doorModal.classList.remove('open');
  findModal.classList.remove('open');
  recordsModal.classList.remove('open');

  audio._ensure();
  audio.startBgm();
  stage.unlockAudio();

  hasEnteredOnce = true;
  const qpLevel = Number(new URLSearchParams(location.search).get('level') || 0);
  const preview = !IS_EMBED && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  const startLv = preview && qpLevel >= 1 && qpLevel <= 1000 ? Math.floor(qpLevel) : prog.level;
  startLevel(startLv);
  // Start the original clip inside the player selection gesture for mobile audio.
  stage.setCatReaction('swivel_reveal');
  syncHostHud();
}

// ===== GAME UI HELPERS =====
function showBanner(text, colorHex = '#ffe566') {

  if(faceCfg.bottles && !faceTransitioning)return;
  comboBanner.textContent = text;
  comboBanner.style.color = colorHex;
  comboBanner.classList.remove('pop');
  void comboBanner.offsetWidth;
  comboBanner.classList.add('pop');
}

function getTotalFaces() {
  return (cubeCfg && cubeCfg.faces && cubeCfg.faces.length) || FACES_PER_CUBE;
}

function getBowlFraction() {
  const starsLeft = engine?.dropsRemaining || 0;
  const frac = (faceProgress + faceCfg.dropCount - starsLeft) / (faceCfg.targetCount + faceCfg.dropCount);
  return Math.min(1,(currentFaceIdx + frac) / getTotalFaces());
}

function renderCubeStepper() {
  cubeStepper.innerHTML = '<b>'+ (currentFaceIdx+1)+'/'+getTotalFaces()+'</b>' + cubeCfg.faces.map((fc,idx) =>
    `<i class="${idx < currentFaceIdx ? 'done' : idx === currentFaceIdx ? 'now' : ''}" title="${esc(fc.shortName)}"></i>`).join('');
  cubeStepper.setAttribute('aria-label', `Posms ${currentFaceIdx+1} no ${getTotalFaces()}`);
}

function getSortedRecipeFruits() {
  return Object.entries(fruitCounts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({ ...FRUIT_BY_ID[id], count }));
}

function renderRecipeStrip(list) {
  if (!list.length) {
    recipeStrip.style.display = 'none';
    return;
  }
  recipeStrip.style.display = 'flex';
  recipeStrip.innerHTML = list.map(f => `
    <span class="recipe-item" title="${f.name}">
      <img src="${f.icon}" alt="${f.name}" />
      <span>×${f.count}</span>
    </span>
  `).join('');
}

function updateBoosterButtonUI() {
  if (wellCountBadge) wellCountBadge.textContent = String(wellBoostersLeft);
  const canUse = wellBoostersLeft > 0 && !levelEnded;
  wellBtn.disabled = !canUse;
  wellBtn.classList.toggle('armed', canUse && armedBoost !== 'color');
  wellBtn.classList.toggle('targeting', canUse && armedBoost === 'color');
}

function updateBowlUI(accentHex = null) {
  const f = getBowlFraction();
  wellMeterFill.style.setProperty('--filled', f*100+'%');
  stage.vessel.setCharge(f, accentHex || faceCfg.themeHex);
  renderCubeStepper();
  trackStars.forEach((star,i) => star.classList.toggle('lit', f >= (i+1)/3));
  const count = Math.floor(f*3);
  if (count > bowlStarsEarned) audio.play('star', count);
  bowlStarsEarned = count;
  const dir = {down:'↓',up:'↑',right:'→',left:'←'}[faceCfg.gravityDir];
  $('goals').classList.toggle('multi', goals.length > 1 || !!faceCfg.dropCount);
  const next=goals.findIndex(g=>g.got<g.count);
  const shown=faceCfg.sequential ? [goals[next<0 ? goals.length-1 : next]] : goals;
  const order=faceCfg.sequential ? '<small>'+(next<0 ? goals.length : next+1)+'/'+goals.length+' ›</small>' : '';
  const drop=FRUIT_BY_ID[faceCfg.dropIcon];
  const mark=drop ? `<img src="${drop.icon}" alt="${drop.name}">` : '⭐';
  $('goals').innerHTML = order + shown.map(g => {
    const fruit = FRUIT_BY_ID[g.fruit];
    return `<span><img src="${fruit.icon}" alt="${fruit.name}">${g.got >= g.count ? '✓' : g.got+'/'+g.count}</span>`;
  }).join('') + (faceCfg.dropCount ? `<span>${mark}${engine.dropsRemaining || '✓'}${dir}</span>` : faceCfg.gravityDir !== 'down' ? dir : '');
  document.querySelector('.order').classList.toggle('boss',!!faceCfg.boss);
  if(faceCfg.bottles){
    $('goals').innerHTML='<span><img src="./assets/nectar.svg" alt="Pudeles">'+engine.opened+'/'+faceCfg.bottles+' ↑</span>';
  }
  $('goals').title = faceCfg.bottles ? 'Veido trijniekus blakus pudelēm, lai paceltu Muri līdz karogam.' : clues[faceCfg.mechanic] || (faceCfg.dropCount ? 'Nogādā zvaigzni līdz malai' : goals.map(g=>FRUIT_BY_ID[g.fruit].name).join(' + '));
  updateBoosterButtonUI();
}

function updateHUD() {
  if (!engine) return;
  levelEl.textContent = String(candy?.label ?? cubeCfg.level);
  scoreEl.textContent = fmt(candyScore(cubeScore + engine.score));
  const left = Math.max(0, faceCfg.moves - engine.moves);
  movesEl.textContent = String(left);
  movesBox.classList.toggle('low', left <= 4);
}

// Compare a whole cube with one Candy board, regardless of face count.
function candyScore(value){
  return candy ? Math.min(200000,Math.round(value/getTotalFaces())) : value;
}
function finishRecipe(won) {
  levelEnded = true;
  engine.gameOver = true;
  setArmedBoost(null);
  const left = Math.max(0, faceCfg.moves-engine.moves);
  const bonus = won ? left*250 + 2000 : 0;
  const total = cubeScore + engine.score + bonus;
  if(candy && won){
    scoreEl.textContent=fmt(candyScore(total));
    hostEvent('win',{score:candyScore(total)});
    return;
  }
  let reward = '';
  if (won) {
    const key = ['hammer','row','hand'][cubeCfg.level%3];
    if (playerBoosts[key] < 9) {
      playerBoosts[key]++;
      saveBoosts(activePlayer,playerBoosts);
      reward = ' · +1 ' + ({hammer:'Āmurs',row:'Rentgens',hand:'Roka'})[key];
    }
    recordPlayerScore(cubeCfg.level,total,3,true);
    stage.vessel.startBlending(getSortedRecipeFruits().slice(0,3).map(f=>f.hex));
    stage.setCatReaction('victory');
    audio.play('blend',0);
    scoreEl.textContent = fmt(total);
  }
  syncHostHud();
  const final = won && currentLevelNum === cubeCfg.maxLevels;

  resultTitle.textContent = won ? final ? 'Visas salas izietas!' : 'Smūtijs gatavs!' : 'Gājieni beidzās';
  resultQuote.textContent = won ? '★★★' : faceCfg.bottles ? 'Pudeles '+engine.opened+'/'+faceCfg.bottles : goals.filter(g=>g.got<g.count).map(g=>FRUIT_BY_ID[g.fruit].name+' '+g.got+'/'+g.count).join(' · ') || clues[faceCfg.mechanic] || 'Nogādā zvaigzni līdz malai';
  resultStats.innerHTML = `<div class="stat-big">${fmt(candyScore(total))}</div><div class="stat-sub">${won ? 'Bonuss +'+fmt(bonus)+reward : 'Līmenis '+(candy?.label ?? currentLevelNum)}</div>`;
  btnNextLevel.hidden = !won;
  btnNextLevel.textContent = final ? 'Karte' : 'Tālāk ▶';
  $('btnRetryLevel').textContent = won ? '↺ Vēlreiz' : '↺ Atkārtot posmu';
  cocktailStageWrap.style.display = won ? 'flex' : 'none';
  const recipe = getSortedRecipeFruits();
  renderRecipeStrip(won ? recipe : []);
  engine._after(() => {
    juiceFx.reset();
    resultModal.classList.add('open');
    if (won) {
      cocktail3D ??= new CocktailShowcase3D(cocktailCanvas);
      cocktail3D.showCocktail(recipe);
      audio.play('cocktail',0);
    }
  },won ? 950 : 300);
}

let pendingExtraMoves = 0;
let pendingCarryoverSpecials = 0;

function shouldTriggerSliceBonus(fromIdx, totalFaces) {
  return cubeCfg.wave.id === 'boss' && fromIdx === totalFaces - 2;
}

function advanceToNextCubeFace(forceSliceBonus = false) {
  if (faceTransitioning || levelEnded) return;
  const totalFaces = getTotalFaces();
  const fromIdx = currentFaceIdx;
  const nextIdx = fromIdx + 1;
  if (nextIdx >= totalFaces) return;

  faceTransitioning = true;
  setArmedBoost(null);
  engine.busy = true;
  if (cubeCfg.carryoverSpecials) {
    pendingCarryoverSpecials = Math.min(2, engine.countRemainingSpecials());
  } else {
    pendingCarryoverSpecials = 0;
  }
  cubeScore += engine.score + Math.max(0, faceCfg.moves - engine.moves) * 250;
  updateBowlUI(faceCfg.themeHex);

  showBanner('✓', '#9cffb4');
  audio.play('star', Math.min(3, fromIdx + 1));
  juiceFx.megaScreenSplash(faceCfg.themeHex);
  stage.vessel.impulse(0.95, faceCfg.themeHex);

  const rotateToNextFace = (bonusRes) => {
    if (levelEnded) return;
    const bonusMoves = (bonusRes && bonusRes.extraMoves) ? bonusRes.extraMoves : 0;
    pendingExtraMoves = bonusMoves;

    audio.play('cube_turn', 0);
    comboBanner.classList.remove('pop');
    if (spinStreak) spinStreak.classList.add('active');
    juiceFx.reset();
    const nextFaceCfg = cubeCfg.faces[nextIdx];
    stage.setFaceTheme(nextFaceCfg, cubeCfg.world, false);

    // Deterministic seeded next board matching cubeLevel + faceIdx
    const nextSeed = faceSeed(cubeCfg.level,nextIdx);
    cubeBoard.turnSide(cubeCfg.level,nextIdx,nextFaceCfg,pendingCarryoverSpecials,
      () => {
        audio.play('cube_lock', 0);
        currentFaceIdx = nextIdx;
        faceCfg = { ...nextFaceCfg, moves: nextFaceCfg.moves + pendingExtraMoves };
        pendingExtraMoves = 0;
        enterRecipe();
        wellBoostersLeft = 1;
        setActiveFruitPalette(faceCfg.fruits);
        engine.initBoard(nextSeed, {
          ...faceCfg,
          carryoverCount: pendingCarryoverSpecials,
          noDrop: true,
        });
        pendingCarryoverSpecials = 0;
        cubeBoard.setGridShape();
        cubeBoard.syncBoard(engine.board);
        updateBowlUI(faceCfg.themeHex);
        updateHUD();
        if (spinStreak) spinStreak.classList.remove('active');
        faceTransitioning = false;
        checkpoint();
        if (faceCfg.boss) showBanner('👑', '#ffed81');
        updateBowlUI(faceCfg.themeHex);
        syncHostHud();
      }
    );
  };

  // A skippable slicing round leads into the final boss stage.
  const runBonus = forceSliceBonus || shouldTriggerSliceBonus(fromIdx, totalFaces);
  engine._after(() => {
    if (levelEnded) return;
    if (runBonus) {
      showBanner('Sagriez augļus!', '#fde047');
      engine._after(() => {
        if (levelEnded) return;
        startFruitSliceBonus(faceCfg, fromIdx, rotateToNextFace);
      }, 420);
    } else {
      rotateToNextFace(null);
    }
  }, 420);
}

function checkLevelOutcome() {
  if (levelEnded || faceTransitioning || !engine) return;
  const totalFaces = getTotalFaces();
  const faceDone = faceProgress >= faceCfg.targetCount && engine.dropsRemaining <= 0;

  if (engine.busy) return;
  if (faceDone && currentFaceIdx < totalFaces-1) advanceToNextCubeFace();
  else if (faceDone || engine.moves >= faceCfg.moves) finishRecipe(faceDone);
}

function startLevel(num) {
  currentLevelNum = Math.max(1, Math.min(1000, Math.floor(num) || 1));
  cubeCfg = getCubeLevelConfig(currentLevelNum);
  const loaded=cubeBoard.prepareMenu(cubeCfg.faces);
  for (const f of loaded) stage.fruitTextures.set(f.id,cubeBoard.fruitTex.get(f.id));
  stage.vessel.loadChunkTextures(loaded);
  currentFaceIdx = 0;
  faceCfg = { ...cubeCfg.faces[0] };
  setActiveFruitPalette(faceCfg.fruits);

  faceProgress = 0;
  cubeScore = 0;
  pendingExtraMoves = 0;
  pendingCarryoverSpecials = 0;
  faceTransitioning = false;
  bowlStarsEarned = 0;
  wellBoostersLeft = 1;
  armedBoost = null;
  handFirstCell = null;
  levelEnded = false;
  fruitCounts = Object.create(null);
  enterRecipe();

  cocktail3D?.stop();
  sliceBonus.stop();
  resultModal.classList.remove('open');
  if (spinStreak) spinStreak.classList.remove('active');
  stage.vessel.clearBowl();
  stage.setWorldTheme(cubeCfg.world);
  stage.setFaceTheme(faceCfg, cubeCfg.world, true);
  cubeBoard.setCubeFaceAppearance(cubeCfg.faces, 0);

  // Deterministic seeded board so Level N (1..1000) is always consistent!
  const lvSeed = faceSeed(currentLevelNum,0);
  engine.initBoard(lvSeed, { ...faceCfg, noDrop: false });
  cubeBoard.setGridShape();
  cubeBoard.syncBoard(engine.board);
  updateBoosterHintUI();
  updateBowlUI(faceCfg.themeHex);
  updateHUD();
  syncHostHud();

  if (!stage.isSpeaking) stage.setCatReaction('idle');
}

function retryFace() {
  resultModal.classList.remove('open');
  levelEnded = false;
  cubeScore = lastFaceScore;
  fruitCounts = {...savedCounts};
  stage.vessel.clearBowl();
  enterRecipe();
  wellBoostersLeft = 1;
  engine.initBoard(faceSeed(currentLevelNum,currentFaceIdx),faceCfg);
  cubeBoard.setSelection(null,null);
  updateHUD();
  updateBowlUI();
  syncHostHud();
}

function fireColorBooster(originR, originC, targetColorIdx) {
  if (wellBoostersLeft <= 0 || !engine || engine.busy || engine.gameOver || levelEnded) return;
  const t = targetColorIdx != null ? targetColorIdx : engine.mostAbundantColor();
  const hex = CANDY_TYPES[t].hex;

  wellBoostersLeft -= 1;
  armedBoost = null;
  handFirstCell = null;
  updateBoosterHintUI();
  updateBoosterButtonUI();
  syncHostHud();

  const targets = [];
  for (let r = 0; r < engine.board.length; r++) {
    for (let c = 0; c < engine.board[r].length; c++) {
      if (engine._isNormalFruit(engine.board[r][c]) && engine.board[r][c].t === t) targets.push({ r, c });
    }
  }
  audio.play('special', 4);
  cubeBoard.spawnColorLinks(originR, originC, targets, hex);
  // Boss-cat Paw Push animation right as Barons Muris knocks the target fruit off the table!
  stage.setCatReaction('paw_push', { duration: 4.0, colorIdx: t });
  engine.triggerWellClear(t);
  updateBowlUI(hex);
}

function spendKonfektesBoost(kind) {
  playerBoosts[kind] = Math.max(0, (playerBoosts[kind] || 0) - 1);
  if(candy)hostEvent('spend',{kind});
  else saveBoosts(activePlayer, playerBoosts);
  armedBoost = null;
  handFirstCell = null;
  updateBoosterHintUI();
  syncHostHud();
}

let engine = null;

const stage = new WellPopStage3D(canvas, {
  onBowlSplash(fruitId) {
    const idx = Math.max(0, CANDY_TYPES.findIndex(f => f.id === fruitId));
    audio.play('liquid', idx);
  },
  onCatTap() {
    if (blocked()) return;
    if (!stage.isSpeaking) {
      stage.setCatReaction('speaking');
    }
    if (wellBoostersLeft) setArmedBoost('color');
  },
});

const cubeBoard = new CubeBoard3D({
  stage,
  onCellPointerDown(r, c) {
    audio._ensure();
    if (!engine || blocked()) return;

    if (doorModal.classList.contains('open') || findModal.classList.contains('open') || recordsModal.classList.contains('open')) return;

    const cell = engine.board[r]?.[c];
    if (!cell) return;
    engine.idleMs = 0;
    engine.hint = null;
    cubeBoard.setSelection(null,null);
    if (armedBoost === 'color') {
      if (engine._isNormalFruit(cell)) fireColorBooster(r, c, cell.t);
      return;
    }
    if (armedBoost === 'hammer') {
      if (cell && engine.useHammer(r, c)) {
        spendKonfektesBoost('hammer');
        showBanner('NOTĪRĪTS!', '#ffe866');
      }
      return;
    }
    if (armedBoost === 'row') {
      if (cell && engine.useRowBlast(r, c)) {
        spendKonfektesBoost('row');
        showBanner('LĪNIJAS LĀZERS!', '#70f0ff');
      }
      return;
    }
    if (armedBoost === 'hand') {
      if (!handFirstCell) {
        handFirstCell = { r, c };
        cubeBoard.setSelection(handFirstCell, null);
        audio.play('select', 0);
        updateBoosterHintUI();
        return;
      }
      const dist = Math.abs(handFirstCell.r - r) + Math.abs(handFirstCell.c - c);
      if (dist === 1) {
        if (engine.useFreeSwap(handFirstCell.r, handFirstCell.c, r, c)) {
          cubeBoard.setSelection(null, null);
          spendKonfektesBoost('hand');
          showBanner('BRĪVĀ APMAIŅA', '#9cff9e');
        }
        return;
      }
      handFirstCell = dist === 0 ? null : { r, c };
      cubeBoard.setSelection(handFirstCell, null);
      updateBoosterHintUI();
      return;
    }

    if (!engine._canSwap(cell)) return;
    if (engine.selected) {
      const dist = Math.abs(engine.selected.r - r) + Math.abs(engine.selected.c - c);
      if (dist === 1) {
        engine.trySwap(engine.selected.r, engine.selected.c, r, c);
        cubeBoard.setSelection(null, null);
        return;
      }
      if (dist === 0) {
        engine.selected = null;
        cubeBoard.setSelection(null, null);
        return;
      }
    }
    engine.selected = { r, c };
    audio.play('select', 0);
    cubeBoard.setSelection(engine.selected, null);
  },
  onCellDrag(r1, c1, r2, c2) {
    audio._ensure();
    if (!engine || blocked()) return;

    if (armedBoost === 'hand') {
      if (engine.useFreeSwap(r1, c1, r2, c2)) {
        cubeBoard.setSelection(null, null);
        spendKonfektesBoost('hand');
        showBanner('✋ BRĪVĀ ROKA!', '#9cff9e');
      }
      return;
    }
    if (armedBoost) return;
    engine.selected = null;
    engine.trySwap(r1, c1, r2, c2);
    cubeBoard.setSelection(null, null);
  },
  onCellTap(r, c) {
    audio._ensure();
    if (!engine || armedBoost || blocked()) return;
    const cell = engine.board[r]?.[c];
    if (cell?.bottle){
      cubeBoard.triggerJellyRipple(r,c);
      $('liftHint').textContent='Saliec 3 blakus pudelei';
      return;
    }
    if (cell && cell.s && !['bomb','crate','drop'].includes(cell.s)) {
      engine.tapSpecial(r, c);
      cubeBoard.setSelection(null, null);
    }
  },
});

cubeBoard.canInput = () => !blocked();
const juiceFx = new ScreenJuiceFX(juiceCanvas);
let spotlight=null, beamOrigin=null, impactBox=null;
if(!reduced.matches)import('../../../js/page/candy-impact.js?v=20261220spark1').then(m=>{
  spotlight=new m.CandyImpact();
}).catch(()=>{}); // The cube's 3D beams still work if the optional art is offline.

function highlightFruit(ev){
  const beam=beamOrigin;
  beamOrigin=null;
  if(!spotlight || reduced.matches || !ev.cleared.length)return;
  impactBox=cubeBoard.canvas.getBoundingClientRect();
  const spawn=ev.spawns[0];
  const hit=beam || spawn || ev.cleared[ev.cleared.length>>1];
  const source=beam ? ev.cleared.find(p=>p.r===hit.r && p.c===hit.c) : hit;
  const t=source?.t ?? ev.dominantColor;
  const pic=cubeBoard.fruitTex.get(faceCfg.fruits[t])?.image;
  if(!pic)return;
  const power=beam || ev.combo>=4 || spawn?.s==='bomb' ? 3 : ev.isSpecial || spawn || ev.combo>=2 ? 2 : 1;
  comboBanner.style.top=hit.r<=2?'79%':'18%';
  comboBanner.style.animationDelay=beam?'.20s':'';
  spotlight.start({x:hit.c,y:hit.r,pic,power,tint:[2,3,1,4,0][t],
    row:beam?.axis==='h'||beam?.axis==='both', col:beam?.axis==='v'||beam?.axis==='both',
    rows:engine.board.length,cols:engine.board[0].length});
}

function drawFruitImpact(dt){
  if(!spotlight?.current)return;
  spotlight.advance(dt);
  if(!spotlight.current || reduced.matches || faceTransitioning)return;
  const {ctx:g,w,h}=juiceFx;
  const box=impactBox;
  const x=box.left*w/innerWidth,y=box.top*h/innerHeight;
  const width=box.width*w/innerWidth,height=box.height*h/innerHeight;
  g.save();
  g.translate(x,y);
  g.beginPath();g.rect(0,0,width,height);g.clip();
  g.scale(width/engine.board[0].length,height/engine.board.length);
  spotlight.paint(g,1,1);
  g.restore();
  juiceFx._wasDirty=true;
}

let sliceBonusDoneCb = null;
const sliceBonus = new FruitSliceBonus({
  onWaveThrow() {
    audio.play('swap', 2);
    stage.setCatReaction('paw_push', { duration: 4.0 });
  },
  onBladeWhoosh() {
    audio.play('blade_whoosh', 0);
  },
  onIceSilly() {
    audio.play('clink', 0);
  },
  onFruitSliced(fruit, isGolden, normX, normY, comboCount) {
    const hex = isGolden ? '#fde047' : (fruit.hex || '#ff5a6e');
    audio.play(isGolden ? 'golden_slice' : 'slice', Math.min(8, comboCount));
    juiceFx.splashAt(normX, normY, hex, isGolden ? 1.55 : 1.05);
    fruitCounts[fruit.id] = (fruitCounts[fruit.id] || 0) + (isGolden ? 2 : 1);
    stage.addChoppedFruitToBlender(fruit.id, hex);
    stage.vessel.impulse(isGolden ? 0.95 : 0.45, hex);
    // Gently top up the 3D Blender fill (+3% visual charge per sliced fruit!)
    stage.vessel.setCharge(Math.min(1, getBowlFraction() + 0.03), hex);
  },
  onFinish(res) {
    if (res) {
      if (res.bonusScore > 0) {
        cubeScore += res.bonusScore;
        updateHUD();
        audio.play('star', res.sliced >= res.total ? 3 : 2);
      }
      if (res.freeBooster) {
        const keys = ['hammer', 'row', 'hand'];
        const pick = keys[(cubeCfg.level + currentFaceIdx) % 3];
        if (candy) {
          hostEvent('bonus',{kind:pick});
        } else {
          playerBoosts[pick] = Math.min(9, (playerBoosts[pick] || 0) + 1);
          saveBoosts(activePlayer, playerBoosts);
          syncHostHud();
        }
      }
    }
    const cb = sliceBonusDoneCb;
    sliceBonusDoneCb = null;
    if (cb) cb(res);
  },
});

function startFruitSliceBonus(fCfg, fIdx, onComplete) {
  sliceBonusDoneCb = onComplete || null;
  stage.setCatReaction('paw_push', { duration: 4.0 });
  sliceBonus.start(fCfg, fIdx);
}

try {
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
  const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
  if (/Intel|HD Graphics/i.test(rendererStr)) stage.setQuality('60fps');
} catch {}

engine = new Match3Engine({
  onEvent(ev) {
    if (!engine) return;
    if (ev.type === 'board_init' || ev.type === 'refill' || ev.type === 'shuffle') {
      cubeBoard.syncBoard(engine.board);
      if (ev.type === 'board_init') {
        spotlight?.reset();
        beamOrigin=null;
        comboBanner.style.top="";
        comboBanner.style.animationDelay="";

        cubeBoard.soda.reset(engine.sodaHeight(),currentFaceIdx);
        cubeBoard.hero.reset(!!faceCfg.bottles);
        const tip=clues[faceCfg.mechanic];
        $('liftHint').hidden=!faceCfg.bottles && !tip;
        if(tip)$('liftHint').textContent=tip;
        if(faceCfg.bottles) $('liftHint').textContent='Saliec 3 blakus pudelei';
      }
      if (ev.type === 'shuffle') showBanner('SAMAINĪTS!', '#9ce8ff');
      updateHUD();

    } else if (ev.type === 'swap_commit') {
      if(!faceCfg.bottles)$('liftHint').hidden=true;
      audio.play('swap', 0);
      updateHUD();
    } else if (ev.type === 'swap_invalid') {
      audio.play('no', 0);
    } else if (ev.type === 'bottle_open') {
      audio.play('fizz',engine.opened);
      stage.setCatReaction(engine.opened===engine.bottles ? 'victory' : 'paw_push');
      for(const {r,c} of ev.cells){
        cubeBoard.spawnExplosion(r,c,'#ffa331');
        cubeBoard.soda.splash(engine.sodaHeight(),c,true);
      }
      $('liftHint').textContent=engine.opened===engine.bottles ? 'Muris ir finišā!' : 'Pacel Muri līdz karogam!';
    } else if (ev.type === 'prism') {
      if(!beamOrigin)beamOrigin=ev;
      cubeBoard.spawnColorLinks(ev.r,ev.c,ev.targets,'#ffee88');
    } else if (ev.type === 'beam') {
      // A combo can report both axes, then report its constituent stripes again.
      // Keep the 3D beams only for other rows, or as the offline fallback.
      if(spotlight && !reduced.matches && (!beamOrigin || ev.axis==='both'))beamOrigin=ev;
      const covered=beamOrigin && (ev===beamOrigin ||
        (ev.axis==='h' && beamOrigin.axis!=='v' && ev.r===beamOrigin.r) ||
        (ev.axis==='v' && beamOrigin.axis!=='h' && ev.c===beamOrigin.c));
      if(!covered)cubeBoard.spawnBeam(ev.axis, ev.r, ev.c, ev.colorHex);
    } else if (ev.type === 'special_combo') {
      audio.play('special', 4);
      showBanner(ev.banner, CANDY_TYPES[ev.colorIdx].glow);
    } else if (ev.type === 'well_explosion') {
      showBanner(ev.banner, ev.colorHex);
    } else if (ev.type === 'ice_shatter') {
      for (const pt of ev.cells) cubeBoard.spawnIceShatter(pt.r, pt.c);
      updateBowlUI('#8cf2ff');
      if (stage.catState === 'idle') stage.setCatReaction('judge');
    } else if (ev.type === 'crate_break') {
      audio.play('boom', 1);
      for (const pt of ev.cells) {
        if(faceCfg.prop){
          if(faceCfg.hp===2)cubeBoard.spawnIceShatter(pt.r,pt.c);
          else cubeBoard.spawnExplosion(pt.r,pt.c,FRUIT_BY_ID[faceCfg.prop].hex);
          if(pt.destroyed && goals.some(g=>g.fruit===faceCfg.prop))flyFruit(pt,FRUIT_BY_ID[faceCfg.prop]);
          continue;
        }
        cubeBoard.spawnExplosion(pt.r, pt.c, '#d4a359');
        cubeBoard.spawnScorePopup(pt.r, pt.c, pt.destroyed ? '📦 +180' : '📦!', '#fde68a');
      }
      updateBowlUI('#f59e0b');
    } else if (ev.type === 'lock_break') {
      audio.play('clink', 2);
      for (const pt of ev.cells) {
        cubeBoard.spawnExplosion(pt.r, pt.c, '#e2e8f0');
        cubeBoard.spawnScorePopup(pt.r, pt.c, '🔓 +160', '#fef08a');
      }
    } else if (ev.type === 'drop_collect') {
      audio.play('star', 3);
      showBanner(faceCfg.dropIcon ? '+350' : '⭐ BLENDERĪ! +350', '#fde047');
      for (const pt of ev.cells) {
        cubeBoard.spawnExplosion(pt.r, pt.c, '#fde047');
        stage.addChoppedFruitToBlender(faceCfg.dropIcon || faceCfg.targetFruit || 'pineapple', '#fde047');
        stage.vessel.impulse(1.0, '#fde047');
      }
      updateBowlUI('#fde047');
    } else if (ev.type === 'syrup_spread') {
      audio.play('liquid', 1);
      cubeBoard.syncBoard(engine.board);
    } else if (ev.type === 'clear') {
      highlightFruit(ev);
      audio.play(ev.isSpecial ? 'special' : 'match', ev.combo - 1);
      const isMelonFace = faceCfg.mechanic === 'melon_splash';
      const power = (ev.isSpecial ? 1.55 : 0.95 + Math.min(0.75, (ev.combo - 1) * 0.24)) * (isMelonFace ? 1.25 : 1.0);

      let targetFruitHits = 0;
      for (let i = 0; i < ev.cleared.length; i++) {
        const item = ev.cleared[i];
        if (item.s === 'bomb') { cubeBoard.spawnExplosion(item.r,item.c,'#8dfdff'); continue; }
        const fruit = CANDY_TYPES[item.t % CANDY_TYPES.length];
        const hex = fruit.hex;
        fruitCounts[fruit.id] = (fruitCounts[fruit.id] || 0) + 1;
        if ((faceCfg.sequential ? goals.find(g=>g.got<g.count)?.fruit===fruit.id : goals.some(g => g.fruit === fruit.id && g.got < g.count)) && ++targetFruitHits <= 3) flyFruit(item,fruit);

        cubeBoard.spawnExplosion(item.r, item.c, hex);
        if (i < 4) engine._after(() => stage.addChoppedFruitToBlender(fruit.id, hex), 330 + i * 32);
        if (i === 0 || (ev.isSpecial && i === 1)) {
          const sn = cubeBoard.cellToScreenNorm(item.r, item.c);
          juiceFx.splashAt(sn.x, sn.y, hex, power * .7);
        }
      }
      if (!faceCfg.bottles && ev.combo === 4) juiceFx.megaScreenSplash(ev.colorHex);
      if (ev.cleared.length) {
        const mid = ev.cleared[(ev.cleared.length / 2) | 0];
        cubeBoard.triggerJellyRipple(mid.r, mid.c);
        cubeBoard.spawnScorePopup(mid.r, mid.c, `+${ev.points}`, ev.colorHex);
      }
      cubeBoard.syncBoard(engine.board);

      collect(goals,faceCfg.fruits,ev.cleared,ev.harvest,faceCfg.sequential);
      faceProgress = faceCfg.bottles ? engine.opened : goals.reduce((s,g)=>s+g.got,0);
      $('combo').textContent = ev.combo > 1 ? '⚡ '+ev.combo+'×' : '⚡ Kombo';
      updateBowlUI(ev.colorHex);

      if (ev.combo === 2) {
        showBanner('2× KOMBO', '#fde047');
        stage.shake = 0.09;
        if (stage.catState === 'idle') {
          stage.setCatReaction('judge', { duration: 4.0 });
        }
      } else if (ev.combo === 3) {
        showBanner('3× KOMBO!', '#6cf4ff');
        stage.shake = 0.14;
        if (stage.catState === 'idle') {
          stage.setCatReaction('paw_push', { duration: 4.0 });
        }
      } else if (ev.combo >= 4) {
        showBanner(`${ev.combo}× MEGA!`, '#f472b6');
        stage.shake = 0.18;
        if (stage.catState === 'idle') {
          stage.setCatReaction('victory', { duration: 4.0 });
        }
      }
      updateHUD();
    } else if (ev.type === 'turn_end') {
      checkLevelOutcome();
      checkpoint();

    }
  },
});

// ===== EVENT LISTENERS =====
wellBtn.addEventListener('click', () => {
  audio._ensure();
  setArmedBoost('color');
});

const btnPeekCube = $('btnPeekCube');
if (btnPeekCube) {
  btnPeekCube.addEventListener('click', () => {
    audio._ensure();
    if (blocked()) return;
    const next=(currentFaceIdx+1)%cubeCfg.faces.length;
    const carry=cubeCfg.carryoverSpecials ? Math.min(2,engine.countRemainingSpecials()) : 0;
    audio.play('cube_turn',0);
    cubeBoard.turnSide(cubeCfg.level,next,cubeCfg.faces[next],carry);
  });
}

document.querySelectorAll('.wp-btool').forEach(btn => {
  btn.addEventListener('click', () => {
    audio._ensure();
    setArmedBoost(btn.dataset.boost);
  });
});

$('btnCancelBoost').addEventListener('click', () => setArmedBoost(null));
btnPlayer.onclick = () => { if (!blocked()) candy ? hostEvent('who') : openDoor(); };
$('btnRecords').onclick = () => { if (!blocked()) candy ? hostEvent('records') : openRecords('game'); };
$('btnRestart').onclick = () => {
  if (!blocked()) $('restartModal').classList.add('open');
};
$('cancelRestart').onclick = () => $('restartModal').classList.remove('open');
$('confirmRestart').onclick = () => { $('cancelRestart').click(); startLevel(currentLevelNum); checkpoint(); };
const modalObserver = new MutationObserver(syncHostHud);
document.querySelectorAll('.modal').forEach(m=>modalObserver.observe(m,{attributeFilter:['class']}));
$('btnDoorRecords').addEventListener('click', () => openRecords('door'));
btnDoorClose.addEventListener('click', () => doorModal.classList.remove('open'));
btnDoorFind.addEventListener('click', openFind);
$('btnFindBack').addEventListener('click', openDoor);

$('btnRecordsBack').addEventListener('click', () => {
  recordsModal.classList.remove('open');
  if (recordsReturnTo === 'door') doorModal.classList.add('open');
  else if (recordsReturnTo === 'result') resultModal.classList.add('open');
});

$('btnResultRecords').addEventListener('click', () => candy ? hostEvent('map') : openRecords('result'));

$('btnDoorHero').addEventListener('click', ev => {
  const b = ev.currentTarget;
  b.classList.remove('is-boing');
  void b.offsetWidth;
  b.classList.add('is-boing');
  audio._ensure();
  audio.play('match', 2);
});

doorModal.addEventListener('click', ev => {
  const btn = ev.target.closest('[data-pick]');
  if (btn) choosePlayer(btn.dataset.pick);
});

findList.addEventListener('click', ev => {
  const btn = ev.target.closest('[data-pick]');
  if (btn) choosePlayer(btn.dataset.pick);
});

findInput.addEventListener('input', () => {
  const q = findInput.value.trim().toLocaleLowerCase('lv');
  findList.querySelectorAll('.wp-prow').forEach(b => {
    b.hidden = !!q && (b.dataset.q || '').indexOf(q) < 0;
  });
  findList.querySelectorAll('h4').forEach(h => {
    let n = h.nextElementSibling, any = false;
    while (n && n.tagName !== 'H4') {
      if (n.classList.contains('wp-anon-grid')) {
        if (n.querySelector('.wp-prow:not([hidden])')) any = true;
      } else if (!n.hidden) {
        any = true;
      }
      n = n.nextElementSibling;
    }
    h.hidden = !any;
  });
});

$('btnDoorManualGo').addEventListener('click', () => {
  const v = doorManualInput.value.trim();
  choosePlayer(v || btnDoorAnon.dataset.pick || FALLBACK_ANIMALS[0].name);
});
doorManualInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') $('btnDoorManualGo').click();
});

function toggleMuteState() {
  if(candy)return hostEvent('sound');
  const next = !audio.muted;
  audio.setMuted(next);
  stage.setMuted(next);
  $('btnMute').classList.toggle('is-muted', next);
  syncHostHud();
}

$('btnMute').addEventListener('click', toggleMuteState);

btnNextLevel.addEventListener('click', () => {
  audio._ensure();
  cocktail3D?.stop();
  if (currentLevelNum === cubeCfg.maxLevels) { openMap(); return; }
  startLevel(currentLevelNum + 1);
});

$('btnRetryLevel').addEventListener('click', () => {
  audio._ensure();
  cocktail3D?.stop();
  if (btnNextLevel.hidden) retryFace(); else startLevel(currentLevelNum);
  checkpoint();
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if ($('mapModal').classList.contains('open')) { $('closeMap').click(); return; }
    if ($('restartModal').classList.contains('open')) { $('cancelRestart').click(); return; }
    if (armedBoost) { setArmedBoost(null); return; }
    if (findModal.classList.contains('open')) { openDoor(); return; }
    if (recordsModal.classList.contains('open')) { $('btnRecordsBack').click(); return; }
    if (doorModal.classList.contains('open') && hasEnteredOnce) { doorModal.classList.remove('open'); return; }
  } else if ((e.key === 'm' || e.key === 'M') && document.activeElement.tagName !== 'INPUT') {
    toggleMuteState();
  }
});

// The parent owns storage. Keep only settled boards, with no animation state,
// renderer objects or transient piece IDs crossing the frame boundary.
function checkpoint() {
  if(!candy || !hasEnteredOnce || faceTransitioning || engine.busy || levelEnded)return;
  hostEvent('save',{state:{
    v:1,level:currentLevelNum,index:currentFaceIdx,cubeScore,fruitCounts,savedCounts,
    wellBoostersLeft,got:goals.map(g=>g.got),moves:engine.moves,score:engine.score,
    rng:engine._rngState,extra:faceCfg.moves-cubeCfg.faces[currentFaceIdx].moves,
    board:engine.board.map(row=>row.map(p=>p && {
      t:p.t,s:p.s,art:p.art,bottle:p.bottle,hp:p.hp,locked:p.locked,syrup:p.syrup,ice:p.ice
    }))
  }});
}
function resumeCube(s) {
  const fc=cubeCfg.faces[s?.index];
  const extra=s?.extra===2 && fc?.boss ? 2 : 0;
  if(!fc || s.v!==1 || s.level!==currentLevelNum || !Number.isInteger(s.index) ||
    !Number.isInteger(s.moves) || s.moves<0 || s.moves>=fc.moves+extra ||
    !Number.isInteger(s.score) || !Number.isInteger(s.cubeScore) || !Number.isInteger(s.rng) ||
    !Array.isArray(s.got) || s.got.length!==fc.goals.length ||
    !s.got.every((n,i)=>Number.isInteger(n) && n>=0 && n<=fc.goals[i].count) ||
    !Array.isArray(s.board) || s.board.length!==7 ||
    !s.board.every(row=>Array.isArray(row)&&row.length===10))return;
  const mask=getShapeMask(fc.shapeId);
  if(!s.board.every((row,r)=>row.every((p,c)=>!mask[r][c]?p===null:
    p && Number.isInteger(p.t) && p.t>=0 && p.t<fc.fruits.length &&
    ['','bomb','crate','drop','h','v','w','horn'].includes(p.s))))return;
  currentFaceIdx=s.index;
  faceCfg={...fc,moves:fc.moves+extra};
  cubeScore=s.cubeScore;
  fruitCounts={...s.savedCounts};
  enterRecipe();
  fruitCounts={...s.fruitCounts};
  setActiveFruitPalette(fc.fruits);
  stage.setFaceTheme(fc,cubeCfg.world,true);
  cubeBoard.setCubeFaceAppearance(cubeCfg.faces,currentFaceIdx);
  engine.initBoard(faceSeed(currentLevelNum,currentFaceIdx),{...faceCfg,noDrop:true});
  engine.board=s.board.map((row,r)=>row.map((p,c)=>p&&Object.assign(engine._makePiece(p.t,p.s,r,c),p)));
  engine.moves=s.moves;
  engine.score=s.score;
  engine._rngState=s.rng;
  engine.opened=engine.bottles-engine.board.flat().filter(p=>p?.bottle).length;
  engine.dropsRemaining=engine.board.flat().filter(p=>p?.s==='drop').length;
  wellBoostersLeft=s.wellBoostersLeft===1?1:0;
  goals.forEach((g,i)=>g.got=s.got[i]);
  faceProgress=fc.bottles?engine.opened:goals.reduce((sum,g)=>sum+g.got,0);
  cubeBoard.soda.reset(engine.sodaHeight(),currentFaceIdx);
  if(engine.moves&&!fc.bottles)$('liftHint').hidden=true;
  cubeBoard.setGridShape();
  cubeBoard.syncBoard(engine.board);
  updateBoosterButtonUI();
  updateHUD();
  updateBowlUI();
}
function syncInventory(d) {
  playerBoosts={...d.boosts};
  audio.setMuted(d.muted);
  stage.setMuted(d.muted);
  $('btnMute').classList.toggle('is-muted',d.muted);
  syncHostHud();
}
function enterCandy(d) {
  if(candy || !Number.isInteger(d.level) || d.level<1 || d.level>1000)return;
  candy={label:d.label,leaders:d.leaders,paused:false};
  activePlayer=d.player;
  roster.duty=[{name:activePlayer,face:d.avatar}];
  paintPlayerPill();
  doorModal.classList.remove('open');
  hasEnteredOnce=true;
  syncInventory(d);
  startLevel(d.level);
  if(d.state)resumeCube(d.state);
  stage.setCatReaction('swivel_reveal');
  // Browser audio must start from a real gesture inside this frame.
  window.addEventListener('pointerdown',()=>{
    audio._ensure();audio.startBgm();stage.unlockAudio();
  },{once:true,capture:true});
  // The host can retire its victory card only after the new scene has painted.
  candy.waitingForBoard = true;
  candy.catWaitUntil = performance.now() + 700; // A failed clip must not block play.
}

let sizeObserver,painted=0,lastTs=performance.now(),resumeCocktail=false
const lifetime=boardLifetime({
  tick:loop,
  pause(){
    stage.pauseCat()
    audio.ctx?.suspend().catch(()=>{})
    resumeCocktail=!!cocktail3D?.active
    cocktail3D?.stop()
    sliceBonus.suspend()
  },
  resume(){
    lastTs=performance.now()
    stage.resumeCat()
    if(!audio.muted)audio.ctx?.resume().catch(()=>{})
    if(resumeCocktail)cocktail3D?.start()
    sliceBonus.resume()
    cubeBoard.invalidate()
  },
  release(){
    cancelAnimationFrame(painted)
    modalObserver.disconnect()
    sizeObserver?.disconnect()
    cubeBoard.sizeObserver?.disconnect()
    if(cubeBoard.syncSize)window.removeEventListener('resize',cubeBoard.syncSize)
    sliceBonus.stop()
    cocktail3D?.stop()
    for(const el of [...Object.values(stage.catVideos||{}),audio.bgmEl,audio.voiceWell,audio.voiceFullLoop]){
      if(el){el.pause();el.removeAttribute('src');el.load()}
    }
    audio.ctx?.close().catch(()=>{})
    releaseScenes(stage,cubeBoard,cocktail3D)
    delete window.__rgCube
  }
})
if(candyHost) window.__rgCube={destroy:lifetime.destroy}
for(const view of [stage,cubeBoard]){
  view.renderer.domElement.addEventListener('webglcontextrestored',()=>{
    for(const tex of (view.fruitTex||view.fruitTextures)?.values()||[])if(tex.image)tex.needsUpdate=true
    if(view===stage)stage.pendingCatTexture=Object.values(stage.videoTexMap).find(t=>t.image===stage.catVideo)
    cubeBoard.invalidate()
  },{signal:lifetime.signal})
}

// ===== MINKA HOST <-> IFRAME BRIDGE =====
if (IS_EMBED) {
  window.addEventListener('message', ev => {
    if (ev.source !== parent || ev.origin !== location.origin) return;
    const d = ev && ev.data;
    if (!d || typeof d !== 'object') return;
    if (candyHost && d.type==='candy:start') {
      enterCandy(d);
    } else if (candy && d.type==='candy:inventory') {
      syncInventory(d);
    } else if(candy && d.type==='candy:pause'){
      candy.paused=d.paused;
      if(d.paused)setArmedBoost(null);
      lifetime.setCovered(!!d.paused);
    } else if (d.type === 'wellpop:toggle-sound') {
      toggleMuteState();
    } else if (d.type === 'wellpop:boost') {
      audio._ensure();
      setArmedBoost(d.kind);
    } else if (d.type === 'wellpop:set-mode') {
      document.body.classList.toggle('is-mini', !d.big);
      stage.resize();
      cubeBoard.resize();
      juiceFx.resize();
      spotlight?.reset();
    } else if (d.type === 'wellpop:roster' && d.roster) {
      roster = d.roster;
      if (!roster.animals || !roster.animals.length) roster.animals = FALLBACK_ANIMALS;
      paintPlayerPill();
      if (doorModal.classList.contains('open')) renderDoor();
      if (findModal.classList.contains('open')) renderFindList();
    } else if (d.type === 'wellpop:close') {
      lifetime.destroy();
    }
  },{signal:lifetime.signal});
  if (typeof ResizeObserver !== 'undefined') {
    sizeObserver = new ResizeObserver(() => {
      document.body.classList.toggle('is-mini', window.innerWidth < 680);
      stage.resize();
      cubeBoard.resize();
      juiceFx.resize();
      spotlight?.reset();
    });
    sizeObserver.observe(document.body);
  }
  if(candyHost)hostEvent('ready');
  else try { window.parent.postMessage({ type: 'wellpop:request-roster' }, location.origin); } catch {}
}

window.addEventListener('resize', () => {
  stage.resize();
  cubeBoard.resize();
  juiceFx.resize();
  spotlight?.reset();
},{signal:lifetime.signal});

// ===== BOOT: PREP 3D CUBE FACE 1 BEHIND KONFEKTES "KAS SPĒLĒ?" DOOR =====
stage.setWorldTheme(cubeCfg.world);
stage.setFaceTheme(faceCfg, cubeCfg.world, true);
cubeBoard.setCubeFaceAppearance(cubeCfg.faces, 0);
engine.initBoard(((currentLevelNum * 2654435761) ^ 0x9e3779b9) >>> 0, faceCfg.moves, faceCfg.iceCount || 0);
cubeBoard.syncBoard(engine.board);
stage.setCatReaction('idle');
paintPlayerPill();
enterRecipe();
if(!candyHost)renderDoor();
else $('btnResultRecords').textContent='Karte';
updateBowlUI(faceCfg.themeHex);
updateHUD();
syncHostHud();

let stageTime = 0;

let nextIdleGlance = 10.5;
function loop(now) {

  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  if (document.hidden || candy?.paused) return;
  if (modalOpen() || sliceBonus.active) {
    // The board may finish before the cat has finished the introduction.
    if (stage.isSpeaking) stage.update(dt);
    return;
  }
  if (engine.hint && engine.idleMs > (currentLevelNum <= 3 ? 3650 : 6800)) {
    engine.hint = null;
    engine.idleMs = 0;
    cubeBoard.setSelection(null,null);
  }
  if (!engine.busy && !engine.gameOver && !faceTransitioning && !armedBoost && !cubeBoard.isSpinning) {
    engine.idleMs += dt * 1000;
    if (engine.idleMs > (currentLevelNum <= 3 ? 1500 : 4700) && !engine.hint && !engine.selected) {
      engine.hint = engine.findHintMove(goals.filter(g=>g.got<g.count).map(g=>faceCfg.fruits.indexOf(g.fruit)).filter(t=>t>=0).slice(0,faceCfg.sequential?1:5));
      cubeBoard.setSelection(engine.selected, engine.hint);
    }
    if (stage.catState === 'idle') {
      nextIdleGlance -= dt;
      if (nextIdleGlance <= 0) {
        nextIdleGlance = 11.0 + Math.random() * 5.0;
        stage.setCatReaction('judge', { duration: 4.0 });
      }
    }
  }

  stageTime += dt;
  if (stageTime >= (stage.catState === 'idle' ? 1/24 : 1/40)) {
    stage.update(stageTime);
    stageTime = 0;
  }
  cubeBoard.update(dt);
  juiceFx.update(dt);
  drawFruitImpact(dt);
  if (candy?.waitingForBoard && (stage.catUniforms.uVideoReady.value >= 0 || now >= candy.catWaitUntil) &&
      faceCfg.fruits.every(id => cubeBoard.fruitTex.get(id)?.image)) {
    candy.waitingForBoard = false;
    painted=requestAnimationFrame(() => {
      hostEvent('playing');
      checkpoint();
    });
  }
}
lifetime.mount();
