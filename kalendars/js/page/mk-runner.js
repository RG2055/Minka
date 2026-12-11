/* Skrējiens: lightweight Chrome-Dino-style endless runner in the mood's place.
   - Simple, crisp controls: Space / ArrowUp / W / Tap = jump (short tap = low hop, hold = high jump),
     ArrowDown / S = duck & slide (or fast-fall in air).
   - 2 tiny pre-decoded WebP textures (~70 KB total): 4x3 Nano Banana 3 sprite atlas (ground & flying obstacles +
     Star, Coffee x2, Gift, Shield collectibles) + seamless grassy ground strip, plus existing 30-frame 3D hero strip.
   - Lightweight 3-layer parallax sky/mountains/pines cycling across 5 purple-free palettes every 300 points.
   - Zero work when idle, paused, hidden or off-screen; caps DPR and halves frame rate on low-spec hospital PCs. */
(function () {
  var V = '20261211rn4';
  var root = document.documentElement, LOW = root.classList.contains('mk-low-spec');
  var BUTNES = new URL('assets/butnes/', location.href).href;
  var RUNART = new URL('assets/runner/', location.href).href;
  var FW = 143, FH = 128, CELL = 128, BEST = 'mkRunnerBest', SFX_KEY = 'minkaCandySfxOff';

  // 5 bright & cozy biome palettes (STRICTLY zero purple/violet!) + soft atmospheric veil for the painted panorama
  var BIOMES = [
    { name: 'Rīts',      sky0: '#38BDF8', sky1: '#BAE6FD', sun: '#FFF3B0', mtn: '#4B86A8', pine: '#2D6A5F', soil: '#5B3A24', hud: '#0D2B3E', tint: 'rgba(255,244,210,0)',   night: false },
    { name: 'Saulriets', sky0: '#EA6A47', sky1: '#FCD38D', sun: '#FFF2B2', mtn: '#8E4A42', pine: '#4B3630', soil: '#4E2F1E', hud: '#3A1912', tint: 'rgba(246,120,56,0.28)', night: false },
    { name: 'Mežs',      sky0: '#1FA2A6', sky1: '#A7F3D0', sun: '#FEF9C3', mtn: '#2B6E73', pine: '#184E47', soil: '#4C3320', hud: '#0C2F2C', tint: 'rgba(18,148,124,0.18)', night: false },
    { name: 'Ziema',     sky0: '#2D8FD8', sky1: '#DDF4FF', sun: '#FFFFFF', mtn: '#5B8FB9', pine: '#2F5D7C', soil: '#4A4E5A', hud: '#0F2A44', tint: 'rgba(176,226,255,0.28)',night: false },
    { name: 'Nakts',     sky0: '#0B1D2E', sky1: '#183C52', sun: '#E2F2FF', mtn: '#122B3E', pine: '#0C2229', soil: '#362419', hud: '#091620', tint: 'rgba(8,26,48,0.56)',    night: true }
  ];

  // Sprite indices in 4x3 atlas.webp (128x128 each):
  // 0:rock 1:bush 2:mushrooms 3:stump 4:spikes | 5:bee 6:bat 7:cloud | 8:star 9:coffee 10:gift 11:shield
  var GROUND_OBS = [
    { k: 'rock', idx: 0, w: 50, h: 42, hb: [0.16, 0.22, 0.16, 0.04] },
    { k: 'bush', idx: 1, w: 54, h: 46, hb: [0.18, 0.20, 0.18, 0.04] },
    { k: 'mush', idx: 2, w: 48, h: 52, hb: [0.20, 0.18, 0.20, 0.04] },
    { k: 'stump', idx: 3, w: 50, h: 48, hb: [0.18, 0.16, 0.18, 0.04] },
    { k: 'spikes', idx: 4, w: 56, h: 36, hb: [0.12, 0.22, 0.12, 0.04] }
  ];
  var FLY_OBS = [
    { k: 'bee', idx: 5, w: 48, h: 40, hb: [0.18, 0.22, 0.18, 0.20] },
    { k: 'bat', idx: 6, w: 54, h: 36, hb: [0.18, 0.22, 0.18, 0.22] },
    { k: 'cloud', idx: 7, w: 54, h: 42, hb: [0.18, 0.20, 0.18, 0.20] }
  ];
  var ITEMS = [
    { k: 'star', idx: 8, w: 34, h: 34, pts: 50, label: '+50 ★', col: '#FFD84D' },
    { k: 'coffee', idx: 9, w: 32, h: 38, pts: 35, label: 'KAFIJA ×2!', col: '#FFAE42' },
    { k: 'gift', idx: 10, w: 36, h: 36, pts: 100, label: '+100 🎁', col: '#FF6B7A' },
    { k: 'shield', idx: 11, w: 34, h: 36, pts: 25, label: 'VAIROGS!', col: '#56D4FF' }
  ];

  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function lerpRgb(a, b, t) { return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')'; }
  var B_RGB = BIOMES.map(function (b) {
    return { sky0: hexRgb(b.sky0), sky1: hexRgb(b.sky1), mtn: hexRgb(b.mtn), pine: hexRgb(b.pine), soil: hexRgb(b.soil) };
  });

  function loadBmp(url, cb) {
    if (window.createImageBitmap && window.fetch) {
      fetch(url).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
        .then(function (b) { return createImageBitmap(b); })
        .then(cb, function () {});
    } else {
      var img = new Image();
      img.onload = function () { cb(img); };
      img.src = url;
    }
  }

  function open(o) {
    var box = o.mount, cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    cv.className = 'mk-run';
    cv.tabIndex = 0;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'Skrējiens: atstarpe vai uz augšu — lekt, uz leju — slīdēt');
    cv.style.cssText = 'display:block;width:100%;height:100%;outline-offset:-2px;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none';
    box.appendChild(cv);

    var W = 0, H = 0, dpr = 1, raf = 0, last = 0, skip = false, closed = false;
    var inBox = !!box.closest('.mk-cl-game');
    var state = 'idle', over = false;
    var heroBmp = null, atlasBmp = null, groundBmp = null, farBmp = null, midBmp = null, fgBmp = null;

    var score = 0, best = 0, level = 1, speed = 265, clock = 0;
    var biomeFrom = 0, biomeTo = 0, biomeAt = -9, levelAt = -9;
    var y = 0, vy = 0, onGround = true, ducking = false, runT = 0, jumpT = 0, landAt = -9;
    var shield = false, invuln = 0, coffeeT = 0, shakeT = 0;
    var things = [], pickups = [], parts = [], pops = [];
    var nextObs = 0, nextPick = 1.4, gScroll = 0, mScroll = 0, pScroll = 0, fgScroll = 0, overAt = 0;
    var clouds = [], stars = [];
    var ptrY0 = 0, ptrActive = false;
    var sfxOff = false;
    try { best = Number(localStorage.getItem(BEST)) || 0; } catch (_e) {}
    try { sfxOff = localStorage.getItem(SFX_KEY) === '1'; } catch (_e) {}

    // Crisp dry WebAudio synth (sleeps 15s after last sound)
    var ac = null, acT = 0;
    function note(f0, f1, dur, vol, type, wait) {
      if (sfxOff) return;
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        if (ac.state === 'suspended') ac.resume();
        var t = ac.currentTime + 0.004 + (wait || 0), osc = ac.createOscillator(), g = ac.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g); g.connect(ac.destination); osc.start(t); osc.stop(t + dur + 0.02);
        clearTimeout(acT); acT = setTimeout(function () { if (ac) ac.suspend(); }, 15000);
      } catch (_e) {}
    }

    function onAsset() { if (!closed && state !== 'run') draw(); }
    loadBmp(BUTNES + 'runner-' + (o.kind || 'koro') + '.webp?v=20261124rn2', function (b) { if (closed) { if (b.close) b.close(); return; } heroBmp = b; onAsset(); });
    loadBmp(RUNART + 'atlas.webp?v=' + V, function (b) { if (closed) { if (b.close) b.close(); return; } atlasBmp = b; onAsset(); });
    loadBmp(RUNART + 'ground.webp?v=' + V, function (b) { if (closed) { if (b.close) b.close(); return; } groundBmp = b; onAsset(); });
    loadBmp(RUNART + 'pano-far.webp?v=' + V, function (b) { if (closed) { if (b.close) b.close(); return; } farBmp = b; onAsset(); });
    loadBmp(RUNART + 'pano-mid.webp?v=' + V, function (b) { if (closed) { if (b.close) b.close(); return; } midBmp = b; onAsset(); });
    loadBmp(RUNART + 'pano-fg.webp?v=' + V, function (b) { if (closed) { if (b.close) b.close(); return; } fgBmp = b; onAsset(); });

    function groundY() { return H - Math.max(42, Math.round(H * 0.18)); }
    function heroSize() { return Math.max(46, Math.min(68, Math.round(H * 0.22))); }
    function heroX() { return Math.max(52, Math.round(W * 0.16)); }

    function initDecor() {
      clouds = [];
      for (var i = 0; i < 5; i++) clouds.push([Math.random() * (W + 100), 22 + Math.random() * (H * 0.34), 48 + Math.random() * 44, 0.55 + Math.random() * 0.35]);
      stars = [];
      for (var j = 0; j < 26; j++) stars.push([Math.random(), 0.06 + Math.random() * 0.44, 1 + Math.random() * 1.6, Math.random() * 6.28]);
    }
    function resize() {
      var r = box.getBoundingClientRect();
      if (!r.width || !r.height) return;
      dpr = LOW ? 1 : Math.min(2, window.devicePixelRatio || 1);
      W = Math.round(r.width); H = Math.round(r.height);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!clouds.length) initDecor();
      if (state !== 'run') draw();
    }
    var ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(box); else resize();

    function burst(px, py, col, n, spd) {
      for (var i = 0; i < n && parts.length < 28; i++) {
        var ang = Math.random() * Math.PI * 2, v = (spd || 90) * (0.35 + Math.random() * 0.75);
        parts.push({ x: px, y: py, vx: Math.cos(ang) * v - speed * 0.15, vy: Math.sin(ang) * v - 40, r: 2.5 + Math.random() * 3.5, col: col, life: 0.32 + Math.random() * 0.22, max: 0.54 });
      }
    }
    function addPop(px, py, txt, col) {
      if (pops.length > 6) pops.shift();
      pops.push({ x: px, y: py, txt: txt, col: col || '#FFF', life: 0.85, max: 0.85 });
    }

    function reset() {
      score = 0; level = 1; speed = 265; clock = 0;
      biomeFrom = biomeTo = 0; biomeAt = -9; levelAt = -9;
      y = 0; vy = 0; onGround = true; ducking = false; over = false;
      shield = false; invuln = 0; coffeeT = 0; shakeT = 0;
      things = []; pickups = []; parts = []; pops = [];
      nextObs = 0.85; nextPick = 1.6;
    }

    function spawnObs() {
      var sc = heroSize() / 62;
      var flyChance = level < 2 ? 0 : (level < 4 ? 0.28 : 0.36);
      if (Math.random() < flyChance) {
        var fPool = level < 3 ? FLY_OBS.slice(0, 2) : FLY_OBS;
        var fo = fPool[Math.floor(Math.random() * fPool.length)];
        // High (duck/slide under!) vs low (jump over!)
        var high = Math.random() < 0.62;
        var fly = high ? heroSize() * 0.78 : heroSize() * 0.12;
        things.push({
          idx: fo.idx, k: fo.k, flying: true, high: high,
          x: W + 40, w: fo.w * sc, h: fo.h * sc, fly: fly, hb: fo.hb, ph: Math.random() * 6.28
        });
      } else {
        var gPool = level < 2 ? GROUND_OBS.slice(0, 4) : GROUND_OBS;
        var go = gPool[Math.floor(Math.random() * gPool.length)];
        things.push({
          idx: go.idx, k: go.k, flying: false, high: false,
          x: W + 40, w: go.w * sc, h: go.h * sc, fly: 0, hb: go.hb, ph: 0
        });
      }
      // Fair time-based gap so every speed stays 100% playable (Chrome Dino rule)
      nextObs = Math.max(0.62, 0.92 + Math.random() * 0.82 - Math.min(0.28, (level - 1) * 0.04));
    }

    function spawnPickup() {
      var r = Math.random(), it;
      if (r < 0.52) it = ITEMS[0];            // Gold star
      else if (r < 0.74) it = ITEMS[1];       // Coffee x2 boost
      else if (r < 0.89) it = ITEMS[2];       // Gift +100
      else it = shield ? ITEMS[0] : ITEMS[3]; // Shield (star if already shielded)
      var sc = heroSize() / 62;
      var alt = Math.random() < 0.58 ? heroSize() * 1.18 : heroSize() * 0.32;
      pickups.push({
        idx: it.idx, k: it.k, pts: it.pts, label: it.label, col: it.col,
        x: W + 44, w: it.w * sc, h: it.h * sc, fly: alt, ph: Math.random() * 6.28
      });
      nextPick = 2.1 + Math.random() * 2.2;
    }

    function press() {
      if (closed) return;
      if (state !== 'run') {
        if (state === 'over' && performance.now() - overAt < 380) return;
        reset(); state = 'run'; last = 0;
        note(420, 680, 0.08, 0.08);
        loop();
        return;
      }
      if (onGround) {
        ducking = false;
        vy = -Math.sqrt(2 * 2650 * heroSize() * 2.15);
        onGround = false; jumpT = 0;
        burst(heroX(), groundY() - 2, 'rgba(255,255,255,.78)', 6, 75);
        note(500, 920, 0.08, 0.085);
      }
    }
    function release() {
      if (!onGround && vy < 0) vy *= 0.56;
    }
    function setDuck(on) {
      if (state !== 'run') return;
      ducking = !!on;
      if (ducking && !onGround && vy < 480) vy = 560; // crisp fast-fall like Chrome Dino!
    }

    function step(dt) {
      clock += dt;
      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (coffeeT > 0) coffeeT = Math.max(0, coffeeT - dt);
      if (shakeT > 0) shakeT = Math.max(0, shakeT - dt);

      var curSpd = speed * (coffeeT > 0 ? 1.18 : 1);
      score += dt * (curSpd / 20) * (coffeeT > 0 ? 2 : 1);
      var lv = Math.floor(score / 300) + 1;
      if (lv !== level) {
        level = lv;
        speed = Math.min(580, 265 + (lv - 1) * 28);
        biomeFrom = biomeTo;
        biomeTo = (lv - 1) % BIOMES.length;
        biomeAt = clock; levelAt = clock;
        addPop(W * 0.5, H * 0.34, 'LĪMENIS ' + level + '!', '#FFE566');
        note(660, 990, 0.07, 0.075); note(990, 1320, 0.1, 0.08, 'triangle', 0.08);
      }

      runT += dt * (curSpd / 250);
      if (!onGround) {
        vy += 2650 * dt; y += vy * dt; jumpT += dt;
        if (y >= 0) {
          y = 0; vy = 0; onGround = true; landAt = clock;
          burst(heroX(), groundY() - 2, 'rgba(232,224,200,.72)', 5, 60);
        }
      } else if (ducking && Math.random() < dt * 16) {
        parts.push({ x: heroX() - 10, y: groundY() - 3, vx: -curSpd * 0.35, vy: -18 - Math.random() * 25, r: 2.5 + Math.random() * 2, col: 'rgba(240,235,215,.65)', life: 0.25, max: 0.25 });
      }

      var gTileW = groundBmp ? Math.round(groundBmp.width * ((H - groundY() + 18) / groundBmp.height)) : 220;
      gScroll = (gScroll + curSpd * dt) % Math.max(60, gTileW);
      mScroll += curSpd * 0.11 * dt;
      pScroll += curSpd * 0.34 * dt;
      fgScroll += curSpd * 1.24 * dt;
      clouds.forEach(function (c) { c[0] -= curSpd * 0.08 * dt; if (c[0] < -c[2] * 1.4) { c[0] = W + c[2]; c[1] = 20 + Math.random() * (H * 0.34); } });

      nextObs -= dt;
      if (nextObs <= 0) spawnObs();
      nextPick -= dt;
      if (nextPick <= 0) spawnPickup();

      var s = heroSize(), px = heroX(), pw = s * FW / FH, g = groundY();
      // Forgiving hitbox matching hero body (even lower when ducking/sliding!)
      var hTall = ducking && onGround ? s * 0.44 : s * 0.72;
      var bx0 = px - pw * 0.23, bx1 = px + pw * 0.23;
      var by1 = g + y, by0 = by1 - hTall;

      // Update & test collectibles
      for (var j = pickups.length - 1; j >= 0; j--) {
        var pk = pickups[j];
        pk.x -= curSpd * dt;
        if (pk.x + pk.w < -20) { pickups.splice(j, 1); continue; }
        var bob = Math.sin(clock * 5.2 + pk.ph) * 4;
        var py1 = g - pk.fly + bob, py0 = py1 - pk.h;
        if (bx1 > pk.x && bx0 < pk.x + pk.w && by1 > py0 && by0 < py1) {
          score += pk.pts;
          if (pk.k === 'shield') { shield = true; note(520, 1040, 0.14, 0.09, 'sine'); }
          else if (pk.k === 'coffee') { coffeeT = 5.0; note(580, 1160, 0.08, 0.08); note(880, 1480, 0.1, 0.08, 'triangle', 0.07); }
          else if (pk.k === 'gift') { note(620, 1240, 0.11, 0.09); note(930, 1560, 0.12, 0.08, 'sine', 0.08); }
          else { note(740, 1180, 0.09, 0.08, 'sine'); }
          burst(pk.x + pk.w * 0.5, py0 + pk.h * 0.5, pk.col, 9, 110);
          addPop(pk.x + pk.w * 0.5, py0 - 4, pk.label, pk.col);
          pickups.splice(j, 1);
        }
      }

      // Update & test obstacles
      for (var i = things.length - 1; i >= 0; i--) {
        var t = things[i];
        t.x -= curSpd * (t.flying ? 1.08 : 1) * dt;
        if (t.x + t.w < -30) { things.splice(i, 1); continue; }
        var fbob = t.flying ? Math.sin(clock * 6 + t.ph) * 4 : 0;
        var ty1 = g - t.fly + fbob, ty0 = ty1 - t.h;
        var hx0 = t.x + t.w * t.hb[0], hx1 = t.x + t.w * (1 - t.hb[2]);
        var hy0 = ty0 + t.h * t.hb[1], hy1 = ty1 - t.h * t.hb[3];
        if (invuln <= 0 && bx1 > hx0 && bx0 < hx1 && by1 > hy0 && by0 < hy1) {
          if (shield) {
            shield = false; invuln = 0.85; shakeT = 0.22;
            burst(t.x + t.w * 0.5, ty0 + t.h * 0.5, '#6CE5FF', 12, 140);
            addPop(px, by0 - 8, 'VAIROGS GLĀBA!', '#6CE5FF');
            things.splice(i, 1);
            note(420, 180, 0.14, 0.1, 'triangle');
          } else {
            over = true; state = 'over'; landAt = clock; overAt = performance.now(); shakeT = 0.28;
            burst(px + 8, by0 + 12, '#FFE066', 12, 130);
            note(200, 68, 0.19, 0.12, 'square');
            if (score > best) { best = Math.floor(score); try { localStorage.setItem(BEST, String(best)); } catch (_e) {} }
          }
        }
      }

      // Particles & floating text
      for (var p = parts.length - 1; p >= 0; p--) {
        var pt = parts[p];
        pt.life -= dt;
        if (pt.life <= 0) { parts.splice(p, 1); continue; }
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 320 * dt;
      }
      for (var q = pops.length - 1; q >= 0; q--) {
        var po = pops[q];
        po.life -= dt;
        if (po.life <= 0) { pops.splice(q, 1); continue; }
        po.y -= 38 * dt;
      }
    }

    function drawHills(offset, baseH, amp, stepW, col) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (var x = -stepW; x <= W + stepW * 2; x += stepW) {
        var wx = x - (offset % stepW);
        var idx = Math.floor((x + offset) / stepW);
        var peak = baseH - amp * (0.45 + 0.55 * Math.abs(Math.sin(idx * 1.73 + 0.6)));
        ctx.lineTo(wx, peak);
      }
      ctx.lineTo(W + stepW, H);
      ctx.closePath();
      ctx.fill();
    }

    function drawPines(offset, g, col) {
      ctx.fillStyle = col;
      // Smooth rolling treeline base extending cleanly behind the grass (zero gaps!)
      ctx.beginPath();
      ctx.moveTo(0, g + 26);
      for (var bx = -40; bx <= W + 80; bx += 40) {
        var wx = bx - (offset % 40);
        var bidx = Math.floor((bx + offset) / 40);
        ctx.lineTo(wx, g - 28 - Math.abs(Math.sin(bidx * 1.15)) * 12);
      }
      ctx.lineTo(W + 80, g + 26);
      ctx.closePath();
      ctx.fill();
      // 2-tier stylized pine tree silhouettes (one single fast path!)
      var gap = 52;
      ctx.beginPath();
      for (var x = -gap; x <= W + gap * 2; x += gap) {
        var tx = x - (offset % gap);
        var idx = Math.floor((x + offset) / gap);
        var th = 34 + Math.abs(Math.sin(idx * 2.41)) * 34;
        var tw = 15 + Math.abs(Math.cos(idx * 1.37)) * 9;
        var baseY = g - 18;
        // Lower bough tier
        ctx.moveTo(tx, baseY - th * 0.72);
        ctx.lineTo(tx - tw, baseY);
        ctx.lineTo(tx + tw, baseY);
        ctx.closePath();
        // Upper crown tier
        ctx.moveTo(tx, baseY - th);
        ctx.lineTo(tx - tw * 0.72, baseY - th * 0.42);
        ctx.lineTo(tx + tw * 0.72, baseY - th * 0.42);
        ctx.closePath();
      }
      ctx.fill();
    }

    function draw() {
      if (!W) return;
      var bt = Math.min(1, Math.max(0, (clock - biomeAt) / 0.9));
      var bf = B_RGB[biomeFrom], bto = B_RGB[biomeTo], bObj = BIOMES[biomeTo];
      var g = groundY(), s = heroSize(), px = heroX(), pw = s * FW / FH;

      ctx.save();
      if (shakeT > 0) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);

      // 1. Sky gradient
      var sky = ctx.createLinearGradient(0, 0, 0, g);
      sky.addColorStop(0, lerpRgb(bf.sky0, bto.sky0, bt));
      sky.addColorStop(1, lerpRgb(bf.sky1, bto.sky1, bt));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Night stars (only in night biome)
      if (bObj.night) {
        ctx.fillStyle = 'rgba(255,255,255,.72)';
        for (var si = 0; si < stars.length; si++) {
          var st = stars[si];
          var a = 0.45 + 0.55 * Math.sin(clock * 2.6 + st[3]);
          ctx.globalAlpha = a * bt;
          ctx.fillRect(st[0] * W, st[1] * g, st[2], st[2]);
        }
        ctx.globalAlpha = 1;
      }

      // Sun / Moon disc
      var sunX = Math.round(W * 0.78), sunY = Math.round(Math.min(72, g * 0.24));
      ctx.fillStyle = bObj.sun;
      ctx.globalAlpha = 0.22;
      ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.beginPath(); ctx.arc(sunX, sunY, 20, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      // Drifting soft vector clouds ONLY as fallback before painterly pano-far.webp finishes loading!
      if (!farBmp) {
        ctx.save();
        ctx.fillStyle = bObj.night ? '#B4DCF5' : '#FFFFFF';
        ctx.globalAlpha = bObj.night ? 0.14 : 0.62;
        for (var ci = 0; ci < clouds.length; ci++) {
          var cl = clouds[ci], cw2 = cl[2], ch2 = cw2 * 0.34;
          ctx.beginPath();
          ctx.roundRect(cl[0], cl[1], cw2, ch2, ch2 * 0.5);
          ctx.arc(cl[0] + cw2 * 0.32, cl[1] + 1, ch2 * 0.52, 0, Math.PI * 2);
          ctx.arc(cl[0] + cw2 * 0.64, cl[1] - ch2 * 0.08, ch2 * 0.62, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Seamless 3D Storybook Parallax Panorama (Far Mountains/Cottage + Midground Pine/Birch Treeline + Soft Biome Atmosphere!)
      if (farBmp) {
        var farH = Math.max(120, Math.round(g * 0.92));
        var farW = Math.max(240, Math.round(farBmp.width * (farH / farBmp.height)));
        var farOff = Math.floor(mScroll % farW);
        var farY = Math.round(g - farH + 14);
        for (var fx = -farOff; fx < W + farW; fx += farW) {
          ctx.drawImage(farBmp, fx, farY, farW, farH);
        }
      } else {
        drawHills(mScroll, g - 34, Math.min(86, g * 0.32), 110, lerpRgb(bf.mtn, bto.mtn, bt));
      }
      if (midBmp) {
        var midH = Math.max(82, Math.round(g * 0.54));
        var midW = Math.max(220, Math.round(midBmp.width * (midH / midBmp.height)));
        var midOff = Math.floor(pScroll % midW);
        var midY = Math.round(g - midH + 10);
        for (var mx = -midOff; mx < W + midW; mx += midW) {
          ctx.drawImage(midBmp, mx, midY, midW + 1, midH);
        }
      } else {
        drawPines(pScroll, g, lerpRgb(bf.pine, bto.pine, bt));
      }
      // Subtle atmospheric biome tint veil over far/mid layers (0 WebGL cost, transforms panorama cleanly across all 5 biomes!)
      if (bObj.tint && bObj.tint !== 'rgba(255,244,210,0)') {
        ctx.save();
        ctx.globalAlpha = bt;
        ctx.fillStyle = bObj.tint;
        ctx.fillRect(0, 0, W, g + 8);
        ctx.restore();
      }

      // 3. Tiling lush grassy ground + earth fill below (sandy walking path aligned right at y = g!)
      ctx.fillStyle = lerpRgb(bf.soil, bto.soil, bt);
      ctx.fillRect(0, g + 16, W, H - g);
      if (groundBmp) {
        var gh = Math.max(74, H - g + 36);
        var gw = Math.round(groundBmp.width * (gh / groundBmp.height));
        for (var gx = -Math.round(gScroll % gw); gx < W + gw; gx += gw) {
          ctx.drawImage(groundBmp, gx, g - 36, gw + 1, gh);
        }
      } else {
        ctx.fillStyle = '#4CA64C'; ctx.fillRect(0, g - 4, W, 12);
      }

      // Coffee x2 speed lines
      if (coffeeT > 0) {
        ctx.strokeStyle = 'rgba(255, 224, 110, .42)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (var li = 0; li < 6; li++) {
          var lx = ((W - ((clock * 640 + li * 167) % (W + 140))) | 0);
          var ly = 36 + ((li * 53) % Math.max(60, g - 60));
          ctx.moveTo(lx, ly); ctx.lineTo(lx + 42, ly);
        }
        ctx.stroke();
      }

      // 4. Collectibles (glowing halo + sprite)
      for (var j = 0; j < pickups.length; j++) {
        var pk = pickups[j], bob = Math.sin(clock * 5.2 + pk.ph) * 4;
        var py = Math.round(g - pk.fly - pk.h + bob);
        ctx.fillStyle = pk.col; ctx.globalAlpha = 0.24;
        ctx.beginPath(); ctx.arc(pk.x + pk.w * 0.5, py + pk.h * 0.5, pk.w * 0.58, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        if (atlasBmp) {
          ctx.drawImage(atlasBmp, (pk.idx % 4) * CELL, Math.floor(pk.idx / 4) * CELL, CELL, CELL, Math.round(pk.x), py, Math.round(pk.w), Math.round(pk.h));
        }
      }

      // 5. Obstacles (with crisp ground contact shadow)
      for (var i = 0; i < things.length; i++) {
        var t = things[i], fbob = t.flying ? Math.sin(clock * 6 + t.ph) * 4 : 0;
        var ty = Math.round(g - t.fly - t.h + fbob);
        // Contact shadow on ground
        ctx.fillStyle = 'rgba(10, 18, 12, .28)';
        var shW = t.w * (t.flying ? 0.34 : 0.44);
        ctx.beginPath(); ctx.ellipse(t.x + t.w * 0.5, g + 3, shW, 5, 0, 0, Math.PI * 2); ctx.fill();
        if (atlasBmp) {
          ctx.drawImage(atlasBmp, (t.idx % 4) * CELL, Math.floor(t.idx / 4) * CELL, CELL, CELL, Math.round(t.x), ty + (t.flying ? 0 : 4), Math.round(t.w), Math.round(t.h));
        } else {
          ctx.fillStyle = '#334155'; ctx.fillRect(t.x, ty, t.w, t.h);
        }
      }

      // 6. Hero (ground shadow + 30-frame 3D animated monster + duck/shield visual)
      var hScale = Math.max(0.45, 1 + y / (s * 3.2));
      ctx.fillStyle = 'rgba(10, 18, 12, .32)';
      ctx.beginPath(); ctx.ellipse(px, g + 4, (ducking && onGround ? pw * 0.38 : pw * 0.30) * hScale, 5.5 * hScale, 0, 0, Math.PI * 2); ctx.fill();

      var f = 0;
      if (over) f = 27;
      else if (ducking && onGround) f = 26;
      else if (!onGround) f = 12 + Math.min(11, Math.floor(jumpT / 0.62 * 12));
      else if (state === 'run') f = clock - landAt < 0.09 ? 26 : Math.floor(runT * 15) % 12;

      var drawW = ducking && onGround ? pw * 1.18 : pw;
      var drawH = ducking && onGround ? s * 0.66 : s;
      var blink = invuln > 0 && Math.floor(invuln * 18) % 2 === 0;
      if (!blink) {
        if (heroBmp) {
          ctx.drawImage(heroBmp, f * FW, 0, FW, FH, Math.round(px - drawW / 2), Math.round(g + y - drawH + drawH * 0.08), Math.round(drawW), Math.round(drawH));
        } else {
          ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.arc(px, g + y - drawH * 0.5, drawH * 0.42, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Active Shield bubble ring around hero
      if (shield) {
        ctx.save();
        ctx.strokeStyle = 'rgba(118, 228, 255, .92)';
        ctx.fillStyle = 'rgba(72, 198, 255, .18)';
        ctx.lineWidth = 2.5;
        var sr = Math.max(drawW, drawH) * 0.52 + Math.sin(clock * 6) * 1.5;
        ctx.beginPath(); ctx.arc(px, g + y - drawH * 0.46, sr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // 7. Particles & floating score/powerup pops
      for (var pi = 0; pi < parts.length; pi++) {
        var pt = parts[pi];
        ctx.globalAlpha = Math.max(0, pt.life / pt.max);
        ctx.fillStyle = pt.col;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (var qi = 0; qi < pops.length; qi++) {
        var po = pops[qi];
        ctx.globalAlpha = Math.max(0, po.life / po.max);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = "800 13px 'Google Sans', Inter, system-ui, sans-serif";
        ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 3;
        ctx.strokeText(po.txt, po.x, po.y);
        ctx.fillStyle = po.col;
        ctx.fillText(po.txt, po.x, po.y);
      }
      // 7b. Fast Foreground Parallax Grass & Wildflower Speed Strip (strictly below hero's feet so it NEVER obscures obstacles!)
      if (fgBmp && !LOW) {
        var fgH = Math.max(22, Math.min(46, Math.round((H - g) * 0.72)));
        var fgW = Math.max(160, Math.round(fgBmp.width * (fgH / fgBmp.height)));
        var fgOff = Math.floor(fgScroll % fgW);
        var fgY = Math.round(H - fgH + 4);
        ctx.save();
        ctx.globalAlpha = bObj.night ? 0.65 : 0.92;
        for (var qx = -fgOff; qx < W + fgW; qx += fgW) {
          ctx.drawImage(fgBmp, qx, fgY, fgW + 1, fgH);
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // 8. Clean HUD (Level pill top-left, active buff pills, Score + Best top-right clear of window controls)
      var rightPad = inBox ? 104 : 14;
      // Level pill
      var lvPop = Math.max(0, 1 - (clock - levelAt) / 0.5);
      ctx.save();
      ctx.translate(12, 12);
      if (lvPop > 0) ctx.scale(1 + lvPop * 0.14, 1 + lvPop * 0.14);
      ctx.fillStyle = 'rgba(10, 22, 32, .56)';
      ctx.beginPath(); ctx.roundRect(0, 0, 82, 26, 13); ctx.fill();
      ctx.fillStyle = '#FFE580'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = "800 12px 'Google Sans', Inter, system-ui, sans-serif";
      ctx.fillText('Līmenis ' + level, 41, 13.5);
      ctx.restore();

      // Active power-up status pills next to Level
      var pillX = 100;
      if (shield) {
        ctx.fillStyle = 'rgba(14, 116, 184, .82)';
        ctx.beginPath(); ctx.roundRect(pillX, 12, 68, 26, 13); ctx.fill();
        ctx.fillStyle = '#E0F7FF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = "700 11px 'Google Sans', Inter, system-ui, sans-serif";
        ctx.fillText('🛡️ Vairogs', pillX + 34, 25.5);
        pillX += 74;
      }
      if (coffeeT > 0) {
        ctx.fillStyle = 'rgba(186, 86, 16, .86)';
        ctx.beginPath(); ctx.roundRect(pillX, 12, 76, 26, 13); ctx.fill();
        ctx.fillStyle = '#FFF3C4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = "800 11px 'Google Sans', Inter, system-ui, sans-serif";
        ctx.fillText('☕ ×2 ' + Math.ceil(coffeeT) + 's', pillX + 38, 25.5);
      }

      // Score & Best pill (top-right, clear of - □ × window controls)
      var scStr = String(Math.floor(score)).padStart(4, '0');
      var scBoxW = Math.max(92, best ? 112 : 92);
      var scBoxX = W - rightPad - scBoxW;
      ctx.fillStyle = 'rgba(10, 22, 32, .56)';
      ctx.beginPath(); ctx.roundRect(scBoxX, 10, scBoxW, best ? 40 : 30, 14); ctx.fill();
      ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = "800 20px 'M3 Digits', 'Google Sans', Inter, system-ui, sans-serif";
      ctx.fillText(scStr, scBoxX + scBoxW - 10, 30);
      if (best) {
        ctx.fillStyle = '#FFE580';
        ctx.font = "700 10px 'Google Sans', Inter, system-ui, sans-serif";
        ctx.fillText('★ LABĀKAIS ' + best, scBoxX + scBoxW - 10, 44);
      }

      // 9. Clean Idle / Game Over overlay card
      if (state !== 'run') {
        var cw3 = Math.min(256, W - 36), ch3 = state === 'over' ? 116 : 86;
        var cx3 = Math.round((W - cw3) / 2), cy3 = Math.round(H * 0.40 - ch3 / 2);
        ctx.fillStyle = 'rgba(12, 26, 38, .82)';
        ctx.strokeStyle = 'rgba(255, 255, 255, .24)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(cx3, cy3, cw3, ch3, 18); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (state === 'over') {
          ctx.fillStyle = '#FFE580';
          ctx.font = "800 15px 'Google Sans', Inter, system-ui, sans-serif";
          ctx.fillText('SPĒLE BEIGUSIES', W / 2, cy3 + 24);
          ctx.fillStyle = '#E2F1FA';
          ctx.font = "700 12px 'Google Sans', Inter, system-ui, sans-serif";
          ctx.fillText('Rezultāts: ' + Math.floor(score) + '      Labākais: ' + best, W / 2, cy3 + 48);
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath(); ctx.roundRect(W / 2 - 74, cy3 + 68, 148, 32, 16); ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = "800 12.5px 'Google Sans', Inter, system-ui, sans-serif";
          ctx.fillText('↻ MĒĢINĀT VĒLREIZ', W / 2, cy3 + 84.5);
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = "800 15px 'Google Sans', Inter, system-ui, sans-serif";
          ctx.fillText('Spied, lai lektu!', W / 2, cy3 + 30);
          ctx.fillStyle = 'rgba(220, 240, 255, .82)';
          ctx.font = "600 11.5px 'Google Sans', Inter, system-ui, sans-serif";
          ctx.fillText('Space / ↑ lēkt      ↓ slīdēt      ★ ☕ 🎁 🛡️', W / 2, cy3 + 58);
        }
      }
    }

    function loop(now) {
      if (closed || state !== 'run') { raf = 0; draw(); return; }
      raf = requestAnimationFrame(loop);
      if (!now) return;
      if (LOW && (skip = !skip)) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (dt) step(dt);
      draw();
    }
    function pause() { if (raf) { cancelAnimationFrame(raf); raf = 0; } last = 0; }
    function resume() { if (state === 'run' && !raf && !document.hidden) loop(); }

    function down(e) {
      e.preventDefault();
      cv.style.outline = 'none';
      cv.focus({ preventScroll: true });
      ptrActive = true; ptrY0 = e.clientY;
      press();
    }
    function move(e) {
      if (!ptrActive) return;
      if (e.clientY - ptrY0 > 26) setDuck(true);
    }
    function up() {
      ptrActive = false;
      setDuck(false);
      release();
    }
    cv.addEventListener('blur', function () { cv.style.outline = ''; });
    function key(e) {
      var jumpK = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
      var duckK = e.code === 'ArrowDown' || e.code === 'KeyS';
      if (!jumpK && !duckK) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (state !== 'run' && document.activeElement !== cv && !cv.matches(':hover')) return;
      e.preventDefault();
      if (duckK) { setDuck(e.type === 'keydown'); return; }
      if (e.type === 'keyup') { release(); return; }
      if (!e.repeat) press();
    }
    function vis() { if (document.hidden) pause(); else resume(); }
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    document.addEventListener('visibilitychange', vis);
    var io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (en) { if (en[en.length - 1].isIntersecting) resume(); else pause(); }) : null;
    if (io) io.observe(cv);

    // Sync toolbar Sound button with Skrējiens too
    window.__mkRunnerCmd = {
      sound: function () {
        sfxOff = !sfxOff;
        try { localStorage.setItem(SFX_KEY, sfxOff ? '1' : '0'); } catch (_e) {}
        if (!sfxOff) note(620, 880, 0.06, 0.07);
        try { window.dispatchEvent(new CustomEvent('mk-candy-hud', { detail: { sfxOff: sfxOff } })); } catch (_e) {}
      },
      sfxOff: function () { return sfxOff; }
    };

    return {
      close: function () {
        closed = true; pause();
        if (window.__mkRunnerCmd) delete window.__mkRunnerCmd;
        cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move);
        cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up);
        window.removeEventListener('keydown', key); window.removeEventListener('keyup', key);
        document.removeEventListener('visibilitychange', vis);
        if (ro) ro.disconnect(); if (io) io.disconnect();
        [heroBmp, atlasBmp, groundBmp, farBmp, midBmp, fgBmp].forEach(function (b) { if (b && b.close) try { b.close(); } catch (_e) {} });
        heroBmp = atlasBmp = groundBmp = farBmp = midBmp = fgBmp = null;
        clearTimeout(acT); if (ac) { try { ac.close(); } catch (_e) {} ac = null; }
        cv.remove();
      },
      state: function () {
        var px2 = heroX(), near = things.filter(function (t) { return t.x + t.w > px2; }).sort(function (a, b) { return a.x - b.x; })[0];
        return { state: state, score: Math.floor(score), best: best, level: level, things: things.length, pickups: pickups.length, running: !!raf, y: Math.round(y), ducking: ducking, shield: shield, coffee: Math.round(coffeeT * 10) / 10, ahead: near ? Math.round(near.x - px2) : -1, high: !!(near && near.high), speed: Math.round(speed) };
      },
      level: function (n) { score = (n - 1) * 300 + 1; },
      press: press, release: release, duck: setDuck
    };
  }
  window.MinkaRunner = { open: open };
})();
