(function(){
  var overlay=document.getElementById('nsOverlay');
  var _nsOpen=false;
  window.__nsOverlayOpen = false;
  var _nsParkTimer=0;
  overlay.classList.add('ns-parked');

  function setNightWalkerMotion(running){
    running = running && !document.documentElement.classList.contains('minka-ambient-active') && !document.documentElement.classList.contains('minka-visuals-hidden');
    // the cats' bed's dancers (nightsplit.js bedCarePerchHTML): their CSS animation exists only with this class. Not
    // gated on document.hidden (the panel can report hidden while shown); a hidden tab draws no frames anyway.
    overlay.classList.toggle('ns-nb-dance', !!running);
    running = running && !document.hidden;
    try{
      overlay.querySelectorAll('.ns-room-walker').forEach(function(svg){
        if(!running){
          // Keep the already-built room DOM so reopening does not rebuild the
          // whole modal. Chromium pauses SVG SMIL here; CSS is paused by the
          // closed-overlay rule below as a second guard.
          if(typeof svg.pauseAnimations==='function') svg.pauseAnimations();
        } else if(typeof svg.unpauseAnimations==='function') {
          svg.unpauseAnimations();
        }
      });
    }catch(_e){}
  }
  window.__nsSyncWalkerMotion = setNightWalkerMotion;

  // M3 container transform (js/mk-motion.js): the panel grows out of the
  // button that opened it (dock "Nakts" in the shell, the header toggle) and
  // shrinks back into it. The overlay stays visible (.ns-closing) until the
  // close has played; the logical state flips at once.
  var panel=document.getElementById('nsPanel');
  var _nsOrigin=null;
  function nsSurfaceOpts(){
    var sheet=document.documentElement.classList.contains('mk-mobile-shell');
    return { key:'ns', origin: sheet ? null : _nsOrigin, from: sheet ? 'bottom' : null, scrim: overlay };
  }
  // The daily cat changes place with the panel: it fades out of its spot on
  // the schedule and pops in on the bed once the panel has arrived (and the
  // reverse on close), instead of sliding across the screen. Its own sprite
  // animation (the jump) is untouched.
  var _catFade=null;
  function cat(){ return document.querySelector('.mk-daily-cat-pet'); }
  // Resolves once the pet is invisible, so it is only ever moved unseen.
  // On open it goes at once: the night panel itself perches the pet while it
  // renders, and that must not be seen gliding across the scrim.
  function catOut(instant){
    var el=cat(), MM=window.MinkaMotion;
    if(!el || !MM) return Promise.resolve();
    if(_catFade){ try{ _catFade.cancel(); }catch(_e){} }
    var fade=_catFade=MM.animate(el, [{opacity:1},{opacity:0}], 'effects-fast', {fill:'forwards', duration: instant ? 1 : 0});
    return fade && fade.finished ? fade.finished.catch(function(){}) : Promise.resolve();
  }
  // Move while invisible: no glide across the screen.
  function catMove(move){
    var el=cat();
    if(!el || !window.MinkaMotion){ move(); return; }
    var t=el.style.transition;
    el.style.transition='none';
    move();
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ el.style.transition=t; }); });
  }
  // Appear in the new place (its position lands in the pet's next frame).
  function catPop(){
    var el=cat(), MM=window.MinkaMotion;
    if(!el || !MM) return;
    requestAnimationFrame(function(){ requestAnimationFrame(function(){
      if(_catFade){ try{ _catFade.cancel(); }catch(_e){} _catFade=null; }
      // Opacity and a short drop into place only. The pet is placed with its
      // own transform from the viewport corner, so a `scale` here would pull
      // it in from across the screen.
      MM.animate(el, [{opacity:0, translate:'0 -10px'},{opacity:1, translate:'0 0'}], 'spatial-fast');
    }); });
  }
  // The panel's M3 look (css/page/ns-m3.css) is not part of the page's start: it loads once the page is idle, or at
  // the first open, which waits for it. It goes right after css/nightsplit-brand.css, so the cascade is as one sheet.
  var _m3Css=null, _m3Done=false;
  function loadM3Css(){
    if(_m3Css) return _m3Css;
    var l=document.createElement('link'); l.href='css/page/ns-m3.css?v=20261215names2';
    var brand=document.querySelector('link[href*="nightsplit-brand.css"]');
    if(brand) brand.after(l); else document.head.append(l);
    _m3Css=Promise.all([brand,l].filter(Boolean).map(function(sheet){
      return new Promise(function(resolve){
        if(sheet.sheet) return resolve();
        sheet.onload=sheet.onerror=resolve;
        sheet.rel='stylesheet';
      });
    })).then(function(){ _m3Done=true; });
    return _m3Css;
  }
  setTimeout(function(){ (window.requestIdleCallback || setTimeout)(loadM3Css, { timeout: 8000 }); }, 3000);
  var _nsDeferOpen=null;
  window.toggleNsOverlay=function(forceOpen, opts){
    _nsDeferOpen=null;   // a later click wins over an open still waiting for its first build
    var wasOpen=_nsOpen;
    _nsOpen = (typeof forceOpen === 'boolean') ? !!forceOpen : !_nsOpen;
    if(_nsOpen === wasOpen) return;
    if(_nsOpen && !_m3Done){
      _nsOpen = wasOpen;
      var wait = _nsDeferOpen = {};
      loadM3Css().then(function(){ if(_nsDeferOpen===wait) toggleNsOverlay(true, opts); });
      return;
    }
    clearTimeout(_nsParkTimer);
    var MM=window.MinkaMotion;
    if(_nsOpen){
      _nsOrigin=(opts && opts.origin) || (MM && MM.recentLauncher()) || null;
      if(overlay.classList.contains('ns-parked')){
        window.__nsStyled=true; overlay.classList.remove('ns-parked');
        // Only CSS transitions need the closed styles computed first; under MinkaMotion they are off
        // (css/page/m3-surfaces.css), and this read was one more style pass of the whole panel per open.
        if(!document.documentElement.matches('[data-motion]:not(.mk-no-motion)')) void overlay.offsetWidth;
      }
      overlay.classList.remove('ns-closing');
      // Opened before its idle build (soon after a load): build it now, before it grows. Built during the
      // growth, it froze the animation twice and seemed to open twice (the user); after that it is ready.
      var content=document.getElementById('nsPanelContent');
      var stale = !!(window.__ns && typeof window.__ns.isStale==='function' && window.__ns.isStale());
      if(!(opts && opts._nsBuilt) && content && (!content.querySelector('.ns-panel-head') || stale) && window.__ns && typeof window.__ns._update==='function'){
        window.__nsOverlayOpen = true;   // update() builds at once only for an open panel
        try { window.__ns._update(); } catch(_e) {}
        window.__nsOverlayOpen = false;
        // the cards' lights and liquid go on unseen too (nightsplit ledCards, a frame after the build): lit mid-growth,
        // every card changed at once and the panel seemed to open a second time (another day, 2026-12-03)
        window.__nsOpening = true;
        // and it opens once the new content has been laid out and painted unseen (its first frame froze the growth)
        _nsOpen = wasOpen;
        var go = _nsDeferOpen = {};
        requestAnimationFrame(function(){ requestAnimationFrame(function(){ window.__nsOpening = false; if(_nsDeferOpen===go) toggleNsOverlay(true, Object.assign({}, opts, {_nsBuilt:true})); }); });   // built once: open even if it still looks stale
        return;
      }
    }
    overlay.classList.toggle('open',_nsOpen);
    setNightWalkerMotion(_nsOpen);   // before openSurface measures, so the panel is styled once, not twice
    if(_nsOpen) catOut(true);
    var opened = (_nsOpen && MM && panel) ? MM.openSurface(panel, nsSurfaceOpts()) : Promise.resolve();
    if(!_nsOpen){
      if(MM && panel){
        overlay.classList.add('ns-closing');
        MM.closeSurface(panel, nsSurfaceOpts(), function(){
          overlay.classList.remove('ns-closing');
          if(!_nsOpen) catPop();   // back on the schedule once the panel is gone
        });
      }
      _nsParkTimer=setTimeout(function(){ if(!_nsOpen) overlay.classList.add('ns-parked'); }, 450);
    }
    window.__nsOverlayOpen = _nsOpen;
    // the rooms' cats wake up once the panel has settled (and again if it was slow)
    if(_nsOpen){
      ensureNaktsPets().then(function(){
        if(!_nsOpen || !window.NaktsPets) return;
        setTimeout(function(){ if(_nsOpen && window.NaktsPets) window.NaktsPets.sync(); }, 700);
        setTimeout(function(){ if(_nsOpen && window.NaktsPets) window.NaktsPets.sync(); }, 2200);
      });
    }
    if(_nsOpen && window.__ns) {
      // Rooms, beds and the history column are fitted from measured boxes:
      // measure the panel at its final size, not mid-growth.
      var rest = function(fn){ return MM && MM.atRest ? MM.atRest('ns', fn) : fn(); };
      requestAnimationFrame(function(){
        rest(function(){
          if(typeof window.__ns._update==='function') window.__ns._update();
          else if(typeof window.__ns._render==='function') window.__ns._render();
          if(typeof window.__ns.lights==='function') requestAnimationFrame(function(){ if(_nsOpen) window.__ns.lights(); });

        });
        // The cat is a separate fixed layer: it jumps onto the bed once the
        // panel has arrived, so it never hangs in the air beside a moving bed.
        opened.then(function(){
          if(!_nsOpen) return;
          try {
            var bed = document.querySelector('#nsPanel .ns-bedcare-perch');
            if(bed && window.__minkaDailyCat && typeof window.__minkaDailyCat.enterNightSplit==='function') {
              catMove(function(){ window.__minkaDailyCat.enterNightSplit(bed); });
              catPop();
            }
          } catch(e) {}
        });
      });
    }
    if(!_nsOpen) {
      try { if(window.__ns && typeof window.__ns.closeBedCare==='function') window.__ns.closeBedCare(); } catch(e) {}
      try { if(window.__ns && typeof window.__ns.closeTimeWheel==='function') window.__ns.closeTimeWheel(); } catch(e) {}
      try {
        if(window.__minkaDailyCat && typeof window.__minkaDailyCat.exitNightSplit==='function') {
          catOut().then(function(){
            if(_nsOpen) return;              // reopened meanwhile: the open path owns the pet
            catMove(function(){ window.__minkaDailyCat.exitNightSplit(); });
          });
        }
      } catch(e) {}
      // notify parent
      try { window.parent.postMessage({type:'nsClosed'}, window.location.origin); } catch(e) {}
    }
  };

  function setNightRoomLight(on){
    try{
      document.querySelectorAll('.ns-room-block').forEach(function(el){
        el.classList.toggle('ns-room-lit', !!on);
      });
    }catch(_e){}
  }

  var _nsPetsLoading = null;
  function ensureNaktsPets() {
    if (window.NaktsPets) return Promise.resolve();
    if (_nsPetsLoading) return _nsPetsLoading;
    if (!window.__mkLoadScript) return Promise.resolve();
    _nsPetsLoading = window.__mkLoadScript('js/nakts-pets.js?v=20261127np6').catch(function(){});
    return _nsPetsLoading;
  }

  // Listen for postMessage from parent
  window.addEventListener('message', function(e) {
    if(e.origin !== window.location.origin || e.source !== window.parent) return;
    if(e.data && e.data.type==='nsWarm') {
      loadM3Css();
      ensureNaktsPets();
      // Pre-open warm-up (parent hover): let the parked panel compute its
      // style/layout and decode its pictures now, off the click. It re-parks
      // on its own if the click does not follow.
      try { if(window.__ns && typeof window.__ns.warmStale==='function') window.__ns.warmStale(); } catch(_e) {}
      if(!_nsOpen && overlay.classList.contains('ns-parked')){
        window.__nsStyled=true; overlay.classList.remove('ns-parked');
        clearTimeout(_nsParkTimer);
        _nsParkTimer=setTimeout(function(){ if(!_nsOpen) overlay.classList.add('ns-parked'); }, 5000);
      }
      try { if(window.__ns && typeof window.__ns.warmImages==='function') window.__ns.warmImages(); } catch(_e) {}
      // not built yet: its idle build is asked for now (still lazy: only once the button is reached for)
      try { if(window.__ns && typeof window.__ns._update==='function' && !document.querySelector('#nsPanelContent .ns-panel-head')) window.__ns._update(); } catch(_e) {}
      return;
    }
    if(e.data && e.data.type==='toggleNs') {
      var shouldOpen = e.data.open;
      var nsOpts = e.data.origin ? { origin: e.data.origin } : undefined;
      if(typeof shouldOpen === 'boolean') toggleNsOverlay(shouldOpen, nsOpts);
      else toggleNsOverlay(undefined, nsOpts);
      return;
    }
    if(e.data && e.data.type==='kakisLit') {
      setNightRoomLight(!!e.data.on);
    }
  });

  // Unparked for a moment while closed (opacity 0): the browser styles and lays out the panel in an idle frame and
  // keeps that once it is parked again, so the click finds it ready. Also after nightsplit rebuilds it while idle.
  function warmLayout(){
    if(_nsOpen || !overlay.classList.contains('ns-parked')) return false;
    window.__nsStyled=true; overlay.classList.remove('ns-parked');
    clearTimeout(_nsParkTimer);
    _nsParkTimer=setTimeout(function(){ if(!_nsOpen) overlay.classList.add('ns-parked'); }, 1500);
    return true;
  }
  window.__nsWarmLayout = warmLayout;

  // The parked panel (content-visibility: hidden) has never been laid out, so the first open paid for
  // that layout on the click (~80 ms frame, more on a weak PC). Do it once while the page is idle, the
  // same way the dock button's hover warm-up does; the browser keeps it, so every open is a cheap one.
  if(!document.documentElement.hasAttribute('data-rg-root')) setTimeout(function(){
    var idle = window.requestIdleCallback || function(fn){ return setTimeout(fn, 1); };
    idle(function(){
      if(!warmLayout()) return;
      try { if(window.__ns && typeof window.__ns.warmImages==='function') window.__ns.warmImages(); } catch(_e) {}
      // Fit the rooms and beds once too (the open does it again, cheaply, at the panel's final size).
      requestAnimationFrame(function(){
        if(_nsOpen || !window.__ns) return;
        try { if(typeof window.__ns._update==='function') window.__ns._update(); } catch(_e) {}
      });
    }, { timeout: 8000 });
  }, 6000);

  // Escape to close
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&_nsOpen){ toggleNsOverlay(); try{window.parent.postMessage({type:'nsClosed'},window.location.origin);}catch(ex){} }
  });
})();
