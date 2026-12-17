/* Original Web Audio EQ. Shared by the radio layouts and the Lācītis player. */
(function () {
  'use strict';
  const bands = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  const presets = {
    flat: {label:'Oriģināls', gains:[0,0,0,0,0,0,0,0,0,0]},
    bass: {label:'Bass', gains:[5,5,4,2,0,-1,0,0,1,1]},
    voice: {label:'Balss', gains:[-4,-3,-2,0,2,3,4,2,0,-1]},
    night: {label:'Nakts', gains:[-4,-3,-1,0,1,2,1,0,-2,-3]},
    rock: {label:'Roks', gains:[4,3,2,0,-1,-1,1,3,3,2]},
    electronic: {label:'Elektronika', gains:[4,4,2,0,-2,0,1,3,4,3]},
    acoustic: {label:'Akustika', gains:[0,1,2,2,1,1,2,2,1,0]},
    // The big radio's one preset list: its former tone profiles as curves over the same ten bands, and two of the
    // usual player presets. Boosts stay moderate: the engine lowers everything by the largest boost to keep it clean.
    bassplus: {label:'Bass+', gains:[5,7,6,3,1,0,0,0,0,0]},
    clear: {label:'Skaidrs', gains:[-4,-4,-3,-1,0,0,2,4,6,6]},
    loudness: {label:'Loudness', gains:[5,5,3,1,0,0,0,1,3,4]},          // fuller at a low volume
    speakers: {label:'Skaļruņi', gains:[-6,-3,3,3,1,0,1,2,2,0]}        // small PC speakers: no sub-bass they cannot play
  };
  // The ten-band and Amp curves have different Q and gain rules. Share
  // only routing. Removing a band waits for its gain to approach unity.
  function bandChain(ctx, input, outputs, frequencies, q) {
    const pre = ctx.createGain(), filters = [], targets = [];
    let chain = [], cleanup = 0;
    input.connect(pre);
    outputs.forEach(out => pre.connect(out));
    function route() {
      const next = filters.filter((f,i) => f && (targets[i] || (ctx.state === 'running' && Math.abs(f.gain.value) > .001)));
      if (chain.length === next.length && chain.every((f,i) => f === next[i])) return;
      // The preamp and filters belong exclusively to this chain.
      pre.disconnect();
      chain.forEach(f => f.disconnect());
      let tail = pre;
      for (const f of next) { tail.connect(f); tail = f; }
      outputs.forEach(out => tail.connect(out));
      chain = next;
    }
    function prune() {
      cleanup = 0;
      route();
      if (ctx.state === 'running' && filters.some((f,i) => f && !targets[i] && Math.abs(f.gain.value) > .001))
        cleanup = setTimeout(prune, 100);
    }
    return function apply(gains, enabled, level) {
      const t = ctx.currentTime;
      pre.gain.setTargetAtTime(level, t, .035);
      frequencies.forEach((hz,i) => {
        const target = enabled ? gains[i] : 0;
        if ((targets[i] || 0) === target) return;
        targets[i] = target;
        if (!filters[i]) {
          const f = filters[i] = ctx.createBiquadFilter();
          f.type = i === 0 ? 'lowshelf' : i === frequencies.length-1 ? 'highshelf' : 'peaking';
          f.frequency.value = hz; f.Q.value = q;
        }
        const gain = filters[i].gain;
        if (ctx.state === 'suspended') { gain.cancelScheduledValues(t); gain.setValueAtTime(target, t); }
        else gain.setTargetAtTime(target, t, .035);
      });
      route();
      if (!cleanup && ctx.state === 'running' && filters.some((f,i) => f && !targets[i]))
        cleanup = setTimeout(prune, 350);
    };
  }
  function create(key = 'minka:eq:v1') {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch (_) {}
    let gains = Array.isArray(saved?.gains) && saved.gains.length === bands.length
      ? saved.gains.map(v => Number.isFinite(v) ? Math.max(-12, Math.min(12, v)) : 0) : bands.map(() => 0);
    let enabled = saved?.enabled !== false, update;
    const snapshot = () => ({enabled, gains:[...gains], headroom:enabled ? Math.max(0, ...gains) : 0});
    function apply() {
      if (update) update(gains, enabled, Math.pow(10, -snapshot().headroom / 20));
    }
    function save() { try { localStorage.setItem(key, JSON.stringify(snapshot())); } catch (_) {} apply(); }
    return {
      snapshot,
      connect(ctx, input, outputs) {
        if (update) return;
        update = bandChain(ctx, input, outputs, bands, 1.4);
        apply();
      },
      setBand(index, value) {
        if (!Number.isInteger(index) || index < 0 || index >= bands.length || !Number.isFinite(value)) return;
        gains[index] = Math.max(-12, Math.min(12, value)); save();
      },
      setEnabled(value) { enabled = !!value; save(); },
      preset(name) { if (!presets[name]) return; gains = [...presets[name].gains]; enabled = true; save(); }
    };
  }
  window.MinkaEqualizer = {create, bands, presets, bandChain};
})();
