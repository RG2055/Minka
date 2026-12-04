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
   last night of a month only the shift's day is in the strip, and the drop takes that one. In the two-day drop the
   shift's day is the calmer one (a veil of the surface colour over its side, under the cover) and the calendar day
   the lighter; at midnight the drop opens from the one to the other once (css: a transition on the hole). The drop hangs from the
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
  host.innerHTML = '<i class="hx-flow-neu"></i><i class="hx-flow-lum"></i><i class="hx-flow-eve"></i><i class="hx-flow-cover"></i>';
  row.insertBefore(host, row.firstChild);
  var cover = host.lastChild;
  var R = 14;                              // the shoulders' reach
  var was = {}, queued = false, ready = false, sel = [], off = null;
  var ela = bars.querySelector('.sl-ruler-elapsed'), fut = bars.querySelector('.sl-ruler-future'), pct = bars.querySelector('.sl-ruler-pct');
  function n(v) { return Math.round(v * 10) / 10; }
  function put(el, prop, v) { var key = prop + (el === bars ? 'b' : ''); if (was[key] !== v) { was[key] = v; el.style.setProperty(prop, v); } }
  function cls(el, name, on) { var key = name + (el === bars ? 'b' : ''); if (was[key] !== on) { was[key] = on; el.classList.toggle(name, on); } }
  function draw() {
    queued = false;
    var R0 = row.getBoundingClientRect();
    if (!R0.width) return;
    var k = row.offsetWidth ? R0.width / row.offsetWidth : 1, W = R0.width / k;
    var box = function (el) { var q = el && el.getBoundingClientRect(); return q && q.width ? { l: (q.left - R0.left) / k, r: (q.right - R0.left) / k, b: (q.bottom - R0.top) / k } : null; };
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
    if (day) {
      var a = A.l - 1, b = B.r + 1, w = n(b - a), depth = n(Math.max(A.b, B.b) + 3), c = (a + b) / 2, rb = Math.min(w / 2, 13);   // the foot's corners as the mood card's month bars have them (the user), not a half circle
      // the hole in the cover (the cover is two strips wide, the hole in its middle): the shoulders, the stem, the round end
      var x1 = W + w / 2, x0 = W - w / 2, hole = W + '|' + w + '|' + depth;
      if (was.hole !== hole) {
        was.hole = hole;
        cover.style.clipPath = 'path(evenodd, "M0 0H' + n(2 * W) + 'V60H0Z M' + n(x1 + R) + ' 0C' + n(x1 + R * .4) + ' 0 ' + n(x1) + ' ' + n(R * .4) + ' ' + n(x1) + ' ' + R
          + 'V' + n(depth - rb) + 'A' + n(rb) + ' ' + n(rb) + ' 0 0 1 ' + n(x1 - rb) + ' ' + depth + 'H' + n(x0 + rb) + 'A' + n(rb) + ' ' + n(rb) + ' 0 0 1 ' + n(x0) + ' ' + n(depth - rb)
          + 'V' + R + 'C' + n(x0) + ' ' + n(R * .4) + ' ' + n(x0 - R * .4) + ' 0 ' + n(x0 - R) + ' 0Z")';
      }
      put(host, '--hxf-x', n(c) + 'px');
      put(host, '--hxf-d', w + 'px');
      cls(row, 'is-flow-two', last !== first);   // 00:00 to 08:00: the shift's day, calmer, and the calendar day
    }
    if (!ready) { ready = true; requestAnimationFrame(function () { row.classList.add('hx-flow-ready'); }); }   // the first shape stands at once; after it it travels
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
