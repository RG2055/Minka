/* Corridor (the desktop calendar's view; css/page/corridor.css). The mood card stands in the middle, close and
   full size; the radiographers line the left wall and the radiologists the right one, as in the
   header, gently turned toward it (22°), the far end going back. Each card gets one transform
   (compositor only), as in radio-coverflow.js. Pointing at a card turns it to face you and
   springs it forward. Not while the radio's Cover Flow is open; a screen too small for the walls
   (cards under the usual size, more than three rows) keeps the usual grid. */
(function () {
  'use strict';
  var root = document.documentElement;
  if (root.classList.contains('mk-mobile-shell') || window.MINKA_APP === 'rad') return;   // RG only: /rad keeps its own layout
  var list = document.getElementById('grafiks-list');
  if (!list) return;
  try { localStorage.removeItem('mkCorridor'); } catch (_e) {}   // the old trial's switch: the corridor is simply the view now

  var ANGLE = 22, GAP = 14, P = 1300, frame = 0;   // P: the list's perspective (corridor.css)
  var cos = Math.cos(ANGLE * Math.PI / 180), sin = Math.sin(ANGLE * Math.PI / 180);
  // The chosen card layout (card-layout.js): the walls' angle, or none for the usual grid.
  function layout() { return window.MkCardLayout ? window.MkCardLayout.current() : null; }
  var header = document.getElementById('minkaBarWrap');

  function active() { var l = layout(); return !root.classList.contains('host-radio-open') && list.classList.contains('grid-view') && !(l && l.angle == null); }
  function cardsOf(kind) {
    var label = list.querySelector('.cards-section-label-' + kind);
    var section = label && label.closest('.cards-section');
    return section ? [].slice.call(section.querySelectorAll('.card.mk-mid-card:not(.rg-feedback-card)')) : [];
  }
  var tooSmallAt = '', NAT = 140;
  function setProp(el, k, v) { if (el && el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); }
  function remProp(el, k) { if (el && el.style.getPropertyValue(k)) el.style.removeProperty(k); }
  function clear() {
    root.classList.remove('mk-corridor');
    list.querySelectorAll('.card.mk-mid-card').forEach(function (c) {
      ['--cs', '--cs-nat', '--csk', '--cor-x', '--cyo', '--cz', '--cry', '--crx', '--crz', '--cin', '--chz', '--chry', '--cor-mty', 'z-index'].forEach(function (p) { c.style.removeProperty(p); });
    });
    list.querySelectorAll('.cards-section-label').forEach(function (l) { l.style.removeProperty('--lx'); l.style.removeProperty('--ly'); });
  }
  // The strip, headings and mood card as last measured. Measuring forces the whole page's layout
  // in the middle of a day switch (the cards are still being dressed): the switch itself reuses
  // these, and the frame after it measures again (nothing moves unless a size really changed).
  var geo = null;
  // its height settles after the switch (the note, the counts): placed again, measured afresh
  var moodSeen = null, moodH0 = 0, moodRO = window.ResizeObserver ? new ResizeObserver(function (entries) {
    var e = entries[entries.length - 1], box = e.borderBoxSize && e.borderBoxSize[0], h = box ? box.blockSize : e.contentRect.height;
    if (moodH0 && Math.abs(h - moodH0) < 0.5) return;
    moodH0 = h;
    geo = null; schedule();
  }) : null;
  function measure() {
    // the strip of the list really seen: under the header, above the dock
    // (the host already ends this frame above its dock, --calendar-bottom: a further 100 px "for the dock" left an
    // empty band under the walls and made every card smaller); the list's last 22 px fade out (its mask): end above
    var L = list.getBoundingClientRect(), top = L.top, bottom = Math.min(L.bottom - 26, window.innerHeight - 8);
    if (header) { var H = header.getBoundingClientRect(); if (H.bottom > top) top = H.bottom; }
    // nothing to measure (a dialog over the calendar, the list hidden): leave the cards as they are,
    // else they shrink to the smallest size and the look editor copies a squashed card
    if (!L.width || bottom - top < 240 || list.clientWidth < 600) return null;
    var mood = list.querySelector('.rg-feedback-card');
    return {
      iw: window.innerWidth, ih: window.innerHeight,
      vis: bottom - top, w: list.clientWidth, below: L.bottom - bottom,
      base: top - L.top,   // the seen strip's top in the list's own box (the corridor's place does not follow its scrolling)
      moods: {}, moodHalf: mood ? mood.offsetWidth / 2 : 0,
      // room for the wall's heading: its real height (icon included) and a gap, so neither the heading
      // nor a card lifted under the pointer covers the other
      LABEL: [].slice.call(list.querySelectorAll('.cards-section-label')).reduce(function (m, l) { return Math.max(m, l.offsetHeight); }, 30) + 14
    };
  }
  function place(fast) {
    frame = 0;
    rests = null; hot = null;
    var was = root.classList.contains('mk-corridor');
    var size = window.innerWidth + 'x' + window.innerHeight;
    // a window found too short or narrow for the walls keeps the usual grid until its size changes
    // (trying again at once would flip the page between the two on every call)
    if (!active() || tooSmallAt === size) { if (was) { clear(); if (window.__minkaScheduleMoodSectionLayout) window.__minkaScheduleMoodSectionLayout(); } return; }
    var l = layout();
    if (l && l.angle !== ANGLE) { ANGLE = l.angle; cos = Math.cos(ANGLE * Math.PI / 180); sin = Math.sin(ANGLE * Math.PI / 180); }
    if (!was) root.classList.add('mk-corridor');
    if (!was && window.__minkaScheduleMoodSectionLayout) window.__minkaScheduleMoodSectionLayout();
    var g = fast === true && geo && geo.iw === window.innerWidth && geo.ih === window.innerHeight ? geo : (geo = measure());
    // no room for the walls: the usual grid, not the corridor's class with nothing placed (every
    // card then stood in one spot, on top of each other)
    // (a hidden list, under a dialog: the cards stay as they are, measure() says why)
    if (!g) {
      if (!list.getBoundingClientRect().width) return;
      tooSmallAt = size;
      clear(); if (window.__minkaScheduleMoodSectionLayout) window.__minkaScheduleMoodSectionLayout();
      return;
    }
    var vis = g.vis, w = g.w, base = g.base, LABEL = g.LABEL;
    var cy = base + vis / 2;
    // The mood card keeps its own size (scaling it upsets its own layout of the pills and the
    // orbit); a card taller than the strip starts at the strip's top instead of being centred.
    // the mood card is taller on a day still to come (its "rate it later" note): its height as last
    // measured for that kind of day
    // (mood-feedback.js futureDay; its class is set only after this)
    var mood = list.querySelector('.rg-feedback-card'), day = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(window.__activeDateStr || '')), now = new Date();
    if (now.getHours() < 8) now.setDate(now.getDate() - 1);
    var live = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    var kind = day && day[3] + '-' + day[2] + '-' + day[1] > live ? 'note' : 'plain';
    // the height its ResizeObserver last reported (offsetHeight here forced the page's layout mid-switch)
    if (g.moods[kind] == null) g.moods[kind] = mood ? (mood === moodSeen && moodH0 ? Math.round(moodH0) : mood.offsetHeight) : 0;
    setProp(list, '--cor-cy', cy.toFixed(1) + 'px');
    if (moodRO && mood && mood !== moodSeen) { if (moodSeen) moodRO.unobserve(moodSeen); moodRO.observe(mood); moodSeen = mood; moodH0 = 0; }
    // a chosen layout may draw the mood card larger or smaller (one scale), or not at all: the walls
    // then come closer to the middle (card-layout.js)
    var ms = l && l.mood === false ? 0 : (l && l.moodScale || 1);
    // grow: the game in the mood's place asks for a wider middle, down to this scale when the walls
    // would not fit (card-layout.js); the mood card itself keeps its height
    var grow = l && l.grow || 0;
    var moodH = g.moods[kind] * (grow || ms), moodHalf = g.moodHalf * ms;
    // on whole pixels (the user: it looked blurry): the card is its own layer, centred by -50 % of an odd height
    var mcy = base + moodH / 2 + 4, mh = Math.round(g.moods[kind] || 0);   // (the height as kept for this kind of day: steady while the card is being redrawn)
    // Its top edge, a whole pixel (corridor.css places the card by it and by no transform: inside the corridor's
    // perspective a transformed card is a layer of its own, drawn through the 3D pipeline, and with half of 423.8 px
    // as its shift every letter, icon and line in it fell between the screen's pixels: soft and faded on a 1x monitor,
    // the user's "fuzzy, blurry". Placed plainly it is painted with the page, on the pixels.)
    var dp = window.devicePixelRatio || 1;   // (a whole pixel of the screen: at 125 % Windows scaling that is 0.8 px)
    var mty = (Math.round((mcy - mh * (ms || 1) / 2) * dp) / dp).toFixed(3) + 'px';
    if (mood) setProp(mood, '--cor-mty', mty);
    else setProp(list, '--cor-mty', mty);
    // The wall runs from beside the mood card to the list's edge. Its nearest (outer) card stands
    // at the screen's depth and the others go back into it, so the wall's width is exactly what it
    // takes on screen: cards as large as the usual grid's fit beside the mood card.
    // Measured as drawn (perspective P, origin at the list's centre): the far cards go back into
    // the screen and are drawn nearer the middle, the nearest card's outer edge comes forward and is
    // drawn further out. A wall of cols cards of this size fits when, on screen, its inner edge stays
    // clear of the mood card and its outer edge inside the list; startFor gives the room it can take.
    var gapIn = moodHalf + 16, edge = w / 2 - 6;
    function startFor(cols, size, inner) {
      var span = cols * (size + GAP) - GAP;
      var zIn = (size / 2 - span) * sin, zOut = size / 2 * sin;           // depth of the inner and outer edges
      var lo = (inner == null ? gapIn : inner) * (P - zIn) / P;            // nearest the mood it may start
      var hi = edge * (P - zOut) / P - span * cos;                         // furthest it may start
      return hi >= lo ? { lo: lo, hi: hi, span: span } : null;
    }
    function largest(cols, inner) {                                        // the largest size whose wall fits across
      var lo = 0, hi = 400;
      for (var it = 0; it < 20; it++) { var mid = (lo + hi) / 2; if (startFor(cols, mid, inner)) lo = mid; else hi = mid; }
      return lo;
    }
    // MIN: about the usual grid's card; more rows than 3: the usual grid. A chosen layout may ask
    // for other sizes, an exact number of rows and a tilt back (card-layout.js).
    var MIN = l && l.min || 140, MAX = l && l.max || 240, MAXROWS = 3, ROWS = l && l.rows || 0, TILT = l && l.tilt || 0;
    var fresh = [], tooSmall = false, walls = [];
    // The largest cards whose wall fits the strip's height; when none at the usual size does (a
    // short window), the usual size in the fewest rows — the corridor then scrolls a little.
    // inner: how near the middle the wall may start (by default beside the mood card)
    function fitWall(n, inner) {
      var rows = 0, cols = 0, size = 0, fits = [], small = [], free = 0;   // free: the largest size that fits, whatever MAX says
      for (var r = 1; r <= n; r++) {
        var c = Math.ceil(n / r), byW = largest(c, inner), byH = (vis - LABEL - (r - 1) * GAP) / r;
        // one's own layout (card-layout.js "Savs") keeps its walls with smaller cards rather than
        // turning into the grid while a slider is moved
        if (r > MAXROWS || (ROWS && r !== Math.min(ROWS, n))) continue;
        if (byW >= (l && l.own ? 96 : MIN) && byH >= MIN) { fits.push({ r: r, c: c, size: Math.min(byW, byH, MAX), wide: byW <= byH }); free = Math.max(free, Math.min(byW, byH)); }
        // nothing fits at the usual size (a short window, many people): of all the row counts, the one with the
        // largest cards that fit both ways (it fills the width as far as it can), not under 96 px
        else if (byW >= 96) small.push({ r: r, c: c, size: Math.min(byW, MAX, Math.max(96, byH)), wide: byW <= byH });
      }
      // The wall fills its width (the user: never an empty band beside it, whatever the screen): of the arrangements
      // whose cards are as wide as the wall allows (the height leaves them room), the largest; only when none is, the
      // largest at all. Arrangements under the usual size count only when none reaches it.
      var pick = function (list) { var by = function (m, f) { return !m || f.size > m.size + 0.5 ? f : m; }; return list.filter(function (f) { return f.wide; }).reduce(by, null) || list.reduce(by, null); };
      if (!fits.length && small.length) { var sm = pick(small); size = sm.size; rows = sm.r; cols = sm.c; }
      if (fits.length) {   // the largest cards that fit; between equal sizes (both at MAX), two to a row
        var best = fits.reduce(function (m, f) { return f.size > m.size + 0.5 || (Math.abs(f.size - m.size) <= 0.5 && f.c === 2 && m.c !== 2) ? f : m; });
        var wide = fits.filter(function (f) { return f.wide; }).length ? pick(fits) : null;
        if (wide) best = wide;
        size = best.size; rows = best.r; cols = best.c;
      }
      if (!rows) return null;
      var room = startFor(cols, size, inner);
      return { rows: rows, cols: cols, size: size, room: room, span: room.span, free: Math.max(free, size) };
    }
    var noMood = !!(l && l.mood === false);
    for (;;) {
    [['rg', -1], ['rd', 1]].forEach(function (side) {
      var cards = cardsOf(side[0]), s = side[1], n = cards.length;
      var label = list.querySelector('.cards-section-label-' + side[0]);
      if (!n) return;
      var f = fitWall(n);
      if (!f) { tooSmall = true; return; }
      // a short wall is centred in the room it may take; with no mood card both walls close in on
      // the middle instead of leaving it empty
      walls.push({ cards: cards, s: s, n: n, label: label, rows: f.rows, cols: f.cols, size: f.size, span: f.span, room: f.room,
        start: noMood ? f.room.lo : (f.room.lo + f.room.hi) / 2, h: LABEL + f.rows * (f.size + GAP) - GAP, free: f.free });
    });
    // No mood card: the two walls share the whole width. A wall held back by the height (its cards
    // as tall as the strip allows) moves out to its edge and the other one takes the room it leaves,
    // with larger cards: no empty band at either side (or in the middle).
    if (noMood && walls.length === 2 && !tooSmall) {
      var slack = function (wl) { return wl.room.hi - wl.room.lo; };
      var a = slack(walls[0]) >= slack(walls[1]) ? walls[0] : walls[1], b = a === walls[0] ? walls[1] : walls[0];
      if (slack(a) > 24) {
        a.start = a.room.hi;
        // a's inner edge as drawn: it lies back in the screen, so it is drawn nearer the middle than
        // its start; b may come up to 24 px short of it (past the middle when a moved far enough)
        var aIn = a.start * P / (P - (a.size / 2 - a.span) * sin);
        var g2 = fitWall(b.n, 24 - aIn);
        if (g2) b.free = Math.max(b.free, g2.free);
        if (g2 && g2.size > b.size) { b.rows = g2.rows; b.cols = g2.cols; b.size = g2.size; b.span = g2.span; b.room = g2.room; b.h = LABEL + g2.rows * (g2.size + GAP) - GAP; }
        // what is still left over goes between the two, evenly spread with the sides
        b.start = b.room.lo + Math.max(0, b.room.hi - b.room.lo) / 2;
      }
    }
      if (!grow || !tooSmall || ms <= grow) break;
      ms = Math.max(grow, ms - 0.1); moodHalf = g.moodHalf * ms; gapIn = moodHalf + 16; walls = []; tooSmall = false;
    }
    // Beside the mood card both walls stand as far from it, as drawn (the user: the gaps were uneven: a short
    // wall was centred in its own room, far off, the other close by): the gap the tighter wall gets centred in
    // its room, for both; what is left over goes to the outer side.
    var shift = 0;
    if (!noMood && walls.length === 2 && !tooSmall) {
      var zin = function (wl) { return (wl.size / 2 - wl.span) * sin; };
      var at = Math.min.apply(null, walls.map(function (wl) { return (wl.room.hi * P / (P - zin(wl)) + gapIn) / 2; }));
      walls.forEach(function (wl) { wl.start = Math.max(wl.room.lo, Math.min(wl.room.hi, at * (P - zin(wl)) / P)); });
      // (the three together were once centred in the list, the room a narrower wall leaves shared by both outer
      // sides: then the mood card stood elsewhere on every day and jumped at each day switch (the user). It stays in
      // the middle; shift is 0.)
    }
    snapSoon();
    if (window.MkCardLayout) window.MkCardLayout.moodScaleNow = ms;   // the game's box takes this width
    // The layout editor's card size slider ends where the cards stop growing in this window.
    if (window.MkCardLayout) {
      var freeNow = tooSmall ? 0 : Math.round(walls.reduce(function (m, wl) { return Math.max(m, wl.free); }, 0));
      if (window.MkCardLayout.free !== freeNow) { window.MkCardLayout.free = freeNow; window.dispatchEvent(new Event('mk-corridor-fit')); }
    }
    // walls that would hold only tiny cards (a small window): the usual grid instead
    if (tooSmall) { clear(); if (window.__minkaScheduleMoodSectionLayout) window.__minkaScheduleMoodSectionLayout(); return; }
    // Both walls start at one height, their headings on one line: the taller wall is centred in the
    // strip (or starts at its top when it does not fit) and the shorter one hangs from the same top.
    var tallest = walls.reduce(function (m, wall) { return Math.max(m, wall.h); }, 0);
    // Both walls and the mood card stand at the top of the strip, right under the day strip, always (the user: the
    // middle sat low on some days and the radio, opened, covered its bottom); what is left over lies below them.
    var wallTop = base + 4;
    // the corridor's end lies a dock's height (and the lift of a card under the pointer) below the
    // lowest card, so the last row scrolls fully above the dock instead of staying cut under it
    var end = Math.max(wallTop + tallest, moodH > vis ? base + moodH + 8 : 0) + g.below + 24;
    setProp(list, '--cor-end', end.toFixed(0) + 'px');
    walls.forEach(function (wall) {
      var cards = wall.cards, s = wall.s, label = wall.label, rows = wall.rows, cols = wall.cols, size = wall.size, span = wall.span, start = wall.start;
      // A flat wall's cards stand on the screen's own pixels: between two of them every line and letter was drawn soft.
      var dp = window.devicePixelRatio || 1, flat = !ANGLE && !TILT && !(l && l.scatter), px = function (v) { return flat ? Math.round(v * dp) / dp : v; }, dec = flat ? 4 : 1;
      if (flat) size = Math.floor(size * dp / 2) * 2 / dp;   // even, so its centre is on a pixel too
      cards.forEach(function (card, i) {
        // a new day's cards stand in place at once: switching days has no motion
        if (!card.style.getPropertyValue('--cs')) { card.classList.add('mk-cor-fresh'); fresh.push(card); }
        var row = Math.floor(i / cols), col = i % cols;   // column 0 stands next to the mood card
        var along = col * (size + GAP) + size / 2;
        setProp(card, '--cs', size.toFixed(dec) + 'px');
        // smaller than a card is drawn for: laid out at 140 px and scaled down as one piece (corridor.css),
        // so its face, names, coffee pill and decorations shrink together and nothing sticks out
        if (size < NAT) { setProp(card, '--cs-nat', NAT + 'px'); setProp(card, '--csk', (size / NAT).toFixed(4)); }
        else { remProp(card, '--cs-nat'); remProp(card, '--csk'); }
        var x = s * (start + along * cos);
        setProp(card, '--cyo', px(wallTop + LABEL + row * (size + GAP) + size / 2 - cy).toFixed(dec) + 'px');
        setProp(card, '--cz', ((along - span + size / 2) * sin).toFixed(1) + 'px');
        setProp(card, '--cry', (-s * ANGLE) + 'deg');
        if (TILT) setProp(card, '--crx', TILT + 'deg'); else remProp(card, '--crx');
        // photos on a table: each one a little turned and off its place, the same every time
        // (never past the wall's own box: a turned card's corners reach ~5 % further, so it also
        // moves that much toward the middle)
        if (l && l.scatter) {
          var h = (i * 7 + (s > 0 ? 3 : 0) + row * 5) % 11;
          setProp(card, '--crz', (h - 5) * 1.2 + 'deg');
          x = s * (start + along * cos - size * 0.05 - (h * 13) % 9);
        } else remProp(card, '--crz');
        var cxText = px(x).toFixed(dec), cx = Number(cxText);
        setProp(card, '--cor-x', cxText + 'px');
        // Pointed at it turns to face you and comes forward a little: no more than the gap between
        // cards (it never covers a neighbour), and it stays within its own wall's band, between the
        // wall's inner edge (the mood card or the other wall lies beyond) and the list's edge.
        if (l && l.scatter) {
          // A photo straightens in place. Do not write the wall position first.
          setProp(card, '--cin', '0px');
          setProp(card, '--chz', '0px');
          setProp(card, '--chry', (-s * ANGLE) + 'deg');
        } else {
          var czr = (along - span + size / 2) * sin, k = Math.min(P / (P - czr - 80), 1 + GAP * 0.6 / size), zHot = P - P / k;
          // it turns toward you only as far as its column's width (and half the gaps) allows
          var restW = size * cos * P / (P - czr), fit = (restW + GAP * 0.6) / (size * k), turn = fit >= 1 ? 0 : Math.acos(fit) * 180 / Math.PI;
          var zIn = (size / 2 - span) * sin, innerB = start * P / (P - zIn), outerB = w / 2 - 6 - s * shift, half = size / 2 * k * Math.cos(turn * Math.PI / 180);
          var lo = innerB + half, hi = outerB - half, d = s * cx * P / (P - czr);   // from where it stands (Kolāža moves it)
          d = lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, d));
          setProp(card, '--cin', (s * (d * (P - zHot) / P) - cx).toFixed(1) + 'px');
          setProp(card, '--chz', (zHot - czr).toFixed(1) + 'px');
          setProp(card, '--chry', (-s * turn).toFixed(1) + 'deg');
        }
        var z = String(10 + col);
        if (card.style.zIndex !== z || card.style.getPropertyPriority('z-index') !== 'important') {
          card.style.setProperty('z-index', z, 'important');
        }
      });
      if (label) {
        setProp(label, '--lx', (s * (start + span / 2 * cos)).toFixed(1) + 'px');
        setProp(label, '--ly', wallTop.toFixed(1) + 'px');
      }
    });
    if (fresh.length) requestAnimationFrame(function () { requestAnimationFrame(function () {
      fresh.forEach(function (card) { card.classList.remove('mk-cor-fresh'); });
    }); });
    window.dispatchEvent(new Event('mk-corridor-placed'));   // card-layout.js: the middle's box follows the walls
  }
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(function () {
      // Only during the hidden first layout. Let Blink resolve the incoming
      // cards before measuring, and preserve synchronous subsequent switches.
      if (window.MkFrame && root.classList.contains('mk-schedule-booting') && active()) {
        if (!root.classList.contains('mk-corridor')) {
          root.classList.add('mk-corridor');
          if (window.__minkaScheduleMoodSectionLayout) window.__minkaScheduleMoodSectionLayout();
        }
        var pending = frame;
        window.MkFrame.fit(function () { if (frame === pending) place(); }, 1);
      } else place();
    });
  }
  // After a day switch the cards were placed from the last measurements. Measuring again in that
  // same frame forced a whole extra layout before the new day could be painted; once the browser has
  // laid the frame out (js/mk-frame.js) measuring costs nothing. Only a size that really changed places
  // the cards again.
  var verifyT = 0;
  /* The mood card on whole pixels (the user: it looked blurry): it is a layer of its own, and half a px off it is
     drawn soft. Looked at once the frame is laid out, when reading it is free (a read inside
     place() laid the whole page out in the middle of a day switch); --cor-mx takes off what is over a whole px.
     One write, and only when it changes. */
  var snapT = 0;
  function snapSoon() {
    if (snapT) return;
    snapT = 1;
    MkFrame.measure(function () {   // js/mk-frame.js: read where the layout is already clean, written in the same frame
      snapT = 0;
      if (!root.classList.contains('mk-corridor')) return;
      // the point the cards are placed from, on a whole pixel as well
      var dp = window.devicePixelRatio || 1, at = list.getBoundingClientRect(), off = function (v) { return (Math.round(v * dp) / dp - v).toFixed(4) + 'px'; };
      var kx = off(at.left + at.width / 2), ky = off(at.top + (parseFloat(list.style.getPropertyValue('--cor-cy')) || 0));
      MkFrame.mutate(function () { setProp(list, '--cor-kx', kx); setProp(list, '--cor-ky', ky); });
      var mood = list.querySelector('.rg-feedback-card');
      if (!mood) return;
      var q = mood.getBoundingClientRect();
      var now = parseFloat(list.style.getPropertyValue('--cor-mx')) || 0, bare = q.left - now, fx = bare - Math.round(bare * dp) / dp;   // (to the screen's own pixel)
      var mx = Math.abs(fx) > 0.01 ? -fx : 0;
      // the same down the page (--cor-my): the list itself may start between two pixels of the screen (125 % scaling)
      var nowY = parseFloat(list.style.getPropertyValue('--cor-my')) || 0, bareY = q.top - nowY, fy = bareY - Math.round(bareY * dp) / dp;
      var my = Math.abs(fy) > 0.01 ? -fy : 0;
      if (Math.abs(mx - now) > 0.01 || Math.abs(my - nowY) > 0.01) MkFrame.mutate(function () { list.style.setProperty('--cor-mx', mx + 'px'); list.style.setProperty('--cor-my', my + 'px'); });
    });
  }
  function verifySoon() {
    if (verifyT) return;
    verifyT = 1;
    MkFrame.measure(function () {
      verifyT = 0;
      if (frame || !root.classList.contains('mk-corridor')) return;
      var was = geo, now = measure();
      if (!was || !now) { geo = null; schedule(); return; }
      var same = ['iw', 'ih', 'vis', 'w', 'below', 'base', 'moodHalf', 'LABEL'].every(function (k) { return Math.abs(now[k] - was[k]) < 0.5; });
      if (!same) { geo = null; schedule(); }
    });
  }

  // The card under the pointer, found from where the cards stand at rest: with :hover the card
  // that turns and comes forward slid out from under the pointer and back, shaking.
  var rests = null, hot = null;
  function setHot(card) {
    if (card === hot) return;
    var charm = (hot && hot.classList.contains('mk-addon-group-charm')) || (card && card.classList.contains('mk-addon-group-charm'));
    if (hot) hot.classList.remove('mk-cor-hot');
    hot = card;
    if (hot) hot.classList.add('mk-cor-hot');
    // a charm's copy follows its card through the 520 ms lift (card-addons.js no longer syncs on every move)
    if (charm && window.MinkaCardAddons) window.MinkaCardAddons.refreshPortals(560);
  }
  list.addEventListener('pointermove', function (e) {
    if (!root.classList.contains('mk-corridor')) return;
    // still on the lifted card itself (its coffee buttons stick out past its resting place): it stays
    if (hot && hot.contains(e.target)) return;
    if (!rests) rests = [].slice.call(list.querySelectorAll('.card.mk-mid-card:not(.rg-feedback-card)')).map(function (c) {
      return [c, c === hot ? c.__corRest || c.getBoundingClientRect() : (c.__corRest = c.getBoundingClientRect())];
    });
    var found = null;
    for (var i = rests.length - 1; i >= 0 && !found; i--) {   // the later (inner) card is drawn on top
      var r = rests[i][1];
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) found = rests[i][0];
    }
    setHot(found);
  }, { passive: true });
  list.addEventListener('pointerleave', function () { setHot(null); });
  // scrolling moves the cards under a still pointer: their resting places are read again
  list.addEventListener('scroll', function () { rests = null; setHot(null); }, { passive: true });
  // the roster is rebuilt on a day switch: placed before that frame is painted (no flying in);
  // the root's class only matters when the radio opens or closes
  list.addEventListener('rg:patched', function () {
    if (root.classList.contains('mk-schedule-booting')) { schedule(); verifySoon(); return; }
    if (frame) { cancelAnimationFrame(frame); frame = 0; } place(true); verifySoon(); });
  var radio = root.classList.contains('host-radio-open');
  new MutationObserver(function () {
    var now = root.classList.contains('host-radio-open');
    if (now !== radio) { radio = now; schedule(); }
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', schedule);
  window.addEventListener('mk-card-layout', schedule);
  schedule();
})();
