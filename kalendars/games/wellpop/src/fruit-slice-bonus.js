// WELL WELL WELL! POP — Occasional "Cat Fruit Slice" Bonus Mini-Game (Fruit Ninja Style!)
// Matches reference 1:1:
//  - HUGE chunky glossy fruits (1.6x bigger, 96-124px diameter!)
//  - Slow dreamy floaty parabolic arcs (2.5-3.0s hang-time!) with curved luminous comet trails from Barons Muris's paw!
//  - Smooth glowing blade trail splitting fruits cleanly in half + flying juice arcs into the 3D Blender!
//  - Multi-slice combos ("JUICY COMBO x3!"), rare silly harmless Ice Cube (zero punishment!),
//    circular glowing countdown ring, and live "+2 GĀJIENI ATBLOĶĒTI!" reward at 6+ sliced!

import { ALL_FRUITS, FRUIT_BY_ID } from './constants.js';

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 < 0.0001) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export class FruitSliceBonus {
  constructor(opts = {}) {
    this.layerEl = document.getElementById('sliceBonusLayer');
    this.canvas = document.getElementById('sliceCanvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.timerEl = document.getElementById('sliceTimer');
    this.ringArcEl = document.getElementById('sliceRingArc');
    this.countEl = document.getElementById('sliceCount');
    this.scoreEl = document.getElementById('sliceScore');
    this.rewardPillEl = document.getElementById('sliceRewardPill');
    this.skipBtn = document.getElementById('btnSkipSlice');
    this.summaryEl = document.getElementById('sliceSummary');

    this.onFruitSliced = opts.onFruitSliced || (() => {});
    this.onWaveThrow = opts.onWaveThrow || (() => {});
    this.onBladeWhoosh = opts.onBladeWhoosh || (() => {});
    this.onIceSilly = opts.onIceSilly || (() => {});
    this.onFinish = opts.onFinish || (() => {});

    this.active = false;
    this.finishing = false;
    this.elapsed = 0;
    this.duration = 6.5;
    this.rafId = 0;
    this.lastTs = 0;
    this.w = 980;
    this.h = 560;
    this.dpr = 1;

    this.fruits = [];
    this.halves = [];
    this.particles = [];
    this.blenderDroplets = [];
    this.slashes = [];
    this.popups = [];
    this.trail = [];
    this.waves = [];

    this.slicedCount = 0;
    this.totalToThrow = 10;
    this.bonusScore = 0;
    this.goldenSliced = 0;
    this.accentHex = '#facc15';
    this.extraMovesUnlocked = false;
    this.freeBoosterUnlocked = false;

    this.comboBurst = 0;
    this.comboTimer = 0;

    this.pointerDown = false;
    this.lastPtr = null;
    this.lastWhooshAt = 0;

    this.images = new Map();
    for (const f of ALL_FRUITS) {
      const img = new Image();
      img.src = f.icon;
      this.images.set(f.id, img);
    }

    this._bindEvents();
  }

  _bindEvents() {
    if (this.skipBtn) {
      this.skipBtn.addEventListener('click', () => {
        if (this.active && !this.finishing) this._finishNow(true);
      });
    }
    if (!this.canvas) return;

    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active || this.finishing) return;
      e.preventDefault();
      try { this.canvas.setPointerCapture(e.pointerId); } catch {}
      this.pointerDown = true;
      const p = getPos(e);
      this.lastPtr = p;
      this.trail.push({ x: p.x, y: p.y, life: 0.20, max: 0.20 });
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.active || this.finishing) return;
      const isMouse = e.pointerType === 'mouse' || !e.pointerType;
      if (!this.pointerDown && !isMouse) return;

      const p = getPos(e);
      const prev = this.lastPtr;
      this.lastPtr = p;
      if (!prev) {
        this.trail.push({ x: p.x, y: p.y, life: 0.20, max: 0.20 });
        return;
      }

      const speed = Math.hypot(p.x - prev.x, p.y - prev.y);
      if (speed < 2.0) return;

      this.trail.push({ x: p.x, y: p.y, life: 0.20, max: 0.20 });
      if (this.trail.length > 28) this.trail.shift();

      const now = performance.now();
      if (speed > 24 && now - this.lastWhooshAt > 210) {
        this.lastWhooshAt = now;
        this.onBladeWhoosh();
      }

      this._sliceSegment(prev.x, prev.y, p.x, p.y);
    });

    const endPtr = () => {
      this.pointerDown = false;
      this.lastPtr = null;
    };
    this.canvas.addEventListener('pointerup', endPtr);
    this.canvas.addEventListener('pointercancel', endPtr);
    this.canvas.addEventListener('pointerleave', endPtr);

    window.addEventListener('resize', () => {
      if (this.active) this._resize();
    });
  }

  _resize() {
    if (!this.canvas || !this.layerEl) return;
    const rect = this.layerEl.getBoundingClientRect();
    this.w = Math.max(260, rect.width || window.innerWidth);
    this.h = Math.max(260, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  _getCatPawOrigin() {
    const catCol = document.querySelector('.cat-col');
    const layerRect = this.layerEl ? this.layerEl.getBoundingClientRect() : { left: 0, top: 0 };
    if (catCol) {
      const r = catCol.getBoundingClientRect();
      const isPortrait = this.w <= this.h * 1.05;
      if (isPortrait) {
        return {
          x: (r.left - layerRect.left) + r.width * 0.44,
          y: (r.top - layerRect.top) + Math.min(r.height * 0.48, 44),
          blenderX: (r.left - layerRect.left) + r.width * 0.62,
          blenderY: (r.top - layerRect.top) + Math.min(r.height * 0.56, 48),
          isPortrait: true,
        };
      }
      return {
        x: (r.left - layerRect.left) + r.width * 0.44,
        y: (r.top - layerRect.top) + r.height * 0.52,
        blenderX: (r.left - layerRect.left) + r.width * 0.72,
        blenderY: (r.top - layerRect.top) + r.height * 0.58,
        isPortrait: false,
      };
    }
    return { x: this.w * 0.16, y: this.h * 0.56, blenderX: this.w * 0.30, blenderY: this.h * 0.60, isPortrait: false };
  }

  start(faceCfg, faceIdx = 0) {
    if (this.active) this.stop();
    if (!this.layerEl || !this.canvas || !this.ctx) {
      this.onFinish({ sliced: 0, total: 0, bonusScore: 0, extraMoves: 0, freeBooster: false });
      return;
    }

    this.active = true;
    this.finishing = false;
    this.elapsed = 0;
    this.duration = 6.5; // Crisp 6-second bonus phase (with 0.5s graceful landing grace)
    this.accentHex = (faceCfg && faceCfg.themeHex) || '#facc15';

    this.fruits = [];
    this.halves = [];
    this.particles = [];
    this.blenderDroplets = [];
    this.slashes = [];
    this.popups = [];
    this.trail = [];
    this.slicedCount = 0;
    this.bonusScore = 0;
    this.goldenSliced = 0;
    this.extraMovesUnlocked = false;
    this.freeBoosterUnlocked = false;
    this.comboBurst = 0;
    this.comboTimer = 0;
    this.pointerDown = false;
    this.lastPtr = null;

    const fIds = (faceCfg && faceCfg.fruits && faceCfg.fruits.length)
      ? faceCfg.fruits
      : ['watermelon', 'blueberry', 'apple', 'kiwi', 'lemon'];
    const pool = fIds.map(id => FRUIT_BY_ID[id]).filter(Boolean);
    const targetFruit = (faceCfg && FRUIT_BY_ID[faceCfg.targetFruit]) || pool[0];

    // 3 generous slow floaty waves (10 real fruits + 1 rare silly harmless Ice Cube!)
    const waveDefs = [
      { at: 0.18, count: 3, hasGolden: false, hasSillyIce: false },
      { at: 1.85, count: 4, hasGolden: false, hasSillyIce: true },
      { at: 3.65, count: 3, hasGolden: true,  hasSillyIce: false },
    ];
    this.totalToThrow = 10;
    this.waves = waveDefs.map(w => ({ ...w, fired: false, pool, targetFruit }));

    // Dim & scale down the 3D cube cleanly so the center/right becomes a wide open slicing arena!
    document.body.classList.add('is-slice-bonus');
    const cvp = document.getElementById('cubeViewport');
    if (cvp) cvp.classList.add('is-bonus-dim');

    if (this.summaryEl) {
      this.summaryEl.hidden = true;
      this.summaryEl.classList.remove('show');
    }
    this.layerEl.hidden = false;
    this.layerEl.classList.add('active');
    this._resize();
    this._syncHud();

    this.lastTs = performance.now();
    const tick = (ts) => {
      if (!this.active) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this._update(dt);
      this._render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.tick=tick;
    this.rafId = requestAnimationFrame(tick);
  }

  suspend(){
    cancelAnimationFrame(this.rafId);
    this.rafId=0;
  }
  resume(){
    if(!this.active||this.rafId||!this.tick)return;
    this.lastTs=performance.now();
    this.rafId=requestAnimationFrame(this.tick);
  }
  stop() {
    this.tick=null;
    this.active = false;
    this.finishing = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    document.body.classList.remove('is-slice-bonus');
    const cvp = document.getElementById('cubeViewport');
    if (cvp) cvp.classList.remove('is-bonus-dim');

    if (this.layerEl) {
      this.layerEl.classList.remove('active');
      this.layerEl.hidden = true;
    }
    if (this.ctx) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  _syncHud() {
    const rem = Math.max(0, this.duration - this.elapsed);
    const sec = Math.ceil(rem);
    if (this.timerEl) {
      this.timerEl.textContent = `0:0${Math.min(9, sec)}`;
    }
    if (this.ringArcEl) {
      const frac = Math.max(0, Math.min(1, rem / this.duration));
      const circum = 113.1; // 2 * PI * 18
      this.ringArcEl.style.strokeDashoffset = String(circum * (1 - frac));
    }
    if (this.countEl) {
      this.countEl.textContent = `${this.slicedCount}/${this.totalToThrow}`;
    }
    if (this.scoreEl) {
      this.scoreEl.textContent = `+${this.bonusScore.toLocaleString('lv-LV')}`;
    }
    if (this.rewardPillEl) {
      if (this.freeBoosterUnlocked) {
        this.rewardPillEl.textContent = '🎁 +2 GĀJIENI & BUSTERS!';
        this.rewardPillEl.classList.add('is-unlocked');
      } else if (this.extraMovesUnlocked) {
        this.rewardPillEl.textContent = '✨ +2 GĀJIENI ATBLOĶĒTI!';
        this.rewardPillEl.classList.add('is-unlocked');
      } else {
        this.rewardPillEl.textContent = `Sagriez 6+ → +2 gājieni (${this.slicedCount}/6)`;
        this.rewardPillEl.classList.remove('is-unlocked');
      }
    }
  }

  _spawnWave(wave) {
    const origin = this._getCatPawOrigin();
    this.onWaveThrow();

    // Sparkling toss burst at Barons Muris's paw
    for (let k = 0; k < 10; k++) {
      const ang = -Math.PI * 0.65 + Math.random() * Math.PI * 0.9;
      const spd = 55 + Math.random() * 95;
      this.particles.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 3 + Math.random() * 4,
        color: '#fde047',
        life: 0,
        max: 0.42 + Math.random() * 0.18,
        gravity: 130,
      });
    }

    // HUGE, chunky, super-readable fruits (radius ~52-62px on 980x560 desktop, ~36-42px on Mini!)
    const baseR = origin.isPortrait
      ? Math.round(Math.max(34, Math.min(44, this.w * 0.095)))
      : Math.round(Math.max(46, Math.min(62, Math.min(this.w, this.h) * 0.105)));

    // SLOW dreamy floaty gravity (~3x slower than before -> 2.4-2.9 seconds of effortless hang-time!)
    const gravity = origin.isPortrait ? 185 : 210;

    const totalItems = wave.count + (wave.hasSillyIce ? 1 : 0);
    for (let i = 0; i < totalItems; i++) {
      const isSillyIce = wave.hasSillyIce && i === totalItems - 1;
      const isGolden = !isSillyIce && wave.hasGolden && i === wave.count - 1;
      const fruit = isSillyIce
        ? { id: '__ice', name: 'Ledus', hex: '#7dd3fc', glow: '#e0f2fe' }
        : (i === 0 && wave.targetFruit)
          ? wave.targetFruit
          : wave.pool[(Math.floor(Math.random() * wave.pool.length) + i) % wave.pool.length];

      const delay = i * 0.22;
      const spreadFrac = totalItems === 1 ? 0.5 : i / (totalItems - 1);

      let sx, sy, vx, vy;
      if (origin.isPortrait) {
        // Gentle slow lofted arcs filling the center of the Mini arena
        sx = this.w * (0.22 + spreadFrac * 0.56);
        sy = this.h + baseR * 0.4;
        const apexX = this.w * (0.20 + spreadFrac * 0.60 + (Math.random() - 0.5) * 0.08);
        const apexY = this.h * (0.30 + Math.random() * 0.14);
        const dy = Math.max(130, sy - apexY);
        vy = -Math.sqrt(2 * gravity * dy);
        const tApex = Math.abs(vy) / gravity;
        vx = (apexX - sx) / Math.max(0.9, tApex);
      } else {
        // Landscape: Barons Muris playfully tosses BIG fruits in slow soaring arcs across the wide open center!
        sx = origin.x + (Math.random() - 0.5) * 14;
        sy = origin.y + (Math.random() - 0.5) * 14;
        const apexX = this.w * (0.40 + spreadFrac * 0.36 + (Math.random() - 0.5) * 0.05);
        const apexY = this.h * (0.18 + Math.random() * 0.18);
        const dy = Math.max(115, sy - apexY);
        vy = -Math.sqrt(2 * gravity * dy);
        const tApex = Math.abs(vy) / gravity;
        vx = (apexX - sx) / Math.max(0.85, tApex);
      }

      this.fruits.push({
        fruit,
        isGolden,
        isSillyIce,
        x: sx,
        y: sy,
        vx,
        vy,
        gravity,
        r: isSillyIce ? baseR * 0.80 : isGolden ? baseR * 1.12 : baseR,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 1.3),
        delay,
        sliced: false,
        pulse: Math.random() * Math.PI * 2,
        arcTrail: [], // curved glowing motion ribbon behind each fruit!
      });
    }
  }

  _sliceSegment(x1, y1, x2, y2) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    for (const f of this.fruits) {
      if (f.sliced || f.delay > 0) continue;
      const d = distToSegment(f.x, f.y, x1, y1, x2, y2);
      if (d <= f.r * 1.18) {
        this._sliceFruit(f, angle);
      }
    }
  }

  _sliceFruit(f, angle) {
    f.sliced = true;

    // Harmless silly Ice Cube — shatters into frosty snowflakes for 0 points (ZERO punishment!)
    if (f.isSillyIce) {
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 165;
        this.particles.push({
          x: f.x,
          y: f.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          r: 3 + Math.random() * 4.5,
          color: i % 2 === 0 ? '#ffffff' : '#7dd3fc',
          life: 0,
          max: 0.48 + Math.random() * 0.22,
          gravity: 210,
        });
      }
      this.popups.push({
        x: f.x,
        y: f.y - 12,
        text: '❄️ BRRR!',
        color: '#bae6fd',
        big: false,
        life: 0,
        max: 0.78,
      });
      this.onIceSilly();
      return;
    }

    this.slicedCount++;
    if (this.slicedCount >= 6 && !this.extraMovesUnlocked) {
      this.extraMovesUnlocked = true;
      this.popups.push({
        x: Math.min(this.w - 110, Math.max(110, f.x)),
        y: Math.max(92, f.y - 44),
        text: '✨ +2 GĀJIENI ATBLOĶĒTI!',
        color: '#fde047',
        big: true,
        life: 0,
        max: 1.15,
      });
    }
    if (this.slicedCount >= 9 && !this.freeBoosterUnlocked) {
      this.freeBoosterUnlocked = true;
      this.popups.push({
        x: Math.min(this.w - 110, Math.max(110, f.x)),
        y: Math.max(92, f.y - 44),
        text: '🎁 +1 BEZMAKSAS BUSTERS!',
        color: '#86efac',
        big: true,
        life: 0,
        max: 1.15,
      });
    }

    // Multi-slice combo tracking (within 260ms)
    if (this.comboTimer > 0) this.comboBurst++;
    else this.comboBurst = 1;
    this.comboTimer = 0.28;

    const basePts = f.isGolden ? 250 : 90;
    const comboBonus = this.comboBurst >= 2 ? this.comboBurst * 60 : 0;
    const gained = basePts + comboBonus;
    this.bonusScore += gained;
    if (f.isGolden) this.goldenSliced++;

    // Real split-in-half tumbling fruit halves perpendicular to cut angle!
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    const splitSpeed = 95;
    for (const side of [-1, 1]) {
      this.halves.push({
        fruit: f.fruit,
        isGolden: f.isGolden,
        x: f.x + nx * side * 10,
        y: f.y + ny * side * 10,
        vx: f.vx * 0.55 + nx * side * splitSpeed,
        vy: Math.min(f.vy * 0.5, -55) + ny * side * splitSpeed * 0.45,
        gravity: f.gravity * 1.45,
        r: f.r,
        rot: f.rot,
        cutAngle: angle - f.rot,
        side,
        vrot: side * (3.2 + Math.random() * 2.0),
        life: 0,
        max: 1.15,
      });
    }

    // Bright diagonal katana slash flash right across the split!
    this.slashes.push({
      x: f.x,
      y: f.y,
      angle,
      len: f.r * 3.2,
      color: f.isGolden ? '#fff9c4' : '#ffffff',
      glow: f.isGolden ? '#facc15' : (f.fruit.hex || this.accentHex),
      life: 0,
      max: 0.28,
    });

    // Juicy droplets burst!
    const col = f.isGolden ? '#fde047' : (f.fruit.hex || '#ff5a6e');
    for (let i = 0; i < (f.isGolden ? 22 : 16); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 230;
      this.particles.push({
        x: f.x,
        y: f.y,
        vx: Math.cos(a) * spd + f.vx * 0.14,
        vy: Math.sin(a) * spd - 55,
        r: 3.5 + Math.random() * 6,
        color: i % 4 === 0 ? '#ffffff' : col,
        life: 0,
        max: 0.48 + Math.random() * 0.30,
        gravity: 340,
      });
    }

    // Send glowing juice orbs curving smoothly straight into the 3D Blender!
    const origin = this._getCatPawOrigin();
    for (let j = 0; j < 4; j++) {
      this.blenderDroplets.push({
        sx: f.x + (Math.random() - 0.5) * 24,
        sy: f.y + (Math.random() - 0.5) * 24,
        tx: origin.blenderX,
        ty: origin.blenderY,
        cx: (f.x + origin.blenderX) * 0.5,
        cy: Math.min(f.y, origin.blenderY) - 70 - Math.random() * 55,
        color: col,
        r: 5 + Math.random() * 4,
        t: -j * 0.05,
        dur: 0.52 + Math.random() * 0.14,
      });
    }

    const label = f.isGolden
      ? `★ ZELTA +${gained}`
      : this.comboBurst >= 3
        ? `JUICY COMBO ×${this.comboBurst}! +${gained}`
        : this.comboBurst === 2
          ? `COMBO ×2! +${gained}`
          : `+${gained}`;
    this.popups.push({
      x: f.x,
      y: f.y - 16,
      text: label,
      color: f.isGolden ? '#fde047' : this.comboBurst >= 2 ? '#86efac' : '#ffffff',
      big: f.isGolden || this.comboBurst >= 2,
      life: 0,
      max: 0.90,
    });

    this._syncHud();

    this.onFruitSliced(
      f.fruit,
      f.isGolden,
      f.x / Math.max(1, this.w),
      f.y / Math.max(1, this.h),
      this.comboBurst
    );
  }

  _finishNow(skipped = false) {
    if (this.finishing) return;
    this.finishing = true;
    const result = {
      sliced: this.slicedCount,
      total: this.totalToThrow,
      bonusScore: this.bonusScore,
      goldenSliced: this.goldenSliced,
      extraMoves: this.extraMovesUnlocked ? 2 : 0,
      freeBooster: this.freeBoosterUnlocked,
      skipped,
    };

    if (skipped || !this.summaryEl) {
      this.stop();
      this.onFinish(result);
      return;
    }

    const rewardLine = result.freeBooster
      ? ' · +2 Gājieni & +1 Busters!'
      : result.extraMoves > 0
        ? ' · +2 Papildu Gājieni!'
        : '';
    const title = this.slicedCount >= this.totalToThrow
      ? 'IDEĀLS GRIEZIENS! ★★★'
      : 'BONUSS PABEIGTS!';
    this.summaryEl.innerHTML = `
      <strong>${title}</strong>
      <span>Sagriezti ${this.slicedCount}/${this.totalToThrow} · <em>+${this.bonusScore.toLocaleString('lv-LV')}</em>${rewardLine}</span>
    `;
    this.summaryEl.hidden = false;
    requestAnimationFrame(() => this.summaryEl && this.summaryEl.classList.add('show'));

    setTimeout(() => {
      if (!this.active) return;
      this.stop();
      this.onFinish(result);
    }, 1050);
  }

  _update(dt) {
    this.elapsed += dt;
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboBurst = 0;
    }

    let allWavesFired = true;
    for (const wv of this.waves) {
      if (!wv.fired) {
        allWavesFired = false;
        if (!this.finishing && this.elapsed >= wv.at) {
          wv.fired = true;
          this._spawnWave(wv);
        }
      }
    }

    let anyActiveFruit = false;
    for (const f of this.fruits) {
      if (f.sliced) continue;
      if (f.delay > 0) {
        f.delay -= dt;
        anyActiveFruit = true;
        continue;
      }
      f.vy += f.gravity * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vrot * dt;
      f.pulse += dt * 6.5;

      // Record curved luminous comet trail points behind flying fruit
      f.arcTrail.push({ x: f.x, y: f.y });
      if (f.arcTrail.length > 16) f.arcTrail.shift();

      if (f.y < this.h + f.r * 2.4 && f.x > -f.r * 2 && f.x < this.w + f.r * 2) {
        anyActiveFruit = true;
      }
    }

    for (let i = this.halves.length - 1; i >= 0; i--) {
      const h = this.halves[i];
      h.life += dt;
      h.vy += h.gravity * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.rot += h.vrot * dt;
      if (h.life >= h.max || h.y > this.h + h.r * 3) this.halves.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.max) this.particles.splice(i, 1);
    }

    for (let i = this.blenderDroplets.length - 1; i >= 0; i--) {
      const b = this.blenderDroplets[i];
      b.t += dt / b.dur;
      if (b.t >= 1) this.blenderDroplets.splice(i, 1);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life += dt;
      if (s.life >= s.max) this.slashes.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life += dt;
      p.y -= 36 * dt;
      if (p.life >= p.max) this.popups.splice(i, 1);
    }

    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }

    this._syncHud();

    if (!this.finishing && (this.elapsed >= this.duration || (allWavesFired && !anyActiveFruit && this.elapsed > 1.8))) {
      this._finishNow(false);
    }
  }

  _drawSillyIceCube(g, r) {
    const s = r * 1.45;
    const grd = g.createLinearGradient(-s * 0.5, -s * 0.5, s * 0.5, s * 0.5);
    grd.addColorStop(0, 'rgba(224, 248, 255, 0.92)');
    grd.addColorStop(0.5, 'rgba(125, 211, 252, 0.72)');
    grd.addColorStop(1, 'rgba(56, 189, 248, 0.86)');
    g.fillStyle = grd;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(-s * 0.5, -s * 0.5, s, s, 14);
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(-s * 0.25, -s * 0.12); g.lineTo(-s * 0.08, -s * 0.28); g.stroke();
    g.beginPath(); g.moveTo(s * 0.10, s * 0.26); g.lineTo(s * 0.28, s * 0.08); g.stroke();
  }

  _render() {
    const g = this.ctx;
    if (!g) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);

    // 1. Curved luminous comet trails curving smoothly behind flying fruits!
    for (const f of this.fruits) {
      if (f.sliced || f.delay > 0 || f.arcTrail.length < 2) continue;
      const col = f.isGolden ? '#fde047' : (f.fruit.hex || '#ffffff');
      g.save();
      g.lineCap = 'round';
      for (let i = 1; i < f.arcTrail.length; i++) {
        const u = i / f.arcTrail.length;
        g.strokeStyle = col;
        g.globalAlpha = u * 0.38;
        g.lineWidth = u * f.r * 0.62;
        g.beginPath();
        g.moveTo(f.arcTrail[i - 1].x, f.arcTrail[i - 1].y);
        g.lineTo(f.arcTrail[i].x, f.arcTrail[i].y);
        g.stroke();
      }
      g.restore();
    }

    // 2. Flying glowing juice orbs arching into the 3D Blender!
    for (const b of this.blenderDroplets) {
      if (b.t < 0) continue;
      const t = Math.min(1, b.t);
      const mt = 1 - t;
      const x = mt * mt * b.sx + 2 * mt * t * b.cx + t * t * b.tx;
      const y = mt * mt * b.sy + 2 * mt * t * b.cy + t * t * b.ty;
      g.save();
      g.globalAlpha = Math.sin(t * Math.PI) * 0.92;
      g.shadowColor = b.color;
      g.shadowBlur = 12;
      g.fillStyle = b.color;
      g.beginPath();
      g.arc(x, y, b.r * (1 - t * 0.35), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x, y, b.r * 0.4, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // 3. Juice droplets
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.life / p.max);
      g.globalAlpha = a * 0.92;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.r * (0.45 + 0.55 * a), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    // 4. Real split-in-half tumbling fruits!
    for (const h of this.halves) {
      const img = this.images.get(h.fruit.id);
      if (!img || !img.complete || !img.naturalWidth) continue;
      const alpha = Math.max(0, 1 - Math.pow(h.life / h.max, 2));
      g.save();
      g.globalAlpha = alpha;
      g.translate(h.x, h.y);
      g.rotate(h.rot);

      g.save();
      g.rotate(h.cutAngle);
      g.beginPath();
      if (h.side > 0) g.rect(-h.r * 1.4, 0, h.r * 2.8, h.r * 1.4);
      else g.rect(-h.r * 1.4, -h.r * 1.4, h.r * 2.8, h.r * 1.4);
      g.clip();
      g.rotate(-h.cutAngle);

      if (h.isGolden) {
        g.shadowColor = '#facc15';
        g.shadowBlur = 18;
      }
      g.drawImage(img, -h.r, -h.r, h.r * 2, h.r * 2);
      g.restore();
      g.restore();
    }

    // 5. HUGE chunky flying fruits tossed slowly by Barons Muris!
    for (const f of this.fruits) {
      if (f.sliced || f.delay > 0) continue;
      g.save();
      g.translate(f.x, f.y);

      const auraR = f.r * (f.isGolden ? 1.55 + Math.sin(f.pulse) * 0.12 : 1.28);
      const rg = g.createRadialGradient(0, 0, f.r * 0.2, 0, 0, auraR);
      if (f.isGolden) {
        rg.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
        rg.addColorStop(0.55, 'rgba(250, 204, 21, 0.36)');
        rg.addColorStop(1, 'rgba(250, 204, 21, 0)');
      } else if (f.isSillyIce) {
        rg.addColorStop(0, 'rgba(186, 230, 253, 0.45)');
        rg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        rg.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
        rg.addColorStop(0.55, 'rgba(16, 18, 34, 0.34)');
        rg.addColorStop(1, 'rgba(16, 18, 34, 0)');
      }
      g.fillStyle = rg;
      g.beginPath();
      g.arc(0, 0, auraR, 0, Math.PI * 2);
      g.fill();

      g.rotate(f.rot);
      if (f.isSillyIce) {
        this._drawSillyIceCube(g, f.r);
      } else {
        const img = this.images.get(f.fruit.id);
        if (img && img.complete && img.naturalWidth) {
          g.drawImage(img, -f.r, -f.r, f.r * 2, f.r * 2);
        } else {
          g.fillStyle = f.fruit.hex || '#ff5a6e';
          g.beginPath(); g.arc(0, 0, f.r * 0.85, 0, Math.PI * 2); g.fill();
        }
        if (f.isGolden) {
          g.strokeStyle = 'rgba(254, 240, 138, 0.95)';
          g.lineWidth = 3;
          g.beginPath(); g.arc(0, 0, f.r * 1.04, 0, Math.PI * 2); g.stroke();
        }
      }
      g.restore();
    }

    // 6. Crisp diagonal katana slash flashes
    for (const s of this.slashes) {
      const u = s.life / s.max;
      const a = 1 - u;
      g.save();
      g.translate(s.x, s.y);
      g.rotate(s.angle);
      g.globalAlpha = a;
      g.shadowColor = s.glow;
      g.shadowBlur = 22;
      g.strokeStyle = s.color;
      g.lineWidth = Math.max(2, 7.5 * a);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-s.len * 0.5, 0);
      g.lineTo(s.len * 0.5, 0);
      g.stroke();
      g.restore();
    }

    // 7. Sleek luminous tapered katana blade trail
    if (this.trail.length >= 2) {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (let i = 1; i < this.trail.length; i++) {
        const p0 = this.trail[i - 1];
        const p1 = this.trail[i];
        const frac = Math.max(0, p1.life / p1.max) * (i / this.trail.length);
        g.strokeStyle = '#fbbf24';
        g.globalAlpha = frac * 0.62;
        g.lineWidth = Math.max(2.5, frac * 22);
        g.beginPath();
        g.moveTo(p0.x, p0.y);
        g.lineTo(p1.x, p1.y);
        g.stroke();

        g.strokeStyle = '#ffffff';
        g.globalAlpha = frac * 0.98;
        g.lineWidth = Math.max(1.5, frac * 8.5);
        g.beginPath();
        g.moveTo(p0.x, p0.y);
        g.lineTo(p1.x, p1.y);
        g.stroke();
      }
      g.restore();
    }

    // 8. Floating score & combo callouts
    for (const p of this.popups) {
      const u = p.life / p.max;
      const alpha = u < 0.18 ? u / 0.18 : Math.max(0, 1 - (u - 0.18) / 0.82);
      const scale = p.big ? (u < 0.20 ? 0.78 + u * 1.6 : 1.08) : 1.0;
      g.save();
      g.globalAlpha = alpha;
      g.translate(p.x, p.y);
      g.scale(scale, scale);
      g.font = p.big
        ? '900 21px "SF Pro Rounded", system-ui, sans-serif'
        : '800 17px "SF Pro Rounded", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(10, 12, 22, 0.78)';
      g.fillText(p.text, 0, 2);
      g.fillStyle = p.color;
      g.fillText(p.text, 0, 0);
      g.restore();
    }
  }
}
