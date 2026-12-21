// ------------------------------------------------------------
//  SUN/MOON widget (removed from UI)
//  Stub kept in case legacy code calls updateSunMoon()
// ------------------------------------------------------------
const LAT = 56.9496, LON = 24.1052;
function updateSunMoon(){}
// no interval needed (UI removed)

// ------------------------------------------------------------
//  SEARCH — smart, with history & quick suggestions
// ------------------------------------------------------------
const input = document.getElementById('minkaBarInput');
const resultsArea = document.getElementById('minkaResults');
const clearBtn = document.getElementById('searchClearBtn');
const GRAFIKS_LOADER_MIN_MS = document.documentElement.classList.contains('mk-mobile-shell') ? 450 : 2600;
const G_DAY_PERF_ENABLED = location.search.includes('dayperf=1');
const G_HAS_NATIVE_TEXT_FIT = !!(window.CSS && CSS.supports('text-fit', 'shrink'));
window.__minkaGrafiksLoaderStartedAt = window.__minkaGrafiksLoaderStartedAt || Date.now();
window.hospitalDatabase = Array.isArray(window.hospitalDatabase) ? window.hospitalDatabase : [];
var hospitalDatabase = window.hospitalDatabase;

(function initMinkaHeaderScenicBackground() {
  // The coast scene is gone (2026-09-22): its 3:1 frames could not survive a
  // 12:1 header box. What is left is Riga and the collection.
  const SCENES = ['riga', 'mix'];
  // The collection is the default; the appearance panel's normalize() agrees.
  let scene = 'mix';
  try {
    const saved = JSON.parse(localStorage.getItem('mk_header_appearance_v1') || '{}');
    if (SCENES.includes(saved.background)) scene = saved.background;
  } catch (_) {}
  const periods = ['morning', 'day', 'sunset', 'night'];
  // Riga is the real St Peter's tower panorama (re-encoded 2026-09-20).
  const sceneSrc = (scene, period) => 'data/header-backgrounds/header-' + scene + '-' + period + '-20260920.webp';
  // The collection ("mix"): single pictures, each tagged with the parts of
  // the day it suits — bright ones for the morning and day, warm and darker
  // ones towards the evening, near-black ones at night. In mix mode the
  // header draws one at random from the current period's set, and rotates every
  // MIX_ROTATE_MS, never repeating the picture just shown.
  const MIX_ROTATE_MS = 25 * 60 * 1000;
  // `position` is the picture's focal point (object-position), not a layout
  // tweak: the header's aspect ratio differs on every monitor and DPI scale,
  // so object-fit: cover crops a different slice everywhere. With the focal
  // point set to the subject, the same relative point of the picture is
  // pinned to the same relative point of the header, and the subject stays in
  // view whichever side gets cropped.
  const MIX_POOL = [
    // Engraved classical panoramas, made at the header's own size (1894x170 on a Full HD screen), so they fit
    // without stretch; on a narrower window the sides crop around the subject.
    { id: 'classical-garden', periods: ['morning', 'day'], position: '50% 50%' },
    { id: 'stone-bridge', periods: ['day'], position: '50% 50%' },
    { id: 'golden-temple', periods: ['morning', 'day'], position: '75% 50%' },
    { id: 'underground-sanctuary', periods: ['night'], position: '53% 50%' },
    { id: 'roman-night', periods: ['night'], position: '26% 50%' },
    { id: 'snowy-temple', periods: ['morning', 'day'], position: '60% 50%' },
    { id: 'colosseum', periods: ['sunset', 'night'], position: '58% 50%' },
    { id: 'pantheon', periods: ['day'], position: '67% 50%' },
    { id: 'lakeside-temple', periods: ['morning', 'sunset'], position: '40% 50%' },
    { id: 'triumphal-arch', periods: ['morning', 'day'], position: '69% 50%' },
    { id: 'marble-hall', periods: ['morning', 'day'], position: '50% 50%' },
    { id: 'pyramid-sunset', periods: ['sunset'], position: '26% 50%' },
    { id: 'pink-atrium', periods: ['day', 'sunset'], position: '50% 50%' },
    { id: 'volcano', periods: ['sunset', 'night'], position: '75% 50%' },
    { id: 'ancient-aqueduct', periods: ['day', 'sunset'], position: '60% 50%' },
    { id: 'island-temple', periods: ['sunset'], position: '41% 50%' }
  ].map(item => ({ ...item, src: 'data/header-backgrounds/pool/' + item.id + '.webp' }));
  const MIX_LAST_KEY = 'mk_header_mix_last_v1';
  let mixCurrent = null;      // { src, position, period }
  let mixUpcoming = null;     // the next draw, decided early so it can be preloaded
  let mixTimer = 0;
  function mixCandidates(period) {
    return MIX_POOL.filter(item => item.periods.includes(period));
  }
  function mixDraw(period, avoidSrc) {
    const all = mixCandidates(period);
    const pool = all.filter(item => item.src !== avoidSrc);
    const list = pool.length ? pool : all;
    const pick = list[Math.floor(Math.random() * list.length)];
    return { src: pick.src, position: pick.position, period };
  }
  function mixPick(period) {
    if (mixCurrent && mixCurrent.period === period) return mixCurrent;
    let last = '';
    try { last = localStorage.getItem(MIX_LAST_KEY) || ''; } catch (_) {}
    const next = (mixUpcoming && mixUpcoming.period === period && mixUpcoming.src !== last) ? mixUpcoming : mixDraw(period, mixCurrent ? mixCurrent.src : last);
    mixUpcoming = null;
    mixCurrent = next;
    try { localStorage.setItem(MIX_LAST_KEY, next.src); } catch (_) {}
    return next;
  }
  function mixRotate() {
    if (scene !== 'mix') return;
    mixCurrent = null;                              // force a fresh draw for the same period
    applyPeriod(true);
  }
  const assets = Object.fromEntries(periods.map((period, i) => [period, {
    src: sceneSrc('riga', period),
    position: '50% 48%', next: periods[(i + 1) % 4]
  }]));
  const boundaries = [
    { hour: 5, period: 'morning' },
    { hour: 9, period: 'day' },
    { hour: 17, period: 'sunset' },
    { hour: 22, period: 'night' }
  ];
  let switchTimer = 0;
  let preloadTimer = 0;
  let preloadIdle = false;
  let currentPeriod = '';
  let previewPeriod = '';
  const preloaded = new Set();

  function rigaTimeParts(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Riga',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(date);
    const read = type => Number(parts.find(part => part.type === type)?.value || 0);
    return { hour: read('hour'), minute: read('minute'), second: read('second') };
  }

  function getHeaderPeriod(date = new Date()) {
    if (previewPeriod) return previewPeriod;
    const { hour } = rigaTimeParts(date);
    if (hour >= 5 && hour < 9) return 'morning';
    if (hour >= 9 && hour < 17) return 'day';
    if (hour >= 17 && hour < 22) return 'sunset';
    return 'night';
  }

  function getMillisecondsUntilNextPeriod(date = new Date()) {
    const now = date.getTime();
    const { hour, minute, second } = rigaTimeParts(date);
    const secondsToday = hour * 3600 + minute * 60 + second;
    const next = boundaries.find(boundary => boundary.hour * 3600 > secondsToday) || boundaries[0];
    const nextSeconds = next.hour * 3600 + (next.hour <= hour ? 86400 : 0);
    const deltaSeconds = Math.max(1, nextSeconds - secondsToday);
    return Math.max(1000, deltaSeconds * 1000 - (now % 1000));
  }

  function shouldSkipScenic() {
    // RG on a computer has no picture behind the header (the user, 2026-12-04); /rad and the phone keep theirs
    return window.MINKA_APP === 'rg' && !document.documentElement.classList.contains('mk-mobile-shell');
  }

  function ensureLayer() {
    const header = document.getElementById('minkaBarInner');
    if (!header || shouldSkipScenic()) return null;
    const mobileShell = document.documentElement.classList.contains('mk-mobile-shell');
    const host = mobileShell ? header : (document.getElementById('minkaBarWrap') || header);
    let layer = host.querySelector(':scope > .mk-header-scenic-bg');
    if (!layer) {
      layer = document.querySelector('.mk-header-scenic-bg');
      if (!layer) {
        layer = document.createElement('div');
        layer.className = 'mk-header-scenic-bg';
        layer.setAttribute('aria-hidden', 'true');
        const img = document.createElement('img');
        img.className = 'mk-header-scenic-img';
        img.alt = '';
        img.decoding = 'async';
        img.loading = 'eager';
        img.fetchPriority = 'low';
        layer.appendChild(img);
      }
      host.prepend(layer);
    }
    header.classList.add('mk-header-scenic');
    if (!mobileShell && !fitObserver && 'ResizeObserver' in window) {
      fitObserver = new ResizeObserver(() => syncFit());
      fitObserver.observe(layer);
    }
    return layer;
  }

  // Desktop: the header is the same ~200px tall on every screen, so its box
  // is 5.7:1 on a MacBook but 9.4:1 on a 1900px monitor. With `cover` the
  // wide box shows only a strip of a 5.5:1 picture. Once the box is this
  // much wider than the picture itself, the picture is stretched to the box
  // instead of cropped, so the whole composition stays in view. A plain
  // `object-fit: fill` made a bird 2.3x wider, so the stretch is uneven: the
  // band around the picture's focal point (its object-position x) keeps
  // near-natural proportions and the sides — bokeh, sky, water — absorb the
  // rest, blended over a smooth ramp so nothing kinks. Drawn on a canvas in
  // vertical strips; only on load and resize, never per tick. The decision
  // compares the real box against the picture's own size, so it holds for
  // any picture and any monitor. The box is the part of the layer above the
  // opaque day strip, which is what is actually seen. A MacBook-wide box
  // (~7.6:1) never stretches, so the crop that already looks right there
  // stays as it is for every picture, the 3:1 scenes included.
  const WIDE_BOX = 9.5;        // the box counts as very wide from this aspect ratio (a 1440px+ desktop)
  const STRETCH_AT = 1.25;     // ...and only when it is this much wider than the picture
  const FOCAL_BAND = 0.12;     // half-width of the near-natural band (fraction of the picture)
  const FOCAL_FADE = 0.10;     // ramp from the band to the fully stretched sides
  const FOCAL_MAX_STRETCH = 1.15; // the band itself may stretch this much
  const MAX_STRETCH = 2;       // overall stretch beyond this becomes a crop around the focal point
  const STRIPS = 120;
  let fitObserver = null;
  function syncFit() {
    const layer = document.querySelector('#minkaBarWrap > .mk-header-scenic-bg');
    const img = layer?.querySelector('.mk-header-scenic-img');
    if (!layer || !img || document.documentElement.classList.contains('mk-mobile-shell')) return;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const box = layer.getBoundingClientRect();
    const strip = layer.parentElement.querySelector(':scope > .scroll-row');
    const stripHeight = strip ? strip.getBoundingClientRect().height : 0;
    const width = Math.round(box.width);
    const height = Math.max(1, Math.round(box.height - stripHeight));
    // the picture covers the whole box (the day strip sits over its foot), so it is judged on the whole box
    const boxRatio = width / Math.max(1, Math.round(box.height));
    const stretch = boxRatio >= WIDE_BOX && boxRatio / (img.naturalWidth / img.naturalHeight) >= STRETCH_AT;
    layer.classList.toggle('is-stretch', stretch);
    const canvas = layer.querySelector('.mk-header-scenic-canvas');
    if (!stretch) { if (canvas) canvas.hidden = true; return; }
    drawStretched(layer, img, canvas, width, height);
  }
  function drawStretched(layer, img, canvas, width, height) {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'mk-header-scenic-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      layer.appendChild(canvas);
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    canvas.hidden = false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const S = img.naturalWidth;
    const position = String(img.style.objectPosition || '').split(/\s+/).map(parseFloat);
    const fx = Number.isFinite(position[0]) ? position[0] / 100 : 0.5;
    const fy = Number.isFinite(position[1]) ? position[1] / 100 : 0.5;
    // Uniform stretch `fill` would apply. A 3:1 scene in a 12.7:1 box would be
    // 4.2x — past MAX_STRETCH the surplus is taken as a vertical crop around
    // the focal point instead, so a landscape is never smeared beyond
    // recognition; it still shows far more of its height than `cover` did.
    let k = (width / S) / (height / img.naturalHeight);
    let Hs = img.naturalHeight, sy = 0;
    if (k > MAX_STRETCH) {
      Hs = img.naturalHeight * MAX_STRETCH / k;
      sy = Math.min(img.naturalHeight - Hs, Math.max(0, (img.naturalHeight - Hs) * fy));
      k = MAX_STRETCH;
    }
    // 0 inside the focal band, 1 on the sides, smoothstep between.
    const shape = u => {
      const d = Math.abs(u - fx);
      if (d <= FOCAL_BAND) return 0;
      if (d >= FOCAL_BAND + FOCAL_FADE) return 1;
      const t = (d - FOCAL_BAND) / FOCAL_FADE;
      return t * t * (3 - 2 * t);
    };
    const shapes = [];
    for (let i = 0; i < STRIPS; i++) shapes.push(shape((i + 0.5) / STRIPS));
    // Strip i gets width * w_i / Σw with w_i = 1 + (side - 1) * shape_i. The band
    // (shape 0) must land at its target stretch, which fixes Σw and so `side`.
    const target = Math.min(k, FOCAL_MAX_STRETCH);
    const sumShape = shapes.reduce((a, b) => a + b, 0);
    const sumNeeded = k * STRIPS / target;
    const side = sumShape > 0 ? Math.max(1, 1 + (sumNeeded - STRIPS) / sumShape) : 1;
    const weights = shapes.map(v => 1 + (side - 1) * v);
    const sum = weights.reduce((a, b) => a + b, 0);
    const sw = S / STRIPS;
    let dx = 0;
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < STRIPS; i++) {
      const dw = width * weights[i] / sum;
      // A hair of overlap so antialiased strip edges never show as seams.
      const over = i < STRIPS - 1 ? 0.75 : 0;
      ctx.drawImage(img, i * sw, sy, sw * (dw + over) / dw, Hs, dx, 0, dw + over, height);
      dx += dw;
    }
  }

  function scheduleNextSwitch() {
    clearTimeout(switchTimer);
    switchTimer = setTimeout(() => {
      applyPeriod(true);
    }, getMillisecondsUntilNextPeriod());
    clearTimeout(mixTimer);
    if (scene === 'mix') mixTimer = setTimeout(mixRotate, MIX_ROTATE_MS);
  }

  function preloadNextPeriod(period) {
    let src;
    if (scene === 'mix') {
      // Decide the next draw now so it is decoded before it is needed: the
      // rotation stays in this period, the period switch does not.
      const soon = getMillisecondsUntilNextPeriod() < MIX_ROTATE_MS ? assets[period]?.next : period;
      if (!mixUpcoming || mixUpcoming.period !== soon) mixUpcoming = mixDraw(soon, mixCurrent ? mixCurrent.src : '');
      src = mixUpcoming.src;
    } else {
      const next = assets[period]?.next;
      src = next && assets[next]?.src;
    }
    if (!src || preloaded.has(src)) return;
    preloaded.add(src);
    if (preloadTimer) {
      if (preloadIdle && 'cancelIdleCallback' in window) window.cancelIdleCallback(preloadTimer);
      else clearTimeout(preloadTimer);
    }
    preloadTimer = 0;
    preloadIdle = false;
    const run = () => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    };
    if ('requestIdleCallback' in window) {
      preloadTimer = window.requestIdleCallback(run, { timeout: 1800 });
      preloadIdle = true;
    } else {
      preloadTimer = setTimeout(run, 1000);
    }
  }

  function applyPeriod(force = false) {
    const period = getHeaderPeriod();
    if (shouldSkipScenic()) {
      // only the time of day is kept, for the colour that follows it ("Krāsa": the first choice)
      if (currentPeriod !== period) {
        currentPeriod = period;
        document.documentElement.dataset.minkaHeaderPeriod = period;
        window.dispatchEvent(new CustomEvent('minka:header-scenery'));
      }
      scheduleNextSwitch();
      return;
    }
    const asset = scene === 'mix' ? mixPick(period) : assets[period];
    const layer = ensureLayer();
    const header = document.getElementById('minkaBarInner');
    const img = layer?.querySelector('.mk-header-scenic-img');
    if (!asset || !layer || !header || !img) return;

    if (currentPeriod !== period || img.getAttribute('src') !== asset.src) {
      currentPeriod = period;
      layer.classList.remove('is-loaded');
      header.dataset.headerPeriod = period;
      document.documentElement.dataset.minkaHeaderPeriod = period;
      document.documentElement.dataset.minkaHeaderScene = scene;
      img.style.objectPosition = asset.position;
      const notifyScenery = () => window.dispatchEvent(new CustomEvent('minka:header-scenery'));
      img.onload = () => { layer.classList.add('is-loaded'); syncFit(); notifyScenery(); };
      img.onerror = () => layer.classList.remove('is-loaded');
      img.src = asset.src;
      notifyScenery();
    }

    preloadNextPeriod(period);
    scheduleNextSwitch();
  }

  function refreshWhenVisible() {
    if (!document.hidden) applyPeriod(true);
  }

  function start() {
    applyPeriod(true);
    document.addEventListener('visibilitychange', refreshWhenVisible, { passive: true });
    window.addEventListener('pageshow', refreshWhenVisible, { passive: true });
  }

  window.MinkaHeaderScenic = {
    getScene: () => scene,
    setScene(value) {
      const next = SCENES.includes(value) ? value : 'mix';
      if (scene === next) return;
      scene = next;
      mixCurrent = null; mixUpcoming = null;
      periods.forEach(period => { assets[period].src = sceneSrc(scene === 'mix' ? 'riga' : scene, period); });
      applyPeriod(true);
    },
    // The collection's next picture now (the panel's "Cits attēls" button).
    rotate() { if (scene === 'mix') mixRotate(); },
    getMixPool: () => MIX_POOL.map(item => ({ id: item.id, periods: item.periods.slice(), src: item.src })),
    getHeaderPeriod,
    getMillisecondsUntilNextPeriod,
    refresh: () => applyPeriod(true),
    setPreviewPeriod(period) {
      previewPeriod = ['morning', 'day', 'sunset', 'night'].includes(period) ? period : '';
      applyPeriod(true);
      return previewPeriod;
    },
    destroy() {
      clearTimeout(switchTimer);
      clearTimeout(mixTimer);
      if (preloadTimer) {
        if (preloadIdle && 'cancelIdleCallback' in window) window.cancelIdleCallback(preloadTimer);
        else clearTimeout(preloadTimer);
      }
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('pageshow', refreshWhenVisible);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();



function hideGrafiksLoader(loader) {
  if (!loader) return;
  if (loader.dataset.hideScheduled === '1') return;
  loader.dataset.hideScheduled = '1';
  const elapsed = Date.now() - window.__minkaGrafiksLoaderStartedAt;
  const delay = Math.max(0, GRAFIKS_LOADER_MIN_MS - elapsed);
  setTimeout(() => {
    loader.style.opacity = '0';
    loader.style.pointerEvents = 'none';
    setTimeout(() => { loader.style.display = 'none'; }, 820);
  }, delay);
}

// The roster can be ready before all styles and decorations. Reveal once
// every same-origin stylesheet has loaded and the
// fonts and card picture effects are ready — both capped, so neither can keep
// it hidden for long.
let grafiksRevealStarted = false;
function revealGrafiksApp() {
  if (grafiksRevealStarted) return;
  grafiksRevealStarted = true;
  const root = document.documentElement;
  const parsed = document.readyState === 'loading'
    ? new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }))
    : Promise.resolve();
  const sheetsLoaded = () => Promise.all(Array.prototype.filter.call(document.querySelectorAll('link[rel="stylesheet"]'), link => {
    if (link.sheet || link.disabled) return false;
    try { return new URL(link.href, document.baseURI).origin === location.origin; } catch (_e) { return false; }
  }).map(link => new Promise(resolve => {
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', resolve, { once: true });
  })));
  const fontsReady = () => Promise.race([
    document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve(),
    new Promise(resolve => setTimeout(resolve, 1200))
  ]);
  // Cards with a picture effect: wait for the effect too (capped), so they never
  // appear with the plain picture first and switch a moment later.
  const effectsReady = () => Promise.race([
    window.MinkaDither && window.MinkaDither.settled ? window.MinkaDither.settled() : Promise.resolve(),
    new Promise(resolve => setTimeout(resolve, 800))
  ]);
  // Decorations and 3D emoji of the first day: decoded too (capped), so the
  // calendar is not uncovered with them painting a moment after the cards.
  const picturesReady = () => Promise.race([
    Promise.all(Array.prototype.map.call(document.querySelectorAll('#grafiks-list img, #radiographers-duty img, #radiologists-duty img'),
      img => img.decode ? img.decode().catch(() => {}) : null)),
    new Promise(resolve => setTimeout(resolve, 600))
  ]);
  // Emoji the font does not draw get a still frame (js/page/emoji-hover-animation.js): put in before the
  // pictures are awaited, so the first paint has the frame, not the font's glyph first.
  const emojiFramesReady = () => {
    const F = window.MinkaEmojiFilm;
    return Promise.race([F && F.ready ? F.ready() : Promise.resolve(), new Promise(resolve => setTimeout(resolve, 600))])
      .then(() => { try { if (F && F.apply) F.apply(); } catch (_e) {} });
  };
  const show = () => requestAnimationFrame(() => {
    // Never reveal an unplaced first roster when its pictures are already cached.
    if (document.host) window.MkFrame?.now();
    root.classList.remove('mk-schedule-booting');
    document.dispatchEvent(new Event('minka:calendar-revealed'));
  });
  // Wait for the final pictures and effects together once the emoji frames
  // have been applied. Both still have to settle before the reveal.
  parsed.then(sheetsLoaded).then(fontsReady).then(emojiFramesReady)
    .then(() => Promise.all([picturesReady(), effectsReady()])).then(show, show);
}

function notifyHostAppReady() {
  let attempts = 0, retry = 0;
  const tryNotify = () => {
    clearTimeout(retry);
    document.removeEventListener('minka:calendar-revealed', tryNotify);
    attempts += 1;
    const title = (document.getElementById('grafiks-dateTitle')?.textContent || '').trim();
    const hasTitle = !!title && title !== '...';
    const hasCards = !!document.querySelector('#grafiks-list .card, #radiographers-duty .duty-block, #radiologists-duty .duty-block');
    const hasMonth = !!document.getElementById('grafiks-monthPicker')?.value;
    // A cached schedule can paint before fatigue.js has evaluated. In that
    // provisional frame side cards use 0/ZEMS and center cards can miss their
    // cached person emoji. Do not tell the host to uncover the iframe until
    // the one-time decoration pass has rebuilt that initial frame.
    const decorationsReady = typeof window.__minkaEnsureInitialDecorations === 'function'
      ? window.__minkaEnsureInitialDecorations()
      : false;
    // …and not while the calendar is still hidden for its first, finished paint.
    const revealed = !document.documentElement.classList.contains('mk-schedule-booting');
    if ((hasTitle && hasCards && hasMonth && decorationsReady && revealed) || attempts >= 80) {
      if (revealed && decorationsReady && hasCards && hasMonth && hasTitle) {
        try { window.parent.__rgCalendarPainted?.(window); } catch (_e) {}
      }
      try { window.parent && window.parent.postMessage({ type: 'minka:appReady' }, window.location.origin); } catch(_e) {}
      return;
    }
    // Wake on the reveal frame. Keep the bounded retry for older shells
    // and for the safety timeout that removes the boot class directly.
    if (!revealed) document.addEventListener('minka:calendar-revealed', tryNotify, { once: true });
    retry = setTimeout(tryNotify, 90);
  };
  try {
    requestAnimationFrame(() => requestAnimationFrame(tryNotify));
  } catch(_e) {
    setTimeout(tryNotify, 120);
  }
}

const HISTORY_KEY = 'minka_search_history_v2';
const MAX_HISTORY = 8;

function getHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch(e) { return []; }
}
function saveHistory(query) {
  const q = (query || '').trim();
  if (!q || q.length < 2) return;
  let h = getHistory().filter(x => x.toLowerCase() !== q.toLowerCase());
  h.unshift(q);
  h = h.slice(0, MAX_HISTORY);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h)); } catch(e) {}
}
function clearHistoryItem(query) {
  const h = getHistory().filter(x => x !== query);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h)); } catch(e) {}
}
window.clearAllHistory = function() {
  try { localStorage.removeItem(HISTORY_KEY); } catch(e) {}
  render(input.value);
};

if (typeof hospitalDatabase === 'undefined') {
  resultsArea.innerHTML = `<div style="padding:20px; text-align:center; color:#e15555; font-size:14px;">Kļūda: Fails 'numuri.js' nav atrasts!</div>`;
}

let hospitalDatabaseLoadInFlight = false;
// The list is asked for while the page loads, together with everything else,
// and that one request sometimes fails ("Failed to fetch"); with no second try
// the header search found no numbers until the next reload. Now it tries again
// a few times, and the search asks for it too when it is still empty.
const HOSPITAL_DB_RETRY_MS = [2000, 6000, 15000, 40000];
let hospitalDatabaseRetry = 0, hospitalDatabaseRetryTimer = 0;
function retryHospitalDatabase() {
  if (hospitalDatabase.length || hospitalDatabaseRetry >= HOSPITAL_DB_RETRY_MS.length) return;
  clearTimeout(hospitalDatabaseRetryTimer);
  hospitalDatabaseRetryTimer = setTimeout(loadHospitalDatabaseFromApi, HOSPITAL_DB_RETRY_MS[hospitalDatabaseRetry++]);
}
async function loadHospitalDatabaseFromApi() {
  if (!window.MinkaApi || typeof window.MinkaApi.apiFetch !== 'function') return false;
  if (hospitalDatabaseLoadInFlight) return false;
  hospitalDatabaseLoadInFlight = true;
  let ok = false;
  try {
    const res = await window.MinkaApi.apiFetch('/api/phones');
    if (!res.ok) return false;
    const data = await res.json();
    if (!Array.isArray(data)) return false;
    ok = true;
    hospitalDatabase.length = 0;
    data.forEach(item => hospitalDatabase.push(item));
    window.hospitalDatabase = hospitalDatabase;
    document.dispatchEvent(new CustomEvent('mk:phones'));
    if (typeof window.renderSearchResults === 'function') {
      window.renderSearchResults((input && input.textContent) || '');
    }
    return true;
  } catch (e) {
    console.warn('Minka phones API unavailable', e);
    return false;
  } finally {
    hospitalDatabaseLoadInFlight = false;
    if (!ok && window.MinkaApi && window.MinkaApi.getToken && window.MinkaApi.getToken()) retryHospitalDatabase();
  }
}
// For the header search: load the numbers now if they are not here yet.
window.mkEnsurePhones = function() {
  if (hospitalDatabase.length || hospitalDatabaseLoadInFlight) return;
  if (window.MinkaApi && window.MinkaApi.getToken && window.MinkaApi.getToken()) loadHospitalDatabaseFromApi();
};

document.addEventListener('minka:auth-ok', function() {
  hospitalDatabaseRetry = 0;
  loadHospitalDatabaseFromApi();
});

function loadHospitalDatabaseIfSignedIn() {
  if (window.MinkaApi && window.MinkaApi.getToken && window.MinkaApi.getToken()) {
    loadHospitalDatabaseFromApi();
  }
}
if (document.readyState === 'complete') loadHospitalDatabaseIfSignedIn();
else window.addEventListener('load', loadHospitalDatabaseIfSignedIn);

function getCatIcon(cat) {
  if (!cat) return '🏥';
  const c = cat.toLowerCase();
  if (c.includes('neatliek')) return '🚨';
  if (c.includes('radioloģ') || c.includes('radiolog')) return '🩻';
  if (c.includes('ķirurg')) return '🩺';
  if (c.includes('kardio')) return '❤️';
  if (c.includes('bērn')) return '👶';
  if (c.includes('laborator')) return '🔬';
  if (c.includes('aptieka') || c.includes('farm')) return '💊';
  if (c.includes('admin')) return '📋';
  return '🏥';
}
function escapeHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function safeEmojiText(value) {
  try {
    if (window.MinkaEmoji && typeof window.MinkaEmoji.safe === 'function') {
      return window.MinkaEmoji.safe(value);
    }
  } catch (_e) {}
  const text = String(value || '');
  return /^[^<>&"'`\\\u0000-\u001f\u007f]{1,64}$/.test(text) ? text : '';
}
// Latvian accusative → nominative for -e stem names:
// "Inesi" → "Inese", "Kristīni" → "Kristīne", "Anci" → "Ance"
// Rule: consonant + final 'i' → consonant + 'e'
function normalizeLvName(name) {
  if (!name || name.length < 3) return name;
  if (/[bcčdfgģhkķlļmnņprsštvzž]i$/i.test(name)) {
    const last = name[name.length - 1];
    const isUpper = last === last.toUpperCase() && last !== last.toLowerCase();
    return name.slice(0, -1) + (isUpper ? 'E' : 'e');
  }
  return name;
}
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

window.matchesQuery = matchesQuery;
function matchesQuery(item, query) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return true;
  const name = String((item && item.name) || '').toLowerCase();
  const cat = String((item && item.cat) || '').toLowerCase();
  const sub = String((item && item.sub) || '').toLowerCase();
  const phone = String((item && item.phone) || '').toLowerCase().replace(/\s+/g, '');
  const compactQ = q.replace(/\s+/g, '');
  const hay = [name, cat, sub, String((item && item.keywords) || '').toLowerCase()].join(' ');
  if (phone.includes(compactQ)) return true;
  if (hay.includes(q)) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every(t => hay.includes(t) || phone.includes(t.replace(/\s+/g, '')));
}


function renderHistorySection(hist) {
  const wrap = document.createElement('div');
  wrap.className = 'search-history-section';
  const label = document.createElement('div');
  label.className = 'section-label section-label-flex';
  label.innerHTML = `<span>🕐 Pēdējie meklējumi</span><button class="history-clear-all" onclick="clearAllHistory()">Dzēst visu</button>`;
  wrap.appendChild(label);
  const row = document.createElement('div');
  row.className = 'history-chips';
  hist.forEach(q => {
    const chip = document.createElement('div');
    chip.className = 'history-chip';
    chip.innerHTML = `<span class="hchip-icon">🕐</span><span class="hchip-text">${escapeHtml(q)}</span><span class="hchip-del" title="Noņemt">✕</span>`;
    chip.querySelector('.hchip-text').onclick = () => { input.textContent = q; input.dispatchEvent(new Event('input', {bubbles:true})); render(q); input.focus(); };
    chip.querySelector('.hchip-del').onclick = (e) => { e.stopPropagation(); clearHistoryItem(q); render(input.textContent); };
    row.appendChild(chip);
  });
  wrap.appendChild(row);
  resultsArea.appendChild(wrap);
}

function displayGroup(title, items, highlight = "") {
  const label = document.createElement("div");
  label.className = "section-label";
  label.innerText = title;
  resultsArea.appendChild(label);
  items.forEach(item => {
    const a = document.createElement("a");
    a.className = "list-item";
    a.href = "javascript:void(0)";
    a.addEventListener('click', function(e2) {
      e2.preventDefault();
      e2.stopPropagation();
      if (navigator.clipboard) {
        navigator.clipboard.writeText(item.phone).catch(() => {});
        const orig = this.querySelector('.item-phone');
        if (orig) { const t = orig.textContent; orig.textContent = '✓ Nokopēts'; setTimeout(() => orig.textContent = t, 1400); }
      }
    });
    let nameHtml = escapeHtml(item.name);
    if (highlight) {
      const regex = new RegExp(`(${escapeRegExp(highlight)})`, "gi");
      nameHtml = nameHtml.replace(regex, "<b>$1</b>");
    }
    a.innerHTML = `
      <div class="item-icon-wrap">${escapeHtml(getCatIcon(item.cat))}</div>
      <div class="item-body">
        <span class="item-name">${nameHtml}</span>
        <span class="item-desc">${escapeHtml(item.cat)}${item.sub ? ' ' + escapeHtml(item.sub) : ''}</span>
      </div>
      <div class="item-phone">${escapeHtml(item.phone)}</div>`;
    a.addEventListener('click', () => saveHistory(item.name));
    resultsArea.appendChild(a);
  });
}

function render(query = "", opts = {}) {
  const val = query.toLowerCase().trim();
  const showEmpty = !!opts.showEmpty;
  if (!resultsArea) return;
  resultsArea.innerHTML = "";

  if (!val) {
    if (!showEmpty) {
      resultsArea.style.display = 'none';
      return;
    }
    resultsArea.style.display = 'block';
    const hist = getHistory();
    if (hist.length > 0) renderHistorySection(hist);
    if (typeof hospitalDatabase !== 'undefined') {
      const trends = hospitalDatabase.filter(i => i.cat === "TRENDI");
      if (trends.length > 0) displayGroup("⭐ Biežāk meklētie", trends);
    }
    return;
  }

  resultsArea.style.display = 'block';
  if (typeof hospitalDatabase === 'undefined') return;
  const filtered = hospitalDatabase.filter(i => matchesQuery(i, val));
  if (filtered.length > 0) {
    const groups = {};
    filtered.forEach(item => {
      const g = item.cat || 'Citi';
      if (!groups[g]) groups[g] = [];
      groups[g].push(item);
    });
    Object.keys(groups).forEach(cat => displayGroup(cat, groups[cat], val));
  } else {
    resultsArea.innerHTML = `<div class="search-empty"><div class="search-empty-icon">🔍</div><div class="search-empty-text">Nav rezultātu par "<b>${escapeHtml(query)}</b>"</div><div class="search-empty-hint">Mēģini meklēt pēc nodaļas, vārda vai numura</div></div>`;
  }
}

let _searchDebounce;
// Minka bar owns live input handling; keep only a light Enter-to-save hook here.
if (input) {
  input.addEventListener('keydown', (e) => {
    const q = (input.textContent || '').trim();
    if (e.key === 'Enter' && q.length >= 2) saveHistory(q);
  });
}
// Expose render for Minka bar
window.renderSearchResults = function(q) { render(q||''); };
if (typeof hospitalDatabase !== 'undefined') { resultsArea.style.display = 'none'; resultsArea.innerHTML = ''; }

// ------------------------------------------------------------
//  FULL LIST MODAL
// ------------------------------------------------------------
function toggleFullListModal(ev){
  const modal = document.getElementById('full-list-modal');
  if(!modal) return;
  if(ev) ev.stopPropagation();
  if(modal.classList.contains('open')){
    closeFullListModal();
  } else {
    openFullListModal(ev);
  }
}

// ------------------------------------------------------------
//  FULL LIST MODAL
// ------------------------------------------------------------
function openFullListModal(ev) {
  const modal = document.getElementById('full-list-modal');
  const content = document.getElementById('full-list-content');
  if(!modal || !content) return;
  if(ev) ev.stopPropagation();
  if(modal.classList.contains('open')) return;

  const groups = {};
  hospitalDatabase.forEach(item => {
    const g = item.cat || 'Citi';
    if (!groups[g]) groups[g] = [];
    groups[g].push(item);
  });

  function catIcon(cat) {
    if (!cat) return '🏥';
    const c = cat.toLowerCase();
    if (c.includes('neatliek')) return '🚨';
    if (c.includes('radioloģ') || c.includes('radiolog')) return '🩻';
    if (c.includes('ķirurg')) return '🩺';
    if (c.includes('kardio')) return '❤️';
    if (c.includes('bērn')) return '👶';
    if (c.includes('laborator')) return '🔬';
    if (c.includes('aptieka') || c.includes('farm')) return '💊';
    if (c.includes('admin') || c.includes('administr')) return '📋';
    if (c.includes('trendi') || c.includes('biežāk')) return '⭐';
    return '🏥';
  }

  const cats = Object.keys(groups).sort((a,b) => {
    // Put TRENDI first, then alphabetical
    if (a === 'TRENDI') return -1;
    if (b === 'TRENDI') return 1;
    return a.localeCompare(b, 'lv');
  });

  // Category filter chips (Visi + one per category)
  let html = '<div class="fll-cats">'
    + '<button class="fll-cat is-on" type="button" data-cat="__all" onclick="filterFullList(this)">Visi</button>'
    + cats.map(c => `<button class="fll-cat" type="button" data-cat="${escapeHtml(c)}" onclick="filterFullList(this)"><span class="fll-cat-ic">${catIcon(c)}</span>${escapeHtml(c)}<span class="fll-cat-n">${groups[c].length}</span></button>`).join('')
    + '</div>';

  html += '<div class="fll-grid">';
  cats.forEach(cat => {
    html += `
      <div class="fll-group" data-cat="${escapeHtml(cat)}">
        <div class="fll-group-header">
          <span class="fll-group-icon">${catIcon(cat)}</span>
          <span class="fll-group-name">${escapeHtml(cat)}</span>
          <span class="fll-group-count">${groups[cat].length}</span>
        </div>
        <div class="fll-group-items">`;
    groups[cat].forEach(item => {
      html += `
        <div class="fll-item">
          <div class="fll-item-info">
            <span class="fll-item-name">${escapeHtml(item.name)}</span>
            ${item.sub ? `<span class="fll-item-sub">${escapeHtml(item.sub)}</span>` : ''}
          </div>
          <div class="fll-item-phone">
            <span class="fll-phone-icon">📞</span>
            <span class="fll-phone-num">${escapeHtml(item.phone)}</span>
          </div>
        </div>`;
    });
    html += `</div></div>`;
  });
  html += '</div>';
  content.innerHTML = html;

  modal.classList.remove('fl-closing');
  modal.classList.add('open');
  // Top layer; Escape and a tap outside close it (closedby="any").
  if (!modal.open) {
    modal.showModal();
    // showModal() focuses the ✕ with a ring; keep the focus, drop the ring.
    const f = document.activeElement;
    if (f && f !== modal && modal.contains(f)) { f.blur(); f.focus({ preventScroll: true, focusVisible: false }); }
  }
  // Grows out of the control that opened it (js/mk-motion.js).
  if (window.MinkaMotion) {
    fullListOrigin = window.MinkaMotion.recentLauncher();
    window.MinkaMotion.openSurface(modal, { key: 'fulllist', origin: fullListOrigin });
  }
}
// The <dialog> closed itself (Escape, a tap outside): play our close.
document.getElementById('full-list-modal')?.addEventListener('close', () => {
  if (document.getElementById('full-list-modal').classList.contains('open')) closeFullListModal();
});
let fullListOrigin = null;
function closeFullListModal() {
  const modal = document.getElementById('full-list-modal');
  const wasOpen = modal.classList.contains('open');
  modal.classList.remove('open');
  if (modal.open) modal.close();   // .fl-closing keeps it painted while it shrinks
  if (window.MinkaMotion && wasOpen) {
    modal.classList.add('fl-closing');
    window.MinkaMotion.closeSurface(modal, { key: 'fulllist', origin: fullListOrigin }, () => modal.classList.remove('fl-closing'));
  }
}
function filterFullList(btn) {
  if (!btn) return;
  const content = btn.closest('.full-list-content') || document;
  const cat = btn.getAttribute('data-cat');
  content.querySelectorAll('.fll-cat').forEach(b => b.classList.toggle('is-on', b === btn));
  content.querySelectorAll('.fll-group').forEach(g => {
    const show = (cat === '__all' || g.getAttribute('data-cat') === cat);
    // The group has `display:inline-block !important` from CSS, so a plain inline
    // `display:none` is ignored — must set it !important to actually hide it.
    if (show) g.style.removeProperty('display');
    else g.style.setProperty('display', 'none', 'important');
  });
}

// One spelling for names in this device's coffee store. The coffee API keys
// people by the schedule's spelling (upper case) and the calendar by lower
// case; a day that held both counted the same person twice. Every writer goes
// through key()/counts()/details(), and whatever an older build left behind is
// folded once here, before any card, month line or stats panel reads it.
(function initMinkaCoffeeStore() {
  var COUNTS_KEY = 'minkaCoffeeCountsV1', DETAILS_KEY = 'minkaCoffeeDetailsV1';
  function key(name) {
    return String(name || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('lv-LV');
  }
  function cups(detail) {
    var sources = (detail && detail.sources) || {}, total = 0;
    Object.keys(sources).forEach(function (k) { total += Math.max(0, Number(sources[k]) || 0); });
    return total;
  }
  // Two spellings of one person are two copies of the same server row, so the
  // larger one is kept rather than added.
  function fold(map, larger) {
    var out = {};
    Object.keys(map && typeof map === 'object' ? map : {}).forEach(function (name) {
      var k = key(name);
      if (!k) return;
      if (!Object.prototype.hasOwnProperty.call(out, k) || larger(map[name], out[k])) out[k] = map[name];
    });
    return out;
  }
  function counts(map) {
    var out = fold(map, function (a, b) { return (Number(a) || 0) > (Number(b) || 0); });
    Object.keys(out).forEach(function (k) { out[k] = Math.max(0, Math.min(999, Number(out[k]) || 0)); });
    return out;
  }
  function details(map) { return fold(map, function (a, b) { return cups(a) > cups(b); }); }
  function migrate(storageKey, foldDay) {
    try {
      var all = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}, changed = false;
      Object.keys(all).forEach(function (day) {
        var before = all[day], after = foldDay(before);
        if (JSON.stringify(after) !== JSON.stringify(before)) { all[day] = after; changed = true; }
      });
      if (changed) localStorage.setItem(storageKey, JSON.stringify(all));
    } catch (_e) {}
  }
  migrate(COUNTS_KEY, counts);
  migrate(DETAILS_KEY, details);
  window.MinkaCoffeeStore = { key: key, counts: counts, details: details };
})();

// ------------------------------------------------------------
//  GRAFIKS – full logic (shortened for brevity, but identical to previous)
// ------------------------------------------------------------
(function(){
  // /rad reads the radiologist/resident rota in the same shape (left column:
  // residents, right: responsible radiologists) into its own cache.
  const IS_RAD = window.MINKA_APP === 'rad';
  const SCHEDULE_PATH = IS_RAD ? "/api/rad/schedule" : "/api/schedule";
  const API_URL = ((window.MinkaApi && window.MinkaApi.base) ? window.MinkaApi.base : "") + SCHEDULE_PATH;
  const API_CACHE_KEY = IS_RAD ? "minka_rad_schedule_cache_v1" : "minka_schedule_cache_v3";
  const API_CACHE_TS_KEY = IS_RAD ? "minka_rad_schedule_cache_ts_v1" : "minka_schedule_cache_ts_v3";
  // Who the left column holds ("radiographers" in the data shape).
  const LEFT_ROLE = IS_RAD
    ? { one: 'rezidents', many: 'rezidenti', title: 'Rezidenti', icon: 'data/rezidenti.svg' }
    : { one: 'radiogrāfers', many: 'radiogrāferi', title: 'Radiogrāferi', icon: 'data/radiograferi.svg' };
  if (IS_RAD) {
    const tag = document.querySelector('.status-tag.radiographers .mk-role-title');
    if (tag) {
      const img = tag.querySelector('img'), label = tag.querySelector('span');
      if (img) img.src = LEFT_ROLE.icon;
      if (label) label.textContent = LEFT_ROLE.title.toUpperCase();
    }
  }
  function readCachedSchedule(){ try{ const raw = localStorage.getItem(API_CACHE_KEY); return raw ? JSON.parse(raw) : null; }catch(e){ return null; } }
  function writeCachedSchedule(data){ try{ localStorage.setItem(API_CACHE_KEY, JSON.stringify(data)); localStorage.setItem(API_CACHE_TS_KEY, String(Date.now())); }catch(e){} }
  let store = {}, storeRad = {}, activeMonth = "", activeDateStr = "", isGridView = true;
  // Department doctors (native head and neck, /api/dept-doctors): their own card in the
  // radiologists' column, not counted as radiologists anywhere else. Refreshed every 15 min.
  let deptDays = {}, deptFetchedAt = 0;
  function fetchDeptDoctors() {
    if (IS_RAD || !window.MinkaApi || Date.now() - deptFetchedAt < 15 * 60 * 1000) return Promise.resolve();
    deptFetchedAt = Date.now();
    return window.MinkaApi.apiFetch('/api/dept-doctors').then(r => (r.ok ? r.json() : null))
      .then(j => { if (j && j.days) deptDays = j.days; else deptFetchedAt = 0; }).catch(() => { deptFetchedAt = 0; });
  }
  // A department doctor is an ordinary card (timer, mood, window, look editor; no coffee). On the days
  // shown as a department doctor (native head and neck) they wear the "Galva un kakls" face
  // (card-faces.js; anyone can choose it): a look saved with another face (their days as a responsible
  // radiologist keep it) does not replace it there, their own Galva un kakls look does.
  window.__mkPersonSkin = function (name, own) {
    const key = String(name || '').trim().toUpperCase();
    const isDept = key && (deptDays[activeDateStr] || []).some(e => String(e.name).toUpperCase() === key);
    if (!isDept || !window.MinkaCardFaceModel || (own && own.face && own.face.face === 'headneck')) return own;
    return { face: window.MinkaCardFaceModel.preset('headneck') };
  };
  function markDeptCard(card) {
    card.classList.add('mk-dept-card');
    const coffee = card.querySelector('.mk-mid-coffee');
    if (coffee) coffee.remove();
    return card;
  }
  let g_todayStr = null;
  let _nsBarOn = false;
  let _nsDragMoveHandler = null, _nsDragUpHandler = null; // single global drag handlers
  let g_shiftStopGroups = new Map();
  let g_shiftStopExits = new Map();
  let g_shiftStopsRenderKey = '';
  let _laneStructKey = '';
  let g_shiftStopPopoverData = Object.create(null);
  let g_shiftStopPopoverEl = null;
  let g_shiftStopPopoverHideTimer = null;

  function ensureShiftStopPopover() {
    if (g_shiftStopPopoverEl) return g_shiftStopPopoverEl;
    g_shiftStopPopoverEl = document.getElementById('shift-stop-popover');
    if (!g_shiftStopPopoverEl) {
      g_shiftStopPopoverEl = document.createElement('div');
      g_shiftStopPopoverEl.id = 'shift-stop-popover';
      g_shiftStopPopoverEl.hidden = true;
      document.body.appendChild(g_shiftStopPopoverEl);
    }
    return g_shiftStopPopoverEl;
  }

  function hideShiftStopPopover() {
    if (g_shiftStopPopoverHideTimer) {
      clearTimeout(g_shiftStopPopoverHideTimer);
      g_shiftStopPopoverHideTimer = null;
    }
    var pop = ensureShiftStopPopover();
    pop.hidden = true;
    pop.innerHTML = '';
  }

  function scheduleHideShiftStopPopover() {
    if (g_shiftStopPopoverHideTimer) clearTimeout(g_shiftStopPopoverHideTimer);
    g_shiftStopPopoverHideTimer = setTimeout(hideShiftStopPopover, 90);
  }

  function showShiftStopPopover(pin) {
    if (!pin) return;
    if (g_shiftStopPopoverHideTimer) {
      clearTimeout(g_shiftStopPopoverHideTimer);
      g_shiftStopPopoverHideTimer = null;
    }
    var key = pin.getAttribute('data-stop-key');
    if (!key || !g_shiftStopPopoverData[key]) return;
    var payload = g_shiftStopPopoverData[key];
    var pop = ensureShiftStopPopover();
    pop.innerHTML =
      '<div class="shift-stop-popover-head"><div class="shift-stop-popover-time">' + escapeHtml(String(payload.time||'')) + '</div></div>' +
      payload.rows.map(function(row) {
        return '<div class="shift-stop-popover-row"><div class="shift-stop-popover-name">' + escapeHtml(String(row.name||'')) + '</div>' +
          (row.emoji ? '<div class="shift-stop-popover-emoji">' + escapeHtml(String(row.emoji||'')) + '</div>' : '') +
        '</div>';
      }).join('');
    pop.hidden = false;
    var rect = pin.getBoundingClientRect();
    var popRect = pop.getBoundingClientRect();
    var left = rect.left + rect.width / 2 - popRect.width / 2;
    var top = rect.top - popRect.height - 12;
    var minLeft = 12;
    var maxLeft = window.innerWidth - popRect.width - 12;
    if (left < minLeft) left = minLeft;
    if (left > maxLeft) left = maxLeft;
    if (top < 12) top = rect.bottom + 12;
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  const capitalize = (str) => str ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase() : "";
  const normShift = (s) => String(s || "").toUpperCase().trim();
  const safeKeys = (obj) => (obj && typeof obj === "object") ? Object.keys(obj) : [];

  const isValidShift = (shift) => {
    const s = normShift(shift);
    return s !== 'N' && !s.includes('A');
  };

  function g_findDay(storeObj, dateStr){
    return window.MinkaStoreBuild.findDay(storeObj, dateStr);
  }

  // The roster store pipeline (month keys, carry-overs, names, shift times) lives in js/store-build.js,
  // shared with minka-api, which builds the same store for the precomputed fatigue model.
  const { parseMonthYearKey, parseDateMonthYear, normalizeStoreKeys, getScheduleChannel, mergeCachedDutyMonths, workerIdentity, prepareRoster, completeRoster } = window.MinkaStoreBuild;

  function sameMonthYear(a, b) {
    return !!(a && b && a.year === b.year && a.month === b.month);
  }

  function resolveRequestedMonth(payload) {
    // The duty-day rolls at 08:00. Just after midnight on the first, the API
    // already reports the new calendar month while the active duty still
    // belongs to the previous month.
    return parseDateMonthYear(g_todayStr) || parseMonthYearKey(payload && payload.currentMonthName);
  }

  function getAllMonths() {
    const monthsSet = new Set([...safeKeys(store), ...safeKeys(storeRad)]);

    // De-dupe case-insensitively
    const uniq = new Map();
    for (const raw of monthsSet) {
      const s = String(raw || "").trim();
      if (!s) continue;
      const k = s.toLowerCase();
      if (!uniq.has(k)) uniq.set(k, s);
    }

    const parseKey = (s) => {
      const up = String(s || "").trim().toUpperCase();
      const parsed = parseMonthYearKey(up);
      const y = parsed ? parsed.year : 0;
      const m = parsed ? parsed.month - 1 : 99;
      return { y, m };
    };

    const arr = Array.from(uniq.values());
    arr.sort((a, b) => {
      const pa = parseKey(a);
      const pb = parseKey(b);
      if (pa.y !== pb.y) return pa.y - pb.y;
      return pa.m - pb.m;
    });

    // Show only the previous month onward. This drops stale same-name months
    // from an earlier year (e.g. "Septembris 2025" while 2026 is current, which
    // would otherwise appear as a second confusing "SEPTEMBRIS" in the picker)
    // and always keeps the immediately previous month as a selectable option.
    let curIdx = null;
    try {
      let cy, cm;
      const ts = String(window.__g_todayStr || '').split('.');
      if (ts.length === 3 && ts[2] && ts[1]) { cy = parseInt(ts[2], 10); cm = parseInt(ts[1], 10) - 1; }
      else { const n = new Date(); cy = n.getFullYear(); cm = n.getMonth(); }
      if (Number.isFinite(cy) && Number.isFinite(cm)) curIdx = cy * 12 + cm;
    } catch (e) { curIdx = null; }

    if (curIdx !== null) {
      const minIdx = curIdx - 1; // previous month and later
      const kept = arr.filter(s => { const p = parseKey(s); return (p.y * 12 + p.m) >= minIdx; });
      if (kept.length) return kept; // guard: never hide everything
    }

    return arr;
  }

  function getMergedDays(month) {
    const daysMap = new Map();
    if (store[month] && Array.isArray(store[month])) {
      store[month].forEach(d => daysMap.set(d.date, { ...d }));
    }
    if (storeRad[month] && Array.isArray(storeRad[month])) {
      storeRad[month].forEach(d => {
        if (daysMap.has(d.date)) {
          // Merge workers arrays instead of overwriting
          const existing = daysMap.get(d.date);
          const merged = [...(existing.workers || []), ...(d.workers || [])];
          daysMap.set(d.date, { ...existing, workers: merged });
        } else {
          daysMap.set(d.date, { ...d });
        }
      });
    }
    return Array.from(daysMap.values()).sort((a,b) => parseInt(a.date) - parseInt(b.date));
  }

  // Cold-start resilience: one blown retry chain must never leave the page
  // blank forever (the old error screen lived in a permanently hidden loader).
  let __gInitBusy = false;
  let __gInitRetryTimer = 0;
  let __gInitToasted = false;
  let __gCacheRendered = false;
  let __gLastFreshAt = 0;
  let __gLastRemoteFingerprint = '';
  function g_now() {
    const realNow = new Date();
    try {
      const previewNow = new URLSearchParams(window.location.search).get('previewNow');
      if (previewNow) {
        const simulated = new Date(previewNow);
        if (!Number.isNaN(simulated.getTime())) return simulated;
      }
    } catch (_error) {}
    return realNow;
  }
  window.__minkaNow = g_now;
  function __gScheduleFingerprint(payload) {
    try {
      return JSON.stringify([
        getScheduleChannel(payload, 'radiographers'),
        getScheduleChannel(payload, 'radiologists'),
        payload.knownCarryovers || {}
      ]);
    } catch (_error) {
      return '';
    }
  }
  function __gHasAuth() {
    return !window.MinkaApi || !window.MinkaApi.getToken || !!window.MinkaApi.getToken();
  }
  function __gScheduleRetry(delayMs) {
    clearTimeout(__gInitRetryTimer);
    if (!__gHasAuth()) return;
    __gInitRetryTimer = setTimeout(function(){ g_init(0, true); }, delayMs);
  }

  // The Bolus sheet uses the last occurrence of a date, unlike the calendar.
  // Keep only the index for the current immutable roster.
  let indexedStore, workerIndex;
  function publishWorkerIndex() {
    if (!store || window.parent === window) return;
    if (store !== indexedStore) {
      workerIndex = {};
      for (const days of Object.values(store)) {
        if (!Array.isArray(days)) continue;
        for (const day of days) {
          if (!day?.date || !Array.isArray(day.workers)) continue;
          const seen = new Set(), names = [];
          for (const worker of day.workers) {
            if (!worker?.name || seen.has(worker.name)) continue;
            seen.add(worker.name);
            names.push(String(worker.name).trim());
          }
          workerIndex[day.date] = names;
        }
      }
      indexedStore = store;
    }
    window.parent.postMessage({ type: 'mk_workers_index', data: workerIndex }, window.location.origin);
  }

  // The receiving shell can start after a fast calendar. This listener belongs
  // with the roster, independently of optional window drag/resize controls.
  window.addEventListener('message', e => {
    if (e.origin === location.origin && e.source === window.parent &&
        e.data?.type === 'mk_request_workers_index' && window.__grafiksStore) publishWorkerIndex();
  });

  function finishLiveSchedule(remoteFingerprint) {
    window.__gDataLoaded = true;
    __gCacheRendered = true;
    __gLastFreshAt = Date.now();
    __gLastRemoteFingerprint = remoteFingerprint;
    clearTimeout(__gInitRetryTimer);
    ensureLiveUpdates();
    if (window.__nsKv) window.__nsKv.startPolling();
  }

  // The list is hidden during parsing. Build it with the final styles and
  // synchronous decorators in place, not once for each partial stylesheet set.
  const rosterParsed = document.readyState === 'loading'
    ? new Promise(resolve => document.addEventListener('readystatechange', resolve, { once: true }))
    : null;

  function setDutyDay() {
    // Our shift "day" changes at 08:00 (not at midnight).
    // Before 08:00, we still consider the active shift to belong to the previous calendar day.
    const _now = g_now();
    const effective = new Date(_now);
    if (effective.getHours() < 8) effective.setDate(effective.getDate() - 1);
    g_todayStr = `${String(effective.getDate()).padStart(2,'0')}.${String(effective.getMonth()+1).padStart(2,'0')}.${effective.getFullYear()}`;
    window.__g_todayStr = g_todayStr;
  }

  function showRoster(payload, loader, { refresh = false, firstPaint = false } = {}) {
    completeRoster(store, storeRad, deptDays);
    window.__grafiksStore = store;
    window.__grafiksStoreRad = storeRad;
    // Signal search that worker data is now available
    document.dispatchEvent(new CustomEvent('minka:storeReady'));
    publishWorkerIndex();
    const selectedBeforeRefresh = refresh ? normalizeDateStr(activeDateStr || '') : '';
    const picker = document.getElementById('grafiks-monthPicker');
    activeMonth = '';
    const months = getAllMonths();
    const requestedMonth = resolveRequestedMonth(payload);
    picker.innerHTML = months.map(m => {
      const isCur = sameMonthYear(parseMonthYearKey(m), requestedMonth);
      if (isCur) { activeMonth = m; window.__activeMonth = m; }
      return `<option value="${m}" ${isCur ? 'selected' : ''}>${m.replace(/\s+\d{4}\s*$/, '').toUpperCase()}</option>`;
    }).join('');
    if (!activeMonth && months.length > 0) { activeMonth = months[0]; window.__activeMonth = months[0]; }
    document.dispatchEvent(new CustomEvent('minka:monthReady', { detail: { month: activeMonth } }));
    g_sizeMonthPicker();
    if (loader) hideGrafiksLoader(loader);
    g_renderMonth();
    const selectedMonth = selectedBeforeRefresh && g_getMonthForDate(selectedBeforeRefresh);
    const selectedStillExists = !!selectedMonth;
    if (selectedStillExists && selectedMonth !== activeMonth) {
      activeMonth = selectedMonth;
      window.__activeMonth = selectedMonth;
      picker.value = selectedMonth;
      g_renderMonth();
    }
    const currentDays = getMergedDays(activeMonth);
    const todayExists = currentDays.some(day => day.date === g_todayStr);
    const firstDate = currentDays[0]?.date || null;
    g_selectDay(selectedStillExists ? selectedBeforeRefresh : (todayExists ? g_todayStr : firstDate));
    g_updateLive(firstPaint);
    revealGrafiksApp();
    notifyHostAppReady();
  }

  function restoreRoster(cached, loader, firstPaint) {
    setDutyDay();
    window.MinkaKnownCarryovers.setKnownCarryovers(cached.knownCarryovers);
    store = normalizeStoreKeys(getScheduleChannel(cached, 'radiographers'));
    storeRad = normalizeStoreKeys(getScheduleChannel(cached, 'radiologists'));
    prepareRoster(store, storeRad);
    // Compare the unpatched inputs with the live response before touching the DOM again.
    const inputs = firstPaint ? JSON.stringify([store, storeRad, cached.knownCarryovers, deptDays, g_todayStr]) : '';
    showRoster(cached, loader, { firstPaint });
    __gCacheRendered = true;
    ensureLiveUpdates();
    return inputs;
  }

  let scheduleRevision = '', refreshAfterLoad = false;
  document.addEventListener('rg:change', e => {
    if (e.detail !== 'schedule' || IS_RAD || document.hidden) return;
    if (__gInitBusy) refreshAfterLoad = true;
    else g_init(0,true);
  });
  async function g_init(retryCount, refreshOnly) {
    retryCount = retryCount || 0;
    if (!__gHasAuth()) {
      clearTimeout(__gInitRetryTimer);
      return;
    }
    if (window.__gDataLoaded && !refreshOnly) return;
    if (__gInitBusy) return;
    __gInitBusy = true;
    const loader = document.getElementById('grafiks-loader');
    let timeoutId = null;
    try {
      if (loader && retryCount > 0) {
        const loaderText = loader.querySelector('div[style*="letter-spacing"]');
        if (loaderText) loaderText.textContent = `Mēģinu vēlreiz... (${retryCount})`;
      }
      const conditional = refreshOnly && !IS_RAD && window.__gDataLoaded && scheduleRevision &&
        Date.now() - deptFetchedAt < 15 * 60 * 1000;
      const path = conditional ? SCHEDULE_PATH + '?rev=' + encodeURIComponent(scheduleRevision) : SCHEDULE_PATH;
      let incomingRevision = '';
      const cachedAtStart = refreshOnly ? null : readCachedSchedule();
      let painted = '';
      const deptLoad = fetchDeptDoctors();
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const requestTimeoutMs = 60000;
      timeoutId = controller ? setTimeout(() => controller.abort(), requestTimeoutMs) : null;
      const live = (window.MinkaApi
        ? window.MinkaApi.apiFetch(path, { signal: controller ? controller.signal : undefined })
        : fetch(API_URL + '?_=' + Date.now(), { cache: 'no-store', signal: controller ? controller.signal : undefined }))
        .then(async r => {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          incomingRevision = r.headers?.get?.('x-rg-revision') || '';
          if (conditional && r.status === 204 && incomingRevision === scheduleRevision) return null;
          const data = await r.json();
          if (!data.knownCarryovers || typeof data.knownCarryovers !== 'object' || Array.isArray(data.knownCarryovers)) throw new Error('Schedule exceptions unavailable');
          await deptLoad;
          return data;
        });
      let liveReady = false;
      live.then(() => { liveReady = true; }, () => {});
      if (rosterParsed) await rosterParsed;
      // Let an already queued live response win before painting the cached day.
      if (document.documentElement.hasAttribute('data-rg-root') && !liveReady && cachedAtStart?.knownCarryovers && !__gCacheRendered)
        await new Promise(resolve => setTimeout(resolve, 0));
      if (!__gHasAuth()) return;
      // A cache is only a first paint, never a reason to give the live request a
      // shorter deadline. The old 5 s deadline meant a normal profile with a
      // cache repeatedly aborted the Sheets proxy while an incognito profile
      // (no cache, 60 s deadline) received the edited roster.
      if (!liveReady && cachedAtStart && cachedAtStart.knownCarryovers && !__gCacheRendered && !refreshOnly) {
        try {
          painted = restoreRoster(cachedAtStart, loader, true);
        } catch (cacheError) {
          console.warn('Cached schedule first paint failed:', cacheError);
        }
      }

      // The timeout stays armed through the body read (cleared in finally).
      const d = await live;
      if (!__gHasAuth()) return;
      if (d === null) {
        __gLastFreshAt = Date.now();
        clearTimeout(__gInitRetryTimer);
        return;
      }
      const remoteFingerprint = __gScheduleFingerprint(d) + '|' + JSON.stringify(deptDays);
      // Background freshness checks are intentionally cheap. Waiting for a
      // small fetch is asynchronous and does not block painting; the expensive
      // part was rebuilding every card even when the response was identical.
      // Once the first live response has been rendered, unchanged schedules
      // only advance the freshness timestamp and leave the DOM untouched.
      if (window.__gDataLoaded && __gLastRemoteFingerprint && remoteFingerprint === __gLastRemoteFingerprint) {
        scheduleRevision = incomingRevision;
        __gLastFreshAt = Date.now();
        clearTimeout(__gInitRetryTimer);
        return;
      }
      window.MinkaKnownCarryovers.setKnownCarryovers(d.knownCarryovers);
      const cachedBeforeRefresh = cachedAtStart || readCachedSchedule();
      setDutyDay();
      const fresh = mergeCachedDutyMonths(
        getScheduleChannel(d, 'radiographers'),
        getScheduleChannel(cachedBeforeRefresh, 'radiographers'),
        g_todayStr
      );
      const freshRad = mergeCachedDutyMonths(
        getScheduleChannel(d, 'radiologists'),
        getScheduleChannel(cachedBeforeRefresh, 'radiologists'),
        g_todayStr
      );
      prepareRoster(fresh, freshRad);
      writeCachedSchedule({ ...d, radiographers: fresh, radiologists: freshRad });
      // Same effective inputs before the remaining deterministic patches:
      // retain the displayed stores, fatigue cache, selection and live timers.
      if (painted && painted === JSON.stringify([fresh, freshRad, d.knownCarryovers, deptDays, g_todayStr])) {
        scheduleRevision = incomingRevision;
        finishLiveSchedule(remoteFingerprint);
        return;
      }
      store = fresh;
      storeRad = freshRad;
      showRoster(d, loader, { refresh: true });
      scheduleRevision = incomingRevision;
      finishLiveSchedule(remoteFingerprint);
    } catch(e) {
      console.warn('g_init retry:', e);
      const loader = document.getElementById('grafiks-loader');
      const cached = readCachedSchedule();
      if (cached && cached.knownCarryovers) {
        if (__gCacheRendered) {
          __gScheduleRetry(60000);
          return;
        }
        try {
          restoreRoster(cached, loader, false);
          if (window.__nsKv) window.__nsKv.startPolling();
          __gScheduleRetry(60000);
          return;
        } catch(_) {}
      }
      if (retryCount < 2) {
        const delay = 2500 * (retryCount + 1);
        if (loader) { const t = loader.querySelector('[style*="letter-spacing"]'); if(t) t.textContent = 'Savienojuma kļūda, mēģinu... (' + (retryCount+1) + '/2)'; }
        setTimeout(function(){ g_init(retryCount + 1); }, delay);
      } else {
        // Quick retries exhausted (typical PWA cold start: window opens
        // before Wi-Fi is back). Keep retrying in the background instead of
        // dying — the previous dead-end left a blank page until manual
        // refresh, because the error screen lives in a hidden loader.
        __gScheduleRetry(20000);
        if (!__gInitToasted && typeof _mkToast === 'function') {
          __gInitToasted = true;
          _mkToast('Grafiku pagaidām nevar ielādēt — mēģinu automātiski', 'error');
        }
      }
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      __gInitBusy = false;
      if (refreshAfterLoad) { refreshAfterLoad = false; g_init(0,true); }
    }
  }

  // Night orders and the minute header need no wake-ups in a hidden PWA.
  function visibleInterval(callback, ms) {
    let timer;
    function sync() {
      if (document.hidden) {
        clearInterval(timer);
        timer = undefined;
      } else if (timer === undefined) {
        timer = setInterval(callback, ms);
        callback();
      }
    }
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  let pollVisibleCoffee;
  document.addEventListener('rg:change', e => {
    if (e.detail === 'resume' || e.detail?.startsWith('coffee:')) pollVisibleCoffee?.(e.detail);
  });
  function ensureLiveUpdates() {
    if (window.__minkaLiveStarted) return;
    window.__minkaLiveStarted = true;
    let resumePaintTimer = 0;
    let liveTimer = 0, refreshTimer = 0;
    function syncLiveTimers() {
      if (document.hidden) {
        clearInterval(liveTimer);
        clearInterval(refreshTimer);
        liveTimer = refreshTimer = 0;
      } else if (!liveTimer) {
        liveTimer = setInterval(() => g_updateLive(), 1000);
        refreshTimer = setInterval(revalidate, 30000);
      }
    }
    syncLiveTimers();
    // The schedule itself is small, but it may be edited while this installed
    // PWA stays open for days. Revalidate quietly every two minutes; the current
    // cards remain mounted until a complete response is ready.
    function revalidate() {
      pollVisibleCoffee?.();
      if (!document.hidden && Date.now() - __gLastFreshAt >= 120000) g_init(0, true);
    }
    document.addEventListener('visibilitychange', function() {
      syncLiveTimers();
      if (!document.hidden) pollVisibleCoffee?.();
      clearTimeout(resumePaintTimer);
      // Let Chrome paint the restored window and accept input before the full
      // calendar refresh. This matters on throttled/low-end workstations.
      if (!document.hidden) resumePaintTimer = setTimeout(function(){
        resumePaintTimer = 0;
        g_updateLive(true);
        if (Date.now() - __gLastFreshAt >= 60000) g_init(0, true);
      }, 220);
    }, { passive: true });
  }

  function g_scrollCal(dir) { document.getElementById('grafiks-scroller').scrollBy({ left: dir * 200, behavior: 'smooth' }); }
  function g_toggleView() { isGridView = !isGridView; document.getElementById('grafiks-viewIcon').innerText = isGridView ? 'format_list_bulleted' : 'grid_view'; g_updateList(); }

  function g_renderMonth() {
    const scroller = document.getElementById('grafiks-scroller');
    scroller.innerHTML = "";

    if (!activeMonth) return;

    // Parse activeMonth like "FEBRUĀRIS 2026" / "MARTS 2026"
    const lower = String(activeMonth || '').toLowerCase().trim();
    const yearMatch = lower.match(/(20\d{2})/);
    let year = yearMatch ? parseInt(yearMatch[1], 10) : (new Date()).getFullYear();

    const monthToken = (lower.split(/\s+/)[0] || '').replace(/[^a-zāčēģīķļņōŗšūž]/g, '');

    const monthMap = {
      'janvāris': 0, 'janvaris': 0,
      'februāris': 1, 'februaris': 1,
      'marts': 2,
      'aprīlis': 3, 'aprilis': 3,
      'maijs': 4,
      'jūnijs': 5, 'junijs': 5,
      'jūlijs': 6, 'julijs': 6,
      'augusts': 7,
      'septembris': 8,
      'oktobris': 9,
      'novembris': 10,
      'decembris': 11
    };

    let monthIndex = monthMap[monthToken];

    // Fallback: derive month/year from first merged day if parsing failed
    if (monthIndex === undefined || monthIndex === null) {
      const mergedDays = getMergedDays(activeMonth);
      if (mergedDays.length && mergedDays[0]?.date) {
        const parts = mergedDays[0].date.split('.').map(Number);
        if (parts.length === 3) {
          monthIndex = parts[1] - 1;
          year = parts[2];
        }
      } else {
        const now = new Date();
        monthIndex = now.getMonth();
        year = now.getFullYear();
      }
    }

    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${String(d).padStart(2,'0')}.${String(monthIndex+1).padStart(2,'0')}.${year}`;
      const dateObj = new Date(year, monthIndex, d);
      const weekday = dateObj.toLocaleDateString('lv', { weekday: 'narrow' });

      const dow = dateObj.getDay(); // 0=Sun, 6=Sat
      const isWeekend = (dow === 0 || dow === 6);

      const holiday = MinkaLvHolidays.get(dateStr);
      const isHoliday = !!(holiday && holiday.free);

      const div = document.createElement('div');
      let pillClass = 'pill';
      if (dateStr === g_todayStr) pillClass += ' today-pill';
      if (isHoliday) pillClass += ' holiday-pill';
      else if (isWeekend) pillClass += ' weekend-pill';
      div.className = pillClass;
      div.id = 'p-' + dateStr.replace(/\./g, '-');
      const pick = () => {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') {
          document.activeElement.blur();
        }
        g_selectDayHeld(dateStr);
      };
      // A mouse press already picks the day: it is drawn while the button is
      // still on its way up, 80–150 ms sooner than on click. The strip has no
      // mouse dragging (the wheel scrolls it), so a press always means this day.
      // Touch and pen keep the click: a finger scrolls the strip.
      div.onpointerdown = (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        div.__mkPressedAt = performance.now();
        pick();
      };
      div.onclick = () => {
        // The click that ends that press: the day is already there.
        if (div.__mkPressedAt && performance.now() - div.__mkPressedAt < 1000) { div.__mkPressedAt = 0; return; }
        pick();
      };

      div.innerHTML = `<span class="weekday">${weekday}</span><span>${d}</span>`;
      scroller.appendChild(div);
    }
  }


  function normalizeDateStr(dateStr){
    const m = String(dateStr || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if(!m) return String(dateStr || '').trim();
    const dd = String(parseInt(m[1],10)).padStart(2,'0');
    const mm = String(parseInt(m[2],10)).padStart(2,'0');
    return `${dd}.${mm}.${m[3]}`;
  }

  /* A day switch is shown in one piece. RG Engine prepares the days next to the shown one while the
     page is idle (their cards built apart, their pictures fetched and decoded, nothing shown), and the
     list is morphed in place (js/rg-engine.js): a prepared day, or one already shown complete in this
     session, is drawn at once in the frame of the click. Only a day that was not prepared (a jump in
     the mini calendar) is held: the old day stays on screen (a View Transition on the calendar
     element where the browser has it, else on the document, with no animation) until the new day's
     card effects, decorations and emoji pictures are ready, at most DAY_HOLD_MS.
     Only for days a person picks (a day pill, the mini calendar); data refreshes and the automatic
     step at a shift's end call g_selectDay() directly, as before, because their next lines read the
     new day at once. */
  const DAY_HOLD_MS = 300;
  let g_dayVT = null;
  // Something on the new day's cards still on its way: an effect or lens not
  // set yet, a decoration's effect, a picture not loaded, an emoji still frame.
  const DAY_FX = /\bmk-fx-(dither|pic|xray|focus|split|poster|mosaic|bricks|lines|led|pixelate|cmyk|riso|pointillism|heatmap|threshold|outline|posterize|halftone|duotone|ascii)\b/;
  function g_dayMissing() {
    const F = window.MinkaEmojiFilm;
    const cards = document.querySelectorAll('#grafiks-list .card[data-worker], #radiographers-duty [data-worker], #radiologists-duty [data-worker]');
    for (const card of cards) {
      if (DAY_FX.test(card.className) && !card.style.getPropertyValue('--mk-skin-dither')) return true;
      if (/\bmk-fx-(focus|split)\b/.test(card.className) && card.querySelector(':scope > .mk-wf-background') && !card.style.getPropertyValue('--mk-skin-focus')) return true;
      for (const img of card.querySelectorAll('img')) {
        if (!img.complete || !img.naturalWidth) return true;
        if (img.dataset.mkDitherDecor && !img.style.getPropertyValue('content')) return true;
      }
      if (F) for (const el of card.querySelectorAll('.mk-emoji-side, .mk-mid-person-emoji, .mk-mid-meta-emoji-fly')) {
        if (!F.staticSrc((el.textContent || '').trim())) continue;
        const box = el.querySelector('.mk-emoji-film-box');
        if (!box || box.style.visibility === 'hidden') return true;
      }
    }
    return false;
  }
  function g_dayReady() {
    const D = window.MinkaDither;
    // No animation frames run while the switch is held: do the frame-batched
    // work (card effects, decorations, emoji still frames) right now.
    try { if (D && D.flush) D.flush(); } catch (_e) {}
    try { if (window.MinkaEmojiFilm && window.MinkaEmojiFilm.apply) window.MinkaEmojiFilm.apply(); } catch (_e) {}
    // Usually everything is there already: show the new day at once.
    if (!g_dayMissing()) return Promise.resolve();
    const until = performance.now() + DAY_HOLD_MS;
    return new Promise(resolve => {
      const check = () => {
        try { if (D && D.flush) D.flush(); } catch (_e) {}
        if (!g_dayMissing() || performance.now() >= until) resolve();
        else setTimeout(check, 12);
      };
      setTimeout(check, 12);
    });
  }
  // Days already shown complete in this session (at this window width): their
  // pictures are all in memory, so they switch at once, with no hold at all.
  const g_dayComplete = new Set();
  function rememberDay(set, key) {
    // At most three months of date/width hints per set. Older entries
    // fall back to the usual image readiness check.
    set.delete(key);
    set.add(key);
    if (set.size > 96) set.delete(set.values().next().value);
  }
  // the width read once and on resize: reading it in the click forced a style pass of the half-built day
  // A synthetic resize runs in the middle of header assembly. Do not
  // synchronously lay out the document to key the neighbour-day cache.
  let g_viewW = window.innerWidth;
  function readViewport() { g_viewW = document.documentElement.clientWidth; }
  function queueViewport() {
    if (window.MkFrame) MkFrame.measure(readViewport);
    else requestAnimationFrame(readViewport);
  }
  queueViewport();
  window.addEventListener('resize', queueViewport);
  const g_dayKey = date => normalizeDateStr(date) + '|' + g_viewW;
  function g_noteDayComplete(date) {
    requestAnimationFrame(() => {
      if (normalizeDateStr(activeDateStr) === normalizeDateStr(date) && !g_dayMissing()) rememberDay(g_dayComplete, g_dayKey(date));
    });
  }
  // Days next to the shown one, built apart while idle; their pictures fetched and decoded.
  let g_preparing = false;
  const g_dayPrepared = new Set();
  function g_prepareDay(date) {
    const key = g_dayKey(date);
    if (g_dayPrepared.has(key) || g_dayComplete.has(key)) return;
    const was = activeDateStr, wasWin = window.__activeDateStr;
    let frag = null;
    try { activeDateStr = date; window.__activeDateStr = date; g_preparing = true; frag = g_updateList(); }
    catch (_e) { frag = null; }
    finally { g_preparing = false; activeDateStr = was; window.__activeDateStr = wasWin; }
    if (!frag || !frag.querySelectorAll) return;
    const urls = new Set(), F = window.MinkaEmojiFilm;
    frag.querySelectorAll('img[src]').forEach(img => urls.add(img.getAttribute('src')));
    frag.querySelectorAll('[style*="url("]').forEach(el => { for (const m of el.getAttribute('style').matchAll(/url\((['"]?)(.*?)\1\)/g)) urls.add(m[2]); });
    if (F && F.staticSrc) frag.querySelectorAll('.mk-emoji-side, .mk-mid-person-emoji, .mk-mid-meta-emoji-fly').forEach(el => { const u = F.staticSrc((el.textContent || '').trim()); if (u) urls.add(u); });
    Promise.all(RGEngine.decode([...urls])).then(() => rememberDay(g_dayPrepared, key));
  }
  let g_prepareToken = 0;
  function g_prepareAround(date) {
    const token = ++g_prepareToken;
    const p = String(normalizeDateStr(date)).split('.').map(Number);
    if (p.length !== 3) return;
    [1, -1].forEach(delta => {
      const d = new Date(p[2], p[1] - 1, p[0] + delta);
      const ds = String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
      RGEngine.idle(() => { if (token === g_prepareToken && !document.hidden) g_prepareDay(ds); }, 3000);
    });
  }
  // What the frame-batched modules would do in the next frame, done now: the new day's first frame
  // already has its card effects, decorations and emoji still frames.
  function g_dayFxNow() {
    try { if (window.MinkaDither && window.MinkaDither.flush) window.MinkaDither.flush(); } catch (_e) {}
    try { if (window.MinkaEmojiFilm && window.MinkaEmojiFilm.apply) window.MinkaEmojiFilm.apply(); } catch (_e) {}
  }
  function g_selectDayHeld(date) {
    const root = document.documentElement;
    const key = g_dayKey(date);
    // The day strip answers at once, apart from the cards: the pill and its drop (mk-header-flow.js) move before the
    // cards are worked out, and before a hold takes its picture (it kept the old day's selector up: the user).
    const pillNow = document.getElementById('p-' + String(normalizeDateStr(date) || '').replace(/\./g, '-')), pillWas = document.querySelector('.pill.active');
    if (pillNow && pillWas !== pillNow) { if (pillWas) pillWas.classList.remove('active'); pillNow.classList.add('active'); if (window.mkHxFlow && window.mkHxFlow.now) window.mkHxFlow.now(); }
    // Phones switch at once: the hold kept the old day's snapshot (and the old
    // pill highlight) on screen while pictures came over the mobile network, so
    // a tap looked ignored, and full-screen snapshots are heavy for a phone GPU.
    const app = document.getElementById('grafiks-app');
    const vtHost = app && typeof app.startViewTransition === 'function' ? app : (typeof document.startViewTransition === 'function' ? document : null);
    if (!vtHost || document.hidden || root.classList.contains('mk-schedule-booting')
      || root.classList.contains('mk-mobile-shell') || g_dayComplete.has(key) || g_dayPrepared.has(key)) {
      if (g_dayVT) { try { g_dayVT.skipTransition(); } catch (_e) {} }
      g_selectDay(date);
      g_dayFxNow();
      g_noteDayComplete(date);
      g_prepareAround(date);
      return;
    }
    // A newer click wins: the previous hold ends at once.
    if (g_dayVT) { try { g_dayVT.skipTransition(); } catch (_e) {} }
    root.classList.add('mk-day-vt');
    const vt = g_dayVT = vtHost.startViewTransition(() => { g_selectDay(date); return g_dayReady(); });
    // skipTransition rejects ready even when the update and finished succeed.
    // A newer selection or the timeout may cancel this snapshot normally.
    vt.ready.catch(error => { if (error.name !== 'AbortError') throw error; });
    // A held switch must never outlive its hold: while the transition lives, its
    // layer takes every touch, so a stuck one reads as a frozen app. Past the
    // hold plus a generous margin it is cut and the new day shows at once.
    const vtGuard = setTimeout(() => { try { vt.skipTransition(); } catch (_e) {} }, DAY_HOLD_MS + 1200);
    vt.finished.catch(() => {}).then(() => {
      clearTimeout(vtGuard);
      if (g_dayVT !== vt) return;
      g_dayVT = null;
      root.classList.remove('mk-day-vt');
      g_noteDayComplete(date);
      g_prepareAround(date);
    });
  }
  function g_selectDay(date) {
    const dayPerfStartedAt = (window.__minkaMeasureDaySwitches || G_DAY_PERF_ENABLED)
      ? performance.now()
      : 0;
    const prevDate = normalizeDateStr(activeDateStr);
    date = normalizeDateStr(date);
    if(!date) return;
    window.__minkaUiBusyUntil = Date.now() + 650;
    activeDateStr = date;
    window.__activeDateStr = date;
    try{window.dispatchEvent(new CustomEvent('daySelected', {detail:{date}}))}catch(e){}
    const safeId = 'p-' + date.replace(/\./g, '-');
    const previousPill = document.querySelector('.pill.active');
    if (previousPill && previousPill.id !== safeId) previousPill.classList.remove('active');
    const p = document.getElementById(safeId);
    if(p) {
      p.classList.add('active');
      // The work PCs already use the low-spec profile. A scripted smooth
      // scroll competes with the roster rebuild on the same interaction and
      // makes an otherwise quick day change feel sticky. Keep the animated
      // centering on capable machines, but make the selected pill immediate on
      // older hardware.
      // scrollIntoView forces a synchronous layout. Running it here meant that
      // layout was computed for the roster that g_updateList() throws away a
      // fraction of a millisecond later — the work was paid for and then
      // discarded. Centering the pill needs nothing from this task, so do it in
      // the next frame, where the layout has to be produced anyway.
      const centerSelectedDay = () => {
        if (!p.isConnected || !p.classList.contains('active')) return;   // a newer click won
        const isHx = document.documentElement.classList.contains('mk-hx');
        if (isHx && p.parentElement) {
          const s = p.parentElement.getBoundingClientRect(), r = p.getBoundingClientRect();
          if (r.left >= s.left && r.right <= s.right && r.width > 0) return;
        }
        p.scrollIntoView({
          // Galvene X: the strip only moves when the day would leave the view,
          // so the pill that was clicked stays under the pointer.
          inline: isHx ? 'nearest' : 'center',
          behavior: document.documentElement.classList.contains('mk-low-spec') ? 'auto' : 'smooth',
          block: 'nearest'
        });
      };
      if (window.MkFrame) MkFrame.fit(centerSelectedDay, 0);
      else requestAnimationFrame(centerSelectedDay);
    }
    const dateTitle = document.getElementById('grafiks-dateTitle');
    if (dateTitle) dateTitle.textContent = date;
    g_applyTodayUI();
    // Per-phase timings, so "the day switch is slow" can always be pinned on a
    // specific call instead of guessed at. Same flag as the totals below.
    const phaseMark = dayPerfStartedAt ? () => performance.now() : () => 0;
    const tScrollDone = phaseMark();
    g_updateList();
    const tListDone = phaseMark();
    g_updatePanelsForDate();
    initialCardsDecorated = !!window.__fatigue;
    const tPanelsDone = phaseMark();
    g_adjustDutyNameFontSize();
    const tFontDone = phaseMark();
    // Only returning to today needs a fresh live strip. Browsing any other
    // date skips the roster scan and ruler/chart work entirely.
    if (date === g_todayStr && prevDate !== date) {
      // The first roster already paints the live strip synchronously. Keep
      // the fallback for a throttled refresh or a manual return to today.
      const paint = __minkaLastLiveHeavyPaint;
      requestAnimationFrame(() => {
        if (activeDateStr === date && __minkaLastLiveHeavyPaint === paint) g_updateLive(true);
      });
    }
    // once, after the frame: coffee (notifyCoffeeChanged) and fatigue (rg:patched) post their own changes; the
    // 40 ms one of three polls ran before the day's frame on a slow PC
    setTimeout(() => { try { window.__minkaPostAssistantState && window.__minkaPostAssistantState(); } catch(e) {} }, 280);

    const isToday = (date === g_todayStr);
    const nextBoxes = document.querySelectorAll('.next-box');
    nextBoxes.forEach(box => {
      if (isToday) box.classList.remove('hidden');
      else box.classList.add('hidden');
    });

    if (dayPerfStartedAt) {
      const sample = {
        from: prevDate,
        to: date,
        syncMs: +(performance.now() - dayPerfStartedAt).toFixed(2),
        headMs: +(tScrollDone - dayPerfStartedAt).toFixed(2),
        listMs: +(tListDone - tScrollDone).toFixed(2),
        panelsMs: +(tPanelsDone - tListDone).toFixed(2),
        fontMs: +(tFontDone - tPanelsDone).toFixed(2),
        frameMs: null
      };
      (window.__minkaDaySwitchMetrics ||= []).push(sample);
      requestAnimationFrame(() => {
        sample.frameMs = +(performance.now() - dayPerfStartedAt).toFixed(2);
        document.documentElement.dataset.minkaDayPerf = JSON.stringify(window.__minkaDaySwitchMetrics.slice(-20));
      });
    }
    g_warmNeighbourFatigue(date);
  }

  // The sleep model is the single most expensive piece of a day switch (it
  // ran for every person in the click, ~half the roster's build time), and
  // it is cached per person and day. The days people step to next are almost
  // always the two beside this one, so their scores are computed here, in
  // idle time, one person per slice, and the click then finds them ready.
  let g_fatigueWarmToken = 0, g_fatigueWarmTimer = 0, g_fatigueWarmIdle = 0;
  function g_warmNeighbourFatigue(dateStr) {
    const token = ++g_fatigueWarmToken;
    clearTimeout(g_fatigueWarmTimer); g_fatigueWarmTimer = 0;
    if (g_fatigueWarmIdle) {
      try { if ('cancelIdleCallback' in window) cancelIdleCallback(g_fatigueWarmIdle); else clearTimeout(g_fatigueWarmIdle); } catch (_e) {}
      g_fatigueWarmIdle = 0;
    }
    const parts = String(dateStr || '').split('.').map(Number);
    if (parts.length !== 3 || !window.__fatigue || typeof window.__fatigue.calculateFatigue !== 'function') return;
    const base = new Date(parts[2], parts[1] - 1, parts[0]);
    const queue = [];
    for (const delta of [1, -1]) {
      const d = new Date(base); d.setDate(d.getDate() + delta);
      const ds = String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
      let names = [];
      try { names = getWorkersForDateWithDate(store, ds).concat(getWorkersForDateWithDate(storeRad, ds)).map(w => w && w.name).filter(Boolean); } catch (_e) {}
      names.forEach(name => queue.push([name, ds]));
    }
    if (!queue.length) return;
    const schedule = () => {
      g_fatigueWarmIdle = ('requestIdleCallback' in window)
        ? requestIdleCallback(step, { timeout: 4000 })
        : setTimeout(() => step({ timeRemaining: () => 8, didTimeout: false }), 250);
    };
    const step = deadline => {
      g_fatigueWarmIdle = 0;
      if (token !== g_fatigueWarmToken) return;                 // a newer day was chosen
      // One person per idle slice unless the slice is generous; a click that
      // lands meanwhile waits for at most one score.
      do {
        const [name, ds] = queue.shift();
        try { window.__fatigue.calculateFatigue(name, ds); } catch (_e) {}
      } while (queue.length && deadline && !deadline.didTimeout && deadline.timeRemaining() > 12);
      if (queue.length) schedule();
    };
    // Let the switch itself paint (and its images decode) before warming.
    g_fatigueWarmTimer = setTimeout(() => { g_fatigueWarmTimer = 0; if (token === g_fatigueWarmToken) schedule(); }, 350);
  }

  function g_applyTodayUI(){
    const title = document.getElementById('grafiks-dateTitle');
    const tag = document.getElementById('grafiks-todayTag');
    const isToday = !!(g_todayStr && activeDateStr === g_todayStr);
    if(title) title.classList.toggle('is-today', isToday);
    if(tag) tag.hidden = !isToday;
    const progress = document.getElementById('shift-progress-wrap');
    if (progress) progress.hidden = !isToday;
  }

  function createDateFromDateTime(dateStr, timeStr) {
    const [day, month, year] = dateStr.split('.').map(Number);
    const [hours, minutes] = timeStr.split(':').map(Number);
    return new Date(year, month-1, day, hours, minutes, 0, 0);
  }

  function getDutyShiftHours(worker) {
    const effective = Number(worker && worker.__minkaDutyHours);
    return Number.isFinite(effective) && effective > 0 ? effective : parseShiftHours(worker && worker.shift);
  }

  function getDutyStartTime(worker) {
    return String(worker && worker.__minkaDutyStartTime || worker && worker.startTime || '');
  }

  function getDutyEndTime(worker) {
    return String(worker && worker.__minkaDutyEndTime || worker && worker.endTime || '');
  }

  function getDutyShiftType(worker) {
    return String(worker && worker.__minkaDutyType || worker && worker.type || '').toUpperCase();
  }

  function getDutyPeriod(worker) {
    const type=getDutyShiftType(worker);
    if(type==='NAKTS')return 'night';
    if(type==='DIENA')return 'day';
    const hours=getDutyShiftHours(worker);
    if(!(hours>0&&hours<24))return 'mixed';
    if(hours>=15)return 'night';
    const start=getDutyStartTime(worker),end=getDutyEndTime(worker);
    if(!/^\d{2}:\d{2}$/.test(start)||!/^\d{2}:\d{2}$/.test(end))return 'mixed';
    return end<=start?'night':'day';
  }

  // Compute real shift end — if endTime == startTime or end <= start,
  // use shift duration (hours) instead of blindly adding +1 day.
  function getShiftEnd(worker, dateStr, knownStart) {
    const startTime = getDutyStartTime(worker);
    const endTime = getDutyEndTime(worker);
    if (!startTime || !endTime) return null;
    const start = knownStart || createDateFromDateTime(dateStr, startTime);
    const shiftHours = getDutyShiftHours(worker);
    if (shiftHours >= 15 && shiftHours < 24) {
      // Hospital rule: the long evening shifts shown as 15h/16h always belong
      // to the current shift-day and finish at 08:00 the following morning.
      const fixedMorningEnd = new Date(start);
      fixedMorningEnd.setDate(fixedMorningEnd.getDate() + 1);
      fixedMorningEnd.setHours(8, 0, 0, 0);
      return fixedMorningEnd;
    }
    let end = createDateFromDateTime(dateStr, endTime);
    if (end <= start) {
      // end is next day (night shift) or bad data
      if (shiftHours > 0 && shiftHours < 24) {
        // Prefer the stored endTime + 1 day — DST-safe (avoids +1h drift on spring-forward)
        const candidate = new Date(end);
        candidate.setDate(candidate.getDate() + 1);
        const wallHours = (candidate - start) / 3600000;
        // Accept if within 2h of declared shift length (covers ±1h DST swing)
        if (Math.abs(wallHours - shiftHours) <= 2) {
          end = candidate;
        } else {
          // Fallback: add hours via setHours (also DST-aware)
          end = new Date(start);
          end.setHours(end.getHours() + Math.round(shiftHours));
        }
      } else {
        end.setDate(end.getDate() + 1);
      }
    } else if (shiftHours > 0 && shiftHours <= 12) {
      // Validate: if actual end-start gap > shift hours, trust shift hours
      // e.g. Ance has shift=8h but endTime=20:00 startTime=08:00 (12h gap) — use 8h
      const actualHours = (end - start) / 3600000;
      if (actualHours > shiftHours + 0.5) {
        end = new Date(start.getTime() + shiftHours * 3600000);
      }
    }
    return end;
  }

  function isWorkerActive(worker, dateStr, now) {
    const startTime = getDutyStartTime(worker);
    if (!startTime || !getDutyEndTime(worker)) return false;
    const start = createDateFromDateTime(dateStr, startTime);
    const end = getShiftEnd(worker, dateStr, start);
    if (!end) return false;
    return now >= start && now < end;
  }

  // Shift has completely ended (end time is in the past)
  function isWorkerShiftDone(worker, dateStr, now) {
    if (!getDutyStartTime(worker) || !getDutyEndTime(worker)) return false;
    const end = getShiftEnd(worker, dateStr);
    if (!end) return false;
    return now >= end;
  }

  // The known-carryover list and the generic morning-tail rule both live in
  // js/known-carryovers.js, so the schedule grid, the night split and the
  // 1st-of-month DOM cleanup all judge a tail the same way.
  function knownCarryovers() {
    return window.MinkaKnownCarryovers || null;
  }

  function isKnownSplitNightCarryover(worker, dateStr) {
    const api = knownCarryovers();
    if (!api) return false;
    const date = normalizeDateStr(dateStr || activeDateStr || window.__activeDateStr || '');
    return api.isKnownNightCarryover(worker && worker.name, parseShiftHours(worker && worker.shift), date);
  }

  function isPreviousShiftDayCarryover(worker, dateStr) {
    if (isKnownSplitNightCarryover(worker, dateStr)) return true;
    if (!worker) return false;
    // Explicitly inferred carryovers are authoritative. The duration guard
    // below only protects unmarked standalone shifts from heuristic matching.
    if (worker.__minkaCarryover === true) return true;
    if (!worker.startTime) return false;
    // A carryover is the leftover *fragment* of a night that began the day
    // before, so it is always shorter than a full shift. A 12h (or longer)
    // shift is a real standalone shift — most importantly a fresh evening
    // night on the 1st that follows a 24h the day before — and must never be
    // hidden, even if a continuation patch mistakenly flagged it.
    if (parseShiftHours(worker.shift) >= 12) return false;
    const hour = parseInt(String(worker.startTime).split(':')[0], 10);
    if (!Number.isFinite(hour) || hour >= 8) return false;
    const type = String(worker.type || '').toUpperCase();
    if (type === 'NAKTS' || type === 'DIENNAKTS' || worker.isNight === true) return true;
    // The row can also arrive typed as a day shift when the previous month is
    // no longer in the store and nothing could mark it. A short block that
    // ends exactly at the 08:00 roster rollover is a night tail regardless of
    // the type the sheet gave it — no day shift finishes when the day starts.
    const api = knownCarryovers();
    return !!(api && api.isMorningTailShift(worker));
  }

  function formatRemainingHHMMSS(ms) {
    if (ms < 0) return "00:00:00";
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2,'0')}:${minutes.toString().padStart(2,'0')}:${seconds.toString().padStart(2,'0')}`;
  }

  // The sync pipeline publishes new stores on changes. Cache only the
  // source rows, never the active-month priority or the carry-over verdict.
  const rosterDays = new WeakMap();
  function dayRows(source, dateStr) {
    if (!source || typeof source !== 'object') return [];
    let byDate = rosterDays.get(source);
    if (!byDate) {
      byDate = new Map();
      for (const [month, days] of Object.entries(source)) {
        if (!Array.isArray(days)) continue;
        const parsed = parseMonthYearKey(month);
        const seen = new Set();
        for (const day of days) {
          if (!day || seen.has(day.date)) continue;
          seen.add(day.date); // first row per sheet, as in Array.find
          if (!Array.isArray(day.workers)) continue;
          let matches = byDate.get(day.date);
          if (!matches) byDate.set(day.date, matches = []);
          matches.push({ month, parsed, workers: day.workers });
        }
      }
      rosterDays.set(source, byDate);
    }
    return byDate.get(dateStr) || [];
  }

  // The month grid needs exactly the selected sheet, including spillover rows.
  window.minkaSheetWorkers = function (month, dateStr, source) {
    for (const row of dayRows(source, dateStr)) if (row.month === month) return row.workers;
    return [];
  };

  function dayBuckets(source, dateStr) {
    const matches = dayRows(source, dateStr);
    if (matches.length <= 1) return matches;
    // The owning sheet wins, even if it is empty. Only a missing owner
    // permits merging previous sheets' trailing continuation columns.
    const parts = String(dateStr || '').split('.').map(Number);
    const owning = matches.filter(({parsed}) => parts.length === 3 &&
      parsed && parsed.month === parts[1] && parsed.year === parts[2]);
    const buckets = owning.length ? owning : matches;
    return buckets.slice().sort((a, b) => (b.month === activeMonth) - (a.month === activeMonth));
  }

  function getWorkersForDateWithDate(storeObj, dateStr) {
    const buckets = dayBuckets(storeObj, dateStr);
    // deduplicate by worker name (same worker cannot appear twice on same day)
    const seen = new Set();
    const out = [];
    buckets.forEach(b => {
      b.workers.forEach(w => {
        if (!isValidShift(w.shift)) return;
        if (isPreviousShiftDayCarryover(w, dateStr)) return;
        const key = String((w && w.name) || '').trim().toLowerCase();
        if (!key || seen.has(key)) return;
        seen.add(key);
        out.push({ ...w, date: dateStr });
      });
    });
    return out;
  }

  // The workshop needs the current shift, even when viewing another date.
  window.__minkaCurrentShiftNames = function() {
    if (!g_todayStr) return null;
    const now = g_now();
    return [store, storeRad].flatMap(source =>
      getWorkersForDateWithDate(source, g_todayStr)
        .filter(w => isWorkerActive(w, g_todayStr, now))
        .map(w => w.name));
  };

  // A compact, read-only roster for summaries that must outlive the visible
  // cards. The grid may hide a worker after their shift ends, but day totals
  // still include everybody assigned to the 08:00–08:00 duty window.
  window.__minkaGetDutyRosterForDate = function(dateStr) {
    const date = normalizeDateStr(dateStr || activeDateStr || window.__activeDateStr || '');
    if (!date) return [];
    const seen = new Set();
    const roster = [];
    const append = (source, role) => {
      getWorkersForDateWithDate(source, date).forEach(worker => {
        const name = String(worker && worker.name || '').trim();
        const key = workerIdentity(name);
        if (!name || seen.has(key)) return;
        seen.add(key);
        roster.push({ name, role });
      });
    };
    append(store, 'rg');
    append(storeRad, 'rd');
    return roster;
  };

  function getPrevDateStr(dateStr) {
    const [d, m, y] = dateStr.split('.').map(Number);
    const prevDate = new Date(y, m-1, d-1);
    return `${prevDate.getDate().toString().padStart(2,'0')}.${(prevDate.getMonth()+1).toString().padStart(2,'0')}.${prevDate.getFullYear()}`;
  }

  function getNextDateStr(dateStr) {
    const [d, m, y] = dateStr.split('.').map(Number);
    const nextDate = new Date(y, m - 1, d + 1);
    return `${nextDate.getDate().toString().padStart(2,'0')}.${(nextDate.getMonth()+1).toString().padStart(2,'0')}.${nextDate.getFullYear()}`;
  }

  function g_getMonthForDate(dateStr) {
    const normalized = normalizeDateStr(dateStr);
    const months = getAllMonths();
    const dateParts = normalized && normalized.split('.').map(Number);
    if (dateParts && dateParts.length === 3 && dateParts.every(Number.isFinite)) {
      const requestedMonth = dateParts[1];
      const requestedYear = dateParts[2];
      const exactMonth = months.find(function(month) {
        const parsed = parseMonthYearKey(month);
        return parsed && parsed.year === requestedYear && parsed.month === requestedMonth;
      });
      if (exactMonth) return exactMonth;
    }
    for (const month of months) {
      if (getMergedDays(month).some(day => normalizeDateStr(day.date) === normalized)) {
        return month;
      }
    }
    return '';
  }

  function g_selectDateWithMonthSync(dateStr) {
    const normalized = normalizeDateStr(dateStr);
    if (!normalized) return false;
    const targetMonth = g_getMonthForDate(normalized);
    if (!targetMonth) return false;
    if (targetMonth !== activeMonth) {
      activeMonth = targetMonth;
      window.__activeMonth = targetMonth;
      document.dispatchEvent(new CustomEvent('minka:monthReady', { detail: { month: activeMonth } }));
      const picker = document.getElementById('grafiks-monthPicker');
      if (picker) {
        picker.value = targetMonth;
        g_sizeMonthPicker();
      }
      g_renderMonth();
    }
    g_selectDay(normalized);
    return true;
  }

  function g_refreshTodayPill(previousToday, nextToday) {
    const previous = previousToday && document.getElementById('p-' + previousToday.replace(/\./g, '-'));
    const next = nextToday && document.getElementById('p-' + nextToday.replace(/\./g, '-'));
    if (previous && previous !== next) previous.classList.remove('today-pill');
    if (next) next.classList.add('today-pill');
  }

  function g_stepDay(dir) {
    const current = normalizeDateStr(activeDateStr || window.__activeDateStr || '');
    if (!current) return false;
    const target = dir < 0 ? getPrevDateStr(current) : getNextDateStr(current);
    return g_selectDateWithMonthSync(target);
  }

  function g_installMobileDaySwipe() {
    if (!document.documentElement.classList.contains('mk-mobile-shell')) return;
    if (window.__minkaDaySwipeInstalled) return;
    window.__minkaDaySwipeInstalled = true;

    const root = document.querySelector('.main-panel');
    const hint = document.getElementById('mobile-swipe-hint');
    if (!root) return;

    let startX = 0;
    let startY = 0;
    let startAt = 0;
    let tracking = false;

    function markHintUsed() {
      if (!hint) return;
      hint.classList.add('is-used');
      try { localStorage.setItem('minkaMobileDaySwipeSeen', '1'); } catch(_e) {}
    }

    if (hint) {
      try {
        if (localStorage.getItem('minkaMobileDaySwipeSeen') === '1') hint.classList.add('is-used');
      } catch(_e) {}
    }

    function shouldIgnoreTarget(target) {
      if (!target) return true;
      if (document.getElementById('nsOverlay')?.classList.contains('open')) return true;
      // Dienu lente pati ritinās horizontāli — vilkšana tur nedrīkst pārslēgt
      // dienu. Kartītes un mood ir parasts saturs: švīks pār tām maina dienu.
      return !!target.closest(
        'button, select, input, textarea, [contenteditable="true"], #miniCalPopup, #worker-modal, #full-list-modal, #nsPanel, .night-split-panel, .ns-cards-row, .month-select, #grafiks-scroller'
      );
    }

    root.addEventListener('touchstart', function(e) {
      if (!e.touches || e.touches.length !== 1) return;
      if (shouldIgnoreTarget(e.target)) {
        tracking = false;
        return;
      }
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      startAt = Date.now();
      tracking = true;
    }, { passive: true });

    root.addEventListener('touchend', function(e) {
      if (!tracking || !e.changedTouches || !e.changedTouches.length) return;
      tracking = false;
      if (Number(window.__minkaUiBusyUntil || 0) > Date.now()) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      const dt = Date.now() - startAt;
      if (dt > 700) return;
      if (Math.abs(dx) < 42) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.25) return;
      if (g_stepDay(dx < 0 ? 1 : -1)) markHintUsed();
    }, { passive: true });
  }

  // One pass per role and displayed month, including the original all-month
  // fallback. Store identity also covers department and continuation changes.
  const monthHours = new WeakMap();
  function monthHoursFor(source, month, name) {
    const target = String(name || '').trim();
    if (!source || !target) return 0;
    const key = month && source[month] ? month : null;
    let cached = monthHours.get(source);
    if (!cached || cached.key !== key) {
      const totals = new Map();
      for (const m of key ? [key] : safeKeys(source)) {
        const days = source[m];
        if (!Array.isArray(days)) continue;
        for (const day of days) {
          if (!Array.isArray(day?.workers)) continue;
          for (const item of day.workers) {
            const worker = String(item?.name || '').trim();
            if (worker) totals.set(worker, (totals.get(worker) || 0) + (parseShiftHours(item.shift) || 0));
          }
        }
      }
      cached = { key, totals };
      monthHours.set(source, cached);
    }
    return cached.totals.get(target) || 0;
  }

  function parseShiftHours(shiftValue) {
    const txt = String(shiftValue || '').trim();
    if (!txt) return 0;
    const m = txt.match(/(\d+(?:[.,]\d+)?)/);
    if (!m) return 0;
    return Math.round(parseFloat(m[1].replace(',', '.')) || 0);
  }

  const NIGHT_SPLIT_STORE_KEY = 'minkaNightSplitByDateV1';
  const NIGHT_SPLIT_ENDS = [
    { h: 7, m: 20, l: '07:20' },
    { h: 7, m: 30, l: '07:30' },
    { h: 8, m: 0, l: '08:00' }
  ];
  const NIGHT_SPLIT_COLORS = [
    { bg:'rgba(255,140,0,0.72)', accent:'#ffa032' },
    { bg:'rgba(0,170,255,0.68)', accent:'#1ec8ff' },
    { bg:'rgba(160,0,255,0.68)', accent:'#be50ff' },
    { bg:'rgba(0,220,80,0.68)', accent:'#00f064' },
    { bg:'rgba(255,30,90,0.68)', accent:'#ff3c6e' },
    { bg:'rgba(240,210,0,0.68)', accent:'#ffe628' },
    { bg:'rgba(0,210,190,0.68)', accent:'#00ebd7' },
    { bg:'rgba(255,80,200,0.68)', accent:'#ff6edc' }
  ];

  // The live tick reads this every few seconds and the store grows by a night
  // each day: parse only when the stored text changed. Writers pass fresh=true
  // and get their own copy to mutate.
  let nightSplitMapRaw = null, nightSplitMapParsed = {};
  function getNightSplitSavedMap(fresh) {
    try {
      const raw = localStorage.getItem(NIGHT_SPLIT_STORE_KEY);
      if (!fresh && raw === nightSplitMapRaw) return nightSplitMapParsed;
      const parsed = raw ? JSON.parse(raw) : {};
      const map = parsed && typeof parsed === 'object' ? parsed : {};
      if (!fresh) { nightSplitMapRaw = raw; nightSplitMapParsed = map; }
      return map;
    } catch(_e) {
      return {};
    }
  }

  function getNightSplitColorOrder(workers) {
    const used = [];
    return (Array.isArray(workers) ? workers : []).map(function(w) {
      const key = String((w && w.name) || '').trim().toUpperCase();
      let h = 0;
      for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) & 0x7fffffff;
      let idx = h % NIGHT_SPLIT_COLORS.length;
      for (let tries = 0; tries < NIGHT_SPLIT_COLORS.length; tries++) {
        if (used.indexOf(idx) === -1) break;
        idx = (idx + 1) % NIGHT_SPLIT_COLORS.length;
      }
      used.push(idx);
      return NIGHT_SPLIT_COLORS[idx];
    });
  }

  function getNightSplitWorkersForDate(dateStr) {
    const out = [];
    const seen = new Set();
    const stores = [store];
    stores.forEach(function(src) {
      Object.keys(src || {}).forEach(function(month) {
        const days = src[month];
        if (!Array.isArray(days)) return;
        days.forEach(function(day) {
          if (!day || day.date !== dateStr || !Array.isArray(day.workers)) return;
          day.workers.forEach(function(w) {
            const name = String((w && w.name) || '').trim();
            if (!name || seen.has(name)) return;
            if (isPreviousShiftDayCarryover(w, dateStr)) return;
            const sh = String((w && w.shift) || '').toUpperCase().trim();
            if (sh === 'N' || sh.indexOf('A') >= 0 || sh === 'B' || !sh || sh === '0') return;
            const hrs = getDutyShiftHours(w);
            if (hrs < 12) return;
            const dutyStart = getDutyStartTime(w);
            const sH = dutyStart ? parseInt(dutyStart.split(':')[0], 10) : -1;
            const tp = getDutyShiftType(w);
            let night = hrs >= 24 || tp === 'NAKTS' || tp === 'DIENNAKTS';
            if (!night && sH >= 0 && (sH >= 18 || sH <= 5)) night = true;
            if (!night && sH === -1 && hrs >= 12) night = true;
            if (!night) return;
            let fatigue = 50;
            try {
              if (window.__fatigue && typeof window.__fatigue.calculateFatigue === 'function') {
                const f = window.__fatigue.calculateFatigue(name);
                if (f && typeof f.score === 'number') fatigue = f.score;
              }
            } catch(_e) {}
            seen.add(name);
            out.push(Object.assign({}, w, { name, fs: fatigue }));
          });
        });
      });
    });
    out.sort(function(a, b) { return (b.fs || 0) - (a.fs || 0) || String(a.name).localeCompare(String(b.name)); });
    return out;
  }

  function getNightSplitPlan(dateStr) {
    if (IS_RAD) return null;                          // the radiographers' night plan only
    const workers = getNightSplitWorkersForDate(dateStr);
    if (!workers.length) return null;

    const saved = getNightSplitSavedMap()[dateStr];
    const order = Array.isArray(saved && saved.order) ? saved.order.map(function(v){ return String(v || '').trim(); }).filter(Boolean) : [];
    const startHour = typeof (saved && saved.sh) === 'number' && isFinite(saved.sh) ? saved.sh : 0;
    const savedEi = saved && typeof saved.ei === 'number' && (NIGHT_SPLIT_ENDS[saved.ei] || saved.ei >= 360 && saved.ei <= 540) ? saved.ei : 0;
    const endOpt = NIGHT_SPLIT_ENDS[savedEi] || { h: Math.floor(savedEi / 60), m: savedEi % 60 };   // the person's own end time: minutes after midnight

    let ordered = workers.slice();
    if (order.length) {
      const byName = new Map();
      ordered.forEach(function(w) { byName.set(String(w.name).trim(), w); });
      const next = [];
      order.forEach(function(name) {
        if (byName.has(name)) {
          next.push(byName.get(name));
          byName.delete(name);
        }
      });
      ordered = next.concat(Array.from(byName.values()));
    }

    const [dd, mm, yy] = String(dateStr || '').split('.').map(Number);
    if (!dd || !mm || !yy) return null;
    const start = new Date(yy, mm - 1, dd, 0, 0, 0, 0);
    if (startHour < 8) start.setDate(start.getDate() + 1);
    const midnight = new Date(start);
    const wholeMinutes = Math.round(startHour * 60);
    start.setMinutes(wholeMinutes);
    const end = new Date(start);
    end.setHours(endOpt.h, endOpt.m, 0, 0);
    if (end <= start) end.setDate(end.getDate() + 1);

    // Split wall-clock minutes like the Nakts panel (nightsplit.js calc), so on
    // DST nights both show the same boundaries (02:00–04:00 is then 3 h or 1 h).
    let endMinutes = endOpt.h * 60 + endOpt.m;
    if (end.getDate() !== start.getDate()) endMinutes += 1440;
    const totalMin = Math.max(1, endMinutes - wholeMinutes);
    const n = ordered.length;
    const base = Math.floor(totalMin / n);
    const rem = totalMin % n;
    let cursor = wholeMinutes;
    // A minute the March jump skips (03:40) counts from the jump (04:00), as in nightsplit.js nsMinMs.
    const atMinute = function(min) {
      const d = new Date(midnight); d.setMinutes(min);
      if (d.getHours() * 60 + d.getMinutes() !== min % 1440) d.setTime(d.getTime() - d.getMinutes() * 60000);
      return d;
    };
    const resolvedColors = getNightSplitColorOrder(ordered);
    const segments = ordered.map(function(w, index) {
      const segStart = atMinute(cursor);
      const len = base + (index < rem ? 1 : 0);
      cursor += len;
      const segEnd = atMinute(cursor);
      return {
        worker: w,
        name: String(w.name || ''),
        start: segStart,
        end: segEnd,
        color: resolvedColors[index] || NIGHT_SPLIT_COLORS[index % NIGHT_SPLIT_COLORS.length]
      };
    });

    return { start, end, segments };
  }

  function buildNightSplitGradient(segments, start, end) {
    if (!Array.isArray(segments) || !segments.length || !(start instanceof Date) || !(end instanceof Date)) return '';
    const total = Math.max(1, end - start);
    const stops = ['transparent 0%'];
    let cursorPct = 0;
    segments.forEach(function(seg) {
      const from = Math.max(0, Math.min(100, ((seg.start - start) / total) * 100));
      const to = Math.max(0, Math.min(100, ((seg.end - start) / total) * 100));
      if (from > cursorPct) {
        stops.push('transparent ' + from.toFixed(3) + '%');
      }
      stops.push(seg.color.bg + ' ' + from.toFixed(3) + '%');
      stops.push(seg.color.bg + ' ' + to.toFixed(3) + '%');
      cursorPct = to;
    });
    if (cursorPct < 100) {
      stops.push('transparent ' + cursorPct.toFixed(3) + '%');
      stops.push('transparent 100%');
    }
    return 'linear-gradient(90deg, ' + stops.join(', ') + ')';
  }


  function buildNightSplitMeta(segments, start, end, now) {
    // Names above bar + draggable dividers
    if (!Array.isArray(segments) || !segments.length || !(start instanceof Date) || !(end instanceof Date)) return '';
    const total = Math.max(1, end - start);
    const parts = [];
    segments.forEach(function(seg, index) {
      const from = Math.max(0, Math.min(100, ((seg.start - start) / total) * 100));
      const to   = Math.max(0, Math.min(100, ((seg.end   - start) / total) * 100));
      const mid  = from + (to - from) / 2;
      const anchor = Math.max(4, Math.min(96, mid));
      const firstName = normalizeLvName(String(seg.name || '').split(/\s+/)[0] || '–');
      const widthPct  = Math.max(0, to - from);
      const isCurrent = now instanceof Date && now >= seg.start && now < seg.end;
      const isPast    = now instanceof Date && now >= seg.end;
      let cls = widthPct < 1.5 ? ' is-hidden' : '';
      if (to > 96) cls += ' is-end'; else if (from < 4) cls += ' is-start';
      if (isCurrent) cls += ' is-current';
      if (isPast) cls += ' is-past';
      parts.push(
        '<span class="shift-progress-seg-label' + cls + '"' +
          ' style="left:' + anchor.toFixed(2) + '%;--seg-color:' + seg.color.accent + '"' +
          ' data-seg-name="' + mkEscAttr(firstName) + '" data-seg-idx="' + index + '">' +
          escapeHtml(firstName) +
        '</span>'
      );
      if (index < segments.length - 1) {
        parts.push('<span class="shift-progress-seg-divider" style="left:' + to.toFixed(2) + '%" data-div-idx="' + index + '"></span>');
      }
    });
    return parts.join('');
  }


  function saveNightSplitOrder(dateStr, newOrder) {
    try {
      const map = getNightSplitSavedMap(true);
      const saved = map[dateStr] || {};
      map[dateStr] = window.MinkaNightHistory.save(saved, { sh: saved.sh || 0, ei: saved.ei !== undefined ? saved.ei : 0, order: newOrder, mode: saved.mode || 'fatigue', savedAt: Date.now() });
      localStorage.setItem(NIGHT_SPLIT_STORE_KEY, JSON.stringify(map));
      document.dispatchEvent(new CustomEvent('minka:night-plan-changed'));
      if (window.__nsKv) window.__nsKv.push(dateStr);
    } catch(e) {}
  }

  function getNightSplitDragDate() {
    return normalizeDateStr(g_todayStr || activeDateStr || window.__activeDateStr || '');
  }

  function refreshNightSplitViews() {
    try { g_updateLive(true); } catch(_e) {}
    try {
      if (window.__ns) {
        if (window.__ns._update) window.__ns._update();
        else if (window.__ns._render) window.__ns._render();
      }
    } catch(_e) {}
  }

  // ---------------------------------------------------------------------------
  // The host owns the only live connection. No names or credentials in hints.
  window.addEventListener('message', function(e) {
    if (IS_RAD || e.source !== window.parent || e.origin !== location.origin || e.data?.type !== 'rg:change') return;
    document.dispatchEvent(new CustomEvent('rg:change', { detail: e.data.topic }));
  });

  // One read and one serialized writer per date/resource. Only a committed
  // revision can skip a read. Never apply a GET that predates a local edit.
  window.__nsKv = IS_RAD ? null : (function() {
    const key = 'minkaNightSplitByDateV1';
    const states = new Map();
    const active = () => String(window.__activeDateStr || window.__todayDateStr || '').trim();
    let started = false, channel;
    try { channel = new BroadcastChannel('minka-ns-sync'); } catch (_) {}

    function resource(kind, apply) {
      function state(date) {
        const id = kind + ':' + date;
        if (!states.has(id)) states.set(id, {rev:'', epoch:0});
        return states.get(id);
      }
      const path = '/api/ns-' + kind;
      async function pull(date, signal = false) {
        const api = window.MinkaApi;
        if (!date || !api?.getToken?.() || document.hidden) return;
        const s = state(date);
        if (s.busy || s.reading) { if (signal) s.again = true; return; }
        const epoch = s.epoch;
        s.reading = true;
        try {
          const r = await api.apiFetch(path + '?date=' + encodeURIComponent(date) + '&rev=' + encodeURIComponent(s.rev), {signal:AbortSignal.timeout(15000)});
          if (!r.ok || r.status === 204) return;
          const data = await r.json();
          if (epoch !== s.epoch || !data) return;
          const changed = data.rev && data.rev !== '0' && s.rev !== data.rev;
          apply(date, data, !!(changed || s.force));
          s.rev = data.rev || '';
          s.force = false;
          if (changed) document.dispatchEvent(new Event('rg:night-history'));
        } catch (_) { /* keep the last local snapshot and retry on the next poll */ }
        finally {
          s.reading = false;
          if (s.again && !s.busy) { s.again = false; pull(date); }
        }
      }
      async function push(date, value) {
        const api = window.MinkaApi;
        if (!date || !value || !api?.getToken?.()) return;
        const s = state(date);
        s.epoch++;
        s.next = value;
        if (s.busy) return;
        s.busy = true;
        try {
          while (s.next) {
            const json = {...s.next, date, base:s.rev || undefined};
            delete json.rev;
            s.next = null;
            const r = await api.apiFetch(path, {method:'POST', json, signal:AbortSignal.timeout(20000)});
            if (r.status === 409) { s.force = true; s.rev = ''; throw Error('conflict'); }
            if (!r.ok) throw Error('save');
            const ack = await r.json();
            if (!ack.ok) throw Error('save');
            s.rev = ack.rev || '';
            channel?.postMessage({date, kind});
          }
          document.dispatchEvent(new Event('rg:night-history'));
        } catch (e) {
          s.next = null;
          if (typeof _mkToast === 'function') _mkToast(s.force ? 'Nakts plāns ir mainīts. Pārbaudi jaunāko versiju.' : 'Nakts izmaiņa nav apstiprināta. Pārbaudi savienojumu.', 'error');
        } finally {
          s.busy = false;
          s.again = false;
          if (s.force || s.rev) pull(date,true);
        }
      }
      function notify(topic) {
        const date = active();
        if (topic === 'resume' || topic === kind + ':' + date) pull(date,true);
      }
      document.addEventListener('rg:change', e => notify(e.detail));
      channel?.addEventListener('message', e => notify((e.data?.kind || 'order') + ':' + e.data?.date));
      return {pull,push};
    }
    const order = resource('order', (date,remote,force) => {
      if (!remote.order?.length) return;
      const map = JSON.parse(localStorage.getItem(key) || '{}');
      const local = map[date];
      if (!force && local?.savedAt > remote.savedAt) return;
      if (local?.savedAt === remote.savedAt && local.mode === remote.mode &&
          JSON.stringify(local.revisions) === JSON.stringify(remote.revisions) &&
          local.sh === remote.sh && local.ei === remote.ei && JSON.stringify(local.order) === JSON.stringify(remote.order)) return;
      map[date] = window.MinkaNightHistory.receive(local,remote);
      localStorage.setItem(key,JSON.stringify(map));
      document.dispatchEvent(new CustomEvent('minka:night-plan-changed'));
      if (date === active()) {
        window.__ns?._update?.();
        window.__nsBarSync?.();
      }
    });
    function push(date) { order.push(date, JSON.parse(localStorage.getItem(key) || '{}')[date]); }
    function startPolling() {
      if (started) return;
      started = true;
      visibleInterval(() => order.pull(active()),12000);
      window.addEventListener('daySelected', () => { if (window.__nsOverlayOpen) order.pull(active()); });
      window.addEventListener('online', () => document.dispatchEvent(new CustomEvent('rg:change',{detail:'resume'})));
    }
    return {push,pull:order.pull,resource,startPolling};
  })();

  function initNsBarDrag(segmentsEl) {
    if (!segmentsEl) return;
    // g_updateLive calls this on every repaint while the night-split bar is on,
    // but #shift-progress-segments is a persistent node — only its innerHTML is
    // replaced. Re-running the body stacked one more mousedown listener per
    // repaint, so a single click fired every copy at once (measured: 14 drag
    // ghosts and 14 pickup sounds from one click after ~1 minute). Wire the node
    // once; the handlers below already look labels up at drag time, so they pick
    // up whatever innerHTML currently holds.
    if (segmentsEl.__nsDragInit) return;
    segmentsEl.__nsDragInit = true;

    if (_nsDragMoveHandler) document.removeEventListener('mousemove', _nsDragMoveHandler);
    if (_nsDragUpHandler)   document.removeEventListener('mouseup',   _nsDragUpHandler);

    var dragging = null, overLabel = null, ghost = null, rafId = null;
    var mx = 0, my = 0;

    function getLabel(el) { return el && el.closest ? el.closest('.shift-progress-seg-label') : null; }


    function updateDropTarget() {
      // Layout reads in RAF — doesn't block ghost movement
      var trackEl = segmentsEl.parentElement;
      var trackRect = trackEl ? trackEl.getBoundingClientRect() : null;
      var nearBar = trackRect && my >= trackRect.top - 50 && my <= trackRect.bottom + 50
                    && mx >= trackRect.left - 20 && mx <= trackRect.right + 20;
      if (ghost) ghost.style.opacity = nearBar ? '1' : '0.3';
      var labels = segmentsEl.querySelectorAll('.shift-progress-seg-label');
      var found = null;
      if (nearBar) {
        labels.forEach(function(el) {
          if (el === dragging) return;
          var r = el.getBoundingClientRect();
          if (mx >= r.left - 10 && mx <= r.right + 10) found = el;
        });
      }
      if (overLabel && overLabel !== found) overLabel.classList.remove('is-drag-over');
      overLabel = found;
      if (overLabel) overLabel.classList.add('is-drag-over');
    }

    segmentsEl.addEventListener('mousedown', function(e) {
      var lbl = getLabel(e.target);
      if (!lbl) return;
      e.preventDefault();
      dragging = lbl;
      mx = e.clientX; my = e.clientY;
      lbl.classList.add('is-dragging');
      ghost = document.createElement('div');
      ghost.className = 'ns-drag-ghost';
      ghost.textContent = lbl.dataset.segName || lbl.textContent;
      ghost.style.setProperty('--ghost-color', getComputedStyle(lbl).getPropertyValue('--seg-color').trim() || '#8b5cf6');
      document.body.appendChild(ghost);
      ghost.style.left = (mx + 14) + 'px';
      ghost.style.top  = (my - 20) + 'px';
    });

    _nsDragMoveHandler = function(e) {
      if (!dragging) return;
      mx = e.clientX; my = e.clientY;
      if (ghost) { ghost.style.left = (mx + 14) + 'px'; ghost.style.top = (my - 20) + 'px'; }
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(function() {
        var prevOver = overLabel;
        updateDropTarget();
      });
    };
    document.addEventListener('mousemove', _nsDragMoveHandler);

    _nsDragUpHandler = function() {
      if (!dragging) return;
      cancelAnimationFrame(rafId);
      if (ghost) { ghost.remove(); ghost = null; }
      dragging.classList.remove('is-dragging');
      var target = overLabel;
      if (overLabel) { overLabel.classList.remove('is-drag-over'); overLabel = null; }

      if (target && target !== dragging) {
        var fromIdx = parseInt(dragging.dataset.segIdx, 10);
        var toIdx   = parseInt(target.dataset.segIdx, 10);
        if (!isNaN(fromIdx) && !isNaN(toIdx) && fromIdx !== toIdx) {
          var dragDate = getNightSplitDragDate();
          var plan = getNightSplitPlan(dragDate);
          if (plan && plan.segments) {
            var order = plan.segments.map(function(s) { return s.name; });
            var tmp = order[fromIdx]; order[fromIdx] = order[toIdx]; order[toIdx] = tmp;
            saveNightSplitOrder(dragDate, order);
            refreshNightSplitViews();
          }
        }
      }
      dragging = null;
    };
    document.addEventListener('mouseup', _nsDragUpHandler);
  }

  function mapNightSplitToRange(plan, rangeStart, rangeEnd) {
    if (!plan || !Array.isArray(plan.segments) || !plan.segments.length || !(rangeStart instanceof Date) || !(rangeEnd instanceof Date)) return null;
    const clipped = plan.segments.map(function(seg) {
      const start = seg.start > rangeStart ? seg.start : rangeStart;
      const end = seg.end < rangeEnd ? seg.end : rangeEnd;
      if (!(end > start)) return null;
      return {
        name: seg.name,
        start: new Date(start),
        end: new Date(end),
        color: seg.color
      };
    }).filter(Boolean);
    if (!clipped.length) return null;
    return { start: rangeStart, end: rangeEnd, segments: clipped };
  }

  function getNightSplitBarRange(dateStr) {
    const parts = String(dateStr || '').split('.').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    const start = new Date(parts[2], parts[1] - 1, parts[0], 8, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start, end };
  }

  // 08:00 → 08:00 the next day by the wall clock: 25 h / 23 h on DST nights.
  function nextDaySameTime(d) {
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    return next;
  }

  function getDisplayNowForDate(dateStr, actualNow) {
    const now = actualNow instanceof Date ? actualNow : new Date();
    const parts = String(dateStr || '').split('.').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return now;
    const mapped = new Date(parts[2], parts[1] - 1, parts[0], now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
    if (now.getHours() < 8) mapped.setDate(mapped.getDate() + 1);
    // Same calendar day: use the real instant. Rebuilding from wall-clock fields
    // lands 1 h early in the repeated 03:xx hour on the October DST night.
    if (mapped.getFullYear() === now.getFullYear() && mapped.getMonth() === now.getMonth() && mapped.getDate() === now.getDate()) return now;
    return mapped;
  }

  function getShiftBadgeHtml(worker) {
    const hours = getDutyShiftHours(worker);
    if (hours > 0) {
      const cls = hours >= 24 ? 'duty-24h' : hours >= 15 ? 'duty-15h' : hours >= 12 ? 'duty-12h' : hours >= 9 ? 'duty-9h' : 'duty-8h';
      return `<span class="${cls}">${hours}h</span>`;
    }
    if (String(worker && worker.type || '').toUpperCase() === 'DIENA') return '<span class="duty-8h">8h</span>';
    return '';
  }

  function getWorkerUiState(worker, dateStr, now) {
    const out = {
      shiftHours: getDutyShiftHours(worker),
      shiftBadge: getShiftBadgeHtml(worker),
      isDone: false,
      isActive: false,
      isUpcoming: false,
      remainingMs: 0,
      timerText: '',
      statusText: 'Brīvs'
    };
    const startTime = getDutyStartTime(worker);
    const endTime = getDutyEndTime(worker);
    if (!worker || !startTime || !endTime || !dateStr || !(now instanceof Date)) return out;
    const start = createDateFromDateTime(dateStr, startTime);
    const end = getShiftEnd(worker, dateStr, start);
    if (!start || !end) return out;
    out.isDone = now >= end;
    out.isActive = now >= start && now < end;
    out.isUpcoming = now < start;
    out.remainingMs = Math.max(0, end - now);
    out.endMs = end.getTime();
    if (out.isDone) out.statusText = 'Maiņa beigusies';
    else if (out.isActive) {
      out.timerText = formatRemainingHHMMSS(out.remainingMs);
      out.statusText = out.timerText;
    } else if (out.isUpcoming) {
      out.statusText = 'Sāksies vēlāk';
    }
    return out;
  }

  // The header's line icons (js/page/mk-header-x.js PATHS): a moon or a sun looks the same in the header,
  // on the duty cards and in "Nākamā maiņa" (they used to be a line drawing, a filled glyph and an emoji).
  const MK_LINE_ICONS = {
    moon: '<path d="M19.5 14.6A7.8 7.8 0 1 1 9.4 4.5a6.3 6.3 0 0 0 10.1 10.1Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v1.9M12 19.3v1.9M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M2.8 12h1.9M19.3 12h1.9M5.5 18.5l1.3-1.3M17.2 6.8l1.3-1.3"/>',
    clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3 2"/>',
    crew: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><circle cx="17.2" cy="9.2" r="2.4"/><path d="M16.6 14.6c2.1.3 3.5 1.7 3.9 3.9"/>'
  };
  function mkLineIcon(name) {
    return '<svg class="mk-line-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + MK_LINE_ICONS[name] + '</svg>';
  }

  function getSideIconHtml(type) {
    if (type === 'DIENA') return '<span class="shift-icon-side sun-icon">' + mkLineIcon('sun') + '</span>';
    else if (type === 'NAKTS') return '<span class="shift-icon-side moon-icon">' + mkLineIcon('moon') + '</span>';
    else if (type === 'DIENNAKTS') return '';  // no extra 24h label (shiftBadge already shows it)
    return '';
  }

  function updateShiftCountPill(id, count, singular, plural) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '<span class="mk-count-item"><small>DEŽŪRĀ</small><strong>' + (Number(count) || 0) + '</strong></span>';
    el.title = `Dežūrā: ${count} ${count === 1 ? singular : plural}`;
  }

  function mkEscAttr(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ── Duty header: "TAGAD n NAKTĪ m" + per-person status chips ──────────
  // Answers at a glance: how many are on now vs through the night, who leaves
  // before the night and when (amber "→17"), who only arrives later (blue
  // "17→"). Night reference = 23:00 of the active shift-day (or "now" once
  // we're already past it).
  const __dutyHeaderCache = {};

  // Galvene X (mk-header-x.js) zīmē spārnus pati: tie paši dati, kas šeit
  // kļūst par tekstu, tiek nodoti kā objekts. Nekas netiek rēķināts divreiz.
  // Kopsavilkums tiek saglabāts uzreiz, bet notikums aiziet tikai tad, kad diena
  // ir uzzīmēta (mikrouzdevums, nevis kadrs: tas notiek arī "paslēptā" lapā):
  // galvene, ietilpinot vārdus spārnā, mēra izkārtojumu, un dienas zīmēšanas
  // vidū (divreiz, katrai lomai) tas lika pārrēķināt visu pusuzzīmēto lapu.
  let __dutySummaryQueue = null;
  function publishDutySummary(pillId, summary) {
    const role = pillId.indexOf('radiologists') === 0 ? 'rd' : 'rg';
    summary.role = role;
    summary.date = activeDateStr;
    window.__mkDutySummary = window.__mkDutySummary || {};
    window.__mkDutySummary[role] = summary;
    if (!__dutySummaryQueue) {
      __dutySummaryQueue = new Set();
      Promise.resolve().then(function() {
        const roles = __dutySummaryQueue;
        __dutySummaryQueue = null;
        roles.forEach(function(r) {
          try { window.dispatchEvent(new CustomEvent('minka:duty-summary', { detail: window.__mkDutySummary[r] })); } catch (_e) {}
        });
      });
    }
    __dutySummaryQueue.add(role);
  }
  function dutyPerson(w) {
    const parts = String(w && w.name || '').trim().split(/\s+/).filter(Boolean);
    return {
      first: formatSideNamePart(parts[0], false) || String(w && w.name || '').trim(),
      name: w && w.name,
      shift: String(w && w.shift || ''),
      start: w && w.startTime || '',
      end: w && w.endTime || ''
    };
  }

  function renderDutyHeader(pillId, listId, workers, isToday, now, singular, plural) {
    const pill = document.getElementById(pillId);
    if (!pill) return;
    __dutyHeaderCache[pillId] = isToday ? { listId, workers, singular, plural } : null;
    let strip = document.getElementById(pillId + '-strip');
    if (!isToday) {
      updateShiftCountPill(pillId, workers.length, singular, plural);
      if (strip) strip.remove();
      publishDutySummary(pillId, { isToday: false, listId, count: workers.length, people: workers.map(dutyPerson) });
      return;
    }
    const nightRefBase = createDateFromDateTime(activeDateStr, '23:00');
    const nightRef = (nightRefBase && nightRefBase > now) ? nightRefBase : now;
    let nowCount = 0, nightCount = 0;
    const nowNames = new Set(), nightNames = new Set();
    const nowPeople = [];
    // Groups keyed by meaning + time, rendered as plain readable sentences:
    // "🌙 Pa nakti: A, B" / "☀️ Līdz 17:00: C" / "🌙 No 17:00: D"
    const stay = [], leaveBy = {}, comeAt = {};
    workers.forEach(function(w) {
      const parts = String(w.name || '').trim().split(/\s+/).filter(Boolean);
      const first = formatSideNamePart(parts[0], false) || String(w.name || '').trim();
      const person = { first: first, name: w.name };
      const identity = String(w.name || '').trim().toLocaleLowerCase('lv-LV');
      const start = w.startTime ? createDateFromDateTime(w.date || activeDateStr, w.startTime) : null;
      const end = (w.startTime && w.endTime) ? getShiftEnd(w, w.date || activeDateStr, w.__minkaDutyStartTime ? null : start) : null;
      if (!start || !end) {
        nowCount++; nightCount++;
        nowNames.add(identity); nightNames.add(identity);
        nowPeople.push(person);
        stay.push(person);
        return;
      }
      const active = now >= start && now < end;
      const upcoming = now < start;
      const coversNight = start <= nightRef && nightRef < end;
      if (active) { nowCount++; nowNames.add(identity); nowPeople.push(person); }
      if (coversNight) { nightCount++; nightNames.add(identity); }
      if (active && coversNight) {
        stay.push(person);
      } else if (active) {
        // Use the getShiftEnd-corrected end, not the raw endTime: a short shift
        // (e.g. Aija's 4h) can carry a placeholder endTime of 20:00 while its
        // real end is 12:00, which otherwise showed a wrong "Līdz 20:00".
        const endLabel = String(end.getHours()).padStart(2, '0') + ':' + String(end.getMinutes()).padStart(2, '0');
        (leaveBy[endLabel] = leaveBy[endLabel] || []).push(person);
      } else if (upcoming) {
        (comeAt[w.startTime] = comeAt[w.startTime] || []).push(person);
      }
    });
    const sameNightRoster = nowCount === nightCount && nowNames.size === nightNames.size &&
      Array.from(nowNames).every(function(name) { return nightNames.has(name); });
    const nCls = nightCount === 0 ? 'mk-night-zero' : (nightCount < nowCount ? 'mk-night-drop' : 'mk-night-ok');
    const renderDutyAvatars = function(list) {
      return list.map(function(p, index) {
        const personEmoji = getSidePersonEmoji(p.name);
        const initials = String(p.name || p.first || '--').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(function(part) {
          return part.charAt(0);
        }).join('').toUpperCase();
        const avatar = personEmoji || initials;
        const avatarClass = personEmoji ? '' : ' is-initials';
        return '<b class="mk-duty-person-avatar' + avatarClass + '" data-w="' + mkEscAttr(p.name) + '" title="' + mkEscAttr(p.first) + '" style="--mk-avatar-i:' + index + '">' + (personEmoji ? mkAvatarEmojiHtml(personEmoji) : mkEscAttr(avatar)) + '</b>';
      }).join('');
    };
    const counterPeople = nowPeople.length > 1 ? nowPeople : [];
    const counterNames = new Set(counterPeople.map(function(p) {
      return String(p.name || '').trim().toLocaleLowerCase('lv-LV');
    }));
    const avatarsAreInCounter = function(list) {
      return counterPeople.length > 0 && list.length > 0 && list.every(function(p) {
        return counterNames.has(String(p.name || '').trim().toLocaleLowerCase('lv-LV'));
      });
    };
    const counterAvatars = counterPeople.length
      ? '<span class="mk-count-avatars" aria-label="' + mkEscAttr(counterPeople.map(function(p) { return p.first; }).join(', ')) + '">' + renderDutyAvatars(counterPeople) + '</span>'
      : '';
    // Two identical numbers say nothing, so the night count only appears when
    // it actually differs from the current one.
    pill.innerHTML = '<span class="mk-count-item' + (counterAvatars ? ' has-avatars' : '') + '"><small>ŠOBRĪD</small><strong>' + nowCount + '</strong>' + counterAvatars + '</span>'
      + (sameNightRoster
        ? ''
        : '<span class="mk-count-item ' + nCls + '"><small>NAKTĪ</small><strong>' + nightCount + '</strong></span>');
    pill.title = sameNightRoster
      ? 'Šobrīd dežūrā: ' + nowCount + ', visi paliek naktī'
      : 'Šobrīd dežūrā: ' + nowCount + ', pa nakti paliks: ' + nightCount;
    if (!strip) {
      strip = document.createElement('div');
      strip.className = 'mk-duty-strip';
      strip.id = pillId + '-strip';
      const list = document.getElementById(listId);
      if (list && list.parentElement) list.parentElement.insertBefore(strip, list);
    }
    strip.dataset.list = listId;
    const getDutySentenceLabel = (timeLabel) => {
      if (timeLabel === 'Naktī') return 'Naktī';
      if (timeLabel.indexOf('Līdz ') === 0) return timeLabel;
      return 'No ' + timeLabel.replace(/^(?:Līdz|Nāks)\s+/, '');
    };
    const groupNeedsWrap = (kind, timeLabel, list) => {
      // Two names plus a time label already exceed the narrow side panel on
      // common PWA widths. Give every multi-person group two real lines so no
      // name is clipped at the panel edge.
      return list.length > 1;
    };
    const groupHtml = (kind, icon, timeLabel, list) => {
      const sentenceLabel = getDutySentenceLabel(timeLabel);
      const names = list.map(function(p) { return mkEscAttr(p.first); }).join(', ');
      const linkedNames = list.map(function(p) {
        return '<b data-w="' + mkEscAttr(p.name) + '">' + mkEscAttr(p.first) + '</b>';
      }).join(', ');
      if (groupNeedsWrap(kind, timeLabel, list)) {
        return '<div class="mk-duty-avatar-group ' + kind + ' is-crowded is-counter-avatars">'
          + '<span class="mk-duty-crowded-copy"><span class="mk-duty-crowded-icon" aria-hidden="true">' + icon + '</span> '
          + '<small>' + mkEscAttr(sentenceLabel) + ':</small> '
          + '<span class="mk-duty-avatar-names" aria-label="' + mkEscAttr(names) + '">' + linkedNames + '</span></span>'
          + '</div>';
      }
      return '<div class="mk-duty-avatar-group ' + kind + ' is-status-sentence' + (list.length === 1 ? ' is-single' : '') + '">'
        + '<span class="mk-duty-sentence-icon" aria-hidden="true">' + icon + '</span>'
        + '<small class="mk-duty-sentence-label">' + mkEscAttr(sentenceLabel) + ':</small>'
        + '<span class="mk-duty-avatar-names" aria-label="' + mkEscAttr(names) + '">' + linkedNames + '</span>'
        + '</div>';
    };
    const lines = [];
    const groupsData = [];
    let visualRows = 0;
    const addGroup = (kind, icon, timeLabel, list) => {
      lines.push(groupHtml(kind, icon, timeLabel, list));
      groupsData.push({ kind: kind, label: getDutySentenceLabel(timeLabel), people: list.map(function(p) { return { first: p.first, name: p.name }; }) });
      visualRows += groupNeedsWrap(kind, timeLabel, list) ? 2 : 1;
    };
    if (stay.length) addGroup('dl-night', '🌙', 'Naktī', stay);
    Object.keys(leaveBy).sort().forEach(function(t) {
      addGroup('dl-leave', '☀️', 'Līdz ' + t, leaveBy[t]);
    });
    Object.keys(comeAt).sort().forEach(function(t) {
      addGroup('dl-later', '🌙', 'Nāks ' + t, comeAt[t]);
    });
    // Give the larger header typography a real line box; squeezing 14px text
    // into the former 11.2px rows caused emoji and time labels to merge.
    const fixedStripHeight = visualRows ? (visualRows * 14.5 + Math.max(0, visualRows - 1)) : 0;
    strip.classList.add('mk-duty-avatar-strip');
    strip.style.setProperty('--mk-duty-group-count', Math.max(1, lines.length));
    strip.style.setProperty('--mk-duty-fixed-height', fixedStripHeight.toFixed(2) + 'px');
    strip.innerHTML = lines.join('');
    publishDutySummary(pillId, {
      isToday: true, listId, nowCount, nightCount, sameNightRoster,
      now: nowPeople.map(function(p) { return { first: p.first, name: p.name }; }),
      groups: groupsData, people: workers.map(dutyPerson)
    });
  }

  // A side card's fatigue ring opens the person on the Nogurums tab, the curve already on this shift's day.
  document.addEventListener('click', function(e) {
    const t = e.target;
    const faced = t && t.closest && t.closest('.mk-side-card');
    if (faced && faced.querySelector(':scope > .mk-sf > .sf-ring')) return;   // the face's parts each do their own (creature, arrows, edit button); a press elsewhere on it opens nothing (the user)
    const hit = t && t.closest && t.closest('.mk-side-card .mk-side-fatigue');
    const card = hit && hit.closest('.mk-side-card');
    if (!card || !card.dataset.worker) return;
    e.preventDefault();
    e.stopPropagation();
    // the window grows out of the whole card: one motion
    window.showWorkerSchedule(card.dataset.worker, card.dataset.shift, { fatigueRange: 'day', origin: card });
  });

  // Name click → scroll that person's card into view with a short highlight
  document.addEventListener('click', function(e) {
    const nameEl = e.target && e.target.closest && e.target.closest('.mk-duty-strip [data-w]');
    if (!nameEl) return;
    const strip = nameEl.closest('.mk-duty-strip');
    const list = strip && document.getElementById(strip.dataset.list || '');
    const card = list && list.querySelector(':is(.mk-side-card,.mk-rad-row)[data-worker="' + (window.CSS && CSS.escape ? CSS.escape(nameEl.dataset.w) : nameEl.dataset.w) + '"]');
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('mk-dchip-flash');
    setTimeout(function() { card.classList.remove('mk-dchip-flash'); }, 1400);
  });

  // Minute tick keeps "aiziet →17" / night counts honest without re-rendering
  // the whole panel; cheap — two small innerHTML writes at most.
  visibleInterval(function() {
    for (const pid in __dutyHeaderCache) {
      const c = __dutyHeaderCache[pid];
      if (!c) continue;
      const nowT = new Date();
      const vis = c.workers.filter(function(w) {
        return !(w.startTime && w.endTime) || !isWorkerShiftDone(w, w.date || activeDateStr, nowT);
      });
      renderDutyHeader(pid, c.listId, vis, true, nowT, c.singular, c.plural);
    }
  }, 60000);

  function formatSideNamePart(value, upper) {
    const text = String(value || '').trim();
    if (!text) return '';
    if (upper) return text.toUpperCase();
    return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
  }
  // "PAULIŅA-MELNE" -> "Pauliņa-Melne", "SAFRONOVA VĀ" -> "Safronova Vā"
  function formatSideSurname(value) {
    return String(value || '').trim().toLowerCase()
      .replace(/(^|[\s-])(\S)/g, (m, sep, ch) => sep + ch.toUpperCase());
  }

  function filterVisibleWorkers(workers, isToday, now) {
    const list = Array.isArray(workers) ? workers.slice() : [];
    return list.filter(function(w) {
      if (!isValidShift(w && w.shift)) return false;
      if (!isToday || !w || !w.startTime || !w.endTime) return true;
      return !isWorkerShiftDone(w, w.date || activeDateStr, now);
    });
  }

  // A person's emoji written as text in a small avatar: a 3D one (js/emoji3d.js: a plain emoji with the picture's id
  // in invisible tag characters) as its picture, any other without the tags. As text, Windows drew the tags or a newer
  // base emoji as an empty box (the user: Nākamā maiņa); macOS hides them.
  function mkAvatarEmojiHtml(e) {
    const pic = window.MinkaEmoji3D && window.MinkaEmoji3D.html(e, false, 'mk-avatar-e3d');
    return pic || mkEscAttr(String(e).replace(/[\u{E0000}-\u{E007F}]/gu, ''));
  }
  function renderNextShiftCard(target, summaryId, workers) {
    if (!target) return;
    const summary = document.getElementById(summaryId);
    const crew = (Array.isArray(workers) ? workers : []).filter(function(w) {
      return isValidShift(w && w.shift);
    });

    if (!crew.length) {
      target.textContent = '--';
      target.classList.add('is-empty');
      if (summary) summary.textContent = '';
      return;
    }

    target.classList.remove('is-empty');
    const nightCount = crew.filter(function(w) {
      const type = getDutyShiftType(w);
      return type === 'NAKTS' || type === 'DIENNAKTS' || getDutyShiftHours(w) >= 24;
    }).length;
    if (summary) {
      // two compact counts (people on duty, of them at night): words did not fit beside the title
      const count = (tag, icon, label, n) => '<' + tag + ' title="' + label + ' ' + n + '" aria-label="' + label + ' ' + n + '">' + mkLineIcon(icon) + n + '</' + tag + '>';
      summary.innerHTML = count('span', 'crew', 'Dežūrā', crew.length) + count('strong', 'moon', 'Naktī', nightCount);
    }

    target.innerHTML = crew.map(function(w) {
      const first = formatSideNamePart(String(w && w.name || '').trim().split(/\s+/)[0], false) || '--';
      const hours = getDutyShiftHours(w);
      const type = getDutyShiftType(w);
      const is24 = hours >= 24 || type === 'DIENNAKTS';
      const isNight = type === 'NAKTS' || w.isNight === true;
      const shiftIcon = is24 ? '' : mkLineIcon(isNight ? 'moon' : 'sun');
      const timeIcon = mkLineIcon(is24 ? 'clock' : (isNight ? 'moon' : 'sun'));
      const kind = is24 ? 'is-24h' : (isNight ? 'is-night' : 'is-day');
      const kindLabel = is24 ? '24 stundu maiņa' : (isNight ? 'Nakts maiņa' : 'Dienas maiņa');
      const emojiHtml = shiftIcon ? '<span class="mk-next-person-emoji" aria-hidden="true">' + shiftIcon + '</span>' : '';
      const hoursHtml = hours > 0 ? '<span class="mk-next-person-hours ' + kind + '">' + hours + 'h</span>' : '';
      const personEmoji = getSidePersonEmoji(String(w && w.name || '').trim());
      const initials = String(w && w.name || first || '--').trim().charAt(0).toUpperCase();
      const avatar = personEmoji || initials;
      const avatarClass = personEmoji ? '' : ' is-initial';
      const compactTime = hours > 0 ? hours + ' h' : '';
      return '<span class="mk-next-person ' + kind + ' mk-next-person-avatar-card" data-next-worker="' + mkEscAttr(String(w.name || '').trim()) + '" title="' + mkEscAttr(first + ' ' + kindLabel) + '">'
        + '<span class="mk-next-size-proxy" aria-hidden="true">' + emojiHtml + '<b>' + mkEscAttr(first) + '</b>' + hoursHtml + '</span>'
        + '<span class="mk-next-person-visual"><span class="mk-next-person-copy"><b style="--nl:' + first.length + '">' + mkEscAttr(first) + '</b><small>' + timeIcon + mkEscAttr(compactTime) + '</small></span>'
        + '<span class="mk-next-person-avatar' + avatarClass + '" aria-hidden="true">' + (personEmoji ? mkAvatarEmojiHtml(personEmoji) : mkEscAttr(avatar)) + '</span></span>'
        + '</span>';
    }).join('');
    if (typeof window.mkGetWorkerSkin === 'function' && typeof window.mkApplySkinToEl === 'function') {
      target.querySelectorAll('.mk-next-person[data-next-worker]').forEach(function(card) {
        window.mkApplySkinToEl(card, window.mkGetWorkerSkin(card.getAttribute('data-next-worker')));
      });
    }
  }

  // Short month names for the face's next shift (mk-side-faces.js when() reads them)
  const SIDE_MONTH_SHORT = ['janv.','febr.','marts','apr.','maijs','jūn.','jūl.','aug.','sept.','okt.','nov.','dec.'];

  function sideDateNumber(dateStr) {
    const parts = String(dateStr || '').split('.').map(Number);
    return parts.length === 3 && parts.every(Number.isFinite)
      ? parts[2] * 10000 + parts[1] * 100 + parts[0]
      : 0;
  }

  function sideShiftStartTime(dateStr, startTime) {
    const parts = String(dateStr || '').split('.').map(Number);
    if (parts.length !== 3 || !parts.every(Number.isFinite)) return 0;
    const timeParts = String(startTime || '08:00').split(':').map(Number);
    const hours = Number.isFinite(timeParts[0]) ? timeParts[0] : 8;
    const minutes = Number.isFinite(timeParts[1]) ? timeParts[1] : 0;
    return new Date(parts[2], parts[1] - 1, parts[0], hours, minutes, 0, 0).getTime();
  }

  // Published stores are replaced on a roster change. Reuse the result
  // only until a same-day shift starts, never across days or a clock rewind.
  const nextShifts = new WeakMap();
  function buildSideScheduleIndex(sourceStore, selectedDateStr, now) {
    const selectedDateNumber = sideDateNumber(selectedDateStr);
    const nowTime = now instanceof Date ? now.getTime() : Date.now();
    const cached = nextShifts.get(sourceStore);
    if (cached && cached.date === selectedDateNumber && nowTime >= cached.from && nowTime < cached.until) return cached.index;
    let until = Infinity;
    const index = new Map();
    const seen = new Set();

    Object.values(sourceStore || {}).forEach(days => {
      if (!Array.isArray(days)) return;
      days.forEach(day => {
        const dateNumber = sideDateNumber(day && day.date);
        if (!dateNumber || !Array.isArray(day.workers)) return;
        day.workers.forEach(worker => {
          const workerName = String(worker && worker.name || '').trim();
          if (!workerName || !isValidShift(worker.shift)) return;
          if (isPreviousShiftDayCarryover(worker, day.date)) return;
          const dedupeKey = [workerName, day.date, worker.shift || '', worker.startTime || '', worker.endTime || ''].join('|');
          if (seen.has(dedupeKey)) return;
          seen.add(dedupeKey);
          const shiftStartTime = sideShiftStartTime(day.date, worker.startTime);

          let meta = index.get(workerName);
          if (!meta) { meta = { next: null }; index.set(workerName, meta); }
          if (dateNumber === selectedDateNumber && shiftStartTime > nowTime) until = Math.min(until, shiftStartTime);
          const isUpcoming = dateNumber > selectedDateNumber ||
            (dateNumber === selectedDateNumber && shiftStartTime > nowTime);
          if (isUpcoming && (!meta.next || shiftStartTime < meta.next.shiftStartTime)) {
            meta.next = { dateNumber, shiftStartTime, date: day.date, worker };
          }
        });
      });
    });
    if (sourceStore) nextShifts.set(sourceStore, { date: selectedDateNumber, from: nowTime, until, index });
    return index;
  }

  /* What the cards show of a person's fatigue: the energy that is left (the default), as a battery would, or the
     fatigue itself as before. One switch for the whole page (js/page/mk-outline.js; the team's number on the mood
     card turns it). The model, its levels and their colours are untouched: only the number is turned round, its
     word with it (little fatigue is much energy), and the trend's arrow. */
  const ENERGY_WORD = { low: 'Augsta', mid: 'Vidēja', high: 'Zema', crit: 'Kritiska' };
  function energyView() { return !window.MkOutline || !window.MkOutline.energyView || window.MkOutline.energyView(); }
  function shownFatigue(score, key, label) {
    const en = energyView() && !!key;
    score = Math.round(Number(score) || 0);
    return { num: en ? 100 - score : score, word: en ? (ENERGY_WORD[key] || '') : (label || ''), what: en ? 'Enerģija' : 'Nogurums', energy: en };
  }
  function shownArrow(arrow) { return energyView() ? ({ '↗': '↘', '↘': '↗' }[arrow] || arrow) : arrow; }
  window.addEventListener('mk-energy-view', () => {
    document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card[data-worker]').forEach(card => {
      try { patchSideFatigue(card, getSideFatigue(card.dataset.worker)); } catch (_e) {}
    });
    try { window.__refreshFatigueBars && window.__refreshFatigueBars(); } catch (_e) {}
  });
  // Only the displayed value changes. Keep the V17 input, order and history intact.
  function displayedFatigue(workerName, raw) {
    let caf = null;
    try { caf = window.__minkaCaffeineNow?.(workerName) || null; } catch (_e) {}
    const model = Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : 0;
    const score = Math.max(0, model - (caf ? caf.pts : 0));
    // what the caffeine really takes off here (a rested person has less to take off than the drink could): the
    // card's energy line is the model's energy plus exactly this, so nothing is counted twice
    if (caf) caf = { src: caf.src, mg: caf.mg, pts: model - score };
    return { score, caf };
  }
  window.__minkaDisplayedFatigue = displayedFatigue;

  function getSideFatigue(workerName) {
    let result = null;
    try {
      if (window.__fatigue) result = window.__fatigue.calculateFatigue(workerName);
    } catch (_e) {}
    const { score, caf } = displayedFatigue(workerName, result?.score);
    if (window.__fatigue && typeof window.__fatigue.getPresentation === 'function') {
      return {...window.__fatigue.getPresentation(score), contextLabel: result?.contextLabel || 'Tagad', caf};
    }
    if (score > 70) return { score, key: 'crit', label: 'Kritisks', color: '#ff5c70' };
    if (score > 45) return { score, key: 'high', label: 'Augsts', color: '#ff9f43' };
    if (score > 20) return { score, key: 'mid', label: 'Vidējs', color: '#e7d34b' };
    return { score, key: 'low', label: 'Zems', color: '#42d991' };
  }

  let sideEmojiCacheRaw = null;
  let sideEmojiCache = {};
  function getSidePersonEmoji(workerName) {
    if (window.MinkaEmoji && typeof window.MinkaEmoji.get === 'function') {
      const liveEmoji = window.MinkaEmoji.get(workerName);
      if (liveEmoji) return liveEmoji;
    }

    try {
      const raw = localStorage.getItem('minka_emoji_v2') || localStorage.getItem('minka_emoji_v1') || '';
      if (raw !== sideEmojiCacheRaw) {
        sideEmojiCacheRaw = raw;
        sideEmojiCache = raw ? JSON.parse(raw) : {};
      }
      const cachedEmoji = sideEmojiCache[workerName] || '';
      if (window.MinkaEmoji && typeof window.MinkaEmoji.safe === 'function') {
        return window.MinkaEmoji.safe(cachedEmoji);
      }
      return /^[^<>&"'`\\\u0000-\u001f\u007f]{1,64}$/.test(String(cachedEmoji)) ? String(cachedEmoji) : '';
    } catch (_e) {
      sideEmojiCacheRaw = '';
      sideEmojiCache = {};
      return '';
    }
  }

  /* The side cards' faces (js/page/mk-side-faces.js and its sheet, fetched on the first need: a card that has a
     face, or a press on a card's plus). With a card: open the picker for it; without: repaint the chosen faces. */
  const SIDE_FACES_V = '20261215c16';
  let sideFacesLoad = 0, sideFacesCard = null;
  function sideFaces(card) {
    if (window.MkSideFaces) return card ? window.MkSideFaces.open(card) : window.MkSideFaces.sync();
    if (!card && !document.querySelector('.mk-side-card[data-sf]')) return;
    if (card) sideFacesCard = card;
    if (sideFacesLoad) return;
    sideFacesLoad = 1;
    const css = document.createElement('link'), js = document.createElement('script');
    css.rel = 'stylesheet'; css.href = 'css/page/mk-side-faces.css?v=' + SIDE_FACES_V;
    js.src = 'js/page/mk-side-faces.js?v=' + SIDE_FACES_V;
    js.onload = () => { if (!window.MkSideFaces) return; window.MkSideFaces.sync(); if (sideFacesCard && sideFacesCard.isConnected) window.MkSideFaces.open(sideFacesCard); sideFacesCard = null; };
    // without the faces' files the cards go back to the classic content, which needs nothing more
    js.onerror = () => { sideFacesOff = true; g_updatePanelsForDate(); };
    document.head.appendChild(css); document.head.appendChild(js);
  }
  // A person's face from their look: ["p-aju", "p", "aju"], or null for the classic card ("k"). Būtne ("b") is
  // everyone's face until they choose another. Only on the desktop's RG cards (never /rad or the phone), and not
  // while the radio is open: there the cards are low strips with their own layout.
  const SIDE_FACE_DEFAULT = ['b', 'b'];
  let sideFacesOff = false;
  function sideFaceOf(name) {
    if (sideFacesOff || document.documentElement.matches('.mk-mobile-shell, .mk-side-plain, .minka-rad, .host-radio-open')) return null;
    const skin = window.mkGetWorkerSkin ? window.mkGetWorkerSkin(name) : null, sf = (skin && skin.sf) || '';
    return /^([bp])(?:-([a-z0-9-]{1,40}))?$/.exec(sf) || SIDE_FACE_DEFAULT;   // Klasiskais and Spīdums were taken out (the user): whoever had them gets Nogurumiņš
  }
  // With a person's key (minka-skins.js, when their look changed): their card takes the face of the look first.
  // Without one (the radio opened or closed): every card does.
  const sideManual = new Map();   // each person's correction to their fatigue as last drawn (their look's "fa" part)
  window.__minkaSideFaces = key => {
    if (key && window.mkGetAllSkins) {
      // a changed correction moves the person's number everywhere it is shown: draw the panels, the list and the bars again
      const fa = ((window.mkGetAllSkins()[key] || {}).fa) || '';
      if ((sideManual.get(key) || '') !== fa) {
        sideManual.set(key, fa);
        try { window.__fatigue && window.__fatigue.clearCache(); } catch (_e) {}   // the correction runs through the model: its numbers and curves change
        // the person's own card answers the press at once (as a logged drink does): its number, colour and creature
        // now; the panels, the list and the bars, which take longer, a moment later
        document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card[data-worker]').forEach(card => {
          if (window.mkAppearanceIdentity && window.mkAppearanceIdentity(card.dataset.worker) !== key) return;
          try { patchSideFatigue(card, getSideFatigue(card.dataset.worker)); } catch (_e) {}
        });
        setTimeout(() => {
          try { g_updatePanelsForDate(); } catch (_e) {}
          try { g_updateList(); } catch (_e) {}
          try { window.__refreshFatigueBars && window.__refreshFatigueBars(); } catch (_e) {}
        }, 60);
      }
    }
    let rebuild = false;
    if (window.mkAppearanceIdentity) document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card[data-worker]').forEach(card => {
      if ((card.parentElement.__mkSideKeys || '').split('|')[1] !== 'true') return;   // only today's cards have faces (renderSideDutyCards keys)
      if (key && window.mkAppearanceIdentity(card.dataset.worker) !== key) return;
      const face = sideFaceOf(card.dataset.worker);
      // a card gaining or losing its face is built again: the classic content exists only without one
      if (!face !== !card.dataset.sf) { rebuild = true; return; }
      if (face) card.dataset.sf = face[1]; else delete card.dataset.sf;
      if (face && face[2]) card.dataset.sfp = face[2]; else delete card.dataset.sfp;
    });
    if (rebuild) g_updatePanelsForDate(); else sideFaces();
  };
  document.addEventListener('click', e => {
    const plus = e.target && e.target.closest && e.target.closest('.mk-side-plus');
    if (!plus) return;
    e.preventDefault(); e.stopPropagation();
    sideFaces(plus.closest('.mk-side-card'));
  });
  /* A re-render with the same people (a night part moved, a fatigue refresh)
     must not rebuild the cards: that restarted the emoji, the ring and the
     decorations of every card, the radiologists' too. Unchanged cards stay as
     they are; where only the fatigue moved, it is written in place. */
  // A drink logged or taken away (here or on another device, when it arrives): the side cards follow at once: the
  // drink in the creature's paw, the caffeine mark, the number.
  // Also every minute (__minkaCoffeeAuraRefresh): the caffeine keeps rising for an hour after the drink, and a card
  // that kept the energy from the moment of drinking made the next ↓ look like it did nothing (the boost gained since
  // cancelled the −5).
  function refreshSideCaffeine() {
    let moved = false;
    document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card[data-worker]').forEach(card => {
      let now = null;
      try { now = getSideFatigue(card.dataset.worker); } catch (_e) { return; }
      if ((now.caf ? sideCafAttr(now.caf) : '') === (card.dataset.cf || '') && String(now.score) === card.dataset.fatScore) return;
      patchSideFatigue(card, now); moved = true;
    });
    const badgeChanged = window.__minkaSideCaf?.();
    if (moved || badgeChanged) window.__minkaSideFaces?.();
    window.__ns?.refreshEnergy?.();
  }
  document.addEventListener('minka:coffee-changed', refreshSideCaffeine);
  // the drink in the person's hands now: "source,points,mg" (js/page/mk-side-faces.js stands it by the creature)
  const sideCafAttr = caf => caf.src + ',' + caf.pts + ',' + caf.mg;
  const SIDE_NO_FATIGUE = { score: 0, key: '', label: '', color: '', contextLabel: '' };
  function patchSideFatigue(el, fatigue) {
    // A direct coffee/manual patch makes the previous render signature stale.
    el.__mkSideCore = null;
    const shown = shownFatigue(fatigue.score, fatigue.key, fatigue.label);
    el.style.setProperty('--mk-side-fat', shown.num + '%');
    el.style.setProperty('--mk-side-fat-color', fatigue.color);
    el.dataset.fatScore = String(fatigue.score);
    if (fatigue.caf) el.dataset.cf = sideCafAttr(fatigue.caf); else delete el.dataset.cf;
    el.dataset.fatLabel = fatigue.label || '';
    el.dataset.fatigue = fatigue.key;
    const ring = el.querySelector('.mk-side-ring');
    if (ring) ring.setAttribute('aria-label', `${shown.what} ${shown.num} procenti, ${shown.word}`);
    const score = el.querySelector('.mk-side-score');
    if (score) score.innerHTML = `${mkEscAttr(shown.num)}<small>${mkEscAttr(shown.word)}</small>`;
    const caption = el.querySelector('.mk-side-fatigue-caption');
    if (caption) { caption.title = fatigue.contextLabel || 'Tagad'; if (caption.textContent !== shown.what) caption.textContent = shown.what; }
  }
  /* The column's cards by person, across days too: a person still on the list keeps their card (and what the
     side faces drew in it) when its shape is the same, and gets only the new numbers; another shape, or a new person,
     is built. A card rebuilt every switch was styled and laid out anew, creature and all, for the same picture. */
  function patchSideCards(container, items) {
    const old = new Map();
    container.querySelectorAll(':scope > .mk-side-card').forEach(el => { if (el.__mkSideShape && !old.has(el.dataset.worker)) old.set(el.dataset.worker, el); });
    if (!old.size) return false;
    const next = items.map(item => {
      let el = old.get(item.name);
      if (el) {
        old.delete(item.name);
        if (el.__mkSideCore !== item.core) {
          if (el.__mkSideShape === item.shape) { patchSideFatigue(el, item.fatigue); el.__mkSideCore = item.core; }
          else el = null;
        }
      }
      if (!el) {
        const tpl = document.createElement('template');
        tpl.innerHTML = item.html.trim();
        el = tpl.content.firstElementChild;
        el.__mkSideCore = item.core; el.__mkSideShape = item.shape;
      }
      return el;
    });
    // in order, moving only what is out of place; whatever else stood in the column goes
    let at = container.firstChild;
    next.forEach(el => { if (el === at) at = at.nextSibling; else container.insertBefore(el, at); });
    while (at) { const n = at.nextSibling; at.remove(); at = n; }
    return true;
  }

  function renderSideDutyCards(container, workers, options) {
    if (!container) return;
    let scheduleIndex = null;   // only a face says the next shift: read the roster for it once, when the first face needs it
    const items = workers.map(worker => {
      const workerName = String(worker.name || '').trim();
      const nameParts = workerName.split(/\s+/).filter(Boolean);
      const firstName = formatSideNamePart(nameParts[0], false);
      const surname = formatSideSurname(nameParts.slice(1).join(' '));
      const initials = (nameParts[0]?.[0] || '') + (nameParts[1]?.[0] || '');
      const personEmoji = getSidePersonEmoji(workerName);
      const uiState = getWorkerUiState(worker, worker.date, options.now);
      const fatigue = getSideFatigue(workerName);
      const dutyType = getDutyShiftType(worker);
      const dutyStartTime = getDutyStartTime(worker);
      const dutyEndTime = getDutyEndTime(worker);
      const iconHtml = getSideIconHtml(dutyType);
      const workerAttr = mkEscAttr(workerName);
      const dateAttr = mkEscAttr(worker.date || '');
      const shiftAttr = mkEscAttr(uiState.shiftHours || worker.shift || '');
      const typeAttr = mkEscAttr(dutyType);
      /* Taimeris tagad dzīvo vidus kartītes joslā (mk-mid-timer). Sānos to
         vairs nerādām — divi vienādi pulksteņi vienam cilvēkam bija troksnis,
         un sānu kartītē vietu labāk aizņem vārds un noguruma gredzens.
         isDone joprojām vajadzīgs, lai beigusies maiņa paliktu pieklusināta. */
      const timerHtml = '';
      let isDone = false;

      if (options.isToday && dutyStartTime && dutyEndTime) {
        isDone = uiState.isDone;
      }

      const shiftChip = uiState.shiftHours
        ? `<span class="mk-side-shift-chip">${uiState.shiftHours}H${iconHtml}</span>`
        : uiState.shiftBadge;
      // The person's own face for the side card (the look's "sf" part; js/page/mk-side-faces.js draws it). A card
      // with a face carries only what the face shows (data-sf-*), not the classic body it would hide.
      const sideSf = options.isToday ? sideFaceOf(workerName) : null;
      const meta = sideSf ? (scheduleIndex = scheduleIndex || buildSideScheduleIndex(options.sourceStore, activeDateStr, options.now)).get(workerName) : null;
      // A card with a face is laid out as today's card (mk-has-ticks)
      let sideFace = '';
      if (sideSf) {
        const nx = meta && meta.next, parts = nx ? String(nx.date || '').split('.').map(Number) : [];
        // the next shift: its date, then its start (or its hours)
        const next = nx ? [`${parts[0]}. ${SIDE_MONTH_SHORT[parts[1] - 1]}`, nx.worker.startTime, nx.worker.shift && nx.worker.shift + 'h'].filter(Boolean).slice(0, 2).join(' ') : '';
        sideFace = ` data-sf="${sideSf[1]}"${sideSf[2] ? ` data-sfp="${sideSf[2]}"` : ''} data-sf-first="${mkEscAttr(firstName)}" data-sf-last="${mkEscAttr(surname)}"`
          + `${uiState.shiftHours ? ` data-sf-chip="${mkEscAttr(uiState.shiftHours + 'H')}"` : ''}${next ? ` data-sf-next="${mkEscAttr(next)}"` : ''}`;
      }
      const e3dHtml = personEmoji && window.MinkaEmoji3D && window.MinkaEmoji3D.html ? window.MinkaEmoji3D.html(personEmoji) : null;
      const sideEmojiMarkup = personEmoji
        ? (e3dHtml
            ? `<span class="mk-emoji-side" data-mk-emoji-click="1" data-mk-emoji="${mkEscAttr(personEmoji)}">${e3dHtml}</span>`
            : `<span class="mk-emoji-side" data-mk-emoji-click="1">${mkEscAttr(personEmoji)}</span>`)
        : '';
      const card = fatigue => {
        const shown = shownFatigue(fatigue.score, fatigue.key, fatigue.label);
        const sideVars = `--mk-side-fat:${shown.num}%;--mk-side-fat-color:${fatigue.color};`;
        return `
        <article class="duty-block mk-side-card ${options.roleClass}${iconHtml ? ' has-shift-icon' : ''}${isDone ? ' duty-done' : ''}${sideSf ? ' mk-has-ticks' : ''}" style="${sideVars}"${fatigue.caf ? ` data-cf="${mkEscAttr(sideCafAttr(fatigue.caf))}"` : ''} data-fat-score="${mkEscAttr(fatigue.score)}" data-fat-label="${mkEscAttr(fatigue.label || '')}"${sideFace} data-worker="${workerAttr}" data-shift="${shiftAttr}" data-type="${typeAttr}" data-fatigue="${fatigue.key}">
          <div class="mk-side-card-main">
            <div class="mk-side-icon-rail">
              ${sideEmojiMarkup}
              <span class="mk-side-initials" aria-hidden="true"${personEmoji ? ' hidden' : ''}>${mkEscAttr(initials)}</span>
            </div>${sideSf ? '' : `
            <div class="mk-side-card-body">
              <div class="name-row mk-side-name-row">
                <div class="mk-side-name-wrap">
                  <span class="duty-name">${mkEscAttr(firstName)}</span>
                  ${surname ? `<span class="duty-surname">${mkEscAttr(surname)}</span>` : ''}
                </div>
              </div>
              <div class="badge-row mk-side-clock-row">${shiftChip}${timerHtml}</div>
              <div class="mk-side-fatigue">
                <div class="mk-side-ring" role="img" aria-label="${shown.what} ${shown.num} procenti, ${shown.word}"><span class="mk-side-liquid-vessel" aria-hidden="true"><span class="liquid-fill"></span></span><span class="mk-side-score">${shown.num}<small>${shown.word}</small></span></div>
                <span class="mk-side-fatigue-caption" title="${mkEscAttr(fatigue.contextLabel || 'Tagad')}">${shown.what}</span>
              </div>
            </div>`}
          </div>
          ${sideSf ? '<button type="button" class="mk-side-plus" aria-label="Mainīt kartītes skatu" title="Mainīt skatu"></button>' : ''}
        </article>`;
      };
      const html = card(fatigue);
      return { name: workerName, fatigue, html, core: html, shape: card(SIDE_NO_FATIGUE) };
    });
    const keys = activeDateStr + '|' + !!options.isToday + '|' + items.map(item => item.name).join('\n');
    if (items.length && patchSideCards(container, items)) {
      container.__mkSideKeys = keys;
      g_syncSideCount();
      if (window.__minkaSideCaf) window.__minkaSideCaf();
      sideFaces();
      return;
    }
    container.innerHTML = items.length ? items.map(item => item.html).join('') : '<span class="mk-duty-empty">ATPŪTA</span>';
    container.__mkSideKeys = keys;
    container.querySelectorAll(':scope > .mk-side-card').forEach((el, i) => {
      if (!items[i]) return;
      el.__mkSideCore = items[i].core;
      el.__mkSideShape = items[i].shape;
    });
    g_syncSideCount();
    if (window.__minkaSideCaf) window.__minkaSideCaf();
    sideFaces();
  }

  /* The side columns size their cards by the fuller column's card count
     (css/page/mk-side-glass-v1.css, --mk-side-n). That count used to come from
     #grafiks-app:has(... > :nth-child(N of .mk-side-card)): a :has() on the app
     root made every DOM change anywhere in the calendar (a header word, a mood
     emoji) restyle the whole app, 350+ elements, a dozen times per day switch.
     The count is now written here, once per change, as data-mk-side-n on
     #grafiks-app; only the two columns restyle when it changes. The observer
     keeps it right whatever else adds or removes a side card. */
  const G_SIDE_COLUMNS = ['radiographers-duty', 'radiologists-duty'];
  let g_sideCountObs = null;
  function g_syncSideCount() {
    const app = document.getElementById('grafiks-app');
    if (!app) return;
    let n = 0;
    G_SIDE_COLUMNS.forEach(id => {
      const col = document.getElementById(id);
      if (!col) return;
      let k = 0;
      for (const child of col.children) if (child.classList.contains('mk-side-card')) k++;
      if (k > n) n = k;
    });
    const value = n >= 2 ? String(Math.min(8, n)) : null;
    if (app.getAttribute('data-mk-side-n') !== value) {
      if (value) app.setAttribute('data-mk-side-n', value);
      else app.removeAttribute('data-mk-side-n');
    }
    if (!g_sideCountObs && typeof MutationObserver === 'function') {
      g_sideCountObs = new MutationObserver(g_syncSideCount);
      G_SIDE_COLUMNS.forEach(id => {
        const col = document.getElementById(id);
        if (col) g_sideCountObs.observe(col, { childList: true });
      });
    }
  }

  /* /rad left column: residents are many (duties + rotation, up to ~15 on a
     weekday), so one compact dither list grouped by shift instead of a card
     each: everyone fits without scrolling. */
  function renderRadRoster(container, workers, options) {
    if (!container) return;
    const groups = [
      { key: 'night', title: 'Nakts', list: [] },
      { key: 'day', title: 'Diena', list: [] },
      { key: 'rot', title: 'Rotācija', list: [] }
    ];
    workers.forEach(worker => {
      const type = getDutyShiftType(worker);
      const g = worker.section === 'neatliekama_rotacija' ? groups[2] : (type === 'NAKTS' ? groups[0] : groups[1]);
      g.list.push(worker);
    });
    const clock = t => String(t || '').replace(/^0(\d)/, '$1').replace(/:00$/, '');
    const rows = g => g.list.map(worker => {
      const name = String(worker.name || '').trim();
      const parts = name.split(/\s+/).filter(Boolean);
      const first = formatSideNamePart(parts[0], false);
      const surname = formatSideNamePart(parts.slice(1).join(' '), true);
      const initials = (parts[0]?.[0] || '') + (parts[1]?.[0] || '');
      const ui = getWorkerUiState(worker, worker.date, options.now);
      const live = options.isToday && isWorkerActive(worker, worker.date, options.now);
      const start = getDutyStartTime(worker), end = getDutyEndTime(worker);
      const time = start && end ? clock(start) + '–' + clock(end) : '';
      const fatigue = getSideFatigue(name);
      return `<div class="mk-rad-row${live ? ' is-live' : ''}${options.isToday && ui.isDone ? ' is-done' : ''}" data-worker="${mkEscAttr(name)}">`
        + `<span class="mk-rad-av" aria-hidden="true">${mkEscAttr(initials)}</span>`
        + `<span class="mk-rad-nm"><b>${mkEscAttr(first)}</b>${surname ? `<i>${mkEscAttr(surname)}</i>` : ''}</span>`
        + `<span class="mk-rad-side"><span class="mk-rad-t">${mkEscAttr(time)}</span>`
        + `<span class="mk-rad-fat" style="--fat:${fatigue.score}%;--fat-c:${fatigue.color}" title="Nogurums ${fatigue.score}% ${mkEscAttr(fatigue.label || '')}"><i aria-hidden="true"></i>${fatigue.score}%</span></span></div>`;
    }).join('');
    const html = groups.filter(g => g.list.length).map(g =>
      `<section class="mk-rad-grp is-${g.key}"><h4 class="mk-rad-grp-h"><span>${g.title}</span><b>${g.list.length}</b></h4>${rows(g)}</section>`
    ).join('');
    container.classList.add('mk-rad-roster');
    container.innerHTML = html || '<span class="mk-duty-empty">ATPŪTA</span>';
  }

  function g_updatePanelsForDate() {
    const isToday = (activeDateStr === g_todayStr);
    const now = g_now();

    // RADIOGRAPHERS
    const radgContainer = document.getElementById('radiographers-duty');
    const radgNext = document.getElementById('radiographers-next');
    if (radgContainer) {
      // IMPORTANT: shift-day is already normalized to 08:00 rollover (see g_todayStr).
      // That means we no longer need to merge "active yesterday" at midnight.
      // We simply render the selected date's roster.
      let workersToShow = filterVisibleWorkers(getWorkersForDateWithDate(store, activeDateStr), isToday, now);
      renderDutyHeader('radiographers-shift-count', 'radiographers-duty', workersToShow, isToday, now, LEFT_ROLE.one, LEFT_ROLE.many);

      if (IS_RAD) renderRadRoster(radgContainer, workersToShow, { isToday, now });
      else renderSideDutyCards(radgContainer, workersToShow, {
        sourceStore: store,
        isToday,
        now,
        roleClass: 'mk-side-radiographer'
      });
    }
    // Hide next-card when not today
    const radgNextCard = radgNext && (radgNext.closest('.mk-next-card') || radgNext.closest('.next-box'));
    if (radgNextCard) radgNextCard.style.display = isToday ? '' : 'none';

    // RADIOLOGISTS (same dedupe)
    const radlContainer = document.getElementById('radiologists-duty');
    const radlNext = document.getElementById('radiologists-next');
    if (radlContainer) {
      // With the 08:00 rollover logic, "today" already points at the shift-start day,
      // so we don't need to mix in yesterday-at-midnight shifts (it created duplicates).
      let workersToShow = filterVisibleWorkers(getWorkersForDateWithDate(storeRad, activeDateStr), isToday, now);

      const seen = new Set();
      workersToShow = workersToShow.filter(w => {
        if (seen.has(w.name)) return false;
        seen.add(w.name);
        return true;
      });
      renderDutyHeader('radiologists-shift-count', 'radiologists-duty', workersToShow, isToday, now, 'radiologs', 'radiologi');

      renderSideDutyCards(radlContainer, workersToShow, {
        sourceStore: storeRad,
        isToday,
        now,
        roleClass: 'mk-side-radiologist'
      });
    }
    // Hide next-card when not today
    const radlNextCard = radlNext && (radlNext.closest('.mk-next-card') || radlNext.closest('.next-box'));
    if (radlNextCard) radlNextCard.style.display = isToday ? '' : 'none';

    // Next shifts (unchanged)
    if (radgNext) {
      if (isToday) {
        // "Next shift" means the next 08:00 day relative to the active shift-day.
        const [dd, mm, yy] = activeDateStr.split('.').map(Number);
        const base = new Date(yy, (mm||1) - 1, dd||1);
        base.setDate(base.getDate() + 1);
        const tomorrowStr = g_formatDate(base);
        renderNextShiftCard(radgNext, 'radiographers-next-summary', getWorkersForDateWithDate(store, tomorrowStr));
      } else { renderNextShiftCard(radgNext, 'radiographers-next-summary', []); }
    }

    if (radlNext) {
      if (isToday) {
        const [dd, mm, yy] = activeDateStr.split('.').map(Number);
        const base = new Date(yy, (mm||1) - 1, dd||1);
        base.setDate(base.getDate() + 1);
        const tomorrowStr = g_formatDate(base);
        renderNextShiftCard(radlNext, 'radiologists-next-summary', getWorkersForDateWithDate(storeRad, tomorrowStr));
      } else { renderNextShiftCard(radlNext, 'radiologists-next-summary', []); }
    }
  }

  function updateTimers() {
    const now = g_now();
    let shouldRefresh = false;
    updateShiftStripTimers(now);
    const shifts = new Map();
    document.querySelectorAll('.duty-timer').forEach(timer => {
      const workerName = timer.dataset.worker;
      const dateStr = timer.dataset.date;
      const startTime = timer.dataset.start;
      const endTime = timer.dataset.end;
      if (!workerName || !dateStr || !startTime || !endTime) return;
      const shift = timer.dataset.shift || '';
      const key = dateStr + '|' + startTime + '|' + endTime + '|' + shift;
      let uiState = shifts.get(key);
      if (!uiState) {
        uiState = getWorkerUiState({ startTime, endTime, shift }, dateStr, now);
        shifts.set(key, uiState);
      }
      if (uiState.isActive && uiState.remainingMs > 0) {
        // Analog dial (card-faces.js) shows this timer once a minute: no per-second text for it.
        if (timer.hidden || timer.classList.contains('wf-analog')) return;
        setTextIfChanged(timer.querySelector('.val'), uiState.timerText);
        const secsLeft = Math.floor(uiState.remainingMs / 1000);
        timer.classList.toggle('warning-critical', secsLeft <= 300);
        timer.classList.toggle('warning-low', secsLeft > 300 && secsLeft <= 900);
        return;
      }
      /* Vidus kartītes taimeris nav atsevišķs elements, ko var izmest — tas ir
         joslas vidējā aile. Beidzoties maiņai, atņemam tam .duty-timer (lai
         nākamajos tikšķos to vairs neķer) un palaižam pārzīmēšanu, kas ailē
         ieliks statisko maiņas logu. */
      if (timer.classList.contains('mk-mid-timer')) {
        timer.classList.remove('duty-timer');
        shouldRefresh = true;
        return;
      }
      const block = timer.closest('.duty-block');
      const badgeRow = timer.closest('.badge-row');
      timer.remove();
      if (block) block.classList.add('duty-done');
      if (badgeRow && !badgeRow.querySelector('.duty-done-badge')) {
        badgeRow.insertAdjacentHTML('beforeend', '<span class="duty-done-badge">Maiņa beigusies</span>');
      }
      shouldRefresh = true;
    });

    if (shouldRefresh) {
      setTimeout(() => {
        try { g_updatePanelsForDate(); } catch(e) {}
        try { g_updateList(); } catch(e) {}
        try { window.__refreshFatigueBars && window.__refreshFatigueBars(); } catch(e) {}
      }, 60);
    }
  }

  function setTextIfChanged(el, text) {
    if (!el) return;
    // A lone text node is changed in place. Setting textContent replaces the node, which counts as the element's
    // children changing, and every :has() rule on an element above then restyles all it governs: the timers
    // ticking once a second cost about 720 restyled elements each time (measured 2026-11-24). What is shown is
    // the same.
    var t = el.firstChild;
    if (text !== '' && t && t === el.lastChild && t.nodeType === 3) { if (t.data !== text) t.data = text; }
    else if (el.textContent !== text) el.textContent = text;
  }
  // Galvene X shows what is left of the shift as "19 h 15 min": it cannot be
  // mistaken for a clock time and changes once a minute, not every second.
  function rulerRemainingText(ms, clockText) {
    if (!document.documentElement.classList.contains('mk-hx')) return clockText;
    const totalMin = Math.max(0, Math.floor(ms / 60000));
    // The last minute is "< 1 min", never a misleading "0 min".
    if (!totalMin) return ms > 0 ? '< 1 min' : '0 min';
    const h = Math.floor(totalMin / 60), m = totalMin % 60;
    // Whole hours read as "3 h", not "3 h 0 min".
    return h ? (m ? h + ' h ' + m + ' min' : h + ' h') : m + ' min';
  }

  function updateShiftStripTimers(now) {
    const t = now instanceof Date ? now.getTime() : Date.now();
    document.querySelectorAll('.sl-times-strip').forEach(function(strip) {
      const elapsedEl = strip.querySelector('.sl-ts-elapsed');
      const remainEl = strip.querySelector('.sl-ts-rem[data-end-ms]');
      const startMs = Number(strip.getAttribute('data-start-ms') || 0);
      const endMs = Number(strip.getAttribute('data-end-ms') || (remainEl && remainEl.getAttribute('data-end-ms')) || 0);
      if (elapsedEl && startMs) {
        const elapsedMs = Math.max(0, t - startMs);
        const h = Math.floor(elapsedMs / 3600000);
        const m = Math.floor((elapsedMs % 3600000) / 60000);
        setTextIfChanged(elapsedEl, String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'));
      }
      if (remainEl && endMs) {
        const remainingMs = Math.max(0, endMs - t);
        const h = Math.floor(remainingMs / 3600000);
        const m = Math.floor((remainingMs % 3600000) / 60000);
        const s = Math.floor((remainingMs % 60000) / 1000);
        setTextIfChanged(remainEl, String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'));
        remainEl.style.color = remainingMs > 14400000 ? 'rgba(100,210,255,0.95)' : remainingMs > 7200000 ? 'rgba(251,191,36,0.95)' : 'rgba(239,68,68,0.95)';

        // Low-performance mode skips the heavy ruler rebuild for four out of
        // five ticks. Keep the lightweight pill clock/countdown truly live.
        // Only a changed text is written: an equal write still replaces the
        // node and re-lays the pill out, every second.
        const wrap = strip.closest('#shift-progress-wrap');
        const rNow = wrap && wrap.querySelector('.sl-ruler-now');
        if (rNow) {
          const clockEl = rNow.querySelector('.sl-rn-clock');
          const remainingEl = rNow.querySelector('.sl-rn-remaining');
          if (clockEl) {
            const current = new Date(t);
            setTextIfChanged(clockEl, String(current.getHours()).padStart(2, '0') + ':' + String(current.getMinutes()).padStart(2, '0'));
          }
          if (remainingEl) setTextIfChanged(remainingEl, rulerRemainingText(remainingMs, remainEl.textContent));
          const _sStart = Number(strip.dataset.startMs) || 0, _sEnd = Number(strip.dataset.endMs) || 0;
          _updateRulerIcons(rNow, t, remainingMs, _sEnd - _sStart);
          const label = 'Tagad ' + (clockEl ? clockEl.textContent : '') + ', atlicis ' + (remainingEl ? remainingEl.textContent : '');
          if (rNow.getAttribute('aria-label') !== label) rNow.setAttribute('aria-label', label);
        }
      }
    });
  }

  var __minkaLastLiveHeavyPaint = 0;
  function __minkaCalendarLowPerf(){
    var root = document.documentElement;
    return document.hidden ||
      root.getAttribute('data-performance') === 'low' ||
      root.classList.contains('mk-low-spec') ||
      root.classList.contains('mk-no-anim');
  }

  window.__nsBarSync = function() { try { g_updateLive(true); } catch(_e){} };

  let __minkaRolloverTimers = [];
  function g_clearRolloverTimers() {
    __minkaRolloverTimers.forEach(function(timer) { window.clearTimeout(timer); });
    __minkaRolloverTimers = [];
  }

  function g_rolloverPreviewTrace(message) {
    let enabled = false;
    try {
      const params = new URLSearchParams(window.location.search);
      enabled = params.get('previewRollover') === '1';
    }
    catch (_error) {}
    if (!enabled) return;
    let output = document.getElementById('minkaRolloverPreviewTrace');
    if (!output) {
      output = document.createElement('output');
      output.id = 'minkaRolloverPreviewTrace';
      output.hidden = true;
      document.body.appendChild(output);
    }
    output.textContent += (output.textContent ? '\n' : '') + String(message || '');
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'minka:rollover-preview-trace', message: String(message || '') }, window.location.origin);
      }
    } catch (_error) {}
  }

  function g_playRolloverShiftEmojis() {
    let confettiEngine = window.MinkaEmojiParticles;
    try {
      if (window.parent && window.parent !== window && window.parent.MinkaEmojiParticles) {
        confettiEngine = window.parent.MinkaEmojiParticles;
      }
    } catch (_error) {}
    // RG: the shift change plays the RG flow video (index.html) instead of the
    // confetti; the arrivals fly in when it has finished. /rad and the mobile
    // page (no player) keep the confetti.
    let playFlow = null;
    if (!IS_RAD) {
      try {
        if (window.parent && window.parent !== window && typeof window.parent.__mkPlayFlow === 'function') playFlow = window.parent.__mkPlayFlow;
      } catch (_error) {}
    }
    if (!playFlow && (!confettiEngine || typeof confettiEngine.confetti !== 'function')) return;
    g_clearRolloverTimers();

    const workerKey = function(value) {
      return String(value || '').trim().toLocaleUpperCase('lv-LV');
    };
    const isLiveMoodTarget = function(person) {
      if (!person || person.hidden || !person.isConnected) return false;
      const rect = person.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const moodPeople = Array.from(document.querySelectorAll('.rg-feedback-card .rg-mood-person[data-rg-worker]'))
      .filter(isLiveMoodTarget);
    const incomingCards = Array.from(document.querySelectorAll(
      '#grafiks-list .mk-mid-card[data-worker], #grafiks-list .list-row[data-worker]'
    ));
    const cardIdentity = function(card) {
      const sourceEmoji = card.querySelector('.mk-mid-bg-emoji')
        || card.querySelector('.mk-mid-person-emoji')
        || card.querySelector('.mk-mid-meta-emoji');
      const glyph = safeEmojiText(
        (sourceEmoji && sourceEmoji.textContent && sourceEmoji.textContent.trim())
        || workerKey(card.getAttribute('data-worker')).split(/\s+/).map(function(part) { return part.charAt(0); }).join('').slice(0, 2)
      );
      return { source: sourceEmoji || card, glyph: glyph };
    };

    // Confetti depends only on the incoming roster. The constellation around
    // the mood orb is painted in idle time and often does not exist during the
    // first rollover frame; tying confetti to those targets made the whole
    // celebration silently disappear.
    const confettiGlyphs = incomingCards.map(function(card) { return cardIdentity(card).glyph; }).filter(Boolean);
    if (!confettiGlyphs.length) confettiGlyphs.push('✨', '🎉', '⭐');

    // Plan every incoming identity now, but resolve its mood destination only
    // when that flight actually starts. The mood constellation is mounted in
    // idle time and is commonly still empty in this first rollover frame.
    const flights = [];
    incomingCards.forEach(function(card) {
      const worker = workerKey(card.getAttribute('data-worker'));
      if (!worker) return;
      const identity = cardIdentity(card);
      const glyph = safeEmojiText(identity.glyph);
      const textMode = /^[\p{L}\p{N}]{1,3}$/u.test(glyph);
      if (glyph) flights.push({
        worker: worker,
        glyph: glyph,
        textMode: textMode
      });
    });
    g_rolloverPreviewTrace('targets-ready:' + moodPeople.length + ':planned=' + flights.length);
    const liveFlightParts = function(flight) {
      const liveCard = Array.from(document.querySelectorAll('#grafiks-list .mk-mid-card[data-worker], #grafiks-list .list-row[data-worker]'))
        .find(function(card) { return workerKey(card.getAttribute('data-worker')) === flight.worker; });
      const liveTarget = Array.from(document.querySelectorAll('.rg-feedback-card .rg-mood-person[data-rg-worker]'))
        .find(function(person) {
          return workerKey(person.getAttribute('data-rg-worker')) === flight.worker && isLiveMoodTarget(person);
        });
      if (!liveCard || !liveTarget) return null;
      return {
        source: liveCard.querySelector('.mk-mid-bg-emoji')
          || liveCard.querySelector('.mk-mid-person-emoji')
          || liveCard.querySelector('.mk-mid-meta-emoji')
          || liveCard,
        target: liveTarget
      };
    };
    const lowPerf = __minkaCalendarLowPerf();
    const confettiWait = lowPerf ? 3200 : 3900;
    const flightDuration = lowPerf ? 1320 : 1580;
    const flightStagger = lowPerf ? 440 : 520;

    // Phase 1: the whole PWA celebrates first: the RG flow video, or (/rad,
    // mobile) the confetti. Particle quality scales the 76 requested pieces
    // down to ~26 on a 2-core/2-GB workstation.
    if (!playFlow) {
      confettiEngine.confetti(confettiGlyphs, {
        count: 76,
        delaySpread: 220,
        duration: lowPerf ? 2300 : 2800,
        durationSpread: lowPerf ? 600 : 800
      });
      g_rolloverPreviewTrace('confetti:' + confettiGlyphs.length);
    }

    // Phase 2: only after the final confetti has cleared, incoming people travel
    // into their own place around the mood. Starts are deliberately staggered so
    // each identity reads as one clean arrival rather than a fast swarm.
    const launchFlight = function(flight, attempt) {
      const live = liveFlightParts(flight);
      if (!live) {
        // Usually one retry is enough; keep a short bounded window for a busy
        // machine where the idle mood paint lands after the confetti clears.
        if (attempt < 8) {
          const retryTimer = window.setTimeout(function() { launchFlight(flight, attempt + 1); }, 180);
          __minkaRolloverTimers.push(retryTimer);
          return;
        }
        g_rolloverPreviewTrace('missing:' + flight.worker);
        return;
      }
      g_rolloverPreviewTrace('flight:' + flight.worker);
      const flightEngine = window.MinkaEmojiParticles || confettiEngine;
      if (!flightEngine || typeof flightEngine.flyTo !== 'function') return;
      flightEngine.flyTo(live.source, live.target, flight.glyph, {
        count: 1,
        size: flight.textMode ? 30 : 40,
        textMode: flight.textMode,
        color: '#ecffff',
        duration: flightDuration,
        targetSpread: 5,
        endScale: .2,
        peakScale: 1.42,
        peakAt: .34,
        arcSpread: 72,
        lift: 104,
        trail: true,
        onComplete: function() {
          const landed = liveFlightParts(flight);
          if (!landed) {
            g_rolloverPreviewTrace('landing-missing:' + flight.worker);
            return;
          }
          g_rolloverPreviewTrace('landed:' + flight.worker);
          if (typeof flightEngine.fusion === 'function') {
            flightEngine.fusion(landed.target);
          }
          const landing = landed.target.querySelector('.rg-mood-person-glass');
          if (!landing || typeof landing.animate !== 'function') return;
          // Animate the individual scale property so the staff bubble keeps
          // its fixed glass angle/foreshortening from --rg-bubble-*.
          landing.animate([
            { scale: '1' },
            { scale: '1.2', offset: .34 },
            { scale: '.96', offset: .7 },
            { scale: '1' }
          ], { duration: lowPerf ? 360 : 440, easing: 'cubic-bezier(.2,.85,.3,1)' });
        }
      });
    };
    const scheduleFlights = function(firstAt) {
      flights.forEach(function(flight, index) {
        const flyTimer = window.setTimeout(function() {
          launchFlight(flight, 0);
        }, firstAt + index * flightStagger);
        __minkaRolloverTimers.push(flyTimer);
      });
    };
    if (playFlow) {
      g_rolloverPreviewTrace('flow-video');
      Promise.resolve(playFlow({ reason: 'shift' })).then(function() { scheduleFlights(420); }, function() { scheduleFlights(420); });
    } else {
      scheduleFlights(confettiWait);
    }
    if (confettiEngine && typeof confettiEngine.haptic === 'function') confettiEngine.haptic('success');
  }

  let __minkaRolloverPreviewStarted = false;
  function g_maybePreviewRollover() {
    if (__minkaRolloverPreviewStarted || !g_todayStr) return;
    try {
      if (new URLSearchParams(window.location.search).get('previewRollover') !== '1') return;
    } catch (_error) { return; }
    __minkaRolloverPreviewStarted = true;
    let previewDelay = 700;
    try {
      previewDelay = Math.max(300, Math.min(30000,
        Number(new URLSearchParams(window.location.search).get('previewRolloverDelay')) || 700));
    } catch (_error) {}
    window.setTimeout(function() {
      const parts = String(g_todayStr).split('.').map(Number);
      const next = new Date(parts[2], Math.max(0, parts[1] - 1), parts[0]);
      next.setDate(next.getDate() + 1);
      const switched = g_selectDateWithMonthSync(g_formatDate(next));
      if (!switched) return;
      requestAnimationFrame(function() {
        window.setTimeout(g_playRolloverShiftEmojis, 460);
      });
    }, previewDelay);
  }

  function g_updateLive(force) {
    const now = g_now();
    if (document.hidden) return;

    // Recompute g_todayStr every tick — fixes month-boundary bug where page loaded
    // before 08:00 kept showing previous day's workers after the 08:00 rollover
    const _eff = new Date(now);
    if (_eff.getHours() < 8) _eff.setDate(_eff.getDate() - 1);
    const _newToday = `${String(_eff.getDate()).padStart(2,'0')}.${String(_eff.getMonth()+1).padStart(2,'0')}.${_eff.getFullYear()}`;
    if (_newToday !== g_todayStr) {
      // A day boundary is never allowed through the low-spec 5 s throttle. The
      // previous order expired every old timer first (rendering “Nav datu”), then
      // waited up to four more seconds before selecting the incoming roster.
      force = true;
      const wasViewingToday = activeDateStr === g_todayStr;
      const previousToday = g_todayStr;
      g_todayStr = _newToday;
      window.__g_todayStr = g_todayStr;
      // Follow the rollover only when the user was on the live duty-day. This
      // also changes the month picker at 08:00 across a month boundary.
      // Do not rebuild the month strip and side panels a second time:
      // g_selectDateWithMonthSync() already owns those updates when following
      // the live day. Within one month only the two `today-pill` classes need
      // changing; at a month boundary the helper renders the new strip once.
      const targetMonth = wasViewingToday ? g_getMonthForDate(_newToday) : '';
      const changesMonth = !!(targetMonth && targetMonth !== activeMonth);
      if (!changesMonth) g_refreshTodayPill(previousToday, _newToday);
      const followed = wasViewingToday && g_selectDateWithMonthSync(_newToday);
      g_rolloverPreviewTrace('clock-boundary:' + previousToday + '>' + _newToday + ':followed=' + (followed ? '1' : '0'));
      if (!followed) {
        g_applyTodayUI();
        if (activeDateStr === _newToday) g_updatePanelsForDate();
      }
      requestAnimationFrame(function () {
        if (followed) g_playRolloverShiftEmojis();
        try {
          window.dispatchEvent(new CustomEvent('minka:auto-day-rollover', {
            detail: { from: previousToday, to: _newToday, followed: !!followed }
          }));
        } catch (_error) {}
      });
      // Revalidate after the atomic local rollover as well. Existing cards stay
      // visible while the request is in flight, and any last-minute sheet edit
      // replaces them only after a complete response arrives.
      g_init(0, true);
    }

    // Keep the 08:00 rollover check above even while browsing another date,
    // but do not scan rosters or update hidden timers/rulers for those dates.
    if (activeDateStr !== g_todayStr) return;

    // Keep clocks live every second, but do not rebuild gradients, rulers,
    // night lanes and stop markers every second. A 2 s visual step is
    // imperceptible on a 24 h bar; weak machines use 5 s. The 08:00 rollover
    // check intentionally runs before this guard and therefore remains exact.
    const heavyPaintInterval = __minkaCalendarLowPerf() ? 5000 : 2000;
    if (!force && __minkaLastLiveHeavyPaint && (now - __minkaLastLiveHeavyPaint) < heavyPaintInterval) {
      updateTimers();
      return;
    }
    __minkaLastLiveHeavyPaint = now;

    // Shift progress bar is pinned to the CURRENT shift day (g_todayStr), not the
    // calendar day you click. It only rolls over when a new night shift begins (08:00).
    const displayNow = getDisplayNowForDate(g_todayStr, now);

    // Try to find the currently active shift among today's workers
    let activeEnd = null;
    let activeStart = null;
    let activeDur = 0;
    let activeStops = [];
    const allStores = [store, storeRad];
    for (const s of allStores) {
      for (const today of dayRows(s, g_todayStr)) {
        for (const w of today.workers) {
          const dutyStartTime = getDutyStartTime(w);
          if (!dutyStartTime || !getDutyEndTime(w)) continue;
          if (isPreviousShiftDayCarryover(w, g_todayStr)) continue;
          const dutyStart = createDateFromDateTime(g_todayStr, dutyStartTime);
          const end = getShiftEnd(w, g_todayStr, dutyStart);
          if (!end || !(now >= dutyStart && now < end)) continue;
          const [sh, sm] = dutyStartTime.split(':').map(Number);
          const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), sh, sm, 0);
          if (start > now) start.setDate(start.getDate() - 1);
          const dur = end - start;
          // Prefer the LONGEST shift (24h beats 12h nakts)
          if (dur > activeDur) {
            activeDur = dur;
            activeEnd = end;
            activeStart = start;
          }
          activeStops.push({
            name: w.name || '',
            emoji: getSidePersonEmoji(w.name || ''),
            end: end,
            endLabel: `${String(end.getHours()).padStart(2,'0')}:${String(end.getMinutes()).padStart(2,'0')}`,
            start: start,
            shiftH: getDutyShiftHours(w) || Math.round((end - start) / 3600000),
            isRadiologist: s === storeRad
          });
        }
      }
    }

    activeStops.sort((a, b) => a.end - b.end || a.name.localeCompare(b.name));

    const splitPlan = getNightSplitPlan(g_todayStr);

    const fixedShiftRange = getNightSplitBarRange(g_todayStr);
    if (fixedShiftRange) {
      activeStart = fixedShiftRange.start;
      activeEnd = fixedShiftRange.end;
    } else {
      // Fallback
      if (!activeEnd) {
        activeEnd = new Date(now);
        if (now.getHours() >= 8) activeEnd.setDate(activeEnd.getDate() + 1);
        activeEnd.setHours(8, 0, 0, 0);
      }
      if (!activeStart) {
        activeStart = new Date(now);
        if (now.getHours() >= 8) activeStart.setHours(8, 0, 0, 0);
        else { activeStart.setDate(activeStart.getDate() - 1); activeStart.setHours(8, 0, 0, 0); }
      }
    }

    let diff = activeEnd - displayNow;
    if (diff <= 0 && activeDateStr === g_todayStr) {
      const nextDate = g_getNextKnownDate(activeDateStr);
      if (nextDate) {
        g_selectDay(nextDate);
        return;
      }
    }
    const totalDur = Math.max(1, activeEnd - activeStart);
    const elapsed = Math.max(0, displayNow - activeStart);
    const pct = Math.max(0, Math.min(100, (elapsed / totalDur) * 100));
    const splitOverlay = splitPlan ? mapNightSplitToRange(splitPlan, activeStart, activeEnd) : null;
    const splitBarRange = splitPlan ? getNightSplitBarRange(g_todayStr) : null;
    const splitBarOverlay = (splitPlan && splitBarRange)
      ? mapNightSplitToRange(splitPlan, splitBarRange.start, splitBarRange.end)
      : null;

    // ── Day/Night track background gradient ──────────────────────────────
    function buildDayNightTrackBg(startMs, endMs) {
      var total = endMs - startMs;
      if (total <= 0) return 'rgba(255,255,255,0.10)';
      function toPct(ms) { return Math.max(0, Math.min(100, (ms - startMs) / total * 100)); }
      function isDay(h) { return h >= 6 && h < 22; }
      var DAY = 'rgba(245,158,11,0.28)';  // warm amber — day
      var NGT = 'rgba(67,56,202,0.40)';   // deep indigo — night
      var startH = new Date(startMs).getHours();
      var parts = [(isDay(startH) ? DAY : NGT) + ' 0%'];
      var t = new Date(startMs);
      t.setMinutes(0, 0, 0);
      t.setHours(t.getHours() + 1);
      while (t.getTime() < endMs) {
        var h = t.getHours();
        if (h === 6 || h === 22) {
          var p = toPct(t.getTime()).toFixed(1);
          parts.push((h === 22 ? DAY : NGT) + ' ' + p + '%');
          parts.push((h === 6  ? DAY : NGT) + ' ' + p + '%');
        }
        t.setHours(t.getHours() + 1);
      }
      var endH = new Date(endMs).getHours();
      parts.push((isDay(endH) ? DAY : NGT) + ' 100%');
      return 'linear-gradient(90deg, ' + parts.join(', ') + ')';
    }

    // ── Sun / Moon icon overlay ──────────────────────────────────────────
    // The bar is rebuilt on every live tick (5 s on low-spec PCs), but its
    // icons and hour marks only change with the shift: rewriting identical
    // markup made the whole page lay out again each time (~75 ms).
    function updateBarIcons(iconsEl, startMs, endMs, dur) {
      if (!iconsEl) return;
      var key = startMs + '|' + endMs;
      if (iconsEl._mkKey === key) return;
      iconsEl._mkKey = key;
      function toPct(ms) { return Math.max(0, Math.min(100, (ms - startMs) / dur * 100)); }
      var icons = [];
      // Sun at 14:00 on shift-start date
      var sunT = new Date(startMs); sunT.setHours(14, 0, 0, 0);
      var sunP = toPct(sunT.getTime());
      // sun icon disabled
      // if (sunP > 2 && sunP < 98) icons.push({ type: 'sun', pct: sunP });
      // Moon at 02:00 — scan +0, +1, +2 days
      for (var d = 0; d <= 2; d++) {
        var moonT = new Date(startMs); moonT.setHours(2, 0, 0, 0); moonT.setDate(moonT.getDate() + d);
        var moonP = toPct(moonT.getTime());
        if (moonP > 2 && moonP < 98) { icons.push({ type: 'moon', pct: moonP }); break; }
      }
      if (!icons.length) { iconsEl.innerHTML = ''; return; }
      iconsEl.innerHTML = icons.map(function(ic) {
        var s = 'left:' + ic.pct.toFixed(2) + '%';
        if (ic.type === 'sun') {
          return '<div class="sbi-icon sbi-sun" style="' + s + '">' +
            '<svg width="22" height="22" viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg">' +
            '<circle cx="11" cy="11" r="8" fill="#fbbf24" opacity="0.10"/>' +
            '<circle cx="11" cy="11" r="5" fill="#fbbf24" opacity="0.92"/>' +
            '<g stroke="#fbbf24" stroke-width="1.4" stroke-linecap="round" opacity="0.60">' +
            '<line x1="11" y1="2" x2="11" y2="4.2"/>' +
            '<line x1="11" y1="17.8" x2="11" y2="20"/>' +
            '<line x1="2" y1="11" x2="4.2" y2="11"/>' +
            '<line x1="17.8" y1="11" x2="20" y2="11"/>' +
            '<line x1="4.6" y1="4.6" x2="6.2" y2="6.2"/>' +
            '<line x1="15.8" y1="15.8" x2="17.4" y2="17.4"/>' +
            '<line x1="17.4" y1="4.6" x2="15.8" y2="6.2"/>' +
            '<line x1="6.2" y1="15.8" x2="4.6" y2="17.4"/>' +
            '</g>' +
            '</svg></div>';
        } else {
          var uid = 'mm' + Math.random().toString(36).slice(2,7);
          return '<div class="sbi-icon sbi-moon" style="' + s + '">' +
            '<svg width="20" height="20" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">' +
            '<defs><mask id="' + uid + '"><rect width="20" height="20" fill="white"/>' +
            '<circle cx="12.5" cy="8" r="5.5" fill="black"/></mask></defs>' +
            '<circle cx="10" cy="10" r="8" fill="#818cf8" opacity="0.10"/>' +
            '<circle cx="9" cy="10" r="6" fill="#a78bfa" opacity="0.92" mask="url(#' + uid + ')"/>' +
            '</svg></div>';
        }
      }).join('');
    }

    // ── Time ruler below bar ─────────────────────────────────────────────
    function updateBarRuler(rulerEl, startMs, endMs, dur) {
      if (!rulerEl) return;
      var key = startMs + '|' + endMs;
      if (rulerEl._mkKey === key) return;
      rulerEl._mkKey = key;
      // Fixed anchors: 08, 14, 20, 02, 08 (6-hour grid)
      var anchors = [[0,8],[0,14],[0,20],[1,2],[1,8],[1,14],[1,20],[2,2],[2,8]];
      var sunH  = { 14: true };
      var moonH = { 2: true };
      var d0 = new Date(startMs); d0.setHours(0,0,0,0);
      var ticks = [];
      anchors.forEach(function(pair) {
        var t = new Date(d0.getTime());
        t.setDate(t.getDate() + pair[0]);
        t.setHours(pair[1], 0, 0, 0);
        if (t.getTime() >= startMs && t.getTime() <= endMs) {
          ticks.push({ ms: t.getTime(), h: pair[1] });
        }
      });
      if (!ticks.length) { rulerEl.innerHTML = ''; return; }
      rulerEl.innerHTML = ticks.map(function(tk, i) {
        var pct = ((tk.ms - startMs) / dur * 100).toFixed(2);
        var xform = i === 0 ? 'translateX(0)' :
                    i === ticks.length - 1 ? 'translateX(-100%)' :
                    'translateX(-50%)';
        var cls = sunH[tk.h]  ? ' sbt-tick-sun'  :
                  moonH[tk.h] ? ' sbt-tick-moon' : '';
        var label = String(tk.h).padStart(2,'0') + ':00';
        return '<span class="sbt-tick' + cls + '" style="left:' + pct + '%;transform:' + xform + '">' + label + '</span>';
      }).join('');
    }

    // Format helpers
    function fmtHM(ms) {
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      return h > 0 ? `${h}h ${String(m).padStart(2,'0')}m` : `${m}m`;
    }
    function fmtHHMM(d) {
      return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    }
    function fmtHMS(ms) {
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      const s = Math.floor((ms % 60000) / 1000);
      return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    }

    // Update progress bar elements
    const wrap = document.getElementById('shift-progress-wrap');
    const track = document.getElementById('shift-bar-track');
    const fill = document.getElementById('shift-bar-fill');
    const labelsEl = document.getElementById('shift-progress-segments');
    const scrubber = document.getElementById('shift-bar-scrubber');
    const tooltip = document.getElementById('shift-bar-tooltip');
    const elapsedEl = document.getElementById('shift-elapsed-label');
    const remainEl = document.getElementById('grafiks-countdown');
    const startLbl = document.getElementById('shift-start-label');
    const endLbl = document.getElementById('shift-end-label');
    const stopsEl = document.getElementById('shift-progress-stops');

    if (wrap) {
      wrap.hidden = false;
      // Wire night-split bar toggle button
      const nsBarToggle = document.getElementById('ns-bar-toggle');
      if (nsBarToggle) {
        nsBarToggle.hidden = !splitPlan;
        // Moon glow intensity based on time of day
        (function() {
          var _h = displayNow.getHours() + displayNow.getMinutes() / 60;
          var _mg = 0;
          if (_h >= 6 && _h < 18) { _mg = 0; }
          else if (_h >= 18 && _h < 21) { _mg = (_h - 18) / 3 * 0.45; }
          else if (_h >= 21 && _h < 23) { _mg = 0.45 + (_h - 21) / 2 * 0.55; }
          else if (_h >= 4 && _h < 6)  { _mg = (_h < 5) ? 1.0 : (6 - _h); }
          else { _mg = 1.0; }
          nsBarToggle.style.setProperty('--mg', _mg.toFixed(3));
          nsBarToggle.style.setProperty('--mg-spd', (2.5 - _mg * 1.5).toFixed(2) + 's');
        })();
        wrap.classList.toggle('ns-bar-active', _nsBarOn && !!splitPlan);
        if (!nsBarToggle._wired) {
          nsBarToggle._wired = true;
          nsBarToggle.addEventListener('click', function() {
            _nsBarOn = !_nsBarOn;
            nsBarToggle.classList.toggle('is-on', _nsBarOn);
            var w = document.getElementById('shift-progress-wrap');
            if (w) w.classList.toggle('ns-bar-active', _nsBarOn);
            // Immediately re-render lanes with new axis
            try { g_updateLive(true); } catch(_e) {}
          });
        }
        nsBarToggle.classList.toggle('is-on', _nsBarOn);
      }
      const effectiveOverlay = _nsBarOn ? (splitBarOverlay || splitOverlay) : null;
      const visualStart = effectiveOverlay ? effectiveOverlay.start : activeStart;
      const visualEnd = effectiveOverlay ? effectiveOverlay.end : activeEnd;
      const visualDur = Math.max(1, visualEnd - visualStart);
      const visualElapsed = Math.max(0, displayNow - visualStart);
      const visualPct = Math.max(0, Math.min(100, (visualElapsed / visualDur) * 100));
      if (track) {
        if (effectiveOverlay && effectiveOverlay.segments && effectiveOverlay.segments.length) {
          const splitGradient = buildNightSplitGradient(effectiveOverlay.segments, effectiveOverlay.start, effectiveOverlay.end);
          track._mkBg = '';
          track.style.setProperty('background', splitGradient + ', linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.00) 35%, rgba(255,255,255,0.15) 48%, rgba(255,255,255,0.26) 50%, rgba(255,255,255,0.15) 52%, rgba(255,255,255,0.00) 65%, transparent 100%)', 'important');
          track.classList.add('has-night-split');
          track.style.setProperty('box-shadow', 'inset 0 0 0 1px rgba(255,255,255,0.05)', 'important');
        } else {
          // classList.remove() rewrites the attribute even when the class is absent.
          if (track.classList.contains('has-night-split')) track.classList.remove('has-night-split');
          var dnBg = buildDayNightTrackBg(activeStart.getTime(), activeEnd.getTime());
          if (track._mkBg !== dnBg) {
            track._mkBg = dnBg;
            track.style.setProperty('background', dnBg, 'important');
            track.style.setProperty('box-shadow', 'inset 0 1px 3px rgba(0,0,0,0.5), inset 0 -1px 0 rgba(255,255,255,0.03)', 'important');
          }
        }
      }
      // Sun / moon icons (only in normal mode, not overlay)
      var iconsEl = document.getElementById('shift-bar-icons');
      if (!effectiveOverlay || !(effectiveOverlay.segments && effectiveOverlay.segments.length)) {
        updateBarIcons(iconsEl, activeStart.getTime(), activeEnd.getTime(), totalDur);
      } else if (iconsEl && iconsEl._mkKey !== '') {
        iconsEl._mkKey = '';
        iconsEl.innerHTML = '';
      }
      // Time ruler below bar
      var rulerEl = document.getElementById('shift-bar-ruler');
      updateBarRuler(rulerEl, visualStart.getTime(), visualEnd.getTime(), visualDur);
      if (fill) fill.style.width = visualPct + '%';
      if (fill) {
        if (effectiveOverlay && effectiveOverlay.segments && effectiveOverlay.segments.length) {
          fill.style.setProperty('background', 'linear-gradient(90deg, rgba(255,255,255,0.26), rgba(255,255,255,0.08))', 'important');
        } else {
          fill.style.setProperty('background', 'linear-gradient(90deg, #7c3aed 0%, #5b21b6 28%, #1e40af 62%, #0284c7 100%)', 'important');
        }
      }
      const belowEl = document.getElementById('shift-progress-below');
      if (labelsEl) {
        if (effectiveOverlay && effectiveOverlay.segments && effectiveOverlay.segments.length) {
          labelsEl.innerHTML = buildNightSplitMeta(effectiveOverlay.segments, effectiveOverlay.start, effectiveOverlay.end, displayNow);
          labelsEl.hidden = false;
          initNsBarDrag(labelsEl);
        } else if (!labelsEl.hidden || labelsEl.firstChild) {
          labelsEl.innerHTML = '';
          labelsEl.hidden = true;
        }
      }
      if (belowEl && (!belowEl.hidden || belowEl.firstChild)) {
        belowEl.innerHTML = '';
        belowEl.hidden = true;
      }
      if (scrubber) scrubber.style.left = visualPct + '%';
      if (scrubber && effectiveOverlay && effectiveOverlay.segments && effectiveOverlay.segments.length) {
        let currentSeg = effectiveOverlay.segments.find(function(seg) { return displayNow >= seg.start && displayNow < seg.end; }) || null;
        if (currentSeg && currentSeg.color) {
          const segBg = currentSeg.color.bg || 'rgba(255,255,255,0.14)';
          const segGlow = currentSeg.color.glow || segBg;
          scrubber.style.setProperty('background', 'transparent', 'important');
          scrubber.style.setProperty('border', '2px solid rgba(255,255,255,0.92)', 'important');
          scrubber.style.setProperty('box-shadow', '0 0 0 3px ' + segBg + ', 0 0 18px ' + segGlow, 'important');
        } else {
          scrubber.style.setProperty('background', 'transparent', 'important');
          scrubber.style.setProperty('border', '2px solid rgba(255,255,255,0.9)', 'important');
          scrubber.style.setProperty('box-shadow', '0 0 0 3px rgba(255,255,255,0.1), 0 0 16px rgba(255,255,255,0.35)', 'important');
        }
      } else if (scrubber) {
        scrubber.style.setProperty('background', 'transparent', 'important');
        scrubber.style.setProperty('border', '2px solid rgba(255,255,255,0.9)', 'important');
        scrubber.style.setProperty('box-shadow', '0 0 0 3px rgba(255,255,255,0.1), 0 0 16px rgba(255,255,255,0.35)', 'important');
      }
      const effectiveDiff = Math.max(0, visualEnd - displayNow);
      const effectiveElapsedHm = fmtHM(visualElapsed);
      if (tooltip) tooltip.textContent = fmtHHMM(displayNow);
      if (elapsedEl) {
        const _eh = Math.floor(visualElapsed / 3600000);
        const _em = Math.floor((visualElapsed % 3600000) / 60000);
        elapsedEl.textContent = String(_eh).padStart(2,'0') + ':' + String(_em).padStart(2,'0');
      }
      if (remainEl) {
        const h = Math.floor(effectiveDiff / 3600000);
        const m = Math.floor((effectiveDiff % 3600000) / 60000);
        const s = Math.floor((effectiveDiff % 60000) / 1000);
        remainEl.textContent = String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
        // Color urgency: green > 4h, amber 2-4h, red < 2h
        const hoursLeft = effectiveDiff / 3600000;
        remainEl.dataset.urgency = hoursLeft > 4 ? 'ok' : hoursLeft > 2 ? 'warn' : 'crit';
      }
      if (startLbl) startLbl.textContent = fmtHHMM(visualStart);
      if (endLbl) endLbl.textContent = fmtHHMM(visualEnd);
      if (stopsEl) {
        if (activeStops.length) {
          var groupedStops = [];
          activeStops.forEach(function(stop) {
            var key = String(stop.end.getTime());
            var lastGroup = groupedStops[groupedStops.length - 1];
            if (lastGroup && lastGroup.key === key) {
              lastGroup.items.push(stop);
              if (stop.isRadiologist) lastGroup.hasRadiologist = true;
            } else {
              groupedStops.push({
                key: key,
                end: stop.end,
                endLabel: stop.endLabel,
                items: [stop],
                hasRadiologist: !!stop.isRadiologist
              });
            }
          });
          var nowMs = Date.now();
          g_shiftStopExits.forEach(function(exitGroup, key) {
            if (exitGroup.expiresAt <= nowMs) g_shiftStopExits.delete(key);
          });
          var nextGroups = new Map();
          groupedStops.forEach(function(group) {
            nextGroups.set(group.key, group);
          });
          g_shiftStopGroups.forEach(function(prevGroup, key) {
            if (!nextGroups.has(key) && !g_shiftStopExits.has(key)) {
              g_shiftStopExits.set(key, Object.assign({}, prevGroup, { exiting: true, expiresAt: nowMs + 700 }));
            }
          });
          g_shiftStopGroups = nextGroups;
          var displayGroups = groupedStops.concat(
            Array.from(g_shiftStopExits.values()).filter(function(group) {
              return !nextGroups.has(group.key);
            })
          ).sort(function(a, b) {
            return a.end - b.end;
          });
          var renderKey = JSON.stringify(displayGroups.map(function(group, index) {
            return {
              key: group.key,
              exiting: !!group.exiting,
              primary: index === 0 && !group.exiting,
              rad: !!group.hasRadiologist,
              items: group.items.map(function(stop) {
                return { name: stop.name, emoji: stop.emoji || '' };
              })
            };
          }));
          if (renderKey !== g_shiftStopsRenderKey) {
            g_shiftStopPopoverData = Object.create(null);
            stopsEl.innerHTML = displayGroups.map((group, index) => {
              const tone = index === 0 && !group.exiting ? ' is-primary' : '';
              const dept = group.hasRadiologist ? ' is-rad' : '';
              const stopPct = Math.max(0, Math.min(100, ((group.end - activeStart) / totalDur) * 100));
              g_shiftStopPopoverData[group.key] = {
                time: group.endLabel,
                rows: group.items.map(function(stop) {
                  return { name: stop.name, emoji: stop.emoji || '' };
                })
              };
              return `<div class="shift-stop${tone}${dept}${group.exiting ? ' is-exiting' : ''}">
                <button class="shift-stop-pin" type="button" data-stop-key="${mkEscAttr(group.key)}" style="left:${stopPct}%" aria-label="${mkEscAttr(group.endLabel)}">
                  <span class="shift-stop-dot"></span>
                </button>
              </div>`;
            }).join('');
            stopsEl.querySelectorAll('.shift-stop-pin[data-stop-key]').forEach(function(pin) {
              pin.addEventListener('mouseenter', function() { showShiftStopPopover(pin); });
              pin.addEventListener('mouseleave', function() { scheduleHideShiftStopPopover(); });
              pin.addEventListener('focus', function() { showShiftStopPopover(pin); });
              pin.addEventListener('blur', function() { scheduleHideShiftStopPopover(); });
              pin.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                showShiftStopPopover(pin);
              });
            });
            g_shiftStopsRenderKey = renderKey;
          }
          stopsEl.hidden = false;
        } else {
          g_shiftStopGroups.forEach(function(prevGroup, key) {
            if (!g_shiftStopExits.has(key)) {
              g_shiftStopExits.set(key, Object.assign({}, prevGroup, { exiting: true, expiresAt: Date.now() + 700 }));
            }
          });
          g_shiftStopGroups = new Map();
          var exitOnly = Array.from(g_shiftStopExits.values()).filter(function(group) {
            return group.expiresAt > Date.now();
          }).sort(function(a, b) { return a.end - b.end; });
          if (exitOnly.length) {
            var exitRenderKey = JSON.stringify(exitOnly.map(function(group) {
              return { key: group.key, exiting: true, rad: !!group.hasRadiologist };
            }));
            if (exitRenderKey !== g_shiftStopsRenderKey) {
              g_shiftStopPopoverData = Object.create(null);
              stopsEl.innerHTML = exitOnly.map((group) => {
                const dept = group.hasRadiologist ? ' is-rad' : '';
                const stopPct = Math.max(0, Math.min(100, ((group.end - activeStart) / totalDur) * 100));
                return `<div class="shift-stop${dept} is-exiting"><button class="shift-stop-pin" type="button" style="left:${stopPct}%" tabindex="-1" aria-hidden="true"><span class="shift-stop-dot"></span></button></div>`;
              }).join('');
              g_shiftStopsRenderKey = exitRenderKey;
            }
            stopsEl.hidden = false;
          } else {
            stopsEl.innerHTML = '';
            stopsEl.hidden = true;
            g_shiftStopsRenderKey = '';
            g_shiftStopPopoverData = Object.create(null);
            hideShiftStopPopover();
          }
        }
      }
    }

    updateTimers();

    // Only the live day reaches here. Add scheduled workers who have
    // finished or have not yet started to the already active lanes.
    const _seen = new Set(activeStops.map(function(s) {
      return s.name + ':' + (s.start instanceof Date ? s.start.getTime() : +s.start);
    }));
    const _extra = [];
    for (const _src of [store, storeRad]) {
      for (const _mo of Object.keys(_src || {})) {
        const _days = _src[_mo];
        if (!Array.isArray(_days)) continue;
        const _day = _days.find(function(d) { return d.date === g_todayStr; });
        if (!_day || !Array.isArray(_day.workers)) continue;
        _day.workers.forEach(function(_w) {
          const _dutyStart = getDutyStartTime(_w);
          if (!_dutyStart || !getDutyEndTime(_w)) return;
          if (isPreviousShiftDayCarryover(_w, g_todayStr)) return;
          const [_wh, _wm] = _dutyStart.split(':').map(Number);
          // Use g_todayStr date, not now.getDate() — avoids midnight date-rollover bug
          // where now is already May 16 00:xx but duty date is still May 15
          const _tdp = g_todayStr.split('.');
          const _wStart = new Date(+_tdp[2], +_tdp[1]-1, +_tdp[0], _wh, _wm, 0);
          const _wEnd = getShiftEnd(_w, g_todayStr);
          if (!_wEnd) return;
          // Skip workers whose shift is currently active (already in activeStops)
          if (_wStart <= now && now < _wEnd) return;
          const _key = _w.name + ':' + _wStart.getTime();
          if (_seen.has(_key)) return;
          _seen.add(_key);
          _extra.push({
            name: _w.name || '',
            emoji: getSidePersonEmoji(_w.name || ''),
            end: _wEnd, start: _wStart,
            shiftH: getDutyShiftHours(_w) || Math.round((_wEnd - _wStart) / 3600000),
            isRadiologist: _src === storeRad
          });
        });
      }
    }

    // Zoom the ruler without changing the full-shift countdown.
    const zoom = _nsBarOn && splitPlan && splitPlan.start && splitPlan.end;
    const overlay = _nsBarOn && splitPlan?.segments?.length ? splitPlan : null;
    buildShiftLanes(
      _extra.length ? activeStops.concat(_extra) : activeStops,
      zoom ? splitPlan.start : activeStart, zoom ? splitPlan.end : activeEnd,
      displayNow, overlay, activeStart, activeEnd
    );
  }

  function buildCircadianChartHtml(axisStartMs, axisEndMs, nowMs, overlay) {
    var axisDur = Math.max(1, axisEndMs - axisStartMs);
    function pad(n){ return (n < 10 ? '0' : '') + n; }
    var nowIn = nowMs >= axisStartMs && nowMs <= axisEndMs;
    var nd = new Date(nowMs), nowHHMM = pad(nd.getHours()) + ':' + pad(nd.getMinutes());
    var nowPct = Math.max(0, Math.min(100, (nowMs - axisStartMs) / axisDur * 100));
    var segmentsHtml = '';
    var segmentCount = 1;
    if (overlay && overlay.segments && overlay.segments.length) {
      segmentCount = overlay.segments.length;
      function fmtTime(d){ return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
      overlay.segments.forEach(function(seg, i) {
        var color = (seg.color && seg.color.accent) || ['#58d2ff', '#b274ff', '#ff67b0', '#ffd94d'][i % 4];
        var firstName = normalizeLvName(String(seg.name || '').split(/\s+/)[0] || '');
        var startText = fmtTime(new Date(seg.start));
        var endText = fmtTime(new Date(seg.end));
        var segActive = nowIn && seg.start <= nowMs && nowMs < seg.end;
        var segPast = nowMs >= seg.end;
        var stateClass = segActive ? ' is-current' : (segPast ? ' is-past' : ' is-upcoming');
        var stateText = segActive ? 'Tagad' : '';
        var workerEmoji = '';
        try { workerEmoji = safeEmojiText(getSidePersonEmoji(seg.name || '')); } catch (_e) {}
        if (!workerEmoji) workerEmoji = ['🌙','😴','🌅','☀️'][i % 4];
        segmentsHtml += '<button type="button" class="ns-mini-segment shift-progress-seg-label' + stateClass + '"' +
          ' style="--seg-color:' + color + '" data-seg-idx="' + i + '" data-seg-name="' + escapeHtml(firstName) + '"' +
          ' title="Velc, lai mainītu secību">' +
          '<span class="ns-mini-emoji" aria-hidden="true">' + escapeHtml(workerEmoji) + '</span>' +
          '<span class="ns-mini-person"><strong>' + escapeHtml(firstName) + '</strong><small>' + startText + '–' + endText + '</small></span>' +
          (stateText ? '<span class="ns-mini-state">' + stateText + '</span>' : '') +
        '</button>';
      });
    }
    return '<section class="sl-circ-chart sl-circ-compact" aria-label="Nakts sadalījums">' +
      '<div class="ns-mini-head">' +
        '<span class="ns-mini-title"><span class="ns-mini-title-emoji" aria-hidden="true">🌙</span><span><strong>Nakts sadalījums</strong><small>Velc kartītes, lai mainītu secību</small></span></span>' +
        '<span class="ns-mini-now"><span aria-hidden="true">🕐</span> ' + nowHHMM + '</span>' +
        '<button type="button" class="ns-mini-close" aria-label="Aizvērt nakts sadalījumu" title="Aizvērt" onclick="document.getElementById(\'ns-bar-toggle\').click()">×</button>' +
      '</div>' +
      '<div class="sl-ns-labels ns-mini-segments" style="--ns-count:' + segmentCount + '">' + segmentsHtml + '</div>' +
      '<div class="ns-mini-rail" aria-hidden="true"><span class="ns-mini-rail-fill" style="width:' + nowPct.toFixed(2) + '%"></span>' +
        (nowIn ? '<i class="ns-mini-rail-now" style="left:' + nowPct.toFixed(2) + '%"></i>' : '') +
      '</div>' +
      '<div class="ns-mini-guide" aria-label="Nakts ritma īss skaidrojums">' +
        '<span><b aria-hidden="true">😴</b><strong>Melatonīns</strong><small>augstāks nakts sākumā</small></span>' +
        '<span><b aria-hidden="true">🛏️</b><strong>Miega logs</strong><small>visdziļākais nakts vidū</small></span>' +
        '<span><b aria-hidden="true">🌅</b><strong>Modrība</strong><small>pieaug rīta pusē</small></span>' +
      '</div>' +
    '</section>';
  }


  function initNsWrapDrag(wrap) {
    // Event delegation on the static wrap — fires once, works on dynamically rebuilt .sl-ns-labels
    if (!wrap || wrap._nsWrapDragWired) return;
    wrap._nsWrapDragWired = true;
    var dragging = null, overLabel = null, ghost = null, rafId = null, mx = 0, my = 0;
    function getLabel(el) { return el && el.closest ? el.closest('.shift-progress-seg-label') : null; }
    wrap.addEventListener('mousedown', function(e) {
      var lbl = getLabel(e.target);
      if (!lbl || !lbl.closest('.sl-ns-labels')) return;
      e.preventDefault();
      dragging = lbl; mx = e.clientX; my = e.clientY;
      lbl.classList.add('is-dragging');
      ghost = document.createElement('div');
      ghost.className = 'ns-drag-ghost';
      ghost.textContent = lbl.dataset.segName || lbl.textContent;
      ghost.style.setProperty('--ghost-color', getComputedStyle(lbl).getPropertyValue('--seg-color').trim() || '#8b5cf6');
      document.body.appendChild(ghost);
      ghost.style.left = (mx + 14) + 'px'; ghost.style.top = (my - 20) + 'px';
    });
    document.addEventListener('mousemove', function(e) {
      if (!dragging) return;
      mx = e.clientX; my = e.clientY;
      if (ghost) { ghost.style.left = (mx + 14) + 'px'; ghost.style.top = (my - 20) + 'px'; }
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(function() {
        var labelsEl = wrap.querySelector('.sl-ns-labels');
        if (!labelsEl) return;
        var trackRect = labelsEl.getBoundingClientRect();
        var nearBar = my >= trackRect.top - 50 && my <= trackRect.bottom + 50 && mx >= trackRect.left - 20 && mx <= trackRect.right + 20;
        if (ghost) ghost.style.opacity = nearBar ? '1' : '0.3';
        var labels = labelsEl.querySelectorAll('.shift-progress-seg-label');
        var found = null;
        if (nearBar) { labels.forEach(function(el) { if (el === dragging) return; var r = el.getBoundingClientRect(); if (mx >= r.left - 10 && mx <= r.right + 10) found = el; }); }
        if (overLabel && overLabel !== found) overLabel.classList.remove('is-drag-over');
        overLabel = found;
        if (overLabel) { overLabel.classList.add('is-drag-over'); }
      });
    });
    document.addEventListener('mouseup', function() {
      if (!dragging) return;
      cancelAnimationFrame(rafId);
      if (ghost) { ghost.remove(); ghost = null; }
      dragging.classList.remove('is-dragging');
      var target = overLabel;
      if (overLabel) { overLabel.classList.remove('is-drag-over'); overLabel = null; }
      if (target && target !== dragging) {
        var fromIdx = parseInt(dragging.dataset.segIdx, 10);
        var toIdx   = parseInt(target.dataset.segIdx, 10);
        if (!isNaN(fromIdx) && !isNaN(toIdx) && fromIdx !== toIdx) {
          var dragDate = getNightSplitDragDate();
          var plan = getNightSplitPlan(dragDate);
          if (plan && plan.segments) {
            var order = plan.segments.map(function(s) { return s.name; });
            var tmp = order[fromIdx]; order[fromIdx] = order[toIdx]; order[toIdx] = tmp;
            saveNightSplitOrder(dragDate, order);
            refreshNightSplitViews();
          }
        }
      }
      dragging = null;
    });
  }

  // "Tagad" čipā: mazs analogais pulkstenis pie pašreizējā laika (lai
  // uzreiz redz, ka 11:44 ir pulkstenis) un smilšu pulkstenis pie "atlicis".
  // Dizains pārņemts no rbouaf/material-clock (MIT, M3 Expressive pulkstenis):
  // 9 viļņu "cookie" ciparnīca, "baton" rādītāji ar Google pulksteņa
  // proporcijām (DialGeometry.kt: stunda 0,778, minūte 0,889 no Rmin, tapa)
  // un pie "atlicis" Material stila smilšu pulkstenis (sk. zemāk). Burtu
  // augstumā, čips neaug augstumā.
  // Leņķi aug monotoni (30 dienu ciklā), tāpēc rādītāji ar M3 kustību iet
  // uz priekšu, nevis atpakaļ caur 12.
  var _RULER_FACE = (function() {
    // MaterialShapes.Cookie9Sided, approximated: 9 soft lobes, 9 % deep.
    var n = 9, R = 7.4, depth = 0.09, d = '';
    for (var i = 0; i <= 108; i++) {
      var t = i / 108 * 2 * Math.PI;
      var r = R * (1 - depth * (1 - Math.cos(n * t)) / 2);
      d += (i ? 'L' : 'M') + (8 + r * Math.sin(t)).toFixed(2) + ' ' + (8 - r * Math.cos(t)).toFixed(2);
    }
    var rMin = R * (1 - depth);
    // Baton hands; widths are thickened for a 12 px icon (at true watch
    // proportions they would be under half a pixel).
    function baton(len, w, tail) {
      return '<rect x="' + (8 - w / 2).toFixed(2) + '" y="' + (8 - len).toFixed(2) + '" width="' + w + '" height="' + (len + tail).toFixed(2) + '" rx="' + (w / 2) + '"/>';
    }
    return {
      outline: d + 'Z',
      hour: baton(0.778 * rMin, 1.9, 0.067 * rMin * 4),
      minute: baton(0.889 * rMin, 1.35, 0.0889 * rMin * 4)
    };
  })();
  function _rulerHandAngles(nowMs) {
    var d = new Date(nowMs);
    // 30-day cycle (a multiple of 12 h): the angles stay small enough for the
    // renderer's float precision; the one wrap a month is the only spin back.
    var localMin = Math.floor((nowMs - d.getTimezoneOffset() * 60000) / 60000) % 43200;
    return { h: localMin * 0.5, m: localMin * 6 };
  }
  // Smilšu pulkstenis (Material Symbols "hourglass", noapaļots): augšējā
  // kamerā tik smilšu, cik maiņas atlicis, apakšējā — cik pagājis, un plāna
  // strūkliņa starp tām, kamēr laiks rit. Līmeņi ir <rect> y/height, ko
  // Chrome var pārvērst ar CSS pāreju (M3 standard), pārējie vienkārši nolec.
  var _HG_TOP = 3.3, _HG_NECK = 7.55, _HG_BOTTOM = 12.7;
  function _rulerSand(frac) {
    frac = Math.max(0, Math.min(1, frac));
    var topH = (_HG_NECK - _HG_TOP) * frac, botH = (_HG_BOTTOM - 8.45) * (1 - frac);
    return {
      topY: _HG_NECK - topH, topH: topH,
      botY: _HG_BOTTOM - botH, botH: botH,
      stream: frac > 0.004 && frac < 0.996
    };
  }
  function _rulerHourglassHtml(frac) {
    var s = _rulerSand(frac);
    var glass = 'M4.4 3.2V4.7C4.4 6.3 7 7 7 8S4.4 9.7 4.4 11.3V12.8H11.6V11.3C11.6 9.7 9 9 9 8S11.6 6.3 11.6 4.7V3.2Z';
    return '<svg class="sl-rn-timer sl-rn-hourglass" viewBox="0 0 16 16" aria-hidden="true">' +
      '<defs><clipPath id="slHgClip"><path d="' + glass + '"/></clipPath></defs>' +
      '<g clip-path="url(#slHgClip)">' +
        '<rect class="sl-hg-top" x="3" width="10" y="' + s.topY.toFixed(2) + '" height="' + s.topH.toFixed(2) + '"/>' +
        '<rect class="sl-hg-bot" x="3" width="10" y="' + s.botY.toFixed(2) + '" height="' + s.botH.toFixed(2) + '"/>' +
        '<rect class="sl-hg-stream" x="7.65" width=".7" y="7.6" height="5.1"' + (s.stream ? '' : ' style="opacity:0"') + '/>' +
      '</g>' +
      '<path class="sl-hg-glass" d="' + glass + '"/>' +
      '<rect class="sl-hg-cap" x="3" y="1.6" width="10" height="1.7" rx=".85"/>' +
      '<rect class="sl-hg-cap" x="3" y="12.7" width="10" height="1.7" rx=".85"/>' +
    '</svg>';
  }
  function _rulerIconsHtml(nowMs, remainingMs, totalMs) {
    var a = _rulerHandAngles(nowMs);
    var face = '<svg class="sl-rn-face" viewBox="0 0 16 16" aria-hidden="true">' +
      '<path class="sl-rn-dial" d="' + _RULER_FACE.outline + '"/>' +
      '<g class="sl-rn-h" style="transform:rotate(' + a.h + 'deg)">' + _RULER_FACE.hour + '</g>' +
      '<g class="sl-rn-m" style="transform:rotate(' + a.m + 'deg)">' + _RULER_FACE.minute + '</g>' +
      '<circle class="sl-rn-pin" cx="8" cy="8" r="1.15"/>' +
    '</svg>';
    var timer = _rulerHourglassHtml(totalMs > 0 ? remainingMs / totalMs : 0);
    return { face: face, timer: timer };
  }
  function _updateRulerIcons(rNow, nowMs, remainingMs, totalMs) {
    if (!rNow) return;
    var face = rNow.querySelector('.sl-rn-face');
    if (face) {
      var a = _rulerHandAngles(nowMs);
      if (face._mkMin !== a.m) {
        face._mkMin = a.m;
        face.querySelector('.sl-rn-h').style.transform = 'rotate(' + a.h + 'deg)';
        face.querySelector('.sl-rn-m').style.transform = 'rotate(' + a.m + 'deg)';
      }
    }
    var timer = rNow.querySelector('.sl-rn-timer');
    if (timer && totalMs > 0) {
      var v = Math.round(Math.max(0, Math.min(1, remainingMs / totalMs)) * 1000);
      if (timer._mkV !== v) {
        timer._mkV = v;
        var sand = _rulerSand(v / 1000);
        var top = timer.querySelector('.sl-hg-top'), bot = timer.querySelector('.sl-hg-bot'), stream = timer.querySelector('.sl-hg-stream');
        // Attributes for every browser; the CSS values let Chrome glide.
        if (top) { top.setAttribute('y', sand.topY.toFixed(2)); top.setAttribute('height', sand.topH.toFixed(2)); top.style.y = sand.topY.toFixed(2) + 'px'; top.style.height = sand.topH.toFixed(2) + 'px'; }
        if (bot) { bot.setAttribute('y', sand.botY.toFixed(2)); bot.setAttribute('height', sand.botH.toFixed(2)); bot.style.y = sand.botY.toFixed(2) + 'px'; bot.style.height = sand.botH.toFixed(2) + 'px'; }
        if (stream) stream.style.opacity = sand.stream ? '' : '0';
      }
    }
  }

  // Returns false while the ruler cannot be measured yet (not laid out, 0 px):
  // the caller then keeps it pending instead of painting it in a wrong place.
  function _layoutCompactRulerNow(wrap, rNow, scrubPct) {
    if (!wrap || !rNow) return false;
    var ruler = rNow.closest('.sl-ruler');
    if (!ruler) return false;
    ruler._mkScrubPct = scrubPct;
    var rulerWidth = ruler.clientWidth || 0;
    // Called every second, but what it places moves a tenth of a pixel every few seconds. When nothing that
    // decides the places has changed since the last full pass (the ruler's width, the pill's and the
    // percentage's text, the fill's end to a tenth of a pixel), there is nothing to do; a full pass anyway
    // every 15 s, for what this cannot see (a font that came in late). Each pass used to write the pill's
    // width off and on again and its place, and every such write restyled the whole header (measured 2026-11-24).
    var nowT = Date.now(), pillText = rNow.textContent, pct0 = ruler.querySelector('.sl-ruler-pct');
    var sig = rulerWidth + '|' + pillText + '|' + (pct0 ? pct0.textContent : '') + '|' + (rulerWidth * Math.max(0, Math.min(100, scrubPct)) / 100).toFixed(1);
    if (rulerWidth && ruler._mkSig === sig && nowT - (ruler._mkSigAt || 0) < 15000) return true;
    // The pill's natural width (its text shrinks from "20 h 7 min" to
    // "8 min"). It is then set explicitly, so a CSS transition can let the
    // pill narrow smoothly instead of snapping (header X, see its CSS).
    // Measured again only when its text or the ruler's width changes (and every 15 s): the measuring itself
    // takes the width off and puts it back.
    var pillWidth = rNow._mkW || 0;
    if (!pillWidth || rNow._mkTxt !== pillText || rNow._mkRW !== rulerWidth || nowT - (rNow._mkWAt || 0) >= 15000) {
      var prevWidth = rNow.style.width;
      rNow.style.width = '';
      pillWidth = rNow.offsetWidth || 0;
      if (prevWidth) { rNow.style.width = prevWidth; void rNow.offsetWidth; }
      if (rulerWidth && pillWidth) { rNow._mkTxt = pillText; rNow._mkRW = rulerWidth; rNow._mkWAt = nowT; }
    }
    if (!rulerWidth || !pillWidth) return false;
    // Keep the pill inside the ruler, clear of the card edge by a few px, even
    // at 08:00 and in the last minutes of the shift.
    var EDGE = 6;
    var center = rulerWidth * Math.max(0, Math.min(100, scrubPct)) / 100;
    var left = Math.max(EDGE, Math.min(rulerWidth - pillWidth - EDGE, center - pillWidth / 2));
    // The percentage is a caption of the elapsed fill, so it is pinned to the
    // fill's end in pixels: inside the fill while it fits, and just after it
    // (as plain text, not a box) while the fill is still narrower than the
    // label — a percentage-based minimum left it floating on its own near the
    // start of every shift.
    var fillWidth = rulerWidth * Math.max(0, Math.min(100, scrubPct)) / 100;
    var pctEl = ruler.querySelector('.sl-ruler-pct');
    var pctBox = null;
    if (pctEl) {
      var pctWidth = pctEl.offsetWidth || 0;
      var inside = fillWidth >= pctWidth + 12;
      var pctLeft = inside ? fillWidth - pctWidth - 6 : Math.min(rulerWidth - pctWidth, fillWidth + 6);
      pctBox = { left: pctLeft, right: pctLeft + pctWidth, top: pctEl.offsetTop, bottom: pctEl.offsetTop + pctEl.offsetHeight };
    }
    var pillBox = { left: left, right: left + pillWidth, top: rNow.offsetTop, bottom: rNow.offsetTop + rNow.offsetHeight };

    // An hour label steps aside (lifts and fades, see CSS) only where something
    // really sits on it: the pill or the percentage. (The fill's moving end may
    // pass under a label: white text reads on both sides.) Boxes are compared in both axes,
    // so the same code serves labels above the band and labels inside it.
    // Reads are batched before the class writes: a tiny once-per-second job.
    var ticks = Array.from(ruler.querySelectorAll('.sl-rtick'));
    // Only the label's ink counts: the side padding (10 px on the card edges)
    // would otherwise hide 14:00 for an hour on a narrow screen.
    var tickCs = ticks.length ? getComputedStyle(ticks[0]) : null;
    var padL = tickCs ? parseFloat(tickCs.paddingLeft) || 0 : 0;
    var padR = tickCs ? parseFloat(tickCs.paddingRight) || 0 : 0;
    var metrics = ticks.map(function(tick) {
      var pct = parseFloat(tick.style.left) || 0;
      var x = rulerWidth * pct / 100;
      var width = tick.offsetWidth || 0;
      var transform = String(tick.style.transform || '');
      var tickLeft = transform.indexOf('-100%') >= 0 ? x - width
        : transform.indexOf('-50%') >= 0 ? x - width / 2 : x;
      return { tick: tick, left: tickLeft + padL, right: tickLeft + width - padR, top: tick.offsetTop, bottom: tick.offsetTop + tick.offsetHeight };
    });
    function hits(a, b, gap) {
      return !!b && a.right > b.left - gap && a.left < b.right + gap && a.bottom > b.top && a.top < b.bottom;
    }
    // Commit horizontal positions only after measuring all vertical bounds.
    if (rNow._mkW !== pillWidth) { rNow._mkW = pillWidth; rNow.style.width = pillWidth + 'px'; }

    var leftPx = left.toFixed(1) + 'px';   // (written only when it differs: a write restyles the header)
    if (rNow.style.left !== leftPx) rNow.style.left = leftPx;
    if (rNow.style.transform !== 'none') rNow.style.transform = 'none';

    if (pctEl) {
      pctEl.classList.toggle('sl-ruler-pct-out', !inside);
      if (pctEl.style.right !== 'auto') pctEl.style.right = 'auto';
      var pctPx = pctLeft.toFixed(1) + 'px';
      if (pctEl.style.left !== pctPx) pctEl.style.left = pctPx;
    }
    metrics.forEach(function(m) {
      m.tick.classList.toggle('sl-rtick-hidden', hits(m, pillBox, 5) || hits(m, pctBox, 6));
    });
    ruler._mkSig = sig; ruler._mkSigAt = nowT;
    return true;
  }

  // First paint of the ruler: everything appears at once, already in place,
  // and the fill grows in from the start of the shift. Until the ruler can be
  // measured (hidden tab, fonts, layout not ready) it stays invisible instead
  // of showing the pill and labels in a wrong spot and jumping later.
  function _settleRuler(wrap, rNow, scrubPct, isFirst) {
    var ruler = rNow && rNow.closest('.sl-ruler');
    if (!ruler) return;
    var born = Date.now();
    // Placement in the first moments (this pass, and the page still settling
    // its width while styles, fonts and side columns load) is instant; only
    // later changes (a window resize) glide.
    function instant() {
      ruler.classList.add('sl-ruler-instant');
      clearTimeout(ruler._mkInstantT);
      ruler._mkInstantT = setTimeout(function() { ruler.classList.remove('sl-ruler-instant'); }, 120);
    }
    function place() {
      if (Date.now() - born < 2500 && !ruler.classList.contains('sl-ruler-instant')) instant();
      if (!_layoutCompactRulerNow(wrap, rNow, ruler._mkScrubPct)) return false;
      if (ruler.classList.contains('sl-ruler-pending')) {
        ruler.classList.remove('sl-ruler-pending');
        _playRulerEnter(ruler);
      }
      return true;
    }
    ruler._mkScrubPct = scrubPct;
    // The first ResizeObserver pass happens after layout but before paint.
    // Avoid measuring an incomplete, hidden header in the parsing task.
    const waitForLayout = typeof ResizeObserver === 'function' &&
      document.documentElement.classList.contains('mk-schedule-booting');
    if (waitForLayout) instant();
    if (waitForLayout || !place()) ruler.classList.add('sl-ruler-pending');
    else if (isFirst) _playRulerEnter(ruler);
    // Pixel positions follow every width change at once, instead of waiting
    // for the next tick (5 s on weak PCs) and then jumping.
    if (wrap._mkRulerRO) wrap._mkRulerRO.disconnect();
    if (typeof ResizeObserver !== 'function') return;
    wrap._mkRulerRO = new ResizeObserver(function() {
      if (!ruler.isConnected) { wrap._mkRulerRO.disconnect(); return; }
      // Other observers in this delivery may have resized the header.
      // Measure once Blink has processed those writes, before paint.
      if (window.MkFrame) MkFrame.fit(() => { if (ruler.isConnected) place(); }, 0);
      else place();
    });
    wrap._mkRulerRO.observe(ruler);
    wrap._mkRulerRO.observe(rNow);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function() {
      if (!ruler.isConnected || (waitForLayout && !ruler._mkSig)) return;
      if (window.MkFrame) MkFrame.fit(() => { if (ruler.isConnected) place(); });
      else place();
    });
  }
  function _playRulerEnter(ruler) {
    if (ruler.classList.contains('sl-ruler-enter')) {
      ruler.classList.remove('sl-ruler-enter');
      void ruler.offsetWidth;  // restart an animation already in flight
    }
    ruler.classList.add('sl-ruler-enter');
    clearTimeout(ruler._mkEnterT);
    ruler._mkEnterT = setTimeout(function() { ruler.classList.remove('sl-ruler-enter'); }, 1100);
  }

  // Cheap per-second refresh of only the values that actually move, so the full
  // subtree (incl. the heavy night-split SVG) is not rebuilt every tick.
  function _laneLiveUpdate(wrap, sorted, nowMs, axisStartMs, axisEndMs, axisDur, isNs, isToday, counterStartMs, counterEndMs) {
    var scrubPct = Math.max(0, Math.min(100, (nowMs - axisStartMs) / axisDur * 100));
    var rEl = wrap.querySelector('.sl-ruler-elapsed'); if (rEl) rEl.style.width = scrubPct.toFixed(2) + '%';
    var rFut = wrap.querySelector('.sl-ruler-future'); if (rFut) rFut.style.left = scrubPct.toFixed(2) + '%';
    var rPct = wrap.querySelector('.sl-ruler-pct'); if (rPct) setTextIfChanged(rPct, Math.round(scrubPct) + '%');
    var rNow = wrap.querySelector('.sl-ruler-now');
    if (rNow) {
      var nd = new Date(nowMs);
      var clockEl = rNow.querySelector('.sl-rn-clock');
      if (clockEl) setTextIfChanged(clockEl, String(nd.getHours()).padStart(2, '0') + ':' + String(nd.getMinutes()).padStart(2, '0'));
      else rNow.textContent = String(nd.getHours()).padStart(2, '0') + ':' + String(nd.getMinutes()).padStart(2, '0');
    }
    var scr = wrap.querySelector('.sl-scrubber'); if (scr) scr.style.left = scrubPct.toFixed(2) + '%';
    // Tick visibility is resolved once, from real pixel bounds, below in
    // _layoutCompactRulerNow. A second percentage-based pass here could briefly
    // unhide the yellow 14:00 label before the exact pass hid it again.
    if (!isNs) {
      var lanes = wrap.querySelectorAll('.sl-bars-wrap > .sl');
      sorted.forEach(function (g, i) {
        var lane = lanes[i]; if (!lane) return;
        var laneStartMs = g.start instanceof Date ? g.start.getTime() : g.start;
        var laneEndMs = g.end instanceof Date ? g.end.getTime() : g.end;
        var laneDur = Math.max(1, laneEndMs - laneStartMs);
        var pct = Math.max(0, Math.min(100, (nowMs - laneStartMs) / laneDur * 100));
        var fill = lane.querySelector('.sl-fill'); if (fill) fill.style.width = pct.toFixed(1) + '%';
        var pctEl = lane.querySelector('.sl-pct'); if (pctEl) setTextIfChanged(pctEl, Math.round(pct) + '%');
      });
    }
    if (isToday) {
      var _cStart = counterStartMs || axisStartMs;
      var _cEnd = counterEndMs || axisEndMs;
      var _reMs = Math.max(0, _cEnd - nowMs);
      var remEl = wrap.querySelector('.sl-ts-rem');
      if (remEl) {
        var _reH = Math.floor(_reMs / 3600000), _reM = Math.floor((_reMs % 3600000) / 60000), _reS = Math.floor((_reMs % 60000) / 1000);
        setTextIfChanged(remEl, String(_reH).padStart(2, '0') + ':' + String(_reM).padStart(2, '0') + ':' + String(_reS).padStart(2, '0'));
        remEl.style.color = _reMs > 14400000 ? 'rgba(100,210,255,0.95)' : _reMs > 7200000 ? 'rgba(251,191,36,0.95)' : 'rgba(239,68,68,0.95)';
        var rnRemaining = rNow && rNow.querySelector('.sl-rn-remaining');
        if (rnRemaining) setTextIfChanged(rnRemaining, rulerRemainingText(_reMs, remEl.textContent));
      }
      _updateRulerIcons(rNow, nowMs, _reMs, Math.max(1, _cEnd - _cStart));
      if (rNow) {
        var _rnLabel = 'Tagad ' + (clockEl ? clockEl.textContent : '') + ', atlicis ' + (rNow.querySelector('.sl-rn-remaining') ? rNow.querySelector('.sl-rn-remaining').textContent : '');
        if (rNow.getAttribute('aria-label') !== _rnLabel) rNow.setAttribute('aria-label', _rnLabel);
      }
    }
    if (rNow) _scheduleRulerLayout(wrap, rNow, scrubPct);
  }
  // The ruler is measured in the next frame, before it is painted: the live
  // tick wrote the clock texts just before, and anything else that changed the
  // page meanwhile (the mood card's month line turns every 5 s) made each read
  // here a full layout of the whole page — ~80 ms every few seconds. In the
  // frame that layout is computed once anyway.
  var _rulerFrame = 0, _rulerArgs = null;
  function _scheduleRulerLayout(wrap, rNow, scrubPct) {
    _rulerArgs = [wrap, rNow, scrubPct];
    if (_rulerFrame) return;
    _rulerFrame = 1;
    function placeLiveRuler() {
      _rulerFrame = 0;
      var a = _rulerArgs; _rulerArgs = null;
      if (!a || !a[1].isConnected || !_layoutCompactRulerNow(a[0], a[1], a[2])) return;
      var _pending = a[1].closest('.sl-ruler.sl-ruler-pending');
      if (_pending) { _pending.classList.remove('sl-ruler-pending'); _playRulerEnter(_pending); }
    }
    if (window.MkFrame) MkFrame.fit(placeLiveRuler, 0);
    else requestAnimationFrame(placeLiveRuler);
  }

  function buildShiftLanes(stops, axisStart, axisEnd, nowDate, nsOverlay, counterStart, counterEnd) {
    const wrap = document.getElementById('shift-lanes-wrap');
    if (!wrap) return;
    // Wire NS bar drag once on the static wrap element (event delegation)
    initNsWrapDrag(wrap);
    if (!stops || !stops.length) { wrap.innerHTML = ''; _laneStructKey = ''; return; }

    const nowMs = nowDate instanceof Date ? nowDate.getTime() : nowDate;
    const axisStartMs = axisStart instanceof Date ? axisStart.getTime() : axisStart;
    const axisEndMs   = axisEnd   instanceof Date ? axisEnd.getTime()   : axisEnd;
    const axisDur = Math.max(1, axisEndMs - axisStartMs);
    const counterStartMs = counterStart instanceof Date ? counterStart.getTime() : (counterStart || axisStartMs);
    const counterEndMs   = counterEnd   instanceof Date ? counterEnd.getTime()   : (counterEnd || axisEndMs);

    // Group by [isRadiologist, shiftH, startHour] — separates day/night same-duration shifts
    const groups = new Map();
    stops.forEach(function(stop) {
      const startH = stop.start instanceof Date ? stop.start.getHours() : new Date(stop.start).getHours();
      const key = (stop.isRadiologist ? 'rad' : 'rg') + ':' + (stop.shiftH || 0) + ':' + startH;
      if (!groups.has(key)) {
        groups.set(key, {
          shiftH: stop.shiftH || 0,
          isRadiologist: !!stop.isRadiologist,
          workers: [],
          start: stop.start,
          end: stop.end
        });
      }
      const g = groups.get(key);
      g.workers.push(stop);
      if (stop.start < g.start) g.start = stop.start;
      if (stop.end   > g.end)   g.end   = stop.end;
    });

    // Long evening shifts (15h..<24h) are pinned to end at 08:00 by the
    // hospital rule (see getShiftEnd). Their bar START must be derived from
    // the declared duration, not the stored clock-in label: a 20H shift that
    // ends 08:00 begins at 12:00, even if its record says startTime 20:00.
    // Without this, the bar rendered from 20:00 (12h wide) instead of spanning
    // the full 20h from noon.
    groups.forEach(function(g) {
      if (g.shiftH >= 15 && g.shiftH < 24) {
        const endMs = g.end instanceof Date ? g.end.getTime() : g.end;
        // Wall-clock time back, so a DST night keeps the 12:00 start.
        const _d = new Date(endMs); _d.setMinutes(_d.getMinutes() - Math.round(g.shiftH * 60));
        const derived = _d.getTime();
        const curStart = g.start instanceof Date ? g.start.getTime() : g.start;
        if (derived < curStart) g.start = new Date(derived);
      }
    });

    // Colors: Radiographers = violet family, Radiologists = cyan family
    const COL_RG = {  // violet/purple
      24: { bg:'rgba(139,92,246,0.13)',  border:'rgba(139,92,246,0.38)',  fill:'linear-gradient(90deg,rgba(109,40,217,0.55),rgba(139,92,246,0.32))', ink:'rgba(221,214,254,0.95)', badge:'rgba(139,92,246,0.28)' },
      12: { bg:'rgba(167,139,250,0.11)', border:'rgba(167,139,250,0.32)', fill:'linear-gradient(90deg,rgba(124,58,237,0.48),rgba(167,139,250,0.28))', ink:'rgba(221,214,254,0.90)', badge:'rgba(167,139,250,0.22)' },
       8: { bg:'rgba(196,181,253,0.09)', border:'rgba(196,181,253,0.28)', fill:'linear-gradient(90deg,rgba(139,92,246,0.40),rgba(196,181,253,0.22))', ink:'rgba(237,233,254,0.90)', badge:'rgba(196,181,253,0.18)' }
    };
    const COL_RAD = { // cyan/teal
      24: { bg:'rgba(34,211,238,0.11)',  border:'rgba(34,211,238,0.36)',  fill:'linear-gradient(90deg,rgba(8,145,178,0.55),rgba(34,211,238,0.30))',  ink:'rgba(165,243,252,0.95)', badge:'rgba(34,211,238,0.24)' },
      16: { bg:'rgba(94,224,224,0.10)',  border:'rgba(94,224,224,0.34)',  fill:'linear-gradient(90deg,rgba(14,116,144,0.52),rgba(94,224,224,0.28))', ink:'rgba(207,250,254,0.95)', badge:'rgba(94,224,224,0.22)' },
      15: { bg:'rgba(94,224,224,0.10)',  border:'rgba(94,224,224,0.34)',  fill:'linear-gradient(90deg,rgba(14,116,144,0.52),rgba(94,224,224,0.28))', ink:'rgba(207,250,254,0.95)', badge:'rgba(94,224,224,0.22)' },
      13: { bg:'rgba(56,189,248,0.10)',  border:'rgba(56,189,248,0.33)',  fill:'linear-gradient(90deg,rgba(3,105,161,0.52),rgba(56,189,248,0.27))',  ink:'rgba(186,230,253,0.95)', badge:'rgba(56,189,248,0.21)' },
      12: { bg:'rgba(45,212,191,0.10)',  border:'rgba(45,212,191,0.32)',  fill:'linear-gradient(90deg,rgba(15,118,110,0.50),rgba(45,212,191,0.26))', ink:'rgba(153,246,228,0.95)', badge:'rgba(45,212,191,0.20)' },
       9: { bg:'rgba(94,234,212,0.09)',  border:'rgba(94,234,212,0.30)',  fill:'linear-gradient(90deg,rgba(17,94,89,0.48),rgba(94,234,212,0.24))',   ink:'rgba(204,251,241,0.90)', badge:'rgba(94,234,212,0.18)' }
    };
    const DEF_RG  = { bg:'rgba(139,92,246,0.10)',  border:'rgba(139,92,246,0.30)',  fill:'linear-gradient(90deg,rgba(109,40,217,0.44),rgba(139,92,246,0.24))', ink:'rgba(221,214,254,0.90)', badge:'rgba(139,92,246,0.20)' };
    const DEF_RAD = { bg:'rgba(34,211,238,0.09)',  border:'rgba(34,211,238,0.28)',  fill:'linear-gradient(90deg,rgba(8,145,178,0.44),rgba(34,211,238,0.22))', ink:'rgba(165,243,252,0.90)', badge:'rgba(34,211,238,0.18)' };

    // Sort: longest shift first, radiographers before radiologists within same shift
    const sorted = Array.from(groups.values()).sort(function(a, b) {
      if (b.shiftH !== a.shiftH) return b.shiftH - a.shiftH;
      return (a.isRadiologist ? 1 : 0) - (b.isRadiologist ? 1 : 0);
    });

    // ── Render-key guard ──────────────────────────────────────────────
    // Only rebuild the DOM (incl. the heavy night-split SVG) when the structure
    // changes: roster, shift hours/order, day, axis — or, for the night-split
    // chart, every 30s so its slow "now" line still advances (≈2px/30s on an 8h
    // axis, so 1s rebuilds were pure waste). Otherwise just update the live
    // values (scrubber, fills, %s, clock) in place. A swapped worker changes the
    // signature below → full rebuild, so roster edits always show.
    var _isToday = !activeDateStr || !g_todayStr || activeDateStr === g_todayStr;
    var _stopsSig = sorted.map(function(g){ return (g.isRadiologist?'r':'g') + g.shiftH + ':' + g.workers.map(function(w){ return w.name; }).join('+'); }).join('|');
    var _overlaySig = nsOverlay && Array.isArray(nsOverlay.segments)
      ? nsOverlay.segments.map(function(seg) {
          var start = seg.start instanceof Date ? seg.start.getTime() : new Date(seg.start).getTime();
          var end = seg.end instanceof Date ? seg.end.getTime() : new Date(seg.end).getTime();
          var color = seg.color && typeof seg.color === 'object' ? (seg.color.hex || seg.color.bg || '') : (seg.color || '');
          return String(seg.name || '') + ':' + start + ':' + end + ':' + color;
        }).join('|')
      : '';
    // Time bucket forces a periodic full rebuild so any layout drift from the
    // light-update path self-heals quickly instead of persisting until a manual
    // refresh: 30s while the night-split chart is shown, 60s otherwise. Still
    // far cheaper than the old once-per-second full rebuild.
    var _timeBucket = Math.floor(nowMs / (nsOverlay ? 30000 : 60000));
    // Collapsed mode: the lanes are hidden, so don't build their DOM at all —
    // skipping construction (not just display:none) saves the per-rebuild work.
    // The ns chart ignores this: opening 🌙 is an explicit request to see it.
    var _wrapHost = document.getElementById('shift-progress-wrap');
    var _lanesMin = !nsOverlay && !!(_wrapHost && _wrapHost.classList.contains('lanes-collapsed'));
    var _structKey = _stopsSig + '#' + _overlaySig + '#' + axisStartMs + '#' + axisEndMs + '#' + counterStartMs + '#' + counterEndMs + '#' + (_isToday ? 't' : 'h') + '#' + (nsOverlay ? 'ns' : 'n') + '#' + (_lanesMin ? 'min' : 'max') + '#' + _timeBucket;
    if (_structKey === _laneStructKey && wrap.children.length) {
      _laneLiveUpdate(wrap, sorted, nowMs, axisStartMs, axisEndMs, axisDur, !!nsOverlay, _isToday, counterStartMs, counterEndMs);
      return;
    }
    _laneStructKey = _structKey;

    // ── Ruler above bars ──
    const nowD = nowDate instanceof Date ? nowDate : new Date(nowDate);
    const nowH = nowD.getHours(), nowMin = nowD.getMinutes();
    const nowLabel = String(nowH).padStart(2,'0') + ':' + String(nowMin).padStart(2,'0');
    const scrubPctR = Math.max(0, Math.min(100, (nowMs - axisStartMs) / axisDur * 100));
    // Fixed ticks at axis anchors (08,14,20,02,08)
    const axisD0 = new Date(axisStartMs); axisD0.setHours(0,0,0,0);
    const tickAnchors = [[0,8],[0,14],[0,20],[1,2],[1,8]];
    let rulerTicks = '';
    tickAnchors.forEach(function(pair, i) {
      const t = new Date(axisD0.getTime());
      t.setDate(t.getDate() + pair[0]);
      t.setHours(pair[1], 0, 0, 0);
      const tMs = t.getTime();
      if (tMs < axisStartMs || tMs > axisEndMs) return;
      const lpNum = (tMs - axisStartMs) / axisDur * 100;
      const lp = lpNum.toFixed(2);
      const xf = i === 0 ? 'translateX(0)' : (tMs === axisEndMs ? 'translateX(-100%)' : 'translateX(-50%)');
      const isSun = pair[1] === 14, isMoon = pair[1] === 2;
      // Which labels step aside is decided from real pixel bounds in
      // _layoutCompactRulerNow, in the same task, before the first paint.
      const hidden = false;
      rulerTicks += '<span class="sl-rtick' + (isSun?' sl-rtick-sun':'') + (isMoon?' sl-rtick-moon':'') + (hidden?' sl-rtick-hidden':'') + '" style="left:' + lp + '%;transform:' + xf + '">' + String(pair[1]).padStart(2,'0') + ':00</span>';
    });
    // Elapsed / remaining strip
    var _reMs = Math.max(0, counterEndMs - nowMs);
    var _reH = Math.floor(_reMs/3600000), _reM = Math.floor((_reMs%3600000)/60000), _reS = Math.floor((_reMs%60000)/1000);
    var _reStr = String(_reH).padStart(2,'0') + ':' + String(_reM).padStart(2,'0') + ':' + String(_reS).padStart(2,'0');
    var _reColor = _reMs > 14400000 ? 'rgba(100,210,255,0.95)' : _reMs > 7200000 ? 'rgba(251,191,36,0.95)' : 'rgba(239,68,68,0.95)';

    var _pctInt = Math.round(scrubPctR);
    var _rnIcons = _rulerIconsHtml(nowMs, _reMs, Math.max(1, counterEndMs - counterStartMs));
    // % sits just left of the scrubber inside the elapsed zone; this is only
    // the first paint, _layoutCompactRulerNow then pins it to the fill in px.
    var _pctRight = 'calc(' + (100 - Math.max(6, scrubPctR)).toFixed(2) + '% + 6px)';
    var html = '<div class="sl-ruler">' +
      '<div class="sl-ruler-band">' +
        '<div class="sl-tb-morning"></div><div class="sl-tb-day"></div><div class="sl-tb-evening"></div><div class="sl-tb-night"></div>' +
        '<div class="sl-ruler-elapsed" style="width:' + scrubPctR.toFixed(2) + '%"></div>' +
        '<div class="sl-ruler-future" style="left:' + scrubPctR.toFixed(2) + '%"></div>' +
      '</div>' +
      '<span class="sl-ruler-pct" style="right:' + _pctRight + '">' + _pctInt + '%</span>' +
      rulerTicks +
      '<span class="sl-ruler-now" aria-label="Tagad ' + nowLabel + ', atlicis ' + rulerRemainingText(_reMs, _reStr) + '">' +
        _rnIcons.face + '<strong class="sl-rn-clock">' + nowLabel + '</strong>' +
        // M3 connected group: the countdown is its own tonal segment.
        '<span class="sl-rn-rest">' + _rnIcons.timer + '<span class="sl-rn-word">atlicis</span><strong class="sl-rn-remaining">' + rulerRemainingText(_reMs, _reStr) + '</strong></span>' +
      '</span>' +
    '</div>';

    var _timesStrip = '<div class="sl-times-strip" data-start-ms="' + counterStartMs + '" data-end-ms="' + counterEndMs + '">' +
      '<span id="sl-lanes-slot" class="sl-lanes-slot"></span>' +
      '<span id="sl-ns-slot" class="sl-ns-slot"></span>' +
      '<span class="sl-ts-label sl-ts-remaining-label">ATLIKUŠAS</span><strong class="sl-ts-val sl-ts-rem" data-end-ms="' + counterEndMs + '" style="color:' + _reColor + '">' + _reStr + '</strong>' +
    '</div>';
    // Night split overlay bar (shown when 🌙 is active)
    if (nsOverlay) {
      html += buildCircadianChartHtml(axisStartMs, axisEndMs, nowMs, nsOverlay);
    } else if (_lanesMin) {
      // Lanes collapsed: no bars DOM at all.
    } else {
      html += '<div class="sl-bars-wrap">';
      sorted.forEach(function(g) {
        const col = (g.isRadiologist ? COL_RAD[g.shiftH] || DEF_RAD : COL_RG[g.shiftH] || DEF_RG);
        const laneStartMs = g.start instanceof Date ? g.start.getTime() : g.start;
        const laneEndMs   = g.end   instanceof Date ? g.end.getTime()   : g.end;
        const laneDur  = Math.max(1, laneEndMs - laneStartMs);
        const elapsed  = Math.max(0, nowMs - laneStartMs);
        const pct      = Math.max(0, Math.min(100, elapsed / laneDur * 100));
        const leftPct  = Math.max(0, (laneStartMs - axisStartMs) / axisDur * 100);
        const widthPct = Math.min(100 - leftPct, laneDur / axisDur * 100);

        const badge = g.shiftH + 'H';
        const chips = g.workers.map(function(w) {
          const parts = String(w.name || '').trim().split(/\s+/);
          const init  = ((parts[0] || '').charAt(0) + (parts[1] || '').charAt(0)).toUpperCase();
          const first = escapeHtml(normalizeLvName(parts[0] || w.name || ''));
          const workerEmoji = safeEmojiText(w.emoji);
          const emoji = workerEmoji ? '<span class="swc-emoji">' + escapeHtml(workerEmoji) + '</span>' : '';
          return '<span class="swc">' +
            '<span class="swc-init" style="color:' + col.ink + ';">' + escapeHtml(init) + '</span>' +
            '<span class="swc-name">' + first + '</span>' +
            emoji + '</span>';
        }).join('<span class="swc-dot"></span>');

        html += '<div class="sl" style="margin-left:' + leftPct.toFixed(2) + '%;width:' + widthPct.toFixed(2) + '%;background:' + col.bg + ';border-color:' + col.border + ';">' +
            '<div class="sl-fill" style="width:' + pct.toFixed(1) + '%;background:' + col.fill + ';"></div>' +
            '<div class="sl-row">' +
              '<span class="sl-badge" style="background:' + col.badge + ';color:' + col.ink + ';">' + badge + '</span>' +
              '<span class="sl-workers">' + chips + '</span>' +
              '<span class="sl-pct" style="color:' + col.ink + ';">' + Math.round(pct) + '%</span>' +
            '</div>' +
          '</div>';
      });

      // Shared scrubber line across all lanes
      const scrubPct = Math.max(0, Math.min(100, (nowMs - axisStartMs) / axisDur * 100));
      html += '<div class="sl-scrubber" style="left:' + scrubPct.toFixed(2) + '%;"></div>';
      html += '</div>'; // close sl-bars-wrap
    }

    if (_isToday) html += _timesStrip;

    // Rescue the buttons from wrap BEFORE innerHTML destroys them
    var _nsBtn = document.getElementById('ns-bar-toggle');
    var _lanesBtn = document.getElementById('lanes-mini-toggle');
    var _nsBtnRow = document.querySelector('.ns-btn-row');
    if (_nsBtn && wrap.contains(_nsBtn) && _nsBtnRow) _nsBtnRow.appendChild(_nsBtn);
    if (_lanesBtn && wrap.contains(_lanesBtn) && _nsBtnRow) _nsBtnRow.appendChild(_lanesBtn);
    // The periodic self-healing rebuild must not replay the entrance.
    var _hadRuler = !!wrap.querySelector('.sl-ruler');
    wrap.innerHTML = html;

    // Re-slot the buttons into today's strip (keeps their event listeners alive).
    // On desktop they live in the day rail (#mkRailModes): moving them into the
    // hidden strip here only made header-groups.js move them back every minute.
    var _railModes = document.getElementById('mkRailModes');
    var _nsSlot = wrap.querySelector('#sl-ns-slot');
    if (_nsSlot && _nsBtn && !(_railModes && _railModes.contains(_nsBtn))) _nsSlot.appendChild(_nsBtn);
    var _lanesSlot = wrap.querySelector('#sl-lanes-slot');
    if (_lanesSlot && _lanesBtn && !(_railModes && _railModes.contains(_lanesBtn))) _lanesSlot.appendChild(_lanesBtn);

    var _rulerNow = wrap.querySelector('.sl-ruler-now');
    // Position the pill and resolve covered tick labels before the browser can
    // paint this freshly rebuilt ruler. Deferring this by one animation frame
    // exposed the yellow 14:00 label for a single frame.
    if (_rulerNow) _settleRuler(wrap, _rulerNow, scrubPctR, !_hadRuler);

  }

  // Called by the lanes toggle: the collapsed flag is part of the lane render
  // key, so clearing the key + one live tick rebuilds instantly on click
  // instead of waiting for the next 1s interval.
  window.__mkLanesRefresh = function() {
    _laneStructKey = '';
    // force=true: skip the low-perf 5s heavy-paint throttle — this runs on an
    // explicit user click, so the rebuild must be immediate.
    try { g_updateLive(true); } catch (e) {}
  };

  function g_formatDate(date) { 
    return `${date.getDate().toString().padStart(2, '0')}.${(date.getMonth() + 1).toString().padStart(2, '0')}.${date.getFullYear()}`; 
  }

  function g_getNextKnownDate(dateStr) {
    const allDates = [];
    [store, storeRad].forEach(src => {
      Object.keys(src || {}).forEach(month => {
        (src[month] || []).forEach(day => {
          if (day && day.date) allDates.push(normalizeDateStr(day.date));
        });
      });
    });
    const uniq = Array.from(new Set(allDates)).sort((a, b) => {
      const [ad, am, ay] = a.split('.').map(Number);
      const [bd, bm, by] = b.split('.').map(Number);
      return new Date(ay, am - 1, ad) - new Date(by, bm - 1, bd);
    });
    const idx = uniq.indexOf(normalizeDateStr(dateStr));
    return idx >= 0 && idx < uniq.length - 1 ? uniq[idx + 1] : '';
  }

  function g_sizeMonthPicker() {
    const picker = document.getElementById('grafiks-monthPicker');
    if (!picker || !picker.options.length) return;

    const selected = picker.options[picker.selectedIndex] || picker.options[0];
    const label = String(selected.textContent || selected.label || '').trim();
    if (!label) return;

    const root = document.documentElement, isMobile = root.classList.contains('mk-mobile-shell');
    // The desktop tiles header hides the picker (mk-header-x.css): measuring it then only forced a layout.
    // A layout change calls this again (header-appearance.js).
    if (!isMobile && root.classList.contains('mk-hx') && root.dataset.headerLayout === 'tiles') return;
    const minWidth = isMobile ? 104 : 124;
    const maxWidth = isMobile ? 154 : 192;
    let textWidth = 0;

    // Measure the rendered label once per month change; the control itself
    // stays a normal select and does not need a polling loop.
    try {
      g_sizeMonthPicker.canvas ||= document.createElement('canvas');
      const ctx = g_sizeMonthPicker.canvas.getContext('2d');
      if (ctx) {
        ctx.font = getComputedStyle(picker).font;
        textWidth = ctx.measureText(label).width;
      }
    } catch (_) {}

    const css = getComputedStyle(picker);
    const padding = (parseFloat(css.paddingLeft) || 0) + (parseFloat(css.paddingRight) || 0);
    // The select uses our own SVG chevron, so its footprint is stable across
    // macOS and Windows. Keep a small extra buffer for font rasterisation and
    // non-integer Windows display scaling (125%/150%).
    const arrowSpace = isMobile ? 8 : 14;
    const width = Math.round(Math.max(minWidth, Math.min(maxWidth, textWidth + padding + arrowSpace)));
    picker.style.setProperty('--mk-month-width', width + 'px');
  }

  function g_changeMonth() {
    const picker = document.getElementById('grafiks-monthPicker');
    if (!picker) return;
    activeMonth = picker.value;
    g_sizeMonthPicker();
    window.__activeMonth = activeMonth;
    document.dispatchEvent(new CustomEvent('minka:monthReady', { detail: { month: activeMonth } }));
    // Rebuild pills for new month FIRST, then select day
    g_renderMonth();
    document.getElementById('grafiks-scroller').scrollLeft = 0;
    const merged = getMergedDays(activeMonth);
    // Pick first day that has workers, else just first calendar day
    const firstWithWorkers = merged.find(d => (d.workers||[]).some(w => isValidShift(w.shift)));
    const firstDay = firstWithWorkers?.date || merged[0]?.date;
    if (firstDay) {
      g_selectDay(firstDay);
    } else {
      // Fallback: pick from radiologists if radiographers empty
      const radFirst = storeRad?.[activeMonth]?.[0]?.date;
      if (radFirst) g_selectDay(radFirst);
    }
  }

  // Called by fatigue.js once data is ready to refresh fatigue bars on cards
  window.__refreshFatigueBars = function() {
    document.querySelectorAll('.card[data-worker]').forEach(card => {
      const name = card.getAttribute('data-worker');
      if (!name || !window.__fatigue) return;
      try {
        const f = window.__fatigue.calculateFatigue(name);
        if (!f || !Number.isFinite(f.score)) return;
        const score = Math.max(0, f.score);
        if (card.classList.contains('mk-mid-card')) {
          const presentation = typeof window.__fatigue.getPresentation === 'function'
            ? window.__fatigue.getPresentation(score)
            : { key: score > 70 ? 'crit' : score > 45 ? 'high' : score > 20 ? 'mid' : 'low' };
          const level = presentation.key === 'crit' || presentation.key === 'high'
            ? 'hi'
            : presentation.key === 'mid' ? 'mid' : 'low';
          card.classList.remove('mk-mid-fat-none', 'mk-mid-fat-low', 'mk-mid-fat-mid', 'mk-mid-fat-hi');
          card.classList.add('mk-mid-fat-' + level);
          const filled = Math.max(0, Math.min(10, Math.ceil(score / 10)));
          card.querySelectorAll('.mk-mid-fat-seg').forEach((seg, i) => {
            seg.classList.toggle('on', i < filled);
            seg.classList.toggle('on-s', i === filled - 1);
          });
          const pct = card.querySelector('.mk-mid-fat-pct');
          if (pct) pct.textContent = score + '%';
          /* Jaunā apakšējā josla: procenti + krāsa. Bultiņu neaiztiekam —
             tendenci rēķina no vēstures, un tā nemainās ar šo atsvaidzinājumu. */
          const metaVal = card.querySelector('.mk-mid-meta-value');
          if (metaVal) {
            // the trend's own arrow rides on the element (what is written may be turned round for the energy view)
            const arrow = metaVal.dataset.arrow || (metaVal.textContent.match(/[↗↘→]/) || [''])[0];
            const midNow = shownFatigue(Math.round(score), 'x', '');
            metaVal.dataset.fat = String(Math.round(score)); if (arrow) metaVal.dataset.arrow = arrow;
            metaVal.textContent = midNow.num + '%';
            if (arrow) { const i = document.createElement('i'); i.className = 'mk-mid-meta-arrow'; i.textContent = ' ' + shownArrow(arrow); metaVal.append(i); }
            const metaLabel = card.querySelector('.mk-mid-meta-label');
            if (metaLabel && metaLabel.textContent !== midNow.what) metaLabel.textContent = midNow.what;
            const meta = card.querySelector('.mk-mid-meta');
            if (meta) {
              meta.style.setProperty('--mk-mid-fat-color',
                score > 70 ? '#ff3b30' : score > 45 ? '#ff9500' : score > 20 ? '#ffd60a' : '#30d158');
            }
          }
          return;
        }
        // Krāsas: zaļš→dzeltens→oranžs→sarkans, katram līmenim skaidri atšķirīgs
        let color, borderColor;
        if (score > 70) {
          color = '#ff5c70'; borderColor = 'rgba(255,92,112,0.55)';
        } else if (score > 45) {
          color = '#ff9f43'; borderColor = 'rgba(255,159,67,0.46)';
        } else if (score > 20) {
          color = '#e7d34b'; borderColor = 'rgba(231,211,75,0.40)';
        } else {
          color = '#42d991'; borderColor = 'rgba(66,217,145,0.30)';
        }

        // Kartes border krāsa pēc noguruma līmeņa
        card.style.borderColor = borderColor;
        card.style.boxShadow = '';

        // Update bar fill — targets .fat-fill and .fat-pct classes
        const existingBar = card.querySelector('.card-fat-row');
        if (existingBar) {
          const fill = existingBar.querySelector('.fat-fill');
          const pct = existingBar.querySelector('.fat-pct');
          if (fill) { fill.style.width = score + '%'; fill.style.background = color; }
          if (pct) { pct.textContent = score + '%'; pct.style.color = color; pct.style.fontWeight = score > 45 ? '900' : '800'; }
          return;
        }
        // Fallback: add bar if not rendered yet
        const bar = document.createElement('div');
        bar.className = 'card-fat-row';
        bar.style.cssText = 'padding:2px 8px 7px;display:flex;align-items:center;gap:4px;';
        bar.innerHTML = `<div style="flex:1;height:3px;border-radius:99px;background:rgba(255,255,255,0.08);overflow:hidden;"><div class="fat-fill" style="height:100%;width:${score}%;background:${color};border-radius:99px;"></div></div><span class="fat-pct" style="font-size:8px;font-weight:900;color:${color};flex-shrink:0;">${score}%</span>`;
        card.appendChild(bar);
      } catch(e) {}
    });
  };

  let initialCardsDecorated = false;
  function ensureInitialDecorations() {
    if (window.__minkaInitialDecorationsReady) return true;
    if (!window.__fatigue || !activeDateStr) return false;
    const hasCards = !!document.querySelector('#grafiks-list .card, #radiographers-duty .duty-block, #radiologists-duty .duty-block');
    if (!hasCards) return false;
    // Only a provisional draw made before fatigue.js needs a full rebuild.
    if (!initialCardsDecorated) try {
      g_updateList();
      g_updatePanelsForDate();
    } catch (_e) { return false; }
    try { window.__refreshFatigueBars(); } catch (_e) {}
    try {
      if (window.MinkaEmoji && typeof window.MinkaEmoji.refresh === 'function') {
        window.MinkaEmoji.refresh();
      }
    } catch (_e) {}
    window.__minkaInitialDecorationsReady = true;
    document.dispatchEvent(new CustomEvent('minka:initial-decorations-ready'));
    return true;
  }
  window.__minkaEnsureInitialDecorations = ensureInitialDecorations;
  document.addEventListener('minka:fatigue-ready', function() {
    requestAnimationFrame(ensureInitialDecorations);
  });

  // Roster renders replace the public coffee readers, while polling keeps its
  // first callback. Share caches across renders so both always see the same data.
  let coffeeStoreCache = null;
  let coffeeDetailCache = null;
  let coffeeTimesCache = null;
  let coffeeStorageRefresh = 0;
  let coffeeStorageListening = false;

  // the shown day drawn again through RG Engine (a card whose look changed is replaced by its fresh build)
  window.mkRedrawDay = () => { try { g_updateList(); } catch (_e) {} };
  let g_rosterWidth = null, g_rosterWidthObs = null, g_rosterWidthEl = null;
  // One controller for the schedule, including cards retained across refreshes.
  // Only a visible dock observes its own card. The normal buttons still own mutations.
  const coffeeDock = (() => {
    let owner, panel, timer, pinned, observer, intent;
    // The calendar can be embedded. A mouse hover leaves keyboard focus in
    // the outer document until the first click. Listen only for that interval.
    function escape(e) {
      if(owner && e.key==='Escape'){e.preventDefault();e.stopPropagation();close(pinned);}
    }
    function outerKey(add) {
      if(parent===window)return;
      try{ parent.document[add?'addEventListener':'removeEventListener']('keydown',escape,true); }
      catch (_) { /* cross-origin host */ }
    }
    function close(refocus = false) {
      clearTimeout(intent);
      clearTimeout(timer);
      if (!owner) return;
      const button = owner;
      button.closest('.card')?.classList.remove('rg-dock-anchor');
      outerKey(false);
      observer.disconnect();
      panel.remove();
      owner = panel = observer = null;
      pinned = false;
      button.setAttribute('aria-expanded','false');
      button.removeAttribute('aria-controls');
      if (refocus && button.isConnected) button.focus({preventScroll:true});
    }
    function later() {
      clearTimeout(timer);
      if (!pinned) timer = setTimeout(() => close(), 300);
    }
    function refresh() {
      if (!owner) return;
      const n = owner.querySelector('.mk-coffee-num')?.textContent.trim() || '0';
      const cup=owner.querySelector('.mk-coffee-cup');
      if(!cup || !owner.isConnected)return close();
      const svg=cup.cloneNode(true);
      const row=owner.closest('.mk-mid-coffee');
      const chosen=row?.style.getPropertyValue('--wf-tint');
      if (chosen && row.dataset.rgTone==='light' && !cup.dataset.cfx?.endsWith('cup')) {
        svg.style.setProperty('--brew-body',chosen);
        svg.style.setProperty('--brew-hi',chosen);
        if(cup.dataset.cfx) svg.querySelectorAll('path').forEach(path=>{
          const shade=path.classList.contains('mk-cfx-cut')?'#131a24':path.classList.contains('mk-cfx-light')?'color-mix(in srgb,'+chosen+' 62%,#131a24)':chosen;
          path.setAttribute('fill',shade);
        });
      }
      const tint=chosen || owner.style.getPropertyValue('--rg-drink')
        || owner.closest('.card')?.style.getPropertyValue('--wf-tint');
      if (tint) panel.style.setProperty('--brew-accent', tint);
      else panel.style.removeProperty('--brew-accent');
      svg.removeAttribute('class');
      panel.querySelector('i').replaceChildren(svg);
      panel.querySelector('output').textContent = n;
      panel.querySelector('[data-minus]').disabled = !(Number(n)>0);
      panel.querySelector('i').setAttribute('title',owner.title || 'Kafija');
    }
    function open(button, mode) {
      clearTimeout(intent);
      const card = button.closest('.card');
      if (!card || card.dataset.coffeeMode==='open' || card.classList.contains('wf-editing')) return;
      clearTimeout(timer);
      if (owner===button) {
        if (mode==='hover') return;
        if (pinned && mode==='tap') return close();
      } else {
        close();
        owner=button;
        panel=document.createElement('div');
        panel.id='rg-coffee-dock';
        panel.setAttribute('role','group');
        panel.setAttribute('aria-label','Kafija');
        panel.innerHTML='<button type="button" data-minus aria-label="Atņemt kafiju">−</button><i aria-hidden="true"></i><output aria-label="Kafiju skaits"></output><button type="button" data-plus aria-label="Pievienot kafiju">+</button>';
        panel.addEventListener('pointerenter',()=>clearTimeout(timer));
        panel.addEventListener('pointerleave',later);
        panel.addEventListener('pointerdown', e=>e.stopPropagation());
        panel.addEventListener('click',e=>{
          if (!e.target.closest('button')) close(true);
        });
        panel.querySelector('[data-plus]').onclick=()=>{
          close();
          card.querySelector('.mk-coffee-add').click();
        };
        panel.querySelector('[data-minus]').onclick=()=>{
          card.querySelector('.mk-coffee-sub').click();
          refresh();
          if (panel && panel.querySelector('[data-minus]').disabled) panel.querySelector('[data-plus]').focus({preventScroll:true});
        };
        // A single temporary control right beside the cup, on the side of
        // the card the cup is nearer to, so it never travels across the card.
        function place() {
          const r=card.getBoundingClientRect(), a=button.getBoundingClientRect();
          if (!a.width || !button.isConnected) return close();
          const x=a.left+a.width/2, y=a.top+a.height/2;
          const width=Math.min(144,innerWidth-12,Math.max(134,r.width-16));   // 134: a two-digit count still fits centred
          const left=Math.max(6,Math.min(innerWidth-width-6,x-width/2));
          const above=a.top-52, below=a.bottom+6;
          // Leave the calendar header alone on the first row.
          const up=below+51>innerHeight || (above>=104 && y<r.top+r.height/2);
          const top=Math.max(5,Math.min(innerHeight-51,up?above:below));
          panel.dataset.side=up?'above':'below';
          panel.style.cssText='width:'+width+'px;left:'+left+'px;top:'+top+'px;transform-origin:'+(x-left)+'px '+(y-top)+'px';
        }
        card.classList.add('rg-dock-anchor');
        place();
        if(!panel)return;
        document.body.append(panel);
        outerKey(true);
        observer=new MutationObserver(refresh);
        observer.observe(owner,{childList:true,subtree:true,characterData:true});
        refresh();
        button.setAttribute('aria-expanded','true');
        button.setAttribute('aria-controls',panel.id);
      }
      pinned=mode!=='hover';
      if(!pinned && !button.matches(':hover')) timer=setTimeout(()=>close(),850);
      if(mode==='keyboard') panel.querySelector('[data-plus]').focus({preventScroll:true});
    }
    if(window.MINKA_APP!=='rad'){
      const selector='#grafiks-list .card.rg-main[data-worker]:not(.mk-skin-preview-real):not([data-coffee-mode="open"]) button.mk-coffee-mid';
      document.addEventListener('pointerover',e=>{
        if(e.pointerType!=='mouse'||pinned)return;
        if (owner && owner.contains(e.target)) clearTimeout(timer);
        const b=e.target.closest(selector);
        if(b && !e.relatedTarget?.closest?.('#rg-coffee-dock') && !panel?.contains(e.relatedTarget) && !b.contains(e.relatedTarget) && !document.querySelector('.mk-coffee-picker')) {
          clearTimeout(intent);
          intent=setTimeout(()=>{
            intent=null;
            if(pinned || !b.isConnected || document.querySelector('.mk-coffee-picker')) return;
            const card=b.closest('.card');
            // A corridor card can rise by more than half the height of the cup.
            if(card?.matches(':hover')) {
              const a=b.getBoundingClientRect();
              if(e.clientX>=a.left-12 && e.clientX<=a.right+12 && e.clientY>=a.top-18 && e.clientY<=a.bottom+18) open(b,'hover');
            }
          },145);
        }
      });
      document.addEventListener('pointerout',e=>{
        if(intent && !e.target.closest('.card')?.contains(e.relatedTarget)) clearTimeout(intent);
        if (owner && !panel.contains(e.relatedTarget) && !owner.contains(e.relatedTarget) &&
          (owner.contains(e.target) || !owner.closest('.card')?.contains(e.relatedTarget))) later();
      });
      function outside(e){
        if(owner && !panel.contains(e.target) && !owner.contains(e.target))close();
      }
      document.addEventListener('pointerdown',outside,true);
      document.addEventListener('focusin',outside,true);
      document.addEventListener('keydown',e=>{
        if(!owner)return;
        if(e.key==='Escape') escape(e);
        else if(panel.contains(e.target) && e.key==='Tab'){
          const back=panel.querySelector('[data-minus]');
          if(e.shiftKey && e.target!==back && !back.disabled)return;
          if(!e.shiftKey && e.target===back)return;
          if(e.shiftKey)e.preventDefault();
          close(true);
        }
        else if(panel.contains(e.target) && /^Arrow(Left|Right)$/.test(e.key)){
          e.preventDefault();
          panel.querySelector(e.key==='ArrowLeft'?'[data-minus]':'[data-plus]').focus();
        }
      },true);
      window.addEventListener('scroll',()=>close(),{capture:true,passive:true});
      window.addEventListener('resize',()=>close());
      window.addEventListener('blur',()=>close());
    }
    return {open,close};
  })();


  function g_updateList() {
    coffeeDock.close();
    const container = document.getElementById('grafiks-list');
    // Read the stable width before invalidating the old roster. The synchronous
    // finalizer can then size the replacement grid without forcing an extra
    // layout read after dozens of new nodes have been inserted.
    // Kept by a ResizeObserver: reading clientWidth here forced a layout of the
    // old day (dirtied by the pill highlight) on every switch.
    if (g_rosterWidthEl !== container && typeof ResizeObserver === 'function') {
      if (g_rosterWidthObs) g_rosterWidthObs.disconnect();
      g_rosterWidth = null;
      g_rosterWidthEl = container;
      g_rosterWidthObs = new ResizeObserver(([entry]) => {
        // This list has padding but no borders. Use the delivered box, avoiding a forced layout.
        const width = entry?.borderBoxSize?.[0]?.inlineSize;
        g_rosterWidth = width ? Math.round(width) : null;
      });
      g_rosterWidthObs.observe(container);
    }
    const rosterWidth = Math.max(0, (g_rosterWidth != null ? g_rosterWidth : container.clientWidth) || 0);
    // RG Engine: the new day is built apart (frag) and morphed into the page; cards that stay keep
    // their nodes. The mood card is not part of the build: it stays where it is, and is kept for
    // mount() if its section goes.
    const moodCard = container.querySelector('.rg-feedback-card');
    // Coffee callbacks outlive this render and share its closure. Hand off
    // ownership so neither a prepared day nor unused morph nodes stay in it.
    let frag = document.createDocumentFragment();
    function takeDay() {
      const ready = frag;
      frag = null;
      return ready;
    }
    const listClass = isGridView ? 'grid-view' : 'list-view';
    if (!g_preparing && container.className !== listClass) container.className = listClass;
    const putDay = () => {
      const out = RGEngine.morph(container, takeDay(), { quiet: true });
      if (moodCard && !container.contains(moodCard)) { moodCard.remove(); window.__minkaReusableFeedbackCard = moodCard; }
      return out;
    };

    const isToday = (activeDateStr === g_todayStr);
    const now = g_now();

    const probe = (window.__minkaMeasureDaySwitches || G_DAY_PERF_ENABLED) ? (window.__minkaListProbe ||= {}) : null;
    const pt0 = probe ? performance.now() : 0;
    const visibleRgWorkers = filterVisibleWorkers(getWorkersForDateWithDate(store, activeDateStr), isToday, now);
    const visibleRdWorkers = filterVisibleWorkers(getWorkersForDateWithDate(storeRad, activeDateStr), isToday, now);
    if (probe) {
      probe.fatigueMs = 0;
      probe.monthHoursMs = 0;
      probe.dataMs = +(performance.now() - pt0).toFixed(2);
    }
    const hasRg = visibleRgWorkers.length > 0;
    const hasRd = visibleRdWorkers.length > 0;
    g_rolloverPreviewTrace('list:' + activeDateStr + ':rg=' + visibleRgWorkers.length + ':rd=' + visibleRdWorkers.length + ':empty=' + ((!hasRg && !hasRd) ? '1' : '0'));

    if (!hasRg && !hasRd) {
      frag.appendChild(document.createRange().createContextualFragment("<div style='color:#666;width:100%;text-align:center;margin-top:50px;'>Nav datu</div>"));
      if (g_preparing) return takeDay();
      RGEngine.notify(container, putDay());
      return;
    }

    function getPersonEmoji(worker) {
      try {
        if (window.MinkaEmoji && typeof window.MinkaEmoji.get === 'function') {
          const saved = window.MinkaEmoji.get(worker.name || '');
          if (saved) return safeEmojiText(saved);
        }
      } catch(e) {}
      // emoji.js is deferred, but its persisted map is already available.
      // Reuse the sanitized side-card cache so the first center-card render
      // never falls back to initials for a person who has an emoji.
      return safeEmojiText(getSidePersonEmoji(worker.name || ''));
    }

    function getShiftEmoji(worker) {
      const type = getDutyShiftType(worker);
      if (type === 'DIENA') return '☀️';
      if (type === 'NAKTS') return '🌙';
      return '';
    }

    function getMonthHoursForWorker(workerName, isRd) {
      return monthHoursFor(isRd ? storeRad : store, activeMonth, workerName);
    }

    const coffeeStoreKey = 'minkaCoffeeCountsV1';
    const coffeeDetailStoreKey = 'minkaCoffeeDetailsV1';
    // eq = caffeine-equivalent coffee cups (1 cup ≈ 80 mg). Energy drinks carry
    // more caffeine, so they bump the coffee count by their equivalent: a 500ml
    // Monster ≈160 mg ≈2 cups, a 250ml Red Bull ≈80 mg ≈1 cup. All coffee/drink
    // totals are stored in these equivalent units; mg = units × 80.
    const COFFEE_MG_PER_CUP = 80;
    // color: the drink's own colour on the caffeine chart (the menu's "Kofeīns organismā").
    const coffeeSourceMeta = {
      philips: { label: 'Philips', priceCents: 0, eq: 1, color: '#c8905a' },
      lofbergs: { label: 'Löfbergs', priceCents: 100, eq: 1, color: '#a678e0' },
      // Narvesen in Latvia has two cup sizes, L and XL (no M); a size stored as M earlier stays as it was.
      narvesen: { label: 'Narvesen', prices: { L: 220, XL: 250 }, eq: 1, color: '#f08a24' },
      monster: { label: 'Monster', priceCents: 159, eq: 2, color: '#7bdc3a' },
      monsterultra: { label: 'Monster Ultra', priceCents: 159, eq: 2, color: '#e6edf5' },
      redbull: { label: 'Red Bull', priceCents: 149, eq: 1, color: '#e5484d' },
      // Brite: 330 ml at 30 mg caffeine per 100 ml ≈ 99 mg ≈ 1.25 cups, and
      // 1.99 € in Rimi and Barbora (checked 2026-09-22).
      brite: { label: 'Brite', priceCents: 199, eq: 1.25, color: '#d8e84a' },
      // Dynamit (DYNAMI:T, made in Latvia): the 568 ml can, 0.99 € in Rimi (checked 2026-11-13);
      // the shop gives no caffeine figure, so the usual 32 mg per 100 ml: ≈182 mg ≈ 2.25 cups.
      dynamit: { label: 'Dynamit', priceCents: 99, eq: 2.25, color: '#ffe14a' },
      // Kong Strong (Lidl's own): 500 ml at 32 mg per 100 ml = 160 mg = 2 cups.
      // shortcut: 0.79 € is an estimate (no Latvian Lidl price online); a typed price is remembered per device.
      kongstrong: { label: 'Kong Strong', priceCents: 79, eq: 2, color: '#4f8dff' },
      cupcoffee: { label: 'Cita kafija', priceCents: 100, eq: 1, color: '#a9825f' },
      mycoffee: { label: 'Mana kafija', priceCents: 0, eq: 1, color: '#ff8fb0' }
    };
    const COFFEE_SOURCES = ['philips', 'lofbergs', 'narvesen', 'monster', 'monsterultra', 'redbull', 'brite', 'dynamit', 'kongstrong', 'cupcoffee', 'mycoffee'];
    // Cups are stored as whole numbers (the coffee server keeps whole deltas), so a
    // drink worth 1.25 cups still counts as one cup; only the caffeine readout and the
    // picker's "1.25 tasītes" show the finer figure.
    function coffeeEq(source) { const m = coffeeSourceMeta[cleanCoffeeSource(source)]; return Math.max(1, Math.round((m && m.eq) || 1)); }
    // Caffeine in stored sources. They hold whole cup units per drink (a Monster is
    // stored as 2), so units / coffeeEq = drinks, and each drink has its exact eq
    // (Monster 160 mg, Brite 100 mg). The statistics use the same function.
    function coffeeSourcesMg(sources) {
      sources = sources || {};
      return Math.round(Object.keys(sources).reduce((sum, k) => {
        const meta = coffeeSourceMeta[k];   // stored details only hold known sources; anything else is not caffeine we know
        return meta ? sum + (Number(sources[k]) || 0) / coffeeEq(k) * meta.eq * COFFEE_MG_PER_CUP : sum;
      }, 0));
    }
    window.__minkaCoffeeMg = coffeeSourcesMg;
    function coffeeMgToday(name) { return coffeeSourcesMg(getCoffeeDetail(name).sources); }
    function coffeeMg(source) { const m = coffeeSourceMeta[cleanCoffeeSource(source)]; return Math.round(((m && m.eq) || 1) * COFFEE_MG_PER_CUP); }
    // Fixed-price machines (Löfbergs, Cita kafija, energy drinks) can vary between
    // vending machines/stores, so remember the last price the user typed per source
    // on this device — avoids retyping it every single time for the same machine.
    const coffeePriceOverrideKey = 'mkCoffeePriceOverridesV1';
    function getCoffeePriceOverrides() {
      try { return JSON.parse(localStorage.getItem(coffeePriceOverrideKey) || '{}') || {}; }
      catch (_e) { return {}; }
    }
    function saveCoffeePriceOverride(source, cents) {
      try {
        const o = getCoffeePriceOverrides();
        o[source] = cents;
        localStorage.setItem(coffeePriceOverrideKey, JSON.stringify(o));
      } catch (_e) {}
    }

    // Parse growing histories once; all render closures share these caches.
    function getCoffeeStore() {
      if (coffeeStoreCache) return coffeeStoreCache;
      try {
        coffeeStoreCache = JSON.parse(localStorage.getItem(coffeeStoreKey) || '{}') || {};
      } catch(e) {
        coffeeStoreCache = {};
      }
      return coffeeStoreCache;
    }

    function saveCoffeeStore(data) {
      coffeeStoreCache = data || {};
      try {
        localStorage.setItem(coffeeStoreKey, JSON.stringify(coffeeStoreCache));
      } catch(e) {}
    }

    function getCoffeeDetailStore() {
      if (coffeeDetailCache) return coffeeDetailCache;
      try {
        coffeeDetailCache = JSON.parse(localStorage.getItem(coffeeDetailStoreKey) || '{}') || {};
      } catch(e) {
        coffeeDetailCache = {};
      }
      return coffeeDetailCache;
    }

    function saveCoffeeDetailStore(data) {
      coffeeDetailCache = data || {};
      try {
        localStorage.setItem(coffeeDetailStoreKey, JSON.stringify(coffeeDetailCache));
      } catch(e) {}
    }

    if (!coffeeStorageListening) try {
      window.addEventListener('storage', function (event) {
        if (!event || !event.key) return;
        if (event.key === coffeeStoreKey) coffeeStoreCache = null;
        else if (event.key === coffeeDetailStoreKey) coffeeDetailCache = null;
        else if (event.key === coffeeTimesKey) coffeeTimesCache = null;
        else return;
        clearTimeout(coffeeStorageRefresh);
        coffeeStorageRefresh = setTimeout(() => refreshVisibleCoffeeRows(getCoffeeDayKey()), 0);
      });
      // The statistics window writes past days into the same keys from this
      // document ("storage" only fires in other tabs). Without re-reading, the
      // next cup saved the older copy over them.
      window.addEventListener('minka:coffee-store-written', function () { coffeeStoreCache = null; coffeeDetailCache = null; });
      coffeeStorageListening = true;
    } catch(e) {}

    function getCoffeeDayKey() {
      return activeDateStr || window.__activeDateStr || 'unknown';
    }

    function getCoffeePersonKey(name) {
      const store = window.MinkaCoffeeStore;
      return store ? store.key(name) : String(name || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('lv-LV');
    }

    const COFFEE_SOURCE_ALIASES = {
      'löfbergs': 'lofbergs', 'monster-ultra': 'monsterultra', monsterwhite: 'monsterultra', ultra: 'monsterultra',
      'red-bull': 'redbull', redbul: 'redbull', 'cup-coffee': 'cupcoffee', cita: 'cupcoffee', other: 'cupcoffee',
      'my-coffee': 'mycoffee', mana: 'mycoffee', manakafija: 'mycoffee',
      dynamite: 'dynamit', 'dynami:t': 'dynamit', kong: 'kongstrong', 'kong-strong': 'kongstrong'
    };
    function cleanCoffeeSource(source) {
      const s = String(source || 'philips').trim().toLowerCase();
      if (coffeeSourceMeta[s]) return s;
      return COFFEE_SOURCE_ALIASES[s] || 'philips';
    }

    function emptyCoffeeDetail() {
      const sources = {}; COFFEE_SOURCES.forEach(k => { sources[k] = 0; });
      return { sources, spendCents: 0 };
    }

    function normalizeCoffeeDetail(detail, count) {
      const out = emptyCoffeeDetail();
      const src = detail && detail.sources ? detail.sources : {};
      Object.keys(out.sources).forEach(k => {
        out.sources[k] = Math.max(0, Number(src[k]) || 0);
      });
      out.spendCents = Math.max(0, Number(detail && detail.spendCents) || 0);
      const total = Object.values(out.sources).reduce((a, b) => a + b, 0);
      const target = Math.max(0, Number(count) || 0);
      if (total < target) out.sources.philips += target - total;
      if (total > target) {
        let extra = total - target;
        COFFEE_SOURCES.forEach(k => {
          if (!extra) return;
          const take = Math.min(out.sources[k], extra);
          out.sources[k] -= take;
          extra -= take;
        });
      }
      return out;
    }

    function getCoffeeCount(name) {
      const day = getCoffeeDayKey();
      const key = getCoffeePersonKey(name);
      const data = getCoffeeStore();
      return Math.max(0, Number(data && data[day] && data[day][key]) || 0);
    }

    function setCoffeeCount(name, count) {
      const day = getCoffeeDayKey();
      const key = getCoffeePersonKey(name);
      if (!key) return 0;
      const data = getCoffeeStore();
      if (!data[day]) data[day] = {};
      data[day][key] = Math.max(0, Math.min(999, Number(count) || 0));
      saveCoffeeStore(data);
      return data[day][key];
    }

    function getCoffeeDetail(name) {
      const day = getCoffeeDayKey();
      const key = getCoffeePersonKey(name);
      const data = getCoffeeDetailStore();
      return normalizeCoffeeDetail(data && data[day] && data[day][key], getCoffeeCount(name));
    }

    function setCoffeeDetail(name, detail) {
      const day = getCoffeeDayKey();
      const key = getCoffeePersonKey(name);
      if (!day || !key) return;
      const data = getCoffeeDetailStore();
      if (!data[day]) data[day] = {};
      data[day][key] = normalizeCoffeeDetail(detail, getCoffeeCount(name));
      saveCoffeeDetailStore(data);
    }

    // The minus button has to undo the last thing that was added, otherwise
    // adding a Red Bull and immediately taking it back removes whichever source
    // happens to have the biggest count instead. The order can't live in
    // minkaCoffeeDetailsV1 — normalizeCoffeeDetail rebuilds that object from
    // sources+spendCents and would drop it — so it gets its own local key. It is
    // a device-side hint only: nothing about the stored counts, the detail
    // structure or the cloud payload changes.
    const coffeeAddOrderKey = 'minkaCoffeeAddOrderV1';
    function getCoffeeAddOrderStore() {
      try { return JSON.parse(localStorage.getItem(coffeeAddOrderKey) || '{}') || {}; }
      catch (_e) { return {}; }
    }
    function getCoffeeAddOrder(name) {
      const data = getCoffeeAddOrderStore();
      const day = data[getCoffeeDayKey()];
      const list = day && day[getCoffeePersonKey(name)];
      return Array.isArray(list) ? list.filter(s => COFFEE_SOURCES.indexOf(s) >= 0) : [];
    }
    function setCoffeeAddOrder(name, list) {
      const day = getCoffeeDayKey();
      const key = getCoffeePersonKey(name);
      if (!day || !key) return;
      try {
        const data = getCoffeeAddOrderStore();
        // Keep only the recent days so this hint can never grow without bound.
        // Keys are DD.MM.YYYY: order them as dates, not as text, or "10.10" is
        // dropped before "27.09"; today's entry is never the one removed.
        const ymd = k => k.split('.').reverse().join('');
        Object.keys(data).sort((a, b) => ymd(a) < ymd(b) ? -1 : ymd(a) > ymd(b) ? 1 : 0).slice(0, -14).forEach(k => { if (k !== day) delete data[k]; });
        if (!data[day]) data[day] = {};
        data[day][key] = (list || []).slice(-64);
        localStorage.setItem(coffeeAddOrderKey, JSON.stringify(data));
      } catch (_e) {}
    }

    // Keep the accepted snapshot for this session just like counts and details.
    // The next revision check can return 204 even when localStorage was full.
    const coffeeTimesKey = 'minkaCoffeeTimesV1';
    function coffeeTimesStore() {
      if (!coffeeTimesCache) {
        try {
          const value = JSON.parse(localStorage.getItem(coffeeTimesKey) || '{}');
          coffeeTimesCache = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
        } catch (_e) { coffeeTimesCache = {}; }
      }
      return coffeeTimesCache;
    }
    function saveCoffeeTimes(data) {
      coffeeTimesCache = data;
      try { localStorage.setItem(coffeeTimesKey, JSON.stringify(data)); } catch (_e) {}
    }
    function getCoffeeTimes(name) {
      const day = coffeeTimesStore()[getCoffeeDayKey()];
      const list = day && day[getCoffeePersonKey(name)];
      return Array.isArray(list) ? list.filter(e => Array.isArray(e) && COFFEE_SOURCES.indexOf(e[0]) >= 0 && e[1] > 0) : [];
    }
    function setCoffeeTimes(name, list) {
      const day = getCoffeeDayKey(), key = getCoffeePersonKey(name);
      if (!day || !key) return;
      const data = coffeeTimesStore();
      const ymd = k => k.split('.').reverse().join('');
      Object.keys(data).sort((a, b) => ymd(a) < ymd(b) ? -1 : ymd(a) > ymd(b) ? 1 : 0).slice(0, -14).forEach(k => { if (k !== day) delete data[k]; });
      if (!data[day] || typeof data[day] !== 'object') data[day] = {};
      data[day][key] = (list || []).slice(-64);
      saveCoffeeTimes(data);
    }

    // Caffeine still in the body: one compartment with first-order absorption, summed
    // over the drinks. The model of github.com/charles-postiaux/caffeine-day (MIT,
    // Charles Postiaux): absorbed with a 15-minute half-life (peaks about an hour after
    // the drink), eliminated with a 5-hour one. drinks: [{mg, at}] (at and t in ms).
    const CAF_KA = Math.LN2 / 0.25, CAF_KE = Math.LN2 / 5;
    function caffeineAt(drinks, t) {
      let sum = 0;
      for (const d of drinks) {
        const h = (t - d.at) / 3600000;
        if (h > 0) sum += d.mg * CAF_KA / (CAF_KA - CAF_KE) * (Math.exp(-CAF_KE * h) - Math.exp(-CAF_KA * h));
      }
      return sum;
    }
    // This person's drinks of the shown duty day that have a known time, and how many do not.
    function coffeeTimedDrinks(name) {
      const sources = getCoffeeDetail(name).sources || {}, left = {}, drinks = [];
      let total = 0;
      Object.keys(sources).forEach(k => { if (coffeeSourceMeta[k]) { left[k] = Math.round((Number(sources[k]) || 0) / coffeeEq(k)); total += left[k]; } });
      const times = getCoffeeTimes(name);
      for (let i = times.length - 1; i >= 0; i--) {   // newest first: a removed drink is the oldest unknown
        const k = times[i][0];
        if (left[k] > 0) { left[k]--; drinks.push({ mg: coffeeMg(k), at: times[i][1], src: k }); }
      }
      return { drinks, unknown: total - drinks.length };
    }
    // The duty day of the shown date: 08:00 to 08:00.
    function coffeeDayStart() {
      const p = String(getCoffeeDayKey()).split('.').map(Number);
      return p.length === 3 && p[2] ? new Date(p[2], p[1] - 1, p[0], 8).getTime() : 0;
    }

    function addCoffeeDetail(name, entry) {
      const d = getCoffeeDetail(name);
      const source = cleanCoffeeSource(entry && entry.source);
      // Store equivalent units per source (1 drink = its eq); price is per drink.
      d.sources[source] = (d.sources[source] || 0) + coffeeEq(source);
      d.spendCents += Math.max(0, Number(entry && entry.priceCents) || 0);
      setCoffeeDetail(name, d);
      setCoffeeAddOrder(name, getCoffeeAddOrder(name).concat(source));
      setCoffeeTimes(name, getCoffeeTimes(name).concat([[source, Date.now()]]));
      return d;
    }

    function removeCoffeeDetail(name) {
      const d = getCoffeeDetail(name);
      // Newest first: undo what was added last, as long as it is still there.
      const order = getCoffeeAddOrder(name);
      let pick = '';
      for (let i = order.length - 1; i >= 0; i--) {
        if ((d.sources[order[i]] || 0) > 0) { pick = order[i]; order.splice(i, 1); break; }
        order.splice(i, 1);
      }
      if (pick) setCoffeeAddOrder(name, order);
      // Nothing remembered (counts synced from another device, older day, or a
      // fresh install) — fall back to the previous largest-first behaviour.
      if (!pick) {
        pick = COFFEE_SOURCES
          .filter(s => (d.sources[s] || 0) > 0)
          .sort((a, b) => (d.sources[b] || 0) - (d.sources[a] || 0))[0] || '';
      }
      let removed = '';
      if (pick) { d.sources[pick] = Math.max(0, (d.sources[pick] || 0) - coffeeEq(pick)); removed = pick; }
      if (pick) {
        const times = getCoffeeTimes(name);
        for (let i = times.length - 1; i >= 0; i--) if (times[i][0] === pick) { times.splice(i, 1); setCoffeeTimes(name, times); break; }
      }
      setCoffeeDetail(name, d);
      // Return the source that was decremented so the cloud delta can net it.
      return removed;
    }

    function getCoffeeApiBase() {
      return String(window.MINKA_COFFEE_API_BASE || 'https://coffee.rgapp.page').replace(/\/+$/, '');
    }

    function coffeeApiFetch(path, options) {
      return fetch(getCoffeeApiBase() + path, options || {});
    }
    window.__minkaCoffeeFetch = coffeeApiFetch;

    function applyCoffeeCounts(day, counts) {
      if (!day || !counts || typeof counts !== 'object') return;
      const data = getCoffeeStore();
      if (!data[day]) data[day] = {};
      Object.keys(counts).forEach(name => {
        const key = getCoffeePersonKey(name);
        if (!key) return;
        data[day][key] = Math.max(0, Math.min(999, Number(counts[name]) || 0));
      });
      saveCoffeeStore(data);
    }

    function applyCoffeeDetails(day, details) {
      if (!day || !details || typeof details !== 'object') return;
      const data = getCoffeeDetailStore();
      if (!data[day]) data[day] = {};
      Object.keys(details).forEach(name => {
        const key = getCoffeePersonKey(name);
        if (!key) return;
        const count = getCoffeeStore()[day] && getCoffeeStore()[day][key];
        data[day][key] = normalizeCoffeeDetail(details[name], count);
      });
      saveCoffeeDetailStore(data);
    }

    // The cloud's times of the day's drinks ({name: [[source, ms], …]}) replace this device's
    // list, unless this device knows of more drinks (one just added, not yet in the reply).
    function applyCoffeeTimes(day, times, confirmed) {
      if (!day || !times || typeof times !== 'object') return;
      try {
        const data = coffeeTimesStore();
        if (!data[day] || typeof data[day] !== 'object') data[day] = {};
        Object.keys(times).forEach(name => {
          const key = getCoffeePersonKey(name), list = Array.isArray(times[name]) ? times[name].filter(e => Array.isArray(e) && e[1] > 0).slice(-64) : [];
          if (key && (confirmed || list.length >= (data[day][key] || []).length)) data[day][key] = list;
        });
        saveCoffeeTimes(data);
      } catch (_e) {}
    }

    function notifyCoffeeChanged(day) {
      if (day && day !== getCoffeeDayKey()) return;
      document.dispatchEvent(new CustomEvent('minka:coffee-changed', { detail: { day: day || getCoffeeDayKey() } }));
      try { window.__minkaPostAssistantState && window.__minkaPostAssistantState(); } catch(e) {}
    }

    function refreshVisibleCoffeeRows(day) {
      if (day && day !== getCoffeeDayKey()) return;
      document.querySelectorAll('#grafiks-list.grid-view .mk-mid-card[data-worker]').forEach(card => {
        updateCoffeeRow(card, card.getAttribute('data-worker') || '');
      });
      notifyCoffeeChanged(day);
    }

    function getCoffeeSyncState() {
      if (!window.__minkaCoffeeSync) {
        window.__minkaCoffeeSync = {
          loadedDays: Object.create(null),
          loadingDays: Object.create(null),
          revisions: Object.create(null),
          followup: Object.create(null),
          writes: Object.create(null),
          epoch: Object.create(null),
          fingerprints: Object.create(null)
        };
      }
      return window.__minkaCoffeeSync;
    }

    function coffeeResponseFingerprint(data) {
      try { return JSON.stringify([data.counts || {}, data.details || {}, data.times || {}]); }
      catch (_e) { return ''; }
    }

    function pollCoffeeDay(hint) {
      if (document.hidden) return;
      const day = getCoffeeDayKey();
      if (hint && hint !== 'resume' && hint !== 'coffee:' + day) return;
      const state = getCoffeeSyncState();
      if (hint && state.loadingDays[day]) state.followup[day] = true;
      else syncCoffeeDay(true);
    }

    function syncCoffeeDay(refresh = false) {
      const day = getCoffeeDayKey();
      if (!day || day === 'unknown') return;
      const state = getCoffeeSyncState();
      if (state.loadingDays[day] || state.writes[day] || (!refresh && state.loadedDays[day])) return;
      const epoch = state.epoch[day];
      state.loadingDays[day] = true;
      const rev = state.revisions[day] || '';
      coffeeApiFetch('/api/coffee?date=' + encodeURIComponent(day) + '&rev=' + encodeURIComponent(rev), { cache: 'no-store' })
        .then(r => r.ok && r.status !== 204 ? r.json() : null)
        .then(data => {
          if (!data || !data.ok || data.date !== day) return;
          if (epoch !== state.epoch[day]) return;
          state.revisions[day] = data.rev || '';
          const fingerprint = coffeeResponseFingerprint(data);
          if (refresh && fingerprint && fingerprint === state.fingerprints[day]) return;
          state.fingerprints[day] = fingerprint;
          applyCoffeeCounts(day, data.counts || {});
          applyCoffeeDetails(day, data.details || {});
          applyCoffeeTimes(day, data.times, !!data.rev);
          state.loadedDays[day] = true;
          refreshVisibleCoffeeRows(day);
        })
        .catch(function(){})
        .finally(function(){
          delete state.loadingDays[day];
          if (state.followup[day]) {
            delete state.followup[day];
            if (day === getCoffeeDayKey()) pollCoffeeDay();
          }
        });
    }

    function postCoffeeDelta(name, delta, card, entry) {
      const day = getCoffeeDayKey();
      if (!day || day === 'unknown' || !name) return;
      const body = { date: day, worker: name, delta: delta };
      if (delta > 0 && entry) {
        body.source = cleanCoffeeSource(entry.source);
        body.size = String(entry.size || '').toUpperCase();
        body.priceCents = Math.max(0, Number(entry.priceCents) || 0);
      } else if (delta < 0 && entry && entry.source) {
        // Tell the server which source the minus removed, so its per-source total nets.
        body.source = cleanCoffeeSource(entry.source);
      }
      const state = getCoffeeSyncState();
      state.epoch[day] = (state.epoch[day] || 0) + 1;
      state.writes[day] = (state.writes[day] || 0) + 1;
      delete state.revisions[day];
      delete state.fingerprints[day];
      coffeeApiFetch('/api/coffee', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify(body)
      })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (!data || !data.ok || data.date !== day || data.worker !== name) return;
          if (state.writes[day] === 1) applyCoffeeCounts(day, { [name]: data.count });
          state.loadedDays[day] = true;
          refreshVisibleCoffeeRows(day);
        })
        .catch(function(){})
        .finally(function(){
          if (--state.writes[day] === 0 && day === getCoffeeDayKey()) pollCoffeeDay('coffee:' + day);
        });
    }

    function formatCoffeeEuro(cents) {
      return (Math.max(0, Number(cents) || 0) / 100).toLocaleString('lv-LV', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }) + ' €';
    }

    function coffeeIcon(source) {
      source = cleanCoffeeSource(source);
      const emblem = window.MkCoffeeFx?.pickerMark?.(source);
      if (emblem) return emblem;
      // The effects script is deferred. Keep the same cup on first paint.
      if (source === 'lofbergs') {
        return buildCoffeeCup('filled').replace('<svg ', '<svg style="--brew-body:#af82ff;--brew-hi:#d5baff" ');
      }
      if (source === 'monster') {
        // Monster Energy — black can with the green claw "M".
        return '<svg viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true">'
          + '<rect x="13" y="2" width="6" height="1" fill="#5a615a"/>'
          + '<rect x="11" y="3" width="10" height="1" fill="#3a3f3a"/>'
          + '<rect x="10" y="4" width="12" height="25" fill="#0c0f0c"/>'
          + '<rect x="12" y="8" width="2" height="12" fill="#7bdc3a"/>'
          + '<rect x="15" y="7" width="2" height="13" fill="#7bdc3a"/>'
          + '<rect x="18" y="8" width="2" height="12" fill="#7bdc3a"/>'
          + '<rect x="12" y="8" width="8" height="2" fill="#7bdc3a"/>'
          + '<rect x="11" y="24" width="10" height="2" fill="#e9f6df"/>'
          + '</svg>';
      }
      if (source === 'monsterultra') {
        // Monster Ultra (Zero Sugar White) — white can, soft grey claw.
        return '<svg viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true">'
          + '<rect x="13" y="2" width="6" height="1" fill="#c4c9c4"/>'
          + '<rect x="11" y="3" width="10" height="1" fill="#d6dbd6"/>'
          + '<rect x="10" y="4" width="12" height="25" fill="#eef0ee"/>'
          + '<rect x="12" y="8" width="2" height="12" fill="#aab2aa"/>'
          + '<rect x="15" y="7" width="2" height="13" fill="#aab2aa"/>'
          + '<rect x="18" y="8" width="2" height="12" fill="#aab2aa"/>'
          + '<rect x="12" y="8" width="8" height="2" fill="#aab2aa"/>'
          + '<rect x="11" y="24" width="10" height="2" fill="#9aa39a"/>'
          + '</svg>';
      }
      if (source === 'redbull') {
        // Red Bull — slim 250ml can. Real proportions ≈53mm × 134mm (h/w ≈2.5),
        // so it's notably narrower than the chunky 500ml Monster cans.
        return '<svg viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true">'
          + '<rect x="14" y="4" width="4" height="1" fill="#5a6170"/>'
          + '<rect x="12" y="5" width="8" height="2" fill="#9aa0ad"/>'
          + '<rect x="12" y="7" width="8" height="20" fill="#e2e6ec"/>'
          + '<rect x="12" y="7" width="8" height="9" fill="#23337a"/>'
          + '<rect x="12" y="16" width="5" height="2" fill="#23337a"/>'
          + '<rect x="13" y="10" width="6" height="2" fill="#d61f26"/>'
          + '<rect x="15" y="20" width="2" height="2" fill="#f4c20d"/>'
          + '<rect x="14" y="21" width="2" height="1" fill="#d61f26"/>'
          + '<rect x="16" y="21" width="2" height="1" fill="#d61f26"/>'
          + '</svg>';
      }
      if (source === 'brite' || source === 'mycoffee' || source === 'dynamit' || source === 'kongstrong' || source === 'narvesen') {
        // The product itself, cut out of its white background (Brite and "Mana kafija" from the owner;
        // Dynamit, Kong Strong and Narvesen's cup from product photos, 2026-11-13).
        // Wrapped in the same 32x32 <svg> as the drawn icons on purpose: every
        // place that shows these icons — the picker, the stats chips, the mood
        // ring — sizes them with an `svg` rule, and a bare <img> ignored all of
        // them and rendered at its own 160px.
        return '<svg viewBox="0 0 32 32" aria-hidden="true">'
          + '<image href="assets/coffee/' + source + '.png" x="0" y="0" width="32" height="32"'
          + ' preserveAspectRatio="xMidYMid meet" style="image-rendering:pixelated"/>'
          + '</svg>';
      }
      if (source === 'cupcoffee') {
        // Generic vending-machine coffee — plain ribbed plastic cup, tapered
        // narrower at the base, filled with coffee, a couple of steam wisps.
        return '<svg viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true">'
          + '<rect x="14" y="2" width="1" height="2" fill="#b7bcc4"/>'
          + '<rect x="18" y="3" width="1" height="2" fill="#b7bcc4"/>'
          + '<rect x="9" y="10" width="14" height="2" fill="#8a5a2c"/>'
          + '<rect x="9" y="12" width="14" height="5" fill="#e7e9ee"/>'
          + '<rect x="9" y="14" width="14" height="1" fill="#c3c8d2"/>'
          + '<rect x="10" y="17" width="12" height="5" fill="#dfe2e8"/>'
          + '<rect x="10" y="19" width="12" height="1" fill="#c3c8d2"/>'
          + '<rect x="11" y="22" width="10" height="4" fill="#d6dae1"/>'
          + '<rect x="11" y="24" width="10" height="1" fill="#c3c8d2"/>'
          + '<rect x="12" y="26" width="8" height="1" fill="#b7bcc4"/>'
          + '</svg>';
      }
      // Philips bean-to-cup machine — body + blue display, dispenser spout and a cup.
      return '<svg viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true">'
        + '<rect x="7" y="3" width="18" height="21" fill="#2b313c"/>'
        + '<rect x="7" y="3" width="18" height="3" fill="#363d4a"/>'
        + '<rect x="9" y="6" width="14" height="9" fill="#3c4452"/>'
        + '<rect x="11" y="8" width="10" height="3" fill="#2f7fe0"/>'
        + '<rect x="11" y="12" width="4" height="1" fill="#55c7dc"/>'
        + '<rect x="13" y="15" width="6" height="2" fill="#1b1f27"/>'
        + '<rect x="14" y="17" width="1" height="3" fill="#7a4a24"/>'
        + '<rect x="17" y="17" width="1" height="3" fill="#7a4a24"/>'
        + '<rect x="12" y="20" width="8" height="4" fill="#eef2f8"/>'
        + '<rect x="13" y="20" width="6" height="1" fill="#7a4a24"/>'
        + '<rect x="20" y="21" width="2" height="2" fill="#eef2f8"/>'
        + '<rect x="8" y="24" width="16" height="2" fill="#1b1f27"/>'
        + '</svg>';
    }

    function addCoffeeEntry(name, card, entry) {
      const source = cleanCoffeeSource(entry && entry.source);
      const size = String(entry && entry.size || '').toUpperCase();
      const priceCents = Math.max(0, Number(entry && entry.priceCents) || 0);
      const eq = coffeeEq(source);
      setCoffeeCount(name, getCoffeeCount(name) + eq);
      addCoffeeDetail(name, { source, size, priceCents });
      updateCoffeeRow(card, name);
      notifyCoffeeChanged();
      postCoffeeDelta(name, eq, card, { source, size, priceCents });
    }

    // Closing: the picker returns into its "+" (js/mk-motion.js) and is removed
    // after that has played. A picker that is being replaced goes at once.
    function closeCoffeePicker(immediate) {
      const picker = document.querySelector('.mk-coffee-picker:not(.is-closing)');
      const returnFocus = picker && picker.contains(document.activeElement) ? picker._returnFocus : null;
      // what waited for the window to be gone (the saved coffee's flight, askMood)
      const gone = el => { el.remove(); if (el._afterClose) { const after = el._afterClose; el._afterClose = null; after(); } };
      document.querySelectorAll('.mk-coffee-picker').forEach(el => {
        if (immediate === true || el !== picker || !window.MinkaMotion) { gone(el); return; }
        el.classList.add('is-closing');
        window.MinkaMotion.closeSurface(el, { key: 'coffee', origin: el._origin }, () => gone(el));
      });
      if (returnFocus && returnFocus.isConnected) returnFocus.focus({preventScroll:true});
      document.querySelectorAll('.mk-coffee-backdrop').forEach(el => el.remove());
      document.removeEventListener('keydown', onCoffeePickerKey, true);
    }

    /* Saved: the chosen drink's own icon flies in an arc from the card to its day on
       the mood curve, and lands as a small 1-bit dither ring that spreads out. Two
       elements, transform/opacity only (the compositor animates them), ~1 s, then gone;
       the ring's picture is drawn once. Without the curve, the older cup flight. */
    let coffeeRingUrl = '';
    function coffeeRing() {
      const bayer = window.MinkaDither && window.MinkaDither.bayer8;
      if (coffeeRingUrl || !bayer) return coffeeRingUrl;
      const n = 48, c = document.createElement('canvas'), x = c.getContext('2d'), img = x.createImageData(n, n);
      for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
        const r = Math.hypot(px + .5 - n / 2, py + .5 - n / 2) / (n / 2), density = 1 - Math.abs(r - .78) / .2;
        if (density > bayer[(py & 7) * 8 + (px & 7)]) { const i = (py * n + px) * 4; img.data[i] = 255; img.data[i + 1] = 190; img.data[i + 2] = 120; img.data[i + 3] = 255; }
      }
      x.putImageData(img, 0, 0);
      return (coffeeRingUrl = c.toDataURL());
    }
    // Without the day on the curve the same drink flies to dest (the coffee counter) instead, without the ring.
    function flyCoffeeToCurve(card, source, dest) {
      const trend = window.MinkaMoodTrend, plot = document.querySelector('.rg-feedback-card .rg-trend-plot');
      const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(getCoffeeDayKey());
      const point = trend && plot && m && trend.point(m[3] + '-' + m[2] + '-' + m[1]);
      const from = (card && card.querySelector('.mk-coffee-mid')) || card;
      if (!(point || dest) || !from || !from.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      const a = from.getBoundingClientRect(), box = point ? plot.getBoundingClientRect() : dest.getBoundingClientRect();
      const tx = point ? box.left + point.x : box.left + box.width / 2, ty = point ? box.top + point.y : box.top + box.height / 2;
      const sx = a.left + a.width / 2, sy = a.top + a.height / 2, dx = tx - sx, dy = ty - sy;
      const lift = Math.min(150, Math.abs(dx) * .3 + 70), frames = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, arc = Math.sin(Math.PI * t);
        frames.push({ transform: `translate(${(dx * t).toFixed(1)}px,${(dy * t - lift * arc).toFixed(1)}px) rotate(${(-16 * arc + 8 * t).toFixed(1)}deg) scale(${(1 + .45 * arc - .55 * t).toFixed(3)})`, opacity: t > .9 ? (1 - t) * 10 : 1 });
      }
      const icon = document.createElement('div');
      icon.className = 'mk-coffee-flyer';
      icon.innerHTML = coffeeIcon(source);
      icon.style.left = (sx - 22) + 'px'; icon.style.top = (sy - 22) + 'px';
      document.body.appendChild(icon);
      const flight = icon.animate(frames, { duration: 570, easing: 'cubic-bezier(.45,.05,.3,1)' });
      flight.oncancel = () => icon.remove();
      flight.onfinish = () => {
        icon.remove();
        window.MkCoffeeFx?.land(sx + dx, sy + dy, source);   // the drink's own effect where it lands (js/page/coffee-fx.js)
        if (!point || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const url = coffeeRing();
        if (url) {
          const ring = document.createElement('div');
          ring.className = 'mk-coffee-ring';
          ring.style.left = (sx + dx - 24) + 'px'; ring.style.top = (sy + dy - 24) + 'px'; ring.style.backgroundImage = `url(${url})`;
          document.body.appendChild(ring);
          ring.animate([{ transform: 'scale(.35)', opacity: 1 }, { transform: 'scale(1.45)', opacity: 0 }], { duration: 400, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }).onfinish = () => ring.remove();
        }
      };
      window.MinkaEmojiParticles?.haptic('light');
      return true;
    }
    // Caffeine now, for the side card (getSideFatigue): the latest drink, the mg still in the body (the menu's own
    // curve: rising over the first hour, going with the 5-hour half-life) and what that takes off the shown fatigue:
    // a point for every 14 mg, 15 at most (a cup peaks near 5, a large energy drink near 10). Known from the drink
    // on, for an hour at least, and for as long as 15 mg are left.
    window.__minkaCoffeeIcon = coffeeIcon;
    window.__minkaCoffeeLabel = src => coffeeSourceMeta[cleanCoffeeSource(src)]?.label || '';
    window.__minkaCoffeeColor = src => (coffeeSourceMeta[cleanCoffeeSource(src)] || {}).color || '';   // the drink's own colour (js/page/mk-outline.js takes the caffeine's tone from it)
    function caffeineNowOf(all, now) {
      const drinks = all.filter(d => d.at <= now);
      if (!drinks.length) return null;
      const last = drinks.reduce((a, b) => b.at > a.at ? b : a), mg = caffeineAt(drinks, now);
      if (mg < 15 && now - last.at > 3600000) return null;
      return { src: last.src, mg: Math.round(mg), pts: Math.min(15, Math.round(mg / 14)) };
    }
    window.__minkaCaffeineNow = name => caffeineNowOf(coffeeTimedDrinks(name).drinks, Date.now());
    // The same at any moment, for the worker window's numbers and curve (js/fatigue.js): the drinks read once.
    window.__minkaCaffeineAt = function (name) {
      const drinks = coffeeTimedDrinks(name).drinks;
      return { drinks, pts: t => (drinks.length && caffeineNowOf(drinks, +t)?.pts) || 0 };
    };
    function playCoffeeAddedEffect(card, drink, name) {
      // the person's side card, if they are on duty: the drink is in its creature's paw from now on, and the creature
      // takes its first sip (js/page/mk-side-faces.js)
      const sides = drink && name ? [...document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card')].filter(c => c.dataset.worker === name) : [];
      if (sides.length) {
        try { const now = getSideFatigue(name); sides.forEach(c => patchSideFatigue(c, now)); window.__minkaSideFaces?.(); } catch (_e) {}
        sides.forEach(c => window.__minkaSideFaceDrink?.(c, cleanCoffeeSource(drink)));
      }
      // The coffee was added to this worker, so the visual must originate from
      // that worker's card (not from the temporary picker UI).
      const source = (card && card.querySelector('.mk-coffee-mid')) || card;
      const moodCoffeeNumber = document.querySelector('.rg-feedback-card [data-rg-coffee-num]');
      const target = (moodCoffeeNumber && moodCoffeeNumber.closest('[data-rg-chip="coffee"]'))
        || moodCoffeeNumber
        || (card && card.querySelector('.mk-coffee-num'))
        || (card && card.querySelector('.mk-coffee-mid'));
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (card?.classList.contains('rg-main') && window.MkCoffeeFx) return;
      if (drink && flyCoffeeToCurve(card, drink, target)) return;
      if (!window.MinkaEmojiParticles) return;
      window.MinkaEmojiParticles.flyTo(source, target, '☕', {
        count: 1,
        size: 44,
        duration: 1050,
        targetSpread: 4,
        endScale: .3,
        peakScale: 1.55,
        peakAt: .32,
        arcSpread: 74,
        lift: 92,
        trail: true
      });
      if (target && typeof target.animate === 'function') {
        window.setTimeout(() => {
          if (!target.isConnected) return;
          target.animate([
            { scale: '1' },
            { scale: '1.2', offset: .42 },
            { scale: '1' }
          ], { duration: 360, easing: 'cubic-bezier(.2,.85,.3,1)' });
        }, 900);
      }
      window.MinkaEmojiParticles.haptic('light');
    }

    // Outside clicks are caught by a transparent full-window backdrop that sits
    // just under the picker (so it can't cover the picker itself). If the click
    // actually landed on another card's "+" — even one the open picker was
    // painting over — we reopen the picker for that person, so no + ever goes
    // "dead" behind the popup.
    function onCoffeePickerBackdrop(e) {
      const backdrop = e.currentTarget;
      backdrop.style.pointerEvents = 'none';
      const under = document.elementFromPoint(e.clientX, e.clientY);
      backdrop.style.pointerEvents = '';
      const addBtn = under && under.closest ? under.closest('.mk-coffee-add') : null;
      closeCoffeePicker();
      if (addBtn) setTimeout(() => addBtn.click(), 0);
    }

    function onCoffeePickerKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCoffeePicker(); }
      if (e.key === 'Tab') {
        const picker = document.querySelector('.mk-coffee-picker');
        const controls = picker && [...picker.querySelectorAll('button:not(:disabled), input:not(:disabled)')].filter(el => el.getClientRects().length);
        if (!controls || !controls.length) return;
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }

    function showCoffeePicker(name, card, anchor) {
      closeCoffeePicker(true);
      let selected = 'philips';
      let size = 'L';
      let priceCents = 0;
      const picker = document.createElement('div');
      const backdrop = document.createElement('div');
      backdrop.className = 'mk-coffee-backdrop';
      backdrop.addEventListener('pointerdown', onCoffeePickerBackdrop, true);
      document.body.appendChild(backdrop);
      picker.className = 'mk-coffee-picker rg-drinks';
      picker._returnFocus = anchor;
      picker.setAttribute('role','dialog'); picker.setAttribute('aria-label','Kafija'); picker.setAttribute('aria-modal','true');
      picker.innerHTML = `
        <div class="mk-coffee-picker-title">Izvēlies dzērienu</div>
        <div class="mk-coffee-source-row">
          ${COFFEE_SOURCES.map(source => `
            <button class="mk-coffee-source ${source === selected ? 'is-on' : ''}" type="button" data-source="${source}" title="${coffeeSourceMeta[source].label}" aria-label="${coffeeSourceMeta[source].label}">
              <span class="mk-coffee-source-icon">${coffeeIcon(source)}</span>
              <span>${coffeeSourceMeta[source].label}</span>
            </button>`).join('')}
        </div>
        <div class="mk-coffee-size-row" hidden>
          ${['L', 'XL'].map(s => `<button type="button" class="${s === size ? 'is-on' : ''}" data-size="${s}">${s}</button>`).join('')}
        </div>
        <div class="mk-caf-curve" hidden></div>
        <div class="rg-selected-drink" aria-live="polite"></div>
        <label class="mk-coffee-price-row">
          <span>Cena, €</span>
          <input class="mk-coffee-price" type="number" min="0" max="50" step="0.01" inputmode="decimal" value="0.00">
        </label>
        <div class="mk-coffee-caf"></div>
        <button class="mk-coffee-save" type="button">Saglabāt</button>`;
      /* "Kā iet maiņa?" after the coffee is saved, once a shift for each person: the faces that stood in this menu
         were passed over (12 ratings in 17 days). The rating stays anonymous (the mood card's own buttons).
         "Izlaist", Esc, a click outside or a quarter of a minute closes it.
         The coffee's flight waits until the window has closed (it flew out from behind it); the rating follows. */
      const moodTaps = [...document.querySelectorAll('.rg-feedback-card [data-rg-pulse]')].filter(b => b.getAttribute('aria-disabled') !== 'true');
      // Noskaņa M3: its rating dial instead of the faces (page/mood-feedback.js MinkaMoodDial)
      // shown as the rating's own five emoji (page/card-layout.js DIAL_OPTS), the dial only where those are not loaded
      const moodDial = document.querySelector('.rg-feedback-card .rg-pulse-dial:not([aria-disabled="true"])') && window.MinkaMoodDial;
      const moodAskDue = () => {
        const day = String(window.__g_todayStr || '');
        if (!(moodDial || moodTaps.length) || !day || window.__activeDateStr !== day) return false;   // only for the shift that is on now
        let seen = {};
        try { seen = JSON.parse(localStorage.getItem('mkCoffeeMoodAskV1') || '{}') || {}; } catch (_e) {}
        if (seen.day !== day || !Array.isArray(seen.names)) seen = { day, names: [] };
        if (seen.names.includes(name)) return false;
        seen.names.push(name);
        try { localStorage.setItem('mkCoffeeMoodAskV1', JSON.stringify(seen)); } catch (_e) {}
        return true;
      };
      const askMood = (celebrate) => {
        picker._afterClose = celebrate;
        const box = picker.getBoundingClientRect(), wrapCs = getComputedStyle(document.getElementById('minkaBarWrap') || document.documentElement);
        // the window keeps its size and place: only what is in it changes
        if (!moodDial) { picker.style.setProperty('width', box.width + 'px', 'important'); picker.style.setProperty('min-height', box.height + 'px', 'important'); }
        picker.classList.add('is-asking');
        // with the dial: the header's own pair (its bar and the light of its day drop), so the window is of the RG tint
        const hx = k => { const v = moodDial ? wrapCs.getPropertyValue(k).trim() : ''; return v && v !== 'rgba(0, 0, 0, 0)' ? v : ''; };
        const ea = hx('--hxf-a0') || wrapCs.getPropertyValue('--header-energy-a').trim() || '#3388ff', eb = hx('--hxf-n0') || wrapCs.getPropertyValue('--header-energy-b').trim() || '#9fb8ff';
        picker.style.setProperty('--ea', ea); picker.style.setProperty('--eb', eb);
        picker.innerHTML = `<div class="mk-coffee-ask" style="--ea:${ea};--eb:${eb}">
          <p class="mk-coffee-ask-done" role="status"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.4 4.4L19 7.4"/></svg>Kafija pierakstīta</p>
          <h3 class="mk-coffee-ask-q" id="mkCoffeeAskQ" tabindex="-1">Kā iet maiņa?</h3>
          ${moodDial ? (window.__mkDialOpts ? `<div class="mk-coffee-ask-dial mk-coffee-ask-emoji" role="group" aria-labelledby="mkCoffeeAskQ">${window.__mkDialOpts.map(o => `<button type="button" class="mk-dial-opt" data-mood="${o[0]}" title="${o[2]}" aria-label="${o[2]}">${o[1]}</button>`).join('')}</div>` : `<div class="mk-coffee-ask-dial">${moodDial.markup()}</div>`) : `<div class="mk-coffee-mood-row mk-coffee-ask-row" role="group" aria-labelledby="mkCoffeeAskQ">${moodTaps.map(b => `<button type="button" data-mood="${escapeHtml(b.dataset.rgPulse)}"><span aria-hidden="true">${escapeHtml(b.dataset.emoji || '')}</span><small>${escapeHtml(b.getAttribute('aria-label') || '')}</small></button>`).join('')}</div>`}
          <button type="button" class="mk-coffee-ask-skip">Nevērtēt</button></div>`;
        // with the dial the window is as small as its question: it stays where the coffee window's middle was (it shrank into that window's corner)
        if (moodDial) { const nb = picker.getBoundingClientRect(); picker.style.left = Math.max(8, Math.round(box.left + (box.width - nb.width) / 2)) + 'px'; picker.style.top = Math.max(8, Math.round(box.top + (box.height - nb.height) / 2)) + 'px'; }
        const done = () => { if (picker.isConnected) { closeCoffeePicker(); anchor?.focus({ preventScroll: true }); } };
        const quiet = setTimeout(done, 15000);
        const answer = (mood, face) => {
          clearTimeout(quiet);
          if (picker.querySelector('.mk-coffee-ask.is-answered')) return;   // one answer
          picker.querySelector('.mk-coffee-ask').classList.add('is-answered'); face.classList.add('is-picked');
          picker.querySelector('.mk-coffee-ask-done').lastChild.textContent = 'Paldies';
          const flight = picker._afterClose;
          // after the window: the coffee first, the rating half a second behind it
          picker._afterClose = () => { if (flight) flight(); setTimeout(() => moodDial ? moodDial.vote(mood) : document.querySelector(`.rg-feedback-card [data-rg-pulse="${CSS.escape(mood)}"]`)?.click(), 520); };
          setTimeout(done, 480);
        };
        picker.addEventListener('rg-dial-pick', e => answer(e.detail, e.target));
        // turning the dial keeps the window open while it is held
        picker.addEventListener('pointerdown', e => { if (e.target.closest('.rg-pulse-dial')) clearTimeout(quiet); });
        picker.addEventListener('click', e => {
          const face = e.target.closest('[data-mood]:not(.rg-pulse-dial)');
          if (!face && !e.target.closest('.mk-coffee-ask-skip')) return;
          e.preventDefault(); e.stopPropagation(); clearTimeout(quiet);
          if (!face) { done(); return; }
          answer(face.dataset.mood, face);
        });
        // focus goes to the question, not to a face: a focused first face looked chosen already
        picker.querySelector('.mk-coffee-ask-q')?.focus({ preventScroll: true });
      };
      if (card && card.classList.contains('mk-watch-face')) {
        const remove = document.createElement('button');
        remove.type = 'button'; remove.className = 'mk-coffee-remove';
        remove.textContent = 'Noņemt pēdējo kafiju';
        remove.disabled = getCoffeeCount(name) <= 0;
        remove.onclick = e => {
          e.preventDefault(); e.stopPropagation();
          card.querySelector('.mk-coffee-sub')?.click();
          closeCoffeePicker();
          anchor?.focus({ preventScroll: true });
        };
        picker.appendChild(remove);
      }
      document.body.appendChild(picker);

      /* The "+" this picker hangs off is revealed by hovering its card: at rest
         it is zero-wide, and on a watch face display:none. The pointer leaves
         the card the instant it moves onto the picker, so by the time a source
         is clicked the anchor measures 0x0 — and re-placing against that put
         the whole picker in the top-left corner. Remember the box we opened
         from and fall back to it whenever the live one has gone away. */
      let anchorBox = null;
      function anchorRect() {
        const live = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
        if (live && live.width > 0 && live.height > 0) { anchorBox = live; return live; }
        return anchorBox;
      }

      // Measured at rest: it can run while the picker is still growing.
      function placePicker() {
        if (window.MinkaMotion && window.MinkaMotion.atRest) return window.MinkaMotion.atRest('coffee', placePickerNow);
        placePickerNow();
      }
      function placePickerNow() {
        const rect = anchorRect();
        let pw = 288;   // .mk-coffee-picker width; the two-column picker measures its own

        const mobileShell = document.documentElement.classList.contains('mk-mobile-shell') || window.innerWidth <= 760;
        // Both shells have a bottom nav bar overlaying this (iframed) calendar, so
        // reserve room for it — otherwise the Saglabāt button can land behind the
        // nav and be untappable.
        const bottomGuard = mobileShell ? 126 : 96;
        // Never a scrolling picker, never smaller icons: wherever the window is wide
        // enough it is two columns (sources | the rest), the same for every person
        // (fitting by height made it change with whether a "remove" row was there).
        const room = Math.max(96, window.innerHeight - bottomGuard - 16);
        if (!picker.classList.contains('is-wide') && window.innerWidth >= 620) {
          const left = document.createElement('div'), right = document.createElement('div');
          left.className = right.className = 'mk-coffee-col';
          const curve = picker.querySelector(':scope > .mk-caf-curve');
          [...picker.children].forEach(el => { if (el !== curve) (el.matches('.mk-coffee-picker-title, .mk-coffee-source-row, .mk-coffee-size-row') ? left : right).appendChild(el); });
          picker.append(left, right);

          // the cup size (Narvesen) stands in the price's row here, so the window keeps its height when it appears
          const sizeRow = picker.querySelector('.mk-coffee-size-row'), priceInput = picker.querySelector('.mk-coffee-price');
          if (sizeRow && priceInput) priceInput.before(sizeRow);
          if (curve) picker.append(curve);   // the caffeine curve: a row of its own under both columns
          picker.classList.add('is-wide');
        }
        pw = picker.offsetWidth || pw;
        picker.style.maxHeight = room + 'px';
        picker.style.overflowY = 'auto';
        // The caffeine curve is an extra: where the menu would have to scroll with it, it goes.
        const curve = picker.querySelector('.mk-caf-curve');
        if (curve && !curve.hidden && picker.scrollHeight > picker.clientHeight + 1) curve.hidden = true;
        const ph = Math.ceil(picker.getBoundingClientRect().height || 270);
        const left = rect ? Math.max(8, Math.min(window.innerWidth - pw - 8, rect.right - pw)) : 20;
        const safeBottom = window.innerHeight - bottomGuard;
        let top;
        if (rect) {
          const below = rect.bottom + 8;
          if (below + ph <= safeBottom) top = below;                 // fits below the "+"
          else if (rect.top - ph - 8 >= 8) top = rect.top - ph - 8;  // else flip above it
          else top = Math.max(8, safeBottom - ph);                   // else clamp fully in view
        } else {
          top = 20;
        }
        picker.style.left = left + 'px';
        picker.style.top = top + 'px';
      }

      function defaultPriceFor(src) {
        if (src === 'philips') return 0;
        if (src === 'narvesen') return coffeeSourceMeta.narvesen.prices[size] || 220;
        const overrides = getCoffeePriceOverrides();
        if (overrides[src] != null) return overrides[src];
        return coffeeSourceMeta[src].priceCents || 0;
      }

      function showSelectedDrink(summary) {
        if (summary.dataset.drink === selected) return;
        summary.dataset.drink = selected;
        const mark = document.createElement('span');
        mark.setAttribute('aria-hidden','true');
        mark.innerHTML = coffeeIcon(selected);
        summary.replaceChildren(mark,coffeeSourceMeta[selected].label);
      }
      function sync() {
        picker.querySelectorAll('.mk-coffee-source').forEach(btn => btn.classList.toggle('is-on', btn.dataset.source === selected));
        const summary=picker.querySelector('.rg-selected-drink');
        if(summary)showSelectedDrink(summary);
        picker.querySelectorAll('.mk-coffee-source').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.source===selected)));
        const sizeRow = picker.querySelector('.mk-coffee-size-row');
        if (sizeRow) sizeRow.hidden = selected !== 'narvesen';
        picker.querySelectorAll('[data-size]').forEach(btn => btn.classList.toggle('is-on', btn.dataset.size === size));
        const input = picker.querySelector('.mk-coffee-price');
        if (!input) return;
        if (selected === 'philips') priceCents = 0;
        else if (selected === 'narvesen') { if (!priceCents) priceCents = defaultPriceFor('narvesen'); }
        else if (!priceCents) priceCents = defaultPriceFor(selected);
        input.value = (priceCents / 100).toFixed(2);
        // Vending-machine prices vary by location, so every source except the
        // free company Philips machine has an editable price.
        input.readOnly = (selected === 'philips');
        const caf = picker.querySelector('.mk-coffee-caf');
        if (caf) {
          const eq = (coffeeSourceMeta[cleanCoffeeSource(selected)] || {}).eq || 1;
          const cups = eq === 1 ? '1 tasīte' : String(Math.round(eq * 100) / 100).replace('.', ',') + ' tasītes';
          // EFSA: up to 400 mg a day is safe for adults. This person's duty day so far,
          // then this drink on top: green to 300 mg, amber to 400, red past it.
          const mg = coffeeMg(selected), before = coffeeMgToday(name), after = before + mg;
          const level = after > 400 ? 'is-over' : after > 300 ? 'is-high' : '';
          const pct = v => Math.min(100, Math.round(v / 400 * 100)) + '%';
          const tip = (before ? 'Šodien ' + before + ' + ' + mg + ' = ' + after : 'Šis dzēriens ' + mg) + ' mg kofeīna; droša dienas deva 400 mg';
          caf.innerHTML = '<span class="mk-caf-chip is-add" title="Šis dzēriens"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg><b>+' + mg + ' mg</b></span>'
            + '<span class="mk-caf-chip">' + buildCoffeeCup('filled') + escapeHtml(cups) + '</span>'
            + '<span class="mk-caf-day ' + level + '" style="--before:' + pct(before) + ';--after:' + pct(after) + '" aria-label="' + tip + '"><i></i>'
            + '<span><b>' + after + '</b> / 400 mg' + (after > 400 ? ' ⚠' : '')
            + '<span class="mk-caf-info" tabindex="0" role="button" aria-label="Par 400 mg">i<span class="mk-caf-tip" role="tooltip">'
            + '<b>400 mg</b> ir droša kofeīna dienas deva pieaugušajam (EFSA), vienā reizē līdz 200 mg.'
            + '<span class="mk-caf-key"><span><i class="is-before"></i>Jau izdzerts šodien</span><span><i class="is-add"></i>Tagad pievienosi</span></span></span></span></span></span>';
          drawCaffeineCurve(picker.querySelector('.mk-caf-curve'), name, mg, cleanCoffeeSource(selected));
        }
      }
      picker.querySelectorAll('.mk-coffee-source').forEach(btn => {
        btn.addEventListener('click', () => {
          selected = cleanCoffeeSource(btn.dataset.source);
          priceCents = defaultPriceFor(selected);
          sync();
          placePicker();
          window.MkCoffeeFx?.pick(btn, selected);
        });
      });
      picker.querySelectorAll('[data-size]').forEach(btn => {
        btn.addEventListener('click', () => {
          size = btn.dataset.size || 'L';
          priceCents = coffeeSourceMeta.narvesen.prices[size] || 220;
          sync();
          placePicker();
        });
      });
      const input = picker.querySelector('.mk-coffee-price');
      if (input) {
        input.addEventListener('input', () => {
          const n = Number(String(input.value || '0').replace(',', '.'));
          priceCents = Number.isFinite(n) ? Math.max(0, Math.round(n * 100)) : 0;
        });
      }
      const save = picker.querySelector('.mk-coffee-save');
      if (save) {
        save.addEventListener('click', () => {
          // A second click can arrive during the closing animation or mood prompt.
          if (save.disabled || !picker.isConnected || picker.classList.contains('is-closing')) return;
          save.disabled = true;
          // Remember this price as the new default for the source on this device
          // (skips the free Philips machine and per-size Narvesen).
          if (selected !== 'philips' && selected !== 'narvesen') saveCoffeePriceOverride(selected, priceCents);
          addCoffeeEntry(name, card, { source: selected, size: selected === 'narvesen' ? size : '', priceCents });
          const drink = selected, gold = window.MkCoffeeGold?.saved(name, drink);   // about one in fifteen is a golden can (js/page/coffee-gold.js): rolled now, shown with the rest
          const celebrate = () => {
            playCoffeeAddedEffect(card, drink, name);
            // on the person's own card the drink leaves its mark (js/page/coffee-fx.js)
            window.MkCoffeeFx?.pour?.(card, drink);
            gold?.then(cup => { if (cup) { window.MkCoffeeFx?.gold?.(card, cup); window.__minkaCoffeeAuraRefresh(); } });
          };
          if (moodAskDue()) { askMood(celebrate); return; }
          celebrate();
          closeCoffeePicker();
          anchor?.focus({ preventScroll: true });
        });
      }

      sync();
      placePicker();
      // An M3 menu: it opens out of the "+" it belongs to.
      // The "+" is zero-wide when its card is not hovered: then the card.
      picker._origin = anchor && anchor.getBoundingClientRect().width ? anchor : card;
      if (window.MinkaMotion) window.MinkaMotion.openSurface(picker, { key: 'coffee', origin: picker._origin });
      setTimeout(() => {
        if (!picker.isConnected) return;
        document.addEventListener('keydown', onCoffeePickerKey, true);
        picker.querySelector('.mk-coffee-source.is-on')?.focus({preventScroll:true});
      }, 0);
    }

    // The duty day's caffeine as a dot chart across the wide menu, under both columns:
    // every drink in its own colour (coffeeSourceMeta color), stacked oldest at the bottom: already
    // drunk dimmer, the drink being added on top in full. Drawn once per menu state: a still
    // picture, nothing runs afterwards.
    function drawCaffeineCurve(host, name, addMg, addSrc) {
      const start = coffeeDayStart();
      if (!host || !start) return;
      const end = start + 24 * 3600000, now = Date.now(), live = now >= start && now < end;
      const { drinks, unknown } = coffeeTimedDrinks(name);
      host.hidden = !live && !drinks.length;
      if (host.hidden) { host.replaceChildren(); return; }
      const adding = live ? { mg: addMg, at: now, src: addSrc } : null;
      const withNew = adding ? drinks.concat([adding]) : drinks;
      const stack = withNew.slice().sort((a, b) => a.at - b.at), tops = [];   // per column: where each drink's layer ends
      const W = 408, H = 84, STEP = 6, cols = W / STEP, rows = H / STEP;
      const tAt = c => start + (c + .5) / cols * (end - start);
      let peak = 0;
      const before = [], after = [];
      for (let c = 0; c < cols; c++) {
        before.push(caffeineAt(drinks, tAt(c))); after.push(caffeineAt(withNew, tAt(c))); peak = Math.max(peak, after[c]);
        let sum = 0;
        tops.push(stack.map(d => sum += caffeineAt([d], tAt(c))));
      }
      const yMax = Math.max(200, Math.ceil(peak * 1.15 / 50) * 50), perRow = yMax / rows;
      const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = W * dpr; cv.height = H * dpr;
      const g = cv.getContext('2d');
      g.scale(dpr, dpr);
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        const v = (r + .5) * perRow, x = c * STEP + STEP / 2, y = H - r * STEP - STEP / 2;
        const edge = v > before[c] - perRow;   // the ridge of what is already in the body is a little brighter
        if (v <= after[c]) {
          const i = tops[c].findIndex(top => v <= top + 1e-6), d = stack[i < 0 ? stack.length - 1 : i];
          g.globalAlpha = d === adding ? 1 : edge ? .85 : .5;
          g.fillStyle = (coffeeSourceMeta[d.src] || {}).color || '#ffb77c';
        } else { g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.07)'; }
        g.beginPath(); g.arc(x, y, v <= after[c] ? 2.1 : 1.1, 0, 6.2832); g.fill();
      }
      g.globalAlpha = 1;
      // The 50 mg line and "now", each with its word on the chart.
      const label = (str, x, y, align) => {
        g.font = '500 10px Inter, system-ui, sans-serif'; g.textAlign = align; g.textBaseline = 'alphabetic';
        g.lineWidth = 3; g.strokeStyle = '#2f231b'; g.strokeText(str, x, y);
        g.fillStyle = 'rgba(246,229,218,.85)'; g.fillText(str, x, y);
      };
      const y50 = Math.round(H - 50 / perRow * STEP);
      g.fillStyle = 'rgba(255,255,255,.3)';
      for (let x = 0; x < W; x += 6) g.fillRect(x, y50, 3, 1);
      label('50 mg', W - 1, y50 - 4, 'right');
      if (live) {
        const x = Math.round((now - start) / (end - start) * W);
        g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x, 12, 1, H - 12);
        label('Tagad', Math.max(16, Math.min(W - 16, x)), 9, 'center');
      }
      // Now, the end of the shift, and when it falls under 50 mg (a rough line for sleep).
      const hm = t => new Date(t).toLocaleTimeString('lv-LV', { hour: '2-digit', minute: '2-digit' });
      const nowMg = Math.round(caffeineAt(drinks, now)), endMg = Math.round(caffeineAt(withNew, end));
      let under = 0;
      if (caffeineAt(withNew, live ? now + 3600000 : end) >= 50) for (let t = (live ? now : start) + 3600000; t < end + 24 * 3600000; t += 600000) if (caffeineAt(withNew, t) < 50) { under = t; break; }
      // [label, value, what it means]; the last two count the drink being added.
      const facts = [];
      if (live) facts.push(['Šobrīd', '~' + nowMg + ' mg', 'Kofeīns organismā šobrīd, bez šī dzēriena']);
      facts.push(['Maiņas beigās', '~' + endMg + ' mg', live ? 'Kofeīns organismā plkst. 08:00, ar šo dzērienu' : 'Kofeīns organismā plkst. 08:00']);
      if (under) facts.push(['Zem 50 mg', hm(under), 'Ap šo laiku kofeīns nokrīt zem 50 mg (aptuvena robeža miegam)']);
      const note = unknown > 0 ? (unknown === 1 ? '1 dzērienam' : unknown + ' dzērieniem') + ' nav zināms laiks' : '';
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', 'Kofeīns organismā maiņas laikā. ' + facts.map(f => f[0] + ' ' + f[1]).join(', ') + (note ? '. ' + note : ''));
      cv.title = 'Katram dzērienam sava krāsa. Blāvākie punkti: jau izdzertais. Spilgtie: dzēriens, ko tagad pievienosi.';
      const el = (cls, html) => { const n = document.createElement('div'); n.className = cls; n.innerHTML = html; return n; };
      const axis = el('mk-caf-curve-axis', ['08:00', '14:00', '20:00', '02:00', '08:00'].map(h => '<span>' + h + '</span>').join(''));
      axis.setAttribute('aria-hidden', 'true');
      const chart = el('mk-caf-curve-chart', '');
      chart.append(cv, axis);
      host.replaceChildren(
        el('mk-caf-curve-title', 'Kofeīns organismā <small>aptuveni</small>'
          + (note ? '<small class="mk-caf-curve-note" title="Atzīmēti, pirms laiki tika glabāti, tāpēc līknē to nav">' + note + '</small>' : '')),
        chart,
        el('mk-caf-curve-facts', facts.map(f => '<span title="' + f[2] + '"><small>' + f[0] + '</small><b>' + f[1] + '</b></span>').join(''))
      );
    }

    // One silhouette shared by the picker, the count and the live card.
    // Palette changes keep a single SVG. No document-wide paint server IDs.
    function buildCoffeeCup(mode) {
      const filled = mode !== 'hint';
      return `<svg class="mk-coffee-cup${filled ? ' filled' : ' hint'}" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
        <path class="mk-brew-steam" d="M7.6 5.3C9.2 3.8 6.6 3.1 8 1.6M12.6 5.3C14.2 3.8 11.6 3.1 13 1.6" fill="none" stroke="var(--brew-hi,#ffdfb2)" stroke-linecap="round" stroke-width="1.9"/>
        <path class="mk-brew-bowl" fill-rule="evenodd" d="M3 7.5H18.6C25.8 7.5 24.7 18.5 16.3 18.5Q14.3 22 9.7 22C4.4 22 1.5 18 1.5 11V9Q1.5 7.5 3 7.5ZM18 10Q18 13.4 17.3 15.8C21.5 15.3 22.1 10 18.7 10Z" fill="var(--brew-body,#e4a866)"/>
        <path class="mk-brew-glaze" d="M3.3 9H14C13.8 14.9 10.1 18 6.6 18.7Q3.3 16.6 3.3 9Z" fill="var(--brew-hi,#ffdfb2)"/>
      </svg>`;
    }
    window.__minkaCupSvg = buildCoffeeCup;

    function buildCoffeeCups(count) {
      const total = Math.max(0, Number(count) || 0);
      const visible = Math.min(total, 6);
      if (!visible) return buildCoffeeCup('hint');
      return Array.from({ length: visible }, () => {
        return buildCoffeeCup('filled');
      }).join('');
    }

    function buildCoffeeRow(name) {
      const count = getCoffeeCount(name);
      const safeName = escapeHtml(name || '');
      /* Skaitlis parādās tikai tad, kad kafija ir atzīmēta; citādi pilulī
         paliek tikai krūze. Uzraksta “KAFIJA” nav. */
      return `
        <div class="mk-mid-coffee${count > 0 ? '' : ' is-empty'}" data-coffee-name="${safeName}">
          <div class="mk-coffee-step">
            <button class="mk-coffee-sub" type="button" aria-label="Atņemt kafiju" title="Atņemt kafiju">−</button>
            <button class="mk-coffee-mid" type="button" aria-label="Atvērt kafijas izvēlni">${buildCoffeeCup('filled')}<span class="mk-coffee-copy"><span class="mk-coffee-num">${count}</span></span></button>
            <button class="mk-coffee-add" type="button" aria-label="Pievienot kafiju" title="Pievienot kafiju">+</button>
          </div>
        </div>`;
    }

    // On RG the icon identifies the most recent drink of the current duty day.
    // The separate RAD view still tracks the active caffeine window.
    function coffeeDayLive() { const s = coffeeDayStart(), now = Date.now(); return !!s && now >= s && now < s + 24 * 3600000; }
    function coffeeAura(name) {
      if (!coffeeDayLive()) return null;
      const { drinks, unknown } = coffeeTimedDrinks(name);
      // A synced/legacy count may have no timestamps. Only infer a type
      // when the order or a single remaining source makes it unambiguous.
      if (!drinks.length) {
        if (!unknown || window.MINKA_APP === 'rad') return null;
        const sources = getCoffeeDetail(name).sources;
        const order = getCoffeeAddOrder(name);
        for (let i=order.length-1;i>=0;i--) if (sources[order[i]]>0) return order[i];
        const available = COFFEE_SOURCES.filter(k => sources[k]>0);
        // normalizeCoffeeDetail assigns unidentified cups to Philips for
        // accounting. Without order or times this isn't evidence of a brand.
        return available.length===1 && available[0]!=='philips' ? available[0] : null;
      }
      const last = drinks.reduce((a, b) => b.at > a.at ? b : a);
      if (window.MINKA_APP !== 'rad') return last.src;
      const mg = caffeineAt(drinks, Math.max(Date.now(), last.at + 45 * 60000));
      return mg >= 30 ? last.src : null;
    }
    function updateCoffeeAura(card, name) {
      if (!card || !window.MkCoffeeFx || !window.MkCoffeeFx.aura) return;
      window.MkCoffeeFx.aura(card, coffeeAura(name) || '', (window.MkCoffeeGold && window.MkCoffeeGold.today(name)) || '');   // '', 'gold' or 'diamond'
    }
    // The side cards say the same number in a small capsule with a cup: "142 mg", only where there is caffeine to speak of.
    window.__minkaSideCaf = () => {
      // The mug, score and capsule must describe one snapshot, including undo.
      const live = coffeeDayLive();
      let changed = false;
      document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card[data-sf]').forEach(card => {
        const mg = live && card.dataset.cf ? card.dataset.cf.split(',')[2] : '';
        if ((card.dataset.mg || '') === mg) return;
        if (mg) card.dataset.mg = mg; else delete card.dataset.mg;
        changed = true;
      });
      return changed;
    };
    window.__minkaCoffeeAuraRefresh = () => {
      document.querySelectorAll('#grafiks-list.grid-view .mk-mid-card[data-worker]').forEach(card => updateCoffeeAura(card, card.getAttribute('data-worker') || ''));
      refreshSideCaffeine();
    };
    window.__minkaCoffeeEq = coffeeEq;
    // drinks per kind on the shown duty day, while it is the running one (js/page/coffee-gold.js)
    window.__minkaCoffeeTodayDrinks = name => {
      if (!coffeeDayLive()) return null;
      const s = getCoffeeDetail(name).sources || {}, out = {};
      Object.keys(s).forEach(k => { if (coffeeSourceMeta[k] && s[k] > 0) out[k] = Math.round(s[k] / coffeeEq(k)); });
      return out;
    };

    function updateCoffeeRow(card, name) {
      updateCoffeeAura(card, name);
      const row = card && card.querySelector('.mk-mid-coffee');
      if (!row) return;
      const count = getCoffeeCount(name);
      const cups = row.querySelector('.mk-coffee-cups');
      const numEl = row.querySelector('.mk-coffee-num');
      if (cups && cups.dataset.count !== String(count)) {
        cups.dataset.count = String(count);
        cups.innerHTML = buildCoffeeCups(count);
      }
      if (numEl && numEl.textContent !== String(count)) numEl.textContent = String(count);
      /* Bez atzīmētas kafijas rāda tikai krūzi — ne skaitli, ne uzrakstu. */
      row.classList.toggle('is-empty', count <= 0);
    }

    window.__minkaCoffeeIcon = coffeeIcon;
    window.__minkaGetCoffeeCountForName = n => getCoffeeCount(n);
    window.__minkaCoffeeDayKey = getCoffeeDayKey;
    // The games know a player by the name typed there ("Rihards Gavriļenko"); the schedule's
    // spelling ("RIHARDS GAVRIĻENKO") keeps one server row per person, which the card's − can reduce.
    window.__minkaLogCoffee = (n, s) => {
      const key = getCoffeePersonKey(n);
      const card = [...document.querySelectorAll('[data-worker]')].find(el => getCoffeePersonKey(el.dataset.worker) === key);
      addCoffeeEntry(card ? card.dataset.worker : n, card || document.createElement('div'), { source: s || 'philips' });
    };
    // One localStorage parse for the whole visible shift. The feedback card
    // needs each person's count, and calling getCoffeeCount once per card would
    // re-parse the same store for every employee.
    window.__minkaGetCoffeeCountsForNames = function(names) {
      const day = getCoffeeDayKey();
      const store = getCoffeeStore();
      const dayStore = store && store[day] && typeof store[day] === 'object' ? store[day] : {};
      const seen = new Set();
      const out = {};
      (Array.isArray(names) ? names : []).forEach(name => {
        const n = String(name || '').trim();
        const key = getCoffeePersonKey(n);
        if (!key || seen.has(key)) return;
        seen.add(key);
        out[key] = Math.max(0, Number(dayStore[key]) || 0);
      });
      return out;
    };
    // Same one-pass snapshot, with the existing source keys used by
    // __minkaCoffeeIcon. This lets compact UI reuse the real Philips/Löfbergs/
    // Narvesen/energy-drink SVG instead of substituting a generic cup emoji.
    window.__minkaGetCoffeeDetailsForNames = function(names) {
      const day = getCoffeeDayKey();
      const countStore = getCoffeeStore();
      const detailStore = getCoffeeDetailStore();
      const dayCounts = countStore && countStore[day] && typeof countStore[day] === 'object' ? countStore[day] : {};
      const dayDetails = detailStore && detailStore[day] && typeof detailStore[day] === 'object' ? detailStore[day] : {};
      const seen = new Set();
      const out = {};
      (Array.isArray(names) ? names : []).forEach(name => {
        const n = String(name || '').trim();
        const key = getCoffeePersonKey(n);
        if (!key || seen.has(key)) return;
        seen.add(key);
        const count = Math.max(0, Number(dayCounts[key]) || 0);
        const detail = normalizeCoffeeDetail(dayDetails[key], count);
        out[key] = {
          count: count,
          sources: COFFEE_SOURCES.map(source => ({
            key: source,
            count: Math.round(Math.max(0, Number(detail.sources[source]) || 0) / coffeeEq(source))
          })).filter(item => item.count > 0)
        };
      });
      return out;
    };
    // All-time drinks per kind for one person (Monster ×N, Narvesen ×N …): every day
    // in the local log, each day read the same way as today's breakdown.
    window.__minkaGetCoffeeSourcesAllTime = function(name) {
      const key = getCoffeePersonKey(String(name || '').trim());
      const counts = getCoffeeStore(), details = getCoffeeDetailStore(), out = {};
      COFFEE_SOURCES.forEach(k => { out[k] = 0; });
      if (!key) return out;
      Object.keys(counts || {}).forEach(day => {
        const n = Math.max(0, Number(counts[day] && counts[day][key]) || 0);
        if (!n) return;
        const d = normalizeCoffeeDetail(details && details[day] && details[day][key], n);
        COFFEE_SOURCES.forEach(k => { out[k] += Math.max(0, Number(d.sources[k]) || 0); });
      });
      COFFEE_SOURCES.forEach(k => { out[k] = Math.round(out[k] / coffeeEq(k)); });
      return out;
    };
    window.__minkaGetCoffeeTotalForNames = function(names) {
      const seen = new Set();
      return (Array.isArray(names) ? names : []).reduce((sum, name) => {
        const n = String(name || '').trim();
        const key = getCoffeePersonKey(n);
        if (!key || seen.has(key)) return sum;
        seen.add(key);
        return sum + getCoffeeCount(n);
      }, 0);
    };
    // The active day's coffee source breakdown for a set of people (deduped) —
    // powers the buddy widget's per-day "which machines" icons.
    window.__minkaGetCoffeeSourcesForNames = function(names) {
      // Sources are stored in caffeine-equivalent units; divide by each source's
      // eq so the buddy breakdown shows the real number of drinks (1 Monster, not 2).
      const equiv = {}; COFFEE_SOURCES.forEach(s => equiv[s] = 0);
      const seen = new Set();
      (Array.isArray(names) ? names : []).forEach(name => {
        const n = String(name || '').trim();
        const key = getCoffeePersonKey(n);
        if (!key || seen.has(key)) return;
        seen.add(key);
        const s = (getCoffeeDetail(n) || {}).sources || {};
        COFFEE_SOURCES.forEach(k => { equiv[k] += Math.max(0, Number(s[k]) || 0); });
      });
      const out = {};
      COFFEE_SOURCES.forEach(k => { out[k] = Math.round(equiv[k] / coffeeEq(k)); });
      return out;
    };
    // Total caffeine (mg) for a set of people on the active day — count is in
    // equivalent cups, so mg = units × per-cup mg.
    window.__minkaGetCoffeeCaffeineForNames = function(names) {
      const units = Math.max(0, Number(window.__minkaGetCoffeeTotalForNames(names)) || 0);
      return Math.round(units * COFFEE_MG_PER_CUP);
    };
    window.__minkaGetCoffeeLeaderboard = function(limit) {
      // All-time Top 5: sum every day in the local store, then merge with the
      // server's authoritative all-time totals (max per person) so it reflects the
      // whole history across days/devices — not just today.
      const totals = {};
      const store = getCoffeeStore();
      Object.keys(store).forEach(day => {
        const dayObj = store[day];
        if (!dayObj || typeof dayObj !== 'object') return;
        Object.keys(dayObj).forEach(key => {
          totals[key] = (totals[key] || 0) + Math.max(0, Number(dayObj[key]) || 0);
        });
      });
      const api = window.__mkCoffeeTotalsApi;
      if (api) {
        Object.keys(api).forEach(key => {
          totals[key] = Math.max(totals[key] || 0, Math.max(0, Number(api[key]) || 0));
        });
      }
      const namesByKey = {};
      document.querySelectorAll('#grafiks-list.grid-view .mk-mid-card[data-worker]').forEach(card => {
        const n = String(card.getAttribute('data-worker') || '').trim();
        const k = getCoffeePersonKey(n);
        if (k && !namesByKey[k]) namesByKey[k] = n;
      });
      function prettyName(key) {
        return String(key || '').split(/\s+/)
          .map(p => p ? p.charAt(0).toLocaleUpperCase('lv-LV') + p.slice(1) : p)
          .join(' ');
      }
      return Object.keys(totals)
        .map(key => {
          const count = Math.max(0, Number(totals[key]) || 0);
          return { name: namesByKey[key] || prettyName(key), count };
        })
        .filter(x => x.count > 0)
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'lv'))
        .slice(0, Math.max(1, Number(limit) || 5));
    };

    function buildFatigueSegments(score) {
      const filled = Math.max(0, Math.min(10, Math.ceil((Number(score) || 0) / 10)));
      return Array.from({ length: 10 }, (_, i) => {
        const cls = i < filled ? (i === filled - 1 ? ' on on-s' : ' on') : '';
        return `<span class="mk-mid-fat-seg${cls}"></span>`;
      }).join('');
    }

    // Noguruma tendence pēdējā nedēļā pret iepriekšējo — tāda pati loģika kā
    // nakts sadalījuma kartītēm (nightsplit.js fatigueTrend), lai viena un tā
    // pati bultiņa nozīmētu vienu un to pašu abās vietās.
    function midFatigueTrend(workerName) {
      const flat = { icon: '→', cls: 'is-flat' };
      if (!window.__fatigue || typeof window.__fatigue.gatherWorkerHistory !== 'function') return flat;
      let hist;
      try { hist = window.__fatigue.gatherWorkerHistory(workerName); } catch (e) { return flat; }
      if (!hist || !hist.length) return flat;
      const now = new Date();
      let recent = 0, prev = 0;
      hist.forEach(e => {
        const d = e && e.date instanceof Date ? e.date : new Date(e && e.date);
        if (!(d instanceof Date) || isNaN(d)) return;
        const days = Math.floor((now - d) / 86400000);
        const weight = (Number(e.hours || 0) || 0) + ((e.isNight || e.type === 'NAKTS' || e.type === 'DIENNAKTS') ? 4 : 0);
        if (days >= 0 && days < 7) recent += weight;
        else if (days >= 7 && days < 14) prev += weight;
      });
      const delta = recent - prev;
      if (delta > 4) return { icon: '↗', cls: 'is-up' };
      if (delta < -4) return { icon: '↘', cls: 'is-down' };
      return flat;
    }

    /* Vidus kartītes apakšējā josla: nogurums · maiņas laiks · emoji.
       Aizstāj veco 10 segmentu noguruma līkni — tā aizņēma visu rindu un
       neteica neko par to, KAD cilvēks strādā. Trīs kolonnas ar dalītājiem,
       tāpat kā nakts sadalījuma kartītēm, lai valoda ir viena. */
    function buildMidMeta(w, fatigueScore, hasFatigueScore, fatigueColor, dutyHours, personEmoji, initials, contextLabel) {
      const trend = midFatigueTrend(w && w.name);
      const start = getDutyStartTime(w);
      const end = getDutyEndTime(w);
      /* Kompakts logs: “20:00–08:00” neietilpst joslas trešdaļā un lien pāri
         emoji ailei, tāpēc pilnas stundas rāda bez “:00” → “20–08”. */
      const shortTime = t => /^\d{1,2}:00$/.test(t) ? t.slice(0, t.indexOf(':')) : t;
      const timeLabel = (start && end) ? (shortTime(start) + '–' + shortTime(end)) : (dutyHours ? dutyHours + 'h' : '—');
      const midShown = shownFatigue(fatigueScore, hasFatigueScore ? 'x' : '', '');
      // the trend arrow in its own element: on a narrow plain card it is drawn smaller so "79% →" fits its cell
      const fatHtml = hasFatigueScore ? escapeHtml(midShown.num + '%') + (trend.icon ? '<i class="mk-mid-meta-arrow"> ' + escapeHtml(shownArrow(trend.icon)) + '</i>' : '') : '—';

      /* Vidū — tā paša cilvēka taimeris, kas agrāk tikšķēja sānu panelī.
         Elementam paliek klase .duty-timer, tāpēc to atjauno tas pats
         updateTimers() cikls — otrs pulkstenis nav vajadzīgs. Ja maiņa nav
         aktīva (cita diena vai jau beigusies), vietā stājas maiņas logs. */
      let timeCell = `<span class="mk-mid-meta-time">${escapeHtml(timeLabel)}</span>`;
      if (isToday && start && end) {
        const uiState = getWorkerUiState(w, activeDateStr, now);
        if (uiState && uiState.isActive && uiState.remainingMs > 0) {
          timeCell = `<span class="mk-mid-meta-time duty-timer mk-mid-timer"`
            + ` data-worker="${escapeHtml(String(w.name || ''))}"`
            + ` data-date="${escapeHtml(activeDateStr)}"`
            + ` data-start="${escapeHtml(start)}"`
            + ` data-end="${escapeHtml(end)}"`
            // The real end for the analog dial (card-faces.js): wall minutes are 1 h off on DST days.
            + ` data-end-ms="${uiState.endMs}"`
            + ` data-shift="${escapeHtml(String(uiState.shiftHours || w.shift || ''))}">`
            + `<span class="val">${escapeHtml(uiState.timerText)}</span></span>`;
        }
      }

      return `
            <div class="mk-mid-meta ${trend.cls}" style="--mk-mid-fat-color:${fatigueColor}">
              <span class="mk-mid-meta-fat">
                <span class="mk-mid-meta-label" title="${escapeHtml(contextLabel || 'Tagad')}">${midShown.what}</span>
                <span class="mk-mid-meta-value"${hasFatigueScore ? ` data-fat="${Math.round(fatigueScore)}"${trend.icon ? ` data-arrow="${trend.icon}"` : ''}` : ''}>${fatHtml}</span>
              </span>
              ${timeCell}
              <span class="mk-mid-meta-emoji${personEmoji ? '' : ' is-initials'}" data-mk-emoji-click="1" data-mk-emoji-home="${personEmoji ? escapeHtml(personEmoji) : escapeHtml(initials || '')}" title="Mainīt emoji"><span class="mk-mid-meta-emoji-fly">${personEmoji ? escapeHtml(personEmoji) : escapeHtml(initials || '')}</span></span>
            </div>`;
    }

    function buildCard(w, isRd) {
      const parts = String(w.name || "").trim().split(/\s+/).filter(Boolean);
      const initials = ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase();
      const firstName = capitalize(parts[0] || "");
      const surname = parts.slice(1).map(n => capitalize(n)).join(' ');
      const personEmoji = safeEmojiText(getPersonEmoji(w));
      const shiftEmoji = safeEmojiText(getShiftEmoji(w));
      const bgEmoji = personEmoji || shiftEmoji;
      const isDoneCard = isToday && w.startTime && w.endTime && isWorkerShiftDone(w, activeDateStr, now);

      // Get fatigue score
      let contextLabel;
      const bcFat = probe ? performance.now() : 0;
      let fatigueScore = 0, fatigueColor = 'rgba(0,255,136,0.7)', hasFatigueScore = false;
      try {
        if (window.__fatigue) {
          const f = window.__fatigue.calculateFatigue(w.name);
          contextLabel = f?.contextLabel;
          if (f && Number.isFinite(f.score)) {
            hasFatigueScore = true;
            fatigueScore = Math.max(0, f.score);
            if (fatigueScore > 70) fatigueColor = '#ff3b30';
            else if (fatigueScore > 45) fatigueColor = '#ff9500';
            else if (fatigueScore > 20) fatigueColor = '#ffd60a';
            else fatigueColor = '#30d158';
          }
        }
      } catch(e) {}
      if (probe) probe.fatigueMs = +((probe.fatigueMs || 0) + (performance.now() - bcFat)).toFixed(2);

      if (isGridView) {
        const card = document.createElement('div');
        card.className = 'card' + (isDoneCard ? ' duty-done' : '') + (isRd ? ' card-rd' : '');
        card.setAttribute('data-worker', w.name);
        card.setAttribute('data-shift', w.shift);
        if (w.type) card.setAttribute('data-type', w.type);
        // RG Engine keeps a card that stays on the next day and only updates it: every handler reads
        // the card it is on, as it is now, never the build it came from.
        card.onclick = (e) => { e.stopPropagation(); const c = e.currentTarget; window.showWorkerSchedule(c.dataset.worker || w.name, c.dataset.shift || w.shift); };
        const roleClass = isRd ? ' mk-mid-card-rd' : ' mk-mid-card-rg';
        // the same level __refreshFatigueBars writes, so the card is built in its final look (no second pass)
        const fatKey = hasFatigueScore && window.__fatigue && window.__fatigue.getPresentation ? window.__fatigue.getPresentation(fatigueScore).key : '';
        const fatigueLevel = !hasFatigueScore ? 'none' : fatKey ? (fatKey === 'crit' || fatKey === 'high' ? 'hi' : fatKey === 'mid' ? 'mid' : 'low') : fatigueScore > 70 ? 'hi' : fatigueScore > 20 ? 'mid' : 'low';
        const bcHours = probe ? performance.now() : 0;
        const monthHours = Math.max(0, Math.min(1000, Number(getMonthHoursForWorker(w.name, isRd)) || 0));
        if (probe) probe.monthHoursMs = +((probe.monthHoursMs || 0) + (performance.now() - bcHours)).toFixed(2);
        const dutyHours = Math.max(0, Math.min(48, Number(getDutyShiftHours(w)) || 0));
        card.setAttribute('data-duty-period', getDutyPeriod(w));
        card.setAttribute('data-duty-hours', String(dutyHours || String(w.shift || '').replace(/[^0-9]/g, '') || ''));
        const safeInitials = escapeHtml(initials);
        const safeFirstName = escapeHtml(firstName);
        const safeSurname = escapeHtml(surname);
        const nameSizeClass = firstName.length > 9 ? ' mk-name-long' : '';
        card.className += ` mk-mid-card${roleClass} mk-mid-fat-${fatigueLevel}`;
        card.innerHTML = `
          <div class="mk-mid-top">
            <div class="mk-mid-left">
              <div class="mk-mid-initials">${safeInitials}</div>
              <div class="mk-mid-status-icons">
                ${personEmoji ? `<span class="mk-mid-person-emoji" data-mk-emoji-click="1">${escapeHtml(personEmoji)}</span>` : ''}
              </div>
            </div>
            <div class="mk-mid-month">
              <div class="mk-mid-month-num">${monthHours || dutyHours}h</div>
              ${shiftEmoji ? `<div class="mk-mid-shift-icons"><span class="mk-mid-shift-emoji">${escapeHtml(shiftEmoji)}</span></div>` : ''}
            </div>
          </div>
          <div class="mk-mid-center">
            ${bgEmoji ? `<div class="mk-mid-bg-emoji">${escapeHtml(bgEmoji)}</div>` : ''}
            <div class="card-shift mk-mid-hours">${dutyHours || escapeHtml(w.shift)}</div>
            <div class="card-name-wrap mk-mid-name-wrap${nameSizeClass}" style="--mk-name-chars:${Math.max(3, firstName.length)}">
              <span class="name-main">${safeFirstName}</span>
              <span class="name-sub">${safeSurname}</span>
            </div>
            ${buildCoffeeRow(w.name)}
          </div>
          <div class="mk-mid-bottom">
            ${buildMidMeta(w, fatigueScore, hasFatigueScore, fatigueColor, dutyHours, personEmoji, initials, contextLabel)}
          </div>`;

        const _wSkin = (typeof window.mkGetWorkerSkin === 'function') ? window.mkGetWorkerSkin(w.name) : null;
        if (typeof window.mkApplySkinToEl === 'function') window.mkApplySkinToEl(card, _wSkin);

        const cardOf = (e) => e.currentTarget.closest('.card[data-worker]') || card;
        const coffeeIcon = card.querySelector('.mk-coffee-mid');
        if (coffeeIcon && window.MINKA_APP !== 'rad') {
          coffeeIcon.onclick=e=>{
            e.preventDefault(); e.stopPropagation();
            coffeeDock.open(e.currentTarget,e.detail===0?'keyboard':'tap');
          };
        } else if(coffeeIcon)coffeeIcon.onclick=(e)=>{
          e.preventDefault();e.stopPropagation();
          const host=cardOf(e), icon=e.currentTarget;
          if(host.dataset.coffeeMode==='icon'){
            // Desktop uses the whole card's hover area; taps/keyboard can toggle.
            if(window.matchMedia('(hover: hover)').matches && e.detail>0 && e.pointerType!=='touch'){
              showCoffeePicker(host.dataset.worker||w.name,host,icon);
              return;
            }
            const expanded=host.dataset.coffeeExpanded!=='true';
            host.dataset.coffeeExpanded=String(expanded);
            icon.setAttribute('aria-expanded',String(expanded));
            icon.setAttribute('aria-label',expanded?'Sakļaut kafijas pogas':'Atvērt kafijas pogas');
          }else showCoffeePicker(host.dataset.worker||w.name,host,icon);
        };
        if(window.MINKA_APP==='rad'){
          card.addEventListener('pointerenter',(e)=>{const c=e.currentTarget,icon=c.querySelector('.mk-coffee-mid');if(icon&&c.dataset.coffeeMode==='icon'&&window.matchMedia('(hover: hover)').matches){
            icon.setAttribute('aria-expanded','true');
            icon.setAttribute('aria-label','Atvērt kafijas izvēlni');
          }});
          card.addEventListener('pointerleave',(e)=>{const c=e.currentTarget,icon=c.querySelector('.mk-coffee-mid');if(icon&&c.dataset.coffeeMode==='icon'){
            const expanded=c.dataset.coffeeExpanded==='true';
            icon.setAttribute('aria-expanded',String(expanded));
            icon.setAttribute('aria-label',expanded?'Sakļaut kafijas pogas':'Atvērt kafijas pogas');
          }});
        }
        const coffeeBtn = card.querySelector('.mk-coffee-add');
        if (coffeeBtn) {
          coffeeBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            const host = cardOf(e);
            showCoffeePicker(host.dataset.worker || w.name, host, host.classList.contains('rg-main') && host.dataset.coffeeMode !== 'open' ? host.querySelector('.mk-coffee-mid') : e.currentTarget);
          };
        }
        const coffeeSub = card.querySelector('.mk-coffee-sub');
        if (coffeeSub) {
          coffeeSub.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            const host = cardOf(e), name = host.dataset.worker || w.name;
            if (getCoffeeCount(name) <= 0) return;
            const removedSrc = removeCoffeeDetail(name);
            const remEq = removedSrc ? coffeeEq(removedSrc) : 1;
            setCoffeeCount(name, Math.max(0, getCoffeeCount(name) - remEq));
            updateCoffeeRow(host, name);
            notifyCoffeeChanged();
            postCoffeeDelta(name, -remEq, host, removedSrc ? { source: removedSrc } : null);
          };
        }
        // − and + are small (14–16 px): a mouse click that just misses one, or lands on a label
        // some faces draw over it, presses that button instead of opening the card. Desktop
        // only: on the phone the pill sits in the card's middle, where a tap must open the card.
        card.addEventListener('click', (e) => {
          const c = e.currentTarget;
          if (c.classList.contains('wf-editing') || document.documentElement.classList.contains('mk-mobile-shell') || !window.matchMedia('(pointer: fine)').matches) return;
          if (e.target.closest('button, a, input, select, textarea, label')) return;
          let near = null, best = 11;
          for (const b of [c.querySelector('.mk-coffee-sub'), c.querySelector('.mk-coffee-add')]) {
            const r = b && b.getBoundingClientRect();
            if (!r || !r.width) continue;
            const d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom));
            if (d < best) { best = d; near = b; }
          }
          if (near) { e.preventDefault(); e.stopPropagation(); near.click(); }
        }, true);
        return card;
      } else {
        const row = document.createElement('div');
        row.className = 'list-row' + (isRd ? ' list-row-rd' : '');
        row.setAttribute('data-worker', w.name);
        row.setAttribute('data-shift', w.shift);
        row.onclick = (e) => { e.stopPropagation(); const c = e.currentTarget; window.showWorkerSchedule(c.dataset.worker || w.name, c.dataset.shift || w.shift); };
        row.innerHTML = `<b style="font-size:16px;">${isRd?'<span style="color:#ff6b6b;font-size:10px;margin-right:4px;">RD</span>':''}${escapeHtml(firstName)} ${escapeHtml(surname)}</b><span style="font-weight:900;color:${isRd?'#ff6b6b':'var(--accent)'};font-size:18px;">${escapeHtml(w.shift)}</span>`;
        return row;
      }
    }

    // Refresh fatigue bars after render: only while the model is not there yet (otherwise the cards are built with its numbers)
    if (!g_preparing && !window.__fatigue) setTimeout(function() {
      if (window.__refreshFatigueBars) window.__refreshFatigueBars();
    }, 200);

    // Add divider if both groups present
    function addDivider(label, color) {
      const d = document.createElement('div');
      d.className = 'cards-divider';
      d.style.cssText = `grid-column:1/-1;display:flex;align-items:center;gap:8px;padding:4px 0 2px;font-size:9px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:${color};opacity:.7;`;
      d.innerHTML = `<span style="width:20px;height:1px;background:currentColor;opacity:.4;display:block;flex-shrink:0;"></span>${label}<span style="flex:1;height:1px;background:currentColor;opacity:.15;display:block;"></span>`;
      frag.appendChild(d);
    }

    // The skin editor can open for a worker who is not on the selected day (e.g.
    // from search). Build that worker's card from their nearest shift so the
    // preview shows the real card, not just the background. The editor clones it.
    window.__minkaBuildPreviewCard = function(name) {
      const key = String(name || '').trim().toUpperCase();
      const toTime = d => { const p = String(d || '').split('.').map(Number); return new Date(p[2], p[1] - 1, p[0]).getTime(); };
      const ref = toTime(activeDateStr);
      const findIn = src => {
        const dates = [];
        Object.values(src || {}).forEach(days => (Array.isArray(days) ? days : []).forEach(day => { if (day && day.date) dates.push(day.date); }));
        dates.sort((a, b) => Math.abs(toTime(a) - ref) - Math.abs(toTime(b) - ref));
        for (const date of dates) {
          const w = getWorkersForDateWithDate(src, date).find(x => String(x && x.name || '').trim().toUpperCase() === key);
          if (w) return w;
        }
        return null;
      };
      const rd = findIn(storeRad);
      const w = rd || findIn(store);
      return w ? buildCard(w, !!rd) : null;
    };

    const pt1 = probe ? performance.now() : 0;
    // Radiologists FIRST (above)
    if (hasRd) {
      if (isGridView) {
        const sec = document.createElement('div');
        sec.className = 'cards-section';
        sec.setAttribute('data-rg-key', 'rd');
        const lbl = document.createElement('div');
        lbl.className = 'cards-section-label cards-section-label-rd';
        lbl.style.cssText = '';
        lbl.innerHTML = `<span class="cards-role-mark" aria-hidden="true"><img src="data/radiologi.svg" alt="" width="16" height="16"></span>`
          + `<span class="cards-role-name">Radiologi</span>`
          + `<span class="cards-role-rule" aria-hidden="true"></span>`;
        sec.appendChild(lbl);
        const grid = document.createElement('div');
        grid.className = 'cards-subgrid';
        visibleRdWorkers
          .forEach(w => { const c = buildCard(w, true); grid.appendChild(w.dept ? markDeptCard(c) : c); });
        sec.appendChild(grid);
        frag.appendChild(sec);
      } else {
        visibleRdWorkers
          .forEach(w => { frag.appendChild(buildCard(w, true)); });
      }
    }

    // Radiographers below
    if (hasRg) {
      if (isGridView) {
        const sec = document.createElement('div');
        sec.className = 'cards-section';
        sec.setAttribute('data-rg-key', 'rg');
        const lbl = document.createElement('div');
        lbl.className = 'cards-section-label cards-section-label-rg';
        lbl.style.cssText = '';
        lbl.innerHTML = `<span class="cards-role-mark" aria-hidden="true"><img src="${LEFT_ROLE.icon}" alt="" width="16" height="16"></span>`
          + `<span class="cards-role-name">${LEFT_ROLE.title}</span>`
          + `<span class="cards-role-rule" aria-hidden="true"></span>`;
        sec.appendChild(lbl);
        const grid = document.createElement('div');
        grid.className = 'cards-subgrid';
        visibleRgWorkers
          .forEach(w => { grid.appendChild(buildCard(w, false)); });
        sec.appendChild(grid);
        frag.appendChild(sec);
      } else {
        visibleRgWorkers
          .forEach(w => { frag.appendChild(buildCard(w, false)); });
      }
    }

    // The mood card, auto-sized columns and cross-section pull-up used to run
    // from MutationObserver/requestAnimationFrame/setTimeout in three separate
    // paints. On a day switch that briefly pushed the radiographer cards down
    // before snapping them back. When the integration hook is available,
    // finalize the complete roster atomically inside this render.
    if (g_preparing) return takeDay();     // a day prepared ahead: built, not shown
    const pt2 = probe ? performance.now() : 0;
    const patched = putDay();
    try {
      if (typeof window.__minkaFinalizeRosterCards === 'function') {
        window.__minkaFinalizeRosterCards(rosterWidth);
      } else if (typeof window.__minkaAutoSizeCardsNow === 'function') {
        window.__minkaAutoSizeCardsNow(rosterWidth);
      }
    } catch (_layoutError) {}
    const pt3 = probe ? performance.now() : 0;

    syncCoffeeDay();
    pollVisibleCoffee = pollCoffeeDay;
    if (probe) {
      probe.cardsMs = +(pt2 - pt1).toFixed(2);
      probe.finalizeMs = +(pt3 - pt2).toFixed(2);
      probe.coffeeMs = +(performance.now() - pt3).toFixed(2);
      (window.__minkaListProbeLog ||= []).push(Object.assign({}, probe));
    }
    RGEngine.notify(container, patched);
    g_maybePreviewRollover();
  }

  function g_adjustDutyNameFontSize() {
    if (G_HAS_NATIVE_TEXT_FIT) return;
    const containers = [document.getElementById('radiographers-duty'), document.getElementById('radiologists-duty')];
    containers.forEach(container => {
      if (!container) return;
      const dutyBlocks = container.querySelectorAll('.duty-block');
      dutyBlocks.forEach(block => {
        if (block.classList.contains('mk-side-card')) return;
        const nameSpan = block.querySelector('.duty-name');
        if (!nameSpan) return;
        const parentWidth = block.clientWidth;
        nameSpan.style.fontSize = '24px';
        const w = nameSpan.scrollWidth;
        if (w > parentWidth) {
          // Proportional fit in one step instead of a -1px reflow loop
          // (the old loop forced up to ~12 layout passes per name on weak PCs).
          let fontSize = Math.max(12, Math.floor(24 * parentWidth / w));
          nameSpan.style.fontSize = fontSize + 'px';
          // Single verification nudge for rounding
          if (nameSpan.scrollWidth > parentWidth && fontSize > 12) {
            nameSpan.style.fontSize = (fontSize - 1) + 'px';
          }
        }
      });
    });
  }


  // Expose script-level selected day roster for parent-side assistant (same source as calendar/fatigue)
  function __minkaGetSelectedDayState() {
    const dateStr = activeDateStr || window.__activeDateStr || '';
    const isToday = !!(dateStr && g_todayStr && dateStr === g_todayStr);
    const now = g_now();

    function normalizeWorkers(list) {
      return (Array.isArray(list) ? list : []).map(w => {
        let done = false, active = false, remainingMs = 0;
        try {
          if (isToday && w && w.startTime && w.endTime) {
            const day = w.date || dateStr;
            const start = createDateFromDateTime(day, getDutyStartTime(w));
            const end = getShiftEnd(w, day, start);
            done = !!end && now >= end;
            active = !!end && now >= start && now < end;
            if (active) remainingMs = end - now;
          }
        } catch(e) {}
        return {
          name: String((w && w.name) || '').trim(),
          shift: String((w && w.shift) || '').trim(),
          type: String((w && w.type) || '').trim(),
          date: String((w && (w.date || dateStr)) || dateStr || '').trim(),
          startTime: String((w && w.startTime) || '').trim(),
          endTime: String((w && w.endTime) || '').trim(),
          done, active, remainingMs
        };
      }).filter(w => w.name && isValidShift(w.shift));
    }

    const rg = normalizeWorkers(getWorkersForDateWithDate(store, dateStr));
    const rd = normalizeWorkers(getWorkersForDateWithDate(storeRad, dateStr));

    function nextNamesFor(storeObj) {
      if (!isToday || !dateStr) return [];
      try {
        const [dd, mm, yy] = String(dateStr).split('.').map(Number);
        const base = new Date(yy, (mm||1) - 1, dd||1);
        base.setDate(base.getDate() + 1);
        const tomorrowStr = g_formatDate(base);
        const dNext = g_findDay(storeObj, tomorrowStr)?.day;
        if (!dNext || !Array.isArray(dNext.workers)) return [];
        const seen = new Set();
        return dNext.workers
          .filter(w => isValidShift(w.shift))
          .map(w => String((w && w.name) || '').trim())
          .filter(Boolean)
          .map(n => {
            const first = String(n).split(/\s+/)[0] || '';
            return first ? first.toUpperCase() : '';
          })
          .filter(Boolean)
          .filter(n => {
            if (seen.has(n)) return false;
            seen.add(n);
            return true;
          });
      } catch(e) { return []; }
    }

    return {
      activeDateStr: dateStr,
      todayStr: g_todayStr || '',
      isToday,
      month: activeMonth || '',
      rg,
      rd,
      nextRg: nextNamesFor(store),
      nextRd: nextNamesFor(storeRad)
    };
  }


  window.__minkaCalendarState = window.__minkaCalendarState || {};
  window.__minkaCalendarState.getSelectedDayState = __minkaGetSelectedDayState;
  window.__minkaGetSelectedDayState = __minkaGetSelectedDayState;
  // Everyone on the loaded schedule months, for the sign-in list (js/media-profile.js).
  window.__minkaGetAllWorkers = function () {
    const names = (months) => {
      const seen = new Map();
      for (const days of Object.values(months || {})) {
        for (const day of Array.isArray(days) ? days : []) {
          for (const w of (day && day.workers) || []) if (w && w.name) seen.set(workerIdentity(w.name), String(w.name));
        }
      }
      return [...seen.values()];
    };
    return { rg: names(store), rd: names(storeRad) };
  };
  window.__minkaParseShiftHours = parseShiftHours;

  function __minkaPostAssistantState() {
    try {
      const state = __minkaGetSelectedDayState();
      let fatigue = [];
      let rgHeartColors = [];
      try {
        const calc = window.__fatigue && window.__fatigue.calculateFatigue;
        if (typeof calc === 'function' && state) {
          const seen = new Set();
          const names = [];
          [ ...(state.rg || []), ...(state.rd || []) ].forEach(w => {
            const n = String((w && w.name) || '').trim();
            if (!n) return;
            const k = n.toLowerCase();
            if (seen.has(k)) return;
            seen.add(k);
            names.push(n);
          });
          fatigue = names.map(fullName => {
            try {
              const f = calc(fullName);
              if (!f || !Number.isFinite(f.score)) return null;
              return { fullName: String(f.workerName || fullName).trim(), score: Math.round(f.score) };
            } catch(e) { return null; }
          }).filter(Boolean).sort((a,b) => (b.score||0) - (a.score||0));
          rgHeartColors = (Array.isArray(state.rg) ? state.rg : []).filter(w => !w || !w.done).map(w => {
            const fullName = String((w && w.name) || '').trim();
            if (!fullName) return null;
            try {
              const f = calc(fullName);
              const score = f && Number.isFinite(f.score) ? Math.round(f.score) : 0;
              let color = '#35d07f';
              if (score > 70) color = '#ff6b5f';
              else if (score > 45) color = '#e59b42';
              else if (score > 20) color = '#d8c64a';
              return { fullName, score, color };
            } catch(e) {
              return { fullName, score: 0, color: '#35d07f' };
            }
          }).filter(Boolean);
        }
      } catch(e) {}
      try {
        if ((!rgHeartColors || !rgHeartColors.length) && state) {
          const calc = window.__fatigue && window.__fatigue.calculateFatigue;
          rgHeartColors = (Array.isArray(state.rg) ? state.rg : []).filter(w => !w || !w.done).map(w => {
            const fullName = String((w && w.name) || '').trim();
            if (!fullName) return null;
            let score = 0;
            try {
              if (typeof calc === 'function') {
                const f = calc(fullName);
                if (f && Number.isFinite(f.score)) score = Math.round(f.score);
              }
            } catch(e) {}
            let color = '#35d07f';
            if (score > 70) color = '#ff6b5f';
            else if (score > 45) color = '#e59b42';
            else if (score > 20) color = '#d8c64a';
            return { fullName, score, color };
          }).filter(Boolean);
        }
      } catch(e) {}

      const payload = {
        activeDateStr: String((state && state.activeDateStr) || window.__activeDateStr || '').trim(),
        todayStr: String((state && state.todayStr) || '').trim(),
        isToday: !!(state && state.isToday),
        rg: Array.isArray(state && state.rg) ? state.rg : [],
        rd: Array.isArray(state && state.rd) ? state.rd : [],
        nextRg: Array.isArray(state && state.nextRg) ? state.nextRg : [],
        nextRd: Array.isArray(state && state.nextRd) ? state.nextRd : [],
        fatigue: Array.isArray(fatigue) ? fatigue : [],
        rgHeartColors: Array.isArray(rgHeartColors) ? rgHeartColors : [],
        coffeeTotal: 0,
        coffeeReady: false,
        coffeeSources: { philips: 0, lofbergs: 0, narvesen: 0 },
        coffeeLeaderboard: [],
        shiftFatigue: 0
      };

      try {
        // Keep the selected day's coffee total after a finished shift card disappears.
        const scheduledCoffeeNames = [];
        const seenCoffee = new Set();
        [ ...(payload.rg || []), ...(payload.rd || []) ].forEach(w => {
          if (!w) return;
          const n = String(w.name || '').trim();
          const k = n.toLowerCase();
          if (!n || seenCoffee.has(k)) return;
          seenCoffee.add(k);
          scheduledCoffeeNames.push(n);
        });
        if (typeof window.__minkaGetCoffeeTotalForNames === 'function') {
          payload.coffeeTotal = Math.max(0, Number(window.__minkaGetCoffeeTotalForNames(scheduledCoffeeNames)) || 0);
        }
        payload.coffeeReady = !!(window.__minkaCoffeeSync && window.__minkaCoffeeSync.loadedDays && window.__minkaCoffeeSync.loadedDays[payload.activeDateStr]);
        if (typeof window.__minkaGetCoffeeSourcesForNames === 'function') {
          payload.coffeeSources = window.__minkaGetCoffeeSourcesForNames(scheduledCoffeeNames) || payload.coffeeSources;
        }
        if (typeof window.__minkaGetCoffeeLeaderboard === 'function') {
          payload.coffeeLeaderboard = window.__minkaGetCoffeeLeaderboard(5) || [];
        }
        const fatigueByName = {};
        (payload.fatigue || []).forEach(f => {
          const k = String((f && f.fullName) || '').trim().toLowerCase();
          if (k) fatigueByName[k] = Math.max(0, Math.min(100, Number(f.score) || 0));
        });
        const activeRgNames = [];
        const seenRg = new Set();
        (payload.rg || []).forEach(w => {
          if (!w || w.done) return;
          const n = String(w.name || '').trim();
          const k = n.toLowerCase();
          if (!n || seenRg.has(k)) return;
          seenRg.add(k);
          activeRgNames.push(n);
        });
        const scores = activeRgNames.map(n => fatigueByName[n.toLowerCase()]).filter(v => Number.isFinite(v));
        if (scores.length) {
          payload.shiftFatigue = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
        }
      } catch(e) {}

      // Dedupe repeated bridge posts (fatigue/card observers can fire multiple times for same state)
      try {
        const digest = JSON.stringify({
          d: payload.activeDateStr,
          t: payload.isToday ? 1 : 0,
          rg: (payload.rg || []).map(w => [w && w.name, w && w.shift, !!(w && w.done), !!(w && w.active)]),
          rd: (payload.rd || []).map(w => [w && w.name, w && w.shift, !!(w && w.done), !!(w && w.active)]),
          nrg: payload.nextRg || [],
          nrd: payload.nextRd || [],
          f: (payload.fatigue || []).map(x => [x && x.fullName, x && x.score]),
          hc: (payload.rgHeartColors || []).map(x => [x && x.fullName, x && x.score, x && x.color]),
          cf: payload.coffeeTotal,
          cr: payload.coffeeReady ? 1 : 0,
          cl: (payload.coffeeLeaderboard || []).map(x => [x && x.name, x && x.count]),
          sf: payload.shiftFatigue
        });
        if (digest && digest === window.__minkaLastAssistantBridgeDigest) return;
        window.__minkaLastAssistantBridgeDigest = digest;
      } catch(e) {}

      window.parent && window.parent.postMessage({
        type: 'minka-calendar-selected-day-state',
        payload
      }, window.location.origin);
    } catch(e) {}
  }
  window.__minkaPostAssistantState = __minkaPostAssistantState;

  if (__gHasAuth()) g_init(0);
  document.addEventListener('minka:auth-ok', function(){ g_init(0); });
  document.addEventListener('minka:auth-required', function(){ clearTimeout(__gInitRetryTimer); });
  // While nothing is rendered yet, jump on connectivity/visibility signals
  // instead of waiting for the 20s background retry.
  window.addEventListener('online', function(){ if (!window.__minkaLiveStarted) g_init(0); });
  document.addEventListener('visibilitychange', function(){ if (!document.hidden && !window.__minkaLiveStarted) g_init(0); });
  try { setTimeout(() => { try { window.__minkaPostAssistantState && window.__minkaPostAssistantState(); } catch(e) {} }, 80); } catch(e) {}
  try { setTimeout(() => { try { window.__minkaPostAssistantState && window.__minkaPostAssistantState(); } catch(e) {} }, 650); } catch(e) {}
  g_installMobileDaySwipe();

  window.g_init = g_init;
  window.g_scrollCal = g_scrollCal;
  window.g_toggleView = g_toggleView;
  window.g_changeMonth = g_changeMonth;
  window.g_sizeMonthPicker = g_sizeMonthPicker;
  // Google/system font metrics can change after the schedule has rendered.
  // Re-measure once the final font is available so Windows never keeps the
  // narrower fallback-font width calculated during startup.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function(){ requestAnimationFrame(g_sizeMonthPicker); }).catch(function(){});
    if (document.fonts.addEventListener) {
      document.fonts.addEventListener('loadingdone', function(){ requestAnimationFrame(g_sizeMonthPicker); });
    }
  }
  window.g_updatePanelsForDate = g_updatePanelsForDate;
  window.g_selectDay = g_selectDay;
  window.g_selectDayHeld = g_selectDayHeld;
  window.g_stepDay = g_stepDay;
  // Pāriet uz jebkuru datumu ar grafiku (arī citā mēnesī); false = tāda nav.
  window.g_goToDate = g_selectDateWithMonthSync;

})();

/* =============================
 * MINKA WINDOWING: GRAFIKS APP
 * - Drag by grabbing top bar (#grafiksDragZone)
 * - Resize via custom handles (bottom/right)
 * - Persists position/size in localStorage
 * ============================= */

(function initGrafiksWindowing(){
  const win = document.getElementById('grafiks-app');
  const dragZone = document.getElementById('grafiksDragZone');
  const rzTop = document.getElementById('grafiksResizeTop');
  const rzLeft = document.getElementById('grafiksResizeLeft');
  const rzRight = document.getElementById('grafiksResizeRight');
  const rzBottom = document.getElementById('grafiksResizeBottom');
  const rzTL = document.getElementById('grafiksResizeTL');
  const rzTR = document.getElementById('grafiksResizeTR');
  const rzBL = document.getElementById('grafiksResizeBL');
  const rzBR = document.getElementById('grafiksResizeBR');

  if(!win || !dragZone) return;

  const KEY = 'minka:grafiksWindow:v1';
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  // Restore saved state
  try {
    const raw = localStorage.getItem(KEY);
    if(raw){
      const s = JSON.parse(raw);
      if(Number.isFinite(s.left) && Number.isFinite(s.top)){
        win.style.left = s.left + 'px';
        win.style.top = s.top + 'px';
        win.style.transform = 'none';
        win.style.right = 'auto';
        win.style.bottom = 'auto';
      }
      if(Number.isFinite(s.width)) win.style.width = s.width + 'px';
      if(Number.isFinite(s.height)) win.style.height = s.height + 'px';
    }
  } catch(e) {}

  const saveState = () => {
    try {
      const r = win.getBoundingClientRect();
      localStorage.setItem(KEY, JSON.stringify({
        left: Math.round(r.left),
        top: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height)
      }));
    } catch(e) {}
  };

  // Drag
  let drag = null;
  const startDrag = (e) => {
    if(e.button !== undefined && e.button !== 0) return;

    // Safety: if the handle ever contains interactive controls, don't hijack clicks.
    const t = e.target;
    if (t && (t.closest('button') || t.closest('a') || t.closest('input') || t.closest('select') || t.closest('textarea'))) {
      return;
    }

    const r = win.getBoundingClientRect();
    // Convert from centered translateX layout to absolute pixels on first interaction
    if(getComputedStyle(win).transform !== 'none'){
      win.style.left = r.left + 'px';
      win.style.top = r.top + 'px';
      win.style.transform = 'none';
    }

    drag = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startLeft: r.left,
      startTop: r.top
    };
    dragZone.setPointerCapture(e.pointerId);
    win.classList.add('is-dragging');
  };

  const moveDrag = (e) => {
    if(!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    // "Unlimited" feel: allow dragging partly off-screen.
    // Keep a small margin visible so you can always grab it back.
    const box = win.getBoundingClientRect();
    const minLeft = -box.width + 80;
    const minTop  = -20;
    const maxLeft = window.innerWidth - 80;
    const maxTop  = window.innerHeight - 40;

    const nextLeft = clamp(drag.startLeft + dx, minLeft, maxLeft);
    const nextTop  = clamp(drag.startTop + dy, minTop, maxTop);

    win.style.left = Math.round(nextLeft) + 'px';
    win.style.top  = Math.round(nextTop) + 'px';
    win.style.right = 'auto';
    win.style.bottom = 'auto';
  };

  const endDrag = (e) => {
    if(!drag || e.pointerId !== drag.id) return;
    // stop dragging
    drag = null;
    win.classList.remove('is-dragging');
    // persist
    saveState();
  };

  // Bind drag handlers (without this it feels "glued")
  dragZone.addEventListener('pointerdown', startDrag);
  dragZone.addEventListener('pointermove', moveDrag);
  dragZone.addEventListener('pointerup', endDrag);
  dragZone.addEventListener('pointercancel', endDrag);

  // ------------------------------------------------------------
  // Resize (all edges + corners, "unlimited" sizing)
  // ------------------------------------------------------------
  let resize = null;

  const getAbsBox = () => {
    const r = win.getBoundingClientRect();
    if(getComputedStyle(win).transform !== 'none'){
      win.style.left = r.left + 'px';
      win.style.top = r.top + 'px';
      win.style.transform = 'none';
      win.style.right = 'auto';
      win.style.bottom = 'auto';
    }
    return win.getBoundingClientRect();
  };

  const startResize = (edge) => (e) => {
    if(e.button !== undefined && e.button !== 0) return;
    e.preventDefault();

    const r = getAbsBox();

    resize = {
      id: e.pointerId,
      edge,
      startX: e.clientX,
      startY: e.clientY,
      startLeft: r.left,
      startTop: r.top,
      startW: r.width,
      startH: r.height
    };

    // capture on the handle itself if possible, fallback to window
    const handle = e.currentTarget || window;
    try { handle.setPointerCapture(e.pointerId); } catch(_){}
    win.classList.add('is-resizing');
  };

  const applyResize = (e) => {
    if(!resize || e.pointerId !== resize.id) return;

    const dx = e.clientX - resize.startX;
    const dy = e.clientY - resize.startY;

    // allow big sizes; only enforce small sane minimums
    const minW = 360;
    const minH = 260;

    let newLeft = resize.startLeft;
    let newTop  = resize.startTop;
    let newW = resize.startW;
    let newH = resize.startH;

    const edge = resize.edge;

    // horizontal
    if(edge.includes('right')) newW = resize.startW + dx;
    if(edge.includes('left'))  { newW = resize.startW - dx; newLeft = resize.startLeft + dx; }

    // vertical
    if(edge.includes('bottom')) newH = resize.startH + dy;
    if(edge.includes('top'))    { newH = resize.startH - dy; newTop = resize.startTop + dy; }

    // clamp mins (and adjust left/top when clamping from left/top)
    if(newW < minW){
      if(edge.includes('left')) newLeft -= (minW - newW);
      newW = minW;
    }
    if(newH < minH){
      if(edge.includes('top')) newTop -= (minH - newH);
      newH = minH;
    }

    win.style.left = Math.round(newLeft) + 'px';
    win.style.top  = Math.round(newTop) + 'px';
    win.style.width  = Math.round(newW) + 'px';
    win.style.height = Math.round(newH) + 'px';
    win.style.right = 'auto';
    win.style.bottom = 'auto';
  };

  const endResize = (e) => {
    if(!resize || e.pointerId !== resize.id) return;
    const handle = e.currentTarget || window;
    try { handle.releasePointerCapture(e.pointerId); } catch(_){}
    resize = null;
    win.classList.remove('is-resizing');
    saveState();
  };

  const bindResizeHandle = (el, edge) => {
    if(!el) return;
    el.addEventListener('pointerdown', startResize(edge));
    el.addEventListener('pointermove', applyResize);
    el.addEventListener('pointerup', endResize);
    el.addEventListener('pointercancel', endResize);
  };

  bindResizeHandle(rzRight, 'right');
  bindResizeHandle(rzLeft, 'left');
  bindResizeHandle(rzBottom, 'bottom');
  bindResizeHandle(rzTop, 'top');
  bindResizeHandle(rzBR, 'bottom right');
  bindResizeHandle(rzBL, 'bottom left');
  bindResizeHandle(rzTR, 'top right');
  bindResizeHandle(rzTL, 'top left');


})();
;

// ------------------------------------------------------------
//  WORKER MODAL (unchanged)
// ------------------------------------------------------------
let modalCurrentYear = null, modalCurrentMonth = null;
let modalWorkerDates = [];
let modalListReady = false, modalCalendarReady = false;
let workerModalCloseTimer;

// The window's tab styles (css/page/mk-worker-modal-tabs.css, ~100 KB) are not part of the page's start: they load
// while the page is idle, or here at the first open, which then waits for them (at most 1.5 s) so the window never
// shows half-dressed.
let wmCssP = null, wmCssReady = false;
function wmCss() {
  if (wmCssP) return wmCssP;
  document.removeEventListener('pointerover', warmWorkerWindow, true);
  document.removeEventListener('focusin', warmWorkerWindow, true);
  const base = document.getElementById('mk-worker-modal-m3');
  const tabs = document.createElement('link');
  tabs.id = 'mk-worker-modal-tabs';
  tabs.href = 'css/page/mk-worker-modal-tabs.css?v=20261207sd1';
  if (base) base.after(tabs); else document.head.append(tabs);
  // Keep the original cascade slots, including the sheet following tabs.
  const sheets = [base, tabs, document.getElementById('mk-editor-styles')].filter(Boolean);
  wmCssP = Promise.all(sheets.map(link => new Promise(resolve => {
    if (link.sheet) return resolve();
    link.onload = link.onerror = resolve;
    link.rel = 'stylesheet';
    setTimeout(resolve, 1500);
  }))).then(() => { wmCssReady = true; });
  return wmCssP;
}
function warmWorkerWindow(e) {
  if (!e.target.closest?.('[data-worker], .duty-block')) return;
  wmCss();
}
document.addEventListener('pointerover', warmWorkerWindow, true);
document.addEventListener('focusin', warmWorkerWindow, true);
// Warm while the shell fades, after the calendar's first layout. A tap
// during the fade waits for this same promise instead of loading twice.
document.addEventListener('minka:calendar-revealed', wmCss, { once: true });
setTimeout(() => (window.requestIdleCallback || setTimeout)(wmCss, { timeout: 6000 }), 3500);
function showWorkerSchedule(workerName, currentShift, opts) {
  if (!wmCssReady) { wmCss().then(() => window.showWorkerSchedule(workerName, currentShift, opts)); return; }
  // The fatigue curve opens on the month, or on the shift day when the
  // window was opened from a side card's fatigue (see below).
  try { if (window.__fatigue && window.__fatigue.setCurveRange) window.__fatigue.setCurveRange(opts && opts.fatigueRange || 'month'); } catch (_e) {}
  clearTimeout(workerModalCloseTimer);
  window.__wmWorkerName = String(workerName || '').trim();
  wmAbsLoad();   // the absences come with the window, so the calendar tab draws them at once (no second paint)
  if (window.MinkaCardLock) { window.MinkaCardLock.sync(); window.MinkaCardLock.load(); }
  const stores = [window.__grafiksStore || {}, window.__grafiksStoreRad || {}];
  let allDates = [];
  const seenKeys = new Set();

  for (const store of stores) {
    for (const month in store) {
      const days = store[month];
      if (Array.isArray(days)) {
        days.forEach(day => {
          if (day.workers && Array.isArray(day.workers)) {
            day.workers.forEach(w => {
              if (w.name === workerName) {
                const key = day.date + '|' + w.shift;
                if (!seenKeys.has(key)) {
                  seenKeys.add(key);
                  allDates.push({ date: day.date, shift: w.shift, type: w.type || '', startTime: w.startTime || '', endTime: w.endTime || '' });
                }
              }
            });
          }
        });
      }
    }
  }

  allDates.sort((a,b) => {
    const [d1,m1,y1] = a.date.split('.').map(Number);
    const [d2,m2,y2] = b.date.split('.').map(Number);
    return new Date(y1,m1-1,d1) - new Date(y2,m2-1,d2);
  });

  // Keep the same visible month window as the main calendar: the previous
  // duty month onward. This prevents a stale archive month from another year
  // (for example September 2025) becoming the worker modal's initial month.
  // If a legacy-only worker has no recent rows, keep the archive as a fallback
  // instead of turning an otherwise useful profile into an empty calendar.
  let visibleMonthFloor = null;
  try {
    const dutyParts = String(window.__g_todayStr || '').split('.').map(Number);
    const dutyDate = dutyParts.length === 3 && dutyParts.every(Number.isFinite)
      ? new Date(dutyParts[2], dutyParts[1] - 1, dutyParts[0])
      : new Date();
    visibleMonthFloor = dutyDate.getFullYear() * 12 + dutyDate.getMonth() - 1;
  } catch (_error) {}
  if (visibleMonthFloor !== null) {
    const recentDates = allDates.filter(item => {
      const parts = String(item.date || '').split('.').map(Number);
      if (parts.length !== 3 || !parts.every(Number.isFinite)) return false;
      return parts[2] * 12 + (parts[1] - 1) >= visibleMonthFloor;
    });
    if (recentDates.length) allDates = recentDates;
  }

  modalWorkerDates = allDates;

  const parts = workerName.trim().split(/\s+/);
  const firstName = parts[0] || '';
  const surname = parts.slice(1).join(' ') || '';

  document.getElementById('modal-worker-name').innerText = firstName.toUpperCase();
  document.getElementById('modal-firstname').innerText = firstName;
  document.getElementById('modal-surname').innerText = surname;
  // New fields for redesigned modal
  const avatarEl = document.getElementById('modal-avatar-initials');
  const surnameLine = document.getElementById('modal-surname-line');
  const initials = ((firstName[0] || '') + (surname[0] || '')).toUpperCase();
  if (avatarEl) avatarEl.textContent = initials || '??';
  if (surnameLine) surnameLine.textContent = surname || '';
  // the letters' count for the CSS size from the header's width (mk-worker-modal-m3.css): it fits at any window width
  [[document.getElementById('modal-worker-name'), firstName], [surnameLine, surname]].forEach(([el, t]) => { if (el) el.style.setProperty('--nl', String(Math.max(4, String(t || '').length))); });
  // a long name gets a smaller font, never "…" (measured once the window has its size)
  const fitName = () => {
    for (const [el, from, to] of [[document.getElementById('modal-worker-name'), 30, 20], [document.getElementById('modal-surname-line'), 30, 20]]) {
      if (!el) continue;
      el.style.removeProperty('font-size');
      for (let px = from; px > to && el.scrollWidth > el.clientWidth + 1; px -= 1) el.style.setProperty('font-size', px - 1 + 'px', 'important');
    }
  };
  requestAnimationFrame(() => requestAnimationFrame(fitName));
  setTimeout(fitName, 400);   // again once the fonts have their size
  modalListReady = false;
  modalCalendarReady = false;

  // Open in the selected roster month, including months without shifts.
  const selectedParts = String(window.__g_todayStr || '').split('.').map(Number);
  const selectedDate = selectedParts.length === 3 && selectedParts.every(Number.isFinite)
    ? new Date(selectedParts[2], selectedParts[1] - 1, selectedParts[0])
    : new Date();
  modalCurrentYear = selectedDate.getFullYear();
  modalCurrentMonth = selectedDate.getMonth();
  updateModalTotalHours();

  __workerModalRestore();
  const modal = document.getElementById('worker-modal');

  // Reset any previously dragged position so it always opens centered
  modal.style.transition = '';
  modal.style.transform = '';
  modal.style.left = '';
  modal.style.top = '';

  // One window for all four tabs (M3 dialog with tabs): switching between
  // Nogurums / Kalendārs / Emoji / Izskats never moves or resizes it. The
  // geometry is inline !important because the tab modes used to carry their
  // own sizes (fatigue: 980px wide at top 12px) and the window jumped.
  // Phones keep their bottom-sheet layout from CSS.
  wmPlace(modal);
  wmTabIndex = -1;
  showModalView(opts && (opts.view === 'calendar' || opts.view === 'emoji' || opts.view === 'skin') ? opts.view : 'fatigue');

  modal.classList.remove('wm-closing');
  modal.classList.add('open');
  // Top layer: no z-index fights; the dialog owns Escape, the outside click
  // (closedby="any"), the focus trap and returning focus to the opener.
  if (!modal.open) modal.showModal();
  const bd = document.getElementById('worker-modal-backdrop');
  if (bd) bd.classList.add('open');
  // M3 container transform: the window grows out of the card that was
  // pressed and returns into it on close (js/mk-motion.js).
  if (window.MinkaMotion) {
    workerModalOrigin = (opts && opts.origin && opts.origin.isConnected ? opts.origin : null) || window.MinkaMotion.recentLauncher();
    window.MinkaMotion.openSurface(modal, { key: 'worker', origin: workerModalOrigin, scrim: bd });
  }
}


function renderModalList() {
  const allDates = modalWorkerDates;
  const listContainer = document.getElementById('modal-dates-list');
  listContainer.innerHTML = '';
  if (allDates.length === 0) {
    listContainer.innerHTML = '<div style="padding:32px;text-align:center;color:rgba(255,255,255,0.25);font-size:13px;font-weight:600;">Nav datu</div>';
  } else {
    const LAT_MONTHS = ['Janv','Febr','Marts','Apr','Maijs','Jūn','Jūl','Aug','Sept','Okt','Nov','Dec'];
    const LAT_DAYS = ['Sv','P','O','T','C','Pk','S'];
    const todayStr = (() => { const n=new Date(); return `${String(n.getDate()).padStart(2,'0')}.${String(n.getMonth()+1).padStart(2,'0')}.${n.getFullYear()}`; })();

    // Group by month
    const byMonth = {};
    allDates.forEach(item => {
      const [dd,mm,yy] = item.date.split('.').map(Number);
      const key = `${yy}-${mm}`;
      if (!byMonth[key]) byMonth[key] = { year:yy, month:mm, items:[] };
      byMonth[key].items.push({ ...item, dd, mm, yy });
    });

    Object.values(byMonth).forEach(group => {
      // Month header
      const hdr = document.createElement('div');
      hdr.className = 'wl-month-hdr';
      hdr.innerHTML = `<span class="wl-month-name">${LAT_MONTHS[group.month-1]} ${group.year}</span><span class="wl-month-count">${group.items.length} maiņas</span>`;
      listContainer.appendChild(hdr);

      group.items.forEach(item => {
        const dateObj = new Date(item.yy, item.mm-1, item.dd);
        const dayOfWeek = LAT_DAYS[dateObj.getDay()];
        const isToday = item.date === todayStr;
        const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
        let shiftNum = (item.shift+'').replace('h','');
        const typeIcon = shiftNum==='24' ? '🌙' : shiftNum==='12'||shiftNum==='15' ? '☀️' : '⏱';
        const shiftColor = shiftNum==='24' ? 'var(--accent,#b77bff)' : shiftNum==='12'||shiftNum==='15' ? '#ff9f0a' : 'rgba(255,255,255,0.5)';

        const div = document.createElement('div');
        div.className = 'wl-item' + (isToday ? ' wl-today' : '') + (isWeekend ? ' wl-weekend' : '');
        div.innerHTML = `
          <div class="wl-day-col">
            <span class="wl-day-num">${item.dd}</span>
            <span class="wl-day-name">${dayOfWeek}</span>
          </div>
          <div class="wl-center">
            <span class="wl-type-icon">${typeIcon}</span>
            ${item.type ? `<span class="wl-type">${escapeHtml(item.type)}</span>` : ''}
            ${isToday ? '<span class="wl-today-tag">ŠODIEN</span>' : ''}
          </div>
          <div class="wl-shift-col">
            <span class="wl-shift" style="color:${shiftColor}">${shiftNum}h</span>
          </div>`;
        listContainer.appendChild(div);
      });
    });
  }

  modalListReady = true;
}

// The worker window's size from the window's (also again when the window changes size, e.g. a Mac full screen, so the
// card never keeps the size it opened with). Position once; fade without scaling the text-heavy sheet.
function wmPlace(modal) {
  const wmDesktop = !document.documentElement.classList.contains('mk-mobile-shell');
  const mw = wmWidthFor(modal.classList.contains('mk-skin-mode') ? 'skin' : '');   // the open tab's width (Izskats is wider)
  const mh = Math.min(window.innerHeight - 24, 1040);   // as tall as the screen allows: the energy line gets the room
  const wmPin = (prop, value) => wmDesktop ? modal.style.setProperty(prop, value, 'important') : (modal.style[prop] = value);
  wmPin('width', mw + 'px');
  wmPin('left', Math.round((window.innerWidth - mw) / 2) + 'px');
  wmPin('top', Math.round((window.innerHeight - mh) / 2) + 'px');
  wmPin('max-height', mh + 'px');
  if (wmDesktop) wmPin('height', mh + 'px');
  wmPin('transform', 'none');
}
window.addEventListener('resize', () => {
  const modal = document.getElementById('worker-modal');
  if (modal && modal.open) wmPlace(modal);
});
// The energy tab's three tiles (fatigue.js draws them in its view) live inside the green summary's empty corner,
// whichever of the two is drawn last.
function wmDockTiles(kept) {
  const slot = document.querySelector('#wm-summary .db-ph-slot');
  const tiles = document.querySelector('#modal-fatigue-view .fe-tiles') || kept;
  if (slot && tiles && tiles.parentNode !== slot) slot.replaceChildren(tiles);
}
(function () {
  const view = document.getElementById('modal-fatigue-view');
  if (view) new MutationObserver(() => wmDockTiles()).observe(view, { childList: true });
})();
function updateModalTotalHours() {
  const total = modalWorkerDates
    .filter(d => {
      const [dd, mm, yy] = d.date.split('.').map(Number);
      return mm-1 === modalCurrentMonth && yy === modalCurrentYear;
    })
    .reduce((acc, d) => {
      const shift = d.shift.toLowerCase();
      const match = shift.match(/\d+/);
      if (match) {
        const hours = parseInt(match[0], 10);
        return acc + hours;
      }
      return acc;
    }, 0);
  // the month's green summary (the statistics' own, drawn once its script is in); a later month or person wins
  const host = document.getElementById('wm-summary');
  if (host && window.MinkaDaybook && window.MinkaDaybook.personHero) {
    const month = modalCurrentYear + '-' + String(modalCurrentMonth + 1).padStart(2, '0'), ask = window.__wmWorkerName + '|' + month + '|' + total;
    host.dataset.ask = ask;
    window.MinkaDaybook.personHero(window.__wmWorkerName, month, { energy: false, hours: total, slot: true })
      .then(html => { if (host.dataset.ask !== ask) return; const tiles = host.querySelector('.fe-tiles'); host.innerHTML = html || ''; wmDockTiles(tiles); })
      .catch(() => { if (host.dataset.ask === ask) host.innerHTML = ''; });
  }

  // Norm / overtime strip for the displayed month
  const row = document.getElementById('wm-norm-row');
  if (row) {
    const norm = MinkaLvHolidays.workHours(modalCurrentYear, modalCurrentMonth);
    const diff = total - norm;
    let ot;
    if (diff > 0) ot = '<span class="ot plus"><b>+' + diff + ' h</b>virsstundas</span>';
    else if (diff === 0) ot = '<span class="ot zero"><b>±0 h</b>normā</span>';
    else ot = '<span class="ot minus"><b>−' + Math.abs(diff) + ' h</b>līdz normai</span>';
    // the bar to the norm: worked hours up to it, the overtime after it, one track with round outer ends
    const top = Math.max(total, norm) || 1;
    const bar = '<span class="wm-norm-bar' + (diff > 0 ? ' has-over' : '') + '" aria-hidden="true"><i style="width:' + (Math.min(total, norm) / top * 100).toFixed(1) + '%"></i>'
      + (diff > 0 ? '<i class="is-over" style="width:' + (diff / top * 100).toFixed(1) + '%"></i>' : '') + '</span>';
    row.innerHTML =
      '<span>Norma<b>' + norm + ' h</b></span>' +
      '<span>Nostrādāts<b>' + total + ' h</b></span>' + ot + bar;
  }
}

// Kalendārs tab: the month-calendar idea (each day says who is on shift),
// but only for the days this person works. One card per shift day with the
// shift itself and the colleagues on duty the same day, so no hover needed.
const WM_WEEKDAYS = ['Svētdiena', 'Pirmdiena', 'Otrdiena', 'Trešdiena', 'Ceturtdiena', 'Piektdiena', 'Sestdiena'];
function wmEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function wmTitleCase(name) {
  return String(name || '').trim().toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, sep, ch) => sep + ch.toUpperCase());
}
function wmShiftKind(item) {
  const t = String(item.type || '').toUpperCase();
  const sh = String(item.shift || '').toLowerCase();
  if (t === 'DIENNAKTS' || sh === '24' || sh === '24h') return 'allday';
  if (t === 'NAKTS') return 'night';
  if (t === 'DIENA') return 'day';
  const hr = parseInt(String(item.startTime || '').split(':')[0], 10);
  return !isNaN(hr) && (hr >= 18 || hr <= 7) ? 'night' : 'day';
}
const WM_KIND_LABEL = { allday: 'Diennakts', day: 'Diena', night: 'Nakts' };
function wmHours(w) {
  const n = Number(w && w.hours) || parseFloat(String(w && w.shift || '').replace(',', '.')) || 0;
  return Number.isFinite(n) ? Math.max(0, Math.min(48, Math.round(n * 10) / 10)) : 0;
}
// Everyone on duty that day (the card owner included), per role.
// Leave/absence codes are skipped.
function wmCoworkers(dateKey, store, me) {
  const out = [], seen = new Set();
  for (const month in (store || {})) {
    const days = store[month];
    if (!Array.isArray(days)) continue;
    for (const day of days) {
      if (!day || day.date !== dateKey || !Array.isArray(day.workers)) continue;
      for (const w of day.workers) {
        const name = String(w && w.name || '').trim();
        const sh = String(w && w.shift || '').toUpperCase().trim();
        if (!name || seen.has(name.toLowerCase())) continue;
        if (sh === 'N' || sh.indexOf('A') >= 0 || sh === 'B' || !sh || sh === '0') continue;
        seen.add(name.toLowerCase());
        out.push({ name, hrs: wmHours(w), kind: wmShiftKind(w), me: name.toLowerCase() === me });
      }
    }
  }
  const order = { allday: 0, day: 1, night: 2 };
  return out.sort((a, b) => (order[a.kind] - order[b.kind]) || (b.hrs - a.hrs) || a.name.localeCompare(b.name, 'lv'));
}
// Same reading as the month calendar: one row per shift, hours chip in the
// shift colour and first names after it. The card owner is listed in their
// shift row like everyone else, only in bold.
function wmPeopleRows(list) {
  const groups = new Map();
  list.forEach(p => {
    const key = p.kind + '|' + p.hrs;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  });
  const order = { allday: 0, day: 1, night: 2 };
  return [...groups.values()]
    .sort((a, b) => (order[a[0].kind] - order[b[0].kind]) || (b[0].hrs - a[0].hrs))
    .map(g => '<li class="wm-sd-row is-' + g[0].kind + '">'
      + '<span class="wm-sd-h is-' + g[0].kind + '" title="' + WM_KIND_LABEL[g[0].kind] + '">' + (g[0].hrs ? g[0].hrs + ' h' : '') + '</span>'
      + '<span class="wm-sd-names">' + g.map(p => {
        const first = wmEsc(wmTitleCase(p.name).split(/\s+/)[0]);
        return '<span title="' + wmEsc(wmTitleCase(p.name)) + '">' + (p.me ? '<b>' + first + '</b>' : first) + '</span>';
      }).join(', ') + '</span></li>').join('');
}

// One day as a card: date, shift (or a free day) and everyone on duty, per role.
function wmDayCard(year, month, dd, item, me, todayMid) {
  const pad2 = n => String(n).padStart(2, '0');
  const at = new Date(year, month, dd);
  const when = at.getTime() === todayMid ? ' is-today' : at.getTime() < todayMid ? ' is-past' : '';
  const key = `${pad2(dd)}.${pad2(month + 1)}.${year}`;
  const kind = item ? wmShiftKind(item) : 'off';
  const hrs = item ? parseFloat(String(item.shift || '').replace(',', '.')) || 0 : 0;
  const time = item && item.startTime && item.endTime ? item.startTime + '–' + item.endTime : '';
  const rg = wmCoworkers(key, window.__grafiksStore, me);
  const rd = wmCoworkers(key, window.__grafiksStoreRad, me);
  const team = (rg.length ? '<ul class="wm-sd-grp is-rg" aria-label="' + (window.__mkLeftRole || { many: 'Radiogrāferi' }).many + '">' + wmPeopleRows(rg) + '</ul>' : '')
    + (rd.length ? '<ul class="wm-sd-grp is-rd" aria-label="Radiologi">' + wmPeopleRows(rd) + '</ul>' : '');
  return '<article class="wm-sd is-' + kind + when + '" data-day="' + dd + '">'
    + '<header class="wm-sd-head">'
    + '<span class="wm-sd-num">' + dd + '</span>'
    + '<span class="wm-sd-meta"><span class="wm-sd-wd">' + (when === ' is-today' ? 'Šodien' : WM_WEEKDAYS[at.getDay()]) + '</span>'
    + '<span class="wm-sd-kind">' + (item ? WM_KIND_LABEL[kind] + (time ? ' <span class="wm-sd-time">' + wmEsc(time) + '</span>' : '') : 'Brīvdiena') + '</span></span>'
    + (hrs ? '<span class="wm-sd-hrs">' + hrs + ' h</span>' : '')
    + '</header>'
    + (team || '<p class="wm-sd-none">Nav datu par šo dienu.</p>')
    + '</article>';
}

// Month calendar like a wall calendar: the whole month on the right (big
// dates, the shift in small text under them, fitted to the window, no
// scrolling) and the chosen day's team on the left. Any day can be chosen;
// it starts on today or the next shift. Phones (CSS) get the card list.
let wmCalDay = 0;
function renderModalCalendar() {
  const year = modalCurrentYear;
  const month = modalCurrentMonth;
  const monthNames = ['Janvāris', 'Februāris', 'Marts', 'Aprīlis', 'Maijs', 'Jūnijs',
                      'Jūlijs', 'Augusts', 'Septembris', 'Oktobris', 'Novembris', 'Decembris'];
  document.getElementById('modal-calendar-month-year').innerText = `${monthNames[month]} ${year}`;

  const box = document.getElementById('modal-calendar-days');
  const me = String(window.__wmWorkerName || '').trim().toLowerCase();
  const byDate = new Map();
  modalWorkerDates.forEach(d => {
    const [dd, mm, yy] = String(d.date || '').split('.').map(Number);
    if (mm - 1 !== month || yy !== year || byDate.has(dd)) return;
    byDate.set(dd, d);
  });

  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const thisMonth = now.getFullYear() === year && now.getMonth() === month;
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const total = new Date(year, month + 1, 0).getDate();
  const shifts = [...byDate.keys()].sort((a, b) => a - b);
  wmCalDay = thisMonth ? now.getDate() : (shifts[0] || 1);
  let html = ['P', 'O', 'T', 'C', 'Pk', 'S', 'Sv'].map((w, i) => '<span class="wm-cal-wd' + (i > 4 ? ' is-we' : '') + '" aria-hidden="true">' + w + '</span>').join('');
  for (let i = 0; i < lead; i++) html += '<span class="wm-cal-pad"></span>';
  for (let dd = 1; dd <= total; dd++) {
    const item = byDate.get(dd);
    const t = new Date(year, month, dd).getTime();
    const when = t === todayMid ? ' is-today' : t < todayMid ? ' is-past' : '';
    const kind = item ? wmShiftKind(item) : '';
    const hrs = item ? parseFloat(String(item.shift || '').replace(',', '.')) || 0 : 0;
    const time = item && item.startTime && item.endTime ? item.startTime + '–' + item.endTime : '';
    html += '<button type="button" class="wm-cd' + (item ? ' is-shift is-' + kind + (hrs ? ' is-h' + Math.round(hrs) : '') : ' is-off') + when + '" data-day="' + dd + '">'
      + '<span class="wm-cd-num">' + dd + '</span>'
      + (item ? '<span class="wm-cd-shift">' + (hrs ? '<b>' + hrs + ' h</b>' : '') + '<span>' + wmEsc(time || WM_KIND_LABEL[kind]) + '</span></span>' : '')
      + '</button>';
    if (item) html += wmDayCard(year, month, dd, item, me, todayMid);
  }
  if (!byDate.size) html += '<p class="wm-sd-empty">Šajā mēnesī maiņu nav.</p>';
  box.innerHTML = html;
  box.style.setProperty('--wk', Math.ceil((lead + total) / 7));   // week rows: the days' sizes follow one row's height
  wmPaintAbsences();
  wmCalPick(wmCalDay);
  wmAbsLoad();
  if (!box.dataset.pickBound) {
    box.dataset.pickBound = '1';
    box.addEventListener('click', e => {
      const cell = e.target.closest('.wm-cd[data-day]');
      if (cell) wmCalPick(Number(cell.dataset.day));
    });
  }
  updateModalTotalHours();
}

function wmCalPick(dd) {
  const side = document.getElementById('modal-calendar-side');
  const box = document.getElementById('modal-calendar-days');
  if (!side || !box) return;
  wmCalDay = dd;
  box.querySelectorAll('.wm-cd').forEach(c => c.setAttribute('aria-pressed', String(Number(c.dataset.day) === dd)));
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const item = modalWorkerDates.find(d => {
    const [d0, m0, y0] = String(d.date || '').split('.').map(Number);
    return d0 === dd && m0 - 1 === modalCurrentMonth && y0 === modalCurrentYear;
  });
  side.innerHTML = wmDayCard(modalCurrentYear, modalCurrentMonth, dd, item, String(window.__wmWorkerName || '').trim().toLowerCase(), todayMid);
  const away = wmAwayOn(dd);
  const head = side.querySelector('.wm-sd-head');
  if (away && !item) { const k = side.querySelector('.wm-sd-kind'); if (k) k.textContent = 'Nav maiņas'; }
  if (away && head) head.insertAdjacentHTML('afterend', '<p class="wm-sd-away is-' + away.group + '">' + wmEsc(away.label) + '<span>' + wmEsc(wmAwayRange(away)) + (away.plan ? ' (plāns)' : '') + '</span></p>');
  wmAbsButton();
}

// This person's absences (leave, sick, working elsewhere ...) from the absences sheet (monthcal.js personAbsences):
// the days are marked on the month, the picked day says it, and a button lists every range.
let wmAbs = { who: null, list: [] };
const WM_AWAY_ICON = { leave: 'beach_access', sick: 'sick', away: 'work_outline', unavailable: 'block', other: 'event_busy' };
const WM_MON = ['janv.', 'febr.', 'marts', 'apr.', 'maijs', 'jūn.', 'jūl.', 'aug.', 'sept.', 'okt.', 'nov.', 'dec.'];
const wmDnum = s => { const p = String(s).split('.').map(Number); return Date.UTC(p[2], p[1] - 1, p[0]) / 864e5; };
function wmAwayOn(dd) {
  const t = Date.UTC(modalCurrentYear, modalCurrentMonth, dd) / 864e5;
  return wmAbs.who === window.__wmWorkerName ? wmAbs.list.find(a => wmDnum(a.from) <= t && t <= wmDnum(a.to)) : null;
}
function wmAwayRange(a) {
  const [d1, m1, y1] = a.from.split('.').map(Number), [d2, m2, y2] = a.to.split('.').map(Number);
  if (a.from === a.to) return d1 + '. ' + WM_MON[m1 - 1] + ' ' + y1;
  if (m1 === m2 && y1 === y2) return d1 + '.–' + d2 + '. ' + WM_MON[m1 - 1] + ' ' + y1;
  return d1 + '. ' + WM_MON[m1 - 1] + (y1 !== y2 ? ' ' + y1 : '') + ' – ' + d2 + '. ' + WM_MON[m2 - 1] + ' ' + y2;
}
function wmPaintAbsences() {
  const box = document.getElementById('modal-calendar-days');
  if (!box) return;
  box.querySelectorAll('.wm-cd[data-day]').forEach(cell => {
    const a = wmAwayOn(Number(cell.dataset.day)), want = a ? 'is-away-' + a.group : '';
    if (cell.dataset.away === want) return;   // nothing changed: no repaint
    cell.dataset.away = want;
    cell.querySelector('.wm-cd-away')?.remove();
    cell.className = cell.className.replace(/ is-away(-\w+)?/g, '');
    cell.removeAttribute('title');
    if (!a) return;
    cell.classList.add('is-away', want);
    cell.title = a.label;
    cell.insertAdjacentHTML('beforeend', '<span class="wm-cd-away"><i class="material-icons-round" aria-hidden="true">' + (WM_AWAY_ICON[a.group] || 'event_busy') + '</i>' + wmEsc(a.label) + '</span>');
  });
}
function wmAbsLoad() {
  const who = window.__wmWorkerName;
  if (wmAbs.who === who) return;   // the day panel already drew its button
  const api = window.MinkaMonthCal && window.MinkaMonthCal.personAbsences;
  if (!api) return;
  api(who).then(list => {
    if (who !== window.__wmWorkerName) return;
    wmAbs = { who, list: list || [] };
    if (!document.getElementById('modal-calendar-view')?.classList.contains('show') || !wmAbs.list.length) return;
    wmPaintAbsences();
    wmCalPick(wmCalDay);
  }).catch(() => {});
}
// the button sits at the foot of the day panel (redrawn with it), only for a person with absences
function wmAbsButton() {
  const side = document.querySelector('#modal-calendar-side .wm-sd'), pop = document.getElementById('wm-away-pop');
  if (!side || !pop) return;
  const list = wmAbs.who === window.__wmWorkerName ? wmAbs.list : [];
  if (!list.length) return;
  const label = list.some(a => a.group === 'leave') ? 'Atvaļinājumi' : 'Prombūtnes';
  side.insertAdjacentHTML('beforeend', '<button type="button" class="wm-away-btn" popovertarget="wm-away-pop"><span class="material-icons-round" aria-hidden="true">beach_access</span>' + label + '<span class="wm-away-n">' + list.length + '</span></button>');
  const today = Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) / 864e5;
  pop.innerHTML = '<h3>' + wmEsc(String(window.__wmWorkerName || '')) + '</h3><ul>' + list.map(a => {
    const [, m, y] = a.from.split('.').map(Number);
    return '<li><button type="button" class="is-' + a.group + (wmDnum(a.to) < today ? ' is-past' : '') + '" data-wm-away="' + y + '-' + (m - 1) + '-' + a.from.split('.')[0] * 1 + '"><b>' + wmEsc(a.label) + '</b><span>' + wmEsc(wmAwayRange(a)) + (a.plan ? ' (plāns)' : '') + '</span></button></li>';
  }).join('') + '</ul>';
  if (!pop.dataset.bound) {
    pop.dataset.bound = '1';
    pop.addEventListener('click', e => {
      const b = e.target.closest('[data-wm-away]');
      if (!b) return;
      const [y, m, d] = b.dataset.wmAway.split('-').map(Number);
      modalCurrentYear = y; modalCurrentMonth = m;
      pop.hidePopover();
      renderModalCalendar();
      wmCalPick(d);   // the range's first day, picked
    });
  }
}

function modalCalendarMonth(delta) {
  modalCurrentMonth += delta;
  if (modalCurrentMonth < 0) {
    modalCurrentMonth = 11;
    modalCurrentYear -= 1;
  }
  if (modalCurrentMonth > 11) {
    modalCurrentMonth = 0;
    modalCurrentYear += 1;
  }
  renderModalCalendar();
}

/* Tab switch motion (js/mk-motion.js): only the selected pill slides to the
   new tab (labels ease their colour meanwhile); the view swaps at once. */
const WM_TABS = ['fatigue', 'calendar', 'emoji', 'skin'];
let wmTabIndex = -1;
function wmTabMotion(prevBtn, nextBtn, viewEl, dir) {
  const MM = window.MinkaMotion;
  const bar = nextBtn && nextBtn.parentElement;
  if (!bar) return;
  let pill = bar.querySelector('.wm-seg-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'wm-seg-pill';
    pill.setAttribute('aria-hidden', 'true');
    bar.prepend(pill);
  }
  bar.classList.add('has-seg-pill');
  // The pill is placed in pixels: a window/panel resize has to re-seat it
  // (without motion), or it keeps the old width at the old spot.
  if (!bar.__wmPillRO && window.ResizeObserver) {
    bar.__wmPillRO = new ResizeObserver(() => {
      const active = bar.querySelector('.toggle-btn.active');
      if (active && window.MinkaMotion && window.MinkaMotion.liquid) window.MinkaMotion.liquid(pill, bar, active, { animate: false });
    });
    bar.__wmPillRO.observe(bar);
  }
  // Liquid pill (MinkaMotion.liquid): its edges ride two springs, so it
  // stretches toward the new tab and settles to its width. CSS runs it.
  if (MM && MM.liquid) MM.liquid(pill, bar, nextBtn, { from: prevBtn, animate: !!(prevBtn && prevBtn !== nextBtn) });
  // The view itself swaps at once: a fade from nothing reads as a flash.
}

// The appearance editor holds full card clones and effect pictures: free them
// once it is out of sight (opening it again renders it anew).
let skinReleaseTimer = 0;
function releaseSkinViewSoon() {
  clearTimeout(skinReleaseTimer);
  skinReleaseTimer = setTimeout(() => {
    const v = document.getElementById('modal-skin-view'), m = document.getElementById('worker-modal');
    if (!v || !v.firstChild) return;
    if (!v.classList.contains('hide') && m && m.classList.contains('open')) return;
    if (typeof window.mkReleaseSkinPicker === 'function') window.mkReleaseSkinPicker(v);
  }, 700);
}

// The window's width for a tab: the appearance editor is laid out like an editor
// (settings | card | settings) and takes the whole window on a computer.
function wmWidthFor(view) {
  return view === 'skin' && window.innerWidth >= 1100 ? Math.min(window.innerWidth - 24, 1560) : Math.min(980, window.innerWidth * 0.96);
}
// The window changes width without a jump and without laying out every frame: its
// visible part is clipped from the old frame to the new one on MinkaMotion's springs.
// Growing: the new width at once, the clip opens outward. Shrinking: the clip closes
// in on the still-wide window first, then the tab switches (see showModalView).
function wmClipFrom(w, oldW) { return 'inset(0px ' + Math.max(0, (w - oldW) / 2) + 'px 0px ' + Math.max(0, (w - oldW) / 2) + 'px round 32px)'; }
function showModalView(view) {
  // an emoji chosen a moment ago is saved before the tab changes (Izskats shows it)
  if (view !== 'emoji' && window.MinkaEmoji && window.MinkaEmoji.flush) window.MinkaEmoji.flush();
  const _wm = document.getElementById('worker-modal');
  const MM = window.MinkaMotion;
  const desk = !!_wm && !document.documentElement.classList.contains('mk-mobile-shell') && !!_wm.style.getPropertyValue('width');
  const oldW = desk ? parseFloat(_wm.style.getPropertyValue('width')) || 0 : 0;
  const newW = desk ? wmWidthFor(view) : 0;
  const moving = desk && _wm.classList.contains('open') && !!(MM && MM.animate) && MM.level && MM.level() !== 'reduced';
  if (moving && newW < oldW - 1 && !showModalView.__shrinking) {
    // leaving the editor: the tab pill moves now, the window narrows, then the view swaps
    const nextBtn = _wm.querySelector('.view-toggle .toggle-btn#toggle-' + view);
    const prevBtn = _wm.querySelector('.view-toggle .toggle-btn.active');
    if (nextBtn && prevBtn && nextBtn !== prevBtn) { wmTabMotion(prevBtn, nextBtn, null, 1); prevBtn.classList.remove('active'); nextBtn.classList.add('active'); }
    const idx = WM_TABS.indexOf(view); if (idx >= 0) wmTabIndex = idx;
    showModalView.__shrinking = true;
    // the editor stays in sight while the window narrows (quickly), then the next tab
    // comes in with a short fade: never an empty window, never a jump
    const body = _wm.querySelector('.modal-content');
    const a = MM.animate(_wm, [{ clipPath: 'inset(0px 0px 0px 0px round 32px)' }, { clipPath: wmClipFrom(oldW, newW) }], 'spatial-fast', { fill: 'forwards' });
    // (still marked as shrinking while the view swaps, so this branch is not taken again)
    const done = () => {
      if (!showModalView.__shrinking) return;
      showModalView(view); showModalView.__shrinking = false;
      if (a) a.cancel();
      if (body) MM.animate(body, [{ opacity: .15 }, { opacity: 1 }], 'effects-fast', { fill: 'backwards' });
    };
    if (a) a.finished.then(done, done); else done();
    return;
  }
  if (view !== 'skin') releaseSkinViewSoon();
  const _prevBtn = _wm ? _wm.querySelector('.view-toggle .toggle-btn.active') : null;
  const _nextIndex = WM_TABS.indexOf(view);
  const _dir = wmTabIndex >= 0 && _nextIndex >= 0 ? Math.sign(_nextIndex - wmTabIndex) : 0;
  const _animate = wmTabIndex >= 0 && _nextIndex !== wmTabIndex && !!_wm && _wm.classList.contains('open');
  if (_nextIndex >= 0) wmTabIndex = _nextIndex;
  if (_wm) {
    _wm.classList.toggle('mk-skin-mode', view === 'skin');
    _wm.classList.toggle('mk-fatigue-mode', view === 'fatigue');
    _wm.classList.toggle('mk-emoji-mode', view === 'emoji');
    if (desk && Math.abs(newW - oldW) > 1) {
      _wm.style.setProperty('width', newW + 'px', 'important');
      _wm.style.setProperty('left', Math.round((window.innerWidth - newW) / 2) + 'px', 'important');
      // growing into the editor: the new width is laid out once, the clip opens outward
      if (moving && newW > oldW) {
        MM.animate(_wm, [{ clipPath: wmClipFrom(newW, oldW) }, { clipPath: 'inset(0px 0px 0px 0px round 32px)' }], 'spring-default');
        // the editor comes in with the window, not in one jump
        const body = _wm.querySelector('.modal-content');
        if (body) MM.animate(body, [{ opacity: .15 }, { opacity: 1 }], 'effects-default');
      }
    }
  }
  const listView = document.getElementById('modal-list-view');
  const calendarView = document.getElementById('modal-calendar-view');
  const fatigueView = document.getElementById('modal-fatigue-view');
  const toggleList = document.getElementById('toggle-list');
  const toggleCal = document.getElementById('toggle-calendar');
  const toggleFatigue = document.getElementById('toggle-fatigue');

  // Paslēpt visus
  if (listView) listView.classList.add('hide');
  if (calendarView) calendarView.classList.remove('show');
  if (fatigueView) fatigueView.classList.add('hide');
  const _emojiView = document.getElementById('modal-emoji-view');
  if (_emojiView) _emojiView.classList.add('hide');
  if (toggleList) toggleList.classList.remove('active');
  if (toggleCal) toggleCal.classList.remove('active');
  if (toggleFatigue) toggleFatigue.classList.remove('active');
  const _toggleEmoji = document.getElementById('toggle-emoji');
  if (_toggleEmoji) _toggleEmoji.classList.remove('active');
  const _skinView = document.getElementById('modal-skin-view');
  if (_skinView) _skinView.classList.add('hide');
  // the dithered work on blue round the appearance editor only (js/dither-backdrop.js)
  if (view !== 'skin' && window.MinkaDitherBackdrop) window.MinkaDitherBackdrop.detach(document.getElementById('worker-modal-backdrop'));
  const _toggleSkin = document.getElementById('toggle-skin');
  if (_toggleSkin) _toggleSkin.classList.remove('active');

  // Parādīt izvēlēto
  if (view === 'list') {
    if (!modalListReady) renderModalList();
    if (listView) listView.classList.remove('hide');
    if (toggleList) toggleList.classList.add('active');
  } else if (view === 'calendar') {
    if (!modalCalendarReady) {
      renderModalCalendar();
      modalCalendarReady = true;
    }
    if (calendarView) calendarView.classList.add('show');
    if (toggleCal) toggleCal.classList.add('active');
  } else if (view === 'fatigue') {
    if (fatigueView) fatigueView.classList.remove('hide');
    if (toggleFatigue) toggleFatigue.classList.add('active');
    if (typeof window.__fatigueRenderModal === 'function') window.__fatigueRenderModal();
  } else if (view === 'emoji') {
    const emojiView = document.getElementById('modal-emoji-view');
    const toggleEmoji = document.getElementById('toggle-emoji');
    if (emojiView) emojiView.classList.remove('hide');
    if (toggleEmoji) toggleEmoji.classList.add('active');
    if (window.MinkaEmoji && window.MinkaEmoji.renderInModal) {
      window.MinkaEmoji.renderInModal(emojiView);
    }
  } else if (view === 'skin') {
    const skinView = document.getElementById('modal-skin-view');
    const toggleSkin = document.getElementById('toggle-skin');
    if (skinView) skinView.classList.remove('hide');
    if (toggleSkin) toggleSkin.classList.add('active');
    if (typeof window.mkRenderSkinPicker === 'function') {
      if (!window.mkRenderSkinPicker.__bld && window.__mkLoadScript) {
        window.__mkLoadScript('js/skin-organize.js?v=20261215look4')
          .then(() => window.__mkLoadScript('js/skin-builder.js?v=20261215look2'))
          .then(() => {
            if (skinView && !skinView.classList.contains('hide') && typeof window.mkRenderSkinPicker === 'function') {
              window.mkRenderSkinPicker(skinView);
            }
          })
          .catch(() => {
            if (skinView && !skinView.classList.contains('hide')) window.mkRenderSkinPicker(skinView);
          });
      } else {
        window.mkRenderSkinPicker(skinView);
      }
    }
  }
  // Motion only for a switch inside an open window; opening has its own.
  const _nextBtn = _wm ? _wm.querySelector('.view-toggle .toggle-btn.active') : null;
  const _viewEl = view === 'calendar' ? document.getElementById('modal-calendar-view')
    : document.getElementById('modal-' + view + '-view');
  wmTabMotion(_animate ? _prevBtn : null, _nextBtn, _animate ? _viewEl : null, _dir || 1);
}

let workerModalOrigin = null;
function closeWorkerModal() {
  if (window.MinkaEmoji && window.MinkaEmoji.flush) window.MinkaEmoji.flush();
  clearTimeout(workerModalCloseTimer);
  const modal = document.getElementById('worker-modal');
  const bd = document.getElementById('worker-modal-backdrop');
  if (modal) {
    const wasOpen = modal.classList.contains('open');
    modal.classList.remove('open');
    // Out of the top layer at once (the page is usable again, focus goes back
    // to the opener); the CSS keeps it painted while it shrinks into its card.
    if (modal.open) modal.close();
    if (window.MinkaDitherBackdrop) window.MinkaDitherBackdrop.detach(bd);
    const reset = () => {
      modal.classList.remove('wm-closing');
      modal.style.left = '';
      modal.style.top = '';
      modal.style.width = '';
      modal.style.maxHeight = '';
      modal.style.height = '';
      modal.style.transform = '';
      modal.style.transition = '';
    };
    if (window.MinkaMotion && wasOpen) {
      // Stays painted (.wm-closing) while it shrinks back into its card; the
      // inline geometry is only cleared once that has played.
      modal.classList.add('wm-closing');
      window.MinkaMotion.closeSurface(modal, { key: 'worker', origin: workerModalOrigin, scrim: bd }, reset);
    } else {
      workerModalCloseTimer = setTimeout(reset, 250);
    }
  }
  if (bd) bd.classList.remove('open');
  releaseSkinViewSoon();
}

// ------------------------------------------------------------


// ------------------------------------------------------------
//  WORKER MODAL WINDOWING (draggable + resizable)
// ------------------------------------------------------------
let __wmInitDone = false;
let __wmState = { left: null, top: null, width: null, height: null };

function __wmClamp(v, min, max){ return Math.max(min, Math.min(max, v)); }

function __wmSave(modal){
  const r = modal.getBoundingClientRect();
  __wmState = { left: r.left, top: r.top, width: r.width, height: r.height };
  try { localStorage.setItem('minka_worker_modal_state_v1', JSON.stringify(__wmState)); } catch(e) {}
}

function __wmLoad(){
  try {
    const raw = localStorage.getItem('minka_worker_modal_state_v1');
    if(raw) {
      const s = JSON.parse(raw);
      if (s && Number.isFinite(s.left) && Number.isFinite(s.top) && Number.isFinite(s.width) && Number.isFinite(s.height)) {
        __wmState = s;
      }
    }
  } catch(e) {}
}

function __workerModalRestore(){}  // no-op, positioning handled in open

function __initWorkerModalWindowing(){
  if(__wmInitDone) return;
  __wmInitDone = true;

  const modal = document.getElementById('worker-modal');
  if (!modal) return;
  // Escape or a click outside closed the <dialog> natively: play our close.
  modal.addEventListener('close', () => { if (modal.classList.contains('open')) closeWorkerModal(); });

  // ── Drag to move (header bar only) ──
  let dragging = false;
  let dragStartX = 0, dragStartY = 0;
  let modalStartLeft = 0, modalStartTop = 0;
  let didDrag = false;

  const getHeader = () => modal.querySelector('.modal-header');

  function onPointerDown(e) {
    const header = getHeader();
    if (!header) return;
    // Only start drag from header area
    if (!header.contains(e.target)) return;
    // Never steal clicks from interactive elements — close button, tabs, etc
    if (e.target.closest('button, a, input, select, [onclick]')) return;

    dragging = true;
    didDrag = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    const rect = modal.getBoundingClientRect();
    modalStartLeft = rect.left;
    modalStartTop  = rect.top;
    modal.style.transition = 'none';
    // Only capture AFTER confirming no button target
    modal.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    // Ignore tiny jitter
    if (!didDrag && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    didDrag = true;
    let newLeft = modalStartLeft + dx;
    let newTop  = modalStartTop  + dy;
    const mw = modal.offsetWidth;
    const mh = modal.offsetHeight;
    newLeft = Math.max(12, Math.min(window.innerWidth  - mw - 12, newLeft));
    newTop  = Math.max(12, Math.min(window.innerHeight - mh - 12, newTop));
    const pin = modal.style.getPropertyPriority('left');
    modal.style.setProperty('left', newLeft + 'px', pin);
    modal.style.setProperty('top', newTop + 'px', pin);
    modal.style.setProperty('transform', 'none', pin);
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    modal.style.transition = '';
    // If we barely moved, treat as a click — release capture so button onclick fires
    if (!didDrag) {
      modal.releasePointerCapture(e.pointerId);
    }
    didDrag = false;
  }

  modal.addEventListener('pointerdown',   onPointerDown);
  modal.addEventListener('pointermove',   onPointerMove);
  modal.addEventListener('pointerup',     onPointerUp);
  modal.addEventListener('pointercancel', onPointerUp);
}

__initWorkerModalWindowing();

// MINI_CAL_PLACEHOLDER
// Expose for Minka bar
if (typeof render === "function") window.renderSearchResults = function(q, el) { render(q); };

// ── MINI KALENDĀRS ──────────────────────────────────────────────
function positionMiniCalPopup() {
  const pop = document.getElementById('miniCalPopup');
  const btn = document.getElementById('miniCalBtn');
  if (!pop || !btn) return;
  if (pop.parentNode !== document.body) document.body.appendChild(pop);
  pop.style.position = 'fixed';
  pop.style.zIndex = '999999';
  if (miniCalIsPhone()) {
    // Phone: the full width under the header, so every day is a finger-sized target.
    const head = document.getElementById('minkaBarWrap');
    const below = head ? head.getBoundingClientRect().bottom : btn.getBoundingClientRect().bottom;
    pop.style.top = Math.round(Math.max(12, below + 8)) + 'px';
    pop.style.left = '16px';
    pop.style.right = 'auto';
    pop.style.width = Math.max(260, window.innerWidth - 32) + 'px';
    return;
  }
  const popW = 272;
  const btnR = btn.getBoundingClientRect();
  const top = Math.min(window.innerHeight - 16 - Math.max(pop.offsetHeight || 0, 320), btnR.bottom + 8);
  let left = btnR.right - popW;
  if (left < 12) left = 12;
  if (left + popW > window.innerWidth - 12) left = window.innerWidth - popW - 12;
  pop.style.top = Math.max(12, top) + 'px';
  pop.style.left = left + 'px';
  pop.style.right = 'auto';
}

function toggleMiniCal(e) {
  if (e) { e.stopPropagation(); e.preventDefault(); }
  const pop = document.getElementById('miniCalPopup');
  if (!pop) return;
  // Always ensure popup is on body to avoid overflow:hidden clipping
  if (pop.parentNode !== document.body) document.body.appendChild(pop);
  if (pop.style.display === 'none' || !pop.style.display || pop.classList.contains('is-closing')) {
    pop.classList.remove('is-closing');
    renderMiniCal();
    positionMiniCalPopup();
    pop.style.display = 'block';
    miniCalScrim(true);
    // Grows out of its button and returns into it (js/mk-motion.js).
    if (window.MinkaMotion) window.MinkaMotion.openSurface(pop, { key: 'minical', origin: document.getElementById('miniCalBtn') });
  } else {
    closeMiniCal();
  }
}

function miniCalIsPhone() {
  return document.documentElement.classList.contains('mk-mobile-v2');
}

// Phone: a dim layer under the open calendar. A tap outside only closes it,
// it never also presses the card or button underneath.
function miniCalScrim(on) {
  let scrim = document.getElementById('miniCalScrim');
  if (!on || !miniCalIsPhone()) { if (scrim) scrim.remove(); return; }
  if (!scrim) {
    scrim = document.createElement('div');
    scrim.id = 'miniCalScrim';
    scrim.className = 'mc-scrim';
    scrim.addEventListener('click', function (e) { e.stopPropagation(); closeMiniCal(); });
    document.body.appendChild(scrim);
  }
}

function closeMiniCal(instant) {
  const pop = document.getElementById('miniCalPopup');
  miniCalScrim(false);
  if (!pop || pop.style.display === 'none' || pop.classList.contains('is-closing')) return;
  if (instant || !window.MinkaMotion) {
    if (window.MinkaMotion && window.MinkaMotion.stopSurface) window.MinkaMotion.stopSurface('minical');
    pop.classList.remove('is-closing');
    pop.style.display = 'none';
    return;
  }
  pop.classList.add('is-closing');
  const hide = function () {
    if (!pop.classList.contains('is-closing')) return;
    pop.classList.remove('is-closing');
    pop.style.display = 'none';
  };
  window.MinkaMotion.closeSurface(pop, { key: 'minical', origin: document.getElementById('miniCalBtn') }, hide);
  // If the animation is cut short the popup would stay as an invisible layer
  // over the screen and swallow every touch: hide it regardless.
  setTimeout(hide, 900);
}

function renderMiniCal() {
  const pop = document.getElementById('miniCalPopup');
  if (!pop) return;
  if (miniCalIsPhone()) { renderMiniCalPhone(pop); return; }
  const lower = String(window.__activeMonth || '').toLowerCase().trim();
  const yearMatch = lower.match(/(20\d{2})/);
  const year = yearMatch ? parseInt(yearMatch[1]) : new Date().getFullYear();
  const monthToken = (lower.split(/\s+/)[0] || '').replace(/[^a-z\u0101\u010d\u0113\u0123\u012b\u0137\u013c\u0146\u014d\u0157\u0161\u016b\u017e]/g, '');
  const monthMap = {
    'janv\u0101ris':0,'janvaris':0,'febru\u0101ris':1,'februaris':1,'marts':2,
    'apr\u012blis':3,'aprilis':3,'maijs':4,'j\u016bnijs':5,'junijs':5,
    'j\u016blijs':6,'julijs':6,'augusts':7,'septembris':8,'oktobris':9,
    'novembris':10,'decembris':11
  };
  const monthIdx = (monthMap[monthToken] !== undefined) ? monthMap[monthToken] : new Date().getMonth();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIdx, 1).getDay();
  const startOffset = (firstWeekday === 0) ? 6 : firstWeekday - 1;
  const monthNames = ["Janv\u0101ris","Febru\u0101ris","Marts","Apr\u012blis","Maijs","J\u016bnijs",
                      "J\u016blijs","Augusts","Septembris","Oktobris","Novembris","Decembris"];

  let html = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
    + '<button onclick="miniCalPrevMonth()" style="background:none;border:none;color:rgba(255,255,255,0.6);cursor:pointer;font-size:20px;padding:0 8px;line-height:1;">&#8249;</button>'
    + '<span style="color:#fff;font-weight:600;font-size:13px;">' + monthNames[monthIdx] + ' ' + year + '</span>'
    + '<button onclick="miniCalNextMonth()" style="background:none;border:none;color:rgba(255,255,255,0.6);cursor:pointer;font-size:20px;padding:0 8px;line-height:1;">&#8250;</button>'
    + '</div>';

  html += '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center;">';
  ['P','O','T','C','P','S','S'].forEach(function(d) {
    html += '<div style="font-size:10px;color:rgba(255,255,255,0.35);padding:2px 0;">' + d + '</div>';
  });
  for (var i = 0; i < startOffset; i++) html += '<div></div>';

  // Build fatigue map for this month once
  var heavyDays = new Set(); // dots disabled

  for (var d = 1; d <= daysInMonth; d++) {
    var dateStr = String(d).padStart(2,'0') + '.' + String(monthIdx+1).padStart(2,'0') + '.' + year;
    var isToday = (dateStr === (window.__g_todayStr || g_todayStr));
    var isActive = (dateStr === (window.__activeDateStr || activeDateStr));
    var style = 'font-size:13px;font-weight:600;padding:5px 2px;border-radius:8px;cursor:pointer;border:1px solid transparent;';
    if (isActive && isToday) {
      style += 'background:rgba(255,200,60,0.25);color:#ffc83c;border-color:rgba(255,200,60,0.7);';
    } else if (isActive) {
      style += 'background:rgba(168,199,250,0.28);color:#fff;border-color:rgba(168,199,250,0.55);';
    } else if (isToday) {
      style += 'border-color:rgba(255,200,60,0.6);color:#ffc83c;';
    } else {
      style += 'color:rgba(255,255,255,0.65);';
    }
    var dotHtml = '';
    html += '<div style="' + style + '" onclick="miniCalSelectDay(\'' + dateStr + '\')">' + d + dotHtml + '</div>';
  }
  html += '</div>';
  pop.innerHTML = html;
}

// Phone version of the month: real buttons, 44 px days, the day strip's colours
// (today = ring, chosen day = white, weekends and holidays tinted).
function renderMiniCalPhone(pop) {
  const lower = String(window.__activeMonth || '').toLowerCase().trim();
  const yearMatch = lower.match(/(20\d{2})/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
  const months = ['janv\u0101ris','febru\u0101ris','marts','apr\u012blis','maijs','j\u016bnijs','j\u016blijs','augusts','septembris','oktobris','novembris','decembris'];
  const plain = ['janvaris','februaris','marts','aprilis','maijs','junijs','julijs','augusts','septembris','oktobris','novembris','decembris'];
  const token = lower.split(/\s+/)[0] || '';
  let monthIdx = months.indexOf(token);
  if (monthIdx < 0) monthIdx = plain.indexOf(token);
  if (monthIdx < 0) monthIdx = new Date().getMonth();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIdx, 1).getDay();
  const startOffset = firstWeekday === 0 ? 6 : firstWeekday - 1;
  const pad = n => String(n).padStart(2, '0');
  const today = String(window.__g_todayStr || g_todayStr || '');
  const active = String(window.__activeDateStr || activeDateStr || '');
  const tm = today.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  const todayKey = tm ? +tm[3] * 10000 + +tm[2] * 100 + +tm[1] : 0;
  const picker = document.getElementById('grafiks-monthPicker');
  const canPrev = !!picker && picker.selectedIndex > 0;
  const canNext = !!picker && picker.selectedIndex < picker.options.length - 1;
  const title = months[monthIdx].charAt(0).toUpperCase() + months[monthIdx].slice(1) + ' ' + year;
  const chev = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  let html = '<div class="mc-head">'
    + '<span class="mc-title">' + title + '</span>'
    + (today && active !== today ? '<button type="button" class="mc-today" onclick="miniCalGoToday()">\u0160odien</button>' : '')
    + '<button type="button" class="mc-nav" aria-label="Iepriek\u0161\u0113jais m\u0113nesis" onclick="miniCalPrevMonth()"' + (canPrev ? '' : ' disabled') + '>' + chev('M15 5l-7 7 7 7') + '</button>'
    + '<button type="button" class="mc-nav" aria-label="N\u0101kamais m\u0113nesis" onclick="miniCalNextMonth()"' + (canNext ? '' : ' disabled') + '>' + chev('M9 5l7 7-7 7') + '</button>'
    + '</div><div class="mc-grid" role="grid">';
  ['P','O','T','C','P','S','Sv'].forEach(function (d, i) {
    html += '<div class="mc-wd' + (i >= 5 ? ' is-weekend' : '') + '" aria-hidden="true">' + d + '</div>';
  });
  for (let i = 0; i < startOffset; i++) html += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = pad(d) + '.' + pad(monthIdx + 1) + '.' + year;
    const wd = (startOffset + d - 1) % 7;
    const key = year * 10000 + (monthIdx + 1) * 100 + d;
    let cls = 'mc-day';
    const holiday = MinkaLvHolidays.get(dateStr);
    if (wd >= 5 || (holiday && holiday.free)) cls += ' is-weekend';
    if (todayKey && key < todayKey) cls += ' is-past';
    if (dateStr === today) cls += ' is-today';
    if (dateStr === active) cls += ' is-active';
    html += '<button type="button" class="' + cls + '" onclick="miniCalSelectDay(\'' + dateStr + '\')"'
      + (dateStr === active ? ' aria-current="date"' : '') + '>' + d + '</button>';
  }
  html += '</div>';
  pop.innerHTML = html;
}

// "Šodien": also switches the month when today is in another one.
function miniCalGoToday() {
  const today = String(window.__g_todayStr || g_todayStr || '');
  const m = today.match(/^\d{2}\.(\d{2})\.(\d{4})$/);
  const picker = document.getElementById('grafiks-monthPicker');
  if (m && picker) {
    const names = ['JANV\u0100RIS','FEBRU\u0100RIS','MARTS','APR\u012aLIS','MAIJS','J\u016aNIJS','J\u016aLIJS','AUGUSTS','SEPTEMBRIS','OKTOBRIS','NOVEMBRIS','DECEMBRIS'];
    const want = names[+m[1] - 1] + ' ' + m[2];
    const idx = Array.prototype.findIndex.call(picker.options, o => String(o.value).toUpperCase().trim() === want);
    if (idx >= 0 && idx !== picker.selectedIndex) { picker.selectedIndex = idx; g_changeMonth(); }
  }
  miniCalSelectDay(today);
}

function miniCalSelectDay(dateStr) {
  // The popup goes at once: its closing animation must not run under the held
  // day switch (the page is frozen while the switch is held).
  closeMiniCal(true);
  g_selectDayHeld(dateStr);
}

function miniCalPrevMonth() {
  var picker = document.getElementById('grafiks-monthPicker');
  if (!picker || picker.selectedIndex <= 0) return;
  picker.selectedIndex--;
  g_changeMonth();
  setTimeout(renderMiniCal, 80);
}

function miniCalNextMonth() {
  var picker = document.getElementById('grafiks-monthPicker');
  if (!picker || picker.selectedIndex >= picker.options.length - 1) return;
  picker.selectedIndex++;
  g_changeMonth();
  setTimeout(renderMiniCal, 80);
}

document.addEventListener('click', function(e) {
  var pop = document.getElementById('miniCalPopup');
  var btn = document.getElementById('miniCalBtn');
  if (pop && pop.style.display !== 'none') {
    if (!pop.contains(e.target) && btn && !btn.contains(e.target)) {
      closeMiniCal();
    }
  }
});

document.addEventListener('mouseover', function(e) {
  var pin = e.target && e.target.closest ? e.target.closest('.shift-stop-pin[data-stop-key]') : null;
  if (pin) showShiftStopPopover(pin);
});

document.addEventListener('click', function(e) {
  var pin = e.target && e.target.closest ? e.target.closest('.shift-stop-pin[data-stop-key]') : null;
  if (pin) {
    e.preventDefault();
    e.stopPropagation();
    showShiftStopPopover(pin);
    return;
  }
  var stopPopover = document.getElementById('shift-stop-popover');
  if (stopPopover && !stopPopover.hidden && !stopPopover.contains(e.target)) {
    hideShiftStopPopover();
  }
}, true);

document.addEventListener('mouseout', function(e) {
  var pin = e.target && e.target.closest ? e.target.closest('.shift-stop-pin[data-stop-key]') : null;
  if (pin && (!e.relatedTarget || !pin.contains(e.relatedTarget))) scheduleHideShiftStopPopover();
});

document.addEventListener('focusin', function(e) {
  var pin = e.target && e.target.closest ? e.target.closest('.shift-stop-pin[data-stop-key]') : null;
  if (pin) showShiftStopPopover(pin);
});

document.addEventListener('focusout', function(e) {
  var pin = e.target && e.target.closest ? e.target.closest('.shift-stop-pin[data-stop-key]') : null;
  if (pin) scheduleHideShiftStopPopover();
});

window.addEventListener('resize', function() {
  if (typeof window.g_sizeMonthPicker === 'function') window.g_sizeMonthPicker();
  var pop = document.getElementById('miniCalPopup');
  if (pop && pop.style.display !== 'none') positionMiniCalPopup();
  if (typeof hideShiftStopPopover === 'function') hideShiftStopPopover();
});

// Host layout state (radio open/closed, its height). The host calls this
// directly in the same task in which it resizes the iframe, so the class flip
// and the size change land in one style/layout pass; postMessage is the
// fallback. No synthetic 'resize': the real one fires when the frame resizes.
// Fade-through: one shared fade for the card list (the mood card
// and section labels live inside it) plus the body-level charm portals.
// 'out' runs over the last 80 ms of the radio reveal; the host's settle then
// re-lays the calendar once while nothing is visible and calls 'in' (120 ms).
// opacity only — no per-card work, no overlay, clicks are never blocked.
var __fadeState = 'in', __fadeAnims = [], __fadeGuard = 0, __ptrDown = false;
// Dim floor: 0 = full fade-through (read as a blink), ~0.3 = the cards only dim while they re-lay.
var __fadeFloor = 0.3;
document.addEventListener('pointerdown', function () { __ptrDown = true; }, true);
document.addEventListener('pointerup', function () { __ptrDown = false; }, true);
document.addEventListener('pointercancel', function () { __ptrDown = false; }, true);
window.__minkaCardsFade = function (dir, ms) {
  var list = document.getElementById('grafiks-list');
  if (!list) return false;
  var reduce = false; try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_e) {}
  var targets = [list].concat(Array.prototype.slice.call(document.querySelectorAll('.mk-card-addon-portal')));
  // 'in' ramps back from wherever the dim currently is: the host's reflow
  // may land before the 'out' ramp has reached its floor, and snapping down
  // to the floor first would read as a blink. Read before the running
  // animations are cancelled (their effect is what is being measured); the
  // style pass this costs is one the caller is about to force anyway.
  if (dir !== 'out' && __fadeState === 'out' && !reduce && !document.hidden) {
    targets.forEach(function (el) {
      var portal = el !== list, v = __fadeFloor;
      try {
        var cs = getComputedStyle(el);
        var m = portal ? /opacity\(([\d.]+)\)/.exec(cs.filter || '') : null;
        v = portal ? (m ? parseFloat(m[1]) : 1) : parseFloat(cs.opacity);
      } catch (_e) {}
      el.__mkFadeFrom = (v >= 0 && v <= 1) ? v : __fadeFloor;
    });
  }
  __fadeAnims.forEach(function (a) { try { a.onfinish = a.oncancel = null; a.cancel(); } catch (_e) {} }); __fadeAnims = [];
  clearTimeout(__fadeGuard); __fadeGuard = 0;
  if (dir === 'out') {
    // Skip the cosmetic part while the user is pressing on the calendar or the tab is hidden.
    if (reduce || document.hidden || __ptrDown) { __fadeState = 'in'; targets.forEach(function (el) { if (el === list) el.style.opacity = ''; else el.style.filter = ''; }); return false; }
    __fadeState = 'out';
    // Portal clones carry opacity:1 !important (card-addons.css), so they fade through filter:opacity() instead.
    targets.forEach(function (el) { var portal = el !== list; __fadeAnims.push(el.animate(portal ? [{ filter: 'opacity(1)' }, { filter: 'opacity(' + __fadeFloor + ')' }] : [{ opacity: 1 }, { opacity: __fadeFloor }], { duration: ms || 80, easing: 'ease-in', fill: 'forwards' })); });
    // Safety: never leave the calendar invisible if no layout call follows.
    __fadeGuard = setTimeout(function () { if (__fadeState === 'out') window.__minkaCardsFade('in', 120); }, 700);
    return true;
  }
  // 'in': from the live dim value (read above) back to full, only if we actually dimmed.
  var wasOut = __fadeState === 'out';
  __fadeState = 'in';
  targets.forEach(function (el) {
    var portal = el !== list;
    if (!wasOut || reduce || document.hidden) return;
    var from = typeof el.__mkFadeFrom === 'number' ? el.__mkFadeFrom : __fadeFloor; el.__mkFadeFrom = undefined;
    // Pin the current value as the base first: cancelling the forwards-filled
    // 'out' animation otherwise shows one frame at full opacity before the
    // 'in' animation takes effect (a visible flash at the very swap).
    if (portal) el.style.filter = 'opacity(' + from + ')'; else el.style.opacity = String(from);
    var a = el.animate(portal ? [{ filter: 'opacity(' + from + ')' }, { filter: 'opacity(1)' }] : [{ opacity: from }, { opacity: 1 }], { duration: ms || 120, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = a.oncancel = function () { if (portal) el.style.filter = ''; else el.style.opacity = ''; try { a.cancel(); } catch (_e) {} };
    __fadeAnims.push(a);
  });
  return wasOut;
};
window.__minkaHostLayout = function(data, applyHost) {
  data = data || {};
  var root = document.documentElement;
  var changed = root.classList.contains('host-radio-open') !== !!data.radioVisible;
  root.classList.toggle('host-radio-open', !!data.radioVisible);
  if (changed && window.__minkaSideFaces) { try { window.__minkaSideFaces(); } catch (_e) {} }
  // Only the roster reads these. A custom property changed on :root is
  // inherited by everything, so it used to cost a style pass over the whole
  // document (the closed night overlay included) each time the radio moved.
  var list = document.getElementById('grafiks-list') || root;
  list.style.setProperty('--host-radio-h', String(Math.max(0, data.radioHeight || 0)) + 'px');
  list.style.setProperty('--host-btnbar-h', String(Math.max(0, data.buttonBarHeight || 0)) + 'px');
  if (typeof applyHost === 'function') applyHost();   // the host's own resize, so one layout covers both
  // Decorations (add-on sizes, charm portals) move with the cards, in this
  // very frame, instead of catching up a frame or two later.
  if (changed && window.MinkaCardAddons && typeof window.MinkaCardAddons.syncNow === 'function') {
    try { window.MinkaCardAddons.syncNow(); } catch (_e) {}
  }
  // The mood card too, in this pass, instead of 120-180 ms later in view.
  if (typeof applyHost === 'function' && typeof window.__minkaMoodHostLayout === 'function') {
    try { window.__minkaMoodHostLayout(); } catch (_e) {}
  }
  requestAnimationFrame(function(){
    var pop = document.getElementById('miniCalPopup');
    if (pop && pop.style.display !== 'none') positionMiniCalPopup();
  });
};
window.addEventListener('message', function(e) {
  if (e.origin !== window.location.origin || e.source !== window.parent) return;
  if (!e || !e.data || e.data.type !== 'hostLayoutChanged') return;
  window.__minkaHostLayout(e.data);
});

/* Keyboard focus in a card's coffee control: .mk-coffee-kbd on the card. The
   card styles used to ask :has(.mk-mid-coffee :focus-visible), and that one
   selector made every style change anywhere on the page re-check all cards
   (~9 ms each, every live tick of the clock). Same look, set from here. */
(function () {
  function card(el) { return el && el.closest ? el.closest('.card') : null; }
  document.addEventListener('focusin', function (e) {
    var t = e.target, c = card(t);
    if (!c || !t.closest('.mk-mid-coffee')) return;
    var kbd = false;
    try { kbd = t.matches(':focus-visible'); } catch (_e) {}
    if (kbd && !c.classList.contains('mk-coffee-kbd')) c.classList.add('mk-coffee-kbd');
  }, true);
  document.addEventListener('focusout', function (e) {
    var c = card(e.target);
    if (!c || !c.classList.contains('mk-coffee-kbd')) return;
    var next = e.relatedTarget;
    if (next && next.closest && next.closest('.mk-mid-coffee') && card(next) === c) return;
    c.classList.remove('mk-coffee-kbd');
  }, true);
})();
