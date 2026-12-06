/* ================================================================
   RG RADIO — EXTRAS v4
   Custom EQ panel
   ================================================================ */


// ─────────────────────────────────────────────────────────────
//  Shared ten-band EQ, applied once to every radio skin.
// ─────────────────────────────────────────────────────────────
(function CustomEQPanel(){
  const engine = window.MinkaEqualizer.create();
  let connected = false;
  function ensure(){
    setupAudio();
    if(!aCtx || !masterGain) throw new Error('Audio unavailable');
    if(!connected){
      masterGain.disconnect();
      engine.connect(aCtx, masterGain, [depthDryGain, depthSplitter]);
      connected = true;
    }
  }
  audio.addEventListener('play', ensure);
  if(!audio.paused) ensure();
  const trigger = document.createElement('button');
  trigger.id = 'ceqTriggerBtn'; trigger.className = 'epb ceq-trigger';
  trigger.type = 'button'; trigger.textContent = 'EQ';
  document.getElementById('eqRow').append(trigger);
  window.MinkaEqualizer.mount({engine, trigger, ensure, balance(value){
    if(!window._rgPanner){
      window._rgPanner = aCtx.createStereoPanner();
      analyser.disconnect(); analyser.connect(window._rgPanner); window._rgPanner.connect(aCtx.destination);
    }
    window._rgPanner.pan.setTargetAtTime(value,aCtx.currentTime,.035);
  }});
  window.rgEqualizer = engine;
  // a tone profile that arrived before the engine (js/radio.js setEQ at start)
  if (window.__mkPendingEqPreset) { engine.preset(window.__mkPendingEqPreset); window.__mkPendingEqPreset = ''; }
  window.dispatchEvent(new Event('rg-eq-ready'));
})();
