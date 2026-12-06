/* MkFrame: the one place where RG reads and writes layout outside the browser's own pass.

   Flutter lays out, then paints, and never asks for a size in between. FastDOM batches reads before writes.
   Here both run at the one moment when layout costs nothing: right after the browser has laid out the next
   frame and before it paints it, which is when ResizeObserver delivers. Reads there find layout clean and
   force nothing; the writes then run together, so the frame is laid out once more at most, still before
   it is painted, and nothing waits a frame.

   measure(fn): fn only reads layout (sizes, positions, computed styles); it may queue a mutate.
   fit(fn, rank): fn must write and read again (a text sized to its room, tries until it fits). It runs after every
                pure read, so those still find layout clean; its own passes lay out only what it changed. Lower rank
                first (default 1): rank 0 for what sizes the boxes the other fits measure (the header's tile row).
   mutate(fn):  fn writes (styles, classes, attributes, DOM). It runs after every read and fit.

   now():       runs the queue at once; for a held page only (see below).

   Event-driven: with nothing queued there is no observation, timer or frame callback. A page that is not
   rendered (a hidden tab) runs nothing until it is shown again.

   Queued from inside another ResizeObserver callback (a module's own size observer), the work still runs in that
   same frame: after an observer round the browser delivers only observations deeper in the tree than the shallowest
   it has just delivered, so the probe stands at the bottom of a deep chain (a shallow probe was held to the next
   frame, a frame painted with the old sizes). The run itself waits for one more round: every observer of a round is
   delivered before the browser lays out again, so a run delivered with the other observers of its round read after
   their writes and paid for the page's layout. A gate halfway down the chain reports in the round it is observed
   for; only then is the bottom observed, which the browser delivers in the next round, after laying out what that
   round wrote. What is queued after this frame's run (by its own writes, or by an
   observer the browser delivers after it) waits for the next frame's layout: observed at once it could not be
   delivered in this frame any more (the browser's "ResizeObserver loop" error) and its reads would come after this
   frame's writes. So no job ever reads after another's write in the same run, and nothing loops. */
(function () {
  'use strict';
  if (window.MkFrame) return;
  var reads = [], fits = [], writes = [], armed = false, late = false, probe = null, gate = null, ro = null, DEPTH = 64;   // the page's deepest box is about 20 down
  function arm() {
    if (armed) return;
    armed = true;
    if (late) requestAnimationFrame(observe);   // this frame has run: the next one (late is cleared first)
    else observe();
  }
  function observe() {
    if (!armed || ro) return;
    if (!probe) {
      var box = probe = document.createElement('mk-frame');
      box.setAttribute('aria-hidden', 'true');
      box.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;contain:strict';
      for (var i = 0; i < DEPTH; i++) { var c = document.createElement('mk-frame'); c.style.cssText = 'display:block;width:1px;height:1px'; probe.appendChild(c); probe = c; if (i === DEPTH / 2) gate = c; }
      (document.body || document.documentElement).appendChild(box);
    }
    // A fresh observer, so it reports after every observer made before it (the header's own size observers write
    // its height there first); a fresh observation always reports once, after the next layout.
    ro = new ResizeObserver(open);
    ro.observe(gate);
  }
  // the gate's round: what its observers wrote is laid out before the next round, where the run is delivered
  function open() {
    if (ro) ro.disconnect();
    ro = new ResizeObserver(flush);
    ro.observe(probe);
  }
  function run(list, pure) {
    for (var i = 0; i < list.length; i++) {
      if (pure && check) check.takeRecords();
      try { list[i](); } catch (e) { setTimeout(function () { throw e; }); }
      if (pure && check) wrote(list[i], check.takeRecords());
    }
  }
  /* Development only (a local server, or ?mfcheck): a measure that writes the page makes every read after it lay
     the page out again, which is what this file exists to prevent. Such a read is named in the console, with where
     it was queued, so a module cannot bring that back unnoticed. Nothing of this runs on rgapp.page. */
  var check = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || /[?&]mfcheck\b/.test(location.search)
    ? new MutationObserver(function () {}) : null;
  if (check) check.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  function wrote(fn, records) {
    if (!records.length) return;
    var r = records[0], t = r.target, what = r.type + (r.attributeName ? ' ' + r.attributeName : '') + ' on ' + (t.nodeType === 1 ? t.nodeName.toLowerCase() + (t.id ? '#' + t.id : '') + (typeof t.className === 'string' && t.className ? '.' + t.className.split(' ')[0] : '') : t.nodeName);
    console.warn('MkFrame.measure wrote to the page (' + records.length + 'x, first: ' + what + '); use fit() or queue the write with mutate(). Queued at:\n' + (fn.at || '?'));
  }
  function flush() {
    if (ro) { ro.disconnect(); ro = null; }
    if (!armed) return;
    armed = false;
    if (!late) { late = true; requestAnimationFrame(function () { late = false; }); }
    while (reads.length) { var r = reads; reads = []; run(r, true); }   // reads queued by a read: still this phase
    var f = fits; fits = [];
    run(f.sort(function (a, b) { return a.rank - b.rank; }));   // stable: same rank keeps its order
    var w = writes; writes = [];   // includes what the reads and fits queued
    run(w);
    if (reads.length || fits.length || writes.length) arm();   // queued by a write: the next frame (late)
  }
  window.MkFrame = {
    measure: function (fn) { if (check) fn.at = (new Error().stack || '').split('\n').slice(2, 4).join('\n'); reads.push(fn); arm(); },
    fit: function (fn, rank) { fn.rank = rank == null ? 1 : rank; fits.push(fn); arm(); },
    mutate: function (fn) { writes.push(fn); arm(); },
    // Everything queued, now: only for a page whose rendering is held (a day switch inside a View Transition gets
    // no frame until it is shown), where the reads force layout the way they did before.
    now: function () { if (armed) flush(); }
  };
})();
