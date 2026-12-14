/* RG 3D Gallery — Native LittleJS 1.31.4 Render3D Loader Shim.
   Replaces the legacy custom WebGL1/software raycaster completely.
   All rendering, lighting, meshes, picking, audio & gameplay live modularly in js/gallery/.
   Loads lazily via dynamic import() ONLY when the user opens the gallery (0 KB startup impact). */
(function () {
  'use strict';

  var modPromise = null;
  var mod = null;

  function loadMod() {
    if (!modPromise) {
      var url = new URL('js/gallery/index.js?v=20261214rl1', document.baseURI).href;
      modPromise = import(url).then(function (m) {
        mod = m;
        return m;
      });
    }
    return modPromise;
  }

  window.MinkaGallery3D = {
    open: function (opts) {
      var p = loadMod().then(function (m) { return m.open(opts || {}); });
      return {
        ready: p,
        close: function () { if (mod) mod.close(); else p.then(function (m) { if (mod) mod.close(); }); },
        refresh: function (nextOpts) { if (mod) mod.refresh(nextOpts); },
        pause: function (flag) { if (mod) mod.pause(flag); }
      };
    },
    close: function () { if (mod) mod.close(); },
    refresh: function (opts) { if (mod) mod.refresh(opts); },
    isOpen: function () { return !!(mod && mod.isOpen()); },
    pause: function (flag) { if (mod) mod.pause(flag); },
    pose: function (x, y, a, pitch) { if (mod) mod.pose(x, y, a, pitch); },
    act: function (what, a, b) { if (mod) mod.act(what, a, b); },
    bench: function (n) { return mod ? mod.bench(n) : null; },
    setFpsCap: function (cap) { return mod ? mod.setFpsCap(cap) : cap; },
    setQuality: function (tier) { return mod ? mod.setQuality(tier) : null; },
    stats: function () { return mod ? mod.stats() : null; }
  };
})();
