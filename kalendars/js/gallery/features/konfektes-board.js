import { blends } from './royal-levels.js?v=20261214e2';
import { Liquids } from './liquids.js';
// Enhanced Konfektes 2.0 Match-3 Engine for Single-View 3D Candy Club.
// Reuses real Konfektes 2.0 Blender WebP sprites (assets/candy/d/*, s/*, nog/*) and
// the real Konfektes 2.0 cozy pentatonic WebAudio synth, enhanced with:
// - 7x7 high-readability board mixing Konfektes 2.0 & Candy Club items (Strawberry, Blue Star/Drop,
//   Gold Candy, Berry Donut, Orange Gummy Fish, Mint Pufs)
// - Striped (H/V), Wrapped Bomb (3x3), Color Bomb (5-in-a-row), Gummy Fish (2x2), and Special+Special combos
// - Zero-allocation FX pools (beams, shockwave rings, lightning arcs, shards, juicy combo callouts)
// - Idle-zero rendering (only steps Canvas2D while animating/hovering) + full dispose()
// - Emits matched candies straight into the 3D conveyor chute & triggers live background character reactions!

const wild=s=>s==='bomb'||s==='bean'||s==='bubble'||s==='sun';
const unmatchable=s=>s==='crate'||wild(s);
function sunCandy(){
  const cv=document.createElement('canvas');
  cv.width=cv.height=128;
  const g=cv.getContext('2d');
  g.translate(64,64);
  for(const [dy,col] of [[5,'#c64409'],[0,'#ffb409']]){
    g.beginPath();
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8, r=i%2?34:58;
      g.lineTo(Math.cos(a)*r,Math.sin(a)*r+dy);
    }
    g.closePath();g.lineWidth=5;g.lineJoin='round';g.strokeStyle=dy?col:'#fff3ac';g.stroke();g.fillStyle=col;g.fill();
  }
  const disk=g.createRadialGradient(-13,-18,0,0,0,36);
  ['#fffdf2','#fff884','#ffc400','#ff6600','#ef4200'].forEach((col,i)=>disk.addColorStop(i/4,col));
  g.beginPath();g.arc(0,0,34,0,Math.PI*2);g.fillStyle=disk;g.fill();g.stroke();
  g.beginPath();g.ellipse(-10,-19,14,6,-.52,0,Math.PI*2);g.fillStyle='#fffe';g.fill();
  return cv;
}
const COLS = 7;
const ROWS = 7;
const NUM_TYPES = 6;
const PENT_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

export const CANDY_TYPES = [
  { id: 'strawberry', label: 'Zemene',     color: '#ff3656', glow: '#ff8ea2', glb: 'konfekte_wrapped_berry.glb', sprite: 's/berry.webp?v=6' },
  { id: 'blue_star',  label: 'Zilā zvaigzne', color: '#2ea2ff', glow: '#9ae0ff', glb: 'konfekte_drop_blue.glb', sprite: 'd/p15.webp?v=1', spriteH: 'd/p15h.webp?v=1', spriteV: 'd/p15v.webp?v=1' },
  { id: 'gold_lemon', label: 'Zelta citrons', color: '#ffca28', glow: '#fff199', glb: 'konfekte_wrapped_gold.glb', sprite: 'd/p17.webp?v=1', spriteH: 'd/p17h.webp?v=1', spriteV: 'd/p17v.webp?v=1' },
  { id: 'pink_donut', label: 'Ogu virtulis',  color: '#ff52a8', glow: '#ffb3db', glb: 'konfekte_donut.glb', sprite: 'd/p14.webp?v=1', spriteH: 'd/p14h.webp?v=1', spriteV: 'd/p14v.webp?v=1' },
  { id: 'gummy_fish', label: 'Želejas zivtiņa', color: '#ff8a1f', glow: '#ffd088', glb: 'konfekte_jelly_pink.glb', sprite: 'nog/koro-tired.webp?v=1' },
  { id: 'mint_pufs',  label: 'Piparmētru Pufs', color: '#45d649', glow: '#b0ff9c', glb: 'konfekte_wrapped_mint.glb', sprite: 'nog/pufs-happy.webp?v=1' }
];

const CANDY_BASE = new URL('../../../assets/candy/', import.meta.url).href;
const CLUB_ICONS_BASE = new URL('../../../assets/club/icons/', import.meta.url).href;
const BOARD_HD_ICONS = [
  'strawberry.webp',
  'blue_star.webp',
  'yellow_lemon.webp',
  'pink_donut.webp',
  'orange_fish.webp',
  'green_jelly.webp'
];

// Procedural high-gloss 128px fallback pieces (instant frame-1 crispness, inspired directly by mood-gallery-pc.js)
function makeFallbackPiece(typeIdx) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const q = c.getContext('2d');
  const gloss = (pathFn, top, mid, rim) => {
    q.save(); q.shadowColor = 'rgba(0,0,0,0.28)'; q.shadowBlur = 8; q.shadowOffsetY = 5;
    q.fillStyle = rim; pathFn(); q.fill(); q.restore();
    const g = q.createRadialGradient(46, 36, 6, 64, 66, 66);
    g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, rim);
    q.fillStyle = g; pathFn(); q.fill();
    q.lineWidth = 3; q.strokeStyle = 'rgba(255,255,255,0.28)'; pathFn(); q.stroke();
  };
  const shine = (x, y, rx, ry) => {
    q.fillStyle = 'rgba(255,255,255,0.78)';
    q.beginPath(); q.ellipse(x, y, rx, ry, -0.55, 0, Math.PI * 2); q.fill();
  };
  if (typeIdx === 0) { // Strawberry
    gloss(() => {
      q.beginPath(); q.moveTo(64, 114); q.bezierCurveTo(18, 92, 16, 40, 44, 28);
      q.quadraticCurveTo(64, 22, 84, 28); q.bezierCurveTo(112, 40, 110, 92, 64, 114); q.closePath();
    }, '#ff9ab0', '#f02542', '#9c0a22');
    q.fillStyle = '#4ad44a';
    q.beginPath(); q.ellipse(64, 26, 28, 10, 0, 0, Math.PI * 2); q.fill();
    q.fillStyle = '#ffe58a';
    for (const [sx, sy] of [[48, 52], [64, 48], [80, 54], [44, 72], [62, 70], [78, 74], [56, 92], [72, 92]]) {
      q.beginPath(); q.ellipse(sx, sy, 3, 4.5, 0, 0, Math.PI * 2); q.fill();
    }
    shine(48, 44, 12, 6);
  } else if (typeIdx === 1) { // Blue Star
    gloss(() => {
      q.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 25 : 52, a = -Math.PI / 2 + i * Math.PI / 5;
        const px = 64 + Math.cos(a) * r, py = 66 + Math.sin(a) * r;
        if (i === 0) q.moveTo(px, py); else q.lineTo(px, py);
      }
      q.closePath();
    }, '#b8ecff', '#2b95ff', '#0b4fb8');
    shine(52, 48, 11, 6);
  } else if (typeIdx === 2) { // Gold Lemon / Candy
    gloss(() => { q.beginPath(); q.ellipse(64, 66, 48, 40, -0.25, 0, Math.PI * 2); }, '#fff8ba', '#ffd226', '#c97e00');
    shine(48, 46, 14, 6);
  } else if (typeIdx === 3) { // Pink Iced Donut
    gloss(() => { q.beginPath(); q.arc(64, 64, 50, 0, Math.PI * 2); q.arc(64, 64, 17, 0, Math.PI * 2, true); }, '#ffc6e2', '#ff4f9a', '#b8155a');
    shine(42, 34, 12, 6);
  } else if (typeIdx === 4) { // Orange Gummy Fish
    gloss(() => {
      q.beginPath(); q.ellipse(54, 66, 38, 28, 0, 0, Math.PI * 2);
      q.moveTo(86, 66); q.lineTo(116, 42); q.lineTo(112, 66); q.lineTo(116, 90); q.closePath();
    }, '#ffd994', '#ff8214', '#bd4400');
    q.fillStyle = '#331206'; q.beginPath(); q.arc(36, 60, 5, 0, Math.PI * 2); q.fill();
    q.fillStyle = '#fff'; q.beginPath(); q.arc(34, 58, 2, 0, Math.PI * 2); q.fill();
    shine(46, 48, 12, 5);
  } else { // Mint Jelly Pufs
    gloss(() => { q.beginPath(); q.roundRect(18, 20, 92, 88, 34); }, '#ccffb8', '#3dd442', '#138229');
    q.fillStyle = '#123818';
    q.beginPath(); q.arc(48, 62, 5.5, 0, Math.PI * 2); q.arc(80, 62, 5.5, 0, Math.PI * 2); q.fill();
    q.fillStyle = '#fff';
    q.beginPath(); q.arc(46, 60, 2, 0, Math.PI * 2); q.arc(78, 60, 2, 0, Math.PI * 2); q.fill();
    shine(44, 38, 13, 6);
  }
  return c;
}

function makeBombFallback() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const q = c.getContext('2d');
  const g = q.createRadialGradient(50, 42, 8, 64, 64, 52);
  g.addColorStop(0, '#80523c'); g.addColorStop(0.55, '#422218'); g.addColorStop(1, '#1d0d08');
  q.fillStyle = g; q.beginPath(); q.arc(64, 64, 48, 0, Math.PI * 2); q.fill();
  const cols = ['#ff3b6b', '#ffca28', '#45e052', '#38c6ff', '#ff70c8', '#b566ff'];
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996, r = 10 + Math.sqrt(i) * 8.5;
    q.fillStyle = cols[i % cols.length];
    q.beginPath(); q.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 6.2, 0, Math.PI * 2); q.fill();
  }
  q.fillStyle = 'rgba(255,255,255,0.55)';
  q.beginPath(); q.ellipse(46, 38, 14, 7, -0.6, 0, Math.PI * 2); q.fill();
  return c;
}

let spriteCachePromise = null;
let immediateFallbacks = null;
function ensureFallbacks() {
  if (!immediateFallbacks) immediateFallbacks = CANDY_TYPES.map((_, i) => makeFallbackPiece(i));
  return immediateFallbacks;
}

export function getCandySpriteCanvas(typeIdx) {
  const arr = ensureFallbacks();
  return arr[((typeIdx | 0) % NUM_TYPES + NUM_TYPES) % NUM_TYPES];
}

export function loadKonfektesSprites() {
  if (spriteCachePromise) return spriteCachePromise;
  const res = {
    base: ensureFallbacks().slice(),
    h: Array(NUM_TYPES).fill(null),
    v: Array(NUM_TYPES).fill(null),
    bomb: makeBombFallback(),
    shard: null
  };
  const loadOne = (rel, base = CANDY_BASE) => new Promise((resolve) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (!im.naturalWidth) { resolve(null); return; }
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
      const g = cv.getContext('2d');
      const k = Math.min(118 / im.width, 118 / im.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, (128 - im.width * k) / 2, (128 - im.height * k) / 2, im.width * k, im.height * k);
      // The WebPs have uneven transparent margins. Use the same alpha
      // threshold as the 3D relief and centre the visible shape only once.
      const pixels=g.getImageData(0,0,128,128).data;
      let left=128,top=128,right=-1,bottom=-1;
      for(let i=0;i<128*128;i++){
        if(pixels[4*i+3]<100)continue;
        const x=i%128,y=i>>7;
        left=Math.min(left,x);right=Math.max(right,x);
        top=Math.min(top,y);bottom=Math.max(bottom,y);
      }
      if(right>=0){
        const dx=(127-left-right)/2,dy=(127-top-bottom)/2;
        g.clearRect(0,0,128,128);
        g.drawImage(im,(128-im.width*k)/2+dx,(128-im.height*k)/2+dy,im.width*k,im.height*k);
      }
      resolve(cv);
    };
    im.onerror = () => resolve(null);
    im.src = base + rel;
  });
  const jobs = [];
  res.sun=sunCandy();
  jobs.push(loadOne('../bubble/hz-crate.webp').then(cv=>{res.crate=cv;}));
  for(const [id,path] of [['bean','coffee/tile-bean.webp'],['bubble','../bubble/b-blue.webp']])
    jobs.push(loadOne(path).then(cv=>{res[id]=cv||res.sun;}));
  // Load ALL 6 studio-HD glossy candy sprites + Rainbow Color Bomb from assets/club/icons/ (extracted from user's HD sheet!)
  CANDY_TYPES.forEach((t, idx) => {
    const hdFile = BOARD_HD_ICONS[idx];
    if (hdFile) jobs.push(loadOne(hdFile, CLUB_ICONS_BASE).then((cv) => { if (cv) res.base[idx] = cv; }));
    if (t.spriteH) jobs.push(loadOne(t.spriteH).then((cv) => { if (cv) res.h[idx] = cv; }));
    if (t.spriteV) jobs.push(loadOne(t.spriteV).then((cv) => { if (cv) res.v[idx] = cv; }));
  });
  jobs.push(loadOne('rainbow_bomb.webp', CLUB_ICONS_BASE).then((cv) => { if (cv) res.bomb = cv; }));
  jobs.push(loadOne('d/fx_shard.webp?v=1').then((cv) => { if (cv) res.shard = cv; }));
  spriteCachePromise = Promise.all(jobs).then(() => res);
  return spriteCachePromise;
}

// Cozy Konfektes 2.0 WebAudio synth (pentatonic marimba/bubble pop + sparkle chords)
class KonfektesAudio {
  constructor(isMutedFn) {
    this.isMuted = isMutedFn || (() => false);
    this.ctx = null;
    this.master = null;
    this.lastAt = Object.create(null);
  }
  mute(muted) {
    if(this.master)this.master.gain.value=muted?0:.28;
  }
  _ensure() {
    if (this.isMuted()) return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 6;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  _note(a, { f0, f1, delay = 0, dur = 0.14, vol = 0.25, type = 'sine', bell = false }) {
    const t0 = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + Math.min(0.05, dur));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
    if (bell) {
      const o2 = a.createOscillator(), g2 = a.createGain();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(Math.min(3400, f0 * 2.0), t0);
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.linearRampToValueAtTime(vol * 0.35, t0 + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.8);
      o2.connect(g2); g2.connect(this.master);
      o2.start(t0); o2.stop(t0 + dur + 0.02);
    }
  }
  play(kind, step = 0) {
    const a = this._ensure();
    if (!a) return;
    const now = performance.now();
    if (now - (this.lastAt[kind] || 0) < 36) return;
    this.lastAt[kind] = now;
    const st = Math.max(0, Math.min(PENT_HZ.length - 1, step | 0));
    const f = PENT_HZ[st];
    if (kind === 'select') {
      this._note(a, { f0: 540, f1: 760, dur: 0.05, vol: 0.16 });
    } else if (kind === 'no') {
      this._note(a, { f0: 290, f1: 200, dur: 0.09, vol: 0.18, type: 'triangle' });
      this._note(a, { f0: 225, f1: 168, delay: 0.06, dur: 0.10, vol: 0.15, type: 'triangle' });
    } else if (kind === 'match') {
      this._note(a, { f0: 175, f1: 98, dur: 0.055, vol: 0.18 });
      this._note(a, { f0: f * 0.72, f1: f * 1.03, dur: 0.15, vol: 0.28, bell: st >= 1 });
      if (st >= 2) this._note(a, { f0: Math.min(2637, f * 1.5), delay: 0.024, dur: 0.19, vol: 0.14, bell: true });
    } else if (kind === 'special') {
      const b = PENT_HZ[Math.min(5, st)];
      [b, b * 1.25, b * 1.5, b * 2].forEach((hz, i) => {
        this._note(a, { f0: Math.min(3136, hz), delay: i * 0.028, dur: 0.25, vol: 0.20, bell: true });
      });
    } else if (kind === 'portal') {
      this._note(a, { f0: 880, f1: 1320, dur: 0.14, vol: 0.12, bell: true });
    }
  }
  dispose() {
    if (this.ctx) { try { this.ctx.close(); } catch {} this.ctx = null; this.master = null; }
  }
}

export class KonfektesBoard {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.pointsMultiplier = opts.pointsMultiplier || (() => 1);
    this.onMatch = opts.onMatch || (() => {});
    this.onScore = opts.onScore || (() => {});
    this.onChuteDrop = opts.onChuteDrop || (() => {});
    this.wantsFish = opts.wantsFish;
    this.blocked = opts.blocked;
    this.ice=opts.ice;
    this.order=opts.order;
    this.realm=opts.realm;
    this.reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.orb=document.createElement('canvas');
    this.orb.width=this.orb.height=44;
    const bubble=this.orb.getContext('2d');
    const gloss=bubble.createRadialGradient(16,12,1,22,22,21);
    for(const [p,c] of [[0,'#fff'],[.21,'#ffd9f6'],[.55,'#ff6cad'],[.8,'#ef2988'],[1,'#ffdef7']])gloss.addColorStop(p,c);
    bubble.fillStyle=gloss;
    bubble.beginPath();bubble.arc(22,22,21,0,Math.PI*2);bubble.fill();
    this.onSwapCommit = opts.onSwapCommit || (() => {});
    this.onTurnEnd = opts.onTurnEnd || (() => {});
    this.audio = new KonfektesAudio(opts.isMuted);

    this.size = 420;
    this.pad = 10;
    this.cell = (this.size - this.pad * 2) / COLS;
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    this.well = document.createElement('canvas');
    this.well.width = this.well.height = this.size;
    this.plan = opts.plan || {};
    this.onBlend=opts.onBlend;
    this.sprites = { base: CANDY_TYPES.map((_, i) => makeFallbackPiece(i)), h: Array(NUM_TYPES).fill(null), v: Array(NUM_TYPES).fill(null), bomb: makeBombFallback() };
    loadKonfektesSprites().then((sp) => { if (!this.disposed) { this.sprites = sp; this.dirty = true; } });

    this.board = [];
    this.activeColors = Math.max(4, Math.min(NUM_TYPES, (opts.activeColors ?? NUM_TYPES) | 0));
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.moves = 0;
    this._turnActive = false;
    this.selected = null;
    this.hover = null;
    this.dragStart = null;
    this.busy = false;
    this.disposed = false;
    this.dirty = true;
    this.idleAt = performance.now();
    this.hint = null;
    this.shake = 0;

    // Active animations & zero-alloc FX pools
    this.swapAnim = null;      // { r1,c1,r2,c2, t, dur, revert }
    this.fallAnim = false;
    this.particles = [];
    this.beams = [];
    this.rings = [];
    this.bolts = [];
    this.floats = [];
    this.fishes = [];
    this.flashes = [];
    this.trails = [];

    this._initBoard();
    this._bindEvents();
  }

  _randType() { return (Math.random() * Math.max(4, Math.min(NUM_TYPES, this.activeColors | 0))) | 0; }

  setActiveColors(n = NUM_TYPES) {
    this.activeColors = Math.max(4, Math.min(NUM_TYPES, n | 0));
  }

  _paintWell() {
    this.trayRevision=(this.trayRevision||0)+1;
    const well = this.well.getContext('2d');
    well.fillStyle = '#101956';
    well.fillRect(0, 0, this.size, this.size);
    for (let r = 0; r < ROWS; r++) {
      const y = this.pad + r * this.cell + 1;
      for (let c = 0; c < COLS; c++) {
        if (this.holes.has(r*COLS+c)) continue;
        const x = this.pad + c * this.cell + 1;
        const light = (r + c) % 2;
        const glaze = well.createLinearGradient(x, y, x + 5, y + this.cell);
        glaze.addColorStop(0, light ? '#8dceff' : '#59acfa');
        glaze.addColorStop(.10, light ? '#267ec9' : '#115eaf');
        glaze.addColorStop(.83, light ? '#164b9e' : '#203584');
        glaze.addColorStop(1, '#102457');
        well.fillStyle = glaze;
        well.beginPath();
        well.roundRect(x, y, this.cell-2, this.cell-2, 10);
        well.fill();
        const cx=x+this.cell*.48, cy=y+this.cell*.60;
        const shade=well.createRadialGradient(cx,cy,3,cx,cy,24);
        shade.addColorStop(0,'#061428c9'); shade.addColorStop(1,'#06142800');
        well.fillStyle=shade; well.fill();
      }
    }

  }

  resetForLevel(colors = NUM_TYPES, plan = this.plan) {
    this.plan = plan;
    this.moves=0;
    this.fallAnim = false;
    this.pendingBeam=false;
    this.portalSpent=false;
    this.dragStart = this.hover = null;
    this.shake = 0;
    for (const pool of [this.particles,this.beams,this.rings,this.bolts,this.floats,this.fishes,this.flashes,this.trails]) pool.length = 0;
    this.setActiveColors(colors);
    this.selected = null;
    this.hint = null;
    this.swapAnim = null;
    this.busy = false;
    this._turnActive = false;
    this.combo = 0;
    this._initBoard();
    this.dirty = true;
  }

  _initBoard() {
    const mode=this.order?.()?.order;
    this.liquids=['lava','soda','honey','hive','ember'].includes(mode)?new Liquids(this,mode):null;
    this.flyFrom=null;
    this.holes = new Set(this.plan.holes);
    this.crates=new Set(mode==='cargo'?[...(this.ice?.()||[])].filter(([,hp])=>hp===2).map(([k])=>k):[]);
    this._paintWell();
    let seed = this.plan.seed ?? Math.floor(Math.random()*4294967296);
    // At most three colours are forbidden at any position. Four or more are available.
    for (let attempt=0; attempt<12; attempt++) {
      const grid = this.board = Array.from({length:ROWS},()=>Array(COLS).fill(null));
      for (let r=0; r<ROWS; r++) for (let c=0; c<COLS; c++) {
        if (this.holes.has(r*COLS+c)) continue;
        seed = (Math.imul(seed,1664525)+1013904223)>>>0;
        let t = Math.floor(seed*this.activeColors/4294967296);
        const left=grid[r][c-1]?.t, above=grid[r-1]?.[c]?.t;
        while ((t===left && grid[r][c-2]?.t===t) ||
               (t===above && grid[r-2]?.[c]?.t===t) ||
               (t===left && t===above && grid[r-1][c-1]?.t===t)) t=(t+1)%this.activeColors;
        grid[r][c]={t,s:'',ox:0,oy:0,sc:1,alpha:1,pulse:Math.random()*6.28};
      }
      for (const {key,s} of this.plan.specials || []) grid[Math.floor(key/COLS)][key%COLS].s=s;
      for(const k of this.crates)grid[Math.floor(k/COLS)][k%COLS].s='crate';
      if (this._findHintMove()) break;
      if (attempt===11) grid.flat().find(Boolean).s='bomb';
    }
    this.dirty=true;
  }

  snapshot(owner,level) {
    return {owner,level,turns:this.moves,score:this.score,cells:this.board.flat().map(cell=>cell?[cell.t,cell.s]:null)};
  }

  restore(data,owner,level) {
    if(data?.level!==level || !Array.isArray(data.cells) || data.cells.length!==ROWS*COLS)return;
    const valid=data.cells.every((cell,k)=>this.holes.has(k)?cell===null:
      Array.isArray(cell)&&Number.isInteger(cell[0])&&cell[0]>=0&&cell[0]<this.activeColors&&
      (this.crates.has(k)?cell[1]==='crate':['','h','v','w','fish'].includes(cell[1])||wild(cell[1])));
    if(!valid)return;
    const fresh=this.board;
    this.board=fresh.map((row,r)=>row.map((cell,c)=>{
      if(!cell)return null;
      const [t,s]=data.cells[r*COLS+c];
      return {...cell,t,s};
    }));
    if(this._findMatches().groups.length || !this._findHintMove())this.board=fresh;
    else if(owner===data.owner && Number.isSafeInteger(data.score) && data.score>=0)this.score=data.score;
    this.moves=data.turns|0;
    this.dirty=true;
  }

  _cellAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * this.size;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * this.size;
    const c = Math.floor((x - this.pad) / this.cell);
    const r = Math.floor((y - this.pad) / this.cell);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
    return this.board[r][c] ? { r, c } : null;
  }

  _bindEvents() {
    this._onDown = (e) => {
      if (this.disposed || this.busy) return;
      const hit = this._cellAt(e.clientX, e.clientY);
      if (!hit) return;
      this.idleAt = performance.now();
      this.hint = null;
      this.dragStart = { r: hit.r, c: hit.c, x: e.clientX, y: e.clientY, swapped: false };
      if (this.selected) {
        const dist = Math.abs(this.selected.r - hit.r) + Math.abs(this.selected.c - hit.c);
        if (dist === 1) {
          this.trySwap(this.selected.r, this.selected.c, hit.r, hit.c);
          this.selected = null;
          this.dragStart.swapped = true;
          return;
        }
        if (dist === 0) {
          this.selected = null;
          this.dirty = true;
          return;
        }
      }
      this.selected = { r: hit.r, c: hit.c };
      this.audio.play('select', 0);
      this.dirty = true;
    };
    this._onMove = (e) => {
      if (this.disposed) return;
      const hit = this._cellAt(e.clientX, e.clientY);
      if ((hit?.r !== this.hover?.r) || (hit?.c !== this.hover?.c)) {
        this.hover = hit;
        this.dirty = true;
      }
      if (this.dragStart && !this.dragStart.swapped && !this.busy) {
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        if (Math.hypot(dx, dy) >= 18) {
          const dr = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
          const dc = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
          const r2 = this.dragStart.r + dr, c2 = this.dragStart.c + dc;
          if (r2 >= 0 && r2 < ROWS && c2 >= 0 && c2 < COLS) {
            this.dragStart.swapped = true;
            this.selected = null;
            this.trySwap(this.dragStart.r, this.dragStart.c, r2, c2);
          }
        }
      }
    };
    this._onUp = e => {
      const down=this.dragStart;
      this.dragStart=null;
      if(!down||down.swapped||this.busy||this.blocked?.())return;
      const hit=this._cellAt(e.clientX,e.clientY);
      if(!hit||hit.r!==down.r||hit.c!==down.c||e.type==='pointercancel')return;
      const {r,c}=hit, item=this.board[r][c]?.s;
      if(!item||item==='crate'||item==='bomb')return;
      // Leave both tap-tap and drag available for adjacent ingredients.
      for(const [dy,dx] of [[0,1],[0,-1],[1,0],[-1,0]]){
        const s=this.board[r+dy]?.[c+dx]?.s;
        if(item!=='sun' && s && s!=='crate')return;
      }
      this.hint=this.selected=null;
      this.combo=1;
      this.busy=this._turnActive=true;
      this.portalSpent=false;
      this.moves++;
      this.onSwapCommit({moves:this.moves,r1:r,c1:c,r2:r,c2:c,isSpecialPair:false});
      this._executeClear(new Set([r*COLS+c]),[],true);
    };
    this._onLeave = () => { this.hover = null; this.dragStart = null; this.dirty = true; };

    this.canvas.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointermove', this._onMove);
    window.addEventListener('pointerup', this._onUp);
    this.canvas.addEventListener('pointerleave', this._onLeave);
  }

  _swapCells(r1, c1, r2, c2) {
    const tmp = this.board[r1][c1];
    this.board[r1][c1] = this.board[r2][c2];
    this.board[r2][c2] = tmp;
  }

  trySwap(r1, c1, r2, c2) {
    if (this.blocked?.() || Math.abs(r1-r2)+Math.abs(c1-c2)!==1) return false;
    if (this.busy) return false;
    const a = this.board[r1]?.[c1], b = this.board[r2]?.[c2];
    if (!a || !b || a.s==='crate'||b.s==='crate') return false;
    this.busy = true;
    this.combo = 0;
    this.portalSpent=false;
    this.idleAt = performance.now();
    this.hint = null;

    const isSpecialPair = (wild(a.s) || wild(b.s)) || (a.s && b.s);
    this._swapCells(r1, c1, r2, c2);
    const matches = isSpecialPair ? null : this._findMatches();
    const valid = isSpecialPair || (matches && matches.groups.length > 0);

    if (!valid) {
      this._swapCells(r1, c1, r2, c2);
      this.audio.play('no', 0);
      this.swapAnim = { r1, c1, r2, c2, t: 0, dur: 0.24, revert: true };
      this.dirty = true;
      return false;
    }

    this.moves++;
    this._turnActive = true;
    this.swapAnim = { r1, c1, r2, c2, t: 0, dur: 0.14, revert: false, isSpecialPair };
    this.dirty = true;
    this.onSwapCommit({ moves: this.moves, r1, c1, r2, c2, isSpecialPair });
    return true;
  }

  // Trigger a guaranteed valid move programmatically (for automated QA/demo)
  playHintMove() {
    if (this.busy) return false;
    const mv = this._findHintMove(this.wantsFish?.(),true);
    if (!mv) return false;
    return this.trySwap(mv.r1, mv.c1, mv.r2, mv.c2);
  }

  _findMatches() {
    const hRuns = [], vRuns = [];
    for (let r = 0; r < ROWS; r++) {
      let c = 0;
      while (c < COLS) {
        const cell = this.board[r][c];
        if (!cell || unmatchable(cell.s)) { c++; continue; }
        let end = c + 1;
        while (end < COLS && this.board[r][end] && !unmatchable(this.board[r][end].s) && this.board[r][end].t === cell.t) end++;
        if (end - c >= 3) hRuns.push({ t: cell.t, dir: 'h', cells: Array.from({ length: end - c }, (_, k) => ({ r, c: c + k })) });
        c = end;
      }
    }
    for (let c = 0; c < COLS; c++) {
      let r = 0;
      while (r < ROWS) {
        const cell = this.board[r][c];
        if (!cell || unmatchable(cell.s)) { r++; continue; }
        let end = r + 1;
        while (end < ROWS && this.board[end][c] && !unmatchable(this.board[end][c].s) && this.board[end][c].t === cell.t) end++;
        if (end - r >= 3) vRuns.push({ t: cell.t, dir: 'v', cells: Array.from({ length: end - r }, (_, k) => ({ r: r + k, c })) });
        r = end;
      }
    }
    // Also detect 2x2 squares -> Gummy Fish!
    const squares = [];
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = this.board[r][c];
        if (!a || unmatchable(a.s)) continue;
        if (this.board[r][c + 1]?.t === a.t && this.board[r + 1][c]?.t === a.t && this.board[r + 1][c + 1]?.t === a.t &&
            !unmatchable(this.board[r][c + 1].s) && !unmatchable(this.board[r + 1][c].s) && !unmatchable(this.board[r + 1][c + 1].s)) {
          squares.push({ t: a.t, dir: 'sq', cells: [{ r, c }, { r, c: c + 1 }, { r: r + 1, c }, { r: r + 1, c: c + 1 }] });
        }
      }
    }

    // Merge intersecting runs of same color into groups
    const all = [...hRuns, ...vRuns, ...squares];
    const used = new Set();
    const groups = [];
    for (let i = 0; i < all.length; i++) {
      if (used.has(i)) continue;
      const g = { t: all[i].t, hMax: all[i].dir === 'h' ? all[i].cells.length : 0, vMax: all[i].dir === 'v' ? all[i].cells.length : 0, hasSq: all[i].dir === 'sq', keys: new Set(), cells: [] };
      const queue = [i]; used.add(i);
      while (queue.length) {
        const cur = all[queue.shift()];
        if (cur.dir === 'h') g.hMax = Math.max(g.hMax, cur.cells.length);
        if (cur.dir === 'v') g.vMax = Math.max(g.vMax, cur.cells.length);
        if (cur.dir === 'sq') g.hasSq = true;
        for (const p of cur.cells) {
          const k = p.r * COLS + p.c;
          if (!g.keys.has(k)) { g.keys.add(k); g.cells.push(p); }
        }
        for (let j = 0; j < all.length; j++) {
          if (used.has(j) || all[j].t !== g.t) continue;
          if (all[j].cells.some((p) => g.keys.has(p.r * COLS + p.c))) {
            used.add(j); queue.push(j);
          }
        }
      }
      groups.push(g);
    }
    return { groups };
  }

  _findHintMove(preferFish = false, smart=false) {
    const order=smart && this.order?.()?.order;
    const prism=order && order.startsWith('prism');
    const magic=order==='magic'||prism;
    let fallback=null;
    if(this.plan.mix===0&&this.moves===1){
      for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
        if(this.board[r][c]?.s!=='sun')continue;
        for(const dc of [1,-1])if(this.board[r][c+dc])return {r1:r,c1:c,r2:r,c2:c+dc};
      }
    }
    const pair=this.plan.specials;
    if(this.plan.mix!=null && !this.moves && pair.every(p=>this.board[Math.floor(p.key/COLS)][p.key%COLS]?.s===p.s)){
      const k=pair[0].key;
      return {r1:Math.floor(k/COLS),c1:k%COLS,r2:Math.floor(k/COLS),c2:k%COLS+1};
    }
    // When the aquarium is hungry, first look for swaps involving an orange fish.
    // The full fallback still includes bombs and special combinations.
    if (preferFish) {
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const a = this.board[r][c];
        if (!a || a.t !== 4 || wild(a.s)) continue;
        for (const [dr, dc] of [[0,1],[1,0],[0,-1],[-1,0]]) {
          const r2 = r + dr, c2 = c + dc;
          const b = this.board[r2]?.[c2];
          if (!b || b.t === a.t || wild(b.s) || (a.s && b.s)) continue;
          this._swapCells(r, c, r2, c2);
          const feeds = this._findMatches().groups.some(g => g.t === 4);
          this._swapCells(r, c, r2, c2);
          if (feeds) return { r1:r, c1:c, r2, c2 };
        }
      }
    }
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
          const r2 = r + dr, c2 = c + dc;
          if (r2 >= ROWS || c2 >= COLS) continue;
          const a = this.board[r][c], b = this.board[r2][c2];
          if (!a || !b || a.s==='crate'||b.s==='crate') continue;
          if (wild(a.s) || wild(b.s) || (a.s && b.s)) {
            if(!magic||prism)return { r1:r,c1:c,r2,c2 };
            fallback??={r1:r,c1:c,r2,c2};
            continue;
          }
          if (a.t === b.t) continue;
          this._swapCells(r, c, r2, c2);
          const {groups}=this._findMatches();
          const ok=groups.length>0;
          this._swapCells(r, c, r2, c2);
          if(ok){
            const swap={r1:r,c1:c,r2,c2};
            if(!magic||groups.some(g=>g.cells.length>=4 || (prism && g.cells.some(p=>this.board[p.r][p.c]?.s))))return swap;
            fallback??=swap;
          }
        }
      }
    }
    return fallback;
  }

  _shuffleBoard() {
    const flat = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (this.board[r][c]&&!this.crates.has(r*COLS+c)) flat.push(this.board[r][c]);
    for (let guard = 0; guard < 12; guard++) {
      for (let i = flat.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [flat[i], flat[j]] = [flat[j], flat[i]];
      }
      let k = 0;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!this.holes.has(r*COLS+c)&&!this.crates.has(r*COLS+c)) this.board[r][c] = flat[k++];
      if (this._findMatches().groups.length === 0 && this._findHintMove()) break;
      if (guard===11) this._initBoard();
    }
    this._addFloat(this.size / 2, this.size / 2, 'SAMAINĪTS!', '#fff0a8', 22);
    this.dirty = true;
  }

  _cellCenter(r, c) {
    return { x: this.pad + (c + 0.5) * this.cell, y: this.pad + (r + 0.5) * this.cell };
  }

  _spawnBurst(r, c, colorHex, count = 8) {
    const { x, y } = this._cellCenter(r, c);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      if (this.particles.length>=120) break;
      const spd = 90 + Math.random() * 180;
      const bubble=i%3===2;
      if(this.reduced && i>1)break;
      this.particles.push({ x, y, angle:a, bubble, shard:i%3===1, vx: Math.cos(a) * spd, vy: bubble?-160-spd*.6:Math.sin(a) * spd - 35, r: 3.5 + Math.random() * 4, col: i % 3 === 0 ? '#ffffff' : colorHex, life: 0, max: 0.42 + Math.random() * 0.22 });
    }
  }

  _addFloat(x, y, text, color = '#ffe566', size = 20) {
    this.floats.push({ x, y, text, color, size, life: 0, max: 0.92 });
  }

  _resolveSpecialPair(r1, c1, r2, c2) {
    const a = this.board[r1][c1], b = this.board[r2][c2];
    const toClear = new Set([r1 * COLS + c1, r2 * COLS + c2]);
    let banner = 'SWEET BLAST!';
    const center = this._cellCenter(r2, c2);

    const mix=blends.findIndex(({pair})=>a.s!==b.s&&pair.includes(a.s)&&pair.includes(b.s));
    if(mix>=0){
      this.onBlend?.(mix);
      banner=blends[mix].name;
      if(mix===0){
        // Fuse in place. Returning the original colour to the other slot
        // keeps the opening deal stable and lets the player aim the sun.
        const sun=a.s==='bean'?{r:r1,c:c1,t:a.t,s:'sun'}:{r:r2,c:c2,t:b.t,s:'sun'};
        const base=a.s==='bean'?{r:r2,c:c2,t:a.t,s:''}:{r:r1,c:c1,t:b.t,s:''};
        const pos=this._cellCenter(sun.r,sun.c);
        this.rings.push({...pos,r:8,maxR:this.cell*1.6,col:'#ffde44',life:0,max:.55});
        this._addFloat(pos.x,pos.y-this.cell*.64,banner,'#fff097',20);
        return this._executeClear(toClear,[sun,base],true,true);
      }
      if(mix===1){
        // A rainbow bubble sends one spark to each colour.
        for(let t=0;t<this.activeColors;t++){
          const k=this.board.flat().findIndex((v,i)=>v?.t===t&&!toClear.has(i));
          if(k<0)continue;
          toClear.add(k);
          const pt=this._cellCenter(Math.floor(k/COLS),k%COLS);
          this.bolts.push({x0:center.x,y0:center.y,x1:pt.x,y1:pt.y,col:CANDY_TYPES[t].glow,life:0,max:.42});
        }
      }else if(mix===2){
        for(let c=0;c<COLS;c++)toClear.add(r2*COLS+c);
        this.beams.push({x:0,y:center.y,w:this.size,h:this.cell*.8,col:'#ffb561',life:0,max:.38});
      }
    }else if([a.s,b.s].some(s=>s==='sun'||s==='bean'||s==='bubble')){
      banner=[a.s,b.s].includes('sun')?'Saules stari!':[a.s,b.s].includes('bean')?'Espreso!':'Burbuļi!';
    }else if (a.s === 'bomb' && b.s === 'bomb') {
      banner = 'VARAVĪKSNE!';
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) toClear.add(r * COLS + c);
      this.rings.push({ x: center.x, y: center.y, r: 16, maxR: 280, col: '#ffe866', life: 0, max: 0.55 });
    } else if (a.s === 'bomb' || b.s === 'bomb') {
      const other = a.s === 'bomb' ? b : a;
      const bombPos = a.s === 'bomb' ? this._cellCenter(r1, c1) : this._cellCenter(r2, c2);
      const targetT = other.t;
      banner = 'VARAVĪKSNES SPRĀDZIENS!';
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (this.board[r][c]?.t === targetT) {
            toClear.add(r * COLS + c);
            const pt = this._cellCenter(r, c);
            this.bolts.push({ x0: bombPos.x, y0: bombPos.y, x1: pt.x, y1: pt.y, col: CANDY_TYPES[targetT].glow, life: 0, max: 0.36 });
          }
        }
      }
      this.rings.push({ x: bombPos.x, y: bombPos.y, r: 12, maxR: 180, col: CANDY_TYPES[targetT].glow, life: 0, max: 0.45 });
    } else if ((a.s === 'w' || b.s === 'w') && (a.s === 'h' || a.s === 'v' || b.s === 'h' || b.s === 'v')) {
      banner = 'SUPER KRUSTS!';
      for (let d = -1; d <= 1; d++) {
        for (let i = 0; i < COLS; i++) if (r2 + d >= 0 && r2 + d < ROWS) toClear.add((r2 + d) * COLS + i);
        for (let i = 0; i < ROWS; i++) if (c2 + d >= 0 && c2 + d < COLS) toClear.add(i * COLS + (c2 + d));
      }
      this.beams.push({ x: 0, y: center.y, w: this.size, h: this.cell * 2.2, col: '#fff199', life: 0, max: 0.36 });
      this.beams.push({ x: center.x, y: 0, w: this.cell * 2.2, h: this.size, col: '#fff199', life: 0, max: 0.36 });
    } else if (a.s === 'w' && b.s === 'w') {
      banner = 'DUBULTA BUMBA!';
      for (let r = Math.max(0, r2 - 2); r <= Math.min(ROWS - 1, r2 + 2); r++) {
        for (let c = Math.max(0, c2 - 2); c <= Math.min(COLS - 1, c2 + 2); c++) toClear.add(r * COLS + c);
      }
      this.rings.push({ x: center.x, y: center.y, r: 18, maxR: 190, col: '#ff8a1f', life: 0, max: 0.45 });
    } else {
      // Striped + Striped (or Fish + Special) -> full cross
      banner = 'KRUSTA LĀZERS!';
      for (let i = 0; i < COLS; i++) toClear.add(r2 * COLS + i);
      for (let i = 0; i < ROWS; i++) toClear.add(i * COLS + c2);
      this.beams.push({ x: 0, y: center.y, w: this.size, h: this.cell * 0.72, col: '#9ae0ff', life: 0, max: 0.34 });
      this.beams.push({ x: center.x, y: 0, w: this.cell * 0.72, h: this.size, col: '#9ae0ff', life: 0, max: 0.34 });
    }

    this.audio.play('special', 4);
    this.shake = 0.24;
    this._addFloat(this.size / 2, center.y - 12, banner, '#fff07c', 22);
    this._executeClear(toClear, [], true);
  }

  // Wait for gravity to settle. Fire once per player move, without
  // charging for the free row or deducting another move.
  _portalRow(){
    const quest=this.order?.(), ice=this.ice?.();
    const bottom=ice?.size?Math.floor(Math.max(...ice.keys())/COLS):-1;
    const lead=ice?.keys().next().value;
    let best=-1,row=0;
    this.board.forEach((cells,r)=>{
      let score=0;
      cells.forEach((v,c)=>{
        if(!v)return;
        score+=1+(v.s?3:0)+(quest?.color===v.t?12:0);
        if(ice?.has(r*COLS+c)){
          const front=quest.order==='relay'||quest.order==='lantern'?r*COLS+c===lead:
            (quest.order==='lava'||quest.order==='ember')&&r===bottom;
          score+=front?100:10;
        }
      });
      if(score>best){best=score;row=r;}
    });
    this.pendingBeam=false;
    this.portalSpent=true;
    this.combo++;
    const realm=this.realm?.();
    const col=realm?.rim||'#28faff';
    const clear=new Set();
    function hit(r,c){ if(r>=0&&r<COLS&&c>=0&&c<COLS)clear.add(r*COLS+c); }
    const across=r=>this.beams.push({x:0,y:this._cellCenter(r,0).y,w:this.size,h:this.cell*.85,col,life:0,max:.42});
    across(row);
    const beside=row?row-1:1;
    for(let i=0;i<COLS;i++){
      hit(row,i);
      switch(realm?.id){
        case 0: if(i>=2&&i<=4){hit(row-1,i);hit(row+1,i);}break;
        case 2: hit(beside,i);break;
        case 3: hit(i,3);break;
        case 4: if(!(i%2))hit(beside,i);break;
        case 5: if(i===0||i===6){hit(row-1,i);hit(row+1,i);}break;
      }
    }
    if(realm?.id===1 && ice)for(const k of [...ice.keys()].slice(0,3))clear.add(k);
    if(realm?.id===2)across(beside);
    if(realm?.id===3)this.beams.push({x:this._cellCenter(0,3).x,y:0,w:this.cell*.85,h:this.size,col,life:0,max:.42});
    this._executeClear(clear,[],true);
  }

  _resolveMatches(pivotR = -1, pivotC = -1) {
    const { groups } = this._findMatches();
    if (!groups.length) {
      if(this.pendingBeam)return this._portalRow();
      this.busy = false;
      if (!this._findHintMove()) this._shuffleBoard();
      this.dirty = true;
      if (this._turnActive) {
        this._turnActive = false;
        if(this.ice && this.order?.()?.ring && !this.reduced){
          this.flyFrom=[...this.ice().keys()];
          this.flyTime=performance.now();
        }
        this.onTurnEnd({ moves: this.moves, maxCombo: this.combo, score: this.score });
      }
      return;
    }

    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const toClear = new Set();
    const spawns = []; // { r, c, t, s }
    let createdSpecial = false;

    for (const g of groups) {
      let spawnS = '';
      if (g.hMax >= 5 || g.vMax >= 5) spawnS = 'bomb';
      else if (g.hMax >= 3 && g.vMax >= 3) spawnS = 'w';
      else if (g.hMax === 4) spawnS = 'v';
      else if (g.vMax === 4) spawnS = 'h';
      else if (g.hasSq) spawnS = 'fish';

      for (const p of g.cells) toClear.add(p.r * COLS + p.c);
      if (spawnS) {
        createdSpecial = true;
        const pick = g.cells.find((p) => p.r === pivotR && p.c === pivotC) || g.cells[Math.floor(g.cells.length / 2)];
        spawns.push({ r: pick.r, c: pick.c, t: g.t, s: spawnS });
      }
    }

    this._executeClear(toClear, spawns, createdSpecial);
  }

  _executeClear(initialSet, spawns, isSpecial, fuse=false) {
    // Chain-detonate any existing special candies caught inside the clear set!
    const clearSet = new Set(initialSet);
    const queue = fuse?[]:[...initialSet];
    const detonated = new Set();

    while (queue.length) {
      const k = queue.shift();
      if (detonated.has(k)) continue;
      const r = (k / COLS) | 0, c = k % COLS;
      const cell = this.board[r]?.[c];
      if (!cell || !cell.s) continue;
      detonated.add(k);
      const ctr = this._cellCenter(r, c);
      const col = CANDY_TYPES[cell.t]?.glow || '#ffe566';

      if(cell.s==='bubble'||cell.s==='sun'){
        const targets=this.ice?.(),q=this.order?.();
        const sun=cell.s==='sun';
        const candidates=[];
        for(let i=0;i<ROWS*COLS;i++){
          const y=Math.floor(i/COLS),x=i%COLS,v=this.board[y][x];
          if(!v||clearSet.has(i)||sun&&Math.abs(y-r)!==Math.abs(x-c))continue;
          candidates.push({i,x,y,priority:(targets?.has(i)?100:0)+(v.t===q?.color?50:0)-Math.abs(y-r)-Math.abs(x-c)});
        }
        if(!sun)candidates.sort((a,b)=>b.priority-a.priority).splice(3);
        for(const {i,x,y} of candidates){
          clearSet.add(i);queue.push(i);
          const pt=this._cellCenter(y,x);
          this.bolts.push({x0:ctr.x,y0:ctr.y,x1:pt.x,y1:pt.y,col:sun?'#ffcf31':'#66ffff',life:0,max:.36});
          this.rings.push({...pt,r:6,maxR:this.cell*.6,col:sun?'#ffed86':'#88ffff',life:0,max:.32});
        }
        isSpecial=true;
      }else if (cell.s === 'h') {
        this.beams.push({ x: 0, y: ctr.y, w: this.size, h: this.cell * 0.65, col, life: 0, max: 0.32 });
        for (let cc = 0; cc < COLS; cc++) { const nk = r * COLS + cc; if (!clearSet.has(nk)) { clearSet.add(nk); queue.push(nk); } }
        isSpecial = true;
      } else if (cell.s === 'v'||cell.s==='bean') {
        this.beams.push({ x: ctr.x, y: 0, w: this.cell * 0.65, h: this.size, col, life: 0, max: 0.32 });
        for (let rr = 0; rr < ROWS; rr++) { const nk = rr * COLS + c; if (!clearSet.has(nk)) { clearSet.add(nk); queue.push(nk); } }
        isSpecial = true;
      } else if (cell.s === 'w') {
        this.rings.push({ x: ctr.x, y: ctr.y, r: 12, maxR: this.cell * 2.1, col, life: 0, max: 0.38 });
        for (let rr = Math.max(0, r - 1); rr <= Math.min(ROWS - 1, r + 1); rr++) {
          for (let cc = Math.max(0, c - 1); cc <= Math.min(COLS - 1, c + 1); cc++) {
            const nk = rr * COLS + cc;
            if (!clearSet.has(nk)) { clearSet.add(nk); queue.push(nk); }
          }
        }
        isSpecial = true;
      } else if (cell.s === 'fish') {
        // A square creates a fish that seeks the active objective.
        const candidates = this.board.flat().map((v,k)=>v && !clearSet.has(k)?k:-1).filter(k=>k>=0);
        if (!candidates.length) continue;
        const q=this.order?.(),targets=this.ice?.();
        const priority=targets?.size?[...targets.keys()].filter(k=>candidates.includes(k)):
          candidates.filter(k=>this.board[Math.floor(k/COLS)][k%COLS].t===q?.color);
        const nk=priority[0]??candidates[Math.floor(Math.random()*candidates.length)];
        const rr = Math.floor(nk/COLS), cc=nk%COLS;
        const dst = this._cellCenter(rr, cc);
        this.fishes.push({ x0: ctr.x, y0: ctr.y, x1: dst.x, y1: dst.y, life: 0, max: 0.34 });
        if (!clearSet.has(nk)) { clearSet.add(nk); queue.push(nk); }
        isSpecial = true;
      }
    }

    const clearedCandies = [];
    let sumX = 0, sumY = 0;
    const clearPts = [];
    for (const k of clearSet) {
      const r = (k / COLS) | 0, c = k % COLS;
      const cell = this.board[r]?.[c];
      if (!cell) continue;
      if(this.crates.has(k))continue;
      const info = CANDY_TYPES[cell.t] || CANDY_TYPES[0];
      // A guest ingredient has no hidden colour and cannot count as a fish or berry.
      clearedCandies.push({ type: wild(cell.s)?-1:cell.t, r, c, col: c, id: wild(cell.s)?cell.s:info.id, glb: info.glb, color: info.color, special: cell.s });
      const ctr = this._cellCenter(r, c);
      sumX += ctr.x; sumY += ctr.y;
      clearPts.push({ x: ctr.x, y: ctr.y, col: info.glow });
      this.flashes.push({ x: ctr.x, y: ctr.y, col: info.glow, life: 0, max: isSpecial || clearSet.size >= 4 ? 0.42 : 0.26 });
      this._spawnBurst(r, c, info.color, isSpecial || clearSet.size >= 4 ? 10 : 6);
      this.board[r][c] = null;
    }
    if (clearPts.length >= 3) {
      this.trails.push({ pts: clearPts, life: 0, max: 0.44 });
    }

    for (const sp of spawns) {
      this.board[sp.r][sp.c] = { t: sp.t, s: sp.s, ox: 0, oy: 0, sc: 1.35, alpha: 1, pulse: 0 };
      const ctr = this._cellCenter(sp.r, sp.c);
      this.rings.push({ x: ctr.x, y: ctr.y, r: 8, maxR: this.cell * 0.95, col: '#ffffff', life: 0, max: 0.32 });
    }

    const count = clearedCandies.length;
    const pts = (count * 100 * Math.max(1, this.combo) + (isSpecial ? 400 : 0)) * this.pointsMultiplier();
    this.score += pts;
    const avgX = count ? sumX / count : this.size / 2;
    const avgY = count ? sumY / count : this.size / 2;

    const isBig = isSpecial || count >= 4 || this.combo >= 2;
    if (isSpecial) this.audio.play('special', Math.min(8, this.combo));
    else this.audio.play('match', Math.min(8, this.combo - 1));

    if (this.combo >= 2) {
      this._addFloat(avgX, Math.max(46, avgY - 16), `KOMBO! ${this.combo}×`, '#ffde4a', 26);
      this._addFloat(avgX, Math.max(70, avgY + 10), `+${pts}`, '#ffffff', 18);
      this.shake = Math.min(0.22, 0.08 + this.combo * 0.04);
    } else if (count >= 4) {
      this._addFloat(avgX, Math.max(44, avgY - 12), `SALDI! +${pts}`, '#ffe866', 21);
    } else if(!fuse) {
      this._addFloat(avgX, Math.max(38, avgY), `+${pts}`, '#fff6c2', 17);
    }

    // Gravity is fixed throughout a whole cascade. Mirror the row walk for
    // rising columns so holes and spawn positions obey exactly the same rules.
    const gravity=this.order?.()?.gravity;
    for(let c=0;c<COLS;c++){
      const up=gravity==='up'||(gravity==='split'&&c%2===0)||(gravity==='tide'&&this.moves%2===1);
      const step=up?1:-1,first=up?0:ROWS-1;
      let dest=first;
      for(let r=first;r>=0&&r<ROWS;r+=step){
        const cell=this.board[r][c];
        if(!cell||this.crates.has(r*COLS+c))continue;
        while(this.holes.has(dest*COLS+c)||this.crates.has(dest*COLS+c))dest+=step;
        if(r!==dest){
          cell.oy=(r-dest)*this.cell;
          this.board[dest][c]=cell;
          this.board[r][c]=null;
        }
        dest+=step;
      }
      const distance=up?ROWS-dest:dest+1;
      let drop=0;
      for(let r=dest;r>=0&&r<ROWS;r+=step){
        if(this.holes.has(r*COLS+c)||this.crates.has(r*COLS+c))continue;
        this.board[r][c]={t:this._randType(),s:'',ox:0,oy:step*(distance+.25*++drop)*this.cell,
          sc:1,alpha:1,pulse:Math.random()*6.28};
      }
    }
    this.fallAnim = true;
    this.dirty = true;

    // Emit live event -> drops matched candies into 3D chute/conveyor + background character reactions!
    const strawberries = clearedCandies.filter((x) => x.id === 'strawberry').length;
    const fishCount = clearedCandies.filter((x) => x.id === 'gummy_fish' || x.special === 'fish').length;
    this.onScore(this.score, this.combo);
    this.onChuteDrop(clearedCandies.filter(c=>c.type>=0).slice(0, 6));
    this.onMatch({
      candies:this.crates.size?clearedCandies.concat([...this.crates].filter(k=>clearSet.has(k)).map(k=>({r:Math.floor(k/COLS),c:k%COLS,type:-1}))):clearedCandies,
      created:fuse?1:spawns.length,
      count,
      combo: this.combo,
      points: pts,
      isBig,
      isSpecial,
      strawberries,
      fishCount
    });
    for(const k of this.crates){
      if(this.ice?.()?.get(k)===2)continue;
      this.crates.delete(k);
      const r=Math.floor(k/COLS),c=k%COLS;
      this.board[r][c].s='';
      const pos=this._cellCenter(r,c);
      this.rings.push({...pos,r:8,maxR:this.cell*.95,col:'#ffd674',life:0,max:.42});
      this._spawnBurst(r,c,'#ffb230',6);
    }
  }

  update(dt, nowMs) {
    if (this.disposed) return false;
    let needsDraw = this.dirty;

    // Swap animation
    if (this.swapAnim) {
      const a = this.swapAnim;
      a.t += dt;
      const u = Math.min(1, a.t / a.dur);
      const ease = a.revert ? Math.sin(u * Math.PI) * 0.45 : (1 - (1 - u) * (1 - u));
      const c1 = this.board[a.r1][a.c1], c2 = this.board[a.r2][a.c2];
      const dx = (a.c2 - a.c1) * this.cell, dy = (a.r2 - a.r1) * this.cell;
      if (a.revert) {
        if (c1) { c1.ox = dx * ease; c1.oy = dy * ease; }
        if (c2) { c2.ox = -dx * ease; c2.oy = -dy * ease; }
      } else {
        // Already swapped in grid: animate from old slot to new slot
        if (c1) { c1.ox = dx * (1 - ease); c1.oy = dy * (1 - ease); }
        if (c2) { c2.ox = -dx * (1 - ease); c2.oy = -dy * (1 - ease); }
      }
      if (u >= 1) {
        if (c1) { c1.ox = 0; c1.oy = 0; }
        if (c2) { c2.ox = 0; c2.oy = 0; }
        this.swapAnim = null;
        if (a.revert) {
          this.busy = false;
        } else if (a.isSpecialPair) {
          this._resolveSpecialPair(a.r1, a.c1, a.r2, a.c2);
        } else {
          this._resolveMatches(a.r2, a.c2);
        }
      }
      needsDraw = true;
    }

    // Gravity fall animation
    if (this.fallAnim) {
      let moving = false;
      const spd = this.cell * 13.5;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = this.board[r][c];
          if (!cell) continue;
          if (cell.oy) {
            cell.oy = Math.sign(cell.oy)*Math.max(0, Math.abs(cell.oy)-spd*dt);
            if (cell.oy) moving = true;
            else cell.sc = 1.12; // juicy land squash-bounce!
          }
        }
      }
      if (!moving) {
        this.fallAnim = false;
        this._resolveMatches();
      }
      needsDraw = true;
    }

    // Spring-back cell scale & gentle special shimmer
    let hasSpecials = false;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = this.board[r][c];
        if (!cell) continue;
        if (Math.abs(cell.sc - 1) > 0.005) {
          cell.sc += (1 - cell.sc) * Math.min(1, dt * 14);
          needsDraw = true;
        } else cell.sc = 1;
        if (cell.s) { cell.pulse += dt * 5; hasSpecials = true; }
      }
    }
    const shimmer = nowMs - (this.lastShimmer || 0) >= 48;
    if ((hasSpecials || ((this.liquids||this.order?.()?.ring)&&!this.reduced)) && shimmer) needsDraw = true;

    // Help without opening instructions.
    if (!this.busy && !this.selected && !this.hint && (this.plan.mix!=null&&!this.moves || nowMs - this.idleAt > 2900)) {
      this.hint = this._findHintMove(this.wantsFish?.(),true);
      needsDraw = true;
    }
    if ((this.hint || this.selected) && shimmer) needsDraw = true;

    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 1.4); needsDraw = true; }

    // Update FX pools
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
      if (p.life >= p.max) this.particles.splice(i, 1);
      needsDraw = true;
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life += dt;
      if (this.beams[i].life >= this.beams[i].max) this.beams.splice(i, 1);
      needsDraw = true;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life += dt;
      if (this.rings[i].life >= this.rings[i].max) this.rings.splice(i, 1);
      needsDraw = true;
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life += dt;
      if (this.bolts[i].life >= this.bolts[i].max) this.bolts.splice(i, 1);
      needsDraw = true;
    }
    for (let i = this.fishes.length - 1; i >= 0; i--) {
      this.fishes[i].life += dt;
      if (this.fishes[i].life >= this.fishes[i].max) this.fishes.splice(i, 1);
      needsDraw = true;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].life += dt; this.floats[i].y -= 34 * dt;
      if (this.floats[i].life >= this.floats[i].max) this.floats.splice(i, 1);
      needsDraw = true;
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life += dt;
      if (this.flashes[i].life >= this.flashes[i].max) this.flashes.splice(i, 1);
      needsDraw = true;
    }
    for (let i = this.trails.length - 1; i >= 0; i--) {
      this.trails[i].life += dt;
      if (this.trails[i].life >= this.trails[i].max) this.trails.splice(i, 1);
      needsDraw = true;
    }

    if (needsDraw) {
      this.lastShimmer = nowMs;
      this._draw(nowMs * 0.001);
      this.dirty = false;
    }
    return needsDraw;
  }

  _draw(tSec) {
    const g = this.ctx;
    const S = this.size, P = this.pad, C = this.cell;
    g.save();
    g.clearRect(0, 0, S, S);
    if (!this.reduced && !this.layer && this.shake > 0) {
      g.translate((Math.random() - 0.5) * this.shake * 28, (Math.random() - 0.5) * this.shake * 28);
    }

    this.liquids?.update(this,tSec);
    if (this.layer) this.layer.begin();
    else g.drawImage(this.well, 0, 0);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = P + c * C + 2, y = P + r * C + 2, w = C - 4, h = C - 4;
        const isSel = this.selected && this.selected.r === r && this.selected.c === c;
        const isHov = this.hover && this.hover.r === r && this.hover.c === c;
        const isHint = this.hint && ((this.hint.r1 === r && this.hint.c1 === c) || (this.hint.r2 === r && this.hint.c2 === c));
        if (!(isSel || isHov || isHint)) continue;
        g.fillStyle = isSel ? 'rgba(255,209,75,.39)' : isHov ? 'rgba(173,209,255,.22)' : 'rgba(255,204,115,.10)';
        g.beginPath();
        g.roundRect(x, y, w, h, 9);
        g.fill();
        g.strokeStyle = isSel
          ? '#ffe24d'
          : isHint
            ? `rgba(255, 232, 112, ${0.65 + Math.sin(tSec * 7) * 0.32})`
            : 'rgba(140, 182, 240, 0.16)';
        g.lineWidth = isSel ? 3 : isHint ? 2.5 : 1;
        g.stroke();
      }
    }

    // Draw candy pieces
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = this.board[r][c];
        if (!cell) continue;
        const cx = P + (c + 0.5) * C + cell.ox;
        const cy = P + (r + 0.5) * C + cell.oy;
        const isSel = this.selected && this.selected.r === r && this.selected.c === c;
        const isHint = this.hint && ((this.hint.r1 === r && this.hint.c1 === c) || (this.hint.r2 === r && this.hint.c2 === c));
        const enclosed=(this.liquids?.water||this.order?.()?.order==='cargo')&&this.ice?.()?.has(r*COLS+c);
        const sc = cell.sc * (enclosed?.80:1) * (isSel ? 1.12 + Math.sin(tSec * 8) * 0.04 : isHint ? 1 + Math.sin(tSec * 6) * 0.06 : 1);

        if(cell.s==='crate'){
          if(this.sprites.crate)g.drawImage(this.sprites.crate,cx-C*.53,cy-C*.53,C*1.06,C*1.06);
          else{g.fillStyle='#ed8928';g.fillRect(cx-C*.45,cy-C*.45,C*.9,C*.9);}
          continue;
        }
        if (this.layer && !cell.s) {
          this.layer.put(cell,cx,cy,C*sc,isSel||isHint ? Math.sin(tSec*6)*.24 : 0);
          continue;
        }
        g.save();
        g.translate(cx, cy);
        g.scale(sc, sc);

        // Special candy glow halo
        if (cell.s === 'w' || wild(cell.s) || cell.s === 'fish') {
          const glowR = C * (0.48 + Math.sin(cell.pulse) * 0.05);
          const rg = g.createRadialGradient(0, 0, 4, 0, 0, glowR);
          rg.addColorStop(0, cell.s === 'bomb' ? 'rgba(255,242,130,0.85)' : 'rgba(255,255,255,0.68)');
          rg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = rg;
          g.beginPath(); g.arc(0, 0, glowR, 0, Math.PI * 2); g.fill();
        }

        let img = this.sprites.base[cell.t];
        if (wild(cell.s)) img = this.sprites[cell.s]||this.sprites.bomb;
        else if (cell.s === 'h' && this.sprites.h[cell.t]) img = this.sprites.h[cell.t];
        else if (cell.s === 'v' && this.sprites.v[cell.t]) img = this.sprites.v[cell.t];

        const drawSz = C * 0.97;
        if (img) g.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);

        // Crisp visual indicator overlays for specials without dedicated striped WebP
        if ((cell.s === 'h' && !this.sprites.h[cell.t]) || (cell.s === 'v' && !this.sprites.v[cell.t])) {
          g.strokeStyle = 'rgba(255,255,255,0.92)';
          g.lineWidth = 3.5;
          g.lineCap = 'round';
          for (const d of [-10, 0, 10]) {
            g.beginPath();
            if (cell.s === 'h') { g.moveTo(-drawSz * 0.32, d); g.lineTo(drawSz * 0.32, d); }
            else { g.moveTo(d, -drawSz * 0.32); g.lineTo(d, drawSz * 0.32); }
            g.stroke();
          }
        } else if (cell.s === 'w') {
          g.strokeStyle = '#fff4a3';
          g.lineWidth = 3;
          g.beginPath(); g.roundRect(-drawSz * 0.44, -drawSz * 0.44, drawSz * 0.88, drawSz * 0.88, 12); g.stroke();
        } else if (cell.s === 'fish') {
          g.fillStyle = '#ffe566';
          g.font = 'bold 14px sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('★', drawSz * 0.28, -drawSz * 0.28);
        }
        g.restore();
      }
    }

    const ice=this.ice?.(),q=this.order?.();
    if(q?.gravity){
      g.save();g.fillStyle='#8efff3';
      for(let c=0;c<COLS;c++){
        const up=q.gravity==='up'||(q.gravity==='split'&&c%2===0)||(q.gravity==='tide'&&this.moves%2===0);
        const x=P+(c+.5)*C,y=up?1:S-1;
        g.beginPath();g.moveTo(x,y);g.lineTo(x-7,y+(up?8:-8));g.lineTo(x+7,y+(up?8:-8));g.fill();
      }
      g.restore();
    }
    if(this.liquids)this.liquids.draw(this,tSec);
    else if(ice?.size){
      g.save();
      let i=0;
      for(const [key,hp] of ice){
        let {x,y}=this._cellCenter(Math.floor(key/COLS),key%COLS);
        if(q.order==='cargo'){
          if(hp===1){
            if(this.sprites.bubble){g.globalAlpha=.48;g.drawImage(this.sprites.bubble,x-C*.55,y-C*.55,C*1.1,C*1.1);g.globalAlpha=1;}
            g.strokeStyle='#b6ffff';g.lineWidth=2.8;
            g.beginPath();g.arc(x,y,C*.46,0,Math.PI*2);g.stroke();
            g.strokeStyle='white';g.lineWidth=4;
            g.beginPath();g.arc(x,y,C*.36,3.55,4.28);g.stroke();
          }
          continue;
        }
        if(q.ring||q.order==='relay'||q.order==='lantern'){
          const lit=q.ring||i===0;
          if(q.ring&&this.flyFrom?.[i]!=null){
            const u=Math.min(1,Math.max(0,(tSec*1000-this.flyTime)/.36));
            const k=this.flyFrom[i],old=this._cellCenter(Math.floor(k/COLS),k%COLS);
            x+=(old.x-x)*(1-u);y+=(old.y-y)*(1-u)-Math.sin(u*Math.PI)*9;
          }
          g.beginPath();g.roundRect(x-C*.46,y-C*.46,C*.92,C*.92,12);
          g.strokeStyle=lit?'#fff570':'#81a8ca';g.lineWidth=lit?4:2;g.stroke();
          if(lit){
            g.fillStyle='#ffcb1444';g.fill();
            if(q.ring){
              const d=this.reduced?0:Math.sin(tSec*7+i)*2;
              g.fillStyle='#d5fff9';
              for(const side of [-1,1]){
                g.beginPath();g.ellipse(x+side*7,y-23+d,7,4,side*.6,0,Math.PI*2);g.fill();
              }
              g.beginPath();g.arc(x,y-18+d,6,0,Math.PI*2);g.fillStyle='#ffb500';g.fill();g.lineWidth=2;g.stroke();
            }else{
              g.font='900 22px system-ui';g.fillStyle='white';g.fillText('✦',x-24,y-5);
            }
          }
          i++;continue;
        }
        const d=C*.46;
        g.fillStyle=hp>1?'#defaff96':'#95faff55';
        g.strokeStyle='#e6ffff';g.lineWidth=hp>1?4:2;
        g.beginPath();g.roundRect(x-d,y-d,2*d,2*d,8);g.fill();g.stroke();
        g.fillStyle='#fff9';g.beginPath();g.moveTo(x-d,y-d+7);g.lineTo(x+d*.48,y-d);g.lineTo(x-d,y+d*.17);g.fill();
        g.beginPath();g.moveTo(x+d,y+d-5);g.lineTo(x-d*.38,y+d);g.lineTo(x+d,y-d*.22);g.fill();
      }
      g.restore();
    }

    // Laser beams (striped candy)
    for (const b of this.beams) {
      const a = 1 - b.life / b.max;
      g.save();
      g.globalAlpha=Math.min(1,a*1.6);
      if (b.w>b.h)g.translate(0,b.y);
      else {g.translate(b.x,0);g.rotate(Math.PI/2);}
      const r=Math.min(b.w,b.h)*(.35+.56*a);
      const beam=g.createLinearGradient(0,-r,0,r);
      for(const [offset,color] of [[0,'#ffb90000'],[.24,'#ffc038bb'],[.38,'#fff37c'],[.47,'white'],[.53,'white'],[.62,'#fff37c'],[.76,'#ffc038bb'],[1,'#ffb90000']])
        beam.addColorStop(offset,color);
      g.fillStyle=beam;
      g.fillRect(0,-r,S,2*r);
      g.fillStyle='white';
      for(let k=0;k<16;k++){
        const x=(k*87+(1-a)*310)%S,y=r*Math.sin(k*57)*.72;
        g.fillRect(x,y,5+a*9,2);
      }
      g.restore();
    }

    // Shockwave rings
    for (const r of this.rings) {
      const u = r.life / r.max;
      g.save();
      g.globalAlpha = (1 - u) * 0.9;
      g.strokeStyle = r.col;
      g.lineWidth = 6 * (1 - u) + 1.5;
      g.beginPath(); g.arc(r.x, r.y, r.r + (r.maxR - r.r) * u, 0, Math.PI * 2); g.stroke();
      g.restore();
    }

    // Color-Bomb rainbow lightning bolts
    for (const lt of this.bolts) {
      const a = 1 - lt.life / lt.max;
      g.save();
      g.globalAlpha = a;
      g.strokeStyle = lt.col;
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(lt.x0, lt.y0);
      const mx = (lt.x0 + lt.x1) / 2 + (Math.random() - 0.5) * 26;
      const my = (lt.y0 + lt.y1) / 2 + (Math.random() - 0.5) * 26;
      g.lineTo(mx, my); g.lineTo(lt.x1, lt.y1); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
      g.restore();
    }

    // Swimming Gummy Fish FX
    for (const f of this.fishes) {
      const u = f.life / f.max;
      const x = f.x0 + (f.x1 - f.x0) * u;
      const y = f.y0 + (f.y1 - f.y0) * u - Math.sin(u * Math.PI) * 36;
      g.save();
      g.translate(x, y);
      g.drawImage(this.sprites.base[4], -22, -22, 44, 44);
      g.restore();
    }

    // Golden starburst cell flashes & magic comet sweep trail
    for (const fl of this.flashes) {
      const u = fl.life / fl.max;
      const a = (1 - u) * 0.92;
      const rad = C * (0.45 + u * 0.55);
      g.save();
      g.globalAlpha = a;
      const rg = g.createRadialGradient(fl.x, fl.y, 2, fl.x, fl.y, rad);
      rg.addColorStop(0, '#ffffff');
      rg.addColorStop(0.42, '#ffe87c');
      rg.addColorStop(1, 'rgba(255, 224, 96, 0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(fl.x, fl.y, rad, 0, Math.PI * 2); g.fill();
      g.translate(fl.x,fl.y);
      g.rotate(fl.x*.73+u*.36);
      g.fillStyle='white';
      g.beginPath();
      for(let j=0;j<8;j++){
        g.moveTo(0,-3*a);g.lineTo(rad*(j%2?.63:1.32),0);g.lineTo(0,3*a);
        g.rotate(Math.PI/4);
      }
      g.fill();
      g.restore();
    }
    for (const tr of this.trails) {
      const a = (1 - tr.life / tr.max) * 0.85;
      if (tr.pts.length < 2) continue;
      g.save();
      g.globalAlpha = a;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = '#ffe566'; g.lineWidth = 8 * a + 2;
      g.beginPath();
      g.moveTo(tr.pts[0].x, tr.pts[0].y);
      for (let i = 1; i < tr.pts.length; i++) g.lineTo(tr.pts[i].x, tr.pts[i].y);
      g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 3 * a + 1;
      g.stroke();
      g.restore();
    }

    // Sparkle particles
    for (const p of this.particles) {
      const a = 1 - p.life / p.max;
      g.save();
      g.globalAlpha = a;
      g.fillStyle = p.col;
      g.translate(p.x,p.y);
      g.rotate(p.angle+p.life*6);
      const r=p.r*Math.sqrt(a);
      if(p.bubble){
        g.drawImage(this.orb,-1.55*r,-1.55*r,3.1*r,3.1*r);
      }else if(p.shard){
        g.beginPath();g.moveTo(-2*r,0);g.quadraticCurveTo(0,-2.4*r,1.4*r,-r);
        g.bezierCurveTo(2*r,r,.3*r,1.6*r,-2*r,0);g.fill();
        g.fillStyle='#fffd';g.beginPath();g.ellipse(.45*r,-.68*r,.62*r,.18*r,-.14,0,Math.PI*2);g.fill();
      }else{
        g.beginPath();g.moveTo(-r,0);g.lineTo(0,-r*1.52);g.lineTo(r,0);g.lineTo(0,r*1.52);g.fill();
      }
      g.restore();
    }

    // Juicy floating score & SWEET BLAST callouts (clamped cleanly inside board frame!)
    for (const fl of this.floats) {
      const u = fl.life / fl.max;
      const a = u < 0.7 ? 1 : (1 - u) / 0.3;
      const sc = u < 0.16 ? (0.7 + (u / 0.16) * 0.42) : 1.0;
      const cx = Math.max(76, Math.min(S - 76, fl.x));
      const cy = Math.max(44, Math.min(S - 36, fl.y));
      g.save();
      g.globalAlpha = Math.max(0, a);
      g.translate(cx, cy);
      g.scale(sc, sc);
      g.font = `900 ${fl.size}px 'Space Grotesk', Inter, system-ui, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 6; g.strokeStyle = 'rgba(58, 18, 6, 0.96)';
      g.strokeText(fl.text, 0, 0);
      g.fillStyle = fl.color;
      g.fillText(fl.text, 0, 0);
      g.restore();
    }

    g.restore();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('pointerdown', this._onDown);
    window.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    this.canvas.removeEventListener('pointerleave', this._onLeave);
    this.audio.dispose();
    this.particles.length = 0;
    this.beams.length = 0;
    this.rings.length = 0;
    this.bolts.length = 0;
    this.floats.length = 0;
    this.fishes.length = 0;
    this.flashes.length = 0;
    this.trails.length = 0;
  }
}
