(function () {
  'use strict';
  if (window.MinkaCoffeeWorld) return;

  var ASSET = 'assets/candy/coffee/';
  var STORE_KEY = 'minkaCoffeeWorldV1';

  /* ── Safe Web Audio SoundManager Wrapper ── */
  function sfx(name, a, b) {
    try {
      var sm = window.MinkaCoffeeSound;
      if (sm && typeof sm[name] === 'function') sm[name](a, b);
    } catch (_e) {}
  }

  var MAX_LV = 100;
  var TIER_TAGS = ['', 'II: Zelta grauzdējums', 'III: Baristas meistars', 'IV: Leģendu espreso'];

  /* ── 5 Biomes × 4 Tiers = 20 Chapters × 5 Levels = 100 Levels (20 Boss Battles!) ── */
  var BIOMES = [
    {
      id: 0, name: 'Kafijas ieleja', sub: 'Līmeņi 1–5, želejas vairogs',
      boss: 'Espreso Milzis', bossImg: ASSET + 'boss-0-v2.webp?v=2', sheet5: ASSET + 'boss-0-sheet5.webp?v=2',
      mech: 'shield', mechLabel: 'Želejas vairogs', mascotCall: 'AIZIET!',
      lore: '“Vafeļu kroņa sargs! Tikai īstas pupiņas spēj salauzt manu vairogu!”',
      healQuip: 'Malks espreso — es atkal spēcīgs!',
      attackQuip: 'Saņemiet želeju!',
      mechDesc: 'Aktivizē Želejas vairogu (–50% bojājumi) un pie 50% HP padzeras espreso (+350 HP) — sasit vairogu ar pupiņām vai bumbu!',
      tileImg: ASSET + 'biome-0.webp?v=1', hp: 3800, beans: 24, moves: 22, healAmt: 350
    },
    {
      id: 1, name: 'Kapučīno mākoņi', sub: 'Līmeņi 6–10, piena putas',
      boss: 'Putu Karalis', bossImg: ASSET + 'boss-1-v2.webp?v=2', sheet5: ASSET + 'boss-1-sheet5.webp?v=1',
      mech: 'foam', mechLabel: 'Piena putu mākonis', mascotCall: 'PUTAS!',
      lore: '“Kanēļa zizlis un biezs putu mākonis apslēps tavus gājienus!”',
      healQuip: 'Svaiga putu cepure! +400 HP!',
      attackQuip: '“Piena putu vētra!”',
      mechDesc: 'Ik pēc 3 gājieniem uzpūš piena putas uz 3 kauliņiem un pie 50% HP atjauno dzīvības — tīri putas ar blakus kombināciju!',
      tileImg: ASSET + 'biome-1.webp?v=1', hp: 4800, beans: 28, moves: 22, healAmt: 400
    },
    {
      id: 2, name: 'Ledus lattes ezers', sub: 'Līmeņi 11–15, ledus barjera',
      boss: 'Ledus Lattes Golems', bossImg: ASSET + 'boss-2-v2.webp?v=2', sheet5: ASSET + 'boss-2-sheet5.webp?v=1',
      mech: 'ice', mechLabel: 'Ledus barjera', mascotCall: 'SADZEL!',
      lore: '“Saldā ledus sirds! Sasaldēšu lauku, pirms paspēsi iedzert!”',
      healQuip: 'Ledus kristāli dziedē mani!',
      attackQuip: '“Aizsalsti, kafijas mīli!”',
      mechDesc: 'Sasaldē kauliņus 2-sitienu ledus kubiņos un pie 50% HP uzceļ Ledus barjeru — lauz ledu ar kombinācijām vai Putotāju!',
      tileImg: ASSET + 'biome-2.webp?v=1', hp: 5800, beans: 30, moves: 23, healAmt: 450
    },
    {
      id: 3, name: 'Mokas vulkāns', sub: 'Līmeņi 16–20, karstās mokas lava',
      boss: 'Mokas Vulkāns', bossImg: ASSET + 'boss-3-v2.webp?v=2', sheet5: ASSET + 'boss-3-sheet5.webp?v=1',
      mech: 'mocha', mechLabel: 'Mokas lava', mascotCall: 'KARSTS!',
      lore: '“Kausētas šokolādes un mokas izvirdums — iznīcini lavu, citādi tā augs!”',
      healQuip: 'Vulkāna spēks! +500 HP!',
      attackQuip: '“Mokas izvirdums!”',
      mechDesc: 'Met karstās mokas lavas blokus, kas izplešas uz blakus šūnu, ja nevienu nesasit gājienā!',
      tileImg: ASSET + 'biome-3.webp?v=1', hp: 6800, beans: 32, moves: 24, healAmt: 500
    },
    {
      id: 4, name: 'Melnās kafijas pils', sub: 'Līmeņi 21–25, lipīgais sīrups',
      boss: 'Sīrupa Burvis', bossImg: ASSET + 'boss-4-v2.webp?v=3', sheet5: ASSET + 'boss-4-sheet5.webp?v=1',
      mech: 'syrup', mechLabel: 'Karameļu tīkls', mascotCall: 'MAĢIJA!',
      lore: '“Pēdējais cietoksnis! Karameļu tīkls un sajaukts lauks pārbaudīs tavu meistarību!”',
      healQuip: 'Tumšā eliksīra burvestība! +600 HP!',
      attackQuip: '“Lipīgais tīkls un virpulis!”',
      mechDesc: 'Uzlej lipīgo karameļu tīklu (bloķē kauliņu) un ik pēc 4 gājieniem sajauc laukuma daļu!',
      tileImg: ASSET + 'biome-0.webp?v=1', hp: 8200, beans: 36, moves: 25, healAmt: 600
    }
  ];

  /* ── 4 Exciting Unique Normal-Level Mechanics (repeat across all 5 biomes!) ── */
  var NORMAL_MODES = {
    stream: {
      key: 'stream', short: 'Straume', title: 'ESPRESO STRAUME',
      sub: 'Kustīgā upe bīda kauliņus pēc katra gājiena!',
      desc: 'Pa laukumu plūst silta espreso straume — pēc katra gājiena visi kauliņi uz tās pabīdās par 1 šūnu pa bultiņu virzienu, radot negaidītas kaskādes!',
      icon: ASSET + 'conv-straight.webp?v=2', goalWord: 'Pupiņas', goalIcon: ASSET + 'tile-bean.webp?v=1'
    },
    portal: {
      key: 'portal', short: 'Portāli', title: 'TVAIKA PORTĀLI UN AUTOMĀTS',
      sub: 'Savieno blakus automātam → uzspied tam tvaika strūklai!',
      desc: 'Tvaika portāli teleportē kauliņus pāri salām! Veic kombināciju blakus Mini automātam, lai tas iedegtos zeltains — tad uzspied uz tā (vai savieno vēlreiz) tvaika strūklai pāri visai rindai!',
      icon: ASSET + 'machine-on.webp?v=2', goalWord: 'Pupiņas', goalIcon: ASSET + 'tile-bean.webp?v=1'
    },
    foam: {
      key: 'foam', short: 'Putas ↑', title: 'PUTU GRAVITĀCIJA UN KARAMELE',
      sub: 'Vidū burbuļi peld UZ AUGŠU! Match-4 rada Varavīksnes bumbu!',
      desc: 'Vidējās kolonnās gravitācija ir apgriezta — kapučīno putu burbuļi peld uz augšu! Pārrauj karameļu tīklus un veido Match-4 Varavīksnes lattes superbumba!',
      icon: ASSET + 'tile-rainbow.webp?v=2', goalWord: 'Pupiņas', goalIcon: ASSET + 'tile-bean.webp?v=1'
    },
    mine: {
      key: 'mine', short: 'Raktuve', title: 'ZELTA PUPIŅU RAKTUVE',
      sub: 'Roc cauri biezumu blokiem un spridzini misiņa tvaika vārstus!',
      desc: 'Roc cauri kafijas biezumu blokiem un cukura būriem, lai izraktu Zelta pupiņas! Kombinācija blakus misiņa vārstam sprāgst + krusta triecienvilnī!',
      icon: ASSET + 'valve-brass.webp?v=2', goalWord: 'Zelta pupiņas', goalIcon: ASSET + 'ico-goldbean.webp?v=1'
    }
  };
  var MODE_ORDER = ['stream', 'portal', 'foam', 'mine'];

  /* ── 8 Coffee Tiles (0..7) + 4 Pure Dedicated Mošķīši Types (8..11: NEVER mix-match with unrelated tiles!) ── */
  var TILES = [
    { key: 'bean',        name: 'Kafijas pupiņa',    src: ASSET + 'tile-bean.webp?v=1',      col: '#7E4520' },
    { key: 'greenbean',   name: 'Zaļā pupiņa',       src: ASSET + 'tile-greenbean.webp?v=1', col: '#69A832' },
    { key: 'espresso',    name: 'Espresso tase',     src: ASSET + 'tile-espresso.webp?v=2',  col: '#3C2218' },
    { key: 'donut',       name: 'Rozā pončiks',      src: ASSET + 'tile-donut.webp?v=2',     col: '#FF6B9E' },
    { key: 'cinroll',     name: 'Kanēļmaizīte',      src: ASSET + 'tile-cinroll.webp?v=2',   col: '#D68B46' },
    { key: 'iced',        name: 'Ledus latte',       src: ASSET + 'tile-iced.webp?v=1',      col: '#58BCE8' },
    { key: 'jelly',       name: 'Želeja',            src: ASSET + 'tile-jelly.webp?v=2',     col: '#FFA218' },
    { key: 'sugar',       name: 'Cukura kubiņš',     src: ASSET + 'tile-sugar.webp?v=1',     col: '#E8F2F8' },
    { key: 'mosk_orange', name: 'Karameļu mošķītis', col: '#FF9A38', moskRow: 0 },
    { key: 'mosk_pink',   name: 'Ogu mošķītis',      col: '#FF6B9E', moskRow: 1 },
    { key: 'mosk_green',  name: 'Mačas mošķītis',    col: '#58C446', moskRow: 2 },
    { key: 'mosk_brown',  name: 'Espreso mošķītis',  col: '#7E4520', moskRow: 3 }
  ];

  var BOOST_DEFS = [
    { id: 'bomb',    name: 'Espreso bumba',       tip: 'Uzsprāgst 3×3 + milzīgs trieciens bosam', src: ASSET + 'bst-bomb.webp?v=1',    target: true },
    { id: 'grinder', name: 'Kafijas dzirnaviņas', tip: 'Samaļ visus vienas krāsas kauliņus',      src: ASSET + 'bst-grinder.webp?v=1', target: true },
    { id: 'frother', name: 'Kafijas putotājs',    tip: 'Notīra visu rindu, kolonnu un šķēršļus',  src: ASSET + 'bst-frother.webp?v=1', target: true },
    { id: 'syrup',   name: 'Karameļu sīrups',     tip: 'Iesaldē bosa pretuzbrukumu / pievieno +2 gājienus', src: ASSET + 'bst-syrup.webp?v=1', target: false },
    { id: 'moka',    name: 'Moka kanniņa',        tip: 'Uzreiz aktivizē Kofeīna drudzi ×3!',      src: ASSET + 'bst-moka.webp?v=1',    target: false }
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function fmt(n) { return Math.max(0, Math.round(n || 0)).toLocaleString('en-US'); }

  /* ── Sprite Preloader + Zero-Lag Pre-Baked Drop-Shadow & Candy-Crush Stripe Caches (0 runtime filter/blur!) ── */
  var IMG = Object.create(null);
  var SHAD = Object.create(null);
  var STRIPED = Object.create(null);
  var SHAD_PAD = 16;
  var MOSK_SHAD = null;
  var MOSK_SLOT = 176;
  function getImg(src) {
    if (!IMG[src]) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { if (repaintAfterLoad) repaintAfterLoad(); };
      im.src = src;
      IMG[src] = im;
    }
    return IMG[src];
  }
  function getShadTile(src) {
    var hit = SHAD[src];
    if (hit) return hit;
    var im = getImg(src);
    if (!im || !im.complete || !im.naturalWidth) return null;
    var w = im.naturalWidth, h = im.naturalHeight;
    var cv = document.createElement('canvas');
    cv.width = w + SHAD_PAD * 2;
    cv.height = h + SHAD_PAD * 2;
    var c = cv.getContext('2d');
    c.shadowColor = 'rgba(0, 0, 0, 0.48)';
    c.shadowOffsetX = 0;
    c.shadowOffsetY = Math.round(h * 0.075);
    c.shadowBlur = Math.max(2, Math.round(h * 0.032));
    c.drawImage(im, SHAD_PAD, SHAD_PAD);
    var out = { cv: cv, w: w, h: h, pad: SHAD_PAD };
    SHAD[src] = out;
    return out;
  }
  function getMoskShad() {
    if (MOSK_SHAD) return MOSK_SHAD;
    var im = getImg(ASSET + 'cw-moskisi-sheet.webp?v=1');
    if (!im || !im.complete || !im.naturalWidth) return null;
    var cv = document.createElement('canvas');
    cv.width = MOSK_SLOT * 4;
    cv.height = MOSK_SLOT * 4;
    var c = cv.getContext('2d');
    c.shadowColor = 'rgba(0, 0, 0, 0.48)';
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 10;
    c.shadowBlur = 4;
    for (var mr = 0; mr < 4; mr++) {
      for (var mc = 0; mc < 3; mc++) {
        c.drawImage(im, mc * 160, mr * 160, 160, 160, mc * MOSK_SLOT + 8, mr * MOSK_SLOT + 4, 160, 160);
      }
    }
    MOSK_SHAD = cv;
    return cv;
  }
  /* Native Candy-Crush Glazed Stripes clipped directly onto each tile's own silhouette (source-atop, cached once!) */
  function getStripedTile(type, dir, moskCol) {
    var tile = TILES[type];
    if (!tile) return null;
    var isMosk = tile.moskRow != null;
    var mCol = isMosk ? (moskCol || 0) : 0;
    var key = type + ':' + dir + ':' + mCol;
    if (STRIPED[key]) return STRIPED[key];
    var w = 160, h = 160;
    var tmp = document.createElement('canvas');
    tmp.width = w; tmp.height = h;
    var tc = tmp.getContext('2d');
    if (isMosk) {
      var mim = getImg(ASSET + 'cw-moskisi-sheet.webp?v=1');
      if (!mim || !mim.complete || !mim.naturalWidth) return null;
      tc.drawImage(mim, mCol * 160, tile.moskRow * 160, 160, 160, 0, 0, w, h);
    } else {
      var im = getImg(tile.src);
      if (!im || !im.complete || !im.naturalWidth) return null;
      tc.drawImage(im, 0, 0, w, h);
    }
    tc.save();
    tc.globalCompositeOperation = 'source-atop';
    var bands = [0.23, 0.50, 0.77];
    var bw = Math.round(w * 0.115);
    for (var i = 0; i < bands.length; i++) {
      var pos = Math.round(w * bands[i]);
      var grad = dir === 'stripeH'
        ? tc.createLinearGradient(0, pos - bw * 0.6, 0, pos + bw * 0.6)
        : tc.createLinearGradient(pos - bw * 0.6, 0, pos + bw * 0.6, 0);
      grad.addColorStop(0, 'rgba(138, 72, 12, 0.72)');
      grad.addColorStop(0.22, 'rgba(255, 246, 212, 0.94)');
      grad.addColorStop(0.5, 'rgba(255, 255, 250, 0.98)');
      grad.addColorStop(0.78, 'rgba(255, 224, 128, 0.92)');
      grad.addColorStop(1, 'rgba(138, 72, 12, 0.72)');
      tc.fillStyle = grad;
      if (dir === 'stripeH') tc.fillRect(0, pos - bw * 0.52, w, bw * 1.04);
      else tc.fillRect(pos - bw * 0.52, 0, bw * 1.04, h);
    }
    // Crisp warm-gold glaze tint so striped tiles catch the eye instantly without any pasted-on ring
    tc.fillStyle = 'rgba(255, 232, 120, 0.14)';
    tc.fillRect(0, 0, w, h);
    tc.restore();

    var cv = document.createElement('canvas');
    cv.width = w + SHAD_PAD * 2;
    cv.height = h + SHAD_PAD * 2;
    var c = cv.getContext('2d');
    c.shadowColor = 'rgba(0, 0, 0, 0.5)';
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 12;
    c.shadowBlur = 5;
    c.drawImage(tmp, SHAD_PAD, SHAD_PAD);
    var out = { cv: cv, w: w, h: h, pad: SHAD_PAD };
    STRIPED[key] = out;
    return out;
  }
  // The map uses ordinary DOM images. Canvas tiles and overlays load on first use.
  var repaintAfterLoad = null;

  /* ── Per-Player Coffee World Progress Store ── */
  function readAllProg() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (_e) { return {}; }
  }
  function writeAllProg(all) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(all)); } catch (_e) {}
  }
  function defaultProg() {
    return {
      unlocked: 1, stars: {}, beans: 0, cups: 0, bestScore: 0,
      boosts: { bomb: 2, grinder: 1, frother: 1, syrup: 1, moka: 1 },
      streakClaimDay: ''
    };
  }
  function getProg(name) {
    if (!name) return defaultProg();
    var all = readAllProg(), p = all[name] || defaultProg();
    if (!p.stars) p.stars = {};
    if (!p.boosts) p.boosts = { bomb: 2, grinder: 1, frother: 1, syrup: 1, moka: 1 };
    if (!p.unlocked || p.unlocked < 1) p.unlocked = 1;
    return p;
  }
  function saveProg(name, p) {
    if (!name) return;
    var all = readAllProg();
    all[name] = p;
    writeAllProg(all);
  }
  function mergeRemoteProg(name, remote) {
    if (!name || !remote || typeof remote !== 'object') return;
    var p = getProg(name), changed = false;
    if ((remote.unlocked || 1) > p.unlocked) { p.unlocked = Math.min(MAX_LV, remote.unlocked); changed = true; }
    if ((remote.beans || 0) > p.beans) { p.beans = remote.beans; changed = true; }
    if ((remote.cups || 0) > p.cups) { p.cups = remote.cups; changed = true; }
    if ((remote.bestScore || 0) > (p.bestScore || 0)) { p.bestScore = remote.bestScore; changed = true; }
    Object.keys(remote.stars || {}).forEach(function (k) {
      if ((p.stars[k] || 0) < remote.stars[k]) { p.stars[k] = remote.stars[k]; changed = true; }
    });
    if (changed) saveProg(name, p);
  }
  // Keep the list available offline, but distinguish this device from a successful sync.
  function refreshRecords(list, pull, paint) {
    var status = document.createElement('div'), pending = false;
    status.className = 'cw-sync';
    status.setAttribute('role', 'status');
    list.parentNode.insertBefore(status, list);
    function refresh() {
      if (pending) return;
      pending = true;
      status.hidden = false;
      status.textContent = 'Atjauno kolēģu rekordus…';
      var timer = setTimeout(function () {
        if (list.isConnected) status.textContent = 'Gaida serveri. Pagaidām redzami saglabātie rezultāti.';
      }, 2400);
      Promise.resolve().then(pull).catch(function () { return false; }).then(function (ok) {
        clearTimeout(timer);
        pending = false;
        if (!list.isConnected) return;
        status.hidden = !!ok;
        if (!ok) {
          status.textContent = 'Redzami tikai šajā ierīcē saglabātie rekordi. ';
          var retry = document.createElement('button');
          retry.type = 'button';
          retry.textContent = 'Atjaunot';
          retry.onclick = refresh;
          status.appendChild(retry);
        }
        paint();
      });
    }
    refresh();
    window.MinkaWatchBoard?.(list, ['progress'], function () {
      return pull().then(function (ok) { if (ok && list.isConnected) { status.hidden = true; paint(); } });
    });
    if (getLeaderboard().length) paint();
    else list.textContent = '';
  }
  function getLeaderboard() {
    var all = readAllProg(), rows = [];
    Object.keys(all).forEach(function (name) {
      var p = all[name];
      if (!p || typeof p !== 'object') return;
      var beans = Number(p.beans) || 0, cups = Number(p.cups) || 0;
      var unlocked = Number(p.unlocked) || 1, best = Number(p.bestScore) || 0;
      var stars = Object.keys(p.stars || {}).reduce(function (s, k) { return s + (Number(p.stars[k]) || 0); }, 0);
      if (beans > 0 || cups > 0 || unlocked > 1 || best > 0 || stars > 0) {
        rows.push({ name: name, beans: beans, cups: cups, level: Math.min(MAX_LV, unlocked), stars: stars, bestScore: best });
      }
    });
    rows.sort(function (a, b) {
      return (b.cups - a.cups) || (b.beans - a.beans) || (b.level - a.level) || (b.bestScore - a.bestScore);
    });
    return rows;
  }

  /* ── Coffee Check-In API Gate (Shift-Day Live Check + 3-Day Streak + 2nd Cup Bonus) ── */
  var apiCache = Object.create(null);
  function isAnonName(name) {
    var n = String(name || '').trim();
    if (!n || /^anonīm/i.test(n) || n === '?') return true;
    try {
      var fn = window.MinkaAnimals || (window.parent && window.parent.MinkaAnimals);
      var an = typeof fn === 'function' ? fn() : [];
      if (Array.isArray(an) && an.some(function (a) { return a && a.name === n; })) return true;
    } catch (_e) {}
    return false;
  }
  function shiftDayKey() {
    try {
      if (typeof window.__minkaCoffeeDayKey === 'function') {
        var k = window.__minkaCoffeeDayKey();
        if (k && k !== 'unknown') return k;
      }
    } catch (_e) {}
    var d = new Date();
    if (d.getHours() < 8) d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function prevDayStr(dayStr, back) {
    var parts = String(dayStr || '').split('-').map(Number);
    if (parts.length !== 3) return '';
    var d = new Date(parts[0], parts[1] - 1, parts[2] - back);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function normKey(name) {
    return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }
  // A person's count in a name -> count map: the full name, or a bare first name standing for exactly one
  // full name. Never another person who only shares the first name ("Alfa Tests" is not "Alfa Cits").
  function countFor(map, name) {
    var nk = normKey(name), keys = Object.keys(map || {}), hit = [];
    for (var i = 0; i < keys.length; i++) {
      var k = normKey(keys[i]);
      if (k === nk) return Math.max(0, Number(map[keys[i]]) || 0);
      var short = k.indexOf(' ') < 0 ? k : nk.indexOf(' ') < 0 ? nk : '';
      if (short.length >= 3 && (k === short ? nk : k).indexOf(short + ' ') === 0) hit.push(keys[i]);
    }
    return hit.length === 1 ? Math.max(0, Number(map[hit[0]]) || 0) : 0;
  }
  function countFromStore(day, name) {
    try {
      var st = JSON.parse(localStorage.getItem('minkaCoffeeCountsV1') || '{}') || {};
      var row = st[day];
      if (!row || typeof row !== 'object') return 0;
      return countFor(row, name);
    } catch (_e) {}
    return 0;
  }
  function computeGate(name) {
    var day = shiftDayKey();
    if (isAnonName(name)) {
      return { anon: true, unlocked: false, todayCups: 0, streak: 0, startFullCombo: false, streakBonus: false, day: day };
    }
    var cups = 0;
    try {
      if (typeof window.__minkaGetCoffeeCountForName === 'function') {
        cups = Math.max(cups, Number(window.__minkaGetCoffeeCountForName(name)) || 0);
      }
      if (typeof window.__minkaCoffeeTodayDrinks === 'function') {
        var dr = window.__minkaCoffeeTodayDrinks(name);
        if (dr && typeof dr === 'object') {
          var sum = Object.keys(dr).reduce(function (a, k) { return a + (Number(dr[k]) || 0); }, 0);
          cups = Math.max(cups, sum);
        }
      }
    } catch (_e) {}
    cups = Math.max(cups, countFromStore(day, name));
    if (apiCache[day] && apiCache[day].counts) cups = Math.max(cups, countFor(apiCache[day].counts, name));
    var streak = 0;
    if (cups > 0) {
      streak = 1;
      for (var b = 1; b <= 6; b++) {
        var pd = prevDayStr(day, b);
        var pc = countFromStore(pd, name);
        if (apiCache[pd] && apiCache[pd].counts) {
          var nk2 = normKey(name);
          Object.keys(apiCache[pd].counts).forEach(function (k) {
            if (normKey(k) === nk2) pc = Math.max(pc, Number(apiCache[pd].counts[k]) || 0);
          });
        }
        if (pc > 0) streak++; else break;
      }
    }
    return {
      anon: false, unlocked: cups >= 1, todayCups: cups, streak: streak,
      startFullCombo: cups >= 2, streakBonus: streak >= 3, day: day
    };
  }
  function fetchDayApi(day) {
    if (!day) return Promise.resolve();
    var c = apiCache[day];
    if (c && Date.now() - c.at < 15000) return Promise.resolve();
    var fn = window.__minkaCoffeeFetch || function (p, o) { return fetch('https://coffee.rgapp.page' + p, o); };
    return fn('/api/coffee?date=' + encodeURIComponent(day), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok && d.counts) apiCache[day] = { at: Date.now(), counts: d.counts };
      }).catch(function () {});
  }
  function refreshGate(name) {
    if (isAnonName(name)) return Promise.resolve(computeGate(name));
    var day = shiftDayKey();
    var jobs = [fetchDayApi(day)];
    var d1 = prevDayStr(day, 1), d2 = prevDayStr(day, 2);
    if (!apiCache[d1]) jobs.push(fetchDayApi(d1));
    if (!apiCache[d2]) jobs.push(fetchDayApi(d2));
    return Promise.all(jobs).then(function () { return computeGate(name); });
  }

  /* ── Level Definition Generator (Levels 1..100 across 5 Biomes × 4 Tiers) ── */
  function levelDef(lv) {
    var clamped = Math.max(1, Math.min(MAX_LV, lv));
    var chap = Math.floor((clamped - 1) / 5); // 0..19
    var bi = chap % 5;                        // 0..4
    var tier = Math.floor(chap / 5);          // 0..3
    var sub = ((clamped - 1) % 5) + 1;        // 1..5
    var isBoss = sub === 5;
    var biome = BIOMES[bi];
    var modeKey = isBoss ? 'boss' : MODE_ORDER[(sub - 1 + tier) % 4];
    var mode = isBoss ? null : NORMAL_MODES[modeKey];
    var tileCount = (tier === 0 && bi === 0 && sub <= 2) ? 5 : (tier === 0 && bi <= 2) ? 6 : 7;
    var modeMoves = { stream: 25, portal: 20, foam: 22, mine: 24 };
    var modeGoals = { stream: 35, portal: 30, foam: 40, mine: 25 };
    var modeMoskWeight = { stream: 0.34, foam: 0.17, boss: 0.14, portal: 0.09, mine: 0.05 };
    var modeMoskTarget = { stream: 13, foam: 7, boss: 6, portal: 4, mine: 2 };
    return {
      level: clamped, biome: biome, tier: tier, sub: sub, isBoss: isBoss,
      modeKey: modeKey, mode: mode,
      tileCount: tileCount,
      moskisiWeight: modeMoskWeight[modeKey] || 0.12,
      moskisiTarget: modeMoskTarget[modeKey] || 5,
      moves: isBoss ? (biome.moves + tier) : Math.max(18, (modeMoves[modeKey] || 22) - Math.floor(bi * 0.5)),
      beanNeed: clamped<=4 ? [14,18,21,15][clamped-1] : isBoss ? Math.min(48, biome.beans + tier * 3) : Math.min(54, (modeGoals[modeKey] || 30) + bi * 2 + tier * 3),
      bossHp: isBoss ? Math.round(biome.hp * (1 + tier * 0.28)) : 0,
      shieldMax: isBoss && biome.mech === 'shield' ? (1100 + tier * 250) : (isBoss && biome.mech === 'ice' ? (750 + tier * 180) : 0)
    };
  }

  /* ── 11 Real Hospital Coffee & Energy Drinks (matching calendar.js COFFEE_SOURCES 1-to-1!) ── */
  var CHECKIN_DRINKS = [
    { id: 'philips',      label: 'Philips',       img: ASSET + 'drink-philips.webp?v=1' },
    { id: 'lofbergs',     label: 'Löfbergs',      img: ASSET + 'drink-lofbergs.webp?v=1' },
    { id: 'narvesen',     label: 'Narvesen',      img: ASSET + 'drink-narvesen.webp?v=1' },
    { id: 'monster',      label: 'Monster',       img: ASSET + 'drink-monster.webp?v=1' },
    { id: 'monsterultra', label: 'Monster Ultra', img: ASSET + 'drink-monsterultra.webp?v=1' },
    { id: 'redbull',      label: 'Red Bull',      img: ASSET + 'drink-redbull.webp?v=1' },
    { id: 'brite',        label: 'Brite',         img: ASSET + 'drink-brite.webp?v=1' },
    { id: 'dynamit',      label: 'Dynamit',       img: ASSET + 'drink-dynamit.webp?v=1' },
    { id: 'kongstrong',   label: 'Kong Strong',   img: ASSET + 'drink-kongstrong.webp?v=1' },
    { id: 'cupcoffee',    label: 'Cita kafija',   img: ASSET + 'drink-cupcoffee.webp?v=1' },
    { id: 'mycoffee',     label: 'Mana kafija',   img: ASSET + 'drink-mycoffee.webp?v=1' }
  ];

  function logCoffeeNow(player, source) {
    var src = source || 'philips';
    if (typeof window.__minkaLogCoffee === 'function') {
      try { window.__minkaLogCoffee(player, src); return; } catch (_e) {}
    }
    // Safe local fallback if calendar bridge unavailable
    try {
      var day = shiftDayKey();
      var st = JSON.parse(localStorage.getItem('minkaCoffeeCountsV1') || '{}') || {};
      if (!st[day]) st[day] = {};
      var nk = normKey(player);
      st[day][nk] = (Number(st[day][nk]) || 0) + 1;
      localStorage.setItem('minkaCoffeeCountsV1', JSON.stringify(st));
      document.dispatchEvent(new CustomEvent('minka:coffee-changed'));
    } catch (_e) {}
  }

  /* ── Shared Curved SVG Ribbon Text Helper (fits 100% inside front band, never spills onto tails!) ── */
  function archedRibSvg(id, text, cls, fontSize) {
    var fs = fontSize || (text.length > 32 ? 12.2 : text.length > 27 ? 13.6 : text.length > 23 ? 15.2 : text.length > 18 ? 18 : 21.5);
    return '<svg class="cw-rib-svg ' + (cls || '') + '" viewBox="0 0 420 123" aria-hidden="true">'
      + '<defs><path id="' + id + '" d="M 48,58 Q 210,18 372,58"/></defs>'
      + '<text class="cw-rib-txt" dominant-baseline="central" text-anchor="middle" style="font-size:' + fs + 'px">'
      + '<textPath href="#' + id + '" startOffset="50%">' + esc(text) + '</textPath>'
      + '</text></svg>';
  }
  function checkRibSvg(id, text) {
    return '<svg class="cw-ci-rib-svg" viewBox="0 0 340 181" aria-hidden="true">'
      + '<defs><path id="' + id + '" d="M 52,134 Q 170,96 288,134"/></defs>'
      + '<text class="cw-ci-rib-txt" dominant-baseline="central" text-anchor="middle">'
      + '<textPath href="#' + id + '" startOffset="50%">' + esc(text) + '</textPath>'
      + '</text></svg>';
  }

  /* ── 1b. STUDIO IN-GAME COFFEE CHECK-IN MODAL (Before -> After inside same modal!) ── */
  function openCoffeeCheckin(ctx, parentOv, gate, onEnterCoffee) {
    var player = ctx.player || '';
    if (gate.anon || isAnonName(player)) {
      if (parentOv && parentOv._cleanup) parentOv._cleanup();
      ctx.openWho && ctx.openWho();
      return;
    }
    var picHtml = ctx.avatarHtml || esc(ctx.ava || '?');
    var dispName = !player ? 'Spēlētājs' : player.split(' ')[0];
    var selected = 'philips';
    var checkedIn = false;

    var modal = document.createElement('div');
    modal.className = 'cw-ci-ov';

    function render() {
      var headHtml = '<button type="button" class="cw-ws-head" data-ci="pickwho" title="Mainīt spēlētāju">'
        + '<i class="cw-ws-ava">' + picHtml + '</i>'
        + '<span class="cw-ws-name">' + esc(dispName) + '</span>'
        + '<em class="cw-ws-lvl">LĪM. ' + (ctx.sweetLevel || 1) + '</em>'
        + '</button>'
        + '<button type="button" class="cw-ci-close" data-ci="close" aria-label="Aizvērt"></button>';

      if (!checkedIn) {
        var gridHtml = CHECKIN_DRINKS.map(function (d) {
          return '<button type="button" class="cw-ci-drink' + (d.id === selected ? ' is-sel' : '') + '" data-drink="' + d.id + '">'
            + '<img src="' + d.img + '" alt=""><span>' + esc(d.label) + '</span></button>';
        }).join('');
        modal.innerHTML = '<div class="cw-ci-box">' + headHtml
          + '<div class="cw-ci-body">'
          + '<div class="cw-ci-left">'
          + '<div class="cw-ci-bub">Lai spēlētu, <br>atzīmē savu <br>kafiju!</div>'
          + '<div class="cw-ci-boss-stage"><img class="cw-ci-boss" src="' + ASSET + 'ci-boss-stop.webp?v=1" alt=""></div>'
          + '</div>'
          + '<div class="cw-ci-grid">' + gridHtml + '</div>'
          + '</div>'
          + '<button type="button" class="cw-ci-cta" data-ci="save"><img src="' + ASSET + 'drink-cupcoffee.webp?v=1" alt="">Atzīmēt kafiju un spēlēt</button>'
          + '</div>';
      } else {
        var chosen = CHECKIN_DRINKS.find(function (x) { return x.id === selected; }) || CHECKIN_DRINKS[0];
        modal.innerHTML = '<div class="cw-ci-box">' + headHtml
          + '<div class="cw-ci-body">'
          + '<div class="cw-ci-left">'
          + '<div class="cw-ci-bub">Atzīmēts!</div>'
          + '<div class="cw-ci-boss-stage">'
          + '<span class="cw-ci-portal"></span>'
          + '<img class="cw-ci-boss" src="' + ASSET + 'ci-boss-welcome.webp?v=1" alt="">'
          + '</div></div>'
          + '<div class="cw-ci-done">'
          + '<div class="cw-ci-rib">' + checkRibSvg('cw-rib-ok', 'Kafija atzīmēta!') + '</div>'
          + '<img class="cw-ci-done-img" src="' + chosen.img + '" alt="">'
          + '<div class="cw-ci-done-lbl">' + esc(chosen.label) + '</div>'
          + '</div></div>'
          + '<button type="button" class="cw-ci-cta is-go" data-ci="enter" aria-label="SPĒLĒT"></button>'
          + '</div>';
      }
    }

    render();
    parentOv.classList.add('has-ci');
    parentOv.appendChild(modal);

    function closeModal() {
      parentOv.classList.remove('has-ci');
      modal.remove();
    }

    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.closest('[data-ci="close"]')) {
        sfx('playClick');
        closeModal();
        return;
      }
      if (e.target.closest('[data-ci="pickwho"]')) {
        sfx('playClick');
        closeModal();
        if (parentOv._cleanup) parentOv._cleanup();
        ctx.openWho && ctx.openWho();
        return;
      }
      var drBtn = e.target.closest('[data-drink]');
      if (drBtn && !checkedIn) {
        sfx('playClick');
        selected = drBtn.dataset.drink;
        modal.querySelectorAll('.cw-ci-drink').forEach(function (el) {
          el.classList.toggle('is-sel', el.dataset.drink === selected);
        });
        return;
      }
      if (e.target.closest('[data-ci="save"]') && !checkedIn) {
        checkedIn = true;
        if(!computeGate(player).unlocked)logCoffeeNow(player,selected);
        const current=computeGate(player);
        if(!current.unlocked){
          checkedIn=false;
          modal.querySelector('.cw-ci-bub').textContent='Atzīme nav saņemta. Pārbaudi kalendāru.';
          return;
        }
        sfx('playCoffeeUnlock');
        closeModal();
        onEnterCoffee(current);
        return;
      }
      if (e.target.closest('[data-ci="enter"]')) {
        sfx('playClick');
        closeModal();
        onEnterCoffee(computeGate(player));
      }
    });
  }

  /* ── 1. SNEAKY ("VILTĪGI") WORLD SELECTOR — BOTH CARDS SAY "SPĒLĒT"! ── */
  function openSelector(ctx) {
    var host = ctx.host;
    if (!host) return;
    var player = ctx.player || '';
    if (isAnonName(player)) {
      ctx.enterSweet && ctx.enterSweet();
      return;
    }
    closeAll(host);

    var gate = computeGate(player);
    var ov = document.createElement('div');
    ov.className = 'cw-ov';
    ov.dataset.cw = 'selector';

    function render() {
      var picHtml = ctx.avatarHtml || esc(ctx.ava || '?');
      var dispName = !player ? 'Spēlētājs' : /^Anonīm/i.test(player) ? (ctx.shortName || player) : player.split(' ')[0];
      var bossDefPose = gate.unlocked ? 'invite' : 'idle';

      var CRITTERS = [
        { id: 0, kind: 0, mode: 'hop',  cls: 'is-c0' },
        { id: 1, kind: 2, mode: 'peek', cls: 'is-c1' },
        { id: 2, kind: 1, mode: 'hop',  cls: 'is-c2 is-sm' },
        { id: 3, kind: 0, mode: 'hop',  cls: 'is-c3' },
        { id: 4, kind: 1, mode: 'peek', cls: 'is-c4' },
        { id: 5, kind: 2, mode: 'peek', cls: 'is-c5 is-sm' }
      ];
      var crittersHtml = '<div class="cw-bg-critters" aria-hidden="false">' + CRITTERS.map(function (c) {
        var initSt = c.mode === 'peek' ? 'peek' : 'idle';
        var hideCls = c.mode === 'peek' ? ' is-hid' : '';
        return '<button type="button" class="cw-critter ' + c.cls + hideCls + '" data-cr="' + c.id + '" data-kind="' + c.kind + '" data-mode="' + c.mode + '" data-st="' + initSt + '" aria-label="Mošķītis">'
          + '<span class="cw-cr-spr"></span><span class="cw-cr-dust" aria-hidden="true"></span></button>';
      }).join('') + '</div>';

      var profBarHtml = ctx.openTab
        ? '<div class="cw-prof-bar" role="navigation" aria-label="Profila iespējas">'
          + '<button type="button" class="cw-prof-btn" data-a="tab:village" title="Mošķīšu ciemats, palīgi & veikals"><img src="assets/candy/ui/ico-house.webp?v=4" alt=""><i class="cw-scene" aria-hidden="true"></i><span>Ciemats</span><small>Aprīko palīgus</small>' + (ctx.vilDot ? '<i class="cw-prof-dot"></i>' : '') + '</button>'
          + '<button type="button" class="cw-prof-btn" data-a="tab:events" title="Dienas izaicinājumi & Laimes rats"><img src="assets/candy/ui/ico-star.webp?v=4" alt=""><i class="cw-scene" aria-hidden="true"></i><span>Izaicinājumi</span><small>Papildu līmeņi</small>' + (ctx.evDot ? '<i class="cw-prof-dot"></i>' : '') + '</button>'
          + '<button type="button" class="cw-prof-btn" data-a="tab:records" title="Rekordi"><img src="assets/candy/ui/btn-records.webp?v=1" alt=""><span>Rekordi</span></button>'
          + '</div>'
        : '';

      ov.innerHTML = crittersHtml
        + profBarHtml
        + '<div class="cw-side-mascot is-devil" data-side="devil" role="button" tabindex="-1" aria-label="Saldumu velniņš">'
        + '<div class="cw-sm-bub" data-bub="devil"><span>AIZIET!</span></div>'
        + '<span class="cw-sm-fx is-confetti" data-fx="devil" aria-hidden="true"></span>'
        + '<div class="cw-sm-spr is-devil" data-spr="devil" data-pose="idle"></div>'
        + '</div>'
        + '<div class="cw-ws-box">'
        + '<button type="button" class="cw-ws-head" data-a="pickwho" title="Mainīt spēlētāju">'
        + '<i class="cw-ws-ava">' + picHtml + '</i>'
        + '<span class="cw-ws-name">' + esc(dispName) + '</span>'
        + '<em class="cw-ws-lvl">LĪM. ' + (ctx.sweetLevel || 1) + '</em>'
        + '</button>'
        + '<div class="cw-ws-grid">'
        + '<div class="cw-wcard is-candy" role="button" tabindex="0" data-a="sweet" aria-label="Saldumu pasaule">'
        + '<div class="cw-wcard-rib">' + archedRibSvg('cw-rib-candy', 'SALDUMU PASAULE', 'is-candy', 26) + '</div>'
        + '<span class="cw-cta is-play-green" aria-label="SPĒLĒT"></span>'
        + '</div>'
        + '<div class="cw-wcard is-coffee" role="button" tabindex="0" data-a="coffee" aria-label="Kafijas pasaule">'
        + '<div class="cw-wcard-rib">' + archedRibSvg('cw-rib-coffee', 'KAFIJAS PASAULE', 'is-coffee', 26) + '</div>'
        + '<span class="cw-cta is-play-gold" aria-label="SPĒLĒT"></span>'
        + '</div>'
        + '</div></div>'
        + '<div class="cw-side-mascot is-boss" data-side="boss" role="button" tabindex="-1" aria-label="Espreso Milzis">'
        + '<div class="cw-sm-bub" data-bub="boss"><span>CĪŅĀ!</span></div>'
        + '<span class="cw-sm-fx is-splash" data-fx="boss" aria-hidden="true"></span>'
        + '<div class="cw-sm-spr is-boss" data-spr="boss" data-pose="' + bossDefPose + '"></div>'
        + '</div>';
    }

    render();
    host.appendChild(ov);

    var devilWrap = ov.querySelector('[data-side="devil"]');
    var bossWrap = ov.querySelector('[data-side="boss"]');
    var devilSpr = ov.querySelector('[data-spr="devil"]');
    var bossSpr = ov.querySelector('[data-spr="boss"]');
    var devilBub = ov.querySelector('[data-bub="devil"]');
    var bossBub = ov.querySelector('[data-bub="boss"]');
    var devilFx = ov.querySelector('[data-fx="devil"]');
    var bossFx = ov.querySelector('[data-fx="boss"]');
    var candyCard = ov.querySelector('.cw-wcard.is-candy');
    var coffeeCard = ov.querySelector('.cw-wcard.is-coffee');

    var launching = false, teaseT = null, idleT = null, hypeT = null, teaseIdx = 0, idleTurn = 0;
    var critterTimers = [];
    var critterEls = Array.prototype.slice.call(ov.querySelectorAll('.cw-critter'));

    function trackT(id) { critterTimers.push(id); return id; }
    function scheduleCritter(el, firstDelay) {
      if (!el) return;
      var delay = firstDelay != null ? firstDelay : (4000 + Math.floor(Math.random() * 6000));
      trackT(setTimeout(function () {
        if (!ov.isConnected) return;
        if (ov.classList.contains('has-ci') || el.dataset.busy === '1' || getComputedStyle(el).display === 'none') {
          scheduleCritter(el);
          return;
        }
        var mode = el.dataset.mode;
        if (mode === 'peek') {
          el.dataset.st = 'peek';
          el.classList.remove('is-hid');
          trackT(setTimeout(function () {
            if (!ov.isConnected || el.dataset.busy === '1') return;
            el.classList.add('is-hid');
            scheduleCritter(el);
          }, 2500 + Math.floor(Math.random() * 700)));
        } else if (Math.random() < 0.18) {
          el.dataset.st = 'play';
          el.classList.add('is-play');
          trackT(setTimeout(function () {
            if (!ov.isConnected || el.dataset.busy === '1') return;
            el.classList.remove('is-play');
            el.dataset.st = 'idle';
            scheduleCritter(el);
          }, 720));
        } else {
          el.dataset.st = 'jump';
          el.classList.add('is-jump');
          trackT(setTimeout(function () {
            if (!ov.isConnected || el.dataset.busy === '1') return;
            el.classList.remove('is-jump');
            el.dataset.st = 'land';
            el.classList.add('is-land');
            trackT(setTimeout(function () {
              if (!ov.isConnected || el.dataset.busy === '1') return;
              el.classList.remove('is-land');
              el.dataset.st = 'idle';
              scheduleCritter(el);
            }, 150));
          }, 340));
        }
      }, delay));
    }
    critterEls.forEach(function (el, idx) {
      // Stagger initial appearances (1.2s .. 6.2s) so scene immediately feels gently alive without chaos!
      scheduleCritter(el, 1200 + idx * 950 + Math.floor(Math.random() * 1400));
    });
    function playCritterEasterEgg(el) {
      if (!el || el.dataset.busy === '1') return;
      el.dataset.busy = '1';
      el.classList.remove('is-hid', 'is-jump', 'is-land');
      el.dataset.st = 'play';
      el.classList.add('is-play');
      sfx('playMatch', 5);
      trackT(setTimeout(function () {
        if (!ov.isConnected) return;
        el.classList.remove('is-play');
        el.dataset.busy = '';
        if (el.dataset.mode === 'peek') {
          el.dataset.st = 'peek';
          el.classList.add('is-hid');
        } else {
          el.dataset.st = 'idle';
        }
      }, 780));
    }
    var devilLines = ['Spied SPĒLĒT!', 'Saldumi gaida!', 'Aiziet spēlē!'];
    var bossLockLines = ['Vispirms atzīmē kafiju!'];
    var bossOpenLines = ['CĪŅĀ!', 'Gatavs cīņai!', 'Parādi spēku!'];

    function setMascot(who, pose, text, opts) {
      opts = opts || {};
      var wrap = who === 'devil' ? devilWrap : bossWrap;
      var spr = who === 'devil' ? devilSpr : bossSpr;
      var bub = who === 'devil' ? devilBub : bossBub;
      var fx = who === 'devil' ? devilFx : bossFx;
      if (!wrap || !spr) return;
      spr.dataset.pose = pose;
      wrap.classList.toggle('is-hover', !!opts.hover);
      wrap.classList.remove('is-shake');
      if (opts.shake) { void wrap.offsetWidth; wrap.classList.add('is-shake'); }
      if (bub) {
        if (text) {
          bub.querySelector('span').textContent = text;
          bub.classList.add('is-show');
        } else {
          bub.classList.remove('is-show');
        }
      }
      if (fx) {
        fx.classList.toggle('is-on', !!opts.fx);
      }
    }
    function resetMascots() {
      if (launching) return;
      setMascot('devil', 'idle', '', { hover: false, fx: false });
      setMascot('boss', gate.unlocked ? 'invite' : 'idle', '', { hover: false, fx: false });
    }
    function triggerTease(who, withSound) {
      if (launching || ov.classList.contains('has-ci')) return;
      clearTimeout(teaseT);
      if (who === 'devil') {
        var dl = devilLines[teaseIdx++ % devilLines.length];
        setMascot('devil', 'tease', dl, { hover: true, fx: false });
        if (withSound) sfx('playMatch', 3);
      } else {
        var list = gate.unlocked ? bossOpenLines : bossLockLines;
        var bl = list[teaseIdx++ % list.length];
        setMascot('boss', 'tease', bl, { hover: true, fx: gate.unlocked });
        if (withSound) sfx(gate.unlocked ? 'playBossHit' : 'playLocked');
      }
      teaseT = setTimeout(function () {
        if (!ov.isConnected || launching) return;
        resetMascots();
      }, 1500);
    }
    function bumpIdle() {
      clearTimeout(idleT);
      if (launching) return;
      idleT = setTimeout(function () {
        if (!ov.isConnected || launching || ov.classList.contains('has-ci')) return;
        var who = (idleTurn++ % 2 === 0) ? 'devil' : 'boss';
        triggerTease(who, false);
        bumpIdle();
      }, 6000);
    }
    bumpIdle();

    if (candyCard) {
      candyCard.addEventListener('mouseenter', function () {
        if (launching) return;
        clearTimeout(teaseT); bumpIdle();
        setMascot('devil', 'invite', 'AIZIET!', { hover: true, fx: true });
      });
      candyCard.addEventListener('mouseleave', function () {
        if (launching) return;
        setMascot('devil', 'idle', '', { hover: false, fx: false });
      });
    }
    if (coffeeCard) {
      coffeeCard.addEventListener('mouseenter', function () {
        if (launching) return;
        clearTimeout(teaseT); bumpIdle();
        gate = computeGate(player);
        if (gate.unlocked) {
          setMascot('boss', 'hype', 'CĪŅĀ!', { hover: true, fx: true });
        } else {
          setMascot('boss', 'idle', 'Atzīmē kafiju!', { hover: false, shake: true, fx: false });
        }
      });
      coffeeCard.addEventListener('mouseleave', function () {
        if (launching) return;
        setMascot('boss', gate.unlocked ? 'invite' : 'idle', '', { hover: false, fx: false });
      });
    }
    ov.addEventListener('pointermove', bumpIdle, { passive: true });

    ov.addEventListener('click', function (e) {
      if (e.target.closest('.cw-ci-ov')) return;
      if (launching) return;
      var crEl = e.target.closest('.cw-critter');
      if (crEl) {
        bumpIdle();
        playCritterEasterEgg(crEl);
        return;
      }
      var sideEl = e.target.closest('[data-side]');
      if (sideEl) {
        bumpIdle();
        triggerTease(sideEl.dataset.side, true);
        return;
      }
      var actEl = e.target.closest('[data-a]');
      if (!actEl) return;
      var a = actEl.dataset.a;
      if (a && a.indexOf('tab:') === 0 && ctx.openTab) {
        sfx('playClick');
        cleanup();
        ctx.openTab(a.slice(4));
        return;
      }
      if (a === 'sweet') {
        launching = true;
        clearTimeout(teaseT); clearTimeout(idleT);
        sfx('playClick');
        var showHype = devilWrap && getComputedStyle(devilWrap).display !== 'none';
        if (showHype) {
          setMascot('devil', 'hype', 'AIZIET!', { hover: true, fx: true });
          hypeT = setTimeout(function () {
            if (!ov.isConnected) return;
            if (ctx.enterSweet) ctx.enterSweet(cleanup); else cleanup();
          }, 350);
        } else {
          if (ctx.enterSweet) ctx.enterSweet(cleanup); else cleanup();
        }
      } else if (a === 'pickwho') {
        e.stopPropagation();
        sfx('playClick');
        cleanup();
        ctx.openWho && ctx.openWho();
      } else if (a === 'coffee') {
        gate = computeGate(player);
        function playCoffee(current){
          if(!current.unlocked || !ov.isConnected)return;
          launching=true;
          sfx('playBeanShoot');
          cleanup();
          startBattle(ctx,Math.min(MAX_LV,getProg(player).unlocked),current);
        }
        if(gate.unlocked)playCoffee(gate);
        else if(!ov.classList.contains('has-ci'))openCoffeeCheckin(ctx,ov,gate,playCoffee);
      }
    });

    function onCoffeeChanged() {
      if (!ov.isConnected) return;
      gate = computeGate(player);
      resetMascots();
    }
    document.addEventListener('minka:coffee-changed', onCoffeeChanged);
    function cleanup() {
      clearTimeout(teaseT); clearTimeout(idleT); clearTimeout(hypeT);
      critterTimers.forEach(clearTimeout); critterTimers.length = 0;
      document.removeEventListener('minka:coffee-changed', onCoffeeChanged);
      ov.remove();
    }
    ov._cleanup = cleanup;

    refreshGate(player).then(function (g2) {
      if (!ov.isConnected) return;
      gate = g2;
      resetMascots();
    });
  }

  /* ── 2. COFFEE WORLD 20-CHAPTER 100-LEVEL SAGA MAP ── */
  function grantStreak(player,p,gate) {
    if(gate.streakBonus && p.streakClaimDay!==gate.day){
      p.boosts.bomb=(p.boosts.bomb||0)+1;
      p.streakClaimDay=gate.day;
      saveProg(player,p);
    }
  }

  function openMap(ctx, gate) {
    var host = ctx.host;
    if (!host) return;
    closeAll(host);

    var player = ctx.player || '';
    gate = computeGate(player);
    if(!gate.unlocked)return openSelector(ctx);
    var p = getProg(player);

    grantStreak(player,p,gate);

    var shell = document.createElement('div');
    shell.className = 'cw-shell';
    shell.dataset.cw = 'map';

    var biomesHtml = '';
    for (var chap = 0; chap < MAX_LV / 5; chap++) {
      var b = BIOMES[chap % 5];
      var tier = Math.floor(chap / 5);
      var lvStart = chap * 5 + 1;
      var lvEnd = lvStart + 4;
      var nodes = '';
      for (var s = 1; s <= 5; s++) {
        var lv = chap * 5 + s;
        var st = p.stars[lv] || 0;
        var isBoss = s === 5;
        var isCur = lv === p.unlocked;
        var isLock = lv > p.unlocked;
        var mKey = isBoss ? 'boss' : MODE_ORDER[(s - 1 + tier) % 4];
        var modeTag = isBoss ? 'BOSS' : NORMAL_MODES[mKey].short;
        var starsHtml = '<span class="cw-node-st">'
          + [1, 2, 3].map(function (k) { return k <= st ? '★' : '<em>★</em>'; }).join('')
          + '</span>';
        var disc = isBoss
          ? '<span class="cw-node-disc"><img src="' + b.bossImg + '" alt=""><b class="cw-node-num">' + lv + '</b></span>'
          : '<span class="cw-node-disc">' + (isLock ? '' : lv) + '</span>';
        nodes += '<button type="button" class="cw-node'
          + (isBoss ? ' is-boss' : '')
          + (isCur ? ' is-cur' : '')
          + (isLock ? ' is-lock' : '')
          + '" data-lv="' + lv + '"' + (isLock ? ' disabled' : '')
          + ' title="' + (isBoss ? 'BOSS: ' + b.boss : 'Līmenis ' + lv + ' — ' + NORMAL_MODES[mKey].title) + '">'
          + disc + '<span class="cw-node-tag">' + modeTag + '</span>' + starsHtml + '</button>';
      }
      var subText = 'Līmeņi ' + lvStart + '–' + lvEnd + ' — ' + b.mechLabel + (tier > 0 ? (' (' + (tier + 1) + '. posms)') : '');
      biomesHtml += '<section class="cw-biome" data-b="' + b.id + '">'
        + '<div class="cw-bhead"><div class="cw-btitle"><img src="' + b.tileImg + '" alt=""><div><b>' + esc(b.name) + '</b><small>' + esc(subText) + '</small></div></div>'
        + '<span class="cw-bboss-chip"><img src="' + b.bossImg + '" alt=""><span>' + esc(b.boss) + '</span></span></div>'
        + '<div class="cw-nodes">' + nodes + '</div></section>';
    }

    var cupUnit = (gate.todayCups % 10 === 1 && gate.todayCups % 100 !== 11) ? 'kafija' : 'kafijas';
    var bonusesHtml = '<div class="cw-bonus-bar">'
      + '<span class="cw-btag is-on" title="Šodien atzīmētās kafijas"><img src="' + ASSET + 'drink-cupcoffee.webp?v=1" alt=""><b>' + gate.todayCups + '</b> ' + cupUnit + '</span>'
      + '<span class="cw-btag' + (gate.startFullCombo ? ' is-on' : '') + '" title="2. kafija šodien aktivizē ×2 starta bonusu"><img src="' + ASSET + 'ico-fever-bat.webp?v=2" alt=""><b>×2</b> bonuss</span>'
      + '<span class="cw-btag' + (gate.streakBonus ? ' is-on' : '') + '" title="3 dienas pēc kārtas = +1 Espreso bumba"><img src="' + ASSET + 'bst-bomb.webp?v=1" alt=""><b>' + (gate.streakBonus ? '+1' : (gate.streak + '/3')) + '</b> sērija</span>'
      + '</div>';

    var crateReady = p.crateClaimDay !== gate.day;
    var crateHtml = '<button type="button" class="cw-daily-crate' + (crateReady ? ' is-ready' : '') + '" data-a="crate"' + (crateReady ? '' : ' disabled') + '>'
      + '<img src="' + ASSET + (crateReady ? 'chest-barista-closed.webp?v=3' : 'chest-barista-open.webp?v=3') + '" alt="">'
      + '<div><b>Dienas lāde</b><small>' + (crateReady ? 'Spied, lai atvērtu balvu' : 'Šodien jau atvērta') + '</small></div>'
      + '<em>' + (crateReady ? 'ATVĒRT' : 'SAŅEMTS') + '</em></button>';

    shell.innerHTML = '<header class="cw-top">'
      + '<div class="cw-top-l">'
      + '<button type="button" class="cw-back" data-a="worlds">← Pasaules</button>'
      + '<span class="cw-stat" title="Zelta pupiņas"><img src="' + ASSET + 'ico-goldbean.webp?v=1" alt=""><b data-el="mbeans">' + p.beans + '</b></span>'
      + '<span class="cw-stat" title="Uzvarētie bosi (Zelta kausi)"><img src="' + ASSET + 'ico-goldcup.webp?v=1" alt=""><b>' + p.cups + '</b></span>'
      + '</div>'
      + '<button type="button" class="cw-continue" data-a="continue">Spēlēt ' + Math.min(MAX_LV, p.unlocked) + '</button>'
      + '<div class="cw-top-r">'
      + '<button type="button" class="cw-back" data-a="crec" title="Kafijas pasaules reitings"><img src="' + ASSET + 'ico-goldcup.webp?v=1" alt="">Reitings</button>'
      + '<span class="cw-stat" title="Kafijas pasaule"><img src="' + ASSET + 'ico-goldbean.webp?v=1" alt=""><b>' + Math.min(MAX_LV, p.unlocked) + '/' + MAX_LV + '</b></span>'
      + '</div></header>'
      + '<div class="cw-map-scroll">' + bonusesHtml + crateHtml + biomesHtml + '</div>';

    host.appendChild(shell);

    var curEl = shell.querySelector('.cw-node.is-cur');
    if (curEl) requestAnimationFrame(function () {
      if (!curEl.isConnected) return;
      var scroll = shell.querySelector('.cw-map-scroll');
      var node = curEl.getBoundingClientRect(), view = scroll.getBoundingClientRect();
      if (node.bottom > view.bottom) scroll.scrollTop += node.top - view.top - (view.height - node.height) / 2;
    });

    shell.addEventListener('click', function (e) {
      var back = e.target.closest('[data-a="worlds"]');
      if (back) { sfx('playClick'); openSelector(ctx); return; }
      if (e.target.closest('[data-a="crec"]')) { sfx('playClick'); openCoffeeRecords(ctx, shell); return; }
      if (e.target.closest('[data-a="continue"]')) {
        sfx('playClick');
        startBattle(ctx, Math.min(MAX_LV, getProg(player).unlocked), gate);
        return;
      }
      var cr = e.target.closest('[data-a="crate"]');
      if (cr && !cr.disabled) {
        p = getProg(player);
        if (p.crateClaimDay === gate.day) return;
        sfx('playChestOpen');
        p.crateClaimDay = gate.day;
        var gifts = [
          { k: 'bomb', label: '+1 Espreso bumba' },
          { k: 'frother', label: '+1 Kafijas putotājs' },
          { k: 'moka', label: '+1 Moka kanniņa' }
        ];
        var g = gifts[Math.floor(Math.random() * gifts.length)];
        p.boosts[g.k] = (p.boosts[g.k] || 0) + 1;
        p.beans = (p.beans || 0) + 5;
        saveProg(player, p);
        if (ctx.onProgress) try { ctx.onProgress(p); } catch (_e) {}
        cr.disabled = true;
        cr.classList.remove('is-ready');
        cr.querySelector('img').src = ASSET + 'chest-barista-open.webp?v=3';
        cr.querySelector('small').textContent = g.label + ' un +5 pupiņas!';
        cr.querySelector('em').textContent = 'SAŅEMTS';
        var mb = shell.querySelector('[data-el="mbeans"]');
        if (mb) mb.textContent = p.beans;
        return;
      }
      var nb = e.target.closest('.cw-node[data-lv]');
      if (nb && !nb.disabled) {
        sfx('playClick');
        openPortalIntro(ctx, shell, Number(nb.dataset.lv), gate);
      }
    });
  }

  /* ── 2b. SEPARATE COFFEE WORLD LEADERBOARD MODAL ── */
  function openCoffeeRecords(ctx, mapShell) {
    var me = ctx.player || '';
    var ov = document.createElement('div');
    ov.className = 'cw-portal-ov';
    var listOf = function () { var rows = getLeaderboard(); return rows.length ? rows.slice(0, 30).map(function (r, idx) {
      var disp = r.name.split(' ')[0];
      return '<li class="cw-lb-row' + (r.name === me ? ' is-me' : '') + '">'
        + '<b>' + (idx + 1) + '</b>'
        + '<span title="' + esc(r.name) + '">' + esc(disp) + '</span>'
        + '<em>Līm. ' + r.level + '</em>'
        + '<strong>'
        + (r.cups > 0 ? '<img src="' + ASSET + 'ico-goldcup.webp?v=1" alt="">' + r.cups + ' ' : '')
        + '<img src="' + ASSET + 'ico-goldbean.webp?v=1" alt="">' + r.beans
        + '</strong></li>';
    }).join('') : '<li class="cw-lb-empty">Vēl neviens nav sācis Kafijas pasauli. Esi pirmais! ☕</li>'; };

    ov.innerHTML = '<div class="cw-portal-card" style="gap:10px">'
      + '<h3>☕ Kafijas pasaules reitings</h3>'
      + '<p style="font-size:11.5px;opacity:.9">Atsevišķs reitings pēc Zelta kausiem un Zelta pupiņām (neietekmē Saldumu pasaules reitingu).</p>'
      + '<ol class="cw-lb-list">' + listOf() + '</ol>'
      + '<button type="button" class="cw-back" data-a="close" style="height:36px;padding:0 18px">Aizvērt</button>'
      + '</div>';
    mapShell.appendChild(ov);
    // colleagues who played on other computers come from the server, then the list is drawn again
    var ol = ov.querySelector('.cw-lb-list');
    refreshRecords(ol, ctx.pullBoard, function () { ol.innerHTML = listOf(); });
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-a="close"]')) { sfx('playClick'); ov.remove(); }
    });
  }

  /* ── 3. LEVEL / BOSS PORTAL INTRO ── */
  function openPortalIntro(ctx, mapShell, lv, gate) {
    var def = levelDef(lv);
    var ov = document.createElement('div');
    ov.className = 'cw-portal-ov';
    var img = def.isBoss ? def.biome.bossImg : def.mode.icon;
    var title = def.isBoss ? ('BOSS: ' + def.biome.boss) : ('Līmenis ' + lv + ': ' + def.mode.title);
    var desc = def.isBoss ? def.biome.mechDesc : def.mode.desc;
    var lore = def.isBoss ? ('<div class="cw-portal-lore">' + esc(def.biome.lore) + '</div>') : '';
    var gWord = def.isBoss ? 'Pupiņas' : def.mode.goalWord;
    var gIcon = def.isBoss ? (ASSET + 'tile-bean.webp?v=1') : def.mode.goalIcon;

    ov.innerHTML = '<div class="cw-portal-card">'
      + '<div class="cw-portal-stage"><img src="' + img + '" alt=""></div>'
      + '<h3>' + esc(title) + '</h3>'
      + lore
      + '<p>' + esc(desc) + '</p>'
      + '<div class="cw-portal-loot">'
      + '<span><img src="' + gIcon + '" alt="">' + def.beanNeed + ' ' + esc(gWord) + '</span>'
      + (def.isBoss ? '<span>❤️ ' + fmt(def.bossHp) + ' HP</span>' : '')
      + '<span>🎯 ' + def.moves + ' gājieni</span>'
      + '<span><img src="' + ASSET + 'ico-fever-bat.webp?v=2" alt="">Drudzis ×3</span>'
      + '</div>'
      + '<div class="cw-portal-acts">'
      + '<button type="button" class="cw-back" data-a="cancel" style="height:40px;padding:0 16px">Atpakaļ</button>'
      + '<button type="button" class="cw-cta is-play-gold is-modal" data-a="go">SĀKT CĪŅU!</button>'
      + '</div></div>';
    mapShell.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-a="cancel"]')) { sfx('playClick'); ov.remove(); return; }
      if (e.target.closest('[data-a="go"]')) {
        sfx('playClick');
        ov.remove();
        startBattle(ctx, lv, gate);
      }
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     4. COFFEE WORLD STUDIO MATCH-3 BATTLE ARENA
     Bosses (Healing + Shield + Rage + Lore) + 4 Unique Normal Mechanics + Fever ×3
     ═══════════════════════════════════════════════════════════════════════════ */
  function startBattle(ctx, lv, gate) {
    var host = ctx.host;
    if (!host) return;
    closeAll(host);

    var player = ctx.player || '';
    gate = computeGate(player);
    if(!gate.unlocked)return openSelector(ctx);
    var p = getProg(player);
    grantStreak(player,p,gate);
    var def = levelDef(lv);
    var b = def.biome;
    var modeKey = def.modeKey; // 'boss' | 'stream' | 'portal' | 'foam' | 'mine'

    var COLS = modeKey === 'portal' ? 10 : 8;
    var ROWS = def.isBoss ? 5 : 6;
    var isShaped = !def.isBoss;
    var TILE_N = def.tileCount;

    /* ── Battle State ── */
    var moves = def.moves;
    var score = 0;
    var beans = 0;
    var hp = def.bossHp;
    var maxHp = def.bossHp;
    var shield = def.shieldMax;
    var shieldMax = def.shieldMax;
    var bossFrozen = 0;
    var bossAttackCd = 3;
    var bossRageDone = false;
    var dryBeanTurns = 0;
    var goldTarget = null; // Tactical Boss Reticle { r, c }: matching through it fires ×2.5 Super-Rocket & delays boss attack!
    var goldTargetTurn = 0;
    var feverMeter = gate.startFullCombo ? 75 : 0; // 0..100
    var feverStarted=false;
    var feverLeft = 0; // active Fever Mode ×3 turns!
    var bonusX2 = gate.startFullCombo ? 3 : 0; // 2nd cup daily ×2 start boost
    var lastMoveAt = Date.now();
    var busy = false;
    var ended = false;
    var sel = null;
    var hover = null;
    var hintPair = null;
    var idleSec = 0;
    var swapAnim = null; // { r1,c1,r2,c2, t, dur, revert, onDone }
    var armedBoost = null;
    var dragStart = null;
    var grid = [];
    var particles = [];
    var popRings = [];
    var bossShots = [];
    var portalArcs = [];
    var flyBeans = [];
    var fxWaves = []; // steam jets, cross blasts, portal rings, line lasers
    var CELL = 44;
    var rafId = 0;
    var lastTs = 0;
    var animT = 0;
    var ambRaf = 0, ambWait = 0, boardWait = 0;
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var ambientOnly = false, tray;
    var particleLimit = navigator.hardwareConcurrency <= 4 ? 40 : 88;
    var hintTimer = 0;

    /* ── Special Shaped Board Masks & Layouts for the 4 Normal Mechanics ── */
    var streamPath = []; // ordered [{r,c,dr,dc,angle,isTurn}]
    var streamSet = Object.create(null);
    var portalA = null, portalB = null;
    var machines = []; // [{r,c,charge}]
    var reverseCols = Object.create(null); // {col: true}

    function isVoidCell(r, c) {
      if (modeKey === 'stream') return r === 0 && (c === 0 || c === 7);
      if (modeKey === 'portal') return (c === 4 || c === 5); // Two floating 4x6 islands separated by glowing portal sky gap!
      if (modeKey === 'foam') return (r === 0 && (c <= 1 || c >= 6)) || (r === 1 && (c === 0 || c === 7)); // Stepped Mountain!
      if (modeKey === 'mine') return r === 0 && (c === 0 || c === 7); // Stepped Cave Ceiling!
      return false;
    }

    if (modeKey === 'stream') {
      // Winding closed S-curve espresso river across rows 1..4, cols 1..6
      var pts = [
        [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6],
        [2, 6], [2, 5], [2, 4], [3, 4], [3, 5], [3, 6],
        [4, 6], [4, 5], [4, 4], [4, 3], [4, 2], [4, 1],
        [3, 1], [2, 1]
      ];
      for (var si = 0; si < pts.length; si++) {
        var cur = pts[si], nxt = pts[(si + 1) % pts.length], prv = pts[(si + pts.length - 1) % pts.length];
        var dr = nxt[0] - cur[0], dc = nxt[1] - cur[1];
        var pdr = cur[0] - prv[0], pdc = cur[1] - prv[1];
        var isTurn = (dr !== pdr || dc !== pdc);
        var angle = Math.atan2(dr, dc);
        streamPath.push({ r: cur[0], c: cur[1], dr: dr, dc: dc, angle: angle, isTurn: isTurn });
        streamSet[cur[0] + ',' + cur[1]] = streamPath[streamPath.length - 1];
      }
    } else if (modeKey === 'portal') {
      portalA = { r: 1, c: 3 }; // Top-right edge of Left Island
      portalB = { r: 4, c: 6 }; // Bottom-left edge of Right Island
      machines = [
        { r: 2, c: 0, charge: 0 }, { r: 4, c: 0, charge: 0 },
        { r: 1, c: 9, charge: 0 }, { r: 3, c: 9, charge: 0 }
      ];
    } else if (modeKey === 'foam') {
      reverseCols[2] = true;
      reverseCols[3] = true;
      reverseCols[4] = true;
      reverseCols[5] = true;
    }

    function isStaticProp(r, c) {
      if (modeKey === 'portal') {
        for (var i = 0; i < machines.length; i++) if (machines[i].r === r && machines[i].c === c) return 'machine';
      }
      if (grid[r] && grid[r][c] && grid[r][c].prop) return grid[r][c].prop;
      return '';
    }

    function makeCell(r, c, type) {
      return {
        void: false,
        type: type,
        special: '', // '', 'stripeH', 'stripeV', 'rainbow'
        obs: '',     // '', 'jelly', 'foam', 'ice', 'mocha', 'caramel', 'dirt', 'cage'
        obsHp: 0,
        prop: '',    // '', 'machine', 'valve'
        charge: 0,
        goldHidden: false,
        foamFloat: false,
        yOff: 0,
        xOff: 0,
        bounce: 0,
        scale: 1
      };
    }

    /* ── Pure Per-Level Active Tile Pool (Mošķīši = dedicated types 8..11 so ONLY identical visuals EVER match!) ── */
    var levelPool = (function () {
      if (modeKey === 'stream') {
        return def.tier >= 1
          ? [
              { t: 0, w: 0.23 }, { t: 1, w: 0.14 }, { t: 2, w: 0.14 },
              { t: 8, w: 0.19 }, { t: 10, w: 0.17 }, { t: 9, w: 0.13 }
            ]
          : [
              { t: 0, w: 0.25 }, { t: 1, w: 0.18 }, { t: 2, w: 0.17 },
              { t: 8, w: 0.22 }, { t: 10, w: 0.18 }
            ];
      }
      if (modeKey === 'portal') {
        return [
          { t: 0, w: 0.24 }, { t: 1, w: 0.16 }, { t: 2, w: 0.16 },
          { t: 3, w: 0.16 }, { t: 5, w: 0.15 }, { t: 10, w: 0.13 }
        ];
      }
      if (modeKey === 'foam') {
        return [
          { t: 0, w: 0.24 }, { t: 2, w: 0.16 }, { t: 3, w: 0.15 },
          { t: 4, w: 0.15 }, { t: 5, w: 0.13 }, { t: 9, w: 0.17 }
        ];
      }
      if (modeKey === 'mine') {
        return [
          { t: 0, w: 0.21 }, { t: 1, w: 0.20 }, { t: 2, w: 0.20 },
          { t: 3, w: 0.20 }, { t: 4, w: 0.19 }
        ];
      }
      // Boss battles: 5 classic coffee tiles + 1 biome-signature fluffy Mošķītis!
      var bossMosk = 8 + (b.id % 4);
      return [
        { t: 0, w: 0.24 }, { t: 1, w: 0.15 }, { t: 2, w: 0.15 },
        { t: 3, w: 0.15 }, { t: 5, w: 0.14 }, { t: bossMosk, w: 0.17 }
      ];
    })();

    // Each ticket uses an ingredient that can actually fall in this deal.
    var ingredients = levelPool.filter(function (t) { return t.t > 0 && t.t < 8; });
    var orderType = ingredients[lv % ingredients.length].t;
    var orderNeed = 6, orderCount = 0, ticketNo=0;
    var orderHtml = '<div class="cw-order" title="Savāc 6 gabalus un saņem 2 papildu gājienus">'
      + '<span>Pasūtījums</span><img src="' + TILES[orderType].src + '" alt="' + esc(TILES[orderType].name) + '">'
      + '<b>0/6</b><em>+2 gāj.</em></div>';
    function fillOrder(amount) {
      if (!amount || orderCount === orderNeed) return;
      orderCount = Math.min(orderNeed, orderCount + amount);
      var ready = orderCount === orderNeed;
      shell.querySelectorAll('.cw-order').forEach(function (ticket) {
        ticket.querySelector('b').textContent = ready ? '✓' : orderCount + '/' + orderNeed;
        ticket.classList.toggle('is-ready', ready);
      });
      if(!ready)return;
      sfx('playComboFull');
      if(ticketNo===0){
        moves+=2;
        setMascot('cheer','+2 gājieni!',1100);
      }else if(ticketNo===1){
        if(feverLeft)feverLeft+=2;
        else addFever(100);
      }else{
        if(def.isBoss)bossFrozen+=2;
        else moves+=3;
        popText(def.isBoss?'Boss atpūšas 2 gājienus':'+3 gājieni','#fff58a');
        return;
      }
      ticketNo++;
      orderNeed=6+ticketNo;
      orderCount=0;
      orderType=ingredients[(lv+ticketNo)%ingredients.length].t;
      shell.querySelectorAll('.cw-order').forEach(function(ticket){
        ticket.classList.remove('is-ready');
        var icon=ticket.querySelector('img');
        icon.src=TILES[orderType].src;
        icon.alt=TILES[orderType].name;
        ticket.querySelector('b').textContent='0/'+orderNeed;
        var prize=ticketNo===1?'Drudzis ×3':def.isBoss?'Pauze ×2':'+3 gāj.';
        ticket.querySelector('em').textContent=prize;
        ticket.title='Savāc '+orderNeed+' — '+prize;
        if(!reduced && ticket.animate)ticket.animate([{transform:'scale(.88)'},{transform:'scale(1)'}],{duration:260});
      });
    }

    function randType() {
      var r = Math.random(), acc = 0;
      for (var i = 0; i < levelPool.length; i++) {
        acc += levelPool[i].w;
        if (r <= acc) return levelPool[i].t;
      }
      return levelPool[levelPool.length - 1].t;
    }

    function initGrid() {
      grid = [];
      for (var r = 0; r < ROWS; r++) {
        var row = [];
        for (var c = 0; c < COLS; c++) {
          if (isVoidCell(r, c)) {
            var vc = makeCell(r, c, -1);
            vc.void = true;
            row.push(vc);
            continue;
          }
          var t = randType(), tries = 0;
          while (tries < 24 && ((c >= 2 && !row[c - 1].void && !row[c - 2].void && row[c - 1].type === t && row[c - 2].type === t)
            || (r >= 2 && !grid[r - 1][c].void && !grid[r - 2][c].void && grid[r - 1][c].type === t && grid[r - 2][c].type === t))) {
            t = levelPool[Math.floor(Math.random() * levelPool.length)].t;
            tries++;
          }
          row.push(makeCell(r, c, t));
        }
        grid.push(row);
      }

      if (modeKey === 'portal') {
        machines.forEach(function (m) {
          grid[m.r][m.c].prop = 'machine';
          grid[m.r][m.c].type = -1;
          grid[m.r][m.c].charge = 0;
        });
      } else if (modeKey === 'foam') {
        [[2, 1], [2, 6], [4, 1], [4, 6], [2, 3], [3, 4]].forEach(function (pt) {
          if (grid[pt[0]] && grid[pt[0]][pt[1]] && !grid[pt[0]][pt[1]].void) {
            grid[pt[0]][pt[1]].obs = 'caramel';
            grid[pt[0]][pt[1]].obsHp = 1;
          }
        });
        for (var rr = 0; rr < ROWS; rr++) {
          for (var cc = 2; cc <= 5; cc++) {
            if (!grid[rr][cc].void && Math.random() < 0.34) grid[rr][cc].foamFloat = true;
          }
        }
        grid[4][4].obs = '';
        grid[4][4].special = 'rainbow';
      } else if (modeKey === 'mine') {
        [[2, 2], [2, 5], [4, 2]].forEach(function (pt) {
          grid[pt[0]][pt[1]].prop = 'valve';
          grid[pt[0]][pt[1]].type = -1;
        });
        var dirtCells = [];
        for (var r2 = 2; r2 < ROWS; r2++) {
          for (var c2 = 0; c2 < COLS; c2++) {
            if (grid[r2][c2].void || grid[r2][c2].prop) continue;
            if ((r2 >= 4) || (r2 === 3 && (c2 !== 2 && c2 !== 5)) || (r2 === 2 && (c2 === 0 || c2 === 7))) {
              grid[r2][c2].obs = (r2 === 3 && (c2 === 1 || c2 === 6)) ? 'cage' : 'dirt';
              grid[r2][c2].obsHp = grid[r2][c2].obs === 'dirt' ? 2 : 1;
              dirtCells.push(grid[r2][c2]);
            }
          }
        }
        var needClusters = Math.min(dirtCells.length, Math.ceil(def.beanNeed / 3) + 2);
        var priority = [grid[5][1], grid[3][3], grid[5][6]];
        priority.forEach(function (pc) { if (pc && pc.obs === 'dirt') { pc.goldHidden = true; pc.obsHp = 1; } });
        for (var gi = dirtCells.length - 1; gi > 0; gi--) {
          var j = Math.floor(Math.random() * (gi + 1));
          var tmp = dirtCells[gi]; dirtCells[gi] = dirtCells[j]; dirtCells[j] = tmp;
        }
        var placed = 3;
        for (var k = 0; k < dirtCells.length && placed < needClusters; k++) {
          if (!dirtCells[k].goldHidden) { dirtCells[k].goldHidden = true; placed++; }
        }
        // Tuck 2 surprise Espresso Mošķīši under non-gold dirt blocks (rescued into bonus Striped tiles when dug up!)
        var rescuedPlaced = 0;
        for (var m2 = 0; m2 < dirtCells.length && rescuedPlaced < 2; m2++) {
          if (dirtCells[m2].obs === 'dirt' && !dirtCells[m2].goldHidden) {
            dirtCells[m2].type = 11;
            rescuedPlaced++;
          }
        }
      } else if (def.isBoss && b.mech === 'ice') {
        [[4, 2], [4, 5]].forEach(function (pt) { grid[pt[0]][pt[1]].obs = 'ice'; grid[pt[0]][pt[1]].obsHp = 2; });
      } else if (def.isBoss && b.mech === 'mocha') {
        [[4, 3], [4, 4]].forEach(function (pt) { grid[pt[0]][pt[1]].obs = 'mocha'; grid[pt[0]][pt[1]].obsHp = 1; });
      }
      ensureMovesAvailable();
    }

    /* ── Build Studio Mockup #3 Battle Shell DOM ── */
    var shell = document.createElement('div');
    shell.className = 'cw-shell is-battle';
    shell.dataset.cw = 'battle';
    shell.dataset.b = String(b.id);

    var topTitle = def.isBoss
      ? ('KAFIJAS BONUSS: ' + b.name.toUpperCase())
      : (def.sub + '. ' + def.mode.title);
    var topSub = def.isBoss
      ? 'Atbloķēts ar šodienas kafiju! ☕'
      : def.mode.sub;
    var goalWord = def.isBoss ? 'Pupiņas' : def.mode.goalWord;
    var goalIcon = def.isBoss ? (ASSET + 'tile-bean.webp?v=1') : def.mode.goalIcon;
    var plaqueLabel = def.isBoss ? 'BOSSA LĪMENIS' : 'LĪMEŅA MĒRĶIS';

    var bossHeroHtml = '';
    if (def.isBoss) {
      var sprCls = b.sheet5 ? 'cw-boss-spr is-sheet5' : (b.sheet4 ? 'cw-boss-spr is-sheet4' : 'cw-boss-spr');
      var sprStyle = ' style="background-image:url(\'' + (b.sheet5 || b.sheet4 || b.bossImg) + '\')"';
      bossHeroHtml = '<div class="cw-boss-hero" data-el="bstage">'
        + '<div class="cw-boss-vis">'
        + '<div class="cw-boss-actor" data-el="bactor" data-a="poke-boss" title="Uzspied bosam">'
        + '<div class="cw-boss-aura" aria-hidden="true"></div>'
        + '<div class="cw-boss-ground" data-el="bground" aria-hidden="true"></div>'
        + '<div class="cw-boss-quip" data-el="bquip"><span></span></div>'
        + '<span class="' + sprCls + '" data-el="bspr"' + sprStyle + '></span>'
        + '</div>'
        + '<div class="cw-boss-badge" data-el="bstat">'
        + '<img src="' + ASSET + 'hud-shield.webp?v=2" alt="">'
        + '<div><b data-el="bstat-t">' + esc(b.mechLabel) + '</b><small data-el="bstat-s">ACTIVE</small></div>'
        + '</div>'
        + '</div>'
        + '<div class="cw-hp-bar">'
        + '<div class="cw-hp-title"><span>BOSS: ' + esc(b.boss.toUpperCase()) + '</span></div>'
        + '<div class="cw-hp-row">'
        + '<span class="cw-hp-ico-l"><img src="' + ASSET + 'tile-bean.webp?v=1" alt=""></span>'
        + '<div class="cw-hp-wrap"><div class="cw-hp-ghost" data-el="hpghost"></div><div class="cw-hp-fill" data-el="hpfill"></div><span class="cw-hp-txt" data-el="hptxt"></span></div>'
        + '<span class="cw-hp-ico-r"><img src="' + ASSET + 'hud-shield.webp?v=2" alt=""></span>'
        + '</div></div></div>';
    }

    var boostsHtml = BOOST_DEFS.map(function (bd) {
      var cnt = p.boosts[bd.id] || 0;
      return '<button type="button" class="cw-bst" data-bst="' + bd.id + '" title="' + esc(bd.name + ' — ' + bd.tip) + '"' + (cnt <= 0 ? ' disabled' : '') + '>'
        + '<img src="' + bd.src + '" alt=""><b>' + cnt + '</b></button>';
    }).join('');

    // Plaque already has a baked-in roasted coffee bean; only render icon for Golden Beans (Mine)!
    var plaqueIconHtml = modeKey === 'mine' ? ('<img src="' + goalIcon + '" alt="">') : '';

    shell.innerHTML = '<canvas class="cw-ambient" data-el="amb"></canvas><div class="cw-arena">'
      + '<header class="cw-arena-top">'
      + '<div class="cw-arena-top-l"><button type="button" class="cw-back" data-a="map">← Karte</button></div>'
      + '<div class="cw-banner-wrap">'
      + '<div class="cw-banner-rib">' + archedRibSvg('cw-rib-arena', topTitle, 'is-coffee') + '</div>'
      + '</div>'
      + '</header>'
      + '<div class="cw-stage">'
      // ── LEFT SIDEBAR (Large View) ──
      + '<aside class="cw-col-l">'
      + '<div class="cw-moves-flower" data-el="mvbox"><b data-el="mv">' + moves + '</b><small>Gājieni</small></div>'
      + '<div class="cw-score-box">'
      + '<div class="cw-score-val" data-el="score">0</div>'
      + '<div class="cw-stars-row" data-el="stars"><span>★</span><span>★</span><span>★</span></div>'
      + '<div class="cw-sbar"><i data-el="sbar"></i></div>'
      + '<div class="cw-mult-pill" data-el="mult">BONUSS: ×1</div>'
      + '</div>'
      + '<div class="cw-fever-card" data-el="fbox">'
      + '<div class="cw-fever-top"><img src="' + ASSET + 'ico-fever-bat.webp?v=2" alt=""><span data-el="ftxt">DRUDZIS 0%</span></div>'
      + '<div class="cw-fever-track"><i class="cw-fever-fill" data-el="ffill"></i></div>'
      + '</div>'
      + '<div class="cw-mascot-wrap">'
      + '<span class="cw-mascot-say" data-el="msay">' + esc(b.mascotCall) + '</span>'
      + '<div class="cw-mascot" data-el="mascot" data-pose="idle"></div>'
      + '</div>'
      + '</aside>'
      // ── CENTER COLUMN (Small HUD + Boss Showcase + Themed Board + Small Boosters) ──
      + '<main class="cw-col-c" data-el="colc">'
      + '<div class="cw-sm-hud">'
      + '<span class="cw-sm-moves" data-el="sm-mvbox"><b data-el="sm-mv">' + moves + '</b> gāj.</span>'
      + '<span class="cw-sm-goal"><img src="' + goalIcon + '" alt=""><b data-el="sm-goal">0 / ' + def.beanNeed + '</b></span>'
      + orderHtml
      + '<div class="cw-sm-fever" data-el="sm-fbox"><img src="' + ASSET + 'ico-fever-bat.webp?v=2" alt=""><div class="cw-fever-track"><i class="cw-fever-fill" data-el="sm-ffill"></i></div><em data-el="sm-ftxt">×1</em></div>'
      + '</div>'
      + bossHeroHtml
      + '<div class="cw-board-slot" data-el="bslot">'
      + '<div class="cw-board-wrap" data-el="bwrap" data-b="' + b.id + '"' + (isShaped ? ' data-shaped="1"' : '') + '>'
      + '<button type="button" class="cw-rim-peek is-tl is-hid" data-rp="0" data-mk="0" aria-label="Mošķītis"></button>'
      + '<button type="button" class="cw-rim-peek is-tr is-hid" data-rp="1" data-mk="3" aria-label="Mošķītis"></button>'
      + '<button type="button" class="cw-rim-peek is-bl is-hid" data-rp="2" data-mk="1" aria-label="Mošķītis"></button>'
      + '<button type="button" class="cw-rim-peek is-br is-hid" data-rp="3" data-mk="2" aria-label="Mošķītis"></button>'
      + '<canvas class="cw-cv" data-el="cv"></canvas>'
      + '</div>'
      + '</div>'
      + '<div class="cw-sm-boosts" data-el="sm-bsts">' + boostsHtml + '</div>'
      + '<div class="cw-arm-hint" data-el="armhint" hidden></div>'
      + '</main>'
      // ── RIGHT SIDEBAR (Large View) ──
      + '<aside class="cw-col-r">'
      + '<div class="cw-target-wrap">'
      + '<div class="cw-target-plaque">'
      + '<span class="cw-target-ico"><img src="' + goalIcon + '" alt=""></span>'
      + '<span class="cw-target-lbl">' + plaqueLabel + '</span>'
      + '<span class="cw-target-word">' + esc(goalWord) + '</span>'
      + '<span class="cw-target-num"><b data-el="beans">0/' + def.beanNeed + '</b></span>'
      + '</div>'
      + '</div>'
      + '<div class="cw-mech-tip" data-el="mtip">' + esc(def.isBoss ? ('Pretuzbrukums pēc ' + bossAttackCd + ' gāj.') : def.mode.short + ': ' + def.mode.sub) + '</div>'
      + orderHtml
      + '<div class="cw-boosters" data-el="bsts">' + boostsHtml + '</div>'
      + '</aside>'
      + '</div></div>';

    host.appendChild(shell);

    var $ = function (k) { return shell.querySelector('[data-el="' + k + '"]'); };
    var cv = $('cv'), g2d = cv.getContext('2d');
    var bslot = $('bslot'), bwrap = $('bwrap'), colc = $('colc');

    var poseTimer = 0, mascTimer = 0, quipTimer = 0, flashTimer = 0, pendingBossHits = 0;
    var arenaEl = shell.querySelector('.cw-arena');
    function setBossPose(pose, dur) {
      var sp = $('bspr');
      if (!sp) return;
      clearTimeout(poseTimer);
      sp.dataset.pose = pose;
      if (dur && !ended) {
        poseTimer = setTimeout(function () { if (!ended) sp.dataset.pose = ''; }, dur);
      }
    }
    function flashBossHit() {
      var sp = $('bspr');
      if (!sp) return;
      clearTimeout(flashTimer);
      sp.classList.remove('is-hit-flash');
      void sp.offsetWidth;
      sp.classList.add('is-hit-flash');
      flashTimer = setTimeout(function () { if (sp) sp.classList.remove('is-hit-flash'); }, 135);
    }
    function setBossGround(cls, dur) {
      var g = $('bground');
      if (!g) return;
      g.classList.remove('is-crater', 'is-puddle');
      if (!cls) return;
      void g.offsetWidth;
      g.classList.add(cls);
      if (dur) setTimeout(function () { if (g && !ended) g.classList.remove(cls); }, dur);
    }
    function spawnBossFx(kind) {
      var actor = $('bactor') || shell.querySelector('.cw-boss-actor');
      if (!actor) return;
      var fx = document.createElement('span');
      fx.className = 'cw-boss-fx is-' + kind;
      if (kind === 'hit') {
        var ox = (Math.random() - 0.5) * 28, oy = (Math.random() - 0.5) * 22;
        fx.style.left = ox + 'px';
        fx.style.top = oy + 'px';
      }
      actor.appendChild(fx);
      setTimeout(function () { fx.remove(); }, kind === 'defeat' ? 1180 : (kind === 'ring' ? 490 : 380));
    }
    function launchArenaArcs(fromPts, toPt, kind, durMs, onArrive) {
      var aRect = arenaEl ? arenaEl.getBoundingClientRect() : null;
      if (!aRect || !fromPts.length || !toPt) {
        if (onArrive) setTimeout(onArrive, 120);
        return;
      }
      var dur = durMs || 340;
      var items = fromPts.slice(0, 4).map(function (pt, idx) {
        var el = document.createElement('span');
        el.className = 'cw-proj is-' + kind;
        arenaEl.appendChild(el);
        var x0 = pt.x - aRect.left, y0 = pt.y - aRect.top;
        var x1 = toPt.x - aRect.left + (idx - 1.5) * 10, y1 = toPt.y - aRect.top + (idx % 2 ? -8 : 8);
        var sideSign = (idx % 2 === 0 ? -1 : 1);
        var arcSpread = 48 + Math.random() * 44;
        var mx = (x0 + x1) * 0.5 + sideSign * arcSpread;
        var my = Math.min(y0, y1) - 46 - idx * 8;
        return { el: el, x0: x0, y0: y0, x1: x1, y1: y1, mx: mx, my: my, delay: idx * 45 };
      });
      var t0 = performance.now();
      var fired = false;
      function tick(now) {
        if (!shell.isConnected) {
          items.forEach(function (it) { it.el.remove(); });
          return;
        }
        var doneAll = true;
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          var raw = (now - t0 - it.delay) / dur;
          if (raw < 0) { it.el.style.opacity = '0'; doneAll = false; continue; }
          var u = Math.min(1, raw);
          if (u < 1) doneAll = false;
          // Cubic ease-out progression along quadratic Bezier curve with nose-first tangent angle!
          var e = 1 - Math.pow(1 - u, 2.2);
          var inv = 1 - e;
          var x = inv * inv * it.x0 + 2 * inv * e * it.mx + e * e * it.x1;
          var y = inv * inv * it.y0 + 2 * inv * e * it.my + e * e * it.y1;
          var dx = 2 * inv * (it.mx - it.x0) + 2 * e * (it.x1 - it.mx);
          var dy = 2 * inv * (it.my - it.y0) + 2 * e * (it.y1 - it.my);
          var ang = Math.atan2(dy, dx) * 180 / Math.PI;
          var sc = 0.8 + Math.sin(u * Math.PI) * 0.36;
          it.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-50%) rotate(' + ang.toFixed(1) + 'deg) scale(' + sc.toFixed(2) + ')';
          it.el.style.opacity = u > 0.88 ? String(Math.max(0, (1 - u) * 8.5)) : '1';
        }
        if (!fired && now - t0 >= dur) {
          fired = true;
          if (onArrive) onArrive();
        }
        if (!doneAll) {
          requestAnimationFrame(tick);
        } else {
          items.forEach(function (it) { it.el.remove(); });
        }
      }
      requestAnimationFrame(tick);
    }
    function cellScreenPt(r, c) {
      if (!cv) return null;
      var cr = cv.getBoundingClientRect();
      var scaleX = cr.width / (COLS * CELL + CPAD * 2);
      var scaleY = cr.height / (ROWS * CELL + CPAD * 2);
      return {
        x: cr.left + (CPAD + (c + 0.5) * CELL) * scaleX,
        y: cr.top + (CPAD + (r + 0.5) * CELL) * scaleY
      };
    }
    function bossScreenPt() {
      var sp = $('bspr') || $('bstage');
      if (!sp) return null;
      var r = sp.getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.46 };
    }
    function triggerBossDefeat() {
      if (ended) return;
      ended = true;
      busy = true;
      hp = 0;
      commitVictory();
      clearTimeout(hintTimer);
      clearTimeout(bossIdleTimer);
      syncHud();
      // Stage 1 (0ms..420ms): Dizzy Stunned + Shockwave Ring + Heavy Shake + Defeat SFX
      sfx('playBossDefeat');
      setBossPose('dizzy');
      setBossQuip('Nēēē… es kūstu…', 2600);
      spawnBossFx('ring');
      shakeBoard(true);
      // Stage 2 (420ms..1150ms): Defeated Melted Pose + Custom Puddle + Confetti
      setTimeout(function () {
        if (!shell.isConnected) return;
        setBossPose('defeated');
        if (b.id === 0) setBossGround('is-puddle');
        spawnBossFx('defeat');
        setMascot('win', 'UZVARA!');
      }, 420);
      // Stage 3 (1200ms): Studio Victory & Loot Chest Modal!
      setTimeout(function () { if (shell.isConnected) showVictory(); }, 1220);
    }
    function setBossQuip(txt, dur) {
      var q = $('bquip');
      if (!q) return;
      clearTimeout(quipTimer);
      var clean = String(txt || '').replace(/[“”"]/g, '').trim();
      var sp = q.querySelector('span');
      if (sp) sp.textContent = clean; else q.textContent = clean;
      if (!clean) { q.classList.remove('is-show'); return; }
      q.classList.add('is-show');
      quipTimer = setTimeout(function () { if (q) q.classList.remove('is-show'); }, dur || 2200);
    }
    function setMascot(pose, say, dur) {
      var m = $('mascot'), ms = $('msay');
      if (m) {
        clearTimeout(mascTimer);
        m.dataset.pose = pose;
        if (dur && !ended) mascTimer = setTimeout(function () { if (!ended) m.dataset.pose = 'idle'; }, dur);
      }
      if (ms && say) ms.textContent = say;
    }
    var popSeq = 0;
    function popText(txt, color, isHeal) {
      var pop = document.createElement('div');
      pop.className = 'cw-dmg-pop' + (isHeal ? ' is-heal' : '');
      pop.textContent = txt;
      if (color) pop.style.color = color;
      var slot = (popSeq++) % 3;
      pop.style.top = (26 + slot * 24) + 'px';
      var anchor = $('bstage') || bwrap;
      if (anchor) {
        anchor.appendChild(pop);
        setTimeout(function () { pop.remove(); }, 1050);
      }
    }
    function shakeBoard(heavy) {
      var target = arenaEl || bwrap;
      if (!target) return;
      var cls = heavy === false ? 'is-shake-light' : 'is-screen-shake';
      target.classList.remove('is-shake-light', 'is-screen-shake');
      void target.offsetWidth;
      target.classList.add(cls);
      setTimeout(function () { if (target) target.classList.remove(cls); }, heavy === false ? 170 : 290);
    }

    function curMult() {
      if (feverLeft > 0) return 3;
      if (bonusX2 > 0) return 2;
      return 1;
    }

    function syncHud() {
      var mult = curMult();
      if ($('mv')) $('mv').textContent = moves;
      if ($('sm-mv')) $('sm-mv').textContent = moves;
      if ($('mvbox')) $('mvbox').classList.toggle('is-low', moves <= 5);
      if ($('sm-mvbox')) $('sm-mvbox').classList.toggle('is-low', moves <= 5);
      if ($('beans')) $('beans').textContent = Math.min(beans, def.beanNeed) + '/' + def.beanNeed;
      if ($('sm-goal')) $('sm-goal').textContent = Math.min(beans, def.beanNeed) + ' / ' + def.beanNeed;
      if ($('score')) $('score').textContent = fmt(score);

      var sTarget = def.isBoss ? 7000 : 4500;
      var sPct = Math.min(100, Math.round((score / sTarget) * 100));
      if ($('sbar')) $('sbar').style.width = sPct + '%';
      var stRow = $('stars');
      if (stRow) {
        var stCount = sPct >= 95 ? 3 : sPct >= 55 ? 2 : sPct >= 22 ? 1 : 0;
        Array.prototype.forEach.call(stRow.children, function (el, idx) {
          el.classList.toggle('is-lit', idx < stCount);
        });
      }

      var multEl = $('mult');
      if (multEl) {
        multEl.classList.toggle('is-fever', feverLeft > 0);
        multEl.textContent = feverLeft > 0 ? ('DRUDZIS ×3 (' + feverLeft + ')') : (bonusX2 > 0 ? 'BONUSS: ×2' : 'BONUSS: ×1');
      }

      var fPct = feverLeft > 0 ? 100 : Math.min(100, Math.round(feverMeter));
      if ($('ffill')) $('ffill').style.width = fPct + '%';
      if ($('sm-ffill')) $('sm-ffill').style.width = fPct + '%';
      if ($('fbox')) $('fbox').classList.toggle('is-fever', feverLeft > 0);
      if ($('sm-fbox')) $('sm-fbox').classList.toggle('is-fever', feverLeft > 0);
      if ($('ftxt')) $('ftxt').textContent = feverLeft > 0 ? ('DRUDZIS ×3 (' + feverLeft + ')') : ('DRUDZIS ' + fPct + '%');
      if ($('sm-ftxt')) $('sm-ftxt').textContent = feverLeft > 0 ? '×3!' : ('×' + mult);
      if (bwrap) bwrap.classList.toggle('is-fever', feverLeft > 0);

      if (def.isBoss) {
        var hpPct = Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)));
        if ($('hpfill')) $('hpfill').style.width = hpPct + '%';
        if ($('hpghost')) $('hpghost').style.width = hpPct + '%';
        if ($('hptxt')) $('hptxt').textContent = 'HP: ' + fmt(hp) + ' / ' + fmt(maxHp);
        var bs = $('bstat'), bstT = $('bstat-t'), bstS = $('bstat-s'), bspr = $('bspr'), bactor = $('bactor');
        var isCharging = bossFrozen <= 0 && bossAttackCd <= 1 && hp > 0 && !ended;
        if (bactor) bactor.classList.toggle('is-fever-on', feverLeft > 0 && hp > 0 && !ended);
        if (bspr) {
          bspr.classList.toggle('is-shielded', shield > 0);
          bspr.classList.toggle('is-charging', isCharging);
          bspr.classList.toggle('is-rage', bossRageDone && hp > 0 && !ended);
        }
        if (bs) {
          bs.classList.toggle('is-frozen', bossFrozen > 0);
          bs.classList.toggle('is-warn', isCharging);
          if (bossFrozen > 0) {
            bstT.textContent = 'Iesaldēts';
            bstS.textContent = bossFrozen + ' gāj.';
          } else if (isCharging) {
            bstT.textContent = b.mechLabel;
            bstS.textContent = 'UZBRŪK TAGAD!';
          } else if (shield > 0) {
            bstT.textContent = b.mechLabel;
            bstS.textContent = 'VAIROGS (' + fmt(shield) + ')';
          } else {
            bstT.textContent = b.mechLabel;
            bstS.textContent = 'UZBRŪK PĒC ' + bossAttackCd;
          }
        }
        if ($('mtip')) {
          $('mtip').textContent = bossFrozen > 0
            ? ('Sīrups apturējis bosu (' + bossFrozen + ' gāj.)')
            : (isCharging ? 'Uzmanību! Boss tūlīt uzbruks!' : (shield > 0 ? 'Vairogs –50% skāde! Sit ar pupiņām!' : ('Pretuzbrukums pēc ' + bossAttackCd + ' gāj.')));
        }
      }

      // Sync both large & small booster button counts/armed states
      shell.querySelectorAll('.cw-bst').forEach(function (btn) {
        var id = btn.dataset.bst;
        var cnt = p.boosts[id] || 0;
        btn.querySelector('b').textContent = cnt;
        btn.disabled = cnt <= 0 || busy || ended;
        btn.classList.toggle('is-arm', armedBoost === id);
      });
      var ah = $('armhint');
      if (ah) {
        if (armedBoost) {
          var bd = BOOST_DEFS.find(function (x) { return x.id === armedBoost; });
          ah.textContent = '👆 Uzspied uz laukuma: ' + (bd ? bd.name : '');
          ah.hidden = false;
        } else {
          ah.hidden = true;
        }
      }
    }

    /* ── Mathematically Exact Canvas Sizing (ZERO overlap at any size!) ── */
    var CPAD = isShaped ? 6 : 0;
    function fitCanvas() {
      if (!bslot || !cv) return;
      if (ambCv) { ambCv.width = shell.clientWidth; ambCv.height = shell.clientHeight; }
      tray = null;
      var r = bslot.getBoundingClientRect();
      var padX = (r.width < 460 ? 14 : 30) + CPAD * 2;
      var padY = (r.height < 260 ? 16 : 28) + CPAD * 2;
      var availW = Math.max(120, r.width - padX);
      var availH = Math.max(100, r.height - padY);
      CELL = Math.max(18, Math.min(62, Math.floor(Math.min(availW / COLS, availH / ROWS))));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var cw = CELL * COLS + CPAD * 2, ch = CELL * ROWS + CPAD * 2;
      cv.style.width = cw + 'px';
      cv.style.height = ch + 'px';
      cv.width = Math.round(cw * dpr);
      cv.height = Math.round(ch * dpr);
      g2d.setTransform(dpr, 0, 0, dpr, CPAD * dpr, CPAD * dpr);
      draw();
    }

    /* ── Match-3 Core Helpers ── */
    function isBlockingObs(cell) {
      if (!cell || !cell.obs) return false;
      return cell.obs === 'dirt' || cell.obs === 'foam' || cell.obs === 'mocha' || cell.obs === 'jelly' || (cell.obs === 'ice' && (cell.obsHp || 0) >= 2);
    }
    function canSwap(r1, c1, r2, c2) {
      if (r1 < 0 || r1 >= ROWS || c1 < 0 || c1 >= COLS || r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return false;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
      var a = grid[r1][c1], b2 = grid[r2][c2];
      if (!a || !b2 || a.void || b2.void || a.prop || b2.prop || a.type < 0 || b2.type < 0) return false;
      if (a.obs || b2.obs) return false; // Obstacles (ice, caramel, cage, dirt, foam, mocha) cannot be dragged
      return true;
    }

    function findMatchGroups() {
      var groups = [];
      // Horizontal runs (skip void, props, and opaque blocking obstacles: dirt/foam/mocha)
      for (var r = 0; r < ROWS; r++) {
        var c = 0;
        while (c < COLS) {
          var t = grid[r][c].type;
          if (grid[r][c].void || t < 0 || grid[r][c].prop || isBlockingObs(grid[r][c])) { c++; continue; }
          var e = c + 1;
          while (e < COLS && !grid[r][e].void && grid[r][e].type === t && !grid[r][e].prop && !isBlockingObs(grid[r][e])) e++;
          if (e - c >= 3) {
            var cells = [];
            for (var k = c; k < e; k++) cells.push({ r: r, c: k });
            groups.push({ dir: 'h', len: e - c, type: t, cells: cells });
          }
          c = e;
        }
      }
      // Vertical runs
      for (var c2 = 0; c2 < COLS; c2++) {
        var r2 = 0;
        while (r2 < ROWS) {
          var t2 = grid[r2][c2].type;
          if (grid[r2][c2].void || t2 < 0 || grid[r2][c2].prop || isBlockingObs(grid[r2][c2])) { r2++; continue; }
          var e2 = r2 + 1;
          while (e2 < ROWS && !grid[e2][c2].void && grid[e2][c2].type === t2 && !grid[e2][c2].prop && !isBlockingObs(grid[e2][c2])) e2++;
          if (e2 - r2 >= 3) {
            var cells2 = [];
            for (var k2 = r2; k2 < e2; k2++) cells2.push({ r: k2, c: c2 });
            groups.push({ dir: 'v', len: e2 - r2, type: t2, cells: cells2 });
          }
          r2 = e2;
        }
      }
      return groups;
    }

    function hasAnyMove() {
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var dirs = [[0, 1], [1, 0]];
          for (var d = 0; d < dirs.length; d++) {
            var r2 = r + dirs[d][0], c2 = c + dirs[d][1];
            if (!canSwap(r, c, r2, c2)) continue;
            if (grid[r][c].special === 'rainbow' || grid[r2][c2].special === 'rainbow') return true;
            if ((grid[r][c].special === 'stripeH' || grid[r][c].special === 'stripeV') && (grid[r2][c2].special === 'stripeH' || grid[r2][c2].special === 'stripeV')) return true;
            var tmp = grid[r][c]; grid[r][c] = grid[r2][c2]; grid[r2][c2] = tmp;
            var ok = findMatchGroups().length > 0;
            grid[r2][c2] = grid[r][c]; grid[r][c] = tmp;
            if (ok) return true;
          }
        }
      }
      return false;
    }

    function ensureMovesAvailable() {
      if (hasAnyMove()) return;
      for (var tries = 0; tries < 25; tries++) {
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var cell = grid[r][c];
            if (!cell.void && !cell.prop && !isBlockingObs(cell) && !cell.special && cell.type >= 0) {
              cell.type = randType();
            }
          }
        }
        if (findMatchGroups().length === 0 && hasAnyMove()) return;
      }
    }

    /* ── Visual FX Spawners ── */
    function spawnBurst(r, c, col, n) {
      var cx = (c + 0.5) * CELL, cy = (r + 0.5) * CELL;
      if (reduced) return;
      if (popRings.length < 20) popRings.push({ x: cx, y: cy, r: CELL * 0.16, maxR: CELL * 0.62, col: col || '#FFE066', t: 0, dur: 0.34 });
      for (var i = 0; i < (n || 6) && particles.length < particleLimit; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 1.4 + Math.random() * 2.8;
        particles.push({
          x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.8,
          r: 2.5 + Math.random() * 3.5, col: col || '#FFD858', life: 1, max: 0.45 + Math.random() * 0.25
        });
      }
    }
    function findHintPair() {
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var dirs = [[0, 1], [1, 0]];
          for (var d = 0; d < dirs.length; d++) {
            var r2 = r + dirs[d][0], c2 = c + dirs[d][1];
            if (!canSwap(r, c, r2, c2)) continue;
            if (grid[r][c].special === 'rainbow' || grid[r2][c2].special === 'rainbow') return [{ r: r, c: c }, { r: r2, c: c2 }];
            if ((grid[r][c].special === 'stripeH' || grid[r][c].special === 'stripeV') && (grid[r2][c2].special === 'stripeH' || grid[r2][c2].special === 'stripeV')) return [{ r: r, c: c }, { r: r2, c: c2 }];
            var tmp = grid[r][c]; grid[r][c] = grid[r2][c2]; grid[r2][c2] = tmp;
            var ok = findMatchGroups().length > 0;
            grid[r2][c2] = grid[r][c]; grid[r][c] = tmp;
            if (ok) return [{ r: r, c: c }, { r: r2, c: c2 }];
          }
        }
      }
      return null;
    }
    function resetIdleHint() {
      hintPair = null;
      clearTimeout(hintTimer);
      if (ended) return;
      hintTimer = setTimeout(function () {
        if (ended || busy) return;
        hintPair = findHintPair();
        if (hintPair) {
          startAnim();
        }
      }, 4500);
    }
    function spawnFlyBean(r, c) {
      flyBeans.push({
        x0: (c + 0.5) * CELL, y0: (r + 0.5) * CELL,
        x1: COLS * CELL * 0.5 + (Math.random() - 0.5) * 44, y1: -16,
        t: 0
      });
    }
    function spawnFxWave(kind, r, c, extra) {
      fxWaves.push({ kind: kind, r: r, c: c, extra: extra || 0, t: 0, dur: kind === 'jet' ? 0.45 : 0.42 });
      startAnim();
    }

    function hitBoss(rawDmg, heavy, fromBeans, cascadeStep) {
      if (!def.isBoss || hp <= 0 || ended) return;
      var mult = curMult();
      var dmg = Math.round(rawDmg * mult);
      flashBossHit();
      if (shield > 0) {
        var shAbsorb = Math.min(shield, Math.round(dmg * (fromBeans ? 0.95 : 0.6)));
        shield = Math.max(0, shield - shAbsorb);
        var hpDmg = Math.max(40, Math.round(dmg * 0.5));
        hp = Math.max(0, hp - hpDmg);
        if (shield === 0) {
          sfx('playShieldBreak');
          spawnBossFx('ring');
          popText('VAIROGS SALAUZTS!', '#7CEEFF');
          setBossPose('dizzy', 820);
          setBossQuip('Nēēē! Mans vairogs!', 2200);
          shakeBoard(true);
          var rcands = [];
          for (var rr0 = 0; rr0 < ROWS; rr0++) for (var cc0 = 0; cc0 < COLS; cc0++) {
            var ccCell = grid[rr0][cc0];
            if (ccCell && !ccCell.void && !ccCell.prop && !ccCell.obs && !ccCell.special && ccCell.type >= 0) rcands.push({ r: rr0, c: cc0, cell: ccCell });
          }
          if (rcands.length) {
            var rw = rcands[Math.floor(Math.random() * rcands.length)];
            rw.cell.special = Math.random() < 0.5 ? 'stripeH' : 'stripeV';
            spawnBurst(rw.r, rw.c, '#7CEEFF', 12);
          }
        } else {
          sfx('playShieldHit');
          spawnBossFx('hit');
          popText('-' + fmt(hpDmg) + ' (Vairogs)', '#FFE070');
          setBossPose('shield', 400);
        }
      } else {
        var isCrit = heavy || (cascadeStep || 1) >= 2 || mult >= 2;
        if (isCrit) dmg = Math.round(dmg * 1.15);
        hp = Math.max(0, hp - dmg);
        sfx('playBossHit', isCrit || mult >= 3);
        spawnBossFx('hit');
        if (feverLeft > 0) spawnBossFx('lightning');
        if (isCrit || (cascadeStep || 1) >= 3) {
          spawnBossFx('ring');
          shakeBoard(false);
        }
        popText((isCrit ? 'CRIT ' : '') + '-' + fmt(dmg) + (mult >= 3 ? ' ×3!' : '!'), isCrit ? '#FFF050' : '#FFE458');
        if ((cascadeStep || 1) >= 2) popText('+' + cascadeStep + '× COMBO!', '#9EF4FF');
        setBossPose('hurt', isCrit ? 440 : 350);
      }

      syncHud();
      if (hp <= 0) {
        triggerBossDefeat();
        return;
      }

      // Boss Rage Healing Phase at <= 50% HP (once per battle!)
      if (!bossRageDone && hp > 0 && hp <= maxHp * 0.5) {
        bossRageDone = true;
        setTimeout(function () {
          if (ended || hp <= 0) return;
          hp = Math.min(maxHp, hp + b.healAmt);
          if (b.mech === 'shield') shield = Math.min(shieldMax, shield + 450);
          else if (b.mech === 'ice') shield = 650;
          sfx('playBossHeal');
          setBossPose('taunt', 900);
          setBossQuip(b.healQuip, 2200);
          popText('+' + b.healAmt + ' HP!', '#7CFF8E', true);
          syncHud();
        }, 420);
      }
    }

    function addFever(pts) {
      if (feverLeft > 0) return;
      feverMeter = Math.min(100, feverMeter + pts);
      if (feverMeter >= 100) {
        feverMeter = 0;
        feverStarted=busy;
        feverLeft = 3;
        sfx('playFeverStart');
        setMascot('cheer', 'DRUDZIS ×3!', 1200);
        popText('KOFEĪNA DRUDZIS ×3!', '#FFF466');
        shakeBoard();
        startAnim();
      }
    }

    /* ── Damage Obstacle / Collect Hidden Golden Bean / Charge Machines & Valves ── */
    function damageObstacleAt(r, c, toClearSet, enqueue) {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
      var cell = grid[r][c];
      if (!cell) return;
      // Adjacent Mini Espresso Machine charge (1st hit = READY & clickable; 2nd hit = auto-fires full-row Steam Jet!)
      if (cell.prop === 'machine') {
        if (cell._fired || cell._hitThisWave) return;
        cell._hitThisWave = true;
        setTimeout(function () { if (cell) cell._hitThisWave = false; }, 120);
        cell.charge = (cell.charge || 0) + 1;
        cell.bounce = 1;
        spawnBurst(r, c, '#FFD864', 8);
        if (cell.charge >= 2) {
          cell.charge = 0;
          cell._fired = true;
          setTimeout(function () { if (cell) cell._fired = false; }, 280);
          sfx('playSteamJet');
          spawnFxWave('jet', r, c, c === 0 ? 1 : -1);
          shakeBoard(false);
          popText('TVAIKA STRŪKLA!', '#FFF4C2');
          for (var cc = 0; cc < COLS; cc++) {
            if (!grid[r][cc].prop && !grid[r][cc].void) enqueue(r + ',' + cc);
          }
        } else {
          sfx('playCoffeeUnlock');
          popText('AUTOMĀTS GATAVS! UZSPIED!', '#FFE878');
        }
        return;
      }
      // Adjacent Brass Pressure Valve -> Full '+' Cross Shockwave (reaches up to 5 cells & CHAINS into nearby valves!)
      if (cell.prop === 'valve' && !cell._blasted) {
        cell._blasted = true;
        sfx('playValveBlast');
        spawnFxWave('cross', r, c, 0);
        shakeBoard();
        popText('⚙️ Tvaika vilnis!', '#FFE278');
        var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (var d = 0; d < dirs.length; d++) {
          for (var step = 1; step <= 5; step++) {
            var nr = r + dirs[d][0] * step, nc = c + dirs[d][1] * step;
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) break;
            if (grid[nr][nc].void) continue;
            if (grid[nr][nc].prop === 'valve') {
              damageObstacleAt(nr, nc, toClearSet, enqueue);
            } else if (!grid[nr][nc].prop) {
              enqueue(nr + ',' + nc);
            }
          }
        }
        setTimeout(function () { if (cell) cell._blasted = false; }, 240);
        return;
      }
      // Damage obstacles (jelly, foam, ice, mocha, caramel, dirt, cage)
      if (cell.obs) {
        cell.obsHp = Math.max(0, (cell.obsHp || 1) - 1);
        spawnBurst(r, c, cell.obs === 'ice' || cell.obs === 'cage' ? '#9EEFFF' : cell.obs === 'jelly' ? '#FF78B8' : '#E8A858', 7);
        if (cell.obsHp <= 0) {
          var wasObs = cell.obs;
          cell.obs = '';
          if (wasObs === 'mocha') mochaClearedThisTurn = true;
          if (wasObs === 'dirt' && cell.type >= 8) {
            // Rescued hidden Espresso Mošķītis bursts happily into a bonus Striped Roasted Bean!
            cell.type = 0;
            cell.special = Math.random() < 0.5 ? 'stripeH' : 'stripeV';
            cell.bounce = 1;
            score += 180 * curMult();
            addFever(15);
            spawnBurst(r, c, '#FFE078', 12);
            sfx('playMatch', 5);
            popText('MOŠĶĪTIS IZGLĀBTS! +180', '#FFE878');
          }
          if (cell.goldHidden) {
            cell.goldHidden = false;
            var goldAmt = 3;
            beans += goldAmt;
            score += 320 * curMult();
            sfx('playBeanShoot');
            spawnFlyBean(r, c);
            spawnFlyBean(r, c);
            spawnBurst(r, c, '#FFE048', 12);
            popText('✨ +' + goldAmt + ' ZELTA PUPIŅAS!', '#FFE858');
          }
        }
      }
    }

    function spawnGoldTarget(silent) {
      if (!def.isBoss || ended) return;
      var inner = [], all = [];
      for (var gr = 0; gr < ROWS; gr++) {
        for (var gc = 0; gc < COLS; gc++) {
          var gcCell = grid[gr] && grid[gr][gc];
          if (!gcCell || gcCell.void || gcCell.prop || gcCell.obs || gcCell.type < 0) continue;
          if (goldTarget && goldTarget.r === gr && goldTarget.c === gc) continue;
          all.push({ r: gr, c: gc });
          if (gr >= 1 && gr <= ROWS - 2 && gc >= 1 && gc <= COLS - 2) inner.push({ r: gr, c: gc });
        }
      }
      var pool = inner.length ? inner : all;
      if (!pool.length) return;
      goldTarget = pool[Math.floor(Math.random() * pool.length)];
      goldTargetTurn = 0;
      if (!silent) {
        spawnBurst(goldTarget.r, goldTarget.c, '#FFE868', 10);
        popText('ZELTA MĒRĶIS!', '#FFE868');
      }
      startAnim();
    }

    var mochaClearedThisTurn = false;
    var beansMatchedThisTurn = false;

    /* ── Resolve Matches + Specials + Cascades + Conveyor Stream + Gravity ── */
    function clearCells(keyMap, cascadeStep, spawnSpecials) {
      var queue = Object.keys(keyMap), cursor=0;
      function enqueue(key){
        if(!keyMap[key]){keyMap[key]=true;queue.push(key);}
      }
      var processed = Object.create(null);
      var clearedCount = 0, orderHits = 0;
      var beanHits = 0;
      var moskHits = 0;
      var clearedPts = [];

      while (cursor<queue.length) {
        var k = queue[cursor++];
        if (processed[k]) continue;
        processed[k] = true;
        var rc = k.split(',').map(Number);
        var r = rc[0], c = rc[1];
        var cell = grid[r] && grid[r][c];
        if (!cell || cell.void || cell.prop) continue;

        // If cell has dirt/ice/cage obstacle, damage it; if it's still standing, don't erase underlying tile yet
        if (cell.obs) {
          damageObstacleAt(r, c, keyMap, enqueue);
          if (cell.obs) continue;
        }

        // Trigger special tiles caught in blast!
        if (cell.special === 'stripeH') {
          cell.special = '';
          sfx('playSteamJet');
          spawnFxWave('lineH', r, c, 0);
          for (var x = 0; x < COLS; x++) if (!grid[r][x].prop) queue.push(r + ',' + x);
        } else if (cell.special === 'stripeV') {
          cell.special = '';
          sfx('playSteamJet');
          spawnFxWave('lineV', r, c, 0);
          for (var y = 0; y < ROWS; y++) if (!grid[y][c].prop) queue.push(y + ',' + c);
        } else if (cell.special === 'rainbow') {
          cell.special = '';
          sfx('playBomb');
          var targetT = randType();
          for (var ry = 0; ry < ROWS; ry++) {
            for (var cx = 0; cx < COLS; cx++) {
              if (grid[ry][cx].type === targetT && !grid[ry][cx].prop) queue.push(ry + ',' + cx);
            }
          }
        }

        // Adjacent obstacles / machines / brass valves get hit too!
        var adj = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (var a = 0; a < adj.length; a++) {
          var ar = r + adj[a][0], ac = c + adj[a][1];
          if (ar >= 0 && ar < ROWS && ac >= 0 && ac < COLS) {
            var nb = grid[ar][ac];
            if (nb && (nb.prop === 'machine' || nb.prop === 'valve' || nb.obs === 'jelly' || nb.obs === 'ice' || nb.obs === 'foam' || nb.obs === 'mocha' || nb.obs === 'dirt' || nb.obs === 'cage')) {
              damageObstacleAt(ar, ac, keyMap, enqueue);
            }
          }
        }

        if (cell.type === orderType) orderHits++;
        // Count Roasted Beans (in non-mine levels; in mine levels, Golden Beans come from dirt!)
        if (cell.type === 0 && modeKey !== 'mine') {
          beans++;
          beanHits++;
          beansMatchedThisTurn = true;
          spawnFlyBean(r, c);
        }
        var tCol = (TILES[cell.type] && TILES[cell.type].col) || '#FFD858';
        if (cell.type >= 8) {
          moskHits++;
          score += 65 * curMult();
          addFever(4);
          spawnBurst(r, c, '#FFE888', 7);
        }
        if (clearedPts.length < 4) clearedPts.push({ r: r, c: c });
        spawnBurst(r, c, tCol, 5);
        cell.type = -1;
        cell.foamFloat = false;
        clearedCount++;
      }

      // Apply newly created specials (Striped Espresso Cup or Rainbow Latte Bomb!)
      if (spawnSpecials && spawnSpecials.length) {
        spawnSpecials.forEach(function (sp) {
          var target = grid[sp.r] && grid[sp.r][sp.c];
          if (target && !target.prop && !target.obs) {
            target.type = sp.type;
            target.special = sp.special;
            spawnBurst(sp.r, sp.c, '#FFF080', 10);
          }
        });
      }

      if (clearedCount > 0) {
        sfx('playMatch', cascadeStep, feverLeft > 0);
        if (beanHits > 0) sfx('playBeanShoot');
        var mult = curMult();
        score += clearedCount * 65 * cascadeStep * mult;
        addFever(12 + (cascadeStep > 1 ? 16 : 0) + (clearedCount >= 4 ? 10 : 0));

        // Fever Mode ×3 bonus: every Match-3 converts 1 random tile into a Striped Espresso Cup!
        if (feverLeft > 0 && cascadeStep === 1) {
          var cands = [];
          for (var fr = 0; fr < ROWS; fr++) {
            for (var fc = 0; fc < COLS; fc++) {
              if (grid[fr][fc].type >= 0 && !grid[fr][fc].special && !grid[fr][fc].obs && !grid[fr][fc].prop) {
                cands.push(grid[fr][fc]);
              }
            }
          }
          if (cands.length) {
            var pick = cands[Math.floor(Math.random() * cands.length)];
            pick.special = Math.random() < 0.5 ? 'stripeH' : 'stripeV';
            spawnBurst(0, 0, '#FFE458', 4);
          }
        }

        if (def.isBoss && hp > 0 && !ended) {
          var hitGoldTarget = !!(goldTarget && processed[goldTarget.r + ',' + goldTarget.c]);
          var baseDmg = clearedCount * 42 + beanHits * 90 + moskHits * 35 + (cascadeStep - 1) * 95;
          var heavyHit = clearedCount >= 5 || cascadeStep >= 3;
          var hadBeans = beanHits > 0;
          var projKind = (feverLeft > 0 || clearedCount >= 4 || cascadeStep >= 3) ? 'rocket' : (moskHits > 0 ? 'mosk' : 'bean');
          if (hitGoldTarget) {
            goldTarget = null;
            goldTargetTurn = 0;
            bossAttackCd = Math.max(bossAttackCd + 1, 2);
            baseDmg = Math.round(baseDmg * 2.5);
            heavyHit = true;
            projKind = 'rocket';
            sfx('playComboFull');
            spawnBossFx('ring');
            popText('ZELTA MĒRĶIS! ×2.5 CRIT!', '#FFF258');
          }
          var srcPts = clearedPts.map(function (pt) { return cellScreenPt(pt.r, pt.c); }).filter(Boolean);
          var dstBoss = bossScreenPt();
          pendingBossHits++;
          sfx('playBeanShoot');
          launchArenaArcs(srcPts, dstBoss, projKind, projKind === 'rocket' ? 300 : 340, function () {
            pendingBossHits = Math.max(0, pendingBossHits - 1);
            hitBoss(baseDmg, heavyHit, hadBeans, hitGoldTarget ? Math.max(3, cascadeStep) : cascadeStep);
          });
        } else if (!def.isBoss && (clearedCount >= 5 || cascadeStep >= 2)) {
          popText('+' + fmt(clearedCount * 65 * cascadeStep * mult) + (cascadeStep >= 2 ? ' COMBO!' : '!'), '#FFE858');
        }
        if (cascadeStep >= 2 || clearedCount >= 4) {
          setMascot('cheer', feverLeft > 0 ? 'DRUDZIS ×3!' : (cascadeStep >= 2 ? 'KOMBO!' : b.mascotCall), 900);
        }
        startAnim();
      }
      fillOrder(orderHits);
      // Tactical Golden Target lifecycle: spawn every 2 turns if cleared, or relocate after 3 turns
      goldTargetTurn++;
      if (!goldTarget && goldTargetTurn >= 2) {
        spawnGoldTarget(false);
      } else if (goldTarget && goldTargetTurn >= 3) {
        spawnGoldTarget(false);
      }
      syncHud();
    }

    /* ── Gravity (Normal Downward + Reverse Upward Foam Columns + Curved Two-Island Portal Arc!) ── */
    function collapseAndRefill() {
      var moved = false;

      // Step 1: Shift existing tiles by gravity first (without refilling from sky yet)
      for (var c = 0; c < COLS; c++) {
        var rev = !!(modeKey === 'foam' && reverseCols[c]);
        if (!rev) {
          for (var r = ROWS - 1; r >= 0; r--) {
            if (grid[r][c].void || grid[r][c].prop || grid[r][c].obs) continue;
            if (grid[r][c].type < 0) {
              var srcR = r - 1;
              while (srcR >= 0 && (grid[srcR][c].void || grid[srcR][c].type < 0 || grid[srcR][c].prop || grid[srcR][c].obs)) {
                srcR--;
              }
              if (srcR >= 0) {
                var dst = grid[r][c], src = grid[srcR][c];
                dst.type = src.type; dst.special = src.special; dst.foamFloat = src.foamFloat;
                dst.yOff = (srcR - r) * CELL;
                src.type = -1; src.special = ''; src.foamFloat = false;
                moved = true;
              }
            }
          }
        } else {
          for (var r2 = 0; r2 < ROWS; r2++) {
            if (grid[r2][c].void || grid[r2][c].prop || grid[r2][c].obs) continue;
            if (grid[r2][c].type < 0) {
              var srcR2 = r2 + 1;
              while (srcR2 < ROWS && (grid[srcR2][c].void || grid[srcR2][c].type < 0 || grid[srcR2][c].prop || grid[srcR2][c].obs)) {
                srcR2++;
              }
              if (srcR2 < ROWS) {
                var dst2 = grid[r2][c], src2 = grid[srcR2][c];
                dst2.type = src2.type; dst2.special = src2.special; dst2.foamFloat = src2.foamFloat;
                dst2.yOff = (srcR2 - r2) * CELL;
                src2.type = -1; src2.special = ''; src2.foamFloat = false;
                moved = true;
              }
            }
          }
        }
      }

      // Step 2: Portal teleport across the center sky gap whenever Portal B's slot opened up!
      if (modeKey === 'portal' && portalA && portalB) {
        var pA = grid[portalA.r][portalA.c], pB = grid[portalB.r][portalB.c];
        if (pA && pB && pA.type >= 0 && pB.type < 0 && !pA.obs) {
          portalArcs.push({
            type: pA.type,
            x0: (portalA.c + 0.5) * CELL, y0: (portalA.r + 0.5) * CELL,
            x1: (portalB.c + 0.5) * CELL, y1: (portalB.r + 0.5) * CELL,
            t: 0, dur: 0.36
          });
          pB.type = pA.type; pB.special = pA.special; pB.yOff = -CELL * 0.5;
          pA.type = -1; pA.special = '';
          sfx('playPortal');
          spawnBurst(portalA.r, portalA.c, '#FFB84C', 8);
          spawnBurst(portalB.r, portalB.c, '#7CF4FF', 8);
          moved = true;
        }
      }

      // Step 3: Spawn fresh tiles into any remaining empty cells
      for (var c3 = 0; c3 < COLS; c3++) {
        var rev3 = !!(modeKey === 'foam' && reverseCols[c3]);
        for (var r3 = 0; r3 < ROWS; r3++) {
          if (grid[r3][c3].void || grid[r3][c3].prop || grid[r3][c3].obs) continue;
          if (grid[r3][c3].type < 0) {
            grid[r3][c3].type = randType();
            grid[r3][c3].special = '';
            if (rev3) {
              grid[r3][c3].foamFloat = Math.random() < 0.35;
              grid[r3][c3].yOff = (ROWS - r3 + 1.2) * CELL;
            } else {
              grid[r3][c3].yOff = -(r3 + 1.5) * CELL;
            }
            moved = true;
          }
        }
      }
      if (moved) startAnim();
    }

    /* ── Espresso Conveyor Stream Shift (+1 cell along loop after every move!) ── */
    function shiftConveyorStream() {
      if (modeKey !== 'stream' || streamPath.length < 4) return false;
      var saved = streamPath.map(function (pt) {
        var cell = grid[pt.r][pt.c];
        return { type: cell.type, special: cell.special, obs: cell.obs, obsHp: cell.obsHp };
      });
      for (var i = 0; i < streamPath.length; i++) {
        var dstPt = streamPath[(i + 1) % streamPath.length];
        var srcPt = streamPath[i];
        var dst = grid[dstPt.r][dstPt.c];
        var s = saved[i];
        dst.type = s.type; dst.special = s.special; dst.obs = s.obs; dst.obsHp = s.obsHp;
        dst.xOff = (srcPt.c - dstPt.c) * CELL * 0.7;
        dst.yOff = (srcPt.r - dstPt.r) * CELL * 0.7;
      }
      sfx('playSwap');
      startAnim();
      return true;
    }

    /* ── Boss Turn / Counterattack + Healing ── */
    function runBossTurn() {
      if (!def.isBoss || hp <= 0 || ended) return;
      if (bossFrozen > 0) {
        bossFrozen--;
        syncHud();
        return;
      }
      // Spreading Mocha Lava if none cleared this turn
      if (b.mech === 'mocha' && !mochaClearedThisTurn) {
        var mCells = [];
        for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (grid[r][c].obs === 'mocha') mCells.push([r, c]);
        if (mCells.length > 0 && mCells.length < 8) {
          var src = mCells[Math.floor(Math.random() * mCells.length)];
          var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          for (var d = 0; d < dirs.length; d++) {
            var nr = src[0] + dirs[d][0], nc = src[1] + dirs[d][1];
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !grid[nr][nc].obs && !grid[nr][nc].prop) {
              grid[nr][nc].obs = 'mocha'; grid[nr][nc].obsHp = 1;
              spawnBurst(nr, nc, '#FF6820', 8);
              break;
            }
          }
        }
      }
      // Espresso Giant sneaky heal if player ignores coffee beans for 3 turns!
      if (!beansMatchedThisTurn) dryBeanTurns++; else dryBeanTurns = 0;
      if (b.mech === 'shield' && dryBeanTurns >= 3 && hp < maxHp) {
        dryBeanTurns = 0;
        var hAmt = 220;
        hp = Math.min(maxHp, hp + hAmt);
        sfx('playBossHeal');
        setBossPose('taunt', 700);
        setBossQuip('“Nav pupiņu? Es padzeros! +' + hAmt + ' HP!”', 2400);
        popText('+' + hAmt + ' HP ☕', '#7CFF8E', true);
      }

      bossAttackCd--;
      if (bossAttackCd <= 0) {
        bossAttackCd = b.mech === 'syrup' ? 4 : 3;
        // Dramatic 2-Step Boss Counterattack: 400ms Wind-Up -> 300ms SLAM + Screen-Shake + Cross-Screen Orbs -> Impact!
        setBossPose('windup', 420);
        setBossQuip(b.attackQuip, 2200);

        var free = [];
        for (var r2 = 0; r2 < ROWS; r2++) {
          for (var c2 = 0; c2 < COLS; c2++) {
            if (!grid[r2][c2].void && !grid[r2][c2].obs && !grid[r2][c2].prop && grid[r2][c2].type >= 0) free.push({ r: r2, c: c2, cell: grid[r2][c2] });
          }
        }
        var count = b.mech === 'foam' ? 3 : 2;
        var chosen = [];
        for (var k = 0; k < count && free.length; k++) {
          chosen.push(free.splice(Math.floor(Math.random() * free.length), 1)[0]);
        }
        var shotCol = b.mech === 'ice' ? '#8CEEFF' : b.mech === 'mocha' ? '#FF6A22' : b.mech === 'foam' ? '#FFF8EE' : '#FF78B8';
        var orbKind = b.mech === 'ice' ? 'orb-ice' : b.mech === 'mocha' ? 'orb-lava' : b.mech === 'syrup' ? 'orb-syrup' : 'jelly';

        setTimeout(function () {
          if (ended || hp <= 0 || !shell.isConnected) return;
          sfx('playBossAttack');
          setBossPose('slam', 520);
          setBossGround('is-crater', 680);
          shakeBoard(true);
          var bossOrig = bossScreenPt();
          chosen.forEach(function (entry) {
            var targetPt = cellScreenPt(entry.r, entry.c);
            launchArenaArcs(bossOrig ? [bossOrig] : [], targetPt, orbKind, 340, function () {
              if (ended || !shell.isConnected) return;
              var pick = entry.cell;
              spawnBurst(entry.r, entry.c, shotCol, 10);
              if (b.mech === 'shield') { pick.obs = 'jelly'; pick.obsHp = 1; if (shield === 0) shield = 420; }
              else if (b.mech === 'foam') { pick.obs = 'foam'; pick.obsHp = 1; }
              else if (b.mech === 'ice') { pick.obs = 'ice'; pick.obsHp = 2; }
              else if (b.mech === 'mocha') { pick.obs = 'mocha'; pick.obsHp = 1; }
              else if (b.mech === 'syrup') { pick.obs = 'caramel'; pick.obsHp = 1; }
              if (goldTarget && goldTarget.r === entry.r && goldTarget.c === entry.c) goldTarget = null;
              syncHud();
              draw();
            });
          });
          if (b.mech === 'syrup') {
            setTimeout(function () {
              if (ended || !shell.isConnected) return;
              var vals = [];
              for (var sr = 1; sr <= 3; sr++) for (var sc = 2; sc <= 4; sc++) if (!grid[sr][sc].void && !grid[sr][sc].obs) vals.push(grid[sr][sc].type);
              vals.sort(function () { return Math.random() - 0.5; });
              var vi = 0;
              for (var sr2 = 1; sr2 <= 3; sr2++) for (var sc2 = 2; sc2 <= 4; sc2++) if (!grid[sr2][sc2].void && !grid[sr2][sc2].obs && vals[vi] != null) {
                grid[sr2][sc2].type = vals[vi++];
              }
              draw();
            }, 340);
          }
          startAnim();
        }, 400);
      }
      // Tactical Golden Target lifecycle: spawn every 2 turns if cleared, or relocate after 3 turns
      goldTargetTurn++;
      if (!goldTarget && goldTargetTurn >= 2) {
        spawnGoldTarget(false);
      } else if (goldTarget && goldTargetTurn >= 3) {
        spawnGoldTarget(false);
      }
      syncHud();
    }

    var bossBeanFinisherDone = false;
    function checkEnd() {
      // Boss super bean finisher: collecting all target beans unleashes a massive bean barrage on the Boss!
      if (def.isBoss && !bossBeanFinisherDone && hp > 0 && beans >= def.beanNeed) {
        bossBeanFinisherDone = true;
        shield = 0;
        hitBoss(1400, true, true);
        popText('SUPER PUPIŅU TRIĒCIENS!', '#FFF050');
        shakeBoard();
      }
      if (def.isBoss && hp <= 0) {
        triggerBossDefeat();
        return true;
      }
      var won = def.isBoss ? (hp <= 0) : (beans >= def.beanNeed);
      if (won) {
        ended = true;
        busy = false;
        sfx('playWin');
        setMascot('win', 'UZVARA!');
        syncHud();
        commitVictory();
        setTimeout(showVictory, 750);
        return true;
      }
      if (moves <= 0) {
        ended = true;
        busy = false;
        sfx('playInvalid');
        setMascot('sip', 'Vēlreiz!');
        syncHud();
        setTimeout(showLose, 450);
        return true;
      }
      return false;
    }

    /* ── Cascade Loop + Post-Turn Conveyor & Boss Actions ── */
    function resolveCascade(step, afterStream) {
      if (ended) return;
      var groups = findMatchGroups();
      if (groups.length === 0) {
        // After normal matches settle, advance Espresso Conveyor Stream once and re-check for bonus cascades!
        if (!afterStream && modeKey === 'stream' && !ended) {
          shiftConveyorStream();
          setTimeout(function () {
            if (!ended) resolveCascade(step + 1, true);
          }, 260);
          return;
        }
        if (ended) return;
        if (def.isBoss && pendingBossHits > 0) {
          setTimeout(function () { if (!ended) resolveCascade(step, afterStream); }, 180);
          return;
        }
        ensureMovesAvailable();
        if (!checkEnd()) {
          if (def.isBoss) runBossTurn();
          if (feverLeft > 0 && !feverStarted) feverLeft--;
          feverStarted=false;
          if (bonusX2 > 0) bonusX2--;
          busy = false;
          syncHud();
          draw();
          resetIdleHint();
        }
        return;
      }
      var clearMap = Object.create(null);
      var spawnSp = [];
      groups.forEach(function (g) {
        g.cells.forEach(function (pt) { clearMap[pt.r + ',' + pt.c] = true; });
        if (g.len >= 5 || (modeKey === 'foam' && g.len >= 4)) {
          var mid = g.cells[Math.floor(g.cells.length / 2)];
          spawnSp.push({ r: mid.r, c: mid.c, type: g.type, special: 'rainbow' });
        } else if (g.len === 4) {
          var mid4 = g.cells[1];
          spawnSp.push({ r: mid4.r, c: mid4.c, type: g.type, special: g.dir === 'h' ? 'stripeV' : 'stripeH' });
        }
      });
      clearCells(clearMap, step, spawnSp);
      setTimeout(function () {
        if (ended) return;
        collapseAndRefill();
        setTimeout(function () {
          if (!ended) resolveCascade(step + 1, afterStream);
        }, 230);
      }, 170);
    }

    function attemptSwap(r1, c1, r2, c2) {
      if (busy || ended || !canSwap(r1, c1, r2, c2)) return;
      sel = null;
      hintPair = null;
      clearTimeout(hintTimer);
      busy = true;
      mochaClearedThisTurn = false;
      beansMatchedThisTurn = false;

      var now = Date.now();
      var fastMove = (now - lastMoveAt) < 3200;
      lastMoveAt = now;

      var a = grid[r1][c1], b2 = grid[r2][c2];
      // Rainbow Latte Super-Bomb swap!
      if (a.special === 'rainbow' || b2.special === 'rainbow') {
        sfx('playBomb');
        moves--;
        if (fastMove) addFever(12);
        var targetType = a.special === 'rainbow' ? b2.type : a.type;
        var map = Object.create(null);
        map[r1 + ',' + c1] = true;
        map[r2 + ',' + c2] = true;
        a.special = ''; b2.special = '';
        for (var ry = 0; ry < ROWS; ry++) {
          for (var cx = 0; cx < COLS; cx++) {
            if (grid[ry][cx].type === targetType && !grid[ry][cx].prop) map[ry + ',' + cx] = true;
          }
        }
        popText('🌈 VARAVĪKSNES BUMBA!', '#FFF480');
        shakeBoard();
        clearCells(map, 2, null);
        setTimeout(function () {
          collapseAndRefill();
          setTimeout(function () { resolveCascade(2, false); }, 230);
        }, 180);
        return;
      }

      // Dual Striped Power-Up Cross Blast (+ whole row AND whole column)!
      var isStrA = a.special === 'stripeH' || a.special === 'stripeV';
      var isStrB = b2.special === 'stripeH' || b2.special === 'stripeV';
      if (isStrA && isStrB) {
        sfx('playSteamJet');
        moves--;
        if (fastMove) addFever(12);
        var xMap = Object.create(null);
        a.special = ''; b2.special = '';
        for (var xc = 0; xc < COLS; xc++) if (!grid[r2][xc].prop && !grid[r2][xc].void) xMap[r2 + ',' + xc] = true;
        for (var xr = 0; xr < ROWS; xr++) if (!grid[xr][c2].prop && !grid[xr][c2].void) xMap[xr + ',' + c2] = true;
        xMap[r1 + ',' + c1] = true;
        xMap[r2 + ',' + c2] = true;
        spawnFxWave('lineH', r2, c2, 0);
        spawnFxWave('lineV', r2, c2, 0);
        popText('KRUSTA SPRĀDZIENS!', '#FFF480');
        shakeBoard();
        clearCells(xMap, 2, null);
        setTimeout(function () {
          collapseAndRefill();
          setTimeout(function () { resolveCascade(2, false); }, 230);
        }, 180);
        return;
      }

      // Check validity first so we can play silky smooth swap glide OR spring bounce-back!
      grid[r1][c1] = b2; grid[r2][c2] = a;
      var valid = findMatchGroups().length > 0;
      grid[r1][c1] = a; grid[r2][c2] = b2;

      if (!valid) {
        sfx('playInvalid');
        swapAnim = {
          r1: r1, c1: c1, r2: r2, c2: c2, t: 0, dur: 0.22, revert: true,
          onDone: function () { busy = false; draw(); resetIdleHint(); }
        };
        startAnim();
        return;
      }

      sfx('playSwap');
      swapAnim = {
        r1: r1, c1: c1, r2: r2, c2: c2, t: 0, dur: 0.135, revert: false,
        onDone: function () {
          var tA = grid[r1][c1]; grid[r1][c1] = grid[r2][c2]; grid[r2][c2] = tA;
          moves--;
          if (fastMove) addFever(12);
          syncHud();
          resolveCascade(1, false);
        }
      };
      startAnim();
    }

    /* ── Booster Execution ── */
    function useTargetedBooster(id, r, c) {
      p = getProg(player);
      if ((p.boosts[id] || 0) <= 0 || busy || ended) return;
      p.boosts[id]--;
      saveProg(player, p);
      armedBoost = null;
      busy = true;
      mochaClearedThisTurn = false;
      beansMatchedThisTurn = false;

      var map = Object.create(null);
      if (id === 'bomb') {
        sfx('playBomb');
        shakeBoard();
        spawnFxWave('cross', r, c, 0);
        for (var dr = -1; dr <= 1; dr++) {
          for (var dc = -1; dc <= 1; dc++) {
            var nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !grid[nr][nc].prop) map[nr + ',' + nc] = true;
          }
        }
        if (def.isBoss) hitBoss(650, true, true);
      } else if (id === 'grinder') {
        sfx('playGrinder');
        var tt = grid[r][c].type;
        if (tt < 0) tt = 0;
        for (var ry = 0; ry < ROWS; ry++) {
          for (var cx = 0; cx < COLS; cx++) {
            if (grid[ry][cx].type === tt && !grid[ry][cx].prop) map[ry + ',' + cx] = true;
          }
        }
      } else if (id === 'frother') {
        sfx('playSteamJet');
        spawnFxWave('lineH', r, c, 0);
        spawnFxWave('lineV', r, c, 0);
        for (var x = 0; x < COLS; x++) if (!grid[r][x].prop) map[r + ',' + x] = true;
        for (var y = 0; y < ROWS; y++) if (!grid[y][c].prop) map[y + ',' + c] = true;
      }
      clearCells(map, 2, null);
      setTimeout(function () {
        collapseAndRefill();
        setTimeout(function () { resolveCascade(2, false); }, 230);
      }, 190);
    }

    /* ── Victory & Lose Modals (with Interactive Chest SFX!) ── */
    var earnedStars, rewardBeans, rewardCups;
    function commitVictory() {
      if (earnedStars) return;
      p = getProg(player);
      earnedStars = moves >= 8 ? 3 : moves >= 3 ? 2 : 1;
      rewardBeans = def.isBoss ? 15 : 5;
      rewardCups = def.isBoss ? 1 : 0;
      p.stars[lv] = Math.max(p.stars[lv] || 0, earnedStars);
      if (lv >= p.unlocked && lv < MAX_LV) p.unlocked = lv + 1;
      p.beans = (p.beans || 0) + rewardBeans;
      p.cups = (p.cups || 0) + rewardCups;
      p.bestScore = Math.max(p.bestScore || 0, score);
      if (def.isBoss) {
        p.boosts.bomb = (p.boosts.bomb || 0) + 1;
        p.boosts.frother = (p.boosts.frother || 0) + 1;
      } else {
        var keys = ['bomb', 'grinder', 'frother', 'syrup', 'moka'];
        var rk = keys[lv % keys.length];
        p.boosts[rk] = (p.boosts[rk] || 0) + 1;
      }
      saveProg(player, p);
      if (ctx.onProgress) try { ctx.onProgress(p); } catch (_e) {}

    }
    function showVictory() {
      if (!shell.isConnected) return;
      var ov = document.createElement('div');
      ov.className = 'cw-portal-ov';
      var starsHtml = earnedStars === 3
        ? '<img class="cw-win-stars-img" src="' + ASSET + 'bc-ui-stars.webp?v=1" alt="3 zvaigznes">'
        : [0, 1, 2].map(function (idx) {
            return '<span class="cw-win-star' + (idx < earnedStars ? '' : ' is-dim') + '" style="animation-delay:' + (idx * 180) + 'ms">★</span>';
          }).join('');
      ov.innerHTML = '<div class="cw-portal-card">'
        + '<div class="cw-win-stars">' + starsHtml + '</div>'
        + '<h3>' + (def.isBoss ? ('UZVARA! BOSS SAKAUTS!') : ('LĪMENIS ' + lv + ' IZIETS!')) + '</h3>'
        + '<div class="cw-takehome">'+(def.isBoss?[0,2]:[lv%5]).map(function(i){
          return '<span><img src="'+BOOST_DEFS[i].src+'" alt="">+1 '+BOOST_DEFS[i].name+'</span>';
        }).join('')+'</div>'
        + '<div class="cw-portal-loot">'
        + '<span><img src="' + ASSET + 'bc-loot-goldbean.webp?v=1" alt="">+' + rewardBeans + ' Zelta pupiņas</span>'
        + (rewardCups ? '<span><img src="' + ASSET + 'ico-goldcup.webp?v=1" alt="">+1 Zelta kauss</span>' : '')
        + '<span><img src="' + ASSET + 'bc-loot-cluster.webp?v=1" alt="">+' + fmt(score) + ' PTS</span>'
        + '</div>'
        + '<div class="cw-portal-acts">'
        + '<button type="button" class="cw-back" data-a="map" style="height:40px;padding:0 16px">Karte</button>'
        + '<button type="button" class="cw-back" data-a="retry">Vēlreiz</button>'
        + (lv < MAX_LV ? '<button type="button" class="cw-cta is-play-gold is-modal" data-a="next">Tālāk</button>' : '')
        + '</div></div>';
      shell.appendChild(ov);
      ov.addEventListener('click', function(e) {
        if(e.target.closest('[data-a="retry"]')){startBattle(ctx,lv,gate);return;}
        if (e.target.closest('[data-a="map"]')) { sfx('playClick'); openMap(ctx, gate); }
        else if (e.target.closest('[data-a="next"]')) { sfx('playClick'); startBattle(ctx, lv + 1, gate); }
      });
    }

    function showLose() {
      var ov = document.createElement('div');
      ov.className = 'cw-portal-ov';
      ov.innerHTML = '<div class="cw-portal-card">'
        + '<img src="' + (def.isBoss ? b.bossImg : def.mode.icon) + '" alt="" style="width:104px;height:104px;object-fit:contain">'
        + '<h3>Beidzās gājieni!</h3>'
        + '<p>' + (def.isBoss ? ('Bosam palika ' + fmt(hp) + ' HP, pupiņas ' + beans + '/' + def.beanNeed) : ('Savākts: ' + beans + ' / ' + def.beanNeed)) + '</p>'
        + '<div class="cw-portal-acts">'
        + '<button type="button" class="cw-back" data-a="map" style="height:40px;padding:0 16px">Karte</button>'
        + '<button type="button" class="cw-cta is-play-gold is-modal" data-a="retry">MĒĢINĀT VĒLREIZ</button>'
        + '</div></div>';
      shell.appendChild(ov);
      ov.addEventListener('click', function (e) {
        if (e.target.closest('[data-a="map"]')) { sfx('playClick'); openMap(ctx, gate); }
        else if (e.target.closest('[data-a="retry"]')) { sfx('playClick'); startBattle(ctx, lv, gate); }
      });
    }

    /* ── Input Handling (Tap-Tap & Swipe on Canvas + Boosters + Map Back) ── */
    function cellFromEvent(e) {
      var rect = cv.getBoundingClientRect();
      var x = (e.clientX - rect.left) / rect.width * (COLS * CELL + CPAD * 2) - CPAD;
      var y = (e.clientY - rect.top) / rect.height * (ROWS * CELL + CPAD * 2) - CPAD;
      var c = Math.floor(x / CELL), r = Math.floor(y / CELL);
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
      if (grid[r] && grid[r][c] && grid[r][c].void) return null;
      return { r: r, c: c };
    }
    cv.addEventListener('pointerdown', function (e) {
      if (busy || ended) return;
      var pt = cellFromEvent(e);
      if (!pt) return;
      if (armedBoost) {
        useTargetedBooster(armedBoost, pt.r, pt.c);
        return;
      }
      var clickedCell = grid[pt.r] && grid[pt.r][pt.c];
      if (clickedCell && clickedCell.prop === 'machine') {
        sel = null; dragStart = null;
        if (clickedCell.charge >= 1) {
          // Fire charged Mini Espresso Machine right on click — FREE bonus full-row Steam Jet!
          clickedCell.charge = 0;
          clickedCell._fired = true;
          setTimeout(function () { if (clickedCell) clickedCell._fired = false; }, 280);
          busy = true;
          mochaClearedThisTurn = false;
          beansMatchedThisTurn = false;
          sfx('playSteamJet');
          spawnFxWave('jet', pt.r, pt.c, pt.c === 0 ? 1 : -1);
          shakeBoard(false);
          popText('TVAIKA STRŪKLA!', '#FFF4C2');
          var jMap = Object.create(null);
          for (var jc = 0; jc < COLS; jc++) {
            if (!grid[pt.r][jc].prop && !grid[pt.r][jc].void) jMap[pt.r + ',' + jc] = true;
          }
          clearCells(jMap, 2, null);
          setTimeout(function () {
            if (ended) return;
            collapseAndRefill();
            setTimeout(function () { if (!ended) resolveCascade(2, false); }, 230);
          }, 180);
        } else {
          sfx('playClick');
          clickedCell.bounce = 1;
          popText('Savieno blakus, lai uzlādētu!', '#FFECC8');
          startAnim();
        }
        return;
      }
      if (clickedCell && clickedCell.prop === 'valve') {
        sel = null; dragStart = null;
        sfx('playClick');
        clickedCell.bounce = 1;
        popText('Savieno blakus vārstam!', '#FFECC8');
        startAnim();
        return;
      }
      if (clickedCell && clickedCell.obs) {
        sel = null; dragStart = null;
        sfx('playInvalid');
        return;
      }
      dragStart = { r: pt.r, c: pt.c, x: e.clientX, y: e.clientY };
      if (sel && Math.abs(sel.r - pt.r) + Math.abs(sel.c - pt.c) === 1) {
        attemptSwap(sel.r, sel.c, pt.r, pt.c);
        dragStart = null;
      } else {
        sfx('playClick');
        sel = pt;
        draw();
      }
    });
    cv.addEventListener('pointermove', function (e) {
      if (ended) return;
      var pt = cellFromEvent(e);
      if (!dragStart) {
        var changed = (hover ? hover.r : -1) !== (pt ? pt.r : -1) || (hover ? hover.c : -1) !== (pt ? pt.c : -1);
        hover = pt;
        if (changed) draw();
        return;
      }
      if (busy) return;
      var dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
      if (Math.hypot(dx, dy) < 16) return;
      var nr = dragStart.r + (Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 1 : -1) : 0);
      var nc = dragStart.c + (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : -1) : 0);
      var sr = dragStart.r, sc = dragStart.c;
      dragStart = null;
      attemptSwap(sr, sc, nr, nc);
    });
    cv.addEventListener('pointerleave', function () {
      if (hover) { hover = null; draw(); }
    });
    // also gone when the outer window drops the battle without its cleanup
    function onUp() { if (!shell.isConnected) { window.removeEventListener('pointerup', onUp); return; } dragStart = null; }
    window.addEventListener('pointerup', onUp);

    shell.addEventListener('click', function (e) {
      if (e.target.closest('[data-a="map"]')) { sfx('playClick'); openMap(ctx, gate); return; }
      if (def.isBoss && e.target.closest('[data-a="poke-boss"]') && !ended) {
        var taunts = ['Par mazu spēka!', 'Kafija dod spēku!', 'Mēģini vēl!', b.attackQuip];
        sfx('playClick');
        setBossPose('taunt', 760);
        setBossQuip(taunts[Math.floor(Math.random() * taunts.length)], 1800);
        return;
      }
      var bst = e.target.closest('.cw-bst[data-bst]');
      if (bst && !bst.disabled && !busy && !ended) {
        var id = bst.dataset.bst;
        p = getProg(player);
        if (!(p.boosts[id] > 0)) { syncHud(); return; }
        if (id === 'syrup') {
          p.boosts.syrup--;
          saveProg(player, p);
          sfx('playCoffeeUnlock');
          if (def.isBoss) {
            bossFrozen += 2;
            popText('🍯 BOSS IESALDĒTS +2 GĀJ.!', '#9EF4FF');
          } else {
            moves += 3;
            popText('🍯 +3 GĀJIENI!', '#FFE878');
          }
          syncHud();
        } else if (id === 'moka') {
          p.boosts.moka--;
          saveProg(player, p);
          if(feverLeft)feverLeft+=3;
          else addFever(100);
          syncHud();
        } else {
          sfx('playClick');
          armedBoost = armedBoost === id ? null : id;
          syncHud();
        }
      }
    });

    /* ── Crisp 60 FPS On-Demand Canvas Renderer (Biome Board + 4 Mechanics + VFX) ── */
    function drawImgFit(im, x, y, w, h) {
      if (!im || !im.complete || !im.naturalWidth) return false;
      g2d.drawImage(im, x, y, w, h);
      return true;
    }
    function drawShadFit(src, x, y, w, h) {
      var st = getShadTile(src);
      if (st) {
        var px = w * (st.pad / st.w), py = h * (st.pad / st.h);
        g2d.drawImage(st.cv, x - px, y - py, w + px * 2, h + py * 2);
        return true;
      }
      return drawImgFit(getImg(src), x, y, w, h);
    }

    function bakeTray() {
      var layer = document.createElement('canvas');
      layer.width = cv.width; layer.height = cv.height;
      var ctx2 = layer.getContext('2d');
      ctx2.setTransform(g2d.getTransform());
      // 1. Soft biome-tinted checkerboard board background (warm cappuccino lift so brown Espresso mošķītis pops cleanly!)
      var boardPal = [
        ['#276176', '#18445f'],
        ['#655166', '#503c51'],
        ['rgba(36,92,130,.85)', 'rgba(24,68,102,.89)'],
        ['rgba(96,46,28,.86)', 'rgba(72,30,18,.90)'],
        ['rgba(86,48,30,.88)', 'rgba(64,32,18,.92)']
      ][b.id] || ['#683b2e', '#56302a'];

      // Sculpted outer 3D chocolate-gold bevel rim hugging the exact shaped silhouette!
      if (isShaped) {
        ctx2.save();
        ctx2.fillStyle = '#5C2C14';
        for (var sr0 = 0; sr0 < ROWS; sr0++) {
          for (var sc0 = 0; sc0 < COLS; sc0++) {
            if (grid[sr0][sc0].void) continue;
            ctx2.fillRect(sc0 * CELL - 4, sr0 * CELL - 4, CELL + 8, CELL + 8);
          }
        }
        ctx2.strokeStyle = '#F2C068';
        ctx2.lineWidth = 2.5;
        for (var sr1 = 0; sr1 < ROWS; sr1++) {
          for (var sc1 = 0; sc1 < COLS; sc1++) {
            if (grid[sr1][sc1].void) continue;
            var rx = sc1 * CELL, ry = sr1 * CELL;
            // Draw golden outer highlight ONLY along edges bordering void or canvas rim!
            if (sr1 === 0 || grid[sr1 - 1][sc1].void) { ctx2.beginPath(); ctx2.moveTo(rx - 4, ry - 4); ctx2.lineTo(rx + CELL + 4, ry - 4); ctx2.stroke(); }
            if (sr1 === ROWS - 1 || grid[sr1 + 1][sc1].void) { ctx2.beginPath(); ctx2.moveTo(rx - 4, ry + CELL + 4); ctx2.lineTo(rx + CELL + 4, ry + CELL + 4); ctx2.stroke(); }
            if (sc1 === 0 || grid[sr1][sc1 - 1].void) { ctx2.beginPath(); ctx2.moveTo(rx - 4, ry - 4); ctx2.lineTo(rx - 4, ry + CELL + 4); ctx2.stroke(); }
            if (sc1 === COLS - 1 || grid[sr1][sc1 + 1].void) { ctx2.beginPath(); ctx2.moveTo(rx + CELL + 4, ry - 4); ctx2.lineTo(rx + CELL + 4, ry + CELL + 4); ctx2.stroke(); }
          }
        }
        ctx2.restore();
      }

      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          if (grid[r][c].void) continue;
          var x = c * CELL, y = r * CELL;
          ctx2.fillStyle = ((r + c) % 2 === 0) ? boardPal[0] : boardPal[1];
          ctx2.fillRect(x, y, CELL, CELL);
          var glaze = ctx2.createLinearGradient(0, y, 0, y + CELL);
          glaze.addColorStop(0, 'rgba(255,215,164,.29)');
          glaze.addColorStop(.12, 'rgba(255,210,171,.11)');
          glaze.addColorStop(.83, 'rgba(35,10,9,.05)');
          glaze.addColorStop(1, 'rgba(27,8,7,.35)');
          ctx2.fillStyle = glaze;
          ctx2.beginPath();
          if (ctx2.roundRect) ctx2.roundRect(x+1, y+1, CELL-2, CELL-2, CELL*.15);
          else ctx2.rect(x+1, y+1, CELL-2, CELL-2);
          ctx2.fill();

          // Reverse Foam Gravity upward column tint + subtle clean upward chevron watermark (never clashes with tiles!)
          if (modeKey === 'foam' && reverseCols[c]) {
            ctx2.fillStyle = 'rgba(255, 250, 236, .14)';
            ctx2.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
            ctx2.save();
            ctx2.strokeStyle = 'rgba(255, 248, 224, .22)';
            ctx2.lineWidth = 2;
            ctx2.lineCap = 'round';
            ctx2.lineJoin = 'round';
            var ux = x + CELL * 0.5, uy = y + CELL * 0.5, ur = CELL * 0.16;
            ctx2.beginPath();
            ctx2.moveTo(ux - ur, uy + ur * 0.45);
            ctx2.lineTo(ux, uy - ur * 0.55);
            ctx2.lineTo(ux + ur, uy + ur * 0.45);
            ctx2.stroke();
            ctx2.restore();
          }

          // (Espresso River is rendered as one seamless flowing stream right after the checkerboard!)
        }
      }

      return layer;
    }
    function draw() {
      var cw = COLS * CELL, ch = ROWS * CELL;
      g2d.clearRect(-CPAD - 2, -CPAD - 2, cw + CPAD * 2 + 4, ch + CPAD * 2 + 4);

      if (!tray) tray = bakeTray();
      g2d.drawImage(tray, -CPAD, -CPAD, cw + 2 * CPAD, ch + 2 * CPAD);

      // 1b. Seamless Flowing Espresso River (creamy latte banks + rich espresso liquid + animated crema current!)
      if (modeKey === 'stream' && streamPath.length >= 4) {
        g2d.save();
        var nPts = streamPath.length;
        var rad = CELL * 0.42;
        function traceRiverPath() {
          g2d.beginPath();
          for (var i = 0; i < nPts; i++) {
            var p0 = streamPath[(i - 1 + nPts) % nPts];
            var p1 = streamPath[i];
            var p2 = streamPath[(i + 1) % nPts];
            var x0 = (p0.c + 0.5) * CELL, y0 = (p0.r + 0.5) * CELL;
            var x1 = (p1.c + 0.5) * CELL, y1 = (p1.r + 0.5) * CELL;
            var x2 = (p2.c + 0.5) * CELL, y2 = (p2.r + 0.5) * CELL;
            var mx0 = (x0 + x1) * 0.5, my0 = (y0 + y1) * 0.5;
            var mx1 = (x1 + x2) * 0.5, my1 = (y1 + y2) * 0.5;
            if (i === 0) g2d.moveTo(mx0, my0);
            if (p1.isTurn) g2d.arcTo(x1, y1, mx1, my1, rad);
            else g2d.lineTo(mx1, my1);
          }
          g2d.closePath();
        }
        g2d.lineJoin = 'round';
        g2d.lineCap = 'round';
        // Layer 1: Deep carved chocolate riverbed rim
        traceRiverPath();
        g2d.strokeStyle = '#3E1807';
        g2d.lineWidth = CELL * 0.94;
        g2d.stroke();
        // Layer 2: Creamy latte foam riverbanks
        traceRiverPath();
        g2d.strokeStyle = '#F2DCC0';
        g2d.lineWidth = CELL * 0.85;
        g2d.stroke();
        // Layer 3: Warm caramel crema edge
        traceRiverPath();
        g2d.strokeStyle = '#BE7636';
        g2d.lineWidth = CELL * 0.72;
        g2d.stroke();
        // Layer 4: Rich velvety espresso river body
        traceRiverPath();
        g2d.strokeStyle = '#582810';
        g2d.lineWidth = CELL * 0.58;
        g2d.stroke();
        // Layer 5: Animated drifting golden crema waves & liquid highlights!
        traceRiverPath();
        g2d.strokeStyle = 'rgba(232, 176, 102, 0.52)';
        g2d.lineWidth = CELL * 0.34;
        g2d.setLineDash([CELL * 0.45, CELL * 0.55]);
        g2d.lineDashOffset = -animT * CELL * 0.62;
        g2d.stroke();

        traceRiverPath();
        g2d.strokeStyle = 'rgba(255, 242, 212, 0.46)';
        g2d.lineWidth = Math.max(2, CELL * 0.09);
        g2d.setLineDash([CELL * 0.24, CELL * 0.76]);
        g2d.lineDashOffset = -animT * CELL * 0.62 - CELL * 0.14;
        g2d.stroke();
        g2d.setLineDash([]);
        g2d.restore();
      }

      // 2. Two-Island Curved Glowing Portal Stream Bridge + Animated Spinning Portals!
      if (modeKey === 'portal' && portalA && portalB) {
        var ax0 = (portalA.c + 0.5) * CELL, ay0 = (portalA.r + 0.5) * CELL;
        var bx0 = (portalB.c + 0.5) * CELL, by0 = (portalB.r + 0.5) * CELL;
        var cpx = (ax0 + bx0) * 0.5, cpy1 = ay0 - CELL * 0.6, cpy2 = by0 + CELL * 0.6;
        g2d.save();
        var grad = g2d.createLinearGradient(ax0, ay0, bx0, by0);
        grad.addColorStop(0, 'rgba(255, 178, 66, .58)');
        grad.addColorStop(0.5, 'rgba(156, 240, 255, .52)');
        grad.addColorStop(1, 'rgba(92, 224, 248, .58)');
        g2d.strokeStyle = grad;
        g2d.lineWidth = CELL * 0.28;
        g2d.lineCap = 'round';
        g2d.beginPath();
        g2d.moveTo(ax0, ay0);
        g2d.bezierCurveTo(cpx + CELL * 0.5, cpy1, cpx - CELL * 0.5, cpy2, bx0, by0);
        g2d.stroke();
        // Dashed animated energy stream flowing along the bridge!
        g2d.strokeStyle = 'rgba(255, 252, 230, .75)';
        g2d.lineWidth = 2.2;
        g2d.setLineDash([8, 10]);
        g2d.lineDashOffset = -animT * 38;
        g2d.stroke();
        g2d.restore();

        [portalA, portalB].forEach(function (pp, idx) {
          g2d.save();
          g2d.translate((pp.c + 0.5) * CELL, (pp.r + 0.5) * CELL);
          g2d.rotate((idx === 0 ? 1 : -1) * animT * 0.85);
          drawImgFit(getImg(ASSET + (idx === 0 ? 'portal-a.webp?v=3' : 'portal-b.webp?v=3')), -CELL * 0.49, -CELL * 0.49, CELL * 0.98, CELL * 0.98);
          g2d.restore();
        });
      }

      // 3. Tiles, Props & Obstacles (with Hover scale, Smooth Swap glide, Landing Squash & Hint Pulse!)
      for (var r2 = 0; r2 < ROWS; r2++) {
        for (var c2 = 0; c2 < COLS; c2++) {
          var cell = grid[r2][c2];
          if (cell.void) continue;
          var sxOff = 0, syOff = 0;
          if (swapAnim) {
            var sp = Math.min(1, swapAnim.t / swapAnim.dur);
            var ease = swapAnim.revert ? Math.sin(sp * Math.PI) * 0.58 : (1 - Math.pow(1 - sp, 3));
            if (r2 === swapAnim.r1 && c2 === swapAnim.c1) {
              sxOff = (swapAnim.c2 - swapAnim.c1) * CELL * ease;
              syOff = (swapAnim.r2 - swapAnim.r1) * CELL * ease;
            } else if (r2 === swapAnim.r2 && c2 === swapAnim.c2) {
              sxOff = (swapAnim.c1 - swapAnim.c2) * CELL * ease;
              syOff = (swapAnim.r1 - swapAnim.r2) * CELL * ease;
            }
          }
          var cx = c2 * CELL + (cell.xOff || 0) + sxOff;
          var cy = r2 * CELL + (cell.yOff || 0) + syOff;
          var isHover = !busy && hover && hover.r === r2 && hover.c === c2 && !cell.prop && !cell.obs && cell.type >= 0;
          var isHint = !busy && hintPair && ((hintPair[0].r === r2 && hintPair[0].c === c2) || (hintPair[1].r === r2 && hintPair[1].c === c2));
          var pad = Math.max(2, Math.floor(CELL * 0.08));
          var sz = CELL - pad * 2;

          // Tactile Hover highlight (just like Konfektes!)
          if (isHover) {
            g2d.fillStyle = 'rgba(255, 240, 152, .24)';
            g2d.fillRect(c2 * CELL + 1, r2 * CELL + 1, CELL - 2, CELL - 2);
            g2d.strokeStyle = 'rgba(255, 232, 128, .85)';
            g2d.lineWidth = 2;
            g2d.strokeRect(c2 * CELL + 2, r2 * CELL + 2, CELL - 4, CELL - 4);
          }

          // Pure Micro-Motion Hint (NO glow / NO colored box — just a clean gentle hop & nudge!)
          var hintHop = 0, hintNx = 0, hintNy = 0, hintJumping = false;
          if (isHint) {
            var hc = animT % 1.4;
            if (hc < 0.52) {
              var hp = Math.sin((hc / 0.52) * Math.PI * 2);
              hintHop = Math.abs(hp);
              hintJumping = hintHop > 0.25;
              var other = (hintPair[0].r === r2 && hintPair[0].c === c2) ? hintPair[1] : hintPair[0];
              hintNx = (other.c - c2) * hintHop * CELL * 0.065;
              hintNy = (other.r - r2) * hintHop * CELL * 0.065 - hintHop * CELL * 0.13;
            }
          }

          // Selection ring
          if (sel && sel.r === r2 && sel.c === c2) {
            g2d.fillStyle = 'rgba(255, 224, 96, .34)';
            g2d.fillRect(c2 * CELL + 1, r2 * CELL + 1, CELL - 2, CELL - 2);
            g2d.strokeStyle = '#FFE45C';
            g2d.lineWidth = 2.5;
            g2d.strokeRect(c2 * CELL + 2, r2 * CELL + 2, CELL - 4, CELL - 4);
          }

          // Static Props: Mini Espresso Machine (pulses golden when READY to click!) / Brass Steam Valve
          if (cell.prop === 'machine') {
            var isReadyM = cell.charge >= 1;
            var mImg = getImg(ASSET + (isReadyM ? 'machine-on.webp?v=2' : 'machine-off.webp?v=2'));
            var mPulse = isReadyM ? (1 + Math.sin(animT * 6) * 0.055) : 1;
            if (cell.bounce > 0) mPulse += Math.sin(cell.bounce * Math.PI) * 0.1;
            g2d.save();
            g2d.translate(cx + CELL * 0.5, cy + CELL * 0.5);
            g2d.scale(mPulse, mPulse);
            if (isReadyM) {
              g2d.fillStyle = 'rgba(255, 224, 96, .26)';
              g2d.beginPath(); g2d.arc(0, 0, CELL * 0.48, 0, Math.PI * 2); g2d.fill();
            }
            drawImgFit(mImg, -CELL * 0.48, -CELL * 0.48, CELL * 0.96, CELL * 0.96);
            g2d.restore();
            // Clear status pill dot (bright gold READY vs dim empty)
            g2d.beginPath();
            g2d.arc(cx + CELL * 0.5, cy + CELL - 5, isReadyM ? 3.8 : 3, 0, Math.PI * 2);
            g2d.fillStyle = isReadyM ? '#FFE44A' : 'rgba(255,255,255,.28)';
            g2d.fill();
            if (isReadyM) { g2d.strokeStyle = '#6A2E04'; g2d.lineWidth = 1.2; g2d.stroke(); }
            continue;
          }
          if (cell.prop === 'valve') {
            drawImgFit(getImg(ASSET + 'valve-brass.webp?v=2'), cx + 1, cy + 1, CELL - 2, CELL - 2);
            continue;
          }

          if (cell.obs === 'dirt') {
            drawImgFit(getImg(ASSET + 'obs-dirt.webp?v=2'), cx + 1, cy + 1, CELL - 2, CELL - 2);
            if (cell.goldHidden && cell.obsHp === 1) {
              g2d.save();
              g2d.globalAlpha = 0.88;
              drawImgFit(getImg(ASSET + 'ico-goldbean.webp?v=1'), cx + CELL * 0.22, cy + CELL * 0.22, CELL * 0.56, CELL * 0.56);
              g2d.restore();
            }
            continue;
          }
          if (cell.obs === 'mocha') {
            drawImgFit(getImg(ASSET + 'obs-lava.webp?v=2'), cx + 2, cy + 2, CELL - 4, CELL - 4);
            continue;
          }
          if (cell.obs === 'jelly') {
            drawShadFit(ASSET + 'bc-obs-jelly.webp?v=1', cx + 1, cy + 1, CELL - 2, CELL - 2);
            continue;
          }
          if (cell.obs === 'ice' && (cell.obsHp || 0) >= 2) {
            drawShadFit(ASSET + 'bc-obs-icelock.webp?v=1', cx + 1, cy + 1, CELL - 2, CELL - 2);
            continue;
          }
          if (cell.obs === 'foam') {
            // Solid fluffy milk-foam blocker (cleared by adjacent Match-3 — NO hidden tile peeking behind it!)
            g2d.save();
            var fx = cx + CELL * 0.5, fy = cy + CELL * 0.54, fr = CELL * 0.24;
            g2d.fillStyle = 'rgba(28, 12, 4, .34)';
            g2d.beginPath(); g2d.ellipse(fx, fy + fr * 0.95, fr * 1.45, fr * 0.42, 0, 0, Math.PI * 2); g2d.fill();
            g2d.fillStyle = '#FFF7EA';
            g2d.strokeStyle = '#C8A47C';
            g2d.lineWidth = 1.8;
            g2d.beginPath();
            g2d.arc(fx - fr * 0.72, fy + fr * 0.22, fr * 0.85, 0, Math.PI * 2);
            g2d.arc(fx + fr * 0.72, fy + fr * 0.22, fr * 0.85, 0, Math.PI * 2);
            g2d.arc(fx, fy - fr * 0.36, fr * 1.0, 0, Math.PI * 2);
            g2d.fill(); g2d.stroke();
            g2d.fillStyle = '#FFFDF8';
            g2d.beginPath(); g2d.arc(fx - fr * 0.22, fy - fr * 0.52, fr * 0.48, 0, Math.PI * 2); g2d.fill();
            g2d.restore();
            continue;
          }

          // Regular or Special Match-3 Tile (Pre-Baked Crisp Drop-Shadow + Hover scale + Hint micro-hop + Squash landing!)
          if (cell.type >= 0) {
            var scX = 1, scY = 1;
            if (cell.bounce > 0) {
              var bs = Math.sin(cell.bounce * Math.PI) * 0.14;
              scX = 1 + bs; scY = 1 - bs;
            }
            if (isHover) { scX *= 1.09; scY *= 1.09; }
            else if (hintHop > 0) { scX *= (1 - hintHop * 0.05); scY *= (1 + hintHop * 0.08); }

            g2d.save();
            g2d.translate(cx + CELL * 0.5 + hintNx, cy + CELL * 0.5 + hintNy);
            g2d.scale(scX, scY);
            var isStrH = cell.special === 'stripeH', isStrV = cell.special === 'stripeV';
            var tileDef = TILES[cell.type];
            var isMoskTile = !!(tileDef && tileDef.moskRow != null);
            var isSwapMe = !!(swapAnim && ((swapAnim.r1 === r2 && swapAnim.c1 === c2) || (swapAnim.r2 === r2 && swapAnim.c2 === c2)));
            var isSelMe = !!(sel && sel.r === r2 && sel.c === c2);
            var mCol = feverLeft > 0 ? 2 : ((isSelMe || isHover || isSwapMe || hintJumping || cell.bounce > 0.05 || Math.abs(cell.yOff) > 2 || Math.abs(cell.xOff) > 2) ? 1 : 0);
            var jx = (isMoskTile && feverLeft > 0) ? Math.sin(animT * 38 + r2 * 3.1 + c2 * 1.7) * 1.5 : 0;
            var jy = (isMoskTile && feverLeft > 0) ? Math.cos(animT * 42 + c2 * 2.3 + r2) * 1.2 : 0;

            if (cell.special === 'rainbow') {
              drawShadFit(ASSET + 'tile-rainbow.webp?v=2', -sz * 0.54, -sz * 0.54, sz * 1.08, sz * 1.08);
            } else if (isStrH || isStrV) {
              // Native Candy-Crush glazed stripes baked directly onto the tile's own silhouette (0 floating rings, 0 runtime lag!)
              var stTile = getStripedTile(cell.type, cell.special, mCol);
              if (stTile) {
                var spx = sz * (stTile.pad / stTile.w), spy = sz * (stTile.pad / stTile.h);
                var smul = isMoskTile ? 1.08 : 1.02;
                var dsz = sz * smul;
                g2d.drawImage(stTile.cv, -dsz * 0.5 - spx + jx, -dsz * 0.5 - spy + jy, dsz + spx * 2, dsz + spy * 2);
              } else if (tileDef && tileDef.src) {
                drawShadFit(tileDef.src, -sz * 0.5, -sz * 0.5, sz, sz);
              }
            } else if (isMoskTile) {
              var mShad = getMoskShad();
              if (mShad) {
                var md = sz * 1.08 * (MOSK_SLOT / 160);
                g2d.drawImage(mShad, mCol * MOSK_SLOT, tileDef.moskRow * MOSK_SLOT, MOSK_SLOT, MOSK_SLOT, -md * 0.5 + jx, -md * 0.5 + sz * 0.025 + jy, md, md);
              }
            } else if (tileDef && tileDef.src) {
              if (!drawShadFit(tileDef.src, -sz * 0.5, -sz * 0.5, sz, sz)) {
                g2d.fillStyle = tileDef.col;
                g2d.beginPath();
                g2d.arc(0, 0, sz * 0.42, 0, Math.PI * 2);
                g2d.fill();
              }
            }
            if (cell.foamFloat) {
              g2d.globalAlpha = 0.90;
              drawImgFit(getImg(ASSET + 'tile-foambub.webp?v=3'), -CELL * 0.48, -CELL * 0.48, CELL * 0.96, CELL * 0.96);
            }
            g2d.restore();
          }

          // Transparent Overlays over visible matchable tiles: Ice Lock (2hp) / Cracked Ice (1hp) / Caramel Web / Sugar Cage
          if (cell.obs === 'ice') {
            if (cell.obsHp >= 2) {
              drawImgFit(getImg(ASSET + 'bc-obs-icelock.webp?v=1'), cx + 1, cy + 1, CELL - 2, CELL - 2);
            } else {
              g2d.save();
              g2d.globalAlpha = 0.52;
              drawImgFit(getImg(ASSET + 'obs-ice-v2.webp?v=2'), cx + 1, cy + 1, CELL - 2, CELL - 2);
              g2d.restore();
            }
          } else if (cell.obs === 'caramel') {
            drawImgFit(getImg(ASSET + 'obs-caramel.webp?v=2'), cx + 1, cy + 1, CELL - 2, CELL - 2);
          } else if (cell.obs === 'cage') {
            drawImgFit(getImg(ASSET + 'obs-cage.webp?v=2'), cx + 1, cy + 1, CELL - 2, CELL - 2);
          }
        }
      }

      // 3b. Subtle glowing crema flow chevrons along the river current (every 2nd step so river stays clean!)
      if (modeKey === 'stream' && streamPath.length) {
        g2d.save();
        for (var si2 = 0; si2 < streamPath.length; si2++) {
          var sp2 = streamPath[si2];
          var ax = (sp2.c + 0.5 + sp2.dc * 0.48) * CELL;
          var ay = (sp2.r + 0.5 + sp2.dr * 0.48) * CELL;
          g2d.save();
          g2d.translate(ax, ay);
          g2d.rotate(sp2.angle);
          g2d.fillStyle = 'rgba(255, 238, 178, .92)';
          g2d.strokeStyle = 'rgba(72, 26, 6, .88)';
          g2d.lineWidth = 1.5;
          var ar2 = Math.max(4, CELL * 0.115);
          g2d.beginPath();
          g2d.moveTo(ar2, 0);
          g2d.lineTo(-ar2 * 0.68, -ar2 * 0.72);
          g2d.lineTo(-ar2 * 0.22, 0);
          g2d.lineTo(-ar2 * 0.68, ar2 * 0.72);
          g2d.closePath();
          g2d.fill();
          g2d.stroke();
          g2d.restore();
        }
        g2d.restore();
      }

      // 3c. Tactical Boss Golden Target Reticle (smooth rotating golden crosshair over 1 tile!)
      if (def.isBoss && goldTarget && !ended) {
        var gtCell = grid[goldTarget.r] && grid[goldTarget.r][goldTarget.c];
        if (gtCell && !gtCell.void && !gtCell.obs) {
          var gtx = (goldTarget.c + 0.5) * CELL;
          var gty = (goldTarget.r + 0.5) * CELL;
          var gPulse = 1 + Math.sin(animT * 4.4) * 0.06;
          var gSz = CELL * 1.14 * gPulse;
          g2d.save();
          g2d.translate(gtx, gty);
          g2d.fillStyle = 'rgba(255, 224, 72, 0.16)';
          g2d.beginPath();
          g2d.arc(0, 0, CELL * 0.46, 0, Math.PI * 2);
          g2d.fill();
          g2d.rotate(animT * 1.05);
          drawImgFit(getImg(ASSET + 'bc-vfx-target.webp?v=1'), -gSz * 0.5, -gSz * 0.5, gSz, gSz);
          g2d.restore();
        }
      }

      // 4. Special VFX Waves (Steam Jet, Cross Valve Blast, Striped Espresso Lasers!)
      for (var wi = 0; wi < fxWaves.length; wi++) {
        var fw = fxWaves[wi];
        var prog = fw.t / fw.dur;
        var alpha = Math.max(0, 1 - prog);
        g2d.save();
        g2d.globalAlpha = alpha;
        if (fw.kind === 'jet' || fw.kind === 'lineH') {
          var jy = fw.r * CELL;
          g2d.fillStyle = 'rgba(255, 246, 214, .75)';
          g2d.fillRect(0, jy + CELL * 0.18, cw, CELL * 0.64);
          drawImgFit(getImg(ASSET + 'vfx-steamjet.webp?v=2'), (fw.extra >= 0 ? prog * cw * 0.6 : cw - prog * cw), jy, CELL * 2.4, CELL);
        } else if (fw.kind === 'lineV') {
          var jx = fw.c * CELL;
          g2d.fillStyle = 'rgba(255, 240, 180, .75)';
          g2d.fillRect(jx + CELL * 0.18, 0, CELL * 0.64, ch);
        } else if (fw.kind === 'cross') {
          var s = CELL * (1.8 + prog * 2.2);
          drawImgFit(getImg(ASSET + 'vfx-crossblast.webp?v=2'), (fw.c + 0.5) * CELL - s / 2, (fw.r + 0.5) * CELL - s / 2, s, s);
        }
        g2d.restore();
      }

      // 5. Pop Rings, Boss Attack Projectiles, Particles & Flying Coffee Beans
      for (var ri = 0; ri < popRings.length; ri++) {
        var pr = popRings[ri];
        var pu = pr.t / pr.dur;
        g2d.save();
        g2d.globalAlpha = Math.max(0, 1 - pu);
        g2d.strokeStyle = pr.col;
        g2d.lineWidth = Math.max(1, 3.5 * (1 - pu));
        g2d.beginPath();
        g2d.arc(pr.x, pr.y, pr.r + (pr.maxR - pr.r) * pu, 0, Math.PI * 2);
        g2d.stroke();
        g2d.restore();
      }
      for (var bi2 = 0; bi2 < bossShots.length; bi2++) {
        var bs2 = bossShots[bi2];
        var bu = bs2.t / bs2.dur;
        var bx = bs2.x0 + (bs2.x1 - bs2.x0) * bu;
        var by = bs2.y0 + (bs2.y1 - bs2.y0) * bu - Math.sin(bu * Math.PI) * 24;
        g2d.save();
        g2d.globalAlpha = 0.34;
        g2d.fillStyle = bs2.col;
        g2d.beginPath();
        g2d.arc(bx, by, CELL * 0.32, 0, Math.PI * 2);
        g2d.fill();
        g2d.globalAlpha = 1;
        g2d.beginPath();
        g2d.arc(bx, by, CELL * 0.22, 0, Math.PI * 2);
        g2d.fill();
        g2d.restore();
      }
      for (var pai = 0; pai < portalArcs.length; pai++) {
        var pa = portalArcs[pai];
        var pu2 = pa.t / pa.dur;
        var px2 = pa.x0 + (pa.x1 - pa.x0) * pu2;
        var py2 = pa.y0 + (pa.y1 - pa.y0) * pu2 - Math.sin(pu2 * Math.PI) * CELL * 0.85;
        var psz = CELL * (0.72 + Math.sin(pu2 * Math.PI) * 0.24);
        if (TILES[pa.type]) {
          g2d.save();
          g2d.translate(px2, py2);
          g2d.rotate(pu2 * Math.PI * 2);
          var paMosk = TILES[pa.type].moskRow;
          var mArc = paMosk != null ? getImg(ASSET + 'cw-moskisi-sheet.webp?v=1') : null;
          if (mArc && mArc.complete && mArc.naturalWidth) {
            g2d.drawImage(mArc, 160, paMosk * 160, 160, 160, -psz * 0.55, -psz * 0.55, psz * 1.1, psz * 1.1);
          } else if (TILES[pa.type].src) {
            drawImgFit(getImg(TILES[pa.type].src), -psz / 2, -psz / 2, psz, psz);
          }
          g2d.restore();
        }
      }
      for (var i = 0; i < particles.length; i++) {
        var pt = particles[i];
        g2d.save();
        g2d.globalAlpha = Math.max(0, pt.life);
        g2d.fillStyle = pt.col;
        g2d.beginPath();
        if (i % 4 === 0) {
          var gleam = pt.r * (1 + pt.life);
          g2d.fillStyle = '#fff3b1';
          g2d.moveTo(pt.x, pt.y - gleam);
          g2d.quadraticCurveTo(pt.x, pt.y, pt.x + gleam, pt.y);
          g2d.quadraticCurveTo(pt.x, pt.y, pt.x, pt.y + gleam);
          g2d.quadraticCurveTo(pt.x, pt.y, pt.x - gleam, pt.y);
          g2d.quadraticCurveTo(pt.x, pt.y, pt.x, pt.y - gleam);
        } else g2d.arc(pt.x, pt.y, pt.r * pt.life, 0, Math.PI * 2);
        g2d.fill();
        g2d.restore();
      }
      var fbImg = getImg(ASSET + 'vfx-flybean.webp?v=1');
      for (var j = 0; j < flyBeans.length; j++) {
        var fb = flyBeans[j];
        var u = fb.t;
        var fx = fb.x0 + (fb.x1 - fb.x0) * u;
        var fy = fb.y0 + (fb.y1 - fb.y0) * u - Math.sin(u * Math.PI) * 32;
        var fsz = CELL * (0.72 + Math.sin(u * Math.PI) * 0.25);
        g2d.save();
        g2d.translate(fx, fy);
        g2d.rotate(u * Math.PI * 2.4);
        drawImgFit(fbImg, -fsz / 2, -fsz / 2, fsz, fsz);
        g2d.restore();
      }
    }

    function step(ts) {
      if (!shell.isConnected) { rafId = 0; return; }
      if (!lastTs) lastTs = ts;
      var dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      animT += dt;
      var active = false;

      if (swapAnim) {
        swapAnim.t += dt;
        active = true;
        if (swapAnim.t >= swapAnim.dur) {
          var cb = swapAnim.onDone;
          swapAnim = null;
          if (cb) cb();
        }
      }
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var cell = grid[r][c];
          if (cell.yOff !== 0) {
            var sp = CELL * 15 * dt;
            if (cell.yOff < 0) cell.yOff = Math.min(0, cell.yOff + sp);
            else cell.yOff = Math.max(0, cell.yOff - sp);
            if (cell.yOff === 0) cell.bounce = 1;
            else active = true;
          }
          if (cell.xOff !== 0) {
            var spx = CELL * 14 * dt;
            if (cell.xOff < 0) cell.xOff = Math.min(0, cell.xOff + spx);
            else cell.xOff = Math.max(0, cell.xOff - spx);
            if (cell.xOff !== 0) active = true;
          }
          if (cell.bounce > 0) {
            cell.bounce = Math.max(0, cell.bounce - dt * 5.2);
            if (cell.bounce > 0) active = true;
          }
        }
      }
      for (var ri2 = popRings.length - 1; ri2 >= 0; ri2--) {
        popRings[ri2].t += dt;
        if (popRings[ri2].t >= popRings[ri2].dur) popRings.splice(ri2, 1); else active = true;
      }
      for (var bi3 = bossShots.length - 1; bi3 >= 0; bi3--) {
        bossShots[bi3].t += dt;
        if (bossShots[bi3].t >= bossShots[bi3].dur) bossShots.splice(bi3, 1); else active = true;
      }
      for (var pai2 = portalArcs.length - 1; pai2 >= 0; pai2--) {
        portalArcs[pai2].t += dt;
        if (portalArcs[pai2].t >= portalArcs[pai2].dur) portalArcs.splice(pai2, 1); else active = true;
      }
      for (var i = particles.length - 1; i >= 0; i--) {
        var pt = particles[i];
        pt.x += pt.vx * dt * 60; pt.y += pt.vy * dt * 60; pt.vy += 8.4 * dt; pt.life -= dt / pt.max;
        if (pt.life <= 0) particles.splice(i, 1); else active = true;
      }
      for (var j = flyBeans.length - 1; j >= 0; j--) {
        flyBeans[j].t += dt * 2.4;
        if (flyBeans[j].t >= 1) flyBeans.splice(j, 1); else active = true;
      }
      for (var w = fxWaves.length - 1; w >= 0; w--) {
        fxWaves[w].t += dt;
        if (fxWaves[w].t >= fxWaves[w].dur) fxWaves.splice(w, 1); else active = true;
      }
      ambientOnly = !active;
      if (!ended && !reduced && (hintPair || modeKey === 'portal' || modeKey === 'stream' || goldTarget || feverLeft > 0)) active = true;
      draw();
      if (active && ambientOnly && !busy) {
        rafId = 0;
        boardWait = setTimeout(function () { boardWait = 0; rafId = requestAnimationFrame(step); }, 53);
      } else if (active) rafId = requestAnimationFrame(step);
      else { rafId = 0; lastTs = 0; }
    }
    function startAnim() {
      clearTimeout(boardWait); boardWait = 0;
      ambientOnly = false;
      if (!rafId && shell.isConnected) rafId = requestAnimationFrame(step);
    }

    /* ── Lightweight Ambient Biome Atmosphere (Steam / Foam / Snow / Embers / Caramel Sparkles) ── */
    var ambCv = $('amb');
    var ambCtx = ambCv ? ambCv.getContext('2d') : null;
    var ambPts = [];
    for (var ap = 0; ap < 18; ap++) {
      ambPts.push({
        x: Math.random(), y: Math.random(),
        r: 2 + Math.random() * 4.5,
        vx: (Math.random() - 0.5) * 0.015,
        vy: b.id === 2 ? (0.025 + Math.random() * 0.03) : -(0.018 + Math.random() * 0.028),
        a: 0.25 + Math.random() * 0.45,
        ph: Math.random() * Math.PI * 2
      });
    }
    function tickAmbient(ts) {
      if (!ambCv || !ambCtx || !shell.isConnected || ended || reduced) return;
      ambWait = setTimeout(function () { ambRaf = requestAnimationFrame(tickAmbient); }, 62);
      if (document.hidden) return;
      var rw = ambCv.width, rh = ambCv.height;
      ambCtx.clearRect(0, 0, rw, rh);
      var col = b.id === 2 ? '#E8FAFF' : b.id === 3 ? '#FF9A38' : b.id === 4 ? '#FFD866' : b.id === 1 ? '#FFFDF8' : '#FFE8B6';
      ambCtx.fillStyle = col;
      for (var k = 0; k < ambPts.length; k++) {
        var q = ambPts[k];
        q.x += q.vx * 0.034 + Math.sin(ts * 0.001 + q.ph) * 0.0004;
        q.y += q.vy * 0.034;
        if (q.y < -0.05) { q.y = 1.05; q.x = Math.random(); }
        if (q.y > 1.05) { q.y = -0.05; q.x = Math.random(); }
        if (q.x < -0.05) q.x = 1.05;
        if (q.x > 1.05) q.x = -0.05;
        ambCtx.globalAlpha = q.a * (0.65 + 0.35 * Math.sin(ts * 0.0025 + q.ph));
        ambCtx.beginPath();
        ambCtx.arc(q.x * rw, q.y * rh, q.r, 0, Math.PI * 2);
        ambCtx.fill();
      }
      ambCtx.globalAlpha = 1;
    }

    initGrid();
    if (def.isBoss) spawnGoldTarget(true);
    fitCanvas();
    syncHud();
    resetIdleHint();
    if (modeKey === 'portal' || modeKey === 'stream' || (def.isBoss && goldTarget)) startAnim();
    if(!reduced)ambRaf = requestAnimationFrame(tickAmbient);
    repaintAfterLoad = startAnim;

    var ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fitCanvas) : null;
    if (ro) ro.observe(shell);

    /* ── Rim-Peeking Background Mošķīši (Col 3 bg_peek every 5–12s around board frame!) ── */
    var rimTimers = [];
    var rimEls = Array.prototype.slice.call(shell.querySelectorAll('.cw-rim-peek'));
    function scheduleRimPeek(el, initDelay) {
      if (!el) return;
      var d = initDelay != null ? initDelay : (5000 + Math.floor(Math.random() * 7000));
      rimTimers.push(setTimeout(function () {
        if (!shell.isConnected || ended) return;
        el.classList.remove('is-hid');
        rimTimers.push(setTimeout(function () {
          if (!shell.isConnected) return;
          el.classList.add('is-hid');
          scheduleRimPeek(el);
        }, 2600 + Math.floor(Math.random() * 800)));
      }, d));
    }
    rimEls.forEach(function (el, idx) {
      scheduleRimPeek(el, 2200 + idx * 2400 + Math.floor(Math.random() * 1600));
      el.addEventListener('click', function () {
        el.classList.remove('is-hid');
        el.classList.remove('is-pop');
        void el.offsetWidth;
        el.classList.add('is-pop');
        sfx('playMatch', 4);
      });
    });

    /* ── Living Boss Idle Taunts + Entrance Flex (so Bosses always feel alive & expressive!) ── */
    var bossIdleTimer = 0;
    function scheduleBossIdle() {
      if (!def.isBoss || ended) return;
      clearTimeout(bossIdleTimer);
      bossIdleTimer = setTimeout(function () {
        if (!shell.isConnected || ended) return;
        var sp = $('bspr');
        if (!busy && sp && !sp.dataset.pose) {
          setBossPose(bossAttackCd <= 1 ? 'windup' : 'taunt', 900);
        }
        scheduleBossIdle();
      }, 5200 + Math.floor(Math.random() * 3400));
    }
    if (def.isBoss) {
      setTimeout(function () {
        if (!shell.isConnected || ended) return;
        setBossPose('taunt', 900);
        setBossQuip(b.attackQuip, 2000);
      }, 420);
      scheduleBossIdle();
    }

    function cleanup() {
      ended = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (repaintAfterLoad === startAnim) repaintAfterLoad = null;
      clearTimeout(ambWait); clearTimeout(boardWait);
      if (ambRaf) cancelAnimationFrame(ambRaf);
      if (ro) ro.disconnect();
      clearTimeout(poseTimer); clearTimeout(mascTimer); clearTimeout(quipTimer); clearTimeout(hintTimer); clearTimeout(bossIdleTimer); clearTimeout(flashTimer);
      rimTimers.forEach(clearTimeout); rimTimers.length = 0;
      window.removeEventListener('pointerup', onUp);
      shell.remove();
    }
    shell._cleanup = cleanup;
  }

  function closeAll(host) {
    if (!host) return;
    host.querySelectorAll('[data-cw]').forEach(function (el) {
      if (el._cleanup) el._cleanup(); else el.remove();
    });
  }

  window.MinkaCoffeeWorld = {
    openSelector: openSelector,
    openMap: openMap,
    startBattle: startBattle,
    closeAll: closeAll,
    gate: computeGate,
    refreshGate: refreshGate,
    getProg: getProg,
    mergeRemoteProg: mergeRemoteProg,
    refreshRecords: refreshRecords,
    getLeaderboard: getLeaderboard
  };
})();
