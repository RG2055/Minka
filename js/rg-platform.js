// Capability checks have no network, permission or GPU side effects.
(function () {
  'use strict';
  const supports = rule => !!window.CSS?.supports(rule);
  const capabilities = Object.freeze({
    install: typeof navigator.install === 'function',
    installElement: 'HTMLInstallElement' in window,
    launch: typeof window.launchQueue?.setConsumer === 'function',
    overlay: !!navigator.windowControlsOverlay,
    mini: typeof window.documentPictureInPicture?.requestWindow === 'function',
    badge: typeof navigator.setAppBadge === 'function',
    notifications: 'Notification' in window,
    worker: 'Worker' in window,
    sharedWorker: 'SharedWorker' in window,
    yield: typeof window.scheduler?.yield === 'function',
    gpu: !!navigator.gpu,
    offscreen: 'OffscreenCanvas' in window,
    popover: 'showPopover' in HTMLElement.prototype,
    transitions: 'startViewTransition' in Element.prototype,
    containment: supports('contain: layout'),
    contentVisibility: supports('content-visibility: auto'),
    anchors: supports('anchor-name: --rg')
  });
  const fail = (operation, error) => {
    window.dispatchEvent(new CustomEvent('rg:platform-error', {detail:{operation, name:error.name}}));
    return null;
  };
  async function permission(name) {
    if (!navigator.permissions) return 'unknown';
    try { return (await navigator.permissions.query({name})).state; }
    catch (_) { return 'unknown'; }
  }
  // Focus-existing must never navigate, replay query parameters or reset the selected day.
  function sameApp(target) {
    try {
      const current = new URL(location.href), next = new URL(target);
      const entry = u => u.pathname.replace(/\/index\.html$/, '/');
      return current.origin === next.origin && entry(current) === entry(next) &&
        current.searchParams.get('app') === next.searchParams.get('app');
    } catch (_) { return false; }
  }
  if (capabilities.launch) {
    try {
      window.launchQueue.setConsumer(p => {
        if (p.targetURL && sameApp(p.targetURL)) window.dispatchEvent(new Event('rg:launch'));
      });
    } catch (e) { fail('launch', e); }
  }
  // Explicit actions only. A mini view projects existing state and owns only its subscriptions.
  let mini = null, opening = false;
  async function openMini(render) {
    if (!capabilities.mini || !navigator.userActivation?.isActive || opening || typeof render !== 'function') return null;
    if (mini && !mini.closed) { mini.focus(); return mini; }
    opening = true;
    try {
      const win = await window.documentPictureInPicture.requestWindow({width:320,height:148});
      const life = new AbortController();
      mini = win;
      win.addEventListener('pagehide', () => {
        life.abort();
        if (mini === win) mini = null;
      }, {once:true});
      window.addEventListener('pagehide', () => win.close(), {signal:life.signal});
      render(win.document, life.signal);
      return win;
    } catch (e) { mini?.close(); return fail('mini', e); }
    finally { opening = false; }
  }
  function miniRadio() {
    const play = document.getElementById('playBtn');
    if (!play || !window.__mkRadioPlaybackState) return null;
    return openMini((doc, signal) => {
      doc.title = 'RG Radio';
      doc.body.style.cssText = 'background:#152126;color:#edfaff;font:600 16px system-ui;margin:16px';
      const track = doc.createElement('div'), button = doc.createElement('button');
      button.style.cssText = 'margin-top:12px;border:0;border-radius:20px;padding:8px 18px;background:#95d8ee;color:#14282f';
      button.textContent = 'Atskaņot / Pauze';
      button.addEventListener('click', () => play.click(), {signal});
      doc.body.append(track,button);
      const sources = ['curStation','npTitle'].map(id => document.getElementById(id)).filter(Boolean);
      const update = () => { track.textContent = sources.map(n => n.textContent.trim()).filter(Boolean).join(' — ') || doc.title; };
      const observer = new MutationObserver(update);
      sources.forEach(el => observer.observe(el,{childList:true,subtree:true,characterData:true}));
      signal.addEventListener('abort', () => observer.disconnect(), {once:true});
      update();
    });
  }
  window.RGPlatform = Object.freeze({capabilities, permission, sameApp, openMini, miniRadio});
})();
