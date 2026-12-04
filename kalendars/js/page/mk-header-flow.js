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
  host.innerHTML = '<i class="hx-flow-neu"></i><i class="hx-flow-lum"></i><i class="hx-flow-cover"></i><i class="hx-flow-sel"><b></b></i>';
  row.insertBefore(host, row.firstChild);
  var cover = host.children[2], pick = host.lastChild, inner = pick.firstChild;
  var R = 14;                              // the shoulders' reach
  var was = {}, queued = false, ready = false, sel = [], off = null;
  var ela = bars.querySelector('.sl-ruler-elapsed'), fut = bars.querySelector('.sl-ruler-future'), pct = bars.querySelector('.sl-ruler-pct');
  function n(v) { return Math.round(v * 10) / 10; }
  // a shoulder: from the bar's lower edge at x (y 1 in the field) round into the stem at sx, r deep; and back up
  function side(x, sx, r) { return 'V1C' + n(sx + (x - sx) * .4) + ' 1 ' + n(sx) + ' ' + n(1 + r * .4) + ' ' + n(sx) + ' ' + n(1 + r); }
  function rise(sx, x, r) { return 'V' + n(1 + r) + 'C' + n(sx) + ' ' + n(1 + r * .4) + ' ' + n(sx + (x - sx) * .4) + ' 1 ' + n(x) + ' 1'; }
  function put(el, prop, v) { var key = prop + (el === bars ? 'b' : ''); if (was[key] !== v) { was[key] = v; el.style.setProperty(prop, v); } }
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
    if (gone && pct && !top.classList.contains('is-other-day')) off = (pct.getBoundingClientRect().left - R0.left) / k - xp;   // where the percent stands from the bar's end
    // today: the night capsule's two days 00:00 to 08:00, the shift's own day otherwise
    var first = row.querySelector('.pill.hx-bridge') || row.querySelector('.pill.today-pill');
    var last = first && first.classList.contains('hx-bridge') && row.querySelector('.pill.hx-bridge-next') || first;
    var A = box(first), B = box(last), view = box(doc.getElementById('grafiks-scroller'));
    var day = A && B && view && A.l >= view.l - 1 && B.r <= view.r + 1;
    sel = day ? [first, last] : [];
    cls(row, 'is-flow-day', !!day);
    put(host, '--hxf-w', n(Math.max(xp, 1)) + 'px');
    if (was.W !== W) { was.W = W; inner.style.width = n(W) + 'px'; }
    if (day) {
      var a = A.l - 1, b = B.r + 1, w = n(b - a), depth = n(Math.max(A.b, B.b) + 4), c = (a + b) / 2, rb = Math.min(w / 2, 13);   // the foot's corners as the mood card's month bars have them (the user), not a half circle
      // the hole in the cover (the cover is two strips wide, the hole in its middle): the shoulders, the stem, the foot.
      // The field starts a pixel under the bar and the hole higher still, so no edge of the cover lies on the joint.
      var x1 = W + w / 2, x0 = W - w / 2, hole = W + '|' + w + '|' + depth;
      if (was.hole !== hole) {
        was.hole = hole;
        cover.style.clipPath = 'path(evenodd, "M0 -4H' + n(2 * W) + 'V70H0Z M' + n(x1 + R) + ' -2' + side(x1 + R, x1, R) + 'V' + n(depth - rb) + 'A' + n(rb) + ' ' + n(rb) + ' 0 0 1 ' + n(x1 - rb) + ' ' + depth
          + 'H' + n(x0 + rb) + 'A' + n(rb) + ' ' + n(rb) + ' 0 0 1 ' + n(x0) + ' ' + n(depth - rb) + rise(x0, x0 - R, R) + 'V-2Z")';
      }
      if (was.c !== c) { was.c = c; cover.style.transform = 'translateX(' + n(c) + 'px)'; }
      // where the light stands in the drop: on the day looked at when it is one of the drop's, on the calendar day
      // otherwise (css moves it there: a transition on the length itself)
      var on = row.querySelector('.pill.active'), G = on === first ? A : B, g = n((G.l + G.r) / 2) + 'px';
      put(host, '--hxf-g', g);
      put(bars, '--hxf-g', g);
      cls(row, 'is-flow-two', last !== first);   // 00:00 to 08:00: the shift's day and the calendar day
    }
    // the day looked at, when it is not today: a drop that continues the bar at its top and turns to the track's
    // tone on the way down (css), so it joins whatever stands over it. A window (this shape) over a still field
    // that is moved back by as much as the window moves on: both on the compositor, so the colours stay in place
    // while the drop travels. Right beside today's drop it stands edge to edge with it.
    var S = row.querySelector('.pill.active'), Q = S && S !== first && S !== last ? box(S) : null;
    if (Q && view && Q.l >= view.l - 1 && Q.r <= view.r + 1) {
      var sa = Q.l - 1, sb = Q.r + 1;
      if (day && sa >= B.r && sa - (B.r + 1) < 6) sa = B.r + 1;
      if (day && A.l >= sb && A.l - 1 - sb < 6) sb = A.l - 1;
      var sw = n(sb - sa), sd = n(Q.b + 4), srb = Math.min(sw / 2, 13), shape = sw + '|' + sd, sx = n(sa - R);
      if (was.shape !== shape) {
        was.shape = shape;
        pick.style.width = n(sw + 2 * R) + 'px';
        pick.style.clipPath = 'path("M0 -2' + side(0, R, R) + 'V' + n(sd - srb) + 'A' + n(srb) + ' ' + n(srb) + ' 0 0 0 ' + n(R + srb) + ' ' + sd
          + 'H' + n(R + sw - srb) + 'A' + n(srb) + ' ' + n(srb) + ' 0 0 0 ' + n(R + sw) + ' ' + n(sd - srb) + rise(R + sw, 2 * R + sw, R) + 'V-2Z")';
      }
      if (was.sx !== sx) { was.sx = sx; pick.style.transform = 'translateX(' + sx + 'px)'; inner.style.transform = 'translateX(' + (-sx) + 'px)'; }
      cls(row, 'is-flow-sel', true);
    } else cls(row, 'is-flow-sel', false);
    if (!ready) { ready = true; requestAnimationFrame(function () { row.classList.add('hx-flow-ready'); bars.classList.add('hx-flow-ready'); }); }   // the first shape stands at once; after it it travels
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
  var seen = null, grow = new ResizeObserver(sync);
  wrap.classList.add('has-flow');
  row.classList.add('hx-flow-on');
  new ResizeObserver(sync).observe(row);
  var view = doc.getElementById('grafiks-scroller');
  if (view) {
    view.addEventListener('scroll', sync, { passive: true });
    // the pointer over the selected day: the shape itself a step lighter (css .is-flow-hot), nothing drawn round it
    var hot = function (e) { var p = e.type === 'mouseover' && e.target.closest && e.target.closest('.pill'), on = !!p && sel.indexOf(p) >= 0; cls(row, 'is-flow-hot', on); cls(bars, 'is-flow-hot', on); };
    view.addEventListener('mouseover', hot);
    view.addEventListener('mouseleave', hot);
  }
  window.mkHxFlow = sync;
  sync();
})();
