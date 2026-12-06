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
   rendered (a hidden tab) runs nothing until it is shown again. */
(function () {
  'use strict';
  if (window.MkFrame) return;
  var reads = [], fits = [], writes = [], armed = false, probe = null, ro = null;
  function arm() {
    if (armed) return;
    armed = true;
    if (!probe) {
      probe = document.createElement('mk-frame');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;contain:strict';
      (document.body || document.documentElement).appendChild(probe);
    }
    // A fresh observer, so it reports after every observer made before it (the header's own size observers write
    // its height there first); a fresh observation always reports once, after the next layout.
    ro = new ResizeObserver(flush);
    ro.observe(probe);
  }
  function run(list) {
    for (var i = 0; i < list.length; i++) {
      try { list[i](); } catch (e) { setTimeout(function () { throw e; }); }
    }
  }
  function flush() {
    if (!armed) return;
    ro.disconnect();
    armed = false;
    while (reads.length) { var r = reads; reads = []; run(r); }   // reads queued by a read: still this phase
    var f = fits; fits = [];
    run(f.sort(function (a, b) { return a.rank - b.rank; }));   // stable: same rank keeps its order
    var w = writes; writes = [];   // includes what the reads and fits queued
    run(w);
    if (reads.length || fits.length || writes.length) arm();   // queued by a write: the next frame
  }
  window.MkFrame = {
    measure: function (fn) { reads.push(fn); arm(); },
    fit: function (fn, rank) { fn.rank = rank == null ? 1 : rank; fits.push(fn); arm(); },
    mutate: function (fn) { writes.push(fn); arm(); },
    // Everything queued, now: only for a page whose rendering is held (a day switch inside a View Transition gets
    // no frame until it is shown), where the reads force layout the way they did before.
    now: function () { if (armed) flush(); }
  };
})();
