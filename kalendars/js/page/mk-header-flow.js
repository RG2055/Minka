/* RG Luminous Connected Progress (the user's design, 2026-12-04; styles: css/page/mk-header-x.css "Connected
   progress"). The shift's progress bar and the selected day read as one shape: the bar's lower edge runs down
   through two concave shoulders (cubic Béziers, tangent to the bar and to the stem) into a stem that ends round
   under the day's number.

   How it is built, so that it costs nothing and never stutters: under the day strip's own content (the labels and
   buttons stay in their own DOM) lie two still fields the full width of the strip, the luminous one (the bar's own
   gradient carried on downward, turning through the neighbouring hue to a lighter colour at the foot) and the
   neutral one (the track's tone), and over them one cover in the strip's surface colour with a hole in it: the
   drop. Nothing is ever redrawn to move the drop: the cover slides (transform, on the compositor), so the shape
   travels smoothly even while the page is busy painting the new day, and another press mid-way simply retargets
   it. The colour inside the drop is whatever the field has at that place, so it always continues the bar exactly.
   The drop is today's, always (the user: whatever day is looked at, today stays joined to the bar; the day looked
   at is simply grey, css): the shift's own day, and 00:00 to 08:00 that day and the calendar day together; on the
   last night of a month only the shift's day is in the strip, and the drop takes that one. The two days stand in
   the one colour field; which of them is looked at is told by colour alone: the luminous part of the field stands
   on that day and moves to the other when it is chosen (css). At midnight the drop opens from the one day to the
   other once (css: a transition on the hole). The drop hangs from the
   whole track, wherever the day stands: at its top it continues what is over it (the part gone left of the bar's
   end, the track's tone right of it: the luminous field is exactly as wide as the part gone, so the colour never
   claims more of the shift than has passed), and from there the light colour comes down to the day's number. The bar itself stays in view on another day too
   (css); the page does not move it then, so its length is kept true to the clock here, once a minute.

   Geometry is read once after a layout that changed it (the frame's own layout, through a ResizeObserver, so
   nothing is forced) and written only when it differs. No frame loop, no filter. Late-loaded by mk-header-x.js. */
(function () {
  'use strict';
  var doc = document, wrap = doc.getElementById('minkaBarWrap'), row = wrap && wrap.querySelector(':scope > .scroll-row');
  var bars = doc.getElementById('shift-progress-wrap'), top = doc.getElementById('hxTop');
  if (!row || !bars || !top || window.MINKA_APP === 'rad' || !window.CSS || !CSS.supports('clip-path', 'path("M0 0")') || typeof ResizeObserver !== 'function') return;
  var host = doc.createElement('div');
  host.className = 'hx-flow';
  host.setAttribute('aria-hidden', 'true');
  host.innerHTML = '<i class="hx-flow-neu"></i><i class="hx-flow-lum"></i><i class="hx-flow-cover"></i><i class="hx-flow-sel"><b></b></i><i class="hx-flow-sel"><b></b></i><i class="hx-flow-hov"><b></b></i>';
  row.insertBefore(host, row.firstChild);
  // two windows for the day looked at: one fades out where it was while the other fades in where it is (the user:
  // it does not travel, it appears and goes, smoothly; opacity alone, on the compositor)
  var cover = host.children[2], picks = [host.children[3], host.children[4]], shown = -1, used = 1, hov = host.lastChild, hovIn = hov.firstChild;
  var R = 14;                              // the shoulders' reach
  var was = {}, queued = false, ready = false, sel = [], off = null;
  var ela = bars.querySelector('.sl-ruler-elapsed'), fut = bars.querySelector('.sl-ruler-future'), pct = bars.querySelector('.sl-ruler-pct');
  function n(v) { return Math.round(v * 10) / 10; }
  // a shoulder: from the bar's lower edge at x (y 1 in the field) round into the stem at sx, r deep; and back up
  function side(x, sx, r) { return 'V1C' + n(sx + (x - sx) * .4) + ' 1 ' + n(sx) + ' ' + n(1 + r * .4) + ' ' + n(sx) + ' ' + n(1 + r); }
  function rise(sx, x, r) { return 'V' + n(1 + r) + 'C' + n(sx) + ' ' + n(1 + r * .4) + ' ' + n(sx + (x - sx) * .4) + ' 1 ' + n(x) + ' 1'; }
  function put(el, prop, v) { var key = prop + (el === bars ? 'b' : ''); if (was[key] !== v) { was[key] = v; el.style.setProperty(prop, v); } }
  // a drop as a window: the shoulders, the stem (sw wide, from x = R), the foot; l, r: the foot's corners (0 on a
  // side where it stands against another drop: the two then have one unbroken lower edge)
  function windowPath(sw, sd, l, r) {
    return 'path("M0 -2' + side(0, R, R) + 'V' + n(sd - l) + 'A' + n(l) + ' ' + n(l) + ' 0 0 0 ' + n(R + l) + ' ' + sd
      + 'H' + n(R + sw - r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 0 ' + n(R + sw) + ' ' + n(sd - r) + rise(R + sw, 2 * R + sw, R) + 'V-2Z")';
  }
  // a drop for a day whose cell is la..rb, beside the drops in `near` ([left edge, right edge] each): where it
  // meets one it goes on into it, over that drop's round corner, and has no corner of its own there, so there is
  // neither a gap nor a notch between them (its field is the same as that drop's there, so nothing shows)
  function fit(la, rb, near) {
    var l = 13, r = 13;
    near.forEach(function (q) { if (q && Math.abs(la - q[1]) < 2) { la = q[1] - 15; l = 0; } if (q && Math.abs(rb - q[0]) < 2) { rb = q[0] + 15; r = 0; } });   // (15: over the other drop's own round corner, which would be a notch between them)
    return { a: la, w: n(rb - la), l: l, r: r };
  }
  // (state goes on the small box of the fields, not on the strip: a class there restyles every day in it)
  function cls(el, name, on) { var key = name + (el === bars ? 'b' : ''); if (was[key] !== on) { was[key] = on; el.classList.toggle(name, on); } }
  function draw() {
    queued = false;
    var R0 = row.getBoundingClientRect();
    if (!R0.width) return;
    var k = row.offsetWidth ? R0.width / row.offsetWidth : 1, W = R0.width / k;
    var box = function (el) { var q = el && el.getBoundingClientRect(); return q && q.width ? { l: (q.left - R0.left) / k, r: (q.right - R0.left) / k, b: (q.bottom - R0.top) / k } : null; };
    // the part gone: its box is watched (the page gives the bar its length after this first reading, and moves it
    // every minute; read too early the drop took today for a day beyond it: the user)
    if (!ela || !ela.isConnected) ela = bars.querySelector('.sl-ruler-elapsed');
    if (ela && seen !== ela) { if (seen) grow.unobserve(seen); seen = ela; grow.observe(ela); }
    var gone = box(ela), xp = gone ? gone.r : 0;
    // where the percent stands from the bar's end (taken only when the page has placed it there)
    if (gone && pct && !top.classList.contains('is-other-day')) { var o = (pct.getBoundingClientRect().left - R0.left) / k - xp; if (o > -90 && o < 30) off = o; }
    // today: the night capsule's two days 00:00 to 08:00, the shift's own day otherwise
    var first = row.querySelector('.pill.hx-bridge') || row.querySelector('.pill.today-pill');
    var last = first && first.classList.contains('hx-bridge') && row.querySelector('.pill.hx-bridge-next') || first;
    var A = box(first), B = box(last), view = box(doc.getElementById('grafiks-scroller'));
    var day = A && B && view && A.l >= view.l - 1 && B.r <= view.r + 1;
    // every drop is as wide as its day's cell (half the gap to the next day on each side), so drops of neighbouring
    // days meet exactly
    if (was.gapAt !== W + '|' + (first && first.parentNode.children.length)) {
      was.gapAt = W + '|' + (first && first.parentNode.children.length);
      var two = doc.querySelectorAll('#grafiks-scroller .pill'), p0 = two.length > 1 ? box(two[0]) : null, p1 = p0 ? box(two[1]) : null;
      half = p0 && p1 ? Math.max(0, (p1.l - p0.r) / 2) : 1;
    }
    sel = day ? [first, last] : [];
    cls(host, 'is-flow-day', !!day);
    put(host, '--hxf-w', n(Math.max(xp, 1)) + 'px');
    put(bars, '--hxf-w', n(Math.max(xp, 1)) + 'px');   // (the track carries the same field: css)
    if (was.W !== W) { was.W = W; picks[0].firstChild.style.width = picks[1].firstChild.style.width = hovIn.style.width = n(W) + 'px'; }
    if (day) {
      var a = A.l - half, b = B.r + half, w = n(b - a), depth = n(Math.max(A.b, B.b) + 4), c = (a + b) / 2, rb = Math.min(w / 2, 13);   // the foot's corners as the mood card's month bars have them (the user), not a half circle
      // the hole in the cover (the cover is two strips wide, the hole in its middle): the shoulders, the stem, the foot.
      // The field starts a pixel under the bar and the hole higher still, so no edge of the cover lies on the joint.
      var x1 = W + w / 2, x0 = W - w / 2, hole = W + '|' + w + '|' + depth;
      if (was.hole !== hole) {
        was.hole = hole;
        cover.style.clipPath = 'path(evenodd, "M0 -4H' + n(2 * W) + 'V70H0Z M' + n(x1 + R) + ' -2' + side(x1 + R, x1, R) + 'V' + n(depth - rb) + 'A' + n(rb) + ' ' + n(rb) + ' 0 0 1 ' + n(x1 - rb) + ' ' + depth
          + 'H' + n(x0 + rb) + 'A' + n(rb) + ' ' + n(rb) + ' 0 0 1 ' + n(x0) + ' ' + n(depth - rb) + rise(x0, x0 - R, R) + 'V-2Z")';
      }
      if (was.c !== c) { was.c = c; cover.style.transform = 'translateX(' + n(c) + 'px)'; }
      mine = [a, b];
      put(host, '--hxf-cx', n(c) + 'px');   // where today's drop is, for the other drops' fields (css: they turn from its colour to their own)
      put(host, '--hxf-hw', n(w / 2) + 'px');
      // where the light stands in the drop: on the day looked at when it is one of the drop's, on the calendar day
      // otherwise (css moves it there: a transition on the length itself)
      var on = row.querySelector('.pill.active'), G = on === first ? A : B, g = n((G.l + G.r) / 2) + 'px';
      put(host, '--hxf-g', g);
      put(bars, '--hxf-g', g);
      cls(row, 'is-flow-two', last !== first);   // 00:00 to 08:00: the shift's day and the calendar day
    } else mine = null;
    // the day looked at, when it is not today: a drop that continues the bar at its top and turns to the track's
    // tone on the way down (css), so it joins whatever stands over it. A window (this shape) over a still field
    // that is moved back by as much as the window is moved on, so the field stays where the page is. Its field is today's own field with the track's tone coming in over it, gradually,
    // away from today's drop (css): beside today the one colour turns into the other with no edge between them.
    // public holidays: the same form turned over, rising from the strip's lower edge (the user), one for a run of
    // holidays that follow each other; still, drawn again only when the month or the strip's width changes. Today's
    // own days are left to today's drop.
    var hk = W + '|' + (first ? first.id : '') + '|' + (last ? last.id : '') + '|' + (view ? doc.querySelectorAll('#grafiks-scroller .pill.holiday-pill').length + ':' + (doc.querySelector('#grafiks-scroller .pill') || {}).id : '');
    if (was.hol !== hk) {
      was.hol = hk;
      [].forEach.call(host.querySelectorAll('.hx-flow-hol'), function (el) { el.remove(); });
      var run = null, runs = [];
      [].forEach.call(doc.querySelectorAll('#grafiks-scroller .pill'), function (p) {
        if (p.classList.contains('holiday-pill') && p !== first && p !== last) { if (run) run[1] = p; else runs.push(run = [p, p]); } else run = null;
      });
      runs.forEach(function (q) {
        var a0 = box(q[0]), b0 = box(q[1]);
        if (!a0 || !b0) return;
        var w = n(b0.r + half - (a0.l - half)), el = doc.createElement('i'), T = 19, H = 46, rt = 12, e = 10;   // the top just over the numbers, the lower edge the strip's own
        el.className = 'hx-flow-hol';
        el.style.left = n(a0.l - half - e) + 'px';
        el.style.backgroundSize = n(W) + 'px 100%';                      // (its colour is a field in the strip's own coordinates)
        el.style.backgroundPosition = n(-(a0.l - half - e)) + 'px 0';
        el.style.width = n(w + 2 * e) + 'px';
        el.style.clipPath = 'path("M0 48V' + H + 'C' + n(e * .6) + ' ' + H + ' ' + e + ' ' + n(H - e * .4) + ' ' + e + ' ' + (H - e) + 'V' + (T + rt) + 'A' + rt + ' ' + rt + ' 0 0 1 ' + (e + rt) + ' ' + T
          + 'H' + n(e + w - rt) + 'A' + rt + ' ' + rt + ' 0 0 1 ' + n(e + w) + ' ' + (T + rt) + 'V' + (H - e) + 'C' + n(e + w) + ' ' + n(H - e * .4) + ' ' + n(e + w + e * .4) + ' ' + H + ' ' + n(w + 2 * e) + ' ' + H + 'V48Z")';
        host.insertBefore(el, picks[0]);
      });
    }
    var S = row.querySelector('.pill.active'), Q = S && S !== first && S !== last ? box(S) : null;
    if (Q && view && Q.l >= view.l - 1 && Q.r <= view.r + 1) {
      var f = fit(Q.l - half, Q.r + half, [mine]), sd = n(Q.b + 4), sx = n(f.a - R), at = sx + '|' + f.w + '|' + sd + '|' + f.l + '|' + f.r;
      picked = [f.a, f.a + f.w];
      if (was.at !== at) {
        was.at = at;
        var el = picks[used = 1 - used];
        el.style.width = n(f.w + 2 * R) + 'px';
        el.style.clipPath = windowPath(f.w, sd, f.l, f.r);
        el.style.transform = 'translateX(' + sx + 'px)';
        el.firstChild.style.transform = 'translateX(' + (-sx) + 'px)';
        el.classList.toggle('is-hol', S.classList.contains('holiday-pill'));   // (a holiday: its drop turns to the holidays' colour, not to grey)
        if (shown >= 0 && shown !== used) picks[shown].classList.remove('is-on');
        el.classList.add('is-on');
        shown = used;
      }
    } else {
      picked = null;
      was.at = '';
      if (shown >= 0) { picks[shown].classList.remove('is-on'); shown = -1; }
    }
    // what stood under the pointer was measured against the drops as they were (it may lean on a drop that has
    // gone): it goes. When it is the very day that has just been chosen, the chosen day's own drop takes its place
    // in the same frame, neither of them fading (css .hx-flow-snap, for this one frame), so nothing is seen to blink
    // and no old shape is left behind (it was kept, and stood there as a box: the user).
    if (was.over) {
      if (was.over === S) { host.classList.add('hx-flow-snap'); requestAnimationFrame(function () { requestAnimationFrame(function () { host.classList.remove('hx-flow-snap'); }); }); }
      was.over = null;
      cls(host, 'is-flow-over', false);
    }
    if (!ready) { ready = true; requestAnimationFrame(function () { host.classList.add('hx-flow-ready'); bars.classList.add('hx-flow-ready'); }); }   // the first shape stands at once; after it it travels
  }
  // after the coming layout, before its paint (reading there is free); many calls in a frame are one
  function sync() {
    // another day is shown: the page leaves the bar as it was, so its length follows the clock here (the shift is
    // 08:00 to 08:00); written before the layout the reading waits for
    if (top.classList.contains('is-other-day') && (ela = ela && ela.isConnected ? ela : bars.querySelector('.sl-ruler-elapsed'))) {
      var now = typeof window.__minkaNow === 'function' ? window.__minkaNow() : new Date(), from = new Date(now);
      from.setHours(8, 0, 0, 0);
      if (now < from) from.setDate(from.getDate() - 1);
      var p = Math.max(0, Math.min(1, (now - from) / 864e5)), w = (p * 100).toFixed(2) + '%';
      if (was.p !== w) {
        was.p = w;
        ela.style.width = w;
        fut = bars.querySelector('.sl-ruler-future'); pct = bars.querySelector('.sl-ruler-pct');
        if (fut) fut.style.left = w;
        if (pct) { pct.textContent = Math.round(p * 100) + '%'; if (off != null) pct.style.left = n(row.offsetWidth * p + off) + 'px'; }
      }
    } else was.p = '';
    if (queued) return;
    queued = true;
    var ro = new ResizeObserver(function () { ro.disconnect(); draw(); });
    ro.observe(doc.documentElement);
  }
  var seen = null, grow = new ResizeObserver(sync), half = 1, mine = null, picked = null;
  wrap.classList.add('has-flow');
  row.classList.add('hx-flow-on');
  new ResizeObserver(sync).observe(row);
  var view = doc.getElementById('grafiks-scroller');
  if (view) {
    view.addEventListener('scroll', sync, { passive: true });
    // the pointer over today: the shape itself a step lighter (css .is-flow-hot). Over another day: that day at once
    // in the drop's own form (the user), a quiet one hanging from the bar: a second window over its own still field,
    // set in place without travelling. Two boxes are read, in an event, when nothing is waiting to be laid out.
    var hot = function (e) {
      var p = e.type === 'mouseover' && e.target.closest && e.target.closest('.pill'), on = !!p && sel.indexOf(p) >= 0;
      cls(host, 'is-flow-hot', on);
      cls(bars, 'is-flow-hot', on);
      var ghost = !!p && !on && !p.classList.contains('active');
      if (ghost && was.over !== p) {
        var R0 = row.getBoundingClientRect(), q = p.getBoundingClientRect(), k = row.offsetWidth ? R0.width / row.offsetWidth : 1;
        var f = fit((q.left - R0.left) / k - half, (q.right - R0.left) / k + half, [mine, picked]), sd = n((q.bottom - R0.top) / k + 4), sx = n(f.a - R), key = f.w + '|' + sd + '|' + f.l + '|' + f.r;
        if (was.hshape !== key) { was.hshape = key; hov.style.width = n(f.w + 2 * R) + 'px'; hov.style.clipPath = windowPath(f.w, sd, f.l, f.r); }
        hov.style.transform = 'translateX(' + sx + 'px)';
        hov.classList.toggle('is-hol', p.classList.contains('holiday-pill'));
        hov.style.setProperty('--hxf-hx', n((q.left + q.right) / 2 / k - R0.left / k) + 'px');   // where the pointer's day is: a light there (css)
        hovIn.style.transform = 'translateX(' + (-sx) + 'px)';
      }
      was.over = ghost ? p : null;
      cls(host, 'is-flow-over', ghost);
    };
    view.addEventListener('mouseover', hot);
    view.addEventListener('mouseleave', hot);
  }
  window.mkHxFlow = sync;
  sync();
})();
