/* ================================================================
   RG RADIO — EXTRAS v4
   Custom EQ panel
   ================================================================ */


// ─────────────────────────────────────────────────────────────
//  Shared ten-band EQ, applied once to every radio skin.
// ─────────────────────────────────────────────────────────────
(function CustomEQPanel(){
  const engine = window.MinkaEqualizer.create();
  const trigger = document.createElement('button');
  trigger.id = 'ceqTriggerBtn'; trigger.className = 'epb ceq-trigger';
  trigger.type = 'button'; trigger.textContent = 'EQ';
  document.getElementById('eqRow').append(trigger);
  window.MinkaEqualizer.mount({engine, trigger, ensure:connectRadioEq, balance:setRadioBalance});
  window.rgEqualizer = engine;
  connectRadioEq();
  // a tone profile that arrived before the engine (js/radio.js setEQ at start)
  if (window.__mkPendingEqPreset) { engine.preset(window.__mkPendingEqPreset); window.__mkPendingEqPreset = ''; }
  window.dispatchEvent(new Event('rg-eq-ready'));
})();
